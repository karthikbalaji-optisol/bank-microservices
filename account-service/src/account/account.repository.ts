import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryRunner, Repository } from 'typeorm';
import { Account } from './entities/account.entity';
import { AccountRequest } from './entities/account-request.entity';
import { AccountTransaction } from './entities/account-transaction.entity';

@Injectable()
export class AccountRepository {
  constructor(
    @InjectRepository(Account)
    private readonly accountRepo: Repository<Account>,
    @InjectRepository(AccountRequest)
    private readonly requestRepo: Repository<AccountRequest>,
    @InjectRepository(AccountTransaction)
    private readonly transactionRepo: Repository<AccountTransaction>,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Account Queries ──────────────────────────────────────────────

  async findAll(): Promise<Account[]> {
    return this.accountRepo.find({ order: { createdAt: 'DESC' } });
  }

  async findById(id: string): Promise<Account | null> {
    return this.accountRepo.findOne({ where: { id } });
  }

  async findByAccountNumber(accountNumber: string): Promise<Account | null> {
    return this.accountRepo.findOne({ where: { accountNumber } });
  }

  async findByCustomerId(customerId: string): Promise<Account[]> {
    return this.accountRepo.find({
      where: { customerId },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * SELECT ... FOR UPDATE — locks the row within the given QueryRunner transaction
   * to prevent concurrent balance modifications.
   */
  async findByIdForUpdate(
    id: string,
    queryRunner: QueryRunner,
  ): Promise<Account | null> {
    return queryRunner.manager
      .getRepository(Account)
      .createQueryBuilder('account')
      .setLock('pessimistic_write')
      .where('account.id = :id', { id })
      .getOne();
  }

  async createAccount(
    input: Partial<Account>,
    queryRunner?: QueryRunner,
  ): Promise<Account> {
    const repo = queryRunner
      ? queryRunner.manager.getRepository(Account)
      : this.accountRepo;
    const account = repo.create(input);
    return repo.save(account);
  }

  async updateAccount(
    id: string,
    updates: Partial<Account>,
    queryRunner?: QueryRunner,
  ): Promise<void> {
    const repo = queryRunner
      ? queryRunner.manager.getRepository(Account)
      : this.accountRepo;
    await repo.update(id, updates);
  }

  // ─── Account Request Queries ──────────────────────────────────────

  async createRequest(input: Partial<AccountRequest>): Promise<AccountRequest> {
    const request = this.requestRepo.create(input);
    return this.requestRepo.save(request);
  }

  async findRequestById(id: string): Promise<AccountRequest | null> {
    return this.requestRepo.findOne({ where: { id } });
  }

  async findAllRequests(): Promise<AccountRequest[]> {
    return this.requestRepo.find({ order: { createdAt: 'DESC' } });
  }

  async findRequestsByCustomerId(
    customerId: string,
  ): Promise<AccountRequest[]> {
    return this.requestRepo.find({
      where: { customerId },
      order: { createdAt: 'DESC' },
    });
  }

  async updateRequest(
    id: string,
    updates: Partial<AccountRequest>,
    queryRunner?: QueryRunner,
  ): Promise<void> {
    const repo = queryRunner
      ? queryRunner.manager.getRepository(AccountRequest)
      : this.requestRepo;
    await repo.update(id, updates);
  }

  // ─── Account Transaction Queries ──────────────────────────────────

  async createTransaction(
    input: Partial<AccountTransaction>,
    queryRunner?: QueryRunner,
  ): Promise<AccountTransaction> {
    const repo = queryRunner
      ? queryRunner.manager.getRepository(AccountTransaction)
      : this.transactionRepo;
    const tx = repo.create(input);
    return repo.save(tx);
  }

  async findTransactionsByAccountId(
    accountId: string,
    limit = 50,
    offset = 0,
  ): Promise<AccountTransaction[]> {
    return this.transactionRepo.find({
      where: { accountId },
      order: { createdAt: 'DESC' },
      take: limit,
      skip: offset,
    });
  }

  // ─── Transaction Helper ───────────────────────────────────────────

  /**
   * Runs a callback inside a database transaction with a QueryRunner.
   * Automatically commits on success and rolls back on error.
   */
  async executeInTransaction<T>(
    fn: (queryRunner: QueryRunner) => Promise<T>,
  ): Promise<T> {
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
