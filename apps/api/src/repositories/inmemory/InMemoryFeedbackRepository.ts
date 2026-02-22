import { v4 as uuidv4 } from 'uuid';
import type { Feedback } from '../../domain/Feedback.js';
import type {
  FeedbackConnection,
  FeedbackFilter,
  FeedbackPage,
  FeedbackRepository,
} from '../FeedbackRepository.js';

export class InMemoryFeedbackRepository implements FeedbackRepository {
  private store: Feedback[] = [];

  async findByEventId(
    eventId: string,
    filter?: FeedbackFilter,
    page?: FeedbackPage,
  ): Promise<FeedbackConnection> {
    let items = this.store.filter(f => f.eventId === eventId);

    if (filter) {
      if (filter.rating !== undefined) {
        items = items.filter(f => f.rating === filter.rating);
      } else {
        if (filter.minRating !== undefined) {
          items = items.filter(f => f.rating >= filter.minRating!);
        }
        if (filter.maxRating !== undefined) {
          items = items.filter(f => f.rating <= filter.maxRating!);
        }
      }
    }

    // Stable sort: createdAt desc, then id desc as tiebreaker
    items = [...items].sort((a, b) => {
      const tDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return tDiff !== 0 ? tDiff : b.id.localeCompare(a.id);
    });

    const total  = items.length;
    const limit  = Math.min(page?.limit ?? 10, 50);
    const offset = page?.offset ?? 0;

    return {
      items: items.slice(offset, offset + limit),
      total,
      hasMore: offset + limit < total,
    };
  }

  async create(input: Omit<Feedback, 'id' | 'createdAt'>): Promise<Feedback> {
    const feedback: Feedback = {
      id: uuidv4(),
      createdAt: new Date().toISOString(),
      ...input,
    };
    this.store.push(feedback);
    return feedback;
  }
}