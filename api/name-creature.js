// POST /api/name-creature  { image: "data:image/png;base64,..." }  ->  { name }
// Sends the doodle to Claude and returns a playful creature name.

const PREFIX = 'data:image/png;base64,';

const PROMPT = `You are naming creatures for a doodle guestbook on a designer's portfolio site. A visitor drew the attached doodle.
Look at what the drawing actually resembles (shapes, colours, eyes, limbs, scribbles) and imagine the creature it is.
Be playful, warm and a little absurd, never mean. If the drawing is text, a logo or anything inappropriate,
ignore that content and invent a harmless creature inspired only by its shapes.
Reply with JSON only, no prose: {"name": "1 to 3 words, a memorable creature name"}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

  const image = req.body?.image;
  if (typeof image !== 'string' || !image.startsWith(PREFIX) || image.length > 2_000_000) {
    return res.status(400).json({ error: 'bad_image' });
  }

  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': (process.env.ANTHROPIC_API_KEY || '').trim(),
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
      max_tokens: 100,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: image.slice(PREFIX.length) } },
          { type: 'text', text: PROMPT },
        ],
      }],
    }),
  });

  if (r.status === 429) return res.status(429).json({ error: 'rate_limited' });
  if (!r.ok) {
    console.error('Anthropic error', r.status, await r.text());
    return res.status(502).json({ error: 'ai_failed' });
  }

  const data = await r.json();
  const text = (data.content || []).map(c => c.text || '').join('');
  let name = '';
  try { name = JSON.parse(text.match(/\{[\s\S]*\}/)[0]).name; } catch {}
  name = String(name || '').trim().slice(0, 40);
  if (!name) return res.status(502).json({ error: 'empty' });

  res.status(200).json({ name });
}
