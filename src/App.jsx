import { Routes, Route, Link, NavLink } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Home from './pages/Home';
import Providers from './pages/Providers';
import ProviderProfile from './pages/ProviderProfile';
import SignIn from './pages/SignIn';
import SignUp from './pages/SignUp';
import RequestJob from './pages/RequestJob';
import MyRequests from './pages/MyRequests';
import ProviderDashboard from './pages/ProviderDashboard';
import Admin from './pages/Admin';

const LOGO = `${import.meta.env.BASE_URL}attachments/mylocalnet-logo.svg`;

export default function App() {
  const { user, profile, isAdmin, signOut } = useAuth();

  return (
    <div className="app">
      <header className="topbar">
        <div className="container bar">
          <Link to="/" className="brand" aria-label="MyLocalNet home">
            <img src={LOGO} alt="MyLocalNet, connecting people, creating opportunities" />
          </Link>
          <nav className="nav">
            <NavLink to="/providers">Find a provider</NavLink>
            {user && profile?.role === 'homeowner' && <NavLink to="/my-requests">My requests</NavLink>}
            {user && profile?.role === 'provider' && <NavLink to="/dashboard">Provider dashboard</NavLink>}
            {isAdmin && <NavLink to="/admin">Admin</NavLink>}
            {!user && <NavLink to="/join/provider">Offer services</NavLink>}
            {!user && <NavLink to="/sign-in">Sign in</NavLink>}
            {user && (
              <button className="link-btn" onClick={signOut}>
                Sign out
              </button>
            )}
            <Link className="btn small" to="/request">
              Request a job
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/providers" element={<Providers />} />
          <Route path="/providers/:id" element={<ProviderProfile />} />
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/join/homeowner" element={<SignUp role="homeowner" />} />
          <Route path="/join/provider" element={<SignUp role="provider" />} />
          <Route path="/request" element={<RequestJob />} />
          <Route path="/my-requests" element={<MyRequests />} />
          <Route path="/dashboard" element={<ProviderDashboard />} />
          <Route path="/admin" element={<Admin />} />
          <Route
            path="*"
            element={
              <div className="container card center">
                <h2>Page not found</h2>
                <Link to="/">Back to the homepage</Link>
              </div>
            }
          />
        </Routes>
      </main>

      <footer className="footer">
        <div className="container">
          <p>
            <strong>MyLocalNet</strong> · Tzaneen · Limpopo · South Africa
          </p>
          <p className="muted">
            Payment for work is agreed and settled directly between the homeowner and the provider.
          </p>
        </div>
      </footer>
    </div>
  );
}
