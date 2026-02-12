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
import { LoanRepository } from './loan.repository';
import { KafkaProducerService } from '../kafka/kafka.producer.service';
import { RedisService } from '../redis/redis.service';

import { Loan, LoanStatus } from './entities/loan.entity';
import { LoanDocument } from './entities/loan-document.entity';
import { LoanPayment, PaymentStatus } from '../loan-payment/entities/loan-payment.entity';

import { ApplyLoanInput } from './dto/apply-loan.input';
import { ApproveLoanInput } from './dto/approve-loan.input';
import { UploadDocumentInput } from './dto/upload-document.input';
import { RepayLoanInput } from './dto/repay-loan.input';
import { LoanOutstandingResponse } from './dto/loan-outstanding.response';

@Injectable()
export class LoanService {
  private readonly logger = new Logger(LoanService.name);
  private readonly tracer: Tracer;

  private static readonly CACHE_PREFIX = 'loan:';
  private static readonly CACHE_TTL = 300;

  constructor(
    private readonly repo: LoanRepository,
    private readonly kafkaProducer: KafkaProducerService,
    private readonly redisService: RedisService,
    @Inject(PUB_SUB) private readonly pubSub: RedisPubSub,
  ) {
    this.tracer = trace.getTracer('loan-service');
  }

  // ═══════════════════════════════════════════════════════════════════
  //  1. APPLY LOAN
  // ═══════════════════════════════════════════════════════════════════

  async applyLoan(input: ApplyLoanInput, userId: string): Promise<Loan> {
    return this.withSpan('LoanService.applyLoan', async (span) => {
      span.setAttribute('accountId', input.accountId);
      span.setAttribute('loanType', input.loanType);
      span.setAttribute('principalAmount', input.principalAmount);

      // ── Event-driven validation via local read model ──
      const accountModel = await this.repo.findAccountReadModel(input.accountId);
      if (!accountModel) {
        throw new BadRequestException(
          `Account ${input.accountId} is not known to the Loan Service. ` +
            'The account may not exist or events have not been received yet.',
        );
      }
      if (accountModel.status !== 'ACTIVE') {
        throw new BadRequestException(
          `Account ${input.accountId} is ${accountModel.status}. Loans can only be applied against ACTIVE accounts.`,
        );
      }
      if (accountModel.customerId !== input.customerId) {
        throw new BadRequestException(
          'The specified account does not belong to this customer.',
        );
      }

      const loanNumber = this.generateLoanNumber();
      const monthlyPayment = this.calculateMonthlyPayment(
        input.principalAmount,
        input.interestRate,
        input.termMonths,
      );

      const loan = await this.repo.createLoan({
        loanNumber,
        loanType: input.loanType,
        principalAmount: input.principalAmount,
        interestRate: input.interestRate,
        termMonths: input.termMonths,
        monthlyPayment,
        accountId: input.accountId,
        customerId: input.customerId,
        purpose: input.purpose,
        status: LoanStatus.PENDING,
      });

      span.setAttribute('loanId', loan.id);
      span.setAttribute('loanNumber', loan.loanNumber);

      this.logger.log(
        `Loan application ${loan.loanNumber} submitted by user ${userId} ` +
          `for ${input.principalAmount} at ${input.interestRate}% over ${input.termMonths}mo`,
      );

      // Notify bankers in real-time about the new loan application
      this.pubSub.publish('NEW_LOAN_APPLICATION', {
        newLoanApplication: loan,
      }).catch((err) =>
        this.logger.warn('Failed to publish new loan application subscription event', err),
      );

      setImmediate(() =>
        this.publishEvent('loan.events', loan.id, {
          eventType: 'LOAN_APPLIED',
          data: {
            loanId: loan.id,
            loanNumber: loan.loanNumber,
            accountId: loan.accountId,
            customerId: loan.customerId,
            loanType: loan.loanType,
            principalAmount: Number(loan.principalAmount),
          },
        }),
      );

      return loan;
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  2. UPLOAD LOAN DOCUMENTS
  // ═══════════════════════════════════════════════════════════════════

  async uploadDocument(
    input: UploadDocumentInput,
    userId: string,
  ): Promise<LoanDocument> {
    return this.withSpan('LoanService.uploadDocument', async (span) => {
      span.setAttribute('loanId', input.loanId);
      span.setAttribute('documentType', input.documentType);

      const loan = await this.repo.findById(input.loanId);
      if (!loan) {
        throw new NotFoundException(`Loan ${input.loanId} not found`);
      }
      if (loan.status !== LoanStatus.PENDING) {
        throw new BadRequestException(
          `Documents can only be uploaded for loans in PENDING status (current: ${loan.status})`,
        );
      }

      const doc = await this.repo.createDocument({
        loanId: input.loanId,
        documentType: input.documentType,
        fileName: input.fileName,
        fileUrl: input.fileUrl,
        fileSizeBytes: input.fileSizeBytes,
        mimeType: input.mimeType,
        uploadedBy: userId,
      });

      span.setAttribute('documentId', doc.id);
      this.logger.log(
        `Document ${doc.id} (${input.documentType}) uploaded for loan ${loan.loanNumber}`,
      );

      return doc;
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  3. APPROVE / REJECT LOAN
  // ═══════════════════════════════════════════════════════════════════

  async approveLoan(
    input: ApproveLoanInput,
    bankerId: string,
  ): Promise<Loan> {
    return this.withSpan('LoanService.approveLoan', async (span) => {
      span.setAttribute('loanId', input.loanId);
      span.setAttribute('approved', input.approved);
      span.setAttribute('bankerId', bankerId);

      const loan = await this.repo.findById(input.loanId);
      if (!loan) {
        throw new NotFoundException(`Loan ${input.loanId} not found`);
      }
      if (loan.status !== LoanStatus.PENDING) {
        throw new ConflictException(
          `Loan is already ${loan.status.toLowerCase()} and cannot be reviewed`,
        );
      }

      // Re-validate account eligibility at approval time
      const accountModel = await this.repo.findAccountReadModel(loan.accountId);
      if (!accountModel || accountModel.status !== 'ACTIVE') {
        throw new BadRequestException(
          `Account ${loan.accountId} is no longer active. Loan cannot be approved.`,
        );
      }

      if (!input.approved) {
        // ── Rejection ──
        await this.repo.updateLoan(loan.id, {
          status: LoanStatus.REJECTED,
          reviewedBy: bankerId,
          reviewNotes: input.notes,
        });

        this.logger.log(`Loan ${loan.loanNumber} rejected by ${bankerId}`);
        const updated = await this.repo.findById(loan.id);
        await this.invalidateCache(loan.id);

        // Publish real-time subscription event
        this.pubSub.publish('LOAN_STATUS_UPDATED', {
          loanStatusUpdated: updated,
        }).catch((err) =>
          this.logger.warn('Failed to publish loan status subscription event', err),
        );

        return updated!;
      }

      // ── Approval + Auto-disbursement (atomic) ──
      return this.repo.executeInTransaction(async (queryRunner) => {
        const lockedLoan = await this.repo.findByIdForUpdate(loan.id, queryRunner);
        if (!lockedLoan || lockedLoan.status !== LoanStatus.PENDING) {
          throw new ConflictException('Loan state changed during processing');
        }

        await this.repo.updateLoan(
          loan.id,
          {
            status: LoanStatus.DISBURSED,
            disbursedAmount: lockedLoan.principalAmount,
            outstandingAmount: lockedLoan.principalAmount,
            disbursementDate: new Date(),
            reviewedBy: bankerId,
            reviewNotes: input.notes,
          },
          queryRunner,
        );

        span.setAttribute('disbursedAmount', Number(lockedLoan.principalAmount));

        this.logger.log(
          `Loan ${loan.loanNumber} approved and disbursed: ${lockedLoan.principalAmount}`,
        );

        setImmediate(async () => {
          await this.invalidateCache(loan.id);

          await this.publishEvent('loan.events', loan.id, {
            eventType: 'LOAN_APPROVED',
            data: {
              loanId: loan.id,
              loanNumber: loan.loanNumber,
              bankerId,
              principalAmount: Number(lockedLoan.principalAmount),
            },
          });

          await this.publishEvent('loan.events', loan.id, {
            eventType: 'LOAN_DISBURSED',
            data: {
              loanId: loan.id,
              loanNumber: loan.loanNumber,
              accountId: loan.accountId,
              customerId: loan.customerId,
              disbursedAmount: Number(lockedLoan.principalAmount),
              currency: accountModel?.currency || 'USD',
            },
          });
        });

        const updated = await this.repo.findById(loan.id);

        // Publish real-time subscription event
        this.pubSub.publish('LOAN_STATUS_UPDATED', {
          loanStatusUpdated: updated,
        }).catch((err) =>
          this.logger.warn('Failed to publish loan status subscription event', err),
        );

        return updated!;
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  4. GET LOAN OUTSTANDING
  // ═══════════════════════════════════════════════════════════════════

  async getLoanOutstanding(loanId: string): Promise<LoanOutstandingResponse> {
    return this.withSpan('LoanService.getLoanOutstanding', async (span) => {
      span.setAttribute('loanId', loanId);

      const loan = await this.getLoanDetails(loanId);

      if (
        loan.status === LoanStatus.PENDING ||
        loan.status === LoanStatus.REJECTED
      ) {
        throw new BadRequestException(
          `Loan is ${loan.status.toLowerCase()}. No outstanding balance to report.`,
        );
      }

      const totalRepaid = await this.repo.sumPaymentsByLoanId(loanId);
      const outstanding = Math.max(
        0,
        Math.round((Number(loan.disbursedAmount) - totalRepaid) * 100) / 100,
      );
      const remainingPayments =
        Number(loan.monthlyPayment) > 0
          ? Math.ceil(outstanding / Number(loan.monthlyPayment))
          : 0;

      return {
        loanId: loan.id,
        loanNumber: loan.loanNumber,
        principalAmount: Number(loan.principalAmount),
        disbursedAmount: Number(loan.disbursedAmount),
        outstandingAmount: outstanding,
        totalRepaid,
        interestRate: Number(loan.interestRate),
        monthlyPayment: Number(loan.monthlyPayment),
        termMonths: loan.termMonths,
        remainingPayments,
        status: loan.status,
        asOf: new Date(),
      };
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  5. REPAY LOAN
  // ═══════════════════════════════════════════════════════════════════

  async repayLoan(input: RepayLoanInput, userId: string): Promise<LoanPayment> {
    return this.withSpan('LoanService.repayLoan', async (span) => {
      span.setAttribute('loanId', input.loanId);
      span.setAttribute('amount', input.amount);

      return this.repo.executeInTransaction(async (queryRunner) => {
        const loan = await this.repo.findByIdForUpdate(input.loanId, queryRunner);
        if (!loan) {
          throw new NotFoundException(`Loan ${input.loanId} not found`);
        }

        if (
          loan.status !== LoanStatus.DISBURSED &&
          loan.status !== LoanStatus.ACTIVE
        ) {
          throw new BadRequestException(
            `Loan is ${loan.status.toLowerCase()} and cannot accept repayments`,
          );
        }

        const currentOutstanding = Number(loan.outstandingAmount);
        const repayAmount = Number(input.amount);

        if (repayAmount > currentOutstanding) {
          throw new BadRequestException(
            `Repayment amount (${repayAmount}) exceeds outstanding balance (${currentOutstanding})`,
          );
        }

        // Split repayment into principal and interest portions
        // Simplified: interest portion = monthly interest on outstanding, rest goes to principal
        const monthlyInterestRate = Number(loan.interestRate) / 100 / 12;
        const interestPortion = Math.round(currentOutstanding * monthlyInterestRate * 100) / 100;
        const principalPortion = Math.round((repayAmount - Math.min(interestPortion, repayAmount)) * 100) / 100;
        const actualInterest = Math.round(Math.min(interestPortion, repayAmount) * 100) / 100;

        const newOutstanding = Math.round((currentOutstanding - repayAmount) * 100) / 100;
        const newTotalRepaid = Math.round((Number(loan.totalRepaid) + repayAmount) * 100) / 100;

        // Create payment record
        const payment = await this.repo.createPayment(
          {
            loanId: loan.id,
            amount: repayAmount,
            principalPortion,
            interestPortion: actualInterest,
            paymentDate: new Date(),
            status: PaymentStatus.COMPLETED,
          },
          queryRunner,
        );

        // Determine new loan status
        const newStatus =
          newOutstanding <= 0 ? LoanStatus.CLOSED : LoanStatus.ACTIVE;

        await this.repo.updateLoan(
          loan.id,
          {
            outstandingAmount: Math.max(0, newOutstanding),
            totalRepaid: newTotalRepaid,
            status: newStatus,
          },
          queryRunner,
        );

        span.setAttribute('paymentId', payment.id);
        span.setAttribute('newOutstanding', newOutstanding);
        span.setAttribute('newStatus', newStatus);

        this.logger.log(
          `Loan ${loan.loanNumber} repayment: ${repayAmount}. ` +
            `Outstanding: ${currentOutstanding} → ${Math.max(0, newOutstanding)}`,
        );

        setImmediate(async () => {
          await this.invalidateCache(loan.id);
          await this.publishEvent('loan.events', loan.id, {
            eventType: 'LOAN_REPAID',
            data: {
              loanId: loan.id,
              loanNumber: loan.loanNumber,
              paymentId: payment.id,
              amount: repayAmount,
              principalPortion,
              interestPortion: actualInterest,
              outstandingAfter: Math.max(0, newOutstanding),
              accountId: loan.accountId,
              customerId: loan.customerId,
              loanClosed: newStatus === LoanStatus.CLOSED,
            },
          });
        });

        return payment;
      });
    });
  }

  // ═══════════════════════════════════════════════════════════════════
  //  LISTING / QUERY HELPERS  (with Redis cache)
  // ═══════════════════════════════════════════════════════════════════

  async getLoanDetails(id: string): Promise<Loan> {
    return this.withSpan('LoanService.getLoanDetails', async (span) => {
      span.setAttribute('loanId', id);

      const cacheKey = `${LoanService.CACHE_PREFIX}${id}`;
      const cached = await this.redisService.get(cacheKey);
      if (cached) {
        span.setAttribute('cache', 'HIT');
        return JSON.parse(cached) as Loan;
      }

      span.setAttribute('cache', 'MISS');
      const loan = await this.repo.findById(id);
      if (!loan) {
        throw new NotFoundException(`Loan with ID ${id} not found`);
      }

      await this.redisService.set(cacheKey, JSON.stringify(loan), LoanService.CACHE_TTL);
      return loan;
    });
  }

  async findAll(): Promise<Loan[]> {
    return this.repo.findAll();
  }

  async findById(id: string): Promise<Loan> {
    return this.getLoanDetails(id);
  }

  async findByCustomerId(customerId: string): Promise<Loan[]> {
    return this.repo.findByCustomerId(customerId);
  }

  async findByAccountId(accountId: string): Promise<Loan[]> {
    return this.repo.findByAccountId(accountId);
  }

  async findDocumentsByLoanId(loanId: string): Promise<LoanDocument[]> {
    const loan = await this.repo.findById(loanId);
    if (!loan) throw new NotFoundException(`Loan ${loanId} not found`);
    return this.repo.findDocumentsByLoanId(loanId);
  }

  async findPaymentsByLoanId(loanId: string): Promise<LoanPayment[]> {
    return this.repo.findPaymentsByLoanId(loanId);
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

  /**
   * Standard amortization formula:
   *   M = P * [r(1+r)^n] / [(1+r)^n - 1]
   * where P = principal, r = monthly rate, n = term months
   */
  private calculateMonthlyPayment(
    principal: number,
    annualRate: number,
    termMonths: number,
  ): number {
    const monthlyRate = annualRate / 100 / 12;
    if (monthlyRate === 0) {
      return Math.round((principal / termMonths) * 100) / 100;
    }
    const factor = Math.pow(1 + monthlyRate, termMonths);
    const payment = (principal * monthlyRate * factor) / (factor - 1);
    return Math.round(payment * 100) / 100;
  }

  private async invalidateCache(loanId: string): Promise<void> {
    try {
      await this.redisService.del(`${LoanService.CACHE_PREFIX}${loanId}`);
    } catch (error) {
      this.logger.warn(`Failed to invalidate cache for loan ${loanId}`, error);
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
              source: 'loan-service',
              data: payload.data,
            }),
          },
        ],
      });
    } catch (error) {
      this.logger.error(`Failed to publish ${payload.eventType}`, error);
    }
  }

  private generateLoanNumber(): string {
    const prefix = 'LN';
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `${prefix}${timestamp}${random}`;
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
