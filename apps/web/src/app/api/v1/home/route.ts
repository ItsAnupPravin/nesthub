import { NextRequest, NextResponse } from "next/server";
import { canViewPrivateRecords, getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getMockWeatherSnapshot } from "@/lib/integrations";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);

  const includePrivate = canViewPrivateRecords(auth);

  const todayIso = now.toISOString().slice(0, 10);

  const [nextEvent, todayEvents, scheduledTasks, ambientPhotos, tonightDinner, weatherConn] = await Promise.all([
    prisma.calendarEvent.findFirst({
      where: {
        householdId: auth.householdId,
        endAt: { gte: now },
        ...(includePrivate ? {} : { isPrivate: false }),
      },
      orderBy: { startAt: "asc" },
    }),
    prisma.calendarEvent.findMany({
      where: {
        householdId: auth.householdId,
        startAt: { lte: endOfDay },
        endAt: { gte: startOfDay },
        ...(includePrivate ? {} : { isPrivate: false }),
      },
      orderBy: { startAt: "asc" },
      take: 8,
    }),
    prisma.task.findMany({
      where: {
        householdId: auth.householdId,
        ...(includePrivate ? {} : { isPrivate: false }),
        schedule: {
          scheduledAt: {
            gte: startOfDay,
            lte: endOfDay,
          },
        },
      },
      include: {
        schedule: true,
        assignee: {
          select: { id: true, displayName: true, avatarColor: true },
        },
      },
      orderBy: [{ status: "asc" }, { schedule: { scheduledAt: "asc" } }],
      take: 12,
    }),
    prisma.photo.findMany({
      where: {
        householdId: auth.householdId,
        showInAmbient: true,
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true },
      take: 25,
    }),
    prisma.mealPlan.findFirst({
      where: {
        householdId: auth.householdId,
        mealDate: todayIso,
        slot: "DINNER",
      },
    }),
    prisma.integrationConnection.findFirst({
      where: { householdId: auth.householdId, provider: "WEATHER" },
    }),
  ]);

  const weather =
    weatherConn?.mode === "MOCK"
      ? getMockWeatherSnapshot("Stockholm")
      : null;

  return NextResponse.json({
    household: {
      id: auth.householdId,
      name: auth.householdName,
      timezone: auth.householdTimezone,
    },
    nextEvent,
    todayEvents,
    todayTasks: scheduledTasks,
    photos: ambientPhotos,
    tonightDinner,
    weather,
    serverTime: now.toISOString(),
  });
}
