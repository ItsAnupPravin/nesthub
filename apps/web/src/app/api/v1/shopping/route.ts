import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { CreateShoppingItemSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const items = await prisma.shoppingItem.findMany({
    where: { householdId: auth.householdId },
    orderBy: [{ checked: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateShoppingItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid shopping item" }, { status: 400 });
  }

  const item = await prisma.shoppingItem.create({
    data: {
      householdId: auth.householdId,
      name: parsed.data.name,
      category: parsed.data.category,
      quantity: parsed.data.quantity,
    },
  });

  publishHouseholdEvent(auth.householdId, "daily.updated", item.id);
  return NextResponse.json({ item }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body?.id || typeof body.checked !== "boolean") {
    return NextResponse.json({ error: "Missing id or checked" }, { status: 400 });
  }

  const existing = await prisma.shoppingItem.findFirst({
    where: { id: String(body.id), householdId: auth.householdId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  const item = await prisma.shoppingItem.update({
    where: { id: existing.id },
    data: { checked: body.checked },
  });

  publishHouseholdEvent(auth.householdId, "daily.updated", item.id);
  return NextResponse.json({ item });
}

export async function DELETE(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    await prisma.shoppingItem.deleteMany({
      where: { householdId: auth.householdId, checked: true },
    });
  } else {
    await prisma.shoppingItem.deleteMany({
      where: { id, householdId: auth.householdId },
    });
  }

  publishHouseholdEvent(auth.householdId, "daily.updated");
  return NextResponse.json({ ok: true });
}
