import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  walInitialized?: boolean;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Ensures SQLite runs in WAL mode with foreign keys enabled.
 * Safe to call multiple times; runs once per process.
 */
export async function ensureSqliteWal(): Promise<void> {
  if (globalForPrisma.walInitialized) return;
  await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
  await prisma.$executeRawUnsafe("PRAGMA foreign_keys = ON;");
  globalForPrisma.walInitialized = true;
}
