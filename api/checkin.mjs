// /check-in — page équipe de la soirée CHECK-IN (Duplex, mardi).
// Sans le bon cookie : écran de code. Avec : le générateur de flyers + rétroplanning.
import fs from "node:fs";
import path from "node:path";
import { isAuthed } from "./_checkin/auth.mjs";

const LOGIN = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>CHECK-IN — accès équipe</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0b0b;color:#efe9dc;font:16px/1.5 ui-monospace,Menlo,monospace}
form{width:min(360px,90vw);display:grid;gap:16px;text-align:center}.logo{display:flex;gap:6px;justify-content:center}.logo span{width:34px;height:46px;display:grid;place-items:center;font-weight:800;font-size:28px;background:linear-gradient(#2a2a2a 0 49%,#050505 49% 51%,#1b1b1b 51%);border-radius:4px}
input,button{font:inherit;font-size:16px;min-height:48px;border-radius:10px;border:1px solid #333;background:#151515;color:#efe9dc;padding:0 14px}button{background:#ffb000;color:#111;font-weight:800;border:0;cursor:pointer}
p{margin:0;color:#a39d90;font-size:14px}#e{color:#ff8a6b;min-height:20px}</style></head><body>
<form id="f"><div class="logo">${"CHECK-IN".split("").map(c => `<span>${c}</span>`).join("")}</div><p>Espace équipe — flyers &amp; rétroplanning</p>
<input id="p" type="password" placeholder="Code d'accès" autocomplete="current-password" required aria-label="Code d'accès"><button>Entrer</button><p id="e" role="alert"></p></form>
<script>document.getElementById('f').onsubmit=async e=>{e.preventDefault();const r=await fetch('/api/checkin-login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code:document.getElementById('p').value})});
if(r.ok)location.reload();else document.getElementById('e').textContent=r.status===503?"Le code d'accès n'est pas encore configuré.":'Code incorrect.'}</script></body></html>`;

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  if (!isAuthed(req)) return res.status(200).send(LOGIN);
  const file = path.join(process.cwd(), "api", "_checkin", "app.html");
  return res.status(200).send(fs.readFileSync(file, "utf8"));
}
