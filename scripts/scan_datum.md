# Kontrola výškového posunu skenov

Z koreňa GTA_RS sa dajú spustiť nasledujúce kroky. Výpočty vyžadujú Python 3.10+, NumPy, Shapely 2 a SciPy. Voliteľné overenie podľa GKÚ vyžaduje aj pyproj a Pillow.

```bash
D=scripts
OUT=/tmp/rs-datum
python3 -B "$D/scan_datum_test.py"
python3 -B "$D/scan_datum.py" --out "$OUT"
# Voliteľný, nezávislý výškový podklad. Len prvý príkaz sťahuje údaje.
python3 -B "$D/dmr52.py" "$OUT/cache"
python3 -B "$D/scan_datum.py" --out "$OUT" --dmr "$OUT/cache"
```

Druhý priechod používa uložené podpory bodov v patches.npz. Názov revízie extrakcie, index dlaždíc a vodorovná registrácia určujú identitu medzivýsledku. Po výmene .srf.gz bez zmeny indexu použite nový pracovný adresár. Všetky výstupy smerujú do OUT. Skript neprepisuje audit, podklady aplikácie ani prahy. Súbor datum-report.json má odtlačok verzie auditu v sourceSha256.

## Ako čítať výsledky

- Každá položka buildings patrí stabilnému id. Všetky výškové rozdiely sú v metroch. Kladné delta znamená, že body v teréne sú nad výškou modelu v tej istej polohe XZ. Modelová plocha je výška z Dem.height + 0,14 m, zhodne s registráciou leteckého skenu. Skript neodčítava výšku terénu pri strede budovy od vzdialenej ulice. dmrDelta porovnáva tie isté body osobitne s GKÚ DMR. dmrMinusGame je rozdiel povrchov GKÚ a modelu.
- Extrakcia dekóduje všetky dlaždice SRF1 s vodorovnou korekciou z rs-wall-alignment. V bunkách 1,25 m oddelí zvislé série pri medzere nad 27 cm. Zachová všetky dostatočne široké, približne rovné povrchy s aspoň piatimi bodmi. Kontroluje rozsah výšky do 34 cm, menšiu vlastnú hodnotu horizontálnej kovariancie nad 0,024 m² a podiel farebne dominantnej zelene pod 36 %. Prvý filter nepoužíva očakávanú výšku terénu ani budov.
- Zo vzoriek mimo všetkých pôdorysov s odstupom nad 1,15 m ponechá plochy s lokálnou podporou v elipsoide 3,6 m vodorovne a 0,5 m zvisle. Pri každej budove vyhodnotí pás do 12 m od jej hranice. Rovnaká bunka môže patriť viacerým susedom. Súhrny počítajú budovy, nedajú sa čítať ako percento plochy či samostatných jázd. Blízkosť osi mapovanej ulice je pomocný indikátor polohy, konkrétny povrch nemožno zaručiť.
- layered znamená viac výškových vrstiev priamo nad sebou s rozdielom aspoň 63 cm na min. 4 bunkách a 8 % okolia. Môžu to byť aj prekrytia ciest či iné vodorovné objekty. split označuje oddelené skupiny zvyškových výšok. variable znamená veľký rozptyl alebo rozpor medzi pruhmi. sparse zahŕňa chýbajúce aj nedostatočné údaje.
- Pre stabilné okolia sa vyžaduje aspoň 16 nezávislých buniek v štyroch päťmetrových blokoch a rozpätie aspoň 6 m. Mimo vozovky sa vyžaduje aspoň 35 buniek. MAD do 19 cm, p90 odchýlky od mediánu do 42 cm a pri dostatku vzoriek rozdiel pásov do 31 cm. aligned je absolútny medián do 35 cm, intermediate je medzi 35 a 75 cm, shifted je od 75 cm. Ide o samostatné diagnostické intervaly. Žiadny z nich nemení existujúci príznak higher_points. Skript ho číta až na záver na rozdelenie výsledkov.
- wallCols označuje súvislé zvislé úseky pri obvode s pätou pri zistenej vrstve. lowerWallCols označuje ďalšie úseky s pätou neprijateľne nízko. Skript nevyžaduje viditeľnosť odkvapu na odhad terénu. Pre skúšobnú registráciu celej výšky ju bez nezávislého výškového bodu na hornej ploche nepovažuje za preukázanú. Údaje z leteckého mračna sa párujú podľa XZ vnútri pôdorysu len na plochách s malým rozptylom. Pri horizontálnej ploche môže ísť o balkón, nie nutne o strechu.
- check_registration overuje lokálny presun do súradníc hry. Používa samostatné kontrolné pásy, priebežnú pätu fasády, DMR a leteckú hornú plochu. V tejto dávke neprešlo žiadne miesto. bpvTrial je oddelený test s výstupom vo výškovom systéme Bpv. Odhad vzniká z polovice 5 m blokov zoradených ako šachovnica. Druhá polovica preverí výsledok bez zapojenia do odhadu. Ďalšiu podmienku tvorí súvislosť od päty po hornú hranu steny, kontrolovaná proti ÚGKK INSPIRE BU s prekrytím IoU aspoň 0,85. Je to slabší doklad ako priame párovanie so zameraným bodom strechy.
- SRF1 už nemá pôvodné ID jazdy pri každom bode. trialOffsetBpv ani testOffsetY nie sú podkladom na plošné presunutie dlaždice, jednotlivého domu či celej jazdy. Pre prípadnú opravu je potrebný pôvodný sken s rozlíšenými trasami. Najprv sa musia izolovať vrstvy, overiť body v danej trase a až potom opakovať georeferencovanie. Žiadne posuny sa automaticky nepoužívajú.

## Kontrolný beh vo verzii 42.11

Zdrojový audit má SHA-256 251472c2ea21989ab8c9cb6b6988278ac3476ff67b5256abb1c48ba6ab31075c. Zo 6 536 budov bolo 2 168 stabilne vyhodnotiteľných. Z nich 45 malo odchýlku minimálne 75 cm, teda 2,08 % vyhodnotiteľných alebo 0,69 % všetkých. Pri 32 z týchto 45 je rozdiel skenu a GKÚ do 0,5 m. Pri 13 je odchýlka aspoň 75 cm aj oproti GKÚ. Zo 467 budov s higher_points malo 8 stabilne posunutú zem. Šesť z týchto ôsmich malo odchýlku proti GKÚ do 0,5 m.

Jediný podložený lokálny test voči Bpv prešiel pri RS_5149. Odhad +0,839 m zo 115 buniek, zvyšných 113 kontrolných buniek overilo p90 chyby 0,121 m. Súvislých úsekov pri päte bolo 82, k hornej hrane s výškou zodpovedajúcou 10 m podľa BU dosiahlo 58. Uprostred tohto areálu je zároveň nerovnomerný rozdiel medzi terénom aplikácie a GKÚ. Tento výsledok slúži len na premeranie pôvodného skenu.

## Zdroj kontrolného terénu

ÚGKK SR, GKÚ Bratislava, DMR 5.0, LLS lokalita 29 Rimavská Sobota, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Služba INSPIRE WCS](https://www.gku.sk/geoportal/inspire/ukladacie-sluzby/) poskytuje výšky v ETRS89. Kontrolný odber používa približne 4 m raster a afinnú transformáciu každej dlaždice samostatne. Prevod do Bpv využíva [oficiálnu výškovú mriežku](https://cdn.proj.org/sk_gku_Slovakia_ETRS89h_to_Baltic1957.tif). DMR znázorňuje terén v inom období a nemeria hranu konkrétneho chodníka. Výsledky preto nepredstavujú geodetické potvrdenie presnosti.

Dodatočná kontrola v štyroch lokalitách využila rovnaký GKÚ DMR s pôvodným rozlíšením 1 m. Na 228 kontrolných bunkách pri RS_5149 vyšiel medián rozdielu skenu a GKÚ −0,829 m. Pri RS_2133 na 213 bunkách vyšiel +3,592 m, pri RS_2351 na 239 bunkách +3,624 m a pri RS_3213 na 90 bunkách +3,865 m. Ide o overenie vplyvu rozlíšenia rastra na odhad, nejde o ďalšiu nezávislú meračskú kampaň.
