import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || auth.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const [
    household,
    events,
    tasks,
    projects,
    chores,
    routines,
    recipes,
    mealPlans,
    shopping,
    notices,
    maintenance,
    expenses,
    automations,
    auditLogs,
  ] = await Promise.all([
    prisma.household.findUnique({ where: { id: auth.householdId } }),
    prisma.calendarEvent.findMany({ where: { householdId: auth.householdId } }),
    prisma.task.findMany({ where: { householdId: auth.householdId }, include: { schedule: true } }),
    prisma.project.findMany({ where: { householdId: auth.householdId } }),
    prisma.choreDefinition.findMany({ where: { householdId: auth.householdId } }),
    prisma.routine.findMany({ where: { householdId: auth.householdId } }),
    prisma.recipe.findMany({ where: { householdId: auth.householdId } }),
    prisma.mealPlan.findMany({ where: { householdId: auth.householdId } }),
    prisma.shoppingItem.findMany({ where: { householdId: auth.householdId } }),
    prisma.notice.findMany({ where: { householdId: auth.householdId } }),
    prisma.maintenanceItem.findMany({ where: { householdId: auth.householdId } }),
    prisma.budgetExpense.findMany({ where: { householdId: auth.householdId } }),
    prisma.automationRule.findMany({ where: { householdId: auth.householdId } }),
    prisma.auditEntry.findMany({
      where: { householdId: auth.householdId },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    version: "1.0-phase6",
    household,
    data: {
      events,
      tasks,
      projects,
      chores,
      routines,
      recipes,
      mealPlans,
      shopping,
      notices,
      maintenance,
      expenses,
      automations,
      auditLogs,
    },
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="nesthub-export-${new Date()
        .toISOString()
        .slice(0, 10)}.json"`,
    },
  });
}
