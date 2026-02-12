import {
  ApolloClient,
  InMemoryCache,
  createHttpLink,
  from,
  split,
  ApolloLink,
} from '@apollo/client';
import { onError } from '@apollo/client/link/error';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { getMainDefinition } from '@apollo/client/utilities';
import { createClient } from 'graphql-ws';
import { GATEWAY_URL, TOKEN_KEY } from '../utils/constants';

// ── Auth link: injects Bearer token ──
const authLink = new ApolloLink((operation, forward) => {
  const token = localStorage.getItem(TOKEN_KEY);
  operation.setContext(({ headers = {} }) => ({
    headers: {
      ...headers,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
  }));
  return forward(operation);
});

// ── Error link: global error handling ──
const errorLink = onError(({ graphQLErrors, networkError }) => {
  if (graphQLErrors) {
    for (const err of graphQLErrors) {
      const code = (err.extensions as any)?.code;
      if (code === 'UNAUTHENTICATED') {
        localStorage.removeItem(TOKEN_KEY);
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
      }
      console.error(`[GraphQL Error] ${code}: ${err.message}`);
    }
  }
  if (networkError) {
    console.error(`[Network Error]: ${networkError.message}`);
  }
});

// ── HTTP link (queries & mutations via gateway) ──
const httpLink = createHttpLink({ uri: GATEWAY_URL });

// ── WebSocket links (subscriptions direct to subgraphs) ──
const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const wsHost = window.location.host;

const accountWsLink = new GraphQLWsLink(
  createClient({
    url: `${wsProtocol}//${wsHost}/ws-account`,
    connectionParams: () => ({
      authorization: localStorage.getItem(TOKEN_KEY)
        ? `Bearer ${localStorage.getItem(TOKEN_KEY)}`
        : '',
    }),
    shouldRetry: () => true,
    retryAttempts: 5,
  }),
);

const loanWsLink = new GraphQLWsLink(
  createClient({
    url: `${wsProtocol}//${wsHost}/ws-loan`,
    connectionParams: () => ({
      authorization: localStorage.getItem(TOKEN_KEY)
        ? `Bearer ${localStorage.getItem(TOKEN_KEY)}`
        : '',
    }),
    shouldRetry: () => true,
    retryAttempts: 5,
  }),
);

const cardWsLink = new GraphQLWsLink(
  createClient({
    url: `${wsProtocol}//${wsHost}/ws-card`,
    connectionParams: () => ({
      authorization: localStorage.getItem(TOKEN_KEY)
        ? `Bearer ${localStorage.getItem(TOKEN_KEY)}`
        : '',
    }),
    shouldRetry: () => true,
    retryAttempts: 5,
  }),
);

// ── Helper: get subscription operation name ──
function getSubscriptionName(query: any): string | null {
  const definition = getMainDefinition(query);
  if (
    definition.kind === 'OperationDefinition' &&
    definition.operation === 'subscription'
  ) {
    // Use the first selection's name if available
    const selections = definition.selectionSet.selections;
    if (selections.length > 0 && selections[0].kind === 'Field') {
      return (selections[0] as any).name.value;
    }
  }
  return null;
}

// ── Route subscriptions to the correct WS link ──
const ACCOUNT_SUBSCRIPTIONS = ['accountRequestUpdated', 'newAccountRequest'];
const LOAN_SUBSCRIPTIONS = ['loanStatusUpdated', 'newLoanApplication'];
const CARD_SUBSCRIPTIONS = ['cardApplicationUpdated', 'newCardApplication'];

function isSubscription(query: any): boolean {
  const definition = getMainDefinition(query);
  return (
    definition.kind === 'OperationDefinition' &&
    definition.operation === 'subscription'
  );
}

// Split: subscription → WS link; query/mutation → HTTP link
const wsLink = split(
  ({ query }) => {
    const name = getSubscriptionName(query);
    return name !== null && LOAN_SUBSCRIPTIONS.includes(name);
  },
  loanWsLink,
  split(
    ({ query }) => {
      const name = getSubscriptionName(query);
      return name !== null && CARD_SUBSCRIPTIONS.includes(name);
    },
    cardWsLink,
    accountWsLink, // default WS link for account subscriptions
  ),
);

const splitLink = split(
  ({ query }) => isSubscription(query),
  wsLink,
  from([authLink, httpLink]),
);

// ── Client ──
export const apolloClient = new ApolloClient({
  link: from([errorLink, splitLink]),
  cache: new InMemoryCache(),
  defaultOptions: {
    watchQuery: { fetchPolicy: 'cache-and-network', errorPolicy: 'all' },
    query: { fetchPolicy: 'network-only', errorPolicy: 'all' },
    mutate: { errorPolicy: 'all' },
  },
});
