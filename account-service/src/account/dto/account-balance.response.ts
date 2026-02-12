import { ObjectType, Field, ID, Float } from '@nestjs/graphql';
import { AccountStatus } from '../entities/account.entity';

@ObjectType({ description: 'Response type for account balance queries' })
export class AccountBalanceResponse {
  @Field(() => ID)
  accountId: string;

  @Field()
  accountNumber: string;

  @Field(() => Float)
  balance: number;

  @Field()
  currency: string;

  @Field(() => AccountStatus)
  status: AccountStatus;

  @Field()
  asOf: Date;
}
