import { Resolver, ResolveField, Parent } from '@nestjs/graphql';
import { Account } from '../types/account.type';
import { Card } from '../entities/card.entity';
import { CardService } from '../card.service';

@Resolver(() => Account)
export class AccountCardsResolver {
  constructor(private readonly cardService: CardService) {}

  @ResolveField(() => [Card], { description: 'Cards associated with this account' })
  async cards(@Parent() account: Account): Promise<Card[]> {
    return this.cardService.findByAccountId(account.id);
  }
}
