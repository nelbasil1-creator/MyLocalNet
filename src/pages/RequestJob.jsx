import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../supabase';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES, AREAS, TIMINGS } from '../constants';
import RoleGate from '../components/RoleGate';

export default function RequestJob() {
  return (
    <RoleGate role="homeowner">
      <RequestForm />
    </RoleGate>
  );
}

function RequestForm() {
  const { user, profile } = useAuth();
  const [params] = useSearchParams();
  const [category, setCategory] = useState(
    CATEGORIES.includes(params.get('category')) ? params.get('category') : 'Plumbing'
  );
  const [area, setArea] = useState(AREAS.includes(profile?.area) ? profile.area : '');
  const [timing, setTiming] = useState('This week');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error } = await supabase.from('job_requests').insert({
      homeowner_id: user.id,
      category,
      area,
      timing,
      description: description.trim(),
    });
    setBusy(false);
    if (error) setError(error.message);
    else {
      setSaved(true);
      setDescription('');
    }
  }

  if (saved) {
    return (
      <div className="container narrow section">
        <div className="card center">
          <h2>Your request is posted</h2>
          <p className="muted">
            Local {category} providers can now see it and send you quotes. Check back in My requests to compare them.
          </p>
          <div className="row center-row">
            <Link className="btn" to="/my-requests">See my requests</Link>
            <button className="btn ghost" onClick={() => setSaved(false)}>Post another job</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container narrow section">
      <h1>Request a job</h1>
      <p className="muted">Describe what you need. Local providers send their quotes, and you choose who to hire.</p>
      <form className="card stack" onSubmit={submit}>
        <label>
          What do you need?
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Where in Tzaneen?
          <select required value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">Choose an area</option>
            {AREAS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label>
          When do you need it?
          <select value={timing} onChange={(e) => setTiming(e.target.value)}>
            {TIMINGS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Describe the job
          <textarea
            rows="5"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Kitchen tap is leaking under the sink and the geyser has no hot water."
          />
        </label>
        <p className="hint">
          Your phone number is only shared with a provider after you accept their quote.
        </p>
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Posting…' : 'Post job request'}</button>
      </form>
    </div>
  );
}
