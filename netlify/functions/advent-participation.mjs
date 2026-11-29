import { createHash } from "node:crypto";
import { getStore } from "@netlify/blobs";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago", year: "numeric", month: "numeric", day: "numeric"
});
const json = (body, status = 200) => Response.json(body, {
  status, headers: { "cache-control": "no-store" }
});
export default async function handler(request) {
  const date = Object.fromEntries(dateFormat.formatToParts(new Date())
    .map(({ type, value }) => [type, Number(value)]));
  const { year, month, day } = date;
  if (year !== 2026 || month !== 12 || day > 25) return json({ error: "Advent check-ins are closed." }, 409);
  if (request.method !== "GET" && request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const prefix = day + "/";
  try {
    const store = getStore({ name: "advent-participation-2026", consistency: "strong" });
    if (request.method === "POST") {
      const body = await request.json().catch(() => null);
      if (body?.day !== day || typeof body.token !== "string" ||
          !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.token)) {
        return json({ error: "Invalid check-in." }, 400);
      }
      const digest = createHash("sha256").update(body.token.toLowerCase()).digest("hex");
      await store.set(prefix + digest, "");
    }
    let count = 0;
    for await (const page of store.list({ prefix, paginate: true })) count += page.blobs.length;
    return json({ day, count });
  } catch (error) {
    console.error("Advent participation", error);
    return json({ error: "Participation is temporarily unavailable." }, 503);
  }
}
