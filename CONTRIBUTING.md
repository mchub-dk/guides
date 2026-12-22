# Skriv en guide

Tak fordi du vil hjælpe. Det her er alt, du skal vide for at skrive eller rette en guide.

## Den hurtige vej: ret en guide

1. Tryk på "Ret denne side på GitHub" nederst på guiden på mchub.dk, eller find filen under `da/`.
2. Tryk på blyanten, ret teksten, og vælg "Propose changes".
3. Udfyld beskrivelsen i PR'en (skabelonen kommer frem af sig selv) og send den.

Tjekket kører automatisk. Er der noget galt, står der hvad og på hvilken linje under "Files changed".

## Ny guide

Læg en fil i den kategori, den passer i, f.eks. `da/i-drift/whitelist.md`. Filnavnet bliver adressen (`mchub.dk/guides/i-drift/whitelist`), så brug kun små bogstaver, tal og bindestreg, og skriv æ, ø og å som ae, oe og aa.

Start med det her:

```markdown
---
title: Slå whitelist til
description: Bestem præcis hvem der kan joine din server.
order: 3
updated: 2026-12-22
---

Det første afsnit siger kort, hvad guiden hjælper med.

## Første trin

...
```

| Felt | Hvad |
|---|---|
| `title` | Titlen øverst på siden, højst 80 tegn |
| `description` | Én sætning, som vises i oversigten og på Google, højst 160 tegn |
| `order` | Hvor guiden står i kategorien, 1 er øverst |
| `updated` | Datoen, du sidst rettede den |
| `tags` | Valgfri, f.eks. `[plugins, modrinth]` |

Titlen kommer fra `title`, så brug `##` til overskrifter i teksten og aldrig `#`.

## Sådan skriver vi

- Skriv til læseren med "du", og som du ville forklare det til en ven.
- Korte afsnit og ét trin ad gangen. Mange læser guiden på telefonen ved siden af spillet.
- Prøv selv det, du skriver, før du sender det.
- Skriv knapper og faner, som de hedder på siden, f.eks. fanen Plugins.

## Variabler

Adresser og grænser kan ændre sig, så skriv dem aldrig direkte. Brug en variabel, så står de rigtige værdier altid i guiden:

| Variabel | Bliver til |
|---|---|
| `{{network}}` | Adressen alle servere joines igennem |
| `{{link}}` | Adressen man joiner for at koble Discord |
| `{{discord}}` | Link til MCHubs Discord, f.eks. `[skriv til os]({{discord}})` |
| `{{maxServers}}` | Hvor mange servere en spiller må have |
| `{{maxSnapshots}}` | Hvor mange backups der gemmes |
| `{{idleMinutes}}` | Minutter uden spillere, før serveren slukker |
| `{{storageDays}}` | Dage en slettet server gemmes |

Listen står i [variables.yml](variables.yml).

## Kommandoer

Kommandoer, man skriver i spillet, sættes i en `mc`-blok. Så får de en kopiér-knap på siden:

````markdown
```mc
/sm opret skyblok
```
````

Midt i en sætning bruger du bare `` `/sm start` ``.

## Bokse

```markdown
:::tip
Et godt råd, som ikke er nødvendigt.
:::

:::advarsel
Noget, der kan gå galt, hvis man ikke passer på.
:::
```

## Links

- Til en anden guide: link til dens fil, f.eks. `[installer plugins](../i-drift/installer-plugins.md)`
- Til en side på mchub.dk: `[koblingssiden](/link)`
- Til andre sites: den fulde adresse med `https://`. Brug dem kun, når det er nødvendigt

## Billeder, klip og video

Billeder og klip lægges i `_assets/`. Fra en guide i `da/<kategori>/` er stien `../../_assets/navn.png`.

```markdown
![Fanen Plugins med søgefeltet øverst](../../_assets/plugins-soeg.webp)
```

- Skriv altid, hvad man ser på billedet, inde i `[ ]`. Det bruges af skærmlæsere og når billedet ikke kan vises.
- Billeder: PNG, JPG, WebP eller AVIF, højst 500 KB. WebP giver de mindste filer.
- Ingen GIF'er. Lav dem om til MP4 eller WebM, de fylder meget mindre:

```bash
ffmpeg -i klip.gif -movflags faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" klip.mp4
```

Et kort klip uden lyd (højst 3 MB) vises sådan:

```markdown
::klip[Sådan installerer du et plugin]{src="../../_assets/installer-plugin.mp4"}
```

Længere videoer lægges på YouTube og vises med id'et (de 11 tegn efter `v=` i linket):

```markdown
::video{youtube="dQw4w9WgXcQ"}
```

Videoen hentes først fra YouTube, når man trykker på den.

## Det tjekket afviser

- HTML (brug Markdown og udvidelserne ovenfor)
- variabler og udvidelser, der ikke findes
- links til guides og filer, der ikke findes
- billeder uden beskrivelse, for store filer og GIF'er
- embeds fra andre sites end YouTube

Vil du tjekke selv, før du sender: `npm install` og så `npm run validate`.

## Licens

Når du bidrager, siger du ja til, at dit bidrag bruges under [CC BY-SA 4.0](LICENSE). Billeder skal du selv have taget eller have lov til at bruge.
