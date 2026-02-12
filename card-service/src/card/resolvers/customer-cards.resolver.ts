import { Resolver, ResolveField, Parent } from '@nestjs/graphql';
import { Customer } from '../types/customer.type';
import { Card } from '../entities/card.entity';
import { CardService } from '../card.service';

@Resolver(() => Customer)
export class CustomerCardsResolver {
  constructor(private readonly cardService: CardService) {}

  @ResolveField(() => [Card], { description: 'Cards belonging to this customer' })
  async cards(@Parent() customer: Customer): Promise<Card[]> {
    return this.cardService.findByCustomerId(customer.id);
  }
}
