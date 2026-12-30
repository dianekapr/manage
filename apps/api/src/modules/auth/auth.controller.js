import { config } from "../../config.js";
import * as service from "./auth.service.js";

const cookieOptions = () => ({
  httpOnly: true,
  secure: config.secureCookies,
  sameSite: "lax",
  path: "/",
});

function startSession(res, { token, csrfToken, expiresAt, user }) {
  res.cookie(service.SESSION_COOKIE, token, { ...cookieOptions(), expires: expiresAt });
  res.json({ data: { user, csrfToken } });
}

export async function login(req, res) {
  startSession(res, await service.login(req.body));
}

export async function setupStatus(req, res) {
  res.json({ data: { needed: await service.setupAllowed() } });
}

export async function setup(req, res) {
  startSession(res, await service.createFirstOwner(req.body));
}

export function me(req, res) {
  res.json({ data: { user: req.session.user, csrfToken: req.session.csrfToken } });
}

export async function logout(req, res) {
  await service.logout(req.session.id);
  res.clearCookie(service.SESSION_COOKIE, cookieOptions());
  res.json({ data: { ok: true } });
}
