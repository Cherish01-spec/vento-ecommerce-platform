import { useLocation } from 'react-router-dom';
import { ProductGrid } from '../catalog/Products';
import { Skeleton } from './ui';

function Row({ children }) {
  return <div className="load-row">{children}</div>;
}

export function ProductSkeleton() {
  return (
    <div className="product-layout" role="status" aria-label="Loading product">
      <div className="gallery">
        <div className="load-mobile-bar"><Skeleton width="2rem" height="2rem" /></div>
        <div className="gallery-stage"><Skeleton height="100%" /></div>
        <div className="thumbnails load-thumbs">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} width="clamp(56px,5vw,72px)" height="auto" />)}
        </div>
        <div className="load-mobile-bar"><Skeleton height="2rem" /></div>
      </div>
      <div className="load-stack">
        <Skeleton width="28%" />
        <Skeleton width="92%" height="2.4rem" />
        <Skeleton width="48%" />
        <Skeleton width="36%" height="2rem" />
        <Skeleton height="4rem" />
        <Row>{[1, 2, 3, 4].map(i => <Skeleton key={i} width="24%" height="3rem" />)}</Row>
        <Skeleton width="32%" />
        <Row><Skeleton height="3rem" /><Skeleton height="3rem" /></Row>
      </div>
    </div>
  );
}

function ItemRow() {
  return (
    <Row>
      <Skeleton width="min(24%, 6rem)" height="5.5rem" />
      <div className="load-stack"><Skeleton width="82%" /><Skeleton width="44%" /><Skeleton width="32%" /></div>
      <Skeleton width="18%" height="1.4rem" />
    </Row>
  );
}

export function CartSkeleton({ checkout }) {
  return (
    <div className="commerce-layout" role="status" aria-label={checkout ? 'Loading checkout' : 'Loading cart'}>
      <div className="load-stack">
        {checkout && <div className="load-panel load-stack"><Skeleton width="40%" /><Skeleton height="7rem" /></div>}
        {[1, 2].map(i => <div key={i} className="load-panel"><ItemRow /></div>)}
      </div>
      <div className="load-panel load-stack">
        <Skeleton width="56%" height="1.6rem" />
        {[1, 2, 3, 4].map(i => <Row key={i}><Skeleton width="40%" /><Skeleton width="26%" /></Row>)}
        <Skeleton height="3rem" />
      </div>
    </div>
  );
}

export function OrdersSkeleton() {
  return (
    <div className="orders-list load-stack" role="status" aria-label="Loading orders">
      {[1, 2].map(i => (
        <div key={i} className="load-panel load-stack">
          <Row><Skeleton width="28%" /><Skeleton width="17%" height="1.7rem" /></Row>
          <ItemRow />
          <Skeleton width="36%" height="2rem" />
        </div>
      ))}
    </div>
  );
}

export function TrackingSkeleton() {
  return (
    <div className="tracking-shell load-stack" role="status" aria-label="Loading order tracking">
      <Skeleton width="180px" height="1.2rem" />
      <Skeleton width="52%" height="2.4rem" />
      <div className="load-panel load-stack">
        <ItemRow />
        <div className="load-row load-stepper">
          {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} width="2rem" height="2rem" />)}
        </div>
        <Row><Skeleton width="28%" /><Skeleton width="20%" /></Row>
      </div>
      <Skeleton height="320px" />
    </div>
  );
}

export function TableSkeleton({ label, analytics }) {
  return (
    <div className="load-stack" role="status" aria-label={'Loading ' + label}>
      {analytics ? <div className="kpi-grid">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="load-panel load-stack"><Skeleton width="60%" /><Skeleton height="1.6rem" /></div>
        ))}
      </div> : <Skeleton height="3.2rem" />}
      <div className="load-panel">
        {Array.from({ length: 6 }, (_, i) => (
          <div className="load-table" key={i}>
            <Skeleton width="85%" /><Skeleton /><Skeleton /><Skeleton height="1.7rem" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function RouteSkeleton() {
  const { pathname } = useLocation();
  const [, page, id] = pathname.split('/');
  let body;
  if (page.toLowerCase() === 'creator') return (
    <main className="creator-page" aria-label="Loading creator" aria-busy="true">
      <div className="wrap creator-frame">
        <div className="creator-stage">
          <div className="creator-intro load-stack">
            <Skeleton width="82%" height="clamp(2.5rem, 8vw, 8rem)" />
            <Skeleton height="5rem" />
            <Row><Skeleton height="46px" /><Skeleton height="46px" /></Row>
          </div>
          <div className="pass-stage">
            <div className="creator-pass">
              <Row><Skeleton width="52px" height="52px" /><Skeleton width="30%" /></Row>
              <Row><Skeleton width="55%" height="5rem" /><Skeleton width="33%" height="6rem" /></Row>
              <Skeleton width="55%" height="2rem" />
            </div>
          </div>
        </div>
        <div className="creator-panels">
          {[0, 1, 2].map(i => <div className="creator-panel load-stack" key={i}>
            <Skeleton width="56%" /><Skeleton height="7rem" />
          </div>)}
        </div>
      </div>
    </main>
  );
  if (page === 'products') return <main className="wrap product-detail" aria-busy="true">
    <div className="back-link"><Skeleton width="9rem" /></div>
    <ProductSkeleton />
  </main>;
  if (page === 'catalog') return <main className="wrap catalog" aria-busy="true">
    <div className="catalog-heading">
      <h1>Catalog<span>.</span></h1>
      <div className="load-search"><Skeleton height="46px" /></div>
    </div>
    <div className="catalog-layout">
      <div className="load-filter-toggle"><Skeleton height="43px" /></div>
      <div className="load-filters"><Skeleton height="22rem" /></div>
      <div className="results">
        <div className="results-bar"><Skeleton width="6rem" /><Skeleton width="40%" height="42px" /></div>
        <div className="active-filters" />
        <ProductGrid count={12} />
      </div>
    </div>
  </main>;
  if (page === 'wishlist') body = <ProductGrid wishlist />;
  else if (page === 'cart' || page === 'checkout') body = <CartSkeleton checkout={page === 'checkout'} />;
  else if (page === 'orders') body = id ? <TrackingSkeleton /> : <OrdersSkeleton />;
  else if (page === 'dashboard') body = <TableSkeleton label="dashboard" analytics={id === 'analytics'} />;
  else body = <div className="load-stack load-auth">
    <Skeleton height="2rem" width="55%" /><Skeleton height="3rem" /><Skeleton height="3rem" /><Skeleton height="3rem" />
  </div>;
  return <main className="wrap load-page load-stack" aria-busy="true">
    {['cart', 'checkout', 'wishlist', 'orders', 'dashboard'].includes(page) && !id &&
      <Skeleton width="min(44%, 16rem)" height="2rem" />}
    {body}
  </main>;
}
