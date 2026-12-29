import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { FitnessSummarySchema, HealthConsentSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [consents, allSummaries] = await Promise.all([
    prisma.healthConsent.findMany({
      where: { householdId: auth.householdId },
      select: {
        id: true,
        userId: true,
        provider: true,
        shareSummary: true,
        revokedAt: true,
      },
    }),
    prisma.fitnessSummary.findMany({
      where: { householdId: auth.householdId },
      include: { user: { select: { id: true, displayName: true } } },
      orderBy: { summaryDate: "desc" },
      take: 30,
    }),
  ]);

  const sharedUserIds = new Set(
    consents.filter((c) => c.shareSummary && !c.revokedAt).map((c) => c.userId)
  );

  // Only show summaries for the signed-in user or users who explicitly consented to share
  const summaries = allSummaries.filter(
    (s) => s.userId === auth.userId || sharedUserIds.has(s.userId)
  );

  return NextResponse.json({
    consents: consents.filter((c) => c.userId === auth.userId || auth.role === "ADMIN"),
    summaries,
  });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);

  if (body?.kind === "consent") {
    const parsed = HealthConsentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid consent payload" }, { status: 400 });
    }
    const consent = await prisma.healthConsent.upsert({
      where: {
        householdId_userId_provider: {
          householdId: auth.householdId,
          userId: auth.userId,
          provider: parsed.data.provider,
        },
      },
      create: {
        householdId: auth.householdId,
        userId: auth.userId,
        provider: parsed.data.provider,
        shareSummary: parsed.data.shareSummary,
        revokedAt: parsed.data.shareSummary ? null : new Date(),
      },
      update: {
        shareSummary: parsed.data.shareSummary,
        revokedAt: parsed.data.shareSummary ? null : new Date(),
      },
    });
    return NextResponse.json({ consent });
  }

  const parsed = FitnessSummarySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid fitness summary" }, { status: 400 });
  }

  const summary = await prisma.fitnessSummary.upsert({
    where: {
      householdId_userId_summaryDate: {
        householdId: auth.householdId,
        userId: auth.userId,
        summaryDate: parsed.data.summaryDate,
      },
    },
    create: {
      householdId: auth.householdId,
      userId: auth.userId,
      summaryDate: parsed.data.summaryDate,
      steps: parsed.data.steps,
      activeMin: parsed.data.activeMin,
      source: parsed.data.source,
    },
    update: {
      steps: parsed.data.steps,
      activeMin: parsed.data.activeMin,
      source: parsed.data.source,
    },
  });

  return NextResponse.json({ summary }, { status: 201 });
}
