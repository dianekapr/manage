import { createHash, randomBytes } from "node:crypto";
import { config } from "../../config.js";
import { db } from "../../services/db.js";
import { AppError } from "../../utils/errors.js";
import { hashPassword, verifyPassword } from "../../utils/password.js";

export const SESSION_COOKIE = "psm_session";

const hashToken = (token) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

// Verified when the email is unknown, so both failures take similar time.
const dummyHash = hashPassword(newToken());

export async function login({ email, password }) {
  const user = await db.user.findUnique({ where: { email } });
  const valid = await verifyPassword(user?.passwordHash ?? (await dummyHash), password);
  if (!user || !valid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Wrong email or password");
  }

  const token = newToken();
  const csrfToken = newToken();
  const expiresAt = new Date(Date.now() + config.sessionTtlMs);

  await db.$transaction([
    db.session.deleteMany({ where: { expiresAt: { lte: new Date() } } }),
    db.session.create({
      data: { userId: user.id, tokenHash: hashToken(token), csrfToken, expiresAt },
    }),
    db.auditLog.create({
      data: { userId: user.id, action: "LOGIN", entityType: "User", entityId: user.id },
    }),
  ]);

  return { token, csrfToken, expiresAt, user: { id: user.id, email: user.email } };
}

export async function findSession(token) {
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, email: true } } },
  });
  return session && session.expiresAt > new Date() ? session : null;
}

export const logout = (sessionId) => db.session.deleteMany({ where: { id: sessionId } });

/**
 * First-owner setup from the browser, for local use only. In production the
 * account is made with the command line, so a fresh server cannot be claimed
 * by whoever reaches it first.
 */
export const setupAllowed = async () =>
  config.env !== "production" && (await db.user.count()) === 0;

export async function createFirstOwner({ email, password }) {
  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    // Two submissions at once must not create two owners.
    await tx.$executeRaw`LOCK TABLE "User" IN EXCLUSIVE MODE`;
    if (config.env === "production" || (await tx.user.count()) > 0) {
      throw new AppError(403, "SETUP_CLOSED", "Account setup is not available");
    }
    await tx.user.create({ data: { email, passwordHash } });
  });
  return login({ email, password });
}
