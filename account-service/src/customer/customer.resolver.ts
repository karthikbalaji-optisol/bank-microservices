import { Resolver, Query, Mutation, Args, ID, ResolveReference, ResolveField, Parent } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Customer } from './entities/customer.entity';
import { CustomerService } from './customer.service';
import { CreateCustomerInput } from './dto/create-customer.input';
import { UpdateCustomerInput } from './dto/update-customer.input';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { Account } from '../account/entities/account.entity';
import { AccountService } from '../account/account.service';

@Resolver(() => Customer)
export class CustomerResolver {
  constructor(
    private readonly customerService: CustomerService,
    private readonly accountService: AccountService,
  ) {}

  @Query(() => [Customer], { name: 'customers', description: 'Get all customers (Banker only)' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async findAll(): Promise<Customer[]> {
    return this.customerService.findAll();
  }

  @Query(() => Customer, { name: 'customer', description: 'Get customer by ID' })
  @UseGuards(JwtAuthGuard)
  async findOne(@Args('id', { type: () => ID }) id: string): Promise<Customer> {
    return this.customerService.findById(id);
  }

  @Mutation(() => Customer, { description: 'Create a new customer' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async createCustomer(@Args('input') input: CreateCustomerInput): Promise<Customer> {
    return this.customerService.create(input);
  }

  @Mutation(() => Customer, { description: 'Update an existing customer' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async updateCustomer(@Args('input') input: UpdateCustomerInput): Promise<Customer> {
    return this.customerService.update(input);
  }

  @ResolveField(() => [Account], { description: 'Accounts belonging to this customer' })
  async accounts(@Parent() customer: Customer): Promise<Account[]> {
    return this.accountService.findByCustomerId(customer.id);
  }

  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }): Promise<Customer> {
    return this.customerService.findById(reference.id);
  }
}
