import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, Clock3, Download, FlaskConical,
  MapPin, Package, RotateCw, ShoppingBag, Truck,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { canAccess } from '../auth/roles';
import { apiRequest } from '../auth/api';
import { ProductImage } from '../catalog/Products';
import { CopyButton, Skeleton, StatusIcon, useToast } from '../components/ui';
import { useCart } from '../CartContext';
import { DemoPaymentModal } from './DemoPaymentModal';
import { formatAttributes, formatMoney } from './format';
import { downloadOrderInvoice, orderStatusLabels } from './ordersApi';
import { buildTrackingInfo, readCachedOrder, saveCachedOrder } from './tracking';

const statusHeadings = {
  CONFIRMED: 'Order confirmed',
  PENDING_PAYMENT: 'Awaiting payment confirmation',
  CANCELLED: 'Order was not completed',
  SHIPPED: 'Your order is on the way',
  DELIVERED: 'Your order was delivered',
};

const methodLabels = {
  STRIPE: 'Stripe Sandbox',
  DEMO_SIM: 'Demo Simulator',
  COD: 'Cash on Delivery',
};

const paymentLabels = {
  PENDING: 'Awaiting payment',
  DUE: 'Due at delivery',
  PAID: 'Paid',
  FAILED: 'Failed',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
  REFUND_PENDING: 'Refund pending',
  REFUNDED: 'Refunded',
};

const CONFETTI_COLORS = ['#fc459b', '#59dee5', '#a2e996', '#9e83fc', '#f5b85b', '#ffffff'];

function ConfettiBurst({ active, orderKey }) {
  const canvasRef = useRef(null);
  const firedFor = useRef('');

  useEffect(() => {
    if (!active || !orderKey || firedFor.current === orderKey) return;
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      firedFor.current = orderKey;
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    firedFor.current = orderKey;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    const width = window.innerWidth;
    const height = window.innerHeight;
    const count = width < 640 ? 64 : 96;
    const particles = [];

    for (let i = 0; i < count; i += 1) {
      const fromLeft = i % 2 === 0;
      const originX = fromLeft ? width * (0.04 + Math.random() * 0.14) : width * (0.82 + Math.random() * 0.14);
      const originY = height * (0.08 + Math.random() * 0.14);
      const baseAngle = fromLeft ? (Math.PI * 0.14) : (Math.PI * 0.86);
      const angle = baseAngle + (Math.random() - 0.5) * 0.55;
      const speed = (width < 640 ? 5.5 : 8.2) + Math.random() * 6.5;

      particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (3.5 + Math.random() * 3.5),
        w: 6 + Math.random() * 6,
        h: 3.5 + Math.random() * 4.5,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.22,
        phase: Math.random() * Math.PI * 2,
        vPhase: 0.12 + Math.random() * 0.12,
        gravity: 0.22 + Math.random() * 0.08,
        drag: 0.985,
      });
    }

    const duration = 2600;
    const start = performance.now();
    let rafId = 0;

    function tick(now) {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      const globalAlpha = progress > 0.68 ? Math.max(0, 1 - (progress - 0.68) / 0.32) : 1;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (const p of particles) {
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        p.phase += p.vPhase;

        const scaleX = Math.cos(p.phase);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(scaleX, 1);
        ctx.globalAlpha = globalAlpha * 0.92;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }

    window.addEventListener('resize', resize);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    };
  }, [active, orderKey]);

  return <canvas ref={canvasRef} className="confetti-canvas" aria-hidden="true" />;
}

function AnimatedCheckRing() {
  return (
    <span className="confirm-ring-wrap" aria-hidden="true">
      <svg className="confirm-ring-svg" viewBox="0 0 64 64" width="60" height="60">
        <circle className="confirm-ring-track" cx="32" cy="32" r="27" />
        <circle className="confirm-ring-circle" cx="32" cy="32" r="27" />
        <path className="confirm-ring-check" d="M20 33.5l8 8 16-18" />
      </svg>
    </span>
  );
}

export function OrderSuccess({ health }) {
  const { orderNumber } = useParams();
  const { state } = useLocation();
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
  const refreshedCartFor = useRef('');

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
          // Fall through to normal error message.
        }
      }
      if (!silent) {
        setLookupError(
          failure.status === 404
            ? 'Live order lookup is not yet available for this order.'
            : failure.message || 'Could not refresh order status.',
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
    if (!cached || cached.orderStatus === 'PENDING_PAYMENT' || !cached.items?.length
      || cached.items.some(item => !item.image || !item.slug)) {
      fetchOrder({ silent: Boolean(cached) });
    } else {
      setLoading(false);
    }
  }, [orderNumber, state?.order, fetchOrder]);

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

  const resolvedItems = order?.items ?? [];
  const tracking = useMemo(() => (order ? buildTrackingInfo(order) : null), [order]);

  async function handleDemoSuccess(result) {
    const merged = { ...order, ...result };
    saveCachedOrder(merged);
    setOrder(merged);
    setShowDemoModal(false);
    await refreshCart().catch(() => {});
  }

  function handleDemoClose() {
    setShowDemoModal(false);
    fetchOrder({ silent: true });
  }

  if (loading && !order) {
    return (
      <main className="wrap commerce-page">
        <div className="order-card" role="status" aria-label="Loading order confirmation">
          <Skeleton width="35%" height="1.2rem" />
          <Skeleton width="60%" height="2.4rem" />
          <Skeleton height="6rem" />
          <Skeleton height="10rem" />
        </div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="wrap commerce-page">
        <section className="order-card">
          <div className="eyebrow">Order confirmation</div>
          <h1>Order {orderNumber}</h1>
          <div className="commerce-banner warn" role="alert">
            <AlertTriangle size={18} />
            <span>{lookupError || 'Order details could not be loaded.'}</span>
          </div>
          <div className="order-actions">
            <button type="button" className="action" onClick={() => fetchOrder()}>
              <RotateCw size={18} /> Refresh status
            </button>
            <Link className="action fill-cyan" to="/catalog">
              Continue shopping <ArrowRight size={18} />
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const confirmed = order.orderStatus === 'CONFIRMED';
  const pending = order.orderStatus === 'PENDING_PAYMENT';
  const cancelled = order.orderStatus === 'CANCELLED';
  const addr = order.shippingAddressSnapshot;

  return (
    <main className="wrap commerce-page">
      <ConfettiBurst active={confirmed} orderKey={order.orderNumber} />

      <section className="order-card order-success-card">
        <div className="order-status-head">
          {confirmed ? (
            <AnimatedCheckRing />
          ) : pending ? (
            <span className="status-icon"><Clock3 size={28} /></span>
          ) : cancelled ? (
            <StatusIcon name="warning" size={52} />
          ) : (
            <AnimatedCheckRing />
          )}
          <div>
            <div className="eyebrow">
              {pending ? 'Payment pending' : 'Order ' + (orderStatusLabels[order.orderStatus] ?? 'status').toLowerCase()}
            </div>
            <h1>{statusHeadings[order.orderStatus] ?? 'Order details'}<span>.</span></h1>
            <p className="confirm-subtitle">
              {confirmed
                ? `We’ve reserved your items and sent confirmation for ${order.items?.length ?? 0} ${order.items?.length === 1 ? 'item' : 'items'}.`
                : pending
                  ? 'Complete payment below to confirm dispatch.'
                  : cancelled
                    ? 'No items will be shipped for this order.'
                    : 'Track live shipment progress anytime from your order page.'}
            </p>
          </div>
        </div>

        <div className="order-number-bar">
          <div>
            <small>Order number</small>
            <strong className="mono-order-num">{order.orderNumber}</strong>
          </div>
          <CopyButton value={order.orderNumber} label="Copy order #" success="Order number copied" />
        </div>

        <div className="order-badges">
          <span className="tag-pill">
            Method: {methodLabels[order.paymentMethod] ?? order.paymentMethod}
          </span>
          <span className={'tag-pill status-' + order.paymentStatus.toLowerCase()}>
            Payment: {paymentLabels[order.paymentStatus] ?? order.paymentStatus}
          </span>
          {tracking?.trackingNumber && !cancelled && (
            <span className="tag-pill default">
              Tracking: <span className="mono-inline">{tracking.trackingNumber}</span>
            </span>
          )}
        </div>

        {!cancelled && tracking && (
          <div className="eta-callout" role="status">
            <div className="eta-callout-icon">
              <Truck size={20} />
            </div>
            <div className="eta-callout-copy">
              <strong>
                {tracking.isDelivered
                  ? `Delivered on ${tracking.deliveredLabel}`
                  : `Estimated delivery: ${tracking.etaDateLabel}`}
              </strong>
              <span>
                {tracking.isDelivered
                  ? `Completed via ${tracking.carrier}`
                  : `${tracking.etaWindow} · ${tracking.carrier} to ${tracking.destSummary}`}
              </span>
            </div>
          </div>
        )}

        {pending && (
          <div className="commerce-banner info" role="status">
            <Clock3 size={18} />
            <span>
              {polling
                ? 'Waiting for Stripe confirmation… This page refreshes automatically.'
                : 'This order is awaiting payment confirmation before the reservation expires.'}
            </span>
            <button type="button" className="inline-fix" onClick={() => fetchOrder({ silent: false })}>
              <RotateCw size={14} /> Refresh
            </button>
          </div>
        )}

        {cancelled && (
          <div className="commerce-banner warn" role="alert">
            <AlertTriangle size={18} />
            <span>
              {order.paymentStatus === 'EXPIRED'
                ? 'Your payment hold expired and stock was released.'
                : 'Payment was declined or cancelled. Your stock reservation was released.'}
            </span>
          </div>
        )}

        {resolvedItems.length > 0 && (
          <div className="order-preview-block">
            <div className="order-preview-head">
              <h2><Package size={18} /> Ordered items ({resolvedItems.reduce((sum, i) => sum + i.quantity, 0)})</h2>
            </div>
            <ul className="order-preview-list">
              {resolvedItems.map(item => {
                const attrs = formatAttributes(item.attributes);
                const href = item.slug
                  ? `/products/${encodeURIComponent(item.slug)}?sku=${encodeURIComponent(item.sku)}`
                  : '';
                return (
                  <li key={`${item.variantId}-${item.sku}`} className="order-preview-row">
                    <div className="order-item-thumb">
                      {item.image ? (
                        <ProductImage src={item.image} alt={item.title} loading="eager" />
                      ) : (
                        <Package size={22} aria-hidden="true" />
                      )}
                    </div>
                    <div className="order-preview-info">
                      {href ? (
                        <Link className="order-item-title-link" to={href}>{item.title}</Link>
                      ) : (
                        <strong>{item.title}</strong>
                      )}
                      <small>
                        {attrs || `SKU ${item.sku}`}
                      </small>
                    </div>
                    <div className="order-preview-right">
                      <span className="order-qty-pill">Qty {item.quantity}</span>
                      <strong>{formatMoney(item.unitPriceCents * item.quantity)}</strong>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="order-details-grid">
          <div className="order-panel">
            <h2>Payment summary</h2>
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
          </div>

          {addr && (
            <div className="order-panel">
              <h2><MapPin size={18} /> Shipping address</h2>
              <p><strong>{addr.recipientName}</strong></p>
              <p>{addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}</p>
              <p>{addr.city}, {addr.state} {addr.postalCode}</p>
              <p>{addr.country}</p>
              <p>{addr.phone}</p>
            </div>
          )}
        </div>

        <div className="order-actions">
          {pending && order.paymentMethod === 'DEMO_SIM' && health.demoMode && health.paymentMode === 'DEMO_SIM' && (
            <button type="button" className="action fill-lime" onClick={() => setShowDemoModal(true)}>
              <FlaskConical size={18} /> Complete Demo Payment
            </button>
          )}
          <Link className="action fill-cyan" to={'/orders/' + encodeURIComponent(order.orderNumber)} state={{ order }}>
            <Truck size={18} /> Track this order
          </Link>
          <button type="button" className="btn-secondary" disabled={downloading} onClick={async () => {
            setDownloading(true);
            try {
              await downloadOrderInvoice(order.orderNumber);
              notify('Invoice downloaded.');
            } catch (failure) {
              notify(failure.message || 'Could not download invoice.', 'warning');
            } finally {
              setDownloading(false);
            }
          }}>
            <Download size={16} /> {downloading ? 'Downloading…' : 'Download Invoice PDF'}
          </button>
          {cancelled && (
            <Link className="btn-secondary" to="/cart">
              <ShoppingBag size={16} /> Return to cart
            </Link>
          )}
          <Link className="btn-secondary" to="/catalog">
            Continue shopping <ArrowRight size={16} />
          </Link>
          <Link className="text-action" to="/orders">View all orders</Link>
        </div>
      </section>

      {showDemoModal && (
        <DemoPaymentModal
          session={order}
          onSuccess={handleDemoSuccess}
          onClose={handleDemoClose}
        />
      )}
    </main>
  );
}
