import {useAuth} from './AuthProvider';
import {BrandMark} from '../components/brand/BrandMark';

export function Login() {
  const {login} = useAuth();
  return (
    <section className="auth-card">
      <div className="auth-mark">
        <BrandMark size={46} />
      </div>
      <span className="eyebrow">Welcome back</span>
      <h2>Sign in to coordinate with care.</h2>
      <p>Use an approved demo account to open the operations workspace.</p>
      <button type="button" onClick={login}>
        Continue with Cognito
      </button>
    </section>
  );
}
