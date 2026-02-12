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
import { CardRepository } from './card.repository';
import { KafkaProducerService } from '../kafka/kafka.producer.service';
import { RedisService } from '../redis/redis.service';

import { Card, CardType, CardStatus } from './entities/card.entity';
import { CardApplication, ApplicationStatus } from './entities/card-application.entity';
import {
  CardTransaction,
  TransactionType,
  TransactionStatus,
} from '../transaction/entities/transaction.entity';

import { ApplyCardInput } from './dto/apply-card.input';
import { ApproveCardInput } from './dto/approve-card.input';
import { UpdateCardInput } from './dto/update-card.input';
import { CloseCardInput } from './dto/close-card.input';
import { CardUsageInput } from './dto/card-usage.input';
import { CardRepaymentInput } from './dto/card-repayment.input';

@Injectable()
export class CardService {
  private readonly logger = new Logger(CardService.name);
  private readonly tracer: Tracer;

  private static readonly CACHE_PREFIX = 'card:';
  private static readonly CACHE_TTL = 300;

  constructor(
    private readonly repo: CardRepository,
    private readonly kafkaProducer: KafkaProducerService,
    private readonly redisService: RedisService,
    @Inject(PUB_SUB) private readonly pubSub: RedisPubSub,
  ) {
    this.tracer = trace.getTracer('card-service');
  }

  // ═══════════════════════════════════════════════════════════════════
  //  1. APPLY CARD
  // ═══════════════════════════════════════════════════════════════════

  async applyCard(input: ApplyCardInput, userId: string): Promise<CardApplication> {
    return this.withSpan('CardService.applyCard', async (span) => {
      span.setAttribute('accountId', input.accountId);
      span.setAttribute('cardType', input.cardType);

      // Event-driven validation via local read model
      const accountModel = await this.repo.findAccountReadModel(input.accountId);
      if (!accountModel) {
        throw new BadRequestException(
          `Account ${input.accountId} is not known to the Card Service. ` +
            'The account may not exist or events have not been received yet.',
        );
      }
      if (accountModel.status !== 'ACTIVE') {
        throw new BadRequestException(
          `Account ${input.accountId} is ${accountModel.status}. Cards can only be issued for ACTIVE accounts.`,
        );
      }
      if (accountModel.customerId !== input.customerId) {
        throw new BadRequestException(
          'The specified account does not belong to this customer.',
        );
      }

      if (input.cardType === CardType.CREDIT && !input.requestedCreditLimit) {
        throw new BadRequestException(
          'Credit limit is required for credit card applications.',
        );
      }

      const applicationNumber = this.generateApplicationNumber();
      const application = await this.repo.createApplication({
        applicationNumber,
        cardType: input.cardType,
        accountId: input.accountId,
        customerId: input.customerId,
        requestedCreditLimit: input.requestedCreditLimit,
        status: ApplicationStatus.PENDING,
      });

      span.setAttribute('applicationId', application.id);
      this.logger.log(
        `Card application ${application.applicationNumber} submitted for account ${input.accountId}`,
      );

      // Notify bankers in real-time about the new card application
      this.pubSub.publish('NEW_CARD_APPLICATION', {
        newCardApplication: application,
      }).catch((err) =>
        this.logger.warn('Failed to publish new card application subscription event', err),
      );

      return application;
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  2. APPROVE / REJECT
  // ═══════════════════════════════════════════════════════════════════

  async approveCard(
    input: ApproveCardInput,
    bankerId: string,
  ): Promise<CardApplication> {
    return this.withSpan('CardService.approveCard', async (span) => {
      span.setAttribute('applicationId', input.applicationId);
      span.setAttribute('approved', input.approved);
      span.setAttribute('bankerId', bankerId);

      const application = await this.repo.findApplicationById(input.applicationId);
      if (!application) {
        throw new NotFoundException(
          `Card application ${input.applicationId} not found`,
        );
      }
      if (application.status !== ApplicationStatus.PENDING) {
        throw new ConflictException(
          `Application is already ${application.status.toLowerCase()} and cannot be reviewed`,
        );
      }

      // Re-validate account eligibility
      const accountModel = await this.repo.findAccountReadModel(application.accountId);
      if (!accountModel || accountModel.status !== 'ACTIVE') {
        throw new BadRequestException(
          `Account ${application.accountId} is no longer active. Card cannot be issued.`,
        );
      }

      if (!input.approved) {
        // ── Rejection ──
        await this.repo.updateApplication(application.id, {
          status: ApplicationStatus.REJECTED,
          reviewedBy: bankerId,
          reviewNotes: input.notes,
        });

        this.logger.log(
          `Card application ${application.applicationNumber} rejected by ${bankerId}`,
        );
        const updated = await this.repo.findApplicationById(application.id);

        // Publish real-time subscription event
        this.pubSub.publish('CARD_APPLICATION_UPDATED', {
          cardApplicationUpdated: updated,
        }).catch((err) =>
          this.logger.warn('Failed to publish card application subscription event', err),
        );

        return updated!;
      }

      // ── Approval + Card Creation (atomic) ──
      return this.repo.executeInTransaction(async (queryRunner) => {
        const creditLimit =
          application.cardType === CardType.CREDIT
            ? input.creditLimit || Number(application.requestedCreditLimit)
            : undefined;

        const card = await this.repo.createCard(
          {
            cardNumber: this.generateCardNumber(),
            cardType: application.cardType,
            expiryDate: this.generateExpiryDate(),
            status: CardStatus.ACTIVE,
            creditLimit: creditLimit,
            availableLimit: creditLimit,
            dailyLimit: input.dailyLimit,
            isContactless: true,
            accountId: application.accountId,
            customerId: application.customerId,
          },
          queryRunner,
        );

        await this.repo.updateApplication(
          application.id,
          {
            status: ApplicationStatus.APPROVED,
            reviewedBy: bankerId,
            reviewNotes: input.notes,
            cardId: card.id,
          },
          queryRunner,
        );

        span.setAttribute('cardId', card.id);
        span.setAttribute('cardNumber', card.cardNumber);

        this.logger.log(
          `Card application ${application.applicationNumber} approved → Card ${card.cardNumber} created`,
        );

        setImmediate(() =>
          this.publishEvent('card.events', card.id, {
            eventType: 'CARD_APPROVED',
            data: {
              applicationId: application.id,
              cardId: card.id,
              cardNumber: card.cardNumber,
              cardType: card.cardType,
              accountId: card.accountId,
              customerId: card.customerId,
              creditLimit: creditLimit ? Number(creditLimit) : null,
              bankerId,
            },
          }),
        );

        const updated = await this.repo.findApplicationById(application.id);

        // Publish real-time subscription event
        this.pubSub.publish('CARD_APPLICATION_UPDATED', {
          cardApplicationUpdated: updated,
        }).catch((err) =>
          this.logger.warn('Failed to publish card application subscription event', err),
        );

        return updated!;
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  3. UPDATE CARD
  // ═══════════════════════════════════════════════════════════════════

  async updateCard(input: UpdateCardInput, bankerId: string): Promise<Card> {
    return this.withSpan('CardService.updateCard', async (span) => {
      span.setAttribute('cardId', input.id);

      const card = await this.repo.findById(input.id);
      if (!card) {
        throw new NotFoundException(`Card ${input.id} not found`);
      }
      if (card.status === CardStatus.CANCELLED) {
        throw new BadRequestException('Cannot update a cancelled card');
      }

      const { id, ...updates } = input;
      const filteredUpdates: Partial<Card> = {};

      if (updates.status !== undefined) filteredUpdates.status = updates.status;
      if (updates.isContactless !== undefined) filteredUpdates.isContactless = updates.isContactless;
      if (updates.dailyLimit !== undefined) filteredUpdates.dailyLimit = updates.dailyLimit;

      if (updates.creditLimit !== undefined) {
        if (card.cardType !== CardType.CREDIT) {
          throw new BadRequestException(
            'Credit limit can only be set on credit cards',
          );
        }
        const used = Number(card.creditLimit || 0) - Number(card.availableLimit || 0);
        filteredUpdates.creditLimit = updates.creditLimit;
        filteredUpdates.availableLimit = Math.max(0, updates.creditLimit - used);
      }

      await this.repo.updateCard(id, filteredUpdates);
      await this.invalidateCache(id);

      this.logger.log(`Card ${card.cardNumber} updated by ${bankerId}`);

      const updated = await this.repo.findById(id);
      return updated!;
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  4. CLOSE CARD
  // ═══════════════════════════════════════════════════════════════════

  async closeCard(input: CloseCardInput, bankerId: string): Promise<Card> {
    return this.withSpan('CardService.closeCard', async (span) => {
      span.setAttribute('cardId', input.cardId);

      const card = await this.repo.findById(input.cardId);
      if (!card) {
        throw new NotFoundException(`Card ${input.cardId} not found`);
      }
      if (card.status === CardStatus.CANCELLED) {
        throw new ConflictException('Card is already cancelled');
      }

      // Check for outstanding balance on credit cards
      if (card.cardType === CardType.CREDIT) {
        const outstanding =
          Number(card.creditLimit || 0) - Number(card.availableLimit || 0);
        if (outstanding > 0.01) {
          throw new BadRequestException(
            `Card has outstanding balance of ${outstanding.toFixed(2)}. Please clear the balance before closing.`,
          );
        }
      }

      await this.repo.updateCard(input.cardId, {
        status: CardStatus.CANCELLED,
        closureReason: input.reason,
        availableLimit: card.cardType === CardType.CREDIT ? 0 : card.availableLimit,
      });
      await this.invalidateCache(input.cardId);

      this.logger.log(`Card ${card.cardNumber} closed by ${bankerId}`);

      setImmediate(() =>
        this.publishEvent('card.events', card.id, {
          eventType: 'CARD_CLOSED',
          data: {
            cardId: card.id,
            cardNumber: card.cardNumber,
            accountId: card.accountId,
            customerId: card.customerId,
            reason: input.reason,
          },
        }),
      );

      const updated = await this.repo.findById(input.cardId);
      return updated!;
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  5. CARD USAGE (purchase / withdrawal)
  // ═══════════════════════════════════════════════════════════════════

  async cardUsage(input: CardUsageInput, userId: string): Promise<CardTransaction> {
    return this.withSpan('CardService.cardUsage', async (span) => {
      span.setAttribute('cardId', input.cardId);
      span.setAttribute('amount', input.amount);
      span.setAttribute('merchantName', input.merchantName);

      return this.repo.executeInTransaction(async (queryRunner) => {
        const card = await this.repo.findByIdForUpdate(input.cardId, queryRunner);
        if (!card) {
          throw new NotFoundException(`Card ${input.cardId} not found`);
        }
        if (card.status !== CardStatus.ACTIVE) {
          throw new BadRequestException(
            `Card is ${card.status.toLowerCase()} and cannot be used for transactions`,
          );
        }

        const amount = Number(input.amount);

        // Daily limit check
        if (card.dailyLimit && amount > Number(card.dailyLimit)) {
          throw new BadRequestException(
            `Transaction amount ${amount} exceeds daily limit ${card.dailyLimit}`,
          );
        }

        let balanceBefore: number | undefined;
        let balanceAfter: number | undefined;

        if (card.cardType === CardType.CREDIT) {
          // Credit card: reduce available limit
          const available = Number(card.availableLimit || 0);
          if (amount > available) {
            throw new BadRequestException(
              `Insufficient credit limit. Available: ${available.toFixed(2)}, Requested: ${amount.toFixed(2)}`,
            );
          }
          balanceBefore = available;
          balanceAfter = Math.round((available - amount) * 100) / 100;

          await this.repo.updateCard(
            card.id,
            {
              availableLimit: balanceAfter,
              totalSpent: Math.round((Number(card.totalSpent) + amount) * 100) / 100,
            },
            queryRunner,
          );
        } else {
          // Debit / Prepaid: just record the transaction, account balance updated via event
          await this.repo.updateCard(
            card.id,
            {
              totalSpent: Math.round((Number(card.totalSpent) + amount) * 100) / 100,
            },
            queryRunner,
          );
        }

        const transaction = await this.repo.createTransaction(
          {
            cardId: card.id,
            amount,
            merchantName: input.merchantName,
            transactionType: input.transactionType,
            status: TransactionStatus.COMPLETED,
            balanceBefore,
            balanceAfter,
            transactionDate: new Date(),
            description: input.description,
          },
          queryRunner,
        );

        span.setAttribute('transactionId', transaction.id);

        this.logger.log(
          `Card ${card.cardNumber} usage: ${amount} at ${input.merchantName}`,
        );

        setImmediate(async () => {
          await this.invalidateCache(card.id);
          await this.publishEvent('card.events', card.id, {
            eventType: 'CARD_USAGE',
            data: {
              transactionId: transaction.id,
              cardId: card.id,
              cardNumber: card.cardNumber,
              cardType: card.cardType,
              accountId: card.accountId,
              customerId: card.customerId,
              amount,
              merchantName: input.merchantName,
              transactionType: input.transactionType,
            },
          });
        });

        return transaction;
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  6. CARD REPAYMENT (credit card only)
  // ═══════════════════════════════════════════════════════════════════

  async cardRepayment(
    input: CardRepaymentInput,
    userId: string,
  ): Promise<CardTransaction> {
    return this.withSpan('CardService.cardRepayment', async (span) => {
      span.setAttribute('cardId', input.cardId);
      span.setAttribute('amount', input.amount);

      return this.repo.executeInTransaction(async (queryRunner) => {
        const card = await this.repo.findByIdForUpdate(input.cardId, queryRunner);
        if (!card) {
          throw new NotFoundException(`Card ${input.cardId} not found`);
        }
        if (card.cardType !== CardType.CREDIT) {
          throw new BadRequestException(
            'Repayments are only applicable to credit cards',
          );
        }
        if (
          card.status !== CardStatus.ACTIVE &&
          card.status !== CardStatus.BLOCKED
        ) {
          throw new BadRequestException(
            `Card is ${card.status.toLowerCase()} and cannot accept repayments`,
          );
        }

        const amount = Number(input.amount);
        const currentLimit = Number(card.creditLimit || 0);
        const currentAvailable = Number(card.availableLimit || 0);
        const outstandingBalance = Math.round((currentLimit - currentAvailable) * 100) / 100;

        if (amount > outstandingBalance) {
          throw new BadRequestException(
            `Repayment amount (${amount}) exceeds outstanding balance (${outstandingBalance.toFixed(2)})`,
          );
        }

        const newAvailable = Math.round((currentAvailable + amount) * 100) / 100;
        const newTotalRepaid = Math.round((Number(card.totalRepaid) + amount) * 100) / 100;

        await this.repo.updateCard(
          card.id,
          {
            availableLimit: Math.min(newAvailable, currentLimit),
            totalRepaid: newTotalRepaid,
          },
          queryRunner,
        );

        const transaction = await this.repo.createTransaction(
          {
            cardId: card.id,
            amount,
            merchantName: 'CARD REPAYMENT',
            transactionType: TransactionType.REPAYMENT,
            status: TransactionStatus.COMPLETED,
            balanceBefore: currentAvailable,
            balanceAfter: newAvailable,
            transactionDate: new Date(),
            description: `Credit card repayment`,
            referenceId: input.referenceId,
          },
          queryRunner,
        );

        span.setAttribute('transactionId', transaction.id);
        span.setAttribute('newAvailableLimit', newAvailable);

        this.logger.log(
          `Card ${card.cardNumber} repayment: ${amount}. Available: ${currentAvailable} → ${newAvailable}`,
        );

        setImmediate(async () => {
          await this.invalidateCache(card.id);
          await this.publishEvent('card.events', card.id, {
            eventType: 'CARD_REPAYMENT',
            data: {
              transactionId: transaction.id,
              cardId: card.id,
              cardNumber: card.cardNumber,
              accountId: card.accountId,
              customerId: card.customerId,
              amount,
              outstandingAfter: Math.round((currentLimit - newAvailable) * 100) / 100,
            },
          });
        });

        return transaction;
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  LISTING / QUERY HELPERS  (with Redis cache)
  // ═══════════════════════════════════════════════════════════════════

  async getCardDetails(id: string): Promise<Card> {
    return this.withSpan('CardService.getCardDetails', async (span) => {
      span.setAttribute('cardId', id);

      const cacheKey = `${CardService.CACHE_PREFIX}${id}`;
      const cached = await this.redisService.get(cacheKey);
      if (cached) {
        span.setAttribute('cache', 'HIT');
        return JSON.parse(cached) as Card;
      }

      span.setAttribute('cache', 'MISS');
      const card = await this.repo.findById(id);
      if (!card) {
        throw new NotFoundException(`Card with ID ${id} not found`);
      }

      await this.redisService.set(cacheKey, JSON.stringify(card), CardService.CACHE_TTL);
      return card;
    });
  }

  async findAll(): Promise<Card[]> {
    return this.repo.findAll();
  }

  async findById(id: string): Promise<Card> {
    return this.getCardDetails(id);
  }

  async findByCustomerId(customerId: string): Promise<Card[]> {
    return this.repo.findByCustomerId(customerId);
  }

  async findByAccountId(accountId: string): Promise<Card[]> {
    return this.repo.findByAccountId(accountId);
  }

  async findAllApplications(): Promise<CardApplication[]> {
    return this.repo.findAllApplications();
  }

  async findApplicationById(id: string): Promise<CardApplication> {
    const app = await this.repo.findApplicationById(id);
    if (!app) throw new NotFoundException(`Card application ${id} not found`);
    return app;
  }

  async findApplicationsByCustomerId(customerId: string): Promise<CardApplication[]> {
    return this.repo.findApplicationsByCustomerId(customerId);
  }

  async findTransactionsByCardId(cardId: string): Promise<CardTransaction[]> {
    return this.repo.findTransactionsByCardId(cardId);
  }

  // ═══════════════════════════════════════════════════════════════════
  //  ACCOUNT EVENT HANDLERS  (called by Kafka consumer)
  // ═══════════════════════════════════════════════════════════════════

  async handleAccountCreated(data: {
    accountId: string;
    accountNumber: string;
    customerId: string;
    accountType?: string;
  }): Promise<void> {
    this.logger.log(
      `Processing ACCOUNT_CREATED event for account ${data.accountId}`,
    );
    await this.repo.upsertAccountReadModel({
      id: data.accountId,
      accountNumber: data.accountNumber,
      customerId: data.customerId,
      accountType: data.accountType,
      status: 'ACTIVE',
    });
  }

  async handleAccountClosed(data: { accountId: string }): Promise<void> {
    this.logger.log(
      `Processing ACCOUNT_CLOSED event for account ${data.accountId}`,
    );
    await this.repo.updateAccountReadModelStatus(data.accountId, 'CLOSED');
  }

  // ═══════════════════════════════════════════════════════════════════
  //  PRIVATE HELPERS
  // ═══════════════════════════════════════════════════════════════════

  private async invalidateCache(cardId: string): Promise<void> {
    try {
      await this.redisService.del(`${CardService.CACHE_PREFIX}${cardId}`);
    } catch (error) {
      this.logger.warn(`Failed to invalidate cache for card ${cardId}`, error);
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
              source: 'card-service',
              data: payload.data,
            }),
          },
        ],
      });
    } catch (error) {
      this.logger.error(`Failed to publish ${payload.eventType}`, error);
    }
  }

  private generateApplicationNumber(): string {
    const prefix = 'CA';
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `${prefix}${timestamp}${random}`;
  }

  private generateCardNumber(): string {
    const segments = Array.from({ length: 4 }, () =>
      Math.floor(Math.random() * 10000).toString().padStart(4, '0'),
    );
    return segments.join('');
  }

  private generateExpiryDate(): string {
    const now = new Date();
    const expiryYear = now.getFullYear() + 5;
    const expiryMonth = (now.getMonth() + 1).toString().padStart(2, '0');
    return `${expiryMonth}/${expiryYear}`;
  }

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
