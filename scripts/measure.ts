import { brotliCompressSync, gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";

const kib = 1024;
for (const [entry, limit] of Object.entries({ index: 12 * kib, solid: 24 * kib, web: 128 * kib })) {
  const bytes = readFileSync("dist/" + entry + ".js");
  const gzip = gzipSync(bytes).length;
  console.log(entry, { raw: bytes.length, gzip, brotli: brotliCompressSync(bytes).length, gzipLimit: limit });
  if (gzip > limit) process.exitCode = 1;
}
