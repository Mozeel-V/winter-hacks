import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {useData} from '../api/queries';
import type {Row} from '../api/contracts';
import {ErrorState} from '../components/ui/ErrorState';
import {LoadingState} from '../components/ui/LoadingState';
import {SourceBadge} from '../components/ui/SourceBadge';
import {Icon} from '../components/ui/Icon';
import {describeWeather, formatISTTime, type ForecastHour} from '../lib/weather';
import {formatDateTime} from '../lib/time';

function tempColor(value: number | null | undefined) {
  if (value === null || value === undefined) return '#DCD1C1';
  if (value <= 8) return '#7A95A0';
  if (value <= 12) return '#A4B39A';
  if (value <= 16) return '#E7B66B';
  return '#D39662';
}

export function WeatherPage() {
  const weatherQuery = useData('/weather');
  const weather = weatherQuery.data;
  const summary = useMemo(() => describeWeather(weather), [weather]);
  const hours = summary.hours;
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [weather]);

  const selected = hours[Math.min(idx, Math.max(hours.length - 1, 0))] || summary.current;
  const locations = (weather?.locations || []) as Row[];
  const chartHours = hours.slice(0, 24);
  const temps = chartHours
    .map(hour => hour.apparentC)
    .filter((value): value is number => typeof value === 'number');
  const minTemp = temps.length ? Math.min(...temps) - 1 : 0;
  const maxTemp = temps.length ? Math.max(...temps) + 1 : 1;
  const chartWidth = 440;
  const chartHeight = 126;
  const points = chartHours
    .map((hour, index) => {
      const value = typeof hour.apparentC === 'number' ? hour.apparentC : minTemp;
      const x = 16 + (index / Math.max(chartHours.length - 1, 1)) * (chartWidth - 32);
      const y = chartHeight - 18 - ((value - minTemp) / Math.max(maxTemp - minTemp, 1)) * (chartHeight - 36);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const areaPoints = points ? `16,${chartHeight - 12} ${points} ${chartWidth - 16},${chartHeight - 12}` : '';

  const locationPoints = locations.map((loc, index) => {
    const lat = Number(loc.lat ?? 28.63);
    const lon = Number(loc.lon ?? 77.22);
    const x = 150 + (lon - 77.19) * 3600 + index * 2;
    const y = 185 - (lat - 28.56) * 1350;
    const atSelected = (loc.hours || []).find((hour: ForecastHour) => hour.validAt === selected?.validAt);
    const value = atSelected?.apparentC ?? null;
    return {loc, x, y, value};
  });

  return (
    <>
      <div className="weather-page-hero">
        <div>
          <span className="eyebrow">Forecast · Delhi outreach planning</span>
          <h1>Read the night before it arrives.</h1>
          <p>
            Move through the hourly forecast to see when it feels coldest, where conditions shift across Delhi and
            what that means for pickup timing, volunteer comfort and outdoor waits.
          </p>
        </div>
        <div className="actions">
          <Link className="btn btn-secondary" to="/directory">
            Shelter directory
          </Link>
          <Link className="btn btn-secondary" to="/showcase">
            Planning approach
          </Link>
        </div>
      </div>

      <div className="weather-stage">
        <section className="weather-atlas" aria-label="Delhi forecast map">
          <div style={{padding: '1.1rem 1.25rem 0.8rem'}}>
            <div className="row between wrap">
              <div>
                <span className="eyebrow no-rule">Across Delhi</span>
                <h2 style={{marginBottom: '0.2rem'}}>Where the cold settles</h2>
              </div>
              {weather && <SourceBadge kind={weather.sourceKind} />}
            </div>
            <p className="muted" style={{marginBottom: 0, fontSize: '0.8rem'}}>
              {selected ? `${formatISTTime(selected.validAt)} · apparent temperature across forecast points` : 'Select an hour to inspect the map.'}
            </p>
          </div>
          <svg viewBox="0 0 680 360" role="img" aria-label="Forecast locations across Delhi with apparent temperatures">
            <defs>
              <pattern id="weather-grain" width="26" height="26" patternUnits="userSpaceOnUse">
                <path d="M26 0H0V26" fill="none" stroke="rgba(40,61,52,0.06)" />
              </pattern>
            </defs>
            <rect width="680" height="360" fill="#F0E6D7" />
            <rect width="680" height="360" fill="url(#weather-grain)" />
            <path d="M20 90C140 58 236 102 352 76S548 40 670 88" fill="none" stroke="rgba(164,179,154,0.55)" strokeWidth="38" strokeLinecap="round" />
            <path d="M90 0C160 100 236 154 298 240S346 328 338 380" fill="none" stroke="rgba(137,160,165,0.28)" strokeWidth="28" strokeLinecap="round" />
            <path d="M-20 300C150 264 270 300 410 274S590 250 720 270" fill="none" stroke="rgba(168,77,45,0.12)" strokeWidth="2" />
            <ellipse cx="210" cy="220" rx="112" ry="72" fill="rgba(164,179,154,0.2)" />
            <ellipse cx="490" cy="160" rx="100" ry="64" fill="rgba(231,182,107,0.16)" />
            <text x="24" y="34" fill="#6D7871" fontSize="11" fontWeight="600">N ↑</text>
            {locationPoints.map(({loc, x, y, value}) => (
              <g key={String(loc.id)}>
                <circle cx={x} cy={y} r="44" fill={tempColor(value)} opacity="0.34" />
                <circle cx={x} cy={y} r="24" fill={tempColor(value)} />
                <circle cx={x} cy={y} r="24" fill="none" stroke="#FFFDF9" strokeWidth="3" />
                <text x={x} y={y + 5} textAnchor="middle" fill="#FFFDF9" fontSize="13" fontWeight="700">
                  {value === null || value === undefined ? '—' : `${Math.round(value)}°`}
                </text>
                <text x={x} y={y + 58} textAnchor="middle" fill="#283D34" fontSize="12" fontWeight="700">
                  {String(loc.id)}
                </text>
              </g>
            ))}
          </svg>
          <div style={{padding: '0.75rem 1.25rem 1rem'}} className="weather-source-line">
            <span>Shaded circles show apparent temperature at each published forecast point.</span>
            {weather && <span>Snapshot {formatDateTime(weather.retrievedAt, 'unknown')}</span>}
          </div>
        </section>

        <div className="weather-panel">
          {weatherQuery.error && <ErrorState error={weatherQuery.error} />}
          {weatherQuery.isLoading && <LoadingState message="Reading the latest forecast…" />}
          {weather && selected && (
            <>
              <section className="weather-slider-card">
                <div className="row between top">
                  <div>
                    <span className="eyebrow no-rule">Hourly brief</span>
                    <h2>{selected ? formatISTTime(selected.validAt) : 'Tonight'}</h2>
                  </div>
                  <Icon name="cloud" size={26} />
                </div>
                <div className="weather-reading">
                  <strong>{selected.apparentC === null || selected.apparentC === undefined ? '—' : Math.round(selected.apparentC)}°</strong>
                  <span>
                    feels like
                    <br />
                    {selected.temperatureC === null || selected.temperatureC === undefined ? '—' : Math.round(selected.temperatureC)}° actual
                  </span>
                </div>
                <p className="weather-meaning">{summary.meaning}</p>
                <p className="weather-detail">{summary.detail}</p>
                <div className="weather-slider-row">
                  <span>{hours[0] ? formatISTTime(hours[0].validAt) : 'now'}</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(hours.length - 1, 0)}
                    value={Math.min(idx, Math.max(hours.length - 1, 0))}
                    aria-label="Forecast hour"
                    onChange={event => setIdx(Number(event.target.value))}
                  />
                  <span>{hours.length ? formatISTTime(hours[hours.length - 1].validAt) : 'later'}</span>
                </div>
                {chartHours.length > 1 && (
                  <svg className="weather-chart" viewBox={`0 0 ${chartWidth} ${chartHeight}`} role="img" aria-label="Hourly apparent temperature trend">
                    <polygon className="chart-fill" points={areaPoints} />
                    <polyline points={points} />
                  </svg>
                )}
              </section>

              <section className="paper-panel">
                <span className="eyebrow no-rule">Forecast points</span>
                <div className="weather-zone-detail">
                  {locations.map((loc: Row) => {
                    const at = (loc.hours || []).find((hour: ForecastHour) => hour.validAt === selected.validAt);
                    return (
                      <div className="weather-zone-row" key={String(loc.id)}>
                        <div>
                          <strong>{String(loc.id)}</strong>
                          <br />
                          <small>
                            {at?.windKph === null || at?.windKph === undefined ? '—' : Math.round(at.windKph)} km/h wind ·
                            {' '}
                            {at?.precipProbability === null || at?.precipProbability === undefined ? '—' : Math.round(at.precipProbability)}% rain
                          </small>
                        </div>
                        <div style={{textAlign: 'right'}}>
                          <strong>{at?.apparentC === null || at?.apparentC === undefined ? '—' : Math.round(at.apparentC)}°</strong>
                          <br />
                          <small>apparent</small>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
