import { warmProduct } from '../preload';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ImageOff, RotateCw, Star } from 'vento-frontend/icons';
import { StatusIcon, Skeleton } from '../components/ui';
import { formatCompactMoney } from '../commerce/format';
import { preferred, price } from './data';

export function ProductImage({ src, alt = '', loading = 'lazy', placeholder = true, card = false }) {
  const [failed, setFailed] = useState(null);
  const [loaded, setLoaded] = useState(null);
  if (!src || failed === src) return <span className="missing-image"><ImageOff /> Image unavailable</span>;
  const responsive = card && src.startsWith('/media/') && src.endsWith('-0.webp');
  return (
    <>
      {placeholder && loaded !== src && <Skeleton height="100%" />}
      <img key={src} src={src} alt={alt} loading={loading} decoding="async"
        width={responsive ? 680 : undefined} height={responsive ? 680 : undefined}
        srcSet={responsive ? src.replace('.webp', '-card.webp') + ' 320w, ' + src + ' 680w' : undefined}
        sizes={responsive ? 'auto, (max-width: 900px) 42vw, 300px' : undefined}
        fetchPriority={loading === 'lazy' ? 'low' : 'auto'}
        onLoad={() => setLoaded(src)} onError={() => setFailed(src)} />
    </>
  );
}

export function Failure({ error, retry }) {
  const message = error.status === 400 ? 'Check the filters or clear them to start again.' : error.message;
  return (
    <div className="catalog-message" role="alert">
      <StatusIcon name="warning" size={48} />
      <p>{message}</p>
      {error.status === 400 ? <Link className="action" to="/catalog">Clear all filters</Link>
        : <button type="button" className="text-action" onClick={retry}><RotateCw size={16} /> Try again</button>}
    </div>
  );
}

export function Price({ variant, compact = false }) {
  const fmt = compact ? formatCompactMoney : price;
  return (
    <div className="price">
      <strong>{fmt(variant.priceCents)}</strong>
      {variant.compareAtCents > variant.priceCents && <del>{fmt(variant.compareAtCents)}</del>}
    </div>
  );
}

export function ProductGrid({ products, count = 4, wishlist = false }) {
  const location = useLocation();
  const back = location.pathname === '/catalog' ? location.pathname + location.search : '/catalog';
  if (!products) return (
    <div className={wishlist ? 'product-grid wishlist-grid' : 'product-grid'} role="status"
      aria-label={wishlist ? 'Loading wishlist' : 'Loading products'}>
      {Array.from({ length: count }, (_, i) => (
        <div className="product-card" key={i}>
          <div className="product-photo"><Skeleton height="100%" /></div>
          <div className="product-byline"><Skeleton width="30%" /><Skeleton width="24%" height="1.2rem" /></div>
          <Skeleton width="88%" height="1.45rem" />
          <div className="price"><Skeleton width="62%" height="1.4rem" /></div>
        </div>
      ))}
    </div>
  );
  return (
    <div className="product-grid">
      {products.map(product => {
        const variant = preferred(product.variants);
        return (
          <Link className="product-card" key={product._id} state={{ back }}
            onMouseEnter={() => warmProduct(product.slug)}
            onFocus={() => warmProduct(product.slug)}
            onTouchStart={() => warmProduct(product.slug)}
            to={'/products/' + product.slug + '?sku=' + encodeURIComponent(variant.sku)}>
            <div className="product-photo">
              <ProductImage card src={variant.images[0]} alt={product.title} />
              {!product.inStock ? <small>Out of stock</small> : variant.compareAtCents > variant.priceCents &&
                product.minPriceCents === product.maxPriceCents && <small className="sale">Sale</small>}
            </div>
            <div className="product-byline">
              {product.brand}
              {product.ratingCount > 0 && (
                <span className="card-rating" title={`${product.ratingAvg.toFixed(1)} out of 5 (${product.ratingCount} reviews)`}>
                  <Star size={14} fill="currentColor" /> {product.ratingAvg.toFixed(1)}
                  <small>({product.ratingCount})</small>
                </span>
              )}
            </div>
            <h3>{product.title}</h3>
            {product.minPriceCents < product.maxPriceCents ? (
              <div className="price">
                <strong>{price(product.minPriceCents)} – {price(product.maxPriceCents)}</strong>
              </div>
            ) : <Price variant={variant} />}
          </Link>
        );
      })}
    </div>
  );
}

export function Pagination({ page, totalPages, change, pageLink }) {
  if (totalPages <= 1) return null;
  function control(target, label) {
    const disabled = target < 1 || target > totalPages;
    if (!pageLink || disabled) {
      return <button disabled={disabled} onClick={() => change(target)}>{label}</button>;
    }
    return <Link className="btn-secondary" rel={target < page ? 'prev' : 'next'}
      to={pageLink(target)} onClick={() => window.scrollTo(0, 0)}>{label}</Link>;
  }
  return (
    <div className="pagination" role="navigation" aria-label="Pagination">
      {control(page - 1, 'Previous')}
      <span>Page {page} of {totalPages}</span>
      {control(page + 1, 'Next')}
    </div>
  );
}
