import {NavLink, Outlet, useLocation} from 'react-router-dom';
import {BrandMark} from '../components/brand/BrandMark';
import {Icon, type IconName} from '../components/ui/Icon';

const navItems: Array<[string, string, IconName]> = [
  ['dashboard', 'Overview', 'home'],
  ['operations', 'Operations centre', 'map'],
  ['requests', 'Requests', 'heart'],
  ['intakes', 'Intake windows', 'shelter'],
  ['shifts', 'Volunteer shifts', 'calendar'],
  ['planner', 'Optimisation', 'route'],
  ['missions', 'Missions', 'compass'],
  ['audit', 'Audit trail', 'layers'],
  ['demo', 'Demo guide', 'info'],
];

const labels: Record<string, string> = Object.fromEntries(
  navItems.map(([path, label]) => [`/${path}`, label]),
);

export function OpsLayout() {
  const location = useLocation();
  const current = labels[location.pathname] || 'Coordinator workspace';
  return (
    <div className="ops-shell">
      <aside className="ops-sidebar" aria-label="Operations navigation">
        <div className="ops-brand">
          <NavLink className="brand" to="/" aria-label="Back to Aashray home">
            <BrandMark size={34} />
            <span className="brand-copy">
              <span className="brand-name">aashray.</span>
              <span className="brand-tagline">Bringing warmth within reach.</span>
            </span>
          </NavLink>
        </div>
        <nav className="ops-nav">
          {navItems.map(([path, label, icon]) => (
            <NavLink key={path} to={`/${path}`}>
              <Icon name={icon} size={16} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ops-sidebar-foot">
          <span>Demo workspace. Human approval required before any commitment.</span>
          <NavLink to="/">Open public site</NavLink>
        </div>
      </aside>
      <div className="ops-main">
        <div className="ops-topbar">
          <span className="crumb">
            Aashray workspace / <strong>{current}</strong>
          </span>
          <span className="tag">DEMO · synthetic operations</span>
        </div>
        <div className={location.pathname === '/operations' ? 'ops-content flush' : 'ops-content'}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
