import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase, isConfigured } from '../supabase';
import { CATEGORIES, AREAS, tierOf } from '../constants';
import { NotConnected } from '../components/Notice';

export default function Providers() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const area = params.get('area') || '';

  const [providers, setProviders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    let q = supabase.from('providers').select('*').eq('is_public', true).order('business_name');
    if (category) q = q.eq('category', category);
    if (area) q = q.contains('service_areas', [area]);
    Promise.all([
      q,
      supabase.from('reviews').select('provider_id, rating').eq('is_published', true),
    ]).then(([p, r]) => {
      if (p.error) setError(p.error.message);
      // Higher packages appear first: Pro+AI, then Standard, then Basic
      const sorted = [...(p.data || [])].sort(
        (a, b) => tierOf(a.tier).rank - tierOf(b.tier).rank || (a.business_name || '').localeCompare(b.business_name || '')
      );
      setProviders(sorted);
      setReviews(r.data || []);
      setLoading(false);
    });
  }, [category, area]);

  const ratings = useMemo(() => {
    const map = {};
    reviews.forEach((r) => {
      const entry = map[r.provider_id] || { sum: 0, count: 0 };
      entry.sum += r.rating;
      entry.count += 1;
      map[r.provider_id] = entry;
    });
    Object.values(map).forEach((e) => (e.avg = e.sum / e.count));
    return map;
  }, [reviews]);

  function update(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }

  return (
    <div className="container section">
      <h1>Service providers in Tzaneen</h1>

      <div className="filters card">
        <label>
          Category
          <select value={category} onChange={(e) => update('category', e.target.value)}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Area
          <select value={area} onChange={(e) => update('area', e.target.value)}>
            <option value="">All areas</option>
            {AREAS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
      </div>

      {!isConfigured && <NotConnected />}
      {error && <p className="error">{error}</p>}

      {loading ? (
        <p>Loading providers…</p>
      ) : providers.length === 0 ? (
        <div className="card center">
          <h3>No providers match yet</h3>
          <p className="muted">
            Try another category or area, or{' '}
            <Link to="/request">post a job request</Link> and let providers come to you.
          </p>
        </div>
      ) : (
        <div className="grid">
          {providers.map((p) => {
            const r = ratings[p.user_id];
            const tier = tierOf(p.tier);
            return (
              <Link key={p.user_id} className="card provider" to={`/providers/${p.user_id}`}>
                <div className="row">
                  <span className="tag">{p.category}</span>
                  {p.verification_status === 'verified' && <span className="badge verified">✓ Verified</span>}
                  {tier.rank === 1 && <span className="badge featured">Top placement</span>}
                  {tier.rank === 2 && <span className="badge featured">Featured</span>}
                </div>
                <h3>{p.business_name || 'Unnamed provider'}</h3>
                <p className="muted">{p.service_areas?.length ? p.service_areas.join(', ') : 'Areas not set yet'}</p>
                <p className="rating">
                  {r
                    ? `★ ${r.avg.toFixed(1)} · ${r.count} review${r.count === 1 ? '' : 's'}`
                    : 'No reviews yet'}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
