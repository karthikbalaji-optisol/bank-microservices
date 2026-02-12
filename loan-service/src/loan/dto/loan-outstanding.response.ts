import { ObjectType, Field, ID, Float, Int } from '@nestjs/graphql';
import { LoanStatus } from '../entities/loan.entity';

@ObjectType({ description: 'Loan outstanding balance breakdown' })
export class LoanOutstandingResponse {
  @Field(() => ID)
  loanId: string;

  @Field()
  loanNumber: string;

  @Field(() => Float)
  principalAmount: number;

  @Field(() => Float)
  disbursedAmount: number;

  @Field(() => Float)
  outstandingAmount: number;

  @Field(() => Float)
  totalRepaid: number;

  @Field(() => Float)
  interestRate: number;

  @Field(() => Float)
  monthlyPayment: number;

  @Field(() => Int)
  termMonths: number;

  @Field(() => Int)
  remainingPayments: number;

  @Field(() => LoanStatus)
  status: LoanStatus;

  @Field()
  asOf: Date;
}
