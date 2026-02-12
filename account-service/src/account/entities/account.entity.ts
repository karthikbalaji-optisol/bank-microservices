import { ObjectType, Field, ID, Float, registerEnumType } from '@nestjs/graphql';
import { Directive } from '@nestjs/graphql';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';

export enum AccountType {
  SAVINGS = 'SAVINGS',
  CHECKING = 'CHECKING',
  FIXED_DEPOSIT = 'FIXED_DEPOSIT',
  CURRENT = 'CURRENT',
}

export enum AccountStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  CLOSED = 'CLOSED',
  FROZEN = 'FROZEN',
}

registerEnumType(AccountType, { name: 'AccountType', description: 'Types of bank accounts' });
registerEnumType(AccountStatus, { name: 'AccountStatus', description: 'Status of a bank account' });

@ObjectType()
@Directive('@key(fields: "id")')
@Entity('accounts')
export class Account {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column({ unique: true, length: 20 })
  @Index()
  accountNumber: string;

  @Field(() => AccountType)
  @Column({ type: 'enum', enum: AccountType })
  accountType: AccountType;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  balance: number;

  @Field()
  @Column({ length: 3, default: 'USD' })
  currency: string;

  @Field(() => AccountStatus)
  @Column({ type: 'enum', enum: AccountStatus, default: AccountStatus.ACTIVE })
  status: AccountStatus;

  @Field()
  @Column('uuid')
  @Index()
  customerId: string;

  @Field()
  @CreateDateColumn()
  createdAt: Date;

  @Field()
  @UpdateDateColumn()
  updatedAt: Date;
}
