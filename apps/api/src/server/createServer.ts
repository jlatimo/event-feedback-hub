import {
  createServer as createHttpServer,
  type IncomingMessage,
  type ServerResponse,
} from 'http';
import { createYoga } from 'graphql-yoga';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { WebSocketServer } from 'ws';
import { useServer } from 'graphql-ws/lib/use/ws';
import { type Context } from 'graphql-ws';
import { GraphQLError } from 'graphql';
import { typeDefs } from '../graphql/schema.js';
import { createResolvers, type ResolverContext } from '../graphql/resolvers.js';
import { InMemoryEventRepository } from '../repositories/inmemory/InMemoryEventRepository.js';
import { InMemoryFeedbackRepository } from '../repositories/inmemory/InMemoryFeedbackRepository.js';
import { InMemoryPubSub } from '../realtime/InMemoryPubSub.js';

const MAX_BODY_BYTES = 100 * 1024; // 100 KB
const IS_PROD       = process.env.NODE_ENV === 'production';

// ---------------------------------------------------------------------------
// Wiring — swap these three lines to change storage or pub/sub backends
// ---------------------------------------------------------------------------
const eventRepo    = new InMemoryEventRepository();
const feedbackRepo = new InMemoryFeedbackRepository();
const pubsub       = new InMemoryPubSub();
const resolvers    = createResolvers(eventRepo, feedbackRepo, pubsub);

// ---------------------------------------------------------------------------
// Single schema object shared by HTTP and WebSocket handlers
// ---------------------------------------------------------------------------
const schema = makeExecutableSchema({ typeDefs, resolvers });

// ---------------------------------------------------------------------------
// Production: block introspection queries
// ---------------------------------------------------------------------------
const disableIntrospectionPlugin = {
  onValidate({ addValidationRule }: any) {
    addValidationRule((context: any) => ({
      Field(node: any) {
        if (node.name.value === '__schema' || node.name.value === '__type') {
          context.reportError(
            new GraphQLError('GraphQL introspection is disabled in production.'),
          );
        }
      },
    }));
  },
};

function getAllowedOrigins(): string[] {
  const env = process.env.CORS_ORIGIN;
  if (env) return env.split(',').map(s => s.trim());
  return ['http://localhost:5173', 'http://127.0.0.1:5173'];
}

function getIp(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string') return fwd.split(',')[0].trim();
  return req.socket?.remoteAddress ?? 'unknown';
}

// ---------------------------------------------------------------------------
// GraphQL Yoga instance (handles HTTP queries and mutations)
// ---------------------------------------------------------------------------
const yoga = createYoga<{ req: IncomingMessage; res: ServerResponse }>({
  schema,
  context: ({ req }: { req: IncomingMessage }) => ({ ip: getIp(req) } satisfies ResolverContext),
  cors: {
    origin: getAllowedOrigins(),
    methods: ['GET', 'POST', 'OPTIONS'],
    credentials: true,
  },
  graphiql: !IS_PROD,
  plugins: IS_PROD ? [disableIntrospectionPlugin] : [],
  maskedErrors: IS_PROD,
});

// ---------------------------------------------------------------------------
// HTTP + WebSocket server (subscriptions on the same port as HTTP)
// ---------------------------------------------------------------------------
export function createServer() {
  const httpServer = createHttpServer((req, res) => {
    // Health endpoint — no GraphQL overhead
    if (req.method === 'GET' && req.url === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', ts: new Date().toISOString() }));
      return;
    }

    // Reject oversized bodies before they reach the resolver
    const contentLength = parseInt(req.headers['content-length'] ?? '0', 10);
    if (contentLength > MAX_BODY_BYTES) {
      res.writeHead(413, { 'Content-Type': 'text/plain' });
      res.end('Request entity too large (max 100 KB)');
      return;
    }

    yoga.handle(req, res);
  });

  // WebSocket server on the same port — Node routes upgrade requests automatically
  const wss = new WebSocketServer({ server: httpServer });

  useServer(
    {
      schema,
      context: (wsCtx: Context) => {
        const ip = getIp((wsCtx.extra as { request: IncomingMessage }).request);
        return { ip } satisfies ResolverContext;
      },
    },
    wss as any, // cast: ESM/CJS @types/ws version mismatch
  );

  return httpServer;
}