import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Check, Clock3, Download,
  FlaskConical, MapPin, Package, RotateCw, Star, Truck, XCircle,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { canAccess } from '../auth/roles';
import { apiRequest } from '../auth/api';
import { useCart } from '../CartContext';
import { ProductImage } from '../catalog/Products';
import { CopyButton, Modal, Skeleton, StatusIcon, useToast } from '../components/ui';
import { DemoPaymentModal } from './DemoPaymentModal';
import { ReviewModal } from './ReviewModal';
import { formatAttributes, formatMoney } from './format';
import {
  downloadOrderInvoice, orderStatusLabels, paymentMethodLabels,
  paymentStatusLabels, useResolvedOrderItems,
} from './ordersApi';
import {
  buildTrackingInfo, formatTimestamp, readCachedOrder,
  saveCachedOrder, subscribeTrackingUpdates,
} from './tracking';

const OrderRouteMap = lazy(() => import('../components/map/OrderRouteMap').then(module => ({ default: module.OrderRouteMap })));

export function OrderDetail({ health }) {
  const { orderNumber } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { refreshCart } = useCart();
  const notify = useToast();

  const [order, setOrder] = useState(() => (
    state?.order?.currency === 'inr' ? state.order : readCachedOrder(orderNumber)
  ));
  const [loading, setLoading] = useState(!order);
  const [lookupError, setLookupError] = useState('');
  const [polling, setPolling] = useState(false);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewedIds, setReviewedIds] = useState(() => new Set());
  const [trackingTick, setTrackingTick] = useState(0);
  const [mapFocus, setMapFocus] = useState(null);
  const mapPanelRef = useRef(null);
  const refreshedCartFor = useRef('');

  const fromDashboard = Boolean(state?.fromDashboard);

  const fetchOrder = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiRequest('orders/' + encodeURIComponent(orderNumber));
      const fetched = data.order ?? data;
      setOrder(prev => {
        const merged = { ...prev, ...fetched };
        saveCachedOrder(merged);
        return merged;
      });
      setLookupError('');
      return fetched;
    } catch (failure) {
      if (failure.status === 404 && canAccess(user?.role, 'STAFF')) {
        try {
          const staffRes = await apiRequest('staff/orders?' + new URLSearchParams({ q: orderNumber }));
          const match = (staffRes.orders ?? []).find(o => o.orderNumber === orderNumber);
          if (match) {
            setOrder(prev => {
              const merged = { ...prev, ...match };
              saveCachedOrder(merged);
              return merged;
            });
            setLookupError('');
            return match;
          }
        } catch {
          // Fall through to standard error state.
        }
      }
      if (!silent) {
        setLookupError(
          failure.status === 404
            ? `Order ${orderNumber} was not found or belongs to another account.`
            : failure.message || 'Could not load order details.',
        );
      }
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, [orderNumber, user?.role]);

  useEffect(() => {
    const cached = state?.order?.currency === 'inr' ? state.order : readCachedOrder(orderNumber);
    setOrder(cached);
    setLookupError('');
    if (!cached || cached.orderStatus === 'PENDING_PAYMENT' || !cached.items?.length) {
      fetchOrder({ silent: Boolean(cached) });
    } else {
      setLoading(false);
    }
  }, [orderNumber, state?.order, fetchOrder]);

  useEffect(() => subscribeTrackingUpdates(orderNumber, () => setTrackingTick(t => t + 1)), [orderNumber]);

  // If returning from hosted Stripe Checkout into a newly confirmed order, show OrderSuccess celebration first.
  useEffect(() => {
    if (!order || order.orderStatus !== 'CONFIRMED') return;
    const stripeFlagKey = 'vento_stripe_pending_' + order.orderNumber;
    let isStripeRedirect = false;
    try {
      isStripeRedirect = sessionStorage.getItem(stripeFlagKey) === '1';
      if (isStripeRedirect) sessionStorage.removeItem(stripeFlagKey);
    } catch {
      isStripeRedirect = false;
    }
    if (isStripeRedirect) {
      navigate('/orders/' + encodeURIComponent(order.orderNumber) + '/success', {
        replace: true,
        state: { order },
      });
    }
  }, [order, navigate]);

  useEffect(() => {
    if (order?.orderStatus === 'CONFIRMED' && refreshedCartFor.current !== order.orderNumber) {
      refreshedCartFor.current = order.orderNumber;
      refreshCart().catch(() => {});
    }
  }, [order?.orderStatus, order?.orderNumber, refreshCart]);

  useEffect(() => {
    if (!order || order.orderStatus !== 'PENDING_PAYMENT' || order.paymentMethod !== 'STRIPE') {
      setPolling(false);
      return;
    }
    setPolling(true);
    let attempts = 0;
    const timer = setInterval(async () => {
      attempts += 1;
      const latest = await fetchOrder({ silent: true });
      if (!latest || latest.orderStatus !== 'PENDING_PAYMENT' || attempts >= 12) {
        clearInterval(timer);
        setPolling(false);
      }
    }, 2500);
    return () => {
      clearInterval(timer);
      setPolling(false);
    };
  }, [order?.orderStatus, order?.paymentMethod, fetchOrder]);

  const resolvedItems = useResolvedOrderItems(order?.items);
  const tracking = useMemo(
    () => (order ? buildTrackingInfo(order) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [order, trackingTick],
  );

  async function handleDemoSuccess(result) {
    const merged = { ...order, ...result };
    saveCachedOrder(merged);
    setOrder(merged);
    setShowDemoModal(false);
    await refreshCart().catch(() => {});
    navigate('/orders/' + encodeURIComponent(merged.orderNumber) + '/success', {
      replace: true,
      state: { order: merged },
    });
  }

  function handleDemoClose() {
    setShowDemoModal(false);
    fetchOrder({ silent: true });
  }

  async function handleInvoice() {
    if (downloading || !order) return;
    setDownloading(true);
    try {
      await downloadOrderInvoice(order.orderNumber);
      notify(`Downloaded invoice for ${order.orderNumber}.`);
    } catch (failure) {
      notify(failure.message || 'Could not download invoice.', 'warning');
    } finally {
      setDownloading(false);
    }
  }

  async function handleCancel() {
    if (cancelling || !order) return;
    setCancelling(true);
    try {
      const { order: updated } = await apiRequest(
        'orders/' + encodeURIComponent(order.orderNumber) + '/cancel',
        { method: 'POST' },
      );
      setOrder(prev => {
        const merged = { ...prev, ...updated };
        saveCachedOrder(merged);
        return merged;
      });
      setConfirmCancel(false);
      notify(`Order ${updated.orderNumber} cancelled.`);
    } catch (failure) {
      notify(failure.message || 'Could not cancel order.', 'warning');
    } finally {
      setCancelling(false);
    }
  }

  if (loading && !order) {
    return (
      <main className="wrap commerce-page">
        <div className="tracking-shell" role="status" aria-label="Loading order tracking">
          <Skeleton width="180px" height="1.2rem" />
          <Skeleton width="52%" height="2.4rem" />
          <Skeleton height="7.5rem" />
          <Skeleton height="6.5rem" />
          <Skeleton height="16rem" />
        </div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="wrap commerce-page">
        <section className="order-card">
          <div className="eyebrow">Order tracking</div>
          <h1>Order {orderNumber}</h1>
          <div className="commerce-banner warn" role="alert">
            <AlertTriangle size={18} />
            <span>{lookupError || 'Order details could not be loaded.'}</span>
          </div>
          <div className="order-actions">
            <button type="button" className="action" onClick={() => fetchOrder()}>
              <RotateCw size={18} /> Try again
            </button>
            <Link className="btn-secondary" to="/orders">
              <ArrowLeft size={16} /> Back to orders
            </Link>
            <Link className="action fill-cyan" to="/catalog">
              Continue shopping <ArrowRight size={18} />
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const pending = order.orderStatus === 'PENDING_PAYMENT';
  const cancelled = order.orderStatus === 'CANCELLED';
  const isDelivered = order.orderStatus === 'DELIVERED';
  const addr = order.shippingAddressSnapshot;
  const currentUserId = String(user?._id ?? user?.id ?? '');
  const orderOwnerId = typeof order.userId === 'object' ? String(order.userId?._id ?? '') : String(order.userId ?? '');
  const isOwner = !orderOwnerId || !currentUserId || orderOwnerId === currentUserId;
  const canCancel = isOwner && (pending || order.orderStatus === 'CONFIRMED');
  const placedText = order.createdAt ? formatTimestamp(order.createdAt) : '';
  const totalUnits = resolvedItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <main className="wrap commerce-page">
      <div className="tracking-shell">
        <div className="tracking-top-nav">
          <Link className="back-link" to={fromDashboard ? '/dashboard/orders' : '/orders'}>
            <ArrowLeft size={16} /> {fromDashboard ? 'Back to order fulfillment' : 'Back to orders'}
          </Link>
          <button type="button" className="btn-secondary" onClick={() => fetchOrder({ silent: false })}>
            <RotateCw size={15} /> Refresh tracking
          </button>
        </div>

        <section className="tracking-panel tracking-items-panel" aria-labelledby="ordered-items-heading">
          <div className="card-header">
            <h2 id="ordered-items-heading"><Package size={19} /> Items in this order ({totalUnits})</h2>
          </div>
          <ul className="tracking-items-list">
            {resolvedItems.map(item => {
              const attrs = formatAttributes(item.attributes);
              const pid = String(item.productId);
              const alreadyReviewed = reviewedIds.has(pid);
              const href = item.slug
                ? `/products/${encodeURIComponent(item.slug)}?sku=${encodeURIComponent(item.sku)}`
                : '';

              return (
                <li key={`${item.variantId}-${item.sku}`} className="tracking-item-row">
                  <div className="order-item-thumb large">
                    {item.image ? (
                      <ProductImage src={item.image} alt={item.title} />
                    ) : (
                      <Package size={24} aria-hidden="true" />
                    )}
                  </div>
                  <div className="tracking-item-info">
                    {href ? (
                      <Link className="order-item-title-link" to={href}>{item.title}</Link>
                    ) : (
                      <strong>{item.title}</strong>
                    )}
                    <div className="tracking-item-meta">
                      <span>SKU {item.sku}</span>
                      {attrs && <span>{attrs}</span>}
                    </div>
                    <div className="tracking-item-math">
                      <span>{item.quantity} × {formatMoney(item.unitPriceCents)}</span>
                    </div>
                  </div>
                  <div className="tracking-item-end">
                    <strong>{formatMoney(item.unitPriceCents * item.quantity)}</strong>
                    {isDelivered && isOwner && (
                      <button type="button" className="btn-secondary compact-review-btn"
                        disabled={alreadyReviewed}
                        onClick={() => setReviewTarget({ productId: pid, title: item.title })}>
                        <Star size={14} /> {alreadyReviewed ? 'Reviewed' : 'Write Review'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="tracking-hero-card">
          <div className="tracking-hero-head">
            <div>
              <div className="eyebrow">Live shipment &amp; order details</div>
              <h1>Order tracking<span>.</span></h1>
            </div>
            <div className="tracking-head-pills">
              <span className={'tag-pill order-status-' + order.orderStatus.toLowerCase()}>
                {orderStatusLabels[order.orderStatus] ?? order.orderStatus}
              </span>
              <span className={'tag-pill status-' + order.paymentStatus.toLowerCase()}>
                {paymentMethodLabels[order.paymentMethod] ?? order.paymentMethod} · {paymentStatusLabels[order.paymentStatus] ?? order.paymentStatus}
              </span>
            </div>
          </div>

          <div className="tracking-meta-strip">
            <div className="tracking-meta-cell">
              <small>Order number</small>
              <div className="tracking-copy-row">
                <strong className="mono-order-num">{order.orderNumber}</strong>
                <CopyButton value={order.orderNumber} label="Copy" success="Copied" ariaLabel="Copy order number" />
              </div>
            </div>

            {tracking?.trackingNumber && (
              <div className="tracking-meta-cell">
                <small>Tracking number</small>
                <div className="tracking-copy-row">
                  <strong className="mono-order-num">{tracking.trackingNumber}</strong>
                  <CopyButton value={tracking.trackingNumber} label="Copy" success="Copied" ariaLabel="Copy tracking number" />
                </div>
              </div>
            )}

            {placedText && (
              <div className="tracking-meta-cell">
                <small>Order placed</small>
                <strong>{placedText}</strong>
              </div>
            )}

            {tracking && (
              <div className="tracking-meta-cell">
                <small>{cancelled ? 'Status' : isDelivered ? 'Delivered on' : 'Estimated delivery'}</small>
                <strong>
                  {cancelled
                    ? 'Shipment cancelled'
                    : isDelivered
                      ? tracking.deliveredLabel
                      : tracking.etaDateLabel}
                </strong>
                {!cancelled && !isDelivered && (
                  <span className="tracking-meta-sub">{tracking.etaWindow}</span>
                )}
              </div>
            )}
          </div>

          {tracking && (
            <div className={'live-location-banner' + (cancelled ? ' is-cancelled' : isDelivered ? ' is-delivered' : '')}
              role="status" aria-live="polite">
              <div className="live-location-left">
                <span className={'live-dot' + (tracking.currentLocation.isLivePulse ? ' pulsing' : '')} aria-hidden="true" />
                <div>
                  <div className="live-eyebrow">
                    Where your package is right now
                  </div>
                  <strong className="live-facility">{tracking.currentLocation.facility}</strong>
                  <p className="live-note">
                    {tracking.currentLocation.title}
                    {tracking.currentLocation.detail ? ` — ${tracking.currentLocation.detail}` : ''}
                  </p>
                </div>
              </div>
              <div className="live-location-right">
                <span className="live-carrier">{tracking.carrier}</span>
                <time dateTime={tracking.currentLocation.timestamp}>
                  {formatTimestamp(tracking.currentLocation.timestamp)}
                </time>
              </div>
            </div>
          )}

          {pending && (
            <div className="commerce-banner info" role="status">
              <Clock3 size={18} />
              <span>
                {polling
                  ? 'Waiting for Stripe confirmation… This page updates automatically.'
                  : 'This order is awaiting payment confirmation before the reservation expires.'}
              </span>
              {order.paymentMethod === 'DEMO_SIM' && health.demoMode && health.paymentMode === 'DEMO_SIM' && (
                <button type="button" className="action fill-lime compact-btn" onClick={() => setShowDemoModal(true)}>
                  <FlaskConical size={16} /> Complete Demo Payment
                </button>
              )}
            </div>
          )}

          {tracking && (
            <div className="shipment-stepper-wrap" aria-label="Shipment progress">
              <ol className={'shipment-stepper' + (cancelled ? ' has-cancelled' : '')}>
                {tracking.steps.map((step, index) => (
                  <li key={step.id} className={'stepper-step state-' + step.state}>
                    <div className="stepper-node-row">
                      <span className="stepper-node" aria-hidden="true">
                        {step.state === 'done' ? (
                          <Check size={15} />
                        ) : step.state === 'cancelled' ? (
                          <XCircle size={15} />
                        ) : step.state === 'active' ? (
                          <span className="stepper-active-core" />
                        ) : (
                          <span>{index + 1}</span>
                        )}
                      </span>
                      {index < tracking.steps.length - 1 && <span className="stepper-line" aria-hidden="true" />}
                    </div>
                    <div className="stepper-labels">
                      <strong>{step.label}</strong>
                      <small>
                        {step.state === 'done'
                          ? 'Completed'
                          : step.state === 'active'
                            ? 'In progress'
                            : step.state === 'cancelled'
                              ? 'Stopped'
                              : 'Pending'}
                      </small>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>

        <div className="tracking-main-grid">
          <div className="tracking-primary-col">
            {tracking?.route && (
              <section ref={mapPanelRef} className="tracking-panel tracking-map-panel" aria-labelledby="route-map-heading">
                <div className="card-header">
                  <h2 id="route-map-heading"><MapPin size={19} /> Live shipment route</h2>
                  <span className="muted-date">{tracking.carrier}</span>
                </div>
                <Suspense fallback={<Skeleton height="320px" />}>
                  <OrderRouteMap
                    route={tracking.route}
                    orderStatus={order.orderStatus}
                    focusTarget={mapFocus}
                  />
                </Suspense>
              </section>
            )}

            {tracking?.checkpoints?.length > 0 && (
              <section className="tracking-panel tracking-checkpoints-panel" aria-labelledby="timeline-heading">
                <div className="card-header">
                  <h2 id="timeline-heading"><Truck size={19} /> Shipment checkpoints</h2>
                  <span className="muted-date">{tracking.checkpoints.length} updates · click to locate</span>
                </div>
                <ol className="checkpoint-timeline">
                  {tracking.checkpoints.map((cp, index) => {
                    const canLocate = Boolean(cp.hubCode || (Number.isFinite(cp.lng) && Number.isFinite(cp.lat)));
                    const active = mapFocus && (
                      (cp.hubCode && mapFocus.hubCode === cp.hubCode)
                      || (Number.isFinite(cp.lng) && Number.isFinite(mapFocus.lng)
                        && Math.abs(cp.lng - mapFocus.lng) < 0.01 && Math.abs(cp.lat - mapFocus.lat) < 0.01)
                    );
                    return (
                      <li key={cp.id} className={'checkpoint-item kind-' + cp.kind}>
                        <div className="checkpoint-rail" aria-hidden="true">
                          <span className="checkpoint-dot" />
                          {index < tracking.checkpoints.length - 1 && <span className="checkpoint-stem" />}
                        </div>
                        <button
                          type="button"
                          className={'checkpoint-body checkpoint-trigger' + (active ? ' is-focused' : '')}
                          disabled={!canLocate}
                          onClick={() => {
                            if (!canLocate) return;
                            setMapFocus({
                              hubCode: cp.hubCode,
                              lng: cp.lng,
                              lat: cp.lat,
                              nonce: Date.now(),
                            });
                            if (window.innerWidth <= 900) {
                              mapPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                            }
                          }}
                        >
                          <div className="checkpoint-top">
                            <strong>{cp.title}</strong>
                            <time dateTime={cp.timestamp}>{formatTimestamp(cp.timestamp)}</time>
                          </div>
                          <div className="checkpoint-location">
                            <MapPin size={14} aria-hidden="true" />
                            <span>{cp.location}</span>
                            {cp.hubCode && <span className="vnt-popup-code">{cp.hubCode}</span>}
                            {cp.fromStaff && <span className="tag-pill default">Hub scan</span>}
                          </div>
                          {cp.note && <p>{cp.note}</p>}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}
          </div>

          <aside className="tracking-sidebar-col">
            {addr && (
              <section className="tracking-panel" aria-labelledby="ship-to-heading">
                <h2 id="ship-to-heading"><MapPin size={18} /> Shipping address</h2>
                <div className="tracking-address-lines">
                  <strong>{addr.recipientName}</strong>
                  <p>{addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}</p>
                  <p>{addr.city}, {addr.state} {addr.postalCode}</p>
                  <p>{addr.country}</p>
                  <p>{addr.phone}</p>
                </div>
              </section>
            )}

            <section className="tracking-panel" aria-labelledby="pay-summary-heading">
              <h2 id="pay-summary-heading">Payment summary</h2>
              <dl className="summary-lines">
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatMoney(order.subtotalCents)}</dd>
                </div>
                {order.discountCents > 0 && (
                  <div className="discount-line">
                    <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt>
                    <dd>−{formatMoney(order.discountCents)}</dd>
                  </div>
                )}
                <div>
                  <dt>Shipping</dt>
                  <dd>{order.shippingCents === 0 ? 'Free' : formatMoney(order.shippingCents)}</dd>
                </div>
                <div>
                  <dt>Tax</dt>
                  <dd>{formatMoney(order.taxCents)}</dd>
                </div>
                <div className="summary-total">
                  <dt>Total</dt>
                  <dd>{formatMoney(order.totalCents)}</dd>
                </div>
              </dl>

              <div className="tracking-side-actions">
                <button type="button" className="action fill-cyan summary-cta" disabled={downloading} onClick={handleInvoice}>
                  <Download size={16} /> {downloading ? 'Downloading…' : 'Download Invoice PDF'}
                </button>
                {canCancel && (
                  <button type="button" className="btn-danger-outline summary-cta"
                    disabled={cancelling} onClick={() => setConfirmCancel(true)}>
                    <XCircle size={16} /> Cancel order
                  </button>
                )}
                <Link className="btn-secondary summary-cta" to="/catalog">
                  Continue shopping <ArrowRight size={16} />
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </div>

      {confirmCancel && (
        <Modal title="Cancel order" onClose={() => setConfirmCancel(false)}>
          <p>
            Are you sure you want to cancel order <strong>{order.orderNumber}</strong>?
            Reserved or committed stock will be restored immediately{order.paymentStatus === 'PAID' ? ' and your payment will be refunded' : ''}.
          </p>
          <div className="modal-actions-row">
            <button type="button" className="btn-secondary" onClick={() => setConfirmCancel(false)}>
              Keep order
            </button>
            <button type="button" className="action demo-decline"
              disabled={cancelling} aria-busy={cancelling}
              onClick={handleCancel}>
              {cancelling ? 'Cancelling…' : 'Confirm cancel'}
            </button>
          </div>
        </Modal>
      )}

      {showDemoModal && (
        <DemoPaymentModal
          session={order}
          onSuccess={handleDemoSuccess}
          onClose={handleDemoClose}
        />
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
