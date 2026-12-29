import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.photo.findFirst({
    where: { id, householdId: auth.householdId },
  });

  if (!existing) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  const root = path.resolve(process.cwd(), "../../uploads");
  const target = path.resolve(root, existing.storagePath);
  if (target.startsWith(root + path.sep)) {
    await fs.unlink(target).catch(() => undefined);
  }

  await prisma.photo.delete({ where: { id: existing.id } });
  publishHouseholdEvent(auth.householdId, "photo.deleted", existing.id);
  return NextResponse.json({ ok: true });
}
