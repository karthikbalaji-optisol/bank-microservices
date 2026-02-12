import { Resolver, Query, Args, ID, ResolveReference } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { CardTransaction } from './entities/transaction.entity';
import { TransactionService } from './transaction.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@Resolver(() => CardTransaction)
export class TransactionResolver {
  constructor(private readonly transactionService: TransactionService) {}

  @Query(() => CardTransaction, {
    name: 'cardTransaction',
    description: 'Get a specific transaction by ID',
  })
  @UseGuards(JwtAuthGuard)
  async findOne(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<CardTransaction> {
    return this.transactionService.findById(id);
  }

  @ResolveReference()
  async resolveReference(reference: {
    __typename: string;
    id: string;
  }): Promise<CardTransaction> {
    return this.transactionService.findById(reference.id);
  }
}
