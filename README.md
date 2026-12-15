# Doodle guestbook

A guestbook that looks like a wedding guestbook (방명록). Visitors open the book, draw a doodle on the signing page, write their name and a short message, and AI names the doodle as a creature. The entry is pasted onto the facing page, four to a page, and visitors can flip back through earlier pages.

- `public/index.html` is the whole front end (no build step).
- `api/name-creature.js` sends the doodle to Claude and returns a creature name.
- `api/creatures.js` lists and saves pinned creatures in Supabase.
- `supabase/schema.sql` creates the table.

## Setup

### 1. Supabase
1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste `supabase/schema.sql`, and run it.
3. In **Project Settings → API Keys**, copy the **Project URL** and a **secret key** (`sb_secret_…`). Older projects can use the legacy **service_role** key instead.

### 2. Anthropic
Create an API key at [console.anthropic.com](https://console.anthropic.com).

### 3. Vercel
1. Import this repo at [vercel.com/new](https://vercel.com/new). No framework or build command is needed.
2. Add these environment variables (see `.env.example`):
   - `ANTHROPIC_API_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - `ANTHROPIC_MODEL` (optional, defaults to `claude-haiku-5-5`)
3. Deploy.

## Run locally
Needs Node 18 or newer. No accounts or installs required.
```bash
npm run dev
```
Then open http://localhost:3000.

- Signatures are saved to `local-data.json` in this folder.
- Without an API key, creatures get random placeholder names. For real AI names, copy `.env.example` to `.env.local` and fill in `ANTHROPIC_API_KEY`.
- If you also fill in the Supabase values, it reads and writes your real Supabase table instead.

## Moderation
To take a creature off the board, open the `creatures` table in Supabase and set `hidden` to `true`.

## Before going public
- **Rate limiting:** the API endpoints are open. Add a limit (for example Vercel's firewall rate-limit rules, or Upstash Ratelimit) so nobody can run up your Anthropic bill or flood the board.
- **Spending cap:** set a monthly limit in the Anthropic console.
