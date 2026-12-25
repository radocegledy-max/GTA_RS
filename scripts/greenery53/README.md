# Kontrola zelene v53

Podklady: letecký lidar ÚGKK SR (DMP − DMR, mriežka 0,5 m, `ndsm.npy`), Ortofotomozaika SR 2024 (GKÚ, NLC),
pôdorysy `rs-buildings-3d.json`, cesty po `applyRoadFits`, ploty `rs-fences90.json`.
Cesty v skriptoch ukazujú do pracovného priečinka kontroly; rastre nie sú v repozitári.

Poradie: `export.mjs` (všetky stromy a cesty) → `rast.py`, `rgbfill.py`, `prep2.py` (rastre) → `audit.py` (meranie
každého stromu) → `decide.py` (rozhodnutie pre každý strom) → `missing.py` (vrcholy lidaru bez stromu) → `apply.py`.

Pravidlá, vždy na jeden strom podľa jeho merania:
- lidar do 3 m nič vyššie než 2 m → strom neexistuje (staré zoznamy: hodnota 0 v `src/data/tree-fixes53.json`);
- kmeň mimo koruny a voľný vrchol lidaru do 4,5 m → posun na vrchol;
- výška mimo ±30 % voči lidaru → výška z lidaru; polomer koruny (prstenec, kde povrch klesne pod polovicu výšky)
  mimo ±30 % → šírka z lidaru;
- kmeň na ceste, chodníku, v rieke, v budove alebo na línii plota → posun na najbližšiu voľnú zem pod korunou;
- koruna siaha do budovy a strecha na ortofote nie je zelená → koruna končí pri stene;
- doplnené stromy: vrchol ≥ 4 m, koruna zelená na ortofote, nie stožiar ani strecha, do 3 m žiadny strom
  a koruna nie je pokrytá susedmi. Druh neoverený, všetky listnaté.

`audit53.json` je záznam: každý zmenený strom s pôvodnými a novými hodnotami a s meraním, doplnené stromy,
odstránené kríky a úseky živých plotov.
