import {useState} from 'react';
import {useWrite} from '../../api/queries';
import {inputIST, fromIST, nextGrid} from '../../lib/time';
import {CapacityBar} from './CapacityBar';
import {StatusBadge} from '../ui/StatusBadge';
import {ErrorState} from '../ui/ErrorState';
import type {Row} from '../../api/contracts';

export function IntakeEditor({shelterId, row, name}: {shelterId: string; row?: Row; name: string}) {
  const write = useWrite();
  const [quota, setQuota] = useState(row?.quota ?? 2);
  const [start, setStart] = useState(inputIST(row?.startsAt || nextGrid()));
  const [end, setEnd] = useState(
    inputIST(row?.endsAt || new Date(Date.parse(nextGrid()) + 4 * 3600000).toISOString()),
  );
  const [general, setGeneral] = useState(row?.allowsGeneral ?? true);
  const [step, setStep] = useState(row?.eligibleNeedTags?.includes('STEP_FREE') ?? false);
  const [confirmed, setConfirmed] = useState(false);

  return (
    <article className="intake-card">
      <div className="intake-head">
        <div>
          <span className="eyebrow no-rule">Confirmed intake window</span>
          <h3>{name}</h3>
          <small>{shelterId}</small>
        </div>
        <StatusBadge value={row?.state || 'UNCONFIRMED'} />
      </div>

      {row && <CapacityBar quota={row.quota} held={row.held} arrived={row.arrived} />}

      <form
        className="stack"
        onSubmit={event => {
          event.preventDefault();
          write.mutate({
            path: `/intakes/${shelterId}`,
            method: 'PUT',
            body: {
              expectedVersion: row?.version || 0,
              startsAt: fromIST(start),
              endsAt: fromIST(end),
              quota,
              eligibleNeedTags: step ? ['STEP_FREE'] : [],
              allowsGeneral: general,
              confirmation: confirmed,
            },
          });
        }}
      >
        <div className="formgrid">
          <label>
            Confirmed quota
            <input
              type="number"
              min="0"
              max="500"
              value={quota}
              onChange={event => setQuota(Number(event.target.value))}
            />
          </label>
          <label>
            Start (IST)
            <input
              type="datetime-local"
              required
              value={start}
              onChange={event => setStart(event.target.value)}
            />
          </label>
          <label>
            End (IST)
            <input
              type="datetime-local"
              required
              value={end}
              onChange={event => setEnd(event.target.value)}
            />
          </label>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={general}
            onChange={event => setGeneral(event.target.checked)}
          />
          General intake accepted
        </label>
        <label className="check">
          <input type="checkbox" checked={step} onChange={event => setStep(event.target.checked)} />
          Step-free access confirmed for this demo
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={event => setConfirmed(event.target.checked)}
          />
          I confirm this fictional intake quota and eligibility
        </label>
        <button type="submit" disabled={!confirmed || write.isPending}>
          {write.isPending ? 'Saving…' : 'Save window'}
        </button>
      </form>

      {row && row.state !== 'CLOSED' && (
        <div className="actions">
          {(row.state === 'OPEN' ? ['PAUSE', 'CLOSE'] : ['RESUME', 'CLOSE']).map(action => (
            <button
              type="button"
              className="btn btn-small btn-secondary"
              key={action}
              disabled={write.isPending}
              onClick={() => {
                if (confirm(`${action} this intake? Active missions may need human attention.`)) {
                  write.mutate({
                    path: `/intakes/${shelterId}/state`,
                    body: {expectedVersion: row.version, action, reasonCode: 'DEMO_UPDATE'},
                  });
                }
              }}
            >
              {action === 'PAUSE' ? 'Pause intake' : action === 'RESUME' ? 'Resume intake' : 'Close window'}
            </button>
          ))}
        </div>
      )}
      <ErrorState error={write.error} />
    </article>
  );
}
