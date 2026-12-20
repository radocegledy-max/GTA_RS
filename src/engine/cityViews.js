import {weatherLight, streetWeather} from './weatherLight.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {setApartmentTime} from './apartmentLights.js';
import {createTourBoards} from './adstudio.js';
import './cityViews.css';

// Reproducible viewpoints in the same scene that is used for driving.
const places=[
  ['novosadska-44','Novosadská 44 · lodžia a brána',1420,[-1010.29,-0.88,760.14],[-1021.2,-1.06,753.15]],
  ['tomasovska-55-dom','Tomašovská 55 · odkvap a okná',1438,[-1221.63,3.54,728.52],[-1214.95,0.83,715.15]],
  ['skola-3115-celo','Školská budova č. 3115 · čelo',1724,[-804.7,21.03,1053.55],[-798.5,15.03,1036.1]],
  ['mlynska-9-kominy','Mlynská 9 · komíny',2147,[84.8,11.14,482.68],[100.96,4.42,485.95]],
  ['hotel-spojenie','Krytá spojovacia chodba',2385,[-401.42,-0.51,79.59],[-394.77,1.23,87.53]],
  ['dukel-hrdinov-5','Dukelských hrdinov 5 · strecha',2729,[161.29,5.95,669.53],[169.36,0.73,658.5]],
  ['dukel-hrdinov-3','Dukelských hrdinov 3 · strecha',2770,[77.05,7.1,545.46],[88.95,0.75,556.87]],
  ['mlynska-2171','Mlynská · súpisné č. 2171',2794,[-31.52,1.33,395.03],[-7.32,2.45,399.96]],
  ['skolska-17-schody','Školská 17 · schodisko',3301,[716.64,0.39,659.87],[706.89,1.52,666.49]],
  ['nakladka-2651','Hala č. 2651 · nakládka',6566,[-878.5,0.45,-330.38],[-887.8,0.3,-339.68]],
  ['cerencianska-22','Čerenčianska 22 · uličná stena',4386,[-538.14,8.1,-656.53],[-529.0,8.13,-677.4]],
  ['pavilon-2625','Nemocnica · prístavba',5043,[126.95,10.7,-208.64],[140.55,10.64,-199.9]],
  ['kupelna-parkovisko','Kúpeľná · parkovisko',2776,[185.14,4.2,431.24],[177.04,-3.76,443.42]],
  ['novomeskeho-247-stit','L. Novomeského · štít',854,[-1503.28,5.82,159.17],[-1489.8,8.02,142.3]],
  ['vansovej-1750-stit','T. Vansovej · štít',927,[-1494.23,8.79,330.3],[-1509.65,8.49,317.75]],
  ['kirejevska-1173-stit','Kirejevská · okná na štíte',856,[-1317.58,8.73,150.99],[-1337.55,8.82,137.15]],
  ['modra-hala','Západ · oblúkové čelo',1127,[-1272.35,0.03,346.96],[-1265.2,-0.52,357.4]],
  ['skola-3117','Školská budova č. 3117',1725,[-818.41,10.0,1074.25],[-810.7,9.25,1061.1]],
  ['janosikova-brany','Jánošíkova · päť brán',2210,[-559.71,-1.21,-9.86],[-564.69,-1.83,-13.66]],
  ['bartoka-40-schody','B. Bartóka 40 · schody a tabuľa',2570,[2.63,-0.5,184.15],[-0.9,-0.06,196.65]],
  ['skolska-15-kridlo','Školská 15 · prístavba',2577,[491.33,0.07,434.96],[481.85,-0.58,442.9]],
  ['jesenskeho-1-chodnik','Jesenského 1 · krytý chodník',4736,[17.02,5.25,-295.7],[20.12,5.58,-304.4]],
  ['skolska-3-stit','Školská 3 · strecha',2985,[204.59,14.19,298.55],[223.96,7.47,306.94]],
  ['okruzna-1884','Okružná 118 · zapustený vstup',1,[-888.79,9.39,1071.98],[-899.45,9.59,1077.15]],
  ['sportova-1','Športová 1 · triedy',610,[-721.94,4.89,151.02],[-735.9,4.64,136.15]],
  ['rybarska-1634-stit','Rybárska 1634 · štít',916,[-1666.62,3.22,-64.42],[-1678.15,2.56,-72.05]],
  ['rybarska-1630','Rybárska 1630 · farebné pásy',920,[-1747,7.58,-81.55],[-1765.25,5.96,-89.7]],
  ['rybarska-1632-os','Rybárska 1632 · krajné lodžie',922,[-1701.7,7.27,3.31],[-1691.25,6.48,-7.45]],
  ['obchod-1803','Západ · č. 1803',934,[-1682.98,2.42,54.49],[-1670.95,2.07,63.9]],
  ['gymnazium-dvor','Gymnázium I. Kraska · dvor',2827,[-87.74,-0.79,571.49],[-79.95,-0.44,559.7]],
  ['garaz-5665','Garáž · tmavý štít',5665,[-888.46,-2.38,540.34],[-883.96,-2.43,542.49]],
  ['garaz-5760','Garáž · plechová strecha',5760,[-1365.65,-0.67,344.88],[-1369.36,-0.84,347.77]],
  ['zapad-2730','Hala · parcela 2730/116',6542,[-1089.66,9.3,-814.84],[-1102.6,2.98,-831.78]],
  ['oblukova-hala','Priemysel · oblúková hala',6547,[1723.99,12.38,1953.77],[1718.13,-2.92,1913.16]],
  ['janosikova-strecha','Jánošíkova 16 a 18 · hrebeň',2202,[-531.54,17.67,-3.34],[-545.65,10.87,-12.83]],
  ['zeleznicna-strechy','Železničná 29 a 31 · strechy',4929,[332.6,29.25,-216.8],[338.56,16.4,-241.08]],
  ['rimava-4380','Rimava · zvislý nápis',2022,[-415.06,2.77,457.6],[-425.41,2.82,475.95]],
  ['dobsinskeho-30','Dobšinského 30 · štít',2355,[-369.8,2.32,481.45],[-379.52,1.04,498.23]],
  ['rimava-41','Sídlisko Rimava · č. 41 až 45',1276,[-738.3,12.6,233.15],[-707,12.77,216]],
  ['rimava-35','Sídlisko Rimava · č. 35 až 39',1277,[-638.72,12,216.27],[-653.42,11.74,242.12]],
  ['druzstevna-7-triedy','Družstevná 7 · okná tried',2528,[449.17,3.55,141.62],[459.62,3.42,149.11]],
  ['dvor-priemysel','Tomášová · prístrešok vo dvore',6539,[-758.7,13.2,1330.55],[-746.9,5.53,1313.4]],
  ['rimava-pristresok','Prístrešok · parcela 1670/13',6540,[-585.7,.76,173.55],[-578.55,.17,161.71]],
  ['sedliacka-5','Sedliacka 5 · okná',1064,[-1145.55,-.58,251.12],[-1134.1,-.82,256.53]],
  ['tomasovska-6','Tomašovská 6 · pivničné okná',829,[-908.29,-1.86,274.41],[-913.02,-2.29,265.05]],
  ['kaplnka','Kaplnka · vstup a vežička',6538,[553.1,27.92,-643.55],[582.01,27.42,-638.73]],
  ['trzna-6','Tržná 6 · okná a značka',2751,[220.51,-1.69,501.45],[217.05,-2.04,491.0]],
  ['dobsinskeho-1949','Dobšinského · č. 1949',2362,[-430.95,-.35,465.73],[-423.5,-3.02,452.7]],
  ['dostojevskeho-stity','Dostojevského · štíty',6537,[24.11,18.95,-597.91],[42.05,9.37,-588.43]],
  ['jarna-strechy','Jarná 9 · členenie strechy',5036,[-335.9,23.87,-689.7],[-318.5,13.63,-704.2]],
  ['trzna-4','Tržná 4 · predná prístavba',2793,[213.35,-1.42,478.3],[219.16,-1.72,471.09]],
  ['svobodu-1670','L. Svobodu 13 až 16 · štít',5872,[-1913.91,10.86,-44.12],[-1901.93,13.86,-35.63]],
  ['svobodu-1670-vchody','L. Svobodu 13 až 16 · vchody',5872,[-1896.42,5.6,11.34],[-1882.59,8.31,-9.1]],
  ['sobotka-dpd-brany','Sobôtka · nakladacie brány',6082,[-2104.97,9.74,-717.09],[-2127.21,7.91,-722.72]],
  ['sobotka-dpd-dvor','Sobôtka · druhá strana depa',6082,[-2159.47,9.01,-743.71],[-2137.37,8.66,-730.22]],
  ['dvor-1445','Dvor č. 1445 · nízke krídlo',2599,[445.85,0.02,521.01],[448.9,-0.99,513.55]],
  ['dvor-tabula-2019','Súp. č. 2019 · strešná tabuľa',3159,[472.92,0.64,526.36],[466.0,-0.4,519.25]],
  ['garaz-6184','Súp. č. 6184 · brána',5718,[-777.99,-2.51,605.51],[-786.31,-2.36,604.54]],
  ['cervene-dvere','Garáž · červené dvere',5759,[-650.8,-1.59,393.17],[-654.38,-2.17,400.98]],
  ['dvor-pristresok','Dvor · zastrešený vstup',5434,[354.72,8.57,-261.2],[361.88,7.87,-262.54]],
  ['od-strecha','Obchodný dom · strecha',2132,[-244,33,-7],[-252,9,25]],
  ['fucikova-17','Fučíkova 17 · okná a komín',2937,[203.83,3.61,89.21],[195.08,3.08,84.57]],
  ['tompova-8','Tompova 8 · rolety',2924,[237.43,4.11,41.55],[231.2,3.77,35.65]],
  ['nova-2a','Nová 2A · vikiere',2652,[406.51,0.08,586.85],[398.75,-1.36,580.95]],
  ['terasa-4170','Dom č. 4170 · krytá terasa',2877,[326.95,-3.92,784.45],[332.95,-4.09,787.05]],
  ['mlynska-1b-priecelie','Mlynská 1B · priečelie',3129,[153.9,0.19,389.27],[158.6,-0.41,383.15]],
  ['garaz-4457','Garáž č. 4457 · šikmá strecha',2057,[203.58,-2.14,470.23],[198.65,-2.56,473.6]],
  ['dobsinskeho-44','Dobšinského 44 a 46 · lodžie',2376,[-237.23,0.61,640.99],[-254.3,0.41,638.6]],
  ['dobsinskeho-26','Dobšinského 26 a 28 · vchody',2356,[-367.29,-3.6,597.26],[-376.37,-3.07,594.21]],
  ['mladeze-3','Mládeže 3 · štít',2605,[335.93,0.0,545.35],[340.55,0.1,540.45]],
  ['kupelna-16','Kúpeľná 16 · valbová strecha',2772,[116.18,-2.28,561.27],[111.3,-2.48,557.05]],
  ['kupelna-8','Kúpeľná 8 · predná časť',2771,[146.26,-1.54,507.82],[140.49,-1.89,504.67]],
  ['dobsinskeho-2','Dobšinského 2 · školský pavilón',1280,[-706.49,1.55,322.14],[-714.85,2.18,332.25]],
  ['bakulinyho-4-stity','Bakulínyho 4 · štíty',3023,[296.80,3.98,33.20],[307.87,5.21,26.06]],
  ['skolska-4b','Školská 4B · pracovné odevy',2788,[251.06,0.94,370.18],[240.9,1.37,364.2]],
  ['nova-reklamy','Nová · reklamy pri ihrisku',3158,[438.74,-0.55,554.02],[430.55,-1.07,546.05]],
  ['nova-ihrisko','Nová · hala a oplotenie',3157,[413.84,0.41,501.39],[399.7,-1.05,511.3]],
  ['fresh-1968','Potraviny FRESH · vstup',1379,[-1129.86,-0.42,594.21],[-1136.05,-1.44,603.95]],
  ['druzstevna-schody','Družstevná 3 · schody a vstup',3668,[539.34,4.81,3.85],[542.55,4.23,-4.2]],
  ['hostinskeho-20','Hostinského 20 a 22 · lodžie',2379,[-234.53,1.15,696.11],[-254.6,-0.38,702.15]],
  ['gorkeho-topas','Gorkého · štít pri prvom vchode',4711,[86.39,12.92,-371.95],[98.85,13.37,-365.7]],
  ['mlynska-2a','Mlynská 2A · prízemné krídlo',2796,[19.91,-1.59,462.69],[25.15,-1.6,456.0]],
  ['nova-19','Nová 19 · komíny',2709,[365.11,-0.95,701.5],[374.4,-1.13,705.6]],
  ['bartoka-roh','B. Bartóka · nárožie s výkladmi',3102,[-257.26,0.01,151.96],[-247.9,-0.43,146.3]],
  ['podjazd-2774','Podjazd · pútač a schodisko',2774,[257.93,0.95,439.89],[248.32,0.43,434.55]],
  ['brana-2303','Garáž č. 2303 · brána s okienkom',2619,[330.39,-2.57,471.41],[328.0,-2.93,474.25]],
  ['trhove-narozie','Trhové námestie 4 · nárožie',2825,[98.2,2.2,228.8],[95.97,1.8,217.57]],
  ['sobotka-4450','Sobôtka 4450 · priečelie',6258,[-2430.83,6.77,-1331.22],[-2426.12,6.87,-1320.38]],
  ['voda-kurenie','Hala · Voda a kúrenie',5778,[617.1,2.96,630.39],[636.93,2.14,612.82]],
  ['dobsinskeho-1527','P. Dobšinského 1527 · dvor',2358,[-584.81,-0.95,437.73],[-575.31,-1.75,426.58]],
  ['dobsinskeho-1529','P. Dobšinského 1529 · dvor',2361,[-465.53,-1.57,494.82],[-461.86,-1.17,481.71]],
  ['daxnerova-42','Daxnerova 42 · štít',4801,[-255.01,20.25,-457.73],[-240.45,19.4,-474.05]],
  ['daxnerova-2','Daxnerova 2 · priečelie',4731,[-41.06,7.38,-281.84],[-31.3,7.33,-293.9]],
  ['bottova-13','Bottova 13 · štít',2910,[300.11,10.75,125.71],[286.1,10.55,114.35]],
  ['urad-schody','Úrad práce · schody',4657,[-427.23,6.84,-611.39],[-438.25,6.77,-616.4]],
  ['zupny-dom-brana','Župný dom · brána a balustrády',2408,[41.3,10.59,-205.6],[54.2,9.45,-193.8]],
  ['hlavne-16a','Hlavné námestie 16A · podbránie',2020,[-362.51,1.26,-47.18],[-360.5,1.52,-39.2]],
  ['kridlo-2015','Bočný trakt · kancelárie',2015,[-17.32,4.17,298.42],[-30.5,3.74,286.25]],
  ['amfiteater-zapad','Amfiteáter · západná brána',4030,[-1603.7,3.1,-354.1],[-1593.79,1.4,-340.67]],
  ['amfiteater-vychod','Amfiteáter · východná brána',4007,[-1456.8,1.7,-251.52],[-1468.13,-1.05,-249.97]],
  ['zeleznicna-stanica','Železničná stanica · veža s hodinami',5069,[427.1,14.7,-220.6],[452.9,13.7,-246.6]],
  ['posta-vchod','Pošta 1 · vchod',2198,[-434.5,1.1,44.91],[-442.45,2.51,30.64]],
  ['posta-nadstavba','Pošta 1 · nadstavba',2198,[-495.04,14.66,30.05],[-462.65,9.56,23.15]],
  ['bartoka-1057','B. Bartóka 1057 · lodžie',2542,[-58.22,2.04,180.42],[-54.45,2.99,166.25]],
  ['janosikova-1574','Jánošíkova 1574 · balkóny',2203,[-475.98,2.12,-51.03],[-482.6,2.92,-64.3]],
  ['srobarova-vstup','Šrobárova 11 · vstup',3111,[54.86,0.61,127.04],[45.26,1.59,123.91]],
  ['technologia-2416','Oplotenie a nádrž',2416,[257.87,7.7,-155.54],[263.35,6.02,-147.4]],
  ['garaze-6018','Rad garáží · súp. č. 6018',2627,[314.15,-0.83,463.29],[319.9,-2.17,457.0]],
  ['nova-24-strecha','Nová 24 · strecha',2672,[339.37,2.12,749.43],[330.15,-0.53,740.95]],
  ['dukel-15-strecha','Dukelských hrdinov 15 · strecha',2685,[262.49,1.32,771.21],[266.85,-1.59,760.9]],
  ['benko','Hrobka rodiny Benkó',5558,[551.05,22.29,-647.99],[554.8,21.84,-657.9]],
  ['lodzie-3115','Súp. č. 3115 · lodžie',1724,[-813.07,12.33,998.16],[-798.0,11.43,1009.6]],
  ['kridlo-2627','Areál pri nemocnici · súp. č. 2627',5045,[201.2,8.35,-206],[190.3,8.15,-190.7]],
  ['hurbanova-kominy','Hurbanova · tri komíny',2105,[356.9,19.5,-115.3],[331.9,14.2,-142.5]],
  ['dobsinskeho-38a','P. Dobšinského 38A · podchod',3082,[-359.63,-3.22,679.62],[-354.1,-1.8,693.05]],
  ['novomeskeho-247-schody','L. Novomeského 247 · nástupy',854,[-1471.48,1.32,90.12],[-1465.55,2.37,101.15]],
  ['malohontska-1545','Malohontská 1545 · vstupy',2384,[-350.02,-0.01,34.81],[-356.2,0.89,46.0]],
  ['janosikova-1531','Jánošíkova 1531 · balkóny',2202,[-531.91,0.37,1.45],[-542.35,1.37,-8.75]],
  ['vitriny-1943','Reklamné plochy · súp. č. 1943',2357,[-389.46,-4.08,479.65],[-382.55,-4.21,471.05]],
  ['cintorinska-2a','Cintorínska 2A · nástup',5473,[645.49,10.16,-361.82],[651.34,10.31,-368.88]],
  ['dukel-38','Dukelských hrdinov 38 · štít',2879,[279.9,-0.88,812.08],[273.8,-1.78,819.25]],
  ['pristavba-3211','Súp. č. 3211 · prístavba',4428,[343.05,19.88,-840.71],[346.72,16.95,-855.49]],
  ['gymnazium-dve-pasma','Gymnázium · pásové okná',2827,[-89.25,8.2,501.1],[-69.9,4.07,515.2]],
  ['kastiel-tomasovska','Tomašovská · vežička a portikus',1664,[-1227,9,795],[-1247,8,826]],
  ['trzna-19-lodzia','Tržná 19 · lodžia',2749,[175.16,-0.62,568.42],[183.1,-1.64,571.3]],
  ['dukelskych-16-obluk','Dukelských hrdinov 16 · balkón',2841,[163.06,-0.37,672.32],[153.9,-2.07,676.7]],
  ['mladeze-30-stit','Mládeže 30 · lodžia',2724,[195.83,-1.61,709.49],[202.2,-1.92,700.85]],
  ['mlynska-13-lodzia','Mlynská 13 · lodžia',3074,[70.18,0.2,511.44],[81.2,-0.97,514.15]],
  ['gorkeho-1674-schody','Gorkého 1674 · 11 stupňov',4885,[325.55,9.2,-330.24],[314.35,8.45,-326.35]],
  ['cukrovarska-1604-dvor','Cukrovarská 1604 · dvor',4045,[-702.11,2.67,-215.98],[-718.8,2.52,-227.6]],
  ['jednota-1851','COOP Jednota · vstupy',2352,[-140.78,0.62,484.14],[-134.95,-1.11,468.35]],
  ['hatvaniho-2a','I. Hatvaniho 2A · rímsa',4540,[-468.47,4.73,-160.5],[-458.9,4.08,-171.35]],
  ['rimava-banner','Rimava · reklamná plocha',2364,[-373.47,-0.39,495.53],[-366.15,-1.95,479.7]],
  ['skolska-15-vstup','Školská 15 · schodisko',2577,[441.02,2.52,470.25],[446.95,1.19,453.35]],
  ['svobodu-1751-lodzie','L. Svobodu 1751 · lodžie',930,[-1636.87,13.95,344.92],[-1600.6,12.05,326.1]],
  ['lidl-hostinskeho','P. Hostinského · Lidl',3208,[-8.65,3.47,309.16],[2.75,-0.88,337.7]],
  ['cerencianska-24','Čerenčianska 24 · balkóny',4352,[-602.88,12.52,-705.47],[-579.89,10.47,-720.4]],
  ['druzstevna-9-schody','Družstevná 9 · schodisko',2529,[407.45,3.57,186.33],[421.29,3.47,192.79]],
  ['centrum-obchodny-dom','Obchodný dom · striešky',2132,[-298.23,16.66,55.78],[-268.75,8.03,48.1]],
  ['bartoka-20-okna','B. Bartóka 20 · rímsy',2128,[-221.49,7.14,100.1],[-244.45,4.64,108.6]],
  ['roznavska-29-vstup','Rožňavská 29 · portál',2596,[567.69,2.56,180.26],[552.34,1.57,175.83]],
  ['dobsinskeho-triedy-1282','P. Dobšinského · triedy',1282,[-712.60,1.31,355.34],[-702.38,1.21,362.83]],
  ['tomasikova-4-komin','Tomášikova 4 · komín',4558,[-412.18,13.07,-171.3],[-404.79,6.82,-174.32]],
  ['dukelskych-9-stit','Dukelských hrdinov 9 · štít',2009,[182.07,0.44,694.64],[192.44,-2.66,690.18]],
  ['dukelskych-30-strecha','Dukelských hrdinov 30 · strecha',2073,[235.5,0.1,755.76],[228.93,-2.48,766.45]],
  ['vansovej-1750','T. Vansovej 1750 · lodžie',927,[-1556.54,11.59,325.21],[-1538.75,10.59,298.15]],
  ['novomeskeho-1752','L. Novomeského 1752 · vchody',933,[-1614.26,4.45,197.96],[-1598.5,3.55,208.0]],
  ['bartoka-40','B. Bartóka 40 · štít',2570,[21.22,2.74,203.96],[9.6,1.94,201.8]],
  ['mlynska-2','Mlynská 2 · štíty',2799,[118.2,5.29,344.5],[116.8,3.09,362.6]],
  ['solarna-2802','Solárne panely a štít',2802,[123.25,18.32,421.54],[106.05,5.32,402.6]],
  ['nova-2','Nová 2 · pôvodné okná',2604,[425.98,1.05,511.65],[418.15,-0.28,526.1]],
  ['bottova-3-vikier','Bottova 3 · vikier',2812,[195.69,8.45,264.23],[188.25,4.95,250.2]],
  ['gymnazium-piliere','Gymnázium · piliere',2827,[-132.77,1.26,531.08],[-117.0,-0.59,543.5]],
  ['stanica-pasaz','Pri stanici · presklenie',2477,[434.81,7.18,-129.08],[429.9,6.31,-134.55]],
  ['kupelna-9-kridlo','Kúpeľná 9 · prístavba',2769,[155.59,5.38,529.4],[145.45,0.28,526.4]],
  ['zeleznicna-29','Železničná 29 · okná a brána',4936,[331.45,9.87,-219.14],[329.8,9.93,-231.8]],
  ['zeleznicna-31-balkon','Železničná 31 · balkón',4929,[342.03,12.35,-218.8],[343.95,11.5,-232.3]],
  ['bottova-2-strecha','Bottova 2 · strešné dvojokná',2141,[182.43,7.24,297.85],[192.6,4.36,289.9]],
  ['nova-4-kridlo','Nová 4 · krídlo',2653,[414.6,5.32,581.89],[410.5,-0.38,595.85]],
  ['srobarova-39','Šrobárova 39 · brány',2811,[51.09,0.18,143.56],[61.75,0.98,146.35]],
  ['policia-rampa','Polícia · rampa',2087,[-6.82,2.48,274.16],[-20.6,-0.04,265.15]],
  ['dobsinskeho-triedy','P. Dobšinského · triedy',1280,[-816.66,2.78,317.29],[-795.3,1.38,323.45]],
  ['druzstevna-8','Družstevná 8 · pivnice',3341,[525.75,5.16,-13.9],[515.95,5.4,-19.35]],
  ['nemocnica-trakt','Nemocnica · vysunutý trakt',2405,[221.73,12.16,-179.48],[234.75,11.02,-172.55]],
  ['fasada-2383','Presklenie · horný rad',2383,[-397.09,16.95,113.32],[-380.45,2.84,99.45]],
  ['reformovany-stity','Reformovaný kostol · štíty',2099,[-336.6,20.2,-43.1],[-355.2,16.5,-24.3]],
  ['janosikova-panely','Jánošíkova · reklamné plochy',2202,[-576.11,3.27,7.62],[-559.85,2.67,-1.4]],
  ['malohontska-panel','Malohontská · reklamná plocha',2381,[-254.93,5.69,157.03],[-269.65,5.26,145.85]],
  ['kupelna-brana','Kúpeľná · zelená brána',2757,[148.25,-1.09,446.49],[152.7,-0.31,449.2]],
  ['svobodu-1741','L. Svobodu 1741 · lodžie',929,[-1734.61,11.24,230.6],[-1710.55,10.52,211.75]],
  ['dobsinskeho-1095','P. Dobšinského 1095 · štít',2377,[-287.41,6.44,551.59],[-292.3,5.04,574.75]],
  ['stanica-obchody','Obchody pri stanici',3108,[434.75,9.16,-103.15],[442.05,8.46,-120.35]],
  ['skolska-30-trakt','Školská · spojovací trakt',2601,[387.4,2.04,493.94],[399.0,-0.56,481.35]],
  ['dukelskych-32','Dukelských hrdinov 32 · dvojgaráž',2874,[253.23,-0.54,769.34],[243.0,-3.34,782.0]],
  ['billa-rampa','Billa · zásobovanie',2078,[167.77,1.72,332.84],[147.35,0.83,326.4]],
  ['malohontska-16a','Malohontská 16A · zadný vstup',2396,[-493.73,2.11,64.87],[-480.05,0.91,50.15]],
  ['dukelskych-12','Dukelských hrdinov 12 · polvalba',2844,[132.03,2.74,669.15],[126.8,-1.69,659.6]],
  ['dom-osvety','Dom osvety · priečelie',4733,[86.7, 11.85, -359.87],[69.4, 10.25, -369.9]],
  ['bartoka-8','B. Bartóka 8 · bistro',2391,[-297.04, 0.75, 31.75],[-303.6, 1.35, 37.15]],
  ['nemocnica-strecha','Nemocnica · strešná nadstavba',2405,[242.37, 35.72, -153.12],[228.37, 25.72, -164.43]],
  ['mladeze-stresne-okna','Mládeže 27 · strešné okná',2670,[243.7,6.2,733.68],[234.77,0.3,727.81]],
  ['tomasovska-2','Tomašovská 2 · reštaurácia',561,[-873.66,-0.02,315.67],[-877.6,-1.42,305.8]],
  ['zupny-dom-okna','Župný dom · okenné osi',2408,[28.41,11.69,-185.18],[41.3,10.54,-173.55]],
  ['novomeskeho-247','L. Novomeského 247 · lodžie',854,[-1430.69,11.82,136.56],[-1458.6,10.82,116.5]],
  ['kirejevska-1173','Kirejevská 1173 · balkóny',856,[-1372.84,8.92,132.07],[-1365.05,8.92,119.6]],
  ['malohontska-29','Malohontská 29–31',2230,[-529.7,3.97,37.15],[-543.5,4.47,61.7]],
  ['druzstevna-3','Družstevná 3',3668,[542.77,8.24,-37.09],[551.25,6.34,-26.45]],
  ['skolska-8','Školská 8 · CFMOTO',2634,[318.48,0.37,383.72],[307.0,-0.53,397.75]],
  ['pekaren-2021','Pekáreň · súp. č. 2021',2618,[371.44,0.44,423.94],[359.25,-0.68,435.97]],
  ['sobotka-5116','Sobôtka · súp. č. 5116',6353,[-2394.02,18.91,-1051.61],[-2393.48,17.73,-1036.84]],
  ['gymnazium-svetliky','Gymnázium · svetlíky',2827,[-79.22,-0.59,492.87],[-71.13,-0.28,495.26]],
  ['dom-672','Členená strecha · objekt 672',672,[-839.5,12.31,115.79],[-822.51,2.13,119.18]],
  ['stit-1837','Sedlová strecha · objekt 1837',1837,[-1220.57,3.28,537.14],[-1207.43,1.74,543.43]],
  ['dostojevskeho-1','Dostojevského 1',4954,[137.18,18.35,-534.95],[120.67,11.86,-537.71]],
  ['cukrovarska-38','Cukrovarská 38',4272,[-491.16,3.48,-445.48],[-486.2,3.83,-436.12]],
  ['mladeze-vikier','Mládeže 27 · vikier',2670,[220.09,-1.5,711.86],[227.6,-1.83,720.2]],
  ['druzstevna-balkony','Družstevná 20–24',2483,[436.84,5.04,120.61],[419.2,5.03,109.15]],
  ['rybarska-1634','Rybárska 1634 · zadný vstup',916,[-1738.62,3.26,-100.57],[-1724.6,3.58,-109.3]],
  ['rybarska-1632','Rybárska 1632 · lodžie',922,[-1715.86,8.32,-0.47],[-1704.05,9.52,-19.85]],
  ['srobarova-11','Šrobárova 11 · štít školy',3111,[70.35,11.09,131.57],[45.26,10.49,123.91]],
  ['zeleznicna-37','Železničná 37',4933,[378.25,9.34,-219.02],[379.1,9.58,-233.45]],
  ['garaze-6092','Garáže · súp. č. 6092',3207,[-369.0,-2.52,765.34],[-366.75,-2.72,750.9]],
  ['cerencianska-20a','Čerenčianska 20A',5412,[-485.98,6.65,-657.09],[-477.15,6.4,-673.1]],
  ['prevadzka-404','Prevádzka · súp. č. 404',5120,[465.93,13.21,-529.44],[455.2,12.4,-510.65]],
  ['okruzna-50','Okružná 50 · severné krídlo',1736,[-1394.31,21.52,561.01],[-1408.75,12.62,576.45]],
  ['hurbanova-1a','Hurbanova 1A',5057,[299.03,11.54,-175.54],[307.35,8.99,-162.1]],
  ['mladeze-27','Mládeže 27 · balkón',2670,[222.48,-2.1,737.41],[227.95,-2.2,727.9]],
  ['knihkupectvo','Hlavné námestie 17 · kníhkupectvo',2190,[-353.45,2.8,-50.03],[-365.15,3.7,-43.4]],
  ['kvety','Hlavné námestie 16A · kvety',2020,[-347.25,2.42,-44.38],[-355.85,3.12,-35.35]],
  ['namestie-banka','Hlavné námestie 15 · banka',2167,[-328.46,1.99,-10.78],[-336.25,2.86,-2.95]],
  ['namestie-19','Hlavné námestie 19',2189,[-368.43,4.37,-72.83],[-378.45,5.14,-59.95]],
  ['namestie-16','Hlavné námestie 16',2188,[-356.74,4.27,-60.22],[-371.95,5.17,-52.05]],
  ['bartoka-jedalen','B. Bartóka 4 · jedáleň',2392,[-315.53,1.31,7.62],[-322.95,2.19,13.25]],
  ['bartoka-balkon','B. Bartóka 6 · balkón',2393,[-308.58,2.3,20.37],[-312.5,2.86,26.35]],
  ['skolska-30','Školská 30–32 · lodžie',2613,[457.16,2.88,541.25],[472.0,2.23,545.65]],
  ['skolska-26-lodzie','Školská 26–28',2597,[465.35,3.91,547.84],[455.4,2.91,536.4]],
  ['roznavska-balkony','Rožňavská 3 · balkóny',3326,[542.27,11.23,333.26],[565.75,10.93,341.85]],
  ['hatvaniho-13','I. Hatvaniho 13 · školské krídlo',4501,[-551.43,2.22,-170.69],[-562.6,2.19,-180.9]],
  ['mladeze-1','Mládeže 1',2602,[373.73,-1.51,498.99],[368.05,-1.11,506.42]],
  ['mlynska-3','Mlynská 3',2752,[113.76,-0.29,432.94],[124.1,0.66,436.95]],
  ['krajna-4','Krajná 4 · strecha',1560,[-960.71,2.85,754.15],[-962.8,1.35,767.35]],
  ['povstania-7','Povstania 7 · strecha',4739,[-136.94,21.32,-215.77],[-124.8,10.62,-203.5]],
  ['ceska-3457','Česká · zalomené arkiere',944,[-1234.51,4.16,265.67],[-1253.75,4.16,256.8]],
  ['trzna-1','Tržná 1 · vstup',2623,[272.8,0.91,407.85],[282.5,-.65,411.0]],
  ['skolska-3','Školská 3 · schody',2985,[235.66,0.89,296.02],[230.0,.07,305.5]],
  ['telocvicna-4466','Telocvičňa · prístavba',1797,[-1528.64,4.45,275.38],[-1519.95,2.05,257.45]],
  ['zeleznicna-9','Železničná 9',4927,[169.2,14.23,-206.16],[176,11.35,-227.35]],
  ['zeleznicna-23','Železničná 23 · panely',4926,[199.85,45.10,-273.34],[222.04,18.3,-250.3]],
  ['mladeze-14','Mládeže 14',2638,[302.94,-1.4,578.84],[293.3,-1.4,575.5]],
  ['nova-7','Nová 7',2702,[414.77,-2.07,618.7],[423.85,-2.17,623.0]],
  ['dukel-18','Dukelských hrdinov 18',2851,[171.49,-2.84,682.48],[164.5,-2.54,689.7]],
  ['trzna-10','Tržná 10',2754,[207.04,-1.39,522.93],[200.8,-1.59,520.55]],
  ['cukrovarska-2461','Cukrovarská · štít',4189,[-716.65,0.92,-285.33],[-725.3,0.72,-292.2]],
  ['stanica-nastupistia','Autobusová stanica · nástupištia',3115,[484.72,11.67,-81.8],[490.25,7.27,-99.95]],
  ['markusa-7','A. Markuša 7',5112,[-176.96,18.77,-960.93],[-177.25,19.22,-949.75]],
  ['markusa-9','A. Markuša 9',5116,[-197.41,20.7,-966.59],[-197.2,19.3,-953.25]],
  ['markusa-22','A. Markuša 22',5300,[-266.26,20.97,-972.19],[-264.9,21.87,-983.15]],
  ['dukelskych-16','Dukelských hrdinov 16',2841,[140.69,-3.17,670.51],[144.9,-2.57,677.15]],
  ['nova-26','Nová 26',2660,[312.13,-0.45,765.51],[315.0,-2.5,756.75]],
  ['bottova-9','Bottova 9',2819,[237.22,1.74,203.59],[223.45,2.94,198.85]],
  ['skultetyho-lodzie','Škultétyho · lodžie',4529,[-482.29,3.4,-170.1],[-472.4,4.6,-184.5]],
  ['zeleznicna-1','Železničná 1',4922,[123.84,18.79,-256.05],[101.25,13.39,-243.95]],
  ['okruzna-118','Okružná 118',1,[-876.96,11.34,1085.55],[-897.5,11.34,1098.0]],
  ['druzstevny','Súp. č. 1851',2352,[-140.78,-1.26,483.78],[-134.95,-1.32,468.35]],
  ['mikszatha-47','K. Mikszátha 47',4322,[-325.31,10.56,-476.87],[-329.3,8.96,-466.85]],
  ['bottova-2','Bottova 2',2141,[184.2,0.64,296.42],[192.6,0.34,289.9]],
  ['kupelna-14','Kúpeľná 14',2160,[130.78,-2.74,540.5],[121.9,-3.08,538.0]],
  ['nova-4','Nová 4',2653,[420.2,-2.88,606.37],[412.2,-3.18,602.8]],
  ['kupelna-2','Kúpeľná 2',2757,[174.2,-1.54,461.29],[166.25,-1.74,459.1]],
  ['dukelskych-3','Dukelských hrdinov 3',2770,[87.46,5.15,567.07],[89.32,-0.53,561.12]],
  ['hatvaniho-vstup','I. Hatvaniho · vchody',2201,[-487.31,1.05,-180.85],[-495.8,2.35,-168.55]],
  ['malohontska-2','Malohontská · lodžie',2381,[-295.31,1.49,149.56],[-286.9,3.19,135.95]],
  ['podjazd','Prejazd do dvora',2774,[257.98,-1.76,441.64],[247.01,-0.85,436.68]],
  ['mikszi-62','K. Mikszátha 62',5138,[-63.13,22.53,-888.24],[-64.59,19.63,-870.56]],
  ['vrata-4061','Dielňa · súp. č. 4061',5070,[376.73,8.58,-313.23],[385.1,8.98,-324.85]],
  ['jesenskeho-1','Jesenského 1',4736,[27.11,18.3,-296.28],[12.55,13.3,-306.5]],
  ['mladeze-19','Mládeže 19',2675,[265.15,-3.85,643.33],[272.55,-3.75,649.05]],
  ['kupelna-1','Kúpeľná 1',2758,[167.17,-0.38,460.72],[174.45,-0.98,463.25]],
  ['trzna-3','Tržná 3',2734,[258.05,-0.22,439.41],[269.2,0.08,440.35]],
  ['dukelskych-8','Dukelských hrdinov 8',2843,[118.78,-1.72,615.45],[111.7,-2.72,624.0]],
  ['mlynska-1b','Mlynská 1B',3129,[145.6,-0.04,370.67],[157.35,-0.24,375.1]],
  ['nova-29','Nová 29',2042,[333.24,-3.34,755.24],[341.65,-3.04,761.6]],
  ['kupelna-stit','Kúpeľná · štít',3075,[138.94,-0.52,525.0],[130.65,-0.82,522.1]],
  ['trhove-4','Trhové námestie 4',2825,[77.48,1.68,222.97],[88.25,1.08,213.15]],
  ['skolska-1','Školská 1',2990,[196.96,1.42,310.41],[208.55,0.82,301.5]],
  ['mlynska-stit','Mlynská · štít',2136,[104.36,-0.31,445.78],[114.95,-0.16,453.5]],
  ['skolska-7','Školská 7 · balkóny',2527,[361.87,6.6,416.01],[369.75,5.6,393.2]],
  ['hostinskeho-6','P. Hostinského · vstupy',2321,[-174.38,2.9,372.89],[-154.0,3.15,357.9]],
  ['janosikova-4','Jánošíkova · schody',2203,[-514.36,2.62,-88.41],[-494.05,3.62,-72.65]],
  ['roznavska-3','Rožňavská · bytovky',3328,[524.4,10.17,389.15],[578.55,8.17,396.05]],
  ['skola-2910','Škola · oblúky',2910,[292.88,6.35,73.8],[286.6,4.95,89.05]],
  ['sobotka-dielna','Sobôtka · dielňa',6346,[-2186.2,9.64,-763.72],[-2202.07,8.84,-747.35]],
  ['nemocnica-okna','Nemocnica · okná',2405,[261.04,12.72,-138.04],[236.15,12.52,-158.15]],
  ['bartoka-22','B. Bartóka 22',2564,[-145.12,0.68,176.46],[-145.60,3.08,190.45]],
  ['markusa-11','A. Markuša 11',5103,[-213.59,18.40,-968.49],[-216.27,18.4,-956.79]],
  ['mikszatha-3','K. Mikszátha 3',4567,[-496.75,1.21,-282.46],[-506.30,3.01,-295.30]],
  ['garaze-zapad','Západ · rady garáží',6199,[-1906,24,-137],[-1918.6,3,-147.4]],
  ['trhova-brana','Trhové námestie · brána',2813,[57.53,3.5,210.17],[70.55,2.1,200.05]],
  ['druzstevna-20','Družstevná · krídla',2483,[456.43,21.74,114.34],[419.2,7.74,109.15]],
  ['skolska-26','Školská 26 a 28',2597,[415.5,2.31,522.83],[445.05,3.01,529.8]],
  ['dve-schodiska','Dve vonkajšie schodiská',3050,[-329.48,-0.9,804.24],[-312.2,0.35,821.4]],
  ['plavaren','Plaváreň · zasklenie',908,[-1227.43,2.35,-26.44],[-1241.65,2.35,-29.3]],
  ['hotel-celo','Hotel · priečelie',5579,[715.34,12.03,-295.78],[722.75,12.03,-282.4]],
  ['okruzna-61','Okružná · podesta',6,[-857.33,8.2,1085.8],[-851.9,8.52,1093.12]],
  ['dielne-1864','Prevádzka č. 1864',3852,[666.32,0.19,844.43],[642.45,-0.56,832.75]],
  ['biele-brany','Západ · biele brány',1920,[-1507.53,-0.44,453.95],[-1506.3,-0.9,446.55]],
  ['modre-haly','Západ · modré strechy',3943,[-1647.94,18.84,-329.92],[-1663.0,5.84,-353.35]],
  ['cukrovarska-43','Cukrovarská 43',4048,[-622.27,2.42,-331.64],[-629.45,1.92,-346.25]],
  ['dom-2016','Dom č. 2016',4858,[-62.34,4.69,-245.04],[-70.05,4.19,-238.6]],
  ['fabryho-1','J. Fábryho · dvojštít',3078,[-7.6,18,-174.3],[14,6,-148]],
  ['gorkeho-7','Gorkého · nárožie',4752,[63,11.4,-395],[46,10,-410]],
  ['dve-podlazia','Priečelie · dve podlažia',4738,[77.18,12.5,-339.34],[58.05,11.2,-350.2]],
  ['zeleznicna-39','Železničná 39',4928,[397.2,11,-218.5],[396.8,9.3,-233.95]],
  ['kraskova-2','Kraskova 2',4911,[129,10.2,-300],[143,9.4,-289]],
  ['vyvody','Strešné vývody',4051,[-971,14,-210],[-938,2,-193]],
  ['prevadzka-942','Západ · spojovacie krídla',942,[-1096,45,279],[-1182,3,226]],
  ['stupne-haly','Stupňovité haly',4086,[-1223,53,-557],[-1148,17,-519]],
  ['mikszatha-51','K. Mikszátha 51 až 55',4605,[-306,22,-466],[-339,10,-493]],
  ['sobotka-4','Sobôtka · dom č. 4',6385,[-2345,25,-985],[-2364,16,-992]],
  ['evanjelicky','Evanjelický kostol',4049,[-602,19,-311],[-662,17,-353]],
  ['teatrium','Teátrium',2351,[-75,2,435],[-102,-.9,422]],
  ['zaboj','Záboj',3213,[-91,12,464],[-62,4,445]],
  ['mimesis-strechy','Mimesis · Školská',3868,[785,13,651],[819,0,685]],
  ['skolska-stk','STK · Školská',3897,[844,7,952],[877,-1,926]],
  ['pristresok','Prístrešok na stĺpoch',3849,[819.47,1.3,915.17],[798.47,-2,915.17]],
  ['predajna-1','P. Hostinského 1',3208,[-23,1.3,338],[3,-1,338]],
  ['hostinskeho-32','P. Hostinského 32 až 36',2378,[-342,6,794],[-324,5,764]],
  ['hurbanova-15','Hurbanova 15',2472,[344.19,7,-91.58],[357.5,6.3,-109.1]],
  ['nemocnica-kridlo','Nemocnica · krídlo',5362,[189.09,11.3,-171.24],[200.95,10.8,-162.05]],
  ['nemocnica-kridla','Nemocnica · krídla',2404,[153,48,-71],[129,11,-104]],
  ['hostinskeho-40','P. Hostinského 40',3037,[-599.47,1.2,881.19],[-578.1,-1.7,886.4]],
  ['dob-42','Dobšinského 40 a 42',2377,[-255.35,3.04,597.24],[-286.26,6.04,588.9]],
  ['cukrovarska-schody','Cukrovarská · schody',4045,[-744.73,3.64,-252.16],[-727.65,3.64,-238.95]],
  ['presklenie','Presklené prízemie',2383,[-394.97,2.35,114.77],[-384.27,1.35,95.01]],
  ['gorkeho-rady','Gorkého · bytovka',4885,[329.53,11.58,-313.58],[311.45,12.58,-317.2]],
  ['bottova-3','Bottova 3',2812,[200.1,2.8,259.52],[188.25,2.65,250.2]],
  ['hala-2830','Hala pri trati',6535,[-1870,17,-629],[-1839,3,-592]],
  ['zimny-stadion','Zimný štadión',1223,[-1385,38,-110],[-1453,3,-60]],
  ['sporitelna','Slovenská sporiteľňa',3055,[-442,15,-82],[-435,6,-109]],
  ['pavilon','Sklenený pavilón',2168,[-295,16,-56],[-322,1.6,-43]],
  ['orol-strecha','Čierny orol · strecha',6057,[-395,37,-31],[-422,11,-65]],
  ['sobotka-4851','Sobôtka 4851',6364,[-2488.97,23.62,-1364.52],[-2454.81,10.62,-1371.08]],
  ['sobotka-100','Sobôtka 100',6437,[-2395.13,28.98,-1352.05],[-2360.85,9.98,-1332.18]],
  ['hatvaniho-64','Hatvaniho 64',5348,[-525.8,4.6,-207.83],[-512.3,5.6,-221.7]],
  ['srobarova-748','Šrobárova 748',2811,[50.95,6.35,140.74],[61.75,3.2,146.35]],
  ['rozvodna','Rozvodňa',4043,[-1709.48,3.3,-183.18],[-1697,1.36,-196.2]],
  ['salvova-1','Salvova 1',4518,[-284,32,-170],[-314.95,9,-198.43]],
  ['janosikova-4-zhora','Jánošíkova 4 · zhora',2203,[-446,49,-123],[-486.34,11.38,-69]],
  ['svetliky','Tri svetlíky',4107,[-942,51,-472],[-900,8,-438]],
  ['vikiere','Deviatka vikierov',3147,[-205,27,-95],[-188.93,6.6,-77.82]],
  ['sila','Silá a priľahlé haly',4137,[-1193,48,-930],[-1248.1,19,-986.1]],
  ['stoziar','Telekomunikačný stožiar',3509,[794,30,121],[739.8,22,94.6]],
  ['gorkeho-307','Gorkého 307',4711,[144.85,16.55,-363.64],[120.88,10.55,-354.78]],
  ['roznava-850','Rožňavská 850',3324,[559.22,41.9,239.3],[563.28,22.9,274.45]],
  ['zapad-247','L. Novomeského 247',854,[-1470.62,49.82,41.2],[-1461.73,20.82,109.65]],
  ['posta','Pošta na Jánošíkovej',2198,[-414.5,53,60],[-435.5,6,-.68]],
  ['lodzia','Zapustená lodžia',2147,[85.8,-1.7,477.2],[98,.02,484.05]],
  ['roznava-skola','Rožňavská 854',2596,[582,41,169],[534,2,199]],
  ['cerpacka','Čerpacia stanica',3901,[1018,-1.81,1005],[1006,-2,986]],
  ['tompu-strecha','Námestie M. Tompu · strecha',4709,[17,57,-211],[58,14,-261]],
  ['zupny-dom','Župný dom',2408,[18.4,29,-242.3],[44.3,12.8,-183.6]],
  ['tompu-609','Námestie M. Tompu 609/1',4709,[40,8.3,-230.3],[47.4,8.6,-251]],
  ['rimava-vchod','Sídlisko Rimava · vchody',2350,[-324.59,2.50,332.03],[-311.24,1.60,326.57]],
  ['malohontska-vchod','Malohontská · vstupy',2230,[-524.32,-.67,60.63],[-537.8,-1.57,65.76]],
  ['dobsinskeho','Pavilóny na P. Dobšinského',1280,[-665,75,268],[-715,1,359]],
  ['rampa','Zásobovanie · kryté státia',934,[-1681.31,1.32,110.53],[-1674.65,.91,103.6]],
  ['lidl','Predajňa Lidl',4057,[-858,-.34,-241],[-845.85,.65,-260.25]],
  ['zeleznicna-31','Železničná 31',4929,[342.04,8.52,-217.8],[343.95,10.21,-232.3]],
  ['muzeum','Gemersko-malohontské múzeum',2046,[-13.56,10,-199.93],[-36.5,7,-174.08]],
  ['tomasovska','Tomašovská · veža',1874,[-1147,5.25,571],[-1124.47,3.8,578.65]],
  ['obchodny-dom','Obchodný dom · presklené priečelie',2132,[-267,8.6,79],[-267,5.8,52]],
  ['markusa','A. Markuša · dvojpodlažné domy',5300,[-268,22,-969],[-264.7,22.2,-983.04]],
  ['markusa-25','A. Markuša 550/25',5098,[-320.48,19.35,-989.88],[-323.09,18.75,-977.15]],
  ['bartoka','B. Bartóka 8/20',2128,[-262,20,145],[-253,6.6,119]],
  ['namestie-15','Hlavné námestie 15',2167,[-364,3.8,-1],[-353,2.7,6]],
  ['sobotka-117','Sobôtka · súpisné číslo 117',6089,[-2107.90,6.1,-669.33],[-2120.65,5.55,-666.82]],
  ['breh','Rimava · štrková lavica',null,[-716,10,250],[-733,-2.5,267]],
  ['sedliacka','Sedliacka 21',1132,[-1205,7,353],[-1221,0,340]],
  ['zeleznicna','Železničná 8A',4321,[443,19,-201],[420,10,-211]],
  ['haly','Výrobná hala · južná fasáda',5778,[612,10,634],[635,1,611]],
  ['dielne','Dielne · zásobovanie',4097,[-851,13,-826],[-829,7,-839]],
  ['tomasikova','Tomášikova 396/1',4542,[-446,5,-143],[-447,4,-164]],
  ['zapad-garaze','Západ · garážové brány',6075,[-1918,8.5,-167.6],[-1927.38,3.55,-170.41]],
  ['sobotka-6','Sobôtka · tri krytiny',6064,[-2334,46,-909],[-2366,17,-926]],
  ['stavbarov','Stavbárov · vikiere',4313,[-373,21,-719],[-411,13,-737]],
  ['cerencianska','Čerenčianska 221/24',4352,[-613,13,-695],[-577,10,-727]],
  ['hatvaniho','Hatvaniho 2',2182,[-436.074, 1.14, -130.198],[-419.168, 4.65, -123.702]],
  ['roh','Hekschov roh',2182,[-398.88,4.55,-86.85],[-399.2,8.9,-110]],
  ['orol','Čierny orol',6057,[-373,4.7,-103],[-398,5.68,-81]],
  ['rad','Domy pri fare',3124,[-360.3,3.85,-125.15],[-391.19,6.85,-116.27]],
  ['kniznica','Knižnica',2169,[-270,2.95,-73],[-265,5.68,-47]],
  ['tatra','Tatra · Hlavné námestie',2178,[-294,43,-94],[-237,11,-99]],
  ['svatoplukova','Svätoplukova 9',4516,[-252,22,-202],[-273,8.5,-187]],
  ['daxner','Daxnerovo námestie 16',2228,[-186,16,-80],[-160,5.5,-68]],
  ['radnica','Radnica',1999,[-319,3.6,-120],[-296,5.6,-138]],
  ['dom', 'Rohový dom',2972,[265.6,1.1,349.6],[257.7,1.4,331.1]],
  ['garaze','Garáže',640,[-801.68,0.02,79.99],[-793.04,-1.05,70.49]],
  ['sidlisko','Sídlisko',602,[-786.16,8.4,-26.04],[-754.62,5.6,-22.56]],
  ['veziaky','Vežiaky',2310,[-496.66,11.45,315.88],[-501.21,9.79,284.49]],
  ['roznavska','Rožňavská',3334,[655.7,4.48,358.44],[633.1,4.05,342.5]],
  ['malohontska','Malohontská',2199,[-533,8.84,-50.5],[-586,15.1,-43]],
  ['novomeskeho','L. Novomeského',933,[-1644.6,4.22,222.96],[-1619.2,9.55,229.15]],
  ['usiaka','Por. Ušiaka',928,[-1675.9,5.51,187.42],[-1663.8,10.06,153.95]],
  ['bodona','J. Bodona',921,[-1770.42,3.6,10.88],[-1739.3,9.91,40.55]],
  ['kridla','Obnovený blok pri J. Bodona',5783,[-1795,33,-75],[-1882,12,-99]],
  ['kollara','S. Kollára',857,[-1352,13,160],[-1391,8.5,154]],
  ['amfiteater','Amfiteáter',4003,[-1531,7.85,-298],[-1506,2.1,-327]],
  ['zahrada','Mestská záhrada',4042,[-1153,19,-220],[-1186,3,-181]],
  ['sportova','Športová',2059,[-649,6,104],[-628,.67,120]],
  ['gymnazium','Gymnázium Ivana Kraska',2827,[-143,52,453],[-62,6,539]],
  ['telocvicna','Športová · školský dvor',610,[-670,1.12,80],[-695,3,103]],
  ['kultura','Dom kultúry a Daxnerovo námestie',2166,[-144,4,170.03],[-113,6.4,116]],
  ['povstania','Povstania pri Tatre',2178,[-233.5,3.92,-78.6],[-206.4,5.6,-102.68]],
  ['uciliste','Učilište služieb',610,[-807,48,192],[-734,6,128]],
  ['skola','Základná škola na Západe',909,[-1628,58,98],[-1554,6,42]],
  ['tompa','Škola Mihálya Tompu',1795,[-1589,48,253],[-1522,5,205]],
  ['garaze-svobodu','Garáže pri L. Svobodu',6098,[-1931,21,-173],[-1961.03,4.14,-139.84]],
  ['duzavska','Dúžavská cesta',36,[-1405,57,2103],[-1497,27.5,2011]],
  ['sobotka','Sobôtka · obytná štvrť',6370,[-2568,72,-693],[-2498,22,-616]],
  ['kastiel','Sobôtka · kaštieľ',6139,[-2568,52,-951],[-2511,25,-921]],
  ['cukrovarska','Sobôtka · Cukrovarská',6082,[-2056,63,-742],[-2140,5,-715]],
  ['depo','Sobôtka · depo DPD',6082,[-2107,10.2,-700],[-2128,7.74,-721]],
  ['sobotka-okna','Sobôtka · pásové okná',6219,[-2065,7.1,-680],[-2086,5.76,-685]],
  ['sobotka-stit','Sobôtka · štít pri ceste',6258,[-2423,6.4,-1339],[-2426,7.01,-1320]],
  ['sobotka-hala','Sobôtka · západný areál',6534,[-2760,60,-1045],[-2704,24,-1078]],
  ['restauracia','Reštaurácia pri L. Svobodu',5942,[-1817.48,3.8,-116.52],[-1827.72,2,-105.56]],
  ['potraviny','Potraviny na Rybárskej',917,[-1788.9,2.3,-137.4],[-1770.4,1.64,-139.0]],
  ['rybarska','Rybárska',922,[-1770,24,-28],[-1712,9,-42]],
  ['rimava','Sídlisko Rimava',2350,[-376,39,332],[-272,12,353]],
  ['rieka','Veže pri Rimave',2314,[-355,23,416],[-277,12,408]],
  ['veza','Malohontská • veže',2319,[-395,26,239],[-308,16,211]],
  ['obchody','Francisciho',2000,[-48,3.8,46],[-73,3.6,30]],
  ['skultetyho-podjazd','Škultétyho',4529,[-497.3,.03,-194.92],[-488.7,.45,-203]],
  ['centrum','Námestie',2165,[-306,14,-27],[-322,18,-104.5]],
  ['kostol','Reformovaný kostol',2099,[-295,16,-24],[-361,23,-15]],
  ['teatrium-bok','Teátrium · zboku',2351,[-77,1.3,423.3],[-102.23,-1.7,422.05]]
];
const hours=[['den','Deň'],['podvecer','Podvečer'],['vecer','Večer']];
export function cityViews(scene,camera,renderer,env,mats,dem,params,weather,host){
  const canvas=renderer.domElement;
  const nav=document.createElement('nav');
  nav.id='city-views';
  nav.setAttribute('aria-label','Prehliadka Rimavskej Soboty');
  nav.innerHTML='<a href="/">← Hra</a><select aria-label="Miesto"></select><button title="Zmeniť čas"></button><a id="open-model">Budova</a>';
  const list=nav.querySelector('select'), button=nav.querySelector('button');
  for(const [key,name] of places) list.add(new Option(name,key));
  const controls=new OrbitControls(camera,canvas);
  controls.enablePan=false;
  controls.minDistance=2;
  controls.maxDistance=140;
  let time=hours.findIndex(h=>h[0]===params.get('cas'));
  if(time<0) time=0;
  host.id='view-weather';
  // The tour camera often stays still. Reuse its resolved colour image
  // and preserved depth instead of redrawing the city for every raindrop.
  const particles=new THREE.Scene();
  const effects=streetWeather(particles,camera,mats);
  const buffer=new THREE.Vector2();
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:{image:{value:null}},depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform sampler2D image;varying vec2 v;void main(){gl_FragColor=texture2D(image,v);}'
  }));
  quad.frustumCulled=false;
  const copy=new THREE.Scene();
  copy.add(quad);
  let frame=null,request=0,wet=false,last=0,dirty=true;
  const schedule=()=>{
    if(!request)request=requestAnimationFrame(draw);
  };
  function draw(now){
    request=0;
    if(dirty){
      env.updateAnchor(controls.target,0);
      renderer.render(scene,camera);
      dirty=false;
      if(wet){
        renderer.getDrawingBufferSize(buffer);
        if(!frame || buffer.x!==frame.image.width || buffer.y!==frame.image.height){
          frame?.dispose();
          frame=new THREE.FramebufferTexture(buffer.x,buffer.y);
          quad.material.uniforms.image.value=frame;
        }
        renderer.copyFramebufferToTexture(frame);
      }else if(frame){
        frame.dispose();
        frame=quad.material.uniforms.image.value=null;
      }
    }else if(wet){
      renderer.autoClear=false;
      renderer.render(copy,camera);
      renderer.autoClear=true;
    }
    if(wet){
      effects.update(Math.min(.08,(now-last)/1000));
      last=now;
      renderer.autoClear=false;
      renderer.render(particles,camera);
      renderer.autoClear=true;
      schedule();
    }
  }
  const repaint=()=>{dirty=true;schedule();};
  const boards=createTourBoards({scene,dem,repaint});
  canvas.addEventListener('webglcontextrestored',repaint);
  function lighting(state=null){
    wet=!!(state?.rain || state?.snow);
    effects.set(state);
    const mood=state?env.applyWeather(weatherLight(state)):env.applyMood(time);
    setApartmentTime(mood);
    boards.setNight(mood.isNight);
    mats.streetLampBulb.emissiveIntensity=mood.isNight?3.2:.35;
    button.textContent=state?'Ručný čas':hours[time][1];
    button.title=state?'Vypnúť počasie podľa reality':'Zmeniť čas';
    updateAddress();
    repaint();
  }
  function updateAddress(){
    history.replaceState(null,'','?pohlad='+list.value+'&cas='+hours[time][0]);
  }
  function move(){
    const [,name,id,from,to]=places.find(p=>p[0]===list.value);
    controls.target.fromArray(to);
    camera.position.fromArray(from);
    controls.update();
    document.title=name+' · Rimavská Sobota';
    const model=nav.querySelector('#open-model');
    model.hidden=id==null;
    if(id==null)model.removeAttribute('href');
    else model.href='/?budovy='+id;
    updateAddress();
    repaint();
  }
  const resize=()=>{
    renderer.setSize(innerWidth,innerHeight);
    camera.aspect=innerWidth/innerHeight;
    camera.fov=THREE.MathUtils.clamp(54/Math.min(1,camera.aspect),54,83);
    camera.updateProjectionMatrix();
    repaint();
  };
  controls.addEventListener('change',()=>{
    const p=camera.position;
    p.y=Math.max(p.y,dem.surfaceAt(p.x,p.z)+.68);
    repaint();
  });
  button.onclick=()=>{if(weather.isOn())return weather.disable();time=(time+1)%hours.length;lighting();};
  list.onchange=move;
  addEventListener('resize',resize);
  THREE.DefaultLoadingManager.onLoad=repaint;
  document.body.replaceChildren(canvas,nav,host);
  list.value=places.find(p=>p[0]===params.get('pohlad'))?.[0]||'dom';
  move();
  const setCam=(x,y,z,tx,ty,tz)=>{
    if(camera.far<6400){camera.far=6400;camera.updateProjectionMatrix();}
    camera.position.set(x,y,z);
    const dome=scene.getObjectByName('SkyDome');
    if(dome)dome.position.set(x,0,z);
    controls.target.set(tx,ty,tz);
    controls.update();
    repaint();
  };
  window.__setCam=setCam;
  window.__snap=(x,y,z,tx,ty,tz)=>{
    setCam(x,y,z,tx,ty,tz);
    renderer.render(scene,camera);
    return canvas.toDataURL('image/png');
  };
  const camArg=params.get('cam');
  if(camArg){
    const c=camArg.split(',').map(Number);
    if(c.length===6&&c.every(Number.isFinite))setCam(...c);
  }
  resize();
  lighting();
  return lighting;
}
