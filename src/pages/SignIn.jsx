import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, isConfigured } from '../supabase';
import { NotConnected } from '../components/Notice';

export default function SignIn() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    const { data: prof } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', data.user.id)
      .maybeSingle();
    navigate(prof?.role === 'provider' ? '/dashboard' : '/my-requests');
  }

  return (
    <div className="container narrow section">
      <h1>Sign in</h1>
      {!isConfigured && <NotConnected />}
      <form className="card stack" onSubmit={submit}>
        <label>
          Email
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label>
          Password
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy || !isConfigured}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <div className="card center-text">
        <p>New to MyLocalNet?</p>
        <div className="row center-row">
          <Link className="btn ghost" to="/join/homeowner">I need a service</Link>
          <Link className="btn ghost" to="/join/provider">I offer a service</Link>
        </div>
      </div>
    </div>
  );
}
