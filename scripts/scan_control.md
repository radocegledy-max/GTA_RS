# Lokálna výšková registrácia jednotlivých jázd

Vstupom je archív jednej jazdy pred spojením voxelov. Postup využíva polohu ciest, odstup od známych pôdorysov a výškové merania povrchu terénu. Výšky modelov, ich farba v audite ani výsledok kontroly budov nevstupujú do odhadu. Výpočet sa spúšťa z koreňa projektu. Potrebuje NumPy, SciPy, Shapely 2, pyproj, Pillow a lokálnu kópiu DMR pripravenú podľa `scan_datum.md`.

```bash
python3 -B scripts/scan_control_test.py
for pass in 3 6 14 24
do
  python3 -B scripts/scan_control.py "$PARTS/pass$pass.zip" \
      --dmr "$CACHE" --terrain --out "$PARTS/grid$pass.json"
done
```

## Súradnice a znamienko

- Vodorovná registrácia z `rs-wall-alignment.json` sa vykoná pri čítaní originálu. Hodnoty `sample(grid,x,z)` sa čítajú v herných súradniciach po registrácii. V tejto dávke je to surové X + 0,428 m a Z + 0,236 m.
- Odhad je pozorované Y mínus výška referenčného povrchu v metroch. Kladné číslo znamená privysoký bod. Od Y sa odčíta hodnota `sample(grid,x,z,'game')` len pri konečnom výsledku. Herná referencia je aktuálny DEM + 0,14 m.
- Druhý odhad `sample(grid,x,z,'dmr')` meria rozdiel voči GKÚ DMR 5.0 s prevodom na Bpv podľa `dmr52.py`. Referenčná nula pochádza z `center_m` v údajoch DEM. Oba odhady pochádzajú z tých istých pozorovaní. Nikdy sa nesčítavajú.
- Uzly mriežky začínajú v `x0,z0` s krokom 5 m. Polia `game`, `dmr` a `valid` majú index `j*width+i`, kde i rastie pozdĺž X a j pozdĺž Z. Bilineárna interpolácia vyžaduje štyri platné uzly. Mimo pokrytia a pri neúspešnej validácii vracia NaN. Nuly v nepoužitých uzloch sú výplň.
- `sourceSha256` páruje mriežku s presným vstupným archívom. Po zmene DEM, DMR, registrácie alebo pôdorysov treba prepočítať mriežku a jej validáciu.

## Kedy sa odhad použije

1. Získajú sa dostatočne široké rovinné návraty bez zeleného zákrytu v bunkách 1,25 m podľa `scan_datum.py`. Každé miesto s dvoma výškovými vrstvami vzdialenými aspoň 63 cm sa vylúči. Na prispôsobenie sa použijú len povrchy do 1,9 m od osi cesty. Tri alebo viac nezávislých buniek dávajú jeden medián v bloku 5 × 5 m.
2. Vyžaduje sa aspoň päť blokov do 40 m, najbližší do 35 m. Ak tretia najbližšia viacvrstvová bunka leží do 18 m, uzol sa vylúči. Najviac 30 miestnych blokov sa váži podľa vzdialenosti. Iteračná robustná priemerná hodnota obmedzuje vplyv jednotlivých odľahlých pozorovaní. Smer odchýlky musí súhlasiť voči obom podkladom, absolútna veľkosť musí dosiahnuť aspoň 45 cm. Kontroluje sa aj miestny rozptyl.
3. Prepínač `--terrain` zohľadní rozdiel medzi reliéfom nezávislého rastra GKÚ a herným DEM. Rozdiel sa vyhladí na mierke 4 m. Vylúčia sa príliš strmé zmeny rozdielu nad 6 %, neúplné oblasti a nesúlad s cestným odhadom aspoň 75 cm. Prepočet môže posunúť herný odhad voči odhadu z ciest najviac o 39 cm.
4. Bloky sa rozdelia do šachovnice 25 × 25 m. Obe polovice sa striedavo vynechajú z výpočtu a použijú ako skúška. Ďalšia kontrola používa len bočné bloky vo vzdialenosti 1,9 až 5,5 m od osi cesty. V každej skupine sa vyžaduje aspoň 20 blokov a pokrytie aspoň 35 %. Na podporených blokoch musí P90 absolútnej chyby po oprave klesnúť pod 60 % pôvodnej chyby a zároveň pod 60 cm voči hre a 35 cm voči DMR. Úspech celého prejazdu potvrdzuje len lokálne podporené oblasti.

## Výsledok pre pôvodné archívy 3, 6, 14 a 24 s --terrain

V každej dvojici je prvá a druhá vynechaná polovica. Chyby sú P90 v metroch a vzťahujú sa len na pokryté kontrolné bloky. Bočné bloky do prispôsobenia nevstúpili.

| Jazda | Kontrolné bloky s podporou | Hra | DMR | Bočné bloky s podporou | Hra bokom | DMR bokom |
|---|---|---|---|---|---|---|
| 3 | 46/125 a 43/73 | 0,114 a 0,136 | 0,110 a 0,095 | 185/301 | 0,151 | 0,119 |
| 6 | 159/329 a 107/242 | 0,182 a 0,153 | 0,150 a 0,140 | 474/762 | 0,160 | 0,150 |
| 14 | 186/417 a 190/451 | 0,148 a 0,162 | 0,120 a 0,112 | 667/1 304 | 0,173 | 0,142 |
| 24 | 274/464 a 254/418 | 0,122 a 0,095 | 0,094 a 0,092 | 907/1 385 | 0,137 | 0,122 |

Pri ďalšej kontrole neprešli celoplošnou validáciou ani jazdy 11, 12, 13, 47 a 51 až 54. Na jazde 47 malo priestorovú podporu len 20 z 341 a 14 z 368 kontrolných blokov. V jazde 16 sa potvrdilo pokrytie len 21 zo 153 a 20 zo 147 kontrolných blokov. Celý odhad pre túto jazdu sa preto zamietol. V jazde 24 sú nad časťou sídliska Rimava a ulice P. Hostinského dve vrstvy vodorovných návratov na rovnakom mieste s rozdielom okolo 1,28 m. V týchto miestach treba pôvodnú trajektóriu s časom alebo iné meranie. Samotná oprava výšky terénu neoveruje rozmery striech, detaily fasád ani správnosť priradenia každého bodu susednej budove.

Zdroj kontroly reliéfu je ÚGKK SR / GKÚ Bratislava, DMR 5.0, lokalita 29 Rimavská Sobota, CC BY 4.0. Súradnicový prevod a geoid sú opísané v `dmr52.py`.

## Prepojenie s bodmi v hre

```bash
python3 -B scripts/register_passes.py "$PARTS" "$OUT" 3 6 14 24
cp "$OUT"/index.json src/data/scan-registration.json
cp "$OUT"/*.bin.gz public/scan-registration/
node --test scripts/scan_registration_test.mjs
python3 -B scripts/city_audit.py
python3 -B scripts/audit_returns.py
python3 -B scripts/city_audit.py
python3 -B scripts/street_profiles.py
python3 -B scripts/audit_returns.py --check
```

Premenná `OUT` označuje nový výstupný adresár. Poradie jázd 3, 6, 14 a 24 označuje poradie úspešných výsledkov v tomto importe. Presné odtlačky vstupov sú v `src/data/scan-registration.json`. Ak sa zmení podklad, treba znova vytvoriť korekcie aj kontrolné súbory.

Každý bod musí mať zhodný priestorový kľúč voxela aj všetky tri zložky farby po prevode použitom pri zostavení SRF1. Viacnásobné priradenia a nepokryté miesta zostávajú v pôvodnej výške. Súbor ku každej dlaždici obsahuje po rozbalení podpísané 16-bitové hodnoty v centimetroch v poradí little-endian. Každá hodnota sa odčíta od Y príslušnej vzorky. Obe strany kontrolujú SHA-256 pôvodných aj upravených údajov. Súhrnný vzdialený náhľad `overview.srf.gz` nemá rovnaké vzorky a zachováva pôvodné výšky.

Kontrola používa rovnaké intervaly, pôdorysy a prahové hodnoty pre obe verzie merania. Pri rozdieloch uvádza počet buniek aj vzoriek pred zarovnaním v poliach `rawHighCells` a `rawCount`. Prípadné zníženie počtu sporných buniek nepotvrdzuje zhodu fasády s fotografiou.
