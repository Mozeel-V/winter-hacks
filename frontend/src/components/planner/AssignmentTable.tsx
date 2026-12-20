import type {Row} from '../../api/contracts';
import {ist} from '../../lib/time';
import {Icon} from '../ui/Icon';

export function AssignmentTable({items}: {items: Row[]}) {
  return (
    <div className="assignment-list">
      {items.map(option => (
        <div className="assignment-row" key={String(option.requestId)}>
          <div>
            <strong>{String(option.requestId).slice(0, 16)}</strong>
            <small>{String(option.partySize)} people · {String(option.urgency || '')} priority</small>
          </div>
          <span className="assignment-arrow" aria-hidden="true">
            <Icon name="arrowRight" size={16} />
          </span>
          <div>
            <strong>{String(option.shelterId)}</strong>
            <small>volunteer {String(option.volunteerId).slice(0, 16)}</small>
          </div>
          <div className="assignment-distance">
            {(Number(option.distanceM || 0) / 1000).toFixed(2)} km
            <small style={{fontFamily: 'var(--font-body)', color: 'var(--muted)', fontWeight: 500}}>
              arrival {ist(String(option.arrivalAt || ''))}
            </small>
          </div>
        </div>
      ))}
    </div>
  );
}
