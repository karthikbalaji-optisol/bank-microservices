import { InputType, Field, ID, Float } from '@nestjs/graphql';
import {
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

@InputType({ description: 'Input for making a credit card repayment' })
export class CardRepaymentInput {
  @Field(() => ID)
  @IsUUID()
  cardId: string;

  @Field(() => Float, { description: 'Repayment amount' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Min(0.01)
  amount: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  referenceId?: string;
}
