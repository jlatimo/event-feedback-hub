import type { Feedback } from '../domain/Feedback.js';

/**
 * Typed pub/sub channel map.
 * To use Redis: implement this interface with ioredis pub/sub.
 */
export interface PubSubChannels {
  FEEDBACK_ADDED: Feedback;
}

export type ChannelName = keyof PubSubChannels;

export interface PubSub {
  publish<K extends ChannelName>(channel: K, payload: PubSubChannels[K]): void;

  /**
   * Returns an AsyncIterable that yields each matching published message.
   * The filter runs server-side — non-matching messages never reach the client.
   */
  subscribe<K extends ChannelName>(
    channel: K,
    filter?: (payload: PubSubChannels[K]) => boolean,
  ): AsyncIterable<PubSubChannels[K]>;
}