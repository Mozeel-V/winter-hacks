import {useEffect, useMemo, useRef, useState} from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {useAuth} from '../../auth/AuthProvider';
import type {Point} from '../../api/contracts';
import {RasterMap} from './RasterMap';

export type Pin = Point & {
  name: string;
  kind: string;
  id?: string;
  detail?: string;
  status?: string;
};

const colors: Record<string, string> = {
  Shelter: '#A84D2D',
  Request: '#D08A35',
  Volunteer: '#3E5A4D',
};

const kindOrder = ['Shelter', 'Request', 'Volunteer'];
const FOCUS_ZOOM = 13;

function pinKey(pin: Pin) {
  return pin.id || `${pin.kind}:${pin.name}`;
}

export function DelhiMap({
  pins,
  selectedName,
  onSelect,
  title = 'Delhi location view',
  subtitle,
  showList = true,
  className = '',
}: {
  pins: Pin[];
  selectedName?: string;
  onSelect?: (pin: Pin) => void;
  title?: string;
  subtitle?: string;
  showList?: boolean;
  className?: string;
}) {
  const {api} = useAuth();
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const [vectorFailed, setVectorFailed] = useState(false);
  const [rasterFailed, setRasterFailed] = useState(false);
  const [layers, setLayers] = useState<string[]>(kindOrder);
  const style = api.cfg.mapStyleUrl;
  const rasterTileUrl = api.cfg.rasterTileUrl;
  const webgl = useMemo(() => {
    try {
      const canvas = document.createElement('canvas');
      return Boolean(
        canvas.getContext('webgl2') || canvas.getContext('webgl'),
      );
    } catch {
      return false;
    }
  }, []);
  const vectorMap = Boolean(style && webgl && !vectorFailed);
  const rasterMap = !vectorMap && Boolean(rasterTileUrl) && !rasterFailed;
  const hasBasemap = vectorMap || rasterMap;
  const visible = useMemo(
    () => pins.filter(pin => layers.includes(pin.kind)),
    [pins, layers],
  );
  const focusPin = useMemo(() => {
    if (!selectedName) return null;
    const pin = visible.find(item => item.name === selectedName);
    return pin ? {lat: pin.lat, lon: pin.lon} : null;
  }, [visible, selectedName]);
  const focusLat = focusPin?.lat;
  const focusLon = focusPin?.lon;
  const focusRef = useRef<{lat: number; lon: number} | null>(focusPin);
  focusRef.current = focusPin;

  useEffect(() => {
    if (!style || !webgl || vectorFailed || !mapEl.current) return;
    let map: maplibregl.Map | null = null;
    try {
      const initialFocus = focusRef.current;
      map = new maplibregl.Map({
        container: mapEl.current,
        style,
        center: initialFocus ? [initialFocus.lon, initialFocus.lat] : [77.22, 28.63],
        zoom: initialFocus ? FOCUS_ZOOM : 10.6,
        attributionControl: false,
      });
      map.on('error', () => setVectorFailed(true));
      map.addControl(new maplibregl.NavigationControl({showCompass: false}), 'bottom-right');
      map.addControl(new maplibregl.AttributionControl({compact: true}), 'bottom-right');
      mapRef.current = map;
    } catch (error) {
      console.warn('Vector basemap unavailable; trying raster fallback.', error);
      map?.remove();
      map = null;
      mapRef.current = null;
      setVectorFailed(true);
    }
    return () => {
      for (const marker of markers.current) marker.remove();
      markers.current = [];
      mapRef.current = null;
      map?.remove();
      map = null;
    };
  }, [style, webgl, vectorFailed]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !vectorMap) return;
    for (const marker of markers.current) marker.remove();
    markers.current = visible.map(pin => {
      const markerEl = document.createElement('button');
      markerEl.type = 'button';
      markerEl.title = pin.name;
      markerEl.setAttribute('aria-label', `${pin.kind}: ${pin.name}`);
      const color = colors[pin.kind] || '#A84D2D';
      Object.assign(markerEl.style, {
        width: '18px',
        height: '18px',
        borderRadius: '50%',
        border: `3px solid ${selectedName === pin.name ? '#E7B66B' : '#FFFDF9'}`,
        background: color,
        boxShadow: '0 3px 10px rgba(40, 61, 52, 0.25)',
        cursor: 'pointer',
        padding: '0',
      });
      markerEl.addEventListener('click', () => onSelectRef.current?.(pin));
      return new maplibregl.Marker({element: markerEl, anchor: 'center'})
        .setLngLat([pin.lon, pin.lat])
        .addTo(map);
    });
  }, [style, webgl, vectorMap, visible, selectedName]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !vectorMap || focusLat === undefined || focusLon === undefined) return;
    map.jumpTo({center: [focusLon, focusLat], zoom: Math.max(map.getZoom(), FOCUS_ZOOM)});
  }, [focusLat, focusLon, vectorMap]);

  const bounds = useMemo(() => {
    if (!visible.length) return {lat: 28.63, lon: 77.22, latSpan: 0.06, lonSpan: 0.08};
    const lats = visible.map(pin => pin.lat);
    const lons = visible.map(pin => pin.lon);
    const latCenter = (Math.min(...lats) + Math.max(...lats)) / 2;
    const lonCenter = (Math.min(...lons) + Math.max(...lons)) / 2;
    const latSpan = Math.max(0.03, (Math.max(...lats) - Math.min(...lats)) * 1.6);
    const lonSpan = Math.max(0.04, (Math.max(...lons) - Math.min(...lons)) * 1.6);
    return {lat: latCenter, lon: lonCenter, latSpan, lonSpan};
  }, [visible]);

  const mapPoint = (pin: Pin) => {
    const x = 360 + ((pin.lon - bounds.lon) / bounds.lonSpan) * 540;
    const y = 235 - ((pin.lat - bounds.lat) / bounds.latSpan) * 300;
    return {
      x: Math.max(46, Math.min(674, x)),
      y: Math.max(44, Math.min(406, y)),
    };
  };

  const selectPin = (pin: Pin) => onSelect?.(pin);

  return (
    <div className={`map-frame ${className}`}>
      <div className="map-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <small>{subtitle}</small>}
        </div>
        <div className="map-legend" aria-label="Map layers">
          {kindOrder.map(kind => (
            <label key={kind}>
              <input
                type="checkbox"
                checked={layers.includes(kind)}
                onChange={event =>
                  setLayers(current =>
                    event.target.checked
                      ? [...current, kind]
                      : current.filter(item => item !== kind),
                  )
                }
              />
              <span
                className="map-legend-dot"
                style={{background: colors[kind]}}
                aria-hidden="true"
              />
              {kind}s
            </label>
          ))}
        </div>
      </div>

      <div className="map-wrap">
        {vectorMap ? (
          <div ref={mapEl} />
        ) : rasterMap && rasterTileUrl ? (
          <RasterMap
            pins={visible}
            selectedName={selectedName}
            onSelect={selectPin}
            tileUrl={rasterTileUrl}
            onError={() => setRasterFailed(true)}
          />
        ) : (
          <svg
            className="map-schematic"
            viewBox="0 0 720 460"
            role="img"
            aria-label="Illustrative Delhi location map with coordinate markers"
          >
            <defs>
              <pattern id="map-grain" width="30" height="30" patternUnits="userSpaceOnUse">
                <path d="M30 0H0V30" fill="none" stroke="rgba(40,61,52,0.045)" />
              </pattern>
            </defs>
            <rect width="720" height="460" fill="#EFE5D6" />
            <rect width="720" height="460" fill="url(#map-grain)" />
            <path
              d="M-30 112C88 90 152 126 260 108S470 66 760 112"
              fill="none"
              stroke="rgba(164,179,154,0.55)"
              strokeWidth="22"
              strokeLinecap="round"
            />
            <path
              d="M52 -20C98 86 176 134 224 218S286 362 260 500"
              fill="none"
              stroke="rgba(164,179,154,0.48)"
              strokeWidth="34"
              strokeLinecap="round"
            />
            <path
              d="M-20 355C120 322 220 366 320 344S530 300 760 338"
              fill="none"
              stroke="rgba(168,77,45,0.1)"
              strokeWidth="2"
            />
            <path
              d="M180 -10C214 130 318 158 346 274S370 398 414 480"
              fill="none"
              stroke="rgba(129,157,163,0.28)"
              strokeWidth="18"
              strokeLinecap="round"
            />
            <g fill="none" stroke="rgba(40,61,52,0.12)" strokeWidth="1.4">
              <path d="M70 70C190 120 270 190 348 232S520 300 650 390" />
              <path d="M648 68C532 130 430 170 344 230S154 320 64 396" />
              <path d="M120 230C256 206 444 206 620 230" />
              <path d="M344 40C322 164 330 314 348 438" />
            </g>
            <g fill="rgba(164,179,154,0.22)">
              <ellipse cx="172" cy="158" rx="86" ry="52" />
              <ellipse cx="554" cy="346" rx="112" ry="58" />
              <ellipse cx="482" cy="112" rx="58" ry="36" />
            </g>
            <text x="26" y="34" fill="#6D7871" fontSize="11" fontWeight="600">
              N ↑
            </text>
            {visible.map(pin => {
              const {x, y} = mapPoint(pin);
              const selected = selectedName === pin.name;
              const color = colors[pin.kind] || '#A84D2D';
              return (
                <g
                  key={pinKey(pin)}
                  className="map-pin"
                  role="button"
                  tabIndex={0}
                  aria-label={`${pin.kind}: ${pin.name}`}
                  onClick={() => selectPin(pin)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      selectPin(pin);
                    }
                  }}
                >
                  <circle cx={x} cy={y} r={selected ? 15 : 11} fill={selected ? '#E7B66B' : '#FFFDF9'} opacity="0.95" />
                  <circle
                    cx={x}
                    cy={y}
                    r={selected ? 9 : 7}
                    fill={color}
                    stroke="#FFFDF9"
                    strokeWidth="2.5"
                  />
                  <title>
                    {pin.kind}: {pin.name}
                  </title>
                </g>
              );
            })}
            <text x="500" y="38" fill="#6D7871" fontSize="10.5" fontWeight="600">
              Illustrative coordinate view
            </text>
          </svg>
        )}
        <span className="map-caption">
          {visible.length} mapped {visible.length === 1 ? 'place' : 'places'} ·{' '}
          {hasBasemap ? 'street basemap' : 'coordinate view'}
        </span>
      </div>

      {showList && (
        <div className="map-footer">
          <details>
            <summary>Accessible location list ({visible.length})</summary>
            <div className="map-list">
              {visible.map(pin => (
                <button
                  key={pinKey(pin)}
                  type="button"
                  className="map-list-item"
                  onClick={() => selectPin(pin)}
                >
                  <span>
                    {pin.kind} · {pin.name}
                  </span>
                  <span>
                    {pin.lat.toFixed(3)}, {pin.lon.toFixed(3)}
                  </span>
                </button>
              ))}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
