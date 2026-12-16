# Doodle guestbook

A guestbook that looks like a wedding guestbook (방명록). Visitors open the book, draw a doodle on the signing page, write their name and a short message, and the doodle gets a random creature name. The entry is pasted onto the facing page, four to a page, and visitors can flip back through earlier pages.

- `public/index.html` is the whole front end (no build step). Creature names come from a list of 50 in it (`NAMES`); unused names are picked first, then they repeat.
- `api/creatures.js` lists and saves pinned creatures in Supabase.
- `supabase/schema.sql` creates the table.

## Setup

### 1. Supabase
1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste `supabase/schema.sql`, and run it.
3. In **Project Settings → API Keys**, copy the **Project URL** and a **secret key** (`sb_secret_…`). Older projects can use the legacy **service_role** key instead.

### 2. Vercel
1. Import this repo at [vercel.com/new](https://vercel.com/new). No framework or build command is needed.
2. Add these environment variables (see `.env.example`):
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
3. Deploy.

## Run locally
Needs Node 18 or newer. No accounts or installs required.
```bash
npm run dev
```
Then open http://localhost:3000.

- Signatures are saved to `local-data.json` in this folder.
- To use your real Supabase table instead, copy `.env.example` to `.env.local` and fill in the Supabase values.

## Moderation
To take a creature off the board, open the `creatures` table in Supabase and set `hidden` to `true`.

## Before going public
- **Rate limiting:** the API endpoints are open. Add a limit (for example Vercel's firewall rate-limit rules, or Upstash Ratelimit) so nobody can flood the board.
