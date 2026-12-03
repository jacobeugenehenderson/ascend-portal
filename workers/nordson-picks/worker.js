// nordson-picks: one shared list of ticked product codes for the Nordson model page.
// Open to anyone with the page's link, read and write (Jacob, 2026-12-03).
//
//   GET  /picks                    -> { codes: [...] }
//   POST /picks  { code, on }      -> { codes: [...] }   tick (on: true) or untick one product
//
// One Durable Object holds the list, so every write is seen at once and two people ticking
// at the same moment can't overwrite each other. Errors answer with a non-2xx status and
// { error }; the page shows them rather than pretending the tick was saved.

import { DurableObject } from "cloudflare:workers";

const ORIGINS = ["https://ascend.jacobhenderson.studio", "http://localhost:8788", "http://127.0.0.1:8788"];
const CODE = /^[a-z0-9][a-z0-9-]{0,79}$/;
const MAX = 1000;

function cors(request) {
  const o = request.headers.get("Origin");
  const h = { "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
  if (o && ORIGINS.includes(o)) h["Access-Control-Allow-Origin"] = o;
  return h;
}
function json(body, status, request) {
  return new Response(JSON.stringify(body), {
    status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(request) },
  });
}

export class PickList extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS picks (code TEXT PRIMARY KEY, at INTEGER NOT NULL)");
  }
  codes() { return this.ctx.storage.sql.exec("SELECT code FROM picks ORDER BY at").toArray().map(r => r.code); }
  set(code, on) {
    if (on) {
      const n = this.ctx.storage.sql.exec("SELECT COUNT(*) AS n FROM picks").one().n;
      if (n >= MAX) return { error: "The list is full (" + MAX + " items)." };
      this.ctx.storage.sql.exec("INSERT OR IGNORE INTO picks (code, at) VALUES (?, ?)", code, Date.now());
    } else {
      this.ctx.storage.sql.exec("DELETE FROM picks WHERE code = ?", code);
    }
    return { codes: this.codes() };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(request) });
    if (url.pathname !== "/picks") return json({ error: "Not found" }, 404, request);
    const list = env.LIST.get(env.LIST.idFromName("nordson-models"));

    if (request.method === "GET") return json({ codes: await list.codes() }, 200, request);

    if (request.method === "POST") {
      let b;
      try { b = await request.json(); } catch (e) { return json({ error: "Body is not JSON." }, 400, request); }
      if (!b || typeof b.code !== "string" || !CODE.test(b.code) || typeof b.on !== "boolean") {
        return json({ error: "Send { code, on } with a product code and true or false." }, 400, request);
      }
      const r = await list.set(b.code, b.on);
      return json(r, r.error ? 409 : 200, request);
    }
    return json({ error: "Method not allowed" }, 405, request);
  },
};
