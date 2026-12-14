import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained build in .next/standalone (server.js + only the needed node_modules),
  // so the CRM can run on a VPS or a cPanel "Node.js App" without a full npm install.
  output: "standalone",
  // Load database drivers from node_modules at runtime instead of bundling them.
  serverExternalPackages: ["@prisma/adapter-pg", "@prisma/adapter-neon", "@neondatabase/serverless", "ws", "pg"],
};

export default nextConfig;
