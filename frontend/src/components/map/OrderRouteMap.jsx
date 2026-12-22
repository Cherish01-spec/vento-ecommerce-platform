import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LngLatBounds } from 'maplibre-gl';
import {
  AlertTriangle, Check, LocateFixed, MapPin, Navigation, Package, Truck, Warehouse,
} from 'lucide-react';
import { useTheme } from '../../ThemeContext';
import { formatTimestamp } from '../../commerce/tracking';
import { Skeleton } from '../ui';
import {
  Map as MapCanvas, MapControls, MapMarker, MarkerContent, MarkerPopup,
  MarkerTooltip, RouteProgress, useMap,
} from './Map';

const osrmCache = new Map();

const FACILITY_LABELS = {
  ORIGIN_WAREHOUSE: 'Origin Warehouse / Godown',
  REGIONAL_HUB: 'Regional Hub',
  SORTING_GODOWN: 'Sorting Godown',
  LOCAL_DISPATCH: 'Local Delivery Hub',
  DESTINATION: 'Customer Destination',
};

const STOP_STATUS_LABELS = {
  PASSED: 'Passed',
  CURRENT: 'Current Location',
  UPCOMING: 'Upcoming',
  CANCELLED: 'Cancelled',
};

function dedupePoints(points) {
  const result = [];
  for (const pt of points) {
    if (!Number.isFinite(pt?.[0]) || !Number.isFinite(pt?.[1])) continue;
    const prev = result[result.length - 1];
    if (!prev || Math.abs(prev[0] - pt[0]) > 1e-4 || Math.abs(prev[1] - pt[1]) > 1e-4) {
      result.push(pt);
    }
  }
  return result;
}

function buildFallbackPath(waypoints) {
  const pts = dedupePoints(waypoints);
  if (pts.length <= 1) return pts;
  const dense = [];
  const steps = 14;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [lng1, lat1] = pts[i];
    const [lng2, lat2] = pts[i + 1];
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      dense.push([lng1 + (lng2 - lng1) * t, lat1 + (lat2 - lat1) * t]);
    }
  }
  dense.push(pts[pts.length - 1]);
  return dense;
}

function computeBounds(points) {
  const valid = dedupePoints(points);
  if (!valid.length) return null;
  const bounds = new LngLatBounds(valid[0], valid[0]);
  for (let i = 1; i < valid.length; i += 1) {
    bounds.extend(valid[i]);
  }
  return bounds;
}

function RouteViewportController({ points, stops, waypointKey, focusTarget, onFocusHandled, recenterToken }) {
  const ctx = useMap();
  const map = ctx?.map;
  const isLoaded = ctx?.isLoaded;
  const fittedKeyRef = useRef('');

  const fitAll = useCallback((duration = 650) => {
    if (!map) return;
    const bounds = computeBounds(points);
    if (!bounds) return;
    try {
      map.resize();
      map.fitBounds(bounds, {
        padding: { top: 52, bottom: 56, left: 48, right: 48 },
        maxZoom: 10.5,
        duration,
      });
    } catch {
      // Ignore fitBounds errors before layout.
    }
  }, [map, points]);

  useEffect(() => {
    if (!map || !waypointKey || fittedKeyRef.current === waypointKey) return;
    fittedKeyRef.current = waypointKey;
    const raf = requestAnimationFrame(() => fitAll(isLoaded ? 500 : 0));
    return () => cancelAnimationFrame(raf);
  }, [map, isLoaded, waypointKey, fitAll]);

  useEffect(() => {
    if (!map || recenterToken === 0) return;
    fitAll(650);
  }, [map, recenterToken, fitAll]);

  useEffect(() => {
    if (!map || !focusTarget) return;
    const match = stops.find(s =>
      (focusTarget.hubCode && s.hubCode === focusTarget.hubCode)
      || (Number.isFinite(focusTarget.lng) && Number.isFinite(focusTarget.lat)
        && Math.hypot(s.lng - focusTarget.lng, s.lat - focusTarget.lat) < 0.08),
    );
    const targetLng = match?.lng ?? focusTarget.lng;
    const targetLat = match?.lat ?? focusTarget.lat;
    if (!Number.isFinite(targetLng) || !Number.isFinite(targetLat)) return;

    try {
      map.flyTo({
        center: [targetLng, targetLat],
        zoom: Math.max(map.getZoom(), 9.2),
        duration: 750,
      });
    } catch {
      // Ignore flyTo errors before style loads.
    }
    if (match) {
      onFocusHandled?.(match.hubCode);
    }
  }, [map, focusTarget, stops, onFocusHandled]);

  return null;
}

function stopIcon(stop, isCancelled) {
  if (isCancelled && stop.facilityType === 'ORIGIN_WAREHOUSE') return <AlertTriangle size={13} />;
  if (stop.facilityType === 'DESTINATION') return <MapPin size={13} />;
  if (stop.facilityType === 'ORIGIN_WAREHOUSE') return <Warehouse size={13} />;
  if (stop.status === 'CURRENT') return <Truck size={14} />;
  if (stop.status === 'PASSED') return <Check size={13} />;
  return <Package size={11} />;
}

export function OrderRouteMap({ route, orderStatus, focusTarget }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const isCancelled = orderStatus === 'CANCELLED';

  const stops = useMemo(() => route?.stops ?? [], [route?.stops]);
  const waypoints = useMemo(
    () => stops.map(s => [s.lng, s.lat]),
    [stops],
  );
  const fallbackLine = useMemo(() => buildFallbackPath(waypoints), [waypoints]);

  const [roadLine, setRoadLine] = useState(null);
  const [selectedHubCode, setSelectedHubCode] = useState(null);
  const [recenterToken, setRecenterToken] = useState(0);

  const waypointKey = useMemo(
    () => dedupePoints(waypoints).map(([lng, lat]) => `${lng.toFixed(4)},${lat.toFixed(4)}`).join(';'),
    [waypoints],
  );

  useEffect(() => {
    setRoadLine(null);
    if (!waypointKey || waypointKey.split(';').length < 2) return;
    if (osrmCache.has(waypointKey)) {
      setRoadLine(osrmCache.get(waypointKey));
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    async function fetchRoadGeometry() {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${waypointKey}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const json = await res.json();
        const coords = json?.routes?.[0]?.geometry?.coordinates;
        if (Array.isArray(coords) && coords.length >= 2) {
          osrmCache.set(waypointKey, coords);
          setRoadLine(coords);
        }
      } catch {
        // Fallback path remains active seamlessly when OSRM is unreachable or timed out.
      } finally {
        clearTimeout(timer);
      }
    }

    fetchRoadGeometry();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [waypointKey]);

  const palette = useMemo(() => (isDark
    ? {
      completedRoute: '#24d6b2',
      casing: '#17191b',
      remainingRoute: '#8a94a6',
      origin: '#39c5e6',
      passed: '#15805d',
      current: '#24d6b2',
      upcoming: '#64748b',
      destination: '#fc459b',
      cancelled: '#b53442',
      iconDark: '#041813',
      iconLight: '#ffffff',
    }
    : {
      completedRoute: '#087d6d',
      casing: '#ffffff',
      remainingRoute: '#64748b',
      origin: '#166579',
      passed: '#11634f',
      current: '#087d6d',
      upcoming: '#64748b',
      destination: '#d92d7c',
      cancelled: '#a02d40',
      iconDark: '#05050a',
      iconLight: '#ffffff',
    }), [isDark]);

  const lineCoords = roadLine ?? fallbackLine;
  const activeCoord = route?.currentPosition
    ? [route.currentPosition.lng, route.currentPosition.lat]
    : undefined;
  const progress = isCancelled ? 0 : (route?.progress ?? 0);

  const visibleStops = useMemo(() => {
    if (!isCancelled || stops.length < 2) return stops;
    return [stops[0], stops[stops.length - 1]];
  }, [isCancelled, stops]);

  const handleRecenter = useCallback(() => {
    setSelectedHubCode(null);
    setRecenterToken(n => n + 1);
  }, []);

  const handleFocusStop = useCallback(hubCode => {
    setSelectedHubCode(hubCode);
  }, []);

  if (!stops.length) return null;

  const originStop = stops[0];
  const destStop = stops[stops.length - 1];
  const intermediateStops = stops.slice(1, -1);
  const crossedCount = isCancelled
    ? 0
    : intermediateStops.filter(s => s.status === 'PASSED' || s.status === 'CURRENT').length;
  const currentHub = isCancelled
    ? `${originStop.city} (Cancelled)`
    : (stops.find(s => s.status === 'CURRENT')?.name
      || route?.currentPosition?.label
      || destStop.city);

  const fallbackCard = (
    <div className="route-map-fallback" role="region" aria-label="Shipment route summary">
      <div className="route-fallback-head">
        <Navigation size={18} />
        <strong>Godown-to-destination route overview</strong>
      </div>
      <ol className="route-fallback-stops">
        {visibleStops.map(stop => (
          <li key={stop.hubCode} className={'fallback-stop state-' + (isCancelled ? 'cancelled' : stop.status.toLowerCase())}>
            <strong>{stop.name}</strong>
            <span>{stop.city}{stop.state ? `, ${stop.state}` : ''} · {stop.hubCode}</span>
            <small>{stop.lat.toFixed(4)}, {stop.lng.toFixed(4)}</small>
          </li>
        ))}
      </ol>
    </div>
  );

  return (
    <div className="route-map-module">
      <MapCanvas
        center={activeCoord ?? [originStop.lng, originStop.lat]}
        zoom={5}
        loadingOverlay={(
          <div className="vnt-map-loading" role="status" aria-label="Loading map tiles">
            <Skeleton width="100%" height="100%" />
            <span className="vnt-map-loading-label">Loading live route map…</span>
          </div>
        )}
        fallback={fallbackCard}
      >
        <RouteViewportController
          points={waypoints}
          stops={visibleStops}
          waypointKey={waypointKey}
          focusTarget={focusTarget}
          onFocusHandled={handleFocusStop}
          recenterToken={recenterToken}
        />
        <MapControls onReset={handleRecenter} />

        {lineCoords.length >= 2 && (
          <RouteProgress
            id="order-route"
            coordinates={lineCoords}
            progress={progress}
            currentCoordinate={activeCoord}
            completedColor={palette.completedRoute}
            casingColor={palette.casing}
            remainingColor={palette.remainingRoute}
            width={4.5}
          />
        )}

        {visibleStops.map(stop => {
          const isCurrent = !isCancelled && stop.status === 'CURRENT';
          const isSelected = selectedHubCode === stop.hubCode;
          const badgeStatus = isCancelled ? 'CANCELLED' : stop.status;

          let bg = palette.upcoming;
          let fg = palette.iconLight;
          if (isCancelled) {
            bg = stop.facilityType === 'ORIGIN_WAREHOUSE' ? palette.cancelled : palette.upcoming;
          } else if (isCurrent) {
            bg = palette.current;
            fg = isDark ? palette.iconDark : palette.iconLight;
          } else if (stop.facilityType === 'DESTINATION') {
            bg = stop.status === 'PASSED' ? palette.passed : palette.destination;
          } else if (stop.facilityType === 'ORIGIN_WAREHOUSE') {
            bg = palette.origin;
          } else if (stop.status === 'PASSED') {
            bg = palette.passed;
          }

          return (
            <MapMarker
              key={stop.hubCode}
              longitude={stop.lng}
              latitude={stop.lat}
              zIndex={isCurrent ? 15 : stop.facilityType === 'DESTINATION' ? 12 : 6}
              open={isSelected}
              onOpenChange={nextOpen => setSelectedHubCode(nextOpen ? stop.hubCode : null)}
            >
              <MarkerContent>
                <div
                  className={[
                    'vnt-hub-pin',
                    isCurrent && 'is-current',
                    !isCancelled && stop.status === 'UPCOMING' && 'is-upcoming',
                    isSelected && 'is-selected',
                  ].filter(Boolean).join(' ')}
                  style={{ backgroundColor: bg, color: fg }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${stop.name} (${STOP_STATUS_LABELS[badgeStatus]})`}
                >
                  {stopIcon(stop, isCancelled)}
                </div>
              </MarkerContent>

              <MarkerTooltip>
                {stop.name} · {STOP_STATUS_LABELS[badgeStatus]}
              </MarkerTooltip>

              <MarkerPopup>
                <span className={'vnt-popup-status ' + badgeStatus.toLowerCase()}>
                  {STOP_STATUS_LABELS[badgeStatus]}
                </span>
                <strong>{stop.name}</strong>
                <span className="vnt-popup-meta">
                  {FACILITY_LABELS[stop.facilityType] ?? stop.facilityType}
                </span>
                <span className="vnt-popup-meta">
                  {[stop.city, stop.state].filter(Boolean).join(', ')}
                </span>
                <span className="vnt-popup-code">Hub {stop.hubCode}</span>
                {stop.arrivedAt && (
                  <span className="vnt-popup-meta">
                    Arrived: {formatTimestamp(stop.arrivedAt)}
                  </span>
                )}
              </MarkerPopup>
            </MapMarker>
          );
        })}
      </MapCanvas>

      <div className="route-summary-strip">
        <div className="route-summary-metrics">
          <div className="route-metric">
            <small>Origin godown</small>
            <strong>{originStop.city} ({originStop.hubCode})</strong>
          </div>
          <div className="route-metric">
            <small>Godowns crossed</small>
            <strong>
              {isCancelled
                ? 'Cancelled before dispatch'
                : `${crossedCount} of ${Math.max(1, intermediateStops.length)} hubs`}
            </strong>
          </div>
          <div className="route-metric">
            <small>Current hub</small>
            <strong>{currentHub}</strong>
          </div>
          <div className="route-metric">
            <small>Destination</small>
            <strong>{[destStop.city, route?.destination?.postalCode].filter(Boolean).join(' · ')}</strong>
          </div>
        </div>
        <button type="button" className="btn-secondary route-recenter-btn" onClick={handleRecenter}>
          <LocateFixed size={15} /> Recenter Route
        </button>
      </div>
    </div>
  );
}
