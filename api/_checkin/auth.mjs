// Accès à la page CHECK-IN (/check-in) : un code commun, défini sur Vercel
// dans la variable d'environnement CHECKIN_CODE. Changer le code déconnecte tout le monde.
import crypto from "node:crypto";

export const COOKIE = "mgr_checkin";

export function token() {
  const code = process.env.CHECKIN_CODE;
  if (!code) return null;
  return crypto.createHash("sha256").update(code + ":checkin-duplex").digest("hex");
}

export function isAuthed(req) {
  const t = token();
  if (!t) return false;
  const raw = req.headers.cookie || "";
  const m = raw.split(";").map(s => s.trim()).find(s => s.startsWith(COOKIE + "="));
  const c = m ? decodeURIComponent(m.slice(COOKIE.length + 1)) : "";
  if (c.length !== t.length) return false;
  return crypto.timingSafeEqual(Buffer.from(c), Buffer.from(t));
}
