import { Resolver, Query, Args, ID, ResolveReference } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { LoanPayment } from './entities/loan-payment.entity';
import { LoanPaymentService } from './loan-payment.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@Resolver(() => LoanPayment)
export class LoanPaymentResolver {
  constructor(private readonly loanPaymentService: LoanPaymentService) {}

  @Query(() => LoanPayment, { name: 'loanPayment', description: 'Get a specific payment by ID' })
  @UseGuards(JwtAuthGuard)
  async findById(@Args('id', { type: () => ID }) id: string): Promise<LoanPayment> {
    return this.loanPaymentService.findById(id);
  }

  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }): Promise<LoanPayment> {
    return this.loanPaymentService.findById(reference.id);
  }
}
