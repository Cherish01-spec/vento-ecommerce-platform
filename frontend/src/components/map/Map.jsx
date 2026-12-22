import {
  createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AttributionControl, Map as MapLibreMap, Marker as MapLibreMarker, Popup as MapLibrePopup,
  setWorkerUrl,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';

setWorkerUrl(maplibreWorkerUrl);
import { LocateFixed, Minus, Plus, X } from 'lucide-react';
import { useTheme } from '../../ThemeContext';
import './map.css';

export const CARTO_LIGHT_STYLE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';
export const CARTO_DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

const MapContext = createContext(null);
const MarkerContext = createContext(null);

export function useMap() {
  return useContext(MapContext);
}

function hasWebGLSupport() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext
      && (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl')),
    );
  } catch {
    return false;
  }
}

export function Map({
  center = [78.9629, 20.5937],
  zoom = 4.2,
  className = '',
  height,
  loadingOverlay = null,
  fallback = null,
  children,
}) {
  const { theme } = useTheme();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const styleRef = useRef(theme === 'dark' ? CARTO_DARK_STYLE : CARTO_LIGHT_STYLE);
  const initialCenterRef = useRef(center);
  const initialZoomRef = useRef(zoom);

  const [mapInstance, setMapInstance] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [styleVersion, setStyleVersion] = useState(0);
  const [webglFailed, setWebglFailed] = useState(() => !hasWebGLSupport());

  useEffect(() => {
    if (webglFailed) return;
    const container = containerRef.current;
    if (!container) return;

    let instance;
    try {
      instance = new MapLibreMap({
        container,
        style: styleRef.current,
        center: initialCenterRef.current,
        zoom: initialZoomRef.current,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
      });
      instance.addControl(new AttributionControl({ compact: true }), 'bottom-left');
    } catch {
      setWebglFailed(true);
      return;
    }

    mapRef.current = instance;
    setMapInstance(instance);

    const handleLoad = () => {
      setIsLoaded(true);
      setStyleVersion(v => v + 1);
    };

    const handleError = event => {
      if (event?.error?.message && /webgl/i.test(event.error.message)) {
        setWebglFailed(true);
      }
    };

    instance.once('style.load', handleLoad);
    instance.once('load', () => setIsLoaded(true));
    instance.on('error', handleError);

    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        try {
          instance.resize();
        } catch {
          // Ignore resize errors during unmount.
        }
      });
      resizeObserver.observe(container);
    }

    return () => {
      resizeObserver?.disconnect();
      instance.off('style.load', handleLoad);
      instance.off('error', handleError);
      try {
        instance.remove();
      } catch {
        // Ignore teardown errors.
      }
      mapRef.current = null;
      setMapInstance(null);
      setIsLoaded(false);
    };
  }, [webglFailed]);

  useEffect(() => {
    const instance = mapRef.current;
    if (!instance || !isLoaded) return;
    const nextStyle = theme === 'dark' ? CARTO_DARK_STYLE : CARTO_LIGHT_STYLE;
    if (styleRef.current === nextStyle) return;
    styleRef.current = nextStyle;

    const onStyleLoad = () => setStyleVersion(v => v + 1);
    instance.once('style.load', onStyleLoad);
    instance.setStyle(nextStyle);
    return () => {
      instance.off('style.load', onStyleLoad);
    };
  }, [theme, isLoaded]);

  const value = useMemo(() => ({
    map: mapInstance,
    isLoaded,
    styleVersion,
    theme,
  }), [mapInstance, isLoaded, styleVersion, theme]);

  if (webglFailed && fallback) {
    return fallback;
  }

  return (
    <MapContext.Provider value={value}>
      <div
        className={`vnt-map-frame ${className}`.trim()}
        style={height ? { height } : undefined}
      >
        <div ref={containerRef} className="vnt-map-canvas" aria-label="Interactive shipment route map" />
        {!isLoaded && loadingOverlay}
        {mapInstance && children}
      </div>
    </MapContext.Provider>
  );
}

export function MapControls({ showZoom = true, showReset = true, onReset }) {
  const ctx = useMap();
  const map = ctx?.map;

  const zoomIn = useCallback(() => {
    map?.zoomIn({ duration: 240 });
  }, [map]);

  const zoomOut = useCallback(() => {
    map?.zoomOut({ duration: 240 });
  }, [map]);

  if (!map) return null;

  return (
    <div className="vnt-map-controls" role="group" aria-label="Map controls">
      {showZoom && (
        <>
          <button type="button" className="vnt-map-ctrl-btn" onClick={zoomIn} aria-label="Zoom in" title="Zoom in">
            <Plus size={16} />
          </button>
          <button type="button" className="vnt-map-ctrl-btn" onClick={zoomOut} aria-label="Zoom out" title="Zoom out">
            <Minus size={16} />
          </button>
        </>
      )}
      {showReset && onReset && (
        <button type="button" className="vnt-map-ctrl-btn" onClick={onReset} aria-label="Recenter route" title="Recenter route">
          <LocateFixed size={15} />
        </button>
      )}
    </div>
  );
}

function safeUpsertLineLayer(map, { sourceId, layerId, coordinates, color, width, opacity, dashArray }) {
  const data = {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates,
    },
  };

  const existingSource = map.getSource(sourceId);
  if (existingSource) {
    existingSource.setData(data);
  } else {
    map.addSource(sourceId, { type: 'geojson', data });
  }

  if (!map.getLayer(layerId)) {
    const paint = {
      'line-color': color,
      'line-width': width,
      'line-opacity': opacity,
      ...(dashArray ? { 'line-dasharray': dashArray } : {}),
    };
    map.addLayer({
      id: layerId,
      type: 'line',
      source: sourceId,
      layout: {
        'line-join': 'round',
        'line-cap': 'round',
      },
      paint,
    });
  } else {
    map.setPaintProperty(layerId, 'line-color', color);
    map.setPaintProperty(layerId, 'line-width', width);
    map.setPaintProperty(layerId, 'line-opacity', opacity);
  }
}

function isStyleReady(map) {
  try {
    const style = map.getStyle();
    return Boolean(style && Array.isArray(style.layers) && style.layers.length > 0);
  } catch {
    return false;
  }
}

export function MapRoute({
  id,
  coordinates,
  color = '#087d6d',
  width = 4,
  opacity = 0.9,
  dashArray,
}) {
  const ctx = useMap();
  const autoId = useId().replace(/:/g, '');
  const baseId = id || `route-${autoId}`;
  const sourceId = `${baseId}-src`;
  const layerId = `${baseId}-layer`;

  useEffect(() => {
    const map = ctx?.map;
    if (!map || !coordinates?.length || coordinates.length < 2) return;

    const apply = () => {
      if (!isStyleReady(map)) return;
      try {
        safeUpsertLineLayer(map, { sourceId, layerId, coordinates, color, width, opacity, dashArray });
      } catch {
        // Style transition in progress; styledata/style.load will re-apply.
      }
    };

    apply();
    map.on('style.load', apply);
    map.on('styledata', apply);

    return () => {
      map.off('style.load', apply);
      map.off('styledata', apply);
      try {
        if (map.getLayer(layerId)) map.removeLayer(layerId);
        if (map.getSource(sourceId)) map.removeSource(sourceId);
      } catch {
        // Map already removed.
      }
    };
  }, [ctx?.map, ctx?.isLoaded, ctx?.styleVersion, sourceId, layerId, coordinates, color, width, opacity, dashArray]);

  return null;
}

function sliceLineByProgress(coordinates, progress, anchorCoord) {
  if (!coordinates?.length || coordinates.length < 2) return { completed: [], remaining: [] };
  const clamped = Math.max(0, Math.min(1, Number(progress) || 0));
  if (clamped <= 0) return { completed: [], remaining: coordinates };
  if (clamped >= 1) return { completed: coordinates, remaining: [] };

  // Compute cumulative Euclidean distances along polyline for smooth split
  const cumDist = [0];
  for (let i = 1; i < coordinates.length; i += 1) {
    const dx = coordinates[i][0] - coordinates[i - 1][0];
    const dy = coordinates[i][1] - coordinates[i - 1][1];
    cumDist.push(cumDist[i - 1] + Math.hypot(dx, dy));
  }
  const totalLen = cumDist[cumDist.length - 1];
  if (totalLen <= 0) return { completed: [coordinates[0]], remaining: coordinates };

  let splitDist = clamped * totalLen;
  if (Array.isArray(anchorCoord) && anchorCoord.length === 2) {
    let bestDistSq = Infinity;
    let bestAlong = splitDist;
    for (let i = 0; i < coordinates.length; i += 1) {
      const dx = coordinates[i][0] - anchorCoord[0];
      const dy = coordinates[i][1] - anchorCoord[1];
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestAlong = cumDist[i];
      }
    }
    // Snap toward nearest polyline vertex near anchor if close, else keep ratio
    if (bestAlong > 0 && bestAlong < totalLen) {
      splitDist = bestAlong;
    }
  }

  const completed = [coordinates[0]];
  const remaining = [];
  let splitInserted = false;

  for (let i = 1; i < coordinates.length; i += 1) {
    const prev = coordinates[i - 1];
    const curr = coordinates[i];
    const dPrev = cumDist[i - 1];
    const dCurr = cumDist[i];

    if (!splitInserted && dCurr >= splitDist) {
      const span = Math.max(1e-9, dCurr - dPrev);
      const t = Math.max(0, Math.min(1, (splitDist - dPrev) / span));
      const splitPoint = [
        prev[0] + (curr[0] - prev[0]) * t,
        prev[1] + (curr[1] - prev[1]) * t,
      ];
      completed.push(splitPoint);
      remaining.push(splitPoint, curr);
      splitInserted = true;
    } else if (!splitInserted) {
      completed.push(curr);
    } else {
      remaining.push(curr);
    }
  }

  return {
    completed: completed.length >= 2 ? completed : [],
    remaining: remaining.length >= 2 ? remaining : [],
  };
}

export function RouteProgress({
  id = 'shipment-progress',
  coordinates,
  progress = 0,
  currentCoordinate,
  completedColor = '#087d6d',
  casingColor = '#ffffff',
  remainingColor = '#94a3b8',
  width = 4.5,
}) {
  const { completed, remaining } = useMemo(
    () => sliceLineByProgress(coordinates, progress, currentCoordinate),
    [coordinates, progress, currentCoordinate],
  );

  return (
    <>
      {coordinates?.length >= 2 && (
        <MapRoute
          id={`${id}-upcoming-base`}
          coordinates={remaining.length >= 2 ? remaining : coordinates}
          color={remainingColor}
          width={Math.max(3, width - 1)}
          opacity={0.85}
          dashArray={[2.2, 2.2]}
        />
      )}
      {completed.length >= 2 && (
        <>
          <MapRoute
            id={`${id}-casing`}
            coordinates={completed}
            color={casingColor}
            width={width + 3}
            opacity={0.92}
          />
          <MapRoute
            id={`${id}-completed`}
            coordinates={completed}
            color={completedColor}
            width={width}
            opacity={1}
          />
        </>
      )}
    </>
  );
}

export function MapMarker({
  longitude,
  latitude,
  open = false,
  onOpenChange,
  onClick,
  zIndex = 1,
  children,
}) {
  const ctx = useMap();
  const map = ctx?.map;
  const element = useMemo(() => {
    const el = document.createElement('div');
    el.className = 'vnt-marker-root';
    return el;
  }, []);
  const popupHost = useMemo(() => document.createElement('div'), []);
  const markerRef = useRef(null);
  const popupRef = useRef(null);
  const openRef = useRef(open);
  const onOpenChangeRef = useRef(onOpenChange);
  const onClickRef = useRef(onClick);
  openRef.current = open;
  onOpenChangeRef.current = onOpenChange;
  onClickRef.current = onClick;
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    element.style.zIndex = String(open ? 30 : hovered ? 20 : zIndex);
  }, [element, open, hovered, zIndex]);

  useEffect(() => {
    if (!map || !Number.isFinite(longitude) || !Number.isFinite(latitude)) return;
    const marker = new MapLibreMarker({ element, anchor: 'center' })
      .setLngLat([longitude, latitude])
      .addTo(map);
    markerRef.current = marker;

    const popup = new MapLibrePopup({
      offset: 20,
      closeButton: false,
      closeOnClick: false,
      maxWidth: '290px',
      className: 'vnt-map-popup',
    }).setDOMContent(popupHost);
    popupRef.current = popup;

    const handleEnter = () => setHovered(true);
    const handleLeave = () => setHovered(false);
    const handleClick = event => {
      event.stopPropagation();
      onClickRef.current?.();
      onOpenChangeRef.current?.(!openRef.current);
    };

    element.addEventListener('mouseenter', handleEnter);
    element.addEventListener('mouseleave', handleLeave);
    element.addEventListener('click', handleClick);

    return () => {
      element.removeEventListener('mouseenter', handleEnter);
      element.removeEventListener('mouseleave', handleLeave);
      element.removeEventListener('click', handleClick);
      popup.remove();
      marker.remove();
      markerRef.current = null;
      popupRef.current = null;
    };
  }, [map, element, popupHost]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    markerRef.current?.setLngLat([longitude, latitude]);
    popupRef.current?.setLngLat([longitude, latitude]);
  }, [longitude, latitude]);

  useEffect(() => {
    const popup = popupRef.current;
    if (!map || !popup) return;
    if (open) {
      popup.setLngLat([longitude, latitude]).addTo(map);
    } else {
      popup.remove();
    }
  }, [map, open, longitude, latitude]);

  const value = useMemo(() => ({
    element,
    popupHost,
    open,
    hovered,
    close: () => onOpenChange?.(false),
  }), [element, popupHost, open, hovered, onOpenChange]);

  return <MarkerContext.Provider value={value}>{children}</MarkerContext.Provider>;
}

export const RouteMarker = MapMarker;

export function MarkerContent({ children }) {
  const ctx = useContext(MarkerContext);
  if (!ctx) return null;
  return createPortal(children, ctx.element);
}

export function MarkerTooltip({ children }) {
  const ctx = useContext(MarkerContext);
  if (!ctx || !ctx.hovered || ctx.open) return null;
  return createPortal(
    <div className="vnt-marker-tooltip" role="tooltip">
      {children}
    </div>,
    ctx.element,
  );
}

export function MarkerPopup({ children }) {
  const ctx = useContext(MarkerContext);
  if (!ctx || !ctx.open) return null;
  return createPortal(
    <div className="vnt-popup-card">
      <button
        type="button"
        className="vnt-popup-close"
        aria-label="Close stop details"
        onClick={event => {
          event.stopPropagation();
          ctx.close();
        }}
      >
        <X size={14} />
      </button>
      {children}
    </div>,
    ctx.popupHost,
  );
}
