import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    const householdCount = await prisma.household.count();
    return NextResponse.json(
      { authenticated: false, needsSetup: householdCount === 0 },
      { status: 401 }
    );
  }

  const members = await prisma.membership.findMany({
    where: { householdId: auth.householdId },
    include: {
      user: {
        select: { id: true, displayName: true, avatarColor: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    authenticated: true,
    auth,
    members: members.map((m) => ({
      id: m.user.id,
      displayName: m.user.displayName,
      avatarColor: m.user.avatarColor,
      role: m.role,
    })),
  });
}
