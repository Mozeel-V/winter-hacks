import {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {useData} from '../api/queries';
import type {Row, Shelter} from '../api/contracts';
import {DelhiMap, type Pin} from '../components/map/DelhiMap';
import {ErrorState} from '../components/ui/ErrorState';
import {Icon} from '../components/ui/Icon';

export function OperationsCentre() {
  const dashboard = useData('/dashboard');
  const catalog = useData('/catalog/shelters?limit=500');
  const weather = useData('/weather');
  const [selectedPin, setSelectedPin] = useState<Pin | null>(null);
  const data = dashboard.data;

  const requests = ((data?.requests || []) as Row[]).filter(
    request => !['CLOSED', 'RESOLVED'].includes(request.state),
  );
  const intakes = (data?.intakes || []) as Row[];
  const volunteers = (data?.volunteers || []) as Row[];
  const missions = (data?.missions || []) as Row[];
  const attention = missions.filter(mission => mission.attentionReason);

  const pins = useMemo<Pin[]>(() => {
    const shelterPins = ((catalog.data?.items || []) as Shelter[])
      .filter(shelter => shelter.coordinates)
      .map(shelter => ({
        ...(shelter.coordinates as {lat: number; lon: number}),
        id: shelter.shelterId,
        name: shelter.name,
        kind: 'Shelter',
        detail: `${shelter.sourceKind === 'OFFICIAL_REPORT' ? 'Official report' : 'Synthetic pilot'} · ${shelter.status}`,
        status: shelter.status,
      }));
    const requestPins = requests.map(request => ({
      ...request.location,
      id: request.requestId,
      name: `Request ${String(request.requestId).slice(0, 8)}`,
      kind: 'Request',
      detail: `${request.partySize} people · ${request.urgency} priority · ${String(request.state).replaceAll('_', ' ')}`,
      status: String(request.state),
    }));
    const volunteerPins = volunteers.map(volunteer => ({
      ...volunteer.base,
      id: volunteer.volunteerId,
      name: volunteer.displayName,
      kind: 'Volunteer',
      detail: `${volunteer.vehicleSeats} seats · up to ${volunteer.maxSlotsPerDay} shifts a day`,
      status: volunteer.enabled ? 'ACTIVE' : 'DISABLED',
    }));
    return [...shelterPins, ...requestPins, ...volunteerPins];
  }, [catalog.data, requests, volunteers]);

  const selected =
    selectedPin ||
    pins.find(pin => pin.kind === 'Request') ||
    pins.find(pin => pin.kind === 'Shelter') ||
    null;

  const selectedLink = selected
    ? selected.kind === 'Request'
      ? `/requests`
      : selected.kind === 'Volunteer'
        ? `/shifts`
        : `/intakes`
    : '/directory';

  const selectedCount = (kind: string) => pins.filter(pin => pin.kind === kind).length;

  return (
    <div className="ops-centre">
      <DelhiMap
        pins={pins}
        selectedName={selected?.name}
        onSelect={setSelectedPin}
        title="Operations centre"
        subtitle="Shelters, active requests and volunteer bases in one working view"
        showList={false}
      />

      <div className="ops-float ops-float-left">
        <span className="eyebrow no-rule">Tonight’s map</span>
        <h2>Where the pieces sit.</h2>
        <ul className="ops-stat-list">
          <li>
            <span>Reviewed shelters</span>
            <strong>{selectedCount('Shelter')}</strong>
          </li>
          <li>
            <span>Active requests</span>
            <strong>{selectedCount('Request')}</strong>
          </li>
          <li>
            <span>Volunteer bases</span>
            <strong>{selectedCount('Volunteer')}</strong>
          </li>
          <li>
            <span>Open intake windows</span>
            <strong>{intakes.filter(intake => intake.state === 'OPEN').length}</strong>
          </li>
          <li>
            <span>Missions needing attention</span>
            <strong>{attention.length}</strong>
          </li>
        </ul>
        {attention.length > 0 && (
          <p className="mission-attention" style={{marginTop: '0.75rem', marginBottom: 0}}>
            <Icon name="warning" size={14} /> {attention.length} flagged mission{attention.length === 1 ? '' : 's'}.
            <Link to="/missions"> Review</Link>
          </p>
        )}
        <div className="notice" style={{marginTop: '0.75rem'}}>
          The map plots reviewed coordinates and synthetic demo locations. It is not a navigation or dispatch map.
        </div>
        <ErrorState error={dashboard.error || catalog.error || weather.error} />
      </div>

      <aside className="ops-float ops-float-right" aria-label="Selected place details">
        {selected ? (
          <div className="ops-selected">
            <span className="eyebrow no-rule">{selected.kind}</span>
            <strong>{selected.name}</strong>
            {selected.detail && <p>{selected.detail}</p>}
            <div className="row wrap">
              <span className="tag">{selected.lat.toFixed(3)}, {selected.lon.toFixed(3)}</span>
              {selected.status && <span className="tag sage">{selected.status.replaceAll('_', ' ')}</span>}
            </div>
            <Link className="btn btn-small" to={selectedLink}>
              Open {selected.kind === 'Request' ? 'requests' : selected.kind === 'Volunteer' ? 'shifts' : 'intake windows'}
            </Link>
          </div>
        ) : (
          <div className="ops-selected">
            <span className="eyebrow no-rule">Map selection</span>
            <strong>Choose a pin to inspect it.</strong>
            <p>Coordinates, status and the next relevant workflow will appear here.</p>
          </div>
        )}
      </aside>

      <div className="ops-float ops-float-bottom" aria-label="Quick actions">
        <Link className="btn btn-small" to="/planner">
          <Icon name="route" size={14} /> Compare plans
        </Link>
        <Link className="btn btn-small btn-secondary" to="/requests">
          <Icon name="heart" size={14} /> Requests
        </Link>
        <Link className="btn btn-small btn-secondary" to="/intakes">
          <Icon name="shelter" size={14} /> Intake
        </Link>
        <Link className="btn btn-small btn-secondary" to="/shifts">
          <Icon name="calendar" size={14} /> Shifts
        </Link>
        <Link className="btn btn-small btn-secondary" to="/missions">
          <Icon name="compass" size={14} /> Missions
        </Link>
      </div>
    </div>
  );
}
