// Compare bundle output between `dist/` (no plugin) and `dist-fixed/` (with
// the zodLocalesEnOnly plugin).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Locale-unique substrings — confirmed present in node_modules/zod@4.4.3/v4/locales/*.js.
const FOREIGN_LOCALE_PATTERNS = [
  "Trop grand", // fr
  "Trop petit", // fr
  "大きすぎ", // ja
  "数値", // ja
  "过大", // zh-CN
  "строка в формате base64", // ru
  "이메일 주소", // ko
];

function findBundle(dir) {
  const assets = readdirSync(join(dir, "assets"));
  const main = assets.find((f) => f.endsWith(".js") && !f.endsWith(".map"));
  if (!main) throw new Error(`No JS bundle in ${dir}/assets`);
  return join(dir, "assets", main);
}

function inspect(label, bundlePath) {
  const bytes = statSync(bundlePath).size;
  const text = readFileSync(bundlePath, "utf8");
  const hits = FOREIGN_LOCALE_PATTERNS.reduce(
    (n, p) => n + (text.includes(p) ? 1 : 0),
    0,
  );
  console.log(
    `${label.padEnd(15)} ${bundlePath.padEnd(40)} ${(bytes / 1024).toFixed(1).padStart(7)} KiB   foreign-locale patterns matched: ${hits}/${FOREIGN_LOCALE_PATTERNS.length}`,
  );
  return bytes;
}

console.log("");
const before = inspect("no plugin", findBundle("dist"));
const after = inspect("with plugin", findBundle("dist-fixed"));
const saved = before - after;
console.log("");
console.log(
  `Saved: ${(saved / 1024).toFixed(1)} KiB (${((saved / before) * 100).toFixed(1)}% reduction)`,
);
console.log("");
