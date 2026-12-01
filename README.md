# GTA: Rimavská Sobota — Unreal Engine 5 Edition (& Web Preview)

Realistický 3D simulátor mesta **Rimavská Sobota** postavený z reálnych geodát (**OpenStreetMap**, **AWS Terrarium DEM**, **ESRI 4K Ortofoto**, **Wikimedia Commons**, **Google Street View Static API** helper) s legendárnymi vozidlami **Škoda 120 GLS**, **Tatra 603**, **Škoda TAZ 1203** a **Lada 1200**.

## 1. Hlavný projekt — Unreal Engine 5.5 pre PC (`ue5/`)

Plná desktopová **Unreal Engine 5.5** edícia (**Nanite + Lumen GI + Virtual Shadow Maps + Chaos Vehicles** — rovnaký engine ako *Humenné Simulator*):

- **`ue5/NAVOD_UE5.md`** — Kompletný krokový návod na otvorenie a 1-klik import mesta v Unreal Engine 5.5
- **`ue5/GTA_RimavskaSobota/GTA_RimavskaSobota.uproject`** — Hotový UE 5.5 projekt s prednastaveným Lumenom, Nanite a GTA ovládaním
- **`ue5/GIS_Data/`** — Reálny 16-bitový DEM terén Rimavskej Soboty (`1009×1009`, `194.4 m – 312.9 m n. m.`), zarovnané **4K satelitné ortofoto** (`4096×4096`) a **2K kruhová OSM minimapa**
- **`ue5/Assets/City/`** — 8 terénne zarovnaných `.glb` vrstiev celej Rimavskej Soboty (**5 664 budov**, **1 041 ulíc**, cyklotrasy RS–Poltár/Kurinec, rieka Rimava, dominanty)
- **`ue5/ReferencePhotos/`** — 16 otvorených 4K/HD referenčných fotiek budov Rimavskej Soboty (Wikimedia Commons CC-BY-SA)
- **`ue5/Vehicles/vehicle_specs.json`** — Chaos Vehicle fyzikálne profily (Škoda 120 GLS, Tatra 603, TAZ 1203, Lada 1200)
- **`ue5/scripts/fetch_streetview_facades.py`** — Nástroj na sťahovanie kolmých Google Street View referencií budov (predpočítaných 191 fasád centra RS)
- **`ue5/blender/enhance_rimavska_sobota.py`** — Blender 4.x master scéna pre detailné domodelovanie dominánt

## 2. Webový 3D náhľad (`https://gta.cegledy.sk`)

Ľahký prehliadačový Three.js + PWA náhľad mapy a geodát Rimavskej Soboty (`src/`, `public/`), nasadený automaticky cez Vercel na `https://gta.cegledy.sk`.
