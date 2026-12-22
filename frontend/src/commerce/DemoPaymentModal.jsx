import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock3, FlaskConical, XCircle } from 'lucide-react';
import { apiRequest } from '../auth/api';
import { Modal } from '../components/ui';
import { formatMoney } from './format';

function secondsLeft(expiresAt, now) {
  if (!expiresAt) return null;
  return Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000));
}

function formatClock(seconds) {
  if (seconds == null) return '';
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export function DemoPaymentModal({ session, onSuccess, onClose, onViewOrder }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('IDLE');
  const [latest, setLatest] = useState(session);
  const [now, setNow] = useState(Date.now);

  const remaining = secondsLeft(latest.expiresAt, now);
  const expired = remaining === 0 || status === 'EXPIRED';

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function simulate(outcome) {
    if (busy) return;
    setBusy(outcome);
    setError('');
    try {
      const result = await apiRequest('checkout/demo-confirm', {
        method: 'POST',
        body: { orderNumber: latest.orderNumber, outcome },
      });
      setLatest(prev => ({ ...prev, ...result }));
      if (result.orderStatus === 'CONFIRMED') {
        await onSuccess(result);
        return;
      }
      if (result.paymentStatus === 'EXPIRED') {
        setStatus('EXPIRED');
      } else if (result.orderStatus === 'CANCELLED' || result.paymentStatus === 'FAILED') {
        setStatus('DECLINED');
      } else if (result.orderStatus === 'PENDING_PAYMENT') {
        setStatus('PENDING');
      }
    } catch (failure) {
      setError(failure.message || 'Could not simulate payment outcome.');
    } finally {
      setBusy('');
    }
  }

  return (
    <Modal title="Demo Payment Simulator" onClose={() => onClose(status)}>
      <div className="demo-modal">
        <div className="demo-modal-head">
          <span className="demo-pill"><FlaskConical size={14} /> Zero-key Sandbox</span>
          <strong className="demo-amount">{formatMoney(latest.totalCents)}</strong>
        </div>

        <div className="demo-order-meta">
          <span>Order <code>{latest.orderNumber}</code></span>
          {remaining !== null && status !== 'DECLINED' && (
            <span className="demo-timer">
              <Clock3 size={15} /> Hold expires in {formatClock(remaining)}
            </span>
          )}
        </div>

        {status === 'PENDING' && !expired && (
          <div className="commerce-banner info" role="status">
            <Clock3 size={17} />
            <span>Payment is marked as pending. Simulate Success or Decline to finalize, or inspect the pending order.</span>
          </div>
        )}

        {status === 'DECLINED' && (
          <div className="commerce-banner warn" role="alert">
            <XCircle size={17} />
            <span>Payment declined. The reservation was released and your cart items remain available to retry.</span>
          </div>
        )}

        {expired && status !== 'DECLINED' && (
          <div className="commerce-banner warn" role="alert">
            <AlertTriangle size={17} />
            <span>This reservation hold has expired. Close and place a new checkout session.</span>
          </div>
        )}

        {error && (
          <div className="commerce-banner warn" role="alert">
            <AlertTriangle size={17} />
            <span>{error}</span>
          </div>
        )}

        {status !== 'DECLINED' && !expired ? (
          <div className="demo-actions">
            <button type="button" className="action fill-lime" disabled={Boolean(busy)} aria-busy={busy === 'SUCCESS'}
              onClick={() => simulate('SUCCESS')}>
              <CheckCircle2 size={18} />
              {busy === 'SUCCESS' ? 'Confirming…' : 'Simulate Success'}
            </button>
            <button type="button" className="action demo-decline" disabled={Boolean(busy)} aria-busy={busy === 'DECLINE'}
              onClick={() => simulate('DECLINE')}>
              <XCircle size={18} />
              {busy === 'DECLINE' ? 'Declining…' : 'Simulate Decline'}
            </button>
            <button type="button" className="action demo-pending" disabled={Boolean(busy)} aria-busy={busy === 'PENDING'}
              onClick={() => simulate('PENDING')}>
              <Clock3 size={18} />
              {busy === 'PENDING' ? 'Updating…' : 'Simulate Pending'}
            </button>
            {status === 'PENDING' && onViewOrder && (
              <button type="button" className="text-action" onClick={() => onViewOrder(latest)}>
                View pending order
              </button>
            )}
          </div>
        ) : (
          <div className="demo-actions">
            <button type="button" className="action" onClick={() => onClose(status)}>
              Return to checkout
            </button>
            {onViewOrder && (
              <button type="button" className="text-action" onClick={() => onViewOrder(latest)}>
                View order status
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
