import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

/**
 * Local read model maintained via Kafka events from the Account Service.
 * Used for event-driven validation of account eligibility for card issuance.
 */
@Entity('account_read_model')
export class AccountReadModel {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ length: 20 })
  @Index()
  accountNumber: string;

  @Column('uuid')
  @Index()
  customerId: string;

  @Column({ length: 20, default: 'ACTIVE' })
  status: string;

  @Column({ length: 20, nullable: true })
  accountType: string;

  @Column({ length: 3, default: 'USD' })
  currency: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
