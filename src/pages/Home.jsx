import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CATEGORIES, AREAS } from '../constants';

export default function Home() {
  const navigate = useNavigate();
  const [category, setCategory] = useState('Plumbing');
  const [area, setArea] = useState('');

  function search(e) {
    e.preventDefault();
    const q = new URLSearchParams();
    if (category) q.set('category', category);
    if (area) q.set('area', area);
    navigate(`/providers?${q.toString()}`);
  }

  return (
    <>
      <section className="hero">
        <div className="container">
          <p className="eyebrow">Tzaneen, Limpopo</p>
          <h1>Need a plumber or electrician this week?</h1>
          <p className="lead">
            Find trusted local people, compare their quotes and choose who you want. You pay your
            provider directly.
          </p>
          <form className="search card" onSubmit={search}>
            <label>
              What do you need?
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Where?
              <select value={area} onChange={(e) => setArea(e.target.value)}>
                <option value="">Anywhere in Tzaneen</option>
                {AREAS.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <button className="btn" type="submit">Search providers</button>
          </form>
          <div className="row">
            <Link className="btn ghost-light" to="/request">Post a job request</Link>
          </div>
        </div>
      </section>

      <section className="container section">
        <h2>Popular this week</h2>
        <div className="tiles">
          {['Plumbing', 'Electrical', 'Home Maintenance', 'Cleaning'].map((c) => (
            <Link key={c} className="tile" to={`/providers?category=${encodeURIComponent(c)}`}>
              {c}
            </Link>
          ))}
        </div>
      </section>

      <section className="container section">
        <h2>How it works</h2>
        <div className="steps">
          <div className="card step">
            <span className="num">1</span>
            <h3>Describe the job</h3>
            <p className="muted">Tell us what needs fixing and where in Tzaneen you are.</p>
          </div>
          <div className="card step">
            <span className="num">2</span>
            <h3>Compare quotes</h3>
            <p className="muted">Local providers send you their prices. Pick the one you trust.</p>
          </div>
          <div className="card step">
            <span className="num">3</span>
            <h3>Pay and review</h3>
            <p className="muted">Pay your provider directly, then leave a review to help your neighbours.</p>
          </div>
        </div>
      </section>

      <section className="container section">
        <div className="card cta">
          <div>
            <h3>Are you a plumber, electrician or tradesperson?</h3>
            <p className="muted">Joining is free. Get job requests from homeowners near you and send your quotes.</p>
          </div>
          <Link className="btn" to="/join/provider">Offer your services</Link>
        </div>
      </section>
    </>
  );
}
