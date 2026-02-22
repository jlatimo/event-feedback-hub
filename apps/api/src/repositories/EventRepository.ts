import type { Event } from '../domain/Event.js';

/**
 * To swap storage: implement this interface.
 * e.g. PrismaEventRepository injects PrismaClient and delegates to prisma.event.*
 */
export interface EventRepository {
  findAll(): Promise<Event[]>;
  findById(id: string): Promise<Event | null>;
}