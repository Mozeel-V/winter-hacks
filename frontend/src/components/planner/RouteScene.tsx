import type {Row, Shelter} from '../../api/contracts';
import {RouteMap} from './RouteMap';

export function RouteScene({
  assignments,
  companionAssignments = [],
  requests,
  shelters,
  volunteers,
  title,
  subtitle,
}: {
  assignments: Row[];
  companionAssignments?: Row[];
  requests: Row[];
  shelters: Shelter[];
  volunteers: Row[];
  title: string;
  subtitle: string;
}) {
  return (
    <section className="route-scene">
      <div style={{padding: '0.9rem 1rem 0.7rem'}}>
        <span className="eyebrow no-rule">{title}</span>
        <h3 style={{marginBottom: '0.15rem'}}>{subtitle}</h3>
      </div>
      <RouteMap
        assignments={assignments}
        companionAssignments={companionAssignments}
        requests={requests}
        shelters={shelters}
        volunteers={volunteers}
      />
      <div className="route-legend">
        <span>
          <i className="route-dot" style={{background: '#3E5A4D'}} /> Volunteer base
        </span>
        <span>
          <i className="route-dot" style={{background: '#D08A35'}} /> Pickup
        </span>
        <span>
          <i className="route-dot" style={{background: '#A84D2D'}} /> Shelter
        </span>
        <span>
          {assignments.length} {assignments.length === 1 ? 'route' : 'routes'} · estimated paths
        </span>
      </div>
    </section>
  );
}
