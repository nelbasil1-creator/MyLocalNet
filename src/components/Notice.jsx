export function NotConnected() {
  return (
    <div className="notice warn">
      <strong>The database is not connected yet.</strong>
      <p>
        Accounts, job requests, quotes and reviews are saved in a database, and a web page forgets
        everything when it is closed. Open <b>Settings</b> at the top of the screen, next to Publish,
        choose <b>Database</b> and click <b>Connect Supabase</b>. A free account is all it needs.
      </p>
    </div>
  );
}
