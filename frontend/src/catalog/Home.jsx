import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'vento-frontend/icons';
import { collections } from '../collections';
import { formatCompactMoney } from '../commerce/format';
import { Skeleton } from '../components/ui';
import { Failure, ProductGrid } from './Products';
import { preferred, useCatalogData } from './data';

const tiles = [
  ['electronics', 'Electronics'],
  ['apparel', 'Apparel'],
  ['home', 'Home'],
  ['accessories', 'Accessories'],
];

const SLIDE_INTERVAL_MS = 4800;

function Spotlight({ catalogProducts = [] }) {
  const touch = useRef(null);
  const [params, setParams] = useSearchParams();
  const [paused, setPaused] = useState(false);
  const [loadedMap, setLoadedMap] = useState({});
  const [fallbackMap, setFallbackMap] = useState({});
  const [upcoming, setUpcoming] = useState(null);

  const current = collections.find(item => item.slug === params.get('collection')) ?? collections[0];
  const index = collections.indexOf(current);

  const matchedProduct = catalogProducts.find(p => p.slug === current.productSlug);
  const matchedVariant = matchedProduct ? preferred(matchedProduct.variants ?? []) : null;
  const displayPriceCents = matchedVariant?.priceCents ?? current.priceCents;
  const displayCompareCents = matchedVariant?.compareAtCents ?? current.compareAtCents;
  const discountPct = displayCompareCents && displayCompareCents > displayPriceCents
    ? Math.round(((displayCompareCents - displayPriceCents) / displayCompareCents) * 100)
    : 0;

  const move = useCallback(step => {
    const next = collections[(index + step + collections.length) % collections.length];
    setParams({ collection: next.slug }, { replace: true, preventScrollReset: true });
  }, [index, setParams]);

  // Warm a single neighbour after the visible image loads, retaining visited layers for fades.
  const ready = loadedMap[current.slug];
  useEffect(() => {
    if (!ready || navigator.connection?.saveData || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let handle;
    const warm = () => setUpcoming(collections[(index + 1) % collections.length].slug);
    const schedule = () => {
      handle = window.requestIdleCallback ? requestIdleCallback(warm) : setTimeout(warm, 500);
    };
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true });
    return () => {
      window.removeEventListener('load', schedule);
      if (window.cancelIdleCallback) cancelIdleCallback(handle);
      else clearTimeout(handle);
    };
  }, [ready, index]);

  useEffect(() => {
    if (paused) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      if (!document.hidden) move(1);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [paused, move]);

  const ctaToneClass = current.ctaTone === 'pink'
    ? 'hero-cta-pink'
    : current.ctaTone === 'lime'
      ? 'hero-cta-lime'
      : 'hero-cta-cyan';

  return (
    <section
      className={'hero hero-' + current.slug + (paused ? ' is-paused' : '')}
      style={{ '--hero-duration': `${SLIDE_INTERVAL_MS}ms` }}
      aria-label="Featured collections"
      aria-roledescription="carousel"
      tabIndex={0}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
      onKeyDown={event => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          move(event.key === 'ArrowRight' ? 1 : -1);
        }
      }}
      onTouchStart={event => { touch.current = event.touches.length === 1 ? event.touches[0] : null; }}
      onTouchEnd={event => {
        const start = touch.current;
        if (!start || event.touches.length) return;
        const end = event.changedTouches[0];
        const delta = start.clientX - end.clientX;
        if (Math.abs(delta) > Math.max(50, 1.5 * Math.abs(start.clientY - end.clientY))) move(Math.sign(delta));
      }}>

      <div className="hero-content">
        <div className="hero-editorial" key={current.slug}>
          <div className="hero-eyebrow">
            <span>{current.department} · {current.category}</span>
            {current.dropTag && (
              <>
                <span className="hero-sep" aria-hidden="true">/</span>
                <span className="hero-drop-label">{current.dropTag}</span>
              </>
            )}
          </div>

          <h1>{current.headline[0]}<br />{current.headline[1]}<span>.</span></h1>
          <p>{current.description}</p>

          <div className="hero-pricing-line">
            <span className="hero-price-prefix">From</span>
            <strong className="hero-price-value">{formatCompactMoney(displayPriceCents)}</strong>
            {discountPct > 0 && (
              <span className="hero-discount-inline">-{discountPct}%</span>
            )}
          </div>

          <div className="hero-ctas">
            <Link className={`action hero-primary-cta ${ctaToneClass}`} to={'/catalog?category=' + current.slug}>
              Explore {current.category.toLowerCase()} <ArrowRight size={17} />
            </Link>
            <Link className="text-action hero-secondary-link" aria-label={'View specs for ' + current.name} to={'/products/' + encodeURIComponent(current.productSlug)}>
              View specs <ArrowUpRight size={16} />
            </Link>
          </div>

          {current.specs?.length > 0 && (
            <div className="hero-specs-line" aria-label="Key product specifications">
              {current.specs.map((spec, idx) => (
                <span key={spec} className="hero-spec-item">
                  {idx > 0 && <span className="hero-sep" aria-hidden="true">·</span>}
                  <span>{spec}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="hero-stage">
          <div className="hero-stage-aura" aria-hidden="true" />
          <div className="hero-stage-stack">
            {!ready && <Skeleton width="72%" height="72%" />}
            {collections.map(slide => {
              const active = slide.slug === current.slug;
              const useFallback = Boolean(fallbackMap[slide.slug]);
              const loaded = Boolean(loadedMap[slide.slug]);
              if (!active && !loaded && upcoming !== slide.slug) return null;
              const src = useFallback ? slide.fallbackImage : slide.image;
              return (
                <picture
                  key={slide.slug}
                  aria-hidden={!active}
                  className={'hero-slide-layer' + (active ? ' is-active' : '')}>
                  {!useFallback && <source media="(max-width: 767px)" srcSet={slide.mobileImage} />}
                  <img
                    src={src}
                    alt={active ? slide.alt : ''}
                    width={slide.width}
                    height={slide.height}
                    loading={active ? 'eager' : 'lazy'}
                    decoding="async"
                    fetchPriority={active ? 'high' : 'low'}
                    onLoad={() => setLoadedMap(prev => (prev[slide.slug] ? prev : { ...prev, [slide.slug]: true }))}
                    onError={() => {
                      if (import.meta.env.DEV) {
                        console.error('[Hero] Failed to load slide image:', src);
                      }
                      if (!useFallback && slide.fallbackImage) {
                        setFallbackMap(prev => ({ ...prev, [slide.slug]: true }));
                      } else {
                        setLoadedMap(prev => ({ ...prev, [slide.slug]: true }));
                      }
                    }}
                  />
                </picture>
              );
            })}
          </div>
          <div className="hero-contact-shadow" aria-hidden="true" />
        </div>
      </div>

      <div className="hero-bottom-bar">
        <div className="hero-bar-arrows">
          <button type="button" className="round hero-bar-arrow" aria-label="Previous collection" onClick={() => move(-1)}>
            <ArrowLeft size={16} />
          </button>
          <button type="button" className="round hero-bar-arrow" aria-label="Next collection" onClick={() => move(1)}>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}

// Header health and category requests complete independently of the featured grid.
export const Home = memo(function Home() {
  const { data, error, retry } = useCatalogData('products?inStock=true&sort=name');
  return (
    <main className="wrap">
      <Spotlight catalogProducts={data?.products ?? []} />
      <section className="categories" aria-labelledby="categories">
        <h2 id="categories">Explore categories</h2>
        <div className="tiles">
          {tiles.map(([slug, label]) => (
            <Link key={slug} className={'tile ' + slug} to={'/catalog?category=' + slug}>
              {label}<span className="tile-arrow"><ArrowUpRight /></span>
              <span aria-hidden="true" className="miniature" />
            </Link>
          ))}
        </div>
      </section>
      <section className="featured" aria-labelledby="featured">
        <div className="catalog-heading">
          <h2 id="featured">Featured products</h2>
          <Link to="/catalog" className="text-action" aria-label="Shop all products">Shop all <ArrowRight size={18} /></Link>
        </div>
        {error ? <Failure error={error} retry={retry} /> : data?.total === 0
          ? <p>There are no featured products right now.</p>
          : <ProductGrid count={8} products={data?.products.slice(0, 8)} />}
      </section>
    </main>
  );
});
