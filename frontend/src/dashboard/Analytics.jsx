import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, BarChart3, Boxes, IndianRupee, PackageCheck, Receipt, RotateCw, ShoppingBag } from 'lucide-react';
import { apiRequest } from '../auth/api';
import { formatMoney } from '../commerce/format';
import { orderStatusLabels } from '../commerce/ordersApi';
import { Skeleton } from '../components/ui';

function RevenueTrendChart({ trend }) {
  if (!trend.length) {
    return <p className="chart-empty">No settled revenue recorded in this period yet.</p>;
  }

  const peak = Math.max(...trend.map(day => day.revenueCents));
  const points = trend.map((day, index) => ({
    ...day,
    x: trend.length === 1 ? 300 : 14 + 572 * index / (trend.length - 1),
    y: 156 - 136 * day.revenueCents / Math.max(peak, 1),
  }));
  const path = points.map(({ x, y }) => x + ',' + y).join(' ');
  const labels = [points[0]];
  if (points.length > 2) labels.push(points[Math.floor(points.length / 2)]);
  if (points.length > 1) labels.push(points.at(-1));

  return (
    <div className="chart-box">
      <div className="chart-scale">
        <span>Peak: {formatMoney(peak)}</span>
        <span>{trend.length} day{trend.length === 1 ? '' : 's'} with sales</span>
      </div>
      <svg viewBox="0 0 600 170" className="trend-svg" role="img" aria-label="Daily settled revenue chart">
        <desc>{points.map(day => `${day.date}: ${formatMoney(day.revenueCents)}`).join(', ')}</desc>
        <defs>
          <linearGradient id="revenue-shade" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".25" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="14" y1="156" x2="586" y2="156" className="chart-axis" />
        <line x1="14" y1="88" x2="586" y2="88" className="chart-grid" />
        <g className="trend-plot" data-dense={points.length > 35}>
          {points.length > 1 && <>
            <polygon points={'14,156 ' + path + ' 586,156'} fill="url(#revenue-shade)" />
            <polyline points={path} fill="none" stroke="currentColor" strokeLinejoin="round" />
          </>}
          {points.map(day => (
            <circle key={day.date} cx={day.x} cy={day.y} r={points.length > 35 ? 2 : 6}>
              <title>{`${day.date}: ${formatMoney(day.revenueCents)} (${day.orders} order${day.orders === 1 ? '' : 's'})`}</title>
            </circle>
          ))}
        </g>
      </svg>
      <div className="chart-dates">{labels.map(day => <span key={day.date}>{day.date.slice(5)}</span>)}</div>
    </div>
  );
}

export function Analytics() {
  const [days, setDays] = useState('30');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('admin/analytics?days=' + encodeURIComponent(days));
      setData(res);
    } catch (failure) {
      setError(failure.message || 'Could not load analytics.');
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  const summary = data?.summary;
  const totalStatusCount = (data?.ordersByStatus ?? []).reduce((s, r) => s + r.count, 0) || 1;
  const maxCategoryRev = Math.max(...(data?.topCategories ?? []).map(c => c.revenueCents), 1);

  return (
    <section className="dash-section">
      <div className="dash-header">
        <div>
          <div className="eyebrow">Administration</div>
          <h1>Store analytics<span>.</span></h1>
        </div>
        <div className="dash-header-actions">
          <select aria-label="Analytics time range" value={days} onChange={e => setDays(e.target.value)}>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last 365 days</option>
          </select>
          <button type="button" className="btn-secondary" onClick={load}>
            <RotateCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="dash-skeletons" role="status" aria-label="Loading analytics">
          <div className="kpi-grid">
            {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height="5.5rem" />)}
          </div>
          <Skeleton height="16rem" />
        </div>
      ) : error ? (
        <div className="commerce-empty" role="alert">
          <AlertTriangle size={24} />
          <p>{error}</p>
          <button type="button" className="action" onClick={load}><RotateCw size={16} /> Retry</button>
        </div>
      ) : (
        <>
          <div className="kpi-grid">
            {[
              ['Settled revenue', formatMoney(summary.totalRevenueCents), IndianRupee, 'accent'],
              ['Settled orders', summary.settledOrders, PackageCheck, 'info'],
              ['All orders', summary.totalOrders, ShoppingBag, 'violet'],
              ['Avg. order value', formatMoney(summary.avgOrderValueCents), Receipt, 'warning'],
              ['Active products', summary.activeProducts, Boxes, 'positive'],
              ['Low-stock SKUs', summary.lowStockVariants, AlertTriangle, 'negative'],
            ].map(([label, value, Icon, tone]) => (
              <article key={label} className="kpi-card" style={{ '--tone': 'var(--' + tone + ')' }}>
                <small><Icon size={18} aria-hidden="true" />{label}</small>
                <strong>{value}</strong>
              </article>
            ))}
          </div>

          <div className="analytics-grid">
            <section className="checkout-card chart-card" aria-labelledby="rev-trend-heading">
              <div className="card-header">
                <h2 id="rev-trend-heading"><BarChart3 size={19} /> Settled revenue trend</h2>
                <small className="muted-date">Uncancelled paid sales only</small>
              </div>
              <RevenueTrendChart trend={data.revenueTrend ?? []} />
            </section>

            <section className="checkout-card chart-card" aria-labelledby="status-breakdown-heading">
              <div className="card-header">
                <h2 id="status-breakdown-heading">Orders by status</h2>
              </div>
              {!(data.ordersByStatus ?? []).length ? (
                <p className="chart-empty">No orders recorded yet.</p>
              ) : (
                <div className="bar-list">
                  {data.ordersByStatus.map(row => {
                    const pct = Math.round((row.count / totalStatusCount) * 100);
                    return (
                      <div key={row.status} className="bar-row">
                        <div className="bar-row-top">
                          <span className={'tag-pill order-status-' + row.status.toLowerCase()}>
                            {orderStatusLabels[row.status] ?? row.status}
                          </span>
                          <span><strong>{row.count}</strong> ({pct}%) · {formatMoney(row.totalCents)}</span>
                        </div>
                        <div className="bar-track">
                          <div className={'bar-fill status-' + row.status.toLowerCase()} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="checkout-card chart-card chart-wide" aria-labelledby="top-cat-heading">
              <div className="card-header">
                <h2 id="top-cat-heading">Top categories</h2>
              </div>
              {!(data.topCategories ?? []).length ? (
                <p className="chart-empty">No settled category sales yet.</p>
              ) : (
                <div className="bar-list">
                  {data.topCategories.map(cat => {
                    const pct = Math.max(4, Math.round((cat.revenueCents / maxCategoryRev) * 100));
                    return (
                      <div key={cat.categoryId} className="bar-row">
                        <div className="bar-row-top">
                          <strong>{cat.name}</strong>
                          <span>
                            {cat.unitsSold} unit{cat.unitsSold === 1 ? '' : 's'} · {cat.orderCount} order{cat.orderCount === 1 ? '' : 's'} · <strong>{formatMoney(cat.revenueCents)}</strong>
                          </span>
                        </div>
                        <div className="bar-track">
                          <div className="bar-fill cat-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </section>
  );
}
