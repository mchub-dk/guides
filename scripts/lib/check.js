import { dirname, resolve, sep } from "node:path";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkDirective from "remark-directive";
import { visit } from "unist-util-visit";
import { categorySchema, describeIssues, guideSchema } from "./schema.js";
import {
  ASSETS_DIR,
  CATEGORY_FILE,
  CLIP_TYPES,
  CONTAINER_DIRECTIVES,
  IMAGE_TYPES,
  LEAF_DIRECTIVES,
  MAX_CLIP_BYTES,
  MAX_IMAGE_BYTES,
  SLUG,
  YOUTUBE_ID,
} from "./rules.js";

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkDirective);

export function parseMarkdown(body) {
  return parser.parse(body);
}

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

// " Mente du `x`?" when a known name is close enough, else "".
function suggest(name, known, wrap = (k) => `\`${k}\``) {
  let best;
  for (const candidate of known) {
    const d = distance(name.toLowerCase(), candidate.toLowerCase());
    if (d <= Math.max(2, Math.floor(candidate.length / 3)) && (!best || d < best.d)) best = { candidate, d };
  }
  return best ? ` Mente du ${wrap(best.candidate)}?` : "";
}

function extension(name) {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

function kb(bytes) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
}

const VARIABLE = /\{\{\s*([^{}]*?)\s*\}\}/g;

// Returns every problem in the repo as { level: "error" | "warning", file, line?, message }.
export function check(repo) {
  const results = [];
  const error = (file, message, line) => results.push({ level: "error", file, line, message });
  const warning = (file, message, line) => results.push({ level: "warning", file, line, message });

  for (const problem of repo.problems) error(problem.file, problem.message);

  // Guides by file path, to check internal links.
  const guideFiles = new Set(repo.guides.map((g) => resolve(g.file)));
  const assetsRoot = resolve(repo.root, ASSETS_DIR);
  const assetsByFile = new Map(repo.assets.map((a) => [resolve(a.file), a]));
  const usedAssets = new Set();

  for (const category of repo.categories) {
    if (!SLUG.test(category.slug)) {
      error(category.path, "Mappenavnet må kun have små bogstaver (a-z), tal og bindestreg. Skriv æ, ø og å som ae, oe og aa");
    }
    const file = `${category.path}/${CATEGORY_FILE}`;
    if (category.raw === undefined && !category.yamlError) {
      error(category.path, `Mangler \`${CATEGORY_FILE}\` med title, order og block`);
      continue;
    }
    if (category.yamlError) {
      error(file, `YAML kan ikke læses: ${category.yamlError.message}`, category.yamlError.line);
      continue;
    }
    const parsed = categorySchema.safeParse(category.raw);
    if (parsed.success) category.meta = parsed.data;
    else for (const message of describeIssues(parsed.error, category.raw)) error(file, message);
  }

  for (const guide of repo.guides) {
    const file = guide.path;
    const at = (node) => (node?.position ? node.position.start.line + guide.bodyLine - 1 : undefined);

    if (!SLUG.test(guide.slug)) {
      error(file, "Filnavnet må kun have små bogstaver (a-z), tal og bindestreg. Skriv æ, ø og å som ae, oe og aa");
    }

    if (!guide.hasFrontmatter) {
      error(file, "Mangler frontmatter øverst (--- med title, description, order og updated ---). Se skabelonen i CONTRIBUTING.md", 1);
    } else if (guide.yamlError) {
      error(file, `Frontmatter kan ikke læses: ${guide.yamlError.message}`, guide.yamlError.line);
    } else {
      const parsed = guideSchema.safeParse(guide.raw);
      if (parsed.success) guide.meta = parsed.data;
      else for (const message of describeIssues(parsed.error, guide.raw)) error(file, message, 1);
    }

    if (!guide.body.trim()) error(file, "Guiden har ingen tekst");

    // {{variables}}, anywhere in the text, code included.
    guide.body.split("\n").forEach((text, index) => {
      for (const match of text.matchAll(VARIABLE)) {
        const name = match[1];
        if (!repo.variables.includes(name)) {
          error(
            file,
            `Variablen \`{{${name}}}\` findes ikke.${suggest(name, repo.variables, (k) => `\`{{${k}}}\``)} Se listen i variables.yml`,
            index + guide.bodyLine,
          );
        }
      }
    });

    const tree = parseMarkdown(guide.body);
    const here = dirname(resolve(guide.file));

    // Where a relative path in this guide points, or undefined if it leaves the repo.
    const target = (url) => {
      const path = decodeURI(url.split("#")[0].split("?")[0]);
      const full = resolve(here, path);
      return full.startsWith(resolve(repo.root) + sep) ? full : undefined;
    };

    const checkAsset = (node, url, kinds, what) => {
      if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("//")) {
        error(file, `${what} skal ligge i \`${ASSETS_DIR}/\` i repoet, ikke på et andet site (${url})`, at(node));
        return;
      }
      const full = target(url);
      if (!full || !full.startsWith(assetsRoot + sep)) {
        error(file, `${what} skal ligge i \`${ASSETS_DIR}/\`, f.eks. \`../../${ASSETS_DIR}/navn.png\` (${url})`, at(node));
        return;
      }
      if (!kinds.includes(extension(full))) {
        error(file, `${what} skal være ${kinds.join(", ")} (${url})`, at(node));
        return;
      }
      if (!assetsByFile.has(full)) {
        error(file, `Filen findes ikke: \`${url}\``, at(node));
        return;
      }
      usedAssets.add(full);
    };

    const checkLink = (node, url) => {
      if (!url || url.startsWith("#")) return;
      if (/^\{\{[^{}]*\}\}$/.test(url.trim())) return; // A variable, checked above.
      if (/^https?:\/\//i.test(url)) {
        warning(file, `Eksternt link til ${url}. Tjek at siden er til at stole på`, at(node));
        return;
      }
      if (/^mailto:/i.test(url)) return;
      if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("//")) {
        error(file, `Links må kun være til andre guides, sider på mchub.dk (/...) eller https-adresser (${url})`, at(node));
        return;
      }
      if (url.startsWith("/")) return; // A page on mchub.dk, like /link or /dashboard.
      const path = url.split("#")[0];
      if (!path.endsWith(".md")) {
        error(
          file,
          `Link til en anden guide skal pege på dens .md-fil, f.eks. \`../plugins/installer-plugins.md\`. Til en side på sitet skriv \`/sti\` (${url})`,
          at(node),
        );
        return;
      }
      const full = target(url);
      if (!full || !guideFiles.has(full)) error(file, `Guiden findes ikke: \`${url}\``, at(node));
    };

    visit(tree, (node) => {
      switch (node.type) {
        case "heading":
          if (node.depth === 1) {
            error(file, "Brug ## til overskrifter. Titlen øverst kommer fra `title` i frontmatter", at(node));
          }
          break;
        case "html":
          error(file, "HTML virker ikke i guides. Brug Markdown, eller en af udvidelserne i CONTRIBUTING.md", at(node));
          break;
        case "link":
        case "definition":
          checkLink(node, node.url);
          break;
        case "image":
        case "imageReference":
          if (!node.alt?.trim()) {
            error(file, "Billedet mangler en beskrivelse (alt-tekst): ![Det her ses på billedet](...)", at(node));
          }
          if (node.type === "image") checkAsset(node, node.url, IMAGE_TYPES, "Billeder");
          break;
        case "textDirective":
          error(
            file,
            `\`:${node.name}\` blev læst som en udvidelse. Er det almindelig tekst, så skriv et mellemrum efter kolon eller \`\\:${node.name}\``,
            at(node),
          );
          break;
        case "containerDirective":
          if (!CONTAINER_DIRECTIVES.includes(node.name)) {
            error(file, `Ukendt boks \`:::${node.name}\`.${suggest(node.name, CONTAINER_DIRECTIVES, (k) => `\`:::${k}\``)} Brug ${CONTAINER_DIRECTIVES.map((k) => `\`:::${k}\``).join(" eller ")}`, at(node));
          } else if (Object.keys(node.attributes ?? {}).length) {
            error(file, `\`:::${node.name}\` tager ingen {indstillinger}`, at(node));
          }
          break;
        case "leafDirective": {
          const attributes = node.attributes ?? {};
          const extra = (allowed) => Object.keys(attributes).filter((k) => !allowed.includes(k));
          if (node.name === "video") {
            const id = attributes.youtube;
            if (!id) error(file, 'Videoen mangler et YouTube-id: ::video{youtube="dQw4w9WgXcQ"}', at(node));
            else if (!YOUTUBE_ID.test(id)) {
              error(file, `\`${id}\` er ikke et YouTube-id. Brug de 11 tegn efter v= i linket`, at(node));
            }
            if (extra(["youtube"]).length) error(file, `::video kender ikke ${extra(["youtube"]).join(", ")}`, at(node));
          } else if (node.name === "klip") {
            const label = node.children?.length;
            if (!label) error(file, 'Klippet mangler en beskrivelse: ::klip[Det her ses i klippet]{src="..."}', at(node));
            if (!attributes.src) error(file, "Klippet mangler src", at(node));
            else checkAsset(node, attributes.src, CLIP_TYPES, "Klip");
            if (extra(["src"]).length) error(file, `::klip kender ikke ${extra(["src"]).join(", ")}`, at(node));
          } else {
            error(
              file,
              `Ukendt udvidelse \`::${node.name}\`.${suggest(node.name, LEAF_DIRECTIVES, (k) => `\`::${k}\``)} Brug ${LEAF_DIRECTIVES.map((k) => `\`::${k}\``).join(" eller ")}`,
              at(node),
            );
          }
          break;
        }
      }
    });
  }

  // Two guides with the same order in a category: the website picks one at random.
  const orders = new Map();
  for (const guide of repo.guides) {
    if (!guide.meta) continue;
    const key = `${guide.lang}/${guide.category}#${guide.meta.order}`;
    if (orders.has(key)) {
      warning(guide.path, `Har samme \`order\` (${guide.meta.order}) som ${orders.get(key)}`, 1);
    } else orders.set(key, guide.path);
  }

  for (const asset of repo.assets) {
    const type = extension(asset.name);
    const segments = asset.name.split("/");
    const base = segments.pop();
    if (!segments.every((s) => SLUG.test(s)) || !SLUG.test(base.slice(0, base.lastIndexOf(".")))) {
      error(asset.path, "Filnavnet må kun have små bogstaver (a-z), tal og bindestreg");
    }
    if (type === "gif") {
      error(asset.path, "GIF'er er for store. Lav den om til MP4 eller WebM (f.eks. med ffmpeg) og brug ::klip");
    } else if (IMAGE_TYPES.includes(type)) {
      if (asset.size > MAX_IMAGE_BYTES) {
        error(asset.path, `Billedet fylder ${kb(asset.size)}, højst ${kb(MAX_IMAGE_BYTES)}. Gør det mindre eller gem som WebP`);
      }
    } else if (CLIP_TYPES.includes(type)) {
      if (asset.size > MAX_CLIP_BYTES) {
        error(asset.path, `Klippet fylder ${kb(asset.size)}, højst ${kb(MAX_CLIP_BYTES)}. Gør det kortere, eller læg det på YouTube og brug ::video`);
      }
    } else {
      error(asset.path, `Filtypen .${type} er ikke tilladt. Billeder: ${IMAGE_TYPES.join(", ")}. Klip: ${CLIP_TYPES.join(", ")}`);
    }
    if (!usedAssets.has(resolve(asset.file))) warning(asset.path, "Bruges ikke i nogen guide");
  }

  return results.sort((a, b) => a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0));
}
