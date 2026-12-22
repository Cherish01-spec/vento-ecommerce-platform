import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, Boxes, Edit3, LogOut, Plus,
  RotateCw, ShieldCheck, Star, Trash2, X,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { apiRequest } from './api';
import { roles } from './roles';
import { StatusIcon, Skeleton, useToast } from '../components/ui';

const emptyForm = {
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

export function Account() {
  const { user, logout } = useAuth();
  const notify = useToast();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');

  const [addresses, setAddresses] = useState([]);
  const [loadingAddr, setLoadingAddr] = useState(true);
  const [addrError, setAddrError] = useState('');
  const [editingId, setEditingId] = useState(null); // null = closed, 'new' = add, id = edit
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');

  const loadAddresses = useCallback(async () => {
    setLoadingAddr(true);
    setAddrError('');
    try {
      const data = await apiRequest('addresses');
      setAddresses(data.addresses ?? []);
    } catch (failure) {
      setAddrError(failure.message || 'Could not load addresses.');
    } finally {
      setLoadingAddr(false);
    }
  }, []);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  async function signOut() {
    setSigningOut(true);
    setSignOutError('');
    try {
      await logout();
      notify('You’re logged out.');
    } catch (failure) {
      setSignOutError(failure.message);
      setSigningOut(false);
    }
  }

  function openNew() {
    setEditingId('new');
    setForm({ ...emptyForm, isDefault: addresses.length === 0 });
    setFormError('');
  }

  function openEdit(addr) {
    setEditingId(addr._id);
    setForm({
      label: addr.label ?? '',
      recipientName: addr.recipientName ?? '',
      phone: addr.phone ?? '',
      line1: addr.line1 ?? '',
      line2: addr.line2 ?? '',
      city: addr.city ?? '',
      state: addr.state ?? '',
      postalCode: addr.postalCode ?? '',
      country: addr.country ?? 'IN',
      isDefault: Boolean(addr.isDefault),
    });
    setFormError('');
  }

  async function handleSaveAddress(event) {
    event.preventDefault();
    if (saving) return;
    setFormError('');

    const payload = {
      ...(form.label.trim() && { label: form.label.trim() }),
      recipientName: form.recipientName.trim(),
      phone: form.phone.trim(),
      line1: form.line1.trim(),
      ...(form.line2.trim() && { line2: form.line2.trim() }),
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: form.postalCode.trim(),
      country: form.country.trim(),
      isDefault: Boolean(form.isDefault),
    };

    if (!payload.recipientName || !payload.line1 || !payload.city || !payload.state
      || !payload.postalCode || !payload.country) {
      setFormError('Fill in all required address fields.');
      return;
    }
    if (!/^[+\d ()-]{5,30}$/.test(payload.phone) || !/\d/.test(payload.phone)) {
      setFormError('Enter a valid phone number (5–30 digits/characters).');
      return;
    }

    setSaving(true);
    try {
      if (editingId === 'new') {
        await apiRequest('addresses', { method: 'POST', body: payload });
        notify('Address added.');
      } else {
        await apiRequest('addresses/' + editingId, { method: 'PATCH', body: payload });
        notify('Address updated.');
      }
      setEditingId(null);
      setForm(emptyForm);
      await loadAddresses();
    } catch (failure) {
      setFormError(failure.message || 'Could not save address.');
    } finally {
      setSaving(false);
    }
  }

  async function setDefault(id) {
    if (busyId) return;
    setBusyId(id);
    try {
      await apiRequest('addresses/' + id, { method: 'PATCH', body: { isDefault: true } });
      notify('Default shipping address updated.');
      await loadAddresses();
    } catch (failure) {
      notify(failure.message || 'Could not update default address.', 'warning');
    } finally {
      setBusyId('');
    }
  }

  async function deleteAddress(id) {
    if (busyId) return;
    setBusyId(id);
    try {
      await apiRequest('addresses/' + id, { method: 'DELETE' });
      notify('Address removed.');
      await loadAddresses();
    } catch (failure) {
      notify(failure.message || 'Could not remove address.', 'warning');
    } finally {
      setBusyId('');
    }
  }

  return (
    <main className="wrap commerce-page">
      <div className="commerce-heading">
        <div>
          <div className="eyebrow">{roles[user.role].label} access</div>
          <h1>My account<span>.</span></h1>
        </div>
        <button type="button" className="btn-secondary" onClick={signOut} disabled={signingOut}>
          <LogOut size={16} /> {signingOut ? 'Logging out…' : 'Log out'}
        </button>
      </div>

      {signOutError && (
        <div className="commerce-banner warn" role="alert">
          <AlertTriangle size={17} /> <span>{signOutError}</span>
        </div>
      )}

      <div className="account-grid">
        <section className="checkout-card account-profile" aria-labelledby="profile-heading">
          <div className="card-header">
            <h2 id="profile-heading">Profile</h2>
            <span className={'tag-pill role-' + user.role.toLowerCase()}>{roles[user.role].label}</span>
          </div>

          <div className="profile-meta">
            <div>
              <small>Name</small>
              <strong>{user.name}</strong>
            </div>
            <div>
              <small>Email</small>
              <strong>{user.email}</strong>
            </div>
          </div>

          <div className="account-shortcuts">
            <Link className="shortcut-tile" to="/orders">
              <StatusIcon name="package" size={32} />
              <span><strong>Orders</strong><small>Track, cancel &amp; download PDF receipts</small></span>
              <ArrowRight size={16} />
            </Link>
            <Link className="shortcut-tile" to="/wishlist">
              <StatusIcon name="heart" size={32} />
              <span><strong>Wishlist</strong><small>Saved products</small></span>
              <ArrowRight size={16} />
            </Link>
            {user.role !== 'CUSTOMER' && (
              <Link className="shortcut-tile" to="/dashboard/inventory">
                <Boxes size={18} />
                <span><strong>Staff Dashboard</strong><small>Inventory &amp; order fulfillment</small></span>
                <ArrowRight size={16} />
              </Link>
            )}
            {user.role === 'ADMIN' && (
              <Link className="shortcut-tile" to="/dashboard/analytics">
                <ShieldCheck size={18} />
                <span><strong>Admin Console</strong><small>Catalog, coupons, users &amp; analytics</small></span>
                <ArrowRight size={16} />
              </Link>
            )}
          </div>
        </section>

        <section className="checkout-card" aria-labelledby="addresses-heading">
          <div className="card-header">
            <h2 id="addresses-heading"><StatusIcon name="pin" size={32} /> Saved addresses</h2>
            {editingId === null ? (
              <button type="button" className="text-action" onClick={openNew}>
                <Plus size={16} /> Add address
              </button>
            ) : (
              <button type="button" className="text-action" onClick={() => setEditingId(null)}>
                <X size={16} /> Cancel
              </button>
            )}
          </div>

          {editingId !== null && (
            <form className="address-form" onSubmit={handleSaveAddress}>
              <h3>{editingId === 'new' ? 'New address' : 'Edit address'}</h3>
              <div className="form-grid">
                <label>Label (optional)
                  <input value={form.label} maxLength={120} placeholder="Home, Work…"
                    onChange={e => setForm(f => ({ ...f, label: e.target.value }))} />
                </label>
                <label>Recipient name *
                  <input required value={form.recipientName} maxLength={120} placeholder="Full name"
                    onChange={e => setForm(f => ({ ...f, recipientName: e.target.value }))} />
                </label>
                <label>Phone *
                  <input required value={form.phone} maxLength={30} placeholder="+91 XXXXX XXXXX"
                    onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
                </label>
                <label>Address line 1 *
                  <input required value={form.line1} maxLength={120} placeholder="Street address"
                    onChange={e => setForm(f => ({ ...f, line1: e.target.value }))} />
                </label>
                <label>Address line 2 (optional)
                  <input value={form.line2} maxLength={120} placeholder="Apt, suite"
                    onChange={e => setForm(f => ({ ...f, line2: e.target.value }))} />
                </label>
                <label>City *
                  <input required value={form.city} maxLength={120} placeholder="City"
                    onChange={e => setForm(f => ({ ...f, city: e.target.value }))} />
                </label>
                <label>State / Province *
                  <input required value={form.state} maxLength={120} placeholder="State"
                    onChange={e => setForm(f => ({ ...f, state: e.target.value }))} />
                </label>
                <label>Postal code *
                  <input required value={form.postalCode} maxLength={24} placeholder="PIN code"
                    onChange={e => setForm(f => ({ ...f, postalCode: e.target.value }))} />
                </label>
                <label>Country *
                  <input required value={form.country} maxLength={120} placeholder="IN"
                    onChange={e => setForm(f => ({ ...f, country: e.target.value }))} />
                </label>
              </div>
              <label className="checkbox-line">
                <input type="checkbox" checked={form.isDefault}
                  onChange={e => setForm(f => ({ ...f, isDefault: e.target.checked }))} />
                Default shipping address
              </label>
              {formError && <p className="field-error" role="alert">{formError}</p>}
              <div className="form-actions">
                <button type="submit" className="action" disabled={saving} aria-busy={saving}>
                  {saving ? 'Saving…' : 'Save address'}
                </button>
              </div>
            </form>
          )}

          {loadingAddr ? (
            <Skeleton height="8rem" />
          ) : addrError ? (
            <div className="commerce-banner warn" role="alert">
              <AlertTriangle size={17} /> <span>{addrError}</span>
              <button type="button" className="inline-fix" onClick={loadAddresses}>
                <RotateCw size={14} /> Retry
              </button>
            </div>
          ) : !addresses.length ? (
            <p className="summary-note">No saved addresses yet. Add one for faster checkout.</p>
          ) : (
            <div className="address-grid">
              {addresses.map(addr => (
                <article key={addr._id} className={'address-card' + (addr.isDefault ? ' selected' : '')}>
                  <div className="address-body">
                    <div className="address-top">
                      <strong>{addr.recipientName}</strong>
                      {addr.label && <span className="tag-pill">{addr.label}</span>}
                      {addr.isDefault && <span className="tag-pill default">Default</span>}
                    </div>
                    <p>{addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}</p>
                    <p>{addr.city}, {addr.state} {addr.postalCode}, {addr.country}</p>
                    <p>{addr.phone}</p>
                  </div>
                  <div className="address-card-actions">
                    {!addr.isDefault && (
                      <button type="button" className="text-action" disabled={busyId === addr._id}
                        onClick={() => setDefault(addr._id)}>
                        <Star size={14} /> Set default
                      </button>
                    )}
                    <button type="button" className="text-action" disabled={busyId === addr._id}
                      onClick={() => openEdit(addr)}>
                      <Edit3 size={14} /> Edit
                    </button>
                    <button type="button" className="remove-btn" disabled={busyId === addr._id}
                      onClick={() => deleteAddress(addr._id)}>
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
