import { InputType, Field, ID, Float } from '@nestjs/graphql';
import { IsNumber, IsOptional, IsPositive, IsString, IsUUID, MaxLength, Min } from 'class-validator';

@InputType({ description: 'Input for making a loan repayment' })
export class RepayLoanInput {
  @Field(() => ID)
  @IsUUID()
  loanId: string;

  @Field(() => Float, { description: 'Repayment amount (must be > 0)' })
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
