import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Account } from './entities/account.entity';
import { AccountRequest } from './entities/account-request.entity';
import { AccountTransaction } from './entities/account-transaction.entity';
import { AccountResolver, AccountRequestResolver } from './account.resolver';
import { AccountService } from './account.service';
import { AccountRepository } from './account.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([Account, AccountRequest, AccountTransaction]),
  ],
  providers: [
    AccountResolver,
    AccountRequestResolver,
    AccountService,
    AccountRepository,
  ],
  exports: [AccountService],
})
export class AccountModule {}
