import { COOKIE } from "./_checkin/auth.mjs";
export default function handler(req, res) {
  res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
  res.writeHead(302, { Location: "/check-in" });
  res.end();
}
