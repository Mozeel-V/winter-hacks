import {Link, NavLink, Outlet} from 'react-router-dom';
import {useAuth} from '../auth/AuthProvider';
import {BrandMark} from '../components/brand/BrandMark';

export function PublicLayout() {
  const {me, login, logout} = useAuth();
  const coordinator = me?.roles.includes('COORDINATOR');

  return (
    <>
      <header className="site-header">
        <Link className="brand" to="/" aria-label="Aashray home">
          <BrandMark size={42} />
          <span className="brand-copy">
            <span className="brand-name">aashray.</span>
            <span className="brand-tagline">Bringing warmth within reach.</span>
          </span>
        </Link>
        <nav className="site-nav" aria-label="Primary navigation">
          <NavLink to="/directory">Shelters</NavLink>
          <NavLink to="/weather">Weather</NavLink>
          <NavLink to="/showcase">Our approach</NavLink>
          {coordinator && (
            <NavLink className="nav-cta" to="/dashboard">
              Operations
            </NavLink>
          )}
          {me?.roles.includes('VOLUNTEER') && <NavLink to="/volunteer">My shifts</NavLink>}
          {me?.roles.includes('OPERATOR') && <NavLink to="/operator">Operator</NavLink>}
          {me ? (
            <button type="button" className="ghost" onClick={logout}>
              Sign out
            </button>
          ) : (
            <button type="button" onClick={login}>
              Sign in
            </button>
          )}
        </nav>
      </header>
      <main className="site-main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div>
          <strong>aashray.</strong>
          <p>Bringing warmth within reach.</p>
        </div>
      </footer>
    </>
  );
}
