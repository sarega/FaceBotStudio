import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const dist = process.argv[2] || "dist";
const manifest = JSON.parse(readFileSync(dist + "/.vite/manifest.json", "utf8"));
const entry = Object.entries(manifest).find(([, chunk]) => chunk.isEntry)[0];
const roots = [entry, ...Object.keys(manifest).filter(key => /(?:EventWorkspaceScreen|RegistrationsScreen|PublicEventPage|CustomerAppScreen|PaidReviewQueue|@zxing\/browser)/.test(key))];
function measure(keys) {
  const chunks = new Set();
  function visit(key) {
    const chunk = manifest[key];
    if (!chunk || chunks.has(chunk.file)) return;
    chunks.add(chunk.file);
    for (const dep of chunk.imports || []) visit(dep);
  }
  for (const key of keys) visit(key);
  const data = [...chunks].map(file => [file, readFileSync(dist + "/" + file)]);
  return { raw: data.reduce((sum,[, body]) => sum + body.length,0),
    gzip: data.reduce((sum,[, body]) => sum + gzipSync(body).length,0),
    files: data.map(([file]) => file) };
}
for (const key of roots) console.log(key, JSON.stringify(measure([entry, key])));
