import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, ChevronRight, Download, MapPin, Package,
  RotateCw, Star, Truck, XCircle,
} from 'lucide-react';
import { apiRequest } from '../auth/api';
import { Pagination, ProductImage } from '../catalog/Products';
import { Modal, Skeleton, StatusIcon, useToast } from '../components/ui';
import { ReviewModal } from './ReviewModal';
import { formatMoney } from './format';
import {
  downloadOrderInvoice, orderStatusLabels, paymentMethodLabels,
  paymentStatusLabels, useResolvedOrderItems,
} from './ordersApi';
import { buildTrackingInfo, subscribeTrackingUpdates } from './tracking';

const statusFilters = [
  { value: '', label: 'All' },
  { value: 'PENDING_PAYMENT', label: 'Pending payment' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

function OrderHistoryCard({
  order,
  downloading,
  cancelling,
  reviewedIds,
  onInvoice,
  onConfirmCancel,
  onWriteReview,
}) {
  const navigate = useNavigate();
  const resolvedItems = useResolvedOrderItems(order.items);
  const tracking = buildTrackingInfo(order);
  const canCancel = order.orderStatus === 'PENDING_PAYMENT' || order.orderStatus === 'CONFIRMED';
  const isDelivered = order.orderStatus === 'DELIVERED';
  const created = order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  }) : '';

  const totalUnits = resolvedItems.reduce((sum, item) => sum + item.quantity, 0);
  const firstTitle = resolvedItems[0]?.title || 'Vento order';
  const titleSummary = resolvedItems.length > 1
    ? `${firstTitle} + ${resolvedItems.length - 1} more ${resolvedItems.length - 1 === 1 ? 'item' : 'items'}`
    : firstTitle;
  const visibleThumbs = resolvedItems.slice(0, 4);
  const extraThumbs = Math.max(0, resolvedItems.length - visibleThumbs.length);
  const orderHref = '/orders/' + encodeURIComponent(order.orderNumber);

  function openDetails() {
    navigate(orderHref, { state: { order } });
  }

  return (
    <article
      className="order-history-card order-history-clickable"
      tabIndex={0}
      role="link"
      aria-label={`View details for order ${order.orderNumber}`}
      onClick={event => {
        if (event.target.closest('a, button')) return;
        openDetails();
      }}
      onKeyDown={event => {
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          openDetails();
        }
      }}
    >
      <div className="order-history-head">
        <div>
          <div className="order-num-line">
            <strong className="mono-order-num">{order.orderNumber}</strong>
            <span className="muted-date">{created}</span>
          </div>
          <div className="order-badges">
            <span className={'tag-pill order-status-' + order.orderStatus.toLowerCase()}>
              {orderStatusLabels[order.orderStatus] ?? order.orderStatus}
            </span>
            <span className={'tag-pill status-' + order.paymentStatus.toLowerCase()}>
              {paymentMethodLabels[order.paymentMethod] ?? order.paymentMethod} · {paymentStatusLabels[order.paymentStatus] ?? order.paymentStatus}
            </span>
          </div>
        </div>
        <strong className="order-history-total">{formatMoney(order.totalCents)}</strong>
      </div>

      <div className="order-card-preview">
        <div className="order-thumb-strip">
          {visibleThumbs.map(item => (
            <div key={`${item.variantId}-${item.sku}`} className="order-item-thumb compact still">
              {item.image ? (
                <ProductImage src={item.image} alt={item.title} />
              ) : (
                <Package size={18} aria-hidden="true" />
              )}
            </div>
          ))}
          {extraThumbs > 0 && <span className="order-thumb-more">+{extraThumbs}</span>}
        </div>
        <div className="order-preview-copy">
          <strong>{titleSummary}</strong>
          <small>{totalUnits} {totalUnits === 1 ? 'unit' : 'units'} · Tracking {tracking.trackingNumber}</small>
        </div>
        <ChevronRight size={18} className="order-preview-arrow" aria-hidden="true" />
      </div>

      <div className={'order-tracking-snippet' + (tracking.isCancelled ? ' cancelled' : '')}>
        {tracking.isDelivered ? <MapPin size={15} /> : <Truck size={15} />}
        <span>{tracking.listSnippet}</span>
      </div>

      {isDelivered && resolvedItems.length > 0 && (
        <div className="order-delivered-review-row">
          {resolvedItems.map(item => {
            const pid = String(item.productId);
            const alreadyReviewed = reviewedIds.has(pid);
            return (
              <button key={`${item.variantId}-${item.sku}`} type="button"
                className="text-action review-btn" disabled={alreadyReviewed}
                onClick={() => onWriteReview({ productId: pid, title: item.title })}>
                <Star size={14} />
                {alreadyReviewed ? `Reviewed ${item.title}` : `Review ${item.title}`}
              </button>
            );
          })}
        </div>
      )}

      <div className="order-history-foot">
        <div className="order-foot-actions">
          <Link className="action fill-cyan compact-btn" to={orderHref} state={{ order }}>
            <Truck size={15} /> Track &amp; View Details
          </Link>
          <button type="button" className="btn-secondary"
            disabled={downloading === order.orderNumber}
            onClick={() => onInvoice(order.orderNumber)}>
            <Download size={15} />
            {downloading === order.orderNumber ? 'Downloading…' : 'Invoice PDF'}
          </button>
          {canCancel && (
            <button type="button" className="btn-danger-outline"
              disabled={cancelling === order.orderNumber}
              onClick={() => onConfirmCancel(order)}>
              <XCircle size={15} /> Cancel order
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function Orders() {
  const notify = useToast();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState('');
  const [cancelling, setCancelling] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewedIds, setReviewedIds] = useState(() => new Set());
  const [, setTrackingTick] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ page: String(page), ...(status && { status }) });
      const res = await apiRequest('orders?' + qs.toString());
      setData(res);
    } catch (failure) {
      setError(failure.message || 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => subscribeTrackingUpdates('', () => setTrackingTick(t => t + 1)), []);

  async function handleInvoice(orderNumber) {
    if (downloading) return;
    setDownloading(orderNumber);
    try {
      await downloadOrderInvoice(orderNumber);
      notify(`Downloaded invoice for ${orderNumber}.`);
    } catch (failure) {
      notify(failure.message || 'Could not download invoice.', 'warning');
    } finally {
      setDownloading('');
    }
  }

  async function handleCancel(order) {
    if (cancelling) return;
    setCancelling(order.orderNumber);
    try {
      const { order: updated } = await apiRequest(
        'orders/' + encodeURIComponent(order.orderNumber) + '/cancel',
        { method: 'POST' },
      );
      setData(prev => prev ? {
        ...prev,
        orders: prev.orders.map(o => (o.orderNumber === updated.orderNumber ? updated : o)),
      } : prev);
      setConfirmCancel(null);
      notify(`Order ${updated.orderNumber} cancelled.`);
    } catch (failure) {
      notify(failure.message || 'Could not cancel order.', 'warning');
    } finally {
      setCancelling('');
    }
  }

  return (
    <main className="wrap commerce-page">
      <div className="commerce-heading">
        <div>
          <div className="eyebrow">Order history</div>
          <h1>Your orders<span>.</span></h1>
        </div>
        <Link className="text-action" to="/account">Account &amp; addresses <ArrowRight size={16} /></Link>
      </div>

      <div className="filter-pills" role="tablist" aria-label="Filter orders by status">
        {statusFilters.map(tab => (
          <button key={tab.value || 'all'} type="button" role="tab"
            aria-selected={status === tab.value}
            className={'filter-pill' + (status === tab.value ? ' active' : '')}
            onClick={() => { setStatus(tab.value); setPage(1); }}>
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="orders-list" role="status" aria-label="Loading orders">
          <Skeleton height="12rem" />
          <Skeleton height="12rem" />
        </div>
      ) : error ? (
        <div className="commerce-empty" role="alert">
          <AlertTriangle size={24} />
          <p>{error}</p>
          <button type="button" className="action" onClick={load}>
            <RotateCw size={16} /> Try again
          </button>
        </div>
      ) : !data?.orders?.length ? (
        <div className="commerce-empty">
          <StatusIcon name="package" size={76} />
          <h2>No orders found</h2>
          <p>{status ? 'No orders match this status filter.' : 'Place your first order to track deliveries and download PDF invoices here.'}</p>
          <Link className="action fill-cyan" to="/catalog">Browse catalog <ArrowRight size={18} /></Link>
        </div>
      ) : (
        <>
          <div className="orders-list">
            {data.orders.map(order => (
              <OrderHistoryCard
                key={order._id}
                order={order}
                downloading={downloading}
                cancelling={cancelling}
                reviewedIds={reviewedIds}
                onInvoice={handleInvoice}
                onConfirmCancel={setConfirmCancel}
                onWriteReview={setReviewTarget}
              />
            ))}
          </div>
          <Pagination page={page} totalPages={data.totalPages} change={setPage} />
        </>
      )}

      {confirmCancel && (
        <Modal title="Cancel order" onClose={() => setConfirmCancel(null)}>
          <p>
            Are you sure you want to cancel order <strong>{confirmCancel.orderNumber}</strong>?
            Reserved or committed stock will be restored immediately{confirmCancel.paymentStatus === 'PAID' ? ' and your payment will be refunded' : ''}.
          </p>
          <div className="modal-actions-row">
            <button type="button" className="btn-secondary" onClick={() => setConfirmCancel(null)}>
              Keep order
            </button>
            <button type="button" className="action demo-decline"
              disabled={Boolean(cancelling)} aria-busy={Boolean(cancelling)}
              onClick={() => handleCancel(confirmCancel)}>
              {cancelling ? 'Cancelling…' : 'Confirm cancel'}
            </button>
          </div>
        </Modal>
      )}

      {reviewTarget && (
        <ReviewModal
          product={reviewTarget}
          onClose={() => setReviewTarget(null)}
          onSubmitted={() => setReviewedIds(prev => new Set([...prev, reviewTarget.productId]))}
        />
      )}
    </main>
  );
}
