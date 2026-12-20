import type {Row, Shelter} from '../../api/contracts';

const routeColors = ['#A84D2D', '#3E5A4D', '#D08A35', '#7D9277', '#6B6A9A', '#9C6040'];

export function RouteScene({
  assignments,
  requests,
  shelters,
  volunteers,
  title,
  subtitle,
}: {
  assignments: Row[];
  requests: Row[];
  shelters: Shelter[];
  volunteers: Row[];
  title: string;
  subtitle: string;
}) {
  const points: Array<{lat: number; lon: number}> = [];
  const requestMap = new Map(requests.map(request => [String(request.requestId), request]));
  const shelterMap = new Map(shelters.map(shelter => [shelter.shelterId, shelter]));
  const volunteerMap = new Map(volunteers.map(volunteer => [String(volunteer.volunteerId), volunteer]));

  for (const assignment of assignments) {
    const request = requestMap.get(String(assignment.requestId));
    const shelter = shelterMap.get(String(assignment.shelterId));
    const volunteer = volunteerMap.get(String(assignment.volunteerId));
    if (request?.location) points.push(request.location);
    if (shelter?.coordinates) points.push(shelter.coordinates);
    if (volunteer?.base) points.push(volunteer.base);
  }

  const bounds = points.length
    ? (() => {
        const lats = points.map(point => Number(point.lat));
        const lons = points.map(point => Number(point.lon));
        return {
          lat: (Math.min(...lats) + Math.max(...lats)) / 2,
          lon: (Math.min(...lons) + Math.max(...lons)) / 2,
          latSpan: Math.max(0.025, (Math.max(...lats) - Math.min(...lats)) * 1.7),
          lonSpan: Math.max(0.03, (Math.max(...lons) - Math.min(...lons)) * 1.7),
        };
      })()
    : {lat: 28.63, lon: 77.22, latSpan: 0.06, lonSpan: 0.08};

  const toPoint = (point: {lat: number; lon: number}) => ({
    x: Math.max(30, Math.min(690, 360 + ((Number(point.lon) - bounds.lon) / bounds.lonSpan) * 560)),
    y: Math.max(30, Math.min(310, 170 - ((Number(point.lat) - bounds.lat) / bounds.latSpan) * 230)),
  });

  return (
    <section className="route-scene">
      <div style={{padding: '0.9rem 1rem 0.7rem'}}>
        <span className="eyebrow no-rule">{title}</span>
        <h3 style={{marginBottom: '0.15rem'}}>{subtitle}</h3>
      </div>
      <svg viewBox="0 0 720 340" role="img" aria-label={`${title}: assignment route map`}>
        <defs>
          <pattern id={`route-grid-${title.replace(/\W/g, '')}`} width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M32 0H0V32" fill="none" stroke="rgba(40,61,52,0.055)" />
          </pattern>
        </defs>
        <rect width="720" height="340" fill="#EFE5D6" />
        <rect width="720" height="340" fill={`url(#route-grid-${title.replace(/\W/g, '')})`} />
        <path d="M-10 70C120 52 230 94 350 74S560 40 730 78" fill="none" stroke="rgba(164,179,154,0.5)" strokeWidth="28" strokeLinecap="round" />
        <path d="M154 -10C190 100 280 140 314 236S350 318 382 360" fill="none" stroke="rgba(137,160,165,0.25)" strokeWidth="22" strokeLinecap="round" />
        {assignments.length === 0 && (
          <text x="360" y="176" textAnchor="middle" fill="#6D7871" fontSize="14">
            No assignments in this view
          </text>
        )}
        {assignments.map((assignment, index) => {
          const request = requestMap.get(String(assignment.requestId));
          const shelter = shelterMap.get(String(assignment.shelterId));
          const volunteer = volunteerMap.get(String(assignment.volunteerId));
          if (!request?.location || !shelter?.coordinates) return null;
          const base = volunteer?.base || request.location;
          const pickup = toPoint(request.location);
          const destination = toPoint(shelter.coordinates);
          const origin = toPoint(base);
          const color = routeColors[index % routeColors.length];
          return (
            <g key={`${assignment.requestId}-${assignment.slotId || index}`}>
              <polyline
                className="route-line"
                points={`${origin.x},${origin.y} ${pickup.x},${pickup.y} ${destination.x},${destination.y}`}
                stroke={color}
                strokeWidth="3.4"
                style={{animationDelay: `${index * 0.35}s`}}
              />
              <circle cx={origin.x} cy={origin.y} r="7" fill="#3E5A4D" stroke="#FFFDF9" strokeWidth="2.5">
                <title>Volunteer {String(assignment.volunteerId)}</title>
              </circle>
              <circle cx={pickup.x} cy={pickup.y} r="8" fill="#D08A35" stroke="#FFFDF9" strokeWidth="2.5">
                <title>Request {String(assignment.requestId)}</title>
              </circle>
              <circle cx={destination.x} cy={destination.y} r="9" fill="#A84D2D" stroke="#FFFDF9" strokeWidth="2.5">
                <title>{shelter.name}</title>
              </circle>
            </g>
          );
        })}
      </svg>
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
        <span>{assignments.length} {assignments.length === 1 ? 'route' : 'routes'} · proxy path, not navigation</span>
      </div>
    </section>
  );
}
