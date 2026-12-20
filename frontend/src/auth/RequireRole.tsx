import type {ReactNode} from 'react';
import {useAuth} from './AuthProvider';
import {BrandMark} from '../components/brand/BrandMark';

export function RequireRole({roles, children}: {roles: string[]; children: ReactNode}) {
  const {me, loading, login} = useAuth();
  if (loading) {
    return (
      <div className="auth-card">
        <div className="loading-state" role="status">
          Checking your session…
        </div>
      </div>
    );
  }
  if (!me) {
    return (
      <section className="auth-card">
        <div className="auth-mark">
          <BrandMark size={46} />
        </div>
        <span className="eyebrow">Operations workspace</span>
        <h2>Sign in to coordinate tonight’s response.</h2>
        <p>Access is restricted to approved demo accounts for coordinators, volunteers and shelter operators.</p>
        <button type="button" onClick={login}>
          Continue with Cognito
        </button>
      </section>
    );
  }
  if (!roles.some(role => me.roles.includes(role))) {
    return (
      <section className="auth-card">
        <div className="auth-mark">
          <BrandMark size={46} />
        </div>
        <h2>This area belongs to another role.</h2>
        <p>Your account does not have access to this workspace. Return to the public home page or use the matching demo account.</p>
      </section>
    );
  }
  return <>{children}</>;
}
