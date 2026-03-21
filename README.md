# Where Is Everyone

4 slides. Your voice. Download. Post. Break the silence.

## Deploy

### 1. Supabase

1. Go to your Supabase project dashboard
2. Open SQL Editor
3. Paste and run the contents of `supabase-migration.sql`
4. Go to Settings → API and copy your Project URL and anon key

### 2. Vercel

1. Push this repo to GitHub
2. Go to vercel.com → New Project → Import the repo
3. Add environment variables:
   - `VITE_SUPABASE_URL` = your Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase anon key
4. Deploy

### 3. Domain

1. In Vercel → Project → Settings → Domains → Add `whereiseveryone.org`
2. In Porkbun → Domain → DNS → set:
   - A record: `@` → `76.76.21.21`
   - CNAME: `www` → `cname.vercel-dns.com`
3. Wait for propagation (usually 5 min)

## Local dev

```
npm install
cp .env.example .env.local  # fill in Supabase credentials
npm run dev
```
