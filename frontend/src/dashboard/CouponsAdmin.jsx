import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Edit3, Plus, RotateCw, Trash2 } from 'lucide-react';
import { apiRequest } from '../auth/api';
import { formatMoney, toPaise } from '../commerce/format';
import { StatusIcon, Modal, Skeleton, useToast } from '../components/ui';

function CouponModal({ initial, onClose, onSaved }) {
  const notify = useToast();
  const isEdit = Boolean(initial?._id);
  const [code, setCode] = useState(initial?.code ?? '');
  const [type, setType] = useState(initial?.type ?? 'PERCENT');
  const [percent, setPercent] = useState(String(initial?.percent ?? 10));
  const [valueInr, setValueInr] = useState(initial?.valueCents ? (initial.valueCents / 100).toFixed(2) : '425.00');
  const [minSubtotalInr, setMinSubtotalInr] = useState(
    initial?.minSubtotalCents ? (initial.minSubtotalCents / 100).toFixed(2) : '0',
  );
  const [maxDiscountInr, setMaxDiscountInr] = useState(
    initial?.maxDiscountCents ? (initial.maxDiscountCents / 100).toFixed(2) : '',
  );
  const [maxUses, setMaxUses] = useState(initial?.maxUses != null ? String(initial.maxUses) : '');
  const [perUserLimit, setPerUserLimit] = useState(initial?.perUserLimit != null ? String(initial.perUserLimit) : '');
  const [expiresAt, setExpiresAt] = useState(
    initial?.expiresAt ? new Date(initial.expiresAt).toISOString().slice(0, 10) : '',
  );
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const cleanCode = code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{1,64}$/.test(cleanCode)) {
      setError('Use uppercase letters, numbers, hyphens, or underscores.');
      return;
    }

    const minSubtotalCents = toPaise(minSubtotalInr || 0);
    if (!Number.isSafeInteger(minSubtotalCents) || minSubtotalCents < 0) {
      setError('Minimum subtotal must be 0 or greater.');
      return;
    }

    const body = {
      code: cleanCode,
      type,
      minSubtotalCents,
      isActive,
    };

    if (type === 'PERCENT') {
      const pct = Number(percent);
      if (!Number.isSafeInteger(pct) || pct < 1 || pct > 100) {
        setError('Percent must be a whole number from 1 to 100.');
        return;
      }
      body.percent = pct;
      if (isEdit) body.valueCents = null;
    } else {
      const paise = toPaise(valueInr);
      if (!Number.isSafeInteger(paise) || paise <= 0) {
        setError('Fixed discount must be greater than ₹0.00.');
        return;
      }
      body.valueCents = paise;
      if (isEdit) body.percent = null;
    }

    if (maxDiscountInr.trim()) {
      const maxCents = toPaise(maxDiscountInr);
      if (!Number.isSafeInteger(maxCents) || maxCents <= 0) {
        setError('Max discount must be positive.');
        return;
      }
      body.maxDiscountCents = maxCents;
    } else if (isEdit) {
      body.maxDiscountCents = null;
    }

    if (maxUses.trim()) {
      const n = Number(maxUses);
      if (!Number.isSafeInteger(n) || n <= 0) return setError('Max uses must be a positive integer.');
      body.maxUses = n;
    } else if (isEdit) {
      body.maxUses = null;
    }

    if (perUserLimit.trim()) {
      const n = Number(perUserLimit);
      if (!Number.isSafeInteger(n) || n <= 0) return setError('Per-user limit must be a positive integer.');
      body.perUserLimit = n;
    } else if (isEdit) {
      body.perUserLimit = null;
    }

    if (expiresAt) {
      body.expiresAt = new Date(expiresAt + 'T23:59:59.999Z').toISOString();
    } else if (isEdit) {
      body.expiresAt = null;
    }

    setBusy(true);
    try {
      if (isEdit) {
        await apiRequest(`admin/coupons/${initial._id}`, { method: 'PATCH', body });
        notify(`Updated coupon ${cleanCode}.`);
      } else {
        await apiRequest('admin/coupons', { method: 'POST', body });
        notify(`Created coupon ${cleanCode}.`);
      }
      onSaved();
      onClose();
    } catch (failure) {
      setError(failure.message || 'Could not save coupon.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={isEdit ? 'Edit coupon' : 'New coupon'} onClose={onClose}>
      <form className="modal-form" onSubmit={submit}>
        <div className="form-grid">
          <label>Code *
            <input required maxLength={64} placeholder="SPRING15" value={code}
              onChange={e => setCode(e.target.value.toUpperCase())} />
          </label>
          <label>Type *
            <select value={type} onChange={e => setType(e.target.value)}>
              <option value="PERCENT">Percent (%)</option>
              <option value="FIXED">Fixed amount ($)</option>
            </select>
          </label>
          {type === 'PERCENT' ? (
            <label>Percent (1–100) *
              <input required type="number" min="1" max="100" step="1" value={percent}
                onChange={e => setPercent(e.target.value)} />
            </label>
          ) : (
            <label>Discount (INR) *
              <input required type="number" min="0.01" step="0.01" value={valueInr}
                onChange={e => setValueInr(e.target.value)} />
            </label>
          )}
          <label>Min subtotal (INR)
            <input type="number" min="0" step="0.01" value={minSubtotalInr}
              onChange={e => setMinSubtotalInr(e.target.value)} />
          </label>
          <label>Max discount (INR)
            <input type="number" min="0.01" step="0.01" placeholder="Optional" value={maxDiscountInr}
              onChange={e => setMaxDiscountInr(e.target.value)} />
          </label>
          <label>Max total uses
            <input type="number" min="1" step="1" placeholder="Unlimited" value={maxUses}
              onChange={e => setMaxUses(e.target.value)} />
          </label>
          <label>Per-user limit
            <input type="number" min="1" step="1" placeholder="Unlimited" value={perUserLimit}
              onChange={e => setPerUserLimit(e.target.value)} />
          </label>
          <label>Expires on
            <input type="date" value={expiresAt} onChange={e => setExpiresAt(e.target.value)} />
          </label>
        </div>

        <label className="checkbox-line">
          <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} />
          Coupon active
        </label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button type="submit" className="action fill-cyan" disabled={busy} aria-busy={busy}>
          {busy ? 'Saving…' : isEdit ? 'Save coupon' : 'Create coupon'}
        </button>
      </form>
    </Modal>
  );
}

export function CouponsAdmin() {
  const notify = useToast();
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('admin/coupons');
      setCoupons(data.coupons ?? []);
    } catch (failure) {
      setError(failure.message || 'Could not load coupons.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleActive(coupon) {
    if (busyId) return;
    setBusyId(coupon._id);
    try {
      await apiRequest(`admin/coupons/${coupon._id}`, {
        method: 'PATCH',
        body: { isActive: !coupon.isActive },
      });
      notify(`${coupon.code} ${coupon.isActive ? 'deactivated' : 'activated'}.`);
      load();
    } catch (failure) {
      notify(failure.message || 'Could not update coupon.', 'warning');
    } finally {
      setBusyId('');
    }
  }

  async function remove(coupon) {
    if (busyId) return;
    setBusyId(coupon._id);
    try {
      const res = await apiRequest(`admin/coupons/${coupon._id}`, { method: 'DELETE' });
      notify(res.retired ? `Retired ${coupon.code} (already used in orders).` : `Deleted ${coupon.code}.`);
      load();
    } catch (failure) {
      notify(failure.message || 'Could not delete coupon.', 'warning');
    } finally {
      setBusyId('');
    }
  }

  return (
    <section className="dash-section">
      <div className="dash-header">
        <div>
          <div className="eyebrow">Administration</div>
          <h1>Coupons &amp; promotions<span>.</span></h1>
        </div>
        <button type="button" className="action fill-cyan compact-btn" onClick={() => setModal({})}>
          <Plus size={16} /> New coupon
        </button>
      </div>

      {loading ? (
        <div className="dash-skeletons" role="status" aria-label="Loading coupons">
          <Skeleton height="3.2rem" />
          <Skeleton height="12rem" />
        </div>
      ) : error ? (
        <div className="commerce-empty" role="alert">
          <AlertTriangle size={24} />
          <p>{error}</p>
          <button type="button" className="action" onClick={load}><RotateCw size={16} /> Retry</button>
        </div>
      ) : !coupons.length ? (
        <div className="commerce-empty">
          <StatusIcon name="tag" size={76} />
          <h2>No coupons yet</h2>
          <p>Create percentage or fixed-amount promo codes for checkout.</p>
        </div>
      ) : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Coupons">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th className="num">Min spend</th>
                <th className="num">Usage</th>
                <th>Expires</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map(c => (
                <tr key={c._id}>
                  <td data-label="Code"><strong><code>{c.code}</code></strong></td>
                  <td data-label="Discount">
                    {c.type === 'PERCENT'
                      ? `${c.percent}% off${c.maxDiscountCents ? ` (max ${formatMoney(c.maxDiscountCents)})` : ''}`
                      : `${formatMoney(c.valueCents)} off`}
                  </td>
                  <td data-label="Min spend" className="num">{c.minSubtotalCents ? formatMoney(c.minSubtotalCents) : '—'}</td>
                  <td data-label="Usage" className="num">{c.usedCount}{c.maxUses ? ` / ${c.maxUses}` : ''}</td>
                  <td data-label="Expires">{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString('en-US') : 'Never'}</td>
                  <td data-label="Status">
                    <button type="button"
                      className={'tag-pill toggle-pill ' + (c.isActive ? 'status-paid' : 'status-cancelled')}
                      disabled={busyId === c._id}
                      onClick={() => toggleActive(c)}>
                      {c.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td data-label="Actions">
                    <div className="table-actions">
                      <button type="button" className="btn-secondary" onClick={() => setModal(c)}>
                        <Edit3 size={14} /> Edit
                      </button>
                      <button type="button" className="btn-danger-outline"
                        disabled={busyId === c._id} onClick={() => remove(c)}>
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <CouponModal initial={modal._id ? modal : null} onClose={() => setModal(null)} onSaved={load} />
      )}
    </section>
  );
}
