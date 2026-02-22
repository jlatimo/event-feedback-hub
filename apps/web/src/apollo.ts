import { ApolloClient, InMemoryCache, HttpLink, split } from '@apollo/client';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { getMainDefinition } from '@apollo/client/utilities';
import { createClient as createWsClient } from 'graphql-ws';

// HTTP link for queries and mutations
const httpLink = new HttpLink({
  uri: '/graphql', // Vite proxy forwards this to http://localhost:4000/graphql
});

// WebSocket link for subscriptions
const wsLink = new GraphQLWsLink(
  createWsClient({
    url: `ws://${window.location.host}/graphql`, // Vite proxy handles ws: upgrade too
    retryAttempts: 5,
  }),
);

// Route traffic by operation type:
// subscription → WebSocket, everything else → HTTP
const splitLink = split(
  ({ query }) => {
    const def = getMainDefinition(query);
    return def.kind === 'OperationDefinition' && def.operation === 'subscription';
  },
  wsLink,
  httpLink,
);

export const apolloClient = new ApolloClient({
  link: splitLink,
  cache: new InMemoryCache({
    typePolicies: {
      FeedbackConnection: { merge: false },
    },
  }),
  defaultOptions: {
    watchQuery: { fetchPolicy: 'cache-and-network' },
  },
});