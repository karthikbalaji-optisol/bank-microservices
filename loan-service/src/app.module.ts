import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import {
  ApolloFederationDriver,
  ApolloFederationDriverConfig,
} from '@nestjs/apollo';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import configuration from './config/configuration';
import { validationSchema } from './config/validation';
import { LoanModule } from './loan/loan.module';
import { LoanPaymentModule } from './loan-payment/loan-payment.module';
import { HealthModule } from './health/health.module';
import { KafkaModule } from './kafka/kafka.module';
import { RedisModule } from './redis/redis.module';
import { PubSubModule } from './pubsub/pubsub.module';
import { JwtStrategy } from './common/strategies/jwt.strategy';
import { Loan } from './loan/entities/loan.entity';
import { LoanPayment } from './loan-payment/entities/loan-payment.entity';
import { LoanDocument } from './loan/entities/loan-document.entity';
import { AccountReadModel } from './loan/entities/account-read-model.entity';
import { Account } from './loan/types/account.type';
import { Customer } from './loan/types/customer.type';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema,
      validationOptions: { abortEarly: true },
    }),

    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      buildSchemaOptions: {
        orphanedTypes: [Account, Customer],
      },
      context: ({ req }: { req: any }) => ({ req }),
      playground: process.env.NODE_ENV !== 'production',
    }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('database.host'),
        port: configService.get<number>('database.port'),
        username: configService.get<string>('database.username'),
        password: configService.get<string>('database.password'),
        database: configService.get<string>('database.name'),
        entities: [Loan, LoanPayment, LoanDocument, AccountReadModel],
        synchronize: configService.get<boolean>('database.synchronize'),
        logging: configService.get<boolean>('database.logging'),
        ssl:
          configService.get<string>('nodeEnv') === 'production'
            ? { rejectUnauthorized: false }
            : false,
      }),
    }),

    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('jwt.secret'),
        signOptions: { expiresIn: '3600s' },
      }),
    }),

    LoanModule,
    LoanPaymentModule,
    HealthModule,
    KafkaModule,
    RedisModule,
    PubSubModule,
  ],
  providers: [JwtStrategy],
})
export class AppModule {}
