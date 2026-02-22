import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@apollo/client';
import { GET_FEEDBACK } from '../gql/queries';
import { FEEDBACK_ADDED } from '../gql/subscriptions';
import { StarRating } from './StarRating';
import type { Feedback, FeedbackConnection } from '../types';

const PAGE_SIZE = 10;

type RatingFilter = 0 | 1 | 2 | 3 | 4 | 5; // 0 = show all

function buildFilter(rf: RatingFilter) {
  return rf === 0 ? undefined : { rating: rf };
}

function dedupeById(items: Feedback[]): Feedback[] {
  const seen = new Set<string>();
  return items.filter(f => {
    if (seen.has(f.id)) return false;
    seen.add(f.id);
    return true;
  });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

interface FeedbackListProps {
  eventId: string;
  eventName: string;
}

export function FeedbackList({ eventId, eventName }: FeedbackListProps) {
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>(0);
  const [offset,       setOffset]       = useState(0);
  const [liveItems,    setLiveItems]    = useState<Feedback[]>([]);

  // useRef so tracking IDs doesn't trigger re-renders
  const liveIdsRef = useRef<Set<string>>(new Set());

  // Reset live state when event or filter changes
  useEffect(() => {
    setOffset(0);
    setLiveItems([]);
    liveIdsRef.current = new Set();
  }, [eventId, ratingFilter]);

  const { data, loading, error, fetchMore, subscribeToMore } = useQuery<{
    feedback: FeedbackConnection;
  }>(GET_FEEDBACK, {
    variables: {
      eventId,
      filter:     buildFilter(ratingFilter),
      pagination: { limit: PAGE_SIZE, offset: 0 },
    },
    notifyOnNetworkStatusChange: true,
  });

  // Start subscription — clean up when event or filter changes
  useEffect(() => {
    const unsub = subscribeToMore<{ feedbackAdded: Feedback }>({
      document: FEEDBACK_ADDED,
      variables: { eventId },
      updateQuery: (prev, { subscriptionData }) => {
        const newItem = subscriptionData.data?.feedbackAdded;
        if (!newItem) return prev;

        // Respect active rating filter on client side too
        if (ratingFilter !== 0 && newItem.rating !== ratingFilter) return prev;

        // Dedupe: skip if we already have this item
        if (!liveIdsRef.current.has(newItem.id)) {
          liveIdsRef.current.add(newItem.id);
          setLiveItems(prev => [newItem, ...prev]);
        }

        return prev; // Don't touch Apollo cache — we manage liveItems ourselves
      },
    });

    return unsub; // Unsubscribe when dependencies change
  }, [eventId, ratingFilter, subscribeToMore]);

  const handleLoadMore = useCallback(() => {
    const nextOffset = (data?.feedback.items.length ?? 0) + offset;
    setOffset(nextOffset);
    fetchMore({
      variables: {
        eventId,
        filter:     buildFilter(ratingFilter),
        pagination: { limit: PAGE_SIZE, offset: nextOffset },
      },
      updateQuery: (prev, { fetchMoreResult }) => {
        if (!fetchMoreResult) return prev;
        return {
          feedback: {
            ...fetchMoreResult.feedback,
            items: dedupeById([
              ...prev.feedback.items,
              ...fetchMoreResult.feedback.items,
            ]),
          },
        };
      },
    });
  }, [data, offset, eventId, ratingFilter, fetchMore]);

  const allItems = dedupeById([...liveItems, ...(data?.feedback.items ?? [])]);
  const total    = (data?.feedback.total ?? 0) + liveItems.length;
  const hasMore  = data?.feedback.hasMore ?? false;

  return (
    <section className="feedback-list" aria-label={`Feedback for ${eventName}`}>
      <div className="list-header">
        <h2 className="list-title">
          Live Feedback
          {!loading && (
            <span className="live-badge" aria-label="Live updates enabled">
              LIVE
            </span>
          )}
        </h2>

        <fieldset className="rating-filter">
          <legend className="sr-only">Filter by rating</legend>
          {([0, 1, 2, 3, 4, 5] as RatingFilter[]).map(r => (
            <label key={r} className="filter-chip">
              <input
                type="radio"
                name="rating-filter"
                value={r}
                checked={ratingFilter === r}
                onChange={() => setRatingFilter(r)}
                className="sr-only"
              />
              <span className={`chip${ratingFilter === r ? ' chip--active' : ''}`}>
                {r === 0 ? 'All' : `${'★'.repeat(r)}${'☆'.repeat(5 - r)}`}
              </span>
            </label>
          ))}
        </fieldset>
      </div>

      {!loading && (
        <p className="result-count" aria-live="polite">
          {allItems.length === 0
            ? 'No feedback yet — be the first!'
            : `Showing ${allItems.length} of ${total} result${total !== 1 ? 's' : ''}`}
        </p>
      )}

      {error && (
        <div className="list-error" role="alert">
          Failed to load feedback: {error.message}
        </div>
      )}

      {loading && allItems.length === 0 && (
        <div className="loading-grid" aria-busy="true" aria-label="Loading feedback...">
          {[1, 2, 3].map(n => (
            <div key={n} className="skeleton-card" />
          ))}
        </div>
      )}

      {allItems.length > 0 && (
        <ul className="items-list" aria-label="Feedback items">
          {allItems.map(fb => (
            <li key={fb.id} className="feedback-item">
              <div className="item-header">
                <StarRating
                  value={fb.rating}
                  onChange={() => undefined}
                  readonly
                  size="sm"
                />
                <time dateTime={fb.createdAt} className="item-time">
                  {formatDate(fb.createdAt)}
                </time>
              </div>
              {/* Plain text only — React escapes this automatically, no XSS risk */}
              <p className="item-text">{fb.text}</p>
            </li>
          ))}
        </ul>
      )}

      {hasMore && (
        <button
          className="btn-secondary load-more"
          onClick={handleLoadMore}
          disabled={loading}
          aria-busy={loading}
        >
          {loading ? 'Loading...' : 'Load More'}
        </button>
      )}
    </section>
  );
}