import './tracing/tracing';

import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { Logger, ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { setupSubscriptionServer } from './subscriptions/setup-subscriptions';

async function bootstrap() {
  const logger = new Logger('AccountService');
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug', 'verbose'],
  });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('port') || 8081;

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  app.enableShutdownHooks();

  await app.listen(port);

  // Start standalone WebSocket subscription server
  setupSubscriptionServer(app);

  logger.log(`Account Service is running on http://localhost:${port}/graphql`);
  logger.log(`WebSocket subscriptions available at ws://localhost:${port}/graphql`);
}

bootstrap();
