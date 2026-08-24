import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import { findUserById, type User } from "./repo";

export const SESSION_COOKIE = "folio_session";

/**
 * Deliberately lightweight auth: no passwords, only the seeded demo accounts.
 * The cookie is HMAC-signed so a reviewer cannot become another user by editing
 * it in devtools, which is enough integrity to make the sharing demo honest
 * without spending the timebox on a real identity system.
 */
function secret(): string {
  return process.env.SESSION_SECRET ?? "dev-secret-change-me";
}

export function signSession(userId: string): string {
  const mac = createHmac("sha256", secret()).update(userId).digest("hex");
  return `${userId}.${mac}`;
}

export function verifySession(token: string | undefined): string | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;

  const userId = token.slice(0, idx);
  const provided = Buffer.from(token.slice(idx + 1), "utf8");
  const expected = Buffer.from(
    createHmac("sha256", secret()).update(userId).digest("hex"),
    "utf8",
  );
  if (provided.length !== expected.length) return null;
  return timingSafeEqual(provided, expected) ? userId : null;
}

/** Current user, or null when signed out. */
export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const userId = verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  return findUserById(await getDb(), userId);
}

/** Throws a 401-shaped error for API routes that require a session. */
export class UnauthorizedError extends Error {
  constructor() {
    super("Sign in to continue.");
    this.name = "UnauthorizedError";
  }
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError();
  return user;
}
