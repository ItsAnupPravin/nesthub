import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { CreateMaintenanceSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const items = await prisma.maintenanceItem.findMany({
    where: { householdId: auth.householdId },
    orderBy: { nextDueDate: "asc" },
  });
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateMaintenanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid maintenance item" }, { status: 400 });
  }

  const item = await prisma.maintenanceItem.create({
    data: {
      householdId: auth.householdId,
      title: parsed.data.title,
      intervalDays: parsed.data.intervalDays,
      nextDueDate: parsed.data.nextDueDate,
      notes: parsed.data.notes,
    },
  });

  publishHouseholdEvent(auth.householdId, "daily.updated", item.id);
  return NextResponse.json({ item }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  await prisma.maintenanceItem.deleteMany({
    where: { id, householdId: auth.householdId },
  });
  publishHouseholdEvent(auth.householdId, "daily.updated", id);
  return NextResponse.json({ ok: true });
}
