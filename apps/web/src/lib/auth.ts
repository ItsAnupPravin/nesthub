import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { prisma, ensureSqliteWal } from "./db";

export const SESSION_COOKIE_NAME = "nesthub_session";
const SESSION_TTL_DAYS = 14;

export interface AuthContext {
  householdId: string;
  householdName: string;
  householdTimezone: string;
  userId: string | null;
  displayName: string;
  role: "ADMIN" | "ADULT" | "CHILD" | "SHARED_DISPLAY";
  deviceId?: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string, householdId: string) {
  await ensureSqliteWal();
  const token = generateOpaqueToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      householdId,
      expiresAt,
    },
  });

  return { token, expiresAt };
}

export async function getAuthContext(req?: NextRequest): Promise<AuthContext | null> {
  await ensureSqliteWal();

  // 1. Check Bearer device token first if provided
  const authHeader = req?.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const rawToken = authHeader.slice(7).trim();
    if (rawToken) {
      const device = await prisma.device.findUnique({
        where: { tokenHash: hashToken(rawToken) },
        include: { household: true },
      });
      if (device && !device.revokedAt) {
        await prisma.device.update({
          where: { id: device.id },
          data: { lastSeenAt: new Date() },
        });
        return {
          householdId: device.householdId,
          householdName: device.household.name,
          householdTimezone: device.household.timezone,
          userId: null,
          displayName: device.name,
          role: device.scope === "SHARED_DISPLAY" ? "SHARED_DISPLAY" : "ADULT",
          deviceId: device.id,
        };
      }
    }
    return null;
  }

  // 2. Check HTTP-only session cookie
  const cookieStore = req ? req.cookies : await cookies();
  const rawSession = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawSession) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(rawSession) },
    include: {
      user: {
        include: {
          memberships: true,
        },
      },
      household: true,
    },
  });

  if (!session || session.expiresAt < new Date()) {
    return null;
  }

  const membership = session.user.memberships.find(
    (m) => m.householdId === session.householdId
  );
  if (!membership) return null;

  const role =
    membership.role === "ADMIN" || membership.role === "ADULT" || membership.role === "CHILD"
      ? membership.role
      : "ADULT";

  return {
    householdId: session.householdId,
    householdName: session.household.name,
    householdTimezone: session.household.timezone,
    userId: session.userId,
    displayName: session.user.displayName,
    role,
  };
}

export function canViewPrivateRecords(auth: AuthContext): boolean {
  return auth.role === "ADMIN" || auth.role === "ADULT";
}
