import {
  Resolver,
  Query,
  Mutation,
  Args,
  ID,
  ResolveReference,
} from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';

import { Card } from './entities/card.entity';
import { CardApplication } from './entities/card-application.entity';
import { CardTransaction } from '../transaction/entities/transaction.entity';

import { CardService } from './card.service';

import { ApplyCardInput } from './dto/apply-card.input';
import { ApproveCardInput } from './dto/approve-card.input';
import { UpdateCardInput } from './dto/update-card.input';
import { CloseCardInput } from './dto/close-card.input';
import { CardUsageInput } from './dto/card-usage.input';
import { CardRepaymentInput } from './dto/card-repayment.input';

import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtPayload } from '../common/interfaces/jwt-payload.interface';

// ─── Card Resolver ───────────────────────────────────────────────────

@Resolver(() => Card)
export class CardResolver {
  constructor(private readonly cardService: CardService) {}

  // Queries

  @Query(() => [Card], { name: 'cards', description: 'List all cards (Banker only)' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async findAll(): Promise<Card[]> {
    return this.cardService.findAll();
  }

  @Query(() => Card, { name: 'card', description: 'Get card details by ID (cached)' })
  @UseGuards(JwtAuthGuard)
  async findOne(@Args('id', { type: () => ID }) id: string): Promise<Card> {
    return this.cardService.getCardDetails(id);
  }

  @Query(() => [Card], { name: 'cardsByCustomer' })
  @UseGuards(JwtAuthGuard)
  async findByCustomer(
    @Args('customerId', { type: () => ID }) customerId: string,
  ): Promise<Card[]> {
    return this.cardService.findByCustomerId(customerId);
  }

  @Query(() => [Card], { name: 'cardsByAccount' })
  @UseGuards(JwtAuthGuard)
  async findByAccount(
    @Args('accountId', { type: () => ID }) accountId: string,
  ): Promise<Card[]> {
    return this.cardService.findByAccountId(accountId);
  }

  @Query(() => [CardTransaction], {
    name: 'cardTransactions',
    description: 'Get transaction history for a card',
  })
  @UseGuards(JwtAuthGuard)
  async getTransactions(
    @Args('cardId', { type: () => ID }) cardId: string,
  ): Promise<CardTransaction[]> {
    return this.cardService.findTransactionsByCardId(cardId);
  }

  // Mutations

  @Mutation(() => Card, { description: 'Update card details (Banker only)' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async updateCard(
    @Args('input') input: UpdateCardInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<Card> {
    return this.cardService.updateCard(input, user.sub);
  }

  @Mutation(() => Card, { description: 'Close / cancel a card (Banker only)' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async closeCard(
    @Args('input') input: CloseCardInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<Card> {
    return this.cardService.closeCard(input, user.sub);
  }

  @Mutation(() => CardTransaction, {
    description: 'Record a card usage (purchase / withdrawal)',
  })
  @UseGuards(JwtAuthGuard)
  async cardUsage(
    @Args('input') input: CardUsageInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<CardTransaction> {
    return this.cardService.cardUsage(input, user.sub);
  }

  @Mutation(() => CardTransaction, {
    description: 'Make a credit card repayment',
  })
  @UseGuards(JwtAuthGuard)
  async cardRepayment(
    @Args('input') input: CardRepaymentInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<CardTransaction> {
    return this.cardService.cardRepayment(input, user.sub);
  }

  // Federation

  @ResolveReference()
  async resolveReference(reference: {
    __typename: string;
    id: string;
  }): Promise<Card> {
    return this.cardService.findById(reference.id);
  }
}

// ─── Card Application Resolver ───────────────────────────────────────

@Resolver(() => CardApplication)
export class CardApplicationResolver {
  constructor(private readonly cardService: CardService) {}

  @Query(() => [CardApplication], {
    name: 'cardApplications',
    description: 'List all card applications (Banker only)',
  })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async findAll(): Promise<CardApplication[]> {
    return this.cardService.findAllApplications();
  }

  @Query(() => CardApplication, { name: 'cardApplication' })
  @UseGuards(JwtAuthGuard)
  async findOne(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<CardApplication> {
    return this.cardService.findApplicationById(id);
  }

  @Query(() => [CardApplication], { name: 'cardApplicationsByCustomer' })
  @UseGuards(JwtAuthGuard)
  async findByCustomer(
    @Args('customerId', { type: () => ID }) customerId: string,
  ): Promise<CardApplication[]> {
    return this.cardService.findApplicationsByCustomerId(customerId);
  }

  @Mutation(() => CardApplication, {
    description: 'Apply for a new card (validates account eligibility via read model)',
  })
  @UseGuards(JwtAuthGuard)
  async applyCard(
    @Args('input') input: ApplyCardInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<CardApplication> {
    return this.cardService.applyCard(input, user.sub);
  }

  @Mutation(() => CardApplication, {
    description: 'Approve or reject a card application (Banker only)',
  })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async approveCard(
    @Args('input') input: ApproveCardInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<CardApplication> {
    return this.cardService.approveCard(input, user.sub);
  }

}
