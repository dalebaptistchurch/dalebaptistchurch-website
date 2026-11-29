import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { adminUser, unauthorized } from "./_admin-auth.mjs";

const entryId = name => createHash("sha256").update(name.toLocaleLowerCase("en-US")).digest("hex");
const starter = "Alexander|Carol Alexander\nAnderson|Gina Anderson\nAnderson|Ryan & Zane Anderson\nBecker|Evelyn Becker\nBelshe|Kye Belshe\nBerryhill|Cheyenne Berryhill\nBlalock|Wes Blalock\nBrewster|Rory & Katy Brewster & kids\nBrown|Mike & Becky Brown\nDavis|Toni Davis & kids\nDewan|Chloey & Emma Dewan\nFreeman|Jackie Freeman\nKitchell|Marvin & Debbie Kitchell\nLee|Steve & Anna Lee\nLittle|Wesley & Barbara Little\nMonroe|Adam & Paula Monroe & kids\nMorgan|Chuck & Vickie Morgan\nParker|Doug & Barbra Parker\nParker|Douglas & Amber Parker & kids\nPerry|Willie Perry\nRamirez|Gael Ramirez\nRead|Dallas Read & kids\nSavage|Savage Family\nSeaton|Dom Seaton\nShinn|Wayne Shinn\nSikes|Kenny Sikes\nWatts|Mark & Valarie Watts\nWilson|Kam Wilson\nWilson|Terry & Kathy Wilson\nWoodward|Jerry & Mary Woodward".split("\n").map(line => {
  const [lastName, name] = line.split("|");
  return { id: entryId(name), lastName, name };
});
const collator = new Intl.Collator("en-US", { sensitivity: "base" });
const json = (body, status = 200) => Response.json(body, {
  status, headers: { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" }
});
const clean = value => typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";

async function entries(store) {
  const list = new Map(starter.map(entry => [entry.id, entry]));
  for await (const page of store.list({ paginate: true })) {
    const records = await Promise.all(page.blobs.map(async ({ key }) =>
      [key, await store.get(key, { type: "json" })]
    ));
    for (const [id, record] of records) {
      if (record?.removed) list.delete(id);
      else if (record) list.set(id, { id, name: record.name, lastName: record.lastName });
    }
  }
  return [...list.values()].sort((a, b) =>
    collator.compare(a.lastName, b.lastName) || collator.compare(a.name, b.name));
}

export default async function handler(request, context) {
  const { method } = request;
  if (!["GET", "POST", "DELETE"].includes(method)) return json({ error: "Method not allowed." }, 405);
  const checkAdmin = new URL(request.url).searchParams.has("admin");
  if ((method !== "GET" || checkAdmin) && !await adminUser(request, context)) return unauthorized();
  try {
    const store = getStore({ name: "christmas-card-list-2026", consistency: "strong" });
    if (method === "GET") return json({ entries: await entries(store) });
    const body = await request.json().catch(() => null);
    if (method === "POST") {
      const name = clean(body?.name);
      const lastName = clean(body?.lastName);
      if (!name || name.length > 120 || !lastName || lastName.length > 80) {
        return json({ error: "Enter a display name and a last name." }, 400);
      }
      await store.setJSON(entryId(name), { name, lastName });
    } else {
      const id = body?.id;
      if (typeof id !== "string" || !/^[a-f0-9]{64}$/.test(id)) return json({ error: "Invalid entry." }, 400);
      await store.setJSON(id, { removed: true });
    }
    return json({ ok: true });
  } catch (error) {
    console.error("Christmas card list", error);
    return json({ error: "The Christmas card list is temporarily unavailable." }, 503);
  }
}
