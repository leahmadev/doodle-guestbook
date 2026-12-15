// GET  /api/creatures  -> latest pinned creatures, newest first
// POST /api/creatures  { name, img, by, msg } -> the saved creature
// Talks to Supabase with the service-role key, which never leaves the server.

const PREFIX = 'data:image/png;base64,';

const table = () => `${(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '')}/rest/v1/creatures`;
// Works with new secret keys (sb_secret_..., apikey header only) and legacy service_role JWTs.
const key = () => (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const headers = () => {
  const k = key();
  const h = { apikey: k, 'content-type': 'application/json' };
  if (k && k.startsWith('eyJ')) h.authorization = `Bearer ${k}`;
  return h;
};

const toClient = row => ({
  id: row.id,
  name: row.name,
  msg: row.msg,
  by: row.author,
  img: row.img,
  t: Date.parse(row.created_at),
});

const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const r = await fetch(
      `${table()}?select=id,name,msg,author,img,created_at&hidden=eq.false&order=created_at.desc&limit=600`,
      { headers: headers() },
    );
    if (!r.ok) {
      console.error('Supabase read error', r.status, await r.text());
      return res.status(502).json({ error: 'read_failed' });
    }
    res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=30');
    return res.status(200).json((await r.json()).map(toClient));
  }

  if (req.method === 'POST') {
    const b = req.body || {};
    const name = text(b.name, 40);
    const img = typeof b.img === 'string' ? b.img : '';
    if (!name || !img.startsWith(PREFIX) || img.length > 200_000) {
      return res.status(400).json({ error: 'bad_input' });
    }

    const r = await fetch(table(), {
      method: 'POST',
      headers: { ...headers(), prefer: 'return=representation' },
      body: JSON.stringify({ name, img, msg: text(b.msg, 140), author: text(b.by, 40) }),
    });
    if (!r.ok) {
      console.error('Supabase write error', r.status, await r.text());
      return res.status(502).json({ error: 'write_failed' });
    }
    const [row] = await r.json();
    return res.status(201).json(toClient(row));
  }

  res.status(405).json({ error: 'method_not_allowed' });
}
