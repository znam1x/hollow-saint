import { PrismaClient } from "@prisma/client";
import { getEnv } from "./env";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** The one and only Prisma client (reused across hot reloads in development). */
export function getDb(): PrismaClient {
  if (!globalForPrisma.prisma) {
    getEnv(); // validates env before connecting
    globalForPrisma.prisma = new PrismaClient();
  }
  return globalForPrisma.prisma;
}
