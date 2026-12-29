import { NextRequest, NextResponse } from "next/server";
import { canViewPrivateRecords, getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { CreateTaskSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const scope = req.nextUrl.searchParams.get("scope"); // "backlog" | "scheduled" | null
  const includePrivate = canViewPrivateRecords(auth);

  const tasks = await prisma.task.findMany({
    where: {
      householdId: auth.householdId,
      ...(includePrivate ? {} : { isPrivate: false }),
      ...(scope === "backlog" ? { schedule: { is: null } } : {}),
      ...(scope === "scheduled" ? { schedule: { isNot: null } } : {}),
    },
    include: {
      schedule: true,
      project: { select: { id: true, name: true, color: true } },
      assignee: {
        select: { id: true, displayName: true, avatarColor: true },
      },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ tasks });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid task payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Ensure assignee belongs to the same household if provided
  if (data.assigneeId) {
    const member = await prisma.membership.findUnique({
      where: {
        householdId_userId: {
          householdId: auth.householdId,
          userId: data.assigneeId,
        },
      },
    });
    if (!member) {
      return NextResponse.json({ error: "Assignee is not in this household" }, { status: 400 });
    }
  }

  const task = await prisma.task.create({
    data: {
      householdId: auth.householdId,
      createdById: auth.userId,
      assigneeId: data.assigneeId ?? null,
      projectId: data.projectId ?? null,
      title: data.title,
      notes: data.notes,
      priority: data.priority,
      durationMin: data.durationMin,
      dueAt: data.dueAt ? new Date(data.dueAt) : null,
      isPrivate: data.isPrivate,
      ...(data.scheduledAt
        ? {
            schedule: {
              create: {
                scheduledAt: new Date(data.scheduledAt),
                durationMin: data.durationMin,
                timezone: data.timezone ?? auth.householdTimezone,
              },
            },
          }
        : {}),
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
      action: "TASK_CREATED",
      entityType: "Task",
      entityId: task.id,
    },
  });

  publishHouseholdEvent(auth.householdId, "task.created", task.id);
  return NextResponse.json({ task }, { status: 201 });
}
