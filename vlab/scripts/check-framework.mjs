// Labs in src/labs describe content only. This fails if one of them brings its own look.
import { readFileSync, readdirSync } from "node:fs";

const dir = new URL("../src/labs/", import.meta.url);
const banned = [
  [/className|\bstyle\s*[:=]/, "styling"],
  [/var\(--|#[0-9a-fA-F]{6}\b|\brgba?\(/, "a colour"],
  [/from ["'](recharts|lucide-react)["']/, "a drawing library"],
  [/import ["'][^"']+\.css["']/, "a stylesheet"],
];
const problems = [];
for (const file of readdirSync(dir, { recursive: true }).map(String)) {
  if (/\.(tsx|jsx|css)$/.test(file)) problems.push(`${file}: labs must be plain .ts files`);
  if (!file.endsWith(".ts")) continue;
  readFileSync(new URL(file, dir), "utf8").split("\n").forEach((line, i) => {
    for (const [pattern, what] of banned) if (pattern.test(line)) problems.push(`${file}:${i + 1}: contains ${what}; put it in src/framework instead`);
  });
}
if (problems.length) {
  console.error(`Lab files must not style themselves:\n${problems.map((p) => `  src/labs/${p}`).join("\n")}`);
  process.exit(1);
}
console.log("Lab files are free of styling.");
