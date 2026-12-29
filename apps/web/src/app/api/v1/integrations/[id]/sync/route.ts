import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getProviderCapability, parseIcsEvents } from "@/lib/integrations";
import { publishHouseholdEvent } from "@/lib/sse";

const SAMPLE_MOCK_ICS = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "BEGIN:VEVENT",
  "UID:mock-ics-event-1",
  "SUMMARY:Mock External School Holiday",
  "DTSTART:20261230",
  "DTEND:20261231",
  "LOCATION:Stockholm",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const conn = await prisma.integrationConnection.findFirst({
    where: { id, householdId: auth.householdId },
  });
  if (!conn) {
    return NextResponse.json({ error: "Integration not found" }, { status: 404 });
  }

  const cap = getProviderCapability(
    conn.provider,
    conn.mode === "LIVE" ? "LIVE" : "MOCK"
  );

  if (cap.status === "DISCONNECTED") {
    await prisma.integrationConnection.update({
      where: { id: conn.id },
      data: { status: "DISCONNECTED", lastError: cap.message },
    });
    return NextResponse.json({ error: cap.message, status: "DISCONNECTED" }, { status: 400 });
  }

  let importedCount = 0;

  if (conn.provider === "ICS_CALENDAR") {
    let icsText = SAMPLE_MOCK_ICS;
    if (conn.mode === "LIVE") {
      const cfg = JSON.parse(conn.configJson) as { url?: string };
      if (!cfg.url) {
        return NextResponse.json({ error: "Missing ICS feed url" }, { status: 400 });
      }
      const res = await fetch(cfg.url, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) {
        await prisma.integrationConnection.update({
          where: { id: conn.id },
          data: { status: "ERROR", lastError: `HTTP ${res.status}` },
        });
        return NextResponse.json({ error: `ICS fetch failed (${res.status})` }, { status: 502 });
      }
      icsText = await res.text();
    }

    const parsed = parseIcsEvents(icsText);
    for (const ev of parsed) {
      await prisma.calendarEvent.upsert({
        where: {
          householdId_sourceId_externalId: {
            householdId: auth.householdId,
            sourceId: conn.id,
            externalId: ev.externalId,
          },
        },
        create: {
          householdId: auth.householdId,
          createdById: auth.userId,
          sourceId: conn.id,
          externalId: ev.externalId,
          readOnly: true,
          title: ev.title,
          location: ev.location,
          startAt: ev.startAt,
          endAt: ev.endAt,
          allDay: ev.allDay,
          timezone: auth.householdTimezone,
        },
        update: {
          title: ev.title,
          location: ev.location,
          startAt: ev.startAt,
          endAt: ev.endAt,
          allDay: ev.allDay,
        },
      });
      importedCount++;
    }
  }

  await prisma.integrationConnection.update({
    where: { id: conn.id },
    data: {
      status: cap.status,
      lastSyncAt: new Date(),
      lastError: null,
    },
  });

  publishHouseholdEvent(auth.householdId, "integration.updated", conn.id);
  return NextResponse.json({ ok: true, status: cap.status, importedCount });
}
