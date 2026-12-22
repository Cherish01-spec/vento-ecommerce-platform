import { env } from '../config/env.js';

export const FACILITY_TYPES = [
  'ORIGIN_WAREHOUSE',
  'REGIONAL_HUB',
  'SORTING_GODOWN',
  'LOCAL_DISPATCH',
  'DESTINATION',
];

export const WAREHOUSES_AND_HUBS = [
  {
    name: 'Vento Bengaluru Fulfillment Godown',
    hubCode: 'BLR-GW-01',
    city: 'Bengaluru',
    state: 'Karnataka',
    facilityType: 'ORIGIN_WAREHOUSE',
    lng: 77.5946,
    lat: 12.9716,
    categories: [
      'electronics', 'audio', 'wearables', 'charging', 'computing',
      'storage', 'phones', 'imaging', 'displays', 'accessories', 'watches',
    ],
  },
  {
    name: 'Vento Delhi NCR Mega Godown',
    hubCode: 'DEL-GW-01',
    city: 'New Delhi',
    state: 'Delhi',
    facilityType: 'ORIGIN_WAREHOUSE',
    lng: 77.2090,
    lat: 28.6139,
    categories: ['electronics', 'computing', 'displays', 'storage', 'phones'],
  },
  {
    name: 'Vento Mumbai West Apparel Hub',
    hubCode: 'BOM-GW-01',
    city: 'Mumbai',
    state: 'Maharashtra',
    facilityType: 'ORIGIN_WAREHOUSE',
    lng: 72.8777,
    lat: 19.0760,
    categories: ['apparel', 'shirts', 'footwear', 'dresses', 'outerwear', 'bags', 'eyewear', 'jewellery', 'carry'],
  },
  {
    name: 'Vento Surat Textile Godown',
    hubCode: 'STV-GW-01',
    city: 'Surat',
    state: 'Gujarat',
    facilityType: 'ORIGIN_WAREHOUSE',
    lng: 72.8311,
    lat: 21.1702,
    categories: ['apparel', 'shirts', 'dresses', 'outerwear'],
  },
  {
    name: 'Vento Hyderabad Deccan Sort Center',
    hubCode: 'HYD-HUB-01',
    city: 'Hyderabad',
    state: 'Telangana',
    facilityType: 'ORIGIN_WAREHOUSE',
    lng: 78.4867,
    lat: 17.3850,
    categories: ['home', 'lighting', 'decor', 'kitchen', 'furniture', 'sports'],
  },
  {
    name: 'Vento Kolkata East Fulfillment Hub',
    hubCode: 'CCU-HUB-01',
    city: 'Kolkata',
    state: 'West Bengal',
    facilityType: 'ORIGIN_WAREHOUSE',
    lng: 88.3639,
    lat: 22.5726,
    categories: ['home', 'decor', 'kitchen', 'furniture'],
  },
  {
    name: 'Chennai South Air Hub',
    hubCode: 'MAA-HUB-01',
    city: 'Chennai',
    state: 'Tamil Nadu',
    facilityType: 'REGIONAL_HUB',
    lng: 80.2707,
    lat: 13.0827,
  },
  {
    name: 'Visakhapatnam Coastal Transit Hub',
    hubCode: 'VTZ-HUB-01',
    city: 'Visakhapatnam',
    state: 'Andhra Pradesh',
    facilityType: 'REGIONAL_HUB',
    lng: 83.2185,
    lat: 17.6868,
  },
  {
    name: 'Nagpur Central Rail & Air Hub',
    hubCode: 'NAG-HUB-01',
    city: 'Nagpur',
    state: 'Maharashtra',
    facilityType: 'REGIONAL_HUB',
    lng: 79.0882,
    lat: 21.1458,
  },
  {
    name: 'Pune Western Sort Center',
    hubCode: 'PNQ-GDN-01',
    city: 'Pune',
    state: 'Maharashtra',
    facilityType: 'SORTING_GODOWN',
    lng: 73.8567,
    lat: 18.5204,
  },
  {
    name: 'Ahmedabad Gujarat Sort Godown',
    hubCode: 'AMD-GDN-01',
    city: 'Ahmedabad',
    state: 'Gujarat',
    facilityType: 'SORTING_GODOWN',
    lng: 72.5714,
    lat: 23.0225,
  },
  {
    name: 'Jaipur Rajasthan Transit Godown',
    hubCode: 'JAI-GDN-01',
    city: 'Jaipur',
    state: 'Rajasthan',
    facilityType: 'SORTING_GODOWN',
    lng: 75.7873,
    lat: 26.9124,
  },
  {
    name: 'Lucknow Northern Sort Godown',
    hubCode: 'LKO-GDN-01',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    facilityType: 'SORTING_GODOWN',
    lng: 80.9462,
    lat: 26.8467,
  },
  {
    name: 'Patna Bihar Sorting Godown',
    hubCode: 'PAT-GDN-01',
    city: 'Patna',
    state: 'Bihar',
    facilityType: 'SORTING_GODOWN',
    lng: 85.1376,
    lat: 25.5941,
  },
  {
    name: 'Guwahati Northeast Regional Hub',
    hubCode: 'GAU-HUB-01',
    city: 'Guwahati',
    state: 'Assam',
    facilityType: 'REGIONAL_HUB',
    lng: 91.7362,
    lat: 26.1445,
  },
  {
    name: 'Bhubaneswar Odisha Regional Godown',
    hubCode: 'BBI-GDN-01',
    city: 'Bhubaneswar',
    state: 'Odisha',
    facilityType: 'SORTING_GODOWN',
    lng: 85.8245,
    lat: 20.2961,
  },
  {
    name: 'Cuttack Central Transit Godown',
    hubCode: 'CTC-GDN-01',
    city: 'Cuttack',
    state: 'Odisha',
    facilityType: 'SORTING_GODOWN',
    lng: 85.8830,
    lat: 20.4625,
  },
  {
    name: 'Balasore Local Dispatch Hub',
    hubCode: 'BLS-DSP-01',
    city: 'Balasore',
    state: 'Odisha',
    facilityType: 'LOCAL_DISPATCH',
    lng: 86.9335,
    lat: 21.4942,
  },
  {
    name: 'Kochi Kerala Sort Godown',
    hubCode: 'COK-GDN-01',
    city: 'Kochi',
    state: 'Kerala',
    facilityType: 'SORTING_GODOWN',
    lng: 76.2673,
    lat: 9.9312,
  },
  {
    name: 'Indore Malwa Sort Godown',
    hubCode: 'IDR-GDN-01',
    city: 'Indore',
    state: 'Madhya Pradesh',
    facilityType: 'SORTING_GODOWN',
    lng: 75.8577,
    lat: 22.7196,
  },
];

// Built-in city lookup in GeoJSON [lng, lat] order.
const CITY_COORDS = {
  bengaluru: { city: 'Bengaluru', state: 'Karnataka', lng: 77.5946, lat: 12.9716 },
  bangalore: { city: 'Bengaluru', state: 'Karnataka', lng: 77.5946, lat: 12.9716 },
  mumbai: { city: 'Mumbai', state: 'Maharashtra', lng: 72.8777, lat: 19.0760 },
  'new delhi': { city: 'New Delhi', state: 'Delhi', lng: 77.2090, lat: 28.6139 },
  delhi: { city: 'New Delhi', state: 'Delhi', lng: 77.2090, lat: 28.6139 },
  gurugram: { city: 'Gurugram', state: 'Haryana', lng: 77.0266, lat: 28.4595 },
  gurgaon: { city: 'Gurugram', state: 'Haryana', lng: 77.0266, lat: 28.4595 },
  noida: { city: 'Noida', state: 'Uttar Pradesh', lng: 77.3910, lat: 28.5355 },
  hyderabad: { city: 'Hyderabad', state: 'Telangana', lng: 78.4867, lat: 17.3850 },
  chennai: { city: 'Chennai', state: 'Tamil Nadu', lng: 80.2707, lat: 13.0827 },
  kolkata: { city: 'Kolkata', state: 'West Bengal', lng: 88.3639, lat: 22.5726 },
  pune: { city: 'Pune', state: 'Maharashtra', lng: 73.8567, lat: 18.5204 },
  ahmedabad: { city: 'Ahmedabad', state: 'Gujarat', lng: 72.5714, lat: 23.0225 },
  surat: { city: 'Surat', state: 'Gujarat', lng: 72.8311, lat: 21.1702 },
  vadodara: { city: 'Vadodara', state: 'Gujarat', lng: 73.1812, lat: 22.3072 },
  rajkot: { city: 'Rajkot', state: 'Gujarat', lng: 70.8022, lat: 22.3039 },
  jaipur: { city: 'Jaipur', state: 'Rajasthan', lng: 75.7873, lat: 26.9124 },
  udaipur: { city: 'Udaipur', state: 'Rajasthan', lng: 73.7125, lat: 24.5854 },
  lucknow: { city: 'Lucknow', state: 'Uttar Pradesh', lng: 80.9462, lat: 26.8467 },
  kanpur: { city: 'Kanpur', state: 'Uttar Pradesh', lng: 80.3319, lat: 26.4499 },
  varanasi: { city: 'Varanasi', state: 'Uttar Pradesh', lng: 82.9739, lat: 25.3176 },
  agra: { city: 'Agra', state: 'Uttar Pradesh', lng: 78.0081, lat: 27.1767 },
  chandigarh: { city: 'Chandigarh', state: 'Chandigarh', lng: 76.7794, lat: 30.7333 },
  amritsar: { city: 'Amritsar', state: 'Punjab', lng: 74.8723, lat: 31.6340 },
  ludhiana: { city: 'Ludhiana', state: 'Punjab', lng: 75.8573, lat: 30.9010 },
  dehradun: { city: 'Dehradun', state: 'Uttarakhand', lng: 78.0322, lat: 30.3165 },
  srinagar: { city: 'Srinagar', state: 'Jammu & Kashmir', lng: 74.7973, lat: 34.0837 },
  kochi: { city: 'Kochi', state: 'Kerala', lng: 76.2673, lat: 9.9312 },
  thiruvananthapuram: { city: 'Thiruvananthapuram', state: 'Kerala', lng: 76.9366, lat: 8.5241 },
  coimbatore: { city: 'Coimbatore', state: 'Tamil Nadu', lng: 76.9558, lat: 11.0168 },
  madurai: { city: 'Madurai', state: 'Tamil Nadu', lng: 78.1198, lat: 9.9252 },
  mysuru: { city: 'Mysuru', state: 'Karnataka', lng: 76.6394, lat: 12.2958 },
  mysore: { city: 'Mysuru', state: 'Karnataka', lng: 76.6394, lat: 12.2958 },
  mangaluru: { city: 'Mangaluru', state: 'Karnataka', lng: 74.8560, lat: 12.9141 },
  visakhapatnam: { city: 'Visakhapatnam', state: 'Andhra Pradesh', lng: 83.2185, lat: 17.6868 },
  vijayawada: { city: 'Vijayawada', state: 'Andhra Pradesh', lng: 80.6480, lat: 16.5062 },
  nagpur: { city: 'Nagpur', state: 'Maharashtra', lng: 79.0882, lat: 21.1458 },
  nashik: { city: 'Nashik', state: 'Maharashtra', lng: 73.7898, lat: 19.9975 },
  indore: { city: 'Indore', state: 'Madhya Pradesh', lng: 75.8577, lat: 22.7196 },
  bhopal: { city: 'Bhopal', state: 'Madhya Pradesh', lng: 77.4126, lat: 23.2599 },
  raipur: { city: 'Raipur', state: 'Chhattisgarh', lng: 81.6296, lat: 21.2514 },
  patna: { city: 'Patna', state: 'Bihar', lng: 85.1376, lat: 25.5941 },
  ranchi: { city: 'Ranchi', state: 'Jharkhand', lng: 85.3096, lat: 23.3441 },
  guwahati: { city: 'Guwahati', state: 'Assam', lng: 91.7362, lat: 26.1445 },
  panaji: { city: 'Panaji', state: 'Goa', lng: 73.8278, lat: 15.4909 },
  // Odisha cities
  bhubaneswar: { city: 'Bhubaneswar', state: 'Odisha', lng: 85.8245, lat: 20.2961 },
  cuttack: { city: 'Cuttack', state: 'Odisha', lng: 85.8830, lat: 20.4625 },
  balasore: { city: 'Balasore', state: 'Odisha', lng: 86.9335, lat: 21.4942 },
  baleshwar: { city: 'Balasore', state: 'Odisha', lng: 86.9335, lat: 21.4942 },
  baleswar: { city: 'Balasore', state: 'Odisha', lng: 86.9335, lat: 21.4942 },
  puri: { city: 'Puri', state: 'Odisha', lng: 85.8312, lat: 19.8135 },
  rourkela: { city: 'Rourkela', state: 'Odisha', lng: 84.8536, lat: 22.2604 },
  sambalpur: { city: 'Sambalpur', state: 'Odisha', lng: 83.9812, lat: 21.4669 },
  berhampur: { city: 'Berhampur', state: 'Odisha', lng: 84.7941, lat: 19.3150 },
  brahmapur: { city: 'Berhampur', state: 'Odisha', lng: 84.7941, lat: 19.3150 },
  jharsuguda: { city: 'Jharsuguda', state: 'Odisha', lng: 84.0062, lat: 21.8554 },
  angul: { city: 'Angul', state: 'Odisha', lng: 85.1012, lat: 20.8409 },
  baripada: { city: 'Baripada', state: 'Odisha', lng: 86.7215, lat: 21.9347 },
  bhadrak: { city: 'Bhadrak', state: 'Odisha', lng: 86.5150, lat: 21.0574 },
  jeypore: { city: 'Jeypore', state: 'Odisha', lng: 82.5716, lat: 18.8563 },
  // Common test address city
  austin: { city: 'Austin', state: 'TX', lng: -97.7431, lat: 30.2672 },
};

const PIN3_TO_CITY = {
  110: 'new delhi',
  122: 'gurugram',
  160: 'chandigarh',
  190: 'srinagar',
  201: 'noida',
  226: 'lucknow',
  302: 'jaipur',
  380: 'ahmedabad',
  390: 'vadodara',
  395: 'surat',
  400: 'mumbai',
  411: 'pune',
  440: 'nagpur',
  452: 'indore',
  462: 'bhopal',
  500: 'hyderabad',
  520: 'vijayawada',
  530: 'visakhapatnam',
  560: 'bengaluru',
  600: 'chennai',
  641: 'coimbatore',
  682: 'kochi',
  695: 'thiruvananthapuram',
  700: 'kolkata',
  751: 'bhubaneswar',
  752: 'puri',
  753: 'cuttack',
  756: 'balasore',
  760: 'berhampur',
  768: 'sambalpur',
  769: 'rourkela',
  781: 'guwahati',
  800: 'patna',
  834: 'ranchi',
};

const STATE_CENTROIDS = {
  odisha: { lng: 85.8245, lat: 20.2961 },
  orissa: { lng: 85.8245, lat: 20.2961 },
  karnataka: { lng: 77.5946, lat: 12.9716 },
  maharashtra: { lng: 72.8777, lat: 19.0760 },
  delhi: { lng: 77.2090, lat: 28.6139 },
  telangana: { lng: 78.4867, lat: 17.3850 },
  'tamil nadu': { lng: 80.2707, lat: 13.0827 },
  'west bengal': { lng: 88.3639, lat: 22.5726 },
  gujarat: { lng: 72.5714, lat: 23.0225 },
  rajasthan: { lng: 75.7873, lat: 26.9124 },
  'uttar pradesh': { lng: 80.9462, lat: 26.8467 },
  kerala: { lng: 76.2673, lat: 9.9312 },
  'andhra pradesh': { lng: 80.6480, lat: 16.5062 },
  'madhya pradesh': { lng: 77.4126, lat: 23.2599 },
  bihar: { lng: 85.1376, lat: 25.5941 },
  jharkhand: { lng: 85.3096, lat: 23.3441 },
  assam: { lng: 91.7362, lat: 26.1445 },
  punjab: { lng: 75.8573, lat: 30.9010 },
  haryana: { lng: 77.0266, lat: 28.4595 },
  chhattisgarh: { lng: 81.6296, lat: 21.2514 },
  goa: { lng: 73.8278, lat: 15.4909 },
  uttarakhand: { lng: 78.0322, lat: 30.3165 },
  tx: { lng: -97.7431, lat: 30.2672 },
};

const REGION_FALLBACK_BY_PIN1 = {
  1: { lng: 77.2090, lat: 28.6139 },
  2: { lng: 80.9462, lat: 26.8467 },
  3: { lng: 72.5714, lat: 23.0225 },
  4: { lng: 72.8777, lat: 19.0760 },
  5: { lng: 78.4867, lat: 17.3850 },
  6: { lng: 80.2707, lat: 13.0827 },
  7: { lng: 85.8245, lat: 20.2961 },
  8: { lng: 85.1376, lat: 25.5941 },
};

const geocodeCache = new Map();

function roundCoord(value) {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function haversineKm(aLng, aLat, bLng, bLat) {
  const toRad = deg => (deg * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

function normalizeText(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function lookupBuiltInCoords(address = {}) {
  const cleanCity = normalizeText(address.city);
  const cleanState = normalizeText(address.state);
  const cleanPin = String(address.postalCode ?? '').trim().toUpperCase();
  const pin3 = cleanPin.slice(0, 3);

  if (cleanCity && CITY_COORDS[cleanCity]) {
    const hit = CITY_COORDS[cleanCity];
    return {
      city: address.city?.trim() || hit.city,
      state: address.state?.trim() || hit.state,
      postalCode: cleanPin,
      lng: hit.lng,
      lat: hit.lat,
      exactCityHit: true,
    };
  }

  if (pin3 && PIN3_TO_CITY[pin3]) {
    const hit = CITY_COORDS[PIN3_TO_CITY[pin3]];
    if (hit) {
      return {
        city: address.city?.trim() || hit.city,
        state: address.state?.trim() || hit.state,
        postalCode: cleanPin,
        lng: hit.lng,
        lat: hit.lat,
        exactCityHit: false,
      };
    }
  }

  if (cleanState && STATE_CENTROIDS[cleanState]) {
    const hit = STATE_CENTROIDS[cleanState];
    return {
      city: address.city?.trim() || address.state?.trim() || 'India',
      state: address.state?.trim() || '',
      postalCode: cleanPin,
      lng: hit.lng,
      lat: hit.lat,
      exactCityHit: false,
    };
  }

  if (/^[1-8]\d{5}$/.test(cleanPin) && REGION_FALLBACK_BY_PIN1[cleanPin[0]]) {
    const hit = REGION_FALLBACK_BY_PIN1[cleanPin[0]];
    return {
      city: address.city?.trim() || 'India',
      state: address.state?.trim() || '',
      postalCode: cleanPin,
      lng: hit.lng,
      lat: hit.lat,
      exactCityHit: false,
    };
  }

  return {
    city: address.city?.trim() || 'Bengaluru',
    state: address.state?.trim() || 'Karnataka',
    postalCode: cleanPin,
    lng: 77.5946,
    lat: 12.9716,
    exactCityHit: false,
  };
}

export async function resolveDestinationCoordinates(address = {}, { allowNetwork = true } = {}) {
  const baseline = lookupBuiltInCoords(address);
  if (baseline.exactCityHit || !allowNetwork || env.NODE_ENV === 'test') {
    const { exactCityHit, ...coords } = baseline;
    return coords;
  }

  const queryParts = [address.city, address.state, address.postalCode, address.country]
    .map(v => String(v ?? '').trim())
    .filter(Boolean);
  if (!queryParts.length) {
    const { exactCityHit, ...coords } = baseline;
    return coords;
  }

  const cacheKey = queryParts.join('|').toLowerCase();
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey);
  }

  try {
    const url = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({
      format: 'json',
      limit: '1',
      q: queryParts.join(', '),
    }).toString();

    const response = await fetch(url, {
      signal: AbortSignal.timeout(2000),
      headers: {
        'User-Agent': 'VentoEcommercePlatform/1.0 (zero-key-order-tracking)',
        Accept: 'application/json',
      },
    });
    if (response.ok) {
      const results = await response.json();
      const first = Array.isArray(results) ? results[0] : null;
      const lat = Number(first?.lat);
      const lng = Number(first?.lon);
      if (Number.isFinite(lng) && Number.isFinite(lat)) {
        const resolved = {
          city: baseline.city,
          state: baseline.state,
          postalCode: baseline.postalCode,
          lng: roundCoord(lng),
          lat: roundCoord(lat),
        };
        geocodeCache.set(cacheKey, resolved);
        return resolved;
      }
    }
  } catch {
    // Instant fallback to built-in coordinates when offline or timed out.
  }

  const { exactCityHit, ...fallback } = baseline;
  geocodeCache.set(cacheKey, fallback);
  return fallback;
}

export function resolveDestinationCoordinatesSync(address = {}) {
  const { exactCityHit, ...coords } = lookupBuiltInCoords(address);
  return coords;
}

function byCode(code) {
  return WAREHOUSES_AND_HUBS.find(w => w.hubCode === code);
}

export function pickOriginWarehouse(categorySlugs = [], destination = { lng: 77.5946, lat: 12.9716 }) {
  const normalized = categorySlugs.map(s => String(s ?? '').toLowerCase());
  const matches = slugSet => normalized.some(s => slugSet.includes(s));

  if (matches(['apparel', 'shirts', 'footwear', 'dresses', 'outerwear', 'bags', 'eyewear', 'jewellery', 'carry'])) {
    return destination.lat >= 21.5 && destination.lng <= 76.5
      ? byCode('STV-GW-01')
      : byCode('BOM-GW-01');
  }
  if (matches(['home', 'lighting', 'decor', 'kitchen', 'furniture', 'sports'])) {
    return destination.lng >= 84.5 && destination.lat >= 19.5
      ? byCode('CCU-HUB-01')
      : byCode('HYD-HUB-01');
  }
  if (matches(['electronics', 'computing', 'displays', 'storage', 'phones'])) {
    return destination.lat >= 24.5
      ? byCode('DEL-GW-01')
      : byCode('BLR-GW-01');
  }
  return destination.lat >= 25.0 ? byCode('DEL-GW-01') : byCode('BLR-GW-01');
}

function pickRegionalHub(origin, destination) {
  const originCity = normalizeText(origin.city);
  const destCity = normalizeText(destination.city);
  if (originCity === destCity) return null;

  const candidates = WAREHOUSES_AND_HUBS.filter(h =>
    (h.facilityType === 'REGIONAL_HUB' || h.facilityType === 'ORIGIN_WAREHOUSE')
    && normalizeText(h.city) !== originCity
    && normalizeText(h.city) !== destCity,
  );

  const directDist = haversineKm(origin.lng, origin.lat, destination.lng, destination.lat);
  if (directDist < 120) return null;

  let best = candidates[0];
  let bestScore = Infinity;
  for (const hub of candidates) {
    const leg1 = haversineKm(origin.lng, origin.lat, hub.lng, hub.lat);
    const leg2 = haversineKm(hub.lng, hub.lat, destination.lng, destination.lat);
    const detour = leg1 + leg2 - directDist;
    const balance = Math.abs(leg1 - leg2) * 0.15;
    const score = detour + balance;
    if (score < bestScore) {
      bestScore = score;
      best = hub;
    }
  }
  return best ?? null;
}

function pickSortingGodown(origin, regionalHub, destination) {
  const usedCities = new Set([
    normalizeText(origin.city),
    ...(regionalHub ? [normalizeText(regionalHub.city)] : []),
  ]);
  const destCity = normalizeText(destination.city);
  const destState = normalizeText(destination.state);
  const pin = String(destination.postalCode ?? '');

  if (destState === 'odisha' || destState === 'orissa' || /^(75|76|77)/.test(pin)) {
    const preferCuttack = destCity === 'bhubaneswar' || destCity === 'puri';
    const odishaHub = byCode(preferCuttack ? 'CTC-GDN-01' : 'BBI-GDN-01');
    if (odishaHub && !usedCities.has(normalizeText(odishaHub.city))) {
      return odishaHub;
    }
  }

  const candidates = WAREHOUSES_AND_HUBS.filter(h =>
    (h.facilityType === 'SORTING_GODOWN' || h.facilityType === 'REGIONAL_HUB')
    && !usedCities.has(normalizeText(h.city))
    && normalizeText(h.city) !== destCity,
  );

  let best = null;
  let bestDist = Infinity;
  for (const hub of candidates) {
    const dist = haversineKm(hub.lng, hub.lat, destination.lng, destination.lat);
    if (dist < bestDist) {
      bestDist = dist;
      best = hub;
    }
  }

  if (best) return best;

  return {
    name: `${destination.city} Central Sorting Godown`,
    hubCode: `${cityCodeFor(destination.city)}-GDN-01`,
    city: destination.city,
    state: destination.state || '',
    facilityType: 'SORTING_GODOWN',
    lng: roundCoord(destination.lng - 0.08),
    lat: roundCoord(destination.lat - 0.05),
  };
}

function cityCodeFor(city) {
  const letters = String(city ?? 'VNT').replace(/[^A-Za-z]/g, '').toUpperCase();
  return (letters.slice(0, 3) || 'VNT').padEnd(3, 'X');
}

function pickLocalDispatchHub(destination) {
  const destCity = normalizeText(destination.city);
  const dedicated = WAREHOUSES_AND_HUBS.find(
    h => h.facilityType === 'LOCAL_DISPATCH' && normalizeText(h.city) === destCity,
  );
  if (dedicated) return dedicated;

  return {
    name: `${destination.city} Local Delivery Hub`,
    hubCode: `${cityCodeFor(destination.city)}-DSP-01`,
    city: destination.city,
    state: destination.state || '',
    facilityType: 'LOCAL_DISPATCH',
    lng: roundCoord(destination.lng - 0.022),
    lat: roundCoord(destination.lat + 0.018),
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

export function carrierForPin(postalCode) {
  const pin = String(postalCode ?? '').trim();
  const prefix3 = pin.slice(0, 3);
  if (prefix3 === '560') return 'Vento Bengaluru Metro Express';
  if (['110', '400', '411', '500', '600', '700', '380', '302', '682', '751', '752'].includes(prefix3)) {
    return 'Vento Metro Air Express';
  }
  return 'Vento Pan-India Priority';
}

export function estimateDeliveryAt(baseDate, postalCode) {
  const pin = String(postalCode ?? '').trim();
  const prefix3 = pin.slice(0, 3);
  const transitDays = prefix3 === '560' ? 1
    : ['110', '400', '411', '500', '600', '700', '380', '302', '682', '751', '752'].includes(prefix3) ? 2
      : 4;
  const cursor = new Date(baseDate.getTime());
  let remaining = transitDays;
  while (remaining > 0) {
    cursor.setDate(cursor.getDate() + 1);
    if (cursor.getDay() !== 0) remaining -= 1;
  }
  return cursor;
}

export function interpolateRoutePosition(stops, progress, customLabel) {
  if (!stops?.length) return { lng: 77.5946, lat: 12.9716, label: customLabel || 'Vento Fulfillment' };
  const clamped = Math.max(0, Math.min(1, Number(progress) || 0));
  if (stops.length === 1 || clamped <= 0) {
    const first = stops[0];
    return { lng: first.lng, lat: first.lat, label: customLabel || `${first.name} (${first.city})` };
  }
  if (clamped >= 1) {
    const last = stops[stops.length - 1];
    return { lng: last.lng, lat: last.lat, label: customLabel || `Delivered · ${last.city}` };
  }
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const t = scaled - idx;
  const from = stops[idx];
  const to = stops[idx + 1];
  const lng = roundCoord(from.lng + (to.lng - from.lng) * t);
  const lat = roundCoord(from.lat + (to.lat - from.lat) * t);
  const currentStop = stops.find(s => s.status === 'CURRENT') ?? to;
  return {
    lng,
    lat,
    label: customLabel || `${currentStop.name} (${currentStop.city})`,
  };
}

function toStop(hub, status, arrivedAt) {
  return {
    name: hub.name,
    hubCode: hub.hubCode,
    city: hub.city,
    state: hub.state || '',
    facilityType: hub.facilityType,
    lng: roundCoord(hub.lng),
    lat: roundCoord(hub.lat),
    status,
    ...(arrivedAt && { arrivedAt }),
  };
}

export function buildGodownChain({ destination, categorySlugs = [] }) {
  const origin = pickOriginWarehouse(categorySlugs, destination);
  const regional = pickRegionalHub(origin, destination);
  const sorting = pickSortingGodown(origin, regional, destination);
  const localDispatch = pickLocalDispatchHub(destination);

  const destStop = {
    name: 'Customer Delivery Address',
    hubCode: destination.postalCode ? `DEST-${destination.postalCode}` : 'DEST-ADDR',
    city: destination.city,
    state: destination.state || '',
    facilityType: 'DESTINATION',
    lng: roundCoord(destination.lng),
    lat: roundCoord(destination.lat),
  };

  const chain = [origin];
  if (regional) chain.push(regional);
  if (sorting && !chain.some(s => s.hubCode === sorting.hubCode)) chain.push(sorting);
  if (localDispatch && !chain.some(s => s.hubCode === localDispatch.hubCode)) chain.push(localDispatch);
  chain.push(destStop);

  return { origin, chain };
}

export function buildTrackingSnapshot({
  orderNumber,
  orderStatus,
  paymentStatus,
  shippingAddressSnapshot,
  destinationCoords,
  categorySlugs = [],
  createdAt = new Date(),
  updatedAt = createdAt,
}) {
  const dest = destinationCoords ?? resolveDestinationCoordinatesSync(shippingAddressSnapshot);
  const { origin, chain } = buildGodownChain({ destination: dest, categorySlugs });
  const now = updatedAt instanceof Date ? updatedAt : new Date(updatedAt);
  const placedAt = createdAt instanceof Date ? createdAt : new Date(createdAt);

  const statusProgressMap = {
    PENDING_PAYMENT: 0.08,
    CONFIRMED: 0.15,
    SHIPPED: 0.6,
    DELIVERED: 1.0,
    CANCELLED: 0,
  };
  const progress = statusProgressMap[orderStatus] ?? 0.15;

  let currentIdx = 0;
  if (orderStatus === 'SHIPPED') {
    currentIdx = Math.min(chain.length - 2, Math.max(1, chain.length >= 5 ? 2 : 1));
  } else if (orderStatus === 'DELIVERED') {
    currentIdx = chain.length - 1;
  }

  const stops = chain.map((hub, idx) => {
    if (orderStatus === 'CANCELLED') {
      return toStop(hub, idx === 0 ? 'PASSED' : 'UPCOMING', idx === 0 ? placedAt : undefined);
    }
    if (orderStatus === 'DELIVERED' || idx < currentIdx) {
      return toStop(hub, 'PASSED', idx === 0 ? placedAt : now);
    }
    if (idx === currentIdx) {
      return toStop(hub, 'CURRENT', idx === 0 ? placedAt : now);
    }
    return toStop(hub, 'UPCOMING');
  });

  const events = [
    {
      status: 'PLACED',
      title: 'Order placed',
      description: orderStatus === 'PENDING_PAYMENT'
        ? 'Order received and inventory reserved awaiting payment confirmation.'
        : 'Order verified and queued at origin fulfillment godown.',
      location: `${origin.name}, ${origin.city}`,
      hubCode: origin.hubCode,
      facilityType: 'ORIGIN_WAREHOUSE',
      lng: origin.lng,
      lat: origin.lat,
      timestamp: placedAt,
    },
  ];

  if (orderStatus === 'CONFIRMED' || orderStatus === 'SHIPPED' || orderStatus === 'DELIVERED') {
    const packedAt = new Date(placedAt.getTime() + 20 * 60 * 1000);
    events.push({
      status: 'CONFIRMED',
      title: 'Confirmed & packed at godown',
      description: paymentStatus === 'DUE'
        ? `COD order verified and packed at ${origin.name}.`
        : `Payment settled and order packed at ${origin.name}.`,
      location: `${origin.name}, ${origin.city}`,
      hubCode: origin.hubCode,
      facilityType: 'ORIGIN_WAREHOUSE',
      lng: origin.lng,
      lat: origin.lat,
      timestamp: packedAt,
    });
  }

  if (orderStatus === 'SHIPPED' || orderStatus === 'DELIVERED') {
    for (let i = 1; i <= Math.min(currentIdx, stops.length - 2); i += 1) {
      const stop = stops[i];
      events.push({
        status: 'SHIPPED',
        title: i === 1 ? `Dispatched via ${stop.name}` : `Arrived at ${stop.name}`,
        description: `Scanned at ${stop.city}${stop.state ? ', ' + stop.state : ''} (${stop.hubCode}).`,
        location: `${stop.name}, ${stop.city}`,
        hubCode: stop.hubCode,
        facilityType: stop.facilityType,
        lng: stop.lng,
        lat: stop.lat,
        timestamp: new Date(placedAt.getTime() + (i + 1) * 4 * 3600 * 1000),
      });
    }
  }

  if (orderStatus === 'DELIVERED') {
    const finalDest = stops[stops.length - 1];
    events.push({
      status: 'DELIVERED',
      title: 'Delivered',
      description: `Delivered to ${shippingAddressSnapshot?.recipientName || 'customer'} in ${finalDest.city}.`,
      location: [shippingAddressSnapshot?.line1, finalDest.city, dest.postalCode].filter(Boolean).join(', '),
      hubCode: finalDest.hubCode,
      facilityType: 'DESTINATION',
      lng: finalDest.lng,
      lat: finalDest.lat,
      timestamp: now,
    });
  }

  if (orderStatus === 'CANCELLED') {
    events.push({
      status: 'CANCELLED',
      title: paymentStatus === 'EXPIRED' ? 'Reservation expired' : 'Order cancelled',
      description: paymentStatus === 'REFUNDED'
        ? 'Order cancelled, inventory restored, and refund completed.'
        : 'Order cancelled and reserved stock released.',
      location: `${origin.name}, ${origin.city}`,
      hubCode: origin.hubCode,
      facilityType: 'ORIGIN_WAREHOUSE',
      lng: origin.lng,
      lat: origin.lat,
      timestamp: now,
    });
  }

  const currentStop = stops.find(s => s.status === 'CURRENT') ?? stops[0];
  const currentPosition = orderStatus === 'CANCELLED'
    ? { lng: origin.lng, lat: origin.lat, label: `Cancelled · ${origin.city}` }
    : interpolateRoutePosition(stops, progress, `${currentStop.name} (${currentStop.city})`);

  return {
    trackingNumber: deriveTrackingNumber(orderNumber),
    carrier: carrierForPin(dest.postalCode),
    estimatedDeliveryAt: estimateDeliveryAt(placedAt, dest.postalCode),
    events,
    route: {
      origin: {
        name: origin.name,
        hubCode: origin.hubCode,
        city: origin.city,
        state: origin.state || '',
        lng: origin.lng,
        lat: origin.lat,
      },
      stops,
      destination: {
        city: dest.city,
        state: dest.state || '',
        postalCode: dest.postalCode || '',
        lng: dest.lng,
        lat: dest.lat,
      },
      progress,
      currentPosition,
    },
  };
}

export function applyTrackingTransition(order, nextStatus, details = {}) {
  const baseTracking = order.tracking?.route?.stops?.length
    ? order.tracking.toObject ? order.tracking.toObject() : JSON.parse(JSON.stringify(order.tracking))
    : buildTrackingSnapshot({
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      shippingAddressSnapshot: order.shippingAddressSnapshot,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    });

  const now = details.timestamp ? new Date(details.timestamp) : new Date();
  const stops = baseTracking.route.stops;
  const origin = baseTracking.route.origin;
  const dest = baseTracking.route.destination;

  if (nextStatus === 'CONFIRMED') {
    baseTracking.route.progress = 0.15;
    stops.forEach((s, idx) => {
      s.status = idx === 0 ? 'CURRENT' : 'UPCOMING';
      if (idx === 0) s.arrivedAt = s.arrivedAt ?? now;
    });
    baseTracking.route.currentPosition = interpolateRoutePosition(
      stops, 0.15, `${origin.name} (${origin.city})`,
    );
    baseTracking.events.push({
      status: 'CONFIRMED',
      title: 'Confirmed & packed at godown',
      description: order.paymentStatus === 'DUE'
        ? `COD order confirmed and packed at ${origin.name}.`
        : `Payment verified and packed at ${origin.name}.`,
      location: `${origin.name}, ${origin.city}`,
      hubCode: origin.hubCode,
      facilityType: 'ORIGIN_WAREHOUSE',
      lng: origin.lng,
      lat: origin.lat,
      timestamp: now,
    });
    return baseTracking;
  }

  if (nextStatus === 'CANCELLED') {
    baseTracking.route.progress = 0;
    stops.forEach((s, idx) => {
      if (idx === 0) s.status = 'PASSED';
      else if (s.status === 'CURRENT') s.status = 'UPCOMING';
    });
    baseTracking.route.currentPosition = {
      lng: origin.lng,
      lat: origin.lat,
      label: `Cancelled · ${origin.city}`,
    };
    baseTracking.events.push({
      status: 'CANCELLED',
      title: details.title || (order.paymentStatus === 'EXPIRED' ? 'Reservation expired' : 'Order cancelled'),
      description: details.description || 'Order cancelled and reserved stock released.',
      location: `${origin.name}, ${origin.city}`,
      hubCode: origin.hubCode,
      facilityType: 'ORIGIN_WAREHOUSE',
      lng: origin.lng,
      lat: origin.lat,
      timestamp: now,
    });
    return baseTracking;
  }

  if (nextStatus === 'DELIVERED') {
    baseTracking.route.progress = 1.0;
    stops.forEach(s => {
      s.status = 'PASSED';
      s.arrivedAt = s.arrivedAt ?? now;
    });
    const last = stops[stops.length - 1];
    baseTracking.route.currentPosition = {
      lng: dest.lng,
      lat: dest.lat,
      label: `Delivered · ${dest.city}`,
    };
    baseTracking.events.push({
      status: 'DELIVERED',
      title: details.title || 'Delivered',
      description: details.description
        || details.note
        || `Delivered to ${order.shippingAddressSnapshot?.recipientName || 'customer'} in ${dest.city}.`,
      location: details.location || [order.shippingAddressSnapshot?.line1, dest.city, dest.postalCode].filter(Boolean).join(', '),
      hubCode: last.hubCode,
      facilityType: 'DESTINATION',
      lng: dest.lng,
      lat: dest.lat,
      timestamp: now,
    });
    return baseTracking;
  }

  // SHIPPED or intermediate hub scan
  const requestedHub = details.hubCode ? byCode(details.hubCode) : null;
  let targetIdx = details.outForDelivery
    ? Math.max(1, stops.length - 2)
    : stops.findIndex(s => s.hubCode === details.hubCode);

  if (targetIdx < 0) {
    const currentIdx = stops.findIndex(s => s.status === 'CURRENT');
    if (order.orderStatus === 'SHIPPED' && currentIdx >= 0 && currentIdx < stops.length - 2) {
      targetIdx = currentIdx + 1;
    } else {
      targetIdx = Math.min(stops.length - 2, Math.max(1, stops.length >= 5 ? 2 : 1));
    }
  }

  // If Staff provided a custom city/hub that isn't already in stops, update the active transit stop coordinates cleanly.
  let activeStop = stops[targetIdx];
  if (requestedHub && activeStop.hubCode !== requestedHub.hubCode && targetIdx > 0 && targetIdx < stops.length - 1) {
    activeStop.name = requestedHub.name;
    activeStop.hubCode = requestedHub.hubCode;
    activeStop.city = requestedHub.city;
    activeStop.state = requestedHub.state || '';
    activeStop.lng = requestedHub.lng;
    activeStop.lat = requestedHub.lat;
  } else if (!requestedHub && details.city) {
    const resolvedCustom = resolveDestinationCoordinatesSync({ city: details.city, state: details.state });
    if (targetIdx > 0 && targetIdx < stops.length - 1) {
      activeStop.name = details.location || `${resolvedCustom.city} Transit Hub`;
      activeStop.city = resolvedCustom.city;
      activeStop.state = resolvedCustom.state || activeStop.state;
      activeStop.lng = resolvedCustom.lng;
      activeStop.lat = resolvedCustom.lat;
    }
  }

  stops.forEach((s, idx) => {
    if (idx < targetIdx) {
      s.status = 'PASSED';
      s.arrivedAt = s.arrivedAt ?? now;
    } else if (idx === targetIdx) {
      s.status = 'CURRENT';
      s.arrivedAt = now;
    } else {
      s.status = 'UPCOMING';
    }
  });

  const progress = details.outForDelivery || activeStop.facilityType === 'LOCAL_DISPATCH'
    ? 0.85
    : Math.max(0.6, Math.min(0.85, roundCoord(targetIdx / Math.max(1, stops.length - 1))));
  baseTracking.route.progress = progress;

  const eventLabel = details.location || `${activeStop.name}, ${activeStop.city}`;
  baseTracking.route.currentPosition = interpolateRoutePosition(
    stops,
    progress,
    details.outForDelivery ? `Out for delivery · ${activeStop.city}` : eventLabel,
  );

  baseTracking.events.push({
    status: details.outForDelivery ? 'OUT_FOR_DELIVERY' : 'SHIPPED',
    title: details.title || (details.outForDelivery ? 'Out for delivery' : `Arrived at ${activeStop.name}`),
    description: details.description || details.note || `Scanned at ${eventLabel} (${activeStop.hubCode}).`,
    location: eventLabel,
    hubCode: activeStop.hubCode,
    facilityType: details.facilityType || activeStop.facilityType,
    lng: activeStop.lng,
    lat: activeStop.lat,
    timestamp: now,
  });

  return baseTracking;
}

export function withSynthesizedTracking(order) {
  if (!order) return order;
  if (order.tracking?.route?.stops?.length) return order;
  const tracking = buildTrackingSnapshot({
    orderNumber: order.orderNumber,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    shippingAddressSnapshot: order.shippingAddressSnapshot,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  });
  return { ...order, tracking };
}
