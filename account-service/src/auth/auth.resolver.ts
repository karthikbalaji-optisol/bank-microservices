import { Resolver, Mutation, Args } from '@nestjs/graphql';
import { Logger } from '@nestjs/common';

import { AuthService } from './auth.service';
import { AuthResponse } from './dto/auth-response';
import { CustomerApplyInput } from './dto/customer-apply.input';
import { CustomerLoginInput } from './dto/customer-login.input';
import { BankerRegisterInput } from './dto/banker-register.input';
import { BankerLoginInput } from './dto/banker-login.input';
import { AccountRequest } from '../account/entities/account-request.entity';

/**
 * All mutations in this resolver are PUBLIC — no authentication guards.
 */
@Resolver()
export class AuthResolver {
  private readonly logger = new Logger(AuthResolver.name);

  constructor(private readonly authService: AuthService) {}

  // ── Customer ──────────────────────────────────────────────────────

  @Mutation(() => AccountRequest, {
    name: 'customerApply',
    description:
      'Public mutation — apply for a bank account. Creates customer profile + pending account request.',
  })
  async customerApply(
    @Args('input') input: CustomerApplyInput,
  ): Promise<AccountRequest> {
    return this.authService.customerApply(input);
  }

  @Mutation(() => AuthResponse, {
    name: 'customerLogin',
    description:
      'Authenticate a customer using email + date of birth. Requires at least one approved account.',
  })
  async customerLogin(
    @Args('input') input: CustomerLoginInput,
  ): Promise<AuthResponse> {
    return this.authService.customerLogin(input);
  }

  // ── Banker ────────────────────────────────────────────────────────

  @Mutation(() => AuthResponse, {
    name: 'bankerRegister',
    description:
      'Register a new banker with full name, mobile number, and password.',
  })
  async bankerRegister(
    @Args('input') input: BankerRegisterInput,
  ): Promise<AuthResponse> {
    return this.authService.bankerRegister(input);
  }

  @Mutation(() => AuthResponse, {
    name: 'bankerLogin',
    description: 'Authenticate a banker using mobile number + password.',
  })
  async bankerLogin(
    @Args('input') input: BankerLoginInput,
  ): Promise<AuthResponse> {
    return this.authService.bankerLogin(input);
  }
}
