import { CartSkeleton } from '../components/Loading';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Check, CreditCard,
  Plus, ShieldCheck, Trash2, X,
} from 'lucide-react';
import { useCart } from '../CartContext';
import { apiRequest } from '../auth/api';
import { StatusIcon, Skeleton, Spinner, useToast } from '../components/ui';
import { DemoPaymentModal } from './DemoPaymentModal';
import { formatAttributes, formatMoney } from './format';

const initialAddress = {
  label: '',
  recipientName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'IN',
  isDefault: false,
};

function makeIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'vnt-chk-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
}

function saveOrderCache(order) {
  try {
    sessionStorage.setItem('vento_order_' + order.orderNumber, JSON.stringify(order));
  } catch {
    // Ignore storage quota errors.
  }
}

export function Checkout({ health }) {
  const { items, subtotalCents, totalCount, loading: cartLoading, refreshCart } = useCart();
  const navigate = useNavigate();
  const notify = useToast();

  const [addresses, setAddresses] = useState([]);
  const [addrLoading, setAddrLoading] = useState(true);
  const [addrError, setAddrError] = useState('');
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState(initialAddress);
  const [formError, setFormError] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);
  const [deletingAddressId, setDeletingAddressId] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [couponQuote, setCouponQuote] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const availableMethods = useMemo(() => {
    const list = [];
    if (health.paymentMode === 'STRIPE') {
      list.push({
        id: 'STRIPE',
        title: 'Stripe Sandbox',
        description: 'Pay via hosted Stripe Checkout in sandbox test mode.',
        icon: 'card',
      });
    } else if (health.demoMode && health.paymentMode === 'DEMO_SIM') {
      list.push({
        id: 'DEMO_SIM',
        title: 'Demo Payment Simulator',
        description: 'Simulate Success, Decline, or Pending without API keys.',
        icon: 'flask',
      });
    }
    list.push({
      id: 'COD',
      title: 'Cash on Delivery',
      description: 'Pay when your order is delivered.',
      icon: 'wallet',
    });
    return list;
  }, [health.paymentMode, health.demoMode]);

  const [paymentMethod, setPaymentMethod] = useState(() => availableMethods[0]?.id ?? 'COD');
  useEffect(() => {
    if (!availableMethods.some(m => m.id === paymentMethod)) {
      setPaymentMethod(availableMethods[0]?.id ?? 'COD');
    }
  }, [availableMethods, paymentMethod]);

  const placing = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [demoSession, setDemoSession] = useState(null);

  const attemptRef = useRef({ signature: '', key: makeIdempotencyKey() });

  const loadAddresses = useCallback(async () => {
    setAddrLoading(true);
    setAddrError('');
    try {
      const data = await apiRequest('addresses');
      const list = data.addresses ?? [];
      setAddresses(list);
      if (list.length === 0) {
        setShowAddForm(true);
        setSelectedAddressId('');
      } else {
        setSelectedAddressId(prev => {
          if (prev && list.some(a => a._id === prev)) return prev;
          return (list.find(a => a.isDefault) ?? list[0])._id;
        });
      }
    } catch (failure) {
      setAddrError(failure.message || 'Could not load saved addresses.');
    } finally {
      setAddrLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  const hasCartIssues = items.some(
    item => item.unavailable || item.availableQty <= 0 || item.quantity > item.availableQty,
  );

  async function handleSaveAddress(event) {
    event.preventDefault();
    if (savingAddress) return;
    setFormError('');

    const trimmed = {
      ...(form.label.trim() && { label: form.label.trim() }),
      recipientName: form.recipientName.trim(),
      phone: form.phone.trim(),
      line1: form.line1.trim(),
      ...(form.line2.trim() && { line2: form.line2.trim() }),
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: form.postalCode.trim(),
      country: form.country.trim(),
      isDefault: Boolean(form.isDefault || addresses.length === 0),
    };

    if (!trimmed.recipientName || !trimmed.line1 || !trimmed.city || !trimmed.state
      || !trimmed.postalCode || !trimmed.country) {
      setFormError('Fill in all required shipping address fields.');
      return;
    }
    if (!/^[+\d ()-]{5,30}$/.test(trimmed.phone) || !/\d/.test(trimmed.phone)) {
      setFormError('Enter a valid phone number (5–30 digits/characters).');
      return;
    }

    setSavingAddress(true);
    try {
      const { address } = await apiRequest('addresses', { method: 'POST', body: trimmed });
      setAddresses(prev => {
        const updated = address.isDefault ? prev.map(a => ({ ...a, isDefault: false })) : prev;
        return [address, ...updated];
      });
      setSelectedAddressId(address._id);
      setForm(initialAddress);
      setShowAddForm(false);
      notify('Shipping address saved.');
    } catch (failure) {
      setFormError(failure.message || 'Could not save address.');
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleDeleteAddress(id) {
    if (deletingAddressId) return;
    setDeletingAddressId(id);
    try {
      await apiRequest('addresses/' + id, { method: 'DELETE' });
      setAddresses(prev => {
        const remaining = prev.filter(a => a._id !== id);
        if (selectedAddressId === id) {
          setSelectedAddressId((remaining.find(a => a.isDefault) ?? remaining[0])?._id ?? '');
        }
        if (remaining.length === 0) setShowAddForm(true);
        return remaining;
      });
      notify('Address removed.');
    } catch (failure) {
      notify(failure.message || 'Could not remove address.', 'warning');
    } finally {
      setDeletingAddressId('');
    }
  }

  async function handleApplyCoupon(event) {
    event.preventDefault();
    if (applyingCoupon) return;
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponError('Enter a coupon code.');
      return;
    }
    if (!/^[A-Z0-9_-]{1,64}$/.test(code)) {
      setCouponError('Use letters, numbers, hyphens, or underscores only.');
      return;
    }
    setApplyingCoupon(true);
    setCouponError('');
    try {
      const quote = await apiRequest('coupons/validate', { method: 'POST', body: { code } });
      setCouponQuote(quote);
      setCouponInput(quote.couponCode ?? code);
      notify(`Coupon ${quote.couponCode ?? code} applied.`);
    } catch (failure) {
      setCouponError(failure.message || 'Coupon is not valid for this cart.');
    } finally {
      setApplyingCoupon(false);
    }
  }

  function removeCoupon() {
    setCouponQuote(null);
    setCouponInput('');
    setCouponError('');
  }

  function resolveIdempotencyKey(payload) {
    const signature = JSON.stringify(payload);
    if (attemptRef.current.signature !== signature) {
      attemptRef.current = { signature, key: makeIdempotencyKey() };
    }
    return attemptRef.current.key;
  }

  function resetAttemptKey() {
    attemptRef.current = { signature: '', key: makeIdempotencyKey() };
  }

  async function handlePlaceOrder() {
    if (placing.current || cartLoading || !items.length || hasCartIssues) return;
    if (!selectedAddressId) {
      setCheckoutError('Select or add a shipping address before placing your order.');
      return;
    }

    const payload = {
      addressId: selectedAddressId,
      paymentMethod,
      ...(couponQuote?.couponCode && { couponCode: couponQuote.couponCode }),
    };
    const key = resolveIdempotencyKey(payload);
    const chosenAddress = addresses.find(a => a._id === selectedAddressId);

    placing.current = true;
    setSubmitting(true);
    setCheckoutError('');
    try {
      const result = await apiRequest('checkout/session', {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
        body: payload,
      });

      const snapshotItems = items.map(item => ({
        productId: item.productId,
        variantId: item.variantId,
        slug: item.slug,
        image: item.image,
        title: item.title,
        sku: item.sku,
        attributes: item.attributes ?? {},
        unitPriceCents: item.unitPriceCents,
        quantity: item.quantity,
      }));

      const byVariant = new Map(snapshotItems.map(item => [item.variantId, item]));
      const enriched = {
        ...result,
        items: result.items?.length ? result.items.map(item => {
          const snapshot = byVariant.get(item.variantId);
          return { ...item, image: item.image || snapshot?.image, slug: item.slug || snapshot?.slug };
        }) : snapshotItems,
        createdAt: result.createdAt || new Date().toISOString(),
        updatedAt: result.updatedAt || new Date().toISOString(),
        ...(couponQuote?.couponCode && { couponCode: couponQuote.couponCode }),
        ...(chosenAddress && { shippingAddressSnapshot: chosenAddress }),
      };

      if (result.orderStatus === 'CONFIRMED') {
        saveOrderCache(enriched);
        await refreshCart().catch(() => {});
        navigate('/orders/' + encodeURIComponent(result.orderNumber) + '/success', {
          replace: true,
          state: { order: enriched },
        });
        return;
      }

      if (result.paymentMethod === 'STRIPE' && result.url) {
        saveOrderCache(enriched);
        try {
          sessionStorage.setItem('vento_stripe_pending_' + result.orderNumber, '1');
        } catch {
          // Ignore storage quota errors.
        }
        window.location.assign(result.url);
        return;
      }

      if (result.paymentMethod === 'DEMO_SIM' && result.orderStatus === 'PENDING_PAYMENT') {
        saveOrderCache(enriched);
        setDemoSession(enriched);
        return;
      }

      saveOrderCache(enriched);
      navigate('/orders/' + encodeURIComponent(result.orderNumber), {
        replace: true,
        state: { order: enriched },
      });
    } catch (failure) {
      if (failure.code === 'KEY_REUSED' || failure.status === 409) {
        resetAttemptKey();
      }
      setCheckoutError(failure.message || 'Could not initiate checkout. Please try again.');
    } finally {
      placing.current = false;
      setSubmitting(false);
    }
  }

  async function handleDemoSuccess(result) {
    const chosenAddress = addresses.find(a => a._id === selectedAddressId);
    const enriched = {
      ...demoSession,
      ...result,
      ...(chosenAddress && { shippingAddressSnapshot: chosenAddress }),
    };
    saveOrderCache(enriched);
    setDemoSession(null);
    await refreshCart().catch(() => {});
    navigate('/orders/' + encodeURIComponent(result.orderNumber) + '/success', {
      replace: true,
      state: { order: enriched },
    });
  }

  function handleDemoClose(status) {
    setDemoSession(null);
    if (status === 'DECLINED' || status === 'EXPIRED') {
      resetAttemptKey();
    } else {
      resetAttemptKey();
      notify('Pending reservation kept until it expires.');
    }
  }

  function handleViewDemoOrder(latest) {
    const chosenAddress = addresses.find(a => a._id === selectedAddressId);
    const enriched = {
      ...demoSession,
      ...latest,
      ...(chosenAddress && { shippingAddressSnapshot: chosenAddress }),
    };
    saveOrderCache(enriched);
    setDemoSession(null);
    navigate('/orders/' + encodeURIComponent(enriched.orderNumber), {
      state: { order: enriched },
    });
  }

  if (cartLoading) {
    return (
      <main className="wrap commerce-page">
        <div className="commerce-heading">
          <div className="eyebrow">Checkout</div>
          <h1>Checkout<span>.</span></h1>
        </div>
        <CartSkeleton checkout />
      </main>
    );
  }

  if (!items.length) {
    return (
      <main className="wrap commerce-page">
        <div className="commerce-heading">
          <div className="eyebrow">Checkout</div>
          <h1>Checkout<span>.</span></h1>
        </div>
        <div className="commerce-empty">
          <h2>Your cart is empty</h2>
          <p>Add products to your cart before checking out.</p>
          <Link className="action fill-cyan" to="/catalog">Browse catalog <ArrowRight size={18} /></Link>
        </div>
      </main>
    );
  }

  if (hasCartIssues) {
    return (
      <main className="wrap commerce-page">
        <div className="commerce-heading">
          <div className="eyebrow">Checkout</div>
          <h1>Checkout<span>.</span></h1>
        </div>
        <div className="commerce-empty" role="alert">
          <AlertTriangle size={28} />
          <h2>Cart needs attention</h2>
          <p>Some items in your cart are unavailable or exceed available stock.</p>
          <Link className="action" to="/cart"><ArrowLeft size={18} /> Return to cart</Link>
        </div>
      </main>
    );
  }

  const displaySubtotal = couponQuote ? couponQuote.subtotalCents : subtotalCents;
  const displayDiscount = couponQuote ? couponQuote.discountCents : 0;
  const displayShipping = couponQuote ? couponQuote.shippingCents : 0;
  const displayTax = couponQuote ? couponQuote.taxCents : 0;
  const displayTotal = couponQuote ? couponQuote.totalCents : subtotalCents;

  return (
    <main className="wrap commerce-page">
      <div className="commerce-heading">
        <div>
          <div className="eyebrow">Secure checkout</div>
          <h1>Checkout<span>.</span></h1>
        </div>
        <Link className="back-link" to="/cart"><ArrowLeft size={16} /> Back to cart</Link>
      </div>

      {health.status === 'offline' && (
        <div className="commerce-banner warn" role="alert">
          <AlertTriangle size={18} />
          <span>The store backend appears offline. Checkout requests may fail until connection resumes.</span>
        </div>
      )}

      <div className="commerce-layout">
        <div className="checkout-steps">
          <section className="checkout-card" aria-labelledby="shipping-heading">
            <div className="card-header">
              <h2 id="shipping-heading"><StatusIcon name="pin" size={32} /> Shipping address</h2>
              {addresses.length > 0 && (
                <button type="button" className="text-action"
                  onClick={() => { setShowAddForm(v => !v); setFormError(''); }}>
                  {showAddForm ? <><X size={16} /> Cancel</> : <><Plus size={16} /> Add new address</>}
                </button>
              )}
            </div>

            {addrLoading ? (
              <Skeleton height="7rem" />
            ) : addrError ? (
              <div className="commerce-banner warn" role="alert">
                <AlertTriangle size={17} />
                <span>{addrError}</span>
                <button type="button" className="inline-fix" onClick={loadAddresses}>Retry</button>
              </div>
            ) : (
              <>
                {addresses.length > 0 && (
                  <div className="address-grid" role="radiogroup" aria-label="Saved shipping addresses">
                    {addresses.map(addr => {
                      const active = addr._id === selectedAddressId;
                      return (
                        <div key={addr._id} className={'address-option' + (active ? ' selected' : '')}>
                          <label className="address-radio">
                            <input type="radio" name="shippingAddress" value={addr._id}
                              checked={active} onChange={() => setSelectedAddressId(addr._id)} />
                            <div className="address-body">
                              <div className="address-top">
                                <strong>{addr.recipientName}</strong>
                                {addr.label && <span className="tag-pill">{addr.label}</span>}
                                {addr.isDefault && <span className="tag-pill default">Default</span>}
                              </div>
                              <p>{addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}</p>
                              <p>{addr.city}, {addr.state} {addr.postalCode}, {addr.country}</p>
                              <p className="address-phone">{addr.phone}</p>
                            </div>
                          </label>
                          <button type="button" className="address-delete"
                            aria-label={`Delete address for ${addr.recipientName}`}
                            disabled={deletingAddressId === addr._id}
                            onClick={() => handleDeleteAddress(addr._id)}>
                            <Trash2 size={15} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {showAddForm && (
                  <form className="address-form" onSubmit={handleSaveAddress}>
                    <h3>New shipping address</h3>
                    <div className="form-grid">
                      <label>
                        Label (optional)
                        <input value={form.label} maxLength={120} placeholder="Home, Office…"
                          onChange={e => setForm(f => ({ ...f, label: e.target.value }))} />
                      </label>
                      <label>
                        Recipient name *
                        <input required value={form.recipientName} maxLength={120} placeholder="Full name"
                          onChange={e => setForm(f => ({ ...f, recipientName: e.target.value }))} />
                      </label>
                      <label>
                        Phone *
                        <input required value={form.phone} maxLength={30} placeholder="+91 XXXXX XXXXX"
                          onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
                      </label>
                      <label>
                        Address line 1 *
                        <input required value={form.line1} maxLength={120} placeholder="Street address"
                          onChange={e => setForm(f => ({ ...f, line1: e.target.value }))} />
                      </label>
                      <label>
                        Address line 2 (optional)
                        <input value={form.line2} maxLength={120} placeholder="Apt, suite, floor"
                          onChange={e => setForm(f => ({ ...f, line2: e.target.value }))} />
                      </label>
                      <label>
                        City *
                        <input required value={form.city} maxLength={120} placeholder="City"
                          onChange={e => setForm(f => ({ ...f, city: e.target.value }))} />
                      </label>
                      <label>
                        State / Province *
                        <input required value={form.state} maxLength={120} placeholder="State"
                          onChange={e => setForm(f => ({ ...f, state: e.target.value }))} />
                      </label>
                      <label>
                        Postal code *
                        <input required value={form.postalCode} maxLength={24} placeholder="PIN code"
                          onChange={e => setForm(f => ({ ...f, postalCode: e.target.value }))} />
                      </label>
                      <label>
                        Country *
                        <input required value={form.country} maxLength={120} placeholder="IN"
                          onChange={e => setForm(f => ({ ...f, country: e.target.value }))} />
                      </label>
                    </div>
                    <label className="checkbox-line">
                      <input type="checkbox" checked={form.isDefault}
                        onChange={e => setForm(f => ({ ...f, isDefault: e.target.checked }))} />
                      Set as default shipping address
                    </label>
                    {formError && <p className="field-error" role="alert">{formError}</p>}
                    <div className="form-actions">
                      <button type="submit" className="action" disabled={savingAddress} aria-busy={savingAddress}>
                        {savingAddress ? 'Saving…' : 'Save address'}
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </section>

          <section className="checkout-card" aria-labelledby="payment-heading">
            <div className="card-header">
              <h2 id="payment-heading"><ShieldCheck size={20} /> Payment method</h2>
            </div>

            {health.paymentMode === 'STRIPE' && (
              <div className="sandbox-banner" role="note">
                <CreditCard size={18} />
                <div>
                  <strong>Stripe Sandbox Mode</strong>
                  <p>Use Stripe test card <code>4242 4242 4242 4242</code> with any future expiry and 3-digit CVC on the hosted Stripe checkout page.</p>
                </div>
              </div>
            )}

            <div className="payment-methods" role="radiogroup" aria-label="Payment methods">
              {availableMethods.map(method => {
                const active = paymentMethod === method.id;
                return (
                  <label key={method.id} className={'payment-option' + (active ? ' selected' : '')}>
                    <input type="radio" name="paymentMethod" value={method.id}
                      checked={active} onChange={() => setPaymentMethod(method.id)} />
                    <span className="payment-icon"><StatusIcon name={method.icon} size={36} /></span>
                    <span className="payment-copy">
                      <strong>{method.title}</strong>
                      <small>{method.description}</small>
                    </span>
                    {active && <Check size={18} className="payment-check" />}
                  </label>
                );
              })}
            </div>
          </section>

          <section className="checkout-card" aria-labelledby="items-heading">
            <div className="card-header">
              <h2 id="items-heading">Review items ({totalCount})</h2>
            </div>
            <ul className="checkout-items">
              {items.map(item => {
                const attrs = formatAttributes(item.attributes);
                return (
                  <li key={item.variantId}>
                    <div>
                      <strong>{item.title}</strong>
                      <small>
                        {item.quantity} × {formatMoney(item.unitPriceCents)}
                        {attrs ? ` · ${attrs}` : ''}
                      </small>
                    </div>
                    <span>{formatMoney(item.unitPriceCents * item.quantity)}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <aside className="summary-card" aria-label="Order summary">
          <h2>Order summary</h2>

          <div className="coupon-box">
            {couponQuote ? (
              <div className="coupon-applied">
                <div>
                  <StatusIcon name="tag" />
                  <strong>{couponQuote.couponCode}</strong>
                  <span>−{formatMoney(couponQuote.discountCents)}</span>
                </div>
                <button type="button" className="text-action" onClick={removeCoupon}>Remove</button>
              </div>
            ) : (
              <form className="coupon-form" onSubmit={handleApplyCoupon}>
                <label className="sr-only" htmlFor="coupon-code">Promo code</label>
                <input id="coupon-code" type="text" placeholder="Promo code"
                  value={couponInput} maxLength={64}
                  onChange={e => setCouponInput(e.target.value.toUpperCase())} />
                <button type="submit" disabled={applyingCoupon || !couponInput.trim()}>
                  {applyingCoupon ? 'Checking…' : 'Apply'}
                </button>
              </form>
            )}
            {couponError && <p className="field-error" role="alert">{couponError}</p>}
          </div>

          <dl className="summary-lines">
            <div>
              <dt>Subtotal ({totalCount} items)</dt>
              <dd>{formatMoney(displaySubtotal)}</dd>
            </div>
            {displayDiscount > 0 && (
              <div className="discount-line">
                <dt>Discount ({couponQuote?.couponCode})</dt>
                <dd>−{formatMoney(displayDiscount)}</dd>
              </div>
            )}
            <div>
              <dt>Shipping</dt>
              <dd>{couponQuote ? (displayShipping === 0 ? 'Free' : formatMoney(displayShipping)) : 'Calculated on place order'}</dd>
            </div>
            <div>
              <dt>Tax</dt>
              <dd>{couponQuote ? formatMoney(displayTax) : 'Calculated on place order'}</dd>
            </div>
            <div className="summary-total">
              <dt>Total</dt>
              <dd>{formatMoney(displayTotal)}</dd>
            </div>
          </dl>

          {checkoutError && (
            <div className="commerce-banner warn" role="alert">
              <AlertTriangle size={17} />
              <span>{checkoutError}</span>
            </div>
          )}

          <button type="button" className="action fill-cyan summary-cta"
            disabled={submitting || !selectedAddressId} aria-busy={submitting}
            onClick={handlePlaceOrder}>
            {submitting
              ? <><Spinner /> Placing order…</>
              : paymentMethod === 'STRIPE'
                ? 'Continue to Stripe'
                : paymentMethod === 'DEMO_SIM'
                  ? 'Place order & Simulate'
                  : 'Place COD order'}
            {!submitting && <ArrowRight size={18} />}
          </button>

          <p className="summary-note">
            Stock is reserved atomically and all totals are verified on the server.
          </p>
        </aside>
      </div>

      {demoSession && (
        <DemoPaymentModal
          session={demoSession}
          onSuccess={handleDemoSuccess}
          onClose={handleDemoClose}
          onViewOrder={handleViewDemoOrder}
        />
      )}
    </main>
  );
}
