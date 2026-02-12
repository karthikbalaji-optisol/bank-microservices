import {
  ObjectType,
  Field,
  ID,
  Float,
  registerEnumType,
  Directive,
} from '@nestjs/graphql';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export enum TransactionType {
  PURCHASE = 'PURCHASE',
  WITHDRAWAL = 'WITHDRAWAL',
  REFUND = 'REFUND',
  TRANSFER = 'TRANSFER',
  PAYMENT = 'PAYMENT',
  REPAYMENT = 'REPAYMENT',
}

export enum TransactionStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  REVERSED = 'REVERSED',
}

registerEnumType(TransactionType, {
  name: 'TransactionType',
  description: 'Types of card transactions',
});
registerEnumType(TransactionStatus, {
  name: 'TransactionStatus',
  description: 'Status of a card transaction',
});

@ObjectType()
@Directive('@key(fields: "id")')
@Entity('card_transactions')
export class CardTransaction {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column('uuid')
  @Index()
  cardId: string;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2 })
  amount: number;

  @Field()
  @Column({ length: 255 })
  merchantName: string;

  @Field(() => TransactionType)
  @Column({ type: 'enum', enum: TransactionType })
  transactionType: TransactionType;

  @Field(() => TransactionStatus)
  @Column({
    type: 'enum',
    enum: TransactionStatus,
    default: TransactionStatus.PENDING,
  })
  status: TransactionStatus;

  @Field(() => Float, { nullable: true })
  @Column({ type: 'decimal', precision: 15, scale: 2, nullable: true })
  balanceBefore: number;

  @Field(() => Float, { nullable: true })
  @Column({ type: 'decimal', precision: 15, scale: 2, nullable: true })
  balanceAfter: number;

  @Field()
  @Column({ type: 'timestamp' })
  transactionDate: Date;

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
