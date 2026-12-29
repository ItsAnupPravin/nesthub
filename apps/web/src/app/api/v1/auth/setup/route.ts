import { NextRequest, NextResponse } from "next/server";
import { ensureSqliteWal, prisma } from "@/lib/db";
import { createSession, hashPassword, SESSION_COOKIE_NAME } from "@/lib/auth";
import { SetupSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  await ensureSqliteWal();

  const existingHouseholds = await prisma.household.count();
  if (existingHouseholds > 0) {
    return NextResponse.json(
      { error: "Household is already initialized. Please sign in." },
      { status: 409 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = SetupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid setup payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { householdName, timezone, displayName, email, password } = parsed.data;
  const passwordHash = hashPassword(password);

  const result = await prisma.$transaction(async (tx) => {
    const household = await tx.household.create({
      data: { name: householdName, timezone },
    });

    const user = await tx.user.create({
      data: {
        email: email.toLowerCase(),
        displayName,
        passwordHash,
      },
    });

    await tx.membership.create({
      data: {
        householdId: household.id,
        userId: user.id,
        role: "ADMIN",
      },
    });

    await tx.auditEntry.create({
      data: {
        householdId: household.id,
        actorUserId: user.id,
        action: "HOUSEHOLD_CREATED",
        entityType: "Household",
        entityId: household.id,
      },
    });

    return { household, user };
  });

  const session = await createSession(result.user.id, result.household.id);

  const res = NextResponse.json(
    {
      household: {
        id: result.household.id,
        name: result.household.name,
        timezone: result.household.timezone,
      },
      user: {
        id: result.user.id,
        displayName: result.user.displayName,
        email: result.user.email,
        role: "ADMIN",
      },
    },
    { status: 201 }
  );

  res.cookies.set(SESSION_COOKIE_NAME, session.token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: session.expiresAt,
  });

  return res;
}
