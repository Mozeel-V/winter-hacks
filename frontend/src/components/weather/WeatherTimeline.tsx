import {useEffect, useState} from 'react';
import type {Row} from '../../api/contracts';
import {describeWeather, formatISTTime} from '../../lib/weather';
import {SourceBadge} from '../ui/SourceBadge';
import {Icon} from '../ui/Icon';

export function WeatherTimeline({weather, compact = false}: {weather: Row; compact?: boolean}) {
  const summary = describeWeather(weather);
  const hours = summary.hours;
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [weather]);

  const selected = hours[Math.min(idx, Math.max(hours.length - 1, 0))] || summary.current;
  const shownHours = compact ? hours.slice(0, 8) : hours.slice(0, 12);

  return (
    <section className="paper-panel weather-brief" aria-label="Tonight's forecast briefing">
      <div className="weather-brief-top">
        <div>
          <span className="eyebrow">Tonight’s forecast</span>
          <h2>{compact ? 'Weather outlook' : 'What the forecast means for outreach'}</h2>
        </div>
        <SourceBadge kind={weather.sourceKind} />
      </div>

      {selected ? (
        <>
          <div className="weather-reading">
            <strong>
              {selected.apparentC === null || selected.apparentC === undefined
                ? '—'
                : Math.round(selected.apparentC)}
              °
            </strong>
            <span>
              feels like · {selected.temperatureC === null || selected.temperatureC === undefined
                ? '—'
                : Math.round(selected.temperatureC)}
              ° actual
              <br />
              {formatISTTime(selected.validAt)} IST
            </span>
          </div>
          <p className="weather-meaning">{summary.meaning}</p>
          {!compact && <p className="weather-detail">{summary.detail}</p>}
          <div className="weather-hours" role="group" aria-label="Hourly forecast">
            {shownHours.map(hour => (
              <button
                key={hour.validAt}
                type="button"
                className={`weather-hour ${hour.validAt === selected.validAt ? 'selected' : ''}`}
                aria-pressed={hour.validAt === selected.validAt}
                onClick={() => setIdx(hours.findIndex(item => item.validAt === hour.validAt))}
              >
                <small>{formatISTTime(hour.validAt)}</small>
                <strong>{Math.round(hour.apparentC ?? 0)}°</strong>
              </button>
            ))}
          </div>
          {!compact && (
            <div className="actions">
              <span className="tag clay">
                <Icon name="wind" size={13} /> wind {Math.round(summary.maxWind ?? 0)} km/h
              </span>
              <span className="tag sage">
                <Icon name="cloud" size={13} /> rain {Math.round(summary.maxPrecip ?? 0)}%
              </span>
              {summary.stale && <span className="tag">Stale forecast</span>}
            </div>
          )}
        </>
      ) : (
        <p className="weather-detail">No current forecast hours are available. Treat exposure as unknown.</p>
      )}

      <div className="weather-source-line">
        {summary.stale && <strong>STALE · </strong>}
        <span>
          {weather.sourceKind === 'FORECAST' ? (
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>
          ) : (
            'Fictional demo values'
          )}
        </span>
        <span>Retrieved {weather.retrievedAt || 'unknown'}</span>
        <span>· planning proxy, not medical advice</span>
      </div>
    </section>
  );
}
