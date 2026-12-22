// Checks every guide. Exits with 1 on an error; warnings are only shown.
// Usage: npm run validate [-- <repo folder>]
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadRepo } from "./lib/content.js";
import { check } from "./lib/check.js";

const plural = (n) => `${n} ${n === 1 ? "advarsel" : "advarsler"}`;

export function report(results, { annotate = false } = {}) {
  const errors = results.filter((r) => r.level === "error");
  const warnings = results.filter((r) => r.level === "warning");

  let file;
  for (const r of results) {
    if (r.file !== file) {
      file = r.file;
      console.log(`\n${file}`);
    }
    const where = r.line ? `linje ${r.line}: ` : "";
    console.log(`  ${r.level === "error" ? "FEJL" : "advarsel"}  ${where}${r.message}`);
    // Shows the message on the line in the PR's "Files changed".
    if (annotate) {
      const line = r.line ? `,line=${r.line}` : "";
      console.log(`::${r.level} file=${r.file}${line}::${r.message.replace(/%/g, "%25").replace(/\n/g, "%0A")}`);
    }
  }

  if (results.length) console.log("");
  console.log(
    errors.length
      ? `${errors.length} fejl og ${plural(warnings.length)}. Ret fejlene, så kan guiden komme med.`
      : `Alt ser fint ud${warnings.length ? ` (${plural(warnings.length)})` : ""}.`,
  );
  return errors.length === 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? ".");
  const ok = report(check(loadRepo(root)), { annotate: process.env.GITHUB_ACTIONS === "true" });
  process.exit(ok ? 0 : 1);
}
