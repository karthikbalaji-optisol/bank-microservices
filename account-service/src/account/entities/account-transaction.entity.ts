import { ObjectType, Field, ID, Float, Int, registerEnumType } from '@nestjs/graphql';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export enum TransactionType {
  DEPOSIT = 'DEPOSIT',
  WITHDRAWAL = 'WITHDRAWAL',
  INITIAL_DEPOSIT = 'INITIAL_DEPOSIT',
  TRANSFER_IN = 'TRANSFER_IN',
  TRANSFER_OUT = 'TRANSFER_OUT',
  CLOSURE_REFUND = 'CLOSURE_REFUND',
}

registerEnumType(TransactionType, {
  name: 'AccountTransactionType',
  description: 'Types of account ledger transactions',
});

@ObjectType()
@Entity('account_transactions')
export class AccountTransaction {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column('uuid')
  @Index()
  accountId: string;

  @Field(() => TransactionType)
  @Column({ type: 'enum', enum: TransactionType })
  transactionType: TransactionType;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2 })
  amount: number;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2 })
  balanceBefore: number;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2 })
  balanceAfter: number;

  @Field({ nullable: true })
  @Column({ length: 500, nullable: true })
  description: string;

  @Field({ nullable: true })
  @Column({ length: 50, nullable: true })
  referenceId: string;

  @Field()
  @CreateDateColumn()
  createdAt: Date;
}
