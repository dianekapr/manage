import { timingSafeEqual } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { config } from "../config.js";
import { findSession, SESSION_COOKIE } from "../modules/auth/auth.service.js";
import { AppError } from "../utils/errors.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Browsers send Origin on state-changing requests; anything else is refused. */
export function checkOrigin(req, res, next) {
  if (SAFE_METHODS.has(req.method) || req.get("origin") === config.appOrigin) return next();
  next(new AppError(403, "BAD_ORIGIN", "Request origin not allowed"));
}

export async function requireAuth(req, res, next) {
  const session = await findSession(req.cookies?.[SESSION_COOKIE]);
  if (!session) throw new AppError(401, "UNAUTHENTICATED", "Please sign in");
  req.session = session;
  next();
}

export function requireCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const given = Buffer.from(req.get("x-csrf-token") ?? "");
  const expected = Buffer.from(req.session.csrfToken);
  if (given.length === expected.length && timingSafeEqual(given, expected)) return next();
  next(new AppError(403, "BAD_CSRF", "Security token missing or invalid"));
}

/** In memory on purpose: one API instance, and no dependency on Redis. */
export const createLoginLimiter = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(new AppError(429, "RATE_LIMITED", "Too many attempts. Try again later.")),
  });
