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
import type {Row, Shelter} from '../../api/contracts';

type RoutePoint = {lat: number; lon: number};

type RouteData = {
  key: string;
  color: string;
  origin: RoutePoint;
  pickup: RoutePoint;
  destination: RoutePoint;
  destinationName: string;
};

const routeColors = ['#A84D2D', '#3E5A4D', '#D08A35', '#7D9277', '#6B6A9A', '#9C6040'];
const TILE_SIZE = 256;
const MIN_ZOOM = 3;
const MAX_ZOOM = 16;
const DEFAULT_VIEW = {lat: 28.63, lon: 77.22, zoom: 11};
const FALLBACK_BOUNDS: [[number, number], [number, number]] = [
  [77.18, 28.59],
  [77.26, 28.67],
];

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

function fitView(points: RoutePoint[], width: number, height: number) {
  if (!points.length || width <= 0 || height <= 0) return DEFAULT_VIEW;
  const projected = points.map(point => project(point.lat, point.lon, 0));
  const minX = Math.min(...projected.map(point => point.x));
  const maxX = Math.max(...projected.map(point => point.x));
  const minY = Math.min(...projected.map(point => point.y));
  const maxY = Math.max(...projected.map(point => point.y));
  const fitX = Math.log2(Math.max(1, width - 70) / Math.max(1e-6, maxX - minX));
  const fitY = Math.log2(Math.max(1, height - 70) / Math.max(1e-6, maxY - minY));
  const zoom = Math.max(10, Math.min(14, Math.floor(Math.min(fitX, fitY))));
  const center = unproject((minX + maxX) / 2, (minY + maxY) / 2, 0);
  return {lat: center.lat, lon: center.lon, zoom};
}

function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function buildRoutes(
  assignments: Row[],
  requests: Row[],
  shelters: Shelter[],
  volunteers: Row[],
): RouteData[] {
  const requestMap = new Map(requests.map(request => [String(request.requestId), request]));
  const shelterMap = new Map(shelters.map(shelter => [shelter.shelterId, shelter]));
  const volunteerMap = new Map(volunteers.map(volunteer => [String(volunteer.volunteerId), volunteer]));
  return assignments.flatMap((assignment, index) => {
    const request = requestMap.get(String(assignment.requestId));
    const shelter = shelterMap.get(String(assignment.shelterId));
    const volunteer = volunteerMap.get(String(assignment.volunteerId));
    if (!request?.location || !shelter?.coordinates) return [];
    const pickup = {
      lat: Number(request.location.lat),
      lon: Number(request.location.lon),
    };
    const destination = {
      lat: Number(shelter.coordinates.lat),
      lon: Number(shelter.coordinates.lon),
    };
    const base = volunteer?.base
      ? {lat: Number(volunteer.base.lat), lon: Number(volunteer.base.lon)}
      : pickup;
    return [
      {
        key: `${String(assignment.requestId)}-${String(assignment.slotId || index)}`,
        color: routeColors[index % routeColors.length],
        origin: base,
        pickup,
        destination,
        destinationName: shelter.name,
      },
    ];
  });
}

function routePoints(routes: RouteData[]) {
  return routes.flatMap(route => [route.origin, route.pickup, route.destination]);
}

function routeBounds(points: RoutePoint[]): [[number, number], [number, number]] | null {
  if (!points.length) return null;
  const lats = points.map(point => point.lat);
  const lons = points.map(point => point.lon);
  return [
    [Math.min(...lons), Math.min(...lats)],
    [Math.max(...lons), Math.max(...lats)],
  ];
}

function RouteGraphics({
  routes,
  projectPoint,
}: {
  routes: RouteData[];
  projectPoint: (point: RoutePoint) => {x: number; y: number};
}) {
  return (
    <g>
      {routes.map((route, index) => {
        const origin = projectPoint(route.origin);
        const pickup = projectPoint(route.pickup);
        const destination = projectPoint(route.destination);
        return (
          <g key={route.key}>
            <polyline
              className="route-line"
              points={`${origin.x},${origin.y} ${pickup.x},${pickup.y} ${destination.x},${destination.y}`}
              stroke={route.color}
              strokeWidth="3.4"
              style={{animationDelay: `${index * 0.35}s`}}
            />
            <circle cx={origin.x} cy={origin.y} r="7" fill="#3E5A4D" stroke="#FFFDF9" strokeWidth="2.5">
              <title>Volunteer base</title>
            </circle>
            <circle cx={pickup.x} cy={pickup.y} r="8" fill="#D08A35" stroke="#FFFDF9" strokeWidth="2.5">
              <title>Pickup</title>
            </circle>
            <circle
              cx={destination.x}
              cy={destination.y}
              r="9"
              fill="#A84D2D"
              stroke="#FFFDF9"
              strokeWidth="2.5"
            >
              <title>{route.destinationName}</title>
            </circle>
          </g>
        );
      })}
    </g>
  );
}

function RouteOverlay({
  routes,
  width,
  height,
  projectPoint,
}: {
  routes: RouteData[];
  width: number;
  height: number;
  projectPoint: (point: RoutePoint) => {x: number; y: number};
}) {
  if (!routes.length || width <= 0 || height <= 0) return null;
  return (
    <svg
      className="route-map-overlay"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      aria-hidden="true"
    >
      <RouteGraphics routes={routes} projectPoint={projectPoint} />
    </svg>
  );
}

function RouteVectorMap({
  style,
  routes,
  bounds,
  onError,
}: {
  style: string;
  routes: RouteData[];
  bounds: [[number, number], [number, number]] | null;
  onError: () => void;
}) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);
  const boundsKey = bounds ? JSON.stringify(bounds) : '';
  const fittedKey = useRef('');

  useEffect(() => {
    if (!mapEl.current) return;
    let map: maplibregl.Map | null = null;
    try {
      map = new maplibregl.Map({
        container: mapEl.current,
        style,
        center: [DEFAULT_VIEW.lon, DEFAULT_VIEW.lat],
        zoom: DEFAULT_VIEW.zoom,
        attributionControl: false,
      });
      map.on('error', () => onErrorRef.current());
      map.addControl(new maplibregl.NavigationControl({showCompass: false}), 'bottom-right');
      map.addControl(new maplibregl.AttributionControl({compact: true}), 'bottom-right');
      map.on('move', () => setTick(value => value + 1));
      map.on('resize', () => setTick(value => value + 1));
      mapRef.current = map;
      setReady(true);
    } catch (error) {
      console.warn('Route basemap unavailable; trying raster fallback.', error);
      map?.remove();
      map = null;
      mapRef.current = null;
      onErrorRef.current();
    }
    return () => {
      mapRef.current = null;
      map?.remove();
      map = null;
      setReady(false);
    };
  }, [style]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !bounds || fittedKey.current === boundsKey) return;
    fittedKey.current = boundsKey;
    map.fitBounds(bounds, {padding: 46, maxZoom: 14, duration: 0});
  }, [bounds, boundsKey, ready]);

  const width = mapRef.current?.getCanvas().clientWidth ?? 0;
  const height = mapRef.current?.getCanvas().clientHeight ?? 0;
  const map = mapRef.current;

  return (
    <>
      <div ref={mapEl} />
      {ready && map && (
        <RouteOverlay
          routes={routes}
          width={width}
          height={height}
          projectPoint={point => map.project([point.lon, point.lat])}
        />
      )}
    </>
  );
}

function RouteRasterMap({
  routes,
  bounds,
  tileUrl,
  onError,
}: {
  routes: RouteData[];
  bounds: [[number, number], [number, number]] | null;
  tileUrl: string;
  onError: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const fittedKey = useRef('');
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    centerX: number;
    centerY: number;
  } | null>(null);
  const [size, setSize] = useState({width: 0, height: 0});
  const [view, setView] = useState(DEFAULT_VIEW);
  const framePoints = useMemo(
    () =>
      bounds
        ? [
            {lon: bounds[0][0], lat: bounds[0][1]},
            {lon: bounds[1][0], lat: bounds[1][1]},
          ]
        : [],
    [bounds],
  );
  const boundsKey = bounds ? JSON.stringify(bounds) : '';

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
    if (!framePoints.length || !size.width || !size.height || fittedKey.current === boundsKey) return;
    fittedKey.current = boundsKey;
    setView(fitView(framePoints, size.width, size.height));
  }, [boundsKey, framePoints, size]);

  const layout = useMemo(() => {
    if (!size.width || !size.height) return {tiles: [], left: 0, top: 0};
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
    return {tiles, left, top};
  }, [size, tileUrl, view]);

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

  const projectScreen = (point: RoutePoint) => {
    const projected = project(point.lat, point.lon, view.zoom);
    return {x: projected.x - layout.left, y: projected.y - layout.top};
  };

  return (
    <div
      ref={container}
      className="raster-map route-raster-map"
      role="group"
      aria-label="Route map"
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
      <RouteOverlay
        routes={routes}
        width={size.width}
        height={size.height}
        projectPoint={projectScreen}
      />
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

function RouteSvgFallback({
  routes,
  bounds,
}: {
  routes: RouteData[];
  bounds: [[number, number], [number, number]] | null;
}) {
  const frame = bounds || FALLBACK_BOUNDS;
  const lonSpan = Math.max(0.02, (frame[1][0] - frame[0][0]) * 1.45);
  const latSpan = Math.max(0.02, (frame[1][1] - frame[0][1]) * 1.45);
  const centerLon = (frame[0][0] + frame[1][0]) / 2;
  const centerLat = (frame[0][1] + frame[1][1]) / 2;
  const projectSvg = (point: RoutePoint) => ({
    x: 45 + ((point.lon - (centerLon - lonSpan / 2)) / lonSpan) * 630,
    y: 35 + ((centerLat + latSpan / 2 - point.lat) / latSpan) * 270,
  });

  return (
    <svg className="route-map-svg" viewBox="0 0 720 340" role="img" aria-label="Assignment route map">
      <defs>
        <pattern id="route-map-grid" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M32 0H0V32" fill="none" stroke="rgba(40,61,52,0.055)" />
        </pattern>
      </defs>
      <rect width="720" height="340" fill="#EFE5D6" />
      <rect width="720" height="340" fill="url(#route-map-grid)" />
      <path
        d="M-10 70C120 52 230 94 350 74S560 40 730 78"
        fill="none"
        stroke="rgba(164,179,154,0.5)"
        strokeWidth="28"
        strokeLinecap="round"
      />
      <path
        d="M154 -10C190 100 280 140 314 236S350 318 382 360"
        fill="none"
        stroke="rgba(137,160,165,0.25)"
        strokeWidth="22"
        strokeLinecap="round"
      />
      <RouteGraphics routes={routes} projectPoint={projectSvg} />
    </svg>
  );
}

export function RouteMap({
  assignments,
  companionAssignments = [],
  requests,
  shelters,
  volunteers,
}: {
  assignments: Row[];
  companionAssignments?: Row[];
  requests: Row[];
  shelters: Shelter[];
  volunteers: Row[];
}) {
  const {api} = useAuth();
  const style = api.cfg.mapStyleUrl;
  const rasterTileUrl = api.cfg.rasterTileUrl;
  const webgl = useMemo(webglAvailable, []);
  const [vectorFailed, setVectorFailed] = useState(false);
  const [rasterFailed, setRasterFailed] = useState(false);
  const vectorMap = Boolean(style && webgl && !vectorFailed);
  const rasterMap = !vectorMap && Boolean(rasterTileUrl) && !rasterFailed;
  const routes = useMemo(
    () => buildRoutes(assignments, requests, shelters, volunteers),
    [assignments, requests, shelters, volunteers],
  );
  const companionRoutes = useMemo(
    () => buildRoutes(companionAssignments, requests, shelters, volunteers),
    [companionAssignments, requests, shelters, volunteers],
  );
  const bounds = useMemo(
    () => routeBounds(routePoints([...routes, ...companionRoutes])),
    [routes, companionRoutes],
  );

  return (
    <div className="map-wrap route-map-wrap">
      {vectorMap && style ? (
        <RouteVectorMap
          style={style}
          routes={routes}
          bounds={bounds}
          onError={() => setVectorFailed(true)}
        />
      ) : rasterMap && rasterTileUrl ? (
        <RouteRasterMap
          routes={routes}
          bounds={bounds}
          tileUrl={rasterTileUrl}
          onError={() => setRasterFailed(true)}
        />
      ) : (
        <RouteSvgFallback routes={routes} bounds={bounds} />
      )}
      {routes.length === 0 && <div className="route-empty-label">No assignments in this view</div>}
    </div>
  );
}
