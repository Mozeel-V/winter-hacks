import type {Mission} from '../../api/contracts';

const steps: Array<[string, string]> = [
  ['HELD', 'Held'],
  ['ACCEPTED', 'Accepted'],
  ['EN_ROUTE', 'En route'],
  ['PICKED_UP', 'Picked up'],
  ['ARRIVED', 'Arrived'],
];

export function MissionStepper({m}: {m?: Mission; state?: string}) {
  const state = m?.state || '';
  const currentIndex = steps.findIndex(([value]) => value === state);
  return (
    <div className="mission-timeline" aria-label={`Mission progress: ${state.replaceAll('_', ' ').toLowerCase()}`}>
      {steps.map(([value, label], index) => {
        const done = currentIndex >= 0 && index < currentIndex;
        const current = currentIndex === index;
        return (
          <span
            key={value}
            className={`mission-step ${done ? 'done' : ''} ${current ? 'current' : ''}`}
          >
            {label}
          </span>
        );
      })}
    </div>
  );
}
