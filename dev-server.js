// Local dev server: `npm run dev`, then open http://localhost:3000
// No accounts needed. Signatures are saved to local-data.json.
// If ANTHROPIC_API_KEY is set (in .env.local or your shell), real AI names are used;
// otherwise a random placeholder name is picked so you can try the flow offline.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const DATA = path.join(root, 'local-data.json');
const PREFIX = 'data:image/png;base64,';

// Load .env.local if present
const envFile = path.join(root, '.env.local');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const useSupabase = process.env.SUPABASE_URL && (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY);
const useAI = !!process.env.ANTHROPIC_API_KEY;

const nameHandler = (await import('./api/name-creature.js')).default;
const creaturesHandler = (await import('./api/creatures.js')).default;

// Placeholder names: a random title + a random made-up creature word, e.g. "Professor Puddlebean"
const TITLES = ['Sir', 'Captain', 'Little', 'Professor', 'Lady', 'Baby', 'Old', 'Tiny', 'Grand', 'Doctor', 'Auntie', 'Lord', '', '', ''];
const STARTS = ['Wobble', 'Snoot', 'Puddle', 'Fizz', 'Bumble', 'Crumb', 'Pickle', 'Mochi', 'Fluff', 'Sprout', 'Gloop', 'Pebble', 'Toffee', 'Mumble', 'Sock', 'Dumpling', 'Squish', 'Jelly', 'Biscuit', 'Wiggle', 'Snorkel', 'Tumble', 'Gizmo', 'Marsh'];
const ENDS = ['bean', 'kins', 'wump', 'let', 'ington', 'paws', 'beak', 'snout', 'tail', 'bop', 'muffin', 'puff', 'zilla', 'oodle', 'whisker', 'flop'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const placeholderName = () => [pick(TITLES), pick(STARTS) + pick(ENDS)].filter(Boolean).join(' ');

const readLocal = () => { try { return JSON.parse(fs.readFileSync(DATA, 'utf8')); } catch { return []; } };
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// Minimal Vercel-style res helpers
function wrap(res) {
  res.status = c => { res.statusCode = c; return res; };
  res.json = b => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(b)); return res; };
  return res;
}

async function localName(req, res) {
  if (useAI) return nameHandler(req, res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  await new Promise(r => setTimeout(r, 600));
  res.json({ name: placeholderName() });
}

async function localCreatures(req, res) {
  if (useSupabase) return creaturesHandler(req, res);
  if (req.method === 'GET') return res.json(readLocal());
  if (req.method === 'POST') {
    const b = req.body || {};
    const name = text(b.name, 40);
    const img = typeof b.img === 'string' ? b.img : '';
    if (!name || !img.startsWith(PREFIX) || img.length > 200_000) return res.status(400).json({ error: 'bad_input' });
    const rec = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name, img, msg: text(b.msg, 140), by: text(b.by, 40), t: Date.now() };
    const all = readLocal(); all.push(rec);
    fs.writeFileSync(DATA, JSON.stringify(all));
    return res.status(201).json(rec);
  }
  res.status(405).json({ error: 'method_not_allowed' });
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

http.createServer(async (req, res) => {
  wrap(res);
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) {
      let body = '';
      for await (const chunk of req) { body += chunk; if (body.length > 2_000_000) return res.status(413).json({ error: 'too_large' }); }
      try { req.body = body ? JSON.parse(body) : {}; } catch { req.body = {}; }
      if (url.pathname === '/api/name-creature') return await localName(req, res);
      if (url.pathname === '/api/creatures') return await localCreatures(req, res);
      return res.status(404).json({ error: 'not_found' });
    }
    const file = path.join(root, 'public', url.pathname === '/' ? 'index.html' : path.normalize(url.pathname));
    if (!file.startsWith(path.join(root, 'public')) || !fs.existsSync(file)) { res.statusCode = 404; return res.end('Not found'); }
    res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.status(500).json({ error: 'server_error' });
  }
}).listen(PORT, () => {
  console.log(`\n  Doodle guestbook running at http://localhost:${PORT}\n`);
  console.log(`  AI names:   ${useAI ? 'Claude (ANTHROPIC_API_KEY found)' : 'placeholder names (add ANTHROPIC_API_KEY to .env.local for real ones)'}`);
  console.log(`  Storage:    ${useSupabase ? 'Supabase' : 'local-data.json'}\n`);
});
