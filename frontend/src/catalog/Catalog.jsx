import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { StatusIcon, Skeleton } from '../components/ui';
import { toPaise } from '../commerce/format';
import { Failure, Pagination, ProductGrid } from './Products';
import { flatten, price, readAttributes, templatesFor, useCatalogData } from './data';

export function CatalogSearch({ initial = '', submit }) {
  return (
    <form className="catalog-search" role="search" onSubmit={event => {
      event.preventDefault();
      submit(event.currentTarget.elements.q.value.trim());
    }}>
      <input name="q" type="search" data-initial-focus aria-label="Search products"
        placeholder="Search products" maxLength={120} defaultValue={initial} />
      <button aria-label="Submit search"><Search size={18} /></button>
    </form>
  );
}

function PriceRange({ min, max, update }) {
  const [error, setError] = useState('');
  function apply(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const minPrice = toPaise(values.get('min'));
    const maxPrice = toPaise(values.get('max'));
    if (minPrice !== '' && maxPrice !== '' && minPrice > maxPrice) {
      return setError('Minimum must be at most the maximum.');
    }
    setError('');
    update({ minPrice, maxPrice });
  }
  return (
    <form className="price-range" onSubmit={apply}>
      <h3>Price (₹)</h3>
      <div>
        <input aria-label="Minimum price" name="min" placeholder="Min" inputMode="decimal"
          pattern="[0-9]{1,10}([.][0-9]{1,2})?" defaultValue={min ? Number(min) / 100 : ''} />
        <span>–</span>
        <input aria-label="Maximum price" name="max" placeholder="Max" inputMode="decimal"
          pattern="[0-9]{1,10}([.][0-9]{1,2})?" defaultValue={max ? Number(max) / 100 : ''} />
      </div>
      {error && <p role="alert">{error}</p>}
      <button>Apply price</button>
    </form>
  );
}

function AttributeFilter({ template, selected, toggle, expanded }) {
  const { label, values } = template;
  return (
    <details open={expanded || selected.length > 0}>
      <summary>{label}<ChevronDown size={16} /></summary>
      {[...values].map(value => (
        <label key={value}>
          <input type="checkbox" checked={selected.includes(value)} onChange={() => toggle(value)} />
          {value}
        </label>
      ))}
    </details>
  );
}

export function Catalog({ categories }) {
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const { data, error, retry } = useCatalogData('products?' + params);
  const roots = categories.data?.categories ?? [];
  const nodes = flatten(roots);
  const category = params.get('category');
  const selected = nodes.find(item => item.slug === category || item._id === category);
  const templates = templatesFor(selected ? [selected] : roots);
  const attrs = readAttributes(params.get('attrs'));
  const q = params.get('q');
  const min = params.get('minPrice');
  const max = params.get('maxPrice');
  const brand = params.get('brand');

  function updatedParams(changes) {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [key, value] of Object.entries(changes)) {
      if (value === '' || value == null) next.delete(key);
      else next.set(key, value);
    }
    return next;
  }

  function update(changes) {
    setParams(updatedParams(changes));
    if (changes.page) window.scrollTo(0, 0);
  }

  function toggle(key, value) {
    const values = attrs[key] ?? [];
    const next = { ...attrs, [key]: values.includes(value)
      ? values.filter(item => item !== value) : [...values, value] };
    if (!next[key].length) delete next[key];
    update({ attrs: Object.keys(next).length ? JSON.stringify(next) : null });
  }

  const chips = [
    [q && '“' + q + '”', { q: null }],
    [selected?.name ?? category, { category: null, attrs: null }],
    [brand, { brand: null }],
    [min && 'From ' + price(Number(min)), { minPrice: null }],
    [max && 'Up to ' + price(Number(max)), { maxPrice: null }],
    [params.has('inStock') && (params.get('inStock') === 'true' ? 'In stock' : 'Out of stock'), { inStock: null }],
  ].filter(([label]) => label);
  const clear = () => setParams({});
  return (
    <main className="wrap catalog">
      <div className="catalog-heading">
        <h1>Catalog<span>.</span></h1>
        <CatalogSearch key={q} initial={q ?? ''} submit={value => update({ q: value })} />
      </div>
      <div className="catalog-layout">
        <button className="filter-toggle" aria-controls="filters" aria-expanded={showFilters}
          onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={18} /> Filters <ChevronDown size={16} /></button>
        <aside id="filters" aria-label="Filters" className={showFilters ? 'filters expanded' : 'filters'}>
          <div className="filter-heading">
            <h2>Filters</h2>
            <button className="text-action" onClick={clear}>Clear all</button>
          </div>
          {categories.loading ? <Skeleton height="70px" /> : categories.error
            ? <Failure error={categories.error} retry={categories.retry} />
            : <label>Category
              <select value={selected?.slug ?? ''} onChange={e => update({ category: e.target.value, attrs: null })}>
                <option value="">All categories</option>
                {nodes.map(node => (
                  <option key={node.slug} value={node.slug}>{'— '.repeat(node.depth)}{node.name}</option>
                ))}
              </select>
            </label>}
          <label>Brand
            <select value={brand ?? ''} onChange={e => update({ brand: e.target.value })}>
              <option value="">All brands</option>
              <option value="Vento">Vento</option>
              {brand && brand !== 'Vento' && <option value={brand}>{brand}</option>}
            </select>
          </label>
          <label className="stock-toggle">In stock only
            <input type="checkbox" role="switch" checked={params.get('inStock') === 'true'}
              onChange={e => update({ inStock: e.target.checked ? 'true' : null })} />
          </label>
          <PriceRange key={[min, max].join(':')} min={min} max={max} update={update} />
          {templates.map(template => (
            <AttributeFilter key={template.key} template={template} expanded={Boolean(selected)}
              selected={attrs[template.key] ?? []} toggle={value => toggle(template.key, value)} />
          ))}
          <button className="action show-products" onClick={() => setShowFilters(false)}>Show products</button>
        </aside>
        <section className="results" aria-labelledby="catalog-results">
          <h2 className="sr-only" id="catalog-results">Catalog results</h2>
          <div className="results-bar">
            <span role="status">{data ? data.total + (data.total === 1 ? ' product' : ' products')
              : error ? 'Unavailable' : <Skeleton width="6em" />}</span>
            <label>Sort by
              <select value={params.get('sort') ?? (q ? 'relevance' : 'newest')}
                onChange={e => update({ sort: e.target.value })}>
                <option value="newest">Newest</option>
                <option value="relevance">Relevance</option>
                <option value="price_asc">Price low to high</option>
                <option value="price_desc">Price high to low</option>
                <option value="rating">Top rated</option>
                <option value="name">Name A–Z</option>
              </select>
            </label>
          </div>
          <div className="active-filters">
            {chips.map(([label, change]) => (
              <button key={Object.keys(change)[0]} onClick={() => update(change)}>{label}<X size={14} /></button>
            ))}
            {Object.entries(attrs).map(([key, values]) => values.map(value => (
              <button key={key + value} onClick={() => toggle(key, value)}>{value}<X size={14} /></button>
            )))}
          </div>
          {error ? <Failure error={error} retry={retry} /> : data?.products.length === 0 ? (
            <div className="catalog-message">
              <StatusIcon name="search" size={80} />
              <h2>{data.total ? 'No products on this page' : 'No matching products'}</h2>
              <p>Try another search or change the filters.</p>
              {data.total > 0 && <button onClick={() => update({ page: 1 })}>Go to first page</button>}
              <Link className="action" to="/catalog">Clear all filters</Link>
            </div>
          ) : (
            <>
              <ProductGrid products={data?.products} count={12} />
              {data && <Pagination page={data.page} totalPages={data.totalPages} pageLink={page => '?' + updatedParams({ page })} />}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
