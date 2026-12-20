import {Link} from 'react-router-dom';
import {useData} from '../api/queries';
import {DelhiMap} from '../components/map/DelhiMap';
import {WeatherTimeline} from '../components/weather/WeatherTimeline';
import {ErrorState} from '../components/ui/ErrorState';
import {LoadingState} from '../components/ui/LoadingState';
import {Icon} from '../components/ui/Icon';
import type {Row, Shelter} from '../api/contracts';
import {formatISTDate} from '../lib/weather';

export function Dashboard() {
  const dashboard = useData('/dashboard');
  const catalog = useData('/catalog/shelters?limit=500');
  const weather = useData('/weather');
  const data = dashboard.data;

  if (dashboard.isLoading && !data) {
    return (
      <div className="page-shell">
        <LoadingState message="Preparing your briefing…" />
      </div>
    );
  }

  const requests = (data?.requests || []) as Row[];
  const intakes = (data?.intakes || []) as Row[];
  const volunteers = (data?.volunteers || []) as Row[];
  const slots = (data?.slots || []) as Row[];
  const missions = (data?.missions || []) as Row[];
  const reported = requests.filter(request => request.state === 'REPORTED');
  const verified = requests.filter(request => request.state === 'VERIFIED');
  const verifiedPeople = verified.reduce((sum, request) => sum + Number(request.partySize || 0), 0);
  const openIntakes = intakes.filter(intake => intake.state === 'OPEN');
  const remainingPlaces = openIntakes.reduce(
    (sum, intake) => sum + Math.max(0, Number(intake.quota || 0) - Number(intake.held || 0) - Number(intake.arrived || 0)),
    0,
  );
  const availableShifts = slots.filter(slot => slot.state === 'AVAILABLE');
  const activeMissions = missions.filter(mission => !['ARRIVED', 'CANCELLED'].includes(mission.state));
  const attentionMissions = activeMissions.filter(mission => mission.attentionReason);
  const reviewedShelters = ((catalog.data?.items || []) as Shelter[]).filter(
    shelter => shelter.status === 'ACTIVE' && shelter.coordinates?.quality === 'REVIEWED',
  );
  const pins = [
    ...((catalog.data?.items || []) as Shelter[]).flatMap(shelter =>
      shelter.coordinates
        ? [
            {
              ...shelter.coordinates,
              id: shelter.shelterId,
              name: shelter.name,
              kind: 'Shelter',
            },
          ]
        : [],
    ),
    ...requests
      .filter(request => !['CLOSED', 'RESOLVED'].includes(request.state))
      .map(request => ({
        ...request.location,
        id: request.requestId,
        name: `Request ${String(request.requestId).slice(0, 8)}`,
        kind: 'Request',
      })),
    ...volunteers.map(volunteer => ({
      ...volunteer.base,
      id: volunteer.volunteerId,
      name: volunteer.displayName,
      kind: 'Volunteer',
    })),
  ];

  const briefing: Array<{
    icon: 'heart' | 'shelter' | 'calendar' | 'route' | 'compass';
    title: string;
    detail: string;
    value: string;
    unit: string;
    to: string;
  }> = [
    {
      icon: 'heart',
      title: reported.length ? 'Reports waiting for a human check' : 'No reports waiting for verification',
      detail: reported.length
        ? 'Confirm consent and priority with the outreach team before a group can enter a plan.'
        : 'New fictional reports will appear in the request inbox for review.',
      value: String(reported.length),
      unit: 'to verify',
      to: '/requests',
    },
    {
      icon: 'shelter',
      title: openIntakes.length
        ? remainingPlaces >= verifiedPeople
          ? 'Confirmed intake covers waiting groups'
          : 'Confirmed intake is tighter than waiting demand'
        : 'No confirmed intake window is open',
      detail: openIntakes.length
        ? `${remainingPlaces} confirmed places remain across ${openIntakes.length} open ${openIntakes.length === 1 ? 'window' : 'windows'} for ${verifiedPeople} people waiting in verified groups.`
        : 'Historical occupancy is not a reservation. Confirm a window and quota with a shelter operator.',
      value: String(remainingPlaces),
      unit: 'places left',
      to: '/intakes',
    },
    {
      icon: 'calendar',
      title: availableShifts.length
        ? 'Volunteer shifts are ready to match'
        : 'No volunteer shifts are currently available',
      detail: availableShifts.length
        ? `${availableShifts.length} open ${availableShifts.length === 1 ? 'shift is' : 'shifts are'} available across ${volunteers.length} ${volunteers.length === 1 ? 'profile' : 'profiles'}. Check seats, training and daily limits before committing.`
        : 'Ask volunteers to add availability or fill the weekly calendar with a new 90-minute slot.',
      value: String(availableShifts.length),
      unit: 'shifts open',
      to: '/shifts',
    },
    {
      icon: 'route',
      title: verified.length
        ? 'Compare options before approving tonight’s plan'
        : 'No verified groups are waiting for optimisation',
      detail: verified.length
        ? `${verified.length} verified ${verified.length === 1 ? 'group' : 'groups'} can be compared against a greedy baseline on identical inputs.`
        : 'Verify a report first, then run the planner to compare assignment routes and unmet demand.',
      value: String(verified.length),
      unit: 'groups ready',
      to: '/planner',
    },
  ];

  return (
    <div className="page-shell">
      <section className="brief-hero">
        <div>
          <span className="eyebrow">Coordinator briefing · {formatISTDate(new Date())}</span>
          <h1>Let’s prepare for tonight.</h1>
          <p>
            A calm look at what needs a human decision: reports to verify, capacity to confirm, shifts to shape and
            missions that need attention.
          </p>
        </div>
        <div className="brief-hero-meta">
          <div className="brief-date">
            {reviewedShelters.length} reviewed {reviewedShelters.length === 1 ? 'shelter' : 'shelters'} ready for
            confirmed intake
          </div>
          <div className="brief-meta-line">
            Workspace epoch {String(data?.epoch ?? '—')} · all operational records are fictional
          </div>
          <div className="actions">
            <Link className="btn" to="/operations">
              Open operations centre
            </Link>
            <Link className="btn btn-secondary" to="/planner">
              Compare plans
            </Link>
          </div>
        </div>
      </section>

      {attentionMissions.length > 0 && (
        <div className="alert-strip" role="status">
          <Icon name="warning" size={18} />
          <p>
            {attentionMissions.length} active {attentionMissions.length === 1 ? 'mission needs' : 'missions need'} a
            human decision. <Link to="/missions">Review flag on the mission board</Link>.
          </p>
        </div>
      )}
      <ErrorState error={dashboard.error || catalog.error || weather.error} />

      {data && (
        <div className="brief-layout">
          <section className="paper-panel">
            <div className="section-head">
              <div>
                <span className="eyebrow">Actionable briefing</span>
                <h2>What matters before the next shift.</h2>
              </div>
              <Link className="btn btn-small btn-secondary" to="/requests">
                Open request inbox
              </Link>
            </div>
            <div className="brief-ledger">
              {briefing.map(item => (
                <Link key={item.title} className="brief-row" to={item.to}>
                  <span className="brief-row-main">
                    <span className="brief-row-icon">
                      <Icon name={item.icon} size={15} />
                    </span>
                    <span>
                      <h3>{item.title}</h3>
                      <p>{item.detail}</p>
                    </span>
                  </span>
                  <span className="brief-row-value">
                    {item.value}
                    <small>{item.unit}</small>
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <div className="brief-side">
            <section className="brief-map-teaser">
              <DelhiMap
                pins={pins}
                title="Places in play"
                subtitle="Shelters, requests and volunteer bases"
                showList={false}
              />
              <Link className="brief-map-link" to="/operations">
                Open full operations map <Icon name="arrowRight" size={15} />
              </Link>
            </section>
            {weather.data ? (
              <WeatherTimeline weather={weather.data} compact />
            ) : (
              <section className="paper-panel">
                <h2>Weather outlook</h2>
                <ErrorState error={weather.error} />
                <p className="muted">No forecast snapshot is available yet.</p>
              </section>
            )}
          </div>
        </div>
      )}

      {data && (
        <section className="two-column" style={{marginTop: '1.2rem'}}>
          <div className="paper-panel">
            <span className="eyebrow">Mission watch</span>
            <div className="section-head">
              <h2>Keep people moving, safely.</h2>
              <Link className="btn btn-small btn-secondary" to="/missions">
                Open mission board
              </Link>
            </div>
            {activeMissions.length ? (
              <div className="inbox-list">
                {activeMissions.slice(0, 4).map(mission => (
                  <div className="request-card" key={String(mission.missionId)}>
                    <div className="request-card-head">
                      <div>
                        <span className="request-id">Mission {String(mission.missionId).slice(0, 8)}</span>
                        <h3 style={{margin: '0.15rem 0 0'}}>
                          {String(mission.partySize)} people · {String(mission.shelterId)}
                        </h3>
                      </div>
                      <span className="tag">{String(mission.state).replaceAll('_', ' ')}</span>
                    </div>
                    <p style={{margin: 0, fontSize: '0.8rem'}}>
                      Volunteer {String(mission.volunteerId).slice(0, 18)} · arrival proxy{' '}
                      {mission.arrivalAt ? new Date(String(mission.arrivalAt)).toLocaleTimeString('en-IN', {timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit'}) : '—'} IST
                    </p>
                    {mission.attentionReason && (
                      <p className="mission-attention" style={{margin: 0}}>
                        <Icon name="warning" size={14} /> {String(mission.attentionReason)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted" style={{marginBottom: 0}}>
                No active missions yet. Approve a plan to start the first one.
              </p>
            )}
          </div>
          <div className="paper-panel">
            <span className="eyebrow">Workspace pulse</span>
            <h2>Where the pieces stand.</h2>
            <ul className="ops-stat-list" style={{marginTop: '0.9rem'}}>
              <li>
                <span>Open intake windows</span>
                <strong>{openIntakes.length}</strong>
              </li>
              <li>
                <span>Confirmed places remaining</span>
                <strong>{remainingPlaces}</strong>
              </li>
              <li>
                <span>Verified people waiting</span>
                <strong>{verifiedPeople}</strong>
              </li>
              <li>
                <span>Available shifts</span>
                <strong>{availableShifts.length}</strong>
              </li>
              <li>
                <span>Active missions</span>
                <strong>{activeMissions.length}</strong>
              </li>
              <li>
                <span>Flags needing review</span>
                <strong>{attentionMissions.length}</strong>
              </li>
            </ul>
            <div className="notice" style={{marginTop: '1rem'}}>
              Counts came from this workspace only. Nothing here is an official bed availability or rescue statistic.
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
