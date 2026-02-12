import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Customer } from './entities/customer.entity';
import { CustomerResolver } from './customer.resolver';
import { CustomerService } from './customer.service';
import { CustomerRepository } from './customer.repository';
import { AccountModule } from '../account/account.module';

@Module({
  imports: [TypeOrmModule.forFeature([Customer]), AccountModule],
  providers: [CustomerResolver, CustomerService, CustomerRepository],
  exports: [CustomerService],
})
export class CustomerModule {}
