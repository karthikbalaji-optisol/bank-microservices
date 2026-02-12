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

@InputType({ description: 'Input for withdrawing money from an account' })
export class WithdrawInput {
  @Field(() => ID)
  @IsUUID()
  accountId: string;

  @Field(() => Float, { description: 'Amount to withdraw (must be > 0)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Min(0.01)
  amount: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @Field({ nullable: true, description: 'External reference ID for reconciliation' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  referenceId?: string;
}
