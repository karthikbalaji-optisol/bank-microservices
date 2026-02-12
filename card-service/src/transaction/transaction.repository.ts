import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CardTransaction } from './entities/transaction.entity';

@Injectable()
export class TransactionRepository {
  constructor(
    @InjectRepository(CardTransaction)
    private readonly repository: Repository<CardTransaction>,
  ) {}

  async findAll(): Promise<CardTransaction[]> {
    return this.repository.find({ order: { transactionDate: 'DESC' } });
  }

  async findById(id: string): Promise<CardTransaction | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByCardId(cardId: string): Promise<CardTransaction[]> {
    return this.repository.find({ where: { cardId }, order: { transactionDate: 'DESC' } });
  }

  async create(input: Partial<CardTransaction>): Promise<CardTransaction> {
    const transaction = this.repository.create(input);
    return this.repository.save(transaction);
  }

  async updateStatus(id: string, status: string): Promise<CardTransaction> {
    await this.repository.update(id, { status: status as any });
    return this.findById(id) as Promise<CardTransaction>;
  }
}
