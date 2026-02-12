import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import { CardService } from './card.service';
import { CardRepository } from './card.repository';
import { KafkaProducerService } from '../kafka/kafka.producer.service';
import { RedisService } from '../redis/redis.service';

import { CardType, CardStatus } from './entities/card.entity';
import { ApplicationStatus } from './entities/card-application.entity';
import {
  TransactionType,
  TransactionStatus,
} from '../transaction/entities/transaction.entity';

// ─── Mock factories ──────────────────────────────────────────────────

function mockCard(overrides: Record<string, any> = {}) {
  return {
    id: 'card-uuid-1',
    cardNumber: '4111111111111111',
    cardType: CardType.CREDIT,
    expiryDate: '02/2031',
    status: CardStatus.ACTIVE,
    creditLimit: 10000,
    availableLimit: 10000,
    totalSpent: 0,
    totalRepaid: 0,
    dailyLimit: 5000,
    isContactless: true,
    accountId: 'acct-uuid-1',
    customerId: 'cust-uuid-1',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function mockApplication(overrides: Record<string, any> = {}) {
  return {
    id: 'app-uuid-1',
    applicationNumber: 'CA123456789012',
    cardType: CardType.CREDIT,
    accountId: 'acct-uuid-1',
    customerId: 'cust-uuid-1',
    requestedCreditLimit: 10000,
    status: ApplicationStatus.PENDING,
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

function mockTransaction(overrides: Record<string, any> = {}) {
  return {
    id: 'tx-uuid-1',
    cardId: 'card-uuid-1',
    amount: 500,
    merchantName: 'Amazon',
    transactionType: TransactionType.PURCHASE,
    status: TransactionStatus.COMPLETED,
    transactionDate: new Date(),
    createdAt: new Date(),
    ...overrides,
  };
}

// ─── Test Suite ──────────────────────────────────────────────────────

describe('CardService', () => {
  let service: CardService;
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
      createCard: jest.fn(),
      updateCard: jest.fn(),
      createApplication: jest.fn(),
      findApplicationById: jest.fn(),
      findAllApplications: jest.fn(),
      findApplicationsByCustomerId: jest.fn(),
      updateApplication: jest.fn(),
      createTransaction: jest.fn(),
      findTransactionsByCardId: jest.fn(),
      sumUsageByCardId: jest.fn(),
      sumRepaymentsByCardId: jest.fn(),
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
        CardService,
        { provide: CardRepository, useValue: repo },
        { provide: KafkaProducerService, useValue: kafkaProducer },
        { provide: RedisService, useValue: redisService },
      ],
    }).compile();

    service = module.get<CardService>(CardService);
  });

  // ═══════════════════════════════════════════════════════════════════
  //  applyCard
  // ═══════════════════════════════════════════════════════════════════

  describe('applyCard', () => {
    const input = {
      cardType: CardType.CREDIT,
      accountId: 'acct-uuid-1',
      customerId: 'cust-uuid-1',
      requestedCreditLimit: 10000,
    };

    it('should create application when account is ACTIVE', async () => {
      repo.findAccountReadModel.mockResolvedValue(mockAccountReadModel());
      repo.createApplication.mockResolvedValue(mockApplication());

      const result = await service.applyCard(input, 'user-1');

      expect(result.status).toBe(ApplicationStatus.PENDING);
      expect(repo.findAccountReadModel).toHaveBeenCalledWith('acct-uuid-1');
    });

    it('should reject if account is not in read model', async () => {
      repo.findAccountReadModel.mockResolvedValue(null);

      await expect(service.applyCard(input, 'user-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject if account is CLOSED', async () => {
      repo.findAccountReadModel.mockResolvedValue(
        mockAccountReadModel({ status: 'CLOSED' }),
      );

      await expect(service.applyCard(input, 'user-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject credit card without credit limit', async () => {
      repo.findAccountReadModel.mockResolvedValue(mockAccountReadModel());

      await expect(
        service.applyCard(
          { cardType: CardType.CREDIT, accountId: 'acct-uuid-1', customerId: 'cust-uuid-1' },
          'user-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject if customerId does not match', async () => {
      repo.findAccountReadModel.mockResolvedValue(
        mockAccountReadModel({ customerId: 'other-cust' }),
      );

      await expect(service.applyCard(input, 'user-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  //  approveCard
  // ═══════════════════════════════════════════════════════════════════

  describe('approveCard', () => {
    it('should reject application when approved=false', async () => {
      repo.findApplicationById
        .mockResolvedValueOnce(mockApplication())
        .mockResolvedValueOnce(mockApplication({ status: ApplicationStatus.REJECTED }));
      repo.findAccountReadModel.mockResolvedValue(mockAccountReadModel());
      repo.updateApplication.mockResolvedValue(undefined);

      const result = await service.approveCard(
        { applicationId: 'app-uuid-1', approved: false, notes: 'Bad credit' },
        'banker-1',
      );

      expect(result.status).toBe(ApplicationStatus.REJECTED);
    });

    it('should approve and create card when approved=true', async () => {
      const approvedApp = mockApplication({
        status: ApplicationStatus.APPROVED,
        cardId: 'card-uuid-1',
      });
      repo.findApplicationById
        .mockResolvedValueOnce(mockApplication())
        .mockResolvedValueOnce(approvedApp);
      repo.findAccountReadModel.mockResolvedValue(mockAccountReadModel());
      repo.createCard.mockResolvedValue(mockCard());
      repo.updateApplication.mockResolvedValue(undefined);

      const result = await service.approveCard(
        { applicationId: 'app-uuid-1', approved: true, creditLimit: 15000 },
        'banker-1',
      );

      expect(result.status).toBe(ApplicationStatus.APPROVED);
      expect(result.cardId).toBe('card-uuid-1');
      expect(repo.createCard).toHaveBeenCalled();
    });

    it('should throw ConflictException if not PENDING', async () => {
      repo.findApplicationById.mockResolvedValue(
        mockApplication({ status: ApplicationStatus.APPROVED }),
      );

      await expect(
        service.approveCard(
          { applicationId: 'app-uuid-1', approved: true },
          'banker-1',
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should reject if account is no longer active', async () => {
      repo.findApplicationById.mockResolvedValue(mockApplication());
      repo.findAccountReadModel.mockResolvedValue(
        mockAccountReadModel({ status: 'CLOSED' }),
      );

      await expect(
        service.approveCard(
          { applicationId: 'app-uuid-1', approved: true },
          'banker-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  //  closeCard
  // ═══════════════════════════════════════════════════════════════════

  describe('closeCard', () => {
    it('should close a card with no outstanding balance', async () => {
      repo.findById
        .mockResolvedValueOnce(mockCard())
        .mockResolvedValueOnce(mockCard({ status: CardStatus.CANCELLED }));
      repo.updateCard.mockResolvedValue(undefined);

      const result = await service.closeCard(
        { cardId: 'card-uuid-1' },
        'banker-1',
      );

      expect(result.status).toBe(CardStatus.CANCELLED);
    });

    it('should reject closing with outstanding balance', async () => {
      repo.findById.mockResolvedValue(
        mockCard({ creditLimit: 10000, availableLimit: 5000 }),
      );

      await expect(
        service.closeCard({ cardId: 'card-uuid-1' }, 'banker-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw if card is already cancelled', async () => {
      repo.findById.mockResolvedValue(
        mockCard({ status: CardStatus.CANCELLED }),
      );

      await expect(
        service.closeCard({ cardId: 'card-uuid-1' }, 'banker-1'),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  //  cardUsage
  // ═══════════════════════════════════════════════════════════════════

  describe('cardUsage', () => {
    const input = {
      cardId: 'card-uuid-1',
      amount: 500,
      merchantName: 'Amazon',
      transactionType: TransactionType.PURCHASE,
    };

    it('should record usage and reduce available limit for credit card', async () => {
      repo.findByIdForUpdate.mockResolvedValue(mockCard());
      repo.updateCard.mockResolvedValue(undefined);
      repo.createTransaction.mockResolvedValue(mockTransaction());

      const result = await service.cardUsage(input, 'user-1');

      expect(result.id).toBe('tx-uuid-1');
      expect(repo.updateCard).toHaveBeenCalledWith(
        'card-uuid-1',
        expect.objectContaining({ availableLimit: 9500 }),
        expect.anything(),
      );
    });

    it('should reject if card is not ACTIVE', async () => {
      repo.findByIdForUpdate.mockResolvedValue(
        mockCard({ status: CardStatus.BLOCKED }),
      );

      await expect(service.cardUsage(input, 'user-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject if insufficient credit limit', async () => {
      repo.findByIdForUpdate.mockResolvedValue(
        mockCard({ availableLimit: 100 }),
      );

      await expect(service.cardUsage(input, 'user-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should record usage for debit card without limit check', async () => {
      repo.findByIdForUpdate.mockResolvedValue(
        mockCard({
          cardType: CardType.DEBIT,
          creditLimit: null,
          availableLimit: null,
        }),
      );
      repo.updateCard.mockResolvedValue(undefined);
      repo.createTransaction.mockResolvedValue(mockTransaction());

      const result = await service.cardUsage(input, 'user-1');
      expect(result.id).toBe('tx-uuid-1');
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  //  cardRepayment
  // ═══════════════════════════════════════════════════════════════════

  describe('cardRepayment', () => {
    it('should process repayment and restore available limit', async () => {
      repo.findByIdForUpdate.mockResolvedValue(
        mockCard({ creditLimit: 10000, availableLimit: 5000, totalRepaid: 0 }),
      );
      repo.updateCard.mockResolvedValue(undefined);
      repo.createTransaction.mockResolvedValue(
        mockTransaction({
          transactionType: TransactionType.REPAYMENT,
          amount: 2000,
        }),
      );

      const result = await service.cardRepayment(
        { cardId: 'card-uuid-1', amount: 2000 },
        'user-1',
      );

      expect(result.transactionType).toBe(TransactionType.REPAYMENT);
      expect(repo.updateCard).toHaveBeenCalledWith(
        'card-uuid-1',
        expect.objectContaining({ availableLimit: 7000 }),
        expect.anything(),
      );
    });

    it('should reject repayment on debit card', async () => {
      repo.findByIdForUpdate.mockResolvedValue(
        mockCard({ cardType: CardType.DEBIT }),
      );

      await expect(
        service.cardRepayment(
          { cardId: 'card-uuid-1', amount: 500 },
          'user-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject overpayment', async () => {
      repo.findByIdForUpdate.mockResolvedValue(
        mockCard({ creditLimit: 10000, availableLimit: 9000 }),
      );

      await expect(
        service.cardRepayment(
          { cardId: 'card-uuid-1', amount: 5000 },
          'user-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject repayment on cancelled card', async () => {
      repo.findByIdForUpdate.mockResolvedValue(
        mockCard({ status: CardStatus.CANCELLED }),
      );

      await expect(
        service.cardRepayment(
          { cardId: 'card-uuid-1', amount: 500 },
          'user-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ═══════════════════════════════════════════════════════════════════
  //  getCardDetails (caching)
  // ═══════════════════════════════════════════════════════════════════

  describe('getCardDetails', () => {
    it('should return cached card on HIT', async () => {
      const card = mockCard();
      redisService.get.mockResolvedValue(JSON.stringify(card));

      const result = await service.getCardDetails('card-uuid-1');

      expect(result.id).toBe('card-uuid-1');
      expect(repo.findById).not.toHaveBeenCalled();
    });

    it('should fetch from DB and cache on MISS', async () => {
      redisService.get.mockResolvedValue(null);
      repo.findById.mockResolvedValue(mockCard());

      await service.getCardDetails('card-uuid-1');

      expect(repo.findById).toHaveBeenCalledWith('card-uuid-1');
      expect(redisService.set).toHaveBeenCalled();
    });

    it('should throw NotFoundException for missing card', async () => {
      redisService.get.mockResolvedValue(null);
      repo.findById.mockResolvedValue(null);

      await expect(service.getCardDetails('nonexistent')).rejects.toThrow(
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
