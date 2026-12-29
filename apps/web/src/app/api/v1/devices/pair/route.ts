import { NextRequest, NextResponse } from "next/server";
import { generateOpaqueToken, hashToken } from "@/lib/auth";
import { ensureSqliteWal, prisma } from "@/lib/db";
import { RedeemPairCodeSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  await ensureSqliteWal();
  const body = await req.json().catch(() => null);
  const parsed = RedeemPairCodeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid pairing payload" }, { status: 400 });
  }

  const codeUpper = parsed.data.code.toUpperCase();
  const pairCode = await prisma.pairCode.findUnique({
    where: { code: codeUpper },
  });

  if (!pairCode || pairCode.usedAt || pairCode.expiresAt < new Date()) {
    return NextResponse.json({ error: "Pairing code is invalid or expired" }, { status: 400 });
  }

  const rawToken = generateOpaqueToken();
  const tokenHash = hashToken(rawToken);

  const device = await prisma.$transaction(async (tx) => {
    await tx.pairCode.update({
      where: { id: pairCode.id },
      data: { usedAt: new Date() },
    });

    return tx.device.create({
      data: {
        householdId: pairCode.householdId,
        name: parsed.data.deviceName,
        kind: parsed.data.kind,
        scope: pairCode.scope,
        tokenHash,
        lastSeenAt: new Date(),
      },
      select: {
        id: true,
        name: true,
        kind: true,
        scope: true,
        createdAt: true,
      },
    });
  });

  return NextResponse.json({ device, token: rawToken }, { status: 201 });
}
