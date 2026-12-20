import {useData} from '../api/queries';
import {useAuth} from '../auth/AuthProvider';
import {IntakeEditor} from '../components/shelters/IntakeEditor';
import {ErrorState} from '../components/ui/ErrorState';
import {EmptyState} from '../components/ui/EmptyState';
import {LoadingState} from '../components/ui/LoadingState';
import type {Shelter, Row} from '../api/contracts';

export function Shelters({operatorView = false}: {operatorView?: boolean}) {
  const catalog = useData('/catalog/shelters?limit=500');
  const intakes = useData('/intakes');
  const {me} = useAuth();
  const all = ((catalog.data?.items || []) as Shelter[]).filter(
    shelter =>
      shelter.status === 'ACTIVE' &&
      shelter.coordinates?.quality === 'REVIEWED' &&
      (me?.roles.includes('COORDINATOR') || me?.shelterIds?.includes(shelter.shelterId)),
  );

  return (
    <div className="page-shell">
      <div className="section-head">
        <div>
          <span className="eyebrow">{operatorView ? 'Shelter operator' : 'Confirmed intake'}</span>
          <h1>{operatorView ? 'Your shelter, ready for tonight.' : 'Confirmed capacity, not guesswork.'}</h1>
          <p>
            Only reviewed pilot shelter records can be used for operations. Published historical occupancy is
            advisory; the quota below is a separate human confirmation for a specific window.
          </p>
        </div>
      </div>
      <ErrorState error={intakes.error || catalog.error} />
      {intakes.isLoading && !intakes.data ? (
        <LoadingState message="Loading confirmed intake windows…" />
      ) : all.length ? (
        <div className="workspace-grid">
          {all.map(shelter => {
            const row = ((intakes.data?.items || []) as Row[]).find(item => item.shelterId === shelter.shelterId);
            return (
              <IntakeEditor
                key={`${shelter.shelterId}:${row?.version || 0}`}
                name={shelter.name}
                shelterId={shelter.shelterId}
                row={row}
              />
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No reviewed pilot shelters."
          message="A confirmed intake window can only be created for an active shelter with reviewed coordinates."
        />
      )}
    </div>
  );
}
