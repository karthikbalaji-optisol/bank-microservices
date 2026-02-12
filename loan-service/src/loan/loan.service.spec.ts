import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';

import { LoanService } from './loan.service';
import { LoanRepository } from './loan.repository';
import { KafkaProducerService } from '../kafka/kafka.producer.service';
import { RedisService } from '../redis/redis.service';

import { LoanType, LoanStatus } from './entities/loan.entity';
import { PaymentStatus } from '../loan-payment/entities/loan-payment.entity';

// ─── Mock factories ──────────────────────────────────────────────────

function mockLoan(overrides: Record<string, any> = {}) {
  return {
    id: 'loan-uuid-1',
    loanNumber: 'LN123456789012',
    loanType: LoanType.PERSONAL,
    principalAmount: 50000,
    interestRate: 8.5,
    termMonths: 60,
    monthlyPayment: 1024.67,
    disbursedAmount: 0,
    outstandingAmount: 0,
    totalRepaid: 0,
    accountId: 'acct-uuid-1',
    customerId: 'cust-uuid-1',
    status: LoanStatus.PENDING,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function mockAccountReadModel(overrides: Record<string, any> = {}) {
  return {
    id: 'acct-uuid-1',
    accountNumber: 'ACC000000001',
    customerId: 'cust-uuid-1',
    status: 'ACTIVE',
    ...overrides,
  };
}

function mockPayment(overrides: Record<string, any> = {}) {
  return {
    id: 'pay-uuid-1',
    loanId: 'loan-uuid-1',
    amount: 1024.67,
    principalPortion: 670.5,
    interestPortion: 354.17,
    paymentDate: new Date(),
    status: PaymentStatus.COMPLETED,
    createdAt: new Date(),
    ...overrides,
  };
}

// ─── Test Suite ──────────────────────────────────────────────────────

describe('LoanService', () => {
  let service: LoanService;
  let repo: Record<string, jest.Mock>;
  let kafkaProducer: Record<string, jest.Mock>;
  let redisService: Record<string, jest.Mock>;

  beforeEach(async () => {
    repo = {
      findAll: jest.fn(),
      findById: jest.fn(),
      findByCustomerId: jest.fn(),
      findByAccountId: jest.fn(),
      findByIdForUpdate: jest.fn(),
      createLoan: jest.fn(),
      updateLoan: jest.fn(),
      createDocument: jest.fn(),
      findDocumentsByLoanId: jest.fn(),
      createPayment: jest.fn(),
      findPaymentsByLoanId: jest.fn(),
      sumPaymentsByLoanId: jest.fn(),
      findAccountReadModel: jest.fn(),
      upsertAccountReadModel: jest.fn(),
      updateAccountReadModelStatus: jest.fn(),
      executeInTransaction: jest.fn().mockImplementation(async (fn) => {
        const fakeQueryRunner = {} as any;
        return fn(fakeQueryRunner);
      }),
    };

    kafkaProducer = { produce: jest.fn().mockResolvedValue(undefined) };
    redisService = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      del: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LoanService,
        { provide: LoanRepository, useValue: repo },
        { provide: KafkaProducerService, useValue: kafkaProducer },
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    service = module.get<LoanService>(LoanService);
  });

  // ═══════════════════════════════════════════════════════════════════
  //  applyLoan
  // ═══════════════════════════════════════════════════════════════════

  describe('applyLoan', () => {
    const input = {
      loanType: LoanType.PERSONAL,
      principalAmount: 50000,
      interestRate: 8.5,
      termMonths: 60,
      accountId: 'acct-uuid-1',
      customerId: 'cust-uuid-1',
    };

    it('should create a loan when account is ACTIVE', async () => {
      repo.findAccountReadModel.mockResolvedValue(mockAccountReadModel());
      repo.createLoan.mockResolvedValue(mockLoan());

      const result = await service.applyLoan(input, 'user-1');

      expect(result.status).toBe(LoanStatus.PENDING);
      expect(repo.findAccountReadModel).toHaveBeenCalledWith('acct-uuid-1');
      expect(repo.createLoan).toHaveBeenCalled();
    });

    it('should reject if account is not found in read model', async () => {
      repo.findAccountReadModel.mockResolvedValue(null);

      await expect(service.applyLoan(input, 'user-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject if account is CLOSED', async () => {
      repo.findAccountReadModel.mockResolvedValue(
        mockAccountReadModel({ status: 'CLOSED' }),
      );

      await expect(service.applyLoan(input, 'user-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject if customerId does not match account', async () => {
      repo.findAccountReadModel.mockResolvedValue(
        mockAccountReadModel({ customerId: 'different-customer' }),
      );

      await expect(service.applyLoan(input, 'user-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  //  uploadDocument
  // ═══════════════════════════════════════════════════════════════════

  describe('uploadDocument', () => {
    it('should upload a document for a PENDING loan', async () => {
      repo.findById.mockResolvedValue(mockLoan());
      const doc = { id: 'doc-1', loanId: 'loan-uuid-1', fileName: 'id.pdf' };
      repo.createDocument.mockResolvedValue(doc);

      const result = await service.uploadDocument(
        {
          loanId: 'loan-uuid-1',
          documentType: 'IDENTITY_PROOF' as any,
          fileName: 'id.pdf',
          fileUrl: 's3://bucket/id.pdf',
        },
        'user-1',
      );

      expect(result.id).toBe('doc-1');
    });

    it('should reject upload for non-PENDING loan', async () => {
      repo.findById.mockResolvedValue(mockLoan({ status: LoanStatus.DISBURSED }));

      await expect(
        service.uploadDocument(
          {
            loanId: 'loan-uuid-1',
            documentType: 'IDENTITY_PROOF' as any,
            fileName: 'id.pdf',
            fileUrl: 's3://bucket/id.pdf',
          },
          'user-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  //  approveLoan
  // ═══════════════════════════════════════════════════════════════════

  describe('approveLoan', () => {
    it('should reject a loan when approved=false', async () => {
      repo.findById
        .mockResolvedValueOnce(mockLoan()) // first findById (validation)
        .mockResolvedValueOnce(mockLoan({ status: LoanStatus.REJECTED })); // after updateLoan
      repo.findAccountReadModel.mockResolvedValue(mockAccountReadModel());
      repo.updateLoan.mockResolvedValue(undefined);

      const result = await service.approveLoan(
        { loanId: 'loan-uuid-1', approved: false, notes: 'Insufficient docs' },
        'banker-1',
      );

      expect(result.status).toBe(LoanStatus.REJECTED);
    });

    it('should approve and disburse when approved=true', async () => {
      const disbursedLoan = mockLoan({
        status: LoanStatus.DISBURSED,
        disbursedAmount: 50000,
        outstandingAmount: 50000,
      });

      repo.findById
        .mockResolvedValueOnce(mockLoan()) // initial findById check
        .mockResolvedValueOnce(disbursedLoan); // findById after transaction commit
      repo.findAccountReadModel.mockResolvedValue(mockAccountReadModel());
      repo.findByIdForUpdate.mockResolvedValue(mockLoan());
      repo.updateLoan.mockResolvedValue(undefined);

      const result = await service.approveLoan(
        { loanId: 'loan-uuid-1', approved: true },
        'banker-1',
      );

      expect(result.status).toBe(LoanStatus.DISBURSED);
      expect(result.disbursedAmount).toBe(50000);
    });

    it('should throw ConflictException if loan is not PENDING', async () => {
      repo.findById.mockResolvedValue(mockLoan({ status: LoanStatus.DISBURSED }));

      await expect(
        service.approveLoan({ loanId: 'loan-uuid-1', approved: true }, 'banker-1'),
      ).rejects.toThrow(ConflictException);
    });

    it('should reject approval if account is no longer active', async () => {
      repo.findById.mockResolvedValue(mockLoan());
      repo.findAccountReadModel.mockResolvedValue(
        mockAccountReadModel({ status: 'CLOSED' }),
      );

      await expect(
        service.approveLoan({ loanId: 'loan-uuid-1', approved: true }, 'banker-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  //  getLoanOutstanding
  // ═══════════════════════════════════════════════════════════════════

  describe('getLoanOutstanding', () => {
    it('should return outstanding breakdown for a disbursed loan', async () => {
      repo.findById.mockResolvedValue(
        mockLoan({
          status: LoanStatus.DISBURSED,
          disbursedAmount: 50000,
          outstandingAmount: 50000,
          monthlyPayment: 1024.67,
        }),
      );
      repo.sumPaymentsByLoanId.mockResolvedValue(5000);

      const result = await service.getLoanOutstanding('loan-uuid-1');

      expect(result.outstandingAmount).toBe(45000);
      expect(result.totalRepaid).toBe(5000);
      expect(result.disbursedAmount).toBe(50000);
    });

    it('should throw for PENDING loans', async () => {
      repo.findById.mockResolvedValue(mockLoan());

      await expect(service.getLoanOutstanding('loan-uuid-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  //  repayLoan
  // ═══════════════════════════════════════════════════════════════════

  describe('repayLoan', () => {
    it('should process repayment and update outstanding', async () => {
      repo.findByIdForUpdate.mockResolvedValue(
        mockLoan({
          status: LoanStatus.DISBURSED,
          outstandingAmount: 50000,
          totalRepaid: 0,
        }),
      );
      repo.createPayment.mockResolvedValue(mockPayment());
      repo.updateLoan.mockResolvedValue(undefined);

      const result = await service.repayLoan(
        { loanId: 'loan-uuid-1', amount: 1024.67 },
        'user-1',
      );

      expect(result.amount).toBe(1024.67);
      expect(repo.updateLoan).toHaveBeenCalled();
    });

    it('should close loan when outstanding reaches zero', async () => {
      repo.findByIdForUpdate.mockResolvedValue(
        mockLoan({
          status: LoanStatus.ACTIVE,
          outstandingAmount: 500,
          totalRepaid: 49500,
          interestRate: 0,
        }),
      );
      repo.createPayment.mockResolvedValue(mockPayment({ amount: 500 }));
      repo.updateLoan.mockResolvedValue(undefined);

      await service.repayLoan(
        { loanId: 'loan-uuid-1', amount: 500 },
        'user-1',
      );

      expect(repo.updateLoan).toHaveBeenCalledWith(
        'loan-uuid-1',
        expect.objectContaining({ status: LoanStatus.CLOSED }),
        expect.anything(),
      );
    });

    it('should reject overpayment', async () => {
      repo.findByIdForUpdate.mockResolvedValue(
        mockLoan({
          status: LoanStatus.DISBURSED,
          outstandingAmount: 1000,
        }),
      );

      await expect(
        service.repayLoan({ loanId: 'loan-uuid-1', amount: 2000 }, 'user-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject repayment on non-active loans', async () => {
      repo.findByIdForUpdate.mockResolvedValue(
        mockLoan({ status: LoanStatus.PENDING }),
      );

      await expect(
        service.repayLoan({ loanId: 'loan-uuid-1', amount: 500 }, 'user-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  //  getLoanDetails (caching)
  // ═══════════════════════════════════════════════════════════════════

  describe('getLoanDetails', () => {
    it('should return cached loan on HIT', async () => {
      const loan = mockLoan();
      redisService.get.mockResolvedValue(JSON.stringify(loan));

      const result = await service.getLoanDetails('loan-uuid-1');

      expect(result.id).toBe('loan-uuid-1');
      expect(repo.findById).not.toHaveBeenCalled();
    });

    it('should fetch from DB and cache on MISS', async () => {
      redisService.get.mockResolvedValue(null);
      repo.findById.mockResolvedValue(mockLoan());

      await service.getLoanDetails('loan-uuid-1');

      expect(repo.findById).toHaveBeenCalledWith('loan-uuid-1');
      expect(redisService.set).toHaveBeenCalled();
    });

    it('should throw NotFoundException for missing loan', async () => {
      redisService.get.mockResolvedValue(null);
      repo.findById.mockResolvedValue(null);

      await expect(service.getLoanDetails('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  //  Account event handlers
  // ═══════════════════════════════════════════════════════════════════

  describe('handleAccountCreated', () => {
    it('should upsert the account read model', async () => {
      await service.handleAccountCreated({
        accountId: 'acct-1',
        accountNumber: 'ACC001',
        customerId: 'cust-1',
        accountType: 'SAVINGS',
      });

      expect(repo.upsertAccountReadModel).toHaveBeenCalledWith({
        id: 'acct-1',
        accountNumber: 'ACC001',
        customerId: 'cust-1',
        accountType: 'SAVINGS',
        status: 'ACTIVE',
      });
    });
  });

  describe('handleAccountClosed', () => {
    it('should update the account read model status', async () => {
      await service.handleAccountClosed({ accountId: 'acct-1' });

      expect(repo.updateAccountReadModelStatus).toHaveBeenCalledWith(
        'acct-1',
        'CLOSED',
      );
    });
  });
});
