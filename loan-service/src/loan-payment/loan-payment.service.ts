import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { LoanPaymentRepository } from './loan-payment.repository';
import { LoanPayment } from './entities/loan-payment.entity';

@Injectable()
export class LoanPaymentService {
  private readonly logger = new Logger(LoanPaymentService.name);

  constructor(
    private readonly loanPaymentRepository: LoanPaymentRepository,
  ) {}

  async findByLoanId(loanId: string): Promise<LoanPayment[]> {
    return this.loanPaymentRepository.findByLoanId(loanId);
  }

  async findById(id: string): Promise<LoanPayment> {
    const payment = await this.loanPaymentRepository.findById(id);
    if (!payment) {
      throw new NotFoundException(`Loan payment with ID ${id} not found`);
    }
    return payment;
  }
}
