import { InputType, Field, Float } from '@nestjs/graphql';
import { IsNotEmpty, IsNumber, IsPositive, IsUUID } from 'class-validator';

@InputType()
export class CreateLoanPaymentInput {
  @Field()
  @IsNotEmpty()
  @IsUUID()
  loanId: string;

  @Field(() => Float)
  @IsNumber()
  @IsPositive()
  amount: number;

  @Field(() => Float)
  @IsNumber()
  @IsPositive()
  principalPortion: number;

  @Field(() => Float)
  @IsNumber()
  @IsPositive()
  interestPortion: number;
}
