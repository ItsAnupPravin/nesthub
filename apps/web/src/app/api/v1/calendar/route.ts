import { NextRequest, NextResponse } from "next/server";
import { canViewPrivateRecords, getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { expandRecurringOccurrences, RecurrenceFreq } from "@/lib/recurrence";
import { publishHouseholdEvent } from "@/lib/sse";
import { CreateCalendarEventSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const fromParam = req.nextUrl.searchParams.get("from");
  const toParam = req.nextUrl.searchParams.get("to");
  const includePrivate = canViewPrivateRecords(auth);

  const fromDate = fromParam ? new Date(fromParam) : undefined;
  const toDate = toParam ? new Date(toParam) : undefined;

  const rangeStart =
    fromDate && !Number.isNaN(fromDate.getTime())
      ? fromDate
      : new Date(Date.now() - 14 * 86400_000);
  const rangeEnd =
    toDate && !Number.isNaN(toDate.getTime())
      ? toDate
      : new Date(Date.now() + 45 * 86400_000);

  const [rawEvents, scheduledTasks] = await Promise.all([
    prisma.calendarEvent.findMany({
      where: {
        householdId: auth.householdId,
        ...(includePrivate ? {} : { isPrivate: false }),
        OR: [
          { rrule: { not: null } },
          {
            AND: [
              { endAt: { gte: rangeStart } },
              { startAt: { lte: rangeEnd } },
            ],
          },
        ],
      },
      orderBy: { startAt: "asc" },
    }),
    prisma.task.findMany({
      where: {
        householdId: auth.householdId,
        ...(includePrivate ? {} : { isPrivate: false }),
        schedule:
          fromDate || toDate
            ? {
                is: {
                  scheduledAt: {
                    ...(fromDate && !Number.isNaN(fromDate.getTime()) ? { gte: fromDate } : {}),
                    ...(toDate && !Number.isNaN(toDate.getTime()) ? { lte: toDate } : {}),
                  },
                },
              }
            : { isNot: null },
      },
      include: {
        schedule: true,
        assignee: {
          select: { id: true, displayName: true, avatarColor: true },
        },
      },
      orderBy: { schedule: { scheduledAt: "asc" } },
    }),
  ]);

  const events = rawEvents.flatMap((ev) => {
    if (!ev.rrule) return [ev];
    const freq = ev.rrule as RecurrenceFreq;
    return expandRecurringOccurrences({
      startAt: ev.startAt,
      endAt: ev.endAt,
      rrule: freq,
      timezone: ev.timezone,
      rangeStart,
      rangeEnd,
    }).map((occ) => ({
      ...ev,
      startAt: occ.startAt,
      endAt: occ.endAt,
      occurrenceStartAt: occ.startAt.toISOString(),
    }));
  });

  return NextResponse.json({ events, scheduledTasks });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateCalendarEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid calendar event payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const event = await prisma.calendarEvent.create({
    data: {
      householdId: auth.householdId,
      createdById: auth.userId,
      title: data.title,
      description: data.description,
      location: data.location,
      startAt: new Date(data.startAt),
      endAt: new Date(data.endAt),
      allDay: data.allDay,
      timezone: data.timezone,
      rrule: data.rrule ?? null,
      color: data.color,
      isPrivate: data.isPrivate,
    },
  });

  await prisma.auditEntry.create({
    data: {
      householdId: auth.householdId,
      actorUserId: auth.userId,
      action: "EVENT_CREATED",
      entityType: "CalendarEvent",
      entityId: event.id,
    },
  });

  publishHouseholdEvent(auth.householdId, "calendar.created", event.id);
  return NextResponse.json({ event }, { status: 201 });
}
