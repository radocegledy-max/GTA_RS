# Rimavská Sobota · 3D mesto a kataster

## Ako otvoriť model

V samostatnom súbore RS-v33-budovy.html sa ako prvá otvorí budova 2802. Klikni na **Stena 11** alebo **Stena 9** a zobrazí sa snímka steny. Ťahaním objekt otáčaš a kolieskom ho priblížiš. Zadaj číslo budovy alebo časť názvu. Budovy s výškou po odkvap môžeš meniť. Tlačidlom **Obnoviť pôvodnú výšku** zmenu zrušíš. Výška sa ukladá v prehliadači pre daný súbor alebo web. Samostatná mapa RS-v33-parcely.html má vyhľadávanie a exporty priamo v súbore. Ortofoto ZBGIS a detaily ESKN potrebujú internet.

Na spustenie celej aplikácie rozbaľ RS-v33-web.zip. V priečinku s index.html spusti v Termináli tento príkaz pre Python 3.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Nechaj Terminál otvorený a použi aktuálny prehliadač s WebGL 2. Pri pomalšej grafike otváraj najprv jednotlivé budovy. Server ukončíš klávesmi Ctrl+C.

- [Vstup do mesta](http://127.0.0.1:8080/) · kláves G prepína skeny
- [Rohový dom](http://127.0.0.1:8080/?pohlad=dom&cas=den) · myšou otáčaj pohľad, tlačidlom s časom prepni deň, podvečer a večer. V ponuke nájdeš aj garáže, sídlisko, vežiaky, námestie, Reformovaný kostol a Teátrium.
- [Dom 2972 a jeho sken](http://127.0.0.1:8080/?budovy=2972) · vo webovom editore prepína tlačidlo **Sken LiDAR** medzi modelom a dostupnými bodmi. Samostatný súbor editora neobsahuje objemné bodové dlaždice.
- [Budova 2802](http://127.0.0.1:8080/?budovy=2802) · textúry z dvoch čistých pohľadov
- [Mapa pokrytia fasád](http://127.0.0.1:8080/pokrytie.html) · klikni na pôdorys a otvoríš model
- [Parcela C 1670/237](http://127.0.0.1:8080/parcely.html?id=852422_1670%2F237.C) · **Doplniť údaje z ESKN** načíta dostupné aktuálne údaje
- [Objemy stavieb v celej obci](http://127.0.0.1:8080/?obec=1)

## Počasie podľa reality

Prepínač je pri prvom spustení vypnutý. Je na úvodnej obrazovke, na lište v hre, nad prehliadkou mesta, v editore budov na webe aj na 3D mape obce. Voľba sa ukladá v prehliadači. Po vypnutí sa obnoví ručný čas a povrchy sa vrátia do pôvodného stavu. V hre sa dá vrátiť do ručného režimu aj klávesom N.

- [Open-Meteo](https://open-meteo.com/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Aktuálne modelové údaje pre Rimavskú Sobotu (48,383° N, 20,019° E) sa načítavajú priamo z prehliadača približne každých desať minút. Hra nepoužíva polohu hráča. Údaje reprezentujú okolie mesta a môžu sa líšiť od konkrétnej ulice.
- Výpočet slnka beží každú minútu. Používa geografickú polohu mesta, aktuálny dátum a čas zariadenia. Zobrazené hodiny sú v časovom pásme Europe/Bratislava. Jas, smer tieňov, viditeľnosť a osvetlenie okien závisia od podmienok. Vietor ovplyvňuje dážď aj sneh. Mokrá vozovka je vizuálny efekt. Sneh sa nehromadí.
- Počas výpadku sa použijú posledné údaje do veku 45 minút a označia sa. Ak chýbajú, zostáva denný cyklus, animované zrážky sa vypnú a aplikácia skúsi pripojenie o tri minúty. Po vypnutí prepínača sa načítavanie zastaví.
- Zrážky sa vykresľujú pri hre, v prehliadke a na modeli v online editore. Pri porovnávaní samotných bodov v editore sú efekty pozastavené. V 3D mape obce sa mení pozadie a zobrazuje stav počasia. Hranice parciel ostávajú čitateľné. Dvojrozmerné mapy a samostatný offline editor sú bez živej vrstvy.

## Čo je skutočne zmerané

- Herná oblasť má približne 4 × 4 km a 6 057 objektov. K 5 664 pôvodným objektom pribudlo 393 stavieb so samostatným pôdorysom zo ZBGIS. Z toho spolu 5 921 objektov používa generátor geometrie, 133 má zjednodušený tvar a tri sú samostatné modely Teátria a kostolov č. 2165 a 2099. Hrebene a osi veží kostolov sa určili z bodov LiDAR. Vrcholy veží 44,4 m a 52,4 m nad základňou modelu sú odhady. Pri prvom kostole je nad súvislou časťou špičky iba jeden bod. Pri druhom dosiahli body výškový limit filtra skenov. Výšky ZBGIS sa v editore uvádzajú zvlášť.
- Webový výber skenov obsahuje 151 222 272 bodových prvkov v 931 dlaždiciach. Pozície 55 budov boli upravené podľa stien v skene. Pri 726 budovách sa dal určiť odkvap z profilu steny. Na 529 sa dal odvodiť hrebeň. Tieto skupiny sa prekrývajú. Ďalšie výšky vychádzajú zo ZBGIS, ostatných bodov, fotografií, spoločnej výšky skupiny alebo z odhadu podľa typu stavby.
- Dom 2972 má odkvap vo výške 5 m a hlavný hrebeň približne 8,55 m nad ulicou podľa skenu. V ZBGIS je uvedených 7 m. Podrobnosti vrátane vstupu a schodov sú rekonštrukciou.
- K 4 534 stenám na 2 203 budovách sú v editore podklady. Na 2 081 stenách sú fotografie a na 2 453 farebné skeny. V meste sú fotografie priamo na vybraných častiach 30 budov. Inde slúžia spolu so skenmi na určenie farieb a rozmiestnenia prvkov. Z ortofota sa odvodil odtieň 5 252 striech. Údaje z mapy pokrytia opisujú dostupnosť podkladov.
- Zakryté steny, viaceré strechy, okná, dvere, balkóny a farby zostávajú čiastočne odhadnuté. Osvetlenie bytov sa simuluje. Výber záberov vylučuje známu snímku s operátorom. Na ďalších záberoch môžu ostať stopy po osobách, autách, stromoch a švoch panorám. Pôvodné snímky na Disku zostali zachované.
- Rimavska-Sobota-v33.blend obsahuje 6 057 objektov s vlastnosťou RS_ID a pribalenými textúrami. V Blenderi zapni Material Preview. Webový editor ponecháva 133 zjednodušených objektov v režime náhľadu. Blender umožňuje upravovať aj tieto objekty.
- Rimavska-Sobota-obec.blend zachytáva širšie územie obce. Obsahuje 5 717 objemov s výškou zo ZBGIS, 1 717 rovinných obrysov a 73 bodových značiek. Výšky začínajú od spoločnej referenčnej roviny. Vrstvy sa geograficky prekrývajú s herným modelom. Ich počty nesčítavaj. Súbory Blenderu a web si zmeny automaticky neprenášajú.

## Parcely a stavby

Vrstva pokrýva sedem katastrálnych území obce 514462, menovite Rimavská Sobota, Tomášová, Bakta, Dúžava, Mojín, Nižná Pokoradz a Vyšná Pokoradz. Export INSPIRE CP z 5. 10. 2026 obsahuje 22 115 parciel registra C a 8 978 registra E. Registre sa priestorovo prekrývajú. V 13 záznamoch registra E chýba výmera. Neznáma výmera zostala prázdna.

- rs-kataster.geojson obsahuje hranice, identifikátory, katastrálne územia, výmery, dátumy a referenčné body. Súradnice sú v poradí zemepisná dĺžka a šírka.
- rs-kataster.csv obsahuje atribúty a referenčné body v UTF-8 so stĺpcami oddelenými bodkočiarkou. Čísla parciel importuj ako text.
- rs-stavby.geojson obsahuje prvky INSPIRE Buildings s atribútmi. Výber podľa bodu vo vnútri stavby a orezanie na hranici obce sú opísané v skripte zbgis_buildings.py.
- Polia buildings a bu_refs sú priestorové prepojenia na modely a prvky ZBGIS. Pri polygónoch sa vyžaduje prekryv nad 3 m² a nad 25 % menšej plochy. Pri bodoch rozhoduje poloha vnútri parcely. Ide o odhad. Prepojenie nedokazuje vlastníctvo ani totožnosť objektov.
- Verejná služba neposkytla hromadný prístup k detailom ESKN. V mape sa po vyžiadaní overuje zhoda čísla, registra a katastrálneho územia. Druh a využitie pozemku, umiestnenie či číslo LV sa zobrazia podľa aktuálnej odpovede. Mená vlastníkov sa neukladajú. Mapa má informatívny charakter.

## Zdroje

- [ÚGKK SR · INSPIRE Cadastral Parcels](https://opendata.skgeodesy.sk/static/INSPIRE/Cadastral_parcels/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · výber obce, prevod z GML, lokálne súradnice a väzby na objekty
- [Geodetický a kartografický ústav Bratislava · ZBGIS INSPIRE Buildings](https://data.gov.sk/set/data/gmd/4d6b8451-7fb1-4783-98d7-da2eecf97244) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · priestorový výber, prepojenie, odvodené objemy
- [ZBGIS](https://zbgis.skgeodesy.sk/mapka/) a ESKN © ÚGKK SR · online atribúty, ortofoto a odvodené odtiene striech © GKÚ Bratislava, NLC. Samostatná mapa používa aj podklad centra z pôvodnej aplikácie Esri a ÚGKK SR.
- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · ODbL · pôdorysy, cesty a ďalšie podklady pôvodnej hry
- Skeny a panorámy z RS_notebook. Pred verejným šírením skontroluj licencie podkladov, ľudí a evidenčné čísla v záberoch.

## Zostavenie zo zdrojov

Zdrojový ZIP webovej aplikácie už obsahuje public. Z koreňa spusti `npm ci` a `npm run build`. Vznikne priečinok dist. Na spustenie v režime vývoja použi `npm run dev`. Herná časť pre Unreal Engine je oddelená od tejto webovej zostavy.

Na overenie alebo opätovné vytvorenie doplnkových súborov použi podľa potreby príkazy nižšie. Spracovanie skenov používa Python 3 s knižnicami numpy, scipy, opencv-python, laspy, lazrs, Pillow a pyproj. Katastrálne skripty potrebujú Shapely 2 a GDAL. Exporty objektov boli overené v Blenderi 4.3.2.

```sh
python3 scripts/check_facades.py
python3 scripts/coverage.py --output RS-v33-pokrytie.html
node scripts/architecture_test.mjs
node scripts/roofs_test.mjs
node --test scripts/weather_test.mjs
node scripts/standalone_editor.mjs RS-v33-budovy.html
python3 scripts/standalone_parcely.py && mv RS-parcely.html RS-v33-parcely.html
node scripts/building_objects.mjs > buildings.ndjson
blender -b -t 4 --factory-startup --python-exit-code 1 -P scripts/building_objects.py -- buildings.ndjson Rimavska-Sobota-v33.blend
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/municipality_blender.py -- Rimavska-Sobota-obec.blend
```

Web používa už vypočítané podklady. Výpočet profilov vychádza z dlaždíc SRF1 a skriptov `eave_survey.py`, `ridge_survey.py` a `wall_survey.py`. Skript `wall_alignment.py` pri prepínači `--apply` mení súradnice. Posuny už sú v distribuovaných dátach.

Pri opätovnom spracovaní fotografií treba pôvodné JPG a panoramicPoses.csv. Základná projekcia je v `project_facades.py`, výber doplnkových záberov v `select_drive_views.py` a `selection-drive.json`. Skript `extend_atlases.py` rozširuje základný atlas. Pôvodné archívy skenov, panorámy a pracovné medzivýsledky nie sú súčasťou zdrojového balíka.
