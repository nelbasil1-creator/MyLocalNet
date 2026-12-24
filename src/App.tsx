import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft, ArrowRight, Check, ChevronDown, Clock3,
  MapPin, Menu, Phone, Search, ShieldCheck, Star, User, X,
} from 'lucide-react'
import './App.css'
import { supabase } from './supabase'

type Provider = {
  id: number
  name: string
  category: string
  areas: string[]
  rating: number
  reviews: number
  phone: string
  description: string
  color: string
  initials: string
}

type JobRequest = {
  id: number
  title: string
  category: string
  area: string
  description: string
  urgency: string
  customer: string
  status: 'open' | 'quoted' | 'accepted' | 'completed'
  quotes: Quote[]
}

type Quote = {
  id: number
  providerId: number
  providerName: string
  amount: number
  note: string
  status: 'sent' | 'accepted'
}

const providers: Provider[] = [
  { id: 1, name: 'Mthethwa Plumbing', category: 'Plumbing', areas: ['Tzaneen', 'Aqua Park', 'Lenyenye'], rating: 4.9, reviews: 38, phone: '27831234567', description: 'Repairs, geysers and emergency plumbing for homes and small businesses.', color: '#16483d', initials: 'MP' },
  { id: 2, name: 'Tzaneen Power Works', category: 'Electrical', areas: ['Tzaneen', 'Haenertsburg', 'Nkowankowa'], rating: 4.8, reviews: 24, phone: '27839876543', description: 'Qualified electrical repairs, COC inspections and installations.', color: '#c96b32', initials: 'TP' },
  { id: 3, name: 'BrightSpark Electric', category: 'Electrical', areas: ['Tzaneen', 'Politsi', 'Mokgolobotho'], rating: 4.7, reviews: 19, phone: '27835551212', description: 'Friendly, reliable electrical help for homes across Tzaneen.', color: '#315d55', initials: 'BE' },
]

const initialJobs: JobRequest[] = [
  { id: 101, title: 'Fix leaking kitchen tap', category: 'Plumbing', area: 'Aqua Park', description: 'Kitchen tap has been dripping constantly. Need a replacement washer or fitting.', urgency: 'This week', customer: 'Naledi M.', status: 'open', quotes: [] },
  { id: 102, title: 'Check faulty plug and light', category: 'Electrical', area: 'Tzaneen', description: 'A plug socket stopped working and the kitchen light flickers.', urgency: 'Today', customer: 'Naledi M.', status: 'open', quotes: [] },
]

function readStored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

function App() {
  const [page, setPage] = useState<'home' | 'providers' | 'customer' | 'provider'>('home')
  const [category, setCategory] = useState('')
  const [area, setArea] = useState('')
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [modal, setModal] = useState<'request' | 'signin' | 'signup' | null>(null)
  const [role, setRole] = useState<'homeowner' | 'provider'>('homeowner')
  const [jobs, setJobs] = useState<JobRequest[]>(() => readStored('tshwane_jobs', initialJobs))

  useEffect(() => {
    localStorage.setItem('tshwane_jobs', JSON.stringify(jobs))
  }, [jobs])

  useEffect(() => {
    if (!supabase) return

    supabase
      .from('job_requests')
      .select('payload')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data?.length) setJobs(data.map((row) => row.payload as JobRequest))
      })
  }, [])

  useEffect(() => {
    const db = supabase
    if (!db) return
    jobs.forEach((job) => {
      db
        .from('job_requests')
        .upsert({ id: job.id, payload: job, updated_at: new Date().toISOString() })
        .then(() => undefined)
    })
  }, [jobs])

  const filteredProviders = useMemo(() => providers.filter((provider) => {
    const matchesCategory = !category || provider.category === category
    const matchesArea = !area || provider.areas.some((item) => item.toLowerCase().includes(area.toLowerCase()))
    return matchesCategory && matchesArea
  }), [category, area])

  const openRequest = () => setModal('request')

  const [requestForm, setRequestForm] = useState({ title: '', category: 'Plumbing', area: 'Tzaneen', description: '', urgency: 'This week' })

  const saveRequest = (event: React.FormEvent) => {
    event.preventDefault()
    const newJob: JobRequest = {
      id: Date.now(),
      title: requestForm.title,
      category: requestForm.category,
      area: requestForm.area,
      description: requestForm.description,
      urgency: requestForm.urgency,
      customer: 'You',
      status: 'open',
      quotes: [],
    }
    setJobs((current) => [newJob, ...current])
    setModal(null)
    setPage('customer')
  }

  const sendQuote = (jobId: number) => {
    setJobs((current) => current.map((job) => job.id !== jobId ? job : {
      ...job,
      status: 'quoted',
      quotes: [...job.quotes, { id: Date.now(), providerId: 2, providerName: 'Tzaneen Power Works', amount: 850, note: 'Includes inspection and standard fittings. Parts may vary.', status: 'sent' }],
    }))
  }

  const acceptQuote = (jobId: number, quoteId: number) => {
    setJobs((current) => current.map((job) => job.id !== jobId ? job : {
      ...job,
      status: 'accepted',
      quotes: job.quotes.map((quote) => quote.id === quoteId ? { ...quote, status: 'accepted' } : quote),
    }))
  }

  const completeJob = (jobId: number) => {
    setJobs((current) => current.map((job) => job.id === jobId ? { ...job, status: 'completed' } : job))
  }

  return (
    <div className="app">
      <header className="header">
        <button className="brand" onClick={() => setPage('home')} aria-label="Go to homepage">
          <span className="brand-mark"><span /></span>
          <span><strong>Local<span>Link</span></strong><small>Tzaneen</small></span>
        </button>
        <nav className={menuOpen ? 'nav open' : 'nav'}>
          <button onClick={() => setPage('providers')}>Find a provider</button>
          <button onClick={() => setPage('provider')}>For providers</button>
          <button onClick={() => setPage('customer')}>My requests</button>
        </nav>
        <div className="header-actions">
          <button className="icon-btn" onClick={() => setModal('signin')} aria-label="Sign in"><User size={19} /></button>
          <button className="signin" onClick={() => setModal('signin')}>Sign in</button>
          <button className="header-request" onClick={openRequest}>Post a job</button>
          <button className="menu-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu"><Menu size={22} /></button>
        </div>
      </header>

      {page === 'home' && (
        <main>
          <section className="hero">
            <div className="hero-inner">
              <div className="hero-copy">
                <div className="eyebrow"><span><Check size={14} /></span> Local help, right when you need it</div>
                <h1>Find trusted help<br />for your home.</h1>
                <p>Connect with reliable plumbers and electricians in Tzaneen.</p>
                <div className="search-panel">
                  <label>
                    <span>What do you need?</span>
                    <div className="select-wrap">
                      <Search size={18} />
                      <select value={category} onChange={(e) => setCategory(e.target.value)}>
                        <option value="">Choose a service</option>
                        <option>Plumbing</option>
                        <option>Electrical</option>
                      </select>
                      <ChevronDown size={16} />
                    </div>
                  </label>
                  <label>
                    <span>Where?</span>
                    <div className="select-wrap">
                      <MapPin size={18} />
                      <select value={area} onChange={(e) => setArea(e.target.value)}>
                        <option value="">Tzaneen area</option>
                        <option>Tzaneen</option>
                        <option>Aqua Park</option>
                        <option>Lenyenye</option>
                        <option>Haenertsburg</option>
                      </select>
                      <ChevronDown size={16} />
                    </div>
                  </label>
                  <button onClick={() => setPage('providers')}>Search <ArrowRight size={18} /></button>
                </div>
              </div>
              <div className="hero-visual" aria-label="Local tradesperson at work">
                <div className="visual-image">
                  <div className="person">
                    <div className="person-head"><span /></div>
                    <div className="person-body" />
                    <div className="person-arm" />
                    <div className="tool"><span /></div>
                  </div>
                </div>
                <div className="floating-card"><span className="avatar">TM</span><div><strong>Tzaneen teams</strong><small><span />Ready to help</small></div></div>
              </div>
            </div>
          </section>

          <section className="categories">
            <div className="section-heading">
              <div><small>POPULAR SERVICES</small><h2>What can we help with?</h2></div>
              <button onClick={() => setPage('providers')}>View all <ArrowRight size={16} /></button>
            </div>
            <div className="category-grid">
              {[
                ['Plumbing', 'Pipes, taps & leaks'],
                ['Electrical', 'Lights, plugs & wiring'],
                ['Painting', 'Inside & outside'],
                ['Gardening', 'Cleaning & maintenance'],
              ].map(([name, caption], index) => (
                <button key={name} className="category-card" onClick={() => { setCategory(name === 'Painting' || name === 'Gardening' ? '' : name); setPage('providers') }}>
                  <span className={`category-icon cat-${index}`}>
                    {index === 0 ? '◷' : index === 1 ? 'ϟ' : index === 2 ? '◆' : '♧'}
                  </span>
                  <strong>{name}</strong>
                  <small>{caption}</small>
                  <ArrowRight size={16} />
                </button>
              ))}
            </div>
          </section>

          <section className="how">
            <div className="section-heading"><div><small>HOW IT WORKS</small><h2>Get help in three simple steps</h2></div></div>
            <div className="steps">
              <div><span>1</span><strong>Tell us what you need</strong><p>Post your job and describe the problem.</p></div>
              <ArrowRight className="step-arrow" size={22} />
              <div><span>2</span><strong>Compare local quotes</strong><p>Choose the provider that suits you best.</p></div>
              <ArrowRight className="step-arrow" size={22} />
              <div><span>3</span><strong>Get it sorted</strong><p>Pay the provider directly and leave a review.</p></div>
            </div>
          </section>
        </main>
      )}

      {page === 'providers' && (
        <main className="directory">
          <button className="back" onClick={() => setPage('home')}><ArrowLeft size={17} /> Back</button>
          <div className="directory-head">
            <div><small>LOCAL PROFESSIONALS</small><h1>{category ? `${category} in Tzaneen` : 'Find a local provider'}</h1></div>
            <div className="mini-search">
              <select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All services</option><option>Plumbing</option><option>Electrical</option></select>
              <select value={area} onChange={(e) => setArea(e.target.value)}><option value="">All areas</option><option>Tzaneen</option><option>Aqua Park</option><option>Lenyenye</option></select>
            </div>
          </div>
          <div className="provider-list">
            {filteredProviders.map((provider) => (
              <article className="provider-card" key={provider.id}>
                <div className="provider-avatar" style={{ background: provider.color }}>{provider.initials}</div>
                <div className="provider-info">
                  <div className="provider-title"><h2>{provider.name}</h2><span><ShieldCheck size={16} /> Local provider</span></div>
                  <div className="rating"><Star size={15} fill="currentColor" /> <strong>{provider.rating}</strong><span>({provider.reviews} reviews)</span></div>
                  <p>{provider.description}</p>
                  <div className="areas"><MapPin size={14} /> {provider.areas.join(' · ')}</div>
                </div>
                <div className="provider-actions">
                  <button className="outline" onClick={() => setSelectedProvider(provider)}>View profile</button>
                  <a className="whatsapp" href={`https://wa.me/${provider.phone}`} target="_blank" rel="noreferrer">WhatsApp</a>
                  <a className="phone" href={`tel:+${provider.phone}`}><Phone size={16} /> Call</a>
                </div>
              </article>
            ))}
          </div>
          {filteredProviders.length === 0 && <div className="empty"><Search size={30} /><h2>No providers found</h2><p>Try another service or area.</p></div>}
        </main>
      )}

      {page === 'customer' && (
        <Dashboard type="customer" jobs={jobs} openRequest={openRequest} acceptQuote={acceptQuote} completeJob={completeJob} />
      )}
      {page === 'provider' && (
        <Dashboard type="provider" jobs={jobs} openRequest={openRequest} sendQuote={sendQuote} />
      )}

      {selectedProvider && (
        <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setSelectedProvider(null)}>
          <aside className="profile">
            <button className="close" onClick={() => setSelectedProvider(null)}><X size={20} /></button>
            <div className="profile-head"><div className="provider-avatar large" style={{ background: selectedProvider.color }}>{selectedProvider.initials}</div><div><small>{selectedProvider.category}</small><h2>{selectedProvider.name}</h2><div className="rating"><Star size={15} fill="currentColor" /><strong>{selectedProvider.rating}</strong><span>{selectedProvider.reviews} reviews</span></div></div></div>
            <h3>About</h3><p>{selectedProvider.description}</p>
            <h3>Service areas</h3><div className="chips">{selectedProvider.areas.map((area) => <span key={area}>{area}</span>)}</div>
            <h3>Services</h3><div className="chips"><span>{selectedProvider.category} repairs</span><span>Emergency callouts</span><span>Home visits</span></div>
            <div className="profile-actions"><a className="whatsapp" href={`https://wa.me/${selectedProvider.phone}`} target="_blank" rel="noreferrer">WhatsApp provider</a><a className="phone" href={`tel:+${selectedProvider.phone}`}><Phone size={16} /> Call provider</a></div>
          </aside>
        </div>
      )}

      {modal && (
        <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
          <div className="modal">
            <button className="close" onClick={() => setModal(null)}><X size={20} /></button>
            {modal === 'request' ? (
              <>
                <small>NEW JOB REQUEST</small><h2>What do you need help with?</h2>
                <form onSubmit={saveRequest}>
                  <label>Job title<input required value={requestForm.title} onChange={(e) => setRequestForm({ ...requestForm, title: e.target.value })} placeholder="e.g. Fix leaking kitchen tap" /></label>
                  <div className="form-row"><label>Service<select value={requestForm.category} onChange={(e) => setRequestForm({ ...requestForm, category: e.target.value })}><option>Plumbing</option><option>Electrical</option></select></label><label>Area<select value={requestForm.area} onChange={(e) => setRequestForm({ ...requestForm, area: e.target.value })}><option>Tzaneen</option><option>Aqua Park</option><option>Lenyenye</option><option>Haenertsburg</option></select></label></div>
                  <label>Describe the problem<textarea required value={requestForm.description} onChange={(e) => setRequestForm({ ...requestForm, description: e.target.value })} placeholder="Include any useful details..." /></label>
                  <label>When do you need it?<select value={requestForm.urgency} onChange={(e) => setRequestForm({ ...requestForm, urgency: e.target.value })}><option>Today</option><option>This week</option><option>Next week</option></select></label>
                  <button className="submit" type="submit">Post job request <ArrowRight size={17} /></button>
                </form>
              </>
            ) : (
              <>
                <small>{modal === 'signup' ? 'CREATE ACCOUNT' : 'WELCOME BACK'}</small><h2>{modal === 'signup' ? 'Join LocalLink' : 'Sign in to LocalLink'}</h2>
                <div className="role-tabs"><button className={role === 'homeowner' ? 'active' : ''} onClick={() => setRole('homeowner')}>Homeowner</button><button className={role === 'provider' ? 'active' : ''} onClick={() => setRole('provider')}>Provider</button></div>
                <form onSubmit={(e) => { e.preventDefault(); setModal(null); setPage(role === 'provider' ? 'provider' : 'customer') }}>
                  {modal === 'signup' && <label>Full name<input required placeholder="Your name" /></label>}
                  <label>Email address<input required type="email" placeholder="you@example.com" /></label>
                  <label>Password<input required type="password" placeholder="At least 8 characters" /></label>
                  <button className="submit" type="submit">{modal === 'signup' ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></button>
                </form>
                <p className="switch">{modal === 'signup' ? 'Already have an account?' : 'New to LocalLink?' } <button onClick={() => setModal(modal === 'signup' ? 'signin' : 'signup')}>{modal === 'signup' ? 'Sign in' : 'Create account'}</button></p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Dashboard({ type, jobs, openRequest, acceptQuote, completeJob, sendQuote }: {
  type: 'customer' | 'provider'
  jobs: JobRequest[]
  openRequest: () => void
  acceptQuote?: (jobId: number, quoteId: number) => void
  completeJob?: (jobId: number) => void
  sendQuote?: (jobId: number) => void
}) {
  const [tab, setTab] = useState('Requests')
  const visibleJobs = type === 'provider' ? jobs : jobs
  return (
    <main className="dashboard">
      <aside className="side">
        <div className="side-profile"><span>{type === 'provider' ? 'TP' : 'NM'}</span><div><strong>{type === 'provider' ? 'Tzaneen Power Works' : 'Naledi M.'}</strong><small>{type === 'provider' ? 'Provider account' : 'Homeowner account'}</small></div></div>
        <nav><button className={tab === 'Requests' ? 'active' : ''} onClick={() => setTab('Requests')}>Jobs & requests</button>{type === 'provider' && <button onClick={() => setTab('Profile')}>Business profile</button>}<button onClick={() => setTab('Reviews')}>Reviews</button></nav>
      </aside>
      <section className="dashboard-main">
        <div className="dashboard-head"><div><small>{type === 'provider' ? 'PROVIDER DASHBOARD' : 'MY ACCOUNT'}</small><h1>{tab === 'Requests' ? (type === 'provider' ? 'Incoming requests' : 'My job requests') : tab}</h1></div>{type === 'customer' && <button className="submit small" onClick={openRequest}>Post a job</button>}</div>
        {tab === 'Requests' ? (
          <div className="job-list">
            {visibleJobs.map((job) => (
              <article className="job-card" key={job.id}>
                <div className="job-top"><div><span className={`status ${job.status}`}>{job.status}</span><h2>{job.title}</h2></div><small><Clock3 size={14} /> {job.urgency}</small></div>
                <div className="job-meta"><span>{job.category}</span><span><MapPin size={13} /> {job.area}</span></div>
                <p>{job.description}</p>
                {type === 'provider' && job.status === 'open' && <button className="submit small" onClick={() => sendQuote?.(job.id)}>Send quotation</button>}
                {type === 'provider' && job.status !== 'open' && <div className="quote-summary">Quote sent: <strong>R850</strong></div>}
                {type === 'customer' && job.quotes.length > 0 && (
                  <div className="quotes">
                    {job.quotes.map((quote) => <div className="quote" key={quote.id}><div><strong>{quote.providerName}</strong><small>{quote.note}</small></div><div><b>R{quote.amount}</b>{quote.status === 'sent' ? <button onClick={() => acceptQuote?.(job.id, quote.id)}>Accept quote</button> : <span className="accepted"><Check size={14} /> Accepted</span>}</div></div>)}
                  </div>
                )}
                {type === 'customer' && job.status === 'accepted' && <div className="accepted-box"><Check size={16} /> Quote accepted. Arrange payment directly with the provider.</div>}
                {type === 'customer' && job.status === 'accepted' && <button className="outline complete" onClick={() => completeJob?.(job.id)}>Mark job completed</button>}
                {type === 'customer' && job.status === 'completed' && <div className="review-box"><strong>How was the job?</strong><div>{[1,2,3,4,5].map((n) => <button key={n}><Star size={18} /></button>)}</div></div>}
              </article>
            ))}
          </div>
        ) : <div className="empty"><ShieldCheck size={32} /><h2>{tab}</h2><p>This section is ready for Stage 1 account details.</p></div>}
      </section>
    </main>
  )
}

export default App
