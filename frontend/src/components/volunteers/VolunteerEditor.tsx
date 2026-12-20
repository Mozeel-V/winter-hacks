import {useState} from 'react';
import {useWrite} from '../../api/queries';
import {ErrorState} from '../ui/ErrorState';
import type {Row} from '../../api/contracts';

export function VolunteerEditor({v}: {v: Row}) {
  const [seats, setSeats] = useState(v.vehicleSeats);
  const [max, setMax] = useState(v.maxSlotsPerDay);
  const [enabled, setEnabled] = useState(v.enabled);
  const write = useWrite();

  return (
    <form
      className="stack"
      onSubmit={event => {
        event.preventDefault();
        write.mutate({
          path: `/volunteers/${v.volunteerId}`,
          method: 'PUT',
          body: {
            expectedVersion: v.version,
            base: v.base,
            vehicleSeats: seats,
            maxSlotsPerDay: max,
            enabled,
            trainingTags: v.trainingTags,
          },
        });
      }}
    >
      <div className="formgrid">
        <label>
          Vehicle seats
          <input
            type="number"
            min="1"
            max="12"
            value={seats}
            onChange={event => setSeats(Number(event.target.value))}
          />
        </label>
        <label>
          Daily slot limit
          <input
            type="number"
            min="1"
            max="8"
            value={max}
            onChange={event => setMax(Number(event.target.value))}
          />
        </label>
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={enabled}
          onChange={event => setEnabled(event.target.checked)}
        />
        Available for shifts
      </label>
      <button type="submit" className="btn btn-small btn-secondary" disabled={write.isPending}>
        {write.isPending ? 'Saving…' : 'Update volunteer'}
      </button>
      <ErrorState error={write.error} />
    </form>
  );
}
