import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import path from "path";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function resolveDbUrl(): string {
  const raw = process.env.DATABASE_URL || "file:./dev.db";
  if (!raw.startsWith("file:")) return raw;
  // Prisma resolves relative SQLite paths from the /prisma folder; do the same here.
  const rel = raw.slice("file:".length);
  const abs = path.isAbsolute(rel) ? rel : path.join(process.cwd(), "prisma", rel);
  return "file:" + abs.replace(/\\/g, "/");
}

function createClient(): PrismaClient {
  const adapter = new PrismaLibSQL({ url: resolveDbUrl() });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
