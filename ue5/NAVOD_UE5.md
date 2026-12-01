# GTA: Rimavská Sobota — Unreal Engine 5.5 Edition (Krokový návod)

Kompletný desktopový **Unreal Engine 5.5** projekt postavený na reálnych dátach Rimavskej Soboty (rovnaká technológia ako *Humenné Simulator* — **Nanite + Lumen GI + Virtual Shadow Maps + Chaos Vehicles + Fab/Quixel Megascans**).

---

## Čo je už pripravené v tomto repozitári (`ue5/`)

| Zložka | Obsah |
|---|---|
| `ue5/GTA_RimavskaSobota/` | Hotový **UE 5.5 projekt** (`GTA_RimavskaSobota.uproject`) s prednastaveným Lumenom, Nanite, Virtual Shadow Maps, TSR, Chaos Vehicles a GTA ovládaním (`WASD`, `E` nastúpiť/vystúpiť, `Space` ručná brzda, `C` kamera, `M` mapa). |
| `ue5/GIS_Data/` | **Reálny 16-bitový výškový model terénu** (`RS_Terrain_Heightmap_1009x1009_16bit.png` + `.r16`, `194.4 m – 312.9 m n. m.`), **4K satelitné ortofoto** (`RS_Orthophoto_4096.jpg`) zarovnané 1:1 na `4032 m × 4032 m`, a **2K kruhová minimapa** (`RS_Minimap_OSM_2048.png`) v štýle Humenné Simulator. |
| `ue5/Assets/City/` | **8 hotových 3D `.glb` vrstiev celej Rimavskej Soboty** (5 664 budov, 1 041 ulíc, cyklotrasy RS–Poltár a RS–Kurinec, rieka Rimava, dominanty — **216 323 trojuholníkov**, každá budova sedí na reálnej nadmorskej výške bez vznášania sa, metrické UV pre 4K PBR textúry). |
| `ue5/ReferencePhotos/` | **16 reálnych 4K/HD fotiek budov Rimavskej Soboty** z Wikimedia Commons (Hlavné námestie, Gemersko-malohontské múzeum, Bottova, historické domy) + licencie v `ATTRIBUTIONS.md`. |
| `ue5/Vehicles/vehicle_specs.json` | Autentická fyzika pre **Škoda 120 GLS**, **Tatra 603**, **Škoda TAZ 1203** a **Lada 1200** (hmotnosti, ťažiská vzadu, krútiaci moment, prevodovky pre UE5 Chaos Vehicles). |
| `ue5/scripts/fetch_streetview_facades.py` | Skript na sťahovanie kolmých **Google Street View** referenčných záberov fasád ulíc RS (191 fasád okolo Hlavného námestia je už vypočítaných v `ue5/StreetView_Cache/streetview_facade_manifest.json`). |
| `ue5/blender/enhance_rimavska_sobota.py` | Skript pre **Blender 4.x**, ktorý načíta celé mesto do vrstiev a pripraví `RimavskaSobota_Master.blend` na detailné domodelovanie dominánt (Kostol sv. Jána Krstiteľa, Čierny orol, JYSK, Kaufland). |

---

## Krok 1: Nainštaluj Unreal Engine 5.5 + Blender (zadarmo)

1. Stiahni a nainštaluj **Epic Games Launcher**: https://store.epicgames.com/en-US/download
2. V Launcheri otvor záložku **Unreal Engine → Library → `+`** a nainštaluj **Unreal Engine 5.5** (odporúčané PC s Windows 11 + NVIDIA RTX / AMD RX grafickou kartou; funguje aj na Mac Apple Silicon M2/M3/M4 Pro/Max).
3. *(Voliteľné pre detailné fasády)* Stiahni zadarmo **Blender 4.x**: https://www.blender.org/download/

---

## Krok 2: Stiahni projekt a otvor ho v Unreal Engine 5.5

```bash
git clone https://github.com/radocegledy-max/GTA_RS.git
```

1. Otvor súbor **`GTA_RS/ue5/GTA_RimavskaSobota/GTA_RimavskaSobota.uproject`** dvojklikom.
2. Keď sa Unreal Engine opýta *„Would you like to rebuild missing modules (`GTA_RimavskaSobota`)?“*, klikni **Yes** (automaticky skompiluje náš hotový C++ kód pre chodca, 4 autá, prepínanie `E`, kruhovú minimapu a analógový tachometer — na Windows potrebuješ bezplatné Visual Studio 2022 s *Game development with C++*, na Macu Xcode).

---

## Krok 3: 1-klik import celej Rimavskej Soboty a okamžité hranie

1. V hornom menu Unreal Editora klikni **`Tools → Execute Python Script...`** a spusti **jeden jediný súbor**:
   **`ue5/GTA_RimavskaSobota/Content/Python/00_RUN_ALL_SETUP.py`**
   - Automaticky naimportuje všetkých 8 `.glb` vrstiev mesta + Nanite + kolízie + 4K ortofoto + 2K minimapu + Lumen oblohu + nastaví `RSGameMode`.
2. *(Odporúčané — 15 sekúnd pre reálne kopce)* Prepni režim vľavo hore na **`Landscape` → `Import from File`**:
   - Súbor: `ue5/GIS_Data/RS_Terrain_Heightmap_1009x1009_16bit.png`
   - **Location:** `X = 0.0`, `Y = 0.0`, `Z = 4456.7`
   - **Scale:** `X = 400.0`, `Y = 400.0`, `Z = 23.1486`
   - Klikni **`Import`** a spusti ešte raz `02_create_pbr_materials.py` (natiahne 4K satelitné ortofoto priamo na terén).
3. Stlač zelené **`PLAY` (`Alt + P`)** — okamžite stojíš na Hlavnom námestí pri všetkých 4 autách:
   - **`WASD`** — chôdza / jazda autom, **`Shift`** — šprint, **`Space`** — skok / ručná brzda (drift)
   - **`E`** — nastúpiť do najbližšieho auta / vystúpiť na chodník
   - **`Tab`** — okamžité prepnutie medzi **Škoda 120 GLS**, **Tatra 603 V8**, **Škoda TAZ 1203** a **Lada 1200**
   - **`C`** — kamera (3. osoba / kapota / filmová), **`L`** — svetlá, **`M`** — veľká mapa Rimavskej Soboty
   - Vľavo dole máš živú **kruhovú OSM minimapu** s názvom štvrte, vpravo dole **analógový 0–240 km/h tachometer** s otáčkomerom a prevodovkou.

---

## Krok 4: Fotorealistické 4K PBR materiály & stromy zadarmo (Fab / Quixel Megascans)

Toto je presne ten krok, ktorý z hrubého 3D modelu urobí **Humenné Simulator kvalitu**:
1. V Unreal Editore otvor **`Window → Fab`** (oficiálna knižnica Epic Games — Quixel Megascans materiály sú zadarmo pre Unreal Engine).
2. Stiahni a pretiahni rovno na materiálové sloty importovaných budov a ciest (UV sú už metricky nastavené 1:1, nič nemusíš mapovať):
   - **Asfalt ciest (`M_RS_Asphalt_*`)** → hľadaj `European Asphalt Road` / `Worn Asphalt`
   - **Historické omietky (`M_RS_Historic_Plaster_*`)** → hľadaj `Aged European Plaster` / `Stucco Facade`
   - **Paneláky (`M_RS_Panelak_*`)** → hľadaj `Concrete Panel Facade`
   - **Strechy (`M_RS_Roof_Terracotta`)** → hľadaj `Clay Roof Tiles`
   - **Stromy do parkov a popri Rimave** → hľadaj `European Beech` / `European Linden` / `Meadow Grass` (Nanite Foliage) a nastriekaj ich cez **Foliage Tool** alebo **PCG**.

---

## Krok 5: Reálne 3D autá (Škoda 120, Tatra 603, TAZ 1203, Lada 1200) + Chodec

1. V Unreal Editore klikni **`Content Drawer → + Add → Add Feature or Content Pack...`**:
   - Pridaj **`Vehicle`** (hotová Chaos Vehicle fyzika + kamera + tachometer)
   - Pridaj **`Third Person`** (hotová animovaná chodiaca/bežiaca postava s tieňmi presne ako v Humenné Simulator)
2. Stiahni reálne high-poly 3D modely áut (`.glb` / `.fbx`) zo **Sketchfab** alebo **Fab**:
   - Škoda 120 / 105: https://sketchfab.com/search?q=skoda+120&type=models
   - Tatra 603: https://sketchfab.com/search?q=tatra+603&type=models
   - Škoda 1203 (TAZ): https://sketchfab.com/search?q=skoda+1203&type=models
   - Lada 1200 / VAZ 2101: https://sketchfab.com/search?q=lada+2101&type=models
3. Nastav v Chaos Vehicle Blueprinte hodnoty z `ue5/Vehicles/vehicle_specs.json` (hmotnosť, motor vzadu pri Škode 120 a Tatre 603, prevodové pomery) — autá sa budú správať reálne na cestách RS.

---

## Krok 6: Reálne budovy podľa Google Street View (voliteľný zrýchľovač)

Ak chceš stiahnuť kolmé Street View fotky presne pre každú budovu na Hlavnom námestí, Malohontskej či Francisciho:

1. Získaj bezplatný Google Maps API kľúč (**10 000 Street View volaní mesačne zadarmo**):
   - Otvor https://console.cloud.google.com/google/maps-apis/
   - Zapni **Street View Static API** → **Credentials → Create API key**.
2. Spusti lokálne na svojom PC (kľúč nikdy nedávaj do gitu!):
   ```bash
   GOOGLE_MAPS_API_KEY="TVOJ_KLUC" python3 ue5/scripts/fetch_streetview_facades.py --radius 250 --limit 60
   ```
3. Obrázky sa uložia do `ue5/StreetView_Cache/` s presnými číslami budov a azimutmi — otvor `ue5/blender/enhance_rimavska_sobota.py` v Blenderi a použi ich ako 1:1 referenciu pri domodelovaní hero ulíc (Kostol sv. Jána Krstiteľa, Čierny orol, JYSK, Kaufland).
