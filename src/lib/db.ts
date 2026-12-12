import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  pgPool?: Pool;
};

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL تنظیم نشده است");
  }

  const maxConnections = Math.min(50, Math.max(2, Number(process.env.DB_POOL_MAX) || 10));
  const pool =
    globalForPrisma.pgPool ??
    new Pool({
      connectionString,
      max: maxConnections,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });

  // جلوگیری از کرش شدن کل فرآیند Node هنگام قطع ناگهانی یک کانکشن Idle در PostgreSQL
  if (!globalForPrisma.pgPool) {
    pool.on("error", (err) => {
      console.error("[pgPool] Unexpected idle client error:", err.message);
    });
    if (process.env.NODE_ENV !== "production") {
      globalForPrisma.pgPool = pool;
    }
  }

  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
