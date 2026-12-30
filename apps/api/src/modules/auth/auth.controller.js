import { config } from "../../config.js";
import * as service from "./auth.service.js";

const cookieOptions = () => ({
  httpOnly: true,
  secure: config.secureCookies,
  sameSite: "lax",
  path: "/",
});

export async function login(req, res) {
  const { token, csrfToken, expiresAt, user } = await service.login(req.body);
  res.cookie(service.SESSION_COOKIE, token, { ...cookieOptions(), expires: expiresAt });
  res.json({ data: { user, csrfToken } });
}

export function me(req, res) {
  res.json({ data: { user: req.session.user, csrfToken: req.session.csrfToken } });
}

export async function logout(req, res) {
  await service.logout(req.session.id);
  res.clearCookie(service.SESSION_COOKIE, cookieOptions());
  res.json({ data: { ok: true } });
}
