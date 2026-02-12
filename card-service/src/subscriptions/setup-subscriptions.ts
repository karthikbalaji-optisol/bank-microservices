import { INestApplication, Logger } from '@nestjs/common';
import { execute, subscribe, buildSchema } from 'graphql';
import { WebSocketServer } from 'ws';
import { useServer } from 'graphql-ws/use/ws';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PUB_SUB } from '../pubsub/pubsub.module';

const logger = new Logger('SubscriptionServer');

/**
 * Builds a standalone subscription-only GraphQL schema.
 * This is separate from the Apollo Federation subgraph schema because
 * ApolloFederationDriver does not support subscriptions.
 */
function buildSubscriptionSchema(pubSub: RedisPubSub) {
  const schema = buildSchema(`
    type Query {
      _empty: String
    }

    type CardApplication {
      id: ID!
      applicationNumber: String
      cardType: String
      accountId: String
      customerId: String
      requestedCreditLimit: Float
      status: String
      reviewedBy: String
      reviewNotes: String
      cardId: String
      createdAt: String
      updatedAt: String
    }

    type Subscription {
      cardApplicationUpdated(customerId: ID!): CardApplication
      newCardApplication: CardApplication
    }
  `);

  const subscriptionType = schema.getSubscriptionType()!;
  const fields = subscriptionType.getFields();

  // Customer-facing: filtered by customerId
  fields['cardApplicationUpdated'].subscribe = (_root: any, args: any) => {
    return filterAsyncIterator(
      pubSub.asyncIterableIterator('CARD_APPLICATION_UPDATED'),
      (payload: any) =>
        payload?.cardApplicationUpdated?.customerId === args.customerId,
    );
  };

  fields['cardApplicationUpdated'].resolve = (payload: any) => {
    return payload?.cardApplicationUpdated;
  };

  // Banker-facing: all new card applications (no filter)
  fields['newCardApplication'].subscribe = () => {
    return pubSub.asyncIterableIterator('NEW_CARD_APPLICATION');
  };

  fields['newCardApplication'].resolve = (payload: any) => {
    return payload?.newCardApplication;
  };

  return schema;
}

/**
 * Sets up a standalone graphql-ws WebSocket server on the NestJS HTTP server.
 */
export function setupSubscriptionServer(app: INestApplication): void {
  const pubSub = app.get<RedisPubSub>(PUB_SUB);
  const httpServer = app.getHttpServer();

  const schema = buildSubscriptionSchema(pubSub);

  const wsServer = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request: any, socket: any, head: any) => {
    const pathname = new URL(
      request.url || '',
      `http://${request.headers.host}`,
    ).pathname;

    if (pathname === '/graphql') {
      wsServer.handleUpgrade(request, socket, head, (ws) => {
        wsServer.emit('connection', ws, request);
      });
    }
  });

  useServer(
    {
      schema,
      execute: execute as any,
      subscribe: subscribe as any,
    },
    wsServer,
  );

  logger.log('WebSocket subscription server ready on /graphql');
}

async function* filterAsyncIterator<T>(
  asyncIterable: AsyncIterable<T>,
  filterFn: (value: T) => boolean,
): AsyncGenerator<T> {
  for await (const value of asyncIterable) {
    if (filterFn(value)) {
      yield value;
    }
  }
}
