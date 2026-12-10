import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';

const categories = new Set(['Appetizer', 'Dessert']);
const closes = Date.parse('2026-12-17T06:00:00Z');
const clean = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
const json = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store' }
});

async function signups(store) {
  const { blobs } = await store.list({ prefix: 'dish-' });
  const rows = await Promise.all(blobs.map(({ key }) => store.get(key, { type: 'json' })));
  return rows.filter(Boolean).map(({ category, item }) => ({ category, item }))
    .sort((a, b) => a.item.localeCompare(b.item));
}

export default async function handler(request) {
  if (!['GET', 'POST'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
  if (request.method === 'POST' && Date.now() >= closes) return json({ error: 'Sign-ups have closed.' }, 410);
  try {
    const store = getStore({ name: 'christmas-party-signups-2026', consistency: 'strong' });
    if (request.method === 'GET') return json({ signups: await signups(store), closed: Date.now() >= closes });
    const body = await request.json().catch(() => null);
    if (clean(body?.bot_field)) return json({ signups: await signups(store) });
    const { category } = body ?? {};
    const name = clean(body?.name);
    const item = clean(body?.item);
    if (!categories.has(category) || !name || name.length > 80 || !item || item.length > 120) {
      return json({ error: 'Enter your name and dish, and choose appetizer or dessert.' }, 400);
    }
    const normalized = item.normalize('NFKC').toLocaleLowerCase('en-US');
    const key = 'dish-' + createHash('sha256').update(normalized).digest('hex');
    const result = await store.setJSON(key, { name, category, item }, { onlyIfNew: true });
    if (!result.modified) return json({ error: 'That dish is already on the list. Please choose something different.' }, 409);
    return json({ signups: await signups(store) }, 201);
  } catch (error) {
    console.error('Christmas party signup failed', error);
    return json({ error: 'Sign-ups are temporarily unavailable. Please try again.' }, 503);
  }
}
