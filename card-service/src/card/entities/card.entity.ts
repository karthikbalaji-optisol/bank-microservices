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
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum CardType {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT',
  PREPAID = 'PREPAID',
}

export enum CardStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  BLOCKED = 'BLOCKED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
}

registerEnumType(CardType, { name: 'CardType', description: 'Types of bank cards' });
registerEnumType(CardStatus, { name: 'CardStatus', description: 'Status of a bank card' });

@ObjectType()
@Directive('@key(fields: "id")')
@Entity('cards')
export class Card {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column({ unique: true, length: 16 })
  @Index()
  cardNumber: string;

  @Field(() => CardType)
  @Column({ type: 'enum', enum: CardType })
  cardType: CardType;

  @Field()
  @Column({ length: 7 })
  expiryDate: string;

  @Field(() => CardStatus)
  @Column({ type: 'enum', enum: CardStatus, default: CardStatus.PENDING })
  status: CardStatus;

  @Field(() => Float, { nullable: true })
  @Column({ type: 'decimal', precision: 15, scale: 2, nullable: true })
  creditLimit: number;

  @Field(() => Float, { nullable: true })
  @Column({ type: 'decimal', precision: 15, scale: 2, nullable: true })
  availableLimit: number;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalSpent: number;

  @Field(() => Float)
  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  totalRepaid: number;

  @Field(() => Float, { nullable: true })
  @Column({ type: 'decimal', precision: 15, scale: 2, nullable: true })
  dailyLimit: number;

  @Field()
  @Column({ default: true })
  isContactless: boolean;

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
  closureReason: string;

  @Field()
  @CreateDateColumn()
  createdAt: Date;

  @Field()
  @UpdateDateColumn()
  updatedAt: Date;
}
