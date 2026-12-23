import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Banknote, Building2, Check, ChevronDown, ChevronRight,
  Heart, MapPin, Minus, Plus, RotateCcw, Share2, ShieldCheck, ShoppingBag,
  Star, Store, Tag, Truck, Zap,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { useCart } from '../CartContext';
import { useDeliveryLocation } from '../LocationContext';
import { apiRequest } from '../auth/api';
import { formatMoney } from '../commerce/format';
import { ProductSkeleton } from '../components/Loading';
import { Spinner, useToast } from '../components/ui';
import { preferred, useCatalogData } from './data';
import { Failure, Price } from './Products';
import { Gallery } from './Gallery';
import { ProductReviewsSection } from './ReviewsPage';

function CollapsibleSection({ title, subtitle, defaultOpen = true, closedOnMobile = false, className = '', children }) {
  const [open, setOpen] = useState(() => {
    if (closedOnMobile && typeof window !== 'undefined' && window.matchMedia?.('(max-width: 700px)').matches) {
      return false;
    }
    return defaultOpen;
  });
  return (
    <section className={`pd-section ${className}`}>
      <button type="button" className="pd-section-toggle" aria-expanded={open} onClick={() => setOpen(v => !v)}>
        <div>
          <h2>{title}</h2>
          {subtitle && <small>{subtitle}</small>}
        </div>
        <span className="collapse-btn" aria-hidden="true">
          <ChevronDown size={17} />
        </span>
      </button>
      {open && <div className="pd-section-body">{children}</div>}
    </section>
  );
}

function Options({ product, variant, select, coloursOnly = false }) {
  const attributes = new Map();
  for (const item of product.variants) {
    for (const [key, value] of Object.entries(item.attributes)) {
      if (!attributes.has(key)) attributes.set(key, new Set());
      attributes.get(key).add(value);
    }
  }
  function matches(key, value) {
    return product.variants.find(item => item.attributes[key] === value &&
      Object.entries(variant.attributes).every(([k, v]) => k === key || item.attributes[k] === v));
  }
  const colors = attributes.get('color');
  const swatches = colors && (
    <fieldset className="finishes">
      <legend>Colour <strong>{variant.attributes.color}</strong></legend>
      {[...colors].map(color => {
        const item = matches('color', color);
        const selected = variant.attributes.color === color;
        const hex = product.variants.find(v => v.attributes.color === color).finishHex;
        return (
          <button key={color} className={hex ? 'swatch' : 'btn-secondary'} disabled={!item}
            onClick={() => select(item)} aria-label={color} title={color} aria-pressed={selected}>
            {hex ? <span style={{ backgroundColor: hex }}>{selected && <Check size={16} />}</span> : color}
          </button>
        );
      })}
    </fieldset>
  );
  if (coloursOnly) return swatches;
  attributes.delete('color');
  const linkedFit = attributes.has('fit') && attributes.has('size') &&
    product.variants.filter(item => item.attributes.color === variant.attributes.color).length === attributes.get('size').size;
  if (linkedFit) attributes.delete('fit');
  return (
    <>
      {swatches}
      {[...attributes].map(([key, values]) => (
        <fieldset className="options" key={key}>
          <legend>{key.replaceAll(/[_-]/g, ' ')}</legend>
          {[...values].map(value => {
            const active = variant.attributes[key] === value;
            const target = linkedFit && key === 'size'
              ? product.variants.find(item => item.attributes.size === value && item.attributes.color === variant.attributes.color)
              : matches(key, value);
            const india = /^EU \d+$/.test(value) ? 'IN ' + (Number(value.slice(3)) - 33) + ' · ' : '';
            return (
              <button type="button" disabled={!target} key={value} aria-pressed={active}
                onClick={() => select(target)}>
                {active && <Check size={15} />}{india}{value}{linkedFit && target && ' · ' + target.attributes.fit}
              </button>
            );
          })}
        </fieldset>
      ))}
    </>
  );
}

function PurchaseControls({ product, variant }) {
  const { items, addItem, mutating, loading } = useCart();
  const notify = useToast();
  const [qty, setQty] = useState(1);
  const [action, setAction] = useState('');
  const submitting = useRef(false);
  const busy = !!action || loading;
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);

  const inCart = items.find(item => item.variantId === variant._id)?.quantity ?? 0;
  const remaining = Math.max(0, variant.availableQty - inCart);
  const outOfStock = variant.availableQty <= 0;
  const maxed = !outOfStock && remaining === 0;
  const effectiveQty = Math.max(1, Math.min(qty, Math.max(1, remaining)));

  const navigate = useNavigate();
  const { user } = useAuth();
  async function handleAdd(checkout = false) {
    if (submitting.current || busy || mutating || outOfStock || maxed) return;
    submitting.current = true;
    setAction(checkout ? 'buy' : 'add');
    setError('');
    try {
      await addItem(product, variant, effectiveQty);
      if (checkout) {
        navigate(user ? '/checkout' : '/login', { state: { from: '/checkout' } });
        return;
      }
      setAdded(true);
      setQty(1);
      notify(`Added ${effectiveQty} × ${product.title} to cart.`);
    } catch (failure) {
      setError(failure.message || 'Could not add item to cart.');
    } finally {
      submitting.current = false;
      setAction('');
    }
  }

  function handleBuyNow() {
    if (outOfStock || busy || mutating) return;
    if (maxed) {
      navigate(user ? '/checkout' : '/login', { state: { from: '/checkout' } });
      return;
    }
    handleAdd(true);
  }

  return (
    <div className="purchase-box">
      <div className="purchase-row">
        <div className="qty-stepper" aria-label="Quantity selector">
          <button type="button" aria-label="Decrease quantity"
            disabled={outOfStock || maxed || effectiveQty <= 1 || busy}
            onClick={() => setQty(q => Math.max(1, Math.min(q, remaining) - 1))}>
            <Minus size={16} />
          </button>
          <span aria-live="polite">{outOfStock || maxed ? 0 : effectiveQty}</span>
          <button type="button" aria-label="Increase quantity"
            disabled={outOfStock || maxed || effectiveQty >= remaining || busy}
            onClick={() => setQty(q => Math.min(remaining, Math.max(1, q) + 1))}>
            <Plus size={16} />
          </button>
        </div>
        <span className="pd-inline-cart-note">
          {inCart > 0 ? (
            <>
              <span>{inCart} in cart</span>
              {' · '}
              <Link className="text-action" to="/cart">View cart</Link>
            </>
          ) : (
            <span>SKU {variant.sku}</span>
          )}
        </span>
        <button type="button" className="action fill-cyan primary-buy-now"
          disabled={outOfStock || busy || mutating} aria-busy={action === 'buy'}
          title="Add this selection and check out immediately"
          onClick={handleBuyNow}>
          {action === 'buy' ? <Spinner /> : <Zap size={18} />}
          {outOfStock ? 'Out of stock' : action === 'buy' ? 'Buying…' : 'Buy now'}
        </button>
        <button type="button" className="btn-secondary secondary-add-cart"
          disabled={outOfStock || maxed || busy || mutating} aria-busy={action === 'add'}
          onClick={() => handleAdd(false)}>
          {action === 'add' ? <Spinner /> : <ShoppingBag size={17} />}
          {outOfStock ? 'Out of stock' : maxed ? 'Max in cart' : action === 'add' ? 'Adding…' : 'Add to Cart'}
        </button>
      </div>
      {inCart > 0 && (
        <div className="cart-hint pd-cart-hint-desktop">
          <span>{inCart} in cart{maxed ? ` (all ${variant.availableQty} available selected)` : ''}.</span>
          <Link className="text-action" to="/cart">View Cart <ArrowRight size={15} /></Link>
        </div>
      )}
      {!inCart && added && (
        <div className="cart-hint pd-cart-hint-desktop">
          <Link className="text-action" to="/cart">View Cart <ArrowRight size={15} /></Link>
        </div>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}

      <div className="pd-mobile-sticky-bar" role="region" aria-label="Purchase actions">
        {outOfStock ? (
          <button type="button" className="btn-secondary pd-sticky-cart" disabled>
            Out of Stock
          </button>
        ) : maxed || (inCart > 0 && added) ? (
          <Link className="btn-secondary pd-sticky-cart" to="/cart">
            <ShoppingBag size={17} /> Go to Cart ({inCart})
          </Link>
        ) : (
          <button type="button" className="btn-secondary pd-sticky-cart"
            disabled={busy || mutating} aria-busy={action === 'add'}
            onClick={() => handleAdd(false)}>
            {action === 'add' ? <Spinner /> : <ShoppingBag size={17} />}
            {action === 'add' ? 'Adding…' : inCart > 0 ? `Add (${inCart} in cart)` : 'Add to Cart'}
          </button>
        )}
        <button type="button" className="action fill-cyan pd-sticky-buy"
          disabled={outOfStock || busy || mutating} aria-busy={action === 'buy'}
          onClick={handleBuyNow}>
          {action === 'buy' ? <Spinner /> : <Zap size={17} />}
          {outOfStock ? 'Out of Stock' : action === 'buy' ? 'Buying…' : 'Buy Now'}
        </button>
      </div>
    </div>
  );
}

function useProductWishlist(productId) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const notify = useToast();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) {
      setSaved(false);
      return;
    }
    let active = true;
    apiRequest('wishlist')
      .then(data => {
        if (active) setSaved((data.productIds ?? []).includes(String(productId)));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [user, productId]);

  async function toggle() {
    if (!user) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      if (saved) {
        await apiRequest('wishlist/' + encodeURIComponent(productId), { method: 'DELETE' });
        setSaved(false);
        notify('Removed from wishlist.');
      } else {
        await apiRequest('wishlist', { method: 'POST', body: { productId } });
        setSaved(true);
        notify('Saved to wishlist.');
      }
    } catch (failure) {
      notify(failure.message || 'Could not update wishlist.', 'warning');
    } finally {
      setBusy(false);
    }
  }

  return { saved, busy, toggle };
}

function WishlistIconButton({ wishlist, className = 'pd-icon-btn' }) {
  const { saved, busy, toggle } = wishlist;
  return (
    <button type="button" className={className + (saved ? ' saved' : '')}
      disabled={busy} onClick={toggle} aria-pressed={saved}
      aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
      title={saved ? 'Saved in wishlist' : 'Save to wishlist'}>
      <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}

function ShareIconButton({ title, className = 'pd-icon-btn' }) {
  const notify = useToast();
  const [copied, setCopied] = useState(false);

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title, url: window.location.href });
        return;
      }
    } catch {
      // Fallback to clipboard copy below.
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      notify('Product link copied.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('Copy link from your browser address bar.', 'warning');
    }
  }

  return (
    <button type="button" className={className} onClick={share}
      aria-label="Share product link" title="Share product link">
      {copied ? <Check size={18} /> : <Share2 size={18} />}
    </button>
  );
}

function OffersStrip({ offers }) {
  const notify = useToast();
  const track = useRef(null);
  if (!offers?.length) return null;

  async function copyCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      notify(`Coupon ${code} copied — apply at checkout.`);
    } catch {
      notify(`Use code ${code} at checkout.`);
    }
  }

  return (
    <CollapsibleSection title="Additional benefits on this purchase" defaultOpen className="pd-offers-box">
      <div className="pd-scroll-row">
        <div className="pd-scroll-track" ref={track}>
          {offers.map(offer => {
            const headline = offer.type === 'PERCENT'
              ? `${offer.code} · ${offer.percent}% off`
              : `${offer.code} · ${formatMoney(offer.valueCents)} off`;
            const sub = offer.minSubtotalCents > 0
              ? `Min ${formatMoney(offer.minSubtotalCents)}`
              : offer.maxDiscountCents
                ? `Up to ${formatMoney(offer.maxDiscountCents)}`
                : 'Copy code';
            return (
              <button key={offer.code} type="button" className="pd-offer-pill" onClick={() => copyCode(offer.code)}>
                <span className="pd-offer-tag"><Tag size={14} /></span>
                <span className="pd-offer-copy">
                  <strong>{headline}</strong>
                  <small>{sub}</small>
                </span>
                <ChevronRight size={15} />
              </button>
            );
          })}
        </div>
        <button type="button" className="round pd-scroll-next" aria-label="Scroll offers"
          onClick={() => track.current?.scrollBy({ left: 220, behavior: 'smooth' })}>
          <ChevronRight size={16} />
        </button>
      </div>
    </CollapsibleSection>
  );
}

function DeliveryBox({ slug, deliveryEstimateDays = 4 }) {
  const { user } = useAuth();
  const { location, addresses, applyPostalCode, selectSavedAddress } = useDeliveryLocation();
  const notify = useToast();

  const [pinInput, setPinInput] = useState(location?.postalCode ?? '');
  const [editingPin, setEditingPin] = useState(!user || !location?.addressId);
  const [estimate, setEstimate] = useState(null);
  const [checking, setChecking] = useState(false);
  const [pinError, setPinError] = useState('');

  const fetchEstimate = async (postalCode, { silent = true } = {}) => {
    const cleaned = String(postalCode || '').trim();
    if (!cleaned) {
      setEstimate(null);
      return;
    }
    setChecking(true);
    setPinError('');
    try {
      const qs = new URLSearchParams({ postalCode: cleaned });
      const data = await apiRequest(`products/${encodeURIComponent(slug)}/delivery?${qs.toString()}`);
      setEstimate(data.estimate);
      if (!silent) {
        notify(data.estimate.deliverable
          ? `Delivery to ${data.estimate.city ? data.estimate.city + ' ' : ''}${data.estimate.postalCode}: ${data.estimate.deliveryDateLabel}`
          : data.estimate.reason);
      }
    } catch (failure) {
      setPinError(failure.message || 'Enter a valid 4–12 character PIN / postal code.');
      if (!silent) notify(failure.message || 'Invalid PIN / postal code.', 'warning');
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (location?.postalCode) {
      setPinInput(location.postalCode);
      setEditingPin(!user || !location.addressId);
      fetchEstimate(location.postalCode, { silent: true });
    } else {
      setEstimate(null);
      setEditingPin(true);
    }
  }, [location?.postalCode, location?.addressId, user, slug]);

  const activeAddress = addresses.find(a => a._id === location?.addressId)
    ?? addresses.find(a => a.postalCode === location?.postalCode);
  const fallbackEtaDate = new Date(Date.now() + deliveryEstimateDays * 86_400_000);
  const fallbackEta = new Intl.DateTimeFormat('en-US', {
    weekday: 'long', day: 'numeric', month: 'short',
  }).format(fallbackEtaDate);

  async function submitPin(event) {
    event.preventDefault();
    const cleaned = pinInput.trim();
    if (!cleaned) return;
    setChecking(true);
    setPinError('');
    try {
      await applyPostalCode(cleaned, { closeAfter: false, silent: true });
      await fetchEstimate(cleaned, { silent: false });
      if (user) setEditingPin(false);
    } catch (failure) {
      setPinError(failure.message || 'Enter a valid 4–12 character PIN / postal code.');
      setChecking(false);
    }
  }

  return (
    <CollapsibleSection title="Delivery details" defaultOpen className="pd-delivery-box">
      <div className="pd-delivery-card">
        <div className="pd-delivery-row">
          {activeAddress && !editingPin ? <Building2 size={18} /> : <MapPin size={18} />}
          <div className="pd-delivery-text">
            {!user || editingPin || !activeAddress ? (
              <form className="pd-pin-form" onSubmit={submitPin}>
                <input value={pinInput} maxLength={12} placeholder="Enter your PIN code (e.g. 752101)"
                  aria-label="Postal or PIN code"
                  onChange={e => { setPinInput(e.target.value); setPinError(''); }} />
                <button type="submit" className="btn-secondary" disabled={checking}>
                  {checking ? 'Checking…' : 'Check'}
                </button>
                {user && activeAddress && (
                  <button type="button" className="text-action" onClick={() => {
                    setEditingPin(false);
                    setPinError('');
                    selectSavedAddress(activeAddress, { closeAfter: false, silent: true });
                  }}>
                    Use saved
                  </button>
                )}
              </form>
            ) : (
              <div className="pd-addr-line">
                {activeAddress.label && <span className="pd-addr-tag">{activeAddress.label.toUpperCase()}</span>}
                <strong>
                  {activeAddress.line1}, {activeAddress.city}, {activeAddress.state} {activeAddress.postalCode}
                </strong>
                <button type="button" className="text-action" onClick={() => setEditingPin(true)}>Check another PIN</button>
              </div>
            )}
            {estimate?.deliverable && (!user || editingPin || !activeAddress) && (
              <div className="pd-addr-line">
                <span className="pd-addr-tag">
                  {estimate.city && estimate.city !== estimate.postalCode
                    ? `${estimate.city} · ${estimate.postalCode}`
                    : `PIN ${estimate.postalCode}`}
                </span>
                {estimate.zone && <span className="tag-pill">{estimate.zone}</span>}
              </div>
            )}
            {pinError && <span className="field-error" role="alert">{pinError}</span>}
          </div>
          {addresses.length > 1 ? (
            <select className="pd-addr-select" aria-label="Select delivery address"
              value={activeAddress?._id ?? ''}
              onChange={e => {
                const chosen = addresses.find(a => a._id === e.target.value);
                if (chosen) selectSavedAddress(chosen, { closeAfter: false, silent: false });
              }}>
              {addresses.map(a => (
                <option key={a._id} value={a._id}>
                  {(a.label || a.recipientName)} ({a.postalCode})
                </option>
              ))}
            </select>
          ) : user ? (
            <Link className="pd-row-arrow" to="/account" aria-label="Manage addresses"><ChevronRight size={16} /></Link>
          ) : null}
        </div>

        <div className="pd-delivery-row">
          <Truck size={18} />
          <div className="pd-delivery-text">
            {checking ? (
              <span>Calculating delivery date &amp; time…</span>
            ) : estimate ? (
              estimate.deliverable ? (
                <>
                  <span>
                    Delivery by <strong>{estimate.deliveryDateLabel}</strong> · <strong>{estimate.deliveryTimeWindow}</strong>
                  </span>
                  <small>
                    {estimate.dispatchCutoffLabel} · {estimate.shippingCents === 0 ? 'Free delivery' : `Shipping ${formatMoney(estimate.shippingCents)}`}
                  </small>
                </>
              ) : (
                <span className="field-error">{estimate.reason}</span>
              )
            ) : (
              <>
                <span>Estimated delivery by <strong>{fallbackEta}</strong> · <strong>10:00 AM – 8:00 PM</strong></span>
                <small>Enter your PIN code above for exact delivery date &amp; time slot</small>
              </>
            )}
          </div>
        </div>

        <div className="pd-delivery-row">
          <Store size={18} />
          <div className="pd-delivery-text">
            <span>Fulfilled by <strong>Vento Official</strong></span>
            <small>Single-brand official dispatch · Quality checked</small>
          </div>
        </div>
      </div>
    </CollapsibleSection>
  );
}

function ServiceTrustStrip({ badges = [] }) {
  if (!badges.length) return null;

  function iconFor(label) {
    const low = label.toLowerCase();
    if (low.includes('replace') || low.includes('exchange') || low.includes('return')) return RotateCcw;
    if (low.includes('cash') || low.includes('cod') || low.includes('pay')) return Banknote;
    return ShieldCheck;
  }

  return (
    <div
      className="pd-trust-grid"
      data-many={badges.length >= 4 ? 'true' : undefined}
      style={{ '--badge-cols': Math.min(3, badges.length) }}
      aria-label="Service guarantees">
      {badges.map(badge => {
        const Icon = iconFor(badge);
        return (
          <div key={badge} className="pd-trust-tile">
            <span className="pd-trust-icon" aria-hidden="true"><Icon size={16} /></span>
            <span className="pd-trust-label">{badge}</span>
          </div>
        );
      })}
    </div>
  );
}

function ProductHighlights({ product, variant }) {
  const baseHighlights = product.highlights?.length
    ? product.highlights
    : [
      { label: 'Brand', value: product.brand || 'Vento' },
      { label: 'Model Name', value: product.title },
    ];

  const dynamicEntries = Object.entries(variant.attributes ?? {}).map(([k, v]) => ({
    label: 'Selected ' + k[0].toUpperCase() + k.slice(1).replaceAll(/[_-]/g, ' '),
    value: String(v),
  }));

  const merged = [...baseHighlights];
  for (const entry of dynamicEntries) {
    if (!merged.some(h => h.label.toLowerCase() === entry.label.toLowerCase())) {
      merged.push(entry);
    }
  }

  return (
    <CollapsibleSection key={`highlights-${product.slug}`} title="Product highlights" defaultOpen closedOnMobile>
      <dl className="pd-highlights-grid">
        {merged.map(row => (
          <div key={row.label} className="pd-highlight-cell">
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
    </CollapsibleSection>
  );
}

function AllDetailsSection({ product }) {
  const features = product.details?.features ?? [];
  const fullDesc = product.details?.fullDescription || product.description;
  const careWarranty = product.details?.careWarranty;

  return (
    <CollapsibleSection key={`details-${product.slug}`} title="All details" subtitle="Features, description and more" defaultOpen closedOnMobile>
      <div className="pd-all-details">
        {features.length > 0 && (
          <div>
            <h3>Key features</h3>
            <ul className="pd-feature-list">
              {features.map((feat, idx) => <li key={idx}>{feat}</li>)}
            </ul>
          </div>
        )}
        <div>
          <h3>Product description</h3>
          <p>{fullDesc}</p>
        </div>
        {careWarranty && (
          <div className="pd-warranty-note">
            <h3>Warranty &amp; care</h3>
            <p>{careWarranty}</p>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
}

function ProductView({ product, offers, ratingSummary }) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const wishlist = useProductWishlist(product._id);
  const variant = product.variants?.find(item => item.sku === params.get('sku')) ?? preferred(product.variants ?? []);
  if (!variant) return <p role="status">No variants are available for this product.</p>;

  const select = item => setParams({ sku: item.sku }, { replace: true, state });
  const stock = variant.availableQty <= 0 ? 'Out of stock'
    : variant.stockStatus === 'LOW_STOCK' ? 'Only ' + variant.availableQty + ' left'
    : variant.availableQty + ' in stock';

  const hasDiscount = variant.compareAtCents > variant.priceCents;
  const discountPct = hasDiscount
    ? Math.round(((variant.compareAtCents - variant.priceCents) / variant.compareAtCents) * 100)
    : 0;
  const avg = ratingSummary?.ratingAvg ?? product.ratingAvg ?? 0;
  const count = ratingSummary?.ratingCount ?? product.ratingCount ?? 0;

  const mobileCornerActions = (
    <>
      <WishlistIconButton wishlist={wishlist} className="gallery-mobile-icon-btn" />
      <ShareIconButton title={product.title} className="gallery-mobile-icon-btn" />
    </>
  );

  return (
    <>
      <div className="product-layout">
        <Gallery title={product.title} slug={product.slug} variant={variant}
          backTo={state?.back ?? '/catalog'} mobileTopActions={mobileCornerActions}>
          <Options product={product} variant={variant} select={select} coloursOnly />
        </Gallery>

        <section className="product-info" aria-label="Product options and details">
          <div className="pd-header-block">
            <div className="pd-brand-rating-row">
              <div className="eyebrow">{product.brand}</div>
              <a href="#reviews" className="pd-rating-pill pd-rating-mobile"
                aria-label={`${avg.toFixed(1)} rating from ${count} verified buyers`}>
                <strong>{count > 0 ? avg.toFixed(1) : 'New'}</strong>
                <Star size={13} fill="currentColor" />
                {count > 0 && <span className="pd-rating-count">| {count}</span>}
              </a>
            </div>
            <h1>{product.title}</h1>
            <div className="pd-meta-actions-row">
              <a href="#reviews" className="pd-rating-pill"
                aria-label={`${avg.toFixed(1)} rating from ${count} verified buyers`}>
                <strong>{count > 0 ? avg.toFixed(1) : 'New'}</strong>
                <Star size={14} fill="currentColor" />
                {count > 0 && <span className="pd-rating-count">| {count}</span>}
              </a>

              <div className="pd-quick-icons">
                <ShareIconButton title={product.title} />
                <WishlistIconButton wishlist={wishlist} />
              </div>
            </div>
          </div>

          <div className="pd-price-block" aria-live="polite">
            {product.dealBadge && (
              <span className="pd-deal-badge pd-deal-desktop">{product.dealBadge}</span>
            )}
            <div className="pd-price-row">
              {discountPct > 0 && (
                <span className="pd-discount-pct">-{discountPct}%</span>
              )}
              <Price variant={variant} compact />
              <span className={'stock-badge pd-stock-inline ' + variant.stockStatus}>{stock}</span>
              {product.dealBadge && (
                <span className="pd-deal-badge pd-deal-mobile">{product.dealBadge}</span>
              )}
            </div>
            <div className="stock-line">
              <span className={'stock-badge ' + variant.stockStatus}>{stock}</span>
              <span>SKU {variant.sku}</span>
            </div>
          </div>

          <Options product={product} variant={variant} select={select} />
          <PurchaseControls key={variant._id} product={product} variant={variant} />

          <OffersStrip offers={offers} />
          <DeliveryBox slug={product.slug} deliveryEstimateDays={product.deliveryEstimateDays ?? 4} />
          <ServiceTrustStrip badges={product.serviceBadges} />
          <ProductHighlights product={product} variant={variant} />
          <AllDetailsSection product={product} />
        </section>
      </div>

      <ProductReviewsSection product={product} initialBreakdown={ratingSummary?.breakdown} />
    </>
  );
}

export function ProductDetail() {
  const { slug } = useParams();
  const { state } = useLocation();
  const { data, error, retry } = useCatalogData('products/' + encodeURIComponent(slug));
  return (
    <main className="wrap product-detail">
      <Link className="back-link" to={state?.back ?? '/catalog'}><ArrowLeft size={18} /> Back to catalog</Link>
      {error?.status === 404 || error?.status === 400 ? <h1>Product unavailable</h1>
        : error ? <Failure error={error} retry={retry} />
          : data ? (
            <ProductView
              key={data.product._id}
              product={data.product}
              offers={data.offers}
              ratingSummary={data.ratingSummary}
            />
          ) : (
            <ProductSkeleton />
          )}
    </main>
  );
}
