import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoanPayment } from './entities/loan-payment.entity';
import { LoanPaymentResolver } from './loan-payment.resolver';
import { LoanPaymentService } from './loan-payment.service';
import { LoanPaymentRepository } from './loan-payment.repository';

@Module({
  imports: [TypeOrmModule.forFeature([LoanPayment])],
  providers: [LoanPaymentResolver, LoanPaymentService, LoanPaymentRepository],
  exports: [LoanPaymentService],
})
export class LoanPaymentModule {}
