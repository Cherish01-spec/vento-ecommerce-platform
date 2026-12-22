const TRACKING_NOTES_KEY = 'vento_tracking_notes_v1';
const TRACKING_EVENT = 'vento:tracking-updated';

const METRO_PREFIXES = new Set(['110', '400', '411', '500', '600', '700', '380', '302', '682', '751', '752']);
const REMOTE_PREFIXES = new Set(['19', '79']);

const FALLBACK_CITY_COORDS = {
  bengaluru: [77.5946, 12.9716],
  bangalore: [77.5946, 12.9716],
  mumbai: [72.8777, 19.0760],
  'new delhi': [77.2090, 28.6139],
  delhi: [77.2090, 28.6139],
  hyderabad: [78.4867, 17.3850],
  chennai: [80.2707, 13.0827],
  kolkata: [88.3639, 22.5726],
  pune: [73.8567, 18.5204],
  ahmedabad: [72.5714, 23.0225],
  bhubaneswar: [85.8245, 20.2961],
  cuttack: [85.8830, 20.4625],
  balasore: [86.9335, 21.4942],
  baleswar: [86.9335, 21.4942],
  baleshwar: [86.9335, 21.4942],
  puri: [85.8312, 19.8135],
  rourkela: [84.8536, 22.2604],
  sambalpur: [83.9812, 21.4669],
  berhampur: [84.7941, 19.3150],
};

export function readCachedOrder(orderNumber) {
  try {
    const raw = sessionStorage.getItem('vento_order_' + orderNumber);
    const cached = raw ? JSON.parse(raw) : null;
    return cached?.currency === 'inr' ? cached : null;
  } catch {
    return null;
  }
}

export function saveCachedOrder(order) {
  if (!order?.orderNumber) return;
  try {
    sessionStorage.setItem('vento_order_' + order.orderNumber, JSON.stringify(order));
  } catch {
    // Ignore storage quota errors.
  }
}

function readAllNotes() {
  try {
    const raw = localStorage.getItem(TRACKING_NOTES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getStaffTrackingNotes(orderNumber) {
  if (!orderNumber) return [];
  const all = readAllNotes();
  const list = all[orderNumber];
  return Array.isArray(list) ? list : [];
}

export function saveStaffTrackingNote(orderNumber, { status, location, note, milestone }) {
  if (!orderNumber) return [];
  const cleanLocation = String(location ?? '').trim();
  const cleanNote = String(note ?? '').trim();
  if (!cleanLocation && !cleanNote && !milestone) return getStaffTrackingNotes(orderNumber);

  const all = readAllNotes();
  const existing = Array.isArray(all[orderNumber]) ? all[orderNumber] : [];
  const entry = {
    id: 'trk-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
    status: status || 'SHIPPED',
    milestone: milestone || '',
    location: cleanLocation || 'Regional Logistics Hub',
    note: cleanNote || (milestone === 'OUT_FOR_DELIVERY'
      ? 'Package handed over to local delivery executive.'
      : 'Shipment scanned and updated by Vento dispatch team.'),
    timestamp: new Date().toISOString(),
  };
  const next = [entry, ...existing].slice(0, 20);
  all[orderNumber] = next;
  try {
    localStorage.setItem(TRACKING_NOTES_KEY, JSON.stringify(all));
    window.dispatchEvent(new CustomEvent(TRACKING_EVENT, { detail: { orderNumber } }));
  } catch {
    // Ignore storage quota errors.
  }
  return next;
}

export function subscribeTrackingUpdates(orderNumber, onChange) {
  function onStorage(event) {
    if (event.key === TRACKING_NOTES_KEY) onChange();
  }
  function onLocal(event) {
    if (!event.detail?.orderNumber || event.detail.orderNumber === orderNumber) onChange();
  }
  window.addEventListener('storage', onStorage);
  window.addEventListener(TRACKING_EVENT, onLocal);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(TRACKING_EVENT, onLocal);
  };
}

export function deriveTrackingNumber(orderNumber) {
  const clean = String(orderNumber || 'VNT-0000').replace(/^VNT-/i, '');
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i += 1) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = clean.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase().padEnd(4, 'X');
  const code = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
  return `VNT-TRK-${suffix}${code}`;
}

function addBusinessDays(baseDate, daysToAdd) {
  const cursor = new Date(baseDate.getTime());
  let remaining = Math.max(0, daysToAdd);
  while (remaining > 0) {
    cursor.setDate(cursor.getDate() + 1);
    if (cursor.getDay() !== 0) remaining -= 1;
  }
  return cursor;
}

export function formatLongDate(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long', month: 'short', day: 'numeric',
  }).format(date);
}

export function formatShortDate(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short', day: 'numeric', month: 'short',
  }).format(date);
}

export function formatTimestamp(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  }).format(date);
}

export function estimateOrderDelivery(order) {
  const addr = order?.shippingAddressSnapshot ?? {};
  const pin = String(addr.postalCode ?? '').trim().toUpperCase();
  const isIndianPin = /^[1-9]\d{5}$/.test(pin);
  const prefix3 = pin.slice(0, 3);
  const prefix2 = pin.slice(0, 2);

  let carrier = order?.tracking?.carrier || 'Vento Pan-India Priority';
  let transitDays = 4;
  let etaWindow = '9:00 AM – 8:00 PM';

  if (isIndianPin) {
    if (prefix3 === '560') {
      carrier = order?.tracking?.carrier || 'Vento Bengaluru Metro Express';
      transitDays = 1;
      etaWindow = '10:00 AM – 6:00 PM';
    } else if (METRO_PREFIXES.has(prefix3)) {
      carrier = order?.tracking?.carrier || 'Vento Metro Air Express';
      transitDays = 2;
      etaWindow = '10:00 AM – 7:00 PM';
    } else if (REMOTE_PREFIXES.has(prefix2) || prefix3 === '744') {
      carrier = order?.tracking?.carrier || 'Vento Regional Surface Express';
      transitDays = 6;
      etaWindow = '10:00 AM – 8:00 PM';
    }
  } else if (pin) {
    carrier = order?.tracking?.carrier || 'Vento Extended Express';
    transitDays = 6;
  }

  const placedAt = order?.createdAt ? new Date(order.createdAt) : new Date();
  const safePlaced = Number.isNaN(placedAt.getTime()) ? new Date() : placedAt;
  const serverEta = order?.tracking?.estimatedDeliveryAt ? new Date(order.tracking.estimatedDeliveryAt) : null;
  const etaDate = serverEta && !Number.isNaN(serverEta.getTime())
    ? serverEta
    : addBusinessDays(safePlaced, transitDays);

  const destCity = addr.city?.trim() || 'your city';
  const destState = addr.state?.trim() || '';
  const destSummary = [destCity, destState].filter(Boolean).join(', ') + (pin ? ` · ${pin}` : '');

  return {
    carrier,
    destCity,
    destState,
    destPostal: pin,
    destSummary,
    etaDateLabel: formatLongDate(etaDate),
    etaShortLabel: formatShortDate(etaDate),
    etaWindow,
    deliveredLabel: order?.updatedAt ? formatLongDate(order.updatedAt) : formatLongDate(new Date()),
  };
}

function buildSteps(status, activeStepIndex) {
  const stepDefs = [
    { id: 'PLACED', label: 'Order Placed', shortLabel: 'Placed' },
    { id: 'CONFIRMED', label: 'Confirmed & Packed', shortLabel: 'Packed' },
    { id: 'SHIPPED', label: 'Shipped', shortLabel: 'Shipped' },
    { id: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', shortLabel: 'Out for delivery' },
    { id: 'DELIVERED', label: 'Delivered', shortLabel: 'Delivered' },
  ];

  return stepDefs.map((step, index) => {
    if (status === 'CANCELLED') {
      if (index === 0) return { ...step, state: 'done' };
      if (index === 1) return { ...step, label: 'Cancelled', shortLabel: 'Cancelled', state: 'cancelled' };
      return { ...step, state: 'pending' };
    }
    if (status === 'DELIVERED' || index < activeStepIndex) return { ...step, state: 'done' };
    if (index === activeStepIndex) return { ...step, state: 'active' };
    return { ...step, state: 'pending' };
  });
}

function fallbackRouteFor(order, status, est) {
  const cityKey = String(order?.shippingAddressSnapshot?.city ?? '').trim().toLowerCase();
  const [destLng, destLat] = FALLBACK_CITY_COORDS[cityKey] ?? [85.8245, 20.2961];
  const origin = {
    name: 'Vento Bengaluru Fulfillment Godown',
    hubCode: 'BLR-GW-01',
    city: 'Bengaluru',
    state: 'Karnataka',
    facilityType: 'ORIGIN_WAREHOUSE',
    lng: 77.5946,
    lat: 12.9716,
  };
  const mid = {
    name: 'Visakhapatnam Coastal Transit Hub',
    hubCode: 'VTZ-HUB-01',
    city: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    facilityType: 'REGIONAL_HUB',
    lng: 83.2185,
    lat: 17.6868,
  };
  const local = {
    name: `${est.destCity} Local Delivery Hub`,
    hubCode: 'LOC-DSP-01',
    city: est.destCity,
    state: est.destState,
    facilityType: 'LOCAL_DISPATCH',
    lng: Number((destLng - 0.022).toFixed(6)),
    lat: Number((destLat + 0.018).toFixed(6)),
  };
  const dest = {
    name: 'Customer Delivery Address',
    hubCode: est.destPostal ? `DEST-${est.destPostal}` : 'DEST-ADDR',
    city: est.destCity,
    state: est.destState,
    facilityType: 'DESTINATION',
    lng: destLng,
    lat: destLat,
  };
  const chain = [origin, mid, local, dest];
  const activeIdx = status === 'DELIVERED' ? chain.length - 1 : status === 'SHIPPED' ? 1 : 0;
  const stops = chain.map((s, idx) => ({
    ...s,
    status: status === 'CANCELLED'
      ? (idx === 0 ? 'PASSED' : 'UPCOMING')
      : status === 'DELIVERED' || idx < activeIdx
        ? 'PASSED'
        : idx === activeIdx
          ? 'CURRENT'
          : 'UPCOMING',
  }));
  const progress = status === 'DELIVERED' ? 1 : status === 'SHIPPED' ? 0.6 : status === 'CANCELLED' ? 0 : 0.15;
  const activeStop = stops[activeIdx] ?? origin;
  return {
    origin,
    stops,
    destination: { city: est.destCity, state: est.destState, postalCode: est.destPostal, lng: destLng, lat: destLat },
    progress,
    currentPosition: { lng: activeStop.lng, lat: activeStop.lat, label: `${activeStop.name} (${activeStop.city})` },
  };
}

export function buildTrackingInfo(order) {
  const status = order?.orderStatus || 'CONFIRMED';
  const payStatus = order?.paymentStatus || 'PAID';
  const addr = order?.shippingAddressSnapshot ?? {};
  const est = estimateOrderDelivery(order);
  const trackingNumber = order?.tracking?.trackingNumber || deriveTrackingNumber(order?.orderNumber);
  const staffNotes = getStaffTrackingNotes(order?.orderNumber);
  const backendTracking = order?.tracking;
  const hasBackendRoute = Boolean(backendTracking?.route?.stops?.length);

  const placedDate = order?.createdAt ? new Date(order.createdAt) : new Date();
  const safePlaced = Number.isNaN(placedDate.getTime()) ? new Date() : placedDate;
  const updatedDate = order?.updatedAt ? new Date(order.updatedAt) : safePlaced;
  const safeUpdated = Number.isNaN(updatedDate.getTime()) ? safePlaced : updatedDate;

  if (hasBackendRoute) {
    const route = backendTracking.route;
    const events = Array.isArray(backendTracking.events) ? backendTracking.events : [];
    const hasOutForDelivery = (route.progress ?? 0) >= 0.8
      || events.some(e => e.status === 'OUT_FOR_DELIVERY')
      || route.stops.some(s => s.status === 'CURRENT' && s.facilityType === 'LOCAL_DISPATCH')
      || staffNotes.some(n => n.milestone === 'OUT_FOR_DELIVERY');

    let activeStepIndex = 0;
    if (status === 'PENDING_PAYMENT') activeStepIndex = 0;
    else if (status === 'CONFIRMED') activeStepIndex = 1;
    else if (status === 'SHIPPED') activeStepIndex = hasOutForDelivery ? 3 : 2;
    else if (status === 'DELIVERED') activeStepIndex = 4;
    else if (status === 'CANCELLED') activeStepIndex = -1;

    const steps = buildSteps(status, activeStepIndex);
    const checkpoints = events.map((ev, index) => ({
      id: `${ev.hubCode || 'ev'}-${index}-${ev.timestamp}`,
      title: ev.title,
      location: ev.location,
      note: ev.description,
      hubCode: ev.hubCode,
      facilityType: ev.facilityType,
      lng: ev.lng,
      lat: ev.lat,
      timestamp: ev.timestamp,
      kind: status === 'CANCELLED' ? 'cancelled' : 'done',
      fromStaff: ev.status === 'SHIPPED' || ev.status === 'OUT_FOR_DELIVERY',
    })).sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

    if (status !== 'DELIVERED' && status !== 'CANCELLED' && checkpoints.length > 0) {
      checkpoints[0].kind = 'live';
    }

    const latest = checkpoints[0];
    const currentStop = route.stops.find(s => s.status === 'CURRENT');
    const posLabel = route.currentPosition?.label || currentStop?.name || latest?.location || est.destCity;

    let listSnippet = '';
    if (status === 'PENDING_PAYMENT') {
      listSnippet = 'Awaiting payment confirmation · Inventory reserved';
    } else if (status === 'CONFIRMED') {
      listSnippet = `${route.origin?.name || 'Origin Godown'} · Est. ${est.etaShortLabel}`;
    } else if (status === 'SHIPPED') {
      listSnippet = `${posLabel} · Est. ${est.etaShortLabel}`;
    } else if (status === 'DELIVERED') {
      listSnippet = `Delivered in ${est.destCity} · ${formatShortDate(safeUpdated)}`;
    } else {
      listSnippet = payStatus === 'REFUNDED'
        ? 'Order cancelled · Refund completed'
        : payStatus === 'REFUND_PENDING'
          ? 'Order cancelled · Refund in progress'
          : 'Order cancelled · Stock released';
    }

    return {
      trackingNumber,
      ...est,
      route,
      activeStepIndex,
      steps,
      checkpoints,
      currentLocation: {
        title: latest?.title || 'Order received',
        facility: latest?.location || posLabel,
        detail: latest?.note || '',
        timestamp: latest?.timestamp || safeUpdated.toISOString(),
        isLivePulse: status === 'CONFIRMED' || status === 'SHIPPED' || status === 'PENDING_PAYMENT',
      },
      listSnippet,
      isDelivered: status === 'DELIVERED',
      isCancelled: status === 'CANCELLED',
    };
  }

  // Fallback synthesis if an order object has not hydrated tracking.route yet
  const route = fallbackRouteFor(order, status, est);
  const hasOutForDeliveryNote = staffNotes.some(n => n.milestone === 'OUT_FOR_DELIVERY');
  const packedAt = new Date(safePlaced.getTime() + 28 * 60 * 1000);
  const dispatchedAt = status === 'SHIPPED'
    ? new Date(Math.max(packedAt.getTime() + 30 * 60 * 1000, safeUpdated.getTime() - 2 * 3600 * 1000))
    : new Date(safePlaced.getTime() + 5 * 3600 * 1000);
  const hubAt = status === 'SHIPPED'
    ? safeUpdated
    : new Date(Math.min(safeUpdated.getTime() - 4 * 3600 * 1000, safePlaced.getTime() + 20 * 3600 * 1000));
  const outAt = new Date(Math.max(hubAt.getTime() + 3600 * 1000, safeUpdated.getTime() - 2 * 3600 * 1000));

  let activeStepIndex = 0;
  if (status === 'PENDING_PAYMENT') activeStepIndex = 0;
  else if (status === 'CONFIRMED') activeStepIndex = 1;
  else if (status === 'SHIPPED') activeStepIndex = hasOutForDeliveryNote ? 3 : 2;
  else if (status === 'DELIVERED') activeStepIndex = 4;
  else if (status === 'CANCELLED') activeStepIndex = -1;

  const steps = buildSteps(status, activeStepIndex);
  const chronological = [
    {
      id: 'placed',
      title: 'Order placed',
      location: `${route.origin.name}, ${route.origin.city}`,
      hubCode: route.origin.hubCode,
      lng: route.origin.lng,
      lat: route.origin.lat,
      note: status === 'PENDING_PAYMENT'
        ? 'Order received and inventory held while awaiting payment confirmation.'
        : 'Order received and verified for fulfillment.',
      timestamp: safePlaced.toISOString(),
      kind: status === 'PENDING_PAYMENT' ? 'live' : 'done',
    },
  ];

  if (status === 'CANCELLED') {
    chronological.push({
      id: 'cancelled',
      title: payStatus === 'EXPIRED' ? 'Reservation expired' : 'Order cancelled',
      location: `${route.origin.name}, ${route.origin.city}`,
      hubCode: route.origin.hubCode,
      lng: route.origin.lng,
      lat: route.origin.lat,
      note: payStatus === 'REFUNDED'
        ? 'Order cancelled, inventory restored, and refund completed.'
        : payStatus === 'REFUND_PENDING'
          ? 'Order cancelled and stock restored. Refund is processing.'
          : 'Order cancelled and reserved stock was released.',
      timestamp: safeUpdated.toISOString(),
      kind: 'cancelled',
    });
  } else if (status !== 'PENDING_PAYMENT') {
    chronological.push({
      id: 'confirmed',
      title: 'Confirmed & packed',
      location: `${route.origin.name}, ${route.origin.city}`,
      hubCode: route.origin.hubCode,
      lng: route.origin.lng,
      lat: route.origin.lat,
      note: payStatus === 'DUE'
        ? 'COD order verified, quality checked, and sealed for dispatch.'
        : 'Payment verified, quality checked, and sealed for dispatch.',
      timestamp: packedAt.toISOString(),
      kind: status === 'CONFIRMED' && !staffNotes.length ? 'live' : 'done',
    });

    if (status === 'SHIPPED' || status === 'DELIVERED') {
      const mid = route.stops[1] ?? route.origin;
      chronological.push({
        id: 'dispatched',
        title: `Dispatched via ${mid.name}`,
        location: `${mid.name}, ${mid.city}`,
        hubCode: mid.hubCode,
        lng: mid.lng,
        lat: mid.lat,
        note: `Manifested under tracking ${trackingNumber}.`,
        timestamp: dispatchedAt.toISOString(),
        kind: status === 'SHIPPED' && !staffNotes.length ? 'live' : 'done',
      });
    }

    if (status === 'DELIVERED') {
      const local = route.stops[route.stops.length - 2] ?? route.origin;
      const dest = route.stops[route.stops.length - 1];
      chronological.push({
        id: 'out-for-delivery',
        title: 'Out for delivery',
        location: `${local.name}, ${local.city}`,
        hubCode: local.hubCode,
        lng: local.lng,
        lat: local.lat,
        note: `Assigned to ${est.carrier} courier.`,
        timestamp: outAt.toISOString(),
        kind: 'done',
      });
      chronological.push({
        id: 'delivered',
        title: 'Delivered',
        location: [addr.line1, est.destCity, est.destPostal].filter(Boolean).join(', ') || est.destCity,
        hubCode: dest.hubCode,
        lng: dest.lng,
        lat: dest.lat,
        note: addr.recipientName
          ? `Package delivered to ${addr.recipientName}.`
          : 'Package delivered at destination address.',
        timestamp: safeUpdated.toISOString(),
        kind: 'done',
      });
    }
  }

  for (const note of [...staffNotes].reverse()) {
    chronological.push({
      id: note.id,
      title: note.milestone === 'OUT_FOR_DELIVERY' ? 'Out for delivery' : 'Transit scan update',
      location: note.location,
      note: note.note,
      timestamp: note.timestamp,
      kind: status === 'CANCELLED' ? 'cancelled' : status === 'DELIVERED' ? 'done' : 'live',
      fromStaff: true,
    });
  }

  const checkpoints = [...chronological].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  const latest = checkpoints[0];
  if (status !== 'DELIVERED' && status !== 'CANCELLED' && checkpoints.length > 0) {
    checkpoints.forEach((cp, idx) => {
      if (idx === 0) cp.kind = 'live';
      else if (cp.kind === 'live') cp.kind = 'done';
    });
  }

  return {
    trackingNumber,
    ...est,
    route,
    activeStepIndex,
    steps,
    checkpoints,
    currentLocation: {
      title: latest?.title || 'Order received',
      facility: latest?.location || route.origin.name,
      detail: latest?.note || '',
      timestamp: latest?.timestamp || safeUpdated.toISOString(),
      isLivePulse: status === 'CONFIRMED' || status === 'SHIPPED' || status === 'PENDING_PAYMENT',
    },
    listSnippet: status === 'DELIVERED'
      ? `Delivered in ${est.destCity} · ${formatShortDate(safeUpdated)}`
      : status === 'CANCELLED'
        ? 'Order cancelled · Stock released'
        : `${route.currentPosition.label} · Est. ${est.etaShortLabel}`,
    isDelivered: status === 'DELIVERED',
    isCancelled: status === 'CANCELLED',
  };
}
