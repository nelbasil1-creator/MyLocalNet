import { useCallback, useEffect, useState } from 'react';
import { supabase, isConfigured } from '../supabase';
import { useAuth } from '../context/AuthContext';
import { TIERS, TIER_ORDER, fmtDate } from '../constants';
import { NotConnected } from '../components/Notice';

export default function Admin() {
  const { isAdmin, loading } = useAuth();
  if (!isConfigured) return <div className="container section"><NotConnected /></div>;
  if (loading) return <div className="container section"><p>Loading…</p></div>;
  if (!isAdmin)
    return (
      <div className="container section card center">
        <h2>Admin only</h2>
        <p className="muted">This page is for the MyLocalNet team.</p>
      </div>
    );
  return <AdminDashboard />;
}

function AdminDashboard() {
  const [stats, setStats] = useState({});
  const [providers, setProviders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setError('');
    const count = (table) => supabase.from(table).select('*', { count: 'exact', head: true });
    const [pCount, homeowners, requests, quotes, pending, paid, list] = await Promise.all([
      count('providers'),
      supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'homeowner'),
      count('job_requests'),
      count('quotes'),
      supabase.from('providers').select('*', { count: 'exact', head: true }).eq('verification_status', 'submitted'),
      supabase.from('providers').select('*', { count: 'exact', head: true }).in('tier', ['standard', 'pro_ai']),
      supabase
        .from('providers')
        .select('*, profiles(full_name, phone, whatsapp)')
        .order('created_at', { ascending: false }),
    ]);
    const firstError = pCount.error || list.error || pending.error;
    if (firstError) setError(firstError.message);
    setStats({
      providers: pCount.count ?? 0,
      homeowners: homeowners.count ?? 0,
      requests: requests.count ?? 0,
      quotes: quotes.count ?? 0,
      pending: pending.count ?? 0,
      paid: paid.count ?? 0,
    });
    setProviders(list.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <div className="container section"><p>Loading the admin dashboard…</p></div>;

  const shown = providers.filter((p) => {
    if (filter === 'pending') return p.verification_status === 'submitted';
    if (filter === 'suspended') return p.tier_status === 'suspended';
    return true;
  });

  return (
    <div className="container section">
      <h1>Admin dashboard</h1>
      <p className="muted">Manage provider packages, verification and listing status.</p>
      {error && <p className="error">{error}</p>}

      <div className="stats">
        <Stat label="Providers" value={stats.providers} />
        <Stat label="Standard or Pro+AI" value={stats.paid} />
        <Stat label="Verification to review" value={stats.pending} />
        <Stat label="Homeowners" value={stats.homeowners} />
        <Stat label="Job requests" value={stats.requests} />
        <Stat label="Quotes sent" value={stats.quotes} />
      </div>

      <section className="section">
        <div className="between wrap">
          <h2>Providers</h2>
          <div className="row">
            {[
              ['all', 'All'],
              ['pending', 'Verification to review'],
              ['suspended', 'Switched off'],
            ].map(([key, label]) => (
              <button key={key} className={`btn small ${filter === key ? '' : 'ghost'}`} onClick={() => setFilter(key)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="muted">No providers in this view.</p>
        ) : (
          <div className="stack">
            {shown.map((p) => (
              <ProviderRow key={p.user_id} p={p} onChanged={load} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="card stat">
      <span className="stat-n">{value}</span>
      <span className="muted small">{label}</span>
    </div>
  );
}

function ProviderRow({ p, onChanged }) {
  const [tier, setTier] = useState(p.tier);
  const [status, setStatus] = useState(p.tier_status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dirty = tier !== p.tier || status !== p.tier_status;

  async function update(values) {
    setBusy(true);
    setError('');
    const { error } = await supabase.from('providers').update(values).eq('user_id', p.user_id);
    setBusy(false);
    if (error) setError(error.message);
    else onChanged();
  }

  async function openDocument() {
    if (!p.verification_doc_path) return;
    const { data, error } = await supabase.storage.from('mln-verification').createSignedUrl(p.verification_doc_path, 300);
    if (error) setError(error.message);
    else window.open(data.signedUrl, '_blank', 'noopener');
  }

  return (
    <article className="card admin-row">
      <div className="between wrap">
        <div>
          <h3>{p.business_name || 'Unnamed provider'}</h3>
          <p className="muted small">
            {p.category} · {p.profiles?.full_name || 'No name'} · {p.phone || 'no phone'} · joined {fmtDate(p.created_at)}
          </p>
        </div>
        <div className="row">
          {p.verification_status === 'verified' && <span className="badge verified">✓ Verified</span>}
          {p.verification_status === 'submitted' && <span className="badge open">Verification to review</span>}
          {p.tier_status === 'suspended' && <span className="badge cancelled">Switched off</span>}
        </div>
      </div>

      <div className="grid-2">
        <label>
          Package
          <select value={tier} onChange={(e) => setTier(e.target.value)}>
            {TIER_ORDER.map((k) => (
              <option key={k} value={k}>
                {TIERS[k].name} · R{TIERS[k].price}/month
              </option>
            ))}
          </select>
        </label>
        <label>
          Listing
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="active">Active</option>
            <option value="suspended">Switched off</option>
          </select>
        </label>
      </div>

      <div className="row">
        <button className="btn small" disabled={!dirty || busy} onClick={() => update({ tier, tier_status: status })}>
          Save package
        </button>
        {p.verification_status === 'submitted' && (
          <>
            <button
              className="btn small wa"
              disabled={busy}
              onClick={() => update({ verification_status: 'verified', verified_at: new Date().toISOString() })}
            >
              Approve verification
            </button>
            <button
              className="btn small ghost"
              disabled={busy}
              onClick={() => update({ verification_status: 'rejected', verified_at: null })}
            >
              Reject
            </button>
          </>
        )}
        {p.verification_doc_path && (
          <button className="btn small ghost" onClick={openDocument}>View ID document</button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
    </article>
  );
}
