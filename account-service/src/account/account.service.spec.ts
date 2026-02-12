import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { AccountService } from './account.service';
import { AccountRepository } from './account.repository';
import { KafkaProducerService } from '../kafka/kafka.producer.service';
import { RedisService } from '../redis/redis.service';
import { Account, AccountStatus, AccountType } from './entities/account.entity';
import { AccountRequest } from './entities/account-request.entity';
import { RequestStatus } from './entities/account-request.entity';
import { AccountTransaction, TransactionType } from './entities/account-transaction.entity';

// ─── Mock Factories ──────────────────────────────────────────────────

const mockAccount = (overrides: Partial<Account> = {}): Account => ({
  id: 'acc-uuid-1',
  accountNumber: 'ACC123456780001',
  accountType: AccountType.SAVINGS,
  balance: 1000,
  currency: 'USD',
  status: AccountStatus.ACTIVE,
  customerId: 'cust-uuid-1',
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  ...overrides,
});

const mockAccountRequest = (
  overrides: Partial<AccountRequest> = {},
): AccountRequest => ({
  id: 'req-uuid-1',
  requestNumber: 'REQ123456780001',
  accountType: AccountType.SAVINGS,
  currency: 'USD',
  initialDeposit: 500,
  customerId: 'cust-uuid-1',
  status: RequestStatus.PENDING,
  reviewedBy: null as any,
  reviewNotes: null as any,
  reviewedAt: null as any,
  accountId: null as any,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
  ...overrides,
});

const mockTransaction = (
  overrides: Partial<AccountTransaction> = {},
): AccountTransaction => ({
  id: 'tx-uuid-1',
  accountId: 'acc-uuid-1',
  transactionType: TransactionType.DEPOSIT,
  amount: 200,
  balanceBefore: 1000,
  balanceAfter: 1200,
  description: 'Test deposit',
  referenceId: null as any,
  createdAt: new Date('2025-01-01'),
  ...overrides,
});

// ─── Mock Repository ─────────────────────────────────────────────────

const mockRepo = () => ({
  findAll: jest.fn(),
  findById: jest.fn(),
  findByIdForUpdate: jest.fn(),
  findByAccountNumber: jest.fn(),
  findByCustomerId: jest.fn(),
  createAccount: jest.fn(),
  updateAccount: jest.fn(),
  createRequest: jest.fn(),
  findRequestById: jest.fn(),
  findAllRequests: jest.fn(),
  findRequestsByCustomerId: jest.fn(),
  updateRequest: jest.fn(),
  createTransaction: jest.fn(),
  findTransactionsByAccountId: jest.fn(),
  executeInTransaction: jest.fn(),
});

const mockKafkaProducer = () => ({
  produce: jest.fn().mockResolvedValue(undefined),
});

const mockRedisService = () => ({
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(undefined),
  del: jest.fn().mockResolvedValue(undefined),
  exists: jest.fn().mockResolvedValue(false),
});

// ─── Test Suite ──────────────────────────────────────────────────────

describe('AccountService', () => {
  let service: AccountService;
  let repo: ReturnType<typeof mockRepo>;
  let kafka: ReturnType<typeof mockKafkaProducer>;
  let redis: ReturnType<typeof mockRedisService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountService,
        { provide: AccountRepository, useFactory: mockRepo },
        { provide: KafkaProducerService, useFactory: mockKafkaProducer },
        { provide: RedisService, useFactory: mockRedisService },
      ],
    }).compile();

    service = module.get<AccountService>(AccountService);
    repo = module.get(AccountRepository);
    kafka = module.get(KafkaProducerService);
    redis = module.get(RedisService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ── Request Account ──────────────────────────────────────────────

  describe('requestAccount', () => {
    it('should create a pending account request', async () => {
      const input = {
        accountType: AccountType.SAVINGS,
        currency: 'USD',
        initialDeposit: 500,
        customerId: 'cust-uuid-1',
      };

      const expectedRequest = mockAccountRequest();
      repo.createRequest.mockResolvedValue(expectedRequest);

      const result = await service.requestAccount(input, 'user-uuid-1');

      expect(repo.createRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          accountType: AccountType.SAVINGS,
          currency: 'USD',
          initialDeposit: 500,
          customerId: 'cust-uuid-1',
          status: RequestStatus.PENDING,
        }),
      );
      expect(result).toEqual(expectedRequest);
    });

    it('should reject negative initial deposits', async () => {
      const input = {
        accountType: AccountType.SAVINGS,
        customerId: 'cust-uuid-1',
        initialDeposit: -100,
      };

      await expect(
        service.requestAccount(input, 'user-uuid-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ── Approve / Reject Account ─────────────────────────────────────

  describe('approveAccount', () => {
    it('should throw NotFoundException for unknown request', async () => {
      repo.findRequestById.mockResolvedValue(null);

      await expect(
        service.approveAccount(
          { requestId: 'invalid', approved: true },
          'banker-1',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException for already processed requests', async () => {
      repo.findRequestById.mockResolvedValue(
        mockAccountRequest({ status: RequestStatus.APPROVED }),
      );

      await expect(
        service.approveAccount(
          { requestId: 'req-uuid-1', approved: true },
          'banker-1',
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should reject a request successfully', async () => {
      const request = mockAccountRequest();
      repo.findRequestById
        .mockResolvedValueOnce(request) // first call: lookup
        .mockResolvedValueOnce(
          mockAccountRequest({ status: RequestStatus.REJECTED }),
        ); // second call: return updated

      const result = await service.approveAccount(
        { requestId: 'req-uuid-1', approved: false, notes: 'Incomplete docs' },
        'banker-1',
      );

      expect(repo.updateRequest).toHaveBeenCalledWith(
        'req-uuid-1',
        expect.objectContaining({
          status: RequestStatus.REJECTED,
          reviewedBy: 'banker-1',
          reviewNotes: 'Incomplete docs',
        }),
      );
      expect(result.status).toBe(RequestStatus.REJECTED);
    });
  });

  // ── Get Account Details ──────────────────────────────────────────

  describe('getAccountDetails', () => {
    it('should return cached account on cache HIT', async () => {
      const account = mockAccount();
      redis.get.mockResolvedValue(JSON.stringify(account));

      const result = await service.getAccountDetails('acc-uuid-1');

      expect(redis.get).toHaveBeenCalledWith('account:acc-uuid-1');
      expect(repo.findById).not.toHaveBeenCalled();
      expect(result.id).toBe('acc-uuid-1');
    });

    it('should fetch from DB and populate cache on MISS', async () => {
      const account = mockAccount();
      redis.get.mockResolvedValue(null);
      repo.findById.mockResolvedValue(account);

      const result = await service.getAccountDetails('acc-uuid-1');

      expect(repo.findById).toHaveBeenCalledWith('acc-uuid-1');
      expect(redis.set).toHaveBeenCalledWith(
        'account:acc-uuid-1',
        JSON.stringify(account),
        300,
      );
      expect(result.id).toBe('acc-uuid-1');
    });

    it('should throw NotFoundException for missing account', async () => {
      redis.get.mockResolvedValue(null);
      repo.findById.mockResolvedValue(null);

      await expect(service.getAccountDetails('invalid')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── Deposit ──────────────────────────────────────────────────────

  describe('deposit', () => {
    it('should deposit money and return a ledger entry', async () => {
      const account = mockAccount({ balance: 1000 });
      const tx = mockTransaction({
        amount: 200,
        balanceBefore: 1000,
        balanceAfter: 1200,
      });

      repo.executeInTransaction.mockImplementation(
        async (fn: (qr: any) => Promise<any>) => {
          const fakeQR = {};
          repo.findByIdForUpdate.mockResolvedValue(account);
          repo.createTransaction.mockResolvedValue(tx);
          return fn(fakeQR);
        },
      );

      const result = await service.deposit({
        accountId: 'acc-uuid-1',
        amount: 200,
        description: 'Test deposit',
      });

      expect(repo.updateAccount).toHaveBeenCalledWith(
        'acc-uuid-1',
        { balance: 1200 },
        expect.anything(),
      );
      expect(result.balanceAfter).toBe(1200);
    });

    it('should reject deposit on closed account', async () => {
      const closedAccount = mockAccount({ status: AccountStatus.CLOSED });

      repo.executeInTransaction.mockImplementation(
        async (fn: (qr: any) => Promise<any>) => {
          repo.findByIdForUpdate.mockResolvedValue(closedAccount);
          return fn({});
        },
      );

      await expect(
        service.deposit({ accountId: 'acc-uuid-1', amount: 100 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ── Withdraw ─────────────────────────────────────────────────────

  describe('withdraw', () => {
    it('should reject withdrawal exceeding balance', async () => {
      const account = mockAccount({ balance: 100 });

      repo.executeInTransaction.mockImplementation(
        async (fn: (qr: any) => Promise<any>) => {
          repo.findByIdForUpdate.mockResolvedValue(account);
          return fn({});
        },
      );

      await expect(
        service.withdraw({ accountId: 'acc-uuid-1', amount: 500 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should withdraw money successfully', async () => {
      const account = mockAccount({ balance: 1000 });
      const tx = mockTransaction({
        transactionType: TransactionType.WITHDRAWAL,
        amount: 300,
        balanceBefore: 1000,
        balanceAfter: 700,
      });

      repo.executeInTransaction.mockImplementation(
        async (fn: (qr: any) => Promise<any>) => {
          repo.findByIdForUpdate.mockResolvedValue(account);
          repo.createTransaction.mockResolvedValue(tx);
          return fn({});
        },
      );

      const result = await service.withdraw({
        accountId: 'acc-uuid-1',
        amount: 300,
      });

      expect(result.balanceAfter).toBe(700);
    });
  });

  // ── Close Account ────────────────────────────────────────────────

  describe('closeAccount', () => {
    it('should reject closing an account with non-zero balance', async () => {
      const account = mockAccount({ balance: 500 });

      repo.executeInTransaction.mockImplementation(
        async (fn: (qr: any) => Promise<any>) => {
          repo.findByIdForUpdate.mockResolvedValue(account);
          return fn({});
        },
      );

      await expect(
        service.closeAccount('acc-uuid-1', 'banker-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should close a zero-balance account', async () => {
      const account = mockAccount({ balance: 0 });
      const closedAccount = mockAccount({
        balance: 0,
        status: AccountStatus.CLOSED,
      });

      repo.executeInTransaction.mockImplementation(
        async (fn: (qr: any) => Promise<any>) => {
          repo.findByIdForUpdate.mockResolvedValue(account);
          repo.findById.mockResolvedValue(closedAccount);
          return fn({});
        },
      );

      const result = await service.closeAccount('acc-uuid-1', 'banker-1');

      expect(repo.updateAccount).toHaveBeenCalledWith(
        'acc-uuid-1',
        { status: AccountStatus.CLOSED },
        expect.anything(),
      );
      expect(result.status).toBe(AccountStatus.CLOSED);
    });

    it('should reject closing an already closed account', async () => {
      const account = mockAccount({ status: AccountStatus.CLOSED });

      repo.executeInTransaction.mockImplementation(
        async (fn: (qr: any) => Promise<any>) => {
          repo.findByIdForUpdate.mockResolvedValue(account);
          return fn({});
        },
      );

      await expect(
        service.closeAccount('acc-uuid-1', 'banker-1'),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ── Get Balance ──────────────────────────────────────────────────

  describe('getAccountBalance', () => {
    it('should return a balance response', async () => {
      const account = mockAccount({ balance: 1500 });
      redis.get.mockResolvedValue(null);
      repo.findById.mockResolvedValue(account);

      const result = await service.getAccountBalance('acc-uuid-1');

      expect(result.accountId).toBe('acc-uuid-1');
      expect(result.balance).toBe(1500);
      expect(result.currency).toBe('USD');
    });
  });
});
