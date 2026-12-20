import {useState} from 'react';
import {useWrite} from '../../api/queries';
import {ist, inputIST, fromIST, nextGrid} from '../../lib/time';
import {StatusBadge} from '../ui/StatusBadge';
import {ErrorState} from '../ui/ErrorState';
import {EmptyState} from '../ui/EmptyState';
import type {Row} from '../../api/contracts';

export function SlotGrid({volunteerId, slots}: {volunteerId: string; slots: Row[]}) {
  const [start, setStart] = useState(inputIST(nextGrid()));
  const write = useWrite();
  const mutate = (startsAt: string, version: number, availability: boolean) =>
    write.mutate({
      path: `/slots/${volunteerId}`,
      method: 'PUT',
      body: {startsAt, expectedVersion: version, availability},
    });

  return (
    <>
      {slots.length ? (
        <div className="shift-list">
          {slots.map(slot => (
            <div className="shift-row" key={String(slot.slotId)}>
              <div>
                <strong>{ist(String(slot.startsAt))}</strong>
                <small>
                  {slot.withdrawRequested ? 'Withdrawal requested · coordinator review needed' : '90-minute shift'}
                </small>
              </div>
              <div className="actions">
                <StatusBadge value={String(slot.state)} />
                {['AVAILABLE', 'RESERVED'].includes(String(slot.state)) && !slot.withdrawRequested && (
                  <button
                    type="button"
                    className="btn btn-small btn-secondary"
                    disabled={write.isPending}
                    onClick={() => {
                      if (confirm('Withdraw this shift? An assigned mission will be flagged.')) {
                        mutate(slot.startsAt, slot.version, false);
                      }
                    }}
                  >
                    Withdraw
                  </button>
                )}
                {slot.state === 'WITHDRAWN' && (
                  <button
                    type="button"
                    className="btn btn-small"
                    disabled={write.isPending}
                    onClick={() => mutate(slot.startsAt, slot.version, true)}
                  >
                    Restore
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No shifts added yet."
          message="Add a 90-minute window below so a coordinator can match a mission with your availability."
        />
      )}
      <form
        className="actions"
        style={{marginTop: '0.85rem'}}
        onSubmit={event => {
          event.preventDefault();
          mutate(fromIST(start), 0, true);
        }}
      >
        <label>
          Add 90-minute IST slot
          <input
            required
            type="datetime-local"
            value={start}
            onChange={event => setStart(event.target.value)}
          />
        </label>
        <button type="submit" disabled={write.isPending}>
          {write.isPending ? 'Saving…' : 'Add shift'}
        </button>
      </form>
      <ErrorState error={write.error} />
    </>
  );
}
