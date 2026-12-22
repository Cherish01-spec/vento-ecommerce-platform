import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RotateCw, Search } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { apiRequest } from '../auth/api';
import { Pagination } from '../catalog/Products';
import { StatusIcon, Skeleton, useToast } from '../components/ui';

export function UsersAdmin() {
  const { user: currentUser } = useAuth();
  const notify = useToast();
  const [role, setRole] = useState('');
  const [isActive, setIsActive] = useState('');
  const [queryInput, setQueryInput] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        page: String(page),
        ...(role && { role }),
        ...(isActive && { isActive }),
        ...(q && { q }),
      });
      const res = await apiRequest('admin/users?' + qs.toString());
      setData(res);
    } catch (failure) {
      setError(failure.message || 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, [role, isActive, q, page]);

  useEffect(() => {
    load();
  }, [load]);

  async function patchUser(target, body, successMsg) {
    if (busyId) return;
    setBusyId(target._id);
    try {
      const { user: updated } = await apiRequest(`admin/users/${target._id}`, {
        method: 'PATCH',
        body,
      });
      setData(prev => prev ? {
        ...prev,
        users: prev.users.map(u => (u._id === updated._id ? updated : u)),
      } : prev);
      notify(successMsg);
    } catch (failure) {
      notify(failure.message || 'Could not update user.', 'warning');
    } finally {
      setBusyId('');
    }
  }

  return (
    <section className="dash-section">
      <div className="dash-header">
        <div>
          <div className="eyebrow">Administration</div>
          <h1>Users &amp; roles<span>.</span></h1>
        </div>
        <button type="button" className="btn-secondary" onClick={load}>
          <RotateCw size={15} /> Refresh
        </button>
      </div>

      <div className="dash-toolbar">
        <form className="dash-search" onSubmit={e => { e.preventDefault(); setQ(queryInput.trim()); setPage(1); }}>
          <Search size={16} />
          <input type="search" aria-label="Search users" placeholder="Search name or email…"
            value={queryInput} onChange={e => setQueryInput(e.target.value)} />
          <button type="submit">Search</button>
        </form>

        <div className="dash-filters-inline">
          <select aria-label="Filter by role" value={role}
            onChange={e => { setRole(e.target.value); setPage(1); }}>
            <option value="">All roles</option>
            <option value="CUSTOMER">Customer</option>
            <option value="STAFF">Staff</option>
            <option value="ADMIN">Admin</option>
          </select>
          <select aria-label="Filter by account status" value={isActive}
            onChange={e => { setIsActive(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Disabled</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="dash-skeletons" role="status" aria-label="Loading users">
          <Skeleton height="3.2rem" />
          <Skeleton height="12rem" />
        </div>
      ) : error ? (
        <div className="commerce-empty" role="alert">
          <AlertTriangle size={24} />
          <p>{error}</p>
          <button type="button" className="action" onClick={load}><RotateCw size={16} /> Retry</button>
        </div>
      ) : !data?.users?.length ? (
        <div className="commerce-empty">
          <StatusIcon name="user" size={76} />
          <h2>No users found</h2>
        </div>
      ) : (
        <>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Users">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Type</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {data.users.map(u => {
                  const isSelf = String(currentUser?._id) === String(u._id)
                    || currentUser?.email === u.email;
                  return (
                    <tr key={u._id}>
                      <td data-label="User">
                        <div className="table-primary">
                          <strong>{u.name}{isSelf ? ' (You)' : ''}</strong>
                          <small>{u.email}</small>
                        </div>
                      </td>
                      <td data-label="Role">
                        <select aria-label={`Role for ${u.email}`}
                          value={u.role}
                          disabled={isSelf || busyId === u._id}
                          onChange={e => patchUser(u, { role: e.target.value }, `Updated ${u.email} to ${e.target.value}.`)}>
                          <option value="CUSTOMER">CUSTOMER</option>
                          <option value="STAFF">STAFF</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td data-label="Status">
                        <button type="button"
                          className={'tag-pill toggle-pill ' + (u.isActive ? 'status-paid' : 'status-cancelled')}
                          disabled={isSelf || busyId === u._id}
                          onClick={() => patchUser(
                            u,
                            { isActive: !u.isActive },
                            `${u.email} ${u.isActive ? 'disabled' : 'activated'}.`,
                          )}>
                          {u.isActive ? 'Active' : 'Disabled'}
                        </button>
                      </td>
                      <td data-label="Type">{u.isDemo ? <span className="tag-pill">Demo</span> : 'Standard'}</td>
                      <td data-label="Joined">{u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-US') : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={data.totalPages} change={setPage} />
        </>
      )}
    </section>
  );
}
