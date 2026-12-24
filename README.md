# MyLocalNet

MyLocalNet is a Tzaneen-focused marketplace for homeowners and local service providers.

## Run locally

```bash
npm install
npm run dev
```

## Supabase

1. Create a Supabase project.
2. Run every SQL file in `supabase/migrations/` in numeric order in the Supabase SQL editor.
3. Copy `.env.example` to `.env.local`.
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. Restart the development server.

The migrations include accounts, provider listings, job requests, quotes, reviews, Stage 2 package controls,
verification storage, listing photos, messages, and atomic quote acceptance/completion actions.
