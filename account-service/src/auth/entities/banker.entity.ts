import { ObjectType, Field, ID } from '@nestjs/graphql';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@ObjectType({ description: 'Banker user entity' })
@Entity('bankers')
export class Banker {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column({ length: 200 })
  fullName: string;

  @Field()
  @Column({ unique: true, length: 20 })
  @Index()
  mobileNumber: string;

  /** Never exposed via GraphQL — no @Field() decorator */
  @Column()
  passwordHash: string;

  @Field()
  @CreateDateColumn()
  createdAt: Date;

  @Field()
  @UpdateDateColumn()
  updatedAt: Date;
}
