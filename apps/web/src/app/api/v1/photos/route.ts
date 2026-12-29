import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";

const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

function uploadsRoot(): string {
  return path.resolve(process.cwd(), "../../uploads");
}

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const photos = await prisma.photo.findMany({
    where: { householdId: auth.householdId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      mimeType: true,
      sizeBytes: true,
      showInAmbient: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ photos });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await req.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing photo file" }, { status: 400 });
  }

  const ext = ALLOWED_MIME[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: "Unsupported image format. Allowed: JPEG, PNG, WebP." },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Photo size must be between 1 byte and 10 MB." },
      { status: 400 }
    );
  }

  const rawTitle = form.get("title");
  const title =
    typeof rawTitle === "string" && rawTitle.trim().length > 0
      ? rawTitle.trim().slice(0, 120)
      : file.name.replace(/\.[^.]+$/, "").slice(0, 120) || "Family Photo";

  const showInAmbient = form.get("showInAmbient") !== "false";

  const householdDir = path.join(uploadsRoot(), auth.householdId);
  await fs.mkdir(householdDir, { recursive: true });

  const fileId = crypto.randomUUID();
  const safeName = `${fileId}${ext}`;
  const fullPath = path.join(householdDir, safeName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(fullPath, buffer);

  const photo = await prisma.photo.create({
    data: {
      id: fileId,
      householdId: auth.householdId,
      uploadedById: auth.userId,
      title,
      storagePath: path.join(auth.householdId, safeName),
      mimeType: file.type,
      sizeBytes: file.size,
      showInAmbient,
    },
    select: {
      id: true,
      title: true,
      mimeType: true,
      sizeBytes: true,
      showInAmbient: true,
      createdAt: true,
    },
  });

  publishHouseholdEvent(auth.householdId, "photo.created", photo.id);
  return NextResponse.json({ photo }, { status: 201 });
}
