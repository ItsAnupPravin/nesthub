import { NextRequest, NextResponse } from "next/server";
import { getAuthContext, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { CreateMemberSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const members = await prisma.membership.findMany({
    where: { householdId: auth.householdId },
    include: {
      user: {
        select: { id: true, displayName: true, email: true, avatarColor: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    members: members.map((m) => ({
      id: m.user.id,
      displayName: m.user.displayName,
      avatarColor: m.user.avatarColor,
      role: m.role,
      ...(auth.role === "ADMIN" ? { email: m.user.email } : {}),
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || auth.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid member payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { displayName, email, password, role, avatarColor } = parsed.data;
  const normalizedEmail = email.toLowerCase();

  const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existingUser) {
    return NextResponse.json({ error: "Email is already registered" }, { status: 409 });
  }

  const member = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        displayName,
        email: normalizedEmail,
        passwordHash: hashPassword(password),
        avatarColor,
      },
    });
    await tx.membership.create({
      data: {
        householdId: auth.householdId,
        userId: user.id,
        role,
      },
    });
    return user;
  });

  publishHouseholdEvent(auth.householdId, "member.created", member.id);
  return NextResponse.json(
    {
      member: {
        id: member.id,
        displayName: member.displayName,
        avatarColor: member.avatarColor,
        role,
      },
    },
    { status: 201 }
  );
}
