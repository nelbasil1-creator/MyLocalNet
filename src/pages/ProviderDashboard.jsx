import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES, AREAS, formatZar, fmtDate, waLink, telLink, STATUS_LABELS, avg, stars } from '../constants';
import RoleGate from '../components/RoleGate';
import Thread from '../components/Thread';

export default function ProviderDashboard() {
  return (
    <RoleGate role="provider">
      <Dashboard />
    </RoleGate>
  );
}

function Dashboard() {
  const { user, reloadProfile } = useAuth();
  const [prov, setProv] = useState(null);
  const [requests, setRequests] = useState([]);
  const [myQuotes, setMyQuotes] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    const [a, b, c, d] = await Promise.all([
      supabase.from('providers').select('*').eq('user_id', user.id).maybeSingle(),
      supabase
        .from('job_requests')
        .select('*, quotes(id, provider_id, status, amount_zar)')
        .eq('status', 'open')
        .order('created_at', { ascending: false }),
      supabase
        .from('quotes')
        .select('*, job_requests(category, area, description, timing, status, profiles(full_name, phone, whatsapp))')
        .eq('provider_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('reviews')
        .select('id, rating, comment, created_at')
        .eq('provider_id', user.id)
        .eq('is_published', true)
        .order('created_at', { ascending: false }),
    ]);
    const firstError = a.error || b.error || c.error || d.error;
    if (firstError) setError(firstError.message);
    setProv(a.data);
    setRequests(b.data || []);
    setMyQuotes(c.data || []);
    setReviews(d.data || []);
    setLoading(false);
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <div className="container section"><p>Loading your dashboard…</p></div>;

  const incoming = requests.filter(
    (r) =>
      r.category === prov?.category &&
      (prov?.service_areas?.length ? prov.service_areas.includes(r.area) : true) &&
      !(r.quotes || []).some((q) => q.provider_id === user.id)
  );
  const rating = avg(reviews.map((r) => r.rating));

  return (
    <div className="container section">
      <div className="between wrap">
        <h1>Provider dashboard</h1>
        {prov?.is_public && (
          <Link className="btn ghost small" to={`/providers/${user.id}`}>View my public profile</Link>
        )}
      </div>
      {error && <p className="error">{error}</p>}

      <section className="card stack">
        <h2>Your profile</h2>
        {!prov?.business_name && (
          <p className="notice warn">Add your business name, trade and areas so homeowners can find you.</p>
        )}
        <ProfileForm prov={prov || {}} userId={user.id} onSaved={() => { load(); reloadProfile(); }} />
      </section>

      <section className="section">
        <h2>Incoming requests</h2>
        <p className="muted">
          New {prov?.category || 'job'} requests in the areas you serve. Send a quote to be considered.
        </p>
        {incoming.length === 0 ? (
          <div className="card center">
            <p className="muted">No open requests right now. New requests will appear here.</p>
          </div>
        ) : (
          <div className="stack">
            {incoming.map((req) => (
              <article key={req.id} className="card">
                <div className="between wrap">
                  <h3>{req.category} · {req.area || 'Tzaneen'}</h3>
                  <span className="muted small">{fmtDate(req.created_at)}</span>
                </div>
                <p className="small"><b>Timing:</b> {req.timing}</p>
                <p>{req.description}</p>
                <QuoteForm req={req} userId={user.id} onSent={load} />
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <h2>My quotes and jobs</h2>
        {myQuotes.length === 0 ? (
          <p className="muted">Quotes you send will show here, with their status.</p>
        ) : (
          <div className="stack">
            {myQuotes.map((q) => {
              const hr = q.job_requests;
              const homeowner = hr?.profiles;
              return (
                <article key={q.id} className="card">
                  <div className="between wrap">
                    <h3>{hr?.category} · {hr?.area || 'Tzaneen'}</h3>
                    <span className={`badge ${q.status === 'accepted' ? 'accepted' : q.status === 'declined' ? 'cancelled' : 'open'}`}>
                      {q.status === 'sent' ? 'Quote sent' : q.status === 'accepted' ? 'Accepted' : 'Not chosen'}
                    </span>
                  </div>
                  <p className="price">{formatZar(q.amount_zar)}</p>
                  {q.details && <p>{q.details}</p>}
                  <p className="muted small">Job status: {STATUS_LABELS[hr?.status] || '—'}</p>
                  {q.status === 'accepted' && (
                    <div className="notice good">
                      <p>
                        The homeowner accepted your quote. Agree the payment directly with them. MyLocalNet does not take payment.
                      </p>
                      {homeowner ? (
                        <>
                          <p><b>{homeowner.full_name || 'Homeowner'}</b></p>
                          <div className="contact-buttons">
                            {homeowner.whatsapp && (
                              <a className="btn wa" href={waLink(homeowner.whatsapp)} target="_blank" rel="noreferrer">WhatsApp</a>
                            )}
                            {homeowner.phone && <a className="btn" href={telLink(homeowner.phone)}>Call</a>}
                          </div>
                          <Thread
                            jobId={q.job_request_id}
                            providerId={user.id}
                            title="Message the homeowner"
                          />
                        </>
                      ) : (
                        <p className="muted small">Contact details will show here once they are shared.</p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="section">
        <h2>Reviews {rating ? `· ★ ${rating.toFixed(1)}` : ''}</h2>
        {reviews.length === 0 ? (
          <p className="muted">Reviews from homeowners appear here after a completed job.</p>
        ) : (
          <div className="stack">
            {reviews.map((r) => (
              <div key={r.id} className="card">
                <p className="stars">{stars(r.rating)}</p>
                {r.comment && <p>{r.comment}</p>}
                <p className="muted small">{fmtDate(r.created_at)}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ProfileForm({ prov, userId, onSaved }) {
  const [f, setF] = useState({
    business_name: prov.business_name ?? '',
    category: prov.category ?? 'Plumbing',
    services: (prov.services ?? []).join(', '),
    service_areas: prov.service_areas ?? [],
    phone: prov.phone ?? '',
    whatsapp: prov.whatsapp ?? '',
    bio: prov.bio ?? '',
    is_public: prov.is_public ?? true,
  });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const toggleArea = (a) =>
    set('service_areas', f.service_areas.includes(a) ? f.service_areas.filter((x) => x !== a) : [...f.service_areas, a]);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const { error } = await supabase.from('providers').upsert(
      {
        user_id: userId,
        business_name: f.business_name.trim(),
        category: f.category,
        services: f.services.split(',').map((s) => s.trim()).filter(Boolean),
        service_areas: f.service_areas,
        phone: f.phone.trim(),
        whatsapp: (f.whatsapp || f.phone).trim(),
        bio: f.bio.trim(),
        is_public: f.is_public,
      },
      { onConflict: 'user_id' }
    );
    setBusy(false);
    setMsg(error ? error.message : 'Profile saved.');
    if (!error) onSaved();
  }

  return (
    <form className="stack" onSubmit={save}>
      <div className="grid-2">
        <label>
          Business or trading name
          <input required value={f.business_name} onChange={(e) => set('business_name', e.target.value)} />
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
          Phone
          <input type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} />
        </label>
        <label>
          WhatsApp
          <input type="tel" value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} />
        </label>
      </div>
      <label>
        Services you offer
        <input value={f.services} onChange={(e) => set('services', e.target.value)} placeholder="Separate with commas" />
      </label>
      <fieldset>
        <legend>Areas you serve</legend>
        <div className="checks">
          {AREAS.map((a) => (
            <label key={a} className="check">
              <input type="checkbox" checked={f.service_areas.includes(a)} onChange={() => toggleArea(a)} />
              {a}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        About you
        <textarea rows="3" value={f.bio} onChange={(e) => set('bio', e.target.value)} />
      </label>
      <label className="check">
        <input type="checkbox" checked={f.is_public} onChange={(e) => set('is_public', e.target.checked)} />
        Show my profile in the provider directory
      </label>
      {msg && <p className={msg === 'Profile saved.' ? 'success' : 'error'}>{msg}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
    </form>
  );
}

function QuoteForm({ req, userId, onSent }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [details, setDetails] = useState('');
  const [availability, setAvailability] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error } = await supabase.from('quotes').insert({
      job_request_id: req.id,
      provider_id: userId,
      amount_zar: Number(amount),
      details: details.trim(),
      availability: availability.trim(),
    });
    setBusy(false);
    if (error) setError(error.message);
    else onSent();
  }

  if (!open) {
    return (
      <button className="btn" onClick={() => setOpen(true)}>Send a quote</button>
    );
  }

  return (
    <form className="stack quote-form" onSubmit={send}>
      <label>
        Your price (R)
        <input type="number" min="1" step="1" required value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <label>
        What is included
        <textarea
          rows="3"
          required
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="e.g. Call-out, fix the leaking tap, parts up to R150"
        />
      </label>
      <label>
        When can you start?
        <input value={availability} onChange={(e) => setAvailability(e.target.value)} placeholder="e.g. Tomorrow after 10am" />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send quote'}</button>
        <button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
