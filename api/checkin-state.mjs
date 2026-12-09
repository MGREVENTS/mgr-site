// Réglages du flyer et cases du rétroplanning CHECK-IN, partagés entre l'équipe.
// Stockage : Vercel Blob (variable BLOB_READ_WRITE_TOKEN, posée quand le store est relié au projet).
//
// Aucun fichier n'est jamais écrasé : un fichier Blob écrasé peut rester servi
// dans son ancienne version pendant ~60 s, ce qui faisait revenir les cases
// cochées à leur état précédent. Chaque enregistrement crée donc un nouveau
// fichier, le plus récent fait foi, les anciens sont supprimés.
//
// Rétroplanning : l'état d'une ligne est codé dans le nom du fichier
//   check-in/plan/<id>/<horodatage>-<masque>.txt
//   masque : 1 = Raphaël, 2 = Nicolas, 4 = Dorian, 8 = Fait
// → une seule liste suffit pour tout relire, sans téléchargement.
import { put, list, del } from "@vercel/blob";
import { isAuthed } from "./_checkin/auth.mjs";

const TEAM = ["Raphaël", "Nicolas", "Dorian"];
const PLAN_PREFIX = "check-in/plan/";
const CONFIG_PREFIX = "check-in/config/";

async function listAll(prefix) {
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    out.push(...r.blobs);
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}

const encode = (v) =>
  TEAM.reduce((m, n, i) => (v.who.includes(n) ? m | (1 << i) : m), 0) | (v.done ? 8 : 0);
const decode = (m) => ({ who: TEAM.filter((_, i) => m & (1 << i)), done: !!(m & 8) });

async function readPlan() {
  const latest = {};
  for (const b of await listAll(PLAN_PREFIX)) {
    const m = b.pathname.slice(PLAN_PREFIX.length).match(/^(t\d+-\d+)\/(\d+)-(\d+)\.txt$/);
    if (!m) continue;
    const ts = Number(m[2]);
    if (!latest[m[1]] || ts > latest[m[1]].ts) latest[m[1]] = { ts, ...decode(Number(m[3])) };
  }
  return latest;
}

async function writePlan(id, value) {
  const v = {
    who: Array.isArray(value.who) ? value.who.filter((n) => TEAM.includes(n)) : [],
    done: !!value.done,
  };
  const ts = Date.now();
  await put(`${PLAN_PREFIX}${id}/${ts}-${encode(v)}.txt`, "1", {
    access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "text/plain",
  });
  // Ménage : on garde la nouvelle version, on retire les précédentes de cette ligne.
  const old = (await listAll(`${PLAN_PREFIX}${id}/`))
    .filter((b) => Number((b.pathname.split("/").pop().split("-")[0])) < ts)
    .map((b) => b.url);
  if (old.length) await del(old).catch(() => {});
  return ts;
}

async function readConfig() {
  const blobs = await listAll(CONFIG_PREFIX);
  if (!blobs.length) return null;
  blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  try {
    const r = await fetch(blobs[0].url, { cache: "no-store" });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

async function writeConfig(config) {
  const ts = Date.now();
  await put(`${CONFIG_PREFIX}${ts}.json`, JSON.stringify(config), {
    access: "public", addRandomSuffix: true, contentType: "application/json",
  });
  const blobs = await listAll(CONFIG_PREFIX);
  blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  const old = blobs.slice(3).map((b) => b.url); // on garde les 3 dernières versions
  if (old.length) await del(old).catch(() => {});
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!isAuthed(req)) return res.status(401).json({ error: "auth" });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return res.status(503).json({ error: "storage_not_configured" });
  try {
    if (req.method === "GET") {
      const [config, plan] = await Promise.all([readConfig(), readPlan()]);
      return res.status(200).json({ config, plan });
    }
    if (req.method === "PUT") {
      let b = req.body;
      if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
      const out = { ok: true };
      if (b && b.config && typeof b.config === "object") await writeConfig(b.config);
      if (b && typeof b.planId === "string" && /^t\d+-\d+$/.test(b.planId) && b.value && typeof b.value === "object") {
        out.ts = await writePlan(b.planId, b.value);
      }
      return res.status(200).json(out);
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    return res.status(500).json({ error: "storage_error" });
  }
}
