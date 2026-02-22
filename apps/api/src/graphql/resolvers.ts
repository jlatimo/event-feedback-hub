import { GraphQLError } from 'graphql';
import { z } from 'zod';
import type { Feedback } from '../domain/Feedback.js';
import type { EventRepository } from '../repositories/EventRepository.js';
import type { FeedbackFilter, FeedbackRepository } from '../repositories/FeedbackRepository.js';
import type { PubSub } from '../realtime/PubSub.js';

// ---------------------------------------------------------------------------
// Rate limiter — sliding window, IP-based, in-memory
// 10 submissions per IP per minute
// ---------------------------------------------------------------------------
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX       = 10;
const rateLimitStore       = new Map<string, number[]>();

function enforceRateLimit(ip: string): void {
  const now        = Date.now();
  const timestamps = (rateLimitStore.get(ip) ?? []).filter(t => now - t < RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= RATE_LIMIT_MAX) {
    throw new GraphQLError('Rate limit exceeded — try again in a minute.', {
      extensions: { code: 'RATE_LIMITED', http: { status: 429 } },
    });
  }
  timestamps.push(now);
  rateLimitStore.set(ip, timestamps);
}

// Purge stale entries every minute to prevent memory growth
setInterval(() => {
  const cutoff = Date.now() - RATE_LIMIT_WINDOW_MS;
  for (const [ip, ts] of rateLimitStore) {
    const fresh = ts.filter(t => t > cutoff);
    fresh.length === 0 ? rateLimitStore.delete(ip) : rateLimitStore.set(ip, fresh);
  }
}, 60_000);

// ---------------------------------------------------------------------------
// Zod validation schemas
// ---------------------------------------------------------------------------
const submitFeedbackSchema = z.object({
  eventId: z.string().min(1, 'eventId is required'),
  text:    z.string().min(1, 'text must not be empty').max(1000, 'text must be 1000 chars or fewer'),
  rating:  z.number().int('rating must be an integer').min(1, 'rating must be at least 1').max(5, 'rating must be 5 or less'),
});

const feedbackFilterSchema = z
  .object({
    rating:    z.number().int().min(1).max(5).optional(),
    minRating: z.number().int().min(1).max(5).optional(),
    maxRating: z.number().int().min(1).max(5).optional(),
  })
  .refine(
    d => !(d.rating !== undefined && (d.minRating !== undefined || d.maxRating !== undefined)),
    { message: "'rating' cannot be combined with 'minRating' or 'maxRating'" },
  )
  .optional();

const feedbackPageSchema = z
  .object({
    limit:  z.number().int().min(1).max(50).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .optional();

// ---------------------------------------------------------------------------
// Context type — shared by HTTP resolvers and WebSocket resolvers
// ---------------------------------------------------------------------------
export interface ResolverContext {
  ip: string;
}

// ---------------------------------------------------------------------------
// Resolver factory — takes interfaces, returns resolver map
// Swap implementations in createServer.ts without touching this file
// ---------------------------------------------------------------------------
export function createResolvers(
  eventRepo:    EventRepository,
  feedbackRepo: FeedbackRepository,
  pubsub:       PubSub,
) {
  return {
    Query: {
      events: () => eventRepo.findAll(),

      feedback: async (
        _: unknown,
        args: {
          eventId:     string;
          filter?:     FeedbackFilter;
          pagination?: { limit?: number; offset?: number };
        },
      ) => {
        const filterResult = feedbackFilterSchema.safeParse(args.filter);
        if (!filterResult.success) {
          throw new GraphQLError(filterResult.error.issues[0].message, {
            extensions: { code: 'BAD_USER_INPUT', http: { status: 400 } },
          });
        }

        const pageResult = feedbackPageSchema.safeParse(args.pagination);
        if (!pageResult.success) {
          throw new GraphQLError(pageResult.error.issues[0].message, {
            extensions: { code: 'BAD_USER_INPUT', http: { status: 400 } },
          });
        }

        return feedbackRepo.findByEventId(
          args.eventId,
          filterResult.data,
          pageResult.data
            ? { limit: pageResult.data.limit ?? 10, offset: pageResult.data.offset ?? 0 }
            : undefined,
        );
      },
    },

    Mutation: {
      submitFeedback: async (
        _: unknown,
        args: { input: { eventId: string; text: string; rating: number } },
        ctx: ResolverContext,
      ) => {
        // Rate limit first — cheap check before any async work
        enforceRateLimit(ctx.ip);

        const parsed = submitFeedbackSchema.safeParse(args.input);
        if (!parsed.success) {
          throw new GraphQLError(
            parsed.error.issues.map(e => e.message).join('; '),
            { extensions: { code: 'BAD_USER_INPUT', http: { status: 400 } } },
          );
        }

        const event = await eventRepo.findById(parsed.data.eventId);
        if (!event) {
          throw new GraphQLError(`Event "${parsed.data.eventId}" not found.`, {
            extensions: { code: 'NOT_FOUND', http: { status: 404 } },
          });
        }

        const feedback = await feedbackRepo.create(parsed.data);

        // Publish after successful write — subscribers receive it immediately
        pubsub.publish('FEEDBACK_ADDED', feedback);

        return feedback;
      },
    },

    Subscription: {
      feedbackAdded: {
        subscribe: (_: unknown, args: { eventId: string }): AsyncIterable<Feedback> => {
          if (!args.eventId) {
            throw new GraphQLError('eventId is required for feedbackAdded subscription', {
              extensions: { code: 'BAD_USER_INPUT' },
            });
          }
          // Server-side filter: this subscriber only gets messages for its eventId
          return pubsub.subscribe('FEEDBACK_ADDED', f => f.eventId === args.eventId);
        },
        resolve: (payload: Feedback) => payload,
      },
    },
  };
}