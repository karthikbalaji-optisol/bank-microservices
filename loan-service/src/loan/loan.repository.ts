import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryRunner, Repository } from 'typeorm';
import { Loan } from './entities/loan.entity';
import { LoanDocument } from './entities/loan-document.entity';
import { AccountReadModel } from './entities/account-read-model.entity';
import { LoanPayment } from '../loan-payment/entities/loan-payment.entity';

@Injectable()
export class LoanRepository {
  constructor(
    @InjectRepository(Loan)
    private readonly loanRepo: Repository<Loan>,
    @InjectRepository(LoanDocument)
    private readonly documentRepo: Repository<LoanDocument>,
    @InjectRepository(AccountReadModel)
    private readonly accountReadModelRepo: Repository<AccountReadModel>,
    @InjectRepository(LoanPayment)
    private readonly paymentRepo: Repository<LoanPayment>,
    private readonly dataSource: DataSource,
  ) {}

  // ─── Loan Queries ─────────────────────────────────────────────────

  async findAll(): Promise<Loan[]> {
    return this.loanRepo.find({ order: { createdAt: 'DESC' } });
  }

  async findById(id: string): Promise<Loan | null> {
    return this.loanRepo.findOne({ where: { id } });
  }

  async findByCustomerId(customerId: string): Promise<Loan[]> {
    return this.loanRepo.find({ where: { customerId }, order: { createdAt: 'DESC' } });
  }

  async findByAccountId(accountId: string): Promise<Loan[]> {
    return this.loanRepo.find({ where: { accountId }, order: { createdAt: 'DESC' } });
  }

  async findByIdForUpdate(id: string, queryRunner: QueryRunner): Promise<Loan | null> {
    return queryRunner.manager
      .getRepository(Loan)
      .createQueryBuilder('loan')
      .setLock('pessimistic_write')
      .where('loan.id = :id', { id })
      .getOne();
  }

  async createLoan(input: Partial<Loan>, queryRunner?: QueryRunner): Promise<Loan> {
    const repo = queryRunner ? queryRunner.manager.getRepository(Loan) : this.loanRepo;
    const loan = repo.create(input);
    return repo.save(loan);
  }

  async updateLoan(id: string, updates: Partial<Loan>, queryRunner?: QueryRunner): Promise<void> {
    const repo = queryRunner ? queryRunner.manager.getRepository(Loan) : this.loanRepo;
    await repo.update(id, updates);
  }

  // ─── Document Queries ─────────────────────────────────────────────

  async createDocument(input: Partial<LoanDocument>): Promise<LoanDocument> {
    const doc = this.documentRepo.create(input);
    return this.documentRepo.save(doc);
  }

  async findDocumentsByLoanId(loanId: string): Promise<LoanDocument[]> {
    return this.documentRepo.find({ where: { loanId }, order: { createdAt: 'DESC' } });
  }

  // ─── Payment Queries ──────────────────────────────────────────────

  async createPayment(input: Partial<LoanPayment>, queryRunner?: QueryRunner): Promise<LoanPayment> {
    const repo = queryRunner ? queryRunner.manager.getRepository(LoanPayment) : this.paymentRepo;
    const payment = repo.create(input);
    return repo.save(payment);
  }

  async findPaymentsByLoanId(loanId: string): Promise<LoanPayment[]> {
    return this.paymentRepo.find({ where: { loanId }, order: { paymentDate: 'DESC' } });
  }

  async sumPaymentsByLoanId(loanId: string): Promise<number> {
    const result = await this.paymentRepo
      .createQueryBuilder('p')
      .select('COALESCE(SUM(p.amount), 0)', 'total')
      .where('p.loanId = :loanId', { loanId })
      .andWhere("p.status = 'COMPLETED'")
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
