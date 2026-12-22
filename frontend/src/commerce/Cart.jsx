import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, Minus, Plus, RotateCw, Trash2 } from 'lucide-react';
import { useCart } from '../CartContext';
import { ProductImage } from '../catalog/Products';
import { StatusIcon, Skeleton, useToast } from '../components/ui';
import { formatAttributes, formatMoney } from './format';

export function Cart({ drawer = false, close }) {
  const Container = drawer ? 'section' : 'main';
  const title = drawer ? <Link className="text-action" to="/cart" onClick={close}>View full cart <ArrowRight size={16} /></Link> : (
    <><div className="eyebrow">Shopping bag</div><h1>Your cart<span>.</span></h1></>
  );
  const {
    items, subtotalCents, totalCount, loading, mutating, error,
    isAuthenticated, updateQuantity, removeItem, clearCart, retry,
  } = useCart();
  const navigate = useNavigate();
  const notify = useToast();
  const [actionError, setActionError] = useState('');

  const hasIssues = items.some(
    item => item.unavailable || item.availableQty <= 0 || item.quantity > item.availableQty,
  );

  async function changeQty(variantId, nextQty) {
    setActionError('');
    try {
      await updateQuantity(variantId, nextQty);
    } catch (failure) {
      setActionError(failure.message || 'Could not update quantity.');
    }
  }

  async function handleRemove(item, row) {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      row?.animate([{ opacity: 1 }, { opacity: .35, transform: 'translateX(6px)' }], { duration: 160 });
    }
    setActionError('');
    try {
      await removeItem(item.variantId);
      notify(`Removed ${item.title || 'item'} from cart.`);
    } catch (failure) {
      setActionError(failure.message || 'Could not remove item.');
    }
  }

  async function handleClear() {
    setActionError('');
    try {
      await clearCart();
      notify('Cart cleared.');
    } catch (failure) {
      setActionError(failure.message || 'Could not clear cart.');
    }
  }

  function proceedToCheckout() {
    if (hasIssues || !items.length || mutating) return;
    close?.();
    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/checkout' } });
      return;
    }
    navigate('/checkout');
  }

  if (loading) {
    return (
      <Container className={drawer ? 'cart-drawer' : 'wrap commerce-page'}>
        <div className="commerce-heading">
          {title}
        </div>
        <div className="commerce-layout" role="status" aria-label="Loading cart">
          <div className="cart-list">
            <Skeleton height="7.5rem" />
            <Skeleton height="7.5rem" />
          </div>
          <Skeleton height="16rem" />
        </div>
      </Container>
    );
  }

  if (error) {
    return (
      <Container className={drawer ? 'cart-drawer' : 'wrap commerce-page'}>
        <div className="commerce-heading">
          {title}
        </div>
        <div className="commerce-empty" role="alert">
          <p>{error}</p>
          <button type="button" className="action" onClick={retry}>
            <RotateCw size={18} /> Try again
          </button>
        </div>
      </Container>
    );
  }

  if (!items.length) {
    return (
      <Container className={drawer ? 'cart-drawer' : 'wrap commerce-page'}>
        <div className="commerce-heading">
          {title}
        </div>
        <div className="commerce-empty">
          <StatusIcon name="bag" size={76} />
          <h2>Your cart is empty</h2>
          <p>Explore audio, footwear, wearables, and everyday bags to add items here.</p>
          <Link className="action fill-cyan" to="/catalog" onClick={close}>
            Browse catalog <ArrowRight size={18} />
          </Link>
        </div>
      </Container>
    );
  }

  return (
    <Container className={drawer ? 'cart-drawer' : 'wrap commerce-page'}>
      <div className="commerce-heading">
        <div>
          {title}
        </div>
        <button type="button" className="text-action" disabled={mutating} onClick={handleClear}>
          <Trash2 size={16} /> Clear cart
        </button>
      </div>

      {(actionError || hasIssues) && (
        <div className="commerce-banner warn" role="alert">
          <AlertTriangle size={18} />
          <span>
            {actionError || 'One or more items exceed available stock or are unavailable. Resolve those items before checkout.'}
          </span>
        </div>
      )}

      <div className="commerce-layout">
        <section className="cart-list" aria-label="Cart items">
          {items.map(item => {
            const attrs = formatAttributes(item.attributes);
            const overLimit = !item.unavailable && item.availableQty > 0 && item.quantity > item.availableQty;
            const outOfStock = !item.unavailable && item.availableQty <= 0;
            const atMax = !item.unavailable && item.availableQty > 0 && item.quantity === item.availableQty;
            const lowStock = !item.unavailable && item.availableQty > 0 && item.availableQty <= 5 && !overLimit && !atMax;
            const lineTotal = item.unavailable ? 0 : item.unitPriceCents * item.quantity;
            const productLink = item.slug
              ? '/products/' + encodeURIComponent(item.slug) + (item.sku ? '?sku=' + encodeURIComponent(item.sku) : '')
              : null;

            return (
              <article key={item.variantId} className={'cart-row' + (item.unavailable || outOfStock || overLimit ? ' has-warning' : '')}>
                <div className="cart-thumb">
                  <ProductImage src={item.image} alt={item.title || 'Unavailable item'} />
                </div>

                <div className="cart-info">
                  <div className="cart-title-line">
                    {productLink ? (
                      <Link to={productLink} onClick={close} className="cart-title">{item.title}</Link>
                    ) : (
                      <h2 className="cart-title">{item.title || 'Unavailable item'}</h2>
                    )}
                    <strong className="cart-line-price">
                      {item.unavailable ? '—' : formatMoney(lineTotal)}
                    </strong>
                  </div>

                  <div className="cart-meta">
                    {item.sku && <span>SKU {item.sku}</span>}
                    {attrs && <span>{attrs}</span>}
                    {!item.unavailable && <span>{formatMoney(item.unitPriceCents)} each</span>}
                  </div>

                  {item.unavailable && (
                    <p className="stock-warn" role="status">
                      <AlertTriangle size={15} /> This option is no longer available. Remove it to continue.
                    </p>
                  )}
                  {outOfStock && (
                    <p className="stock-warn" role="status">
                      <AlertTriangle size={15} /> Out of stock. Remove this item to check out.
                    </p>
                  )}
                  {overLimit && (
                    <p className="stock-warn" role="status">
                      <AlertTriangle size={15} /> Only {item.availableQty} left in stock.
                      <button type="button" className="inline-fix" disabled={mutating}
                        onClick={() => changeQty(item.variantId, item.availableQty)}>
                        Set to {item.availableQty}
                      </button>
                    </p>
                  )}
                  {atMax && (
                    <p className="stock-note">Max available quantity ({item.availableQty}) selected.</p>
                  )}
                  {lowStock && (
                    <p className="stock-note">Only {item.availableQty} left in stock.</p>
                  )}

                  <div className="cart-row-actions">
                    <div className="qty-stepper small" aria-label={`Quantity for ${item.title || 'item'}`}>
                      <button type="button" aria-label="Decrease quantity"
                        disabled={mutating || item.unavailable || item.quantity <= 1}
                        onClick={() => changeQty(item.variantId, item.quantity - 1)}>
                        <Minus size={15} />
                      </button>
                      <span key={item.quantity} aria-live="polite">{item.quantity}</span>
                      <button type="button" aria-label="Increase quantity"
                        disabled={mutating || item.unavailable || outOfStock || item.quantity >= item.availableQty}
                        onClick={() => changeQty(item.variantId, item.quantity + 1)}>
                        <Plus size={15} />
                      </button>
                    </div>

                    <button type="button" className="remove-btn" disabled={mutating}
                      onClick={event => handleRemove(item, event.currentTarget.closest('article'))}>
                      <Trash2 size={15} /> Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        <aside className="summary-card" aria-label="Order summary">
          <h2>Order summary</h2>
          <dl className="summary-lines">
            <div>
              <dt>Items ({totalCount})</dt>
              <dd>{formatMoney(subtotalCents)}</dd>
            </div>
            <div>
              <dt>Shipping &amp; tax</dt>
              <dd>Calculated at checkout</dd>
            </div>
            <div className="summary-total">
              <dt>{isAuthenticated ? 'Subtotal' : 'Estimated subtotal'}</dt>
              <dd>{formatMoney(subtotalCents)}</dd>
            </div>
          </dl>

          <p className="summary-note">
            {isAuthenticated
              ? 'Prices and availability are synced and verified by the server.'
              : 'Guest cart saved locally. Your items merge automatically when you sign in.'}
          </p>

          <button type="button" className="action fill-cyan summary-cta"
            disabled={hasIssues || mutating}
            onClick={proceedToCheckout}>
            {isAuthenticated ? 'Proceed to Checkout' : 'Sign in to Checkout'} <ArrowRight size={18} />
          </button>

          <Link className="back-link" to="/catalog">
            <ArrowLeft size={16} /> Continue shopping
          </Link>
        </aside>
      </div>
    </Container>
  );
}
