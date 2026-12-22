import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle, Edit3, Layers, Plus, RotateCw, Search, Trash2, X,
} from 'lucide-react';
import { apiRequest } from '../auth/api';
import { Pagination } from '../catalog/Products';
import { formatAttributes, formatMoney, toPaise } from '../commerce/format';
import { StatusIcon, Modal, Skeleton, useToast } from '../components/ui';

function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function ProductModal({ initial, categories, onClose, onSaved }) {
  const notify = useToast();
  const isEdit = Boolean(initial?._id);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [brand, setBrand] = useState(initial?.brand ?? 'Vento');
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? categories[0]?._id ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [tagsText, setTagsText] = useState((initial?.tags ?? []).join(', '));
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const cleanSlug = slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
      setError('Slug must use lowercase letters, numbers, and hyphens only.');
      return;
    }
    const tags = tagsText.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
    const body = {
      title: title.trim(),
      slug: cleanSlug,
      brand: brand.trim() || 'Vento',
      categoryId,
      description: description.trim(),
      tags,
      isActive,
    };
    setBusy(true);
    try {
      if (isEdit) {
        await apiRequest(`admin/products/${initial._id}`, { method: 'PATCH', body });
        notify(`Updated ${body.title}.`);
      } else {
        await apiRequest('admin/products', { method: 'POST', body });
        notify(`Created ${body.title}.`);
      }
      onSaved();
      onClose();
    } catch (failure) {
      setError(failure.message || 'Could not save product.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={isEdit ? 'Edit product' : 'New product'} onClose={onClose}>
      <form className="modal-form" onSubmit={submit}>
        <label>Title *
          <input required maxLength={200} value={title} onChange={e => {
            const val = e.target.value;
            setTitle(val);
            if (!slugTouched) setSlug(slugify(val));
          }} />
        </label>
        <label>Slug *
          <input required maxLength={120} value={slug} onChange={e => {
            setSlugTouched(true);
            setSlug(e.target.value.toLowerCase());
          }} />
        </label>
        <div className="form-grid">
          <label>Brand *
            <input required maxLength={120} value={brand} onChange={e => setBrand(e.target.value)} />
          </label>
          <label>Category *
            <select required value={categoryId} onChange={e => setCategoryId(e.target.value)}>
              {categories.map(cat => (
                <option key={cat._id} value={cat._id}>{cat.name}</option>
              ))}
            </select>
          </label>
        </div>
        <label>Description *
          <textarea required rows={3} maxLength={4000} value={description}
            onChange={e => setDescription(e.target.value)} />
        </label>
        <label>Tags (comma-separated)
          <input value={tagsText} placeholder="wireless, audio, pro"
            onChange={e => setTagsText(e.target.value)} />
        </label>
        <label className="checkbox-line">
          <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} />
          Active in storefront
        </label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button type="submit" className="action fill-cyan" disabled={busy} aria-busy={busy}>
          {busy ? 'Saving…' : isEdit ? 'Save product' : 'Create product'}
        </button>
      </form>
    </Modal>
  );
}

function VariantModal({ initial, products, defaultProductId, onClose, onSaved }) {
  const notify = useToast();
  const isEdit = Boolean(initial?._id);
  const [productId, setProductId] = useState(
    initial?.productId?._id ?? initial?.productId ?? defaultProductId ?? products[0]?._id ?? '',
  );
  const [sku, setSku] = useState(initial?.sku ?? '');
  const [priceInr, setPriceInr] = useState(initial ? (initial.priceCents / 100).toFixed(2) : '');
  const [compareAtInr, setCompareAtInr] = useState(
    initial?.compareAtCents ? (initial.compareAtCents / 100).toFixed(2) : '',
  );
  const [stockQty, setStockQty] = useState(String(initial?.stockQty ?? 0));
  const [lowStockThreshold, setLowStockThreshold] = useState(String(initial?.lowStockThreshold ?? 3));
  const [attrs, setAttrs] = useState(() => {
    const entries = Object.entries(initial?.attributes ?? {});
    return entries.length ? entries.map(([k, v]) => ({ k, v })) : [{ k: 'color', v: '' }];
  });
  const [imagesText, setImagesText] = useState((initial?.images ?? []).join('\n'));
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError('');

    const priceCents = toPaise(priceInr);
    if (!Number.isSafeInteger(priceCents) || priceCents <= 0) {
      setError('Enter a positive price in INR.');
      return;
    }
    const hasCompare = compareAtInr.trim() !== '';
    const compareAtCents = hasCompare ? toPaise(compareAtInr) : null;
    if (hasCompare && (!Number.isSafeInteger(compareAtCents) || compareAtCents < priceCents)) {
      setError('Compare-at price must be greater than or equal to selling price.');
      return;
    }

    const parsedStock = Number(stockQty);
    const parsedThresh = Number(lowStockThreshold);
    if (!Number.isSafeInteger(parsedStock) || parsedStock < 0
      || !Number.isSafeInteger(parsedThresh) || parsedThresh < 0) {
      setError('Stock and threshold must be non-negative whole numbers.');
      return;
    }

    const attributes = {};
    for (const { k, v } of attrs) {
      const key = k.trim().toLowerCase();
      const val = v.trim();
      if (!key && !val) continue;
      if (!/^[a-z][a-z0-9_-]{0,39}$/.test(key) || !val) {
        setError('Attribute keys must be lowercase letters/numbers/hyphens and values cannot be empty.');
        return;
      }
      attributes[key] = val;
    }

    const images = imagesText.split('\n').map(s => s.trim()).filter(Boolean);
    if (!images.length) {
      setError('Add at least one image URL.');
      return;
    }

    setBusy(true);
    try {
      if (isEdit) {
        await apiRequest(`admin/variants/${initial._id}`, {
          method: 'PATCH',
          body: {
            sku: sku.trim().toUpperCase(),
            attributes,
            priceCents,
            compareAtCents,
            stockQty: parsedStock,
            lowStockThreshold: parsedThresh,
            images,
            isActive,
          },
        });
        notify(`Updated variant ${sku.trim().toUpperCase()}.`);
      } else {
        await apiRequest('admin/variants', {
          method: 'POST',
          body: {
            productId,
            sku: sku.trim().toUpperCase(),
            attributes,
            priceCents,
            ...(compareAtCents !== null && { compareAtCents }),
            stockQty: parsedStock,
            lowStockThreshold: parsedThresh,
            images,
            isActive,
          },
        });
        notify(`Created variant ${sku.trim().toUpperCase()}.`);
      }
      onSaved();
      onClose();
    } catch (failure) {
      setError(failure.message || 'Could not save variant.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={isEdit ? 'Edit SKU variant' : 'New SKU variant'} onClose={onClose}>
      <form className="modal-form" onSubmit={submit}>
        {!isEdit && (
          <label>Product *
            <select required value={productId} onChange={e => setProductId(e.target.value)}>
              {products.map(p => (
                <option key={p._id} value={p._id}>{p.title}</option>
              ))}
            </select>
          </label>
        )}
        <label>SKU *
          <input required maxLength={64} placeholder="VNT-SKU-BLK" value={sku}
            onChange={e => setSku(e.target.value.toUpperCase())} />
        </label>
        <div className="form-grid">
          <label>Price (INR) *
            <input required type="number" step="0.01" min="0.01" value={priceInr}
              onChange={e => setPriceInr(e.target.value)} />
          </label>
          <label>Compare-at (INR)
            <input type="number" step="0.01" min="0.01" placeholder="Optional" value={compareAtInr}
              onChange={e => setCompareAtInr(e.target.value)} />
          </label>
          <label>Stock Qty *
            <input required type="number" min={initial?.reservedQty ?? 0} step="1" value={stockQty}
              onChange={e => setStockQty(e.target.value)} />
          </label>
          <label>Low-stock threshold *
            <input required type="number" min="0" step="1" value={lowStockThreshold}
              onChange={e => setLowStockThreshold(e.target.value)} />
          </label>
        </div>

        <div className="attr-editor">
          <div className="attr-editor-head">
            <span>Attributes</span>
            <button type="button" className="text-action"
              onClick={() => setAttrs(list => [...list, { k: '', v: '' }])}>
              <Plus size={14} /> Add option
            </button>
          </div>
          {attrs.map((pair, idx) => (
            <div key={idx} className="attr-row">
              <input aria-label={'Attribute name ' + (idx + 1)} placeholder="key (e.g. color)" value={pair.k}
                onChange={e => setAttrs(list => list.map((r, i) => i === idx ? { ...r, k: e.target.value } : r))} />
              <input aria-label={'Attribute value ' + (idx + 1)} placeholder="value (e.g. Black)" value={pair.v}
                onChange={e => setAttrs(list => list.map((r, i) => i === idx ? { ...r, v: e.target.value } : r))} />
              <button type="button" aria-label="Remove attribute"
                onClick={() => setAttrs(list => list.filter((_, i) => i !== idx))}>
                <X size={15} />
              </button>
            </div>
          ))}
        </div>

        <label>Image URLs (one per line) *
          <textarea required rows={3} placeholder="https://cdn.dummyjson.com/..."
            value={imagesText} onChange={e => setImagesText(e.target.value)} />
        </label>
        <label className="checkbox-line">
          <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} />
          Active variant
        </label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button type="submit" className="action fill-cyan" disabled={busy} aria-busy={busy}>
          {busy ? 'Saving…' : isEdit ? 'Save variant' : 'Create variant'}
        </button>
      </form>
    </Modal>
  );
}

function CategoryModal({ initial, categories, onClose, onSaved }) {
  const notify = useToast();
  const isEdit = Boolean(initial?._id);
  const [name, setName] = useState(initial?.name ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [parentId, setParentId] = useState(initial?.parentId ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError('');
    const cleanSlug = slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
      setError('Slug must use lowercase letters, numbers, and hyphens.');
      return;
    }
    const body = {
      name: name.trim(),
      slug: cleanSlug,
      parentId: parentId || null,
    };
    setBusy(true);
    try {
      if (isEdit) {
        await apiRequest(`admin/categories/${initial._id}`, { method: 'PATCH', body });
        notify(`Updated category ${body.name}.`);
      } else {
        await apiRequest('admin/categories', { method: 'POST', body });
        notify(`Created category ${body.name}.`);
      }
      onSaved();
      onClose();
    } catch (failure) {
      setError(failure.message || 'Could not save category.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={isEdit ? 'Edit category' : 'New category'} onClose={onClose}>
      <form className="modal-form" onSubmit={submit}>
        <label>Name *
          <input required maxLength={120} value={name} onChange={e => {
            const val = e.target.value;
            setName(val);
            if (!slugTouched) setSlug(slugify(val));
          }} />
        </label>
        <label>Slug *
          <input required maxLength={120} value={slug} onChange={e => {
            setSlugTouched(true);
            setSlug(e.target.value.toLowerCase());
          }} />
        </label>
        <label>Parent category
          <select value={parentId} onChange={e => setParentId(e.target.value)}>
            <option value="">None (top-level department)</option>
            {categories.filter(c => c._id !== initial?._id).map(cat => (
              <option key={cat._id} value={cat._id}>{cat.name}</option>
            ))}
          </select>
        </label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button type="submit" className="action fill-cyan" disabled={busy} aria-busy={busy}>
          {busy ? 'Saving…' : isEdit ? 'Save category' : 'Create category'}
        </button>
      </form>
    </Modal>
  );
}

export function ProductsAdmin() {
  const notify = useToast();
  const [tab, setTab] = useState('products'); // 'products' | 'variants' | 'categories'
  const [categories, setCategories] = useState([]);
  const [productsData, setProductsData] = useState(null);
  const [variantsData, setVariantsData] = useState(null);
  const [allProducts, setAllProducts] = useState([]);

  const [prodQInput, setProdQInput] = useState('');
  const [prodQ, setProdQ] = useState('');
  const [prodPage, setProdPage] = useState(1);

  const [varQInput, setVarQInput] = useState('');
  const [varQ, setVarQ] = useState('');
  const [varProdId, setVarProdId] = useState('');
  const [varPage, setVarPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const [prodModal, setProdModal] = useState(null); // null | {} | product
  const [varModal, setVarModal] = useState(null);
  const [catModal, setCatModal] = useState(null);

  const loadBase = useCallback(async () => {
    const [catRes, allProdRes] = await Promise.all([
      apiRequest('admin/categories'),
      apiRequest('admin/products?page=1'),
    ]);
    setCategories(catRes.categories ?? []);
    setAllProducts(allProdRes.products ?? []);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      await loadBase();
      if (tab === 'products') {
        const qs = new URLSearchParams({ page: String(prodPage), ...(prodQ && { q: prodQ }) });
        setProductsData(await apiRequest('admin/products?' + qs.toString()));
      } else if (tab === 'variants') {
        const qs = new URLSearchParams({
          page: String(varPage),
          ...(varProdId && { productId: varProdId }),
          ...(varQ && { q: varQ }),
        });
        setVariantsData(await apiRequest('admin/variants?' + qs.toString()));
      }
    } catch (failure) {
      setError(failure.message || 'Could not load catalog admin data.');
    } finally {
      setLoading(false);
    }
  }, [tab, prodPage, prodQ, varPage, varProdId, varQ, loadBase]);

  useEffect(() => {
    load();
  }, [load]);

  async function removeProduct(product) {
    if (busyId) return;
    setBusyId(product._id);
    try {
      const res = await apiRequest(`admin/products/${product._id}`, { method: 'DELETE' });
      notify(res.retired ? `Retired ${product.title} (referenced by orders/reviews).` : `Deleted ${product.title}.`);
      load();
    } catch (failure) {
      notify(failure.message || 'Could not remove product.', 'warning');
    } finally {
      setBusyId('');
    }
  }

  async function removeVariant(variant) {
    if (busyId) return;
    setBusyId(variant._id);
    try {
      const res = await apiRequest(`admin/variants/${variant._id}`, { method: 'DELETE' });
      notify(res.retired ? `Retired ${variant.sku} (referenced in orders).` : `Deleted ${variant.sku}.`);
      load();
    } catch (failure) {
      notify(failure.message || 'Could not remove variant.', 'warning');
    } finally {
      setBusyId('');
    }
  }

  async function removeCategory(cat) {
    if (busyId) return;
    setBusyId(cat._id);
    try {
      await apiRequest(`admin/categories/${cat._id}`, { method: 'DELETE' });
      notify(`Deleted category ${cat.name}.`);
      load();
    } catch (failure) {
      notify(failure.message || 'Could not delete category.', 'warning');
    } finally {
      setBusyId('');
    }
  }

  const catNames = new Map(categories.map(c => [c._id, c.name]));

  return (
    <section className="dash-section">
      <div className="dash-header">
        <div>
          <div className="eyebrow">Administration</div>
          <h1>Catalog &amp; SKUs<span>.</span></h1>
        </div>
        <div className="dash-header-actions">
          {tab === 'products' && (
            <button type="button" className="action fill-cyan compact-btn" disabled={!categories.length}
              onClick={() => setProdModal({})}>
              <Plus size={16} /> New product
            </button>
          )}
          {tab === 'variants' && (
            <button type="button" className="action fill-cyan compact-btn" disabled={!allProducts.length}
              onClick={() => setVarModal({})}>
              <Plus size={16} /> New variant
            </button>
          )}
          {tab === 'categories' && (
            <button type="button" className="action fill-cyan compact-btn"
              onClick={() => setCatModal({})}>
              <Plus size={16} /> New category
            </button>
          )}
        </div>
      </div>

      <div className="filter-pills" role="tablist" aria-label="Catalog sections">
        <button type="button" role="tab" aria-selected={tab === 'products'}
          className={'filter-pill' + (tab === 'products' ? ' active' : '')}
          onClick={() => setTab('products')}>Products</button>
        <button type="button" role="tab" aria-selected={tab === 'variants'}
          className={'filter-pill' + (tab === 'variants' ? ' active' : '')}
          onClick={() => setTab('variants')}>SKU Variants</button>
        <button type="button" role="tab" aria-selected={tab === 'categories'}
          className={'filter-pill' + (tab === 'categories' ? ' active' : '')}
          onClick={() => setTab('categories')}>Categories</button>
      </div>

      {tab === 'products' && (
        <div className="dash-toolbar">
          <form className="dash-search" onSubmit={e => { e.preventDefault(); setProdQ(prodQInput.trim()); setProdPage(1); }}>
            <Search size={16} />
            <input type="search" aria-label="Search products" placeholder="Search products by title, slug, or brand…"
              value={prodQInput} onChange={e => setProdQInput(e.target.value)} />
            <button type="submit">Search</button>
          </form>
        </div>
      )}

      {tab === 'variants' && (
        <div className="dash-toolbar">
          <form className="dash-search" onSubmit={e => { e.preventDefault(); setVarQ(varQInput.trim()); setVarPage(1); }}>
            <Search size={16} />
            <input type="search" aria-label="Search products" placeholder="Search SKU…"
              value={varQInput} onChange={e => setVarQInput(e.target.value)} />
            <button type="submit">Search</button>
          </form>
          <select aria-label="Filter by product" value={varProdId}
            onChange={e => { setVarProdId(e.target.value); setVarPage(1); }}>
            <option value="">All products</option>
            {allProducts.map(p => (
              <option key={p._id} value={p._id}>{p.title}</option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <div className="dash-skeletons" role="status" aria-label="Loading catalog data">
          <Skeleton height="3.2rem" />
          <Skeleton height="14rem" />
        </div>
      ) : error ? (
        <div className="commerce-empty" role="alert">
          <AlertTriangle size={24} />
          <p>{error}</p>
          <button type="button" className="action" onClick={load}><RotateCw size={16} /> Retry</button>
        </div>
      ) : tab === 'products' ? (
        !productsData?.products?.length ? (
          <div className="commerce-empty">
            <StatusIcon name="tag" size={76} />
            <h2>No products found</h2>
          </div>
        ) : (
          <>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Products">
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th className="num">SKUs</th>
                    <th className="num">Min price</th>
                    <th className="num">Total stock</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {productsData.products.map(p => (
                    <tr key={p._id}>
                      <td data-label="Product">
                        <div className="table-primary">
                          <strong>{p.title}</strong>
                          <small>{p.brand} · /{p.slug}</small>
                        </div>
                      </td>
                      <td data-label="Category">{p.categoryName || '—'}</td>
                      <td data-label="SKUs" className="num">{p.variantCount}</td>
                      <td data-label="Min price" className="num">{p.minPriceCents ? formatMoney(p.minPriceCents) : '—'}</td>
                      <td data-label="Total stock" className="num">{p.totalStockQty}</td>
                      <td data-label="Status">
                        <span className={'tag-pill ' + (p.isActive ? 'status-paid' : 'status-cancelled')}>
                          {p.isActive ? 'Active' : 'Retired'}
                        </span>
                      </td>
                      <td data-label="Actions">
                        <div className="table-actions">
                          <button type="button" className="btn-secondary" onClick={() => setProdModal(p)}>
                            <Edit3 size={14} /> Edit
                          </button>
                          <button type="button" className="btn-secondary" onClick={() => {
                            setVarProdId(p._id);
                            setVarPage(1);
                            setTab('variants');
                          }}>
                            <Layers size={14} /> SKUs
                          </button>
                          <button type="button" className="btn-danger-outline"
                            disabled={busyId === p._id} onClick={() => removeProduct(p)}>
                            <Trash2 size={14} /> {p.isActive ? 'Retire/Del' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={prodPage} totalPages={productsData.totalPages} change={setProdPage} />
          </>
        )
      ) : tab === 'variants' ? (
        !variantsData?.variants?.length ? (
          <div className="commerce-empty">
            <StatusIcon name="package" size={76} />
            <h2>No variants found</h2>
          </div>
        ) : (
          <>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="SKU variants">
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Attributes</th>
                    <th className="num">Price</th>
                    <th className="num">Stock / Res.</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {variantsData.variants.map(v => (
                    <tr key={v._id}>
                      <td data-label="SKU"><code>{v.sku}</code></td>
                      <td data-label="Product">{v.productId?.title || '—'}</td>
                      <td data-label="Attributes">{formatAttributes(v.attributes) || 'Standard'}</td>
                      <td data-label="Price" className="num">{formatMoney(v.priceCents)}</td>
                      <td data-label="Stock / Res." className="num">{v.stockQty} / {v.reservedQty}</td>
                      <td data-label="Status">
                        <span className={'tag-pill ' + (v.isActive ? 'status-paid' : 'status-cancelled')}>
                          {v.isActive ? 'Active' : 'Retired'}
                        </span>
                      </td>
                      <td data-label="Actions">
                        <div className="table-actions">
                          <button type="button" className="btn-secondary" onClick={() => setVarModal(v)}>
                            <Edit3 size={14} /> Edit
                          </button>
                          <button type="button" className="btn-danger-outline"
                            disabled={busyId === v._id} onClick={() => removeVariant(v)}>
                            <Trash2 size={14} /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={varPage} totalPages={variantsData.totalPages} change={setVarPage} />
          </>
        )
      ) : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Categories">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Slug</th>
                <th>Parent</th>
                <th className="num">Products</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map(cat => (
                <tr key={cat._id}>
                  <td data-label="Name"><strong>{cat.name}</strong></td>
                  <td data-label="Slug"><code>{cat.slug}</code></td>
                  <td data-label="Parent">{cat.parentId ? (catNames.get(cat.parentId) ?? '—') : 'Top-level'}</td>
                  <td data-label="Products" className="num">{cat.productCount ?? 0}</td>
                  <td data-label="Actions">
                    <div className="table-actions">
                      <button type="button" className="btn-secondary" onClick={() => setCatModal(cat)}>
                        <Edit3 size={14} /> Edit
                      </button>
                      <button type="button" className="btn-danger-outline"
                        disabled={busyId === cat._id} onClick={() => removeCategory(cat)}>
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {prodModal && (
        <ProductModal initial={prodModal._id ? prodModal : null} categories={categories}
          onClose={() => setProdModal(null)} onSaved={load} />
      )}
      {varModal && (
        <VariantModal initial={varModal._id ? varModal : null} products={allProducts}
          defaultProductId={varProdId} onClose={() => setVarModal(null)} onSaved={load} />
      )}
      {catModal && (
        <CategoryModal initial={catModal._id ? catModal : null} categories={categories}
          onClose={() => setCatModal(null)} onSaved={load} />
      )}
    </section>
  );
}
