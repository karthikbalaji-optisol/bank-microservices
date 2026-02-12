import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Loan } from './entities/loan.entity';
import { LoanDocument } from './entities/loan-document.entity';
import { AccountReadModel } from './entities/account-read-model.entity';
import { LoanPayment } from '../loan-payment/entities/loan-payment.entity';
import { LoanResolver } from './loan.resolver';
import { LoanService } from './loan.service';
import { LoanRepository } from './loan.repository';
import { AccountLoansResolver } from './resolvers/account-loans.resolver';
import { CustomerLoansResolver } from './resolvers/customer-loans.resolver';

@Module({
  imports: [
    TypeOrmModule.forFeature([Loan, LoanDocument, AccountReadModel, LoanPayment]),
  ],
  providers: [
    LoanResolver,
    LoanService,
    LoanRepository,
    AccountLoansResolver,
    CustomerLoansResolver,
  ],
  exports: [LoanService],
})
export class LoanModule {}
