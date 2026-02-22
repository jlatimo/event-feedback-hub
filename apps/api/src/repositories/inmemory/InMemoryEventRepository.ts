import type { Event } from '../../domain/Event.js';
import type { EventRepository } from '../EventRepository.js';

const SEED_EVENTS: Event[] = [
  { id: '1',  name: 'TypeScript Summit 2024' },
  { id: '2',  name: 'GraphQL World Conference' },
  { id: '3',  name: 'React Galaxy Expo' },
  { id: '4',  name: 'Node.js Workshop' },
  { id: '5',  name: 'Cloud Native Day' },
  { id: '6',  name: 'DevOps Bootcamp' },
  { id: '7',  name: 'Open Source Fest' },
  { id: '8',  name: 'Security Summit' },
  { id: '9',  name: 'AI & ML Symposium' },
  { id: '10', name: 'Accessibility Conf 2024' },
];

export class InMemoryEventRepository implements EventRepository {
  private readonly store: Map<string, Event>;

  constructor() {
    this.store = new Map(SEED_EVENTS.map(e => [e.id, e]));
  }

  async findAll(): Promise<Event[]> {
    return Array.from(this.store.values());
  }

  async findById(id: string): Promise<Event | null> {
    return this.store.get(id) ?? null;
  }
}