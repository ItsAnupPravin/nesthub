import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CreatePairCodeSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [devices, pairCodes] = await Promise.all([
    prisma.device.findMany({
      where: { householdId: auth.householdId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        kind: true,
        scope: true,
        lastSeenAt: true,
        revokedAt: true,
        createdAt: true,
      },
    }),
    auth.role === "ADMIN"
      ? prisma.pairCode.findMany({
          where: {
            householdId: auth.householdId,
            usedAt: null,
            expiresAt: { gt: new Date() },
          },
          orderBy: { createdAt: "desc" },
          select: { id: true, code: true, scope: true, expiresAt: true },
        })
      : Promise.resolve([]),
  ]);

  return NextResponse.json({ devices, pairCodes });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || auth.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = CreatePairCodeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid pair code request" }, { status: 400 });
  }

  const code = crypto.randomBytes(3).toString("hex").toUpperCase();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  const pairCode = await prisma.pairCode.create({
    data: {
      householdId: auth.householdId,
      code,
      scope: parsed.data.scope,
      expiresAt,
    },
    select: { id: true, code: true, scope: true, expiresAt: true },
  });

  return NextResponse.json({ pairCode }, { status: 201 });
}
