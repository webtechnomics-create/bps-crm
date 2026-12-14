import v8 from "node:v8";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";

// Shared hosts (CloudLinux / cPanel) cap a process at ~4 GB of virtual memory. Keep WebAssembly
// memory reservations small so Prisma's query compiler fits. Pair with the environment variable
// NODE_OPTIONS=--disable-wasm-trap-handler on such hosts.
try {
  v8.setFlagsFromString("--wasm-max-mem-pages=16384");
} catch {}

/**
 * Engine-free Prisma client.
 * - Neon database (host ends in neon.tech): connects over secure WebSockets on port 443, which
 *   works on shared hosting that blocks outgoing port 5432.
 * - Any other PostgreSQL: the plain "pg" driver.
 */
function make() {
  const url = process.env.DATABASE_URL ?? "";
  if (/\.neon\.tech/i.test(url)) {
    neonConfig.webSocketConstructor = ws;
    return new PrismaClient({ adapter: new PrismaNeon({ connectionString: url }) });
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? make();
if (process.env.NODE_ENV !== "production") g.prisma = prisma;
