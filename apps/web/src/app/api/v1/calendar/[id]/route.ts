import { NextRequest, NextResponse } from "next/server";
import { canViewPrivateRecords, getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { UpdateCalendarEventSchema } from "@/lib/validation";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.calendarEvent.findFirst({
    where: { id, householdId: auth.householdId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }
  if (existing.isPrivate && !canViewPrivateRecords(auth)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = UpdateCalendarEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const event = await prisma.calendarEvent.update({
    where: { id: existing.id },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.location !== undefined ? { location: data.location } : {}),
      ...(data.startAt !== undefined ? { startAt: new Date(data.startAt) } : {}),
      ...(data.endAt !== undefined ? { endAt: new Date(data.endAt) } : {}),
      ...(data.allDay !== undefined ? { allDay: data.allDay } : {}),
      ...(data.timezone !== undefined ? { timezone: data.timezone } : {}),
      ...(data.rrule !== undefined ? { rrule: data.rrule } : {}),
      ...(data.color !== undefined ? { color: data.color } : {}),
      ...(data.isPrivate !== undefined ? { isPrivate: data.isPrivate } : {}),
      version: { increment: 1 },
    },
  });

  publishHouseholdEvent(auth.householdId, "calendar.updated", event.id);
  return NextResponse.json({ event });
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
  const existing = await prisma.calendarEvent.findFirst({
    where: { id, householdId: auth.householdId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  await prisma.calendarEvent.delete({ where: { id: existing.id } });
  publishHouseholdEvent(auth.householdId, "calendar.deleted", existing.id);
  return NextResponse.json({ ok: true });
}
