import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { AuthService } from './auth.service';
import { AuthResolver } from './auth.resolver';
import { Banker } from './entities/banker.entity';
import { Customer } from '../customer/entities/customer.entity';
import { Account } from '../account/entities/account.entity';
import { AccountRequest } from '../account/entities/account-request.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Customer, Account, AccountRequest, Banker]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('jwt.secret'),
        signOptions: {
          expiresIn: configService.get<string>('jwt.expiration', '8h'),
        },
      }),
    }),
  ],
  providers: [AuthService, AuthResolver],
  exports: [AuthService],
})
export class AuthModule {}
