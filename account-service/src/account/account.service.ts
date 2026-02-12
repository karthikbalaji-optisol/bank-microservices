import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { trace, SpanStatusCode, Tracer } from '@opentelemetry/api';
import { v4 as uuidv4 } from 'uuid';

import { Inject } from '@nestjs/common';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PUB_SUB } from '../pubsub/pubsub.module';
import { AccountRepository } from './account.repository';
import { KafkaProducerService } from '../kafka/kafka.producer.service';
import { RedisService } from '../redis/redis.service';

import { Account, AccountStatus } from './entities/account.entity';
import { AccountRequest } from './entities/account-request.entity';
import { RequestStatus } from './entities/account-request.entity';
import { AccountTransaction, TransactionType } from './entities/account-transaction.entity';

import { RequestAccountInput } from './dto/request-account.input';
import { ApproveAccountInput } from './dto/approve-account.input';
import { DepositInput } from './dto/deposit.input';
import { WithdrawInput } from './dto/withdraw.input';
import { AccountBalanceResponse } from './dto/account-balance.response';

@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);
  private readonly tracer: Tracer;

  private static readonly CACHE_PREFIX = 'account:';
  private static readonly CACHE_TTL = 300; // 5 minutes

  constructor(
    private readonly repo: AccountRepository,
    private readonly kafkaProducer: KafkaProducerService,
    private readonly redisService: RedisService,
    @Inject(PUB_SUB) private readonly pubSub: RedisPubSub,
  ) {
    this.tracer = trace.getTracer('account-service');
  }

  // ═══════════════════════════════════════════════════════════════════
  //  1. REQUEST ACCOUNT
  // ═══════════════════════════════════════════════════════════════════

  async requestAccount(
    input: RequestAccountInput,
    userId: string,
  ): Promise<AccountRequest> {
    return this.withSpan('AccountService.requestAccount', async (span) => {
      span.setAttribute('customerId', input.customerId);
      span.setAttribute('accountType', input.accountType);

      if (input.initialDeposit !== undefined && input.initialDeposit < 0) {
        throw new BadRequestException('Initial deposit cannot be negative');
      }

      const requestNumber = this.generateRequestNumber();

      const request = await this.repo.createRequest({
        requestNumber,
        accountType: input.accountType,
        currency: input.currency || 'USD',
        initialDeposit: input.initialDeposit || 0,
        customerId: input.customerId,
        status: RequestStatus.PENDING,
      });

      this.logger.log(
        `Account request created: ${request.requestNumber} by user ${userId}`,
      );

      span.setAttribute('requestId', request.id);
      span.setAttribute('requestNumber', request.requestNumber);

      // Notify bankers in real-time about the new request
      this.pubSub.publish('NEW_ACCOUNT_REQUEST', {
        newAccountRequest: request,
      }).catch((err) =>
        this.logger.warn('Failed to publish new account request subscription event', err),
      );

      return request;
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  2. APPROVE / REJECT ACCOUNT
  // ═══════════════════════════════════════════════════════════════════

  async approveAccount(
    input: ApproveAccountInput,
    bankerId: string,
  ): Promise<AccountRequest> {
    return this.withSpan('AccountService.approveAccount', async (span) => {
      span.setAttribute('requestId', input.requestId);
      span.setAttribute('approved', input.approved);
      span.setAttribute('bankerId', bankerId);

      const request = await this.repo.findRequestById(input.requestId);
      if (!request) {
        throw new NotFoundException(
          `Account request ${input.requestId} not found`,
        );
      }

      if (request.status !== RequestStatus.PENDING) {
        throw new ConflictException(
          `Account request is already ${request.status.toLowerCase()}`,
        );
      }

      if (input.approved) {
        // ── Approval: create the account inside a DB transaction ──
        return this.repo.executeInTransaction(async (queryRunner) => {
          const accountNumber = this.generateAccountNumber();

          const account = await this.repo.createAccount(
            {
              accountNumber,
              accountType: request.accountType,
              currency: request.currency,
              balance: request.initialDeposit,
              status: AccountStatus.ACTIVE,
              customerId: request.customerId,
            },
            queryRunner,
          );

          // Record the initial deposit transaction if > 0
          if (Number(request.initialDeposit) > 0) {
            await this.repo.createTransaction(
              {
                accountId: account.id,
                transactionType: TransactionType.INITIAL_DEPOSIT,
                amount: Number(request.initialDeposit),
                balanceBefore: 0,
                balanceAfter: Number(request.initialDeposit),
                description: 'Initial deposit on account opening',
              },
              queryRunner,
            );
          }

          // Mark request as approved
          await this.repo.updateRequest(
            request.id,
            {
              status: RequestStatus.APPROVED,
              reviewedBy: bankerId,
              reviewNotes: input.notes || undefined,
              reviewedAt: new Date(),
              accountId: account.id,
            },
            queryRunner,
          );

          span.setAttribute('accountId', account.id);
          span.setAttribute('accountNumber', accountNumber);

          this.logger.log(
            `Account request ${request.requestNumber} approved → Account ${account.accountNumber} created`,
          );

          // Kafka events (fire-and-forget after commit)
          setImmediate(async () => {
            await this.publishEvent('account.events', account.id, {
              eventType: 'ACCOUNT_APPROVED',
              data: {
                requestId: request.id,
                accountId: account.id,
                customerId: account.customerId,
                bankerId,
              },
            });
            await this.publishEvent('account.events', account.id, {
              eventType: 'ACCOUNT_CREATED',
              data: {
                accountId: account.id,
                accountNumber: account.accountNumber,
                accountType: account.accountType,
                customerId: account.customerId,
                initialBalance: Number(request.initialDeposit),
              },
            });
          });

          // Return the updated request
          const updated = await this.repo.findRequestById(request.id);

          // Publish real-time subscription event
          this.pubSub.publish('ACCOUNT_REQUEST_UPDATED', {
            accountRequestUpdated: updated,
          }).catch((err) =>
            this.logger.warn('Failed to publish account request subscription event', err),
          );

          return updated!;
        });
      } else {
        // ── Rejection ──
        await this.repo.updateRequest(request.id, {
          status: RequestStatus.REJECTED,
          reviewedBy: bankerId,
          reviewNotes: input.notes || undefined,
          reviewedAt: new Date(),
        });

        this.logger.log(
          `Account request ${request.requestNumber} rejected by banker ${bankerId}`,
        );

        const updated = await this.repo.findRequestById(request.id);

        // Publish real-time subscription event
        this.pubSub.publish('ACCOUNT_REQUEST_UPDATED', {
          accountRequestUpdated: updated,
        }).catch((err) =>
          this.logger.warn('Failed to publish account request subscription event', err),
        );

        return updated!;
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  3. GET ACCOUNT DETAILS  (with Redis cache)
  // ═══════════════════════════════════════════════════════════════════

  async getAccountDetails(id: string): Promise<Account> {
    return this.withSpan('AccountService.getAccountDetails', async (span) => {
      span.setAttribute('accountId', id);

      // Try cache first
      const cacheKey = `${AccountService.CACHE_PREFIX}${id}`;
      const cached = await this.redisService.get(cacheKey);
      if (cached) {
        span.setAttribute('cache', 'HIT');
        this.logger.debug(`Cache HIT for account ${id}`);
        return JSON.parse(cached) as Account;
      }

      span.setAttribute('cache', 'MISS');
      this.logger.debug(`Cache MISS for account ${id}`);

      const account = await this.repo.findById(id);
      if (!account) {
        throw new NotFoundException(`Account with ID ${id} not found`);
      }

      // Populate cache
      await this.redisService.set(
        cacheKey,
        JSON.stringify(account),
        AccountService.CACHE_TTL,
      );

      return account;
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  4. GET ACCOUNT BALANCE
  // ═══════════════════════════════════════════════════════════════════

  async getAccountBalance(id: string): Promise<AccountBalanceResponse> {
    return this.withSpan('AccountService.getAccountBalance', async (span) => {
      span.setAttribute('accountId', id);

      const account = await this.getAccountDetails(id);

      return {
        accountId: account.id,
        accountNumber: account.accountNumber,
        balance: Number(account.balance),
        currency: account.currency,
        status: account.status,
        asOf: new Date(),
      };
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  5. DEPOSIT MONEY
  // ═══════════════════════════════════════════════════════════════════

  async deposit(input: DepositInput): Promise<AccountTransaction> {
    return this.withSpan('AccountService.deposit', async (span) => {
      span.setAttribute('accountId', input.accountId);
      span.setAttribute('amount', input.amount);

      return this.repo.executeInTransaction(async (queryRunner) => {
        // Lock the account row for update
        const account = await this.repo.findByIdForUpdate(
          input.accountId,
          queryRunner,
        );

        if (!account) {
          throw new NotFoundException(
            `Account ${input.accountId} not found`,
          );
        }

        this.assertAccountActive(account);

        const balanceBefore = Number(account.balance);
        const depositAmount = Number(input.amount);
        const balanceAfter = Math.round((balanceBefore + depositAmount) * 100) / 100;

        // Update account balance
        await this.repo.updateAccount(
          account.id,
          { balance: balanceAfter },
          queryRunner,
        );

        // Record ledger entry
        const tx = await this.repo.createTransaction(
          {
            accountId: account.id,
            transactionType: TransactionType.DEPOSIT,
            amount: depositAmount,
            balanceBefore,
            balanceAfter,
            description: input.description || 'Cash deposit',
            referenceId: input.referenceId || undefined,
          },
          queryRunner,
        );

        span.setAttribute('balanceBefore', balanceBefore);
        span.setAttribute('balanceAfter', balanceAfter);
        span.setAttribute('transactionId', tx.id);

        this.logger.log(
          `Deposit of ${depositAmount} to account ${account.accountNumber}. ` +
            `Balance: ${balanceBefore} → ${balanceAfter}`,
        );

        // Invalidate cache + Kafka event (after commit)
        setImmediate(async () => {
          await this.invalidateCache(account.id);
          await this.publishEvent('account.events', account.id, {
            eventType: 'BALANCE_UPDATED',
            data: {
              accountId: account.id,
              transactionId: tx.id,
              transactionType: TransactionType.DEPOSIT,
              amount: depositAmount,
              balanceBefore,
              balanceAfter,
            },
          });
        });

        return tx;
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  6. WITHDRAW MONEY
  // ═══════════════════════════════════════════════════════════════════

  async withdraw(input: WithdrawInput): Promise<AccountTransaction> {
    return this.withSpan('AccountService.withdraw', async (span) => {
      span.setAttribute('accountId', input.accountId);
      span.setAttribute('amount', input.amount);

      return this.repo.executeInTransaction(async (queryRunner) => {
        const account = await this.repo.findByIdForUpdate(
          input.accountId,
          queryRunner,
        );

        if (!account) {
          throw new NotFoundException(
            `Account ${input.accountId} not found`,
          );
        }

        this.assertAccountActive(account);

        const balanceBefore = Number(account.balance);
        const withdrawAmount = Number(input.amount);

        if (withdrawAmount > balanceBefore) {
          throw new BadRequestException(
            `Insufficient funds. Available balance: ${balanceBefore} ${account.currency}`,
          );
        }

        const balanceAfter = Math.round((balanceBefore - withdrawAmount) * 100) / 100;

        await this.repo.updateAccount(
          account.id,
          { balance: balanceAfter },
          queryRunner,
        );

        const tx = await this.repo.createTransaction(
          {
            accountId: account.id,
            transactionType: TransactionType.WITHDRAWAL,
            amount: withdrawAmount,
            balanceBefore,
            balanceAfter,
            description: input.description || 'Cash withdrawal',
            referenceId: input.referenceId || undefined,
          },
          queryRunner,
        );

        span.setAttribute('balanceBefore', balanceBefore);
        span.setAttribute('balanceAfter', balanceAfter);
        span.setAttribute('transactionId', tx.id);

        this.logger.log(
          `Withdrawal of ${withdrawAmount} from account ${account.accountNumber}. ` +
            `Balance: ${balanceBefore} → ${balanceAfter}`,
        );

        setImmediate(async () => {
          await this.invalidateCache(account.id);
          await this.publishEvent('account.events', account.id, {
            eventType: 'BALANCE_UPDATED',
            data: {
              accountId: account.id,
              transactionId: tx.id,
              transactionType: TransactionType.WITHDRAWAL,
              amount: withdrawAmount,
              balanceBefore,
              balanceAfter,
            },
          });
        });

        return tx;
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  7. CLOSE ACCOUNT
  // ═══════════════════════════════════════════════════════════════════

  async closeAccount(accountId: string, bankerId: string): Promise<Account> {
    return this.withSpan('AccountService.closeAccount', async (span) => {
      span.setAttribute('accountId', accountId);
      span.setAttribute('bankerId', bankerId);

      return this.repo.executeInTransaction(async (queryRunner) => {
        const account = await this.repo.findByIdForUpdate(
          accountId,
          queryRunner,
        );

        if (!account) {
          throw new NotFoundException(`Account ${accountId} not found`);
        }

        if (account.status === AccountStatus.CLOSED) {
          throw new ConflictException('Account is already closed');
        }

        const currentBalance = Number(account.balance);
        if (currentBalance !== 0) {
          throw new BadRequestException(
            `Cannot close account with non-zero balance (${currentBalance} ${account.currency}). ` +
              'Please withdraw or transfer all funds first.',
          );
        }

        await this.repo.updateAccount(
          account.id,
          { status: AccountStatus.CLOSED },
          queryRunner,
        );

        this.logger.log(
          `Account ${account.accountNumber} closed by banker ${bankerId}`,
        );

        setImmediate(async () => {
          await this.invalidateCache(account.id);
          await this.publishEvent('account.events', account.id, {
            eventType: 'ACCOUNT_CLOSED',
            data: {
              accountId: account.id,
              accountNumber: account.accountNumber,
              customerId: account.customerId,
              closedBy: bankerId,
            },
          });
        });

        // Return the updated account
        const updated = await this.repo.findById(account.id);
        return updated!;
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  8. LISTING / QUERY HELPERS
  // ═══════════════════════════════════════════════════════════════════

  async findAll(): Promise<Account[]> {
    return this.repo.findAll();
  }

  async findById(id: string): Promise<Account> {
    return this.getAccountDetails(id);
  }

  async findByCustomerId(customerId: string): Promise<Account[]> {
    return this.repo.findByCustomerId(customerId);
  }

  async findAllRequests(): Promise<AccountRequest[]> {
    return this.repo.findAllRequests();
  }

  async findRequestById(id: string): Promise<AccountRequest> {
    const request = await this.repo.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Account request ${id} not found`);
    }
    return request;
  }

  async findRequestsByCustomerId(
    customerId: string,
  ): Promise<AccountRequest[]> {
    return this.repo.findRequestsByCustomerId(customerId);
  }

  async findTransactions(
    accountId: string,
    limit?: number,
    offset?: number,
  ): Promise<AccountTransaction[]> {
    // Verify account exists
    const account = await this.repo.findById(accountId);
    if (!account) {
      throw new NotFoundException(`Account ${accountId} not found`);
    }
    return this.repo.findTransactionsByAccountId(accountId, limit, offset);
  }

  // ═══════════════════════════════════════════════════════════════════
  //  PRIVATE HELPERS
  // ═══════════════════════════════════════════════════════════════════

  private assertAccountActive(account: Account): void {
    if (account.status === AccountStatus.CLOSED) {
      throw new BadRequestException(
        `Account ${account.accountNumber} is closed`,
      );
    }
    if (account.status === AccountStatus.FROZEN) {
      throw new BadRequestException(
        `Account ${account.accountNumber} is frozen. Contact your bank.`,
      );
    }
    if (account.status === AccountStatus.INACTIVE) {
      throw new BadRequestException(
        `Account ${account.accountNumber} is inactive`,
      );
    }
  }

  private async invalidateCache(accountId: string): Promise<void> {
    try {
      await this.redisService.del(`${AccountService.CACHE_PREFIX}${accountId}`);
    } catch (error) {
      this.logger.warn(`Failed to invalidate cache for account ${accountId}`, error);
    }
  }

  private async publishEvent(
    topic: string,
    key: string,
    payload: { eventType: string; data: Record<string, any> },
  ): Promise<void> {
    try {
      await this.kafkaProducer.produce({
        topic,
        messages: [
          {
            key,
            value: JSON.stringify({
              eventId: uuidv4(),
              eventType: payload.eventType,
              timestamp: new Date().toISOString(),
              source: 'account-service',
              data: payload.data,
            }),
          },
        ],
      });
    } catch (error) {
      // Log but do not throw — event publishing should not break the main flow
      this.logger.error(
        `Failed to publish event ${payload.eventType}`,
        error,
      );
    }
  }

  private generateAccountNumber(): string {
    const prefix = 'ACC';
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, '0');
    return `${prefix}${timestamp}${random}`;
  }

  private generateRequestNumber(): string {
    const prefix = 'REQ';
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, '0');
    return `${prefix}${timestamp}${random}`;
  }

  /**
   * Wraps an operation in an OpenTelemetry span with automatic error recording.
   */
  private async withSpan<T>(
    spanName: string,
    fn: (span: ReturnType<Tracer['startSpan']>) => Promise<T>,
  ): Promise<T> {
    const span = this.tracer.startSpan(spanName);
    try {
      const result = await fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error: any) {
      span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
      span.recordException(error);
      throw error;
    } finally {
      span.end();
    }
  }
}
