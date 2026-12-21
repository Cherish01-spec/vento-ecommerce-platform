import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { RequireRole } from './AuthContext';
import { SignInFlow } from './auth/SignInFlow';
import { AccessForm } from './auth/AccessForm';
import { DemoCredentials } from './auth/DemoCredentials';
import { VerifyOtp } from './auth/VerifyOtp';
import { Account } from './auth/Account';
import { ArrowLeft, ArrowRight, ArrowUpRight, Search } from 'lucide-react';
import { Navbar, Footer, StoreStatus } from './components/Shell';
import { Modal, CopyButton } from './components/ui';
import { collections } from './collections';
import { useHealth } from './useHealth';

function Spotlight({ current, select, explore }) {
  const index = collections.indexOf(current);
  const move = step => select(collections[(index + step + collections.length) % collections.length]);
  return (
    <section className="hero" aria-label="Featured collections" aria-roledescription="carousel">
      <img key={current.slug} className="hero-product" src={current.image} alt={current.alt} />
      <div className="pitch" aria-live="polite">
        <div className="eyebrow">Featured collection</div>
        <h1>{current.headline[0]}<br />{current.headline[1]}<span>.</span></h1>
        <p>{current.description}</p>
        <button className="action" onClick={explore}>Explore {current.category.toLowerCase()} <ArrowRight /></button>
      </div>
      <div className="controls">
        <div className="pages">
          {collections.map(item => (
            <button key={item.slug} aria-label={'Show ' + item.category} aria-pressed={item === current}
              onClick={() => select(item)} />
          ))}
        </div>
        <button className="round" aria-label="Previous collection" onClick={() => move(-1)}><ArrowLeft /></button>
        <button className="round" aria-label="Next collection" onClick={() => move(1)}><ArrowRight /></button>
      </div>
    </section>
  );
}

function CollectionList({ searchable, choose }) {
  const [query, setQuery] = useState('');
  const matches = collections.filter(item =>
    [item.category, item.alt, item.name, item.description].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      {searchable && (
        <label className="query">
          <Search />
          <input type="search" data-initial-focus placeholder="Search collections and products" aria-label="Search collections and products"
            value={query} onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && matches.length) choose(matches[0]); }} />
        </label>
      )}
      {matches.length === 0 && <p role="status">No matches. Try headphones, footwear, watch or backpack.</p>}
      {matches.map(item => (
        <button className="list-item" key={item.slug} onClick={() => choose(item)}>
          <img src={item.image} alt="" /> {item.category} <small>{item.name}</small><ArrowRight />
        </button>
      ))}
    </>
  );
}

export default function App() {
  const health = useHealth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const current = collections.find(item => item.slug === params.get('collection')) ?? collections[0];
  const [panel, open] = useState(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    open(null);
  }, [pathname]);

  useEffect(() => {
    function shortcut(event) {
      if (event.target.matches?.('input, textarea, [contenteditable]')) return;
      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !panel) {
        event.preventDefault();
        open('Search');
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [panel]);

  function select(item) {
    setParams({ collection: item.slug });
  }

  function choose(item) {
    navigate('/?collection=' + item.slug);
    open(null);
    window.scrollTo(0, 0);
  }

  return (
    <>
      <Navbar health={health} open={open} />
      <Routes>
        <Route path="/" element={
          <main className="wrap">
            <Spotlight current={current} select={select} explore={() => open('Preview')} />
            <section className="categories" aria-labelledby="categories">
              <h2 id="categories">Explore categories</h2>
              <div className="tiles">
                {collections.map(item => (
                  <button key={item.slug} className={'tile ' + item.slug} onClick={() => choose(item)}>
                    {item.category}<ArrowUpRight /><img src={item.image} alt="" />
                  </button>
                ))}
              </div>
            </section>
          </main>
        } />
        <Route element={<main className="auth-page"><Outlet /></main>}>
          <Route element={<SignInFlow health={health} />}>
            <Route path="/login" element={<AccessForm key="login" />} />
            <Route path="/register" element={<AccessForm key="register" register />} />
            <Route path="/demo-credentials" element={<DemoCredentials />} />
            <Route path="/verify-otp" element={<VerifyOtp />} />
          </Route>
          <Route element={<RequireRole role="CUSTOMER" />}>
            <Route path="/account" element={<Account />} />
          </Route>
          <Route element={<RequireRole role="STAFF" />}>
            <Route path="/dashboard/inventory" element={<Account title="Inventory" />} />
          </Route>
          <Route element={<RequireRole role="ADMIN" />}>
            <Route path="/dashboard/analytics" element={<Account title="Analytics" />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Footer health={health} open={open} />
      {panel && (
        <Modal key={panel} title={panel === 'Preview' ? current.name : panel} onClose={() => open(null)}>
          {panel === 'Preview' && (
            <>
              <img className="preview" src={current.image} alt={current.alt} />
              <p>{current.detail}</p>
              <CopyButton value={window.location.href} label="Copy collection link" success="Link copied" />
            </>
          )}
          {panel === 'Menu' && (
            <>
              <Link className="list-item" to="/" onClick={() => open(null)}>Home</Link>
              <button className="list-item" onClick={() => open('Categories')}>Categories</button>
              <button className="list-item" onClick={() => open('About Vento')}>About</button>
            </>
          )}
          {['Search', 'Categories'].includes(panel) && (
            <CollectionList searchable={panel === 'Search'} choose={choose} />
          )}
          {panel === 'About Vento' && (
            <>
              <p>Vento brings audio, footwear, wearables and bags together in one collection of everyday essentials.</p>
              <button className="action" onClick={() => open('Categories')}>Browse categories <ArrowRight /></button>
            </>
          )}
          {panel === 'Store status' && <StoreStatus health={health} />}
        </Modal>
      )}
    </>
  );
}
