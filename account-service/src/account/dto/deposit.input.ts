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

@InputType({ description: 'Input for depositing money into an account' })
export class DepositInput {
  @Field(() => ID)
  @IsUUID()
  accountId: string;

  @Field(() => Float, { description: 'Amount to deposit (must be > 0)' })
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
