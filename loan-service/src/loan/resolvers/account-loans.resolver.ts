import { Resolver, ResolveField, Parent } from '@nestjs/graphql';
import { Account } from '../types/account.type';
import { Loan } from '../entities/loan.entity';
import { LoanService } from '../loan.service';

@Resolver(() => Account)
export class AccountLoansResolver {
  constructor(private readonly loanService: LoanService) {}

  @ResolveField(() => [Loan], { description: 'Loans associated with this account' })
  async loans(@Parent() account: Account): Promise<Loan[]> {
    return this.loanService.findByAccountId(account.id);
  }
}
