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

    type AccountRequest {
      id: ID!
      requestNumber: String
      accountType: String
      currency: String
      initialDeposit: Float
      customerId: String
      status: String
      reviewedBy: String
      reviewNotes: String
      reviewedAt: String
      accountId: String
      createdAt: String
      updatedAt: String
    }

    type Subscription {
      accountRequestUpdated(customerId: ID!): AccountRequest
      newAccountRequest: AccountRequest
    }
  `);

  // Patch the subscription field with subscribe + resolve functions.
  // buildSchema creates types but not resolvers — we add them here.
  const subscriptionType = schema.getSubscriptionType()!;
  const fields = subscriptionType.getFields();

  // Customer-facing: filtered by customerId
  fields['accountRequestUpdated'].subscribe = (_root: any, args: any) => {
    return filterAsyncIterator(
      pubSub.asyncIterableIterator('ACCOUNT_REQUEST_UPDATED'),
      (payload: any) =>
        payload?.accountRequestUpdated?.customerId === args.customerId,
    );
  };

  fields['accountRequestUpdated'].resolve = (payload: any) => {
    return payload?.accountRequestUpdated;
  };

  // Banker-facing: all new requests (no filter)
  fields['newAccountRequest'].subscribe = () => {
    return pubSub.asyncIterableIterator('NEW_ACCOUNT_REQUEST');
  };

  fields['newAccountRequest'].resolve = (payload: any) => {
    return payload?.newAccountRequest;
  };

  return schema;
}

/**
 * Sets up a standalone graphql-ws WebSocket server on the NestJS HTTP server.
 * The WS server handles /graphql path — same path as Apollo but on WS protocol.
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

/**
 * Filters an async iterable, yielding only values that pass the filter function.
 */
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
