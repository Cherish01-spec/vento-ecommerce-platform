import { env } from '../config/env.js';

const metroPrefixes = new Set(['110', '400', '411', '500', '600', '700', '380', '302', '682', '751', '752']);
const remotePrefixes = new Set(['19', '79']);

const cityByPrefix3 = {
  110: { city: 'New Delhi', state: 'Delhi' },
  122: { city: 'Gurugram', state: 'Haryana' },
  160: { city: 'Chandigarh', state: 'Chandigarh' },
  190: { city: 'Srinagar', state: 'Jammu & Kashmir' },
  201: { city: 'Noida', state: 'Uttar Pradesh' },
  226: { city: 'Lucknow', state: 'Uttar Pradesh' },
  302: { city: 'Jaipur', state: 'Rajasthan' },
  380: { city: 'Ahmedabad', state: 'Gujarat' },
  390: { city: 'Vadodara', state: 'Gujarat' },
  395: { city: 'Surat', state: 'Gujarat' },
  400: { city: 'Mumbai', state: 'Maharashtra' },
  411: { city: 'Pune', state: 'Maharashtra' },
  440: { city: 'Nagpur', state: 'Maharashtra' },
  452: { city: 'Indore', state: 'Madhya Pradesh' },
  462: { city: 'Bhopal', state: 'Madhya Pradesh' },
  500: { city: 'Hyderabad', state: 'Telangana' },
  520: { city: 'Vijayawada', state: 'Andhra Pradesh' },
  530: { city: 'Visakhapatnam', state: 'Andhra Pradesh' },
  560: { city: 'Bengaluru', state: 'Karnataka' },
  600: { city: 'Chennai', state: 'Tamil Nadu' },
  641: { city: 'Coimbatore', state: 'Tamil Nadu' },
  682: { city: 'Kochi', state: 'Kerala' },
  695: { city: 'Thiruvananthapuram', state: 'Kerala' },
  700: { city: 'Kolkata', state: 'West Bengal' },
  751: { city: 'Bhubaneswar', state: 'Odisha' },
  752: { city: 'Bhubaneswar', state: 'Odisha' },
  753: { city: 'Cuttack', state: 'Odisha' },
  756: { city: 'Balasore', state: 'Odisha' },
  781: { city: 'Guwahati', state: 'Assam' },
  800: { city: 'Patna', state: 'Bihar' },
  834: { city: 'Ranchi', state: 'Jharkhand' },
};

const regionByDigit1 = {
  1: 'North India',
  2: 'Northern Plains',
  3: 'Western India',
  4: 'West & Central India',
  5: 'Deccan & South India',
  6: 'Southern India',
  7: 'East India',
  8: 'Eastern Plains',
};

const geoHubs = [
  { city: 'Bengaluru', state: 'Karnataka', postalCode: '560001', lat: 12.9716, lon: 77.5946 },
  { city: 'Bhubaneswar', state: 'Odisha', postalCode: '751001', lat: 20.2961, lon: 85.8245 },
  { city: 'Mumbai', state: 'Maharashtra', postalCode: '400001', lat: 19.076, lon: 72.8777 },
  { city: 'New Delhi', state: 'Delhi', postalCode: '110001', lat: 28.6139, lon: 77.209 },
  { city: 'Hyderabad', state: 'Telangana', postalCode: '500001', lat: 17.385, lon: 78.4867 },
  { city: 'Chennai', state: 'Tamil Nadu', postalCode: '600001', lat: 13.0827, lon: 80.2707 },
  { city: 'Kolkata', state: 'West Bengal', postalCode: '700001', lat: 22.5726, lon: 88.3639 },
  { city: 'Pune', state: 'Maharashtra', postalCode: '411001', lat: 18.5204, lon: 73.8567 },
  { city: 'Ahmedabad', state: 'Gujarat', postalCode: '380001', lat: 23.0225, lon: 72.5714 },
  { city: 'Jaipur', state: 'Rajasthan', postalCode: '302001', lat: 26.9124, lon: 75.7873 },
  { city: 'Kochi', state: 'Kerala', postalCode: '682001', lat: 9.9312, lon: 76.2673 },
];

export function resolvePostalMetadata(postalCode) {
  const cleanCode = String(postalCode || '').trim().toUpperCase();
  const isIndianPin = /^[1-9]\d{5}$/.test(cleanCode);
  if (!isIndianPin) {
    return { postalCode: cleanCode, city: cleanCode, state: '', zone: 'International / Extended', isIndianPin: false };
  }
  const prefix3 = cleanCode.slice(0, 3);
  const prefix2 = cleanCode.slice(0, 2);
  const exact = cityByPrefix3[prefix3];
  const zone = prefix3 === '560'
    ? 'Metro Express · Bengaluru Hub'
    : metroPrefixes.has(prefix3)
      ? 'Metro Air Express'
      : (remotePrefixes.has(prefix2) || prefix3 === '744')
        ? 'Extended Regional Zone'
        : 'Standard Pan-India';

  if (exact) {
    return { postalCode: cleanCode, city: exact.city, state: exact.state, zone, isIndianPin: true };
  }
  return {
    postalCode: cleanCode,
    city: regionByDigit1[cleanCode[0]] ?? 'India',
    state: '',
    zone,
    isIndianPin: true,
  };
}

export function resolveLocationQuery({ postalCode, lat, lon }) {
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    let best = geoHubs[0];
    let bestDist = Infinity;
    for (const hub of geoHubs) {
      const dist = (hub.lat - lat) ** 2 + (hub.lon - lon) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = hub;
      }
    }
    const meta = resolvePostalMetadata(best.postalCode);
    return {
      postalCode: best.postalCode,
      city: best.city,
      state: best.state,
      zone: meta.zone,
      fromCoordinates: true,
    };
  }
  return resolvePostalMetadata(postalCode);
}

function istParts(date) {
  const istMs = date.getTime() + 19_800_000; // +05:30
  const shifted = new Date(istMs);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay(), // 0 = Sun
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

function addTransitDays(startIst, daysToAdd) {
  let remaining = daysToAdd;
  const cursor = new Date(Date.UTC(startIst.year, startIst.month, startIst.day, 12, 0, 0));
  while (remaining > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (cursor.getUTCDay() !== 0) {
      remaining -= 1;
    }
  }
  return cursor;
}

function formatDateLabel(utcNoonDate) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(utcNoonDate);
}

export function estimateDelivery({ product, postalCode, now = new Date() }) {
  const cleanCode = String(postalCode).trim().toUpperCase();
  const variants = product.variants ?? [];
  const totalAvailable = variants.reduce((sum, v) => sum + Math.max(0, v.availableQty ?? 0), 0);

  if (totalAvailable <= 0) {
    return {
      deliverable: false,
      postalCode: cleanCode,
      reason: 'Currently out of stock across all variants.',
      shippingCents: env.SHIPPING_PAISE,
      codAvailable: false,
    };
  }

  const baseDays = product.deliveryEstimateDays ?? 4;
  const meta = resolvePostalMetadata(cleanCode);
  const isIndianPin = meta.isIndianPin;
  let zone = meta.zone;
  let transitDays = baseDays + 2;
  let deliveryTimeWindow = '10:00 AM – 8:00 PM';
  let codAvailable = false;

  if (isIndianPin) {
    codAvailable = (product.serviceBadges ?? []).some(b => b.toLowerCase().includes('cash'));
    const prefix3 = cleanCode.slice(0, 3);
    const prefix2 = cleanCode.slice(0, 2);

    if (prefix3 === '560') {
      transitDays = 1;
      deliveryTimeWindow = '10:00 AM – 6:00 PM';
    } else if (metroPrefixes.has(prefix3)) {
      transitDays = Math.min(2, baseDays);
      deliveryTimeWindow = '10:00 AM – 7:00 PM';
    } else if (remotePrefixes.has(prefix2) || prefix3 === '744') {
      transitDays = baseDays + 2;
      deliveryTimeWindow = '10:00 AM – 8:00 PM';
    } else {
      transitDays = baseDays;
      deliveryTimeWindow = '9:00 AM – 8:00 PM';
    }
  }

  const nowIst = istParts(now);
  const cutoffHour = 16; // 4:00 PM IST dispatch cutoff
  const isSunday = nowIst.dayOfWeek === 0;
  const beforeCutoff = !isSunday && nowIst.hour < cutoffHour;

  let dispatchCutoffLabel;
  let handlingDays = 0;

  if (beforeCutoff) {
    const minsRemaining = (cutoffHour - nowIst.hour) * 60 - nowIst.minute;
    const hrs = Math.floor(minsRemaining / 60);
    const mins = minsRemaining % 60;
    dispatchCutoffLabel = hrs > 0
      ? `Order within ${hrs} hr${hrs === 1 ? '' : 's'} ${mins} min${mins === 1 ? '' : 's'} for dispatch today`
      : `Order within ${mins} min${mins === 1 ? '' : 's'} for dispatch today`;
    if (prefixIsSameDay(cleanCode, nowIst)) {
      transitDays = 0;
      deliveryTimeWindow = 'Today by 9:00 PM';
    }
  } else {
    handlingDays = isSunday ? 1 : 1;
    dispatchCutoffLabel = isSunday
      ? 'Dispatches Monday morning by 11:00 AM'
      : 'Dispatches tomorrow morning by 11:00 AM';
  }

  const totalDays = handlingDays + transitDays;
  const deliveryUtc = addTransitDays(nowIst, totalDays);
  const deliveryDateLabel = totalDays === 0 ? 'Today' : formatDateLabel(deliveryUtc);
  const estimatedAt = new Date(
    Date.UTC(deliveryUtc.getUTCFullYear(), deliveryUtc.getUTCMonth(), deliveryUtc.getUTCDate(), 12, 30, 0),
  ).toISOString();

  return {
    deliverable: true,
    postalCode: cleanCode,
    city: meta.city,
    state: meta.state,
    zone,
    transitDays: totalDays,
    deliveryDateLabel,
    deliveryTimeWindow,
    dispatchCutoffLabel,
    estimatedAt,
    shippingCents: env.SHIPPING_PAISE,
    codAvailable,
  };
}

function prefixIsSameDay(pin, nowIst) {
  return pin.startsWith('560') && nowIst.dayOfWeek !== 0 && nowIst.hour < 12;
}
