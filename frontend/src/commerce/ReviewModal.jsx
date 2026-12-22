import { useState } from 'react';
import { apiRequest } from '../auth/api';
import { Modal, useToast } from '../components/ui';
import { InteractiveStars } from './StarRating';

export function ReviewForm({ productId, productTitle, initialRating = 5, onSubmitted }) {
  const notify = useToast();
  const [rating, setRating] = useState(initialRating);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!rating || rating < 1 || rating > 5) {
      setError('Choose a star rating from 1 to 5.');
      return;
    }
    if (!title.trim() || !body.trim()) {
      setError('Enter both a review headline and comments.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest(`products/${productId}/reviews`, {
        method: 'POST',
        body: { rating, title: title.trim(), body: body.trim() },
      });
      setTitle('');
      setBody('');
      notify(`Review published for ${productTitle}.`);
      onSubmitted?.(result);
    } catch (failure) {
      setError(failure.message || 'Could not submit review.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="review-form" onSubmit={submit}>
      <fieldset className="star-picker">
        <legend>Your rating</legend>
        <InteractiveStars value={rating} onChange={setRating} disabled={busy} />
      </fieldset>

      <label>
        Headline *
        <input required maxLength={120} placeholder="Summarize your experience"
          value={title} onChange={e => setTitle(e.target.value)} />
      </label>

      <label>
        Review *
        <textarea required rows={4} maxLength={2000} placeholder="What stood out about this product?"
          value={body} onChange={e => setBody(e.target.value)} />
      </label>

      {error && <p className="field-error" role="alert">{error}</p>}

      <button type="submit" className="action fill-cyan" disabled={busy}>
        {busy ? 'Submitting…' : 'Submit verified review'}
      </button>
    </form>
  );
}

export function ReviewModal({ product, onClose, onSubmitted }) {
  return (
    <Modal title={`Review ${product.title}`} onClose={onClose}>
      <ReviewForm
        productId={product.productId ?? product._id}
        productTitle={product.title}
        onSubmitted={res => {
          onSubmitted?.(res);
          onClose();
        }}
      />
    </Modal>
  );
}
