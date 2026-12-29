import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { ScheduleTaskSchema } from "@/lib/validation";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.task.findFirst({
    where: { id, householdId: auth.householdId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = ScheduleTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid schedule payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { scheduledAt, durationMin, timezone, assigneeId } = parsed.data;
  const scheduledDate = new Date(scheduledAt);

  const task = await prisma.$transaction(async (tx) => {
    await tx.taskSchedule.upsert({
      where: { taskId: existing.id },
      create: {
        taskId: existing.id,
        scheduledAt: scheduledDate,
        durationMin,
        timezone,
      },
      update: {
        scheduledAt: scheduledDate,
        durationMin,
        timezone,
      },
    });

    return tx.task.update({
      where: { id: existing.id },
      data: {
        durationMin,
        ...(assigneeId !== undefined ? { assigneeId } : {}),
        version: { increment: 1 },
      },
      include: {
        schedule: true,
        assignee: {
          select: { id: true, displayName: true, avatarColor: true },
        },
      },
    });
  });

  publishHouseholdEvent(auth.householdId, "task.scheduled", task.id);
  return NextResponse.json({ task });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.task.findFirst({
    where: { id, householdId: auth.householdId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  await prisma.taskSchedule.deleteMany({ where: { taskId: existing.id } });
  const task = await prisma.task.update({
    where: { id: existing.id },
    data: { version: { increment: 1 } },
    include: {
      schedule: true,
      assignee: {
        select: { id: true, displayName: true, avatarColor: true },
      },
    },
  });

  publishHouseholdEvent(auth.householdId, "task.unscheduled", task.id);
  return NextResponse.json({ task });
}
