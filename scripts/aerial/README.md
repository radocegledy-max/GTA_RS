# Celomestská kontrola podľa leteckého skenu

Podklady (CC BY 4.0): **DMR 5.0** (terén) a **DMP 1.0** (povrch), 1 m, letecké laserové skenovanie 2019 – 2020, ÚGKK SR; **Ortofotomozaika SR 2024**, GKÚ Bratislava a NLC. Stiahnuté rastre nie sú v repozitári. Premenná `RS_AERIAL` určuje pracovný priečinok, v ňom sú `geo/work/dmr_win.npy` a `dsm`, dlaždice snímky `ot/`, `ot17/` a export modelov `models.json`, `mods.json`.

Výškový základ: DMR 5.0 − 252,217 m = výška v hre (medián z ulíc zameraných pozemným skenom).

| Skript | Výstup |
| --- | --- |
| `ground.py`, `fine.py` | `src/data/aerial-ground.json`: terén, jemné bunky násypov a zárezov, mostovky |
| `fit.py`, `conf2.py`, `upper.py`, `fit2.py`, `export.py` | `src/data/aerial-buildings.json`: strechy, výšky, výškové stupne, zaniknuté stavby |
| `miss.py`, `blob.py`, `newb.py`, `silos.py`, `pv.py`, `pv2.py`, `pv4.py` | `src/data/aerial-structures.json`: stavby chýbajúce v pôdorysoch, silá, solárne polia |
| `mktrees.py` | `src/data/aerial-trees.json`: koruny stromov |
| `canopy.py` | `src/data/kurinec-canopy.json`: lesy a stromoradia južne od skenu, z ortofotomapy |
| `cycle_colours.py`, `cycle_decks.py` | farba a značenie cyklotrasy, roviny štyroch lávok v `aerial-ground.json` (spusti po `fine.py`) |
| `f17.py`, `mkortho.py` | `public/textures/rs-ortho2024*.webp` |
| `top.cjs`, `mk.py`, `cmp.py` | kontrolné meranie: výška modelu zhora proti skenu |

Domy, kde pozemný sken z roku 2026 ukazuje iný stav než letecký, sa nemenia (`conf2.py`). Kontrola výsledku: `node scripts/aerial_city_test.mjs`.
