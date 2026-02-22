import { useState } from 'react';
import { useQuery } from '@apollo/client';
import { EventSelector } from './components/EventSelector';
import { FeedbackForm } from './components/FeedbackForm';
import { FeedbackList } from './components/FeedbackList';
import { GET_EVENTS } from './gql/queries';
import type { Event } from './types';

export function App() {
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const { data, loading, error } = useQuery<{ events: Event[] }>(GET_EVENTS);

  const events        = data?.events ?? [];
  const selectedEvent = events.find(e => e.id === selectedEventId) ?? null;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <span className="logo" aria-hidden="true">⭐</span>
          <h1 className="app-title">Event Feedback Hub</h1>
        </div>
      </header>

      <main className="app-main">
        <div className="selector-bar">
          {error ? (
            <div className="banner banner--error" role="alert">
              Failed to load events: {error.message}
            </div>
          ) : (
            <EventSelector
              events={events}
              selectedId={selectedEventId}
              onChange={setSelectedEventId}
              loading={loading}
            />
          )}
        </div>

        {selectedEvent ? (
          <div className="two-col">
            <aside className="col-form">
              <FeedbackForm
                eventId={selectedEvent.id}
                eventName={selectedEvent.name}
              />
            </aside>
            <div className="col-list">
              <FeedbackList
                eventId={selectedEvent.id}
                eventName={selectedEvent.name}
              />
            </div>
          </div>
        ) : (
          <div className="empty-state" aria-label="No event selected">
            <span className="empty-icon" aria-hidden="true">🎯</span>
            <p>Select an event above to view and submit feedback.</p>
          </div>
        )}
      </main>

      <footer className="app-footer">
        <p>Event Feedback Hub — real-time feedback powered by GraphQL Subscriptions</p>
      </footer>
    </div>
  );
}