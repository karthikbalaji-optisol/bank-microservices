import {
  Resolver,
  Query,
  Mutation,
  Args,
  ID,
  Int,
  ResolveReference,
} from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';

import { Account } from './entities/account.entity';
import { AccountRequest } from './entities/account-request.entity';
import { AccountTransaction } from './entities/account-transaction.entity';
import { AccountBalanceResponse } from './dto/account-balance.response';

import { AccountService } from './account.service';

import { RequestAccountInput } from './dto/request-account.input';
import { ApproveAccountInput } from './dto/approve-account.input';
import { DepositInput } from './dto/deposit.input';
import { WithdrawInput } from './dto/withdraw.input';

import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtPayload } from '../common/interfaces/jwt-payload.interface';

// ─────────────────────────────────────────────────────────────────────
//  Account Resolver
// ─────────────────────────────────────────────────────────────────────

@Resolver(() => Account)
export class AccountResolver {
  constructor(private readonly accountService: AccountService) {}

  // ── Queries ────────────────────────────────────────────────────────

  @Query(() => [Account], {
    name: 'accounts',
    description: 'List all accounts (Banker only)',
  })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async findAll(): Promise<Account[]> {
    return this.accountService.findAll();
  }

  @Query(() => Account, {
    name: 'account',
    description: 'Get account details by ID (with Redis cache)',
  })
  @UseGuards(JwtAuthGuard)
  async findOne(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Account> {
    return this.accountService.getAccountDetails(id);
  }

  @Query(() => [Account], {
    name: 'accountsByCustomer',
    description: 'Get all accounts for a customer',
  })
  @UseGuards(JwtAuthGuard)
  async findByCustomer(
    @Args('customerId', { type: () => ID }) customerId: string,
  ): Promise<Account[]> {
    return this.accountService.findByCustomerId(customerId);
  }

  @Query(() => AccountBalanceResponse, {
    name: 'accountBalance',
    description: 'Get current balance for an account',
  })
  @UseGuards(JwtAuthGuard)
  async getBalance(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<AccountBalanceResponse> {
    return this.accountService.getAccountBalance(id);
  }

  @Query(() => [AccountTransaction], {
    name: 'accountTransactions',
    description: 'Get transaction history for an account',
  })
  @UseGuards(JwtAuthGuard)
  async getTransactions(
    @Args('accountId', { type: () => ID }) accountId: string,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 50 })
    limit: number,
    @Args('offset', { type: () => Int, nullable: true, defaultValue: 0 })
    offset: number,
  ): Promise<AccountTransaction[]> {
    return this.accountService.findTransactions(accountId, limit, offset);
  }

  // ── Mutations ──────────────────────────────────────────────────────

  @Mutation(() => AccountRequest, {
    description: 'Request a new bank account (creates a pending request)',
  })
  @UseGuards(JwtAuthGuard)
  async requestAccount(
    @Args('input') input: RequestAccountInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<AccountRequest> {
    return this.accountService.requestAccount(input, user.sub);
  }

  @Mutation(() => AccountRequest, {
    description: 'Approve or reject an account request (Banker only)',
  })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async approveAccount(
    @Args('input') input: ApproveAccountInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<AccountRequest> {
    return this.accountService.approveAccount(input, user.sub);
  }

  @Mutation(() => AccountTransaction, {
    description: 'Deposit money into an account',
  })
  @UseGuards(JwtAuthGuard)
  async deposit(
    @Args('input') input: DepositInput,
  ): Promise<AccountTransaction> {
    return this.accountService.deposit(input);
  }

  @Mutation(() => AccountTransaction, {
    description: 'Withdraw money from an account',
  })
  @UseGuards(JwtAuthGuard)
  async withdraw(
    @Args('input') input: WithdrawInput,
  ): Promise<AccountTransaction> {
    return this.accountService.withdraw(input);
  }

  @Mutation(() => Account, {
    description: 'Close a bank account (Banker only, balance must be zero)',
  })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async closeAccount(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<Account> {
    return this.accountService.closeAccount(id, user.sub);
  }

  // ── Federation ─────────────────────────────────────────────────────

  @ResolveReference()
  async resolveReference(reference: {
    __typename: string;
    id: string;
  }): Promise<Account> {
    return this.accountService.findById(reference.id);
  }
}

// ─────────────────────────────────────────────────────────────────────
//  Account Request Resolver
// ─────────────────────────────────────────────────────────────────────

@Resolver(() => AccountRequest)
export class AccountRequestResolver {
  constructor(private readonly accountService: AccountService) {}

  @Query(() => [AccountRequest], {
    name: 'accountRequests',
    description: 'List all account requests (Banker only)',
  })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async findAllRequests(): Promise<AccountRequest[]> {
    return this.accountService.findAllRequests();
  }

  @Query(() => AccountRequest, {
    name: 'accountRequest',
    description: 'Get a specific account request by ID',
  })
  @UseGuards(JwtAuthGuard)
  async findRequest(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<AccountRequest> {
    return this.accountService.findRequestById(id);
  }

  @Query(() => [AccountRequest], {
    name: 'accountRequestsByCustomer',
    description: 'Get all account requests for a customer',
  })
  @UseGuards(JwtAuthGuard)
  async findRequestsByCustomer(
    @Args('customerId', { type: () => ID }) customerId: string,
  ): Promise<AccountRequest[]> {
    return this.accountService.findRequestsByCustomerId(customerId);
  }

}
