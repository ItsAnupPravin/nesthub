import { NextRequest, NextResponse } from "next/server";
import { canViewPrivateRecords, getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { UpdateTaskSchema } from "@/lib/validation";

export async function PATCH(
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

  if (existing.isPrivate && !canViewPrivateRecords(auth)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = UpdateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const nextStatus = data.status ?? existing.status;
  const completedAt =
    nextStatus === "DONE"
      ? existing.completedAt ?? new Date()
      : data.status
        ? null
        : existing.completedAt;

  const task = await prisma.task.update({
    where: { id: existing.id },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      ...(data.priority !== undefined ? { priority: data.priority } : {}),
      ...(data.status !== undefined ? { status: data.status, completedAt } : {}),
      ...(data.durationMin !== undefined ? { durationMin: data.durationMin } : {}),
      ...(data.assigneeId !== undefined ? { assigneeId: data.assigneeId } : {}),
      ...(data.projectId !== undefined ? { projectId: data.projectId } : {}),
      ...(data.dueAt !== undefined ? { dueAt: data.dueAt ? new Date(data.dueAt) : null } : {}),
      ...(data.isPrivate !== undefined ? { isPrivate: data.isPrivate } : {}),
      version: { increment: 1 },
    },
    include: {
      schedule: true,
      project: { select: { id: true, name: true, color: true } },
      assignee: {
        select: { id: true, displayName: true, avatarColor: true },
      },
    },
  });

  await prisma.auditEntry.create({
    data: {
      householdId: auth.householdId,
      actorUserId: auth.userId,
      action: "TASK_UPDATED",
      entityType: "Task",
      entityId: task.id,
    },
  });

  publishHouseholdEvent(auth.householdId, "task.updated", task.id);
  return NextResponse.json({ task });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.task.findFirst({
    where: { id, householdId: auth.householdId },
  });

  if (!existing) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  await prisma.task.delete({ where: { id: existing.id } });
  publishHouseholdEvent(auth.householdId, "task.deleted", existing.id);
  return NextResponse.json({ ok: true });
}
