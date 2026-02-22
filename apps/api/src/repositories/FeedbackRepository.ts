import type { Feedback } from '../domain/Feedback.js';

export interface FeedbackFilter {
  /** Exact rating match — mutually exclusive with minRating / maxRating */
  rating?: number;
  minRating?: number;
  maxRating?: number;
}

export interface FeedbackPage {
  limit: number;
  offset: number;
}

export interface FeedbackConnection {
  items: Feedback[];
  total: number;
  hasMore: boolean;
}

/**
 * To swap storage: implement this interface.
 * e.g. PrismaFeedbackRepository uses prisma.feedback.findMany / create.
 */
export interface FeedbackRepository {
  findByEventId(
    eventId: string,
    filter?: FeedbackFilter,
    page?: FeedbackPage,
  ): Promise<FeedbackConnection>;

  create(input: Omit<Feedback, 'id' | 'createdAt'>): Promise<Feedback>;
}