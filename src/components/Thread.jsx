import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { useAuth } from '../context/AuthContext';

// Messages between a homeowner and one provider about one job.
// The database only lets the two people on that job read or send them.
export default function Thread({ jobId, providerId, title }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('mln_messages')
      .select('id, sender_id, body, created_at')
      .eq('job_request_id', jobId)
      .eq('provider_id', providerId)
      .order('created_at', { ascending: true });
    if (error) setError(error.message);
    else setItems(data || []);
  }, [jobId, providerId]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [load]);

  async function send(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setError('');
    const { error } = await supabase.from('mln_messages').insert({
      job_request_id: jobId,
      provider_id: providerId,
      sender_id: user.id,
      body,
    });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    setText('');
    load();
  }

  return (
    <div className="thread">
      <h4>{title}</h4>
      <p className="muted small">Only you and this provider can see these messages.</p>
      <div className="thread-list">
        {items.length === 0 && <p className="muted small">No messages yet. Say hello to start.</p>}
        {items.map((m) => (
          <div key={m.id} className={`bubble ${m.sender_id === user.id ? 'me' : ''}`}>
            <p>{m.body}</p>
            <span className="muted small">{new Date(m.created_at).toLocaleString('en-ZA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        ))}
      </div>
      <form className="thread-form" onSubmit={send}>
        <input
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a message"
          aria-label="Message"
        />
        <button className="btn small" disabled={busy || !text.trim()}>
          {busy ? 'Sending…' : 'Send'}
        </button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
