import { ObjectType, Field, ID, Float, registerEnumType } from '@nestjs/graphql';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { AccountType } from './account.entity';

export enum RequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

registerEnumType(RequestStatus, {
  name: 'RequestStatus',
  description: 'Status of an account opening request',
});

@ObjectType()
@Entity('account_requests')
export class AccountRequest {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column({ unique: true, length: 20 })
  @Index()
  requestNumber: string;

  @Field(() => AccountType)
  @Column({ type: 'enum', enum: AccountType })
  accountType: AccountType;

  @Field()
  @Column({ length: 3, default: 'USD' })
  currency: string;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  initialDeposit: number;

  @Field()
  @Column('uuid')
  @Index()
  customerId: string;

  @Field(() => RequestStatus)
  @Column({
    type: 'enum',
    enum: RequestStatus,
    default: RequestStatus.PENDING,
  })
  status: RequestStatus;

  @Field({ nullable: true })
  @Column({ type: 'uuid', nullable: true })
  reviewedBy: string;

  @Field({ nullable: true })
  @Column({ length: 500, nullable: true })
  reviewNotes: string;

  @Field({ nullable: true })
  @Column({ type: 'timestamp', nullable: true })
  reviewedAt: Date;

  @Field({ nullable: true })
  @Column({ type: 'uuid', nullable: true })
  @Index()
  accountId: string;

  @Field()
  @CreateDateColumn()
  createdAt: Date;

  @Field()
  @UpdateDateColumn()
  updatedAt: Date;
}
