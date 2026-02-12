import { InputType, Field, ID, Float } from '@nestjs/graphql';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { TransactionType } from '../../transaction/entities/transaction.entity';

@InputType({ description: 'Input for recording a card usage (purchase / withdrawal)' })
export class CardUsageInput {
  @Field(() => ID)
  @IsUUID()
  cardId: string;

  @Field(() => Float, { description: 'Transaction amount' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Min(0.01)
  amount: number;

  @Field()
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  merchantName: string;

  @Field(() => TransactionType, { defaultValue: TransactionType.PURCHASE })
  @IsEnum(TransactionType)
  transactionType: TransactionType;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
