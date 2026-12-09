// Réglages du flyer et cases du rétroplanning CHECK-IN, partagés entre l'équipe.
// Stockage : Vercel Blob (variable BLOB_READ_WRITE_TOKEN, posée quand le store est relié au projet).
import { put, head } from "@vercel/blob";
import { isAuthed } from "./_checkin/auth.mjs";

const FILES = { config: "check-in/config.json", plan: "check-in/plan.json" };

async function read(key) {
  try {
    const h = await head(FILES[key]);
    const r = await fetch(h.url + "?v=" + new Date(h.uploadedAt).getTime(), { cache: "no-store" });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
async function write(key, data) {
  await put(FILES[key], JSON.stringify(data), {
    access: "public", addRandomSuffix: false, allowOverwrite: true,
    contentType: "application/json", cacheControlMaxAge: 60,
  });
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!isAuthed(req)) return res.status(401).json({ error: "auth" });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return res.status(503).json({ error: "storage_not_configured" });
  if (req.method === "GET") {
    const [config, plan] = await Promise.all([read("config"), read("plan")]);
    return res.status(200).json({ config, plan: plan || {} });
  }
  if (req.method === "PUT") {
    let b = req.body;
    if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
    if (b && b.config && typeof b.config === "object") await write("config", b.config);
    if (b && typeof b.planId === "string" && /^t\d+-\d+$/.test(b.planId) && b.value && typeof b.value === "object") {
      const plan = (await read("plan")) || {};
      plan[b.planId] = { who: Array.isArray(b.value.who) ? b.value.who.slice(0, 5).map(String) : [], done: !!b.value.done };
      await write("plan", plan);
    }
    return res.status(200).json({ ok: true });
  }
  return res.status(405).json({ error: "Method not allowed" });
}
