/**
 * One-time database setup for hosts without the Prisma CLI (e.g. cPanel Node.js App).
 *  - Creates / updates all tables (runs new prisma/migrations/* SQL, remembers what ran)
 *  - Creates the first Super Admin (SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD, or defaults)
 *  - SEED_DEMO=1 adds a few demo users (no demo leads)
 * Safe to run more than once.
 */
// Shared hosts cap virtual memory at ~4 GB: keep WebAssembly reservations small (see README).
try {
  require("v8").setFlagsFromString("--wasm-max-mem-pages=16384");
} catch {}
const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const bcrypt = require("bcryptjs");

// Load .env next to this file if the host did not set the variables already.
const envFile = path.join(__dirname, ".env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

let prisma;

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const url = process.env.DATABASE_URL;
  if (/\.neon\.tech/i.test(url)) {
    // Neon over secure WebSockets (port 443): works where outgoing port 5432 is blocked
    const { PrismaNeon } = require("@prisma/adapter-neon");
    const { neonConfig } = require("@neondatabase/serverless");
    neonConfig.webSocketConstructor = require("ws");
    prisma = new PrismaClient({ adapter: new PrismaNeon({ connectionString: url }) });
    console.log("Connecting to Neon over HTTPS/WebSocket (port 443)...");
  } else {
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  }
  // Track which migration folders have run, so later updates only apply new ones.
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "_crm_migrations" (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const done = new Set((await prisma.$queryRawUnsafe(`SELECT name FROM "_crm_migrations"`)).map((r) => r.name));
  const prismaDone = await prisma.$queryRawUnsafe(`SELECT to_regclass('public."_prisma_migrations"')::text AS t`);
  if (prismaDone[0].t) {
    for (const r of await prisma.$queryRawUnsafe(`SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL`)) done.add(r.migration_name);
  }
  const hasUser = (await prisma.$queryRawUnsafe(`SELECT to_regclass('public."User"')::text AS t`))[0].t;
  const dir = path.join(__dirname, "migrations");
  const all = fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, "migration.sql"))).sort();
  // Installs made before tracking existed already have the first migration's tables.
  if (hasUser && done.size === 0 && all[0]) {
    await prisma.$executeRawUnsafe(`INSERT INTO "_crm_migrations"(name) VALUES ($1) ON CONFLICT DO NOTHING`, all[0]);
    done.add(all[0]);
  }
  let applied = 0;
  for (const m of all) {
    if (done.has(m)) continue;
    const sql = fs.readFileSync(path.join(dir, m, "migration.sql"), "utf8");
    const statements = sql
      .split(/;\s*(?:\r?\n|$)/)
      .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
      .filter(Boolean);
    for (const st of statements) await prisma.$executeRawUnsafe(st);
    await prisma.$executeRawUnsafe(`INSERT INTO "_crm_migrations"(name) VALUES ($1) ON CONFLICT DO NOTHING`, m);
    console.log(`Applied migration ${m} (${statements.length} statements)`);
    applied++;
  }
  if (!applied) console.log("Database is up to date.");

  const email = (process.env.SUPERADMIN_EMAIL || "superadmin@bps.local").toLowerCase();
  const password = process.env.SUPERADMIN_PASSWORD || "ChangeMe@123";
  if (!(await prisma.user.findUnique({ where: { email } }))) {
    await prisma.user.create({ data: { name: "Super Admin", email, role: "SUPER_ADMIN", autoAssign: false, passwordHash: await bcrypt.hash(password, 10) } });
    console.log(`Super Admin created: ${email} / ${password}  -> change this password after first login!`);
  } else console.log(`Super Admin already exists: ${email}`);

  if (process.env.SEED_DEMO === "1") {
    const pw = await bcrypt.hash("Demo@1234", 10);
    for (const [name, mail, role] of [["Principal", "principal@bps.local", "PRINCIPAL"], ["Admission Head", "admin@bps.local", "ADMIN"], ["Neha Sharma", "neha@bps.local", "COUNSELOR"], ["Rakesh Jain", "rakesh@bps.local", "COUNSELOR"]]) {
      await prisma.user.upsert({ where: { email: mail }, update: {}, create: { name, email: mail, role, passwordHash: pw, autoAssign: role === "COUNSELOR" } });
    }
    console.log("Demo users ready (password Demo@1234).");
  }
  console.log("Database setup complete.");
}

main()
  .catch((e) => {
    console.error("Setup failed:", e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma && prisma.$disconnect());
