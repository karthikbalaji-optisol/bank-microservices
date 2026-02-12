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
import { CardModule } from './card/card.module';
import { TransactionModule } from './transaction/transaction.module';
import { HealthModule } from './health/health.module';
import { KafkaModule } from './kafka/kafka.module';
import { RedisModule } from './redis/redis.module';
import { PubSubModule } from './pubsub/pubsub.module';
import { JwtStrategy } from './common/strategies/jwt.strategy';
import { Card } from './card/entities/card.entity';
import { CardApplication } from './card/entities/card-application.entity';
import { AccountReadModel } from './card/entities/account-read-model.entity';
import { CardTransaction } from './transaction/entities/transaction.entity';
import { Account } from './card/types/account.type';
import { Customer } from './card/types/customer.type';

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
        entities: [Card, CardApplication, AccountReadModel, CardTransaction],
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

    CardModule,
    TransactionModule,
    HealthModule,
    KafkaModule,
    RedisModule,
    PubSubModule,
  ],
  providers: [JwtStrategy],
})
export class AppModule {}
