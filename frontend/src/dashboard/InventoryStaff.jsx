import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Edit3, RotateCw, Search } from 'lucide-react';
import { apiRequest } from '../auth/api';
import { Pagination } from '../catalog/Products';
import { formatAttributes, formatMoney } from '../commerce/format';
import { StatusIcon, Modal, Skeleton, useToast } from '../components/ui';

function StockRow({ item, onSaved, onEditCopy }) {
  const notify = useToast();
  const [stockQty, setStockQty] = useState(String(item.stockQty));
  const [threshold, setThreshold] = useState(String(item.lowStockThreshold));
  const [busy, setBusy] = useState(false);
  const [rowError, setRowError] = useState('');

  useEffect(() => {
    setStockQty(String(item.stockQty));
    setThreshold(String(item.lowStockThreshold));
  }, [item.stockQty, item.lowStockThreshold]);

  const parsedStock = Number(stockQty);
  const parsedThresh = Number(threshold);
  const dirty = parsedStock !== item.stockQty || parsedThresh !== item.lowStockThreshold;

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setRowError('');
    if (!Number.isSafeInteger(parsedStock) || parsedStock < 0) {
      setRowError('Use a non-negative whole number.');
      return;
    }
    if (!Number.isSafeInteger(parsedThresh) || parsedThresh < 0) {
      setRowError('Invalid threshold.');
      return;
    }
    if (parsedStock < item.reservedQty) {
      setRowError(`Cannot go below ${item.reservedQty} reserved.`);
      return;
    }

    setBusy(true);
    try {
      const { variant } = await apiRequest(`staff/variants/${item._id}/stock`, {
        method: 'PATCH',
        body: { stockQty: parsedStock, lowStockThreshold: parsedThresh },
      });
      onSaved(variant);
      notify(`Updated stock for ${item.sku}.`);
    } catch (failure) {
      setRowError(failure.message || 'Update failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr>
      <td data-label="Product">
        <div className="table-primary">
          <strong>{item.productTitle}</strong>
          <small>{item.brand}</small>
        </div>
        <button type="button" className="table-inline-link" onClick={() => onEditCopy(item)}>
          <Edit3 size={13} /> Edit copy
        </button>
      </td>
      <td data-label="SKU &amp; options">
        <div className="table-primary">
          <code>{item.sku}</code>
          <small>{formatAttributes(item.attributes) || 'Standard'}</small>
        </div>
      </td>
      <td data-label="Price" className="num">{formatMoney(item.priceCents)}</td>
      <td data-label="Reserved" className="num">{item.reservedQty}</td>
      <td data-label="Availability">
        <span className={'tag-pill stock-pill-' + item.stockStatus.toLowerCase()}>
          {item.availableQty} avail · {item.stockStatus.replaceAll('_', ' ')}
        </span>
      </td>
      <td data-label="Stock / Threshold">
        <form className="inline-stock-form" onSubmit={save}>
          <label className="sr-only" htmlFor={'stock-' + item._id}>Stock quantity</label>
          <input id={'stock-' + item._id} type="number" min={item.reservedQty} step="1"
            value={stockQty} onChange={e => { setStockQty(e.target.value); setRowError(''); }} />
          <label className="sr-only" htmlFor={'thresh-' + item._id}>Low-stock threshold</label>
          <input id={'thresh-' + item._id} type="number" min={0} step="1" title="Low-stock threshold"
            value={threshold} onChange={e => { setThreshold(e.target.value); setRowError(''); }} />
          <button type="submit" className="btn-secondary" disabled={busy || !dirty}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </form>
        {rowError && <div className="table-error" role="alert">{rowError}</div>}
      </td>
    </tr>
  );
}

function CopyEditModal({ target, onClose, onSaved }) {
  const notify = useToast();
  const [title, setTitle] = useState(target.productTitle || '');
  const [description, setDescription] = useState('');
  const [imagesText, setImagesText] = useState((target.images ?? []).join('\n'));
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('products/' + encodeURIComponent(target.productSlug))
      .then(res => {
        if (!active) return;
        setTitle(res.product?.title ?? target.productTitle);
        setDescription(res.product?.description ?? '');
      })
      .catch(() => {})
      .finally(() => { if (active) setLoadingDetail(false); });
    return () => { active = false; };
  }, [target.productSlug, target.productTitle]);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const images = imagesText.split('\n').map(s => s.trim()).filter(Boolean);
    if (!title.trim() || !description.trim() || !images.length) {
      setError('Title, description, and at least one image URL are required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await apiRequest(`staff/products/${target.productId}`, {
        method: 'PATCH',
        body: {
          title: title.trim(),
          description: description.trim(),
          variantImages: [{ variantId: target._id, images }],
        },
      });
      notify(`Updated copy & images for ${title.trim()}.`);
      onSaved();
      onClose();
    } catch (failure) {
      setError(failure.message || 'Could not update product copy.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Edit product copy & images" onClose={onClose}>
      {loadingDetail ? <Skeleton height="10rem" /> : (
        <form className="modal-form" onSubmit={submit}>
          <label>
            Product title *
            <input required maxLength={200} value={title} onChange={e => setTitle(e.target.value)} />
          </label>
          <label>
            Description *
            <textarea required rows={4} maxLength={4000} value={description}
              onChange={e => setDescription(e.target.value)} />
          </label>
          <label>
            Images for {target.sku} (one URL per line) *
            <textarea required rows={3} value={imagesText} onChange={e => setImagesText(e.target.value)} />
          </label>
          {error && <p className="field-error" role="alert">{error}</p>}
          <button type="submit" className="action fill-cyan" disabled={busy} aria-busy={busy}>
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </form>
      )}
    </Modal>
  );
}

export function InventoryStaff() {
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [queryInput, setQueryInput] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editTarget, setEditTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        page: String(page),
        ...(lowStockOnly && { lowStockOnly: 'true' }),
        ...(q && { q }),
      });
      const res = await apiRequest('staff/inventory?' + qs.toString());
      setData(res);
    } catch (failure) {
      setError(failure.message || 'Could not load inventory.');
    } finally {
      setLoading(false);
    }
  }, [lowStockOnly, q, page]);

  useEffect(() => {
    load();
  }, [load]);

  function handleSavedVariant(updated) {
    setData(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map(item => {
          if (item._id !== updated._id) return item;
          const availableQty = updated.stockQty - updated.reservedQty;
          const stockStatus = availableQty <= 0 ? 'OUT_OF_STOCK'
            : availableQty <= updated.lowStockThreshold ? 'LOW_STOCK' : 'IN_STOCK';
          return { ...item, ...updated, availableQty, stockStatus };
        }),
      };
    });
  }

  return (
    <section className="dash-section">
      <div className="dash-header">
        <div>
          <div className="eyebrow">Operations</div>
          <h1>Inventory &amp; low stock<span>.</span></h1>
        </div>
        <button type="button" className="btn-secondary" onClick={load}>
          <RotateCw size={15} /> Refresh
        </button>
      </div>

      <div className="dash-toolbar">
        <form className="dash-search" onSubmit={e => { e.preventDefault(); setQ(queryInput.trim()); setPage(1); }}>
          <Search size={16} />
          <input type="search" aria-label="Search inventory" placeholder="Search SKU, product, or brand…"
            value={queryInput} onChange={e => setQueryInput(e.target.value)} />
          <button type="submit">Search</button>
        </form>

        <label className="stock-toggle dash-toggle">
          <span>Low-stock alerts only</span>
          <input type="checkbox" role="switch" checked={lowStockOnly}
            onChange={e => { setLowStockOnly(e.target.checked); setPage(1); }} />
        </label>
      </div>

      {loading ? (
        <div className="dash-skeletons" role="status" aria-label="Loading inventory">
          <Skeleton height="3.2rem" />
          <Skeleton height="12rem" />
        </div>
      ) : error ? (
        <div className="commerce-empty" role="alert">
          <AlertTriangle size={24} />
          <p>{error}</p>
          <button type="button" className="action" onClick={load}><RotateCw size={16} /> Retry</button>
        </div>
      ) : !data?.items?.length ? (
        <div className="commerce-empty">
          <StatusIcon name="package" size={76} />
          <h2>{lowStockOnly ? 'No low-stock SKUs' : 'No matching inventory'}</h2>
          <p>{lowStockOnly ? 'All active variants are above their low-stock thresholds.' : 'Try adjusting your search query.'}</p>
        </div>
      ) : (
        <>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Stock levels">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU &amp; options</th>
                  <th className="num">Price</th>
                  <th className="num">Reserved</th>
                  <th>Availability</th>
                  <th>Stock / Threshold</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map(item => (
                  <StockRow key={item._id} item={item} onSaved={handleSavedVariant}
                    onEditCopy={setEditTarget} />
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={data.totalPages} change={setPage} />
        </>
      )}

      {editTarget && (
        <CopyEditModal target={editTarget} onClose={() => setEditTarget(null)} onSaved={load} />
      )}
    </section>
  );
}
