// Copies the given packages and all of their dependencies (recursively) from ./node_modules
// into <out>/node_modules, skipping anything already there. Used for setup-db.js, which runs
// outside Next's traced bundle.
const fs = require("fs");
const path = require("path");
const [out, ...roots] = process.argv.slice(2);
const seen = new Set();
function copy(name) {
  if (seen.has(name)) return;
  seen.add(name);
  const src = path.join("node_modules", name);
  if (!fs.existsSync(src)) return; // optional dep not installed
  const dst = path.join(out, "node_modules", name);
  if (!fs.existsSync(dst)) {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.cpSync(src, dst, { recursive: true, dereference: true });
  }
  const pj = path.join(src, "package.json");
  if (!fs.existsSync(pj)) return; // e.g. the generated .prisma folder
  const pkg = JSON.parse(fs.readFileSync(pj, "utf8"));
  for (const d of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) copy(d);
}
roots.forEach(copy);
console.log(`copy-deps: ${seen.size} packages checked`);
