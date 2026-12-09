import { getStore } from "@netlify/blobs";

// Comptes del Dinar de Nadal (participants, despeses i exclusions).
// Només amb la contrasenya: capçalera x-admin = ADMIN_KEY.
// GET /api/diners -> el document de comptes
// PUT /api/diners -> desa el document sencer

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
const adminKey = () => globalThis.Netlify?.env?.get?.("ADMIN_KEY") || process.env.ADMIN_KEY || "";
const txt = (v, n) => String(v ?? "").trim().slice(0, n);
const CATS = ["menjar", "beure", "tots"];

function clean(doc) {
  const people = (Array.isArray(doc?.people) ? doc.people : []).slice(0, 80).map((p) => ({
    id: txt(p.id, 40),
    name: txt(p.name, 40),
    menjar: p.menjar !== false,
    beure: p.beure !== false,
  })).filter((p) => p.id && p.name);
  const ids = new Set(people.map((p) => p.id));
  const exp = (Array.isArray(doc?.exp) ? doc.exp : []).slice(0, 300).map((e) => ({
    id: txt(e.id, 40),
    what: txt(e.what, 60),
    cents: Math.max(0, Math.min(10000000, Math.round(Number(e.cents) || 0))),
    cat: CATS.includes(e.cat) ? e.cat : "tots",
    payer: ids.has(e.payer) ? e.payer : "",
    t: Number(e.t) || Date.now(),
  })).filter((e) => e.id && e.cents > 0);
  return { people, exp, t: Date.now() };
}

export default async (req) => {
  const key = adminKey();
  if (!key || req.headers.get("x-admin") !== key) return json({ error: "No autoritzat" }, 403);
  const store = getStore({ name: "comptes-dinar-nadal", consistency: "strong" });

  if (req.method === "GET") {
    return json((await store.get("comptes", { type: "json" })) || { people: [], exp: [] });
  }
  if (req.method === "PUT") {
    let body;
    try { body = await req.json(); } catch { return json({ error: "JSON no vàlid" }, 400); }
    const doc = clean(body);
    await store.setJSON("comptes", doc);
    return json(doc);
  }
  return json({ error: "Mètode no permès" }, 405);
};

export const config = { path: "/api/diners" };
