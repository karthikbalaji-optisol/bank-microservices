import { ObjectType, Field, ID, Float, registerEnumType, Directive } from '@nestjs/graphql';
import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index,
} from 'typeorm';

export enum PaymentStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  REVERSED = 'REVERSED',
}

registerEnumType(PaymentStatus, { name: 'PaymentStatus', description: 'Status of a loan payment' });

@ObjectType()
@Directive('@key(fields: "id")')
@Entity('loan_payments')
export class LoanPayment {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column('uuid')
  @Index()
  loanId: string;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2 })
  amount: number;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2 })
  principalPortion: number;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2 })
  interestPortion: number;

  @Field()
  @Column({ type: 'timestamp' })
  paymentDate: Date;

  @Field(() => PaymentStatus)
  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Field()
  @CreateDateColumn()
  createdAt: Date;
}
