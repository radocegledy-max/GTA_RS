# Kontrola prekrytých meraní v Rimavskej Sobote

Skript preverí všetky stavby so stavom `review` v zadanom audite. Hľadá stopy po viacerých výškových vrstvách toho istého povrchu. Zachová pôvodné výšky, body, príznaky aj ich prahy. Výsledok určuje, kde má zmysel otvoriť zdrojové jazdy. Samotná zhoda rovín neurčuje príčinu ani správnu výšku.

## Spustenie

Z koreňa projektu použite Python 3.10+, NumPy, SciPy a Shapely 2. Výstup musí byť v súkromnom adresári mimo webu a zdrojového kódu.

```sh
python3 -B scripts/scan_layers_test.py
python3 -B scripts/scan_layers.py --out /tmp/rs-layers
python3 -B scripts/scan_layers_test.py /tmp/rs-layers/layers.json public/data/rs-city-audit.json
```

Alternatívny audit zadajte cez `--audit` aj v poslednom teste. Pri zmene výšok treba najprv obnoviť počty v mestskom audite. Výpočet sa pri rozdielnom počte bodov alebo vysokých buniek zastaví. Prvý beh prečíta všetky dlaždice. Prípadné `--workers 2` zrýchli prvú extrakciu okolia za cenu vyššej pamäťovej záťaže. Medzivýsledky zostanú v podadresári `cache`. Po zmene dlaždíc sa použije iná vyrovnávacia pamäť pre exteriér. Nezdieľajte rovnaký adresár medzi súbežnými behmi.

Voliteľným opakovaným prepínačom `--poses /cesta/k/trajektoriam` pridáte zoznam blízkych jázd. Každý adresár obsahuje `directories.json` s mapovaním kľúča na názov projektu a príslušné súbory `<kľúč>.csv` so súradnicami kamier v S-JTSK. Použijú sa závislosti projektu `bake_lidar_facades.py`, vrátane OpenCV, pyproj, Pillow a laspy. Zoznam rešpektuje vylúčené panorámy a rovnaké názvy snímok počíta raz. Proximita do 32 m od pôdorysu je pomôcka pri dohľadaní podkladov. SRF1 neobsahuje pôvodné ID jazdy. Ani jediná blízka jazda preto nepotvrdzuje pôvod bodov.

## Ako čítať výsledky

- `layers.csv` je zoznam objektov, odchýlok, príčin zamietnutia, dlaždíc a voliteľne projektov s časmi najbližších panorám. Podrobnosti sú v `layers.json`. Výstupy patria do súkromnej diagnostiky. Neukladajte ich do verejného priečinka.
- `auditSha256` a `inputSha256` identifikujú použitý audit, register, dáta dlaždíc, model terénu, zarovnanie aj cestnú sieť. Surové body pochádzajú z už zredukovaných SRF1. Súčet `sampleCount` je súčet auditových počtov za kontrolované objekty. Počty v `tiles` sú len vnútorné vzorky po filtrovaní zelene a okrajov. `files` prekladá čísla dlaždíc na názvy súborov.
- Každá prijatá dvojica rovín uchováva `pairs` v poradí číslo hornej dlaždice, index horného bodu, číslo dolnej dlaždice, index dolného bodu. Indexy sú od nuly, v pôvodnom poradí po rozbalení SRF1. Test ich dekóduje zo zdrojových bajtov, opäť vypočíta roviny a skontroluje nezávislé páry. Všetky výšky aj rozdiely sú v metroch v lokálnej sústave hry. Roviny majú tvar Y = aX + bZ + c. Kladné `offset` znamená výšku hornej vrstvy nad dolnou v strede kontrolovanej plochy.
- `sparse` znamená nedostatočné množstvo blízkych párov, `no_plane` chýbajúcu preukázateľnú rovinu a `weak` konkrétne neúspešné kontroly v poli `failed`. `flat` môže byť prirodzená dvojica vodorovných povrchov ako podlaha a prestrešenie. `inclined` je dvojica podobných šikmých rovín. `cross_surface` vyžaduje aj nezávislý rozdiel v okolí cesty zhodný do 21 cm. Samostatný príznak `facadeLayer` skúša opakovanie steny aj vonkajšieho povrchu. Ani jeden príznak nemení stav budovy.
- Vzorky pod viacerými hypotézami toho istého objektu a bunky prekrývajúcich sa okolí susedných domov sa môžu prekrývať. Počty z rôznych hypotéz nesčítavajte. Štatistiky všetkých testov sú podmienené dostupnosťou a výberom párov. Nepredstavujú pravdepodobnosť chyby ani odhad presnosti celej budovy.

## Oddelené skúšky

1. Extrakcia kopíruje priestorový filter z `audit_returns.py` a kontroluje `count` aj `highCells`. Pri `higher_points` hľadá páry medzi vnútornými bodmi nad vrchom modelu o viac než 1,5 m a bodmi od 1,45 m nad základňou do 0,7 m nad vrchom. Pri samotnom `height` sa pásma delia na 60 % výšky, aspoň 2,5 m nad základňou. Posudzovaný rozsah rozdielov je približne 1,18 až 11,95 m.
2. Celé metrové bunky sa podľa parity súradníc rozdelia na odhad a kontrolu. Medzi najviac 16 najbližšími bodmi do 21,5 cm pôdorysne sa vo vzorke na odhad vyberie najviac sedem častých výškových rozdielov. Po jednoznačnom párovaní a robustnom výbere sa horná a dolná rovina vypočítajú oddelene. Jednu dvojicu rovín musí podopierať aspoň 12 párov pri odhade a 7 v kontrole, spolu aspoň 25 párov zo 7 buniek, z toho kontrolné z aspoň 3 buniek. Vyžaduje sa rozpätie aspoň 3,7 m a rozptyl naprieč plochou so smerodajnou odchýlkou aspoň 34 cm, aby neprešla úzka hrana.
3. V kontrole sa najprv hľadajú páry v pásme 25 cm okolo hornej roviny a 29 cm okolo rozdielu po zohľadnení sklonu. P90 absolútnej chyby rozdielu týchto párov musí byť najviac 16 cm, pri každej rovine do 19 cm. Zhoda všetkých troch veličín do 16 cm platí aspoň pre 76 % párov a 45 % horných bodov v pásme. Rozdiel gradientov je najviac 0,065. Za šikmý sa považuje priemerný sklon od 0,18 do 1,23.
4. V okruhu 18 m sa samostatne vyhľadajú dvojice plôch v rovnakej bunke 1,25 m z `scan_datum.py`. Vylúčia sa bunky do 1,15 m od budov aj do 9 m od mapovaných mostov. Odhad a kontrola sú v oddelených päťmetrových blokoch. Široká zhoda potrebuje aspoň po 12 bunkách v oboch častiach, najmenej 8 % okolia, rozpätie aspoň 8 m, priečnu odchýlku aspoň 1,25 m a P90 rozdielu od odhadu do 22,2 cm zo smerovo vybraných párov v pásme 34 cm. Cestná kontrola navyše vyžaduje aspoň 10 párov pri osi cesty do 3 m a medián absolútnej odchýlky aspoň jednej vrstvy od DEM + 0,14 m do 75 cm.
5. Fasádna kontrola vyžaduje pri obvode budovy aspoň 8 stĺpcov šírky 62,5 cm v rozpätí aspoň 6 m. Oba konce dvoch samostatných súvislých úsekov vysokých aspoň 2,2 m sa musia zopakovať s rovnakým výškovým rozdielom do 27 cm. Aspoň 4 dvojice v rozpätí aspoň 5 m musia mať obe päty pri príslušných vrstvách vonkajšej plochy do 4 m. Výstupy `samples` a `wallExamples` uvádzajú stred bunky X, Z a výšky oboch povrchov alebo výšky začiatku a konca oboch zvislých úsekov.

## Kontrolný beh pre 428 objektov

Audit `a8112631cb2e2588e7e6e155df1af464b3f47bbf322d7c3144b89a5b3493bec5` obsahoval 396 prípadov s vysokými bodmi a 34 s príznakom výšky, z toho dva s oboma. Súčet auditových počtov je 4 019 050 vzoriek. Spätne sa z pôvodných SRF1 overilo 1 383 rôznych indexov pre prijaté páry. V 148 prípadoch nebolo dosť párov, v 133 sa nenašla rovina a 142 neprešlo aspoň jednou kontrolou. Jedna dvojica bola takmer vodorovná, štyri stavby mali aspoň jednu zhodnú šikmú dvojicu. Pri žiadnej z týchto štyroch nevychádza rovnaký rozdiel aj v nezávislej cestnej kontrole.

| Objekt | Rozdiel rovín | Páry pri odhade | Zhodné páry v kontrole | P90 rozdielu | Dlaždica |
|---|---:|---:|---:|---:|---|
| 3111 Šrobárova 11/12 | 5,535 m | 167 | 140 zo 141 | 0,095 m | t_0_1 |
| 2816 Trhové námestie 6026/1C | 5,908 m | 28 | 29 z 31 | 0,123 m | t_0_2 |
| 3101 B. Bartóka 5215/20A | 4,679 m | 12 | 18 z 19 | 0,114 m | t_-3_1 |
| 4731 Daxnerova 470/2 | 2,869 m | 14 | 14 zo 16 | 0,147 m | t_-1_-4, t_0_-4 |

Tabuľka uvádza pri každej stavbe riešenie s najväčším počtom zhodných kontrolných párov. Pri 3111 vychádza aj 6,095 m, pri 3101 aj 4,240 a 5,016 m. Nejednoznačnosť je ďalším dôvodom na dohľadanie originálov. Vodorovná dvojica pri terase 4494 má rozdiel 3,360 m, čo môže vysvetliť reálna konštrukcia. Na Trhovom námestí pri 2804 nestačila zhoda smerov a pri 2822 nevyhoveli kontrolné odchýlky.

V okolí 54 budov sa opakujú rozsiahle vonkajšie plochy, pri 46 z nich aj blízko cesty. Len pri **3208, P. Hostinského 6098/1** sa zopakovali aj oba konce zvislých úsekov pri stene. Dlaždice `t_-1_4` a `t_0_4` sú prvé na dohľadanie v pôvodných jazdách. V 521 bunkách vrátane 321 pri ceste je rozdiel 5,12 m, P90 v 264 kontrolných bunkách je 16 cm. Na oboch vrstvách je veľmi podobné rozpätie výšok P95 − P05 okolo 48 cm. Voči DEM + 0,14 m sú mediány rozdielu +0,34 a +5,45 m. Na fasáde je 14 opakovaných stĺpcov v rozpätí približne 44 m. Päť z nich má obe päty v súlade s okolitými plochami. Vnútorné roviny tejto budovy neprešli kontrolou. Pri 2570 na B. Bartóka vychádza rozsiahla vonkajšia dvojica s rozdielom 5,28 m bez podobnej opory na fasáde.

## Overenie pôvodných meraní

1. Vyhľadajte originály podľa prekryvu pôdorysu, času najbližších panorám a rozsahu konkrétneho LAS. Overte aj jazdy bez panorám. Pri rozdelenom spracovaní skontrolujte všetky diely a spárovanie lokálnej dráhy so svetovými súradnicami.
2. Pre každú jazdu osobitne uložte názov a odtlačok súboru, index a pôvodnú výšku bodu, transformačnú maticu, čas, súradnicový systém a použitý `datumOffset`. Overte pôdorysné S-JTSK, výškový systém Bpv alebo elipsoidické výšky aj prevod. V `build_scan_surfels.py` sa odhad zvislej korekcie robí zo vzorky na začiatku platného úseku. Pri rozdielnych druhoch povrchu sa oplatí preveriť jeho stabilitu po celej trase.
3. Porovnajte pevné body na viacerých stranách stavby s nezávislým meraním. Ak je pokrytie, použite klasifikované pozemné body leteckého LAZ, zamerané prahy, steny a pevné hrany. Vopred vyhraďte priestorovo oddelené kontrolné úseky a nevyužite ich pri odhade transformácie. Ak sa rozdiel mení s polohou alebo časom, skontrolujte náklon a drift dráhy.
4. Najprv obnovte dotknuté dlaždice do oddeleného výstupu so zachovanými ID jázd. Zopakujte kontrolu povrchov aj nezmenený mestský audit. Skontrolujte strechu, pätu steny a susedné stavby aj na kontrolných úsekoch. Rozdiely v tomto prehľade samy osebe neoprávňujú na hromadný posun jazdy, dlaždice ani modelu.

## Voliteľná kontrola výšky kamery

Pri zadaní `--poses` sa pre dvojice pri ceste objaví pole `cameraChecks`. Z hodnôt Z v pôvodnom CSV sa odpočíta výškový počiatok hry `center_m`. Neaplikuje sa odhadnutá výšková korekcia z LAS. Každá blízka poloha môže dostať najviac jednu dvojitú bunku do 2 m. Pre každú bunku sa počíta len najbližšia z pridelených polôh. `aboveLow` a `aboveHigh` sú mediány rozdielu medzi výškou kamery a príslušnou vrstvou. Záporná hodnota znamená, že vrstva je nad polohou kamery a jej použitie ako lokálneho povrchu vozovky je sporné.

Pre tú istú trasu sa samostatne odhaduje výška kamery nad DEM + 0,14 m na úsekoch aspoň 50 m od skúmanej budovy vnútri pokrytia terénu. Každý päťmetrový blok prispieva jedným mediánom. Referencia `aboveDistantDEM` musí ležať v pásme 1,4 až 3,2 m, mať podporu aspoň 20 blokov a P90 odchýlky od mediánu do 0,80 m. Miestna vzorka potrebuje aspoň 10 buniek, z toho aspoň 5 do 3 m od osi cesty, rozpätie aspoň 8 m a P90 odchýlky do 40 cm. `consistentWith` pomenuje úroveň, keď práve jeden z oboch rozdielov vyhovuje tejto skúške a leží do 50 cm od referencie.

Pri 51 dostupných projektoch a 41 183 polohách kamier zodpovedala výška kamery v 22 zo 46 okolí s cestnou kontrolou dolnej vrstve a v piatich hornej. Pri 18 nebolo dosť potvrdení. Pri jednej budove sa blízke projekty líšia. Pri 3208 sa na 18 rôznych bunkách pri ceste vyskytuje kamera v mediáne 2,44 m nad dolnou plochou a 2,63 m pod hornou. Vzdialená referencia z 669 blokov je 2,42 m. Pri 2408 na Námestí M. Tompu je to naopak 2,39 m nad hornou a 4,60 m nad dolnou, pri referencii 2,51 m. Pri 3114 sú medzi vrstvami približne 2,56 m. Jedna dráha výškovo zodpovedá dolnej ploche na 126 bunkách a druhá hornej na 12 iných bunkách. Tieto jazdy majú rôzne priebehy. Ich spoločné povrchy treba skontrolovať priamo v pôvodných dieloch pred zlúčením.

Výška voči DEM je len kontrola vnútornej zhody súradníc danej trasy. Odlišné výškové systémy, posun trasy v pôdoryse, odlišná výška zariadenia nad zemou alebo skutočný rozdiel povrchov môžu výsledok ovplyvniť. Táto skúška nedokazuje pôvod jednotlivých bodov ani správnosť zvolenej vrstvy.
