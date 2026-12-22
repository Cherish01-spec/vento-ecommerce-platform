import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { apiRequest } from './auth/api';
import { useToast } from './components/ui';

const LOCATION_KEY = 'vento_delivery_location';

const LocationContext = createContext(null);

function readStoredLocation() {
  try {
    const raw = localStorage.getItem(LOCATION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.postalCode) return parsed;
    }
    const legacyPin = sessionStorage.getItem('vento_delivery_pin');
    if (legacyPin) return { postalCode: legacyPin, city: legacyPin, source: 'manual' };
  } catch {
    // Ignore storage access errors.
  }
  return null;
}

function writeStoredLocation(loc) {
  try {
    if (loc?.postalCode) {
      localStorage.setItem(LOCATION_KEY, JSON.stringify(loc));
      sessionStorage.setItem('vento_delivery_pin', loc.postalCode);
    } else {
      localStorage.removeItem(LOCATION_KEY);
      sessionStorage.removeItem('vento_delivery_pin');
    }
  } catch {
    // Ignore storage errors.
  }
}

export function LocationProvider({ children }) {
  const { user } = useAuth();
  const notify = useToast();

  const [location, setLocation] = useState(() => readStoredLocation());
  const [addresses, setAddresses] = useState([]);
  const [detecting, setDetecting] = useState(false);

  const applyPostalCode = useCallback(async (postalCode, { silent = false } = {}) => {
    const cleaned = String(postalCode || '').trim();
    if (!cleaned) return null;
    const qs = new URLSearchParams({ postalCode: cleaned });
    const data = await apiRequest(`delivery/lookup?${qs.toString()}`);
    const resolved = data.location;
    const next = {
      postalCode: resolved.postalCode,
      city: resolved.city || resolved.postalCode,
      state: resolved.state || '',
      zone: resolved.zone || '',
      source: 'manual',
    };
    setLocation(next);
    writeStoredLocation(next);
    if (!silent) {
      notify(`Delivery location updated to ${next.city} ${next.postalCode}.`);
    }
    return next;
  }, [notify]);

  const applyCoordinates = useCallback(async ({ silent = false } = {}) => {
    if (!navigator.geolocation) {
      const msg = 'Browser location is not supported. Enter your PIN code on any product page.';
      if (!silent) notify(msg, 'warning');
      return null;
    }
    setDetecting(true);
    try {
      const coords = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          pos => resolve(pos.coords),
          err => reject(new Error(err.code === 1
            ? 'Location access was blocked in your browser. You can allow it in site settings or enter a PIN on a product page.'
            : 'Could not detect your current location.')),
          { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
        );
      });
      const qs = new URLSearchParams({
        lat: String(coords.latitude),
        lon: String(coords.longitude),
      });
      const data = await apiRequest(`delivery/lookup?${qs.toString()}`);
      const resolved = data.location;
      const next = {
        postalCode: resolved.postalCode,
        city: resolved.city || resolved.postalCode,
        state: resolved.state || '',
        zone: resolved.zone || '',
        source: 'geo',
      };
      setLocation(next);
      writeStoredLocation(next);
      if (!silent) {
        notify(`Location updated to ${next.city} ${next.postalCode}.`);
      }
      return next;
    } catch (failure) {
      if (!silent) notify(failure.message || 'Could not detect location.', 'warning');
      return null;
    } finally {
      setDetecting(false);
    }
  }, [notify]);

  // Request geolocation only from the explicit location controls.
  // Load saved addresses for logged-in users and sync default if no manual/geo location exists.
  useEffect(() => {
    if (!user) {
      setAddresses([]);
      return;
    }
    let active = true;
    apiRequest('addresses')
      .then(data => {
        if (!active) return;
        const list = data.addresses ?? [];
        setAddresses(list);
        const def = list.find(a => a.isDefault) ?? list[0];
        if (def) {
          setLocation(prev => {
            if ((prev?.source === 'manual' || prev?.source === 'geo') && prev?.postalCode) return prev;
            const next = {
              postalCode: def.postalCode,
              city: def.city || def.postalCode,
              state: def.state || '',
              addressId: def._id,
              label: def.label || def.recipientName || '',
              source: 'address',
            };
            writeStoredLocation(next);
            return next;
          });
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [user]);

  const selectSavedAddress = useCallback((address, { silent = false } = {}) => {
    if (!address) return null;
    const next = {
      postalCode: address.postalCode,
      city: address.city || address.postalCode,
      state: address.state || '',
      addressId: address._id,
      label: address.label || address.recipientName || '',
      source: 'address',
    };
    setLocation(next);
    writeStoredLocation(next);
    if (!silent) {
      notify(`Delivering to ${next.city} ${next.postalCode}.`);
    }
    return next;
  }, [notify]);

  return (
    <LocationContext.Provider value={{
      location,
      addresses,
      detecting,
      requestCurrentLocation: applyCoordinates,
      applyPostalCode,
      applyCoordinates,
      selectSavedAddress,
    }}>
      {children}
    </LocationContext.Provider>
  );
}

export function useDeliveryLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useDeliveryLocation must be used inside LocationProvider');
  return ctx;
}
