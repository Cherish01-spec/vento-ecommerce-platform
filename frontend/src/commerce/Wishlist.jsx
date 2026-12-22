import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, RotateCw, Star, Trash2 } from 'lucide-react';
import { apiRequest } from '../auth/api';
import { Price, ProductImage } from '../catalog/Products';
import { preferred } from '../catalog/data';
import { StatusIcon, Skeleton, useToast } from '../components/ui';

export function Wishlist() {
  const notify = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('wishlist');
      setProducts(data.products ?? []);
    } catch (failure) {
      setError(failure.message || 'Could not load wishlist.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(product) {
    if (removing) return;
    setRemoving(product._id);
    try {
      const data = await apiRequest('wishlist/' + encodeURIComponent(product._id), { method: 'DELETE' });
      setProducts(data.products ?? []);
      notify(`Removed ${product.title} from wishlist.`);
    } catch (failure) {
      notify(failure.message || 'Could not remove item.', 'warning');
    } finally {
      setRemoving('');
    }
  }

  return (
    <main className="wrap commerce-page">
      <div className="commerce-heading">
        <div>
          <div className="eyebrow">Saved items</div>
          <h1>Wishlist<span>.</span></h1>
        </div>
        <Link className="text-action" to="/catalog">Explore catalog <ArrowRight size={16} /></Link>
      </div>

      {loading ? (
        <div className="product-grid" role="status" aria-label="Loading wishlist">
          {Array.from({ length: 4 }, (_, i) => (
            <div className="product-card" key={i}>
              <div className="product-photo"><Skeleton height="100%" /></div>
              <Skeleton width="80%" /><Skeleton width="40%" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="commerce-empty" role="alert">
          <AlertTriangle size={24} />
          <p>{error}</p>
          <button type="button" className="action" onClick={load}>
            <RotateCw size={16} /> Try again
          </button>
        </div>
      ) : !products.length ? (
        <div className="commerce-empty">
          <StatusIcon name="heart" size={76} />
          <h2>Your wishlist is empty</h2>
          <p>Tap the heart icon on any product detail page to save favorites here.</p>
          <Link className="action fill-cyan" to="/catalog">Browse catalog <ArrowRight size={18} /></Link>
        </div>
      ) : (
        <div className="product-grid wishlist-grid">
          {products.map(product => {
            const variant = preferred(product.variants);
            return (
              <article key={product._id} className="wishlist-card">
                <Link className="product-card"
                  to={'/products/' + encodeURIComponent(product.slug) + '?sku=' + encodeURIComponent(variant.sku)}>
                  <div className="product-photo">
                    <ProductImage src={variant.images[0]} alt={product.title} />
                    {!product.inStock && <small>Out of stock</small>}
                  </div>
                  <div className="product-byline">
                    {product.brand}
                    {product.ratingCount > 0 && <span><Star size={14} /> {product.ratingAvg.toFixed(1)}</span>}
                  </div>
                  <h3>{product.title}</h3>
                  <Price variant={variant} />
                </Link>
                <div className="wishlist-actions">
                  <Link className="btn-secondary"
                    to={'/products/' + encodeURIComponent(product.slug) + '?sku=' + encodeURIComponent(variant.sku)}>
                    View options
                  </Link>
                  <button type="button" className="remove-btn"
                    disabled={removing === product._id}
                    onClick={() => remove(product)}>
                    <Trash2 size={15} /> Remove
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
