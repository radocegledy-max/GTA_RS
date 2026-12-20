# Dvojitý prejazd pri P. Hostinského

V časti jazdy 24 sa v bunkách 1,25 m na tom istom mieste opakujú dve vodorovné plochy. Prvý výpočet v [scan_control.md](scan_control.md) ich vynechal. Druhý výpočet pracuje iba tam, kde vie každú úroveň priradiť samostatne. Prepočet sa spúšťa z koreňa projektu. BASE je pôvodný výstup register_passes.py pre jazdy 3, 6, 14 a 24, CACHE je lokálna kópia DMR 5.0 a PARTS obsahuje tie isté archívy. OUT je nový priečinok.

```bash
python3 -B scripts/register_paired_test.py
python3 -B scripts/register_paired.py "$PARTS" "$CACHE" "$BASE" "$OUT"
cp "$OUT"/index.json src/data/scan-registration.json
cp "$OUT"/*.bin.gz public/scan-registration/
node --test scripts/scan_registration_test.mjs
python3 -B scripts/city_audit.py
python3 -B scripts/audit_returns.py
python3 -B scripts/city_audit.py
```

V OUT sú nový index a iba zmenené súbory. Ostatné súbory z BASE musia ostať dostupné. Základný odhad používa cesty, DEM a prevod výšok DMR do Bpv podľa dmr52.py. ÚGKK SR / GKÚ Bratislava, DMR 5.0, lokalita 29 Rimavská Sobota, CC BY 4.0.

## Výpočet

1. Vstupom sú pôvodné oddelené voxely jazdy 24. Registrácia XZ je rovnaká ako v scan_control.py. Odhad využíva iba dvojice samostatných rovinných návratov vo vzdialenosti nad 0,63 m a pod 2,5 m od seba. Po výbere terénu mimo zástavby je do 5,5 m od osi ciest 1 304 takých buniek. Z párov do 1,9 m vzniká po jednom mediáne v 78 blokoch po 5 m. Bočné bloky do výpočtu nevstupujú.
2. V dolnej aj hornej vrstve sa samostatne odhaduje výškový posun voči DMR. Mriežka má krok 1,25 m. Z najbližších 15 blokov musí byť aspoň päť bližšie ako 40 m, najbližší do 35 m. Váha závisí od vzdialenosti a opravuje sa podľa zvyškovej odchýlky. Miestny medián absolútnej odchýlky voči DMR musí byť pod 19 cm v oboch vrstvách. Rozdiel referenčných terénov sa vyhladí na 4 m. Pri sklone rozdielu nad 6 %, neúplnom podklade alebo posune do 45 cm sa uzol vynechá. Interpolácia potrebuje štyri platné uzly.
3. Na opravu bodu sa vyžaduje presne dvojica rozľahlých rovinných plôch s medzerou zodpovedajúcou odhadu v tolerancii 23 cm. Každá úroveň potrebuje miestnu podporu aspoň šiestich buniek vrátane vlastnej v elipsoide s polomermi 3,6 m a 0,5 m zvisle. Bod musí ležať v tej istej bunke, do 17 cm od jej plochy a vyše 46 cm od druhej plochy. Súvislé zvislé steny, osamelé vetvy, nejednoznačné návraty a samostatné vrstvy sa nepriraďujú.
4. Výstup ukladá samostatné centimetrové posuny v pôvodnom poradí SRF1. Vyžaduje zhodu 3D kľúča aj všetkých troch kanálov farby s archívom 24, jednoznačnosť voči ostatným registrovaným archívom a nulový pôvodný posun. Výšky modelov ani výsledky auditu nevstupujú do odhadu.

## Overenie

Obidve úrovne samostatne prešli pôvodnými kritériami scan_control.py. Chyby P90 v metroch predstavujú kontrolu polohy terénu, ktorá sa nedá vydávať za presnosť celej strechy alebo fasády.

| Vynechaná vzorka | Podpora | Hra dole / hore | DMR dole / hore |
|---|---:|---:|---:|
| Šachovnica 25 m, prvá polovica | 21 z 29 | 0,080 / 0,135 | 0,092 / 0,103 |
| Šachovnica 25 m, druhá polovica | 38 zo 49 | 0,143 / 0,152 | 0,110 / 0,164 |
| Nezávislý bočný pás | 88 zo 115 | 0,118 / 0,108 | 0,087 / 0,097 |

V šiestich dlaždiciach sa spárovalo 1 750 dvojíc plôch a pribudlo 55 063 posunov. V pôdoryse gymnázia na P. Hostinského bolo 558 z nich. Pri tomto modeli klesol počet vysokých buniek z 506 na 419 pri zachovaní všetkých 89 889 vzoriek v audite. Treba ešte preskúmať zvyšné návraty vrátane prekrývajúcich sa stien.
