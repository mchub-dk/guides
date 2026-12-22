import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { loadRepo } from "../scripts/lib/content.js";
import { check } from "../scripts/lib/check.js";
import { build } from "../scripts/build.js";

const FRONT = "---\ntitle: En guide\ndescription: Den handler om noget.\norder: 1\nupdated: 2026-12-22\n---\n";
const CATEGORY = "title: Kom i gang\norder: 1\nblock: grass\n";

// A repo in a temp folder: { "da/kom-i-gang/x.md": "...", ... } plus variables.yml and a category file.
function repo(files = {}) {
  const root = mkdtempSync(join(tmpdir(), "guides-"));
  const all = {
    "variables.yml": "network: Adressen\ndiscord: Discord\n",
    "da/kom-i-gang/_kategori.yml": CATEGORY,
    ...files,
  };
  for (const [path, content] of Object.entries(all)) {
    if (content === null) continue;
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

function results(files) {
  return check(loadRepo(repo(files)));
}

function errors(files) {
  return results(files).filter((r) => r.level === "error");
}

function hasError(files, pattern) {
  const list = errors(files);
  assert.ok(
    list.some((e) => pattern.test(e.message)),
    `Ingen fejl matcher ${pattern}. Fik:\n${list.map((e) => `  ${e.message}`).join("\n") || "  (ingen)"}`,
  );
  return list;
}

test("a correct guide has no problems", () => {
  assert.deepEqual(
    results({
      "da/kom-i-gang/opret-server.md": `${FRONT}\nJoin \`{{network}}\`.\n\n\`\`\`mc\n/sm opret skyblok\n\`\`\`\n\n:::tip\nGodt råd.\n:::\n\n::video{youtube="dQw4w9WgXcQ"}\n\nSe [den anden](anden.md#trin), [koblingssiden](/link) og [Discord]({{discord}}).\n`,
      "da/kom-i-gang/anden.md": FRONT.replace("order: 1", "order: 2") + "\n## Trin\n\nTekst.\n",
    }).filter((r) => r.level === "error"),
    [],
  );
});

test("unknown variable suggests the right one, with the line", () => {
  const list = hasError({ "da/kom-i-gang/a.md": `${FRONT}\nJoin {{netwrok}}.\n` }, /`\{\{netwrok\}\}` findes ikke\. Mente du `\{\{network\}\}`/);
  assert.equal(list[0].line, 8);
});

test("frontmatter: missing, unknown and bad fields", () => {
  hasError({ "da/kom-i-gang/a.md": "Ingen frontmatter\n" }, /Mangler frontmatter/);
  hasError({ "da/kom-i-gang/a.md": FRONT.replace("title: En guide\n", "") + "Tekst\n" }, /Mangler feltet `title`/);
  hasError({ "da/kom-i-gang/a.md": FRONT.replace("title:", "titel: x\ntitle:") + "Tekst\n" }, /Ukendt felt `titel`/);
  hasError({ "da/kom-i-gang/a.md": FRONT.replace("2026-12-22", "2026-02-30") + "Tekst\n" }, /ikke en rigtig dato/);
  hasError({ "da/kom-i-gang/a.md": FRONT.replace("order: 1", "order: første") + "Tekst\n" }, /`order` skal være et helt tal/);
  hasError({ "da/kom-i-gang/a.md": "---\ntitle: [\n---\nTekst\n" }, /Frontmatter kan ikke læses/);
});

test("category: missing file and bad block", () => {
  hasError({ "da/kom-i-gang/_kategori.yml": null, "da/kom-i-gang/a.md": `${FRONT}Tekst\n` }, /Mangler `_kategori.yml`/);
  hasError({ "da/kom-i-gang/_kategori.yml": CATEGORY.replace("grass", "gras") }, /`block` skal være en af/);
});

test("names must be slugs", () => {
  hasError({ "da/kom-i-gang/få-hjælp.md": `${FRONT}Tekst\n` }, /Filnavnet må kun have små bogstaver/);
  hasError({ "da/Store-Bogstaver/_kategori.yml": CATEGORY }, /Mappenavnet må kun have små bogstaver/);
});

test("files in the wrong place", () => {
  hasError({ "da/a.md": `${FRONT}Tekst\n` }, /skal ligge i en kategori-mappe/);
  hasError({ "da/kom-i-gang/billede.png": "x" }, /Billeder og klip skal ligge i `_assets\/`/);
});

test("markdown: h1, html and a stray text directive", () => {
  hasError({ "da/kom-i-gang/a.md": `${FRONT}\n# Titel\n` }, /Brug ## til overskrifter/);
  hasError({ "da/kom-i-gang/a.md": `${FRONT}\n<iframe src="x"></iframe>\n` }, /HTML virker ikke/);
  hasError({ "da/kom-i-gang/a.md": `${FRONT}\nBemærk:vigtigt\n` }, /blev læst som en udvidelse/);
});

test("links", () => {
  hasError({ "da/kom-i-gang/a.md": `${FRONT}\n[x](findes-ikke.md)\n` }, /Guiden findes ikke/);
  hasError({ "da/kom-i-gang/a.md": `${FRONT}\n[x](anden)\n` }, /skal pege på dens \.md-fil/);
  hasError({ "da/kom-i-gang/a.md": `${FRONT}\n[x](javascript:alert(1))\n` }, /Links må kun være/);
  const warnings = results({ "da/kom-i-gang/a.md": `${FRONT}\n[x](https://example.com)\n` }).filter((r) => r.level === "warning");
  assert.match(warnings[0].message, /Eksternt link/);
});

test("images and clips", () => {
  const png = Buffer.alloc(10);
  hasError({ "_assets/a.png": png, "da/kom-i-gang/a.md": `${FRONT}\n![](../../_assets/a.png)\n` }, /mangler en beskrivelse/);
  hasError({ "da/kom-i-gang/a.md": `${FRONT}\n![x](https://example.com/a.png)\n` }, /ikke på et andet site/);
  hasError({ "da/kom-i-gang/a.md": `${FRONT}\n![x](../../_assets/mangler.png)\n` }, /Filen findes ikke/);
  hasError({ "_assets/a.gif": png }, /GIF'er er for store/);
  hasError({ "_assets/stor.png": Buffer.alloc(600 * 1024) }, /højst 500 KB/);
  hasError({ "_assets/a.svg": "<svg/>" }, /\.svg er ikke tilladt/);
  hasError({ "_assets/a.mp4": png, "da/kom-i-gang/a.md": `${FRONT}\n::klip{src="../../_assets/a.mp4"}\n` }, /Klippet mangler en beskrivelse/);
  const ok = results({
    "_assets/a.png": png,
    "_assets/a.mp4": png,
    "da/kom-i-gang/a.md": `${FRONT}\n![Fanen Plugins](../../_assets/a.png)\n\n::klip[Sådan installerer du]{src="../../_assets/a.mp4"}\n`,
  });
  assert.deepEqual(ok, []);
  const unused = results({ "_assets/b.png": png });
  assert.match(unused[0].message, /Bruges ikke/);
});

test("directives", () => {
  hasError({ "da/kom-i-gang/a.md": `${FRONT}\n:::tipp\nx\n:::\n` }, /Ukendt boks `:::tipp`\. Mente du `:::tip`/);
  hasError({ "da/kom-i-gang/a.md": `${FRONT}\n::vidoe{youtube="dQw4w9WgXcQ"}\n` }, /Mente du `::video`/);
  hasError({ "da/kom-i-gang/a.md": `${FRONT}\n::video{youtube="https://youtu.be/x"}\n` }, /ikke et YouTube-id/);
  hasError({ "da/kom-i-gang/a.md": `${FRONT}\n::video\n` }, /mangler et YouTube-id/);
});

test("same order twice is a warning", () => {
  const list = results({ "da/kom-i-gang/a.md": `${FRONT}Tekst\n`, "da/kom-i-gang/b.md": `${FRONT}Tekst\n` });
  assert.ok(list.some((r) => r.level === "warning" && /samme `order`/.test(r.message)));
});

test("build writes index, guides, variables and assets", () => {
  const root = repo({
    "_assets/a.png": Buffer.alloc(10),
    "da/kom-i-gang/b.md": `${FRONT.replace("order: 1", "order: 2").replace("En guide", "B")}\n![Fanen](../../_assets/a.png)\n`,
    "da/kom-i-gang/a.md": `${FRONT}\nJoin {{network}}.\n`,
    "da/tom/_kategori.yml": "title: Tom\norder: 2\nblock: stone\n",
  });
  const out = join(root, "dist");
  assert.equal(build(root, out), true);

  const index = JSON.parse(readFileSync(join(out, "da/index.json"), "utf8"));
  assert.equal(index.format, 1);
  assert.deepEqual(index.categories.map((c) => c.slug), ["kom-i-gang"], "an empty category is left out");
  assert.deepEqual(index.categories[0].guides.map((g) => g.slug), ["a", "b"]);
  assert.equal(index.categories[0].guides[0].path, "da/kom-i-gang/a.md");
  assert.equal(index.categories[0].block, "grass");

  const guide = JSON.parse(readFileSync(join(out, "da/kom-i-gang/a.json"), "utf8"));
  assert.equal(guide.title, "En guide");
  assert.equal(guide.markdown, "\nJoin {{network}}.\n");

  const variables = JSON.parse(readFileSync(join(out, "variables.json"), "utf8"));
  assert.deepEqual(variables.variables.map((v) => v.name), ["network", "discord"]);

  assert.ok(existsSync(join(out, "_assets/a.png")));
  assert.equal(readFileSync(join(out, "CNAME"), "utf8"), "guides-cdn.mchub.dk\n");
  assert.ok(existsSync(join(out, ".nojekyll")));
});

test("build stops on an error and writes nothing", () => {
  const root = repo({ "da/kom-i-gang/a.md": "Ingen frontmatter\n" });
  const out = join(root, "dist");
  assert.equal(build(root, out), false);
  assert.ok(!existsSync(out));
});

test("this repo itself is valid", () => {
  const list = check(loadRepo(resolve(import.meta.dirname, ".."))).filter((r) => r.level === "error");
  assert.deepEqual(list, []);
});
