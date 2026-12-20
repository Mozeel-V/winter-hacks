import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {useAuth} from '../../auth/AuthProvider';

export type WeatherMapPoint = {
  id: string;
  lat: number;
  lon: number;
  apparentC: number | null;
};

const TILE_SIZE = 256;
const MIN_ZOOM = 3;
const MAX_ZOOM = 16;
const DEFAULT_VIEW = {lat: 28.63, lon: 77.16, zoom: 10};
const SVG_WIDTH = 680;
const SVG_HEIGHT = 420;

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

function fitView(points: WeatherMapPoint[], width: number, height: number) {
  if (!points.length || width <= 0 || height <= 0) return DEFAULT_VIEW;
  const projected = points.map(point => project(point.lat, point.lon, 0));
  const minX = Math.min(...projected.map(point => point.x));
  const maxX = Math.max(...projected.map(point => point.x));
  const minY = Math.min(...projected.map(point => point.y));
  const maxY = Math.max(...projected.map(point => point.y));
  const padding = 30;
  const fitX = Math.log2(Math.max(1, width - 2 * padding) / Math.max(1e-6, maxX - minX));
  const fitY = Math.log2(Math.max(1, height - 2 * padding) / Math.max(1e-6, maxY - minY));
  const zoom = Math.max(9, Math.min(12, Math.floor(Math.min(fitX, fitY))));
  const center = unproject((minX + maxX) / 2, (minY + maxY) / 2, 0);
  return {lat: center.lat, lon: center.lon, zoom};
}

function tempColor(value: number | null) {
  if (value === null) return '#DCD1C1';
  if (value <= 8) return '#7A95A0';
  if (value <= 12) return '#A4B39A';
  if (value <= 16) return '#E7B66B';
  return '#D39662';
}

function tempText(value: number | null) {
  return value === null ? '—' : `${Math.round(value)}°`;
}

function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function WeatherRasterMap({
  points,
  tileUrl,
  onError,
}: {
  points: WeatherMapPoint[];
  tileUrl: string;
  onError: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const fitted = useRef(false);
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    centerX: number;
    centerY: number;
  } | null>(null);
  const [size, setSize] = useState({width: 0, height: 0});
  const [view, setView] = useState(DEFAULT_VIEW);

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

  useEffect(() => {
    if (fitted.current || !points.length || !size.width || !size.height) return;
    fitted.current = true;
    setView(fitView(points, size.width, size.height));
  }, [points, size]);

  const layout = useMemo(() => {
    if (!size.width || !size.height) return {tiles: [], markers: []};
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
        tiles.push({
          key: `${view.zoom}/${tileX}/${tileY}`,
          url: tileUrl
            .replaceAll('{z}', String(view.zoom))
            .replaceAll('{x}', String(wrappedX))
            .replaceAll('{y}', String(tileY)),
          left: tileX * TILE_SIZE - left,
          top: tileY * TILE_SIZE - top,
        });
      }
    }
    const markers = points.flatMap((point, index) => {
      const pointPx = project(point.lat, point.lon, view.zoom);
      const x = pointPx.x - left;
      const y = pointPx.y - top;
      if (x < -40 || x > size.width + 40 || y < -40 || y > size.height + 50) return [];
      return [{point, x, y, index}];
    });
    return {tiles, markers};
  }, [points, size, tileUrl, view]);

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
      className="raster-map weather-raster-map"
      role="group"
      aria-label="Interactive forecast map"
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
      {layout.markers.map(({point, x, y, index}) => (
        <div
          key={point.id}
          className="weather-pin weather-raster-pin"
          style={{left: x, top: y}}
          role="img"
          aria-label={`${point.id}: ${tempText(point.apparentC)} apparent temperature`}
          title={`${point.id}: ${tempText(point.apparentC)} apparent`}
        >
          <div className="weather-pin-bubble" style={{background: tempColor(point.apparentC)}}>
            {tempText(point.apparentC)}
          </div>
          <div className={`weather-pin-label ${index % 2 ? 'above' : ''}`}>{point.id}</div>
        </div>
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

function WeatherSvgFallback({points}: {points: WeatherMapPoint[]}) {
  const lats = points.map(point => point.lat);
  const lons = points.map(point => point.lon);
  const centerLat = lats.length ? (Math.min(...lats) + Math.max(...lats)) / 2 : 28.63;
  const centerLon = lons.length ? (Math.min(...lons) + Math.max(...lons)) / 2 : 77.16;
  const latSpan = lats.length
    ? Math.max(0.12, (Math.max(...lats) - Math.min(...lats)) * 1.35)
    : 0.25;
  const lonSpan = lons.length
    ? Math.max(0.16, (Math.max(...lons) - Math.min(...lons)) * 1.35)
    : 0.3;
  const padX = 64;
  const padY = 58;
  const position = (point: WeatherMapPoint) => ({
    x: padX + ((point.lon - (centerLon - lonSpan / 2)) / lonSpan) * (SVG_WIDTH - 2 * padX),
    y: padY + ((centerLat + latSpan / 2 - point.lat) / latSpan) * (SVG_HEIGHT - 2 * padY),
  });

  return (
    <svg
      className="map-schematic weather-map-svg"
      viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
      role="img"
      aria-label="Forecast locations across Delhi with apparent temperatures"
    >
      <defs>
        <pattern id="weather-grain" width="26" height="26" patternUnits="userSpaceOnUse">
          <path d="M26 0H0V26" fill="none" stroke="rgba(40,61,52,0.06)" />
        </pattern>
      </defs>
      <rect width={SVG_WIDTH} height={SVG_HEIGHT} fill="#F0E6D7" />
      <rect width={SVG_WIDTH} height={SVG_HEIGHT} fill="url(#weather-grain)" />
      <path
        d="M20 90C140 58 236 102 352 76S548 40 670 88"
        fill="none"
        stroke="rgba(164,179,154,0.55)"
        strokeWidth="38"
        strokeLinecap="round"
      />
      <path
        d="M90 0C160 100 236 154 298 240S346 328 338 440"
        fill="none"
        stroke="rgba(137,160,165,0.28)"
        strokeWidth="28"
        strokeLinecap="round"
      />
      <path
        d="M-20 350C150 314 270 350 410 324S590 300 720 320"
        fill="none"
        stroke="rgba(168,77,45,0.12)"
        strokeWidth="2"
      />
      <ellipse cx="210" cy="250" rx="112" ry="72" fill="rgba(164,179,154,0.2)" />
      <ellipse cx="490" cy="180" rx="100" ry="64" fill="rgba(231,182,107,0.16)" />
      <text x="24" y="34" fill="#6D7871" fontSize="11" fontWeight="600">
        N ↑
      </text>
      {points.map((point, index) => {
        const {x, y} = position(point);
        const color = tempColor(point.apparentC);
        return (
          <g key={point.id}>
            <circle cx={x} cy={y} r="34" fill={color} opacity="0.3" />
            <circle cx={x} cy={y} r="19" fill={color} />
            <circle cx={x} cy={y} r="19" fill="none" stroke="#FFFDF9" strokeWidth="3" />
            <text x={x} y={y + 4} textAnchor="middle" fill="#FFFDF9" fontSize="11" fontWeight="700">
              {tempText(point.apparentC)}
            </text>
            <text
              x={x}
              y={index % 2 ? y - 28 : y + 38}
              textAnchor="middle"
              fill="#283D34"
              fontSize="10.5"
              fontWeight="700"
            >
              {point.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function WeatherMap({points}: {points: WeatherMapPoint[]}) {
  const {api} = useAuth();
  const style = api.cfg.mapStyleUrl;
  const rasterTileUrl = api.cfg.rasterTileUrl;
  const webgl = useMemo(webglAvailable, []);
  const [vectorFailed, setVectorFailed] = useState(false);
  const [rasterFailed, setRasterFailed] = useState(false);
  const vectorMap = Boolean(style && webgl && !vectorFailed);
  const rasterMap = !vectorMap && Boolean(rasterTileUrl) && !rasterFailed;
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const fittedRef = useRef(false);
  const bounds = useMemo<[[number, number], [number, number]] | null>(() => {
    if (!points.length) return null;
    const lats = points.map(point => point.lat);
    const lons = points.map(point => point.lon);
    return [
      [Math.min(...lons), Math.min(...lats)],
      [Math.max(...lons), Math.max(...lats)],
    ];
  }, [points]);

  useEffect(() => {
    if (!style || !webgl || vectorFailed || !mapEl.current) return;
    let map: maplibregl.Map | null = null;
    try {
      map = new maplibregl.Map({
        container: mapEl.current,
        style,
        center: [DEFAULT_VIEW.lon, DEFAULT_VIEW.lat],
        zoom: DEFAULT_VIEW.zoom,
        attributionControl: false,
      });
      map.on('error', () => setVectorFailed(true));
      map.addControl(new maplibregl.NavigationControl({showCompass: false}), 'bottom-right');
      map.addControl(new maplibregl.AttributionControl({compact: true}), 'bottom-right');
      mapRef.current = map;
    } catch (error) {
      console.warn('Weather basemap unavailable; trying raster fallback.', error);
      map?.remove();
      map = null;
      mapRef.current = null;
      setVectorFailed(true);
    }
    return () => {
      for (const marker of markersRef.current) marker.remove();
      markersRef.current = [];
      mapRef.current = null;
      map?.remove();
      map = null;
    };
  }, [style, webgl, vectorFailed]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !vectorMap) return;
    for (const marker of markersRef.current) marker.remove();
    markersRef.current = points.map((point, index) => {
      const element = document.createElement('div');
      element.className = 'weather-pin';
      element.setAttribute('role', 'img');
      element.setAttribute(
        'aria-label',
        `${point.id}: ${tempText(point.apparentC)} apparent temperature`,
      );
      element.title = `${point.id}: ${tempText(point.apparentC)} apparent`;
      const bubble = document.createElement('div');
      bubble.className = 'weather-pin-bubble';
      bubble.style.background = tempColor(point.apparentC);
      bubble.textContent = tempText(point.apparentC);
      const label = document.createElement('div');
      label.className = `weather-pin-label ${index % 2 ? 'above' : ''}`;
      label.textContent = point.id;
      element.append(bubble, label);
      return new maplibregl.Marker({element, anchor: 'center'})
        .setLngLat([point.lon, point.lat])
        .addTo(map);
    });
    if (!fittedRef.current && bounds) {
      fittedRef.current = true;
      map.fitBounds(bounds, {padding: 50, maxZoom: 12, duration: 0});
    }
  }, [points, bounds, vectorMap]);

  return (
    <div className="map-wrap weather-map-wrap">
      {vectorMap ? (
        <div ref={mapEl} />
      ) : rasterMap && rasterTileUrl ? (
        <WeatherRasterMap
          points={points}
          tileUrl={rasterTileUrl}
          onError={() => setRasterFailed(true)}
        />
      ) : (
        <WeatherSvgFallback points={points} />
      )}
    </div>
  );
}
