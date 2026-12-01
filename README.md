# GTA: Rimavská Sobota Edition (3D Open-Data City)

Plne hrateľné **3D WebGL2** mestské prostredie Rimavskej Soboty v štýle GTA, postavené na reálnej WGS-84 geografii mesta a slovenských otvorených geodátach.

## Zdroje dát a vrstvy
- **OpenStreetMap (OSM):** cestná sieť, križovatky, kruhové objazdy, železničná trať, parky a živý Overpass konektor na sťahovanie reálnych pôdorysov budov.
- **GKÚ Bratislava / ZBGIS / ÚGKK SR:** 3D budovy, terénny výškopis inšpirovaný DMR 5.0 (Rimavská kotlina 208 m n. m. až svahy Chrenoviska 235+ m n. m.), katastrálna mriežka, hranice mestských častí a prepojenie na oficiálne WMS/Mapka služby (`zbgisws.skgeodesy.sk`).
- **Projektové dokumentácie (nové cyklotrasy):** vyznačené nové cyklochodníky (Rimavská Sobota – Poltár s oceľovým cyklomostom cez Rimavu, Rimavská Sobota – Kurinec, mestský cyklochodník pri Rimave) + priamy **GeoJSON / GPX import** vlastných projektových dokumentácií priamo do 3D sveta.
- **Google Street View:** živá synchronizácia reálnych GPS súradníc (WGS-84) a azimutu auta s 1-klikovým otvorením Google Street View presne z miesta a smeru jazdy (+ možnosť vložiť Google Maps Embed API kľúč pre živý náhľad priamo v hre).

## Vozový park (všetko v 3D)
1. **Škoda 120 GLS** (`1`) — motor vzadu, svižná a hravá do driftu
2. **Tatra 603** (`2`) — legendárna „trojoká“ ministerská limuzína so vzduchom chladeným V8
3. **Škoda TAZ 1203** (`3`) — ikonická trnavská dodávka so strešným nosičom
4. **Lada 1200 / VAZ 2101** (`4`) — klasický žigulík s chrómovými nárazníkmi

## Ovládanie
- `W A S D` / Šípky — jazda
- `Medzerník` — ručná brzda / drift
- `1–4` — okamžitá výmena auta
- `F` — vystúpiť / nastúpiť do auta (chôdza po meste)
- `C` — prepnutie 3D kamery (GTA Chase / Kapota / Orbit / Letecká)
- `E` — klaksón
- `N` — čas dňa a počasie (Zlatá hodinka / Poludnie / Neónová noc / Dážď)
- `M` — interaktívna mapa mesta + rýchly presun (teleport)
- `V` — Google Street View & GPS poloha
- `L` — Dáta & Vrstvy (OSM, ZBGIS, ÚGKK, Cyklotrasy, GeoJSON/GPX import)

## Pripravené na misie
Engine obsahuje čistý modul `MissionSystem` (3D majáky cieľov, trasa na radare, časovač, odmeny), takže ďalšie misie môžeme pridávať priamo bez zásahu do jadra mesta.
