import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { CreateRoutineSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = new Date().toISOString().slice(0, 10);
  const routines = await prisma.routine.findMany({
    where: { householdId: auth.householdId },
    include: { occurrences: { where: { occurrenceDate: today } } },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    routines: routines.map((r) => ({
      id: r.id,
      title: r.title,
      timeOfDay: r.timeOfDay,
      steps: JSON.parse(r.stepsJson) as string[],
      completedToday: r.occurrences.some((o) => o.completed),
    })),
    today,
  });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (body?.toggleRoutineId) {
    const routine = await prisma.routine.findFirst({
      where: { id: String(body.toggleRoutineId), householdId: auth.householdId },
    });
    if (!routine) {
      return NextResponse.json({ error: "Routine not found" }, { status: 404 });
    }
    const today = new Date().toISOString().slice(0, 10);
    const existing = await prisma.routineOccurrence.findUnique({
      where: { routineId_occurrenceDate: { routineId: routine.id, occurrenceDate: today } },
    });
    if (existing) {
      await prisma.routineOccurrence.delete({ where: { id: existing.id } });
    } else {
      await prisma.routineOccurrence.create({
        data: { routineId: routine.id, occurrenceDate: today, completed: true },
      });
    }
    publishHouseholdEvent(auth.householdId, "daily.updated", routine.id);
    return NextResponse.json({ ok: true });
  }

  const parsed = CreateRoutineSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid routine payload" }, { status: 400 });
  }

  const routine = await prisma.routine.create({
    data: {
      householdId: auth.householdId,
      title: parsed.data.title,
      timeOfDay: parsed.data.timeOfDay,
      stepsJson: JSON.stringify(parsed.data.steps),
    },
  });

  publishHouseholdEvent(auth.householdId, "daily.updated", routine.id);
  return NextResponse.json({ routine }, { status: 201 });
}
