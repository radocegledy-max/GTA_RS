# v69 a v71: farby stien z pohľadov z ulice (street66)

Najprv v71 (čítanie očami), ktoré platí teraz; pod ním v69 (automatické meranie), z ktorého ostal mechanizmus
a kalibrácia.

## v71: farby prečítané očami
Meranie v69 vedelo zmeniť len steny na slnku (62 budov). V71 berie farby, ktoré z tých istých fotiek prečítal
človek: 753 budov z hárkov čítania (`citanie/cast*.jsonl`, súkromné) a 294 čitateľných záznamov v66
(`nalezy.json`). Čítaná farba je „náter na slnku, ako ho vidí človek“ – tá istá mierka, v akej hra drží farbu
omietky (farba vrcholu × stred textúry), takže sa zapisuje priamo. `citanie69.py` ju porovná s tým, čo hra
kreslí (`shot69.cjs … REC.json` s prázdnymi dátami: farby omietky podľa plochy, materiály a rámy každej budovy).

**Steny.** Hra má na budove jednu až tri farby omietky (skupiny plôch s rovnakým pomerom zložiek). Čítaná farba ide
k tej skupine, ku ktorej je najbližšie (hlavná má prednosť, kým iná nie je bližšie o viac než ΔE 10), a prepíše
ju, keď je rozdiel aspoň ΔE 8 (neisté čítanie q1 až od ΔE 15). Druhá čítaná farba (pásy, polia) ide k najbližšej
zvyšnej skupine, ak je od nej najviac ΔE 30 – ďalej je to iný prvok a neprefarbuje sa. Dom a garáž majú jednu
omietku dookola: farby, ktoré hra dala ich bočným a dvorovým stenám, berú farbu uličnej steny (`also`).
Dvojfarebná fasáda, ktorú hra kreslí jednou farbou, sa nemení, iba ak je druhá farba len na šambránach, rímsach
či sokli. Ručné modely a steny s fotkou sa nemenia, v správe sú ako „rozpor“.

**Sokel.** Plochy sokla budovy sa presunú z kamenného materiálu do jedného nového (`plinth69`, tá istá textúra,
farba vrcholu) – jeden draw call pre celé mesto. Mení sa pri ΔE ≥ 14 oproti kamennému soklu hry.

**Rámy okien.** Hra volila rám podľa typu budovy (dom, bytový dom, historická: biele; ostatné: tmavé). `frame69`
vyberie na budovu biely alebo tmavý existujúci materiál, pre hnedé rámy jeden nový instancovaný (`winFrameBrown69`).
Platí pre okná kreslené bežným kódom stien, výplne a otvory v55/v60; ručné priečelia majú vlastné.

**Materiál.** Budova čítaná ako plech, ktorú hra kreslí hladkou omietkou, dostane existujúci `sheet53`.
Tehla, drevo, kameň a sklo sa nemenia (hra na ne nemá materiál voliteľný na budovu) a sú v správe ako rozpor.

**Garážové brány.** Farba brány sa použije len pri garáži s jednou bránou, jasným čítaním (q2) a bez poznámky
o neistej polohe v rade, a len ak brána nemá vlastnú meranú farbu.

**Počty (v71).** Čítaných budov 1011; stena zmenená na 661 (z toho 35 s druhou farbou, 33 s prefarbenými bočnými
stenami), sokel 127, rámy 187, plech 12, brány 14 (v hre sa uplatnia 4, ostatné brány už mali meranú farbu).
Nezmenené: 159 sedí, 92 dvojfarebných, ktoré hra kreslí jednou farbou, 48 rozporov na ručných modeloch a stenách
s fotkou, 46 neistých čítaní. Z 62 budov meraných vo v69 ostalo zmenených 43 (už podľa čítania), 19 čítanie vrátilo.
Zhoda farby omietky s čítaním (najbližšia farba budovy do ΔE 8): pred 189 z 1006, po 823.

**Kontrola očami (v71).** Dvojice fotka | pred | po pre 150 budov, pozretých 72. Prvé pravidlo (druhá farba ide
k druhej najväčšej farbe hry) bolo zlé – tyrkysové polia paneláka zoranžoveli, červené pásy zozeleneli; preto
priradenie k najbližšej farbe a strop ΔE 30. Vrátená je 3327 (hnedý obklad štítu by prefarbil celý bytový dom).

**Podlažia a strechy** sa nemenia; `citanie69.py` z nich píše zoznam rozdielov (súkromný, mimo repozitára).

# v69: meranie


Zábery (1791 pohľadov na 1047 budov) sú súkromné a v repozitári nie sú; sem idú len čísla.

1. `shot69.cjs URL VIEWS [WALLS] [REC]` – vyrenderuje hru z kamier záberov (presné zorné pole,
   absolútna výška kamery) a uloží `REC.json`: farby omietky každej budovy tak, ako ich hra kreslí
   (`globalThis.__rec69` v `src/engine/wallColors69.js`), kreslené steny (`__walls` skúšobnej stránky) a smer slnka.
   `WALLS` = skúšobné farby namiesto `src/data/wall-colors69.json`.
2. `measure69.py REC MANIFEST OBRÁZKY OUT` – premietne kreslené steny budovy (pôdorys + kreslená výška) do záberu,
   vyberie steny privrátené ku kamere, vynechá vzorky zakryté inou budovou, tmavé plochy (sklo, dvere), zeleň
   a prepálené body, a v CIE Lab nájde najčastejšiu farbu; druhú farbu hlási (rovnaký odtieň = tieň, iný = viac farieb).
   Ku každej stene zapíše uhol slnka podľa času záberu a modrosť oblohy.
3. `build69.py MEASURED REC OUT` – z meraní urobí `src/data/wall-colors69.json`.
4. `tone69.py` – kalibrácia: farba → čo hra ukáže na osvetlenej stene (ACES krivka three.js + svetlo
   `LIGHT` dopasované na 12 známych farieb na 44 domoch, odchýlka priemerne 2,3 ΔE).

## Čo hra robí s farbou
Farba steny × stredná hodnota textúry omietky × svetlo → ACES → sRGB. Na osvetlenej stene vyjde
#404040 → 77,73,61 · #707070 → 140,134,118 · #a0a0a0 → 193,187,173 · #d0d0d0 → 220,215,205 · #ffffff → 233,230,223,
v tieni asi 53 · 57 · 100 · 165 · 178. Osvetlená stena je teda svetlejšia a žltšia než farba a všetko od
#a0 vyššie sa na nej zlieva do úzkeho pásma; stena v tieni je o toľko tmavšia. Stred medzi nimi je približne
farba sama. Preto je cieľom farba = odtieň, aký na fotke číta človek (rovnaká mierka, akú majú vrstvy v54/v57),
nie rovnosť osvetlenej steny – tá by všetky stredné tóny stmavila a tieňové steny by boli takmer čierne.

## Presnosť merania
Porovnané s odtieňmi, ktoré vo v66 prečítal z tých istých fotiek človek (115 jednofarebných domov):

| svetlo na stene | domov | posun fotka → oko (L, a, b) | odchýlka po posune (ΔE medián / 75 %) |
|---|---|---|---|
| slnko (stena privrátená k slnku, modrá obloha) | 52 | +1, −2, +6 | 8 / 17 |
| biela obloha („pod mrakom“) | 35 | +29, −1, +6 | 14 / 23 |
| tieň pri modrej oblohe | 17 | +37, −3, +15 | 11 / 16 |

Stena v tieni alebo pod bielou oblohou je na fotke o 30–37 L tmavšia a modrejšia a ten posun kolíše
(pomer tieň/slnko na tom istom dome 0,13–0,37), takže z nej sa svetlosť určiť nedá: pokus meniť aj tieto
budovy výsledok oproti ľudskému čítaniu zhoršil. Menia sa preto len budovy merané na slnku.
Spoločná referencia medzi dňami (obloha, spodok záberu, najsvetlejšie body steny) odchýlku neznížila.

## Kedy sa farba zmení
- budova ide bežným kódom stien, nemá fotku na stene, ručnú fasádu (facades53/63, hand-models56, 4050, 4801,
  1635, 4270, depo), nie je bytový dom a v hre nemá viac než 15 % omietky inej farby (pásy, polia);
- steny na slnku (privrátené k slnku, modrá obloha), aspoň 6 m² čistej omietky (9 m², ak rozhoduje jediná
  stena – tá musí mať hlavnú farbu na aspoň polovici plochy), zhoda aspoň 60 % váhy meraní do ΔE 12;
- stena, ktorá je „na slnku“ tmavá a modrá (L < 70, b < −8), leží vo vrhnutom tieni a ráta sa ako tieň;
  tmavá stena na slnku (L < 55) sa nemeria vôbec – v pokuse to boli ploty, brány, strechy nižších domov
  a tiene, a domy po nich sčerneli („tmavé na slnku“, 18 budov, treba ručne);
- stena nie je viacfarebná (druhá farba iného odtieňa na aspoň pätine steny, alebo steny/zábery iného odtieňa);
- rozdiel oproti farbe v hre aspoň ΔE 10.
Slabý odtieň (chroma pod 10) sa tlmí a modrý nádych sa polí – biele steny bývajú na fotke ružovkasté či
modrasté od oblohy. Novú farbu dostanú všetky plochy omietky, ktoré mali hlavnú farbu budovy (aj dvorové
steny a štíty); plochy kreslené zreteľne tmavšie či svetlejšie (ostenia, základ) si držia odstup a plochy
inej farby (pásy, polia) ostávajú.

## Kontrola očami
Zmeny som si pozrel na renderoch pred/po vedľa fotky (32 budov z rôznych veľkostí zmeny). Prvá verzia pravidiel
(124 zmien) mala v najväčších zmenách veľa chýb (domy sčerneli alebo zbeleli) – preto pravidlá vyššie.
Po sprísnení: z 32 pozretých 24 lepších, 4 bez zreteľného rozdielu, 4 horšie či sporné; tri z nich
(5325, 5330, 2417) a dve, ktoré vyšli horšie oproti odtieňu prečítanému človekom (934, 1419), sú vyradené
v `WORSE` v build69.py. `report69.json` drží stav každej budovy (len čísla).
