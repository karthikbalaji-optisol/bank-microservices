import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryRunner, Repository } from 'typeorm';
import { Card } from './entities/card.entity';
import { CardApplication } from './entities/card-application.entity';
import { AccountReadModel } from './entities/account-read-model.entity';
import { CardTransaction } from '../transaction/entities/transaction.entity';

@Injectable()
export class CardRepository {
  constructor(
    @InjectRepository(Card)
    private readonly cardRepo: Repository<Card>,
    @InjectRepository(CardApplication)
    private readonly applicationRepo: Repository<CardApplication>,
    @InjectRepository(AccountReadModel)
    private readonly accountReadModelRepo: Repository<AccountReadModel>,
    @InjectRepository(CardTransaction)
    private readonly transactionRepo: Repository<CardTransaction>,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Card Queries ─────────────────────────────────────────────────

  async findAll(): Promise<Card[]> {
    return this.cardRepo.find({ order: { createdAt: 'DESC' } });
  }

  async findById(id: string): Promise<Card | null> {
    return this.cardRepo.findOne({ where: { id } });
  }

  async findByCustomerId(customerId: string): Promise<Card[]> {
    return this.cardRepo.find({ where: { customerId }, order: { createdAt: 'DESC' } });
  }

  async findByAccountId(accountId: string): Promise<Card[]> {
    return this.cardRepo.find({ where: { accountId }, order: { createdAt: 'DESC' } });
  }

  async findByIdForUpdate(id: string, queryRunner: QueryRunner): Promise<Card | null> {
    return queryRunner.manager
      .getRepository(Card)
      .createQueryBuilder('card')
      .setLock('pessimistic_write')
      .where('card.id = :id', { id })
      .getOne();
  }

  async createCard(input: Partial<Card>, queryRunner?: QueryRunner): Promise<Card> {
    const repo = queryRunner ? queryRunner.manager.getRepository(Card) : this.cardRepo;
    const card = repo.create(input);
    return repo.save(card);
  }

  async updateCard(id: string, updates: Partial<Card>, queryRunner?: QueryRunner): Promise<void> {
    const repo = queryRunner ? queryRunner.manager.getRepository(Card) : this.cardRepo;
    await repo.update(id, updates);
  }

  // ─── Application Queries ──────────────────────────────────────────

  async createApplication(input: Partial<CardApplication>): Promise<CardApplication> {
    const app = this.applicationRepo.create(input);
    return this.applicationRepo.save(app);
  }

  async findApplicationById(id: string): Promise<CardApplication | null> {
    return this.applicationRepo.findOne({ where: { id } });
  }

  async findAllApplications(): Promise<CardApplication[]> {
    return this.applicationRepo.find({ order: { createdAt: 'DESC' } });
  }

  async findApplicationsByCustomerId(customerId: string): Promise<CardApplication[]> {
    return this.applicationRepo.find({
      where: { customerId },
      order: { createdAt: 'DESC' },
    });
  }

  async updateApplication(
    id: string,
    updates: Partial<CardApplication>,
    queryRunner?: QueryRunner,
  ): Promise<void> {
    const repo = queryRunner
      ? queryRunner.manager.getRepository(CardApplication)
      : this.applicationRepo;
    await repo.update(id, updates);
  }

  // ─── Transaction Queries ──────────────────────────────────────────

  async createTransaction(
    input: Partial<CardTransaction>,
    queryRunner?: QueryRunner,
  ): Promise<CardTransaction> {
    const repo = queryRunner
      ? queryRunner.manager.getRepository(CardTransaction)
      : this.transactionRepo;
    const tx = repo.create(input);
    return repo.save(tx);
  }

  async findTransactionsByCardId(cardId: string): Promise<CardTransaction[]> {
    return this.transactionRepo.find({
      where: { cardId },
      order: { transactionDate: 'DESC' },
    });
  }

  async sumUsageByCardId(cardId: string): Promise<number> {
    const result = await this.transactionRepo
      .createQueryBuilder('t')
      .select('COALESCE(SUM(t.amount), 0)', 'total')
      .where('t.cardId = :cardId', { cardId })
      .andWhere("t.status = 'COMPLETED'")
      .andWhere("t.transactionType IN ('PURCHASE', 'WITHDRAWAL')")
      .getRawOne();
    return parseFloat(result?.total || '0');
  }

  async sumRepaymentsByCardId(cardId: string): Promise<number> {
    const result = await this.transactionRepo
      .createQueryBuilder('t')
      .select('COALESCE(SUM(t.amount), 0)', 'total')
      .where('t.cardId = :cardId', { cardId })
      .andWhere("t.status = 'COMPLETED'")
      .andWhere("t.transactionType = 'REPAYMENT'")
      .getRawOne();
    return parseFloat(result?.total || '0');
  }

  // ─── Account Read Model ───────────────────────────────────────────

  async findAccountReadModel(accountId: string): Promise<AccountReadModel | null> {
    return this.accountReadModelRepo.findOne({ where: { id: accountId } });
  }

  async upsertAccountReadModel(data: Partial<AccountReadModel>): Promise<void> {
    await this.accountReadModelRepo.upsert(data as AccountReadModel, ['id']);
  }

  async updateAccountReadModelStatus(accountId: string, status: string): Promise<void> {
    await this.accountReadModelRepo.update(accountId, { status });
  }

  // ─── Transaction Helper ───────────────────────────────────────────

  async executeInTransaction<T>(fn: (queryRunner: QueryRunner) => Promise<T>): Promise<T> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction('SERIALIZABLE');
    try {
      const result = await fn(queryRunner);
      await queryRunner.commitTransaction();
      return result;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
