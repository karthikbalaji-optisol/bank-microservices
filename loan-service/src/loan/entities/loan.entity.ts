import {
  ObjectType,
  Field,
  ID,
  Float,
  Int,
  registerEnumType,
  Directive,
} from '@nestjs/graphql';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum LoanType {
  PERSONAL = 'PERSONAL',
  HOME = 'HOME',
  AUTO = 'AUTO',
  BUSINESS = 'BUSINESS',
  EDUCATION = 'EDUCATION',
}

export enum LoanStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  DISBURSED = 'DISBURSED',
  ACTIVE = 'ACTIVE',
  CLOSED = 'CLOSED',
  DEFAULTED = 'DEFAULTED',
  REJECTED = 'REJECTED',
}

registerEnumType(LoanType, { name: 'LoanType', description: 'Types of loans' });
registerEnumType(LoanStatus, { name: 'LoanStatus', description: 'Status of a loan' });

@ObjectType()
@Directive('@key(fields: "id")')
@Entity('loans')
export class Loan {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column({ unique: true, length: 20 })
  @Index()
  loanNumber: string;

  @Field(() => LoanType)
  @Column({ type: 'enum', enum: LoanType })
  loanType: LoanType;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2 })
  principalAmount: number;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 5, scale: 2 })
  interestRate: number;

  @Field(() => Int)
  @Column()
  termMonths: number;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  disbursedAmount: number;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  outstandingAmount: number;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalRepaid: number;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  monthlyPayment: number;

  @Field(() => LoanStatus)
  @Column({ type: 'enum', enum: LoanStatus, default: LoanStatus.PENDING })
  status: LoanStatus;

  @Field()
  @Column('uuid')
  @Index()
  accountId: string;

  @Field()
  @Column('uuid')
  @Index()
  customerId: string;

  @Field({ nullable: true })
  @Column({ length: 500, nullable: true })
  purpose: string;

  @Field({ nullable: true })
  @Column({ type: 'uuid', nullable: true })
  reviewedBy: string;

  @Field({ nullable: true })
  @Column({ length: 500, nullable: true })
  reviewNotes: string;

  @Field({ nullable: true })
  @Column({ type: 'timestamp', nullable: true })
  disbursementDate: Date;

  @Field()
  @CreateDateColumn()
  createdAt: Date;

  @Field()
  @UpdateDateColumn()
  updatedAt: Date;
}
