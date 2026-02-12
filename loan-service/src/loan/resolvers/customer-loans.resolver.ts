import { Resolver, ResolveField, Parent } from '@nestjs/graphql';
import { Customer } from '../types/customer.type';
import { Loan } from '../entities/loan.entity';
import { LoanService } from '../loan.service';

@Resolver(() => Customer)
export class CustomerLoansResolver {
  constructor(private readonly loanService: LoanService) {}

  @ResolveField(() => [Loan], { description: 'Loans belonging to this customer' })
  async loans(@Parent() customer: Customer): Promise<Loan[]> {
    return this.loanService.findByCustomerId(customer.id);
  }
}
