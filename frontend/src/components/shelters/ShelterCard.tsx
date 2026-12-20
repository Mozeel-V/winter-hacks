import type {Shelter} from '../../api/contracts';
import {formatDate} from '../../lib/time';
import {Icon} from '../ui/Icon';

function distinctAddress(name: string, address?: string) {
  const normalize = (value?: string) => (value || '').trim().replace(/\s+/g, ' ').toLowerCase();
  return address && normalize(address) !== normalize(name) ? address : null;
}

export function ShelterCard({
  s,
  selected = false,
  onSelect,
}: {
  s: Shelter;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const capacity = typeof s.capacity === 'number' ? s.capacity : null;
  const occupancy =
    typeof s.latestNightOccupancy === 'number' ? s.latestNightOccupancy : null;
  const occupancyPct =
    capacity && capacity > 0 && occupancy !== null
      ? Math.min(100, Math.max(0, (occupancy / capacity) * 100))
      : null;
  const advisory =
    capacity !== null && occupancy !== null ? Math.max(0, capacity - occupancy) : null;
  const title = s.nsCode ? `NS ${s.nsCode}` : s.name;
  const address = distinctAddress(title, s.address || s.name);

  return (
    <article className={`listing-card ${selected ? 'selected' : ''}`}>
      <h3>{title}</h3>
      {address && <address>{address}</address>}

      <div className="listing-facts">
        <span>
          <strong>{capacity ?? '—'}</strong> reported capacity
        </span>
        <span>
          <strong>{occupancy ?? 'Unknown'}</strong> latest night
          {s.latestNightDate ? ` · ${formatDate(s.latestNightDate)}` : ''}
        </span>
        {s.type && <span>{s.type}</span>}
      </div>

      <div className="listing-advisory">
        {occupancyPct !== null ? (
          <div
            className="advisory-track"
            role="img"
            aria-label={`Historical occupancy ${occupancy}; advisory remaining ${advisory}`}
          >
            <div className="advisory-fill" style={{width: `${occupancyPct}%`}} />
          </div>
        ) : (
          <small>Occupancy is unknown or missing in the published report.</small>
        )}
      </div>

      <div className="listing-foot">
        {s.detailUrl && (
          <a className="listing-link" href={s.detailUrl} target="_blank" rel="noreferrer">
            Official shelter details
          </a>
        )}
        {onSelect && (
          <button type="button" className="btn btn-small btn-secondary" onClick={onSelect}>
            <Icon name="mapPin" size={13} /> {selected ? 'Selected on map' : 'Show on map'}
          </button>
        )}
      </div>
    </article>
  );
}
