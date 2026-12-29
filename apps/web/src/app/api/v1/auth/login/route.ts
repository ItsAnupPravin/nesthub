import { NextRequest, NextResponse } from "next/server";
import { ensureSqliteWal, prisma } from "@/lib/db";
import { createSession, SESSION_COOKIE_NAME, verifyPassword } from "@/lib/auth";
import { LoginSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  await ensureSqliteWal();
  const body = await req.json().catch(() => null);
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid credentials payload" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      memberships: {
        include: { household: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  const primaryMembership = user.memberships[0];
  if (!primaryMembership) {
    return NextResponse.json({ error: "User has no household membership" }, { status: 403 });
  }

  const session = await createSession(user.id, primaryMembership.householdId);
  const res = NextResponse.json({
    user: {
      id: user.id,
      displayName: user.displayName,
      email: user.email,
      role: primaryMembership.role,
    },
    household: {
      id: primaryMembership.household.id,
      name: primaryMembership.household.name,
      timezone: primaryMembership.household.timezone,
    },
  });

  res.cookies.set(SESSION_COOKIE_NAME, session.token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: session.expiresAt,
  });

  return res;
}
