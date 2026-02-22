import { useState } from 'react';
import { useMutation } from '@apollo/client';
import { SUBMIT_FEEDBACK } from '../gql/mutations';
import { StarRating } from './StarRating';

const MAX_TEXT = 1000;

interface FeedbackFormProps {
  eventId: string;
  eventName: string;
}

export function FeedbackForm({ eventId, eventName }: FeedbackFormProps) {
  const [rating,  setRating]  = useState(0);
  const [text,    setText]    = useState('');
  const [success, setSuccess] = useState(false);

  const [submitFeedback, { loading, error, reset }] = useMutation(SUBMIT_FEEDBACK, {
    onCompleted: () => {
      setRating(0);
      setText('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3500);
    },
  });

  const textError   = text.length > MAX_TEXT;
  const ratingError = rating === 0;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (textError || ratingError || !text.trim()) return;
    reset();
    setSuccess(false);
    submitFeedback({
      variables: { input: { eventId, text: text.trim(), rating } },
    });
  }

  return (
    <form
      className="feedback-form"
      onSubmit={handleSubmit}
      aria-label={`Submit feedback for ${eventName}`}
      noValidate
    >
      <h2 className="form-title">Leave Feedback</h2>
      <p className="form-event-name">{eventName}</p>

      <div className="form-field">
        <span className="field-label">
          Your Rating <span aria-hidden="true">*</span>
        </span>
        <StarRating
          value={rating}
          onChange={r => { setRating(r); reset(); setSuccess(false); }}
          size="lg"
        />
        {ratingError && (
          <span className="field-error" role="alert">
            Please select a star rating.
          </span>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="feedback-text" className="field-label">
          Your Feedback <span aria-hidden="true">*</span>
        </label>
        <textarea
          id="feedback-text"
          className={`textarea-input${textError ? ' textarea-input--error' : ''}`}
          value={text}
          onChange={e => { setText(e.target.value); reset(); setSuccess(false); }}
          placeholder="What did you think of the event?"
          rows={4}
          aria-describedby="char-counter"
          aria-invalid={textError}
        />
        <span
          id="char-counter"
          className={`char-counter${textError ? ' char-counter--over' : ''}`}
          aria-live="polite"
        >
          {text.length} / {MAX_TEXT}
        </span>
        {textError && (
          <span className="field-error" role="alert">
            Feedback must be {MAX_TEXT} characters or fewer.
          </span>
        )}
      </div>

      {error && (
        <div className="form-banner form-banner--error" role="alert">
          <strong>Error: </strong>
          {error.graphQLErrors[0]?.message ?? error.message}
        </div>
      )}

      {success && (
        <div className="form-banner form-banner--success" role="status" aria-live="polite">
          Feedback submitted — thank you!
        </div>
      )}

      <button
        type="submit"
        className="btn-primary"
        disabled={loading || !text.trim() || ratingError || textError}
        aria-busy={loading}
      >
        {loading ? 'Submitting...' : 'Submit Feedback'}
      </button>
    </form>
  );
}