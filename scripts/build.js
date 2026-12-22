// Builds what GitHub Pages serves on guides-cdn.mchub.dk:
//
//   variables.json             the variable names a guide may use
//   <lang>/index.json          categories and guides, sorted, without the text
//   <lang>/<cat>/<slug>.json   one guide: its fields and its Markdown as written
//   _assets/...                images and clips
//
// The Markdown is not changed. The website replaces {{variables}} and resolves
// relative links and asset paths from `path` (the guide's file in this repo).
// Usage: npm run build [-- <repo folder> [<out folder>]]
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { loadRepo } from "./lib/content.js";
import { check } from "./lib/check.js";
import { report } from "./validate.js";
import { ASSETS_DIR, LANGUAGES } from "./lib/rules.js";

export const DOMAIN = "guides-cdn.mchub.dk";
// Bump when the shape of the JSON changes in a way the website must know about.
export const FORMAT = 1;

const byOrder = (a, b) => a.order - b.order || a.title.localeCompare(b.title, "da");

function writeJson(file, data) {
  mkdirSync(resolve(file, ".."), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

export function build(root, out) {
  const repo = loadRepo(root);
  const results = check(repo);
  if (!report(results)) return false;

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const commit = process.env.GITHUB_SHA ?? null;

  const variables = parseYaml(readFileSync(join(root, "variables.yml"), "utf8")) ?? {};
  writeJson(join(out, "variables.json"), {
    format: FORMAT,
    variables: Object.entries(variables).map(([name, description]) => ({ name, description })),
  });

  for (const lang of LANGUAGES) {
    const categories = repo.categories
      .filter((c) => c.lang === lang)
      .map((c) => {
        const guides = repo.guides
          .filter((g) => g.lang === lang && g.category === c.slug)
          .map((g) => ({ slug: g.slug, path: g.path, ...g.meta }))
          .sort(byOrder);
        return { slug: c.slug, ...c.meta, guides };
      })
      .filter((c) => c.guides.length)
      .sort(byOrder);

    writeJson(join(out, lang, "index.json"), { format: FORMAT, lang, commit, categories });

    for (const guide of repo.guides.filter((g) => g.lang === lang)) {
      writeJson(join(out, lang, guide.category, `${guide.slug}.json`), {
        format: FORMAT,
        lang,
        commit,
        category: guide.category,
        slug: guide.slug,
        path: guide.path,
        ...guide.meta,
        markdown: guide.body,
      });
    }
  }

  for (const asset of repo.assets) cpSync(asset.file, join(out, ASSETS_DIR, asset.name));

  // No Jekyll on Pages, so folders starting with _ are served too.
  writeFileSync(join(out, ".nojekyll"), "");
  writeFileSync(join(out, "CNAME"), `${DOMAIN}\n`);
  return true;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? ".");
  const out = resolve(process.argv[3] ?? join(root, "dist"));
  const ok = build(root, out);
  if (ok) console.log(`Bygget til ${out}`);
  process.exit(ok ? 0 : 1);
}
