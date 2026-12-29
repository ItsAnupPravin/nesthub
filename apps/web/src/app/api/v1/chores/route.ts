import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { CreateChoreSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = new Date().toISOString().slice(0, 10);

  const [chores, ledger] = await Promise.all([
    prisma.choreDefinition.findMany({
      where: { householdId: auth.householdId, active: true },
      include: {
        assignee: { select: { id: true, displayName: true, avatarColor: true } },
        completions: { where: { occurrenceDate: today } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.rewardLedger.groupBy({
      by: ["userId"],
      where: { householdId: auth.householdId },
      _sum: { delta: true },
    }),
  ]);

  return NextResponse.json({
    chores,
    pointsByUser: Object.fromEntries(ledger.map((l) => [l.userId, l._sum.delta ?? 0])),
    today,
  });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateChoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid chore payload" }, { status: 400 });
  }

  const chore = await prisma.choreDefinition.create({
    data: {
      householdId: auth.householdId,
      title: parsed.data.title,
      points: parsed.data.points,
      frequency: parsed.data.frequency,
      assigneeId: parsed.data.assigneeId ?? null,
    },
  });

  publishHouseholdEvent(auth.householdId, "daily.updated", chore.id);
  return NextResponse.json({ chore }, { status: 201 });
}
