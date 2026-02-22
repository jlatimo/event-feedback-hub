import type { Event } from '../types';

interface EventSelectorProps {
  events: Event[];
  selectedId: string | null;
  onChange: (id: string) => void;
  loading: boolean;
}

export function EventSelector({ events, selectedId, onChange, loading }: EventSelectorProps) {
  return (
    <div className="event-selector">
      <label htmlFor="event-select" className="field-label">
        Select Event
      </label>
      <select
        id="event-select"
        value={selectedId ?? ''}
        onChange={e => onChange(e.target.value)}
        disabled={loading}
        className="select-input"
        aria-label="Choose an event to view or submit feedback"
      >
        <option value="" disabled>
          {loading ? 'Loading events...' : '— Choose an event —'}
        </option>
        {events.map(ev => (
          <option key={ev.id} value={ev.id}>
            {ev.name}
          </option>
        ))}
      </select>
    </div>
  );
}