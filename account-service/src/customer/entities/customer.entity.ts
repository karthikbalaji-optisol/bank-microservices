import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { Directive } from '@nestjs/graphql';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { Role } from '../../common/enums/role.enum';

export enum CustomerStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  SUSPENDED = 'SUSPENDED',
}

registerEnumType(CustomerStatus, { name: 'CustomerStatus', description: 'Status of a customer' });

@ObjectType()
@Directive('@key(fields: "id")')
@Entity('customers')
export class Customer {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column({ length: 100 })
  firstName: string;

  @Field()
  @Column({ length: 100 })
  lastName: string;

  @Field()
  @Column({ unique: true, length: 255 })
  @Index()
  email: string;

  @Field({ description: 'Date of birth' })
  @Column({ type: 'date' })
  dateOfBirth: Date;

  @Field({ nullable: true })
  @Column({ nullable: true, length: 20 })
  phone: string;

  @Field()
  @Column({ unique: true, length: 20 })
  @Index()
  identificationNumber: string;

  @Field(() => CustomerStatus)
  @Column({ type: 'enum', enum: CustomerStatus, default: CustomerStatus.ACTIVE })
  status: CustomerStatus;

  @Field()
  @CreateDateColumn()
  createdAt: Date;

  @Field()
  @UpdateDateColumn()
  updatedAt: Date;
}
