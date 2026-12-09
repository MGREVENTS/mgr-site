import crypto from "node:crypto";
import { token, COOKIE } from "./_checkin/auth.mjs";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const code = process.env.CHECKIN_CODE;
  if (!code) return res.status(503).json({ error: "not_configured" });
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const given = String((body && body.code) || "");
  await new Promise(r => setTimeout(r, 400));
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(code).digest();
  if (!crypto.timingSafeEqual(a, b)) return res.status(401).json({ error: "bad_code" });
  res.setHeader("Set-Cookie", `${COOKIE}=${token()}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 60 * 24 * 60}`);
  return res.status(200).json({ ok: true });
}
