import { getStore } from "@netlify/blobs";

const FIELDS = ["ent1", "ent2", "ent3", "seg", "pos", "bp", "bc", "bd"];
const txt = (v, n) => String(v ?? "").trim().slice(0, n);
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
const adminKey = () => globalThis.Netlify?.env?.get?.("ADMIN_KEY") || process.env.ADMIN_KEY || "";

export default async (req) => {
  const store = getStore({ name: "vots-dinar-nadal", consistency: "strong" });

  if (req.method === "GET") {
    const mine = new URL(req.url).searchParams.get("id");
    if (mine) {
      if (!/^[a-z0-9-]{8,40}$/i.test(mine)) return json(null);
      return json(await store.get(mine, { type: "json" }));
    }
    const key = adminKey();
    if (!key || req.headers.get("x-admin") !== key) return json({ error: "No autoritzat" }, 403);
    const { blobs } = await store.list();
    const vots = await Promise.all(blobs.map(async (b) => {
      const v = await store.get(b.key, { type: "json" });
      return v ? { ...v, _id: b.key } : null;
    }));
    return json(vots.filter(Boolean));
  }

  if (req.method === "POST") {
    let body;
    try { body = await req.json(); } catch { return json({ error: "JSON no vàlid" }, 400); }
    const id = txt(body.id, 40);
    if (!/^[a-z0-9-]{8,40}$/i.test(id)) return json({ error: "Identificador no vàlid" }, 400);
    const vot = {
      name: txt(body.name, 40),
      pax: 1,
      alerg: txt(body.alerg, 200),
      t: Date.now(),
    };
    for (const f of FIELDS) vot[f] = txt(body[f], 62);
    if (!vot.name) return json({ error: "Falta el nom" }, 400);
    const { blobs } = await store.list();
    if (blobs.length >= 300 && !blobs.some((b) => b.key === id)) return json({ error: "Massa vots" }, 429);
    await store.setJSON(id, vot);
    return json({ ok: true });
  }

  if (req.method === "DELETE") {
    const key = adminKey();
    if (!key || req.headers.get("x-admin") !== key) return json({ error: "No autoritzat" }, 403);
    const id = txt(new URL(req.url).searchParams.get("id"), 60);
    if (!id) return json({ error: "Falta l'id" }, 400);
    await store.delete(id);
    return json({ ok: true });
  }

  return json({ error: "Mètode no permès" }, 405);
};

export const config = { path: "/api/vots" };
