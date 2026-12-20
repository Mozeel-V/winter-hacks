import type {Shelter} from '../../api/contracts';
import {SourceBadge} from '../ui/SourceBadge';
import {StatusBadge} from '../ui/StatusBadge';
import {Icon} from '../ui/Icon';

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

  return (
    <article className={`listing-card ${selected ? 'selected' : ''}`}>
      <div className="listing-top">
        <div>
          <SourceBadge kind={s.sourceKind} />
        </div>
        <StatusBadge value={s.status} />
      </div>

      <h3>{s.name}</h3>
      <address>{s.address}</address>

      <div className="listing-facts">
        <span>
          <strong>{capacity ?? '—'}</strong> reported capacity
        </span>
        <span>
          <strong>{occupancy ?? 'Unknown'}</strong> latest night
          {s.latestNightDate ? ` · ${s.latestNightDate}` : ''}
        </span>
        {s.type && <span>{s.type}</span>}
        {s.nsCode && <span>NS {s.nsCode}</span>}
      </div>

      <div className="listing-advisory">
        {occupancyPct !== null ? (
          <>
            <div
              className="advisory-track"
              role="img"
              aria-label={`Historical occupancy ${occupancy}; advisory remaining ${advisory}`}
            >
              <div className="advisory-fill" style={{width: `${occupancyPct}%`}} />
            </div>
            <small>
              Historical occupancy is advisory only. It is not a confirmed vacancy or live availability.
            </small>
          </>
        ) : (
          <small>
            Occupancy is unknown or missing in the published report. Historical records are never treated as
            confirmed beds.
          </small>
        )}
      </div>

      <div className="listing-foot">
        {s.detailUrl ? (
          <a className="listing-link" href={s.detailUrl} target="_blank" rel="noreferrer">
            Official shelter details
          </a>
        ) : (
          <span className="listing-link">Synthetic demo record</span>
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
