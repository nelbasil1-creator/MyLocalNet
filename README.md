# LocalLink

Stage 1 local marketplace prototype for Tzaneen homeowners and service providers.

## Run locally

```bash
npm install
npm run dev
```

## Supabase persistence

The app uses browser storage when Supabase is not configured. To persist real records:

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL editor.
3. Copy `.env.example` to `.env.local`.
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Restart the development server.

The supplied public demo policies must be replaced with authenticated policies before launch.
