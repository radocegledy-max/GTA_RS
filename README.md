# Virtuálna Sobota

Digitálne dvojča Rimavskej Soboty v prehliadači: chôdza, jazda autom, merané reklamné plochy
a vrstvy, do ktorých sa dá postupne dopĺňať nasnímaná (fotorealistická) realita.

## Čo to je a čo nie

- **Je to** presná schéma mesta z otvorených dát: 5 648 budov, 124,8 km ciest, terén, voda, koľaje,
  35 pamätníkov ako označené miesta. Tvar a poloha sedia, vzhľad je zámerne neutrálny.
- **Nie je to** fotorealistická kópia. Fotorealizmus skutočného mesta sa nedá naprogramovať, dá sa
  len nasnímať. Appka je postavená tak, aby sa nasnímané časti dali zapojiť bez zásahu do kódu
  — pozri [docs/CAPTURE.md](docs/CAPTURE.md).
- Čo je v základnej vrstve **odhad**, nie meranie: výšky 5 162 z 5 648 budov (OSM ich neuvádza),
  tvary striech, šírky chodníkov (OSM chodníky v meste nemá), stromy (len orientačne v parkoch),
  dlažba Hlavného námestia.

## Ovládanie

| | |
|---|---|
| WASD / šípky | pohyb, v aute plyn, brzda, riadenie |
| Shift, medzerník | beh / skok, v aute ručná brzda |
| E alebo F | nastúpiť, vystúpiť |
| M | mapa, kliknutím sa presunieš |
| C, T | kamera, čas dňa |
| B | reklamné plochy (editor) |
| R | postaviť auto na kolesá |

Na mobile dotykové ovládanie. `?q=low|medium|high` vynúti kvalitu.

## Z čoho sa svet skladá

`public/world/world.json` je zoznam vrstiev. Appka nevie nič o konkrétnom obsahu, len o typoch:

| typ | čo to je |
|---|---|
| `base` | schematické mesto, generuje sa pri builde z `data/source/` |
| `tiles3d` | fotogrametrický model (OGC 3D Tiles) |
| `splat` | gaussian splat (`.ply`, `.spz`, `.sog`, `.ksplat`) |
| `model` | jeden objekt GLB (socha, budova, čokoľvek) |

Spoločné polia: `id`, `url`, `position [x,y,z]` alebo `lat`/`lon`, `onGround`, `rotationY` (stupne),
`scale`, `mask` (mnohouholník `[[x,z],…]`, v ktorom schematické budovy ustúpia), `collision`
(jednoduchý GLB pre fyziku), `enabled`. Pri `tiles3d` navyše `georeferenced`, `originHeight`,
`errorTarget`, `upAxis`; pri `splat` `flipY`.

Objekty mimo zoznamu vrstiev (sochy a pod.) idú do `public/world/artifacts.json`; pole
`replaces: "<názov pamätníka>"` odstráni zástupný podstavec.

`?world=<meno>` načíta `public/world/<meno>.json` namiesto ostrého manifestu — na skúšanie nového
záberu bez zásahu do živej verzie. `node tools/make-sample-layers.mjs` vyrobí tri umelé vrstvy
a manifest `sample`, ktorým sa dá overiť, že všetky typy fungujú (`/?world=sample`).

Súradnice: metre, x = východ, y = hore, z = juh, počiatok 48.3827 N, 20.0222 E.

## Reklamné plochy

- Plochy a kampane: `public/world/ads.json`, alebo databáza, ak je nastavená.
- Editor (kláves B): pridať voľne stojacu plochu alebo plochu na stenu, upraviť, zmazať,
  stiahnuť `ads.json`, uložiť na server.
- **Čo sa počíta ako zobrazenie:** plocha je aspoň 1 s súvisle viditeľná, pod uhlom najviac 55°,
  aspoň z polovice na obrazovke, zaberá aspoň 1,5 % obrazovky, do 160 m a nič ju nezakrýva.
  Meria sa počet zobrazení, sekundy viditeľnosti, kliknutia a dosah (počet rôznych návštev).
- Návšteva je náhodné číslo platné do zatvorenia karty. Žiadne cookies, žiadne osobné údaje.
- **Limit merania:** čísla hlási prehliadač návštevníka. Server ich orezáva a neznáme plochy
  zahadzuje, ale nie je to auditované meranie. Na prvých zákazníkov stačí; pred predajom vo veľkom
  treba pridať obmedzenie počtu požiadaviek.

### Server (Vercel)

Tri funkcie v `api/`: `GET/PUT /api/ads`, `POST /api/impressions`, `GET /api/stats?from=&to=`.
Bez databázy appka funguje ďalej zo súboru `ads.json`, len sa nič nemeria.

Na zapnutie merania treba v projekte na Verceli nastaviť dve premenné:

- `DATABASE_URL` — PostgreSQL (napr. Neon cez Vercel Storage); tabuľky sa vytvoria samy,
- `ADMIN_TOKEN` — dlhé náhodné heslo (aspoň 16 znakov) na ukladanie plôch a čítanie štatistík.

## Vývoj

```bash
npm install
npm run dev     # skompiluje mesto a spustí lokálny server
npm test        # fyzika terénu, jazda, pravidlá merania
npm run build   # produkčný build do dist/
```

Testy API proti databáze bežia, keď je nastavené `TEST_DATABASE_URL`.

## Stav

Overené (testy alebo snímky z behu): kompilácia mesta, načítanie do 2 s, chôdza, jazda, kolízie,
deň/súmrak/noc, reklamné plochy a meranie vrátane API proti PostgreSQL, všetky tri typy vrstiev
na umelých dátach.

Neoverené alebo chýba: skutočný nasnímaný obsah (žiadny zatiaľ neexistuje), nástroj na zarovnanie
záberu s mapou, výkon na reálnych telefónoch (testované len v softvérovom vykresľovaní), doprava
a chodci, import výšok budov z LiDAR-u.

## Dáta a licencie

- Mapové dáta © prispievatelia OpenStreetMap, licencia ODbL.
- Terén: Mapzen Terrain Tiles (AWS Open Data).
- Postava `public/models/mannequin.glb` je ukážkový model z three.js (pôvod Mixamo). Je to
  dočasná figurína; pred komerčným spustením ju treba nahradiť vlastnou.
- V repozitári nie je nič odvodené z Google Street View ani zo satelitných máp Google.
