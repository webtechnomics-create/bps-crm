import v8 from "node:v8";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// Shared hosts (CloudLinux / cPanel) cap a process at ~4 GB of virtual memory. Keep WebAssembly
// memory reservations small so Prisma's query compiler fits. Pair with the environment variable
// NODE_OPTIONS=--disable-wasm-trap-handler on such hosts.
try {
  v8.setFlagsFromString("--wasm-max-mem-pages=16384");
} catch {}

// Engine-free Prisma client talking to PostgreSQL through the plain "pg" driver.
const make = () => new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? make();
if (process.env.NODE_ENV !== "production") g.prisma = prisma;
