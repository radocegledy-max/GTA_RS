# Rimavská Sobota · 3D mesto a kataster

## Ako otvoriť model

V samostatnom súbore RS-v37-budovy.html sa ako prvá otvorí budova 2802. Klikni na **Stena 11** alebo **Stena 9** a zobrazí sa snímka steny. Ťahaním objekt otáčaš a kolieskom ho priblížiš. Zadaj číslo budovy alebo časť názvu či adresy. Budovy s výškou po odkvap môžeš meniť. Tlačidlom **Obnoviť pôvodnú výšku** zmenu zrušíš. Výška sa ukladá v prehliadači pre daný súbor alebo web. Samostatná mapa RS-v34-parcely.html má vyhľadávanie a exporty priamo v súbore. Ortofoto ZBGIS a detaily ESKN potrebujú internet.

Na spustenie celej aplikácie použi `npm ci` a `npm run build`. V priečinku `dist` s vytvoreným index.html spusti v Termináli tento príkaz pre Python 3.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Nechaj Terminál otvorený a použi aktuálny prehliadač s WebGL 2. Pri pomalšej grafike otváraj najprv jednotlivé budovy. Server ukončíš klávesmi Ctrl+C.

- [Vstup do mesta](http://127.0.0.1:8080/) · kláves G prepína skeny
- [Prehľad revízie](http://127.0.0.1:8080/revizia.html) · vyhľadávanie podľa ID, adresy alebo názvu, výsledky kontrol, mapa, CSV a odkaz na editor
- [Hatvaniho 2](http://127.0.0.1:8080/?pohlad=hatvaniho&cas=den) · [Hekschov roh](http://127.0.0.1:8080/?pohlad=roh&cas=den) · [Čierny orol](http://127.0.0.1:8080/?pohlad=orol&cas=den) · [Radnica](http://127.0.0.1:8080/?pohlad=radnica&cas=den) · [Knižnica](http://127.0.0.1:8080/?pohlad=kniznica&cas=den)
- [Rohový dom](http://127.0.0.1:8080/?pohlad=dom&cas=den) · myšou otáčaj pohľad, tlačidlom s časom prepni deň, podvečer a večer. V ponuke nájdeš aj garáže, sídlisko, vežiaky, námestie, Reformovaný kostol a Teátrium.
- [Dom 2972 a jeho sken](http://127.0.0.1:8080/?budovy=2972) · vo webovom editore prepína tlačidlo **Sken LiDAR** medzi modelom a dostupnými bodmi. Samostatný súbor editora neobsahuje objemné bodové dlaždice.
- [Budova 2802](http://127.0.0.1:8080/?budovy=2802) · textúry z dvoch čistých pohľadov
- [Mapa pokrytia fasád](http://127.0.0.1:8080/pokrytie.html) · klikni na pôdorys a otvoríš model
- [Parcela C 1670/237](http://127.0.0.1:8080/parcely.html?id=852422_1670%2F237.C) · **Doplniť údaje z ESKN** načíta dostupné aktuálne údaje
- [Objemy stavieb v celej obci](http://127.0.0.1:8080/?obec=1)

## Celomestská kontrola vo verzii 44

Celé mesto je po metri porovnané so štátnym leteckým laserovým skenom (DMR 5.0 a DMP 1.0, ÚGKK SR, sken 2019 – 2020, CC BY 4.0) a s ortofotomapou 2024 (GKÚ Bratislava a NLC, CC BY 4.0). Pozemný sken z roku 2026 má prednosť tam, kde sa s leteckým rozchádza.

- **Terén:** odchýlka nad 1 m klesla z 54 % plochy na 0,5 %. Násypy, zárezy a šesť mostov majú vlastnú jemnú sieť.
- **Budovy:** výška alebo tvar strechy upravené pri 3 166 objektoch. Počet budov s chybou nad 1 m klesol z 1 877 na 349, stredná chyba je 3 cm. Zvyšok tvoria najmä stavby novšie než sken, zbúrané stavby a strechy pod korunami stromov.
- **Doplnené:** 861 chýbajúcich stavieb, 15 síl a nádrží, dva dopravníkové mosty pri sile, 170 radov solárnych panelov, 34 801 stromov na skutočných miestach, koľaje s normálnym rozchodom.
- **Cyklotrasa:** v skutočnosti je sivá, nie červená. Má čiarkovanie podľa ortofotomapy a štyri lávky vo výške zo skenu, cez Rimavu s oceľovými nosníkmi.
- **Kurinec:** lesy a stromoradia sú tam, kde ich ukazuje ortofotomapa. Výška stromov je tu odhad, sken siaha len po z = 2 414 m.
- **Odstránené:** stavby, ktoré na snímke ani v skene nie sú. Vymyslený nápis a presklenie na Dome kultúry.
- **Reklamné plochy:** všetkých 100 ostalo. Sedem je posunutých nižšie, lebo skutočná stena je nižšia.

Odhady: fasády doplnených stavieb sú hladké, lebo k nim nie sú fotografie. Druh stromov nie je známy, výška a šírka koruny sú zo skenu. Spodok dopravníkových mostov je odhadnutý 3 m pod strechou. Google Street View slúži len na prezeranie, podľa podmienok Googlu sa z neho nesmú odvodzovať dáta. Postup výpočtu je v `scripts/aerial/README.md`.

## Letecký LiDAR centra

V [prehľade pokrytia](http://127.0.0.1:8080/revizia.html?nalez=airborne) nájdeš 89 pôdorysov, z toho 11 len čiastočne v oblasti merania. V [editore Tatry](http://127.0.0.1:8080/?budovy=2178) vyber **Letecký sken**. Prvé otvorenie stiahne približne 7,9 MB pre celú oblasť. Farby vyjadrujú výšku, pôvodné súbory nemajú RGB. Uličný sken zostáva dostupný zvlášť. Počet bodov a upozornenia na vysoké body v revízii sa naďalej počítajú z uličného skenu.

Štyri výrezy LAZ v JTSK03 a Bpv obsahovali 1 505 038 bodov. Po vynechaní duplicít a extrémnych meraní ostalo 1 504 499 bodov. Obal bodov zaberá približne 7,4 ha okolo Hlavného námestia. Nezaručuje súvislé pokrytie jednotlivých striech. Výšky v hre sú naviazané na terén cez body triedy 2. Trieda 1 zahŕňa aj vegetáciu a iné objekty.

Z pôvodných 26 upravených striech má 24 jednoduchý meraný profil. Na porovnanie s výsledkom zostala pri výpočte vynechaná pätina metrových buniek. Z odložených 12 318 bodov má 11 266 zvislú odchýlku pod 0,5 m. Tatra a Svätoplukova 9 majú samostatné modely a do tejto štatistiky nevstupujú. Meranie nepotvrdzuje všetky detaily fasád ani presnosť voči nezávislému geodetickému zameraniu.

Pri opätovnom spracovaní tých istých štyroch súborov použi Python s balíkmi `laspy[lazrs]`, `pyproj`, `numpy`, `scipy` a `shapely` 2. Pôvodné LAZ zostávajú mimo webového priečinka. Importér kontroluje ich názvy a SHA-256. Na kontrolu existujúcich dát stačí spustiť importér s `--check` bez cesty k LAZ.

```sh
python3 -B scripts/import_airborne.py /cesta/k/vyrezom
python3 -B scripts/import_airborne.py --check
OPENBLAS_NUM_THREADS=1 python3 -B scripts/fit_airborne_roofs.py
python3 -B scripts/city_audit.py
python3 -B scripts/audit_returns.py
python3 -B scripts/city_audit.py
node --test scripts/airborne_roofs_test.mjs scripts/aerial_scan_test.mjs scripts/tatra_roof_test.mjs
```

## Počasie podľa reality

Prepínač je pri prvom spustení vypnutý. Je na úvodnej obrazovke, na lište v hre, nad prehliadkou mesta, v editore budov na webe aj na 3D mape obce. Voľba sa ukladá v prehliadači. Po vypnutí sa obnoví ručný čas a povrchy sa vrátia do pôvodného stavu. V hre sa dá vrátiť do ručného režimu aj klávesom N.

- [Open-Meteo](https://open-meteo.com/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Aktuálne modelové údaje pre Rimavskú Sobotu (48,383° N, 20,019° E) sa načítavajú priamo z prehliadača približne každých desať minút. Hra nepoužíva polohu hráča. Údaje reprezentujú okolie mesta a môžu sa líšiť od konkrétnej ulice.
- Výpočet slnka beží každú minútu. Používa geografickú polohu mesta, aktuálny dátum a čas zariadenia. Zobrazené hodiny sú v časovom pásme Europe/Bratislava. Jas, smer tieňov, viditeľnosť a osvetlenie okien závisia od podmienok. Vietor ovplyvňuje dážď aj sneh. Mokrá vozovka je vizuálny efekt. Sneh sa nehromadí.
- Počas výpadku sa použijú posledné údaje do veku 45 minút a označia sa. Ak chýbajú, zostáva denný cyklus, animované zrážky sa vypnú a aplikácia skúsi pripojenie o tri minúty. Po vypnutí prepínača sa načítavanie zastaví.
- Zrážky sa vykresľujú pri hre, v prehliadke a na modeli v online editore. Pri porovnávaní samotných bodov v editore sú efekty pozastavené. V 3D mape obce sa mení pozadie a zobrazuje stav počasia. Hranice parciel ostávajú čitateľné. Dvojrozmerné mapy a samostatný offline editor sú bez živej vrstvy.

## Sobôtka a nový import vo verzii 42

[Obytná štvrť](https://gta.cegledy.sk/?pohlad=sobotka&cas=den) · [Kaštieľ](https://gta.cegledy.sk/?pohlad=kastiel&cas=den) · [Depo DPD](https://gta.cegledy.sk/?pohlad=depo&cas=den) · [Pásové okná](https://gta.cegledy.sk/?pohlad=sobotka-okna&cas=den) · [Revízia západnej časti](https://gta.cegledy.sk/revizia?nalez=sobotka)

- Import bodov aj fasád používa terén hry v rozsahu X od −3 276 do 2 016 m a Z od −2 016 do 2 205 m. Starý orez na X −1 996 m vynechal aj časť pôvodných meraní. Z prvých dvoch trás pribudlo 72 nových podrobných dlaždíc s 5 198 528 bodmi. Prekryté dlaždice a pôvodný veľký súbor prehľadu sa zachovali. Web postupne načítava podrobné dlaždice.
- [Revízia](https://gta.cegledy.sk/revizia?nalez=sobotka_homes) rozlišuje vzdialenosť po najbližšiu známu polohu kamery, body v pôdoryse a podklady pri stenách. Zo 477 stavieb v západnom rozšírení je 250 rodinných domov. Pri dvoch z nich bola kamera do 50 m od pôdorysu. Zo 41 183 polôh kamier sa nedá odvodiť viditeľnosť všetkých stien. Jedna neúplná koncová položka a snímka so skenerom sa nepoužili.
- Pri depe na Cukrovarskej je rozdiel medzi prejazdmi približne 6 m vo výške. Spodný profil zodpovedá línii terénu. Pôvodné body zostávajú v editore aj s druhou vrstvou. Skeny a pohľady zo snímania slúžia na umiestnenie otvorov a odhady striech. Detaily mimo pokrytia sú rekonštrukcie. Pri kaštieli sú dva dvory, rozmer 825,78 m² patrí upravenému modelu a pôvodný obrys ZBGIS ostáva uložený osobitne.
- Prepočet terénu používa DMR 5.0 a overenie vegetácie DMP 1.0, lokalita 29 z rokov 2019 až 2020. Zdrojom je [ÚGKK SR, GKÚ Bratislava](https://www.gku.sk/geoportal/inspire/ukladacie-sluzby/) pod licenciou [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Ortofotomozaika SR © GKÚ Bratislava, NLC, 2024. Ďalšie zdroje poskytli Esri, Vantor, Earthstar Geographics, GIS User Community, MV SR a [prispievatelia OpenStreetMap](https://www.openstreetmap.org/copyright). Pribudlo 4,23 km peších trás, päť priechodov a tri obratiská. Pri stromoch sú polohy kmeňov aj výšky odhadnuté.

Zápisník vytvorí príkaz `python3 scripts/reimport_notebook.py manifest.json import.ipynb`. Súkromný manifest obsahuje identifikátor priečinka, názvy a veľkosti očakávaných archívov a prípadné ďalšie LAS. Uchovávaj ho mimo repozitára. `inventory.json` eviduje aj alternatívne a spojené súbory. `progress.json` vedie osobitne úspešné skeny, chyby, exporty a množstvo skontrolovaných bajtov. Kontrolné súčty archívov nepodávajú informáciu o viditeľnosti fasád. Po overení súčtov možno pridať chýbajúce západné dlaždice cez `scripts/merge_west_tiles.py` a vybrané skeny stien cez `scripts/merge_west_facades.py`. Oba príkazy najprv spusti bez `--apply`. Po zmene pôdorysov prepočítaj aj `scripts/sobotka_coverage.py` s pôvodnými tabuľkami kamier.

## Zmeny vo verzii 37

- [Sobôtka](https://gta.cegledy.sk/?pohlad=sobotka&cas=den) ležala za západným okrajom pôvodného terénu. Terén sa rozšíril o 1 260 m na západ a 189 m na juh. Poloha pôvodných objektov ostala v tej istej sústave. V západnej časti pribudlo 476 objektov vrátane 265 rodinných domov. Objekt 6060 tvoria tri garážové brány. Pre 102 nových objektov je dostupná referenčná výška. Ostatné rozmery sú čiastočne odvodené z typu stavby, skenov a pôdorysu.
- Miestny údaj o počte obytných poschodí je oddelený od zvýšeného suterénu. Na [Rybárskej](https://gta.cegledy.sk/?pohlad=rybarska&cas=den) je to 5 pri troch domoch, na [S. Kollára](https://gta.cegledy.sk/?pohlad=kollara&cas=den) 6 a na 21 ďalších blokoch Západu 8. Zo 297 vstupov na 199 bytových domoch má 89 vstupov merané alebo odvodené schody. Výška prahov pri iných domoch ostáva neistá. Na 1 005 stenách výstupkov sa vynechali okná a balkóny.
- [Amfiteáter](https://gta.cegledy.sk/?pohlad=amfiteater&cas=den) má 28 radov, päť sektorov a samostatné javisko. Zdroje zahŕňajú [fotografiu zo Sobotníka](https://sobotnik.sk/wp-content/uploads/2025/10/Amfiteater-Rimavska-Sobota.jpg), miestne skeny a ortofoto. Výšky stupňov sú odhady. Pôvodný obsah dvoch reklamných plôch sa zo skenov nedal prečítať. Obe čakajú na grafiku v Superadmine.
- [Reštaurácia na Západe](https://gta.cegledy.sk/?pohlad=restauracia&cas=den), [budovy pri kurtoch](https://gta.cegledy.sk/?pohlad=zahrada&cas=den), [Športová](https://gta.cegledy.sk/?pohlad=sportova&cas=den) a štyri školy majú samostatné úpravy. Nápisy a nezdokumentované časti fasád sú odhady. Priradenie poslednej hlásenej fotografie k domu 2059 ostáva neisté.
- Úpravy zahŕňajú 38 ďalších rodinných domov, novú geometriu piatich prístreškov, 77 jednotlivo evidovaných garáží so spoločnou strechou a 14 ďalších profilov. Na 131 bunkách príjazdov do garážového dvora klesol medián výškovej odchýlky zo 42 na 3 cm. Odtiene striech používajú prepočet odrazivosti pri výmene materiálu. Zo stromov v pôvodnom meste má 2 670 polohu podľa koruny na ortofote, pri 2 294 z nich sú aj vyvýšené návraty LiDARu. Polohy kmeňov sú približné.
- Pri 39 cestách sa upravil priebeh alebo šírka podľa voľného priestoru. Testuje sa podopretie všetkých 840 lámp, napojenie chodníkov a voľné vjazdy. Pri kontrole 183 625 vzoriek na 135,64 km ciest v rozstupoch do 75 cm nebol medzi susednými vzorkami skok povrchu nad 14 cm. Na obslužných cestách zostalo 97 vzoriek s kolíziou SUV vrátane zatvorených brán. Z jazdných skúšok sa nedá usudzovať na úplnosť vizuálnych detailov.
- [Revízia](https://gta.cegledy.sk/revizia.html) eviduje 5 925 objektov bez automatického nálezu a 609 na preverenie. Môže ísť o chybu modelu, nezarovnaný sken, časť stromu či susednú budovu. Priestorová kontrola nezistila zdvojené alebo výrazne sa prekrývajúce hlavné pôdorysy.

## Grafika reklamných plôch

1. Spusť [Superadmin](https://gta.cegledy.sk/?superadmin=1) a vstúp do hry. V hre otvoríš rovnaký panel cez **B → Superadmin**.
2. Vyber svoj súbor `RS-superadmin.json`. Kľúč zostáva v prehliadači počas odomknutej relácie. Nikomu ho neposielaj. Stačí jeho verejná časť v `src/data/billboard-owner.json`.
3. Presuň JPG, PNG alebo WebP do 16 MB na názov plochy, jej náhľad alebo na billboard v scéne. Skontroluj orez a klikni na **Použiť**. Po práci klikni na **Zamknúť**.
4. Úprava sa uloží do IndexedDB tohto prehliadača pre danú doménu. **Vrátiť pôvodné** odstráni miestnu zmenu. **Export grafík** vytvorí súbor bez súkromného kľúča. Zverejnenie pre ostatných hráčov vyžaduje samostatné nasadenie. Podpis overuje miestnu grafiku, žiadny serverový účet nevzniká.

## Staršie merania vo verzii 36

- [Sídlisko Rimava](https://gta.cegledy.sk/?pohlad=rimava&cas=den) má dve dlhé bytovky s rovnakým rastrom a ôsmimi podlažiami. ID 2309 a 2310 spolu tvoria jeden z domov. Druhý má ID 2350. Dĺžka, rozdelenie vchodov a farby vychádzajú zo zamerania jednotlivých domov. [Štvorica vežiakov pri rieke](https://gta.cegledy.sk/?pohlad=rieka&cas=den) zdieľa jedenásťpodlažnú zostavu.
- [Dom 5783](https://gta.cegledy.sk/?pohlad=kridla&cas=den) na parcele Tomášová 833/70 má po doplnení oboch chýbajúcich krídel dĺžku približne 109 m. Tri stavebné časti sú spojené pod jedným ID. [Rybárska](https://gta.cegledy.sk/?pohlad=rybarska&cas=den) a J. Bodona majú opakované obytné podlažia nad užšími oknami suterénu. Polohy niektorých vstupov, farby, neviditeľné steny a tvar antén sú odhadnuté.
- [Vežiaky na Malohontskej](https://gta.cegledy.sk/?pohlad=veza&cas=den) majú pôdorys v tvare H. Pri každom z deviatich domov sa použila orientácia jeho pôdorysu a vlastná farebnosť. V ďalšej skupine na Malohontskej sa zjednotili 601, 603 a 604. Priečny dom 602 zostal samostatný.
- Pri 117 garážach na Rimave sa upravil lokálny model terénu. Na 162 dvojmetrových úsekoch ciest klesol medián výškovej odchýlky z 2,74 na 0,12 m. Pri 59 rodinných domoch klesla priemerná odchýlka strechy na 8 972 vyhradených kontrolných bunkách z 2,11 na 0,47 m. Vo verzii 36 sa upravili tiež strešné profily 72 obchodných a historických stavieb a 40 priemyselných budov, hál a predajní.
- [Mapa revízie](https://gta.cegledy.sk/revizia.html) po novom prepočte uvádza 5 290 objektov bez automatického nálezu, 679 na preverenie a 89 zjednodušených pôdorysov. Z pôvodných 958 upozornení sa 279 vyriešilo. Na preverenie zostáva 47 bytových domov. Pri piatich častiach na Malohontskej (2229 až 2233) je medzi prejazdmi skenera rozdiel asi 4 až 5 m vrátane vozovky. Domy sú zosúladené s nižšie položeným prejazdom. Kontrola naďalej počíta obidva.

- [Malohontská](https://gta.cegledy.sk/?pohlad=malohontska&cas=den), [Rožňavská](https://gta.cegledy.sk/?pohlad=roznavska&cas=den) a [Por. Ušiaka](https://gta.cegledy.sk/?pohlad=usiaka&cas=den) ukazujú opakované stĺpce okien a balkónov. Na [L. Novomeského](https://gta.cegledy.sk/?pohlad=novomeskeho&cas=den) a [J. Bodona](https://gta.cegledy.sk/?pohlad=bodona&cas=den) vidno plné výstupky. Tlačidlom **Budova** otvoríš daný dom a jeho dostupné podklady.
- Pre 195 bytových domov sa určuje spoločná výška podlažia. Raster 469 stien na 70 domoch vychádza z odčítaných radov a prenosu na rovnaký typ fasády. Ďalšie steny používajú opakované osi zo skenov alebo odhad rozstupov. Balkóny sa opakujú v zvislom rade od prvého podlažia s dostatočnou výškou nad terénom. Na dome 2377 sú viditeľné striedavé balkóny, ktoré tento model nezachytáva.
- Na 1 002 plochách výstupkov vrátane bočných stien nie sú okná ani balkóny. Pri niektorých výstupkoch je na prízemí vstup. Rozpoznanie šácht je odhad podľa pôdorysu. Presklené podesty doložené fotografiami sú uvedené v `blockFootprint.js`. Vstup na nezdokumentovanom dome je odhad podľa miesta medzi oknami.
- Podklady pre rodinné domy zahŕňajú 879 stien na 657 domoch vrátane 90 plných stien. Výpočet pre 34 pravdepodobných školských objektov a krídel, 318 priemyselných a hospodárskych stavieb a 41 verejných budov rozlišuje triedy, haly a servisné priestory. Nezdokumentované časti používajú typové rozmery.
- Plány 43 obchodných objektov obsahujú 55 presklených priečelí doložených zábermi alebo skenmi. [Budovy 2000](https://gta.cegledy.sk/?budovy=2000) a [3056](https://gta.cegledy.sk/?budovy=3056) majú iba približnú polohu vstupov a zasklenia. Pôvodné opakované obrázky predajní sa nepoužívajú.
- Pri jazde sa kontroluje celý otočený obrys vozidla vrátane rohov aj medzipolôh pri otáčaní. Kamera pri stene stúpa a skracuje odstup. [Podjazd na Škultétyho](https://gta.cegledy.sk/?pohlad=podjazd&cas=den) má otvor v oboch fasádach, bočné steny a strop. Skúška cúvania prechádza 12 398 prístupnými úsekmi pri 4 028 budovách.

## Kontrola budovy a pasport mesta

V hre stlač **J** alebo vyber **Viac → Zistiť ID budovy** a klikni na fasádu. Výber používa skutočné obrysy modelov aj otvorené nádvoria. Pri rôznych výškach jednotlivých krídel sa zjednodušený obal môže pomýliť. ID vedie do 3D editora aj do [Pasportu mesta](https://www.spravcovia.sk/pasport), ktorý vyžaduje prihlásenie a prístup v portáli Správcovia. Výpisy o vlastníctve sa do hry neprenášajú.

- [Povstania pri Tatre](https://gta.cegledy.sk/?pohlad=povstania&cas=den) má súvislú dlažbu podľa pôdorysov a ortofotomapy GKÚ a NLC z roku 2024. Na ortofotomape vidno deväť korún a desať miest osvetlenia. Letecký sken zachytil výšky prvých štyroch stromov aj lámp. Polohy kmeňov, vyhotovenie svietidiel a vzor dlažby sú približné. Zo 60 ďalších priečelí v meste vychádza 47 z fotografií alebo farebných skenov. Na Povstania chýbajú priame snímky. Pri šiestich stenách vrátane Tatry pomohli bočné návraty leteckého skenu, pri siedmich sú vodidlom polohy prevádzok v OpenStreetMap. Vzhľad otvorov zostáva odhadom.
- [Športová 1](https://gta.cegledy.sk/?pohlad=telocvicna&cas=den) má samostatné objemy telocvične, haly, učební, schodiska a prístavieb. [Dom kultúry](https://gta.cegledy.sk/?pohlad=kultura&cas=den) má štyri krídla okolo otvoreného átria a javiskovú vežu do výšky 20 m (DMP 1.0 a ortofotomapa 2024). Oproti nemu je stupňovitá budova so šiestimi sekciami a jadrom do 38,1 m. Skryté strany a presné delenie skiel sú rekonštrukciou.
- V Sobôtke pri 114 objektoch pribudli obmedzenia podľa podkladov. Poloha 80 vstupov je odhadnutá na základe registra adries MV SR. V prípade 57 rodinných domov sa použila výška ZBGIS. Priame zábery uličných fasád rodinných domov v tejto časti v súčasnom výbere chýbajú.
- [Kontrola striech](https://gta.cegledy.sk/revizia?nalez=roof_error&poradie=roof) porovnáva trojuholníky vykresľovaných modelov s bodmi z leteckého merania. Pri 88 z 89 budov sú k dispozícii aspoň tri porovnateľné bunky. Zo 60 striech upravených podľa leteckého skenu pribudlo 32 profilov a dva kostoly. Na 24 039 spoločných metrových bunkách sa oproti verzii `a421e50` medián absolútnej výškovej odchýlky znížil zo 67,9 na 9,3 cm. Deväťdesiaty percentil ostáva 246 cm. Meranie slúžilo aj na rekonštrukciu.
- Kontrola stien delí 303,76 km obvodov na 325 222 úsekov do jedného metra. V pásme do 35 cm je podporených 40,58 km stien, 17,29 km má možné posuny, 45,52 km tvoria spoločné steny a 200,38 km nemá dostatok meraní. Prítomnosť fotografie na stene nepotvrdzuje viditeľnosť každého jej úseku.

Po zmene modelov obnov prehľady z koreňa repozitára. Na druhú kontrolu môžeš použiť voľbu `--check` pri posledných dvoch skriptoch. Na výpis úsekov Tatry použi `python3 scripts/wall_audit.py --detail 2178`.

```sh
python3 scripts/city_audit.py
python3 scripts/audit_returns.py
python3 scripts/city_audit.py
python3 scripts/wall_audit.py
python3 scripts/airborne_audit.py
```

## Čo je skutočne zmerané

- Herná oblasť má rozmery 5 292 × 4 221 m. V meste sú modely pre 6 535 evidovaných ID, z toho 6 521 modelov z generátora a 14 samostatných dominánt. Malé a zle nasnímané objekty majú zjednodušenú geometriu.
- Kontrola všetkých objektov používa predvolené výšky bez miestnych úprav. Porovnáva geometriu, obrysy, výšky, súradnice bodov a dostupnosť referencií. Automatický výsledok bez nálezu nezaručuje vizuálnu správnosť. Testovanie prienikov používa pôdorysy hlavných objemov, nezahŕňa presahy striech ani ozdoby. Výsledky si môžeš prezrieť v samostatnej mape RS-v37-revizia.html.
- Pri 4 146 objektoch sú v pôdoryse registrované body zo skenov. Kontrola počíta vzorky nad terénom + 0,48 m po vrchol modelu + 5 m. Podrobné porovnanie v editore počíta aj úzky pás pri stene, počty sa preto líšia. Pri 597 modeloch je aspoň päť štvorcov 1 × 1 m s dvojicou bodov bez prevládajúcej zelenej farby aspoň 1,5 m nad modelom a viac ako 60 cm od okraja smerom dovnútra. Môžu to byť komíny, koruny stromov, iná časť budovy alebo chyba výšky. Pri ďalších 22 modeloch sa vrchol líši od výšky v ZBGIS. Na Rožňavskej pri dome 3333 dosahuje atika 15,13 m a najvyšší bod stožiara 21,67 m. Kontrola porovnáva najvyšší bod s referenčnou výškou 14,57 m, preto je v mape naďalej upozornenie. Rozpor so ZBGIS ostáva označený. Zvyšných 5 916 záznamov s modelom prešlo bez nálezu.
- Pre 30 stavieb v okolí námestia sú samostatné plány 52 priečelí s 361 otvormi. Pri 21 z nich sú strechy prispôsobené priečnym rezom uličných krídel. Odhady zadných striech, balkónov a ozdôb sú súčasťou rekonštrukcie. Hekschov roh 2182 a Čierny orol 6057 majú vlastné modely aj samostatný návrh priečelí. Automatické reklamné panely sú predvolene vypnuté. Ak bola v staršej verzii ručne zapnutá nezmenená šablóna, v ponuke B sa dá znova zapnúť.
- Mimo námestia sa podľa priečnych rezov a údajov o stavbách upravila geometria 395 modelov vrátane 151 profilov manzardových striech. Päť pôvodných garáží má podľa skenu a ZBGIS obytný profil. Dvadsať garáží 1913 až 1932 má spoločný hrebeň. V skenoch tohto radu vidno opakované prejazdy s výškovým posunom, použitý je profil najbližší terénu. Pri viacerých krídlach pod jedným ID sa môže použiť spoločná výška podľa dominantnej časti budovy. Vybrané zmeny sú odhadom z kombinácie skenov a úradných údajov.
- Vysoké body v pôdoryse domu 2020 tvorí z veľkej časti štít reformovaného kostola. Upravený je presah nad susedným domom. Na dome 3124 je nad hrebeňom vo výške 15,1 m vymodelovaný stožiar do výšky 21,31 m. Jeho tvar je odhadnutý z profilov skenu.
- Hrebene a osi veží kostolov sa určili z bodov LiDAR. Vrcholy veží 45,05 m a 52,73 m nad základňou modelu sú odhady. Pri prvom kostole je nad súvislou časťou špičky iba jeden bod. Pri druhom dosiahli body výškový limit filtra skenov. Výšky ZBGIS sa v editore uvádzajú zvlášť.
- Webový výber skenov obsahuje 156 420 800 bodových prvkov v 1 003 dlaždiciach. Pozície 55 budov boli upravené podľa stien v skene. Pri 726 budovách sa dal určiť odkvap z profilu steny. V pôvodnom súbore bolo 529 odhadov hrebeňa. Tieto skupiny sa prekrývajú. Ďalšie výšky vychádzajú zo ZBGIS, ostatných bodov, fotografií, spoločnej výšky skupiny alebo z odhadu podľa typu stavby.
- Na Tompovej 8 (2924) sú podľa dvoch uličných stien v skene dve podlažia so šiestimi oknami. Hrebeň je vo výške 11,28 m a komín siaha do 12,39 m. Poloha vstupu z dvora je odhad. Pre domy 1490, 2812, 4048, 4641, 4642 a 5138 sú výšky radov okien odvodené z farebných skenov. Na menej pokrytých stenách sa ich vodorovné rozstupy odhadujú.
- Dom 2972 má odkvap vo výške 5 m a hlavný hrebeň približne 8,55 m nad ulicou podľa skenu. V ZBGIS je uvedených 7 m. Podrobnosti vrátane vstupu a schodov sú rekonštrukciou.
- K 4 534 stenám na 2 203 budovách sú v editore podklady. Na 2 081 stenách sú fotografie a na 2 453 farebné skeny. V meste sú fotografie priamo na vybraných častiach 24 budov. Inde slúžia spolu so skenmi na určenie farieb a rozmiestnenia prvkov. Z ortofota sa odvodil odtieň 5 252 striech. Údaje z mapy pokrytia opisujú dostupnosť podkladov.
- Zakryté steny, viaceré strechy, okná, dvere, balkóny a farby zostávajú čiastočne odhadnuté. Osvetlenie bytov sa simuluje. Výber záberov vylučuje známu snímku s operátorom. Na ďalších záberoch môžu ostať stopy po osobách, autách, stromoch a švoch panorám. Pôvodné snímky na Disku zostali zachované.
- Rimavska-Sobota-v37.blend obsahuje 6 534 objektov s vlastnosťou RS_ID a pribalenými textúrami. V Blenderi zapni Material Preview. Objekty majú vlastné údaje o zdroji a podľa dostupnosti aj o výške, počte obytných poschodí, adrese a parcele.
- Rimavska-Sobota-obec.blend zachytáva širšie územie obce. Obsahuje 5 717 objemov s výškou zo ZBGIS, 1 717 rovinných obrysov a 73 bodových značiek. Výšky začínajú od spoločnej referenčnej roviny. Vrstvy sa geograficky prekrývajú s herným modelom. Ich počty nesčítavaj. Súbory Blenderu a web si zmeny automaticky neprenášajú.

## Parcely a stavby

Vrstva pokrýva sedem katastrálnych území obce 514462, menovite Rimavská Sobota, Tomášová, Bakta, Dúžava, Mojín, Nižná Pokoradz a Vyšná Pokoradz. Export INSPIRE CP z 5. 10. 2026 obsahuje 22 115 parciel registra C a 8 978 registra E. Registre sa priestorovo prekrývajú. V 13 záznamoch registra E chýba výmera. Neznáma výmera zostala prázdna.

- rs-kataster.geojson obsahuje hranice, identifikátory, katastrálne územia, výmery, dátumy a referenčné body. Súradnice sú v poradí zemepisná dĺžka a šírka.
- rs-kataster.csv obsahuje atribúty a referenčné body v UTF-8 so stĺpcami oddelenými bodkočiarkou. Čísla parciel importuj ako text.
- rs-stavby.geojson obsahuje prvky INSPIRE Buildings s atribútmi. Výber podľa bodu vo vnútri stavby a orezanie na hranici obce sú opísané v skripte zbgis_buildings.py.
- Polia buildings a bu_refs sú priestorové prepojenia na modely a prvky ZBGIS. Pri polygónoch sa vyžaduje prekryv nad 3 m² a nad 25 % menšej plochy. Pri bodoch rozhoduje poloha vnútri parcely. Ide o odhad. Prepojenie nedokazuje vlastníctvo ani totožnosť objektov.
- Verejná služba neposkytla hromadný prístup k detailom ESKN. V mape sa po vyžiadaní overuje zhoda čísla, registra a katastrálneho územia. Druh a využitie pozemku, umiestnenie či číslo LV sa zobrazia podľa aktuálnej odpovede. Mená vlastníkov sa neukladajú. Mapa má informatívny charakter.

## Zdroje

- [Register adries MV SR](https://data.slovensko.sk/datasety/b27f57f1-7e76-45e0-8968-631f9176b2e9) · CC0 1.0. Vyhľadávanie obsahuje 4 751 modelov s adresou. Doplnenia na Dúžavskej ceste čerpajú aj z OSM. Párovanie je priestorový odhad.
- Západný a južný terén · Mapzen. Europe terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.
- Letecký podklad rozšíreného územia · [World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer). Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community.

- [ÚGKK SR · INSPIRE Cadastral Parcels](https://opendata.skgeodesy.sk/static/INSPIRE/Cadastral_parcels/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · výber obce, prevod z GML, lokálne súradnice a väzby na objekty
- [Geodetický a kartografický ústav Bratislava · ZBGIS INSPIRE Buildings](https://data.gov.sk/set/data/gmd/4d6b8451-7fb1-4783-98d7-da2eecf97244) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · priestorový výber, prepojenie, odvodené objemy
- [ZBGIS](https://zbgis.skgeodesy.sk/mapka/) a ESKN © ÚGKK SR · online atribúty, ortofoto a odvodené odtiene striech © GKÚ Bratislava, NLC. Samostatná mapa používa aj podklad centra z pôvodnej aplikácie Esri a ÚGKK SR.
- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · ODbL · pôdorysy, cesty a ďalšie podklady pôvodnej hry
- Skeny a panorámy z RS_notebook. Pred verejným šírením skontroluj licencie podkladov, ľudí a evidenčné čísla v záberoch.

## Zostavenie zo zdrojov

Repozitár webovej aplikácie obsahuje priečinok public. Z koreňa spusti `npm ci` a `npm run build`. Vznikne priečinok dist. Na spustenie v režime vývoja použi `npm run dev`. Herná časť pre Unreal Engine je oddelená od tejto webovej zostavy.

Na overenie alebo opätovné vytvorenie doplnkových súborov použi podľa potreby príkazy nižšie. Spracovanie skenov používa Python 3 s knižnicami numpy, scipy, opencv-python, laspy, lazrs, Pillow a pyproj. Katastrálne skripty potrebujú Shapely 2 a GDAL. Exporty objektov boli overené v Blenderi 4.3.2.

```sh
python3 scripts/check_facades.py
python3 scripts/coverage.py --output RS-v34-pokrytie.html
node --test --test-concurrency=2 scripts/*_test.mjs
python3 scripts/bodona.py --check
python3 scripts/garage_grade_test.py
python3 scripts/house_roof_review.py --check
python3 scripts/city_audit.py
python3 scripts/audit_returns.py
python3 scripts/city_audit.py
python3 scripts/city_audit.py --check
node scripts/city_map.mjs
node --test --test-concurrency=2 scripts/*_test.mjs
node scripts/driving_audit.mjs --details
python3 scripts/terrain_coverage_test.py
python3 scripts/standalone_revizia.py RS-v37-revizia.html
node scripts/standalone_editor.mjs RS-v37-budovy.html
python3 scripts/standalone_parcely.py && mv RS-parcely.html RS-v34-parcely.html
node scripts/building_objects.mjs > buildings.ndjson
blender -b -t 4 --factory-startup --python-exit-code 1 -P scripts/building_objects.py -- buildings.ndjson Rimavska-Sobota-v37.blend
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/municipality_blender.py -- Rimavska-Sobota-obec.blend
```

Web používa už vypočítané podklady. Pri zmene záberov alebo pôdorysov skontroluj aj čísla stien a ručne odčítané rozmery v `scripts/block_survey.py`, `scripts/house_review.txt`, `src/engine/civicSurvey.js` a `src/engine/retailSurvey.js`. Súbory meraní vytvárajú `scripts/block_survey.py`, `scripts/house_survey.py` a `scripts/civic_survey.py`. Výpočet profilov vychádza z dlaždíc SRF1 a skriptov `eave_survey.py`, `ridge_survey.py` a `wall_survey.py`. Skript `wall_alignment.py` pri prepínači `--apply` mení súradnice. Posuny už sú v distribuovaných dátach.

Pri opätovnom spracovaní fotografií treba pôvodné JPG a panoramicPoses.csv. Základná projekcia je v `project_facades.py`, výber doplnkových záberov v `select_drive_views.py` a `selection-drive.json`. Skript `extend_atlases.py` rozširuje základný atlas. Pôvodné archívy skenov, panorámy a pracovné medzivýsledky nie sú súčasťou zdrojového balíka.

## Mestská jazda a doplnené merania v42.2

Predvolená je voľná jazda. Šípky alebo A a D zatáčajú aj pri držaní plynu. Na klávesnici podrž Shift pre rýchlejší rozjazd. V ponuke **Viac → Jazda** zapneš voliteľný mestský limit 40 km/h s pomalším cúvaním. Mestský režim rozlišuje krátku korekciu a držanie volantu. Pri dlhšom držaní opačného pedála zaradí po zastavení spiatočku. Medzerník alebo tlačidlo Ručná zastaví bez cúvania.

[Tomášikova](https://gta.cegledy.sk/?pohlad=tomasikova&cas=den) · [Stavbárov](https://gta.cegledy.sk/?pohlad=stavbarov&cas=den) · [Čerenčianska](https://gta.cegledy.sk/?pohlad=cerencianska&cas=den) · [Sobôtka](https://gta.cegledy.sk/?pohlad=sobotka-6&cas=den) · [Garáže](https://gta.cegledy.sk/?pohlad=zapad-garaze&cas=den)

Zo štvrtého prejazdu po Západe pribudlo osem dlaždíc s 722 256 bodmi. Staršie prekryvy ostali zachované. Pre 96 stien garáží je v editore k dispozícii farebná projekcia LiDARu. Skript `scripts/west_garages.py` číta kontrolný ZIP z priečinka `parts`. S prepínačom `--apply` pridá iba chýbajúce referencie. Odtiene 87 brán vychádzajú z mediánu farby vnútorných buniek. Záznam obsahuje aj vplyv tieňa. Kovania sú modelované.

Na Tomášikovej sa zhodujú dve zachytené fasády s výškou rímsy okolo 10,3 m. Vrchol strechy je odhad. Na Stavbárov má dom 4313 meranie časti prednej steny, na dome 4346 vychádza zo skenu len strecha. Na Sobôtke pri dome 6064 potvrdzuje ortofotomapa štíty a tri úseky krytiny. Rozloženie okien zostáva odhadnuté.

## Fasády zo skenerských fotografií v45

Skript `scripts/photo_facades.py` narovná fotografie z pojazdného skenera na jednotlivé steny modelu. Rovinu steny, jej konce a výšku žľabu berie z laserových bodov. Autá, kríky a stromy pred stenou nájde v tých istých bodoch a zakryté miesto prevezme z iného záberu. Čo nevidno zo žiadneho miesta, dostane farbu okolitej omietky. Nič sa nedokresľuje.

Stena dostane fotografiu len vtedy, keď ju čisto vidno aspoň na 75 %, je rovná a laser potvrdzuje plný múr. Domy s vystupujúcimi balkónmi ostávajú modelované. Zoznam stien je v `public/data/rs-photo-walls.json`, obrázky v `public/textures/photo-walls`. Výsledok ručnej kontroly je v `scripts/photo-walls-review.json`.

`scripts/drawn-walls.json.gz` obsahuje steny presne tak, ako ich kreslí hra. Keď sa stena v modeli posunie, stratí fotografiu a vráti sa ku kreslenej fasáde. Spracovanie celého mesta z archívov na Disku spúšťa príkaz `python scripts/photo_facades.py town ZDROJ VYSTUP`. Po prerušení pokračuje. Notebook pre Colab vytvorí `scripts/facade_notebook.py`. Výstup pred nasadením treba prezrieť, či na ňom nie sú osoby alebo evidenčné čísla.

Fotografia sa natiahne po výšku steny v hre. Skutočný žľab je v strede o 34 cm nižšie než múr v modeli, okná preto môžu sedieť o niekoľko centimetrov vyššie než v skutočnosti.

### Doplnené steny v46

- Stena viditeľná aspoň na 65 % ostáva fotografiou. Zakryté miesta dopĺňa omietka tej istej
  steny a okná podľa jej vlastných podlaží a stĺpcov.
- Stena, ktorú nikto neodfotil, preberá omietku a okná z odfotených stien **toho istého domu**
  (`looks` v `rs-photo-walls.json`), prednostne z protiľahlej strany. Polohy okien ostávajú
  z modelu. Je to odhad, nie meranie. Medzi rôznymi domami sa nič neprenáša.
- Balkónové priečelia ostávajú modelované, z fotky majú farbu a okná.
- `RS_fasady.ipynb` nadväzuje na hotové časti `part_NNN.zip` z v45 a dorobí `more_NNN.zip`
  s čiastočne viditeľnými stenami. Tie nesú priehľadnosť, doplnenie prebieha až v `pack`.

### Celé mesto v47

- Prvých 32 z 36 častí notebooku: 1 265 stien na 1 041 budovách.
- Všetky obrázky boli prezreté a prešli detektorom ľudí a vozidiel. V
  `scripts/photo-walls-review.json` sú steny vyradené (`skip`) a výrezy s ľuďmi a autami
  (`hide`), ktoré `pack` nahradí omietkou tej istej steny.
- Modrá obloha popri kraji steny sa odstraňuje (`sky_of`).

### Dokončené mesto v48

- Všetkých 36 častí `part_` a 26 častí `more_` z notebooku.
- `drop` v `scripts/photo-walls-review.json`: obrázok nie je stena (obloha, zeleň, auto), nepoužije
  sa ani jeho farba.
- Čierny držiak kamery na strmých záberoch vysokých domov sa odstraňuje (`mount_of`).

### Oprava mesta v49

- Okrem silových budov 4086, 4143 a 4157 zrušené delenie na krídla (`q` v `src/data/aerial-buildings.json`, zavedené vo v44).
  Vyrábalo zvislé „čepele“ nad strechami, holé hranoly medzi krídlami a vyraďovalo ručné
  modely (škola 4503, RS Clinic 2458, obchody na Hviezdoslavovej, čerpačka 5152).
- Zvislé posuny `d` majú len budovy bez ručného modelu. Nové sú rozdielom mediánu DMP 1.0
  a vykresleného modelu nad vnútrom pôdorysu, nahor najviac 1,2 m, aby nepribudlo podlažie.
- Fotografie sú iba na 174 stenách zo zoznamu `only` v `scripts/photo-walls-review.json`:
  celé, ostré, bez záplat. Požičané okná na nefotených stenách sú zrušené. Farba z fotografie
  zostáva, okrem modrých a fialových odtieňov z tieňa.
- Mostovky pribudli na Cukrovarskej, Žánovskej, Košickej, Kirejevskej, Tormáši a dvoch
  ďalších cestách (`decks` v `src/data/aerial-ground.json`).
- `residentDoors` v `src/engine/blockStairs.js`: vchody potvrdené obyvateľom mesta.
- Stánok so zmrzlinou stojí pri Jánošíkovej podľa ortofotomapy 2024.

### Holé steny v50

- `scripts/wall_probe.mjs` vypíše každý kus steny a každé okno mesta, `scripts/wall_infill.py`
  z toho nájde voľne stojace steny dlhšie ako 4 m bez jediného otvoru a zapíše
  `src/data/wall-infill.json`. Kreslí ich `src/engine/wallInfill.js`.
- Stena preberá výšky radov, veľkosť a rozostup okien z ostatných stien tej istej budovy.
  Budova bez jediného okna dostane bežné rady pre svoj druh, hala vyššia ako 4 m pás okien
  pod strechou. To sú odhady, nie merania.
- Bez zmeny zostávajú: štíty bytových domov, garáže, prístrešky, steny rodinných domov, ktoré
  skener videl ako plné, celá Sobôtka, budovy 2058, 3086 a 3127 a steny s reklamnou plochou.

### Návrat zameraných budov v52

Kontrolné testy v `scripts/*_test.mjs` strážia rozmery a okná budov zameraných
zo skenu SRF1 a z fotografií. Vo verzii 42.79 prechádzali všetky; do v51 ich
180 zlyhávalo. Príčinou boli hromadné prepisy z verzií 42.80 až 43.02
(`fieldFixes90.js`, `surveyHeights.js`, zámena okenného skla za výkladové v
desiatkach ručne robených budov). v52 ich vracia:

- súbory ručne modelovaných budov, `surveyHeights.js` a `fieldFixes90.js` sú
  späť v stave 42.79;
- ostali opravy z testovacích kôl 43.03 až 43.05 (napr. Francisciho 629/3,
  dvojveža 606, VELOX 5313, vchody na L. Svobodu) a ručné modely pridané neskôr
  (Povstania 605, Mikszátha 4573, banky);
- `src/data/later-fixes52.json` drží 91 budov, pri ktorých novšia výška alebo
  tvar strechy sedí s leteckým modelom povrchu DMP 1.0 lepšie než profil z
  42.79 (medián výšky nad pôdorysom a členitosť strechy; ručne modelované
  budovy len pri rozdiele nad 2,5 m);
- posuny výšok z leteckého skenu v `aerial-buildings.json` sú prepočítané na
  vrátené modely, takže výsledná výška budovy sa nemení; pri 30 ručne
  modelovaných budovách s rozdielom nad 1 m posun vypadol;
- okná na holých stenách (`wall-infill.json`) sú vypočítané nanovo;
- horné roviny striech blokov 2022 a 2355 sú podľa ortofotomapy 2024 z
  bledomodrého plechu.

Po zmene zlyháva 71 testov namiesto 180. Zvyšok sú rozdiely, ktoré vedome
ostali (opravy z kôl 43.03 až 43.05, terén a cesty) alebo ešte neboli
preverené.

### Prechod mesta po oblastiach v53

Osem samostatných prechodov celého mesta, každý so svojím dátovým súborom s
položkou na objekt a záznamom merania. Dôkazom je letecký lidar (podľa
`scripts/aerial/README.md` z rokov 2019–2020), ortofoto 2024 a výrezy fasád.

- **Terén:** `aerial-ground.json` doplnený o bunky pri pôdorysoch budov (uzlov
  s chybou nad 0,5 m 2,94 % → 0,63 %), hladina a svahy Rimavy po 12,5 m
  (`rimava-levels53.json`, `rimava-slopes53.json`), dlažba pri budovách kopíruje
  terén (`apron53.js`, `aprons53.json`).
- **Cesty:** 21 výškových profilov na násypoch (`road-levels53.json`), 4 plochy
  namiesto prstencov (`road-areas53.json`), 7 spevnených dvorov
  (`paved-lots53.json`).
- **Strechy:** `roof-fixes53.json`, 1 890 budov s tvarom, výškou alebo farbou
  z lidaru a ortofota; ručne modelované strechy sa nemenili.
- **Okná a dvere:** vchody štyroch bytoviek v centre, vstupné prístavby troch
  vežiakov (`entry-porches53.json`), druh skla doplnených okien podľa
  zameraných okien tej istej budovy (`infill-glass53.json`).
- **Fasády:** `facades53.json` (Tesco 4077, 4224, gymnázium 4801 a slepé steny),
  25 vyradených fotostien (`scripts/photo-walls-review53.json`), farba štítov
  z fotky tej istej budovy (`photo-paint53.json`).
- **Ploty:** 104 odstránených, 120 pridaných, 13 posunutých úsekov; záznam v
  `scripts/rs-fences53-audit.json`.
- **Ihriská a športoviská:** `playgroundSites53.json`, 13 ihrísk a 12 plôch
  podľa ortofota; herné prvky sú typické, nie zamerané.
- **Zeleň:** `tree-fixes53.json` a `scripts/greenery53/audit53.json`; 273 stromov
  odstránených, 483 posunutých, 3 500 doplnených.

Známe nedostatky: farby stien zo skenerských fotiek sú skreslené do sivej
(normalizácia jasu v `scripts/photo_facades.py`), 508 pôdorysov je voči lidaru
posunutých o 1 m a viac, 251 zložitých striech má chybu nad 2,5 m, pouličné
lampy sa rozmiestňujú pravidlom a nie sú overené.

### Druhé kolo po oblastiach v54

- **Cesty a chodníky:** terén sa po postavení mesta oreže pod každú spevnenú
  plochu (`terrainFit54.js`; plocha pod terénom 8 127 m² → 0,5 m²), pásy
  chodníkov vypnuté alebo zúžené pri budovách a plotoch potvrdených lidarom
  (`sidewalkCuts54`, `walkFits54`), povrch na cestu (`road-surfaces54.json`),
  potoky v potrubí sa nekreslia a 9 krížení má čelá priepustu (`streams54`),
  25 radov státí (`parking54.json`; Kaufland zmeraný, nenakreslený).
- **Strechy:** `roof-fixes54.json` (20 budov, viacdielny fit), ručné modely 2355,
  4224, 3667, vežiaky 2311/2234/2236, 2374, 2467, 5154, 5160, silá 6481.
- **Pôdorysy:** `footprint-shifts54.json`, 12 izolovaných budov posunutých tam,
  kde sa lidar a ortofoto zhodli; 523 kandidátov je v poli `review`.
- **Farby stien:** `wall-colors54.json`, 257 budov s farbou prepočítanou voči
  bielej referencii (okenné rámy) na tom istom výreze; 917 bez referencie
  nezmenených. Koreň (normalizácia v `scripts/photo_facades.py`) opravený nie je.
- **Mobiliár:** `street-lamps54.json` (265 stožiarov z lidaru potvrdených tieňom
  na ortofote; 742 lámp ostáva z pravidla), `furnitureSites54.json` (stojany,
  bránky, tenisový kurt, stánky).

Známe nedostatky: 341 budov má chybu strechy nad 2,5 m, ručné modely 2469, 3071,
1724, 2564, 6069, 2562 nesedia s lidarom, 53 obslužných ciest má os posunutú
o 2–7 m, veľké parkoviská nemajú státia.

### Tretie kolo po oblastiach v56

- **Parkoviská:** `parking-lots55.json` a `parkingLots55.js`, 19 parkovísk nad
  800 m² ako súvislá plocha s obrysom z ortofota 2024 (52 934 m², 1 522 státí,
  z toho 918 so zmeraným rozstupom čiar). Z radov v `parking54.json` ostalo 9,
  päť falošných a jedenásť nahradených je v `removed55`.
- **Ručné modely:** `hand-models56.json` a `handModels56.js`; hmota a strecha
  podľa lidaru pri 2469, 3071, 6069, 1724, 2564, 2562 a 522. Nové časti stien sú
  slepé, kým ich nedoloží pozemná fotka. 3042 ostáva múr (pozemný sken 2026
  ukazuje prázdny pozemok), 5847 nezmenená (odhady výšky sa nezhodli).
- **Okná a dvere:** `wall-openings55.json`, 129 stien na 66 budovách (9
  zameraných z výrezov, 120 odvodených z rytmu tej istej budovy a potvrdených
  lidarom, že za stenou stojí teleso), dvere 2784 a 5080.

Známe nedostatky: 2561 a 2428 potrebujú nový plán strechy, 4171, 5439, 2565,
4391, 4132, 6561, 5798 a 2468 sú mimo o 2–3 m, 555 otvorených holých stien,
asi 217 rodinných domov bez nakresleného vchodu, bytovka 1145 bez dverí.

### Farby fotených stien z pôvodných panorám v57

Pečenie v45 nastavilo každú fotenú stenu na jednu úroveň jasu a slabo farebnú
stenu zmenilo na sivú. v54 to vedelo opraviť len tam, kde bol vo výreze biely
rám okna (724 vzoriek). Zvyšných 1 640 vzoriek ostalo tmavších a sivších než
domy.

`scripts/RS_farby.ipynb` (Colab, `photo_facades.py colours`) uložil pre 3 570
stien neupravený výrez 16 px/m priamo z panorám a ku každému pohľadu slnko na
stene a pás dlažby pod ňou. `scripts/colors57/measure57.py` z nich meria
omietku, `build57.py` zapisuje `src/data/wall-colors57.json`,
`src/engine/wallColors57.js` ju použije po `wallColors54`.

Čo meranie unesie a čo nie (overené, nie odhadnuté):

- Kontrola sú steny v54 s bielou referenciou. Jas výrezu vysvetľuje ich farbu
  len slabo (sklon 0,13): slnko, tieň a expozícia menia výrez viac než náter.
  Preto svetlá stena ostáva blízko bežnej úrovne (polovica kontrolných stien
  do 6 %, 90 % do 15 %) a z výrezu sa berie hlavne odtieň (zhoda s referenciou
  0,86).
- Tmavá stena sa kreslí tmavá, len keď je dobre viditeľná (aspoň 45 % výrezu,
  3 000 px). Na 30 najtmavších výrezoch to boli skutočne tmavé nátery.
- Malé tmavé priečelie je väčšinou garážová brána, nie omietka: 160 vzoriek.
  Obloha nad štítom a dvere, ktoré nesiahajú pod rímsu, sa preskakujú.
- 962 vzoriek má zmeranú farbu, 630 bez použiteľného výrezu má opravenú len
  úroveň (o známych 0,235 v logaritme), 44 na domoch s ukázanou fotkou a 724
  z v54 ostáva.

Nezmenené: textúry ukázaných fotiek (149 stien) a domy bez fotky.

### Štvrté kolo po oblastiach v58

- **Strechy** (`roofFixes58.js`, `roof-fixes58.json`): 60 budov, každá s vlastným
  meraním v leteckom skene a popisom z ortofota 2024. Silá a veže obilného
  skladu 4242–4250 mali výšku domu (4,65 m), sken dáva 12–21 m. 19 hál má nový
  tvar strechy, 19 domov a bytoviek sedlovú strechu podľa skenu, 13 budov len
  výšku. Budov s chybou nad 2,5 m je 305 (bolo 334); zvyšok sú hlavne garáže
  pod stromami a novostavby po skene. 2561 a 4078 ostávajú neopravené.
- **Cesty** (`roadFits58.js`, `road-fits58.json`): osi ciest 133, 142, 479 a
  šírky ulíc 834–837 podľa ortofota 2024. Väčšina z 53 „posunutých“ ciest
  bol falošný nález starej metriky (rátala len asfalt).
- **Stromy** (`treeDrops58.js`): 6 „stromov“ boli stĺpy osvetlenia.
- **Otvorené pozemky** (`openGround58.js`): ploché záplaty 16 miest sa už
  nekreslia, vidno fotopodklad (tmavé obdĺžniky).
- **Detailné výrezy stien** (`photo_facades.py detail`, `RS_detail.ipynb`,
  `detail-walls58.json`): 2 775 stien, ku ktorým chýba dôkaz, vo výrezoch
  48–64 px/m bez úpravy jasu. 1 173 z nich nevidí žiadna panoráma.

## v60 – telocvičňa gymnázia 4801, umyváreň 4270, dom 1635

- **4801**: telocvičňa je samostatná nízka hmota podľa leteckého lidaru (rímsa 7,2 m, hrebeň 12,45 m, prístavok 3,3 m, krčok 4,6 m). Dvorové steny školy sú v štýle uličnej fasády podľa výpovede majiteľa, bez fotky; osi okien ostali z modelu. Okná telocvične nie sú doložené a nie sú nakreslené. Rímsa školy ostala 17,07 m, hoci lidar dáva 15,9–16,0 m – patrí k ručne zameranej uličnej fasáde.
- **4270**: pozemný sken 2026 potvrdil dva prístrešky; východný skrátený o 4,1 m, pridaný stĺp s ramenom, zadné čelo západného sivé. Sklon striech zdola nevidno, ostali ploché.
- **1635**: dom podľa pozemného skenu 2026 (hrubá stavba v tvare L, sedlové strechy, hrebene 11,9 a 11,24 m, prízemná prístavba). Omietka, zasklenie, otvory severnej a západnej steny a krytina sú neoverené (`src/data/house1635-60.json`). Súhrnné číslo `highCells` v `return-counts.json` tu ukazovalo 0, hoci mračno dom obsahuje – pred záverom „nestojí“ treba pozrieť samotné body.
- `scripts/detail-walls60.json` (26 stien) a voľba `VERSION` v `scripts/RS_detail.ipynb` pre doplnkový beh výrezov.

## v61 – 4801, 1635 a 4270 podľa výrezov z panorám (beh `detail-walls60.json`)

- Výšky sú zo skenov; z fotiek len materiál, farba, šírky a existencia prvkov (fotky sú zvislo posunuté o 0,4–1,3 m).
- **4801**: štít telocvične s polkruhovým oknom (šírka 2,8 m, vrchol 8,35 m ± 0,5 m), valba nad štítom podľa lidaru, sivá omietka meraná na štíte a prenesená na dlhé steny (neoverené), prístavok 3,75 m.
- **1635**: biele tvárnice bez omietky, 13 otvorov bez okien, otvorené štíty s krovom. Západná a severná stena bez výrezu.
- **4270**: sivé oceľové stĺpy s pruhmi a značkami, žlté steny boxov, kontajner s terminálom; západný prístrešok prekreslený podľa skenu (tri nízke objekty namiesto šiestich stien).

## v62 – okná a dvere z detailných výrezov (beh `detail-walls58.json`)

- Z 2 775 stien má výrez 1 303. Pridaných 58 okien na 14 stenách (`src/data/wall-openings60.json`). Päť dverí zameraných na bytovkách 854 a 4055 nie je nakreslených: strážne testy tam držia zameraný počet vchodov (5 a 6), zadné dvere treba rozhodnúť zvlášť; 86 stien je overených ako slepé a 155 ako bez vchodu, tie ostávajú bez kreslenia oprávnene.
- Väčšina zameraných dverí bola po renderi vrátená: model tam vchod alebo bránu už má z ručne modelovaných prvkov, ktoré zoznam „bez dverí“ nevidí.
- Otvorené: model kreslí okno tam, kde sú dvere (922, 3044, 3101, 5082, 5083, 2990 a ďalšie); 3126 má 4 garážové brány namiesto 3 okien; 3263 je na výrezoch parkovisko; farby 4050 a 5809 nesedia; 6535 je v modeli nižšia než v skutočnosti.
- Dvor 2230: výrez ukazuje pod strieškami dvoje malé zadné dvere, čo je v rozpore s výpoveďou majiteľa; nemenené, čaká na rozhodnutie.

## v63 – nálezy z detailných výrezov: sklad 6535/5798/5809, dom 4050, brány

- **Sklad pri moste (6535 + 5798 + 5809)**: antracit podľa pozemného skenu 2026 a výrezov; výšky vrátené na 6,03 / 6,37 / 8,23 m podľa mračna 2026 (`useDepot63`). Letecký lidar 2019–20 tu ukazuje stav pred prestavbou a neplatí. Hex steny je svetlejší než meraná farba, lebo hra tmavé tóny pri vykreslení stmavuje. Editor `useDepot63` nevolá.
- **4050**: hnedý doskový obklad a dve biele rímsy na 26 doložených hranách. Otvorené: hra má tri rady okien, výrezy ukazujú dve podlažia; polohy sa z výrezov nedali spoľahlivo zamerať.
- **Brány a dvere** (`doorSwaps63`): 3126 štyri sekčné brány namiesto troch okien, 5083 garážová brána, 5082 dvere pod strieškou.
- Vynechané kvôli strážnym testom: 922 (počet vchodov), 3044 (trafostanica má na fotke sivé oceľové dvere, test vyžaduje sklo), 5348.
- **3263** nestojí v žiadnom zdroji, hra ju už nekreslí (`openSites102`).

## v64 – dom 4050 má dve podlažia

- Potvrdené majiteľom; výšky radov z pozemného skenu 2026: dolný 2,2–4,2 m, horný 6,2–8,6 m. Uličná stena má päť okien v rade (štyri doložené), JV stena tri.
- Pôdorys v hre je lomený po 0,36 m, skutočná stena je rovná; okná sú preto posunuté o 0,3–0,8 m do stredov výstupkov. Vyrovnanie pôdorysu ostáva otvorené.
- Neoverené: piate uličné okno, JZ a zadná stena, biele rámy s frontónom (hra má tmavé).

## v65 – dom 4050 prekreslený

- Majiteľ ukázal, že v63/v64 bolo zle: fasáda je omietka s vodorovnou pásovou rustikou (škáry po 0,31 m), nie dosky; farba okrová (meranie na slnku), nie hnedá (meranie v tieni); steny rovné; biele šambrány. Poučenie: šikmé výrezy jednej steny nestačia na určenie materiálu, treba pohľad na celý dom.
- Strecha: valba podľa lidaru (odkvap 10,56 m, hrebeň 14,35 m). Farba krytiny je sporná: ortofoto 2024 takmer biela, sken 2026 (179,167,157), výrez z ulice (182,143,125); majiteľ uvádza hnedú škridlu. Komíny: lidar štyri telesá, majiteľ dva.
- Neoverené: dvorová stena a stena k susedovi, dolné okno dlhej steny na osi 14,8 m, zubovie rímsy nemodelované.

## v67 – meranie reklám a billboardy pri cestách

- Hra počíta, koľko návštev mohlo reklamnú plochu naozaj vidieť: zobrazenia, čas viditeľnosti, návštevy (dosah) a kliknutia na odkaz. Výsledky sú na [/meranie.html](http://127.0.0.1:8080/meranie.html), v hre cez **Viac → Meranie reklám**; dajú sa stiahnuť ako CSV.
- Zobrazenie = plocha aspoň 1 s bez prerušenia do 160 m, najviac 55° od kolmice, aspoň z polovice na obrazovke a aspoň 1,5 % obrazovky, bez budovy v ceste. Jeden prejazd je jedno zobrazenie. Počas úprav plôch a pri otvorenej mape sa nepočíta nič; prázdne plochy sa nemerajú.
- Merajú sa obe sady plôch: 3D nápisy (B) aj reklamné plochy (K). Kde plocha z K prekrýva pevný nápis, počíta sa miesto raz.
- Údaje sa ukladajú do toho istého cloudového úložiska ako stav reklám (`/api/ads-metrics`), netreba nič nastavovať. Ak sa v projekte nastaví `ADS_ADMIN_TOKEN`, výsledky sú chránené kódom.
- Vlastné jazdy sa dajú vyradiť: raz otvoriť hru s `?nemerat=1` (späť `?nemerat=0`). Prečo sa konkrétna plocha nepočíta, ukáže v konzole `console.table(__adMetrics67.inspect())`.
- **Billboardy pri cestách nesú vizuál na skutočných tabuliach.** Reklamné plochy (K) vešali priradený vizuál na jednu rovinu v strede konštrukcie: pri V-megaboarde na P. Hostinského mieril medzi obe tabule, pri totemoch a paneloch (Košická, Cukrovarská, Šibeničný vrch, Školská) ostal schovaný vnútri skrine, takže tabule vyzerali prázdne. Teraz sa montuje na každú potlačenú stranu modelu (`roadsidePanels` v `roadsideBoards.js`), týka sa všetkých 9 modelovaných billboardov.
- V režime Admin plochy klik na strom, plot alebo existujúci billboard už nevytvorí novú plochu vo vzduchu.
- Overené v hre so živým stavom reklám: vizuál na tabuli V-megaboardu, započítané zobrazenie odoslané na server.
- Test: `node scripts/adMetrics67_test.mjs`.
- Neoverené a limity: čísla hlási prehliadač návštevníka, server ich len orezáva; kontrola zakrytia je pôdorysná (plochu nad nízkou strechou radšej nezapočíta); odosielanie dávok nie je chránené proti zámernému zahlteniu.

## v68 – úprava reklám len s kódom správcu

- **Čo bolo zle:** `/api/ads-state` prijal PUT/POST od kohokoľvek a prepísal celý stav reklám; `/api/ads-upload` komukoľvek vydal token na nahratie súboru do 150 MB a komukoľvek zmazal médiá bežiacich reklám. Všetko s `Access-Control-Allow-Origin: *`.
- **Teraz:** zápis stavu, vydanie upload tokenu aj mazanie médií chcú hlavičku `Authorization: Bearer <ADS_ADMIN_TOKEN>`. Bez nej alebo so zlým kódom 401. Čítanie (GET) ostáva verejné, hra ho potrebuje. CORS hlavičky sa posielajú už len vlastnému pôvodu.
- **Ak `ADS_ADMIN_TOKEN` v projekte nie je (alebo má menej než 16 znakov), zápis sa odmieta s 503 a vysvetlením, nepovolí sa.** Hra reklamy ďalej načíta a zobrazí, len sa nedajú meniť.
- **Treba nastaviť vo Verceli, inak sa reklamy nedajú upravovať:**
  1. Otvor [premenné projektu gta-rs](https://vercel.com/ceco2/gta-rs/settings/environment-variables) a klikni **Add Environment Variable** (v staršom rozhraní **Add New**).
  2. Key: `ADS_ADMIN_TOKEN`. Value: vlastný kód, aspoň 16 znakov, najlepšie 30 a viac náhodných z generátora hesiel; len písmená a číslice bez diakritiky. Environments nechaj všetky tri. Zapni **Sensitive**, ak ju rozhranie ponúka. **Save**.
  3. Premenná platí až pre nové nasadenie: v [nasadeniach](https://vercel.com/ceco2/gta-rs/deployments) pri najvyššom riadku s označením **Production** klikni **⋯ → Redeploy → Redeploy** a počkaj na **Ready**.
  4. V hre otvor **Reklamné plochy (K)** → **🔑 Kód správcu**, zadaj kód. Po overení sa tlačidlo zmení na **🔓 Správca** a úpravy sa ukladajú pre všetkých.
- Kód sa v prehliadači drží len v `sessionStorage`: po zatvorení karty ho treba zadať znova. Hra si ho vypýta sama pri prvej úprave a pri vstupe do režimu **Admin plochy**. Kto ho nezadá, môže si úpravy skúšať len u seba; nikam sa neposielajú.
- Ten istý kód po nastavení chráni aj výsledky na [/meranie.html](http://127.0.0.1:8080/meranie.html) (to už platilo vo v67); obe miesta teraz používajú jedno overenie (`api/_lib/adsAuth.js`) a jeden kľúč v `sessionStorage`. Odosielanie nameraných dávok z hry kód nepotrebuje.
- Zmena kódu: prepísať hodnotu vo Verceli a znova **Redeploy**. Starý kód prestane platiť, hra to oznámi a vypýta si nový.
- Logika `/api/ads-state` je presunutá do `api/_lib/adsStateCore.js`, aby sa dala testovať bez siete.
- Overené: `node scripts/adsAuth68_test.mjs` (neautorizovaný PUT/POST 401, autorizovaný 200, GET bez kódu vráti zverejnený stav, bez premennej 503, upload token a mazanie len s kódom, cudzí pôvod bez CORS hlavičiek). V prehliadači so skutočnými handlermi a úložiskom v pamäti: návštevník bez kódu vidí nasadenú reklamu, jeho úprava nič neodošle, zlý kód je odmietnutý s hláškou, správny kód úpravu uloží.
- Neoverené a limity: skutočné nahratie súboru do Vercel Blob s kódom (testované je len vydanie tokenu, z vývojového prostredia sa na úložisko nedá dostať); správanie na produkcii po nastavení premennej. Pokusy o uhádnutie kódu nie sú obmedzené počtom, preto musí byť dlhý a náhodný. Kto kód pozná, môže všetko, čo doteraz ktokoľvek; kód je jeden spoločný, bez účtov a bez záznamu, kto čo zmenil. `/api/ai-copywriter` a `/api/higgsfield-billboard` sú stále otvorené pre každého; kým v projekte nie sú ich API kľúče, nič nestoja, po ich pridaní by ich mohol míňať ktokoľvek.

## v69 – strechy rodinných domov a garáží z leteckého lidaru

- Príčina „okna nad strechou“ (dom 2879): typ `gable` nekreslil žiadny renderer. 61 domov z kôl 53–58 malo otvorený štít (tolerancia 0,02 mm voči sieti zaokrúhlenej na 0,1 mm).
- Kolo 1: 433 domov s parametrickou strechou z DSM 0,5 m. Kolo 2: 539 budov so strechou priamo z rovín skenu (375 domov, 164 garáží), 12 z 33 rozporov so staršími meraniami opravených.
- Domy s odchýlkou strechy nad 0,5 m: 1104 → 583 (z 2421). Ostáva: 252 starších meraných striech nad 0,5 m (nepreverené proti ortofotu), 137 kde nesedia ani roviny, pôdorysy mimo skenu, stromy. Garáže nad 0,5 m: 536 → 460.
- Farby striech skalibrované proti ortofotu 2024 (stredná odchýlka 18 → 9,4); červené strechy sú stále o niečo bledšie. Vikiere menšie než raster 0,5 m nie sú; strechy nemajú presah cez stenu.
- 2879: nízka prístavba má stále plochú strechu na 3,93 m (lidar 2,8–3,1 m).

## v70 – cintoríny, farby striech, okná na stenách, odtlačky budov na zemi

- Farby striech z v69 miešali aj tienenú polovicu strechy, ktorú obloha farbí do modra, a obrys domu leží na snímke až 2–3 m vedľa strechy. Červená škridla tak vyšla ako bridlica (2869, 2890). Teraz sa snímka zarovná na lidar a farba sa berie z polovice obrátenej k slnku (`scripts/roofs67/sunny70.py`, `apply70.py`): 468 striech prepočítaných, 33 zmenených z bridlice na škridlu, 353 bez spoľahlivého merania ostalo.
- Cintoríny: hroby hlavného cintorína z ortofota (2226) a z lidaru na mriežke najbližšieho odfoteného poľa (2510, jednotlivé hroby nie sú skutočné). Pod korunami stromov nič. Tvar hrobu je jeden typ. Múr len 77 m na SV; severný múr, brány a ploty chýbajú.
- Odvodené okná mimo nakreslenej steny: 32 posunutých, 267 vynechaných. Ostáva asi 1630 označených tabúľ v ručných moduloch, väčšina zámerne zapustená; podozrivé 4137, 4801, 2350, 2946, 2566 a 4 okná na 4501.
- Odtlačok naklonených striech v leteckej mozaike je pri budovách prefarbený okolitou zemou. Vrstva `rs-ground.webp` v centre nepreverená.

## v71 – obrysy domov podľa leteckého lidaru

- Pôdorysy všetkých budov porovnané s obrysom v skene (DSM 0,5 m). Zlý obrys (chýba alebo prebýva viac než 12 % a 8 m²): 242 domov a 155 garáží. Opravených 256 budov (140 domov, 115 garáží, 1 hospodárska): nový pravouhlý pôdorys a strecha z rovín skenu, stredná odchýlka domov 1,17 → 0,15 m. Dáta `src/data/outlines71.json`, postup `scripts/outlines71/`.
- Steny, ktoré ostali, majú pôvodné číslo, preto sa zamerané okná nepohli. Náhradné telesá bez okien na mieste chýbajúcich častí: 92 zrušených, 84 orezaných.
- Neopravených 105 domov: 31 bez spoľahlivého obrysu, 18 by prišlo o zamerané okná, 14 kde nesedia roviny, 12 ručných modelov, 30 iných. Ďalším 172 domom chýba nízka prístavba. V rendri bolo pozretých 32 z 256 budov, na ortofote všetky.
- Dom má jednu výšku steny a jednu farbu strechy; nad nízkou prístavbou ostáva holá stena (4608, 4579).
- Preexponovaná slnečná polovica červenej strechy: ak je tienistá polovica červenšia, platí jej odtieň (`red71.py`, 12 striech, napr. 1547, 1669).

## v72 – farby stien, rámov a soklov podľa panorám

- 753 budov prečítaných očami z pouličných pohľadov (637 jasne, 89 čiastočne, 27 nečitateľných) a 294 z v66. Fotky ostávajú súkromné, v repozitári sú len farby (`src/data/wall-colors69.json`, postup `scripts/farby69/`).
- Zmenené: steny 662 budov, sokel 127, rámy okien 187, plechová stena 12. Automatické meranie (62 budov) použité len tam, kde čítanie chýba. 16 domov dostalo farbu ulice aj na bočné steny, 6 domov je opravených ručne; 2869 (biely) podľa hlásenia majiteľa, na panorámach nie je.
- Zhoda s čítaním do ΔE 8: 189 → 823 z 1006 budov. Farba sa zapisuje priamo, číslo teda hovorí o pokrytí, nie o presnosti čítania.
- Ostáva: 92 dvojfarebných fasád s jednou farbou, 48 rozporov na ručných modeloch a stenách s fotkou, polia medzi oknami (4943, 3973), 13 budov z tehly, dreva a skla. Budovy, ktoré panorámy nevidia, majú staré farby.
- Vstup ďalšieho kola: 157 budov s iným typom strechy a 120 s inou výškou stien než na fotke.

## v73 – nahlásené budovy podľa panorám

- Prerobené `src/engine/houses74.js`, `src/data/houses74.json`: 4224 (biela omietka, tehlové pilastre, tri štíty), hotel 2119 (terasa namiesto neexistujúceho podlažia, svetlá veža), 2022 (manzarda), 4641 + 4642 (jeden krémový dom), 4643 s garážou, 2436 + 3135, hala 5809 + 6535, mätový sused 4190.
- 4050: pieskový okr namiesto oranžovej, jemné škáry na poschodí, nárožné kvádre, zubovie, hladká bočná stena bez okien. Komíny sú tri, z ulice vidno naraz dva; štvrté teleso lidaru je strešný výlez (priemet do dvoch pohľadov).
- Ostáva: 2424 nemá fotku (nemenená); 2434 chýbajú dva štíty; 4224 schodiskový blok vzadu a ošúchaná omietka; hala bez rozostavanej časti strechy; 4190 má nad strechou štít, ktorý na fotke nie je; kostol vedľa 4050 je na jednej fotke bledoružový, v hre krémový. Neviditeľné strany sú odhad.

## v74 – evanjelický kostol

- Omietka evanjelického kostola pri dome 4050 je bledoružová (potvrdil majiteľ, súhlasí s pohľadom 4050_0); ozdobné prvky ostali biele. Farbu veže zo zadnej strany žiadna fotka zblízka neukazuje. Ostatné kostoly sa nezmenili.

## v75 – poschodia, odkvapy a typy striech

- `src/data/floors73.json` (525 budov, záznam na budovu z fotky a leteckého skenu), `src/engine/floors73.js`, `scripts/podlazia73/*`: rady okien pri 163 budovách (najčastejšie 2→1), 90 striech podľa skenu a 19 plochých, okno v štíte pri 19 domoch.
- Stena siaha po strechu v jednej farbe (predtým farebný pás s čiernou lištou), 198 domov má presah strechy; pri 70 sa meranie z ulice a sken nezhodujú, presah je len 0,3 m.
- Ostáva: 28 striech bez opravy (bytovky, priemysel, garáže), 17 budov s neurčiteľným počtom podlaží, 5125 má mať šikmú strechu, 2434 dva štíty, novšie prestavby bez skenu 1201, 1638, 1471, 3666, 2946.

## v76 – ploty, brány a múriky podľa panorám

- `src/data/fences75.json` (947 kusov, 5,6 km, každý so zdrojom; 218 brán a bránok, 73 múrov, 36 živých plotov), `src/engine/fences75.js`. Nahrádzajú 589 pôvodných úsekov. Ružový plot pred evanjelickým kostolom a domom 4050; Dukelských hrdinov 36 a 38 podľa opisu majiteľa (vzor, výška a rozstup sú odhad).
- Ostáva: asi 4 990 úsekov bez dokladu na fotke je nezmenených; asi 0,8 km doložených čiar sa nekreslí, lebo by viedli cez dom, cestu alebo chodník hry; predzáhradky bez kríkov; ploty nemajú kolízie.

## v77 – fasády podľa pohľadov z ulice

- `src/data/facades76.json` (743 stien na 436 budovách, 19 z nich odhad), `src/engine/facades76.js`, `scripts/fasady76/*`: 1541 okien, 126 stien bez vymyslených otvorov, dvere, výklady, 34 balkónov, 14 loggií, 44 garážových brán, 3 vikiere, farebné polia na 90 domoch, šambrány (na 98 domoch aj na nevidených stenách ako odhad).
- 2566 (B. Bartóka): tretí rad okien visel nad strechou, odstránený. 4190: hrb nad strechou bol naskenovaný komín, sploštený.
- Ostáva: 4615 nízky dom bez poschodia s balkónmi, 1684 loggia, 3669 horný rad, 3915 otvorená umyváreň kreslená ako dom, 1224/1228/1857 bez pílovej strechy, 4137 bez pohľadu.

## v78 – strechy bez nepravých schodov

- `src/data/roofs77.json` (402 budov), `src/engine/roofs77.js`, `scripts/strechy77/*`. Zvislé plochy uprostred striech, ktoré vznikli skladaním rovín skenu, nahradili jednoduché tvary so stykom v úžľabiach: 2197 → 106 m². Odchýlka od leteckého skenu: medián 6,7 → 6,2 cm, p90 29,7 → 22,6 cm.
- 2434 má dva štíty, 4708 je biela búdka s červenou strechou, 5125 šikmá strecha.
- Ostáva: 1567 čiastočne, 1155, 1200, 1504, 2419, 4624, 4756; pílové strechy 1224, 1228, 1857; 28 striech z v75; 256 návrhov odmietnutých s dôvodom v `scripts/strechy77/no77.json`.

## v79 – presahy striech, odkvapy, sokle a zatvorené štíty

- `src/engine/overhang80.js`: strechy domov pokračujú vo svojej rovine za stenu (odkvap 0,42 m, štít 0,22 m, garáže menej) s doskou a podhľadom. Rozmer je odhad podľa fotiek, nie meranie; 76 budov s reklamnou plochou je vynechaných.
- `src/engine/gables80.js`: steny, ktoré končili pod vlastnou strechou (cez štít bolo vidno oblohu, napr. 2419), sú dotiahnuté po strechu: 173 budov, asi 3 150 m².
- `src/engine/bases80.js`: hladký sokel v tmavšom tóne steny namiesto kameňa všade; kameň ostal iba na 8 domoch, kde ho vidno na fotke. Žľaby a zvody majú farbu podľa krytiny namiesto čiernej.
- `src/data/coverings80.json` (410 striech): druh a farba krytiny prečítané z pohľadov z ulice, `src/engine/coverings80.js`. Škridla sa už neleskne ako glazúra.
- Ostáva: pílové strechy, tvary striech 1155, 1200, 1504, 1629, 4756.

## v80 – garáže po radoch

- `src/data/garages78.json`, `src/engine/garages78.js`: 52 radov (639 garáží) má z fotky farbu steny, lem, žľab a sokel; brány prečítané na 355 garážach (12 stien bránu nemá), 100 brán je odhad podľa rovnakého radu.
- 162 súvislých striech nad 1679 garážami, priemerná odchýlka od leteckého skenu 0,182 → 0,050 m; rady 947–1023 a koniec pri 1734 majú valbu. 1115 garáží bez fotky má zmenené iba kreslenie (strecha, odtieň).
- Ostáva: 208 garáží v radoch s pôvodnou strechou, 998 nezmenených, koncové múriky 811, 3926, 3932, 3938; 1717 má na fotke jednu bránu, 1415 valbovú strechu.

## v81 – haly, obchody a štíty bytoviek

- `src/data/halls79.json` (202 stien na 115 budovách), `src/engine/halls79.js`, `scripts/haly79/*`: materiál a farba stien, výklady, 31 brán, striešky, farebné polia štítov bytoviek (921, 936, 918, 3331, 4055), nápisy. 49 stien na 36 budovách nemá okná, ktoré tam boli vymyslené. Na 18 budovách je materiál nevidených stien odhad podľa susednej.
- Vrstvu zapína hra krokom `useHalls79`; bez nej ostávajú steny starších meraní, preto sa staršie testy nemenili.
- Reklamné plochy sa nezmenili. Pri 3331, 4735 a 2613 plánovaná plocha leží cez farebné polia alebo okná skutočného štítu.
- Ostáva: 4078 (hlavná časť 24,5 m, na fotke 22,7 m), 579 pôdorys posunutý asi o 2 m, 2374 strieška navyše, 5565 otvorený prístrešok, 5560 pílová horná hala, 5148 bez reklamných tabúľ, 3893, 2167, 2172, 2175 ručné modely sa líšia od fotky.

## v82 – farby domov, krytín a svetla

- `scripts/farby82/build.py`: domy, ktorých kreslená farba sa rozchádzala s farbou prečítanou z fotky (dvojfarebné alebo zmenené neskorším kolom), dostali prečítanú farbu; časť odtieňov je opravená okom vedľa fotky. Záznamy majú v `wall-colors69.json` značku `run: 82`.
- `src/engine/coverings80.js`: tmavé škridly a plechy sú tmavšie, na slnku pôsobili ako svetlosivé. `dropOldBoards` v `overhang80.js` odstraňuje staré odkvapové dosky pod novými presahmi.
- Denné svetlo oblohy a zeme už nezafarbuje zatienené steny dozelena (`weatherLight.js`, `materials.js`). Väčší `normalBias` tieňa odstránil zvislé pruhy na stenách pri nízkom slnku.
- `src/engine/turrets83.js`, `src/data/turrets83.json`: nárožné vežičky domov 2436, 2805, 4756, 4938 a 1486. Skener ich spojil so strechou do jedného vysokého štítu; stred, polomer a obrys strechy sú z leteckého skenu, okná a farby z fotiek (počet a rozmer okien je odhad). Hlavné strechy sú prepočítané bez vežičky (`scripts/veze83/fit83.py`), odchýlka 2805 39 → 12 cm, 4938 49 → 24 cm.
- `scripts/garaze83/gates.py`: 21 garážových brán prečítaných z fotky namiesto odhadu podľa radu.
- Ostáva: ručné modely, fotografické steny a haly s inou farbou než na fotke (napr. 1376 a sused, 4854, 5056).

## v83 – tvary striech

- `src/engine/roofs81a.js` + `src/data/roofs81a.json` (48 budov, západ) a `src/engine/roofs81b.js` + `src/data/roofs81b.json` (37 budov, východ): strechy, ktoré mali na fotkách z roku 2026 iný druh než v hre. Tvar určila fotka, rozmery letecký sken. Medián odchýlky od skenu 33 → 8 cm a 42 → 9 cm. `est` = časť tvaru je podľa fotky, nie zo skenu.
- `src/engine/turrets83.js`: rohy pôdorysu sú vtiahnuté dovnútra vežičky, okap a stena domu ju už nepretínajú. Pribudla kupola na 4748.
- Preskúmané a ponechané: 77 budov, kde strecha sedela. Nevyriešené: 1749, 1567, 1100, 4183, 3996, 4644 (vikiere), 4831 a 3649 (obrys), 2825, 5054, 1546; 4748 nemá oblúkové vikiere; mansarda 4844 sa kreslí ako stena.

## v84 – predajňa pumpy a štíty garáží

- `src/engine/kiosk84.js`: predajňa čerpacej stanice pri OBI (2007) vznikla až po leteckom skene z roku 2020, v hre stála malá búdka zo starej mapy. Pôdorys je z ortofota 2024, výška 4,2 m, červený pás, okná a vstup z fotky majiteľa (presnosť asi 20 cm). Dve zadné steny fotku nemajú.
- `src/engine/garageGables84.js`: 19 garáží a kôlní, ktorých hrebeň siaha podľa skenu od steny po stenu, má namiesto strmej škridly na konci omietnutý štít. Fotkou je potvrdená len 5389 (pribudla aj jej biela brána).

## v85 – lodžie rodinných domov

- `src/data/loggias85.json` + `src/engine/loggias85.js`: 14 stien (5075, 5077, 5079, 5080, 5081, 5085, 5089, 5091, 5093, 5094, 5300, 4065, 4380, 1684) malo namiesto lodžie zavesený balkón alebo hladkú stenu. Obrys domu v mape ide po stene s oknami, bočné steny, dosky a atika stoja asi meter pred ňou. Hĺbky a výšky sú z rezov pozemným skenom 2026, okná, dvere, zábradlia a farby z fotiek. Pri 4475 stačila úprava v `facades76.json`.
- `lift` v tých istých dátach: 9 plochých striech bolo oproti obom skenom (letecký 2019–20, pozemný 2026) nižšie, zdvihnuté sú o 0,3–1,1 m.
- `mainPaint` v `bases80.js` čítal plochy so spoločnými rohmi (`addPanel`) v zlom poradí. Sokel a žľab tak mali na 561 budovách (z 6 027) farbu odvodenú z náhodnej plochy; teraz je z najväčšej natretej steny. Takmer čierna farba platí, len ak pokrýva väčšinu domu (inak sú to dosky a plechy, napr. 4212).
- Dvere a zábradlia lodžií sa kreslia mimo omietky, aby ich neprefarbil náter domu.
- Porovnanie všetkých 1 267 plochých striech s leteckým skenom: zo 702 rovných sa 102 líši o viac než 45 cm (domy, haly, garáže a obchody). Časť je zmena po roku 2020, treba prejsť jednotlivo.

## v86 – hudba: So-so-sobota

- Hudbou v hre je jediná pieseň „So-so-sobota" (dodal majiteľ, 2:29). Štyri pôvodné rádiá (Pulp Surf, Pulp Groove, Gemer Groove, Rimava Chill) sú odstránené aj so súbormi. Tlačidlo Hudba (R) ju zapína a vypína.
- Zvuk motora a klaksón ostali, nie sú hudba.
- Test: `node scripts/music86_test.mjs`.
- Neoverené: prehratie na skutočnom telefóne. Súbor má 3,5 MB (predtým 0,6 MB na skladbu), čo pri prvom spustení na mobilných dátach pridá sťahovanie.

