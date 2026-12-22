---
title: Prøv noget af uden at ødelægge serveren
description: Lav en midlertidig kopi af din server, og prøv ændringer af på den.
order: 2
updated: 2026-12-22
---

`/sm test` laver en kopi, som lever i en halv time.

```mc
/sm test
```

Virker det, så behold kopien:

```mc
/sm test behold
```

Ellers smider du den ud, og din rigtige server er ikke ændret:

```mc
/sm test smid
```
