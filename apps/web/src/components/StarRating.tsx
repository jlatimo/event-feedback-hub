import { useCallback, useState } from 'react';

interface StarRatingProps {
  value: number;        // 0 = nothing selected
  onChange: (v: number) => void;
  readonly?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function StarRating({
  value,
  onChange,
  readonly = false,
  size = 'md',
}: StarRatingProps) {
  const [hovered, setHovered] = useState(0);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLSpanElement>, star: number) => {
      if (readonly) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onChange(star);
      }
      if (e.key === 'ArrowRight' && star < 5) onChange(star + 1);
      if (e.key === 'ArrowLeft' && star > 1) onChange(star - 1);
    },
    [onChange, readonly],
  );

  const active = readonly ? value : hovered || value;

  return (
    <div
      className={`star-group star-group--${size}${readonly ? ' star-group--readonly' : ''}`}
      role={readonly ? 'img' : 'radiogroup'}
      aria-label={readonly ? `${value} out of 5 stars` : 'Star rating'}
      onMouseLeave={() => !readonly && setHovered(0)}
    >
      {[1, 2, 3, 4, 5].map(star => (
        <span
          key={star}
          role={readonly ? undefined : 'radio'}
          aria-checked={readonly ? undefined : value === star}
          aria-label={readonly ? undefined : `${star} star${star !== 1 ? 's' : ''}`}
          tabIndex={
            readonly ? -1 : value === star || (value === 0 && star === 1) ? 0 : -1
          }
          className={`star${star <= active ? ' star--filled' : ''}`}
          onClick={() => !readonly && onChange(star)}
          onMouseEnter={() => !readonly && setHovered(star)}
          onKeyDown={e => handleKeyDown(e, star)}
        >
          {star <= active ? '★' : '☆'}
        </span>
      ))}
    </div>
  );
}