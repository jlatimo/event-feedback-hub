import { EventEmitter } from 'events';
import type { ChannelName, PubSub, PubSubChannels } from './PubSub.js';

/**
 * Single-process in-memory pub/sub backed by EventEmitter.
 *
 * To scale across multiple processes:
 * Replace EventEmitter with ioredis .publish()/.subscribe() and keep
 * the same AsyncIterable contract — zero changes to resolvers.
 */
export class InMemoryPubSub implements PubSub {
  private readonly emitter = new EventEmitter();

  constructor() {
    // Prevent Node's "possible memory leak" warning for many subscribers
    this.emitter.setMaxListeners(200);
  }

  publish<K extends ChannelName>(channel: K, payload: PubSubChannels[K]): void {
    this.emitter.emit(channel as string, payload);
  }

  subscribe<K extends ChannelName>(
    channel: K,
    filter?: (payload: PubSubChannels[K]) => boolean,
  ): AsyncIterable<PubSubChannels[K]> {
    const emitter = this.emitter;
    const ch = channel as string;

    return {
      [Symbol.asyncIterator]() {
        const queue: Array<PubSubChannels[K]> = [];
        let waiting: ((v: IteratorResult<PubSubChannels[K]>) => void) | null = null;
        let done = false;

        function listener(payload: PubSubChannels[K]) {
          // Filter runs here — non-matching events never enter the queue
          if (filter && !filter(payload)) return;
          if (waiting) {
            const resolve = waiting;
            waiting = null;
            resolve({ value: payload, done: false });
          } else {
            queue.push(payload);
          }
        }

        emitter.on(ch, listener);

        return {
          next(): Promise<IteratorResult<PubSubChannels[K]>> {
            if (done) return Promise.resolve({ value: undefined as any, done: true });
            const next = queue.shift();
            if (next !== undefined) return Promise.resolve({ value: next, done: false });
            return new Promise(resolve => { waiting = resolve; });
          },
          return(): Promise<IteratorResult<PubSubChannels[K]>> {
            done = true;
            emitter.off(ch, listener);
            if (waiting) { waiting({ value: undefined as any, done: true }); waiting = null; }
            return Promise.resolve({ value: undefined as any, done: true });
          },
          throw(err?: unknown): Promise<IteratorResult<PubSubChannels[K]>> {
            done = true;
            emitter.off(ch, listener);
            return Promise.reject(err);
          },
        };
      },
    };
  }
}