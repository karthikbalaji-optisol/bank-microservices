import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LoanPayment } from './entities/loan-payment.entity';

@Injectable()
export class LoanPaymentRepository {
  constructor(
    @InjectRepository(LoanPayment)
    private readonly repository: Repository<LoanPayment>,
  ) {}

  async findAll(): Promise<LoanPayment[]> {
    return this.repository.find({ order: { paymentDate: 'DESC' } });
  }

  async findById(id: string): Promise<LoanPayment | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByLoanId(loanId: string): Promise<LoanPayment[]> {
    return this.repository.find({ where: { loanId }, order: { paymentDate: 'DESC' } });
  }

  async create(input: Partial<LoanPayment>): Promise<LoanPayment> {
    const payment = this.repository.create(input);
    return this.repository.save(payment);
  }
}
