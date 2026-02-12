import { ObjectType, Field, ID, Int, registerEnumType } from '@nestjs/graphql';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export enum DocumentType {
  IDENTITY_PROOF = 'IDENTITY_PROOF',
  ADDRESS_PROOF = 'ADDRESS_PROOF',
  INCOME_PROOF = 'INCOME_PROOF',
  BANK_STATEMENT = 'BANK_STATEMENT',
  COLLATERAL_DOC = 'COLLATERAL_DOC',
  TAX_RETURN = 'TAX_RETURN',
  OTHER = 'OTHER',
}

registerEnumType(DocumentType, {
  name: 'LoanDocumentType',
  description: 'Types of loan supporting documents',
});

@ObjectType()
@Entity('loan_documents')
export class LoanDocument {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column('uuid')
  @Index()
  loanId: string;

  @Field(() => DocumentType)
  @Column({ type: 'enum', enum: DocumentType })
  documentType: DocumentType;

  @Field()
  @Column({ length: 255 })
  fileName: string;

  @Field()
  @Column({ length: 1000 })
  fileUrl: string;

  @Field(() => Int, { nullable: true })
  @Column({ type: 'bigint', nullable: true })
  fileSizeBytes: number;

  @Field({ nullable: true })
  @Column({ length: 100, nullable: true })
  mimeType: string;

  @Field()
  @Column('uuid')
  uploadedBy: string;

  @Field()
  @CreateDateColumn()
  createdAt: Date;
}
