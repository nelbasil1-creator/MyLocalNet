import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { useAuth } from '../context/AuthContext';
import { formatZar, fmtDate, waLink, telLink, STATUS_LABELS, stars } from '../constants';
import RoleGate from '../components/RoleGate';
import Thread from '../components/Thread';

export default function MyRequests() {
  return (
    <RoleGate role="homeowner">
      <Requests />
    </RoleGate>
  );
}

function Requests() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('job_requests')
      .select('*, quotes(*, providers(business_name, category, phone, whatsapp)), reviews(id, rating)')
      .eq('homeowner_id', user.id)
      .order('created_at', { ascending: false });
    if (error) setError(error.message);
    setRows(data || []);
    setLoading(false);
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function acceptQuote(req, quote) {
    setError('');
    const { error } = await supabase.rpc('accept_job_quote', {
      p_job_id: req.id,
      p_quote_id: quote.id,
    });
    if (error) return setError(error.message);
    load();
  }

  async function setRequestStatus(req, status) {
    setError('');
    const { error } =
      status === 'completed'
        ? await supabase.rpc('mark_job_completed', { p_job_id: req.id })
        : status === 'cancelled'
          ? await supabase.rpc('cancel_job_request', { p_job_id: req.id })
          : await supabase.from('job_requests').update({ status }).eq('id', req.id);
    if (error) setError(error.message);
    load();
  }

  if (loading) return <div className="container section"><p>Loading your requests…</p></div>;

  return (
    <div className="container section">
      <div className="between wrap">
        <h1>My requests</h1>
        <Link className="btn small" to="/request">New request</Link>
      </div>
      {error && <p className="error">{error}</p>}

      {rows.length === 0 ? (
        <div className="card center">
          <h3>No requests yet</h3>
          <p className="muted">Post a job and local providers will send you quotes here.</p>
          <Link className="btn" to="/request">Request a job</Link>
        </div>
      ) : (
        <div className="stack">
          {rows.map((req) => {
            const quotes = [...(req.quotes || [])].sort((a, b) => a.amount_zar - b.amount_zar);
            const accepted = quotes.find((q) => q.status === 'accepted');
            const reviewed = (req.reviews || []).length > 0;
            return (
              <article className="card" key={req.id}>
                <div className="between wrap">
                  <h3>{req.category} · {req.area || 'Tzaneen'}</h3>
                  <span className={`badge ${req.status}`}>{STATUS_LABELS[req.status]}</span>
                </div>
                <p className="muted small">Posted {fmtDate(req.created_at)} · {req.timing}</p>
                <p>{req.description}</p>

                {req.status === 'open' && (
                  <>
                    <h4>Quotes ({quotes.length})</h4>
                    {quotes.length === 0 && (
                      <p className="muted">Waiting for local providers to send quotes. Check back soon.</p>
                    )}
                    <div className="stack">
                      {quotes.map((q) => (
                        <div key={q.id} className="quote">
                          <div className="between wrap">
                            <div>
                              <strong>{q.providers?.business_name || 'Provider'}</strong>
                              <p className="muted small">{q.providers?.category}</p>
                            </div>
                            <p className="price">{formatZar(q.amount_zar)}</p>
                          </div>
                          {q.details && <p>{q.details}</p>}
                          {q.availability && <p className="small"><b>Can start:</b> {q.availability}</p>}
                          {q.status === 'sent' ? (
                            <button className="btn" onClick={() => acceptQuote(req, q)}>
                              Accept this quote
                            </button>
                          ) : (
                            <p className="muted small">Not chosen</p>
                          )}
                        </div>
                      ))}
                    </div>
                    <button className="link-btn" onClick={() => setRequestStatus(req, 'cancelled')}>
                      Cancel this request
                    </button>
                  </>
                )}

                {req.status === 'accepted' && accepted && (
                  <div className="notice good">
                    <p>
                      You accepted <strong>{accepted.providers?.business_name}</strong>’s quote of{' '}
                      <strong>{formatZar(accepted.amount_zar)}</strong>. Agree the payment directly with them.
                      MyLocalNet does not take payment.
                    </p>
                    <div className="contact-buttons">
                      {accepted.providers?.whatsapp && (
                        <a className="btn wa" href={waLink(accepted.providers.whatsapp)} target="_blank" rel="noreferrer">WhatsApp</a>
                      )}
                      {accepted.providers?.phone && (
                        <a className="btn" href={telLink(accepted.providers.phone)}>Call</a>
                      )}
                    </div>
                    <Thread
                      jobId={req.id}
                      providerId={accepted.provider_id}
                      title="Message this provider"
                    />
                    <button className="btn ghost" onClick={() => setRequestStatus(req, 'completed')}>
                      Mark job as completed
                    </button>
                  </div>
                )}

                {req.status === 'completed' && accepted && !reviewed && (
                  <ReviewForm req={req} provider={accepted} userId={user.id} onDone={load} />
                )}
                {req.status === 'completed' && reviewed && (
                  <p className="notice good">Thank you. Your review of {accepted?.providers?.business_name} is posted.</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ReviewForm({ req, provider, userId, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    if (!rating) return setError('Please tap a star rating first.');
    setBusy(true);
    setError('');
    const { error } = await supabase.from('reviews').insert({
      job_request_id: req.id,
      provider_id: provider.provider_id,
      homeowner_id: userId,
      rating,
      comment: comment.trim(),
    });
    setBusy(false);
    if (error) setError(error.message);
    else onDone();
  }

  return (
    <form className="stack review" onSubmit={submit}>
      <h4>How did {provider.providers?.business_name} do?</h4>
      <div className="star-row" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            className={`star ${n <= rating ? 'on' : ''}`}
            onClick={() => setRating(n)}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
          >
            ★
          </button>
        ))}
        <span className="muted small">{rating ? stars(rating) : 'Tap a star'}</span>
      </div>
      <label>
        Your comment (optional)
        <textarea rows="3" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Was the job done well and on time?" />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Posting…' : 'Post review'}</button>
    </form>
  );
}
