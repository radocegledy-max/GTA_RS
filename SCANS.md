# Rimavská Sobota · 3D mesto a kataster

## Ako otvoriť model

V samostatnom súbore RS-budovy.html sa ako prvá otvorí budova 2802. Klikni na **Stena 11** alebo **Stena 9** a zobrazí sa textúra použitá v modeli. Ťahaním objekt otáčaš a kolieskom ho priblížiš. Zadaj číslo budovy alebo časť názvu. Budovy s výškou po odkvap môžeš meniť. Tlačidlom **Obnoviť pôvodnú výšku** zmenu zrušíš. Výška sa ukladá v prehliadači pre daný súbor alebo web. Samostatná mapa RS-parcely.html má vyhľadávanie a exporty priamo v súbore. Ortofoto ZBGIS a detaily ESKN potrebujú internet.

Na spustenie celej aplikácie rozbaľ RS-ZBGIS-web.zip. V priečinku s index.html spusti v Termináli tento príkaz pre Python 3.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Nechaj Terminál otvorený a použi aktuálny prehliadač s WebGL 2. Pri pomalšej grafike otváraj najprv jednotlivé budovy. Server ukončíš klávesmi Ctrl+C.

- [Vstup do mesta](http://127.0.0.1:8080/) · kláves G prepína skeny
- [Budova 2802](http://127.0.0.1:8080/?budovy=2802) · textúry z dvoch čistých pohľadov
- [Mapa pokrytia fasád](http://127.0.0.1:8080/pokrytie.html) · klikni na pôdorys a otvoríš model
- [Parcela C 1670/237](http://127.0.0.1:8080/parcely.html?id=852422_1670%2F237.C) · **Doplniť údaje z ESKN** načíta dostupné aktuálne údaje
- [Objemy stavieb v celej obci](http://127.0.0.1:8080/?obec=1)

## Čo je skutočne zmerané

- Model mesta pokrýva najmä územie približne 4 × 4 km. Obsahuje 5 664 objektov z pôdorysov OpenStreetMap. Na 1 338 z nich je aspoň jedna stena s fotografiou. Ďalších 693 má farby zo skenu. Na 3 497 sú typové materiály, 135 pôdorysov je zjednodušených a Teátrium má samostatný model. Mapa pokrytia udáva najlepší zdroj aspoň na jednej stene.
- Skeny obsahujú 151 222 272 bodových prvkov v 931 dlaždiciach. Fasády sú projekciami zo zošitých panorám a farebných skenov. Výber záberov vylučuje známu snímku s operátorom. Kontrola podľa farby reflexnej bundy nezachytí každú osobu. Na iných miestach môžu zostať stopy po pohybe, autách, stromoch a švoch panorám. Pri oprave sa pôvodné snímky na Disku nemenili.
- Pre 4 951 striech je odvodený odtieň. Veľkosť okien, parapety, tvar striech a zakryté časti sú čiastočne odhadnuté. Na 631 objektoch sa použila výška ZBGIS s prihliadnutím na terén a strechu. Výška po odkvap sa môže líšiť od výšky po vrchol.
- Rimavska-Sobota-ZBGIS.blend obsahuje 5 664 herných objektov s vlastnosťou RS_ID a pribalenými textúrami. V Blenderi zapni Material Preview. Webový editor ponecháva 135 zjednodušených objektov v režime náhľadu. Blender umožňuje upravovať aj tieto objekty.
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
python3 scripts/coverage.py report.json
node scripts/standalone_editor.mjs RS-budovy.html
python3 scripts/standalone_parcely.py
node scripts/building_objects.mjs > buildings.ndjson
blender -b -t 4 --factory-startup --python-exit-code 1 -P scripts/building_objects.py -- buildings.ndjson Rimavska-Sobota-ZBGIS.blend
blender -b -t 2 --factory-startup --python-exit-code 1 -P scripts/municipality_blender.py -- Rimavska-Sobota-obec.blend
```

Pri opätovnom spracovaní fotografií z Disku je potrebné mať pôvodné JPG a panoramicPoses.csv. Po základnom importe spusti `python3 scripts/project_facades.py priecinok_s_panoramami projekcie`, vizuálne skontroluj výstupy a až potom spusti `python3 scripts/pack_projections.py projekcie`. Znovu vytvor pokrytie s príslušnou správou o importe a over textúry. Samotné pôvodné archívy skenov nie sú v zdrojovom balíku.
