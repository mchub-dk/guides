import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parse as parseYaml } from "yaml";
import { ASSETS_DIR, CATEGORY_FILE, LANGUAGES } from "./rules.js";

// A path inside the repo, always with forward slashes.
export function repoPath(root, file) {
  return relative(root, file).split(sep).join("/");
}

function readYaml(text) {
  try {
    return { data: parseYaml(text) ?? {} };
  } catch (error) {
    return { error: error.message.split("\n")[0], line: error.linePos?.[0]?.line };
  }
}

// Splits "---\n<yaml>\n---\n<markdown>". bodyLine is the file's line number of the first body line.
export function splitFrontmatter(text) {
  const source = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const match = /^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(source);
  if (!match) return { body: source, bodyLine: 1 };
  const bodyLine = match[0].split("\n").length - (match[0].endsWith("\n") ? 0 : -1);
  return { frontmatter: match[1], body: source.slice(match[0].length), bodyLine };
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

// Reads everything the checks and the build need. Never throws on bad content:
// what cannot be read becomes a problem that the checks report.
export function loadRepo(root) {
  const categories = [];
  const guides = [];
  const problems = [];

  for (const lang of LANGUAGES) {
    const langDir = join(root, lang);
    if (!existsSync(langDir)) continue;

    for (const entry of readdirSync(langDir, { withFileTypes: true })) {
      const full = join(langDir, entry.name);
      const path = repoPath(root, full);
      if (!entry.isDirectory()) {
        problems.push({ file: path, message: `Filer skal ligge i en kategori-mappe, f.eks. \`${lang}/kom-i-gang/\`` });
        continue;
      }

      const category = { lang, slug: entry.name, dir: full, path, file: join(full, CATEGORY_FILE) };
      if (existsSync(category.file)) {
        const parsed = readYaml(readFileSync(category.file, "utf8"));
        category.raw = parsed.data;
        category.yamlError = parsed.error && { message: parsed.error, line: parsed.line };
      }
      categories.push(category);

      for (const child of readdirSync(full, { withFileTypes: true })) {
        const childFull = join(full, child.name);
        const childPath = repoPath(root, childFull);
        if (child.name === CATEGORY_FILE) continue;
        if (child.isDirectory()) {
          problems.push({ file: childPath, message: "Der må ikke være mapper inde i en kategori" });
          continue;
        }
        if (!child.name.endsWith(".md")) {
          problems.push({
            file: childPath,
            message: `Kun guides (.md) og \`${CATEGORY_FILE}\` hører til her. Billeder og klip skal ligge i \`${ASSETS_DIR}/\``,
          });
          continue;
        }

        const text = readFileSync(childFull, "utf8");
        const split = splitFrontmatter(text);
        const guide = {
          lang,
          category: entry.name,
          slug: child.name.slice(0, -3),
          file: childFull,
          path: childPath,
          body: split.body,
          bodyLine: split.bodyLine,
          hasFrontmatter: split.frontmatter !== undefined,
        };
        if (split.frontmatter !== undefined) {
          const parsed = readYaml(split.frontmatter);
          guide.raw = parsed.data;
          // +1: the yaml starts on the line after the opening ---.
          guide.yamlError = parsed.error && { message: parsed.error, line: parsed.line && parsed.line + 1 };
        }
        guides.push(guide);
      }
    }
  }

  const assetsDir = join(root, ASSETS_DIR);
  const assets = existsSync(assetsDir)
    ? walk(assetsDir)
        .filter((file) => !file.split(sep).pop().startsWith("."))
        .map((file) => ({
        file,
        path: repoPath(root, file),
        name: repoPath(assetsDir, file),
        size: statSync(file).size,
      }))
    : [];

  const variables = readYaml(readFileSync(join(root, "variables.yml"), "utf8")).data ?? {};

  return { root, categories, guides, assets, problems, variables: Object.keys(variables) };
}
