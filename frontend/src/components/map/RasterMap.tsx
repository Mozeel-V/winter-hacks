import {type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState} from 'react';

export type RasterPin = {
  lat: number;
  lon: number;
  name: string;
  kind: string;
  id?: string;
};

const colors: Record<string, string> = {
  Shelter: '#A84D2D',
  Request: '#D08A35',
  Volunteer: '#3E5A4D',
};

const TILE_SIZE = 256;
const MIN_ZOOM = 3;
const MAX_ZOOM = 16;
const FOCUS_ZOOM = 13;
const DEFAULT_VIEW = {lat: 28.63, lon: 77.22, zoom: 10};

function clampLat(lat: number) {
  return Math.max(-85.0511, Math.min(85.0511, lat));
}

function project(lat: number, lon: number, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const sin = Math.sin((clampLat(lat) * Math.PI) / 180);
  return {
    x: ((lon + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

function unproject(x: number, y: number, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  return {
    lat: clampLat((180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))),
    lon: (x / scale) * 360 - 180,
  };
}

function fitView(pins: RasterPin[], width: number, height: number) {
  if (!pins.length || width <= 0 || height <= 0) return DEFAULT_VIEW;
  const points = pins.map(pin => project(pin.lat, pin.lon, 0));
  const minX = Math.min(...points.map(point => point.x));
  const maxX = Math.max(...points.map(point => point.x));
  const minY = Math.min(...points.map(point => point.y));
  const maxY = Math.max(...points.map(point => point.y));
  const padding = 72;
  const fitX = Math.log2(Math.max(1, width - padding) / Math.max(1e-6, maxX - minX));
  const fitY = Math.log2(Math.max(1, height - padding) / Math.max(1e-6, maxY - minY));
  const zoom = Math.max(MIN_ZOOM, Math.min(13, Math.floor(Math.min(fitX, fitY))));
  const center = unproject((minX + maxX) / 2, (minY + maxY) / 2, 0);
  return {lat: center.lat, lon: center.lon, zoom};
}

function pinKey(pin: RasterPin) {
  return pin.id || `${pin.kind}:${pin.name}`;
}

export function RasterMap({
  pins,
  selectedName,
  onSelect,
  tileUrl,
  onError,
}: {
  pins: RasterPin[];
  selectedName?: string;
  onSelect?: (pin: RasterPin) => void;
  tileUrl: string;
  onError: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const fitted = useRef(false);
  const initialFocus = selectedName ? pins.find(pin => pin.name === selectedName) : undefined;
  const focused = useRef<string | null>(
    initialFocus ? `${initialFocus.lat},${initialFocus.lon}` : null,
  );
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    centerX: number;
    centerY: number;
  } | null>(null);
  const [size, setSize] = useState({width: 0, height: 0});
  const [view, setView] = useState(() =>
    initialFocus
      ? {lat: initialFocus.lat, lon: initialFocus.lon, zoom: FOCUS_ZOOM}
      : DEFAULT_VIEW,
  );

  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      setSize({width: Math.round(rect.width), height: Math.round(rect.height)});
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const focusPin = selectedName ? pins.find(pin => pin.name === selectedName) : undefined;
  const focusLat = focusPin?.lat;
  const focusLon = focusPin?.lon;

  useEffect(() => {
    if (focusLat !== undefined && focusLon !== undefined) {
      const key = `${focusLat},${focusLon}`;
      if (focused.current !== key) {
        focused.current = key;
        setView(current => ({
          ...current,
          lat: focusLat,
          lon: focusLon,
          zoom: Math.max(current.zoom, FOCUS_ZOOM),
        }));
      }
      fitted.current = true;
      return;
    }
    if (fitted.current || !pins.length || !size.width || !size.height) return;
    fitted.current = true;
    setView(fitView(pins, size.width, size.height));
  }, [focusLat, focusLon, pins, size]);

  const layout = useMemo(() => {
    if (!size.width || !size.height) {
      return {tiles: [], markers: [], left: 0, top: 0};
    }
    const center = project(view.lat, view.lon, view.zoom);
    const left = center.x - size.width / 2;
    const top = center.y - size.height / 2;
    const count = 2 ** view.zoom;
    const minTileX = Math.floor(left / TILE_SIZE);
    const maxTileX = Math.floor((left + size.width) / TILE_SIZE);
    const minTileY = Math.floor(top / TILE_SIZE);
    const maxTileY = Math.floor((top + size.height) / TILE_SIZE);
    const tiles = [];
    for (
      let tileY = Math.max(0, minTileY);
      tileY <= Math.min(count - 1, maxTileY);
      tileY += 1
    ) {
      for (let tileX = minTileX; tileX <= maxTileX; tileX += 1) {
        const wrappedX = ((tileX % count) + count) % count;
        const url = tileUrl
          .replaceAll('{z}', String(view.zoom))
          .replaceAll('{x}', String(wrappedX))
          .replaceAll('{y}', String(tileY));
        tiles.push({
          key: `${view.zoom}/${tileX}/${tileY}`,
          url,
          left: tileX * TILE_SIZE - left,
          top: tileY * TILE_SIZE - top,
        });
      }
    }
    const markers = pins.flatMap(pin => {
      const point = project(pin.lat, pin.lon, view.zoom);
      const x = point.x - left;
      const y = point.y - top;
      if (x < -24 || x > size.width + 24 || y < -24 || y > size.height + 24) return [];
      return [{pin, x, y}];
    });
    return {tiles, markers, left, top};
  }, [pins, size, tileUrl, view]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button, a')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const center = project(view.lat, view.lon, view.zoom);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      centerX: center.x,
      centerY: center.y,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const next = unproject(
      active.centerX - (event.clientX - active.startX),
      active.centerY - (event.clientY - active.startY),
      view.zoom,
    );
    setView(current => ({...current, lat: next.lat, lon: next.lon}));
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const zoomBy = (delta: number) =>
    setView(current => ({
      ...current,
      zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, current.zoom + delta)),
    }));

  return (
    <div
      ref={container}
      className="raster-map"
      role="group"
      aria-label="Interactive street map"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      {layout.tiles.map(tile => (
        <img
          key={tile.key}
          className="raster-map-tile"
          src={tile.url}
          style={{left: tile.left, top: tile.top}}
          alt=""
          draggable={false}
          onError={onError}
        />
      ))}
      {layout.markers.map(({pin, x, y}) => (
        <button
          key={pinKey(pin)}
          type="button"
          className={`raster-map-marker ${selectedName === pin.name ? 'selected' : ''}`}
          style={{left: x, top: y, background: colors[pin.kind] || '#A84D2D'}}
          title={pin.name}
          aria-label={`${pin.kind}: ${pin.name}`}
          onClick={event => {
            event.stopPropagation();
            onSelect?.(pin);
          }}
        >
          <span className="sr-only">{pin.name}</span>
        </button>
      ))}
      <div className="raster-map-controls">
        <div className="raster-map-zoom" aria-label="Map zoom">
          <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => zoomBy(1)}>
            +
          </button>
          <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => zoomBy(-1)}>
            -
          </button>
        </div>
        <a
          className="raster-map-attribution"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap contributors
        </a>
      </div>
    </div>
  );
}
