import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isConfigured } from '../supabase';
import { NotConnected } from './Notice';

export default function RoleGate({ role, children }) {
  const { user, profile, loading } = useAuth();

  if (!isConfigured) {
    return (
      <div className="container">
        <NotConnected />
      </div>
    );
  }
  if (loading) return <div className="container"><p>Loading…</p></div>;

  if (!user) {
    return (
      <div className="container">
        <div className="card center">
          <h2>Sign in to continue</h2>
          <p className="muted">
            {role === 'provider'
              ? "This page is for service providers. Sign in or create a free provider account."
              : "Sign in or create a free account to post a job request and compare quotes."}
          </p>
          <div className="row center-row">
            <Link className="btn" to="/sign-in">Sign in</Link>
            <Link className="btn ghost" to={role === 'provider' ? '/join/provider' : '/join/homeowner'}>
              Create account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return <div className="container"><p>Setting up your account…</p></div>;
  }

  if (profile.role !== role) {
    return (
      <div className="container">
        <div className="card center">
          <h2>This page is for {role === 'provider' ? 'service providers' : 'homeowners'}</h2>
          <p className="muted">You are signed in as a {profile.role}.</p>
          <Link className="btn ghost" to={profile.role === 'provider' ? '/dashboard' : '/my-requests'}>
            Go to your dashboard
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
