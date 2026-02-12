import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CardTransaction } from './entities/transaction.entity';
import { TransactionResolver } from './transaction.resolver';
import { TransactionService } from './transaction.service';
import { TransactionRepository } from './transaction.repository';

@Module({
  imports: [TypeOrmModule.forFeature([CardTransaction])],
  providers: [TransactionResolver, TransactionService, TransactionRepository],
  exports: [TransactionService],
})
export class TransactionModule {}
