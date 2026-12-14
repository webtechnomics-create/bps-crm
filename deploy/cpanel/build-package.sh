#!/usr/bin/env bash
# Builds a ready-to-upload ZIP for a cPanel "Setup Node.js App" host.
# Usage: bash deploy/cpanel/build-package.sh   ->  dist/bps-crm-cpanel.zip
set -euo pipefail
cd "$(dirname "$0")/../.."
npx prisma generate
npm run build
OUT=dist/bps-crm-cpanel
rm -rf "$OUT" "$OUT.zip"; mkdir -p "$OUT/.next"
cp -r .next/standalone/. "$OUT/"
cp -r .next/static "$OUT/.next/static"
cp -r public "$OUT/public"
cp -r prisma/migrations "$OUT/migrations"
cp deploy/cpanel/setup-db.js "$OUT/setup-db.js"
# setup-db.js needs these at runtime (Next bundles them into its own chunks)
node deploy/cpanel/copy-deps.js "$OUT" bcryptjs @prisma/client .prisma @prisma/adapter-pg pg @prisma/adapter-neon @neondatabase/serverless ws
# Next's file tracing skips Prisma's query-compiler .wasm files: always ship the whole generated client
rm -rf "$OUT/node_modules/.prisma/client" && mkdir -p "$OUT/node_modules/.prisma" && cp -r node_modules/.prisma/client "$OUT/node_modules/.prisma/client" && rm -f "$OUT"/node_modules/.prisma/client/libquery_engine-*
cp deploy/cpanel/env.example "$OUT/.env.example"
cp deploy/cpanel/README-cPanel.txt "$OUT/README-cPanel.txt"
rm -f "$OUT/.env"   # never ship local secrets
node -e '
const f=process.argv[1],p=require(f);
p.scripts={start:"node --disable-wasm-trap-handler server.js","setup-db":"node --disable-wasm-trap-handler setup-db.js"};
p.engines={node:">=18.18"};
require("fs").writeFileSync(f,JSON.stringify(p,null,2)+"\n")' "$PWD/$OUT/package.json"
(cd dist && zip -qr bps-crm-cpanel.zip bps-crm-cpanel)
ls -lh dist/bps-crm-cpanel.zip
# Same files without the top folder: extract it straight into an existing app folder to update it (keeps .env)
(cd "$OUT" && rm -f ../bps-crm-update.zip && zip -qr ../bps-crm-update.zip . -x ".env")
ls -lh dist/bps-crm-update.zip
