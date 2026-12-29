import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { CompleteChoreSchema } from "@/lib/validation";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const chore = await prisma.choreDefinition.findFirst({
    where: { id, householdId: auth.householdId, active: true },
  });
  if (!chore) {
    return NextResponse.json({ error: "Chore not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = CompleteChoreSchema.safeParse({
    occurrenceDate: body.occurrenceDate ?? new Date().toISOString().slice(0, 10),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid occurrenceDate" }, { status: 400 });
  }

  const { occurrenceDate } = parsed.data;
  const targetUserId = chore.assigneeId ?? auth.userId;

  const existing = await prisma.choreCompletion.findUnique({
    where: {
      choreId_occurrenceDate: {
        choreId: chore.id,
        occurrenceDate,
      },
    },
  });

  if (existing) {
    return NextResponse.json({ completion: existing, alreadyCompleted: true });
  }

  const completion = await prisma.$transaction(async (tx) => {
    const created = await tx.choreCompletion.create({
      data: {
        choreId: chore.id,
        userId: targetUserId,
        occurrenceDate,
        pointsAwarded: chore.points,
      },
    });
    await tx.rewardLedger.create({
      data: {
        householdId: auth.householdId,
        userId: targetUserId,
        delta: chore.points,
        reason: `Completed chore: ${chore.title} (${occurrenceDate})`,
      },
    });
    return created;
  });

  publishHouseholdEvent(auth.householdId, "daily.updated", chore.id);
  return NextResponse.json({ completion, alreadyCompleted: false }, { status: 201 });
}
