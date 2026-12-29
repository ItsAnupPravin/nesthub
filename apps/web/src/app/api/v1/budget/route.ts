import { NextRequest, NextResponse } from "next/server";
import { canViewPrivateRecords, getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { CreateExpenseSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canViewPrivateRecords(auth)) {
    return NextResponse.json({ error: "Private budget requires Adult or Admin role" }, { status: 403 });
  }

  const expenses = await prisma.budgetExpense.findMany({
    where: { householdId: auth.householdId },
    orderBy: { expenseDate: "desc" },
  });

  const totalSek = expenses.reduce((sum, e) => sum + e.amountSek, 0);
  return NextResponse.json({ expenses, totalSek });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canViewPrivateRecords(auth)) {
    return NextResponse.json({ error: "Private budget requires Adult or Admin role" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateExpenseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid expense payload" }, { status: 400 });
  }

  const expense = await prisma.budgetExpense.create({
    data: {
      householdId: auth.householdId,
      category: parsed.data.category,
      description: parsed.data.description,
      amountSek: parsed.data.amountSek,
      expenseDate: parsed.data.expenseDate,
    },
  });

  publishHouseholdEvent(auth.householdId, "daily.updated", expense.id);
  return NextResponse.json({ expense }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canViewPrivateRecords(auth)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  await prisma.budgetExpense.deleteMany({
    where: { id, householdId: auth.householdId },
  });
  publishHouseholdEvent(auth.householdId, "daily.updated", id);
  return NextResponse.json({ ok: true });
}
