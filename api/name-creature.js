// POST /api/name-creature  { image: "data:image/png;base64,...", taken?: string[] }  ->  { name }
// Sends the doodle to Claude and returns a playful creature name that isn't already on the board.

const PREFIX = 'data:image/png;base64,';

const PROMPT = `You are naming creatures for a doodle guestbook on a designer's portfolio site. A visitor drew the attached doodle.
Look at what the drawing actually resembles (shapes, colours, eyes, limbs, scribbles) and imagine the creature it is.
Be playful, warm and a little absurd, never mean. If the drawing is text, a logo or anything inappropriate,
ignore that content and invent a harmless creature inspired only by its shapes.
Give 5 different candidate names, each 1 to 3 words, memorable and distinct from each other.
Reply with JSON only, no prose: {"names": ["...", "...", "...", "...", "..."]}`;

const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const SUFFIXES = [' Jr.', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

  const image = req.body?.image;
  if (typeof image !== 'string' || !image.startsWith(PREFIX) || image.length > 2_000_000) {
    return res.status(400).json({ error: 'bad_image' });
  }

  // Names already on the board (sent by the client), so we don't hand out duplicates.
  const takenList = (Array.isArray(req.body?.taken) ? req.body.taken : [])
    .filter(n => typeof n === 'string').slice(0, 1000).map(n => n.slice(0, 40));
  const taken = new Set(takenList.map(norm));
  const avoid = takenList.slice(-150);
  const prompt = avoid.length
    ? `${PROMPT}\nThese names are already taken, so do not use them or close variations: ${JSON.stringify(avoid)}`
    : PROMPT;

  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': (process.env.ANTHROPIC_API_KEY || '').trim(),
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
      max_tokens: 1024,
      // A naming task doesn't need reasoning; with thinking on, it can use up max_tokens and leave no text.
      thinking: { type: 'disabled' },
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: image.slice(PREFIX.length) } },
          { type: 'text', text: prompt },
        ],
      }],
    }),
  });

  if (r.status === 429) return res.status(429).json({ error: 'rate_limited' });
  if (!r.ok) {
    const body = await r.text();
    console.error('Anthropic error', r.status, body);
    // Pass back Anthropic's error type and message (never contains the key) so failures are diagnosable.
    let detail;
    try { const e = JSON.parse(body).error; detail = { status: r.status, type: e?.type, message: String(e?.message || '').slice(0, 300) }; } catch { detail = { status: r.status }; }
    return res.status(502).json({ error: 'ai_failed', detail });
  }

  const data = await r.json();
  const text = (data.content || []).map(c => c.text || '').join('');
  let names = [];
  try {
    const j = JSON.parse(text.match(/\{[\s\S]*\}/)[0]);
    names = Array.isArray(j.names) ? j.names : [j.name];
  } catch {}
  names = names.map(n => String(n || '').trim().slice(0, 40)).filter(Boolean);
  if (!names.length) {
    console.error('No name in reply', data.stop_reason, text.slice(0, 300));
    return res.status(502).json({ error: 'empty' });
  }

  let name = names.find(n => !taken.has(norm(n)));
  if (!name) {
    // Every candidate is taken: make the first one a sequel.
    for (const sfx of SUFFIXES) {
      const c = names[0].slice(0, 40 - sfx.length).trim() + sfx;
      if (!taken.has(norm(c))) { name = c; break; }
    }
    name = name || names[0];
  }

  res.status(200).json({ name });
}
