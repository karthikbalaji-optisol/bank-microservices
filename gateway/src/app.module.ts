import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import {
  ApolloGatewayDriver,
  ApolloGatewayDriverConfig,
} from '@nestjs/apollo';
import { IntrospectAndCompose } from '@apollo/gateway';
import configuration from './config/configuration';
import { validationSchema } from './config/validation';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { AuthenticatedDataSource } from './graphql/gateway.datasource';
import { formatGraphQLError } from './graphql/error-formatter';
import { CorrelationIdMiddleware } from './middleware/correlation-id.middleware';
import { JwtVerificationMiddleware } from './middleware/jwt-verification.middleware';
import { RequestLoggingMiddleware } from './middleware/request-logging.middleware';
import { RateLimitMiddleware } from './middleware/rate-limit.middleware';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema,
      validationOptions: { abortEarly: true },
    }),

    GraphQLModule.forRootAsync<ApolloGatewayDriverConfig>({
      driver: ApolloGatewayDriver,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        server: {
          context: ({ req }: { req: any }) => ({ req }),
          cors: true,
          formatError: formatGraphQLError,
          includeStacktraceInErrorResponses:
            configService.get<string>('nodeEnv') !== 'production',
        },
        gateway: {
          supergraphSdl: new IntrospectAndCompose({
            subgraphs: [
              {
                name: 'account',
                url: configService.get<string>(
                  'services.account',
                  'http://localhost:8081/graphql',
                ),
              },
              {
                name: 'loan',
                url: configService.get<string>(
                  'services.loan',
                  'http://localhost:8082/graphql',
                ),
              },
              {
                name: 'card',
                url: configService.get<string>(
                  'services.card',
                  'http://localhost:8083/graphql',
                ),
              },
            ],
          }),
          buildService({ url }) {
            return new AuthenticatedDataSource({ url });
          },
        },
      }),
    }),

    AuthModule,
    HealthModule,
  ],
})
export class AppModule implements NestModule {
  /**
   * Middleware execution order:
   *   1. CorrelationId  – generates / propagates correlation + request IDs
   *   2. RateLimit      – enforces request rate per client IP
   *   3. JwtVerification– verifies JWT and attaches req.user (non-blocking)
   *   4. RequestLogging – logs method, path, status, duration, user info
   */
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(
        CorrelationIdMiddleware,
        RateLimitMiddleware,
        JwtVerificationMiddleware,
        RequestLoggingMiddleware,
      )
      .forRoutes('*');
  }
}
