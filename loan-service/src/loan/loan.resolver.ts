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

import { Loan } from './entities/loan.entity';
import { LoanDocument } from './entities/loan-document.entity';
import { LoanPayment } from '../loan-payment/entities/loan-payment.entity';
import { LoanOutstandingResponse } from './dto/loan-outstanding.response';

import { LoanService } from './loan.service';

import { ApplyLoanInput } from './dto/apply-loan.input';
import { ApproveLoanInput } from './dto/approve-loan.input';
import { UploadDocumentInput } from './dto/upload-document.input';
import { RepayLoanInput } from './dto/repay-loan.input';

import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import { JwtPayload } from '../common/interfaces/jwt-payload.interface';

@Resolver(() => Loan)
export class LoanResolver {
  constructor(private readonly loanService: LoanService) {}

  // ── Queries ────────────────────────────────────────────────────────

  @Query(() => [Loan], { name: 'loans', description: 'List all loans (Banker only)' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async findAll(): Promise<Loan[]> {
    return this.loanService.findAll();
  }

  @Query(() => Loan, { name: 'loan', description: 'Get loan details by ID (cached)' })
  @UseGuards(JwtAuthGuard)
  async findOne(@Args('id', { type: () => ID }) id: string): Promise<Loan> {
    return this.loanService.getLoanDetails(id);
  }

  @Query(() => [Loan], { name: 'loansByCustomer' })
  @UseGuards(JwtAuthGuard)
  async findByCustomer(
    @Args('customerId', { type: () => ID }) customerId: string,
  ): Promise<Loan[]> {
    return this.loanService.findByCustomerId(customerId);
  }

  @Query(() => [Loan], { name: 'loansByAccount' })
  @UseGuards(JwtAuthGuard)
  async findByAccount(
    @Args('accountId', { type: () => ID }) accountId: string,
  ): Promise<Loan[]> {
    return this.loanService.findByAccountId(accountId);
  }

  @Query(() => LoanOutstandingResponse, {
    name: 'loanOutstanding',
    description: 'Get loan outstanding balance breakdown',
  })
  @UseGuards(JwtAuthGuard)
  async getOutstanding(
    @Args('loanId', { type: () => ID }) loanId: string,
  ): Promise<LoanOutstandingResponse> {
    return this.loanService.getLoanOutstanding(loanId);
  }

  @Query(() => [LoanDocument], {
    name: 'loanDocuments',
    description: 'Get documents attached to a loan',
  })
  @UseGuards(JwtAuthGuard)
  async getDocuments(
    @Args('loanId', { type: () => ID }) loanId: string,
  ): Promise<LoanDocument[]> {
    return this.loanService.findDocumentsByLoanId(loanId);
  }

  @Query(() => [LoanPayment], {
    name: 'loanPayments',
    description: 'Get repayment history for a loan',
  })
  @UseGuards(JwtAuthGuard)
  async getPayments(
    @Args('loanId', { type: () => ID }) loanId: string,
  ): Promise<LoanPayment[]> {
    return this.loanService.findPaymentsByLoanId(loanId);
  }

  // ── Mutations ──────────────────────────────────────────────────────

  @Mutation(() => Loan, {
    description: 'Apply for a new loan (validates account eligibility via read model)',
  })
  @UseGuards(JwtAuthGuard)
  async applyLoan(
    @Args('input') input: ApplyLoanInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<Loan> {
    return this.loanService.applyLoan(input, user.sub);
  }

  @Mutation(() => LoanDocument, {
    description: 'Upload / link a supporting document to a pending loan',
  })
  @UseGuards(JwtAuthGuard)
  async uploadLoanDocument(
    @Args('input') input: UploadDocumentInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<LoanDocument> {
    return this.loanService.uploadDocument(input, user.sub);
  }

  @Mutation(() => Loan, {
    description: 'Approve or reject a loan application (Banker only)',
  })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.BANKER)
  async approveLoan(
    @Args('input') input: ApproveLoanInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<Loan> {
    return this.loanService.approveLoan(input, user.sub);
  }

  @Mutation(() => LoanPayment, {
    description: 'Make a loan repayment',
  })
  @UseGuards(JwtAuthGuard)
  async repayLoan(
    @Args('input') input: RepayLoanInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<LoanPayment> {
    return this.loanService.repayLoan(input, user.sub);
  }

  // ── Federation ─────────────────────────────────────────────────────

  @ResolveReference()
  async resolveReference(reference: {
    __typename: string;
    id: string;
  }): Promise<Loan> {
    return this.loanService.findById(reference.id);
  }
}
