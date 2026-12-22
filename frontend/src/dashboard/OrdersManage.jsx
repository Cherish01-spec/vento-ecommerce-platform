import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, Download, ExternalLink, MapPin, RotateCw, Search, Truck } from 'lucide-react';
import { apiRequest } from '../auth/api';
import { Pagination } from '../catalog/Products';
import { formatMoney } from '../commerce/format';
import {
  downloadOrderInvoice, orderStatusLabels, paymentMethodLabels, paymentStatusLabels,
} from '../commerce/ordersApi';
import { saveStaffTrackingNote } from '../commerce/tracking';
import { Modal, Skeleton, StatusIcon, useToast } from '../components/ui';

const statusOptions = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING_PAYMENT', label: 'Pending payment' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const HUB_PRESETS = [
  { label: 'Bhubaneswar Godown', hubCode: 'BBI-GDN-01', location: 'Bhubaneswar Odisha Regional Godown', milestone: '' },
  { label: 'Cuttack Transit Godown', hubCode: 'CTC-GDN-01', location: 'Cuttack Central Transit Godown', milestone: '' },
  { label: 'Visakhapatnam Hub', hubCode: 'VTZ-HUB-01', location: 'Visakhapatnam Coastal Transit Hub', milestone: '' },
  { label: 'Out for Delivery', hubCode: '', location: 'Local Delivery Station', milestone: 'OUT_FOR_DELIVERY' },
];

export function OrdersManage() {
  const notify = useToast();
  const [status, setStatus] = useState('');
  const [queryInput, setQueryInput] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [downloading, setDownloading] = useState('');
  const [trackingModal, setTrackingModal] = useState(null);
  const [hubCode, setHubCode] = useState('');
  const [hubLocation, setHubLocation] = useState('');
  const [hubNote, setHubNote] = useState('');
  const [hubMilestone, setHubMilestone] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        page: String(page),
        ...(status && { status }),
        ...(q && { q }),
      });
      const res = await apiRequest('staff/orders?' + qs.toString());
      setData(res);
    } catch (failure) {
      setError(failure.message || 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }, [status, q, page]);

  useEffect(() => {
    load();
  }, [load]);

  function openTransitionModal(order, nextStatus, mode = 'STATUS') {
    const city = order.shippingAddressSnapshot?.city;
    setTrackingModal({ order, nextStatus, mode });
    setHubCode('');
    if (mode === 'HUB_ONLY') {
      setHubLocation(city ? `${city} Regional Transit Hub` : 'Regional Logistics Hub');
      setHubNote('');
      setHubMilestone('');
    } else if (nextStatus === 'SHIPPED') {
      setHubLocation(city ? `${city} Regional Transit Hub` : 'Vento Dispatch Hub · Bengaluru, KA');
      setHubNote('Package dispatched and en route to destination facility.');
      setHubMilestone('');
    } else {
      setHubLocation(city ? `${city} Local Delivery Center` : 'Destination Delivery Station');
      setHubNote('Delivered and signed for at recipient address.');
      setHubMilestone('');
    }
  }

  async function submitTrackingModal(event) {
    event.preventDefault();
    if (!trackingModal || busyId) return;
    const { order, nextStatus } = trackingModal;

    setBusyId(order._id);
    try {
      const { order: updated } = await apiRequest(`staff/orders/${order._id}/status`, {
        method: 'PATCH',
        body: {
          orderStatus: nextStatus,
          ...(hubCode && { hubCode }),
          ...(hubLocation.trim() && { location: hubLocation.trim() }),
          ...(hubNote.trim() && { note: hubNote.trim() }),
          ...(hubMilestone === 'OUT_FOR_DELIVERY' && { outForDelivery: true }),
        },
      });
      if (hubLocation.trim() || hubNote.trim() || hubMilestone) {
        saveStaffTrackingNote(order.orderNumber, {
          status: nextStatus,
          location: hubLocation,
          note: hubNote,
          milestone: hubMilestone,
        });
      }
      setData(prev => prev ? {
        ...prev,
        orders: prev.orders.map(o => (o._id === updated._id ? { ...o, ...updated } : o)),
      } : prev);
      notify(`Order ${order.orderNumber} updated.`);
      setTrackingModal(null);
    } catch (failure) {
      notify(failure.message || 'Could not update order status.', 'warning');
    } finally {
      setBusyId('');
    }
  }

  async function handleInvoice(orderNumber) {
    if (downloading) return;
    setDownloading(orderNumber);
    try {
      await downloadOrderInvoice(orderNumber);
      notify(`Downloaded invoice ${orderNumber}.`);
    } catch (failure) {
      notify(failure.message || 'Could not download invoice.', 'warning');
    } finally {
      setDownloading('');
    }
  }

  return (
    <section className="dash-section">
      <div className="dash-header">
        <div>
          <div className="eyebrow">Operations</div>
          <h1>Order fulfillment<span>.</span></h1>
        </div>
        <button type="button" className="btn-secondary" onClick={load}>
          <RotateCw size={15} /> Refresh
        </button>
      </div>

      <div className="dash-toolbar">
        <form className="dash-search" onSubmit={e => { e.preventDefault(); setQ(queryInput.trim()); setPage(1); }}>
          <Search size={16} />
          <input type="search" aria-label="Search orders" placeholder="Search order # (e.g. VNT-…)"
            value={queryInput} onChange={e => setQueryInput(e.target.value)} />
          <button type="submit">Search</button>
        </form>

        <select aria-label="Filter by order status" value={status}
          onChange={e => { setStatus(e.target.value); setPage(1); }}>
          {statusOptions.map(opt => (
            <option key={opt.value || 'all'} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="dash-skeletons" role="status" aria-label="Loading orders">
          <Skeleton height="3.2rem" />
          <Skeleton height="12rem" />
        </div>
      ) : error ? (
        <div className="commerce-empty" role="alert">
          <AlertTriangle size={24} />
          <p>{error}</p>
          <button type="button" className="action" onClick={load}><RotateCw size={16} /> Retry</button>
        </div>
      ) : !data?.orders?.length ? (
        <div className="commerce-empty">
          <StatusIcon name="package" size={76} />
          <h2>No orders found</h2>
          <p>Try clearing filters or wait for new customer orders.</p>
        </div>
      ) : (
        <>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Orders">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Items / Total</th>
                  <th>Payment</th>
                  <th>Order status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.orders.map(order => {
                  const unitCount = (order.items ?? []).reduce((s, i) => s + i.quantity, 0);
                  const date = order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-US', {
                    month: 'short', day: 'numeric',
                  }) : '';
                  const customerName = order.userId?.name || order.shippingAddressSnapshot?.recipientName || 'Customer';
                  const customerEmail = order.userId?.email || '';

                  return (
                    <tr key={order._id}>
                      <td data-label="Order #">
                        <div className="table-primary">
                          <Link className="table-inline-link"
                            to={'/orders/' + encodeURIComponent(order.orderNumber)}
                            state={{ order, fromDashboard: true }}>
                            <strong>{order.orderNumber}</strong>
                            <ExternalLink size={12} />
                          </Link>
                          <small>{date}</small>
                        </div>
                      </td>
                      <td data-label="Customer">
                        <div className="table-primary">
                          <strong>{customerName}</strong>
                          {customerEmail && <small>{customerEmail}</small>}
                        </div>
                      </td>
                      <td data-label="Items / Total">
                        <div className="table-primary">
                          <strong>{formatMoney(order.totalCents)}</strong>
                          <small>{unitCount} unit{unitCount === 1 ? '' : 's'}</small>
                        </div>
                      </td>
                      <td data-label="Payment">
                        <div className="table-primary">
                          <span>{paymentMethodLabels[order.paymentMethod] ?? order.paymentMethod}</span>
                          <small>{paymentStatusLabels[order.paymentStatus] ?? order.paymentStatus}</small>
                        </div>
                      </td>
                      <td data-label="Order status">
                        <span className={'tag-pill order-status-' + order.orderStatus.toLowerCase()}>
                          {orderStatusLabels[order.orderStatus] ?? order.orderStatus}
                        </span>
                      </td>
                      <td data-label="Actions">
                        <div className="table-actions">
                          {order.orderStatus === 'CONFIRMED' && (
                            <button type="button" className="btn-secondary"
                              disabled={busyId === order._id}
                              onClick={() => openTransitionModal(order, 'SHIPPED', 'STATUS')}>
                              <Truck size={14} /> Mark Shipped
                            </button>
                          )}
                          {order.orderStatus === 'SHIPPED' && (
                            <>
                              <button type="button" className="btn-secondary"
                                disabled={busyId === order._id}
                                onClick={() => openTransitionModal(order, 'SHIPPED', 'HUB_ONLY')}>
                                <MapPin size={14} /> Hub scan
                              </button>
                              <button type="button" className="action fill-lime compact-btn"
                                disabled={busyId === order._id}
                                onClick={() => openTransitionModal(order, 'DELIVERED', 'STATUS')}>
                                <Check size={14} /> Mark Delivered
                              </button>
                            </>
                          )}
                          <button type="button" className="btn-secondary"
                            disabled={downloading === order.orderNumber}
                            onClick={() => handleInvoice(order.orderNumber)}>
                            <Download size={14} /> PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={data.totalPages} change={setPage} />
        </>
      )}

      {trackingModal && (
        <Modal
          title={
            trackingModal.mode === 'HUB_ONLY'
              ? `Log transit scan · ${trackingModal.order.orderNumber}`
              : `Mark ${trackingModal.nextStatus.toLowerCase()} · ${trackingModal.order.orderNumber}`
          }
          onClose={() => setTrackingModal(null)}
        >
          <form className="modal-form" onSubmit={submitTrackingModal}>
            <div className="hub-presets" aria-label="Quick hub presets">
              {HUB_PRESETS.map(preset => (
                <button
                  key={preset.label}
                  type="button"
                  className={'filter-pill' + (hubLocation === preset.location && hubMilestone === preset.milestone ? ' active' : '')}
                  onClick={() => {
                    setHubCode(preset.hubCode || '');
                    setHubLocation(preset.location);
                    setHubMilestone(preset.milestone);
                    if (preset.milestone === 'OUT_FOR_DELIVERY') {
                      setHubNote('Package out for final-mile delivery with local courier.');
                    }
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <label>
              Current hub / facility location (optional)
              <input
                value={hubLocation}
                maxLength={120}
                placeholder="e.g. Mumbai Regional Transit Hub"
                onChange={e => setHubLocation(e.target.value)}
              />
            </label>

            <label>
              Customer tracking note (optional)
              <textarea
                rows={3}
                maxLength={300}
                placeholder="Add a clear hub scan or courier update shown on the customer tracking timeline…"
                value={hubNote}
                onChange={e => setHubNote(e.target.value)}
              />
            </label>

            <div className="modal-actions-row">
              <button type="button" className="btn-secondary" onClick={() => setTrackingModal(null)}>
                Cancel
              </button>
              <button
                type="submit"
                className="action fill-cyan"
                disabled={Boolean(busyId)}
                aria-busy={Boolean(busyId)}
              >
                {busyId
                  ? 'Updating…'
                  : trackingModal.mode === 'HUB_ONLY'
                    ? 'Post hub update'
                    : `Confirm ${trackingModal.nextStatus.toLowerCase()}`}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
