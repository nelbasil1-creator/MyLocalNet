import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase, isConfigured } from '../supabase';
import { TIERS, tierOf, waLink, telLink, avg, fmtDate, stars } from '../constants';
import { askAbby } from '../lib/abby';
import { NotConnected } from '../components/Notice';

const PHOTO_BUCKET = 'mln-listing-photos';
const photoUrl = (path) => supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;

export default function ProviderProfile() {
  const { id } = useParams();
  const [p, setP] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [catalogue, setCatalogue] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      supabase.from('providers').select('*').eq('user_id', id).eq('is_public', true).maybeSingle(),
      supabase
        .from('reviews')
        .select('id, rating, comment, created_at')
        .eq('provider_id', id)
        .eq('is_published', true)
        .order('created_at', { ascending: false }),
      supabase.from('mln_listing_photos').select('id, storage_path').eq('provider_id', id).order('created_at'),
    ]).then(async ([a, b, c]) => {
      setP(a.data);
      setReviews(b.data || []);
      setPhotos(c.data || []);
      if (a.data) {
        // Record a profile view for the provider's stats. Failures are not shown to the visitor.
        supabase.from('mln_provider_events').insert({ provider_id: id, kind: 'profile_view' });
        if (tierOf(a.data.tier).catalogue) {
          const { data } = await supabase.from('mln_catalogue_items').select('*').eq('provider_id', id).order('name');
          setCatalogue(data || []);
        }
      }
      setLoading(false);
    });
  }, [id]);

  if (!isConfigured) return <div className="container section"><NotConnected /></div>;
  if (loading) return <div className="container section"><p>Loading…</p></div>;
  if (!p)
    return (
      <div className="container section card center">
        <h2>Provider not found</h2>
        <p className="muted">This listing may be paused or no longer available.</p>
        <Link to="/providers">Back to providers</Link>
      </div>
    );

  const tier = tierOf(p.tier);
  const rating = avg(reviews.map((r) => r.rating));
  const enquire = (kind) => {
    supabase.from('mln_provider_events').insert({ provider_id: id, kind });
  };

  return (
    <div className="container section">
      <Link to="/providers" className="back">← All providers</Link>
      <div className="profile card">
        <div className="row">
          <span className="tag">{p.category}</span>
          {p.verification_status === 'verified' && <span className="badge verified">✓ Verified</span>}
          {tier.rank === 1 && <span className="badge featured">Top placement</span>}
          {tier.rank === 2 && <span className="badge featured">Featured</span>}
        </div>
        <h1>{p.business_name || 'Unnamed provider'}</h1>
        <p className="rating">
          {rating ? `★ ${rating.toFixed(1)} from ${reviews.length} review${reviews.length === 1 ? '' : 's'}` : 'No reviews yet'}
        </p>

        {tier.contact ? (
          <div className="contact-buttons">
            {p.whatsapp && (
              <a className="btn wa" href={waLink(p.whatsapp)} target="_blank" rel="noreferrer" onClick={() => enquire('whatsapp_click')}>
                WhatsApp
              </a>
            )}
            {p.phone && (
              <a className="btn" href={telLink(p.phone)} onClick={() => enquire('call_click')}>
                Call {p.phone}
              </a>
            )}
          </div>
        ) : (
          <p className="notice warn">This listing does not show contact details. Use the MyLocalNet job request form to reach providers.</p>
        )}

        {p.bio && <p>{p.bio}</p>}
        {tier.stats && p.years_experience ? <p><b>Experience:</b> {p.years_experience} years</p> : null}

        <h3>Services</h3>
        {p.services?.length ? (
          <div className="chips">
            {p.services.map((s) => (
              <span key={s} className="chip">{s}</span>
            ))}
          </div>
        ) : (
          <p className="muted">No services listed yet.</p>
        )}

        <h3>Service areas</h3>
        {p.service_areas?.length ? (
          <div className="chips">
            {p.service_areas.map((a) => (
              <span key={a} className="chip">{a}</span>
            ))}
          </div>
        ) : (
          <p className="muted">No service areas listed yet.</p>
        )}

        {photos.length > 0 && (
          <>
            <h3>Photos</h3>
            <div className="photos">
              {photos.slice(0, tier.photos).map((ph) => (
                <img key={ph.id} src={photoUrl(ph.storage_path)} alt={`Work by ${p.business_name || 'this provider'}`} loading="lazy" />
              ))}
            </div>
          </>
        )}

        {tier.quotes && (
          <div className="cta-inline">
            <Link className="btn" to={`/request?category=${encodeURIComponent(p.category)}`}>
              Request a quote from {p.business_name || 'this provider'}
            </Link>
          </div>
        )}
      </div>

      {tier.abby && <AbbyChat provider={p} catalogue={catalogue} onEnquire={enquire} />}

      <h2>Reviews</h2>
      {reviews.length === 0 ? (
        <p className="muted">No reviews yet. Reviews come from homeowners after a completed job.</p>
      ) : (
        <div className="stack">
          {reviews.map((r) => (
            <div key={r.id} className="card">
              <p className="stars">{stars(r.rating)}</p>
              {r.comment && <p>{r.comment}</p>}
              <p className="muted small">Verified homeowner · {fmtDate(r.created_at)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const QUICK = [
  'What do you charge?',
  'Are you available this week?',
  'Which areas do you cover?',
  'What services do you offer?',
];

function AbbyChat({ provider, catalogue, onEnquire }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);

  function ask(q) {
    const text = (q ?? question).trim();
    if (!text) return;
    setQuestion(text);
    setAnswer({ question: text, ...askAbby(text, provider, catalogue) });
  }

  return (
    <section className="card abby stack">
      <div>
        <span className="tag">Abby</span>
        <h2>Ask Abby</h2>
        <p className="muted small">
          Abby is {provider.business_name || 'this provider'}’s assistant. She answers only from the details this provider has entered.
        </p>
      </div>
      <div className="chips">
        {QUICK.map((q) => (
          <button key={q} className="chip chip-btn" onClick={() => ask(q)}>{q}</button>
        ))}
      </div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
      >
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about prices, availability or areas" aria-label="Ask Abby" />
        <button className="btn small">Ask</button>
      </form>
      {answer && (
        <div className="bubble abby-answer">
          <p className="muted small">You asked: {answer.question}</p>
          <p className="pre">{answer.text}</p>
          {answer.contact && (
            <div className="contact-buttons">
              {provider.whatsapp && (
                <a className="btn wa" href={waLink(provider.whatsapp)} target="_blank" rel="noreferrer" onClick={() => onEnquire('whatsapp_click')}>WhatsApp</a>
              )}
              {provider.phone && (
                <a className="btn" href={telLink(provider.phone)} onClick={() => onEnquire('call_click')}>Call</a>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export { TIERS };
