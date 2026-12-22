import { useState } from 'react';
import { Star } from 'lucide-react';

const labels = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very good',
  5: 'Excellent',
};

export function StarDisplay({ rating = 0, size = 16 }) {
  const rounded = Math.round(rating);
  return (
    <span className="star-display" aria-label={`${rating.toFixed ? rating.toFixed(1) : rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map(n => (
        <Star key={n} size={size} className={n <= rounded ? 'star-filled' : 'star-empty'}
          fill={n <= rounded ? 'currentColor' : 'none'} />
      ))}
    </span>
  );
}

export function InteractiveStars({ value, onChange, size = 22, disabled = false }) {
  const [hovered, setHovered] = useState(0);
  const shown = hovered || value;

  function onKeyDown(event, n) {
    if (disabled) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      onChange(Math.min(5, n + 1));
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      onChange(Math.max(1, n - 1));
    }
  }

  return (
    <div className="star-picker-row" onMouseLeave={() => setHovered(0)}>
      <div className="star-buttons" role="radiogroup" aria-label="Star rating">
        {[1, 2, 3, 4, 5].map(n => {
          const active = n <= shown;
          return (
            <button key={n} type="button" role="radio" aria-checked={value === n}
              aria-label={`Rate ${n} out of 5 (${labels[n]})`}
              disabled={disabled}
              className={active ? 'active' : ''}
              onMouseEnter={() => !disabled && setHovered(n)}
              onFocus={() => !disabled && setHovered(n)}
              onBlur={() => setHovered(0)}
              onKeyDown={e => onKeyDown(e, n)}
              onClick={() => onChange(n)}>
              <Star size={size} fill={active ? 'currentColor' : 'none'} />
            </button>
          );
        })}
      </div>
      <span className="star-caption">
        {shown > 0 ? `${shown} / 5 · ${labels[shown]}` : 'Select a rating'}
      </span>
    </div>
  );
}
