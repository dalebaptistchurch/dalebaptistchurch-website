import { getStore } from '@netlify/blobs';

const items = [
  ['savory', 'Savory snacks or appetizers'],
  ['chips', 'Chips and dip'],
  ['fruit', 'Fruit tray'],
  ['veg', 'Veggie tray'],
  ['cookies', 'Cookies'],
  ['dessert', 'Brownies or another dessert'],
  ['drinks', 'Drinks'],
  ['plates', 'Plates and napkins'],
  ['cups', 'Cups and ice'],
];
const closes = Date.parse('2026-12-17T06:00:00Z');
const json = (data, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'no-store' }
});

export default async function handler(request) {
  if (!['GET', 'POST'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
  try {
    const store = getStore({ name: 'christmas-party-signups-2026', consistency: 'strong' });
    const closed = Date.now() >= closes;
    if (request.method === 'POST') {
      if (closed) return json({ error: 'Sign-ups have closed.' }, 410);
      const body = await request.json().catch(() => null);
      const name = typeof body?.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
      if (!name || name.length > 80 || !items.some(([id]) => id === body.item)) {
        return json({ error: 'Enter your name and choose an item.' }, 400);
      }
      const result = await store.setJSON(body.item, { name }, { onlyIfNew: true });
      if (!result.modified) return json({ error: 'Someone just claimed that item. Please choose another.' }, 409);
      return json({ ok: true }, 201);
    }
    const { blobs } = await store.list();
    const claimed = new Set(blobs.map(({ key }) => key));
    return json({ closed, items: items.map(([id, label]) => ({ id, label, taken: claimed.has(id) })) });
  } catch (error) {
    console.error('Christmas party signup failed', error);
    return json({ error: 'Sign-ups are temporarily unavailable. Please try again.' }, 503);
  }
}
