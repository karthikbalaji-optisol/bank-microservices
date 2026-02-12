import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { TransactionRepository } from './transaction.repository';
import { CardTransaction } from './entities/transaction.entity';

@Injectable()
export class TransactionService {
  private readonly logger = new Logger(TransactionService.name);

  constructor(private readonly transactionRepository: TransactionRepository) {}

  async findByCardId(cardId: string): Promise<CardTransaction[]> {
    return this.transactionRepository.findByCardId(cardId);
  }

  async findById(id: string): Promise<CardTransaction> {
    const transaction = await this.transactionRepository.findById(id);
    if (!transaction) {
      throw new NotFoundException(`Transaction with ID ${id} not found`);
    }
    return transaction;
  }
}
