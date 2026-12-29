import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  getMockSmartHomeEntities,
  getMockWeatherSnapshot,
  getProviderCapability,
} from "@/lib/integrations";
import { publishHouseholdEvent } from "@/lib/sse";
import { CreateIntegrationSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const connections = await prisma.integrationConnection.findMany({
    where: { householdId: auth.householdId },
    orderBy: { createdAt: "asc" },
  });

  const weatherConn = connections.find((c) => c.provider === "WEATHER");
  const haConn = connections.find((c) => c.provider === "HOME_ASSISTANT");

  return NextResponse.json({
    connections: connections.map((c) => ({
      id: c.id,
      provider: c.provider,
      label: c.label,
      status: c.status,
      mode: c.mode,
      lastSyncAt: c.lastSyncAt,
      lastError: c.lastError,
    })),
    weatherPreview:
      weatherConn?.mode === "MOCK" ? getMockWeatherSnapshot("Stockholm") : null,
    smartHomePreview:
      haConn?.mode === "MOCK" ? getMockSmartHomeEntities() : [],
  });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || auth.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = CreateIntegrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid integration payload" }, { status: 400 });
  }

  const cap = getProviderCapability(parsed.data.provider, parsed.data.mode);

  const connection = await prisma.integrationConnection.create({
    data: {
      householdId: auth.householdId,
      provider: parsed.data.provider,
      label: parsed.data.label,
      mode: parsed.data.mode,
      status: cap.status,
      configJson: JSON.stringify(parsed.data.config),
      lastError: cap.status === "DISCONNECTED" ? cap.message : null,
    },
  });

  publishHouseholdEvent(auth.householdId, "integration.updated", connection.id);
  return NextResponse.json({ connection, capability: cap }, { status: 201 });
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

  await prisma.integrationConnection.deleteMany({
    where: { id, householdId: auth.householdId },
  });
  publishHouseholdEvent(auth.householdId, "integration.updated", id);
  return NextResponse.json({ ok: true });
}
