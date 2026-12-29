import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AutomationRuleSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rules = await prisma.automationRule.findMany({
    where: { householdId: auth.householdId },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ rules });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || auth.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = AutomationRuleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid automation rule" }, { status: 400 });
  }

  const rule = await prisma.automationRule.create({
    data: {
      householdId: auth.householdId,
      name: parsed.data.name,
      trigger: parsed.data.trigger,
      action: parsed.data.action,
      enabled: parsed.data.enabled,
      quietStart: parsed.data.quietStart,
      quietEnd: parsed.data.quietEnd,
    },
  });

  await prisma.auditEntry.create({
    data: {
      householdId: auth.householdId,
      actorUserId: auth.userId,
      action: "AUTOMATION_CREATED",
      entityType: "AutomationRule",
      entityId: rule.id,
    },
  });

  return NextResponse.json({ rule }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || auth.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  await prisma.automationRule.deleteMany({
    where: { id, householdId: auth.householdId },
  });
  return NextResponse.json({ ok: true });
}
