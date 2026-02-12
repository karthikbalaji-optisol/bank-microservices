import { InputType, Field, Float, Int } from '@nestjs/graphql';
import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { LoanType } from '../entities/loan.entity';

@InputType({ description: 'Input for applying for a new loan' })
export class ApplyLoanInput {
  @Field(() => LoanType)
  @IsEnum(LoanType)
  loanType: LoanType;

  @Field(() => Float, { description: 'Requested principal amount' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  principalAmount: number;

  @Field(() => Float, { description: 'Annual interest rate (%)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100)
  interestRate: number;

  @Field(() => Int, { description: 'Loan term in months (1–360)' })
  @IsNumber()
  @Min(1)
  @Max(360)
  termMonths: number;

  @Field({ description: 'Account to disburse into / debit repayments from' })
  @IsNotEmpty()
  @IsUUID()
  accountId: string;

  @Field()
  @IsNotEmpty()
  @IsUUID()
  customerId: string;

  @Field({ nullable: true, description: 'Purpose / reason for the loan' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  purpose?: string;
}
