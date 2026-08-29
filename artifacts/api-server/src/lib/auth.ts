import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db, botSettingsTable } from "@workspace/db";

const SESSION_COOKIE = "gateflow_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const sessions = new Map<string, number>();

export async function getOrCreateSettings() {
  const [existing] = await db
    .select()
    .from(botSettingsTable)
    .orderBy(botSettingsTable.id)
    .limit(1);
  if (existing) return ensurePassword(existing);
  const [created] = await db.insert(botSettingsTable).values({}).returning();
  return ensurePassword(created);
}

function defaultPassword() {
  return process.env.ADMIN_PASSWORD?.trim() || "////////";
}

function makePasswordHash(password: string, salt: string) {
  return scryptSync(password, salt, 64).toString("hex");
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return { salt, hash: makePasswordHash(password, salt) };
}

export function verifyPassword(password: string, hash: string | null, salt: string | null) {
  if (!hash || !salt) return false;
  const actual = Buffer.from(makePasswordHash(password, salt), "hex");
  const expected = Buffer.from(hash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function ensurePassword(settings: typeof botSettingsTable.$inferSelect) {
  if (settings.passwordHash && settings.passwordSalt) return settings;
  const password = hashPassword(defaultPassword());
  const [updated] = await db
    .update(botSettingsTable)
    .set({ passwordHash: password.hash, passwordSalt: password.salt })
    .where(eq(botSettingsTable.id, settings.id))
    .returning();
  return updated;
}

function issueSession(res: Response) {
  const token = randomUUID();
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_MS,
    path: "/",
  });
}

function sessionToken(req: Request) {
  return req.cookies?.[SESSION_COOKIE] as string | undefined;
}

export function isAdminAuthenticated(req: Request) {
  const token = sessionToken(req);
  if (!token) return false;
  const expiresAt = sessions.get(token);
  if (!expiresAt) return false;
  if (expiresAt < Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (isAdminAuthenticated(req)) {
    next();
    return;
  }
  res.status(401).json({ error: "Admin login required" });
}

export function clearSession(req: Request, res: Response) {
  const token = sessionToken(req);
  if (token) sessions.delete(token);
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}

export async function authenticate(
  password: string,
  res: Response,
  req?: Request,
) {
  const settings = await getOrCreateSettings();
  if (!verifyPassword(password, settings.passwordHash, settings.passwordSalt)) {
    return false;
  }
  if (req) clearSession(req, res);
  issueSession(res);
  return true;
}

export async function changePassword(
  oldPassword: string,
  newPassword: string,
  res: Response,
  req?: Request,
) {
  const settings = await getOrCreateSettings();
  if (!verifyPassword(oldPassword, settings.passwordHash, settings.passwordSalt)) {
    return false;
  }
  const password = hashPassword(newPassword);
  await db
    .update(botSettingsTable)
    .set({
      passwordHash: password.hash,
      passwordSalt: password.salt,
      updatedAt: new Date(),
    })
    .where(eq(botSettingsTable.id, settings.id));
  if (req) clearSession(req, res);
  issueSession(res);
  return true;
}