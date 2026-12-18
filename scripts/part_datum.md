# Kontrola jednej časti skenu a strechy na Západe

Skript používa samostatný archív medzivýsledkov z importu Colab. Spracúva stredy voxelov z dlaždíc `t_*.npz` pred zlúčením, filtrovaním a redukciou hustoty do SRF1. Pri pohľade na vrstvu už zlúčených bodov sa nedajú od seba oddeliť opakované prejazdy s rozdielnym výškovým posunom.

Z koreňa projektu použite vopred pripravenú miestnu vyrovnávaciu pamäť GKÚ DMR podľa [návodu na výškovú kontrolu](scan_datum.md). Každý výstup potrebuje nový názov súboru.

```bash
python3 -B scripts/part_datum_test.py
python3 -B scripts/part_datum.py PART.zip --dmr /tmp/rs-datum/cache --focus 3943 3995 4003 --out /tmp/part.json
python3 -B scripts/west_garage_profiles54.py ZAPAD4.zip --out /tmp/garage-profiles.json
node scripts/blue_halls53_test.mjs
node scripts/west_garages54_test.mjs
```

Súbory `PART.zip` a `ZAPAD4.zip` nahraďte cestami k svojim archívom. Druhý výpočet overuje SHA-256 konkrétnej dávky, aby ju nebolo možné omylom zameniť za inú. Skripty nemenia aplikáciu, audit, parcelné dáta ani zdrojové archívy.

## Porovnanie súradníc

Podľa odstupu do 1,9 m od osi cesty sa vyberajú vzorky pri strede vozovky. Každý päťmetrový blok s najmenej tromi nezávislými bunkami prispieva jedným mediánom. Striedavé 25 m polia sa vynechajú z odhadu a poslúžia ako kontrola. Pás mimo stredu vozovky vo vzdialenosti 1,9 až 5,5 m slúži ako dodatočná kontrola.

Nasledujúce výsledky pochádzajú z auditu s SHA-256 `095a1c2f775b75aa2136a034e947c685675ae30d8adb89fa6bbf162f1e870b2c`. Kladná odchýlka zodpovedá skenu nad terénom GKÚ. Stĺpce P90 udávajú 90. percentil absolútnej chyby na kontrolných blokoch po korekcii jedným číslom alebo rovinou.

| Archív | Dlaždice | Voxely | Pôdorysy s bodmi | Medián odchýlky | P90 po posune | P90 po rovine |
|---|---:|---:|---:|---:|---:|---:|
| west11 | 60 | 6 743 458 | 167 | −0,352 m | 3,890 m | 0,308 m |
| zapad4 | 52 | 6 344 673 | 121 | +1,340 m | 0,233 m | 0,240 m |
| tesco | 40 | 2 237 964 | 34 | +0,235 m | 0,351 m | 0,303 m |

Pri west11 sa odchýlka mení o +0,486 m na 100 m smerom na východ a −0,510 m na 100 m smerom na juh. Ani táto rovina neopravuje vodorovné chyby. Pri RS_3943 sa stopa čelnej steny medzi west11 a zapad4 líši približne o 6,7 m. Preto treba najprv skontrolovať trasu oproti pevným pôdorysom. O kontrolu neskresleného profilu sa možno oprieť tam, kde oba prejazdy nezávisle potvrdia rovnakú geometriu. RS_4003 nemá v žiadnom z troch archívov bod priamo vnútri pôdorysu. Samotné prekrytie dlaždice s budovou nestačí na určenie výšky.

## Dve priľahlé haly

V miestnej súradnici u = 0,8 × (x + 1679,1) + 0,6 × (z + 357,6) klesá predná časť strechy RS_3943 o 0,287 a 0,288 m na meter podľa prejazdu. Pri RS_3995 zodpovedajúce hodnoty dosiahli 0,355 a 0,356. Hranica hrebeňa vychádza z ortofotomozaiky GKÚ/NLC. Na zapad4 bolo 2 177 a 1 925 bodov v páse prednej strešnej roviny s P90 zvyškovej odchýlky približne 12 cm. Výšky k hrebeňu od miestnej päty steny, 7,43 m a 4,99 m, sú modelové odhady. Zadná časť je odvodená z polohy hrebeňa a pôdorysu. Vegetácia prekrýva časť čelnej steny.

## Strechy garáží

Na 7 súvislých radoch sa použili iba dáta zapad4. Sklon každej roviny sa nezávisle kontroluje vynechaním každej druhej garáže a následnou zámenou skupín. Medián absolútnej chyby podľa radu bol 5,2 až 8,5 cm a najväčší rozdiel opakovaných odhadov v rohoch 12,9 cm. Rozdiely menšie než krok voxelov 22 cm predstavujú zhodu vyrovnaných rovín, geodetická presnosť jednotlivých bodov môže byť horšia.

Prenos do hry používa jeden spoločný posun na rad. Vychádza z mediánu rozdielov terénu pri bránach. Zamedzuje výškovým skokom medzi susedmi pri nerovnosti modelu terénu. Pri 76 jednotkách je na zodpovedajúcej rovine aspoň 20 vnútorných bodov strechy. RS_6181 má len dva body a RS_6288, RS_6305, RS_6472 a RS_6326 sú bez vnútornej podpory. Na týchto piatich miestach strecha pokračuje podľa okolitého radu a nesie označenie `westGarage54 === 'row'`. Skúška vykreslenia kontroluje prepojenie 161 opakovaných vrcholov, projekciu strechy, nezmenený počet brán, polohu spodku každej brány a zhodu pôdorysu s kolíznym objektom v zmysle jedného objektu na jednotku.
