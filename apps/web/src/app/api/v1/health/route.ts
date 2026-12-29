import { NextResponse } from "next/server";
import { ensureSqliteWal, prisma } from "@/lib/db";

export async function GET() {
  try {
    await ensureSqliteWal();
    const journalMode = await prisma.$queryRawUnsafe<Array<{ journal_mode: string }>>(
      "PRAGMA journal_mode;"
    );
    const householdCount = await prisma.household.count();

    return NextResponse.json({
      ok: true,
      db: "sqlite",
      journalMode: journalMode[0]?.journal_mode ?? "unknown",
      needsSetup: householdCount === 0,
      time: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Health check failed:", err);
    return NextResponse.json({ ok: false, error: "Database unavailable" }, { status: 500 });
  }
}
