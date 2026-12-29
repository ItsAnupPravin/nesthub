import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { CreateNoticeSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const notices = await prisma.notice.findMany({
    where: { householdId: auth.householdId },
    orderBy: [{ pinned: "desc" }, { createdAt: "desc" }],
  });
  return NextResponse.json({ notices });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateNoticeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid notice payload" }, { status: 400 });
  }

  const notice = await prisma.notice.create({
    data: {
      householdId: auth.householdId,
      title: parsed.data.title,
      body: parsed.data.body,
      pinned: parsed.data.pinned,
    },
  });

  publishHouseholdEvent(auth.householdId, "daily.updated", notice.id);
  return NextResponse.json({ notice }, { status: 201 });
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

  await prisma.notice.deleteMany({
    where: { id, householdId: auth.householdId },
  });
  publishHouseholdEvent(auth.householdId, "daily.updated", id);
  return NextResponse.json({ ok: true });
}
