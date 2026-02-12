import { InputType, Field, ID, Int } from '@nestjs/graphql';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { DocumentType } from '../entities/loan-document.entity';

@InputType({ description: 'Input for uploading / linking a document to a loan' })
export class UploadDocumentInput {
  @Field(() => ID)
  @IsUUID()
  loanId: string;

  @Field(() => DocumentType)
  @IsEnum(DocumentType)
  documentType: DocumentType;

  @Field()
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  fileName: string;

  @Field({ description: 'URL / S3 path where the file is stored' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(1000)
  fileUrl: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsNumber()
  fileSizeBytes?: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  mimeType?: string;
}
