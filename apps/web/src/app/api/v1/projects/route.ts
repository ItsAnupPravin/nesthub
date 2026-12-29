import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { CreateProjectSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const projects = await prisma.project.findMany({
    where: { householdId: auth.householdId },
    include: {
      tasks: {
        select: { id: true, status: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateProjectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid project payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const project = await prisma.project.create({
    data: {
      householdId: auth.householdId,
      name: parsed.data.name,
      description: parsed.data.description,
      color: parsed.data.color,
    },
  });

  publishHouseholdEvent(auth.householdId, "project.created", project.id);
  return NextResponse.json({ project }, { status: 201 });
}
