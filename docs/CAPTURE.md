# Ako dostať do mesta skutočné fasády

Povrch, terén, strechy a stromy sú zo štátnych dát a sú skutočné. Chýbajú fasády: zo vzduchu ich
nevidno, takže ich treba nasnímať z ulice. Tento dokument opisuje najlacnejší spôsob, ako to
vyskúšať na jednom mieste, skôr než sa do toho naleje viac.

## Pilot: Hlavné námestie

Cieľ: jedno miesto, ktoré vyzerá ako skutočnosť, a na ňom jedna reklamná plocha. Až potom má zmysel
ukazovať to komukoľvek, kto má za reklamu platiť.

### 1. Nasnímanie

- **Zo zeme** (rozhoduje, lebo hráč sa pozerá z výšky očí): 360° kamera alebo telefón, pomalá
  chôdza po obvode námestia a krížom, ideálne pri zamračenej oblohe a s čo najmenej ľuďmi.
  Rátaj s 30–60 minútami záznamu.
- **Zo vzduchu** (strechy, celok): dron. Pred letom si over aktuálne pravidlá — registráciu
  prevádzkovateľa, zóny Dopravného úradu nad centrom a to, či sa na letecké snímkovanie vyžaduje
  súhlas Ministerstva obrany. Z tohto prostredia som to overiť nevedel.
- **Tváre a ŠPZ** treba pred zverejnením rozmazať. Pri fotorealistickom zábere verejného
  priestoru je to povinnosť (GDPR), nie detail.

### 2. Spracovanie

Dve cesty, dajú sa kombinovať:

- **Gaussian splat** — najvernejší vzhľad, najmenej práce. Nástroje: Postshot, nerfstudio/gsplat,
  alebo cloudové služby. Výstup `.ply` alebo `.spz` (`.spz` je asi 10× menší, na web vhodnejší).
- **Fotogrametrický model** — horší vzhľad, ale je to pevná geometria. Nástroje: RealityScan,
  Metashape. Výstup 3D Tiles.

Splat nemá kolízie. Na chodenie po námestí stačí terén zo základnej vrstvy; kde treba steny,
pridá sa jednoduchý GLB cez pole `collision`.

### 3. Zapojenie

1. Súbory daj do `public/world/capture/namestie/`. Súbory nad 100 MB do repozitára nepatria
   (limit GitHubu) — tie idú na úložisko a do `url` sa zapíše celá adresa.
2. Skopíruj `public/world/world.json` ako `public/world/staging.json` a pridaj vrstvu:

   ```json
   {
     "id": "namestie",
     "type": "splat",
     "url": "/world/capture/namestie/namestie.spz",
     "position": [-352, 0, -78],
     "onGround": true,
     "rotationY": 0,
     "scale": 1,
     "mask": [[-420, -130], [-290, -130], [-290, -20], [-420, -20]]
   }
   ```

3. Otvor `/?world=staging` a dolaď `position` (metre: východ, výška, juh; dá sa použiť aj
   `lat`/`lon`), `rotationY` a `scale`, kým záber nesadne na cesty.
   **Na toto zatiaľ nie je nástroj** — robí sa to úpravou čísel. Je to prvá vec, ktorú sa oplatí
   dorobiť, keď bude existovať prvý skutočný záber, nie skôr.
4. `mask` je obrys, v ktorom schematické budovy zmiznú, aby neprerážali cez záber. Prejaví sa
   po novom builde.
5. Keď to sedí, vrstvu presuň do `world.json`.

### 4. Kedy pilot uspel

Predtým, než začneš, si napíš, čo znamená „uspel". Návrh: záber námestia sa na bežnom telefóne
načíta do 10 s, drží aspoň 30 snímok za sekundu a aspoň jeden platiaci záujemca povie áno na
konkrétnu cenu. Ak nie, ďalšie ulice nesnímaj.

## Sochy a pamätníky

35 pamätníkov je v meste označených podstavcom. Každý sa dá nahradiť skenom:

1. Obíď sochu s telefónom (60–150 fotiek, alebo appka na 3D skenovanie).
2. Exportuj GLB, ideálne do 5 MB.
3. Zapíš do `public/world/artifacts.json`:

   ```json
   [{ "id": "padlym-1sv", "url": "/world/artifacts/padlym-1sv.glb", "position": [-319.4, 0, -86.1],
      "rotationY": 140, "replaces": "Padlým v 1. svetovej vojne" }]
   ```

   `replaces` musí byť presný názov pamätníka z mapy (tento príklad je skutočný pamätník na
   Hlavnom námestí); podstavec potom zmizne.

## Štátne dáta (ÚGKK) sú už zapracované

Ortofotomozaika, model terénu a model povrchu sú v meste použité (pozri README). Keď ÚGKK vydá
2. cyklus laserového skenovania pre okolie Rimavskej Soboty (lokalita 47, rozlíšenie 0,5 m),
strechy sa dajú prepočítať nástrojmi v `tools/geodata/` na dvojnásobnú podrobnosť.
