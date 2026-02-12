import {
  ObjectType,
  Field,
  ID,
  Float,
  registerEnumType,
} from '@nestjs/graphql';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { CardType } from './card.entity';

export enum ApplicationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

registerEnumType(ApplicationStatus, {
  name: 'CardApplicationStatus',
  description: 'Status of a card application',
});

@ObjectType()
@Entity('card_applications')
export class CardApplication {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column({ unique: true, length: 20 })
  @Index()
  applicationNumber: string;

  @Field(() => CardType)
  @Column({ type: 'enum', enum: CardType })
  cardType: CardType;

  @Field()
  @Column('uuid')
  @Index()
  accountId: string;

  @Field()
  @Column('uuid')
  @Index()
  customerId: string;

  @Field(() => Float, { nullable: true })
  @Column({ type: 'decimal', precision: 15, scale: 2, nullable: true })
  requestedCreditLimit: number;

  @Field(() => ApplicationStatus)
  @Column({
    type: 'enum',
    enum: ApplicationStatus,
    default: ApplicationStatus.PENDING,
  })
  status: ApplicationStatus;

  @Field({ nullable: true })
  @Column({ type: 'uuid', nullable: true })
  reviewedBy: string;

  @Field({ nullable: true })
  @Column({ length: 500, nullable: true })
  reviewNotes: string;

  @Field({ nullable: true })
  @Column({ type: 'uuid', nullable: true })
  cardId: string;

  @Field()
  @CreateDateColumn()
  createdAt: Date;

  @Field()
  @UpdateDateColumn()
  updatedAt: Date;
}
