# MCHub guides

Guides til [mchub.dk](https://mchub.dk/guides), skrevet i Markdown. Alle kan foreslå en ny guide eller rette en eksisterende.

- **Vil du skrive eller rette en guide?** Læs [CONTRIBUTING.md](CONTRIBUTING.md).
- **Mangler du en guide?** [Opret et ønske](../../issues/new?template=onsket-guide.yml).
- **Står der noget forkert?** [Meld en fejl](../../issues/new?template=fejl-i-guide.yml).

## Sådan hænger det sammen

1. Guides ligger som Markdown i `da/<kategori>/<guide>.md`.
2. En PR bliver tjekket automatisk (`npm run validate`): frontmatter, links, billeder, variabler og udvidelser.
3. Når en PR er merget til `main`, bygger [Publish](.github/workflows/publish.yml) guides til JSON og lægger dem på GitHub Pages på `guides-cdn.mchub.dk`.
4. Til sidst siger workflowet til mchub.dk, at der er nyt, og siden henter guides igen.

## Kør det lokalt

Kræver Node 20 eller nyere.

```bash
npm install
npm run validate   # tjek alle guides
npm test           # test af selve tjekket
npm run build      # byg til dist/
```

## Mapper

```
da/                     guides på dansk
  <kategori>/
    _kategori.yml       titel, rækkefølge og ikon for kategorien
    <guide>.md
_assets/                billeder og små klip
variables.yml           de variabler en guide kan bruge
scripts/                tjek og build
tests/
```

## Format for mchub.dk

Det her er til den, der arbejder på hjemmesiden ([mchub-dk/frontend](https://github.com/mchub-dk/frontend)).

`npm run build` skriver til `dist/`, som bliver serveret fra `https://guides-cdn.mchub.dk`:

| Fil | Indhold |
|---|---|
| `variables.json` | Navnene på variablerne. Hjemmesiden skal have en værdi til hver af dem |
| `da/index.json` | Kategorier sorteret efter `order`, hver med sine guides (uden tekst). Tomme kategorier er udeladt |
| `da/<kategori>/<slug>.json` | Én guide: felterne fra frontmatter, `path` og `markdown` |
| `_assets/...` | Billeder og klip |

Alle JSON-filer har `format` (nu `1`), som tælles op, hvis formatet ændres på en måde, siden skal kende til, og `commit` (den commit, de er bygget fra).

Markdown er præcis som skrevet. Hjemmesiden skal:

- erstatte `{{navn}}` med værdien, før teksten parses
- parse med GFM og `remark-directive` og kun tillade udvidelserne i [CONTRIBUTING.md](CONTRIBUTING.md)
- slå relative stier op ud fra `path` (filen i repoet): `../plugins/installer-plugins.md` bliver til `/guides/plugins/installer-plugins`, og `../../_assets/x.png` bliver til `https://guides-cdn.mchub.dk/_assets/x.png`
- sanitere HTML'en. Tjekket afviser HTML i guides, men siden må ikke stole på det

GitHub Pages cacher filer i op til 10 minutter. Hent derfor `index.json` med en parameter, der skifter (f.eks. `?t=<tid>`), og de enkelte guides med `?c=<commit fra index.json>`, så en ny version kan ses med det samme efter en revalidering.

Når der er publiceret, sender workflowet `POST` til `GUIDES_REVALIDATE_URL` (repo-variabel) med `Authorization: Bearer <GUIDES_REVALIDATE_SECRET>` og `{"commit": "<sha>"}`. Trinnet springes over, indtil begge er sat.

## Licens

Guides og billeder i repoet er under [CC BY-SA 4.0](LICENSE). Når du bidrager, siger du ja til, at dit bidrag bruges under den licens.
