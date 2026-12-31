// Envoi de l'e-mail d'avis après une soirée, un message séparé par personne (Resend).
// Les destinataires viennent uniquement de la base (avis_envois) : l'appelant ne choisit
// ni les adresses, ni le texte. Il faut la clé de la campagne, dont seule l'empreinte est
// gardée dans avis_campagnes. Procédure : projet MGR, « AVIS_SOIREE_procedure_et_modele ».
const RPC = "https://spsnpknxqmogwymutvqu.supabase.co/rest/v1/rpc/";
const PUBLIQUE = "sb_publishable_2v0jjZ3IVeEyEcX9bUsRJQ_AsKJTBgH";
const FROM = "MGR Events Paris <sazon@mgrevents.fr>";

const MODELE = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#4A0412"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#4A0412"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td style="padding:36px 28px 32px"><h1 style="margin:0 0 14px;font-family:'Noto Serif Display',Georgia,serif;font-style:italic;font-weight:normal;font-size:32px;line-height:38px;color:#F2B705">C&rsquo;était comment, JOUR_FR&nbsp;?</h1><p style="margin:0 0 22px;font-family:Helvetica,Arial,sans-serif;color:#FFF3E2;font-size:16px;line-height:25px">Salut, tu avais une réservation pour la soirée du DATE_FR au Duplex Paris. Dis-nous ce que tu en as pensé, même si tu n&rsquo;as pas pu venir. Il n&rsquo;y a rien à écrire.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#F2B705" style="border-radius:4px"><a href="https://www.mgrevents.fr/avis-soiree?s=SOIREE&amp;l=fr" style="display:block;padding:16px;font-family:Helvetica,Arial,sans-serif;font-size:17px;font-weight:bold;color:#4A0412;text-decoration:none">Donner mon avis</a></td></tr></table></td></tr>
<tr><td style="padding:36px 28px 32px"><h1 style="margin:0 0 14px;font-family:'Noto Serif Display',Georgia,serif;font-style:italic;font-weight:normal;font-size:32px;line-height:38px;color:#F2B705">¿Qué tal el JOUR_ES?</h1><p style="margin:0 0 22px;font-family:Helvetica,Arial,sans-serif;color:#FFF3E2;font-size:16px;line-height:25px">Hola, tenías una reserva para la noche del DATE_ES en Duplex Paris. Cuéntanos qué te pareció, aunque no hayas podido venir. No hay que escribir nada.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#F2B705" style="border-radius:4px"><a href="https://www.mgrevents.fr/avis-soiree?s=SOIREE&amp;l=es" style="display:block;padding:16px;font-family:Helvetica,Arial,sans-serif;font-size:17px;font-weight:bold;color:#4A0412;text-decoration:none">Dar mi opinión</a></td></tr></table></td></tr>
<tr><td align="center" style="padding:24px 28px 40px;border-top:1px solid #7A2A38;font-family:Helvetica,Arial,sans-serif;color:#FFF3E2;font-size:13px;line-height:20px">MGR Events Paris, coorganisateur de la soirée<br>Tu reçois cet e-mail parce que tu avais pris un billet sur Shotgun pour le DATE_FR.<br><br><b>Tu ne veux plus recevoir nos e-mails&nbsp;?</b><br><a href="https://www.mgrevents.fr/avis-soiree?stop=JETON&amp;l=fr" style="color:#F2B705">Clique ici pour te désinscrire</a><br><br><b>¿No quieres recibir más correos?</b><br><a href="https://www.mgrevents.fr/avis-soiree?stop=JETON&amp;l=es" style="color:#F2B705">Haz clic aquí para darte de baja</a></td></tr></table></td></tr></table></body></html>`;

export function composer({ soiree, test }, { jeton, email }) {
  const d = new Date(soiree + "T12:00:00Z");
  const f = (l, o) => new Intl.DateTimeFormat(l, { timeZone: "UTC", ...o }).format(d);
  const long = { weekday: "long", day: "numeric", month: "long" };
  const v = {
    SOIREE: soiree, JETON: jeton,
    DATE_FR: f("fr-FR", long), DATE_ES: f("es-ES", long).replace(",", ""),
    JOUR_FR: f("fr-FR", { weekday: "long" }), JOUR_ES: f("es-ES", { weekday: "long" }),
  };
  const stop = `https://www.mgrevents.fr/avis-soiree?stop=${jeton}`;
  const page = `https://www.mgrevents.fr/avis-soiree?s=${soiree}`;
  return {
    from: FROM, to: [email], reply_to: "contact@mgrevents.fr",
    subject: `${test ? "[TEST] " : ""}C'était comment, ${v.JOUR_FR} ?`,
    html: MODELE.replace(/SOIREE|JETON|DATE_FR|DATE_ES|JOUR_FR|JOUR_ES/g, k => v[k]),
    text: `Salut, tu avais une réservation pour la soirée du ${v.DATE_FR} au Duplex Paris. Dis-nous ce que tu en as pensé : ${page}&l=fr\n\nHola, cuéntanos qué te pareció la noche del ${v.DATE_ES}: ${page}&l=es\n\nNe plus recevoir nos e-mails : ${stop}`,
    headers: { "List-Unsubscribe": `<${stop}>` },
  };
}

async function rpc(nom, corps) {
  const r = await fetch(RPC + nom, {
    method: "POST",
    headers: { apikey: PUBLIQUE, "Content-Type": "application/json" },
    body: JSON.stringify(corps),
  });
  if (!r.ok) throw new Error(nom + " " + r.status);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const KEY = process.env.RESEND_API_KEY;
  if (!KEY) return res.status(500).json({ error: "RESEND_API_KEY manquante" });
  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } }
  const cle = b && b.cle;
  if (typeof cle !== "string" || cle.length < 32) return res.status(403).json({ error: "Refusé" });

  let c;
  try { c = await rpc("avis_envoi_prendre", { p_cle: cle, p_max: Math.min(Number(b.max) || 50, 100) }); }
  catch { return res.status(403).json({ error: "Refusé" }); }
  if (!c.lot.length) return res.status(200).json({ envoyes: 0, fini: true });

  const jetons = c.lot.map(x => x.jeton);
  const r = await fetch("https://api.resend.com/emails/batch", {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(c.lot.map(x => composer(c, x))),
  }).catch(() => null);
  const quota = r && { jour: r.headers.get("x-resend-daily-quota"), mois: r.headers.get("x-resend-monthly-quota") };
  // Pas de réponse : on ne sait pas si c'est parti. Le lot reste « en_cours », jamais renvoyé seul.
  if (!r) return res.status(502).json({ error: "Resend injoignable, lot à vérifier", lot: jetons.length });
  await rpc("avis_envoi_resultat", { p_cle: cle, p_jetons: jetons, p_ok: r.ok });
  if (!r.ok) return res.status(502).json({ error: "Resend " + r.status + " " + (await r.text()).slice(0, 300), quota });
  return res.status(200).json({ envoyes: jetons.length, fini: false, quota });
}
