import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, isConfigured } from '../supabase';
import { CATEGORIES, AREAS } from '../constants';
import { NotConnected } from '../components/Notice';

export default function SignUp({ role }) {
  const navigate = useNavigate();
  const isProvider = role === 'provider';

  const [f, setF] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    whatsapp: '',
    area: '',
    businessName: '',
    category: 'Plumbing',
    services: '',
    serviceAreas: [],
    bio: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);

  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));

  function toggleArea(a) {
    set('serviceAreas', f.serviceAreas.includes(a) ? f.serviceAreas.filter((x) => x !== a) : [...f.serviceAreas, a]);
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (isProvider && f.serviceAreas.length === 0) {
      setError('Please choose at least one area you serve.');
      return;
    }
    setBusy(true);
    const meta = {
      role,
      full_name: f.fullName.trim(),
      phone: f.phone.trim(),
      whatsapp: (f.whatsapp || f.phone).trim(),
      area: isProvider ? '' : f.area,
    };
    if (isProvider) {
      Object.assign(meta, {
        business_name: f.businessName.trim(),
        category: f.category,
        services: f.services.split(',').map((s) => s.trim()).filter(Boolean),
        service_areas: f.serviceAreas,
        bio: f.bio.trim(),
      });
    }
    const returnTo = window.location.href.split('#')[0];
    const { data, error } = await supabase.auth.signUp({
      email: f.email,
      password: f.password,
      options: { data: meta, emailRedirectTo: returnTo },
    });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    if (!data.session) {
      setCheckEmail(true);
      return;
    }
    navigate(isProvider ? '/dashboard' : '/request');
  }

  if (checkEmail) {
    return (
      <div className="container narrow section">
        <div className="card center">
          <h2>Check your email</h2>
          <p className="muted">
            We have sent a confirmation link to {f.email}. Open it to confirm your account, then sign in.
          </p>
          <Link className="btn" to="/sign-in">Go to sign in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container narrow section">
      <h1>{isProvider ? 'Offer your services' : 'Create your homeowner account'}</h1>
      <p className="muted">
        {isProvider
          ? 'Joining is free. Set up your profile, then receive job requests and send quotes.'
          : 'Free to join. Post a job request and compare quotes from local providers.'}
      </p>
      {!isConfigured && <NotConnected />}

      <form className="card stack" onSubmit={submit}>
        <label>
          Your full name
          <input required value={f.fullName} onChange={(e) => set('fullName', e.target.value)} />
        </label>
        {isProvider && (
          <>
            <label>
              Business or trading name
              <input required value={f.businessName} onChange={(e) => set('businessName', e.target.value)} placeholder="e.g. Mokoena Plumbing" />
            </label>
            <label>
              Main trade
              <select value={f.category} onChange={(e) => set('category', e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Services you offer
              <input value={f.services} onChange={(e) => set('services', e.target.value)} placeholder="e.g. Geyser repairs, Burst pipes, Bathroom fitting" />
              <span className="hint">Separate each service with a comma.</span>
            </label>
            <fieldset>
              <legend>Areas you serve</legend>
              <div className="checks">
                {AREAS.map((a) => (
                  <label key={a} className="check">
                    <input type="checkbox" checked={f.serviceAreas.includes(a)} onChange={() => toggleArea(a)} />
                    {a}
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}
        {!isProvider && (
          <label>
            Where in Tzaneen?
            <select value={f.area} onChange={(e) => set('area', e.target.value)}>
              <option value="">Choose an area</option>
              {AREAS.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Phone number
          <input type="tel" required value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="082 123 4567" />
        </label>
        <label>
          WhatsApp number (if different)
          <input type="tel" value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} />
        </label>
        {isProvider && (
          <label>
            Short description (optional)
            <textarea rows="3" value={f.bio} onChange={(e) => set('bio', e.target.value)} placeholder="Tell homeowners about your experience" />
          </label>
        )}
        <label>
          Email
          <input type="email" required value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" />
        </label>
        <label>
          Password (at least 6 characters)
          <input type="password" required minLength={6} value={f.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy || !isConfigured}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="center-text muted">
        Already have an account? <Link to="/sign-in">Sign in</Link>
      </p>
    </div>
  );
}
