// Length limit for code files under src/: MAX_LINES lines. Longer files must be split
// (component → sub-components, logic → a pure module in the same feature).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const MAX_LINES = 600;

// Orval output (orval.config.ts) is never edited by hand, so the limit does not apply.
const GENERATED = join("shared", "api", "generated");

const root = new URL("..", import.meta.url).pathname;
const files = readdirSync(join(root, "src"), { recursive: true })
  .filter((file) => /\.(ts|tsx|mjs|js)$/.test(file) && !file.startsWith(GENERATED))
  .map((file) => join("src", file));

const failures = [];
for (const file of files) {
  const lines = readFileSync(join(root, file), "utf8").split("\n").length - 1;
  if (lines > MAX_LINES) failures.push(`${file}: ${lines} lines`);
}

if (failures.length > 0) {
  console.error(`Files over the ${MAX_LINES}-line limit:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log(`check-file-lines: ${files.length} files OK (max ${MAX_LINES} lines)`);
