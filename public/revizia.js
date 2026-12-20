const el = id => document.getElementById(id);
const make = (tag, text) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  return node;
};
const format = new Intl.NumberFormat('sk-SK', {maximumFractionDigits: 2});
const n = num => format.format(num);
const unit = (value, suffix) => value == null ? '—' : n(value) + ' ' + suffix;
const clean = str => str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const terms = str => clean(str).replace(/[.,/·\s]+/g,' ').trim();
const labels = {all:'Všetky', review:'Preveriť', missing:'Bez modelu', ok:'Bez nálezu'};
const openSites102={
  2798:['Mlynská · sklad č. 2426','Spevnená cesta','Prístrešok na štyroch podperách'],
  2797:['Mlynská · trávnik','Tráva a obrubník','Tri pagaštany a šmykľavka'],
  54:['Plocha pri č. 3092','Betón','Odkrytá doska'],
  525:['Školská 38 · trávnik','Tráva','Bez zvislých stien'],
  585:['Záhrada pri parkovisku','Tráva a zemina','Zelený pás'],
  2828:['Mlynská · voľný pozemok','Nespevnený povrch','Prejazd cez pôvodný obrys'],
  2829:['Mlynská · oplotenie','Nespevnený povrch','Uličný múrik'],
  3042:['Trávnatý dvor','Tráva','Oplotenie v tvare L'],
  5703:['Plocha pri priecestí','Tráva','Bez zvislých stien'],
  1041:['Dvor so záhradou','Zemina, tráva a spevnený vjazd','Priečny múrik'],
  3263:['Ostrov na parkovisku','Betónové panely a tráva','Nízky obrubník'],
  3979:['Spevnená plocha pri hale','Betón a asfalt','Nadzemné vedenie a tri podpery'],
};
const categories = {
  openSite:'Otvorená plocha',
  openCourt:'Parkovisko pri Kúpeľnej',
  school:'Školská budova',garage:'Garáž', house:'Rodinný dom', commercial:'Prevádzka', industrial:'Priemyselná budova',
  cinziak:'Bytový dom', historic:'Historická budova', hall:'Hala', tower:'Veža', canopy:'Prístrešok',
  retail:'Obchod', modern_office:'Administratívna budova', civic:'Verejná budova', landmark:'Dominanta',
  ancillary:'Vedľajšia stavba', apartments:'Bytový dom', office:'Kancelárie', hospital:'Nemocnica'
};
const colors = {};
for (const status of Object.keys(labels)) {
  colors[status] = getComputedStyle(document.documentElement).getPropertyValue('--' + (status === 'all' ? 'ink' : status));
}
const byID = new Map(), rows = new Map(), perPage = 30;
const measuredRoof = b => Number.isFinite(b.roof?.medianCm);
const roofError = b => measuredRoof(b) && b.roof.medianCm > 100;
const sort = {
  flags: (a,b) => b.flags.length - a.flags.length || Number(b.status==='review')-Number(a.status==='review') || Number(!!b.name)-Number(!!a.name),
  id: (a,b) => a.id-b.id,
  area: (a,b) => b.area-a.area,
  height: (a,b) => (b.top ?? -1) - (a.top ?? -1),
  roof: (a,b) => (b.roof?.medianCm ?? -1) - (a.roof?.medianCm ?? -1),
  points: (a,b) => (b.count ?? -1) - (a.count ?? -1),
  name: (a,b) => Number(!!b.name)-Number(!!a.name) || (a.name || a.title).localeCompare(b.name || b.title, 'sk')
};
// A first pass for prioritising inspections. Photo availability and
// automatic geometry flags are separate from visual approval of a model.
const needsReview = b => !b.photoWalls || b.status !== 'ok';
// Per-building mesh and material comparison with release 42.4 (e47c17d).
const geometry45 = new Set([
  6,14,18,68,481,489,823,834,836,839,853,855,908,909,926,927,929,933,939,944,989,1042,1045,1049,
  1050,1052,1067,1081,1094,1102,1114,1118,1119,1123,1128,1131,1154,1167,1169,1171,1173,1174,1178,1181,1184,1185,1200,1204,
  1224,1227,1228,1280,1281,1282,1342,1354,1371,1379,1385,1387,1391,1402,1409,1411,1431,1432,1447,1450,1453,1455,1456,1464,
  1470,1475,1476,1481,1482,1483,1485,1499,1503,1504,1507,1511,1530,1537,1538,1546,1551,1555,1569,1572,1574,1576,1582,1592,
  1608,1618,1619,1628,1638,1641,1645,1653,1668,1678,1687,1688,1689,1692,1695,1718,1725,1726,1736,1748,1761,1762,1795,1812,
  1813,1814,1820,1823,1828,1853,1854,1873,1874,1878,1907,1909,1930,1931,1932,1948,1950,1951,2015,2020,2042,2049,2053,2056,
  2094,2128,2132,2152,2156,2167,2185,2198,2201,2202,2203,2205,2206,2207,2208,2209,2210,2211,2212,2213,2214,2215,2216,2229,
  2230,2231,2233,2321,2377,2379,2381,2383,2384,2385,2390,2396,2414,2415,2471,2481,2483,2484,2485,2486,2487,2488,2526,2528,
  2529,2542,2587,2596,2597,2598,2602,2603,2607,2613,2616,2623,2629,2640,2649,2658,2662,2663,2668,2676,2688,2690,2696,2701,
  2702,2705,2706,2710,2714,2729,2730,2734,2747,2755,2758,2760,2762,2764,2772,2774,2792,2793,2796,2802,2803,2827,2838,2841,
  2850,2866,2870,2876,2879,2884,2906,2907,2909,2910,2914,2918,2920,2929,2978,2985,2990,2995,3003,3012,3017,3018,3034,3044,
  3046,3095,3099,3101,3102,3111,3112,3117,3126,3128,3142,3220,3301,3322,3341,3665,3668,3673,3682,3685,3706,3714,3912,3920,
  3983,4045,4066,4093,4113,4178,4182,4277,4285,4292,4300,4309,4311,4315,4319,4321,4331,4338,4341,4347,4350,4357,4365,4367,
  4375,4379,4386,4401,4404,4419,4430,4439,4453,4455,4459,4463,4464,4471,4484,4501,4503,4504,4505,4506,4529,4540,4572,4609,
  4613,4617,4623,4627,4628,4629,4630,4631,4633,4636,4645,4648,4649,4656,4659,4673,4710,4711,4731,4749,4753,4756,4758,4759,
  4760,4771,4776,4787,4795,4798,4799,4801,4833,4837,4840,4844,4849,4876,4885,4890,4911,4918,4920,4926,4928,4934,4943,4966,
  4968,4976,4981,4983,5001,5008,5012,5016,5018,5022,5027,5028,5030,5033,5036,5037,5038,5040,5054,5065,5068,5074,5075,5076,
  5078,5079,5080,5081,5082,5083,5085,5086,5087,5088,5089,5093,5094,5096,5097,5098,5099,5101,5104,5105,5106,5107,5111,5114,
  5116,5135,5275,5300,5311,5315,5336,5348,5358,5404,5426,5568,5659,5778,5977,6089,
]);
const material45 = new Set([
  560,808,811,814,817,911,948,962,979,993,1012,1033,1036,1063,1100,1149,1294,1297,1301,1308,1338,1369,1414,1444,
  1518,1539,1549,1581,1607,1632,1634,1640,1659,1669,1711,1774,1804,1822,1826,1831,1832,1855,1913,1914,1915,1916,1917,1918,
  1919,1920,1921,1922,1923,1924,1927,1928,1938,1939,1965,1969,1995,1996,2001,2004,2009,2011,2012,2018,2047,2054,2055,2061,
  2074,2079,2081,2086,2092,2093,2102,2110,2111,2113,2116,2121,2123,2124,2127,2131,2134,2136,2137,2139,2147,2160,2224,2520,
  2539,2571,2573,2578,2579,2581,2582,2584,2586,2588,2589,2590,2591,2615,2618,2620,2622,2624,2625,2626,2627,2628,2630,2631,
  2632,2633,2635,2636,2637,2647,2650,2652,2657,2659,2661,2671,2675,2687,2689,2713,2718,2752,2753,2756,2765,2766,2767,2790,
  2806,2810,2814,2829,2837,2857,2913,2948,2951,2952,2962,2965,2967,2968,2981,2982,2983,2986,2987,2992,2996,3004,3014,3030,
  3077,3084,3087,3089,3093,3098,3100,3162,3168,3170,3175,3187,3188,3192,3217,3223,3225,3227,3228,3229,3234,3235,3236,3239,
  3241,3245,3250,3254,3257,3265,3270,3274,3281,3282,3283,3285,3287,3288,3293,3299,3311,3316,3317,3318,3320,3321,3337,3346,
  3347,3348,3351,3352,3365,3384,3385,3387,3388,3394,3403,3407,3417,3418,3422,3426,3427,3447,3450,3452,3457,3470,3472,3473,
  3474,3476,3483,3487,3489,3491,3496,3498,3499,3500,3501,3502,3503,3505,3507,3508,3511,3512,3515,3516,3517,3518,3522,3523,
  3526,3529,3530,3532,3533,3534,3536,3537,3538,3539,3540,3541,3542,3543,3546,3549,3550,3552,3553,3554,3555,3558,3560,3561,
  3563,3564,3566,3567,3568,3570,3571,3572,3574,3575,3576,3577,3578,3579,3580,3582,3583,3584,3585,3591,3609,3615,3617,3625,
  3626,3627,3641,3645,3652,3654,3655,3656,3679,3683,3688,3691,3693,3694,3700,3708,3711,3713,3715,3719,3721,3726,3728,3729,
  3730,3732,3734,3735,3736,3738,3739,3741,3742,3744,3747,3749,3751,3752,3753,3755,3758,3759,3760,3765,3767,3768,3769,3770,
  3771,3772,3774,3775,3776,3777,3778,3779,3781,3782,3785,3788,3789,3793,3794,3795,3796,3797,3798,3800,3801,3804,3807,3808,
  3809,3810,3811,3814,3815,3899,3904,3905,3932,3952,4067,4075,4179,4195,4303,4332,4339,4369,4380,4384,4395,4405,4408,4429,
  4435,4438,4446,4456,4469,4474,4488,4489,4543,4574,4601,4604,4608,4651,4685,4713,4714,4715,4717,4718,4720,4722,4723,4725,
  4726,4727,4728,4729,4732,4743,4752,4763,4767,4772,4778,4814,4822,4847,4851,4852,4853,4861,4864,4865,4866,4867,4868,4870,
  4872,4874,4875,4877,4878,4881,4882,4883,4884,4886,4888,4889,4892,4893,4894,4896,4897,4899,4902,4903,4904,4909,4910,4912,
  4913,4930,4936,4957,4977,4987,5009,5017,5024,5073,5092,5103,5167,5178,5190,5191,5203,5204,5205,5211,5223,5227,5254,5256,
  5257,5277,5323,5384,5408,5469,5519,5531,5533,
]);
const geometry46 = new Set([
  50,599,607,1447,1476,1532,1603,1724,1742,1865,2001,2012,2018,2046,2087,2102,2103,2110,2111,2123,2127,2131,2137,2229,
  2230,2231,2232,2233,2388,2389,2390,2391,2394,2395,2526,2528,2529,2542,2577,2802,2805,2815,2833,2910,2935,3083,3084,3085,
  3087,3088,3089,3090,3091,3092,3093,3094,3095,3096,3097,3098,3100,3103,3111,3166,3187,3188,3189,3190,3191,3192,3193,3245,
  3499,3502,3506,3524,3527,3531,3537,3540,3544,3547,3553,3561,3565,3568,3569,3581,3584,3588,3675,3679,3681,3688,3690,3693,
  3698,3700,3701,3703,3708,3711,3713,3715,3720,3729,3735,3738,3752,3755,3759,3767,3770,3775,3778,3785,3864,3867,4171,4206,
  4212,4314,4339,4343,4347,4359,4369,4401,4408,4429,4454,4503,4605,4660,4667,4668,4672,4707,4764,4838,4847,4851,4852,4853,
  4874,4904,4908,4915,4917,4921,4925,4936,5330,5435,5879,5957,5973,
]);
const geometry47 = new Set([
  576,600,802,804,808,811,813,814,816,817,822,823,824,826,830,832,835,836,837,838,934,1025,1043,1045,
  1050,1054,1057,1060,1063,1065,1066,1074,1075,1076,1085,1088,1089,1092,1094,1102,1122,1149,1154,1179,1225,1231,1235,1237,
  1238,1240,1244,1246,1248,1254,1255,1256,1258,1263,1265,1266,1268,1273,1275,1276,1280,1281,1282,1283,1284,1288,1289,1290,
  1291,1296,1297,1298,1300,1303,1305,1308,1310,1311,1312,1313,1316,1317,1318,1319,1320,1322,1324,1325,1326,1329,1357,1359,
  1361,1363,1371,1396,1405,1406,1420,1426,1430,1454,1461,1463,1474,1483,1486,1498,1499,1501,1503,1507,1508,1515,1516,1520,
  1523,1531,1538,1540,1546,1555,1561,1570,1573,1578,1581,1585,1586,1589,1592,1594,1604,1641,1647,1652,1657,1673,1695,1697,
  1702,1745,1747,1759,1861,1862,1936,1944,1994,1995,1996,2002,2013,2024,2040,2064,2065,2075,2085,2107,2122,2130,2134,2140,
  2163,2164,2205,2206,2208,2210,2211,2213,2214,2215,2229,2230,2231,2232,2233,2237,2238,2239,2240,2241,2242,2243,2245,2246,
  2247,2249,2251,2252,2253,2254,2255,2256,2257,2258,2259,2260,2262,2263,2264,2265,2266,2267,2268,2270,2271,2274,2275,2278,
  2279,2280,2281,2282,2283,2284,2285,2286,2288,2289,2291,2292,2293,2294,2296,2297,2299,2300,2301,2302,2304,2306,2307,2309,
  2310,2350,2365,2366,2367,2368,2369,2370,2372,2373,2381,2384,2408,2417,2489,2494,2500,2502,2513,2531,2539,2573,2578,2579,
  2581,2582,2583,2584,2586,2588,2589,2590,2591,2614,2617,2619,2621,2624,2626,2628,2633,2635,2641,2645,2653,2660,2661,2666,
  2669,2672,2676,2681,2683,2685,2688,2705,2706,2709,2714,2717,2718,2723,2729,2736,2738,2744,2746,2747,2749,2755,2757,2767,
  2773,2803,2804,2808,2814,2816,2822,2823,2840,2843,2848,2856,2859,2869,2906,2911,2912,2913,2914,2915,2920,2923,2928,2929,
  2930,2935,2936,2938,2939,2944,2946,2981,2992,3010,3021,3029,3051,3077,3176,3216,3217,3223,3227,3228,3229,3234,3235,3236,
  3241,3250,3254,3257,3265,3274,3281,3282,3283,3288,3293,3299,3313,3316,3317,3318,3320,3321,3498,3504,3515,3517,3526,3530,
  3536,3539,3542,3549,3552,3555,3558,3560,3563,3564,3567,3574,3576,3579,3586,3587,3590,3673,3674,3676,3677,3678,3680,3682,
  3684,3685,3687,3689,3691,3692,3695,3696,3697,3699,3702,3706,3707,3709,3710,3712,3723,3725,3726,3727,3730,3731,3732,3733,
  3740,3742,3743,3746,3747,3748,3749,3757,3762,3764,3765,3766,3772,3779,3780,3781,3782,3786,3792,3797,3802,3804,3805,3806,
  3807,3808,3809,3810,3811,3812,3813,3814,3815,3816,3817,3821,3901,3919,3922,4056,4057,4063,4064,4070,4076,4077,4096,4102,
  4165,4183,4188,4196,4197,4223,4226,4227,4228,4231,4235,4263,4319,4332,4358,4416,4423,4431,4432,4438,4449,4455,4483,4486,
  4492,4614,4628,4629,4630,4631,4632,4634,4635,4636,4638,4643,4645,4650,4651,4652,4653,4654,4655,4706,4709,4744,4759,4760,
  4770,4771,4773,4776,4781,4786,4793,4794,4795,4835,4841,4842,4843,4854,4855,4862,4864,4866,4867,4868,4869,4871,4872,4873,
  4878,4881,4883,4886,4888,4891,4892,4893,4896,4897,4898,4902,4907,4915,4929,4933,4937,4938,4940,4941,4943,4950,4958,4960,
  4975,4981,4986,4999,5001,5004,5012,5017,5020,5023,5024,5026,5027,5031,5033,5037,5040,5070,5318,5324,5577,5583,5593,5633,
]);
const geometry48 = new Set([
  1,483,607,828,854,1121,1146,1155,1360,1591,1610,1616,1627,1942,2103,2147,2156,2183,2184,2198,2202,2377,2383,2401,
  2596,2666,2681,2930,2946,3036,3039,3082,3324,3509,3846,3893,3920,4070,4099,4137,4203,4332,4500,4512,4553,4558,4605,4648,
  4706,4707,4711,4857,4885,4928,5135,5295,5570,5576,
]);
const geometry49 = new Set([
  1031,1034,1059,1339,1359,1428,1448,1698,1703,1759,1863,1899,1949,2160,2192,2201,2203,2312,2360,2364,2653,2757,2811,2835,
  2902,3124,3144,3147,3859,4043,4052,4107,4110,4120,4171,4209,4272,4417,4494,4518,4772,4923,4980,5017,5018,5024,5123,5348,
  6185,6333,6353,6364,6385,6437,
]);
const geometry50 = new Set([
  16,823,838,868,942,1096,1223,1285,1340,1368,1373,1401,1439,1484,1588,1607,1611,1613,1618,1619,1620,1625,1626,1646,
  1684,1694,1872,2042,2080,2097,2141,2168,2182,2202,2377,2380,2381,2383,2565,2647,2705,2770,2803,2806,2812,2912,2913,2920,
  2921,2942,3023,3034,3035,3038,3046,3047,3055,3075,3078,3113,3136,3155,3333,3341,3832,3872,3922,3925,4045,4187,4347,4355,
  4388,4473,4657,4749,4751,4752,4844,4885,4936,4943,4947,4949,5009,5014,5016,5030,5136,5348,5798,5809,6057,6535,
]);
const geometry51 = new Set([
  821,822,825,826,836,837,839,934,1053,1066,1067,1068,1158,1171,1190,1199,1200,1362,1363,1398,1399,1432,1461,1464,
  1478,1484,1508,1519,1547,1561,1578,1579,1599,1608,1621,1624,1632,1640,1656,1676,1689,1695,1745,1813,1823,1838,1873,1876,
  1950,2013,2040,2115,2133,2351,2354,2356,2358,2361,2363,2376,2378,2379,2380,2384,2402,2404,2409,2420,2421,2425,2472,2480,
  2511,2525,2537,2539,2585,2592,2623,2663,2672,2705,2726,2745,2763,2764,2805,2810,2850,2866,2914,2942,2943,3012,3014,3016,
  3020,3037,3042,3074,3077,3081,3101,3102,3125,3208,3213,3668,3836,3849,3868,3897,3973,4049,4062,4063,4075,4176,4177,4178,
  4232,4322,4431,4486,4502,4609,4614,4635,4731,4733,4763,4764,4766,4776,4779,4785,4831,4833,4843,4856,4858,4911,4929,4931,
  4938,4940,4958,5027,5028,5034,5036,5039,5041,5042,5043,5046,5048,5069,5071,5283,5311,5324,5360,5362,
]);
const geometry52 = new Set([
  1,25,70,566,574,821,825,832,942,1028,1029,1032,1044,1062,1063,1065,1067,1068,1096,1099,1100,1103,1112,1143,
  1152,1154,1157,1176,1185,1190,1193,1203,1204,1338,1357,1370,1373,1376,1381,1383,1391,1407,1430,1436,1442,1444,1453,1455,
  1460,1463,1468,1481,1482,1483,1492,1493,1495,1497,1498,1499,1502,1518,1521,1527,1530,1534,1542,1545,1550,1556,1565,1573,
  1574,1578,1583,1589,1594,1600,1604,1617,1637,1647,1665,1667,1670,1673,1676,1751,1796,1814,1822,1825,1873,2009,2073,2118,
  2202,2428,2442,2444,2480,2541,2559,2670,2675,2677,2713,2724,2758,2766,2768,2769,2796,2805,2810,2827,2838,2841,2849,2890,
  2915,2922,3001,3016,3022,3028,3049,3078,3111,3182,3310,3324,3666,3969,3996,4051,4065,4073,4075,4086,4098,4178,4187,4351,
  4416,4492,4605,4616,4620,4622,4624,4632,4633,4639,4705,4710,4731,4738,4743,4750,4751,4752,4778,4787,4849,4907,4911,4918,
  4928,4950,4958,4962,4968,4984,5005,5014,5020,5029,5034,5038,5039,5139,5283,5292,5358,5551,6385,
]);
const geometry53 = new Set([
  2,6,868,908,937,1034,1059,1294,1301,1368,1428,1448,1503,1532,1646,1694,1698,1725,1913,1914,1915,1916,1917,1918,
  1919,1920,1921,1922,1923,1924,1927,1928,1930,1931,1932,1949,1971,2012,2049,2102,2123,2137,2481,2483,2484,2486,2487,2488,
  2597,2598,2602,2603,2605,2607,2613,2616,2629,2632,2753,2804,2813,2814,2816,2822,2907,2942,3050,3051,3089,3135,3155,3238,
  3245,3835,3839,3850,3852,3859,3866,3869,3876,3937,3943,3995,4048,4078,4094,4096,4115,4188,4272,4338,4365,4367,4401,4404,
  4705,4726,4772,4844,4858,4874,4890,4934,4938,5005,5009,5018,5049,5054,5056,5069,5148,5149,5153,5154,5160,5165,5579,
]);
const geometry54 = new Set([
  16,838,1052,1061,1143,1145,1156,1401,1484,1593,1607,1608,1684,1698,1758,1812,1828,1949,2203,2321,2374,2385,2405,2457,
  2470,2564,2587,2757,2794,2872,2910,3044,3046,3086,3221,3237,3301,3326,3328,3331,3334,3716,4087,4122,4271,4481,4540,4567,
  4656,4753,4831,4926,4936,5045,5054,5065,5071,5077,5100,5103,5108,5266,5684,5706,5713,5835,6075,6093,6094,6097,6098,6108,
  6115,6123,6124,6138,6145,6148,6149,6162,6163,6168,6180,6181,6199,6200,6206,6210,6215,6220,6230,6231,6247,6259,6261,6282,
  6283,6288,6289,6294,6298,6299,6305,6307,6310,6315,6326,6334,6336,6346,6347,6365,6366,6376,6379,6388,6394,6399,6401,6407,
  6412,6421,6435,6443,6448,6457,6459,6472,6473,6515,6516,6517,6518,6519,6520,6521,6522,6523,6524,6525,6526,6527,6528,6529,
  6530,6531,6532,6533,
]);
const geometry55 = new Set([
  30,1034,1128,1156,1393,1503,1570,1602,1627,1684,1756,1863,2024,2042,2071,2136,2145,2353,2470,2527,2571,2634,2675,2734,
  2758,2770,2786,2806,2825,2843,2864,2913,2920,2921,2990,3023,3075,3111,3129,3186,3339,4048,4192,4301,4374,4503,4636,4747,
  4749,4801,4943,4979,4995,5016,5030,5579,5595,
]);
const geometry56 = new Set([
  1292,1295,1299,1302,1304,1306,1307,1309,1315,1327,1328,1612,1628,1913,1914,1915,1916,1917,1918,1919,1920,1921,1922,1923,
  1924,1925,1926,1927,1928,1929,1930,1931,1932,2141,2160,2201,2202,2371,2381,2382,2384,2396,2397,2485,2528,2529,2570,2653,
  2757,2770,2774,2799,2806,2876,3233,3286,3297,3333,3668,4045,4089,4092,4196,4206,4277,4285,4289,4292,4309,4311,4315,4331,
  4338,4341,4350,4357,4365,4367,4379,4384,4387,4395,4404,4419,4430,4439,4446,4453,4459,4463,4464,4469,4471,4484,4488,4638,
  4712,4713,4714,4715,4716,4717,4718,4720,4722,4723,4724,4725,4726,4727,4729,4736,4885,5069,5070,5138,5295,5361,
]);
const geometry57 = new Set([
  1,5,853,916,930,1055,1722,1724,1725,1811,2005,2075,2352,2357,2657,2660,2663,2671,2675,2689,2752,2757,2759,2767,
  2768,2774,2803,2819,2827,2837,2840,2841,3051,3114,3115,3134,3155,3301,3857,3858,3872,4110,4322,4328,4529,4707,4922,5094,
  5107,5112,5116,5299,5300,
]);
const geometry58 = new Set([
  855,859,931,936,939,944,1608,1797,2047,2053,2146,2198,2385,2435,2522,2561,2569,2572,2576,2623,2638,2640,2641,2643,
  2645,2648,2651,2659,2662,2668,2673,2676,2682,2683,2690,2701,2702,2706,2710,2716,2722,2725,2730,2735,2736,2738,2744,2745,
  2754,2769,2793,2800,2807,2851,2985,3019,3076,3131,3330,3669,4189,4372,4664,4710,4731,4844,4846,4914,4926,4927,5071,5560,
]);
const geometry59 = new Set([
  610,934,1280,1281,1282,1360,1560,1796,2020,2032,2047,2053,2064,2087,2094,2150,2167,2172,2177,2179,2188,2189,2190,2191,
  2220,2392,2393,2408,2413,2470,2597,2598,2602,2603,2613,2616,2629,2640,2647,2650,2657,2658,2659,2660,2663,2670,2676,2689,
  2696,2714,2726,2744,2748,2750,2751,2752,2754,2760,2764,2766,2785,2793,2838,2839,2842,2845,2848,2849,2859,2898,3124,3138,
  3155,3324,3326,3330,3851,4052,4053,4060,4077,4266,4501,4559,4739,5898,6020,
]);
const geometry60 = new Set([
  672,916,918,920,922,1162,1172,1225,1393,1736,1837,1946,2020,2167,2190,2390,2392,2481,2483,2484,2486,2487,2488,2670,
  2827,3111,3174,3207,4272,4502,4928,4933,4952,4954,5057,5084,5120,5346,5412,
]);
const geometry61 = new Set([
  561,823,854,856,1096,1128,1143,1393,1613,1646,1684,2003,2147,2172,2174,2175,2184,2185,2229,2230,2231,2232,2233,2408,
  2528,2529,2618,2634,2653,2670,2687,2688,2717,2724,2770,2840,2844,2845,2851,2872,2884,2890,2913,2920,2942,3117,3301,3666,
  3668,3920,4486,4636,4709,4749,4751,4772,5111,6064,6185,6353,6385,
]);
const geometry62 = new Set([
  929,1225,2078,2115,2202,2377,2388,2389,2390,2391,2395,2396,2397,2405,2420,2421,2457,2485,2601,2618,2634,2670,2757,2777,
  2788,2874,3020,3108,3155,4237,4501,4502,4605,4673,4733,5285,5286,
]);
const geometry63 = new Set([
  1156,1225,1280,1282,1286,1612,1698,2087,2099,2141,2160,2376,2383,2405,2562,2621,2653,2706,2753,2811,2827,2876,3068,3341,
  4206,4929,4936,5361,
]);
const geometry64 = new Set([
  927,933,1034,1610,2474,2475,2476,2477,2478,2479,2527,2570,2604,2769,2799,2802,2812,2827,3079,3859,3860,4372,4635,4731,
  4743,4747,4928,4938,5043,5071,5138,5835,
]);
const geometry65 = new Set([
  930,1280,1282,2009,2040,2042,2073,2128,2130,2132,2163,2528,2529,2577,2596,3208,4352,4558,
]);
const geometry66 = new Set([
  1664,2352,2360,2364,2643,2651,2659,2666,2683,2685,2687,2696,2723,2724,2749,2758,2760,2785,2841,2856,2866,2869,3074,3077,
  3134,3208,3333,4045,4540,4885,
]);
const geometry67 = new Set([
  854,1281,1532,1616,1725,2105,2182,2202,2357,2381,2384,2641,2645,2660,2661,2666,2668,2672,2685,2688,2714,2718,2725,2726,
  2752,2756,2758,2759,2760,2762,2763,2764,2773,2827,2840,2850,2856,2866,2879,3039,3077,3082,3125,4428,4540,4542,5045,5269,
  5473,
]);
const garageFindings = {
  tree: 'Garáže pri zameraných stromoch',
  spread: 'Garáže s rozptýlenými odrazmi',
  line: 'Garáže s líniou nad strechou',
  height: 'Garáže s rozdielom výšok',
  outline: 'Garáže s posunom obrysu',
  unclear: 'Garáže s neurčeným zdrojom odrazov'
};
const houseFindings = {
  antenna: 'Odrazy pri anténe',
  line: 'Možné nadzemné vedenie',
  canopy: 'Možný presah koruny stromu',
  neighbour: 'Odrazy pri susednej budove',
  parallel: 'Dve vrstvy meraní',
  height: 'Rozdiel oproti referenčnej výške',
  unresolved: 'Nejasný pôvod odrazov'
};
const geometry68 = new Set([
  1280,1724,2198,2203,2416,2542,2625,2627,2631,2632,2637,2666,2672,2685,2718,2726,2850,2912,3111,3922,5069,5098,5554,5557,
  5558,5564,5589,
]);
const geometry69 = new Set([
  6,30,1796,1797,2015,2020,2198,2358,2361,2408,2457,2907,2909,2910,4007,4015,4025,4030,4332,4503,4657,4709,4731,4801,
  4844,5016,5077,5271,5543,5551,5579,5778,6258,
]);
const geometry70 = new Set([
  1379,2030,2354,2379,2380,2385,2527,2604,2619,2664,2704,2709,2737,2774,2788,2796,2811,2813,2825,3102,3157,3158,3324,3326,
  3330,3668,4347,4349,4381,4391,4539,4711,4731,5078,5079,5080,5082,5086,5093,5096,5097,5101,5105,5114,5138,5347,5778,6258,
]);
const geometry71 = new Set([
  1280,1281,1282,2057,2082,2356,2363,2376,2378,2605,2621,2652,2771,2772,2788,2841,2876,2877,2924,2937,3023,3081,3082,3129,
  4440,4731,5002,5003,5847,6497,
]);
const geometry96 = new Set([
  13,481,821,908,927,1033,1042,1158,1188,1199,1217,1414,1433,1438,1444,1484,1531,1556,1906,2040,2075,2119,2132,2134,
  2166,2198,2321,2362,2364,2383,2396,2397,2425,2531,2561,2596,2599,2687,2709,2718,2723,2726,2736,2751,2793,2874,2876,2901,
  3014,3076,3112,3113,3144,3159,3173,3174,3207,3338,4181,4232,4233,4375,4501,4529,4595,4596,4622,4731,4831,4933,5033,5036,
  5138,5331,5340,5434,5718,5724,5759,5783,5872,5942,6082,6183,6536,6537,6538,
]);
const geometry97 = new Set([
  60,829,934,1064,1276,1277,1280,1608,1610,2022,2355,2528,2529,3039,3341,5576,6124,6539,6540,
]);
const geometry98 = new Set([
  1,610,916,920,922,934,2202,2827,4119,4121,4929,4936,5665,5760,6098,6515,6541,6542,6543,6544,6545,6546,6547,6548,
  6549,6550,6551,6552,6553,6554,6555,6556,6557,6558,6559,
]);
const geometry99 = new Set([
  29,854,856,857,927,1127,1281,1616,1725,2205,2208,2210,2211,2213,2215,2526,2529,2570,2577,2776,2806,2985,2990,3862,
  4159,4413,4736,5142,6560,6561,6562,6563,6564,6565,
]);
const geometry100 = new Set([
  1420,1438,1724,2147,2385,2729,2770,2794,3301,4104,4386,5043,6566,
]);
const geometry101 = new Set([
  54,56,525,585,854,1038,1041,2198,2797,2802,2828,2829,3042,3263,3311,3977,3979,4043,4128,4130,4132,4147,4150,4151,
  4161,4163,4167,4229,4876,5138,5703,6567,6568,6569,6570,6571,
]);
const geometry102 = new Set([
  6,54,56,62,525,585,854,1036,1038,1041,1399,1726,2198,2530,2797,2798,2801,2802,2828,2829,2837,3042,3263,3311,
  3818,3841,3977,3979,4043,4128,4130,4132,4133,4147,4150,4151,4161,4163,4164,4167,4229,4253,4493,4572,4652,4655,4763,4876,
  4932,5073,5089,5138,5703,6567,6568,6569,6570,6571,
]);
const geometry103 = new Set([
  500,510,540,1059,1126,1216,2068,2142,2313,2314,2315,2316,2377,2655,2667,2712,2799,2802,2910,2920,2946,3111,3176,3200,
  3252,3263,3307,3666,3670,3884,3888,3891,4112,4123,4125,4133,4155,4503,4504,4505,4506,4801,5121,5128,5132,5459,5553,5643,
  5644,5645,5647,5648,6092,6130,6572,6573,
]);
const geometry104 = new Set([
  1034,1214,1287,1448,2023,2083,2525,2649,2697,2795,2796,2800,2827,2831,2891,3052,3080,3128,3167,3833,3834,3865,3879,4046,
  4100,4389,5013,5018,5131,5584,6059,6117,6232,6244,6258,6267,6275,6277,6279,6312,6313,6317,6372,6373,6377,6417,6418,6430,
  6451,
]);
const geometry105 = new Set([
  5,1157,1189,1212,1428,1471,1501,1529,1536,1550,1567,1581,1597,1600,1660,2147,2229,2230,2231,2232,2233,2527,2792,2839,
  3043,3184,4259,4626,4950,4968,4978,5081,5100,5332,5407,6136,6176,6198,6301,6324,6422,
]);
const geometry106 = new Set([
  26,909,1795,2024,2381,2598,2603,2607,2629,2638,2658,2668,2710,2723,2735,2747,2754,2786,2792,2796,2803,3950,4134,4138,
  6209,6290,6309,6387,6475,
]);
const geometry107 = new Set([
  48,1223,1285,1706,1795,2069,2602,2605,2780,2791,2796,2834,2848,3086,3127,4600,5937,6062,6187,6226,6293,6360,6389,6425,
  6465,6467,
]);
const geometry108 = new Set([
  1690,1694,2058,2376,2775,3130,3333,3341,4045,4293,4657,4826,5372,5739,6250,6306,6335,6574,6575,
]);
const paint108 = new Set([
  29,56,60,500,510,540,1126,1214,1216,1280,1616,2023,2771,2791,3039,3080,3082,3208,3252,3307,3670,3834,3841,3862,
  3865,3879,3884,3888,3891,3977,4046,4100,4112,4119,4121,4123,4125,4128,4130,4132,4133,4147,4150,4151,4155,4159,4161,4163,
  4164,4167,4229,4389,4413,4493,5013,5121,5128,5131,5132,5142,5459,5553,5584,5643,5644,5645,5647,5648,6538,6539,6540,6541,
  6542,6543,6544,6545,6546,6547,6548,6549,6550,6551,6552,6553,6554,6555,6556,6557,6558,6559,6560,6561,6562,6563,6564,6565,
  6566,6567,6568,6569,6570,6571,6572,6573,6574,
]);
const geometry109 = new Set([
  507,527,529,530,532,533,534,1425,1512,2313,2314,2315,2316,2380,2530,2789,2909,3129,3131,3324,3326,3818,4368,4704,
  4825,4828,4885,5940,5965,6102,6154,6249,6328,
]);
const geometry110 = new Set([
  517,522,524,528,531,556,1476,1627,1628,1710,1711,2482,2784,2790,3330,5814,6060,6091,6167,6222,6239,6255,6349,6432,
  6488,6489,
]);
const geometry111 = new Set([
  1109,2721,2727,2781,3195,4085,4086,4296,4334,4769,4798,4799,4863,6193,6223,6233,6241,6426,
]);
const geometry112 = new Set([
  931,1570,2021,4296,4334,4626,5260,5264,5265,5267,5273,5387,5782,6070,6245,6322,6436,
]);
const geometry113 = new Set([
  929,930,945,2104,2107,2669,2753,3160,4227,4235,5260,5267,5273,6242,6260,6358,6444,
]);
const geometry114 = new Set([
  1,929,930,1507,2483,2484,2486,2487,2724,2732,2758,5267,5273,6086,6285,6314,6413,6576,6577,6578,
]);
const geometry115 = new Set([
  602,2147,2770,3940,3943,3951,3958,3960,3975,3991,3995,4166,4502,4964,4977,5783,6068,6169,6171,6348,6576,
]);
const geometry116 = new Set([
  607,829,933,2485,2629,2847,3123,3322,4066,5151,5152,5359,5433,5755,6141,6276,6374,6463,
]);
const sources = {
  opravy116: ['42.79 · úpravy modelov', b => geometry116.has(b.id)],
  opravy115: ['42.78 · úpravy modelov', b => geometry115.has(b.id)],
  opravy114: ['42.77 · úpravy modelov', b => geometry114.has(b.id)],
  opravy113: ['42.76 · úpravy modelov', b => geometry113.has(b.id)],
  opravy112: ['42.75 · úpravy modelov', b => geometry112.has(b.id)],
  opravy111: ['42.74 · úpravy modelov', b => geometry111.has(b.id)],
  opravy110: ['42.73 · úpravy modelov', b => geometry110.has(b.id)],
  opravy109: ['42.72 · úpravy modelov', b => geometry109.has(b.id)],
  opravy108: ['42.70 · úpravy modelov', b => geometry108.has(b.id)],
  farby108: ['42.70 · farby striech a podhľadov', b => paint108.has(b.id)],
  opravy107: ['42.68 · úpravy modelov', b => geometry107.has(b.id)],
  opravy106: ['42.67 · úpravy modelov', b => geometry106.has(b.id)],
  opravy105: ['42.66 · úpravy modelov', b => geometry105.has(b.id)],
  opravy104: ['42.65 · úpravy modelov', b => geometry104.has(b.id)],
  opravy103: ['42.64 · úpravy modelov', b => geometry103.has(b.id)],
  opravy102: ['42.62 · úpravy modelov', b => geometry102.has(b.id)],
  opravy101: ['42.62 · prvá sada úprav', b => geometry101.has(b.id)],
  opravy100: ['42.60 · úpravy modelov', b => geometry100.has(b.id)],
  opravy99: ['42.59 · úpravy modelov', b => geometry99.has(b.id)],
  opravy98: ['42.58 · úpravy modelov', b => geometry98.has(b.id)],
  opravy97: ['42.57 · úpravy modelov', b => geometry97.has(b.id)],
  opravy96: ['42.56 · úpravy modelov', b => geometry96.has(b.id)],
  opravy71: ['42.31 · úpravy modelov', b => geometry71.has(b.id)],
  opravy70: ['42.30 · úpravy modelov', b => geometry70.has(b.id)],
  opravy69: ['42.29 · úpravy modelov', b => geometry69.has(b.id)],
  opravy68: ['42.28 · úpravy modelov', b => geometry68.has(b.id)],
  garaze: ['Garáže s rozborom meraní', b=>!!b.garageEvidence],
  ...Object.fromEntries(Object.entries(garageFindings).map(([code,title])=>
    ['garaz_'+code,[title,b=>b.garageEvidence?.reason===code]])),
  rozbor: ['Domy s rozborom meraní', b=>!!b.evidence],
  ...Object.fromEntries(Object.entries(houseFindings).map(([code,title])=>
    ['dom_'+code,[title,b=>b.evidence?.reason===code]])),
  opravy67: ['42.27 · úpravy modelov', b => geometry67.has(b.id)],
  opravy66: ['42.26 · úpravy modelov', b => geometry66.has(b.id)],
  opravy65: ['42.25 · úpravy modelov', b => geometry65.has(b.id)],
  opravy64: ['42.24 · úpravy modelov', b => geometry64.has(b.id)],
  zarovnanie: ['Výškové zarovnanie skenov', b => b.rawHighCells != null],
  opravy63: ['42.23 · úpravy modelov', b => geometry63.has(b.id)],
  opravy62: ['42.22 · úpravy modelov', b => geometry62.has(b.id)],
  opravy61: ['42.21 · úpravy modelov', b => geometry61.has(b.id)],
  opravy60: ['42.20 · úpravy modelov', b => geometry60.has(b.id)],
  opravy59: ['42.19 · úpravy modelov', b => geometry59.has(b.id)],
  opravy58: ['42.18 · úpravy modelov', b => geometry58.has(b.id)],
  opravy57: ['42.17 · úpravy modelov', b => geometry57.has(b.id)],
  opravy56: ['42.16 · úpravy modelov', b => geometry56.has(b.id)],
  opravy55: ['42.15 · úpravy modelov', b => geometry55.has(b.id)],
  opravy54: ['42.14 · úpravy modelov', b => geometry54.has(b.id)],
  opravy53: ['42.13 · úpravy modelov', b => geometry53.has(b.id)],
  opravy52: ['42.12 · úpravy modelov', b => geometry52.has(b.id)],
  opravy51: ['42.11 · úpravy modelov', b => geometry51.has(b.id)],
  opravy50: ['42.10 · úpravy modelov', b => geometry50.has(b.id)],
  opravy49: ['42.9 · zmenená geometria', b => geometry49.has(b.id)],
  opravy48: ['42.8 · zmenená geometria', b => geometry48.has(b.id)],
  opravy47: ['42.7 · zmenená geometria', b => geometry47.has(b.id)],
  opravy46: ['42.6 · zmenená geometria', b => geometry46.has(b.id)],
  opravy45: ['Upravené vo verzii 42.5', b => geometry45.has(b.id) || material45.has(b.id)],
  tvary45: ['42.5 · zmenená geometria', b => geometry45.has(b.id)],
  povrchy45: ['42.5 · iba zmena materiálu', b => material45.has(b.id)],
  inspect: ['Chýba fotografia alebo je nález', needsReview],
  photo_clear: ['S fotkou bez nálezu geometrie', b => !needsReview(b)],
  starsi_obrys: ['Starší obrys pri fotke alebo skene', b => !!(b.oldPhotoEdges || b.oldScanEdges)],
  no_photo: ['Bez priradenej fotografie fasády', b => !b.photoWalls],
  scan_only: ['Sken fasády bez fotografie', b => b.scanWalls > 0 && !b.photoWalls],
  photo_issue: ['S fotografiou a nálezom', b => b.photoWalls > 0 && b.status !== 'ok'],
  sobotka: ['Sobôtka a západné rozšírenie', b => !!b.westPlan],
  sobotka_homes: ['Sobôtka a okolie · rodinné domy', b => b.westPlan && b.category === 'house'],
  sobotka_scan: ['Sobôtka a okolie · s bodmi v pôdoryse', b => b.westPlan && b.count > 0],
  sobotka_near: ['Sobôtka a okolie · kamera do 50 m', b => b.westPlan && b.nearestCameraM <= 50],
  strechy_srf: ['Strechy porovnané s uličným skenom', b => b.roofSamples != null],
  riedke_strechy: ['Strechy s malým počtom bodov', b => b.roofChecks?.includes('sparse')],
  airborne: ['S leteckým skenom', b => !!b.aerial],
  roof_error: ['Medián odchýlky strechy nad 1 m', roofError],
  roofs: ['Strechy upravené podľa leteckého skenu', b => b.heightSource==='airborne'],
  lidar: ['S bodmi z uličného skenu', b => b.count > 0],
  no_lidar: ['Bez bodov z uličného skenu', b => b.count === 0],
  facades: ['So skenom fasády', b => b.scanWalls > 0],
  photos: ['S fotografiou fasády', b => b.photoWalls > 0],
  no_facades: ['Bez podkladov k fasádam', b => b.scanWalls === 0]
};
let audit, matches = [], selected, state = 'all', page = 0, scroll = 0, coverageCount = 0;
const findingLabel = code => code === 'higher_points' ? 'Body z uličného skenu nad modelom' : audit.flagLabels[code] || code;
const findings = b => b.flags.map(findingLabel);
const embedded = el('embedded');
const base = embedded?.dataset.base || '';
const link = (path, id) => base + path + '?id=' + id;
function writeURL() {
  if (embedded) return;
  const p = new URLSearchParams();
  if (selected) p.set('id', selected.id);
  if (state !== 'all') p.set('stav', state);
  if (el('finding').value) p.set('nalez', el('finding').value);
  if (el('query').value) p.set('q', el('query').value);
  if (el('order').value !== 'flags') p.set('poradie', el('order').value);
  history.replaceState(null, '', location.pathname + (p.size ? '?' + p : ''));
}

function thumbnail(b) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', [b.left-1,b.up-1,b.dx+2,b.dz+2].join(' '));
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', b.outline);
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('fill-opacity', '.16');
  path.setAttribute('fill-rule', 'evenodd');
  path.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.append(path);
  return svg;
}
function renderPage(index) {
  page = Math.max(0, Math.min(index, Math.ceil(matches.length/perPage)-1));
  rows.clear();
  el('list').replaceChildren();
  for (const b of matches.slice(page*perPage, (page+1)*perPage)) {
    const row = make('button'), title = make('b'), block = make('span');
    row.className = 'item';
    row.style.setProperty('--c', colors[b.status]);
    title.append(make('em', b.ref), b.name || b.address?.split(' · ')[0] || b.title);
    const notes = findings(b);
    let hint = notes.length ? notes[0] + (notes.length > 1 ? '  +' + (notes.length-1) : '') : labels[b.status];
    if (el('order').value === 'points' && b.count != null) hint = 'Uličný sken ' + n(b.count) + ' · ' + hint;
    if (b.roof && (el('order').value === 'roof' || ['roof_error','airborne','roofs'].includes(el('finding').value))) {
      hint = measuredRoof(b) ? 'Odchýlka ' + unit(b.roof.medianCm,'cm') + ' · porovnané ' + unit(b.roof.supportPct,'%')
        : 'Málo bodov na porovnanie strechy';
      row.classList.toggle('roof-warning', roofError(b));
    }
    if (['inspect','photo_clear','no_photo','scan_only','photo_issue'].includes(el('finding').value)) {
      const photo = b.photoWalls ? 'Steny s fotkou ' + n(b.photoWalls) : b.scanWalls ? 'Sken bez fotky' : 'Bez fotky fasády';
      hint = photo + ' · ' + (notes[0] || 'Bez nálezu geometrie');
    }
    block.append(title, make('small', hint));
    row.title = [labels[b.status], b.title, b.address, ...notes].filter(Boolean).join(' · ');
    row.append(thumbnail(b), block);
    row.onclick = () => openReport(b);
    row.onpointerenter = () => highlight(b);
    row.onpointerleave = () => highlight(null);
    rows.set(b.id, row);
    el('list').append(row);
  }
  el('list').scrollTop = 0;
  el('pages').hidden = matches.length <= perPage;
  el('empty').hidden = !!matches.length;
  el('list').hidden = !matches.length;
  el('prev').disabled = page === 0;
  el('next').disabled = (page+1)*perPage >= matches.length;
  el('page').textContent = 'Strana ' + (page+1) + ' z ' + Math.ceil(matches.length/perPage);
}

function filter(resetView = true) {
  const q = clean(el('query').value), code = el('finding').value;
  const numeric = /^(?:rs[ _-]?)?(\d+)$/.exec(q);
  const words = terms(q).split(' ');
  matches = [];
  for (const b of audit.buildings) {
    b.shown = (state === 'all' || b.status === state) && (!code || (sources[code] ? sources[code][1](b) : b.flags.includes(code))) &&
      (numeric ? +numeric[1] === b.id : words.every(word => b.search.includes(word)));
    if (b.shown) matches.push(b);
  }
  matches.sort(sort[el('order').value]);
  for (const button of el('states').children) button.setAttribute('aria-pressed', String(button.value === state));
  el('count').textContent = 'Výsledky · ' + n(matches.length);
  renderPage(0);
  highlight(null);
  if (resetView && matches.length && (q || code || state !== 'all')) frameBuildings(matches);
  else if (resetView) center();
  writeURL();
}
function reset() {
  state = 'all';
  el('query').value = el('finding').value = '';
  filter();
}
function facts(target, pairs) {
  el(target).replaceChildren();
  for (const [label, value] of pairs) {
    const row = make('div');
    row.className = 'row';
    row.append(make('dt', label), make('dd', value));
    el(target).append(row);
  }
}
// A high return inside a plan may come from an adjacent building. Keep the
// measured count and the automatic flag visible next to the interpretation.
const observations = {
  934:'Pod prístreškom na stene 20 sú štyri otvorené polia. Medzi tromi stĺpmi možno zájsť po zadnú stenu približne 4,85 m od okraja fasády.',
  1280:'Tri podlažia pavilónu dosahujú 11 m, spojovacie časti majú výšku 7,72 m a dve predsiene 4,36 m. V zákryte sú osi okien doplnené podľa viditeľných polí.',
  1281:'Podľa ortofota a skenu má krídlo školy rovný bok. Odstránený výstupok ostáva viditeľný v pôvodnom mapovom podklade.',
  1283:'Nízka spojovacia chodba medzi pavilónmi má strechu vo výške 3,88 m. Počet polí súvislého presklenia je odhadnutý.',
  1284:'Spojovacia chodba s plochou strechou dosahuje 3,68 m. Počet polí súvislého presklenia je odhadnutý.',
  2408:'Župný dom má osem vežičiek. Najvyššia dosahuje 26,73 m nad základňou modelu. Rozdiel voči výške ZBGIS je 9,05 m. Neviditeľné spoje strešných rovín sú odhadnuté.',
  3901:'Podľa farebného skenu majú oba prístrešky čerpacej stanice spolu tri ostrovčeky a šesť podpier. Oblúkové prestrešenie pokračuje na susednej časti.',
  4709:'Na fotografii steny 5 je oblúkový portál s drevenou bránou. Na stene 12 vidno päť slepých výklenkov. Polohy dvoch svetlíkov vychádzajú z ortofota. Horné okná a členenie skiel sú čiastočne odvodené.',
  4744:'Hĺbka vstupnej striešky 2,10 m vychádza z bodov v rozmedzí 2,07 až 2,15 m.',
  4929:'Na čelnej strane je drevená brána, vetracie otvory a balkón. Sken dokladá vysunutie balkóna približne 1,46 m.',
  2087:'Na fotografii policajnej budovy vidno štyri podlažia. Vstup so schodmi a prístreškom je zameraný. V uličných dátach ostáva posun medzi prejazdmi.',
  2391:'Hrebeň hlavnej časti je vo výške 12,71 m. Nižšie krídlo má dva vikiere, ktoré vidno na fotografii. Porovnanie s leteckým skenom pokrýva iba zameranú časť.',
  2394:'Dve úrovne okien a presklenia vychádzajú zo skenu. Valbu s vrcholom 14,22 m vidno na ortofotomape. Rozdelenie skiel je približné.',
  2528:'Sken na Družstevnej ukazuje dve podlažia a hrebeň pri 11,55 m. Výška podľa ZBGIS je výrazne nižšia. Rozpor ponechávame na preverenie.',
  2529:'Hlavná časť má hrebeň vo výške 15,33 m. Sken dokladá aj nízku prístavbu so strechou okolo 4 m nad terénom.',
  2577:'Na troch stranách nadstavby je 401 bodov vyššie než 11,75 m. Vrchol vo výške 17,88 m je odhad zo skenu.',
  2802:'Obe uličné steny vychádzajú z fotoprojekcií. V spodnej časti je sivý obklad. Vpravo na stene 11 vidno klimatizáciu. Zakryté nápisy a okraje výkladov ostávajú neúplné.',
  2910:'Oproti hrebeňom vo výške 16,29 m má stredná časť zvýšenú strechu do výšky 18,64 m.',
  3111:'V skene sa objavujú dve vrstvy s rozdielom okolo 5 m. Strecha školy vychádza z nižšieho prejazdu.',
  4206:'Súvislá strecha na fotografii a v skene má dve výšky okolo 6,8 a 5,6 m. Zvyšné body presahujú zadnú hranu smerom ku korune stromu.',
  4503:'Dve časti strojovne na streche majú odhadované výšky 15,76 a 16,33 m. Rozmery menšej časti sú približné.',
  4936:'Sken zachytáva viac krídel. Vo výreze pri vyššom susednom dome ostávajú body s neistou príslušnosťou.',
  5330:'Nad portálom vidno zalomenú strechu so štvorcovou základňou. Sken zachytáva začiatok v 7,32 m a vrchol v 13,33 m.',
  2046:'Priečelie múzea smeruje na Námestie M. Tompu. Rozmiestnenie okien a výšky rímsy, hrebeňa a komínov vychádzajú zo skenu. Členenie rámov a strecha nad spojovacím krídlom sú približné. Zo dvora chýba pohľad.',
  1874:'Dve fotografie a uličný sken potvrdzujú vežu s rímsami. Hlavná rímsa je vo výške 9,30 m a vrchol vo výške 15,02 m. Tvar ozdoby na vrchole je približný.',
  2132:'Uličný aj letecký sken ukazujú zvýšené krídla. V modeli sú úrovne 9,10 m, 12,89 m a 16,13 m. Časť bočných stien, šírku rámov a zakryté podpery sme odhadli.',
  1653:'Fotografia zachytáva drevený štít. Strešné roviny sa podľa skenu stretávajú približne 3,35 m nad ulicou.',
  2649:'V skene sa červená krytina dvíha z 2,6 m na približne 5,2 m. Sklon odvrátenej časti je odhad.',
  5977:'Pôdorys vychádza zo ZBGIS. Sken a ortofoto ukazujú šikmú strechu s hrebeňom zhruba 4,8 m nad ulicou.',
  3208:'Pri tejto budove sú v skene dve kópie rovnakej steny aj vozovky so vzájomným posunom približne 5,12 m. Výšku treba porovnať s ďalším nezávislým meraním.',
  2128:'B. Bartóka 8/20 má dve výškovo odlišné krídla. Hlavná rímsa je vo výške približne 13,2 m, na prístavku klesá na 5,9 m. Panoráma zachytáva iba spodnú časť budovy.',
  2827:'V okolí školy je aj povrch ulice v skene približne o 4,5 m nad terénom modelu. Po zohľadnení posunu vychádza vrchol medzi 11,1 a 11,7 m. Na overenie zostáva zarovnanie prejazdov.',
  6089:'Z uličného skenu sa dala vyčítať len časť priečelia. Ostatné strany zostávajú odhadom.',
  5098:'Sken zachytáva dve podlažia aj strešnú atiku. Hĺbka a profil zábradlia sú odhadnuté.',
  5300:'Polohu vstupu, okien a výšku atiky sme prevzali z uličného skenu. Rozmery rámov sú približné.',
  610: 'Športová 1 má výškovo oddelenú telocvičňu (9,12 m), spojovaciu halu (8,63 m), učebne (14,76 m) a schodisko (16,39 m). Vstupy na zakrytých stranách sú odhadnuté.',
  2165: 'Pôdorys kostola a tvary striech vychádzajú zo skenu. Hrot veže a jemné ozdoby sú rekonštrukciou.',
  2166: 'Sken zachytáva 25 m vysokú javiskovú vežu Domu kultúry. Rozstup deliacich prvkov na presklení je odhadnutý.',
  2119: 'Výšky šiestich stupňov a jadra na Daxnerovom námestí vychádzajú zo skenu. Presný raster otvorov zostáva odhadom.',
  2178:'Pre Tatru sme z leteckých meraní odvodili štyri krídla strechy, priečny štít a nízke zastrešenie dvora. Priečelie vychádza z uličných záberov.',
  4516:'Letecký sken ukazuje hlavné krídlo, nižšiu prístavbu a nadstavbu na streche. Členenie okien a dverí je odhadnuté.',
  2228:'Nad budovou na Daxnerovom námestí je podľa leteckého skenu sedlová strecha. Okná a dvere sú odhadnuté.',
  917: 'Predajňa potravín na Rybárskej má plochú strechu a krytý vstup vpravo. Podkladom sú dve fotografie bočných stien, LiDAR, ortofotomapa a výška 5 m zo ZBGIS. Presná grafika označenia a delenie vstupného skla sú odhady.',
  4003: 'Hľadisko má päť sektorov a 28 radov podľa ortofotomapy. Výšky stupňov sú odhad. Reklamné plochy pri Cukrovarskej čakajú na čitateľnú grafiku.',
  5942: 'Reštaurácia bola identifikovaná podľa miestnej informácie. Výška pochádza zo ZBGIS, presklenie z farebného skenu. Nápis a vybavenie sú ilustračné.',
  4042: 'Strechy pri kurtoch a polohy solárnych panelov vychádzajú z ortofotomapy. Údaje o strednej časti fasády sú neúplné.',
  2059: 'Presklenie, terasa a drevený pás vychádzajú z farebného skenu. Priradenie k hlásenej snímke pri garážach je pravdepodobné. Zadné otvory a nápis sú odhadnuté.',
  4230: 'V skene sú štyri otvorené umývacie boxy a stredná uzavretá časť. Príjazd je posunutý do voľnej osi prvého boxu.',
  5783: 'Tri časti na parcele 833/70 tvoria jeden dom dlhý približne 109 m. Podľa bodov LiDAR má šesť strešných strojovní. Tvary antén nad krajnou strojovňou sú odhadnuté.',
  2321: 'Na P. Hostinského 1037 vidno v skene dve strešné roviny s hrebeňom vo výške približne 17,5 m. Výška zo ZBGIS je nižšia.',
  2377: 'Prejazdy skenera sa výškovo rozchádzajú asi o štyri metre. Model zachováva výšku zo ZBGIS.',
  2381: 'Strecha siaha približne do 13,7 m. Vrchol modelu zahŕňa aj stožiar, ktorý siaha do 21,17 m.',
  2487: 'Vyššie krídlo má hrebeň vo výške 17,49 m. Do výšky modelu sa započítava aj anténa nad týmto krídlom.',
  3333: 'Atika je vo výške 15,13 m. Výšku modelu 21,67 m určuje stožiar na streche. Údaj zo ZBGIS je bližšie k výške atiky.',
  3860: 'Sken zachytáva nad časťou nižšej strechy samostatnú úzku nadstavbu. Údaj zo ZBGIS sa od výšky jej vrcholu líši.',
  922: 'Na Rybárskej je nad vyvýšeným suterénom päť podlaží. Susedné sekcie opakujú rovnaký rozstup okien a balkónov.',
  2020: 'Vyššie body ležia na štíte reformovaného kostola, ktorý presahuje nad tento dom. Hrebeň domu zostáva vo výške 12,8 m.',
  2099: 'Štít pri veži je v skene viditeľný aj nad susedným domom na Hlavnom námestí 16A. Polohu veže a presah štítu určuje sken.',
  2182: 'Rímsa na Hatvaniho je vo výške 11,6 m. Vrchol nárožnej vežičky je približne 20,55 m nad základňou. Okná aj balkón majú vlastnú geometriu.',
  2606: 'Sken zachytáva odkvap pri 4,2 m a strechu do výšky 5,48 m. V ZBGIS sú uvedené 2 m. V modeli má prednosť sken.',
  2924: 'Sken zachytáva dve podlažia. Odkvap je vo výške 8,18 m a hrebeň približne 11,28 m nad ulicou.',
  3124: 'Hrebeň strechy má 15,1 m. Nad ním sken zachytil úzku konštrukciu do výšky 21,3 m. Tvar stožiara a priečok je odhad.',
  6057: 'Sken a pôdorys zo ZBGIS zachytávajú aj zadné krídlo. Časť nádvoria a zadnej fasády je rekonštrukcia podľa okolitých častí budovy.'
};
for (const [id,delta] of [[2229,4.4],[2230,4.1],[2231,4.5],[2232,4],[2233,4.2]]) {
  observations[id]='Na Malohontskej sme na strešnom plechu namerali medzi prejazdmi rozdiel približne '+unit(delta,'m')+'. V skene je zdvojená aj vozovka. Model vychádza z prejazdu, ktorý lepšie zodpovedá terénu.';
}
for (const id of [2309,2310,2350]) {
  observations[id]='Oba dlhé domy na Sídlisku Rimava majú osem podlaží a rovnaký raster fasády. Časti 2309 a 2310 sú spojené. Polohy nástupov vychádzajú z bodov pri teréne. Počet schodov a podrobnosti zábradlia sú odhadnuté.';
}
for (const [ids,note] of [
  [[572, 583, 1163, 1294, 1301, 1330, 1533, 1674, 1786, 1947, 2012, 2049, 2102, 2123, 2137, 2329, 2330, 2478, 2540, 2595, 2632, 2904, 3040, 3061, 3068, 3089, 3092, 3189, 3245, 3495, 3497, 3544, 3568, 3701, 3708, 3711, 3729, 3783, 3924, 3937, 3942, 3961, 4015, 4030, 4315, 4338, 4365, 4367, 4394, 4404, 4414, 4419, 4660, 4662, 4665, 4667, 4670, 4671, 4717, 4725, 4726, 4742, 4746, 4762, 4768, 4853, 4874, 4919, 5365, 5376, 5378, 5564, 5608, 5670, 5706, 5810, 5817, 5838, 5849, 5879, 5890, 5990, 5999, 6011, 6027, 6050],"V kolmých rezoch sú vysoké body rozptýlené, nezodpovedajú súvislej rovine strechy."],
  [[599, 2139, 2753, 4401, 4454, 5847],"Úzke oddelené línie alebo skupiny nad strechou, pravdepodobne vedenie. Samotná farba bodov na potvrdenie nestačí."],
  [[1109, 1366, 2045, 3987, 5835, 5869],"Len časť konštrukcie alebo úzka línia. Chýba spoľahlivá výška okraja alebo rozsah hlavnej strechy."],
  [[1351],"Úzky šikmý pás nad prístavbou, nejednoznačná príslušnosť k susedným objektom."],
  [[1447, 2815],"Spojitý nízky sklon v oboch rezoch, na ortofotomape jedna súvislá šikmá plocha."],
  [[1603],"Šikmý pás iba na strane od ulice. Zakrytý stred a rub sú odhadnuté s hornou hranicou 4,66 m."],
  [[1742],"Na styku s 1755 pokračuje šikmá strecha. Použitý nižší pás, horný smerovo zhodný zostal v audite."],
  [[1865],"Červená strecha pokračuje od domu 1667. Meraná predná rovina, odvodená rubová strana."],
  [[1914, 1916, 1917, 1919, 1922, 1926, 1927, 1928, 1929, 1930, 1932, 5057],"Viac pásov s rovnakým sklonom v rôznych výškach. V modeli je už nižší, pri zemi registrovaný pás."],
  [[1924, 1925],"Okrem druhého prechodu nad rovnakou strechou sú v reze body koruny."],
  [[2416],"Vysoké oddelené zvislé útvary. HRES ukazuje technické objekty, nie samostatnú presvedčivú strešnú rovinu."],
  [[2833, 4838, 5957, 5973],"Registrované sklony, hrebeň prispôsobený obrysu na ortofotomape, odvrátené časti sú približné."],
  [[3166, 5974],"Vyššia vrstva je na okraji smerom k susednému domu, odlišný sklon od nižšej garáže."],
  [[5286],"Dva rovnobežné pásy s rozstupom približne 1 m, bez rozhodujúceho dôkazu o správnej výške."],
  [[5299, 5704],"Štíhly zvislý útvar nad plochou časti strechy."],
  [[5435],"Vedenie nad prístavbou netvorí strechu. Použitá nižšia súvislá šikmá plocha."],
  [[5713],"Časti v rozličných výškach 1,7 / 3,8 / 5,2 m. HRES ukazuje segmenty, bodový záznam končí pred časťou pôdorysu. Neextrudovať na jednotnú výšku."],
]) for (const id of ids) observations[id] ??= note;
for(const id of [2804,2814,2816,2822]){
  observations[id]='Na Trhovom námestí sú v skene dve podobne sklonené strešné plochy približne päť metrov nad sebou. Model vychádza z nižšej vrstvy. Príčina posunu medzi meraniami zostáva otvorená.';
}
for(const [id,note] of Object.entries({
  "4711": "Na Gorkého vidno tri obytné podlažia. Vstupy a okná sú rozmiestnené podľa stien 0 a 2.",
  "854": "Plechová strecha sa zalamuje spolu s pôdorysom. Stena 13 má podľa záberu plnú bordovú plochu.",
  "3324": "Úprava vychádza zo stien 2, 4, 10, 11 a 15. Farba nezachytenej zadnej časti je stále odhad.",
  "2198": "Na pošte je nižšie krídlo, brána do dvora a vyššia východná časť. Letecké meranie pokrýva približne 72 % pôdorysu.",
  "2147": "Na priečelí sú dve obytné podlažia, zapustená lodžia a nízke suterénne okná.",
  "2596": "Sken školy ukazuje dva súvislé rady okien za tromi výbežkami pôdorysu. V miestach výbežkov vidno dlažbu.",
  "4137": "Šesť síl a horná časť dosahujú podľa skenu výšky od 44,61 do 48,20 m. Nízke priľahlé haly majú približne 6,62 m.",
  "3509": "Nad malým pôdorysom je úzky stožiar. Vrchol v skene je približne 40,54 m nad základňou.",
  "3039": "Na vstupnej strane sú mreža, dvere, vonkajšie schody a zábradlie. Stupne sú prispôsobené terénu.",
  "3082": "Západné krídlo a spojovacia časť sú nižšie než dvojpodlažné učebne. Za stromami je rozstup okien odvodený z viditeľnej časti.",
  "1339": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 67 z 142 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (150 bodov). Zachytený úsek meria približne 31,0 m.",
  "1340": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 26 z 41 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (90 bodov). Zachytený úsek meria približne 25,0 m.",
  "1341": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 61 z 140 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (215 bodov). Zachytený úsek meria približne 31,5 m.",
  "1346": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 26 z 66 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (51 bodov). Zachytený úsek meria približne 25,5 m.",
  "1613": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 58 z 95 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (165 bodov). Zachytený úsek meria približne 24,2 m.",
  "2139": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 27 z 28 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (30 bodov). Zachytený úsek meria približne 13,3 m.",
  "2390": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 29 z 95 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (25 bodov). Zachytený úsek meria približne 11,7 m.",
  "2990": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 59 z 117 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (19 bodov). Zachytený úsek meria približne 22,9 m.",
  "3051": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 14 z 244 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (39 bodov). Zachytený úsek meria približne 17,6 m.",
  "4401": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 24 z 39 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (40 bodov). Zachytený úsek meria približne 12,1 m.",
  "4454": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 39 z 47 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (56 bodov). Zachytený úsek meria približne 12,8 m.",
  "4907": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 67 z 123 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (102 bodov). Zachytený úsek meria približne 47,9 m.",
  "4928": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 21 z 132 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (78 bodov). Zachytený úsek meria približne 21,6 m.",
  "5070": "Do vzdialenosti 20 cm od jednej priamky spadá aspoň 45 z 314 vyšších bodov. Rovnaký smer potvrdzuje aj sken mimo pôdorysu (78 bodov). Zachytený úsek meria približne 27,3 m."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "5348": "Fotografia zachytáva spodný rad troch úzkych okien a vstup. Sken dokladá ďalšie okná nad nimi a rímsu pri 10 m. Sklon zadnej strany strechy je odvodený z uličnej strany.",
  "2811": "Na snímke 2811_7 vidno šesť osí na poschodí, nižšie okná a dva vchody. Prístavba má samostatnú nižšiu strechu.",
  "6364": "Dve strešné nadstavby a tmavé pásy krytiny sú zachytené v skene a na leteckej snímke. Výška vrcholu a údaj z registra sa rozchádzajú.",
  "6437": "Sken ukazuje zalomenú sedlovú strechu a vyššie jadro. Rozdiel voči výške z registra zostáva otvorený.",
  "6333": "Prostredná hala má vlastnú sedlovú strechu.",
  "6385": "V prednej strešnej rovine vidno dva vikiere.",
  "6353": "Na svetlej krytine je plytký zlom. Sklon zakrytej časti je odhad.",
  "6185": "Na krajnej streche sú dva tmavé panely a výduchy.",
  "6497": "Ortofotografia zachytáva zemné práce a neskorší sken časť nosnej konštrukcie. Výška dokončenej strechy zostáva neoverená.",
  "2192": "Tri výstupy nad strechu vidno zhora. Výšky dvoch mimo leteckého skenu sú odvodené z tretieho.",
  "2201": "Na leteckej snímke je šesť výstupov. Časti mimo skenu sú výškovo odvodené zo zmeraných častí.",
  "2203": "Valbovú strechu a šesť výstupkov potvrdzuje ortofotografia. Výškový profil nepokrytého konca vychádza z opačného konca.",
  "3124": "Na streche nad bočným krídlom ostáva anténa vo výške 21,31 m.",
  "3144": "Letecký sken a ortofotografia ukazujú osemhrannú nadstavbu.",
  "3147": "Na hlavnej streche je deväť vikierov v troch skupinách. Členenie ich okien sa zo skenu nedá potvrdiť.",
  "4518": "Hrebeň školy dosahuje 13,29 m. Obe bočné krídla sú nižšie.",
  "4417": "Ortofotografia ukazuje záhon s kríkmi pred bytovkou. Kolízie sú obmedzené na výsadbu.",
  "4494": "Plocha pred domom má nízky obrubník a rad kríkov. Priestor medzi oboma záhonmi zostáva priechodný.",
  "4043": "Zábery stien 0 a 2 ukazujú mriežkové vráta rozvodne a dve menšie vetracie mriežky. Stena 1 je plná.",
  "4107": "Na ortofotografii haly sú tri pásy svetlíkov. Sken zachytáva výšku dvoch z nich, tretí má rovnaký profil.",
  "4120": "V mieste zmeny výšky fasády má strecha dva stupne vo výškach 7,81 a 11,16 m. Nadstavba siaha po 12,79 m.",
  "5123": "V mieste zmeny farby plechu sa strecha znižuje o približne 1,4 m."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "5348": "Členenie prízemia vychádza z fotografie. Dve horné okná vychádzajú zo skenu nad horným okrajom záberu.",
  "6057": "Na Čiernom orlovi je podľa merania a ortofotografie 19 komínových telies. Vrchol najvyššieho je 20,08 m nad základňou.",
  "3055": "Uličná stena sporiteľne je približne o 2,4 m ďalej od chodníka, než ukazoval predošlý model. Overené v uličnom aj leteckom skene.",
  "2168": "Sklenený pavilón má oblúkovú strechu odvodenú z leteckých meraní.",
  "2182": "Tvar strechy na rohu vychádza z leteckého skenu. Členenie fasády si vyžaduje samostatnú kontrolu.",
  "1223": "Hlavná hala zimného štadióna má zníženú prístavbu. Zakryté úseky sú doplnené podľa viditeľných častí.",
  "2377": "Na štyroch stenách sken potvrdil 29 balkónov. Na niektorých osiach sú len na každom druhom podlaží. Okná zachovávajú pravidelný rozstup.",
  "4045": "Na Cukrovarskej je päť obytných radov nad suterénom. Suterénne okná ustupujú vonkajším schodom.",
  "4885": "Na Gorkého je nad nízkymi suterénnymi oknami päť obytných podlaží.",
  "4347": "Na dlhých stenách Železničnej sú štyri osi balkónov. Štít je členený odlišne.",
  "3341": "Sken na Družstevnej potvrdzuje dva rady bežných okien nad soklom.",
  "2383": "Uličná strana má vľavo vysoké presklenie. Na zadnej stene je úzky pás horných okien.",
  "2812": "Na streche nad stenou 9 je široký vikier so štyrmi zvislými a dvoma trojuholníkovými oknami.",
  "6535": "Hala na parcele 2830/15 bola doplnená podľa skenu a ortofotografie. V registri stavieb nie je výška. Vnútorné rozdelenie pri krajných častiach je približné.",
  "5798": "Krajná časť haly na parcele 2830/15. Pôvodný obrys z registra je zachovaný na porovnanie.",
  "5809": "Krajná časť haly na parcele 2830/15. Pôvodný obrys z registra je zachovaný na porovnanie."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "4049": "Evanjelický kostol má pôdorys so 42 vrcholmi. Poloha veže a oboch bočných krídel sa zmenila podľa obrysu stavby. Vrchol veže je 46,94 m nad základňou.",
  "2133": "Nad obchodným priestorom je atika vo výške 5,3 m a antény do 7,8 m. Uličný sken má pri zemi výškový posun. Na jeho základe sme nezvýšili celý objekt.",
  "2351": "Teátrium má odlíšené vstupné priečelie a bočné okná, atiku vo výške 5,42 m a samostatnú anténu nad ňou.",
  "3213": "Na priečelí Záboja sa opakuje päť radov po ôsmich oknách. Výška terénu sa medzi vrstvami skenu a modelom líši o niekoľko metrov. Stavba má atiku vo výške 19,2 m.",
  "3868": "Mimesis má dve sedlové strechy, červené čelo a šesť skupín okien. Polohu hrebeňov sme porovnali s ortofotom.",
  "3897": "Vyššie krídlo STK vedie cez celú šírku zadnej časti. Nižší trakt má mierny sklon strechy. Na boku sú brány.",
  "3849": "Pôdorys prístrešku nezahŕňa zeleň v zadnej časti parcely. Dva rady po sedem stĺpov a vnútorná zástena majú vlastné kolízie. Svetlá výška pri nosníku je 3,84 m.",
  "3208": "Na hlavnej fasáde je zasklený pás s pätnástimi poľami. Pri kraji je rohový vstup a na bočnej stene ďalšie dvere. Výškový rozdiel v skene zostáva otvorený.",
  "3836": "Úroveň odkvapu určuje rovný pás v skene. Brána s presahom nad otvorom je široká 4,53 m.",
  "2378": "Na Hostinského 32 až 36 je šesť obytných radov nad suterénom. Červený pás pri streche obopína horný rad okien.",
  "2379": "Päť obytných radov nad suterénom a valbová strecha podľa ortofota a skenu kratšej strany.",
  "2376": "V skene sa objavujú dva výškové profily. Osem obytných radov zodpovedá nižšiemu odkvapu a vrcholu ZBGIS.",
  "3081": "Na Dobšinského 36 a 38 zostávajú dve vystupujúce šachty bez okien. Na obytných stenách sa opakuje osem radov.",
  "5362": "Na dlhšej strane nemocničnej budovy sa opakujú tri rady po ôsmich oknách. Zadná časť má samostatnú zvýšenú strechu.",
  "2404": "Strecha má tri krídla so stredovým traktom. Na miestach, kde uličný sken nevidí na hrebeň, ide o približný tvar.",
  "2472": "Na Hurbanovej 15 je len jedno podlažie s valbovou strechou. Bočné steny výstupku sú plné, centrálne okno má úzke bočné časti.",
  "3037": "Na západnej stene sa opakujú dva pásy po dvanástich častiach. Šírky otvorov a poloha medziokenného pásu vychádzajú zo skenu.",
  "1484": "Na Letnej 8 sú pred fasádou dva vikiere, nižší odkvap a presah strechy. Úzke okno na bočnej stene patrí do štítu.",
  "4931": "Štvorhranná veža má vlastnú vyvýšenú strechu. Vrchol je vo výške 13,08 m nad základňou.",
  "2623": "Na troch stenách Tržnej 1 boli odstránené pravidelne opakované okná, ktoré v meraní chýbali.",
  "2511": "Na Tompovej 25 boli obnovené dve dvojice okien podľa polohy otvorov v skene.",
  "1171": "Na Okružnej 23F pribudli horné okná na pôvodne plnej časti steny."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "3078": "Na rohu Námestia M. Tompu a J. Fábryho sú dva samostatné štíty. Výška odkvapu ostala 7,38 m, hrebeň dosahuje 12,08 m. Dvorová časť je sčasti odvodená z ortofota.",
  "4752": "Na Gorkého 7 má vysunuté nárožie dve horné okná. Nízke krídla majú odkvap vo výške 5,81 m. Nadstavba je samostatná.",
  "4738": "Sken ukazuje dve podlažia. Vrchol štítu je vo výške 15,16 m nad základňou. Usporiadanie siedmich okien a vstupu vychádza z merania steny.",
  "4928": "Na Železničnej 39 je uličný odkvap vo výške približne 6,8 m. Dvorový trakt je nižší. Výšku otvorov sme zachovali aj po úprave strechy.",
  "4911": "Na Kraskovej 2 je nad strechou samostatná nadstavba. Na dlhej stene je pás so sedemnástimi oknami a na ďalšej stene presklenie.",
  "5139": "Dve podlažia a plochá strecha so štyrmi komínmi vychádzajú zo skenu a ortofota.",
  "5551": "Pôdorys v tvare L na Šibeničnom vrchu má valbovú strechu s dvoma krídlami.",
  "3666": "Na strane obrátenej k ulici je štít, vzadu je valba. Rozdiel oproti referenčnej výške v registri zostáva na kontrolu.",
  "1617": "Nízka sedlová strecha má odkvap vo výške 6,71 m a hrebeň vo výške 8,02 m. Na stene je brána.",
  "4051": "Nad plochou strechou vo výške 6,72 m sa týčia dva samostatné kovové vývody. Najvyšší bod je 13,23 m nad základňou.",
  "942": "Tri vyššie časti majú dve nízke spojovacie krídla a koncovú vežu. Rozdiely výšok sú viditeľné v rezoch skenom.",
  "1796": "Plochá strecha vo výške 6,09 m vychádza zo skenu a ortofota.",
  "2559": "Výškový zlom je vo vzdialenosti 25,7 m od rohu. Dve jazdy sa vo výške rozchádzajú. Model vychádza z nižšieho prejazdu.",
  "3049": "Na streche sú dva pozdĺžne pásy svetlíkov s dĺžkou približne 27 m. Referenčná výška budovy sa nezmenila.",
  "4086": "Haly majú odstupňované strechy podľa priečnych rezov. Na vzdialenej strane je pokračovanie strešnej roviny odvodené z ortofota. Výšku dvoch komínov vo dvore sken nepotvrdil.",
  "4605": "Na K. Mikszátha 51 až 55 sú tri páry krátkych okien na medzipodestách. Na streche je sedem komínov a dve antény podľa skenu.",
  "3324": "Snímky a bočné rezy ukazujú desať obytných radov nad malými vetracími oknami. Lodžie majú farebné trojuholníkové prvky.",
  "2202": "Na Jánošíkovej 16 a 18 sú tri obytné podlažia so samostatnými suterénnymi oknami.",
  "2796": "Obe samostatné krídla majú rozdielne pásy omietky podľa snímok.",
  "6385": "Dva prejazdy skenera sa líšia nadmorskou výškou, zhodujú sa však v sklone strechy. Model používa sklon 0,73 m na meter. Oba vikiere aj výška hrebeňa zostali zachované."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "6": "Na Okružnej vedie vonkajšie schodisko k podeste vo výške 4,31 m. Model má zábradlie, otvory pod schodmi a samostatnú kolíziu.",
  "868": "Vyššie podlažie vidno v celom priečnom reze skenu. Priečelie má po oprave 11 okien a odkvap vo výške 9,82 m.",
  "908": "V odsadenom priečelí plavárne sú dve úrovne zasklenia. Rozdelenie vychádza zo záberu 908_18 a farebných bodov.",
  "937": "Rozmiestnenie brán dielne vychádza z fotografie 937_3 a skenu. Na rade je sedem brán.",
  "1725": "Na stene 5 majú štyri spodné polia iné členenie ako horné. Rozmery sú odčítané zo skenu.",
  "1920": "Pri 17 záberoch spoločného radu sa poloha kamery postupne rozchádza s osami brán. Šírka jednodielnej brány je odhadnutá na 2,44 m z rozstupov deliacich pilierov. Odtiene a nízke kľučky vychádzajú zo záberov.",
  "2483": "Priečne rezy ukazujú dve výšky krídel. Štyri rady okien sa v nižšom krídle menia na tri. Obe časti majú rovnaký identifikátor budovy.",
  "2484": "Tri a štyri rady okien vychádzajú z rôznych výšok krídel na Družstevnej.",
  "2486": "V nižšom krídle sú tri rady okien. Na vyššom krídle pokračuje pravidelný raster cez štyri podlažia.",
  "2487": "Dve výšky krídel podľa skenu. Spodný rad má technické okná.",
  "2597": "Na Školskej 26 a 28 sú pod tromi radmi bytových okien menšie okná suterénu. Dva vchody sú oddelené od balkónov.",
  "2602": "Šírka stredných okien sa líši od krajných. Poloha zadného vstupu je odhad.",
  "2605": "Upravené šírky a rozstupy okien. Poloha zadného vstupu je odhad.",
  "2607": "Mriežka vychádza zo záberu priečelia. Poloha zadného vstupu je odhad.",
  "2813": "Na Trhovom námestí 826/2 má brána zasklený nadsvetlík. Členenie okien a dva strešné profily vychádzajú z fotografie a prierezov skenu. Časť bodov nad strechou ostáva na kontrolu.",
  "2816": "Podľa registrovaných záberov je opravené členenie okien a otvoru s nadsvetlíkom. Za hrebeňom je sklon odvodený z ortofota.",
  "3050": "Podľa dvoch rezov skenu dosahujú obe vonkajšie schodiská výšku približne 1,62 m. Nad soklom je päť radov okien a na streche dve samostatné nadstavby.",
  "3852": "Sken ukazuje tri rady okien medzi červenými pásmi. Úroveň odkvapu 10,52 m je odhad po odčítaní lokálneho terénu.",
  "3937": "Na dvoch stranách sú viditeľné tabule. Text je nečitateľný, preto sú v modeli len ich plochy a skrinka.",
  "3943": "Dve samostatné jazdy ukazujú spád 0,287 a 0,288 m na meter. Poloha steny vychádza z jazdy Západ 4, ktorá sedí s pôdorysom. Druhá je posunutá približne o 6,7 m. Na stene 4 sú tri zmerané okná. Zadný sklon je odhad.",
  "3995": "Spád strechy 0,355 a 0,356 m na meter potvrdzujú dva prejazdy skenera. Za hrebeňom je sklon odvodený. Nad strechou zostali body z ďalšej výškovej vrstvy.",
  "4048": "Na Cukrovarskej 43 má stena 9 štyri okná. Pôvodný profil prekrýval posledné okno.",
  "4188": "Pozdĺž dielne je dvadsať farebne odlíšených brán. Priečny rez strechy má sedlový tvar.",
  "4858": "Na stene 2 sú dve okná a samostatný vchod. Rozmiestnenie vychádza z fotografie 4858_2.",
  "4874": "Na bočnej stene sú dva vysoko umiestnené otvory. Prvý má mriežku. Zvyšok steny čiastočne zakrýva vegetácia.",
  "5149": "Pás okien a výška brány vychádzajú z lokálneho rozdielu 0,84 m medzi skenom a terénom. Horná hrana strechy ostáva vo výške 9,87 m.",
  "5579": "Na fotografii 5579_0 je plné čelo s vertikálnym nápisom HOTEL. Písmená a farebný pás sú vytvorené samostatne."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2321": "Štyri obytné rady, samostatné malé okná suterénu, sedem dverí s troma stupňami. Presné rozmery zábradlí a schodov sú odhadnuté. Hrebeň podľa skenu siaha do 17,51 m. Rozpor s evidovanou výškou 11,89 m zostáva otvorený.",
  "2203": "Šesť zvýšených vstupov pod schodiskovým pásom. Nástupné ramená vychádzajú zo zameraných rezov na _40 a _42. Presné rozmery zábradlí a schodov sú odhadnuté.",
  "2374": "Dvadsať zvislých osí s rozstupom 1,8 m nad preskleným prízemím. Presné rozmery zábradlí a schodov sú odhadnuté.",
  "3326": "Veža s desiatimi obytnými podlažiami. Samostatný strešný objekt do 33,39 m. Presné rozmery zábradlí a schodov sú odhadnuté.",
  "3328": "19 osí, štyri zvislé línie balkónov a tri vchody na každý blok. Úzky stredový rad okien na štíte. Presné rozmery zábradlí a schodov sú odhadnuté.",
  "3331": "19 osí, štyri zvislé línie balkónov a tri vchody na každý blok. Úzky stredový rad okien na štíte. Presné rozmery zábradlí a schodov sú odhadnuté.",
  "3334": "19 osí, štyri zvislé línie balkónov a tri vchody na každý blok. Úzky stredový rad okien na štíte. Presné rozmery zábradlí a schodov sú odhadnuté.",
  "1052": "Tri rady, červené medziokenné pásy a valbová strecha. Presné rozmery zábradlí a schodov sú odhadnuté.",
  "2587": "Dva zapustené presklené pásy a dva samostatné vstupy. Presné rozmery zábradlí a schodov sú odhadnuté.",
  "4481": "Tri zóny okien s medziposchodím a zeleným pásom. Presné rozmery zábradlí a schodov sú odhadnuté.",
  "2794": "Pätnásť osí na hlavnej stene, tri na boku. Presné rozmery zábradlí a schodov sú odhadnuté.",
  "5065": "Presklený parter okolo vstupu na Železničnej 8. Presné rozmery zábradlí a schodov sú odhadnuté.",
  "5077": "Na A. Markuša pribudli okná horného podlažia podľa skenu.",
  "5100": "Na A. Markuša pribudli okná horného podlažia podľa skenu.",
  "5103": "Na A. Markuša pribudli okná horného podlažia podľa skenu.",
  "5108": "Na A. Markuša pribudli okná horného podlažia podľa skenu.",
  "2405": "Na nemocničnom krídle je rozlíšených 29 otvorov a upravený profil strechy.",
  "2564": "Na priečelí pribudol balkón podľa podkladov z ulice.",
  "2910": "Na školskej budove sú dva slepé oblúky podľa fotografií. Hĺbka členenia je odhad.",
  "4656": "Na stene 3 je dvanásť okien v štyroch radoch.",
  "3044": "Na stenách 1 a 3 sú upravené prístrešky podľa fotografií.",
  "1401": "Vyššie umiestnené okná, dve brány a delená strecha podľa skenu.",
  "2872": "Na ortofotomape vidno plytké sedlo. Sklon je odhadnutý.",
  "4122": "Na ortofotomape vidno plytké sedlo. Sklon je odhadnutý.",
  "3221": "Nízke krídlo a vysunutý vyšší hrebeň. Časť obvodu zakrývajú stromy.",
  "4087": "Tri ploché diely strechy v rôznych výškach. Časť obvodu zakrývajú stromy.",
  "6346": "Na Sobôtke sú v dvoch prejazdoch skenera viditeľné tri široké otvory a jedenásť úzkych okien. Odtiene a výška parapetu sú odhadnuté.",
  "5684": "Ortofoto a 993 bodov pri zemi vo vnútri obrysu podporujú otvorenú plochu s dvomi úsekmi oplotenia. Evidencia stavby v registri ostáva zachovaná. Nadzemná časť potrebuje terénne overenie.",
  "5713": "Pultová strecha s výškou 3,77 m a zníženými koncami.",
  "5706": "Horná hrana 3,43 m. Zadná časť sklonu je odhad.",
  "5835": "Červená sedlová strecha a bočné prestrešenie. Sken siaha do výšky 6,64 m.",
  "1061": "Stena 7 má upravené otvory podľa fotografie a skenu. Zadný sklon je odhadnutý.",
  "1684": "Stena 8 má upravené otvory podľa fotografie a skenu.",
  "1698": "Stena 6 má upravené otvory podľa fotografie a skenu. Stena 5 má upravené otvory podľa farebného mračna bodov.",
  "3046": "Stena 0 má upravené otvory podľa fotografie a skenu. Stena 4 má upravené otvory podľa fotografie a skenu. Stena 8 má upravené otvory podľa fotografie a skenu. Stena 5 má upravené otvory podľa farebného mračna bodov.",
  "3086": "Stena 3 má upravené otvory podľa fotografie a skenu.",
  "1484": "Stena 5 má upravené otvory podľa fotografie a skenu.",
  "4831": "Stena 0 má upravené otvory podľa fotografie a skenu.",
  "4936": "Stena 0 má upravené otvory podľa fotografie a skenu.",
  "1156": "Stena 5 má upravené otvory podľa farebného mračna bodov. Stena 4 má upravené otvory podľa farebného mračna bodov. Stena 8 má upravené otvory podľa farebného mračna bodov.",
  "1949": "Stena 0 má upravené otvory podľa farebného mračna bodov. Stena 2 má upravené otvory podľa farebného mračna bodov.",
  "2470": "Stena 2 má upravené otvory podľa farebného mračna bodov.",
  "1758": "Stena 6 má upravené otvory podľa farebného mračna bodov.",
  "2757": "Stena 6 má upravené otvory podľa farebného mračna bodov.",
  "1143": "Stena 0 má upravené otvory podľa farebného mračna bodov.",
  "6075": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6093": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6094": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6097": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6098": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6108": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6115": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6123": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6124": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6138": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6145": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6148": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6149": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6162": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6163": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6168": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6180": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6181": "Sklon nadväzuje na susedné garáže. Tento diel nemá dostatok samostatných bodov.",
  "6199": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6200": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6206": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6210": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6215": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6220": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6230": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6231": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6247": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6259": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6261": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6282": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6283": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6288": "Sklon nadväzuje na susedné garáže. Tento diel nemá dostatok samostatných bodov.",
  "6289": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6294": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6298": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6299": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6305": "Sklon nadväzuje na susedné garáže. Tento diel nemá dostatok samostatných bodov.",
  "6307": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6310": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6315": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6326": "Sklon nadväzuje na susedné garáže. Tento diel nemá dostatok samostatných bodov.",
  "6334": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6336": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6347": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6365": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6366": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6376": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6379": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6388": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6394": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6399": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6401": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6407": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6412": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6421": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6435": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6443": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6448": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6457": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6459": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6472": "Sklon nadväzuje na susedné garáže. Tento diel nemá dostatok samostatných bodov.",
  "6473": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6515": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6516": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6517": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6518": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6519": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6520": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6521": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6522": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6523": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6524": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6525": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6526": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6527": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6528": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6529": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6530": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6531": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6532": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "6533": "Sklon strechy a napojenie na susedné garáže vychádzajú zo samostatného merania radu na Západe.",
  "16": "Tvar strechy bol upravený podľa dostupných meraní. Sklony mimo dosahu skenera sú odhad.",
  "838": "Tvar strechy bol upravený podľa dostupných meraní. Sklony mimo dosahu skenera sú odhad.",
  "1828": "Tvar strechy bol upravený podľa dostupných meraní. Sklony mimo dosahu skenera sú odhad.",
  "5045": "Tvar strechy bol upravený podľa dostupných meraní. Sklony mimo dosahu skenera sú odhad.",
  "2457": "Tvar strechy bol upravený podľa dostupných meraní. Sklony mimo dosahu skenera sú odhad.",
  "2385": "Tvar strechy bol upravený podľa dostupných meraní. Sklony mimo dosahu skenera sú odhad.",
  "5071": "Tvar strechy bol upravený podľa dostupných meraní. Sklony mimo dosahu skenera sú odhad.",
  "3237": "Tvar strechy bol upravený podľa dostupných meraní. Sklony mimo dosahu skenera sú odhad.",
  "4540": "Tvar strechy bol upravený podľa dostupných meraní. Sklony mimo dosahu skenera sú odhad.",
  "4567": "Tvar strechy bol upravený podľa dostupných meraní. Sklony mimo dosahu skenera sú odhad.",
  "1145": "Upravené členenie priečelia podľa zamerania stien č. 7. Rozmery rámov sú odhadnuté.",
  "3716": "Upravené členenie priečelia podľa zamerania stien č. 1, 4. Rozmery rámov sú odhadnuté.",
  "3301": "Upravené členenie priečelia podľa zamerania stien č. 1, 3. Rozmery rámov sú odhadnuté.",
  "1607": "Upravené členenie priečelia podľa zamerania stien č. 2. Rozmery rámov sú odhadnuté.",
  "1608": "Upravené členenie priečelia podľa zamerania stien č. 1. Rozmery rámov sú odhadnuté.",
  "4271": "Upravené členenie priečelia podľa zamerania stien č. 0, 1. Rozmery rámov sú odhadnuté.",
  "4753": "Upravené členenie priečelia podľa zamerania stien č. 3, 5. Rozmery rámov sú odhadnuté.",
  "5266": "Upravené členenie priečelia podľa zamerania stien č. 1, 4. Rozmery rámov sú odhadnuté.",
  "1812": "Upravené členenie priečelia podľa zamerania stien č. 2, 7. Rozmery rámov sú odhadnuté.",
  "5054": "Upravené členenie priečelia podľa zamerania stien č. 1. Rozmery rámov sú odhadnuté.",
  "1593": "Upravené členenie priečelia podľa zamerania stien č. 2, 3. Rozmery rámov sú odhadnuté.",
  "4926": "Upravené členenie priečelia podľa zamerania stien č. 1, 3. Rozmery rámov sú odhadnuté."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "30": "Zameraný profil strechy s hrebeňom 9,33 m. Časť sklonov mimo dosahu skenera je odhadnutá. Stena 1 má upravené otvory podľa rezov mračnom bodov.",
  "1128": "Zameraný profil strechy s hrebeňom 7,00 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "1393": "Zameraný profil strechy s hrebeňom 9,25 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "1503": "Zameraný profil strechy s hrebeňom 5,75 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "1570": "Zameraný profil strechy s hrebeňom 9,19 m. Časť sklonov mimo dosahu skenera je odhadnutá. Stena 2 má upravené otvory podľa rezov mračnom bodov.",
  "1602": "Zameraný profil strechy s hrebeňom 7,74 m. Časť sklonov mimo dosahu skenera je odhadnutá. Stena 0 má upravené otvory podľa rezov mračnom bodov.",
  "2042": "Zameraný profil strechy s hrebeňom 8,33 m. Časť sklonov mimo dosahu skenera je odhadnutá. Stena 5 má upravené otvory podľa rezov mračnom bodov. Stena 1 má upravené otvory podľa skenu a panorámy. Na Novej vidno dve predné a jedno bočné dvojkrídlové okno. Časť prízemia zakrýva stĺp a plot.",
  "2571": "Zameraný profil strechy s hrebeňom 9,37 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "2770": "Zameraný profil strechy s hrebeňom 7,28 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "2806": "Zameraný profil strechy s hrebeňom 11,54 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "2913": "Zameraný profil strechy s hrebeňom 9,53 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "2920": "Zameraný profil strechy s hrebeňom 9,35 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "2921": "Zameraný profil strechy s hrebeňom 9,59 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "2990": "Zameraný profil strechy s hrebeňom 8,97 m. Časť sklonov mimo dosahu skenera je odhadnutá. Členenie na Školskej vychádza z dvoch panorám. Pri dverách je jedno široké okno a tri užšie.",
  "4048": "Zameraný profil strechy s hrebeňom 12,28 m. Časť sklonov mimo dosahu skenera je odhadnutá. Stena 8 má upravené otvory podľa rezov mračnom bodov.",
  "4192": "Zameraný profil strechy s hrebeňom 7,81 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "4301": "Zameraný profil strechy s hrebeňom 9,44 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "4374": "Zameraný profil strechy s hrebeňom 8,85 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "4636": "Zameraný profil strechy s hrebeňom 10,57 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "4943": "Zameraný profil strechy s hrebeňom 9,58 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "4979": "Zameraný profil strechy s hrebeňom 7,68 m. Časť sklonov mimo dosahu skenera je odhadnutá. Stena 1 má upravené otvory podľa rezov mračnom bodov.",
  "4995": "Zameraný profil strechy s hrebeňom 7,81 m. Časť sklonov mimo dosahu skenera je odhadnutá. Stena 7 má upravené otvory podľa rezov mračnom bodov.",
  "5016": "Zameraný profil strechy s hrebeňom 9,34 m. Časť sklonov mimo dosahu skenera je odhadnutá. Stena 10 má upravené otvory podľa rezov mračnom bodov.",
  "5030": "Zameraný profil strechy s hrebeňom 9,34 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "5595": "Zameraný profil strechy s hrebeňom 8,07 m. Časť sklonov mimo dosahu skenera je odhadnutá.",
  "1034": "Stena 4 má upravené otvory podľa rezov mračnom bodov.",
  "1684": "Stena 5 má upravené otvory podľa rezov mračnom bodov. Stena 6 má upravené otvory podľa rezov mračnom bodov.",
  "2470": "Stena 1 má upravené otvory podľa rezov mračnom bodov.",
  "2825": "Stena 4 má upravené otvory podľa rezov mračnom bodov. Stena 1 má upravené otvory podľa skenu a panorámy. Dve širšie okná a samostatný otvor vpravo. Polohu potvrdzuje panoráma Trhového námestia.",
  "3023": "Stena 4 má upravené otvory podľa rezov mračnom bodov.",
  "1156": "Stena 6 má upravené otvory podľa rezov mračnom bodov. Na čele meranie potvrdilo líniu atiky v šestnástich pásoch. Nad profilom sú ešte vysoké úzke útvary, pravdepodobne antény.",
  "4747": "Stena 5 má upravené otvory podľa rezov mračnom bodov. Stena 1 má upravené otvory podľa rezov mračnom bodov.",
  "4749": "Stena 4 má upravené otvory podľa rezov mračnom bodov.",
  "1863": "Stena 1 má upravené otvory podľa skenu a panorámy. Stena 2 má upravené otvory podľa rezov mračnom bodov.",
  "2634": "Stena 7 má upravené otvory podľa skenu a panorámy. Štyri samostatné okná nad parkoviskom, atika siaha do 4,45 m.",
  "2527": "Školská 7 má šesť samostatných dielov strechy vrátane nízkeho vstupu a 42 balkónov. Za stromami je použitý rytmus viditeľnej časti budovy.",
  "4503": "Zvýšený vstup a nájazd podľa fotografie a hĺbky skenu. Sklon používa výšku miestneho terénu.",
  "4801": "Doplnený prístrešok na stĺpoch a balkón. Hrúbka zábradlia je odhadnutá.",
  "3111": "Úprava ríms a parapetov. Dva prejazdy skenera sa vo výške strechy rozchádzajú.",
  "5579": "Na priečelí hotela pribudli podpery a markízy podľa záberov.",
  "2675": "Mládeže 19 má dve dvojkrídlové okná s okrovým lemom. Pôvodná výška okien zostala nezávislá od nového profilu strechy.",
  "2758": "Dvojice okien sú na poschodí bližšie pri sebe. Polvalbová strecha má zadný sklon odvodený z prednej časti.",
  "2136": "Stredný štít má vlastné okno a trojuholníkový otvor. Pri stromoch pomohol druhý pohľad z ulice.",
  "2145": "Pod nižšou strechou je samostatná biela brána s tromi hornými okienkami.",
  "2071": "Nad tmavou bránou vidno otvor v štíte. Spodok brány zakrýva plot, jeho výška vychádza z terénu.",
  "2734": "Na Tržnej je podľa panorámy a 2 138 bodov skenu rozlíšených desať otvorov. Časť prízemia zakrýva živý plot.",
  "2843": "Dukelských hrdinov 8 má dve delené okná, presklenie v podkroví a polvalbovú strechu.",
  "2786": "Atika je vo výške 5,60 m, samostatný komín dosahuje 11,20 m.",
  "3075": "Dve horné a tri spodné okná, dvojica kruhových prieduchov a čiastočne skosený štít. Hrebeň podľa skenu je vyšší než údaj registra.",
  "1627": "Dve samostatné komínové telesá do výšky 11,92 m.",
  "2353": "Plochá strecha podľa ortofotomapy a mračna bodov siaha do 6,10 m.",
  "3339": "Pultová strecha s profilom od 6,70 do 9 m a dvojica prieduchov.",
  "2864": "Valbová plechová strecha nad dvomi rôznymi oknami a samostatný komín. Meranie steny je vztiahnuté k priľahlému trávniku.",
  "3129": "Na Mlynskej pribudli tri trojdielne okná s nadsvetlíkmi a rímsami. Vrchol nízkeho sedla siaha do 4,24 m.",
  "3186": "Pultová strecha, komín a široké dvojdielne okno s priečkou iba v ľavej polovici. Zadný sklon je odhadnutý.",
  "2024": "Na nízkom krídle Mlynskej 4 je šesť horných otvorov, tri menšie spodné otvory, uzavreté krídlo a zvod.",
  "1756": "Zameraný sklon a štít podľa 274 bodov a 29 priečnych rezov. Na viditeľnom sklone je medián odchýlky 9 cm."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2141": "Bottova má rozdielne výšky okien na troch stenách. Úzky vstup leží pod strieškou. Časť prízemia zakrýva vegetácia.",
  "2160": "Na uličnej stene sú tri okná s mrežami a dvere vpravo od stredu. Spodnú časť bočnej steny zakrýva plot.",
  "2653": "Dvojica okien a odkvap na Novej podľa panorámy. Členenie rámov je približné.",
  "2757": "Na čele sú dve široké okná a na bokoch po jednom malom. Bočné parapety sú čiastočne v zákryte.",
  "2770": "Tri vikiere, sklon strechy a bočný štít podľa panorám a rezov skenom. Spodnú časť zakrýva plot.",
  "2806": "Čistá štítová plocha s dvoma nízkymi otvormi pri päte podľa záberu steny 3.",
  "2201": "Päť obytných podlaží nad vetraným suterénom. Šesť vonkajších schodísk s podestami. Pri zakrytých vstupoch je výška odvodená z opakujúcich sa sekcií.",
  "4885": "Desať zapustených výklenkov a bočné steny krytých balkónov. Za zábradliami je členenie zasklenia odhadnuté.",
  "4045": "Bočné steny krytých balkónov podľa záberov bytovky.",
  "2774": "Na snímke steny 12 je podjazd do dvora. Šírka podľa skenu je 4,45 m a dĺžka 7,94 m. Doplnená malá strešná nadstavba a stožiar.",
  "5138": "Na polvalbovej streche je podľa ortofota 18 strešných okien. Polohy rámov a sklon sú približné.",
  "2876": "Dva rady širokých okien, úzke okná pri schodisku a vetracie otvory podľa záberu steny 0.",
  "1628": "Červené vetracie mriežky v oboch štítoch.",
  "2528": "Schodiskové presklenie nad vstupom. Výška nadpražia je približná.",
  "2529": "Dva prístrešky nad vstupmi. Presah podľa skenu je približne 83 a 94 cm.",
  "3668": "Päť samostatných radov strešných panelov podľa leteckej snímky. Sklon je odhadnutý.",
  "2382": "Dvojfarebné steny, okná, dvere a atika podľa rezov. Výška atiky vrátane ukončenia približne 9,68 m.",
  "4736": "Atika vo výške 12,17 m a lokálna nadstavba do 14,70 m. Krátka stena 4 je bez okien.",
  "2485": "Presklené priečelie s oblúkovým prístreškom a pásy tmavých polí na streche podľa ortofota.",
  "5070": "Tri červené dvojkrídlové vráta s oblúkovými prekladmi a ustúpeným čelom.",
  "4206": "Doplnené svetlíky a dvojica okrových vrát.",
  "5295": "Dva komíny a jeden prieduch nad strechou na K. Mikszátha.",
  "3286": "Úzka vežová časť na strane suseda stúpa do 14,31 m. Zvyšok strechy je nižší. Nad časťou pôdorysu sú ďalšie vysoké body.",
  "3233": "Nadväzujúca časť veže. Pôvodný typ v evidencii zostáva zachovaný. Na tomto mieste sken nepotvrdil garážovú bránu.",
  "3297": "Plochá strecha nad dvomi podlažiami vo výške 8,64 m. Na kratšej stene po päť okien v dvoch radoch, mreže a ustúpené schodiskové presklenie.",
  "4638": "Lomené hrebene do 11,41 m a vnútorné úžľabie podľa skenu. Priebeh juhovýchodného zlomu je prispôsobený pôdorysu.",
  "1612": "Sedlová strecha s vrcholom 6,52 m na širšom trakte a nižšie zadné krídlo. Sklon zadnej časti je neistý, na zábere ju zakrývajú stromy.",
  "4196": "Hlavná budova, nízke krídlo a rampa majú vlastné kolízie. Na časti evidovaného pôdorysu vidno voľnú plochu. Priečky v pásoch okien sú približné.",
  "2381": "Na Malohontskej sú v oboch blokoch lodžie zapustené aj v prvom rade. Členenie za zábradliami je odhadnuté.",
  "2384": "Na Malohontskej sú v oboch blokoch lodžie zapustené aj v prvom rade. Členenie za zábradliami je odhadnuté.",
  "3333": "Otvorené oceľové zábradlia podľa fotografií. Rozstup tyčí je približný.",
  "2202": "Otvorené oceľové zábradlia podľa fotografií. Rozstup tyčí je približný.",
  "4089": "Nižšia prístavba a hlavná hala s dvomi sedlovými svetlíkmi dlhými približne 15,2 m. Strecha nadväzuje na susedný diel.",
  "4092": "Nižšia prístavba a hlavná hala s dvomi sedlovými svetlíkmi dlhými približne 15,2 m. Strecha nadväzuje na susedný diel.",
  "2570": "Otvory a zvislé členenie fasády podľa priradených pohľadov a skenu. Rozdelenie skiel je približné. Kontrolované steny 3, 4, 6.",
  "2799": "Otvory a zvislé členenie fasády podľa priradených pohľadov a skenu. Rozdelenie skiel je približné. Kontrolované steny 1, 2, 6.",
  "2396": "Otvory a zvislé členenie fasády podľa priradených pohľadov a skenu. Rozdelenie skiel je približné. Kontrolované steny 1.",
  "2397": "Otvory a zvislé členenie fasády podľa priradených pohľadov a skenu. Rozdelenie skiel je približné. Kontrolované steny 0, 6.",
  "5069": "Otvory a zvislé členenie fasády podľa priradených pohľadov a skenu. Rozdelenie skiel je približné. Kontrolované steny 1.",
  "5361": "Otvory a zvislé členenie fasády podľa priradených pohľadov a skenu. Rozdelenie skiel je približné.",
  "1306": "Na ortofote je medzera v rade garáží. V strede je v skene zem bez strešných bodov. V modeli ostáva nezastavaná plocha, evidencia parcely sa nemení.",
  "1315": "Na ortofote je medzera v rade garáží. V strede je v skene zem bez strešných bodov. V modeli ostáva nezastavaná plocha, evidencia parcely sa nemení.",
  "1327": "Na ortofote je medzera v rade garáží. V strede je v skene zem bez strešných bodov. V modeli ostáva nezastavaná plocha, evidencia parcely sa nemení.",
  "1913": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1914": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1915": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1916": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1917": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1918": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1919": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1920": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1921": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1922": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1923": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1924": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1925": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1926": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1927": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1928": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1929": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1930": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1931": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1932": "Súvislá sedlová strecha nad dvadsiatimi bránami podľa samostatnej jazdy skenera. Zlúčené merania sa výškovo rozchádzajú.",
  "1292": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "1295": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "1299": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "1302": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "1304": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "1307": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "1309": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "1328": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "2371": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4277": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4285": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4289": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4292": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4309": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4311": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4315": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4331": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4338": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4341": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4350": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4357": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4365": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4367": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4379": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4384": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4387": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4395": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4404": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4419": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4430": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4439": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4446": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4453": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4459": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4463": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4464": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4469": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4471": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4484": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4488": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4712": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4713": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4714": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4715": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4716": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4717": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4718": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4720": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4722": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4723": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4724": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4725": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4726": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4727": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu.",
  "4729": "Sklon a výška strechy nadväzujú na susedné garáže podľa skenu. V zákryte je zadná hrana odvodená z priebehu celého radu."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "1": "Šesť brán pod bočnými prevismi. Dve priehlbiny v streche s ôsmimi svetlíkmi podľa ortofota. Hĺbka priehlbín je odhadnutá.",
  "5": "Strecha v tvare červenej valby podľa ortofota. Sklon je odhadnutý podľa susedných školských krídel, na hrebeni chýbajú body.",
  "853": "Tri vstupy s prístreškami. Jeden čiastočne zakrýva strom, os je odvodená z hĺbky výklenku v skene.",
  "916": "Sedem úsekov s 35 vetracími oknami. Rozstup približne 1,79 m. Na dvoch úsekoch je rozmer prenesený z rovnakých panelov.",
  "930": "Štyri vchody s prístreškami a stĺpec okien nad hranou 73. Presah striešok je odhad.",
  "1055": "Dve plné úrovne vysokých okien a nízky rad v sokli. Rozstup 1,57 až 1,58 m. V zákryte zelene preberáme rovnaký rozstup.",
  "1722": "Školské krídlo má valbovú strechu s krátkym hrebeňom. Sklon zadných častí zostáva odhadom.",
  "1724": "Priečna valba s vyvýšeným poľom podľa ortofota.",
  "1725": "Červená strecha prechádza do svetlej technickej terasy. Horné prvky v skene dosahujú 12,62 m. Údaj o výške v registri sa líši.",
  "1811": "Samostatná malá nadstavba a osem okien na oranžovej fasáde. Výšky zadnej strechy a spodku parapetov sú miestami interpolované.",
  "2075": "Nadstavby podľa priestorových zhlukov v skene. Obrysy okenných polí ostávajú zachované.",
  "2352": "Dve priečelia, delenie pásov a plochá strecha podľa ortofota a skenu. Na parkovisku je v skene miestny výškový posun.",
  "2357": "Štyri steny vrátane dvojkrídlového vstupu podľa snímky 9 a rezov skenom. Výška nad parkoviskom je neistá.",
  "2660": "Tmavé panely na zameranej rovine strechy nad stenou 6. Spodok okna zakrýva vegetácia.",
  "2671": "Stena za kríkmi je viditeľná len čiastočne. Zvyšok rámov a odvrátené sklony sú odhady.",
  "2675": "Zachované dve okná na uličnej stene. Doplnená bočná stena a presnejšie členenie strechy podľa skenu.",
  "2752": "Tri zelené brány a stredové okno podľa pohľadu zo zadnej strany.",
  "2757": "Súvislá valba nad čelom a pravým krídlom. Na všetkých troch hranách 4 až 6 je odkvap vo výške 3,71 m.",
  "2774": "Doplnená ďalšia strešná anténa. Výška antény je vedená samostatne.",
  "2803": "Tri zvislé prvky na vyššom hrebeni, jeden na nižšom. Najvyšší siaha do 7,91 m. Hrebeň ostáva v 6,48 m.",
  "2819": "Dva obytné rady nad zvýšeným soklom, okná medzipodest a prístrešok na stĺpoch. Bez spoľahlivého pohľadu zozadu.",
  "2827": "Gymnázium má nad vstupom nižší trakt a za ním ďalšie dve úrovne. Niektoré merania sa výškovo rozchádzajú aj na zemi.",
  "2841": "Priečelie je ustúpené o 58 cm. Okrúhly oblúk v štíte podľa fotografie.",
  "3051": "Zamerané zvislé prvky a technické nadstavby nad strechou. Malé presahy ostávajú iba približné.",
  "3134": "Na čele je za stĺpmi zapustená stena o 1,11 m. Časť prízemia zakrýva plot.",
  "3155": "Zameraný sedlový profil nad krátkym traktom. Výška priľahlého terénu zostáva na kontrolu.",
  "3301": "Nad strechou je samostatný stožiar s kotvením podľa skenu.",
  "3857": "Samostatná vyššia plechová časť v severozápadnom rohu a nižšie zadné krídlo. Priebeh nižšej strechy je odhadnutý.",
  "3858": "Dve nízke krídla. V strede je presklený svetlík s dĺžkou približne 24,45 m.",
  "3872": "Dve svetlé línie na dvojici striech pri hrebeňoch podľa ortofota, farby plášťa podľa skenu.",
  "4110": "Dva vývody podľa skenu a ortofota. Výška strechy nezahŕňa vedenie a stromy pri rohu.",
  "4322": "Valbová strecha s bočnou vežičkou z ôsmich výškových rezov. Výška vežičky 12,58 m.",
  "4328": "Vyšší štít do 9,83 m a dva komíny. Pri úzkom krídle nie je sklon spoľahlivo zmeraný.",
  "4529": "Štyri rady po desať lodžií ustúpených o 1,12 m, spodné výklady a vstup vedľa prejazdu. Členenie zadných dverí lodžií je približné.",
  "4707": "Nadstavba a stožiar podľa skenu a ortofota. Výška stožiara sa do výšky strechy nezapočítava.",
  "4922": "Strecha s pätnástimi dielmi, nízkym krídlom do 8,14 m a vežou do 18,3 m. Šesť pohľadov na 25 otvorov.",
  "5094": "Samostatný vstup osadený 1,5 m do hĺbky. Upravené lodžie, zasklenie a zamerané strešné prvky.",
  "5300": "Vstup je ustúpený o 1,47 m. Doplnené lodžie a samostatná anténa.",
  "5299": "Plný bočný štít do 7,53 m, terasa, garážová brána a okno. Zadný sklon je približný.",
  "5107": "Schodiskové okno a dvojica ďalších okien. Odkvap a strecha podľa merania, zadný sklon je odhadnutý.",
  "5112": "Obytné podlažie nad garážou. Odkvap meraný spredu, zadná časť interpolovaná.",
  "5116": "Terasa s plochou približne 28,45 m² podľa geometrie modelu. Zadný sklon je odhadnutý.",
  "3114": "Prístrešok autobusovej stanice má 7 podpier a upravené nástupište. Dva prejazdy skenera sa výškovo líšia približne o 2,4 m aj na zemi.",
  "3115": "Prístrešok autobusovej stanice má 16 podpier a upravené nástupište. Dva prejazdy skenera sa výškovo líšia približne o 2,4 m aj na zemi.",
  "2663": "Členenie priečelia a odtieň podľa panorámy a rezu skenom. Časti zakryté plotom alebo zeleňou sú približné.",
  "2657": "Členenie priečelia a odtieň podľa panorámy a rezu skenom. Časti zakryté plotom alebo zeleňou sú približné.",
  "2840": "Členenie priečelia a odtieň podľa panorámy a rezu skenom. Časti zakryté plotom alebo zeleňou sú približné.",
  "2005": "Členenie priečelia a odtieň podľa panorámy a rezu skenom. Časti zakryté plotom alebo zeleňou sú približné.",
  "2689": "Členenie priečelia a odtieň podľa panorámy a rezu skenom. Časti zakryté plotom alebo zeleňou sú približné.",
  "2768": "Členenie priečelia a odtieň podľa panorámy a rezu skenom. Časti zakryté plotom alebo zeleňou sú približné.",
  "2759": "Členenie priečelia a odtieň podľa panorámy a rezu skenom. Časti zakryté plotom alebo zeleňou sú približné.",
  "2767": "Členenie priečelia a odtieň podľa panorámy a rezu skenom. Časti zakryté plotom alebo zeleňou sú približné.",
  "2837": "Členenie priečelia a odtieň podľa panorámy a rezu skenom. Časti zakryté plotom alebo zeleňou sú približné."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "855": "Priestory pod presahom podľa farebného skenu. Na stenách 26 a 38 zakrýva vstupy zeleň, preto ich polohu nemožno potvrdiť.",
  "859": "Tri rady okien pokračujú podľa viditeľných polí aj za stromami. Na štíte je vstup a dvojica schodiskových okien.",
  "931": "Upravené dva okrové vstupy na stenách 5 a 15.",
  "936": "Jedenásť vstupných osí. Výškový rozdiel medzi skenom a terénom neumožňuje spoľahlivo určiť schody pri každom vchode.",
  "939": "Strešnú nadstavbu dokladá ortofoto a 99 bodov vo výške 9,2 až 12,1 m. Horné okná čiastočne zakrýva strom.",
  "944": "Na oboch čelách je päť zalomených arkierov. Lodžie sú zapustené. Na dlhej strane sú tri výklenky pri vchodoch.",
  "1608": "Dvojkrídlové kovové brány a šesť okien s mrežami. Počet tyčí je odhadnutý podľa fotiek.",
  "1797": "Desať vysokých okien a približne 20 m dlhá prístavba s vlastnou kolíziou. Plocha bannera je pripravená pre grafiku, text na snímke nie je čitateľný.",
  "2146": "Štyri samostatné okenné osi s užšou dvojicou uprostred.",
  "2198": "Dvojkrídlový vstup s dvoma oknami nad ním. Pri pošte sa prekrývajú dve výškové vrstvy skenu.",
  "2385": "Vstup medzi tromi oknami s priečnikom. Vo výškovom profile zostávajú dve vrstvy skenu.",
  "2435": "Sedlová strecha s hrebeňom 10,92 m a upravené ostenia na troch stenách.",
  "2522": "Dva rady trojdielnych okien, prieduchy a päť osí na zadnej stene.",
  "2561": "Dvojradové presklenie s priečnikmi a vetracími mriežkami v sokli.",
  "2569": "Dvojkrídlová brána vľavo, dve úzke okná a prieduchy.",
  "2572": "Dva vstupy s rozdielnou výškou, okná v dvoch radoch a štyri vetracie mriežky.",
  "2576": "Rozlíšené vstupy, trojdielne okná a nízke mriežky.",
  "2623": "Vstup s dvoma nízkymi schodmi a dvoma medzipodestovými oknami. Zo dvora je šesť balkónov.",
  "2638": "Doplnené zábradlie balkóna, okná aj otvory v štíte. Na stene 8 je porovnanie neisté pri susednej streche. Strecha má v modeli vrchol 9,58 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2702": "Dve trojdielne okná vpredu. Na bočnej stene je vonkajšia jednotka klimatizácie a zvod. Strecha má v modeli vrchol 7,83 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2706": "Register uvádza 5,96 m. V skene je 60 bodov nad 9 m v tesnej blízkosti strešných rovín. Model má hrebeň vo výške 9,47 m.",
  "2800": "Tri okná a vstup pod červeným štítom. Na druhej strane je mreža a malá brána. Pri dlhých stenách chýba súvislé meranie.",
  "2807": "Plná stena a samostatný otvor na bočnej fasáde.",
  "2985": "Dve medzipodesty, tri obytné rady a pivničné okienka. Dva nízke schody pred vstupom majú vlastnú kolíziu.",
  "3019": "Na priečelí sú tri okná dolu a štyri hore. Poloha zadného vchodu je neistá.",
  "3131": "Štyri vysoké okná v hlavnom priečelí, dve v bočnom krídle. Parapety sledujú zmenu terénu.",
  "3330": "Desať obytných radov s rozstupom približne 2,8 m nad servisným podlažím.",
  "3669": "Dvojpodlažné pásy okien a dvojkrídlový vstup s presahom.",
  "4189": "Pôdorys podľa GKÚ siaha až po spoločnú stenu s garážou. Na priečelí sú štyri okná. Zadná časť strechy je interpolovaná z profilu štítu a polohy hrebeňa.",
  "4372": "Trojica úzkych vysokých okien s priečnikom a nízka rímsa. Polohu spodnej hrany korigujeme podľa terénu skenu.",
  "4664": "Ostenia a zvislé členenie fasády. Piate pole na dlhej stene je zamurované.",
  "4710": "Tri osi v troch výškových úrovniach s odlišným delením horných okien.",
  "4731": "Zasunutá dvojkrídlová brána, členenie dvoch fasád a prieduch v sokli. Výškové vrstvy skenu sa rozchádzajú.",
  "4844": "Otvory na troch stenách, nízke mriežky a vystupujúce parapety.",
  "4846": "Upravené členenie a výšky otvorov na troch stenách podľa fotografií.",
  "4914": "Dve zakryté polia, dvojica okien a okno na bočnej stene.",
  "4926": "Štyri polia panelov a dve skupiny odvetrania na bielej streche. Výška a delenie modulov sú odhadnuté z ortofota.",
  "4927": "Tyrkysové priečelie s rôznymi výškami parapetov, valbová strecha a stredný štít.",
  "5071": "Dvojica trojdielnych okien v dvoch úrovniach. Prekrývajúce sa výškové vrstvy skenu zostávajú na preverenie.",
  "5560": "Pás s deviatimi zasklenými poľami, dve samostatné okná a dvere na bočnej stene.",
  "2690": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 8,21 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2701": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2.",
  "2668": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 8,08 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2730": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2.",
  "2643": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 8,91 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2738": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 8,54 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2662": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 8,24 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2722": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 4. Strecha má v modeli vrchol 7,27 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2682": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 4. Strecha má v modeli vrchol 8,59 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2716": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 8,06 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2648": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 7,95 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2793": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 1. Strecha má v modeli vrchol 8,71 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2735": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 8,48 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "3076": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2.",
  "2683": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 8,76 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2725": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2.",
  "2651": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 4. Strecha má v modeli vrchol 7,71 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2851": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 8,43 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2745": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 3.",
  "2769": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2.",
  "2754": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 10,01 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2710": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 8,30 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2047": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 4. Strecha má v modeli vrchol 9,00 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2053": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2. Strecha má v modeli vrchol 8,34 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2641": "Na posudzovanej časti fasády je podľa panorámy súvislá omietka bez dolných okien. Strecha má v modeli vrchol 7,76 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2673": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 3. Strecha má v modeli vrchol 7,10 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2736": "Podľa panorámy upravené okenné otvory, rámy a sokel. Počet otvorov v spodnej časti posudzovaných stien je 2.",
  "2640": "Strecha má v modeli vrchol 8,86 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2645": "Strecha má v modeli vrchol 8,69 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2659": "Strecha má v modeli vrchol 8,67 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2676": "Strecha má v modeli vrchol 9,97 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2744": "Strecha má v modeli vrchol 8,20 m. Odvrátené sklony sú čiastočne odhadnuté."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2670": "Fotografia a sken potvrdzujú v štíte dvere na vysunutý balkón. Hĺbka je približne meter, hustota dosiek je odhad. Strecha má v modeli vrchol 8,87 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "610": "Prístavba školy má podľa skenu tri rôzne okenné otvory a bránu.",
  "934": "Oblúk nad stredom strechy a dve bočné ramená. Prejazdy k zásobovaniu zostávajú voľné.",
  "1360": "Na hrebeni sú tri šikmé panely. Rozmiestnenie je z ortofota a profilu, obsah sa nedá prečítať.",
  "1560": "Zalomené sklony, samostatné podkrovné okno a anténa. Spodné okná sú zachované.",
  "1796": "Zapustený vstup a menší otvor na zalomenej fasáde. Presná hĺbka a kovanie sú odhadnuté.",
  "2020": "Tri oblúkové polia a nápis KVETY • VIRÁG podľa uličného záberu. Nezvyšujeme strechu kvôli izolovaným bodom nad krytinou.",
  "2032": "Zvýšená rímsa, zachovaný tvar manzardy a garážová brána široká 4,81 m.",
  "2087": "Na streche nad atikou vo výške 15,60 m vidno dva menšie útvary. Model ich zachytáva do 18,82 a 17,01 m. Rozmery sú približné, v skene sa prekrývajú dve výškové vrstvy.",
  "2094": "Vystupujúce nadokenné rímsy a členenie vrchnej časti ostení.",
  "2167": "Opravené členenie na piatich stenách vrátane nádvoria. Vpredu je modré vstupné pole s nápisom ČSOB.",
  "2188": "Doplnený balkón s bočnicami, otvor a pásy rímsy. Nápis v strede je nečitateľný, tabuľka zostáva bez textu.",
  "2189": "Stredný vystupujúci balkón s bočnými zábradliami, kamenné balustre pri krajných oknách a členený sokel.",
  "2190": "Šírka a os vstupu podľa fotografie, dvojjazyčný nápis KNÍHKUPECTVO a KÖNYVESBOLT. Profil kameňa pri oblúku je približný.",
  "2191": "Štyri samostatné parapetné polia pod hornými oknami a upravený sokel pri dverách.",
  "2392": "Doplnený nápis Jedáleň a stupňovité nadokenné rímsy.",
  "2393": "Sken zachytáva balkónovú dosku. Členenie zábradlia a horný prístup sú približné. Zo dvora majú dve okná mreže, pri nich je vetranie, odkvap a škáry.",
  "2413": "Obe strešné roviny majú sklon približne 0,46 m na meter. Hrebeň je vo výške 6,90 m.",
  "2470": "V streche je široký vikier s dvoma otvormi. Prízemné okná a brána zostávajú na pôvodných miestach.",
  "2650": "Úprava výšky rímsy na 6,96 m podľa fotografie, dva samostatné rady okien.",
  "2750": "Vstup s balkónom, kovové zábradlie a klimatizácia. Polohu jednotky na úzkej stene 3 treba ešte preveriť. Strecha má v modeli vrchol 7,91 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2760": "Vonkajšia klimatizácia na bočnej stene. Horná časť štítu a jeho ostenia sú čiastočne zakryté. Strecha má v modeli vrchol 7,39 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2785": "Upravené priečelie s troma výškovými úrovňami a vstupom.",
  "2838": "Fotografia potvrdzuje nižšie pravé krídlo. Strom zakrýva časť okien, sklon strechy od dvora je odhadnutý. Strecha má v modeli vrchol 7,83 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2839": "Rímsa vo výške 6,88 m, horný balkón a prízemné okná. Časť záberu zakrýva stĺp.",
  "2898": "Vedľajší objekt má podľa 48 profilov tvar haly s hrebeňom 7,38 m. Výška v evidencii 3,73 m sa líši.",
  "3124": "Rímsa nad dreveným vstupom a ozdobné lišty pod šestnástimi slepými oblúčikmi.",
  "3138": "Bočný vstup s oknom a ďalšie priečelie podľa dvoch panoramatických záberov.",
  "3155": "Čelná atika podľa dvoch záberov. Sken dokladá tri hrany do 6,72 m a zadný okraj 5,60 m. Vnútorný spád je odhad.",
  "3851": "Priemyselná hala s hrebeňom 7,62 m a nadstavbou do 9,54 m. Výška v evidencii sa líši. Časť vysokých bodov zasahuje do koruny stromu.",
  "4052": "Vráta, okno a štyri štvorcové svetlíky na nižšej streche. Hĺbka osadenia je odhadnutá.",
  "4053": "Zadná plocha strechy so siedmimi svetlíkmi a štyri nízke pásové okná.",
  "4060": "Valba so zníženým krídlom, červené dvojkrídlové vráta a dve okná. Hrebeň 9,43 m, samostatná anténa siaha do 13,89 m.",
  "4077": "Technické zariadenia uprostred a na juhu strechy a 27 štvorcových prvkov v piatich radoch. Výška časti prvkov je odhadnutá z ortofota.",
  "4266": "Zakrivený prístrešok s dvoma prejazdmi. Hrebeň 5,01 m, okraje 4,32 m. Delenie opláštenia je približné.",
  "4501": "Na šiestich stenách pribudlo sedemnásť zasklených otvorov a dvojpodlažné lodžie. V skene je zadná stena približne dva metre za fasádou. Profily rámov sú približné.",
  "4559": "Do dvora vedie súvislá plná stena. Sken nepotvrdil pôvodnú dvojicu okien.",
  "4739": "Dve úzke strešné nadstavby do 10,43 m a 10,04 m. Hlavná doska je naďalej vo výške 7,48 m.",
  "5898": "Jeden tmavý otvor a zvlnený preklad. Spodnú časť zakrývajú predmety vo dvore.",
  "6020": "Červená kovová brána vedľa dvojdielneho okna. Pravú časť brány zakrýva živý plot.",
  "1280": "Upravená výška horného pásu okien školy podľa rezu skenom. Členenie rámov je približné.",
  "1281": "Upravená výška horného pásu okien školy podľa rezu skenom. Členenie rámov je približné.",
  "1282": "Upravená výška horného pásu okien školy podľa rezu skenom. Členenie rámov je približné.",
  "2172": "Na existujúcej balkónovej doske sú doplnené bočné časti zábradlia. Rozstup tyčí je odhadnutý.",
  "2177": "Na existujúcej balkónovej doske sú doplnené bočné časti zábradlia. Rozstup tyčí je odhadnutý.",
  "2179": "Na existujúcej balkónovej doske sú doplnené bočné časti zábradlia. Rozstup tyčí je odhadnutý.",
  "2220": "Na existujúcej balkónovej doske sú doplnené bočné časti zábradlia. Rozstup tyčí je odhadnutý.",
  "2408": "Na existujúcej balkónovej doske sú doplnené bočné časti zábradlia. Rozstup tyčí je odhadnutý.",
  "3324": "SRF1 ukazuje na stene 15 striedanie balkónov medzi dvoma susednými osami. Stena 11 má balkóny stále nad sebou. Na dlhej strane je časť zakrytého rastra odvodená z čitateľných podlaží. V 3 zo 7 štvorcov sú aspoň dva vysoké body do 60 cm od 3D povrchu antén.",
  "3326": "Balkóny sa na pravej strane striedajú medzi dvoma osami. Takto sa opakuje desať podlaží na stenách 5 a 12. Prostredný rad okien na stene 12 osvetľuje medzipodesty.",
  "3330": "Na stenách 7 a 13 sa pravé balkóny striedajú medzi dvoma susednými osami, na stene 3 sú nad sebou.",
  "2613": "Školská 30–32. Tri obytné rady so zapustenými lodžiami, bielymi výplňami a tmavočerveným zábradlím. V krajných poliach zakrývajú časť fasády stromy.",
  "2602": "Mládeže 1. Na bočnej stene 8 sú malé svetlíky, dvere a nižší štít. Výška a dĺžka nadväzujúceho krídla sú približné.",
  "2597": "Školská 26–28. Na stene 7 je 12 lodžií s rôznymi výplňami zábradlia. Na stene 5 sú dve menšie podesty nad každým vchodom a nad nimi úzke okno. Dve horné okná vľavo za stromom sú odvodené z dolného okna.",
  "2603": "Školská 18–20. Tri rady so štyrmi lodžiami, zvislé tyče a svetlé zábradlia na vstupnej strane. Dve menšie podesty nad druhým vchodom potvrdzuje aj sken. Detaily za stromami sú odvodené z viditeľných polí.",
  "2616": "Školská 14–16. Červené delené výplne na 12 lodžiách, menšie balkóny nad dverami na opačnej strane. Vľavo zakrýva časť vstupnej fasády strom. Rozmery zábradlia sú približné.",
  "2598": "Školská 22–24. Pred najnižším radom okien na stenách 1, 5 a 9 nie sú balkónové dosky. Nad oboma vchodmi sú vyššie položené schodiskové okná. Časť pravej strany je zakrytá stromom.",
  "2629": "Školská 10–12. Obe schodiská na stene 15 majú nad dverami tri okná. Prostredné okno je nižšie. V sokli sú viditeľné malé okná. Opačná strana ostáva na overenie.",
  "2696": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné. Strecha má v modeli vrchol 6,77 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2659": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2663": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2793": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2658": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné. Strecha má v modeli vrchol 10,13 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2848": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2689": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2150": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2676": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2842": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné. Porovnanie okrajov na fotografii zatiaľ nepotvrdilo lepšiu zhodu. Potrebný je ešte ďalší pohľad. Strecha má v modeli vrchol 6,55 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2640": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2714": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné. Strecha má v modeli vrchol 8,44 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2657": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2647": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2744": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2726": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2859": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné. Strecha má v modeli vrchol 8,38 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2766": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné. Porovnanie okrajov na fotografii zatiaľ nepotvrdilo lepšiu zhodu. Potrebný je ešte ďalší pohľad. Strecha má v modeli vrchol 6,26 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2845": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2751": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2752": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2764": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2660": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2748": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2849": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné. Porovnanie okrajov na fotografii zatiaľ nepotvrdilo lepšiu zhodu. Potrebný je ešte ďalší pohľad. Strecha má v modeli vrchol 9,21 m. Odvrátené sklony sú čiastočne odhadnuté.",
  "2047": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2754": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2053": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné.",
  "2064": "Poloha otvorov a farebnosť fasády podľa rektifikovaných výrezov. Časti zakryté plotom alebo zeleňou sú približné. Strecha má v modeli vrchol 8,07 m. Odvrátené sklony sú čiastočne odhadnuté."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "1225": "Podľa ortofota sú na sedlovej streche štyri strešné okná. Výšku budovy nemenia.",
  "1393": "Pôdorys ZBGIS má 133,14 m². Vzdialenosť do 24 cm od upravených rovín strechy má 1 354 z 1 695 bodov. Vzhľad zakrytých stien je predbežný.",
  "1736": "Na severnom krídle je atika vo výške 14,2 m a šesť prvkov techniky vo dvoch radoch. Sken má pri každom 43 až 65 návratov.",
  "1837": "Sedlová strecha podľa 37 rezov a oboch štítov. Hrebeň meraný približne 9,19 m, odkvap 5,79 m. Pôdorys ZBGIS 93,55 m². Pohľad na prízemie chýba.",
  "1946": "Pomocný objekt pod stromami. Pôdorys 44,28 m² a výška 3 m pochádzajú zo ZBGIS. Plochý vrch aj steny sú odhadnuté.",
  "2020": "Pred oboma výkladmi sú stojany na kvety. Pri vstupnom oblúku sú vyššie. Rozmiestnenie kvetov a podrobnosti striešky sú približné.",
  "2167": "Pod nápisom ČSOB je podľa fotky úzky vstup medzi dvoma väčšími modrými plochami. Vzor polepu a dolné okraje sú odhadnuté.",
  "2190": "Naľavo je drevená brána s kazetami. Do kníhkupectva vedú schody medzi dvoma výkladmi. Počet stupňov, zábradlie a obsah jednotlivých políc sú približné.",
  "2390": "Na streche je päť strešných okien podľa ortofota. Skutočná farba rámov nie je zhora čitateľná.",
  "2392": "Pod nápisom Jedáleň sú drevené výplne, vedľa vstupov panel a vpravo farebný polep. Malé oznamy sú bez textu.",
  "2670": "Na druhej strane je okno pod štítom, klimatizácia a prekrytie vstupu. Bočný vikier má štyri rovné tabule, dve skosené a horný svetlík. Tvar okrajov striešky je približný.",
  "2827": "Na dvoch krídlach gymnázia je spolu 17 zapustených polí svetlíkov. Sken určuje polohy stĺpikov. Výška výplní a členenie skiel sú odhadnuté.",
  "3111": "Nad vstupom školy sa dvíha štít a strmá časť strechy. Pri porovnaní s 56 bodmi na strednej časti je pri 90 % z nich rozdiel do 9,7 cm. Tvar špičky a líšt je približný. V skene sú aj výškovo posunuté vrstvy.",
  "3207": "Päť garážových brán, bočná stena bez otvorov a plochá strecha podľa farebného skenu. Rozsah atiky vzadu je odhadnutý.",
  "4272": "ZBGIS vymedzuje plochu domu 162,41 m². Tri okná a pivničný otvor na uličnej fasáde sú zachované. Brána s vlastnou kolíziou je vedľa domu.",
  "4502": "Podľa ortofota a skenu sú na streche tri hranaté vývody a dve rúry. Časť vysokých bodov sa prekrýva s korunou stromu.",
  "4928": "Podľa ortofota je na streche 28 fotovoltických panelov v štyroch radoch rôznych dĺžok.",
  "4933": "Sken na priečelí zachytáva dvanásť okien, bránu aj vstup. Detail rámov je približný. Vrchol strechy podľa rezu mračnom bodov je približne 14,10 m.",
  "4952": "Zadná časť stavby na Dostojevského má 41,75 m². Hranica dielov podľa parciel meria 14,87 m. Dve výšky strechy a technické prvky podľa skenu.",
  "4954": "Predná časť stavby na Dostojevského má 95,30 m². Spoločná stena so zadnou časťou meria 14,87 m. Výklenky a výška atiky podľa skenu.",
  "5057": "Sken aj ortofoto ukazujú aj zadnú dostavbu. Obrys 141,78 m² sedí na štyri merané steny a hranicu parcely. Vyšší prejazd je zrejme výškovo posunutý, použitá je spodná súvislá vrstva.",
  "5120": "Predné priečelie má dve brány, štyri zasklenia a dvere v oranžovej omietke. Plochá a sedlová časť sú oddelené. Komín má v skene 180 bodov.",
  "5412": "Nižší prístavok, hlavná časť, strešný vývod a dve presklenia podľa skenu. Zakryté okná sa nedali spoľahlivo spočítať.",
  "2481": "Družstevná 36–38. Steny 12 a 16 majú po štyri osi a po jednom balkóne iba v hornom rade. Oba nižšie rady sú bez dosky. Časť okien za stromami je odvodená z opakovaného rastra.",
  "2488": "Družstevná 32–34. Horné balkóny na stenách 11 a 15 potvrdzuje bodový rez. Prvé dva rady pod nimi majú iba okná. Vnútorný okraj steny 11 zakrýva vegetácia.",
  "2483": "Družstevná 20–24. Na dlhej stene 8 sú štyri balkóny v hornom rade. Na stene 6 sú po dva v horných dvoch radoch. Snímky 2483_6 a 2483_8 ukazujú pod nimi široké okná a samostatné pivničné svetlíky.",
  "2484": "Rohová bytovka na Družstevnej. Bodové rezy stien 1 a 3 ukazujú balkóny v hornej časti, okná pod nimi pokračujú v rovnakých osiach. Farba zábradlia je približná.",
  "2486": "Na stenách 11 a 13 sú podľa bodových rezov štyri horné balkóny na každom krídle. Na dlhom krídle sú v jednom rade, na kratšom po dva nad sebou. Niektoré okná zakrývajú stromy.",
  "2487": "Na dlhom krídle 7 sú štyri balkóny v hornom rade. Krídlo 9 má balkóny v dvoch radoch po dva. Nižšie svetlíky sú oddelené od troch obytných radov. Rozmery výplní sú približné.",
  "916": "Rybárska 1634. Na opačnej strane od piatich hlavných schodísk sú zakryté prízemné dvere. Na stene 1 sú tri a na 4 ďalšie dve. Pri zalomení pôdorysu 3 a 4 je jedna spoločná os. Strednú striešku na stene 1 čiastočne zakrýva strom.",
  "920": "Rybárska 1630. Na stene 1 sú oproti trom schodiskám samostatné prízemné dvere so svetlou výplňou. Snímka steny 3 ukazuje pod obytnými oknami malé svetlíky v trojiciach. V troch osiach schodísk zostáva voľný priestor.",
  "918": "Na strane oproti hlavným schodiskám vidno päť nižších dverí so strieškami a po troch úzkych svetlíkoch v ostatných osiach. Na stene 18 je stĺpec lodžií pri prvom konci steny. Na ôsmich podlažiach je na tejto strane osem zvislých skupín lodžií. Časť steny 20 zakrýva strom.",
  "922": "Rybárska 1632/10 až 18. Na stenách 33, 37, 41 a 45 sú červené prízemné dvere so strieškami. Na stene 41 je jedna skupina lodžií a ďalšia je na stene 43 pri zalomení. Na stene 45 je skupina pri prvom konci steny. Poloha posledných dverí pri spoji s krátkou stenou 46 je približná.",
  "672": "Vrchol strechy podľa rezu mračnom bodov je približne 8,49 m.",
  "1162": "Vrchol strechy podľa rezu mračnom bodov je približne 6,03 m.",
  "1172": "Vrchol strechy podľa rezu mračnom bodov je približne 4,50 m. Zadné sklony sú čiastočne odvodené z prednej roviny a obrysu.",
  "3174": "Vrchol strechy podľa rezu mračnom bodov je približne 5,62 m.",
  "5346": "Vrchol strechy podľa rezu mračnom bodov je približne 5,30 m. Zadné sklony sú čiastočne odvodené z prednej roviny a obrysu.",
  "5084": "Vrchol strechy podľa rezu mračnom bodov je približne 5,25 m. Zadné sklony sú čiastočne odvodené z prednej roviny a obrysu."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "561": "Na stene 7 je žltá plná plocha a tabuľa reštaurácie. Drobné obrázky jedál sa nedali prečítať. Sken a ortofoto ukazujú dve výšky striech 4,56 a 3,92 m a dva komíny do 7,94 a 7,64 m. Kroky v hĺbke fasády sú odhadnuté.",
  "1613": "Podľa snímky sú na hornom podlaží tri ďalšie okná.",
  "2003": "Štít s polkruhovým nadsvetlíkom nad hnedou bránou. Vrchol nad ulicou má po úprave 5,31 m. Zadná strana preberá tvar uličnej.",
  "2172": "Balkón s dvojicou konzol má prednú hranu 1,22 m pred stenou. Na strane B. Bartóka sú nad siedmimi výplňami plytké oblúky a nad balkónom dvojitá šikmá rímsa.",
  "2174": "Úzky obchod má samostatné nadpražia. Vo vedľajšom širšom výklade pribudol tmavý priečnik nad sklom.",
  "2175": "Pod dvoma výkladmi vystupujú svetlé parapety. Tmavá tabuľa nad pravým vstupom ostáva bez nečitateľného textu.",
  "2184": "Na Tomášikovej 2 je tmavý sokel prerušený vetracími mriežkami, vysokou bránou a nižším bočným vstupom.",
  "2185": "Terakotové plochy pod parapetmi sledujú rozstup horného radu okien. Na prízemí sú štyri otvory.",
  "2408": "Župný dom má dve ďalšie okná nad bočnou bránou. Výšky radov na stenách 2 a 21 aj rozstupy na stenách 28 a 44 vychádzajú zo samostatných meraní. Zmenilo sa členenie štítov na 16 úsekoch.",
  "2528": "Spresnená hĺbka oboch vstupov, doplnené schodisko a osem svetlíkov. Horný rad na stene 5 je čiastočne za korunami stromov, rozstup vychádza z viditeľných osí.",
  "2529": "Dlhé priečelie má 33 nových okien, nízke krídlo päť. Vstup so stupňom je zapustený 1,71 m. Niektoré osi za stromami sú odvodené z viditeľných polí.",
  "2618": "Nízky obchodný rad s pekárňou má šesť výkladov a dva vstupy. Atika má 4,69 m. Vyššie odrazy za domom sledujú vedenie a susedné bytovky. Časť záberu mimo pekárne je zakrytá.",
  "2634": "Na Školskej 8 sú výklady a dva vstupy predajne CFMOTO podľa panorámy. Nad časťou atiky leží 153 bodov pozdĺž vedenia. Výška ostáva v kontrole.",
  "2670": "Na protiľahlej strešnej rovine sú podľa lúčov z panorámy štyri strešné okná. Prostredné dve sú pri sebe, krajné na pravej strane je kratšie.",
  "2840": "Dvere, dve okná a svetlá na ružovom priečelí, na šikmej streche sú kolektory a svetlík. Výrez zachytáva časť steny.",
  "2844": "Štít pri ulici má dve okná a malé okno v podkroví. Za hranou vo výške 6,72 m sa strecha dvíha na 8,06 m, komín siaha na 8,54 m. Zadná strana a detaily hlavice sú odhadnuté.",
  "2872": "Sivý obklad štítu na stene 2 vychádza z farebného rezu. Rozstup zvislého členenia je odhadnutý, východný okraj zakrýva strom.",
  "2884": "Farebný záber ukazuje veľké dvojkrídlové okno, menšie okno a medzi nimi presklený vstup.",
  "3117": "Na kratšej strane je súvislá tabuľa prevádzky a dve viditeľné horné okná. Stredné ostáva odhadom. Na dlhej strane sú tri oblúky presklené po priečnik a štyri slepé oblúky.",
  "3301": "Na Školskej 17 pribudol horný rad okien, tri vstupy, presvetlenie štítu a zadnej steny a kovový rebrík s ochranným košom.",
  "3666": "Podľa fotografie sú tu dve plné brány a dve zapustené okná.",
  "3668": "Upravené sú oba presklené pásy, dvere, podesta a strieška na úrovniach 0,72 a 3,60 m. Rozdelenie skiel nad prízemím, odtiene aj počet stupňov sú odhady.",
  "4709": "Doplnené okno nad portálom a upravené rozmery a polohy okien na krídle. Na 12 záberoch vidieť odlišné sokle a ostenia. Päť slepých polí ostáva plných.",
  "6064": "Tri komínové telesá na rôznych úsekoch strechy podľa merania. Chýba potvrdenie celej uličnej fasády.",
  "6185": "Šesť plôch s rôznymi krytinami kopíruje zmeny obrysu strechy. Uličná fasáda zatiaľ nie je potvrdená.",
  "6353": "Sken na stenách 9 a 11 ukazuje dve červené výplne široké 3,63 a 2,34 m a bočné pásy. Typ zatvorených vrát a zvislá poloha pásov sú odhadnuté pre posun medzi meraniami.",
  "6385": "Dva zahrotené vikiere a dve komínové hlavice, hrebeň vo výške 7,40 m. Uličná fasáda ešte nemá úplné potvrdenie.",
  "854": "L. Novomeského 247/13 až 21. Na dlhej stene č. 4 je dvanásť osí vrátane krajnej pri 41,45 m. Päť zvislých skupín lodžií je zapustených, ďalšia je na stene č. 12. Pod nimi sú vybrania do hĺbky približne 1,24 m. Prvý parapet na deviatich stenách je asi 4,2 m nad základňou modelu. Presný rozsah zasklenia je odhadnutý podľa bodových rezov.",
  "856": "Kirejevská 1173. Na stene 17 je pri krajnej osi stĺpec ôsmich predsadených balkónov. Plné predné panely sú približne 1,35 m pred lícom steny. Na ďalších stenách sú nižšie svetlíky a zmeny farebnosti podľa fotografií a farebných bodov. Niektoré okraje a spodné otvory zatieňujú stromy.",
  "2229": "Malohontská 1532. Na čelných stenách 10 až 18 sa prispôsobil rozstup šiestich radov a medzipodestové okná nad dvojicou striešok. Farebný rez 2229_9 ukazuje odlišný štít so zalomeným ružovým pásom. Horné ukončenie a presné odtiene sú odhadnuté.",
  "2230": "Malohontská 1532. Fotografia 2230_2 ukazuje na desiatich osiach dve medzipodesty s nižšími oknami a po dve krátke ružové plochy pri troch tmavších pásoch. Na 2230_3 je slepý štít s farebnými poľami. Rozmer svetlíkov je odvodený aj z 2232_7.",
  "2231": "Malohontská 1532. Na stenách 13 až 21 sa podľa farebných rezov opakuje štvorica osí v strede a dvojice na koncoch. Dvojité záznamy vo vyššej polohe sa do počtu poschodí nezapočítali. Časť svetlíkov zakrývajú stromy.",
  "2232": "Malohontská 1532. Na 2232_7 vidno tri samostatné svetlíky pod každým oknom prízemia. Modul so štyrmi osami medzi vstupmi podporujú aj farebné rezy na 3, 11 a 15. Okná na medzipodestách sú odvodené podľa zhodných vstupov v susednom úseku.",
  "2233": "Malohontská 1532. Na krajných stenách 15 a 23 vidno dvojice farebných polí. Na strednej 19 je riešenie odvodené zo zhodných štvoríc osí a posunutého priechodu skenu. Na 17 a 21 zostali vstupy bez doplnenia okien nad nimi, chýba spoľahlivý pohľad.",
  "823": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "1096": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "1128": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "1143": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "1393": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "1646": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "1684": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "2147": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "2653": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "2770": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "2913": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "2920": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "2942": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "3920": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "4486": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "4636": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "4749": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "4751": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "4772": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "5111": "Poloha stožiara a ramien je meraná zo skenu. Výška murovanej časti a strechy sa nezmenila. Anténa nie je potvrdená záberom celej fasády.",
  "2687": "Na stene 3 sa podľa panorámy upravila farba omietky, sokel a dve malé okná vo vyššej časti steny. Výrez pokrýva časť steny.",
  "2688": "Na stene 11 sa podľa panorámy upravila farba omietky, sokel a dve malé okná vo vyššej časti steny. Výrez pokrýva časť steny.",
  "2717": "Na stene 1 sa podľa panorámy upravila farba omietky, sokel a dve malé okná vo vyššej časti steny. Výrez pokrýva časť steny.",
  "2724": "Na stene 5 sa podľa panorámy upravila farba omietky, sokel a jedno malé okno vo vyššej časti steny. Výrez pokrýva časť steny.",
  "2845": "Na stene 8 sa podľa panorámy upravila farba omietky, sokel a dve malé okná vo vyššej časti steny. Výrez pokrýva časť steny.",
  "2851": "Na stene 1 sa podľa panorámy upravila farba omietky, sokel a dve malé okná vo vyššej časti steny. Výrez pokrýva časť steny.",
  "2890": "Na stene 0 sa podľa panorámy upravila farba omietky, sokel a jedno malé okno vo vyššej časti steny. Výrez pokrýva časť steny."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2078": "Na strane zásobovania sú dva prístrešky s vlnitým lemom. Plocha ich priemetu je 76,51 m². Rampa je vo výške 1,04 m a vedie na ňu päť stupňov. Spodok brány aj časť za vozidlom sú odhadnuté.",
  "2115": "Podľa panorámy má fasáda deväť modrých dielov, z toho tri s horným zasklením. V ortofotomape aj v bodoch strechy vidieť 15 radov solárnych panelov. Model má 145 modulov.",
  "2388": "Na B. Bartóka 14A sú tri horné okná a ustúpený vstup s dvoma vonkajšími stupňami. Medzi vysokými oknami je tmavý obdĺžnikový panel.",
  "2389": "Na B. Bartóka 14 sú tri slepé oblúky nad rovnými nadpražiami. Vstup s tromi stupňami vystupuje do ulice.",
  "2391": "Ázijské bistro má napravo od dverí samostatnú bránu širokú 2,11 m. Rozstup výkladov vychádza z merania steny.",
  "2395": "Upravené členenie prevádzky a vstup ustúpený 0,57 m za hranu steny. Na tabuli je len čitateľná časť dvojjazyčného nápisu.",
  "2396": "Na Malohontskej 16A zadná stena ustupuje o 2,14 a 1,84 m. So skenom aj ortofotom sa zhoduje poloha troch striešok. Pribudli červené výklady, sedem stojok a vstupy so schodmi.",
  "2397": "Na fotografii a v skene vidieť tretí vstup, červené rámy a horný rad šiestich polí.",
  "2405": "Na streche nemocnice vo výške 17,58 m je nadstavba do 20,48 m. Jej štyri strany potvrdzuje spolu 1 174 bodov. Dva samostatné stožiare siahajú do 32,32 a 30,72 m.",
  "2420": "Na stenách 11 a 12 pribudlo členenie sokla, ostenia a trojuholníkové rímsy nad oknami podľa záberov. Ľavý úsek steny 11 ostáva bez ríms.",
  "2421": "Upravené nárožia, pásy na omietke a ostenia troch stien. Pod oknami sú samostatné mriežky v sokli.",
  "2457": "Na Kuzmányho sú dva hlavné a dva podkrovné otvory. Nižšie je šesť malých okien a sokel pokračuje na obidvoch stranách.",
  "2485": "Druhý oblúkový prístrešok vyčnieva 2,21 m. Výklad má upravený spodný pás a horné zasklenie rozdelené piliermi na šesť polí.",
  "2601": "Spojovací trakt je vysoký 4,46 m. Na zadnej strane sú podľa snímky aj skenu vyše tri metre voľného priestoru. Strecha a kolízia pokrývajú 215,46 m², evidovaný obrys má 269,88 m². Pôvod vyšších bodov zostáva otvorený.",
  "2618": "Zvislé žlté nápisy PEKÁREŇ a REJAN a výrez plagátu s pečivom sú na správnych výkladoch. Sklo nemá prídavný rám bytového okna.",
  "2634": "Vlastné výplne predajne majú zvislé deliace priečky s nadsvetlíkmi podľa fotky. Okrúhly znak pri nápise je zjednodušený.",
  "2757": "Zelená brána pred prístavbou má samostatnú kolíziu. Nad ňou vidieť dve okná a štít s červenými dvierkami, ktorý je o 1,85 m hlbšie. Vo výške nad 7,5 m sú aj vedenia.",
  "2777": "Odkvap 3,34 m a hrebeň 8,61 m. Doplnené tri vodorovné okná, dvojkrídlové dvere a úzke okno v štíte. Oba vikiere sú približné pre posun medzi meraniami.",
  "2788": "Vstupné dvere medzi dvomi krídlami, bočné okno a viditeľná časť nápisu PRACOVNÉ ODEVY z fotografie. Spodok je zakrytý, preto je výška dvoch stupňov odhad.",
  "2874": "Za dvojgarážou sú tri rôzne valbové časti s odkvapmi vo výškach 3,02, 3,86 a 4,23 m. Anténa siaha do 9,62 m. Úzky hrebeň zadného krídla je viditeľný len zhora, sklon je odhadnutý. Kategória v evidencii ostáva pôvodná.",
  "3020": "Dom Matice slovenskej má tmavý kamenný sokel, trojkrídlové okná po bokoch a profilované nadpražia v strede. Nečitateľné nápisy zastupujú len ich tabule.",
  "3108": "Pri autobusovej stanici sú oddelené úrovne striech 6,26 a 7,64 m, tri svetlíky a šesť panelov. Na obchodnej časti je sedem polí, markíza a vstup do reštaurácie. Výška bola určená z fotografie a bližšej vrstvy bodov.",
  "3155": "Na zábere je za vozidlom viditeľný aj okraj pravého spodného okna. Spresnené sú dvojkrídlové rámy, podokenníky, strieška a úzky presklený vstup.",
  "4237": "Obrys sa korekciou podľa skenu a mapy zväčšil zo 63,11 na 92,24 m². Obe komínové telesá vidno osobitne aj zhora.",
  "4501": "Na škole sa spresnili prechody farebných plôch z fotografie steny 4. Farebné piliere a žltá skrinka sú zachytené na stene 28.",
  "4502": "Vo výkladoch CBA na I. Hatvaniho sken ukazuje hĺbku 0,9 m. Druhá stena je ustúpená 1,95 m. Pribudli horné okná.",
  "4673": "Na priečelí sú dve široké horné okná, ďalšie na boku a nižšia prístavba s vlastnou strechou. Obrys zo skenu pokrýva 125,01 m².",
  "4733": "Dom osvety má šesť vysokých okien, nápis a žlté krídlo s červenými dverami. Nižšia sála má rímsu vo výške 8,08 m a hrebeň vo výške 11,84 m. Časť členenia do dvora je odvodená z viditeľných polí.",
  "1225": "Samostatné strešné sklá majú jednoduchý kovový rám bez ďalšieho členenia bytových okien.",
  "2390": "Samostatné strešné sklá majú jednoduchý kovový rám bez ďalšieho členenia bytových okien.",
  "2670": "Samostatné strešné sklá majú jednoduchý kovový rám bez ďalšieho členenia bytových okien.",
  "5285": "Garáže 5285 a 5286 majú spoločnú červenú pultovú strechu s priemetom 52,45 m². Dve jazdy ukazujú podobný sklon s rozdielnym výškovým posunom. Použitá je nižšia rovina.",
  "5286": "Garáže 5285 a 5286 majú spoločnú červenú pultovú strechu s priemetom 52,45 m². Dve jazdy ukazujú podobný sklon s rozdielnym výškovým posunom. Použitá je nižšia rovina.",
  "929": "L. Svobodu 1741. Sedem južných stien má po zosúladení s farebnými skenmi spolu 30 osí, z nich 11 stĺpcov lodžií po ôsmich podlažiach. Na 929_11 je podľa bodov 15 osí a šesť stĺpcov lodžií. Na opačnej strane fotografie ukazujú okná na medzipodestách a štyri striešky. Pod strieškou 45 zakrýva dvere vegetácia, poloha je odvodená. Rozmery skrytých výklenkov a farebnosť sú približné.",
  "2202": "Jánošíkova 1531. Na štíte 2202_1 sú dve samostatné reklamné plochy nad sebou, nízke okno v sokli a spustená roleta na prostrednom okne. Rozmery panelov boli odvodené z fotografie a farebného skenu. Grafiku nastavuje vlastník v režime Superadmin.",
  "2381": "Malohontská 1546. Na fotke 2381_22 a vo farebnom skene vidno zvislý reklamný panel vedľa stĺpca okien. Panel s rozmermi približne 5,93 × 11,06 m má samostatnú položku v režime Superadmin.",
  "2377": "P. Dobšinského 1095. Podľa porovnania fotografií 2377_2, 2377_4 a hĺbkových rezov má jeden štít dve menšie okná a dvojicu balkónov, opačný päť samostatných okien. Zachovaných 29 vysunutých balkónov na celej budove má otvorené zábradlie. Pre výškový posun skenov je priradenie k podlažiam približné a výška strechy je naďalej podľa ZBGIS.",
  "4605": "K. Mikszátha 294. Na fotografii 4605_0 sa svetlý pás tiahne až po atiku. Na opačnom štíte 16 ukazujú farby skenu samostatnú svetlú plochu medzi úrovňami približne 4,4 a 10,4 m. Obe steny ostávajú bez okien. Presné odtiene sa líšia v tieni."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2383": "Na dlhej strane je 11 horných okien po 3 m, pod nimi šesť vysokých presklení a päť okien s parapetom. Zmenili sa aj rámy, nadsvetlíky a horné okná na bočných stenách. Vstup zostal na kratšej stene.",
  "3341": "Na Družstevnej 839/8 sú pod ôsmimi trojdielnymi oknami štyri malé pivničné okná. Z viditeľnej steny zmizol vymyslený vchod. Jediný vstup je odhadnutý uprostred protiľahlého výstupku zachyteného skenom, jeho presná poloha nie je potvrdená.",
  "2376": "Na oboch štítoch P. Dobšinského 44 a 46 sú okná na osiach ružových pásov podľa farby aj zapustenia bodov. Úprava zahŕňa po osem obytných okien a jedno menšie okno pod nimi. Balkóny na dlhých stenách sa nezmenili.",
  "1156": "Komín a tri antény sú oddelené od nosnej časti strechy. Vrchol komína je 9,25 m, najvyšší stožiar dosahuje 13,65 m.",
  "1225": "Pri stene je červený balíkobox so samostatnou kolíziou. Polohu podopiera mapa aj farba bodov. Delenie schránok je odhad.",
  "1280": "Rozostupy deliacich pilierov na troch stenách sú odvodené z hĺbky bodov. Každá trieda má vlastné široké presklenie. Zakryté krajné ostenia sú dopočítané.",
  "1282": "Na dvoch stenách sú presklené polia rozdelené podľa hĺbkových zlomov v skene. Napojenia na kryté chodby prerušujú priebežný raster.",
  "1286": "Krytá chodba má na dlhých stenách približne metrový raster od parapetu vo výške 1,09 m po preklad vo výške 3,20 m. Za osemnástym metrom jednej steny pokračuje odhad.",
  "1612": "Na štíte sú dve mriežky, na stene červená skrinka a tmavé výplne. Spodky dvoch otvorov zakrýva vegetácia.",
  "1698": "Tri komíny sú zamerané zo 157 bodov. Nad strechou ostáva jedna bunka s vyššími bodmi pri strome.",
  "2087": "Snímka a samostatný prejazd skenera ukazujú dvojramennú rampu s medzipodestou a zábradlím, dva stožiare, 24 suterénnych a osem bočných okien.",
  "2099": "Oba štíty vedľa veže majú samostatné oplechovanie. V 243 bodoch leteckého skenu je po úprave medián odchýlky na oboch stranách do troch centimetrov.",
  "2020": "Všetkých 339 vysokých vzoriek v deviatich bunkách pri spoločnej stene je do 22 cm od štítu susedného reformovaného kostola. Poloha rozhrania zostáva na kontrolu.",
  "2141": "Nová strecha má tri dvojokná a komín. Po zarovnaní dvoch prejazdov podľa chodníka klesla priemerná absolútna chyba pri 8 776 bodoch zo 69 na 20 cm. V jednom ďalšom prejazde je 72 cm, preto treba preveriť výšky. Text nad dverami je nečitateľný.",
  "2160": "Fotografia ukazuje pod štítom vlnitú krytinu a zelenú bránu. Prístrešok pri susednom objekte má vlastnú kolíziu.",
  "2405": "Na ďalšej stene vystupuje stredný trakt o 76 cm. Tri časti majú spolu 12 premeraných okien. Na koncoch sa poloha skenu a pôdorysu rozchádza asi o 1,4 m.",
  "2562": "Steny sú zarovnané podľa 20 644 bodov. Priemer komína je 66 cm, vrchol 27,25 m nad základňou. V troch vrstvách skenu má odchýlka plášťa medián 4,6 cm.",
  "2621": "Brána široká 2,48 m a vysoká 1,98 m dosadá na terén.",
  "2653": "Za bránou vidno krídlo s tromi komínmi. Model zahŕňa jeho pôdorys 40,99 m² a kolíziu. Skrytý priebeh strechy je odvodený.",
  "2706": "Na stene sú štyri malé vetracie otvory, v streche tri svetlíky. Komín má 10,30 m a anténa 11,26 m. Rozpor s evidovanou výškou trvá.",
  "2753": "Dve rôzne sklonené roviny strechy vychádzajú z 308 a 275 bodov. Vedľa čelnej brány sú na bočnej stene dve dvere, červená strieška a elektromer.",
  "2811": "Na Šrobárovej sú dve plné brány rozdielnych odtieňov červenej. Medzi nimi je oranžová skrinka podľa fotografie a farebného skenu.",
  "2827": "Na dlhej stene telocvične sú dva rady po desať polí vo výškach podľa skenu. Bočné steny sú plné.",
  "2876": "Samostatná jazda spresnila vodorovnú polohu desiatich prieduchov približne o 60 cm.",
  "3068": "Atika má 3,08 m. Na stene sú dve úzke tmavé výplne, ich spodky zakrýva živý plot.",
  "4206": "Na čelnej stene je modrá brána a šesť skupín po štyri tabule. Rozmiestnenie počíta s približne 2,8 m posunom záberu pozdĺž steny.",
  "4929": "Poloha brány a balkóna vychádza z nároží a otvorov. Pozdĺž steny je medzi vrstvami posun asi 1,4 m. Pri štíte zostáva rozpor s bodmi pri susednom dome.",
  "4936": "Štyri zapustené okná majú výšku 2,01 m. Pod nimi sú vetracie otvory, vedľa je oblúková brána. Rímsa klesá na 6,47 m. Vyššie body pri štíte ostávajú na kontrolu.",
  "5361": "Na dvorovej stene je v troch radoch po deväť okien zapustených približne 25 cm. Sken dokladá 27 otvorov. Stena sa voči evidovanému pôdorysu líši asi o 1,43 m."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "927": "Vansovej 1750/1–7 má na južnej strane podľa skenu 11 stĺpcov po osem zapustených lodžií a 19 stĺpcov okien. Na severnej strane sú upravené pivničné okná a päť úzkych presklených pásov pri schodoch. Steny výťahov zostali bez okien. Z troch osadených vchodov je jeden pod strieškou na fotografii, dva sú určené z farebných bodov a adresných údajov. Ďalšie polohy dverí nie sú potvrdené.",
  "933": "Na L. Novomeského 1752/1 až 11 sa šesť výstupkov končí pri vchodových schodoch. Zmenšená je len nadzemná časť modelu, pôvodný pôdorys ostáva zachovaný. Na dvoch stranách je 11 stĺpcov po osem lodžií vrátane dvojice na štíte. Opravené sú tiež okná, presklenia nad schodiskami, nižšie otvory v sokli a farebné obkladové pásy. Presný počet stupňov a poradie odtieňov obkladov mimo fotografií sú odhadnuté.",
  "1034": "Farebné body v strešnom reze určujú os stožiara a ramien. Špička je 10,09 m nad základňou. Do výšky strechy pri kontrole nezapočítavame antény.",
  "1610": "Farebné body v strešnom reze určujú os stožiara a ramien. Špička je 14,51 m nad základňou. Do výšky strechy pri kontrole nezapočítavame antény.",
  "2527": "Farebné body v strešnom reze určujú os stožiara a ramien. Špička je 25,20 m nad základňou. Do výšky strechy pri kontrole nezapočítavame antény.",
  "3859": "Farebné body v strešnom reze určujú os stožiara a ramien. Špička je 16,16 m nad základňou. Do výšky strechy pri kontrole nezapočítavame antény.",
  "4372": "Farebné body v strešnom reze určujú os stožiara a ramien. Špička je 11,47 m nad základňou. Do výšky strechy pri kontrole nezapočítavame antény.",
  "4635": "Farebné body v strešnom reze určujú os stožiara a ramien. Špička je 12,17 m nad základňou. Do výšky strechy pri kontrole nezapočítavame antény.",
  "4731": "Farebné body v strešnom reze určujú os stožiara a ramien. Špička je 20,44 m nad základňou. Do výšky strechy pri kontrole nezapočítavame antény.",
  "4743": "Farebné body v strešnom reze určujú os stožiara a ramien. Špička je 16,03 m nad základňou. Do výšky strechy pri kontrole nezapočítavame antény.",
  "4747": "Farebné body v strešnom reze určujú os stožiara a ramien. Špička je 20,07 m nad základňou. Do výšky strechy pri kontrole nezapočítavame antény.",
  "4928": "Farebné body v strešnom reze určujú os stožiara a ramien. Špička je 13,02 m nad základňou. Do výšky strechy pri kontrole nezapočítavame antény.",
  "4938": "Farebné body v strešnom reze určujú os stožiara a ramien. Špička je 11,50 m nad základňou. Do výšky strechy pri kontrole nezapočítavame antény.",
  "5071": "Farebné body v strešnom reze určujú os stožiara a ramien. Špička je 14,05 m nad základňou. Do výšky strechy pri kontrole nezapočítavame antény.",
  "2474": "Na zadnej strane garážového radu je 14 vetracích otvorov a stupňovité atiky podľa panorámy pri stanici. Na tejto strane nie sú brány.",
  "2476": "Na zadnej strane garážového radu je 14 vetracích otvorov a stupňovité atiky podľa panorámy pri stanici. Na tejto strane nie sú brány.",
  "2478": "Na zadnej strane garážového radu je 14 vetracích otvorov a stupňovité atiky podľa panorámy pri stanici. Na tejto strane nie sú brány.",
  "2479": "Na zadnej strane garážového radu je 14 vetracích otvorov a stupňovité atiky podľa panorámy pri stanici. Na tejto strane nie sú brány. Výška klesla zo 6,28 m na 2,33 m.",
  "2475": "Priľahlá prevádzka a táto časť majú spoločnú bielu plochú strechu. Pôvodný vysoký obytný dom tu zábery nepotvrdzujú.",
  "2477": "Na presklenej strane je päť dvojdielnych polí s oranžovým členením. Čelná atika je vo výške 3,90 m. Vŕšok stromu čiastočne prekrýva nárožie.",
  "2570": "Dva prejazdy ukazujú jedno podlažie s rímsou vo výške 5,82 m, polvalbu, sedem otvorov na štíte a schody pri vchode. Vzadu je nízky múr s tromi prístreškami. Časť ďalšieho prejazdu je výškovo posunutá.",
  "2604": "Pod predným odkvapom vo výške 7,12 m je sedem bielych okien, šesť zaslepených častí, tri vetracie otvory a pásy obnaženej tehly. Zadný odkvap je nižší.",
  "2769": "Za uličným domom pokračuje krídlo. Celý strešný priemet má približne 122 m², evidovaný pôdorys 69,41 m² ostáva v registri. Na červenej krytine sú tri strešné okná a komín. Pri dvojici predných okien je skrinka.",
  "2799": "Tri štíty, znížené prieniky striech, 34 otvorov, portál a komín. Medzi dvoma meraniami je aj pri chodníku posun 1,12 m.",
  "2802": "Dve pretínajúce sa strechy so štítom vpravo, nižšou strešnou rovinou a dvorovým krídlom vysokým 3,36 m. Vchod, rolety a bočná markíza podľa fotografií. Počet 184 fotovoltických panelov je odhad podľa rastra na leteckej snímke. Bodom nad strechou chýba spoľahlivá miestna výšková korekcia.",
  "2812": "Vedľajší vikier má dve okná. Nad valbou sú dva komíny a tyč do 11,20 m. Na 9 123 vzorkách strechy klesol medián zvislej odchýlky z 25,6 na 11,4 cm. Zadný odkvap a zakryté časti sú odvodené.",
  "2827": "Na gymnáziu pribudlo jedenásť vystupujúcich pilierov pod horným pásom, dolné trojdielne okno aj široké okno vpravo hore. Dve jazdy ukázali rozdielne hĺbky zasklenia. Spodok posledného poľa nie je v skene čitateľný.",
  "3079": "Tri jazdy vyznačili tri steny. Na meranú stavbu s plochou 25,89 m² je naviazaná kolízia. Parcela s plochou 53,26 m² ostáva samostatná. Zadná stena a časť strechy sú odvodené.",
  "3860": "Ružová plná stena má tmavomodrý sokel a informačnú tabuľu. Text na nej sa nedá spoľahlivo prečítať.",
  "5043": "Výška nízkeho krídla je 4,34 m. Hlavná rímsa leží vo výške 7,53 m, atika 8,23 m. Na boku je zapustené okno a vystupujúca schránka. Pred stenou zasahujú do skenu konáre.",
  "5138": "Dva páry schodiskových okien, klenutý otvor v čelnom štítku, dve rímsy a šikmá strieška nad vstupom. Výška striešky zohľadňuje okolitý terén.",
  "5835": "Pri spojení s domom vidno bočné aj vysoké okno a svetlík. Šírka zakrytého okna je odhad. Pretrváva rozdiel medzi záznamom 1,89 m a meranou výškou 6,64 m.",
  "2020": "V dvoch samostatných prejazdoch bolo 1 938 z 1 939 vyšších bodov do 32 cm od povrchu kostola. Najväčšia odchýlka bola 38 cm."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "930": "L. Svobodu 1751/29 až 35 má v meraní 14 zvislých radov červených lodžií. Na ôsmich schodiskách sú úzke okná s dvoma vodorovnými priečkami, vedľa nich ostávajú plné steny. Na vstupnej strane sú upravené široké okná a otvory v sokli. Zachované sú štyri doložené vchody. Mimo snímok sú odhadnuté drobné detaily a poradie odtieňov obkladu.",
  "1280": "Rozstupy 7,2 m v meraní a členenie skiel v zábere oddeľujú jednotlivé učebne. Okná sú zasunuté 21 cm do fasády.",
  "1282": "Na prvých 26 metroch steny č. 4 je čitateľné členenie tried s rozstupom 7,2 m. Ďalej je opakovanie rastra odhadnuté podľa viditeľného úseku.",
  "2009": "Na štíte je jedno podkrovné okno. Sklon a ukončenie strešnej roviny podľa merania, komín s hlavicou vo výške 8,83 m.",
  "2040": "Na snímke a v skene je miernejší sklon valby a murovaný komín. Vrch hlavice je vo výške 10,68 m.",
  "2042": "Na snímke z Novej 29 je tehlová krytina s výrazným profilom. Nad strechou je doplnený komín s hornou hranou vo výške 8,94 m.",
  "2073": "Výrez z panorámy na Dukelských hrdinov zachytáva zrezaný štít a podkrovné okno. Jeho poloha určuje ukončenie prednej valby.",
  "2128": "Na dvoch uličných stenách pribudli rímsy a 26 reliéfov pod oknami. Merania ukazujú aj dve dvere vpredu a po štyri okná v bočných radoch. Vrch komína je vo výške 17,66 m. Priemer štyroch tenkých antén je odhad.",
  "2130": "Nad uličnou stenou je krátky štít s jedným oknom a komín. Susedný pohľad ukazuje na boku súvislý sivý sokel.",
  "2132": "Bočné presklenie má 50 polí v troch úrovniach. Prejazd č. 43 potvrdil oblúkové okraje striešok a osem tyčí nad strechou vo výške až 20,97 m. Ich priemer a hĺbka skrytých častí sú odhadnuté.",
  "2163": "Upravený sklon valby, dve strešné okná a komín vysoký 9,06 m od základne. Tvar valby vychádza z merania, detaily rámov z obrazu.",
  "2528": "Pred presklením schodiska sú priečky s rozstupom približne 74 cm. Vstup je mierne zapustený. Chýbajúcu časť steny 5 dopĺňa odhad z vedľajšieho schodiska.",
  "2529": "Meranie potvrdzuje priečky pred presklením schodísk a zapustené vstupy. Dve ďalšie fasády majú trojdielne okná.",
  "2577": "Výbežok pri vchode je schodisko so strieškou. Nad ním ubudlo 12,7 m² strechy a časť fasády vysoká 11 m. Počet schodov, farba tabule a členenie tienených okien sú odhadnuté. Nápis nebolo možné prečítať.",
  "2596": "Na stene 21 vidno portál, ľavý vstup zapustený približne 31 cm, dva piliere a presklenie pokračujúce aj vpravo. Podrobnosti v tieni ostávajú neisté.",
  "3208": "Sklenené steny majú 54 polí vrátane 21 šikmých nadsvetlíkov. Na streche je osem svetlíkov. Kampane na dvoch bočných tabuliach sa menili, zostávajú bez grafiky. Časť vysokých bodov zodpovedá zrkadlovým obrazom susedných domov v skle. V meraní ostávajú aj dve výškové vrstvy.",
  "4352": "Čelo v strede vystupuje o 1,43 m. Zábradlia majú tri rôzne odsadenia. Odchýlka od 2 480 bodov na trinástich poliach klesla v mediáne z 36,2 na 3,6 cm. Vstup je na podeste vo výške 96 cm so šiestimi stupňami.",
  "4558": "Štrnásť bodov z leteckého skenu potvrdilo komín vysoký 10,36 m nad základňou. Pôdorys komína je približne 76 × 80 cm. Hrebeň domu má 7,03 m. Rozpor s evidovanou výškou 5,86 m zostáva na kontrolu.",
  "2570": "Na ortofote a v troch prejazdoch vidno v otvorenej časti dvora korunu stromu vo výške približne 14 m. Jej stred určuje približné miesto kmeňa.",
  "2656": "Na priradenie ďalšej snímky na stenu 2 chýbajú body na potvrdenie roviny fasády. Snímka bola z porovnania vyradená."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "4885": "Na Gorkého 1674/2 až 6 sú oproti trojici nízkych dverí tri samostatné vonkajšie schodiská s jedenástimi stupňami a prevýšením približne 1,76 m. Opravené sú steny za nimi a dvanásť okien nad podestami. Členenie prvého radu zadných lodžií je odvodené z farebného skenu a ďalších dvoch radov.",
  "3333": "Na Rožňavskej 862/32 a 34 sú pri oboch vstupoch dva vonkajšie stupne, spolu približne 32 cm. Nad podestami sú štyri okná v každom rade. Opravená je os deleného vstupu a plocha steny za schodmi. Šírka a detaily zábradlia sú odhadnuté.",
  "4045": "Na Cukrovarskej 1604/16 až 28 zostalo sedem vysokých schodísk na jednej strane. Oproti nim je v skene sedem nižších zelených vstupov s 35 oknami nad nimi. Na stene 32 sú podľa farebného rezu a hĺbky zasklené dve lodžie nad sebou. Pri nejasných horných výplniach sa zasklenie nedopĺňalo. Počty nižších stupňov a drobné kovania sú odhadnuté.",
  "2643": "Na stene č. 4 je počet otvorov podľa fotografie a rezu z 1 793 bodov upravený na 2.",
  "2651": "Na stene č. 8 je počet otvorov podľa fotografie a rezu z 2 404 bodov upravený na 1.",
  "2659": "Na stene č. 0 je počet otvorov podľa fotografie a rezu z 2 738 bodov upravený na 2.",
  "2666": "Na stene č. 4 je počet otvorov podľa fotografie a rezu z 2 339 bodov upravený na 1.",
  "2683": "Na stene č. 0 je počet otvorov podľa fotografie a rezu z 2 502 bodov upravený na 2.",
  "2685": "Na stene č. 1 je počet otvorov podľa fotografie a rezu z 559 bodov upravený na 2.",
  "2687": "Na bočnej stene je podľa snímky plná omietka a anténa. Pôvodný okenný otvor v tomto úseku sa nepotvrdil.",
  "2696": "Na stene č. 1 je počet otvorov podľa fotografie a rezu z 1 514 bodov upravený na 1.",
  "2723": "Na stene č. 3 je počet otvorov podľa fotografie a rezu z 2 670 bodov upravený na 12.",
  "2758": "Na stene č. 2 je počet otvorov podľa fotografie a rezu z 779 bodov upravený na 1.",
  "2760": "Na stene č. 7 je počet otvorov podľa fotografie a rezu z 3 437 bodov upravený na 3.",
  "2785": "Na stene č. 0 je počet otvorov podľa fotografie a rezu z 3 311 bodov upravený na 2. Výška spodného okna je odhadnutá podľa lemu, časť zakrýva ker.",
  "2856": "Na stene č. 0 je počet otvorov podľa fotografie a rezu z 2 806 bodov upravený na 2.",
  "2866": "Na stene č. 7 je počet otvorov podľa fotografie a rezu z 2 961 bodov upravený na 4.",
  "2869": "Na stene č. 9 je počet otvorov podľa fotografie a rezu z 1 597 bodov upravený na 3.",
  "3077": "Na stene č. 1 je počet otvorov podľa fotografie a rezu z 1 466 bodov upravený na 2.",
  "3134": "Na stene č. 2 je počet otvorov podľa fotografie a rezu z 1 424 bodov upravený na 1.",
  "1664": "Kaštieľ na Tomašovskej má v jazde č. 49 otvorený portikus so štyrmi stĺpmi. Nad ním je terasa a štít vysoký 11,62 m. Nad valbovou strechou sú dva komíny a osemboká veža so špičkou 22,84 m nad základňou. Zadné otvory, farebnosť a jemné profily sú odhadnuté.",
  "2352": "V prejazde č. 24 sú nad predajňou dve posunuté vrstvy. Rozdiel výšok medzi parkoviskom a atikou je 5,64 m, v ZBGIS 5,59 m. Vpravo sú dva vstupy pod prístreškom. Nad nimi je deväť okien. Druhá vrstva zostáva v skene.",
  "2360": "Na bočnej stene je výstupok hlboký 1,04 m doložený 9 912 bodmi. Po porovnaní s jednotlivými prejazdmi má model 28 presklených otvorov.",
  "2364": "Čelo pri Rimave má modrú reklamnú plochu širokú 5,14 m a vysokú 4,20 m. Jej polohu potvrdzujú dva prejazdy. Text nebol čitateľný. Fasáda má 49 presklených otvorov. Nad atikou vo výške 8,96 m je päť tyčí.",
  "2724": "Fotografia a prierez ukazujú sedlovú strechu nad zapustenou lodžiou, otvor široký 4,19 m, dvere medzi oknami a zvislé tyče zábradlia. Zadná časť hrebeňa je odvodená z čelného profilu.",
  "2749": "Pod zrezaným štítom je lodžia s úzkou strieškou a štyrmi vodorovnými doskami. Zadná stena je približne 1,19 m za lícom fasády. Na prízemí sú dve trojdielne okná.",
  "2841": "Na stene 17 je presklenie s oblúkovým nadpražím a vysunuté tvarované zábradlie. Dvere sú za lícom fasády približne 65 cm. Rozstup a krivka kovových tyčí sú odhadom podľa snímky.",
  "3074": "Medzi bočnými stenami je na poschodí otvor široký 9,81 m. Zadná stena so samostatnými oknami je zasunutá približne 94 cm. Vpredu sú nízke vodorovné priečky a madlo.",
  "3208": "Sedem strešných tyčí potvrdzujú nezávislé prejazdy č. 20 a 24. Dve stoja pri vstupe. Vo výške stavby bez antén sa tieto tyče nepočítajú.",
  "4540": "V troch prejazdoch na stene č. 3 vidno jeden rad troch vysokých okien s ostením hlbokým asi 23 cm. V pôvodnom dolnom rade je plná stena. Rímsa vystupuje približne 50 cm."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "854": "Na L. Novomeského 247/13 až 21 je päť krytých schodísk s prevýšením približne 1,54 m. Nad každým pokračuje sedem okien schodiska, vedľajšie steny výťahov sú plné. Vo farebných rezoch je rozlíšiteľných 34 z 35 okien. Najnižšie okno pri poslednom vstupe zakrýva vegetácia, poloha vychádza z ostatných podest. Počet stupňov a členenie rámov sú odhadnuté. Na opačnej strane je na stene 4 dvanásť osí s piatimi stĺpcami zapustených lodžií a ďalší stĺpec je na stene 12. Presný rozsah zasklenia je odhadnutý podľa bodových rezov.",
  "2381": "Malohontská 1546/2 až 8. Štyri vstupy s prevýšením 22 až 33 cm, nad nimi tri nižšie položené schodiskové okná. Pod bytmi a lodžiami je spolu 64 soklových okien, päť polôh čiastočne zakrytých vegetáciou alebo skrinkou vychádza z opakujúceho sa radu. Na štíte 22 zostáva samostatne upraviteľný reklamný panel veľkosti približne 5,93 × 11,06 m. Vysoké body na streche ostávajú na preverenie.",
  "2384": "Malohontská 1545/10 až 16. Štyri samostatné nízke nástupy s prevýšením 22 až 44 cm, svetlé spodky dverí podľa záberov 1 a 33 a dvanásť okien schodísk osadených nižšie ako v bytoch. V sokli je 63 okien, dve polohy pod stromom na stene 35 sú odvodené z rozstupov susedných okien. Na stene 31 sú len tri zreteľné otvory.",
  "2202": "Jánošíkova 1531/16 a 18. Na fotografii dlhej steny sú v spodnom rade dva balkóny a v oboch vyšších radoch po štyri. Na opačnej strane sú oddelené úzke okná a dve medziúrovne nad vstupom. V sokloch oboch stien je 23 okien, jedno pri strome je doplnené z rastra párov. Dva nízke nástupy majú prevýšenie približne 33 a 44 cm. Na štíte zostávajú dve reklamné plochy upraviteľné v režime Superadmin.",
  "2661": "Na uličnej strane č. 0 je upravený sklon strechy a členenie priečelia. Zo vzorky 1704 bodov je po úprave do 25 cm od strechy 948, predtým 474.",
  "2672": "Na uličnej strane č. 0 je upravený sklon strechy a členenie priečelia. Zo vzorky 2389 bodov je po úprave do 25 cm od strechy 639, predtým 573. Hĺbka strechy za štítom je neistá, časť odrazov nesedí.",
  "2685": "Na uličnej strane č. 0 je upravený sklon strechy a členenie priečelia. Zo vzorky 1554 bodov je po úprave do 25 cm od strechy 1128, predtým 407.",
  "2752": "Na uličnej strane č. 0 je upravený sklon strechy a členenie priečelia. Zo vzorky 5947 bodov je po úprave do 25 cm od strechy 1404, predtým 570. Hĺbka strechy za štítom je neistá, časť odrazov nesedí.",
  "2756": "Na uličnej strane č. 0 je upravený sklon strechy a členenie priečelia. Zo vzorky 2395 bodov je po úprave do 25 cm od strechy 1376, predtým 512.",
  "2759": "Na uličnej strane č. 1 je upravený sklon strechy a členenie priečelia. Zo vzorky 5118 bodov je po úprave do 25 cm od strechy 2541, predtým 514.",
  "2850": "Na uličnej strane č. 6 je upravený sklon strechy a členenie priečelia. Zo vzorky 4281 bodov je po úprave do 25 cm od strechy 3623, predtým 428.",
  "3077": "Na uličnej strane č. 3 je upravený sklon strechy a členenie priečelia. Zo vzorky 3044 bodov je po úprave do 25 cm od strechy 2311, predtým 899. Pri úprave steny č. 2 sa použil výrez panorámy a 2175 bodov z merania v okolí steny. Farby a tenké rámy sú približné. Svetlé rolety sú spustené do rôznej výšky.",
  "2666": "Pri úprave steny č. 3 sa použil výrez panorámy a 2440 bodov z merania v okolí steny. Farby a tenké rámy sú približné. Čelo podkrovia a otvor so šikmými bokmi sú prispôsobené fotografii.",
  "2725": "Pri úprave steny č. 5 sa použil výrez panorámy a 1507 bodov z merania v okolí steny. Farby a tenké rámy sú približné. V podkroví je okno, pod ním tmavá strieška a plná spodná stena bez dvojice pôvodných okien.",
  "2760": "Pri úprave steny č. 0 sa použil výrez panorámy a 1677 bodov z merania v okolí steny. Farby a tenké rámy sú približné. Pod trojdielnym oknom v štíte je plná stena bez dvojice pôvodných okien. Vzdialenosť fotenej steny od pôdorysu zostáva neistá.",
  "2762": "Pri úprave steny č. 6 sa použil výrez panorámy a 2551 bodov z merania v okolí steny. Farby a tenké rámy sú približné. Nad stredom priečelia je vysunutý štít so šikmou strechou.",
  "2840": "Pri úprave steny č. 1 sa použil výrez panorámy a 2433 bodov z merania v okolí steny. Farby a tenké rámy sú približné. Pri úprave steny č. 0 sa použil výrez panorámy a 677 bodov z merania v okolí steny. Farby a tenké rámy sú približné. Do strechy na stene č. 1 je zapustený vikier.",
  "2641": "Pri úprave steny č. 0 sa použil výrez panorámy a 2014 bodov z merania v okolí steny. Farby a tenké rámy sú približné.",
  "2645": "Pri úprave steny č. 9 sa použil výrez panorámy a 2709 bodov z merania v okolí steny. Farby a tenké rámy sú približné. Medzi oknami sú úseky červeného obkladu.",
  "2660": "Pri úprave steny č. 7 sa použil výrez panorámy a 1371 bodov z merania v okolí steny. Farby a tenké rámy sú približné.",
  "2668": "Pri úprave steny č. 2 sa použil výrez panorámy a 2100 bodov z merania v okolí steny. Farby a tenké rámy sú približné.",
  "2688": "Pri úprave steny č. 0 sa použil výrez panorámy a 1161 bodov z merania v okolí steny. Farby a tenké rámy sú približné. Rolety na oboch oknách sú stiahnuté do rozdielnej výšky.",
  "2714": "Pri úprave steny č. 1 sa použil výrez panorámy a 1377 bodov z merania v okolí steny. Farby a tenké rámy sú približné. Nad odkvapom je rad štyroch panelov.",
  "2718": "Pri úprave steny č. 0 sa použil výrez panorámy a 2799 bodov z merania v okolí steny. Farby a tenké rámy sú približné. Na sklone strechy je malé strešné okno.",
  "2726": "Pri úprave steny č. 1 sa použil výrez panorámy a 4144 bodov z merania v okolí steny. Farby a tenké rámy sú približné. Na streche sú dva rady panelov. Pod oknami je tmavší sokel s dvomi otvormi.",
  "2758": "Pri úprave steny č. 0 sa použil výrez panorámy a 2425 bodov z merania v okolí steny. Farby a tenké rámy sú približné.",
  "2763": "Pri úprave steny č. 0 sa použil výrez panorámy a 3241 bodov z merania v okolí steny. Farby a tenké rámy sú približné.",
  "2773": "Pri úprave steny č. 1 sa použil výrez panorámy a 805 bodov z merania v okolí steny. Farby a tenké rámy sú približné.",
  "2856": "Pri úprave steny č. 5 sa použil výrez panorámy a 4459 bodov z merania v okolí steny. Farby a tenké rámy sú približné.",
  "2866": "Pri úprave steny č. 1 sa použil výrez panorámy a 1826 bodov z merania v okolí steny. Farby a tenké rámy sú približné. Na strane č. 1 je podľa fotografie a merania valba. Na 184 nezávislých kontrolných bunkách klesla priemerná absolútna chyba zo 47 na 38 cm. Tvar zadnej časti je menej istý.",
  "3125": "Pri úprave steny č. 3 sa použil výrez panorámy a 1689 bodov z merania v okolí steny. Farby a tenké rámy sú približné.",
  "1281": "Na piatich stenách školy pri Dobšinského ulici je 63 väčších okenných zostáv s priečkami. Zmenili sa parapety krátkych okien a vysoké zasklenie schodiska.",
  "1532": "Na hrebeni sú tri prúty a priečna anténa podľa dvoch prejazdov č. 48 a 49. Ide o strešné zariadenia.",
  "1616": "Pôdorys prízemia je oproti obrysu strechy zúžený o 1,11 až 1,16 m. Pod prístreškom zostáva voľný priestor, zmena sa týka aj kolízií. Registračný obrys je zachovaný.",
  "1725": "Prejazd č. 9 potvrdil presah poschodia o 1,08 m. Dva vstupy majú samostatné striešky. Ďalších päť otvorov siaha po zem. Na užšej strane sú štyri vysoké okná a plné nárožie. Vzhľad dverí je odhadnutý.",
  "2105": "Podľa dvoch prejazdov je horný okraj svetlíka vo výške 12,32 m. Pri šestnástich poliach zasklenia je modrá obruba. Tri samostatné komíny vysoké približne 21,7 m majú vlastné kolízie pri zemi. Pod rúrami zostáva prejazd.",
  "2182": "Na bočnej fasáde je jedenásť okien poschodia, dva vstupy a široký oblúkový portál. Úsek pri veži je plný. V jazdách č. 52 a 54 je priemerné zapustenie okien približne 18 cm. Tri výklady vpredu sú podľa 1 317 bodov zasklenia a sokla ustúpené o 31 až 33 cm. Nad nimi sú ružové pásiky.",
  "2357": "Tri merania podporujú výšku predajne 4,64 m. Predajňa má dve oddelené podesty a tri bočné dverové polia. Na stene č. 9 sú pod oknami tri upraviteľné reklamné plochy bez doplneného textu. Členenie presklenia je odhad. Prejazd č. 24 sa pri zadnej stene odlišuje.",
  "2764": "Na stene č. 11 je drevené delené okno s nadsvetlíkom a murivo v štíte. Vrchol je v modeli ostrejší ako na fotografii.",
  "2827": "Dve pásma gymnázia majú po 35 okenných poliach. Na úseku dlhom približne 65 m je po 24,6 m širší pilier. V hornom rade sú štyri zakryté osi prevzaté zo spodného radu.",
  "2879": "Na priečelí sú dve prízemné okná namiesto dverí a delené podkrovné okno. Priložený záber ukazuje štít. Koruna stromu prekrýva časť okna, spodná výška je odvodená z parapetov a skenu.",
  "3039": "Pri zadnom vstupe je kovový rebrík, dva medzistupne pred podestou, zábradlie a šikmá strieška nad dverami.",
  "3082": "Na dvoch stranách má podlažie s triedami presah približne 1,84 a 1,98 m. Nad dvomi priechodmi pribudlo približne 66 m² strechy a podhľad s podperami. Pri zemi zostáva priechod.",
  "4428": "Ortofotografia a farebný sken ukazujú aj nadväzujúce krídlo s modrými bránami a červenou strechou. Obrys modelu má po doplnení 169,54 m². Pri bráne so šírkou 2,96 m je ustúpenie o 61 cm. Koniec pod stromom je odhadnutý. Zápis pôvodnej stavby s plochou 20,6 m² sa nemení.",
  "4540": "Nad výkladmi sú tri plytké ozdobné oblúky. Vstup je posunutý o 55 cm. Zasklenie je zapustené o 43 až 46 cm. Rozostupy pilierov podporujú štyri prejazdy.",
  "4542": "Pri nároží sa v štyroch prejazdoch zhoduje poloha komína s jedným vyústením. Vrchol je 14,72 m nad základňou. Hrebeň zostáva na 14,44 m. Hĺbka zadnej strany je odhadnutá.",
  "5045": "Na čelnom krídle sú dve trojice zapustených okien, vstup široký 1,17 m a nadsvetlík. Priečna strecha má odkvap 4,68 m a hrebeň 6,34 m. Z 1 407 meraní na dvoch krídlach je 95 % v tolerancii 16 cm. Zakryté úseky a detaily rámov sú odhad.",
  "5269": "Biely štít má hrebeň vo výške 6,32 m. Odkvap 3,71 m vychádza z merania pri zohľadnení terénu. Zadná časť je zakrytá.",
  "5473": "Podľa jazdy č. 19 a farebného skenu vedie ku vchodu päť stupňov. Podesta pri zdvihnutých dverách je vo výške 91 cm. Doplnené sú zábradlie, strieška a obrys schodov pre jazdu."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2542": "B. Bartóka 1057/5, 7 a 9. Dva fotografické pohľady a farebný sken ukazujú vysoký servisný sokel, päť obytných radov a šesť osí zapustených lodžií. Pod nimi a pod oknami je spolu 36 úzkych otvorov. Dva zakrýva strom a vychádzajú zo susedných trojíc. Pri troch adresných bodoch sú zapustené vstupy s nízkym nástupom približne 22 cm. Na opačnej dlhej stene sú osi otvorov naďalej odhadnuté.",
  "2203": "Jánošíkova 1574/4–14. Dvanásť zvislých osí má po päť balkónov. Na dvoch častiach bloku sú odlišné zábradlia a vidno dve zasklenia. Nad šiestimi zvýšenými vstupmi je po štvorici úzkych schodiskových okien v medziúrovniach. Svetlíky v sokli sú v 48 trojiciach. Dvanásť jednotlivých svetlíkov čiastočne zakrytých stromami alebo okrajom záberu vychádza z opakovania susedných trojíc.",
  "2625": "Päť garáží má podľa merania zo spoločného prístupu súvislú hranu strechy vo výške 2,72 m. Šírka a umiestnenie každých vrát vychádza z príslušnej fotografie. Svetlé zvislé lamely sú zapustené pod prekladom.",
  "2627": "Päť garáží má podľa merania zo spoločného prístupu súvislú hranu strechy vo výške 2,72 m. Šírka a umiestnenie každých vrát vychádza z príslušnej fotografie. Svetlé zvislé lamely sú zapustené pod prekladom.",
  "2631": "Päť garáží má podľa merania zo spoločného prístupu súvislú hranu strechy vo výške 2,72 m. Šírka a umiestnenie každých vrát vychádza z príslušnej fotografie. Svetlé zvislé lamely sú zapustené pod prekladom.",
  "2632": "Päť garáží má podľa merania zo spoločného prístupu súvislú hranu strechy vo výške 2,72 m. Šírka a umiestnenie každých vrát vychádza z príslušnej fotografie. Svetlé zvislé lamely sú zapustené pod prekladom. Pri pôvodnej vyššej streche bolo v kontrolnom pásme ešte 96 bodov vo výške 7,75 až 9,19 m. Všetky sú pri rozstupe do 60 cm spojené s korunou stromu presahujúcou zo severovýchodu. Po znížení strechy sú mimo pásma do 5 m nad modelom.",
  "2637": "Päť garáží má podľa merania zo spoločného prístupu súvislú hranu strechy vo výške 2,72 m. Šírka a umiestnenie každých vrát vychádza z príslušnej fotografie. Svetlé zvislé lamely sú zapustené pod prekladom.",
  "2912": "Nad strechou je samostatný stožiar s dvoma pármi ramien. Polohu určili zhluky meraní, hrúbky úzkych častí sú odhadnuté.",
  "5098": "Nad strechou je samostatný stožiar s dvoma pármi ramien. Polohu určili zhluky meraní, hrúbky úzkych častí sú odhadnuté.",
  "5554": "Na cintoríne má objekt vlastný profil s vyvýšeným vstupom. Vrchol je 5,34 m nad základňou. Drobné vrcholové prvky a zakryté plochy zostávajú odhadom.",
  "5557": "Na cintoríne má objekt vlastný profil s vyvýšeným vstupom. Vrchol je 4,44 m nad základňou. Drobné vrcholové prvky a zakryté plochy zostávajú odhadom.",
  "5564": "Na cintoríne má objekt vlastný profil s vyvýšeným vstupom. Vrchol je 4,87 m nad základňou. Drobné vrcholové prvky a zakryté plochy zostávajú odhadom.",
  "2672": "Dva komíny sú osadené podľa zhluku bodov nad strechou a polohy na snímke z ulice. Vrchol a napojenie na strechu sú skontrolované v pohľade kamery. Hrúbka krycej dosky je odhadnutá. Na Novej 24 sú po kontrole zo smeru fotografie znížené vikier a jeho odkvap o približne 66 cm.",
  "2685": "Dva komíny sú osadené podľa zhluku bodov nad strechou a polohy na snímke z ulice. Vrchol a napojenie na strechu sú skontrolované v pohľade kamery. Hrúbka krycej dosky je odhadnutá.",
  "2850": "Dva komíny sú osadené podľa zhluku bodov nad strechou a polohy na snímke z ulice. Vrchol a napojenie na strechu sú skontrolované v pohľade kamery. Hrúbka krycej dosky je odhadnutá.",
  "2666": "Komín je osadený podľa zhluku bodov nad strechou a polohy na snímke z ulice. Vrchol a napojenie na strechu sú skontrolované v pohľade kamery. Hrúbka krycej dosky je odhadnutá.",
  "2718": "Komín je osadený podľa zhluku bodov nad strechou a polohy na snímke z ulice. Vrchol a napojenie na strechu sú skontrolované v pohľade kamery. Hrúbka krycej dosky je odhadnutá.",
  "2726": "Komín je osadený podľa zhluku bodov nad strechou a polohy na snímke z ulice. Vrchol a napojenie na strechu sú skontrolované v pohľade kamery. Hrúbka krycej dosky je odhadnutá.",
  "1280": "Na škole P. Dobšinského sú na štyroch čelách po dva pásy okien zapustené približne 20 cm. V každom páse je päť zvislých priečok. Polohy na stenách 19 a 23 sú čiastočne odvodené z ďalších dvoch čiel.",
  "1724": "Na stene 2 je presah 1,15 m. Na dvoch podlažiach je po šesť polí so zapustenými oknami a červeným zábradlím. Dva červené pásy vo výškach 12,8 až 13,5 m a 15,9 až 16,55 m zachytilo 281 a 543 bodov. Os okien na dvoch nižších podlažiach zakrýva porast, vychádza z horného radu.",
  "2198": "Jánošíkova 1. Na nadstavbe pošty je 56 zapustených tabúľ, 18 plných polí a 70 rebier. Prejazdy 43 a 25 potvrdzujú rozstup približne 1,195 m. Za vstupom ustupuje výplň o 1,01 m, strieška presahuje o 2,33 m. Podľa skenu sú doplnené schody, podesta a dvanásť okien nad vstupom. Nápis je nečitateľný. Dva tehlové komíny nízkeho krídla končia vo výške 12,12 a 12,40 m.",
  "2416": "Vo vnútri oplotenia je otvorený technologický priestor s valcovou nádržou výšky 5,11 m. Prejazdy 44 a 47 potvrdzujú polomer približne 96 cm. Vedľa stoja dve zvislé zostavy vysoké 4,04 a 3,45 m.",
  "3111": "ZŠ M. Tompu na Šrobárovej. Štyri stupne pri bráne vedú na zvýšený prah. Výplň je podľa 191 bodov 45 cm za fasádou. Na troch uličných stenách sú zjednotené rímsy a parapety priamo pod oknami. Schodisko má vlastnú kolíziu.",
  "3922": "Pivovarská 165/13. Dva komíny dosahujú 11,84 a 11,68 m. Rozpor s evidovanou výškou 7,97 m zostáva otvorený.",
  "5069": "Železničná 16/45. Strechu stanice s pôdorysom 862,56 m² tvorí osem častí a šesť vikierov. Hlavný hrebeň dosahuje 15,11 m, severný 18,79 m a veža 16,84 m. Podlažie ustupuje o 2,57 m, prístrešok prekrýva 4,02 m nástupišťa. Po miestnom vyrovnaní prejazdov 30 a 47 je pri hlavnej streche 95 % odchýlok do 21 cm. Zadné otvory sú neisté. Hodiny ukazujú pevný čas 15.30.",
  "5558": "Rodinná hrobka Benkó má vyvýšený stred s valbovou strechou do 9,37 m nad miestnym terénom, dve nízke bočné krídla a hlboký oblúkový vstup. Zakrytá časť západného krídla je odhadnutá.",
  "5589": "Priemyselný objekt má na oboch čelách a na východe atiku vo výške 4,25 m. Nadstavbu do 6,23 m zachytáva 166 bodov. Severný otvor a odvrátená časť strechy sú odvodené z viditeľných plôch."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2358": "P. Dobšinského 1527. Oproti dvom schodiskám sú dva širšie spodné vchody pod plochými prístreškami, každý s nízkym stupňom približne 16 cm. Na dvoch dlhých stenách je 48 okien v sokli a nad vstupmi osem krátkych schodiskových okien. Na dvorovej stene je 20 plytších balkónov a päť roliet. Posledná trojica v sokli na strane schodísk je čiastočne odvodená.",
  "2361": "P. Dobšinského 1529. Dva nižšie vchody na dvorovej strane sa pripájajú k chodníku bez zreteľného stupňa. Na opačnej strane ostali dva vysoké vstupy s nástupnými schodmi. V skene je na oboch dlhých stenách 48 úzkych otvorov v sokli a na schodiskách osem nižších okien. Výraznejšie vysunutie dvorových balkónov oproti susednému bloku je odvodené z hĺbok bodov v jednotlivých osiach.",
  "2015": "Koncový trakt pri #2087 má na uličnej strane štyri osi kancelárskych okien v štyroch radoch a šesť svetlíkov v sokli. Na čele sú dve zvislé línie úzkych schodiskových okien so svetlými výplňami uprostred. Zelený pás aj atika nadväzujú na susedný objekt. Druhá, vyššie položená kópia pásu v skene nevytvára ďalšie podlažie. Rozloženie okien na zadnej stene je odvodené, spodná časť čela nie je v skene viditeľná.",
  "6": "Okružná 1916/61. V piatich poliach po štyroch tabuliach sú podľa fotografie a skenu doplnené priečky, nad bránou nadsvetlík a pod ním hlbšie ostenie.",
  "30": "Na streche sú dve komínové telesá s troma krycími platňami na úrovni 9,99 m a dvoma vývodmi do 10,65 m. Vychádzame z prejazdu 37. Rovnaké prvky v prejazdoch 42 a 41 sú o 22 cm nižšie a 1,10 m vyššie. Rozdiel výšok medzi prejazdmi zostáva neistý.",
  "1796": "Na spojovacej časti školy vyšla z dvoch prejazdov výška 3,96 m nad priľahlým chodníkom. Dve široké dvojice okien a jedno úzke okno pri zapustenom vstupe sú zamerané zo strany 8.",
  "1797": "Na telocvični je desať polí vo výške 2,64 až 6,82 m nad terénom. Čelo vo výške 9,46 m vystupuje približne o 35 cm. Podkladom sú prejazdy 3 a 4.",
  "2020": "Hlavné námestie 16A. Fotografia a prejazdy 43 a 54 zachytávajú osi oblúkov posunuté asi o 40 cm. Tri stupne vedú do zapusteného vstupu 48 cm nad terénom. Schody majú kolíziu.",
  "2198": "Dva ďalšie pásy na boku pošty majú spolu 24 okien. Na oboch sedemmetrových stĺpoch je v každom polmetri viac než 25 bodov. Farebný sken ukazuje svetlejší povrch. Medzi stĺpmi sa krížia dve lanká vo výškach 4,27 až 4,69 m. Odchýlka od 108 bodov má po úprave strednú kvadratickú hodnotu 3,6 cm.",
  "2408": "Župný dom. Podľa šiestich fotografií a jazdy 30 je upravených 17 otvorov na siedmich stenách vrátane dvoch trojdielnych rámov. V strede je širšie zasklenie, brána a tri kamenné balustrády. Členenie reliéfov na dvoch stranách veže je odhadnuté z viditeľných častí.",
  "2457": "Kuzmányho 627/9. Pri vstupe sú dva schody podľa úrovní 1,20, 1,41 a 1,63 m v jazde 20. Na stene sú delené okná, jednotka klimatizácie, zvod a tmavá skrinka. Text sa nedá prečítať. Nad prízemné krídlo presahuje koruna stromu s vrcholom okolo 16,28 m. Poloha kmeňa vo dvore je odhad.",
  "2907": "Na dvoch krátkych čelách sú podľa záberov 7 a 9 opravené priečky drevených okien a ich delenie.",
  "2909": "Podľa fotografie je na čele doplnený ozdobný reliéf. Hrúbka vystupujúcich prvkov je odhadnutá.",
  "2910": "Bottova 13. Stredný štít má podľa skenu vrchol vo výške 16,01 m, od rímsy sa dvíha o 4 m. Na oboch krídlach sú nižšie oblúky. Skryté plochy štítov a hĺbky profilov sú odhadnuté.",
  "4007": "Východný vstup do amfiteátra. Dve zo štyroch častí pod stromami sú čitateľné na ortofote. Ostatné vychádzajú z pôdorysu. Výška je odvodená zo západného vstupu.",
  "4015": "Pri západnej bráne amfiteátra je podľa skenu malé zapustené okno. Vstup je uzavretý a má kolíziu. Za budovou zostáva výška časti meraní nejasná.",
  "4025": "Pri východnej bráne amfiteátra je okno v odsadenej stene. Bočné steny zakrýva vegetácia, sú odvodené z pôdorysu.",
  "4030": "Západnú bránu amfiteátra tvoria štyri odsadené časti podľa prejazdov 5, 6 a 14. Reklamná plocha má 7,08 × 1,46 m. Pôvodný nápis sa z približne 34 × 9 farebných bodov nedá prečítať. Plochu možno upraviť v AdStudiu.",
  "4332": "A. Markuša 44. Strecha siaha do 8,98 m. Stožiar dosahuje 21,31 m a štyri lanká sú uchytené vo výške 17,27 m. Poloha vychádza zo 143 bodov v 69 úrovniach. Kotvy sú priesečníky so strechou, priemery tyčí sú odhad.",
  "4503": "K. Mikszátha 1. Naľavo od vchodu je ďalší otvor. Pri 72 veľkých triednych oknách sú upravené osi, rozmery a hĺbka vzhľadom na miestne líce oboch krídel.",
  "4657": "Úrad práce na Čerenčianskej. Dve ramená schodov vedú k bočnému vchodu 2,12 m nad terénom. Podestu a striešku zachytil sken. Počet stupňov a podpery sú odhad. Upravené sú aj okná a kolízia vstupu.",
  "4709": "Námestie M. Tompu 609/1. Nad portálom sú tri oblúky so strieškami. Atika dosahuje 15,24 m, hrebeň 17,50 m, anténa 20,35 m. Na streche je 61 okien, osem nízkych krytov a štyri zadné nadstavby. Dve vnútorné sú odvodené z vonkajších podľa ortofota. Použité sú prejazdy 20, 30, 31 a 47.",
  "4731": "Daxnerova 2. Stena 11 má podľa fotografie a jazdy 31 päť trojdielnych polí medzi 2,18 a 5,08 m so zapusteným sklom a vystupujúcim rámom. Na stene 20 je päť okien v rozložení 1 + 2 + 2 a šieste nad výrezom. Napojenie strechy nižšieho krídla treba overiť.",
  "4801": "Daxnerova 42. Stredný štít stúpa do 21,60 m. Na prízemí sú oblúky svetlíkov a stĺpiky podľa skenu. Rozmery skrytých ozdobných profilov sú odhad.",
  "4844": "Daxnerova 11. Dvere majú plné výplne, nadsvetlík a kosoštvorcové mreže.",
  "5016": "K. Mikszátha 65. Na krátkom komíne je vodorovná tyč vo výške 10,61 m. Dve jazdy ukazujú dĺžku 3,05 a 3,06 m, na západe je zvislý prvok do 11,25 až 11,41 m. Kovanie a povrch sú odhad.",
  "5077": "A. Markuša 32. Na streche vo výške 6,69 m je šikmá plocha od 6,86 po 8,30 m. Potvrdzuje ju ortofoto a 248 bodov s mediánom odchýlky 6,4 cm. Pravdepodobne ide o solárny kolektor. Delenie na osem modulov a rámy sú odhad.",
  "5271": "K. Mikszátha 6. Na rovine steny je 1 291 bodov. V strede strecha dosahuje približne 19,75 m, po bokoch klesá a nižšie krídlo má 6,62 m. Tvar podporujú ortofoto a model povrchu. Chýba uličná fotografia a nezávislý prejazd. Absolútna výška aj okná zostávajú odhadom.",
  "5543": "Šibeničný vrch 1. Ortofoto ukazuje tri širšie a dve užšie priečne krídla, zakončené štítmi pri nižšom spojovacom trakte. Vrchol zodpovedá 7,54 m nad základňou. Sklon skrytých plôch je odvodený z hlavnej strechy.",
  "5551": "Stena k železnici je podľa prejazdu 47 súvislá aj na spojovacej časti. Výška hlavnej časti ostáva 6,86 m.",
  "5579": "Na čele hotela Carrera je podľa fotografie a merania doplnené malé okno.",
  "5778": "Na 66,6 m dlhej stene sú na kombinovanej projekcii panorámy a skenu čitateľné slová VODA a KÚRENIE. Priečky, farebné plochy, bočná tabuľa a zvody sú zakreslené podľa záberu. Drobné nápisy a okraje skryté za porastom zostávajú neisté.",
  "6258": "Sobôtka 4450. Na kombinovanej projekcii sú v štíte tri okná vrátane užšieho stredného a na prízemí dve rozdielne široké okná a vstup pod sedlovou strieškou. Pri porovnaní sa os štítu zo skenu posúva o 1,76 m k osi pôdorysu. Bočné steny a zadná časť zostávajú odhadom."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "4347": "Železničná 702/6. Na krátkom priečelí sú tri páry väčších okien a štyri menšie pri teréne. Dlhé fasády majú 12 plytších balkónov a tri schodiskové okná v medziposchodí. Vstup pod prístreškom je oproti pôvodnému modelu posunutý o 1,68 m. Jedno dolné okno na dvorovej strane je odvodené, spodná časť dverí nie je viditeľná.",
  "3324": "Rožňavská 850/7. Pred vchodom je strieška hlboká asi 1,29 m. Omietka nad ňou pokračuje v rovine susedných panelov. Desať okien je v osi dverí, z nich tri na vyšších podlažiach sú odvodené z opakovania. Pri dverách sa v reze neukazuje vonkajšie schodisko.",
  "3326": "Rožňavská 848/3. V desiatich radoch nad vchodom má sken priehlbiny v rovnakej osi. Omietka pokračuje v rovine susedných panelov. Dopredu vystupuje strieška hlboká asi 1,28 m. Rozdiel výšok pri prahu je v medziach rozlíšenia skenu.",
  "3330": "Rožňavská 863/36. V mieste pôvodného vysokého výstupku je podľa skenu strieška hlboká asi 1,06 m, nad ňou desať okien. Povrch pri vstupe stúpa z chodníka o 64 cm. Model má štyri stupne so zábradlím, presná šírka a kovanie sú odhadnuté.",
  "4711": "Gorkého 307/1–5. Priečelie má 23 malých otvorov v zelenom páse, dvorová strana 13, z nich jeden odvodený. Nad tromi vchodmi je spolu šesť vysokých okien na medziposchodiach. Na štíte je samostatný upraviteľný panel v polohe pôvodného nápisu TOPAS. Pri dvorovej fasáde je nameraný zostup do suterénu asi 1,3 m, v teréne ešte chýba.",
  "2354": "Na strane lodžií pribudli dva vstupy s nízkym stupňom asi 16 cm. Oproti nim vedú k dvom ďalším dverám schody s prevýšením asi 1,44 m. Štyri zvislé pásy po piatich lodžiách, 46 úzkych dolných otvorov a osem nižších okien na medziposchodiach. Tri spodné otvory sú odvodené, oba štíty majú podľa fotografií plný sokel.",
  "2379": "P. Hostinského 1716/20 a 22. Dva vstupy pri lodžiách majú prevýšenie okolo 64 cm. Na opačnej strane pribudli dva vyššie vstupy so zádveriami a vonkajšími schodmi. Hĺbka lodžií je približne 1,1 m. Na stene za stromami je 18 spodných a štyri schodiskové okná odvodené z opakovania.",
  "2380": "P. Hostinského 1717/24 a 26. Oproti dvom vyšším vstupom pribudli pri lodžiách dva nižšie so štyrmi stupňami. V skene je na oboch stranách pri týchto dverách rozdiel výšok 64 cm. Zádverie druhého vysokého vstupu a presné členenie spodných a schodiskových okien sú odvodené podľa viditeľných častí skupiny.",
  "1379": "Na súp. č. 1968 je podľa BU a záberu predajňa FRESH. Zachytené sú schody, prístrešok, tri horné okná, červené polia, klimatizácia a päť radov solárnych panelov. Z 701 odrazov je 694 do 21 cm od panelov. Členenie článkov a stupne sú odhad.",
  "2030": "Výrez zo steny 3, sken a ortofoto ukazujú garáž s plochou svetlou strechou 2,94 m, hnedou dvojkrídlovou bránou a plechovou strieškou. Pôvodný obrys je zachovaný.",
  "2385": "Na priečelí sú tri doplnené okná s odlišnou hĺbkou, zboku ďalšie vysoké okno. Na zábere možno rozlíšiť nápisy HOTEL a WELLNESS. Na západnej streche je podľa ortofota šesť panelov. Bočná skupina odrazov zostáva otvorená.",
  "2527": "Vstup školy na Školskej 7 je podľa prejazdu 45 zapustený 1,71 m. Po stranách má dva svetlíky. Podesta je prístupná po troch stupňoch s výškou 16 cm. Na schodisku je okno zo sklobetónu.",
  "2604": "Popri ihrisku je 31,47 m samostatného plota. Nadväzuje na susedný úsek pri RS 3157. Voči čelu objektu je odsadený o 3,23 až 3,36 m.",
  "2619": "Výrez zo steny 0 potvrdzuje ružovohnedú bránu, jej členenie a tmavé horné okienko. Šírka vychádza 2,52 m. Spodok je mimo výrezu.",
  "2664": "Podľa výrezu zo steny 1 má brána šírku približne 2,02 m a tmavé pole v ľavom krídle. Na bokoch je dvojfarebná omietka. Ľavý horný roh zakrýva strom.",
  "2704": "Na stene 4 je podľa fotografie dvojkrídlová sivá brána so svetlým stredovým profilom. Šírka vychádza približne 2,49 m.",
  "2709": "Nová 19. Dve komínové telesá v hĺbke 4,74 a 4,78 m od steny 4 sú umiestnené podľa skenu. Výška zohľadňuje projekciu vo fotografii. Okná za stromami zostávajú čiastočne zakryté.",
  "2737": "Na stene 3 je pod štítom vetrací otvor a otvorená brána. Vrchol strechy vychádza na 3,57 m. Hĺbka 6,77 m je odvodená z obrysu, vnútro garáže nie je zamerané.",
  "2774": "Na strane 12 je podľa skenu upravených 14 okien, dve mreže, podesta a výška schodiskového okna. Pri podjazde je upraviteľný dvojfarebný pútač. Nápis je nečitateľný.",
  "2788": "Školská 4B. Na stene 3 je predajňa pracovných odevov. Na troch stranách je spolu osem otvorov a vpravo ústup. Dve spojené strechy majú výšku 7,62 a 8,50 m. Pri 12 155 bodoch troch prejazdov je medián absolútnej odchýlky po dorovnaní 6,0 až 6,7 cm. Plagáty sú približné.",
  "2796": "Na východnom krídle Mlynskej 2A sú podľa steny 9 tri odlišné okná a parapety. Odkvap je vo výške 3,80 m a hrebeň vo výške 5,20 m. Skrytý sklon je odvodený z viditeľnej časti.",
  "2811": "Šrobárova 39. V prejazde 20 vidno úzke okno 0,71 × 0,98 m zapustené 21 cm. Na šiestich horných oknách je doplnené členenie a nad nimi reliéf rímsy.",
  "2813": "Trhové námestie 2. Na boku je doplnené vysoké okno a skrinka. Nad hrebeň vo výške 10,97 m vystupujú dve telesá a tyč do 12,58 m. Ich poloha vychádza z prejazdov 16, 20 a 26.",
  "2825": "Trhové námestie 4. Na skosenom nároží sú v dvoch radoch po tri zasklené polia a v krídlach štyri nižšie okná. Tri prejazdy po zarovnaní potvrdzujú výšku vrcholu 12 m. Profil vrcholu a farby sú približné.",
  "3102": "Na nároží B. Bartóka sú z troch strán 3, 1 a 5 zasklených polí. Šikmý výklad má 2,18 m a hornú hranu vo výške 4,91 m. Červená skrinka je potvrdená 611 odrazmi. Členenie je čiastočne odvodené, text nečitateľný.",
  "3157": "Na Novej 2B je sedlová strecha s odkvapom vo výške 4,32 m a vrcholom 6,40 m. Na bočnej stene je dvojdielne okno v zelenom páse. Plot má samostatnú kolíziu 2,01 až 2,18 m pred stenou. Odvrátené steny sú zjednodušené.",
  "3158": "Pultová strecha stúpa z 3,46 na 4,49 m. Záber zo steny 2 potvrdzuje tri reklamné plochy. Na dvoch vidno KORUNA MARKET a ROSMONT. Na tretej je zachovaná iba farba. Nápisy sú prepísané, logá a drobná grafika nie sú rozlíšiteľné.",
  "3668": "Na Družstevnej 3 vedie k zapustenému presklenému vchodu schodisko sprava. Podesta je 0,96 m nad okolím. Nad vchodom je šikmá strieška a vyššie okno schodiska. Dva prejazdy sa rozchádzali o 0,8 m. Členenie stupňov a zábradlie sú odhad.",
  "4381": "Hviezdoslavova 26. Podľa BU ide o verejnú budovu s výškou 13 m nad najnižším terénom, v modeli 12,66 m. Strecha má lomenú zadnú časť a dva kovové pásy. Zo strany ulice je hrebeň približne 9,18 m nad základňou.",
  "4539": "Škultétyho 5. Podľa BU ide o verejnú budovu, najväčšia výška v modeli 13,87 m. Ortofoto a DMP potvrdzujú svetlú sedlovú strechu a nižšie spojovacie krídlo. Rozhranie evidencií sa líši o 2 až 3 m, okná a odkvap sú približné.",
  "4731": "Daxnerova. Namiesto plného výstupku sú dve ramená vonkajších schodov, zábradlie a podesta 0,75 m nad terénom. Dvere sú zapustené 1,34 m. Podľa prejazdu 31 a ortofota sú dve nižšie strechy vo výške 7,47 a 5,26 m.",
  "5138": "K. Mikszátha 62. Na štíte je šesť opravených okien, dva nízke vetracie otvory a oceľový rebrík s ochranným košom. Rozstup priečok je odvodený. Prejazd 32 potvrdzuje výšku 11,03 m oproti 10,96 m v modeli, rozdiel od BU 6,45 m ostáva otvorený.",
  "5347": "Škultétyho 3. Podľa BU ide o verejnú budovu s výškou 11 m nad najnižším terénom. Model má 10,99 m. Predné krídlo má podľa ortofota škridlovú polvalbu, okná a odkvap sú približné.",
  "5778": "Pod oknami pokračuje modrý pás bez zvislých medzier. Zachovaný je otvor pre bránu.",
  "6258": "Na pravej strane štítu je horné ukončenie zvodu pripojené k okraju strechy. Tvar spojky je približný.",
  "4349": "Dvorový objekt s bránou. Podľa BU má výšku 5 m, v modeli 4,72 m nad najnižším terénom. Tvar je odvodený z ortofota a DMP. Detail brány je približný.",
  "4391": "Dvorový objekt s bránou. Podľa BU má výšku 5 m, v modeli 4,78 m nad najnižším terénom. Tvar je odvodený z ortofota a DMP. Detail brány je približný.",
  "5078": "A. Markuša. V skupine jedenástich domov sa zo 722 odrazov určilo 16 strešných telies, dva vývody a dve antény. Päty za atikou a materiály sú odvodené.",
  "5079": "A. Markuša. V skupine jedenástich domov sa zo 722 odrazov určilo 16 strešných telies, dva vývody a dve antény. Päty za atikou a materiály sú odvodené.",
  "5080": "A. Markuša. V skupine jedenástich domov sa zo 722 odrazov určilo 16 strešných telies, dva vývody a dve antény. Päty za atikou a materiály sú odvodené.",
  "5082": "A. Markuša. V skupine jedenástich domov sa zo 722 odrazov určilo 16 strešných telies, dva vývody a dve antény. Päty za atikou a materiály sú odvodené.",
  "5086": "A. Markuša. V skupine jedenástich domov sa zo 722 odrazov určilo 16 strešných telies, dva vývody a dve antény. Päty za atikou a materiály sú odvodené.",
  "5093": "A. Markuša. V skupine jedenástich domov sa zo 722 odrazov určilo 16 strešných telies, dva vývody a dve antény. Päty za atikou a materiály sú odvodené.",
  "5096": "A. Markuša. V skupine jedenástich domov sa zo 722 odrazov určilo 16 strešných telies, dva vývody a dve antény. Päty za atikou a materiály sú odvodené.",
  "5097": "A. Markuša. V skupine jedenástich domov sa zo 722 odrazov určilo 16 strešných telies, dva vývody a dve antény. Päty za atikou a materiály sú odvodené.",
  "5101": "A. Markuša. V skupine jedenástich domov sa zo 722 odrazov určilo 16 strešných telies, dva vývody a dve antény. Päty za atikou a materiály sú odvodené.",
  "5105": "A. Markuša. V skupine jedenástich domov sa zo 722 odrazov určilo 16 strešných telies, dva vývody a dve antény. Päty za atikou a materiály sú odvodené.",
  "5114": "A. Markuša. V skupine jedenástich domov sa zo 722 odrazov určilo 16 strešných telies, dva vývody a dve antény. Päty za atikou a materiály sú odvodené.",
  "2082": "Záber zo steny 2 ukazuje prístrešok a svetlé stĺpiky pri vstupe. Podrobnosti spodnej časti zakrýva plot.",
  "2652": "Vo výreze zo steny 10 je okno vo vikieri. Tvar strechy a jeho os sa ešte preverujú.",
  "2877": "Na stene 0 je podľa výrezu priebežný prístrešok nad stĺpmi. Tvar krídla treba doplniť.",
  "3068": "Záber zo steny 3 potvrdzuje svetlú plochú atiku a užší otvor vpravo. Terén a zeleň zakrývajú spodnú časť."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2356": "P. Dobšinského 1544/26–28. Vo farebnom skene sú dvere asi meter napravo od stredu každej striešky. Ku každým vedie podesta so 16 cm stupňom. Štyri päťpodlažné stĺpce lodžií sú zapustené asi 1,38 m. Pravá dolná lodžia je zasklená. Štít má plný sokel. Časť vetracích a schodiskových okien zakrývajú stromy, rozmiestnenie v týchto úsekoch vychádza z viditeľných polí.",
  "2363": "P. Dobšinského 1093/32–34. Farebný sken ukazuje dvoje dverí vpravo pod širokými strieškami a prevýšenie približne 32 cm. Štyri stĺpce lodžií sú zapustené do steny. Naľavo na druhom obytnom podlaží vidieť zasklenie. Fotografia zachytáva časť štítu. Malé okná na nečitateľnej zadnej stene sú odhadom podľa rovnakého rastra na čísle 1544.",
  "2378": "P. Hostinského 1793/32–36. Farebný prierez skenu ukazuje tri dvojice lodžií podopretých stenami až po zem. Medzi nimi sú tri kryté vstupy. Podesty sú nad chodníkom asi 32 cm. Polohy dverí vychádzajú zo svetlých výplní v skene. Najmä pri čísle 36 je obraz čiastočne zakrytý. Päť z desiatich malých okien pod obytnými podlažiami je odvodených z vedľajších polí. Samostatná fotografia zachytáva iba štít.",
  "2376": "P. Dobšinského 1096/44–46. Na dlhom priečelí v skene vychádza desať osí okien a lodžií na každom z ôsmich poschodí. Doplnená chýbajúca os nad prvým vchodom, 32 zapustených lodžií a 48 malých okien na dlhých stenách. Pri oboch vchodoch sú bočnice striešok a podesta o 16 cm nad priľahlým chodníkom. Štít zostáva podľa fotografie. Časť výplní a tri malé okná sú odhadnuté z vedľajších polí.",
  "3081": "P. Dobšinského 1094/36–38. Dva výstupky v pôdoryse sú krátke striešky s bočnicami. Nad každou sken ukazuje osem okien v rovine susednej steny. Na opačnej strane ostali dva zvislé pásy bez okien. Na priečelí je 32 zapustených lodžií, na dlhých stranách 48 úzkych vetracích okien. Sken pri vstupoch neukazuje schod. Deväť malých okien a časť rozdelenia výplní sú odhadnuté podľa rovnakého modulu.",
  "2605": "Mládeže 918/3. Na ružovom juhozápadnom štíte sú tri paraboly, anténa a štvorcové podkrovné okno. Opačný štít má polkruhový otvor a dvojicu malých okien. Obe nižšie krídla majú samostatné sedlové strechy. Výšky krídel a detaily držiakov sú približné. Zadný vstup ostáva odhadom.",
  "1280": "Členenie štítov, škáry a krátke stožiare vychádzajú zo záberu 13 a z jazdy 48. Reliéf je zjednodušený. Výška muriva 11 m ostáva.",
  "1281": "Stena 9. Panel vystupuje približne o 4,5 cm. Tvar škár vychádza z merania. Na tomto pavilóne sa stožiar nepotvrdil.",
  "1282": "Fotografia steny 3 a sken potvrdzujú panelový reliéf a stožiare. Členenie je zjednodušené, výška muriva 11,14 m ostáva.",
  "2057": "Č. 4457. Šikmú škridlovú strechu potvrdzujú oba výrezy a vyše 1 500 strešných odrazov. Namiesto plochej strechy vo výške 2,9 m je horná hrana 3,91 m. Plot zakrýva spodok okna a brány.",
  "2082": "Plochá strecha s nízkym krytým vstupom. Na stene 2 zostala brána, dvere a menší otvor. Spodky otvorov za plotom sú odhadnuté.",
  "2621": "Stena 2. Bordový stĺpik, priečka a 19,5 m vodič boli odlíšené od strechy. Vodič sa zhoduje so všetkými 25 vysokými bodmi s odchýlkou do 15 cm.",
  "2652": "Vikier, dva kolmé hrebene vo výškach 8,03 a 7,35 m, polvalba, okno a dvojramenná anténa podľa záberu 10 a jazdy 15. Spodných 1,35 m nebolo vidieť.",
  "2771": "Kúpeľná 8. Na snímke aj v meraní je pred pôvodným zadným telesom ďalšia časť s plochou 60,24 m². Má vlastnú kolíziu, polvalbu, okná, dva komíny a zvody. Z 2 418 odrazov prednej strechy je 2 171 do 25 cm od modelu. Hranice v katastri sa nemenia. Otvory vo dvore nie sú zistené.",
  "2772": "Kúpeľná 16. Valba, dva komíny, tri dvojité okná s roletami a plná bočná stena podľa dvoch fotografií. Z 4 459 bodov nad 4,1 m je 4 141 do 25 cm od strechy.",
  "2788": "Na predajni je sivý falcovaný plech namiesto bridlice. Poloha nápisu zodpovedá fotografii.",
  "2841": "Na stene 16 sken potvrdzuje okno 73 tmavými bodmi. Pribudlo aj svetlo zachytené na zábere.",
  "2876": "Duklianskych hrdinov 40. Tri pásy farieb a deväť širokých trojitých okien v 33 cm hlbokých osteniach. Na vedľajšej stene dve dvojité s hĺbkou 29 cm. Nepotvrdená rímsa bola odstránená.",
  "2877": "Snímky stien 0 a 2. Dolné krídlo má škridlu a krytú terasu, horné má výšku 5,91 m, balkónové dvere a okno. Zadný sklon a detaily za živým plotom sú odhad.",
  "2924": "Tompova 8. Na stene 10 záber potvrdzuje štyri rolety a dva zvody. Pôvodných šesť otvorov zostalo, ich rámy a odtiene sú odhadnuté.",
  "2937": "Fučíkova 17. Dve členené okná, dve horné okienka, malé bočné okno, potrubie a skrinka. Odkvap je vo výške 4,32 až 4,66 m a hrebeň vo výške 7,74 m. Horný vývod do 10,62 m potvrdzuje 47 bodov. Preto sa celková výška líši od záznamu ZBGIS.",
  "3023": "Bakulínyho 4. Dva priečne štíty, dvojice okien, štyri dolné okná, svetlý lem a komín. Pri 4 072 bodoch jazdy 44 klesla priemerná absolútna odchýlka z 29,7 na 10,3 cm. Skryté úžľabie je odhad.",
  "3082": "Dobšinského 38A. Tri krídla so samostatnými kolíziami, štyri páry okien na krátkom čele, dve na boku a plná stena namiesto ďalších troch okien. Vchod s dvojicou podpier, bočné okno, atika a rebrík podľa jázd 39 a 40. Zadná časť a rozstup priečok sú odhad.",
  "3129": "Mlynská 1B. Na stene 3 sú dva zapustené otvory, odkvap, zvod a schránka. Podľa skenu je stena vpravo za zvodom plná.",
  "4440": "Za K. Mikszátha 47. Dve viditeľné strešné roviny končia vo výške 8,49 m. Z 136 vyšších bodov je 132 do 30 cm od strechy. Sklon skrytej časti je odhad.",
  "4731": "Daxnerova. Pribudol dolný stupeň vo výške 32 cm doložený 31 odrazmi. Podestu vo výške 75 cm potvrdzuje ďalších 454.",
  "5002": "Kubányho 1. Valba, priečne hrebene a dva komíny podľa jazdy 31 a ortofota. Horná hrana dosahuje 13,29 m. Neviditeľný západný sklon je odhad.",
  "5003": "Priľahlé strešné krídlo nadväzuje na Kubányho 1. Horná hrana 10,84 m. Posun jedného rohu modelu o 4,59 cm odstránil prekrytie, pôvodná evidencia ostáva zachovaná.",
  "5847": "Súp. č. 2847. Jazdy 5, 6, 7 a 14 a ortofoto ukazujú krídla s celkovou plochou 478,37 m². Zasklenie, terasa, schody, markíza, dva slnečníky a strešný výduch vo výške 9,54 m. Rozmery tabule sú 2,93 × 0,84 m. Obsah nie je čitateľný. Skrytý roh a rozstup stupňov sú odhad.",
  "6497": "Vnútri obrysu je podľa leteckej snímky a skenu otvorený dvor s oplotením. Predošlú plnú stavbu s plochou 8 642 m² nahradila čiastočne doložená zástavba s plochou 339 m². Zadná časť je neúplná. Identifikátor a zdrojový obrys ostávajú.",
  "2527": "Zábery 54 a 74 zachytávajú horné okná školy cez konáre. Spodné podlažia na nich nie sú viditeľné.",
  "5872": "Na štíte 3 je zelený obdĺžnik, dolný roh fotografie čiastočne zakrýva strom. Nové porovnanie zahŕňa aj druhý štít.",
  "2004": "Záber predného traktu Kúpeľnej 8 bol priradený ku garáži nesprávne. Z porovnania garáže je vyradený.",
  "2151": "Koruny v okolí sú doplnené podľa jázd cez centrum. Druh stromu a poloha kmeňa pod korunou sú približné.",
  "2070": "Koruny v okolí sú doplnené podľa jázd cez centrum. Druh stromu a poloha kmeňa pod korunou sú približné.",
  "2095": "Koruny v okolí sú doplnené podľa jázd cez centrum. Druh stromu a poloha kmeňa pod korunou sú približné.",
  "2473": "Koruny v okolí sú doplnené podľa jázd cez centrum. Druh stromu a poloha kmeňa pod korunou sú približné.",
  "3079": "Koruny v okolí sú doplnené podľa jázd cez centrum. Druh stromu a poloha kmeňa pod korunou sú približné.",
  "3174": "Koruny v okolí sú doplnené podľa jázd cez centrum. Druh stromu a poloha kmeňa pod korunou sú približné.",
  "5053": "Koruny v okolí sú doplnené podľa jázd cez centrum. Druh stromu a poloha kmeňa pod korunou sú približné.",
  "5434": "Koruny v okolí sú doplnené podľa jázd cez centrum. Druh stromu a poloha kmeňa pod korunou sú približné."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "5872": "L. Svobodu 1670/13–16. Fotografia štítu a farebné skeny oboch strán potvrdili zelený geometrický motív. Osem obytných radov s opravenou úrovňou parapetov, 48 vystupujúcich lodžií, štyri plné šachty nad schodiskami, nižšie okná a orámovanie vstupov. Presné odtiene a vnútorné členenie okien sú odhadnuté.",
  "5724": "L. Svobodu 1680/17–20. Farebný sken ukázal posunutý raster. Osem opravených radov s nižšími oknami, 48 vystupujúcich balkónov, limetkové polia a štíty. Pri zakrytom spodku jedného poľa je použitý protiľahlý štít. Bez samostatnej fotografie.",
  "5783": "Tomášová C 833/70. Všetky tri diely majú upravenú úroveň okien, spolu 96 vystupujúcich balkónov a šesť plných pásov nad vchodmi. Obe bočné steny podľa farebného skenu. Náter jednotlivých zábradlí odvodený z opakovania, bez samostatnej fotografie.",
  "2321": "P. Hostinského 1037, 6 – 18. Na hrane 4 sa podľa koncov v SRF1 opakuje sedem sekcií po piatich osiach s rozstupom 3,60 m. Schodiskové okná ležia nižšie medzi dvoma pármi širokých okien. Na hranách 2, 6, 11, 16, 20, 24, 28, 33 sú v atlase a hĺbkovom profile doložené zapustené lodžie v 14 zvislých radoch. Stred hrany 4 je odvodený z rytmu a polohy siedmich vstupov. Chýba súvislá čelná snímka tejto strany a horných lodžií za stromami. Pred úpravou absolútnych výšok treba vyrovnať jazdy 20 a 24, miestny rozdiel je približne 4,18 m.",
  "927": "T. Vansovej 1750. SRF1 potvrdzuje šesť schodísk na hranách 1, 5, 13, 17, 26 a 35. Na každej je v nameranom reze klesajúci profil vonkajších schodov a nad vstupom úzky pás okien vedľa plnej výťahovej steny. Na hrane 11 ostáva samostatný spodný vstup z fotografie 927_11. Doplnenie siedmeho vstupu na hrane 26 vychádza z geometrie, priame fotografie hrán 13, 17, 26 a 35 chýbajú.",
  "4529": "Škultétyho 350. Priestor pod prejazdom medzi stenami 15 a 32/33 má podľa SRF1 zostať voľný do výšky 3,24 m. Odstránené interpolované portály podľa počtu adries, ktoré doň zasahovali. Priechodnosť po úprave overená lúčmi v troch bočných polohách a štyroch výškach. Na ďalšie vstupy treba doložiť ich polohu.",
  "2166": "Dom kultúry. Dolná vrstva SRF1 v lokálnom profile V=24,90 m končí pri 20,25 m nad základňou. Druhá takmer súbežná vrstva pri V=25,90 m siaha po 24,98 m. Posun opačných profilov vyžaduje registráciu jázd, použitá je prvá vrstva, bližšia evidovanej výške ZBGIS 19 m. Členenie okien zostáva približné.",
  "2119": "Hotel Zlatý býk. Na líci výťahového jadra pri U=13,9 m končia husté návraty SRF1 okolo 33,3 m. V druhej vrstve sú šikmé hrany aj stena posunuté asi o 5 m vyššie. Použitá výška plného jadra je 33,4 m. Vrchol antény 38,1 m je odhad. Pre kontrolu treba výškovo zjednotené meranie a fotografiu strechy.",
  "2425": "Francisciho 1912/11. V pôdoryse je 150 bodov SRF1 po 7,95 m, vrátane pásma do 50 cm od pôdorysu 300 bodov s rovnakým maximom. Evidovaná výška ZBGIS je 8 m. Použitá atika 7,85 m a dve podlažia. Zdvojený vstup odstránený. Presná poloha a vzhľad vstupu aj ostatné strany potrebujú čelné zábery priradené k tejto budove.",
  "481": "Včelinec č. 25. Výška odkvapu 4,35 m a hrebeň vo výške 6,4 m sa kombinujú so zameraným sklonom oboch koncov. Odtieň krytiny podľa ortofota.",
  "821": "Pôvodný rez zachováva merané ostenia na stenách 0 a 7. Novší odhad výšky 2,94 m zasahoval do horného okraja oboch radov okien. Na overenie odkvapu treba priečny rez.",
  "908": "Mestská plaváreň. Zábery 15, 18 a 19 a sken potvrdzujú dve samostatné šikmé čelá. Medzera je 5,6 m, viditeľných je 42 a 6 okenných polí. Horná úroveň 12,32 m. Presné členenie za sklom nie je známe.",
  "1042": "Merané skrátenie hrebeňa a koncový sklon. Podiel bodov bližšie ako 30 cm od strechy stúpol z 90,2 na 98,8 %. Pri zmene tvaru sa zachoval odtieň podľa ortofota.",
  "1158": "Horná hrana otvoru na stene 7 je podľa záznamu 6,24 m nad základňou. Zachovaný odkvap 6,59 m. Nízky variant strechy pretínal okno.",
  "1217": "Malohontská č. 2293. Tri svetlé sedlové časti s rozstupom 16,7 m a červená valba na konci prvého poľa. Na valbe vychádza vrchol 20,48 m. Medián odchýlky 3 970 bodov klesol zo 7,36 na 0,43 m. V skene sú tri prekrývajúce sa vrstvy. Ich posun treba overiť.",
  "1484": "Letná 8. Dve telesá nad krytinou podľa meraní najvyšších hrán. Samostatné rozptýlené odrazy ostávajú neurčené.",
  "1906": "Okružná 41. Záber 1, farebný sken a ortofoto ukazujú sedlovú strechu, dva vikiere, balkón, päť strešných okien, komín a otvorenú krytú terasu. Pri miestnom posune o 61 cm je v tolerancii 30 cm spolu 5 623 z 9 918 bodov. Rozmery dreva a polohy bočných podpier sú približné.",
  "2040": "Zameraná strecha s komínovou hlavicou vo výške 10,68 m. Pri výmene strechy za všeobecný rez komín mizol. Ponechaný pôvodný podrobný model konca a komína.",
  "2075": "Kaufland na P. Hostinského. Presklený vstup je na červenom čele, bočné dvere a vetranie na šedej strane vo vzdialenosti 33,9 až 36,05 m od rohu. Nad strechou sú samostatné technické prvky. Neopakujú sa portály na všetkých dlhých stenách.",
  "2132": "Stred strechy má spád od 9,10 do 8,76 m. Za svetlíkmi je nadstavba na 11,76 m. V siedmich pásoch zodpovedá 2 949 z 3 004 leteckých bodov povrchu do 10,5 cm. Tvary koncov potrubí a výška pravého vedenia sú približné.",
  "2198": "Na pošte je vo výške 15,72 m obvodová atika. Strešná plocha je nižšie na 14,84 m. Dve vyvýšeniny a stredná nadstavba vychádzajú z leteckého skenu. V piatich kontrolných pásoch je medián odchýlky 2 až 5,5 cm.",
  "2364": "Na P. Dobšinského sa zachovala plochá atika, merané otvory a stĺpiky podľa pôvodného skenu. Odlišné výšky v jednotlivých jazdách treba zosúladiť. Päť buniek obsahuje odrazy vysoko nad stavbou.",
  "2383": "Súp. č. 4620. Koniec budovy je v jazdách 43 a 25 pri 36,85 a 36,86 m od začiatku. Skrátená aj kolízia. Dva rady po štyroch zahĺbeniach. Technika hore je orientačná. Chýba fotografia koncovej steny č. 4.",
  "2396": "Malohontská 1931/16A. Fotografie 1 a 2 a dve jazdy skenera potvrdili štyri červené výplne vedľa výkladu. Horná časť vystupuje oproti sklu na prízemí o 44 až 46 cm. Na opačnej strane sú samostatné podpery. Nápis nad bočnými dverami nie je čitateľný.",
  "2397": "Malohontská č. 630. Počas prejazdov 25 a 43 bolo viditeľných osem horných otvorov a rovná uličná stena. Prvých šesť metrov je bez presklenia. Rebrík, dvojkrídlové dvere a strešné prvky podľa skenu. Spodné výklady a zariadenia ostávajú čiastočné. Fotografie pokrývajú steny 0 a 6.",
  "2531": "Horný okraj otvoru na stene 3 je 5,46 m nad základňou. Zachovaná pôvodná výška vrátane priestoru nad rámom. Výšku odkvapu pri tomto otvore treba potvrdiť.",
  "2561": "Na B. Bartóka sa červená strecha lomí a pokračuje kolmým krídlom. Odstránené prekrytie 15,44 m². Štyri merania predného hrebeňa ležia vo výške 11,99 až 12,12 m. Zadný hrebeň 13,1 m ostáva odhadom.",
  "2596": "Rožňavská 29. Sken dokladá päť prvkov nad krytinou po 7,85 m. Hlavná plocha strechy zostáva vo výške 6,95 m.",
  "2599": "Nízke krídlo č. 1445. Strecha má výšku 4,61 až 4,93 m. Odrazy nad dvorom vo výške 10,9 m tvoria úzke trasy vedení. Vidno zamurovaný otvor, skrinku, mreže a stupne. Vnútro prevádzky a ďalšie texty sa zo záberov nedajú určiť.",
  "2687": "Zábery 1 a 3. Ponechané dve malé okná, plná bočná stena s parabolou aj zvodom. Presné členenie časti za plotom nie je viditeľné.",
  "2709": "Záber 4 potvrdzuje dvojicu komínov. Výška hlavíc 8,20 a 8,36 m, nad jednou je úzka koncovka. Prierez vedenia je približný.",
  "2718": "Stena 0 podľa fotografie. Dve oddelené skupiny okien, otvor v streche a komín s rohovým lemom. Chýba zadný pohľad.",
  "2723": "Vrátený detail bočného priečelia podľa zameraného rezu. Poloha otvorov je viazaná na pôvodný odkvap, treba doplniť pohľad na celú strechu.",
  "2726": "Fotografie 0 a 1. Zachované otvory na priečelí, zvislé profily a komínová hlavica pri 9,99 m. Vyššia poloha spodného okraja strechy odporovala rezu steny.",
  "2736": "Obnovené samostatné priečelie podľa fotozáznamu a jeho pôvodnej výškovej úrovne. Predchádzajúca zmena odkvapu vypla detaily otvorov.",
  "2751": "Tržná 993/6. Krátky hrebeň 7,94 m, nižší hrebeň 6,66 m a komín na zábere 10. Zhoda do 30 cm sa na 5 354 bodoch zlepšila zo 63,6 na 96,7 %. Nižšia časť v dvore potrebuje doplniť meranie.",
  "2793": "Tržná 4. Predná prístavba s plochou 14,52 m², dve okná, plná bočná stena, zvod, komín a napojenie strechy podľa záberov 6 a 7. Na prístavbe leží 495 z 555 bodov do 28 cm od strechy.",
  "2874": "Na fotografii 12 je hnedá škridla na prepojených valbách. Farba omietky vychádza zo záberu 14.",
  "2876": "Dukelských hrdinov. Nad atikou vo výške 9,12 m je stožiar so šiestimi lanami v dvoch úrovniach po 20,65 m. Vo vzdialenosti 11,45 m od stožiara ostáva 13 ďalších vysokých odrazov neznámeho pôvodu.",
  "2901": "Fučíkova 20. Tri komíny, stožiar, garážová brána a dve steny s oknami vychádzajú zo skenu. Do 30 cm od strechy je po oprave 3 172 zo 4 298 bodov, pôvodne 202.",
  "3076": "Na stene 0 je obnovený podrobný profil otvorov podľa zamerania. Zmena odkvapu predtým znemožnila použitie fotopodkladov.",
  "3112": "Na B. Bartóka sú na stenách 0 a 2 podľa dvoch fotografií po jednom úzkom otvore. Vrátený letecký rez strechy s hrebeňom 8,55 m. Medián odchýlky v 46 bunkách klesol zo 43,4 na 5,4 cm.",
  "3113": "Materská škola na Sídlisku Rimava. Horná hrana strechy je 8,06 m nad základňou. Okná a oplechovanie kopírujú osem vonkajších stien, nízka spojka ostáva voľná.",
  "3144": "Pavilón pri Daxnerovom námestí. Letecký sken dokladá atiku a osemhrannú časť po 8,17 m. Medián odchýlky v porovnanej ploche klesol zo 41 na 2,9 cm. Podoba skleneného plášťa zostáva nepotvrdená.",
  "3159": "Súp. č. 2019. Strecha 4,80 až 5,04 m je spoločná s krídlom č. 1445. Na streche stojí tabuľa zameraná podľa 78 bodov. Grafika na nej nie je čitateľná. Vstupy a menšia prístavba vychádzajú z farebného skenu.",
  "3173": "Šrobárova č. 5919. Fotografia steny 0 a 600 bodov z troch hrán potvrdzujú nízku plochú strechu 3,26 m a tmavú vrúbkovanú bránu. Katastrálny obrys ostáva zachovaný.",
  "3174": "Súp. č. 5636. Pultová strecha podľa dvoch miestnych meraní. Po úprave zodpovedá 609 zo 647 červených bodov rovine do 20 cm. Vzájomná výška jázd 20 a 44 vychádza z porovnania dvora a terénu.",
  "4181": "Cukrovarská 131/23. Koncový sklon podľa uličného skenu. Podiel bodov do 30 cm sa zvýšil z 89,55 na 98,55 %.",
  "4232": "Cukrovarská 6102/3B. Na zábere 2 je súvislý modrý panel s červenými rohmi. Priestor pod ním zostáva prejazdný podľa skenu. Zadná časť nemá doložené všetky povrchy.",
  "4233": "Cukrovarská 5402/3A. Umývareň Bubble bay podľa mapy a farebného skenu. V modeli sú tri otvorené pruhy a uzavretá užšia časť medzi dvomi radmi podpier. Priečky majú vlastné kolízie.",
  "4375": "Záhradnícka 189/10. Prístavba má nižší samostatný hrebeň. Na 2 314 bodoch je podiel odchýlok do 30 cm po oprave koncového sklonu 97,02 %.",
  "4501": "I. Hatvaniho 13. Podľa prejazdu 36 a fotografie steny 4 je na dvorovej strane 24 veľkých okien a deväť presklených častí vstupov. Upravené obe steny, piliere, sokel aj obrys kolízie. Ostáva preveriť vyššie odrazy.",
  "4595": "K. Mikszátha 41. Tri samostatné výšky a zadné krídlo doložené registrom budov aj jazdou 28. Zamerané komíny, sklon skrytej časti dvora je približný.",
  "4596": "K. Mikszátha 37. Sklon 0,981 a výška hrebeňa 9,75 m sú podložené iba na jednej hlavnej strane strechy. Protiľahlý sklon je odvodený.",
  "4622": "Záhradnícka 185/2. Po doplnení valby je 92,87 % bodov do 30 cm. Vysoké odrazy pokračujúce cez obe hrany v oblúku môžu byť vedením.",
  "4831": "Daxnerova 29. Tri samostatné prvky nad strechou podľa výškových hrán. Rozptýlené svetlé odrazy ostávajú bez určenia.",
  "4933": "Železničná 37. Dve jazdy ukazujú štyri komíny a dva stožiare, so vzájomným výškovým posunom asi 2 m. Hrebeň podľa miestneho zarovnania má 15,10 m. Pri spoločnom porovnaní po zarovnaní je do 24 cm 2 807 zo 7 090 bodov. V pôvodnej zlúčenej vrstve je zhoda horšia. Treba potvrdiť výšku nezávislým meraním.",
  "5138": "K. Mikszátha 62. Na zábere 1 je pár okien na každej medzipodeste a ďalší v štíte. Ponechaná polvalba s hrebeňom 10,96 m, svetlíky aj rebrík. Priľahlé krídlo zakrýva spodok druhého štítu.",
  "5331": "K. Mikszátha 77. Prepojené strechy a štyri zvislé prvky podľa skenu. V tolerancii 30 cm je 7 307 zo 7 807 bodov. Západný sklon je odvodený z opačného.",
  "5340": "Pivovarská. Otvorený prístrešok s dvoma meranými strešnými rovinami do výšky 3,79 m. Sken ukazuje tri predné stojky. Zadné podpery sú odvodené, otvoreným čelom sa dá prejsť.",
  "5434": "Nízka strecha s atikou 3,47 m, tri okná a jeden širší tmavý vstup. Odsadenia 45 a 51 cm zohľadňuje aj kolízia. Účel druhého tmavého pásu, sklon pod korunou a detaily krídel sú neisté.",
  "5718": "Č. 6184. Predná garáž s atikou 3,92 m a šedou bránou. Bránu potvrdzuje 132 zo 146 bodov. Vzadu ostáva dom s výškou podľa registra. Sklon nájazdu podľa meraní.",
  "5759": "Červená garážová brána a bočné dvere podľa záberu 2 a farebného skenu. V otvoroch je 72 zo 74 a 43 zo 45 porovnávaných bodov. Sklon nájazdu je upravený podľa terénu.",
  "5942": "Na zábere 3 reštaurácie vidno vysoký pás s desiatimi dielmi, druhý dvojúrovňový pás a červené vráta. Vedľajšia hala je samostatný objekt RS_6536. Na južnej stene chýba pohľad na otvory.",
  "6082": "Sobôtka, depo DPD. Sken a dva pohľady dokladajú päť osí pri nakladacej strane, striešku, tri svetlíky a dva krátke otvory. Na opačnej strane sú dve červené brány a na štíte vstup s nadsvetlíkom. Ďalšie miesta zakrývajú autá.",
  "6183": "Sobôtka. Podľa ortofota a obrysu budovy je západne od prejazdu červená strecha s plochou 40,51 m². Trasa 1073 vedie okolo nej. Výška je odvodená od susednej rímsy. O stenách a otvoroch chýbajú údaje.",
  "6536": "Samostatná hala pri reštaurácii. Plocha 174,60 m², vrchol 5,99 m, spoločná stena a samostatná kolízia. Kataster Tomášová, parcely 833/142 a 833/143. Časť povrchov na juhu nie je fotograficky doložená.",
  "6537": "Dostojevského, parcela C 428. Pôdorys 123,05 m² potvrdzujú register budov, ortofoto a tri steny v skene. Hrebeň 6,10 m nad miestnou úrovňou ulice. Nie je dostupná fotografia zadnej strany.",
  "4731": "Na námestí M. Tompu je odskok v stene a pôvodné schodisko doložené jazdou 31. Dvere potvrdzuje 1 146 vzoriek, výškový profil 9 448 bodov. Vnútorné členenie dverí je približné.",
  "1444": "Na streche s novým rezom ostáva odtieň podľa pôvodného merania GKÚ. Textúra a jej farebná korekcia sa používajú spolu. Tvar a farba sa vyhodnocujú samostatne.",
  "3014": "Na streche s novým rezom ostáva odtieň podľa pôvodného merania GKÚ. Textúra a jej farebná korekcia sa používajú spolu. Tvar a farba sa vyhodnocujú samostatne.",
  "1033": "Na streche s novým rezom ostáva odtieň podľa pôvodného merania GKÚ. Textúra a jej farebná korekcia sa používajú spolu. Tvar a farba sa vyhodnocujú samostatne.",
  "2134": "Na streche s novým rezom ostáva odtieň podľa pôvodného merania GKÚ. Textúra a jej farebná korekcia sa používajú spolu. Tvar a farba sa vyhodnocujú samostatne.",
  "3039": "Oceľové stĺpy a vedenie od rohu budovy 3032 podľa 250 návratov v 44 úsekoch. Meraný priehyb, dĺžka približne 52 m. Prierez je odhad."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "13": "Merané svahy a komín. Medián zvislej odchýlky na 1 407 vzorkách je 8,94 cm. Fotografia fasády chýba.",
  "1199": "Sedliacka 33. Tri telesá komínov a stožiar podľa rezov nad krytinou. Medián 9,12 cm stále presahuje hranicu 9 cm.",
  "1414": "Zamerané štyri komíny a presah 42 cm nad oknom. Červený podhľad zachytilo 36 bodov. Medián odchýlky strechy zostáva 9,39 cm.",
  "1433": "Tomašovská 47. Natočenie hrebeňa podľa oboch svahov znížilo medián odchýlky z 10,18 na 8,71 cm.",
  "1438": "Tomašovská 55. Po natočení hrebeňa podľa oboch svahov je medián 9,34 cm. Tvar ešte vyžaduje kontrolu.",
  "1531": "Krajná 1. Nárožia valby podľa štyroch nameraných línií. Medián odchýlky klesol z 9,22 na 8,89 cm.",
  "1556": "Novosadská 21. Polvalba a valba na protiľahlých koncoch podľa ortofota a skenu. Svetlý pás pokračuje aj mimo domu, preto ostal bez vikiera.",
  "2362": "P. Dobšinského, súp. č. 1949. Osem zapustených polí, atiky 4,64 m a 6,24 m. Tri jazdy potvrdzujú rozdiel 1,76 m pri tabuli. Vstupy a obsah tabule z výrezu steny 11 nevidieť. Nad modelom zostávajú ďalšie body.",
  "2751": "Snímky troch stien dokladajú šesť okien, dve strešné okná a rozhranie omietky. Susedné panorámy potvrdzujú orientáciu značky Zákaz státia. Spodný okraj dvorového okna je odvodený zo skenu.",
  "5033": "Jarná 4. Hrana strechy je vo výške 5,05 m. Dva komíny a anténa podľa merania. Súčasťou skenu je aj kábel. V tolerancii 30 cm je 85,93 % bodov.",
  "5036": "Jarná 9. Vyvýšená časť vpredu, znížené okraje, štít, dva komíny a anténa. Odvrátený sklon zadného štítu je odhadnutý podľa meranej strany. V tolerancii 30 cm je 89,94 % bodov.",
  "6538": "Kaplnka na parcele C 494/36. Evidovaný obrys má 39,41 m² a výšku 11 m. Viditeľný obrys s oblým záverom má podľa skenu 60,01 m². Hrebeň je vo výške 9,66 m a špica 15,48 m. Chýba čistý pohľad na priečelie a vrchol veže."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "1188": "Po spresnení výšky terénu zostáva osadená strecha s meraným hrebeňom 6,76 m. Na celú plochu je dostupných iba 587 bodov.",
  "3207": "Ortofoto potvrdzuje presah korún nad strechu. Na 2 220 bodoch do 25 cm od čela je 95. aj 99. percentil výšky 4,84 m. Tri úzke prvky vystupujú vyššie.",
  "3338": "Rožňavská, súp. č. 2694. Svetlá nízka prístavba na ortofote prilieha k vysokej strane pultovej strechy suseda č. 3339. Výška 3,80 m je odhad. Pre chýbajúci pohľad na priečelie ostáva členenie stien neoverené."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(" ");
}
for(const [id,note] of Object.entries({
  "60": "Tomášová, parcela C 895/23. Na mieste obytného domu s valbou je priemyselný objekt. Biela pultová strecha je zo skenu a ortofota. Profil jej okraja stúpa z 2,46 na 3,56 m nad miestnym povrchom. Priame zábery stien chýbajú.",
  "829": "Tomašovská 1220/6. Na výreze steny 6 sú dve hlavné a dve pivničné okná aj svetlá skrinka. Zapustenie potvrdzuje 95, 91, 17 a 13 vzoriek.",
  "934": "Súp. č. 1803. Výrezy stien 18, 22 a 23 a jazda 7 ukazujú odsadené pásy a dve roviny. Na stene 23 je nízky otvor v hĺbke 18 cm. Ostatné strany zostávajú na overenie.",
  "1064": "Sedliacka 1130/5. Spodný rad je na snímke steny 0, horný podľa meraní ostení. Strecha pôvodne pretínala okná. Nový hrebeň vo výške 9,34 m a rímsa 5,47 m. Z 1 741 bodov je 96,9 % do 30 cm od krytiny. Zadná plocha je interpolovaná podľa okrajov.",
  "1280": "P. Dobšinského 1744/2. Obidva presklené pásy nad vestibulom prebiehajú až po ďalší nosník. Päť zvislých deliacich prvkov v rozstupe 90 cm podľa jázd 8 a 48.",
  "1608": "Súp. č. 4006. Tri výrezy a jazdy 40 a 48 potvrdzujú zníženie okraja strechy na 3,66 m a vrchol 6,76 m. Na štíte je zapustený otvor s hĺbkou 12 cm. Výplň ani nápis zo záberu nevidieť.",
  "1610": "Súp. č. 4027. Prístrešok na drevo na nároží zo záberu steny 7. Presah 1,45 m je z 222 návratov jazdy 40, poloha zvodu z 32 bodov a uložený materiál z 882 meraní.",
  "2166": "Samostatná kontrola jazdy 24. Posun dlažby voči terénu hry bol 4,74 m na 111 miestach pred budovou a 4,94 m na ďalších 30 z bočnej strany. Po odpočítaní predného posunu vychádza vrchol na 20,24 m. Merania na zvyšných dvoch stranách chýbajú. Obe vrstvy skenu zostávajú v kontrole.",
  "2528": "Družstevná 7. Zamerané zapustenie a trojdielne členenie okien, tri doplnené osi a strieška 3,25 × 1,15 m. Jazdy 46 a 47 potvrdzujú spodný rad. Horný rad je pod korunami stromov a vychádza z opakovania rastra.",
  "2529": "Družstevná 9. Nižšia technická prístavba s ustúpenými poschodiami. Dva vonkajšie prieduchy dosahujú 14,53 a 14,69 m. Priemery a konzoly sú približné.",
  "3039": "Štyri snímky a jazda 40 ukazujú vodorovný bočný lem nad spádovanou strechou. Dve krátke zvislice pri prednej hrane podľa 148 vzoriek dosahujú 5,44 m. Lano je samostatné.",
  "5576": "Súp. č. 3236. Jazda 19 ukazuje dvojfarebnú rímsu a dva úzke strešné prvky vo výške 6,12 m. Spodok bočnej fasády zakrýva plot.",
  "6124": "Garáž na Západe. Výrez bočnej steny a samostatný sken Západ 4 dokladajú tmavý sokel 95 cm a dve svetlé krytky. Umiestnenie garáže je naďalej podľa úradného obrysu, voči skenu je rozdiel asi 52 cm.",
  "6539": "Tomášová, parcela C 895/3. V dvore je zelená konštrukcia v tvare L s otvorenou stranou. Strecha a nosné steny podľa ortofota a SRF1. Čistý pohľad do dvora chýba.",
  "6540": "Parcela C 1670/13. Oblúkové prestrešenie s otvorenou stranou z piatich meraných rezov. Výšky klesajú zo 4,16 na 3,59 m. Vzadu je len osem vzoriek pri podperách. Krytina medzi rezmi je interpolovaná. Chýba čitateľná fotografia priestoru pod prístreškom.",
  "2160": "Kúpeľná 14. Dve koruny stromov za vstupom podľa 2 071 a 13 818 bodov z jazdy 15 a ortofota. Polohy zakrytých kmeňov sú odhadom.",
  "2757": "Na Kúpeľnej je sedem vodičov na dvoch stĺpoch. Priebeh preverený v 201 priečnych rezoch podľa jázd 15 a 16. Hrúbky a kovania sú približné.",
  "2022": "Súpisné číslo 4380. Na fotografii 2022_1 je zvislý nápis RIMAVA, stredný broskyňový pás a šesť osí v troch plných radoch nad suterénom. Farebný profil 2022_2 a priečne rezy SRF1 rozlišujú štíty a horný pás strmej strechy. Úprava zachováva skorší hrebeň 16,92 m. Spojenie oboch krídel nad štítmi je približné. Na overenie zostávajú vstupy a zadné steny 4, 5.",
  "2355": "P. Dobšinského 1092/30. Fotografia 2355_4 ukazuje dve podlažia s dvojicami okien, strednou osou a nízkymi svetlíkmi. SRF1 zachytáva spodný zlom krytiny okolo 9,55 m, strmý pás približne po 14 m a zadný štít pri 15,55 m. Horné otvory vychádzajú z farebných a hĺbkových profilov. Styk oboch krídel, spodné časti zakrytých stien a poloha vstupov zatiaľ nie sú potvrdené.",
  "1276": "Sídlisko Rimava 1063/41 až 45. Fotografie 1276_4 a 1276_5 ukazujú dve samostatné farebné polia štítu a balkóny. Registrované rezy SRF1 rozlišujú osem radov s rozstupom okolo 2,81 m, tri zasklené schodiská a štyri zvislé skupiny balkónov. Na stene 13 vystupujú dve vedľa seba. Polohy zakrytých svetlíkov aj časti výplní sú približné.",
  "1277": "Sídlisko Rimava 1063/35 až 39. Farebný sken 1277_15 dokladá tri tmavé schodiskové polia a samostatné červené a oranžové plochy pri horných troch radoch. Päť zvislých skupín balkónov podporujú profily hĺbok z dvora. Samostatná zdrojová fotografia tejto časti chýba. Farbu zakrytého štítu a detaily zábradlia treba ešte potvrdiť.",
  "3341": "Družstevná 839/8. Na zadnom sklone strechy sú podľa ortofota a SRF1 dve zvislé telesá, pri vodorovných osiach 2,88 a 13,25 m od začiatku steny 0. Profily 78 a 57 bodov siahajú do 12,02 a 12,18 m nad základňou. Materiál ostáva približný. Vyššie body pri prednom odkvape bez zreteľného napojenia na strechu zostávajú na preverenie."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "1": "Okružná 1884/118. Na snímkach stien 9 až 11 vidieť zapustený vstup so schodiskom a červené označenia pri bránach. Jazda 9 zaznamenala 789 bodov čela a 109 bodov zadnej steny. Hĺbka je 6,43 m. Päť úrovní je čitateľných, počet stupňov medzi nimi je odhadnutý.",
  "610": "Športová 1. Na stene 36 podľa jazdy 24 sú dvojice úzkych okien v štyroch radoch po 32. Na stene 18 je po osem širokých polí a na 33 päť okien nad sebou. Na zakrytých miestach sa opakuje rovnaký rozstup. Polohu dvornej steny voči pôdorysu treba ešte preveriť.",
  "934": "Ďalšia kontrola č. 1803. Snímky stien 5 a 13 a meranie stien 4 a 9 potvrdzujú rozdielne hĺbky. Šesť výkladov a päť pilierov na stene 4 dokladá 1 350 bodov. Vstup na stene 9 je zapustený približne 91 cm, vedľa neho je červený pás. Nápis nie je čitateľný.",
  "2827": "Gymnázium I. Kraska, P. Hostinského 3. Z 4 440 bodov jazdy 24 vychádza na stene 2 rozstup 3 m a na stene 11 rozstup 1,80 m a plný stredový pilier. Devätnásť otvorov v dvoch stenách má zapustenie okolo 30 cm. Spodná hrana za stromami a dve zakryté polia sú približné.",
  "4119": "Hala na parcele 2730/58. Pôdorys a výška 7 m z registra budov, hrdzavé pásy podľa ortofota. V okolí obrysu je 731 bodov nad terénom. Sklon krytiny je odhad.",
  "4121": "Krídlo na parcele 2730/57. Výška 7 m a obrys z registra budov. Smer hrebeňa potvrdzuje ortofoto. Sklon strechy a vzhľad obvodových stien ostávajú na overenie. Chýbajú body zo skenu.",
  "4929": "Železničná 31. Strešné okná a komín podľa skenov a ortofota. Miestne zarovnané jazdy 30 a 47 majú po úprave 6 105 zo 7 853 bodov do 24 cm od strechy oproti pôvodným 1 370. Presný sklon zadnej časti pri odkvape nie je doložený.",
  "4936": "Železničná 29. Dva komíny, dve strešné okná a dva stožiare. Po miestnom zarovnaní jázd 30 a 47 je od opravenej strechy do 24 cm spolu 10 022 z 15 797 bodov, pred úpravou ich bolo 4 135. Zlúčený sken bez korekcie dáva iný výsledok. Členenie rámov a krytky sú približné.",
  "5665": "Na zábere steny 3 je garáž so štítom. Podľa 532 bodov je hrebeň vo výške 3,87 m, medián odchýlky klesol z 50,8 na 5,9 cm. Zadná stena je zameraná len čiastočne.",
  "5760": "Dva zábery stien 2 a 3 a 429 bodov potvrdzujú sedlovú strechu s výškou 3,49 m. Medián odchýlky je 9,7 cm, pri pôvodnej plochej streche to bolo 14,3 cm. Hĺbka vzadu je odhad.",
  "6098": "Západ. Farba štítu zo steny 0, porovnaná s 2 093 pixelmi samostatného záznamu Západ 4. Výsledný odtieň je približný.",
  "6515": "Západ. Stena 0 je svetlá, priľahlá stena 1 sivomodrá. Odlišné odtiene doložené na 1 058 a 2 116 pixeloch zo Západu 4. Tienenie a expozícia môžu farbu skresliť.",
  "6541": "Parcela 2730/115. Nový model podľa obrysu a výšky 6 m z registra a podľa ortofota. V okolí obrysu je iba 32 bodov nad terénom. Sklon strechy a steny nie sú dostatočne doložené.",
  "6542": "Parcela 2730/116. Výška 7 m z registra, 788 bodov pri obryse. Z 12 rezov východnej časti štítu vychádza sklon približne 25,8 %. Na kontrolu otvorov chýba fotografia.",
  "6543": "Parcela C 2950/13. Obrys a výška 14 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6544": "Parcela C 2950/27. Obrys a výška 7 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6545": "Parcela C 2903/51. Obrys a výška 7 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6546": "Parcela C 3803/20. Obrys a výška 8 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6547": "Parcela C 3803/31. Obrys a výška 7 m sú z registra budov. Ortofoto GKÚ a NLC dokladá oblúkovú strechu. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6548": "Parcela C 2903/59. Obrys a výška 11 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6549": "Parcela C 2903/60. Obrys a výška 8 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6550": "Parcela C 3675/18. Obrys a výška 25 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6551": "Parcela C 3675/18. Obrys a výška 7 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6552": "Parcela C 3675/52. Obrys a výška 6 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6553": "Parcela C 3675/18. Obrys a výška 7 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6554": "Parcela C 3759/12. Obrys a výška 6 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6555": "Parcela C 3759/3. Obrys a výška 8 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6556": "Parcela C 3759/4. Obrys a výška 7 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6557": "Parcela C 3713/2. Obrys a výška 6 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6558": "Parcela C 854/26. Obrys a výška 5 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "6559": "Parcela C 2969/3. Obrys a výška 5 m sú z registra budov. Ortofoto GKÚ a NLC dokladá tvar a odtieň strechy. Pri obryse chýbajú nadzemné body uličného skenu. Detail fasády a výška odkvapu sú neoverené.",
  "916": "Rybárska 1634. Na štítoch 916_0 a 916_5 vidno dva nízke vystupujúce kryty, odlišné od vchodov. SRF1 potvrdzuje pred lícom body do výšky 2,07 m pri u ≈ 8,1 a 2,4 m. Na 916_5 je aj sivofialový pás vo výške 2,8 až 4,1 m. Zakryté detaily a účel zariadení sú neurčené.",
  "920": "Rybárska 1630. Fotografie 920_0 a 920_2 potvrdzujú zelenú spodnú časť oboch štítov bez okien. Na oboch farebných rezoch SRF1 sú nad ňou tri pásy od svetlého po sivomodrý a zelený, na 920_2 zlomy pri 8,55 a 14,18 m. Odtiene sú približné. Obsah čiastočne prekrytej tabule nie je doplnený.",
  "922": "Rybárska 1632. Fotografia 922_48 a päť výškových pásov SRF1 potvrdzujú jednu os okien a jednu os lodžií. Odstránená tretia os, skupiny troch suterénnych okien podľa 922_48, 922_31 a 922_35. Pod ľavou osou časť zakrýva ker. Na štíte 922_25 farebný SRF1 potvrdzuje okrový rám s bordovou priečkou, bez dopĺňania na protiľahlom štíte. Odtiene a rozhrania sú približné.",
  "2202": "Jánošíkova 1531/16 a 18. V registrovanej dlaždici SRF1 -7_-1 sú nad hrebeňom tri súvislé podlhovasté bloky, 40, 35 a 18 bodov vo výške 14,68–15,50 m v úzkych výrezoch. Osi 12,86, 17,85 a 22,58 m merané od začiatku hrany 2. Najvyšší blok 15,26 m. Výška hrebeňa 14,48 m a tri podlažia ostali zachované. Tvar jednotlivých výduchov ani riedke vyššie body nie sú dostatočne doložené."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "29": "Severná časť haly. Podľa ortofota ostalo 145,62 m². Údaj o výške 5 m patrí pôvodnému celku. Bez nového merania je výška tejto časti odhad.",
  "1127": "Priemyselný objekt. Na zábere steny 0 je vlnitý modrý plech s rozstupom asi 10 cm a bielou tabuľou. Text sa nedá prečítať. Valená strecha má vrchol vo výške 5,32 m, medián odchýlky od 3 008 bodov je 4,8 cm. Čelo v podklade je asi 61 cm pred skenom, zostáva na pôvodnej hranici. Pohľad zozadu chýba.",
  "1281": "P. Dobšinského. Pri schodisku je vo výške od 3,83 m viditeľný ochranný kôš. V jazde 48 vychádza na 201 bodoch šesť obručí po približne 1,6 m. Presný prierez kovu a rozstupy priečok rebríka nie sú určené.",
  "1616": "Pavilón so súpisným číslom 4042. Na kratšej stene tri otvory šírky 84, 101 a 116 cm, v rohu výstupok 64 cm. Na streche sú dve zvislice do 5,91 a 5,27 m. Druhú podopierajú len štyri body z jazdy 40. Priečny rozmer je odhad. Fotografia chýba.",
  "1725": "Školská budova č. 3117. Dvanásť otvorov podľa 4 253 bodov na stene 5 z jazdy 9. Spodné veľké polia sú zapustené 1,34 m a horné len 39 cm. Stena 3 je na snímke rozostrená. Zakryté deliace prvky sú približné.",
  "2526": "Družstevná. Jazda 46 na stene 2 rozlišuje tri krídla. Hĺbka okien po podlažiach je 25 až 35 cm voči okolitej omietke.",
  "2529": "Družstevná 9. Na stene 19 je zapustenie podľa jazdy 45. Zmenené členenie na tri krídla. Časť okien je zakrytá, hĺbka je tam odvodená od susedných otvorov.",
  "2570": "B. Bartóka 40. Snímky stien 3, 4 a 6 a jazdy 16, 20, 26 potvrdzujú schody pri oboch dverách. Zapustenie 44 a 45 cm, medzi nimi vystupujúci diel 20 cm. Na štíte je tmavá tabuľa doložená 294 bodmi, obsah z fotografie neprečítame.",
  "2577": "Školská 15. V jazde 45 sa ukázala prístavba 6,79 × 3,31 m so strechou klesajúcou z 2,36 na 2,04 m. Obrys doplnku v registri chýba. Na dvoch stenách 1 477 bodov. Účel prístavby a presné členenie skiel sú neisté.",
  "2601": "Školská. Na streche spojovacieho traktu vidno dve línie vedenia. Každá sa v jazdách 15 a 26 po vyrovnaní výšok zhoduje na všetkých 241 vzorkách do 24 cm. Počet jednotlivých vodičov je nejasný.",
  "2634": "Školská 8. Dve lampy s ramenom a dve krivky vedenia. V jazdách 15 a 26 po miestnom zarovnaní je v pásme 24 cm od 226 do 241 z 241 kontrolných miest na každej línii. Priemer vodičov je približný.",
  "2776": "Pri Kúpeľnej je v starom obryse domu parkovisko. Ortofoto GKÚ a NLC a panorámy 1776946754.615631, 1776946750.218366 a 1778490949.772792 ukazujú voľnú plochu. V strede je 2 296 bodov do 1,99 m, bez strechy. Štyri koruny podopiera 515 bodov. Rozstup stĺpikov a presný priebeh plota sú odhad. Plocha 105,34 m² sa týka starého obrysu, nie výmery celého parkoviska.",
  "2806": "Bottovej 2. Zo strechy vedie kábel k štítu na Školskej. Doplnený komín s úzkym zakončením a samostatná anténa podľa merania.",
  "2985": "Školská 3. Západný štít, východná valba a štyri komíny podľa skenu a ortofota. Hrebeň je vo výške 14,38 m. Na 2 432 bodoch sklonov klesla mediánová odchýlka z 27,7 na 9 cm. Pri štíte klesla zo 66,6 na 7,6 cm.",
  "2990": "Školská 1. Dva komíny a vedenie od Bottovej 2 k štítu na Školskej 3. V troch prejazdoch po miestnom zarovnaní výšok sa vedenie zhoduje do 25 cm na 276, 223 a 291 z 291 kontrolných miest.",
  "3862": "Priemyselný areál, parcely 3778/9 a 3778/10. Výška 6 m a hranice stavby podľa registra. Smer strechy podľa ortofota. Pri stenách chýbajú body zo skenu.",
  "4159": "V priemyselnom dvore je hala, ktorá bola zakreslená ako predajňa. Obrys a výška 9 m z registra. Smer strechy podľa ortofota, sklon zostáva odhadom. Chýba fotografia fasád.",
  "4413": "Súp. č. 2948. V priemyselnom dvore je hala so sedlovou strechou. Pozdĺž štítu je 31 rezov s odchýlkou 5,2 cm. Hrebeň je asi 8,08 m nad najnižším terénom, 7,08 m nad úrovňou modelu. Registrované 4 m zostávajú v rozpore so skenom.",
  "4736": "Jesenského 1. Dve dvojice vysokých okien a priechodný chodník pod prístreškom s ôsmimi stĺpmi. Po korekcii dlažby v jazdách 20 a 31 je svetlá výška 2,97 m, atika 11 m a nadstavba 14,08 m. Stenu dokladá 9 030 bodov, podhľad 2 677. Záber steny 4 pokrýva len spodnú časť.",
  "5142": "Svetlomodrý štít podľa 33 rezov s mediánom odchýlky 6,5 cm. Štít dosahuje 5,79 m. Presné členenie ostatných stien treba preveriť.",
  "6560": "Silo na parcele 3713/4. Výška 12 m z registra, umiestnenie a tvar podľa obrysu a ortofota. V tesnej blízkosti hranice terénu chýbajú zvislé rezy zo skenera.",
  "6561": "Parcely 2950/26 a 2950/3. Výška 7 m a pôdorys z registra, strecha podľa ortofota. Sklon a steny bez priameho merania.",
  "6562": "Parcela 2903/52. Obrys a výška 5 m z registra, tvar podľa ortofota. Chýba meranie stien.",
  "6563": "Parcela 3803/27. Obrys a výška 5 m z registra. Poloha pri ceste overená voči okraju vozovky. Chýba meranie stien.",
  "6564": "Parcela 2903/2. Na východnej strane 450 bodov po výšku 6,01 m podporuje výšku 6 m v registri. Stena je v skene posunutá 1,35 m dovnútra. V modeli ostala hranica registra.",
  "6565": "Parcela 3713/5. Výška 5 m z registra, obrys podľa ortofota. Bočný výstupok 21,87 m² z registra nie je na ortofote viditeľný. Ostáva na kontrolu.",
  "2205": "Jánošíkova. Na šiestich pôvodných pôdorysoch je päť dvojkrídlových brán s presklením. Šírky otvorov od 2,34 do 2,71 m. Farebnosť troch sivých a dvoch červených brán dokladá 99 bodov na krídlach a zábery vrátane steny 2208_0. Strom zakrýva časť štvrtého okna. Pôvodné hranice sú zachované.",
  "2208": "Jánošíkova. Na šiestich pôvodných pôdorysoch je päť dvojkrídlových brán s presklením. Šírky otvorov od 2,34 do 2,71 m. Farebnosť troch sivých a dvoch červených brán dokladá 99 bodov na krídlach a zábery vrátane steny 2208_0. Strom zakrýva časť štvrtého okna. Pôvodné hranice sú zachované.",
  "2210": "Jánošíkova. Na šiestich pôvodných pôdorysoch je päť dvojkrídlových brán s presklením. Šírky otvorov od 2,34 do 2,71 m. Farebnosť troch sivých a dvoch červených brán dokladá 99 bodov na krídlach a zábery vrátane steny 2208_0. Strom zakrýva časť štvrtého okna. Pôvodné hranice sú zachované.",
  "2211": "Jánošíkova. Na šiestich pôvodných pôdorysoch je päť dvojkrídlových brán s presklením. Šírky otvorov od 2,34 do 2,71 m. Farebnosť troch sivých a dvoch červených brán dokladá 99 bodov na krídlach a zábery vrátane steny 2208_0. Strom zakrýva časť štvrtého okna. Pôvodné hranice sú zachované.",
  "2213": "Jánošíkova. Na šiestich pôvodných pôdorysoch je päť dvojkrídlových brán s presklením. Šírky otvorov od 2,34 do 2,71 m. Farebnosť troch sivých a dvoch červených brán dokladá 99 bodov na krídlach a zábery vrátane steny 2208_0. Strom zakrýva časť štvrtého okna. Pôvodné hranice sú zachované.",
  "2215": "Jánošíkova. Na šiestich pôvodných pôdorysoch je päť dvojkrídlových brán s presklením. Šírky otvorov od 2,34 do 2,71 m. Farebnosť troch sivých a dvoch červených brán dokladá 99 bodov na krídlach a zábery vrátane steny 2208_0. Strom zakrýva časť štvrtého okna. Pôvodné hranice sú zachované.",
  "854": "L. Novomeského 247, zalomenie k Dr. V. Clementisa. Doteraz prázdna stena 46 v farebnom SRF1 -19_1 preukázateľne obsahuje po dve lodžie medzi oknami na všetkých ôsmich podlažiach. Pod nimi sú dva výklenky, po bokoch suterénne okná. Pravá krajná os ustupuje približne o 1,2 m. Na štvrtej úrovni má pravá lodžia súvislý predný povrch. Členenie rámov je odvodené z doložených susedných stien 854_4 a 854_12. Hrana 46 nemá samostatnú fotografiu v atlase, ostatné zasklenia ostávajú neisté.",
  "927": "T. Vansovej 1750. Na štítoch 44 a 54 sú v SRF1 -20_2, -20_3 a -19_3 pomedzi farebné polia čitateľné dve úzke osi okien. Na hrane 44 sú po registrácii viditeľné hĺbkové prerušenia v ôsmich radoch po 2,8 m. Na 54 sa výškové pásy prekrývajú, polohu osi určuje miestny sken a výšku okien odvodený raster z 44. Náter je približný. Vystupujúce výťahové šachty ostali nezasklené.",
  "856": "Kirejevská 1173. Na štíte 26 farebný SRF1 -17_1 ukazuje jednu os zapustených okien po ôsmich podlažiach pri u ≈ 7,7 m. Murivo je prevažne okrové nižšie a svetlé hore. Rozhranie odtieňov a členenie skiel sú približné. Na protiľahlom štíte bez podkladov okná nepribudli.",
  "857": "S. Kollára 373. Na štíte 11 v SRF1 -18_1 vidno sedem svetlých obdĺžnikov od spodnej úrovne po šieste podlažie. V porovnaní s okolím chýba hĺbkové odsadenie, preto je doplnený iba náter, bez dopĺňania otvorov. Odtiene a okraje pásov sú približné."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "1420": "Na fotografii steny 0 je brána s dverami. V skene je brána zapustená 46 cm, zadná stena lodžie 1,41 m a strieška vystupuje 72 cm. Podklad tvorí 164, 155 a 70 bodov. Spodných 60 cm vstupu je zakrytých.",
  "1438": "Podľa skenu sú na bočných stenách štyri rozlíšené polia. Na 191 bodoch okraja strechy klesol medián odchýlky zo 44 na 13,9 cm. Pri celej streche ostáva odchýlka nad toleranciou.",
  "1724": "Čelo oproti budove č. 3117. V prejazde 9 sú dve okenné polia 2,20 × 1,65 m s rámom zapusteným 51 cm. Pri streche sú dva zvislé prvky do výšky 1,02 m nad odkvapom. Dolný ľavý okraj presklenia a prierezy prvkov na streche sú odhad.",
  "2147": "Mlynská 9. Dve nadstavby vo výškach 9,30 a 9,74 m podľa 97 bodov a ortofota. Vlastná strecha má 8,46 m. Anténa do 13,42 m je evidovaná osobitne. Výškový rozdiel oproti registru zostáva na kontrolu.",
  "2385": "Prepojenie s budovou č. 4620. Prejazd 43 a zábery 2385_3 a 2383_3 potvrdzujú krytú chodbu so štyrmi podperami. Zospodu má priechodnú výšku 3,63 m podľa 700 bodov. Farba krajných polí je odhad.",
  "2729": "Dukelských hrdinov 5. Na zábere 2729_0 a v skene sú dve strešné okná a dve nadstavby. Pri 2 862 bodoch nad odkvapom je medián odchýlky 6,9 cm. Bežný filter odstraňuje aj zelenú krytinu. Ostáva len 342 bodov, na potvrdenie zhody to nestačí.",
  "2770": "Dukelských hrdinov 3. Ortofoto a sken ukazujú dve nadstavby do 6,97 a 7,93 m. Zachytených je 20 a 51 bodov nad strechou. Tvar zakrytých častí nie je potvrdený.",
  "3301": "Turistická ubytovňa na Školskej 17. Prejazd 22, ortofoto a 5 376 bodov zadnej steny. Schodisko vystupuje o 94 cm. Doplnených 17 okenných polí a dvojica dverí. Zakrytý parapet a členenie okien zostávajú odhadom.",
  "4104": "Hala č. 2651. Stenu 3 tvorí súvislý plášť, na stene 4 sú zapustené dvere, znak z pôvodnej fotografie a tabuľa s 5 × 6 svetlými a tmavými políčkami. Rozloženie potvrdzuje 252 farebných bodov. Otvorená strieška je vedená samostatne pod číslom RS_6566.",
  "5043": "Nemocnica. V prejazde 47 je poloha okien voči nárožiu posunutá o 1,60 m podľa 1 003 bodov bočných stien. Nad prístavbou je 12 zapustených polí a tri ploché. Stromy zakrývajú väčšinu prízemia.",
  "6566": "Otvorená strieška pri hale č. 2651 s ôsmimi konzolami. Na fotografii 4104_4 a v 6 926 bodoch podhľadu sa dá sledovať plocha 190,99 m². Medián odchýlky je 6,9 cm. Rozdiel nad strechou zostáva na kontrolu.",
  "2794": "Súpisné číslo 2171. Farebný SRF1 -1_4, -1_5, 0_4, 0_5 a atlas 2794_0, 2794_1. Dva prejazdy opakujú tri horné rady po 15 osiach vrátane rovnakej tabule. Na siedmich nezávislých úsekoch vozovky 14,1 až 17,5 m pred domom sa zhodne opakuje výškový rozdiel približne 4,5 až 5,1 m. Spodný prejazd sedí na teréne, atika približne 13,2 m nad základňou modelu. Po odrátaní posunu sú dve strešné nadstavby približne v 16 m. Oba štíty majú po tri osi v štyroch radoch, na uličnom prízemí doložené dve krajné okná. Zvyšok prízemia, presná poloha vstupu, stred zadnej steny a obsah tabule sú neoverené.",
  "4386": "Čerenčianska 220/22, Rimavská Sobota. Atlas SRF1 4386_2, 4386_3 a 4386_5 a priame meranie farebného skenu -7_-9. Na hrane 3 deväť širokých osí s rozstupom 3,85 m a stredmi troch radov vo výškach 3,55, 6,69 a 9,82 m. Deväť nízkych okien vo výške 1 m patrí suterénu. Pre všetkých 36 otvorov je stred hlbšie za lícom než susedný múr. Na kratšej hrane 5 po päť užších okien a jediný zreteľný suterénny otvor. Na štíte 2 samostatný zvislý zasklený pás. Členenie otvorov na štíte 6, poloha vstupu a protiľahlá stena 1 ostávajú neoverené."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "54": "Ortofoto a 235 bodov skenu vnútri obrysu potvrdzujú nízku betónovú dosku bez stien.",
  "525": "Na ortofote je trávnik. Všetkých 240 vnútorných bodov je do 68 cm od terénu. Sken neukazuje zvislé steny na obvode.",
  "585": "Na ortofote je záhrada, na strane parkoviska sken zachytil úzky pás zelene. Všetkých 218 vnútorných bodov je pri zemi. Presný tvar porastu je odhad.",
  "1038": "Na fotografii štítu a v skene sú dve okná, tyrkysový štít a zelená tabuľa. Na sedlovej streche je osem vikierov. Pri 2 404 bodoch klesla priemerná absolútna chyba zo 40 na 14 cm. Kontrolná vzorka 1 432 bodov má medián 9,45 cm, nad toleranciou. Bočné steny nemajú fotografiu.",
  "1041": "Ortofoto a uličný sken ukazujú voľný dvor. Všetkých 54 vyšších bodov je pozdĺž jedinej priečky. Jej výška je približne 2,03 m. Rozmery krycej dosky sú odhad.",
  "2198": "Dvor pošty na Jánošíkovej 1. Na stene 5 je 24 presklených a osem plných polí v dvoch radoch, medzi nimi 15 vystupujúcich rebier. Na nižšom krídle sú dve červené výplne a kovový prvok do 11,50 m. Úchyty sú odhad. Prejazdy 25 a 43, fotografia a 1 214 bodov skenu.",
  "2797": "Na troch panorámach pri Mlynskej vidno trávnik, tri pagaštany a bielu šmykľavku. Vo všetkých 84 štvorcoch je zachytená úroveň zeme. Vzorky skenu ukazujú tri kmene a sklz šmykľavky. Polohy osí a šírky korún sú odhady.",
  "2802": "Dve fotografie a 3 970 bodov z jázd 15 a 16. Vstup je zapustený o 58 cm. Opravené boli ostenia 14 ďalších otvorov, matná fólia a dve vystupujúce kovové časti. Na nízkom krídle sú dve samostatne upraviteľné tabule, ich text sa nedá spoľahlivo prečítať.",
  "2828": "Staršie ortofoto ukazuje strechu. Na panorámach z Mlynskej vidno za plotom voľný pozemok. Všetkých 8 679 vnútorných bodov skenu je pri zemi. Pozemok pokračuje k RS_2829.",
  "2829": "Pokračovanie otvoreného dvora pri RS_2828. Vo vnútri je 1 509 bodov pri zemi. Pri ulici zostal úzky pás oplotenia s medzerou pri vjazde. Výška múrika 1,75 m je odhad podľa snímok a skenu.",
  "3042": "V staršom ortofote je strecha, register uvádza výšku 6 m. V aktuálnom skene je 27 878 vnútorných bodov v úrovni trávnika. Dve ramená ohradenia dokladá 4 825 a 485 bodov. Uličná fotografia chýba, zmena si vyžaduje overenie na mieste.",
  "3263": "Na ortofote je trávnatý ostrov medzi parkovacími miestami. Sken potvrdzuje 796 bodov pri zemi a žiadny bod vnútri nad 2,20 m. Parkovacie miesta nie sú blokované.",
  "3311": "Školská, súp. č. 4890. V prejazde 22 a na ortofote je nízka strecha od 3,74 do 4,18 m. Dvoje vyvýšených dverí, dve rôzne striešky, štyri stĺpy a osem okien podľa 2 624 bodov. Spodné schody a časť rámov sú odhadnuté.",
  "3979": "Ortofoto a 3 171 prízemných bodov ukazujú spevnenú plochu. Všetkých 64 vyšších bodov je na dvoch vodičoch. Samostatne zachytené sú tri podpery. Priečne vedenie je v časti priebehu iba odhadom.",
  "4043": "Rozvodňa. Obe fotografie a 224 bodov z prejazdu 5 potvrdzujú výklenky hlboké 84 a 80 cm, plné dvere a mriežku. Na strane 0 sú kruhová platňa a farebné štítky. Text sa nedá spoľahlivo prečítať.",
  "4132": "Hala pri silách na parcele C 2780/18. Podľa ZBGIS má nízka časť 12 m. Dve vysoké časti sú evidované zvlášť ako RS_6567 a RS_6568. Pri koľajach je na ortofote voľný priestor. Chýba uličná fotografia.",
  "4150": "Veža pri vlečke má podľa ZBGIS 47 m. Ortofoto ukazuje päť oblých buniek. Ich odkvap a vrchol sú odhadnuté na 35 a 37 m podľa posunu strechy na snímke. Bodové meranie stien a uličná fotografia chýbajú.",
  "4163": "Stena 2. Výška z 28 zvislých rezov skenu je 8,14 m, register uvádza 7 m. K dispozícii je 253 vhodných farebných bodov, fotografia chýba.",
  "3977": "Podľa ZBGIS a ortofota má hala 5 m. Blízke odrazy patria susedom č. 4163 a 4165. Fotografia fasády chýba.",
  "5138": "Na bočnej stene je päť otvorov v hĺbke 12 až 17 cm. Z prejazdu 32 je k dispozícii 330 vnútorných bodov a 178 na osteniach. Strieška nad priechodom má 3,54 × 1,49 m. Záber tejto bočnej steny chýba.",
  "5703": "Pri priecestí je na ortofote tráva. Sken ukazuje 235 vnútorných bodov pri zemi bez zvislej steny. Pôvodný obrys ZBGIS zostáva v evidencii.",
  "6567": "Vysoká časť síl podľa ZBGIS a ortofota na parcele C 2780/18. Výška 52 m, plocha 762,39 m². Chýba uličná fotografia aj blízky sken.",
  "6568": "Druhá vysoká časť síl na parcele C 2780/18 podľa ZBGIS a ortofota. Výška 45 m, plocha 195,06 m². Chýba uličná fotografia aj blízky sken.",
  "6569": "Priechodné zastrešenie nad koľajami. Podľa ZBGIS má plocha 302,61 m². Kóty priečneho krytu a sklon sú odhadnuté z ortofota.",
  "6570": "Západná prístavba podľa ZBGIS 239968 a ortofota. Plocha 78,27 m², výška 3 m. Fotografia steny chýba.",
  "6571": "Prístavba podľa ZBGIS 2055101 a ortofota. Plocha 61,65 m², výška 3 m. Fotografia steny chýba.",
  "4130": "Členenie haly podľa ortofota GKÚ a NLC. Registrovaná výška podľa ZBGIS je 8 m. Uličná fotografia a podrobné zameranie fasád chýbajú.",
  "4128": "Členenie haly podľa ortofota GKÚ a NLC. Registrovaná výška podľa ZBGIS je 10 m. Uličná fotografia a podrobné zameranie fasád chýbajú.",
  "4147": "Členenie haly podľa ortofota GKÚ a NLC. Registrovaná výška podľa ZBGIS je 6 m. Uličná fotografia a podrobné zameranie fasád chýbajú.",
  "4151": "Členenie haly podľa ortofota GKÚ a NLC. Registrovaná výška podľa ZBGIS je 5 m. Uličná fotografia a podrobné zameranie fasád chýbajú.",
  "4161": "Členenie haly podľa ortofota GKÚ a NLC. Registrovaná výška podľa ZBGIS je 8 m. Uličná fotografia a podrobné zameranie fasád chýbajú.",
  "4167": "Členenie haly podľa ortofota GKÚ a NLC. Registrovaná výška podľa ZBGIS je 4 m. Uličná fotografia a podrobné zameranie fasád chýbajú.",
  "4229": "Členenie haly podľa ortofota GKÚ a NLC. Registrovaná výška podľa ZBGIS je 6 m. Uličná fotografia a podrobné zameranie fasád chýbajú.",
  "56": "Členenie haly podľa ortofota GKÚ a NLC. Registrovaná výška podľa ZBGIS je 8 m. Uličná fotografia a podrobné zameranie fasád chýbajú.",
  "854": "L. Novomeského 247, vnútorný roh pri dome 850. Fotografia 854_1 a nezávislé meranie SRF1 -19_1 dokladajú na krátkej stene 1 jednu os zapustených okien na ôsmich podlažiach a nízky otvor v suteréne. Na kolmej stene 2 sú dve osi po osem otvorov a dole jeden nízky otvor, tmavý panel a predsadená strieška približne vo výške 3 m. Rozmery sú vztiahnuté na priesečník skenovaných stien, posun oproti mape je približne 0,56 m a 0,88 m. Hlavných vchodov je naďalej päť, funkcia spodného panela a detaily prahu sa nedali potvrdiť.",
  "4876": "Gorkého 1675/8. Fotografia 4876_7 ukazuje široké delené zasklenie schodiska a vstup pod ním. Na fotografii 4876_11 sú štyri rady po šesť osí v žltom krídle. Plochy 4876_3, 4876_9 a SRF1 3_-5 dokladajú polohu bočných otvorov a zapustené lodžie nad plným prízemím. Na stene 13 sken ukazuje hore 11 osí a tri políčka lodžií hlboké asi 1,3 m, v ďalších dvoch radoch sa opakujú ich bočné steny. Na zakrytých miestach vzadu ide o pokračovanie rastra. Členenie dverí, prah a detaily spodných radov vzadu ostávajú neoverené."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "3818": "Rožňavská 847/1. Fotografie 3818_2, _9 a _15 a registrované pohľady _0, _4 a _10 dokladajú desať radov. V SRF1 6_4 a 6_5 je na rovine schodiska 158 hlbších návratov vo všetkých desiatich osadeniach okien. Vchod je v úrovni chodníka pod prístreškom približne 2,83 m nad referenčnou úrovňou domu. Na _4 a _10 sú v pevnom rastri preukázateľne striedavé balkóny. Dva okraje atiky sú vo výške 31,15 m. Nad tým je menšia strojovňa s vrchom okolo 33,9 m. Časť _10 za stromami, presné delenie dverí a zariadenia nad strojovňou ostávajú neoverené.",
  "2530": "Rožňavská 849/5. Registrované rezy 2530_1, _3, _5, _10, _11 a SRF1 6_4 potvrdzujú desať radov, dve pevné a dve striedavé balkónové polia na každom podlaží a 14 viditeľných malých okien v sokli. Dve hrany atiky sú vo výške 30,96 m, strešná strojovňa 33,52 m. Pod prístreškom vstupu aj na chodníku je rovnaká výška. Ôsme okno schodiska zdola je odvodené opakovaním osí, detaily za zábradliami, dverami a drobné zariadenia nad strojovňou ostávajú neoverené.",
  "6": "Okružná 1916/61. V zadnom priečelí sú na každom podlaží štyri skupiny po štyroch tabuliach. Hĺbkové rozdiely 77 a 30 cm potvrdilo 2 653 bodov. Spodné priečky sú čiastočne zakryté, vzorom bola fotografia 6_1. Záber 6_2 a 8 743 ďalších bodov na stenách 3 a 5 ukazujú galériu s červeným parapetom, päť stĺpikov, dve brány a zníženú strechu vo výške 7,61 m. Prierez výduchu je odhadnutý.",
  "2798": "Sklad č. 2426. Na snímkach XGRIDS 1778490765.787268 a 1778490768.885340 je na severe voľný prejazd, nižší prístrešok na štyroch podperách a vyššie východné krídlo. V dvoch prejazdoch má predná rovina na 184 a 603 bodoch medián chyby 6,7 a 5,5 cm. Vyššia strecha má 318 bodov s mediánom 4,2 cm, plechová stena 612 bodov. Zadný okraj je čiastočne krytý stromami, jeho poloha je odhad.",
  "2801": "Technický objekt č. 2425. Štyri pouličné zábery XGRIDS 1778490768.885340, 1778490765.787268, 1776946934.203855 a 1778490787.973465 ukazujú servisné dvere, dvojkrídlo, bočné lamely, skriňu a banner. V skene sú dve posunuté vrstvy vozovky aj hornej hrany. Obe dávajú výšku 4,16 m oproti pôvodným 10,81 m. V ploche bannera je 219 bodov. Jeho obsah sa môže meniť.",
  "4493": "Hala č. 2778. Obnovený priemet strechy má 663,51 m². V 27 rezoch má profil medián chyby 7,6 cm. Vzhľadom na najnižšiu úroveň terénu dosahuje vrchol 9,45 m a predné čelo 7,83 m. Výška tmavého krídla 7 m vychádza z registra budov.",
  "3841": "Ortofoto a priemyselné využitie v registri ukazujú ľahkú halu. V okolí je len 212 použiteľných farebných bodov. Členenie otvorov zostáva neoverené.",
  "4164": "Administratívna budova so štyrmi strešnými rovinami. Výška v registri je 13 m. V úrovni 9,83 m sú body v každom z 12 pásov a pri odkvape 10,05 m v desiatich. Na overenie celých fasád to nestačí.",
  "4133": "Pôdorys a administratívne využitie sú z registra budov. Výška je 16 m a členenie na dve strešné roviny vychádza z ortofota. Fasády zatiaľ nie sú potvrdené.",
  "4572": "I. Hatvaniho 584/8. V zábere 4572_3 bola viditeľná iba spodná časť. Podľa prejazdu 36 je odkvap vo výške 10,40 m a hrebeň vo výške 13,09 m. Doplnené horné podlažie so štyrmi oknami a rímsami, tri strešné okná na uličnej strane a dve na zadnom krídle. Na 203 bodoch je medián 3,36 cm, 90 % chýb je do 8,27 cm. Zadný sklon vychádza z ortofota a zrkadlenia zameraného sklonu.",
  "1036": "V skene je hrebeň vo výške 8,52 m. Hra pri opakovanom načítaní prepisovala profil výškou z registra budov. Tri načítania už zachovávajú hrebeň aj stenu vysokú 3,80 m. Výška odkvapu a celý obvod fasád ešte vyžadujú potvrdenie.",
  "1399": "V skene je hrebeň vo výške 7,10 m. Hra pri opakovanom načítaní prepisovala profil výškou z registra budov. Tri načítania už zachovávajú hrebeň aj stenu vysokú 3,80 m. Výška odkvapu a celý obvod fasád ešte vyžadujú potvrdenie.",
  "4763": "V skene je hrebeň vo výške 8,52 m. Hra pri opakovanom načítaní prepisovala profil výškou z registra budov. Tri načítania už zachovávajú hrebeň aj stenu vysokú 3,80 m. Výška odkvapu a celý obvod fasád ešte vyžadujú potvrdenie.",
  "4652": "Na dvojici priečelí 4652 a 4655 sú spolu štyri okenné rámy a sedem otvorov v sokli. Zelený motív šírky 15 cm má v zábere 4655_2 spolu 24 opakovaní. Štyri projekcie podporuje 2 247 registračných bodov. V tomto dome sa medián priestorovej chyby strechy na 1 084 bodoch znížil zo 73,78 na 6,01 cm. Zadné sklony a časť nad oblúkom nemajú dosť meraní.",
  "4655": "Na dvojici priečelí 4652 a 4655 sú spolu štyri okenné rámy a sedem otvorov v sokli. Zelený motív šírky 15 cm má v zábere 4655_2 spolu 24 opakovaní. Štyri projekcie podporuje 2 247 registračných bodov. V tomto dome sa medián priestorovej chyby strechy na 1 793 bodoch znížil zo 75,34 na 5,71 cm. Zadné sklony a časť nad oblúkom nemajú dosť meraní.",
  "62": "V podkladoch strechy je sedlové ukončenie. Všeobecná výška z registra viedla k automatickému splošteniu. Obnovený štít, pôvodná výška steny 3,90 m zostáva odhadom. Chýba fotografia na overenie výšky.",
  "4253": "V podkladoch strechy je sedlové ukončenie. Všeobecná výška z registra viedla k automatickému splošteniu. Obnovený štít, pôvodná výška steny 3,80 m zostáva odhadom. Chýba fotografia na overenie výšky.",
  "1726": "Obnovená výška steny 5,90 m, na ktorú boli zamerané otvory. Pri novom prepočte z výšky budovy v registri by sa poloha okien voči streche zmenila. Nezamerané strany zostávajú na kontrolu.",
  "2837": "Obnovená výška steny 7,38 m, na ktorú boli zamerané otvory. Pri novom prepočte z výšky budovy v registri by sa poloha okien voči streche zmenila. Nezamerané strany zostávajú na kontrolu.",
  "4932": "Obnovená výška steny 3,80 m, na ktorú boli zamerané otvory. Pri novom prepočte z výšky budovy v registri by sa poloha okien voči streche zmenila. Nezamerané strany zostávajú na kontrolu.",
  "5073": "Obnovená výška steny 3,80 m, na ktorú boli zamerané otvory. Pri novom prepočte z výšky budovy v registri by sa poloha okien voči streche zmenila. Nezamerané strany zostávajú na kontrolu.",
  "5089": "Obnovená výška steny 3,80 m, na ktorú boli zamerané otvory. Pri novom prepočte z výšky budovy v registri by sa poloha okien voči streche zmenila. Nezamerané strany zostávajú na kontrolu."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2313": "Sídlisko Rimava 1060/5. Na reze 2313_3 je nad soklom desať radov. Na zadnej stene 2313_14 sa v piatich spodných radoch striedajú dve balkónové osi. SRF1 v strede západnej strany rozlišuje chodník −2,00 m, podestu −1,68 m a prístrešok približne 1,04 m. Atika je 31,65 m nad chodníkom. Herný terén je pri vstupe približne o 1,69 m nižšie než chodník v skene. Horná časť zadnej steny, okná stredu a členenie sokla sú neoverené. V suteréne sa nepridali nedoložené okná.",
  "2314": "Sídlisko Rimava 1061/7. Skeny 2314_2 a _15 ukazujú desať radov. Rezy _4 a _10 potvrdzujú striedanie balkónových polí v pevnom rastri, _0 a _4 dokladajú šesť malých otvorov sokla. Meraná podesta je 0,33 m nad chodníkom (−1,50 oproti −1,83 m). Atika je 31,60 m nad chodníkom. Herný terén je pri vstupe asi o 2,37 m nižšie než chodník v skene. Najvyššie okno schodiska sa odvodilo opakovaním rastra. Časti zakryté stromami a východný výstupok ostávajú neoverené.",
  "2315": "Sídlisko Rimava 1059/3. Rezy 2315_9 a _3 majú desať radov nad soklom s farebnými pásmi, _10 a _11 štyri malé okná sokla. Na _4 sa striedajú balkóny vo všetkých desiatich radoch. Vstup _13 je pod zasklením so stúpaním 0,32 m od chodníka (−1,84 m) k podeste (−1,52 m). Atika je 31,57 m nad chodníkom. Herný terén pri vstupe leží asi o 1,65 m nižšie než chodník v skene. Horných päť polí schodiska a tri horné rady balkónov na _15 sú odvodené, zostávajú neoverené.",
  "2316": "Sídlisko Rimava 1058/1. Rezy 2316_0 a _4 majú desať radov. Na _6 a _12 sa striedajú polia balkónov po celej výške, na _2 a _6 je osem malých otvorov sokla. Stredný vchod _4 má prístrešok. Podesta leží 0,32 m nad chodníkom (−1,36 oproti −1,68 m). Atika je 31,70 m nad chodníkom. Herný terén je pri vstupe asi o 3,11 m nižšie než chodník v skene. Členenie dverí, detaily za zábradliami a časti za stromami ostávajú neoverené.",
  "2794": "Mlynská, súp. č. 2171. Pôvodný 2794_0 a dve jazdy SRF1 ukazujú jedinú tabuľu cez druhú a tretiu z 15 okenných osí. V spodnom prejazde je 643 farebne odlíšiteľných bodov v jej poli, v hornom 667. Opakovanie tabule približne o 4,9 m vyššie zodpovedá rovnakému posunu vozovky a atiky. Rozmer približne 8,0 × 2,56 m, stred 8,24 m od začiatku steny a 7,98 m nad základňou. Použitý je priamo výrez pôvodného atlasu 10 bez prepisu obsahu, s možnosťou výmeny v editore reklám. Nápisy ostávajú nečitateľné. Naďalej je zakryté prízemie, presná poloha vstupu a stred zadnej steny.",
  "2377": "P. Dobšinského, súp. č. 1095, vchody 40 a 42. Snímky 2377_0, _2 a _4 a dolný prejazd SRF1 v t_-4_7 dokladajú osem plných radov a 29 samostatných balkónov. Stredy otvorov v pôvodnom skene sú približne 4,7 až 24,9 m, rozstup 2,88 m. Po zarovnaní podľa chodníka a atiky o približne 0,70 m vychádza prvý parapet na 3,22 m. Pod dvoma osami 2377_0 sú dve nízke okná. Základná stena ostáva na 25,23 m. Nad ňou sken zachytil ďalšiu ustúpenú časť so šiestimi odskokmi pôdorysu a siedmimi doloženými otvormi. Každá z 24 stien nadstavby má vlastné body pri hornej hrane. Vrch je približne 29,18 m nad základňou. Vyšší posunutý záznam rovnakého rohu sa nepridáva. Chýba čelný pohľad na nadstavbu, jej vnútorné kúty, časť prízemia a zadnú stranu. Výplne otvorov a presné členenie zostávajú na kontrolu.",
  "4503": "K. Mikszátha 1, stena 13. Atlas 16 a 17 504 bodov SRF1 ukazujú aj tri malé okná. Vstup široký 2,40 m je za schodiskom, 4,77 m od ulice. Výška schodov stúpa z 0,21 na 1,75 m. Deväť stupňov a členenie skiel sú odhad.",
  "4801": "Daxnerova 10/42. Na štyroch stenách sa striedajú dvojice a samostatné okná. Piliere siahajú po prízemie. Podkladom je 24 648 bodov SRF1 a snímky 4801_89 a 4801_96. Zo zameraných 90 otvorov pribudlo 36 v ručne modelovanej časti. Tvar oblúkov a členenie skiel sú odhad.",
  "3111": "Južná stena Šrobárovej 3111_31. Na každom z dvoch horných podlaží sú štyri dvojice okien. Horné parapety sú oproti ulici o 50 cm vyššie. Polohu 16 otvorov dokladajú rezy SRF1. Osem suterénnych okien je odhad.",
  "2910": "Bottova 4077/13. Osem stien, 16 625 bodov SRF1, 36 okenných otvorov s hĺbkou 19 až 33 cm. Atlasy 08 a 10 dokladajú okrové pásy a nárožné kvádre. Ich reliéf je odhad. Odstránené nepodložené piliere.",
  "6092": "Sobôtka, súp. č. 4846. Štyri bočné okná dokladá 490 bodov v hĺbke 23 až 28 cm. Dve priečky v štítovom otvore siahajú od 2,20 do 2,86 m. V oboch prejazdoch je samostatný horný otvor. Zvyšok stavby vyžaduje kontrolu.",
  "6130": "Sobôtka, súp. č. 4852. Otvorených päť dvojíc podpier na západe, šesť polí a dve bočné strechy. Z 881 bodov podhľadu leží 838 do 20 cm od modelu. Medián odchýlky je 6,6 cm, na východe 8 cm v 16 rezoch. Odtieň čela dokladá 1 196 bodov SRF1. Spodné hrany, zadná strana a interiér ostávajú odhadom. Obvod je pre vozidlá uzavretý.",
  "2802": "Mlynská. Sedem editovateľných panelov vrátane fólií TAJAMED.SK a výdajne. Na dvojdielnom prístrešku je podhľad aj stĺpik. V prejazdoch 15 a 16 je 21 bodov stĺpika, 217 na čele a 496 v podchode. Podklady zahŕňajú panorámy 1778490671.346041 a 1778490745.300016. Nečitateľné časti reklám ostávajú neurčené.",
  "2799": "Mlynská 2. Panorámy 1778490671.346041 a 1778490665.849461, zameranie v prejazdoch 15 a 16. Vstup je odsadený o 55 cm. Šesť úrovní schodiska dokladá 184 bodov. Na terase sú dva kry a dva zložené slnečníky, doložené 576 bodmi.",
  "5043": "Pavilón 2625. Dve koruny na snímke 5043_0 a ortofotomape GKÚ/NLC. Po korekcii prejazdu 47 o 1,60 m je vo výbere 35 287 a 41 402 bodov. Ich výšky na 99. percentile sú 19,84 a 16,16 m nad nulou domu. Polohy kmeňov sú odhady.",
  "3046": "Dve široké koruny vo dvore a jedna úzka pri čele podľa 60 497 vzoriek nad 8,5 m. Prejazdy 40 a 48 zhodne ukazujú 17,38 m na úzkej korune. Osi stromov sú odhady mimo pôdorysov.",
  "1059": "Sedliacka 10 a prepoj na č. 12. Komín, strešný stožiar, dve podpery a štyri úseky vedenia. Do 24 cm od vedení leží 960 z 964 kontrolných polôh. Priemer vodičov aj uchytenie sú odhad.",
  "3666": "Súp. č. 4597. Hrebeň znížený zo 7,86 na 7,17 m. Pribudli štyri presahy, podhľad a odhadnutý 14 cm lem. Medián odchýlky siete na 3 201 bodoch jazdy 46 klesol z 21,5 na 4,7 cm. Západný sklon súhlasí s jazdami 44 a 47 až po zrovnaní chodníka. Výškový posun v jazde 47 je 80 cm.",
  "2920": "Fučíkova 5. Na fotografiách sú červený sokel, ružové polia a biele pásy. Na č. 5 a 11 spolu 902 bodov LiDAR ukazuje deväť okien zapustených 19 až 54 cm. Hĺbka dvoch malých pivničných okien je odhadnutá.",
  "2946": "Fučíkova 11. Nad zalomenou stenou je presah dlhý 15,8 m. Líniu rímsy dokladá 298 bodov. Obnovené členenie horných trojdielnych okien. Na č. 5 a 11 je spolu 11 otvorov s 22 tabuľami.",
  "4504": "K. Mikszátha, krídlo školy. Na troch stenách budov 4504 až 4506 sme porovnali 86 418 bodov. Z celkových 69 okenných polí je 53 zameraných, 16 zostáva odhadom.",
  "4505": "K. Mikszátha, krídlo školy. Na troch stenách budov 4504 až 4506 sme porovnali 86 418 bodov. Z celkových 69 okenných polí je 53 zameraných, 16 zostáva odhadom. Vstup má červené dvojkrídlové dvere s horným zasklením a malým samostatným oknom.",
  "4506": "K. Mikszátha, krídlo školy. Na troch stenách budov 4504 až 4506 sme porovnali 86 418 bodov. Z celkových 69 okenných polí je 53 zameraných, 16 zostáva odhadom.",
  "4133": "Pri porovnaní s pôvodným priemyselným modelom ostáva pre tento obrys rozhodujúci údaj BU 1749403 a rozhranie dvoch sklonov na ortofotomape. Presný účel jednotlivých priestorov nie je známy.",
  "4123": "Priemyselný objekt na parcele C 2730/55. V registri BU je výška 7 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha. Pôvodný spoločný blok 4123 je rozdelený na tri priľahlé objekty podľa samostatných obrysov BU. Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "3670": "Priemyselný objekt na parcele C 1103/52. V registri BU je výška 9 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli oblúková strecha. Oblúk dokladá 9 082 meraní s mediánom odchýlky 6 cm. Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "5128": "Priemyselný objekt na parcele C 469/6. V registri BU je výška 4 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli pultová strecha. Sklon dokladá 16 340 vzoriek s mediánom odchýlky 4,2 cm. Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "5553": "Priemyselný objekt na parcele C 4202/4. V registri BU je výška 6 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha. Na stene je 1 373 vzoriek. Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "1216": "Priemyselný objekt na parcele C 2379/40. V registri BU je výška 6 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli oblúková strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "1126": "Priemyselný objekt na parcele C 350. V registri BU je výška 6 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha. Spolu s dvoma príbuznými halami je v 88 rezoch štítov medián odchýlky 5 až 8,3 cm. Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "5132": "Priemyselný objekt na parcele C 483/52. V registri BU je výška 6 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha. Spolu s dvoma príbuznými halami je v 88 rezoch štítov medián odchýlky 5 až 8,3 cm. Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "4112": "Priemyselný objekt na parcele C 2730/41. V registri BU je výška 4 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha. Spolu s dvoma príbuznými halami je v 88 rezoch štítov medián odchýlky 5 až 8,3 cm. Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "510": "Priemyselný objekt na parcele C 3783/5. V registri BU je výška 6 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "4125": "Priemyselný objekt na parcele C 2730/54. V registri BU je výška 6 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "5121": "Priemyselný objekt na parcele C 509/2. V registri BU je výška 6 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "540": "Priemyselný objekt na parcele C 3803/38. V registri BU je výška 10 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "5648": "Priemyselný objekt na parcele C 509/119. V registri BU je výška 4 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "5645": "Priemyselný objekt na parcele C 506/12. V registri BU je výška 8 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli oblúková strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "5647": "Priemyselný objekt na parcele C 506/13. V registri BU je výška 8 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli oblúková strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "3307": "Priemyselný objekt na parcele C 1151/15. V registri BU je výška 7 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "5643": "Priemyselný objekt na parcele C 506/15. V registri BU je výška 6 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "5644": "Priemyselný objekt na parcele C 506/14. V registri BU je výška 5 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "500": "Priemyselný objekt na parcele C 1157/17. V registri BU je výška 4 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli plochá strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "3888": "Priemyselný objekt na parcele C 1152/7. V registri BU je výška 5 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli plochá strecha. Vrchná hrana 6,37 m v 14 rezoch. Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "3884": "Priemyselný objekt na parcele C 3675/62. V registri BU je výška 5 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "3252": "Priemyselný objekt na parcele C 1157/48. V registri BU je výška 3 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli plochá strecha. Horná hrana 4,37 m podľa 970 vzoriek v 23 rezoch. Odstránený prienik 2,41 m² do č. 3848. Os komunikácie 584 je 3,08 m od rohu. Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery. Sedem okien z pôvodnej steny 3252_6 bolo premietnutých na stenu 4 podľa meraní. Odtieň tmavého pásu pod strechou vychádza z 209 vzoriek.",
  "3891": "Priemyselný objekt na parcele C 1153/16. V registri BU je výška 5 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli plochá strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "5459": "Priemyselný objekt na parcele C 3177/15. V registri BU je výška 6 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli plochá strecha. Vrchná hrana 6,06 m v 12 rezoch. Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "4155": "Priemyselný objekt na parcele C 2780/39. V registri BU je výška 4 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli plochá strecha.  Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "6572": "Priemyselný objekt na parcele C 2730/56. V registri BU je výška 6 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha. Pôvodný spoločný blok 4123 je rozdelený na tri priľahlé objekty podľa samostatných obrysov BU. Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "6573": "Priemyselný objekt na parcele C 2730/55. V registri BU je výška 6 m. Podľa obrysu ZBGIS a ortofotomapy GKÚ/NLC je v modeli šikmá strecha. Pôvodný spoločný blok 4123 je rozdelený na tri priľahlé objekty podľa samostatných obrysov BU. Členenie fasád a presné rozmery otvorov vyžadujú ďalšie zábery.",
  "2142": "Garáž, záber 2142_1 a 251 bodov SRF1. Poloha brány porovnaná s priemetom vo fotografii. Na bráne je kôš. Pravá zárubňa je čiastočne zakrytá, hĺbka koša je odhad.",
  "2712": "Garáž, záber 2712_0 a 295 bodov SRF1. Poloha brány porovnaná s priemetom vo fotografii. Jedna brána so sivým spodným pásom.",
  "3176": "Garáž, záber 3176_3 a 258 bodov SRF1. Poloha brány porovnaná s priemetom vo fotografii. Kovový presah nad vstupom. Šírka čela je 4,34 m.",
  "3200": "Garáž, záber 3200_3 a 148 bodov SRF1. Poloha brány porovnaná s priemetom vo fotografii. Dve krídla so zvislým stredovým spojom.",
  "2667": "Garáž, záber 2667_3 a 413 bodov SRF1. Poloha brány porovnaná s priemetom vo fotografii. Brána má dve úzke zasklenia. Kríky zakrývajú prah.",
  "2068": "Garáž, záber 2068_3 a 155 bodov SRF1. Poloha brány porovnaná s priemetom vo fotografii. Tmavá brána, čiastočne zakrytý prah.",
  "2655": "Garáž, záber 2655_2 a 533 bodov SRF1. Poloha brány porovnaná s priemetom vo fotografii. Červená brána, nadpražie sčasti zakrýva strom.",
  "3263": "Na mieste nameraného obrubníka sa opäť uplatňuje prejazdný model ostrovčeka. Z výšok nízkych bodov sa tu nedá odvodiť tvar budovy."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2202": "Jánošíkova 1531. Dve samostatné plochy štítu zo záberu 2202_1 v atlase 7. Výrezy 113 × 104 a 112 × 31 px ponechávajú tmavú medzeru medzi panelmi a tri okná vedľa nich. Obsah pochádza z dátumu snímania. Každý panel možno samostatne nahradiť v editore.",
  "2381": "Malohontská 1546. Na štíte 2381_22 je vedľa štyroch okien jeden zvislý reklamný pás s viacerými farebnými poľami. Použitá je jeho pôvodná grafika z atlasu 6, výrez 115 × 202 px. Plocha 5,93 × 11,06 m zostáva samostatne editovateľná. Aktuálnosť reklám sa nedá potvrdiť.",
  "4605": "K. Mikszátha 294. Pole na štíte 4605_16 má vo farebnom skene šírku približne 5,39 m a siaha od 4,40 po 10,41 m nad základňou. SRF1 potvrdzuje svetlé pozadie a modré znaky hore. Výrez atlasu 7 má 117 × 115 px, obsahuje aj tenkú líniu pred štítom. Text ostáva nečitateľný a nebol nanovo vytvorený. Plocha je editovateľná samostatne.",
  "4711": "Gorkého 307. Horný panel s nápisom TOPAS z 4711_1 v atlase 7, výrez 138 × 35 px. Spodné svetlé pole zostáva bez doplneného textu. Pôvodný obraz má nízke rozlíšenie, grafiku možno vymeniť v editore. Dnešnú podobu reklamy treba overiť.",
  "2796": "Mlynská 5669/2A. Bočná stena p[7]–p[1] dĺžky 15,20 m bola celá vedená ako spoločná s prízemným krídlom. V dlaždici SRF1 t_0_5 sú nad prístavbou štyri osi približne 1,76, 5,75, 9,74 a 13,73 m. Výškovo sú v troch radoch 3, 4 a 4 dvojdielne okná. Pri vrchole červenej strechy v tretej osi je v spodnom rade doložená plná stena. Všetkých 11 otvorov má samostatné body zapustenia. Poloha skla a voľný pohľad cez stenu sa kontrolovali dvoma lúčmi na každé okno. Model zachováva pôvodné tri krídla. Farba boku je odvodená z čelnej fasády. Detailný čelný záber tejto bočnej steny a pohľad zo zadnej strany ostávajú nedoložené.",
  "3128": "Mlynská, súp. č. 2172. GKÚ 2024 ukazuje dve strešné nadstavby. V SRF1 t_0_4 a t_0_5 je posun druhého prejazdu na vozovke oproti DEM 4,52 m medzi mediánmi 125 a 826 bodov. Rozdiel polôh atiky 4,48 m potvrdzuje dvojitý záznam, nie tretiu nadstavbu. Farebný profil 3128_1 a mračno bodov podopierajú 4 rady s 11 osami, 43 okien a zapusteným vstupom na 26,26 m (139 bodov, hĺbka okolo 0,9 m). Na štíte sú dve osi po štyroch oknách. Chýba detailná fotografia dverí, zadnej steny a zakrytých pohľadov. Rozsah kontroly je čiastočný.",
  "1287": "P. Dobšinského, súp. č. 3669. Na štyroch stenách je jedenásť okenných pásov s rozstupom osí 1,50 m. Štyri pásy sú čiastočne zakryté a ich pokračovanie je odhad. Podľa SRF1 je od chodníka k atike 12,16 m. Výška BU ostáva 11 m. Chýba výška strešného zariadenia.",
  "2525": "Telocvičňa na Družstevnej. Prejazdy 44, 45 a 47 dokladajú na 30 m stene 20 osí v troch radoch. Prístavba klesá o 1,48 m na dĺžke 7,8 m na oboch kratších stenách. Členenie rámov je odhad.",
  "2827": "Gymnázium I. Kraska na Hostinského. Panoráma 1776945887.955116 ukazuje na prvých 25 m steny 23 striedanie širokých a úzkych polí, tmavé rámy, priečniky a klimatizáciu. Zvyšok zakrýva strom. Podkladom pre výšku komína 12,37 m je 162 bodov SRF1. Zadné hrany, zakryté okná a mriežka ostávajú odhadom.",
  "2800": "Mlynská 2043. Po zrovnaní terénu o 5,64 m ukazujú prejazdy 16 a 24 hrebeň vo výške 6,56 a 6,62 m. Model má hrebeň 6,57 m, odkvap 4,40 m a prístrešok so šiestimi podperami. Z 6 296 bodov sú mediány odchýlky 4,4 a 4,8 cm. Zábery 2800_6 a _7 a sedem panorám dokladajú aj tri čelné a štyri bočné okná, vstup, zadné krídlo a reklamy vrátane ZÁHRADNEJ TECHNIKY.",
  "2795": "Mlynská pri parkovisku Billa. Zameraná súvislá valba 12,56 až 17,40 m. Vrch strojovne je po zrovnaní prejazdov vo výške 18,20 m a dve tyče siahajú po 18,68 m. Pri 13 548 bodoch je medián odchýlky 12,1 cm. Zachované priečelie s jedenástimi pásmi zo záberu 2795_3. Pribudli merané otvory na bočných a zadných stenách vrátane 21 okien na západe. V zakrytých poliach chýba detail.",
  "2792": "Panoráma 1776946608.406628 a 2 796 bodov SRF1 na stene 1. Na čele sú štyri široké polia, tri úzke a vchod. Záber je určený na porovnanie.",
  "6258": "Sobôtka, súp. č. 4450. Hrebeň po 8,95 m klesá z 8,40 na 5,27 m. Zlom dokladá 269 bodov a ortofotomapa GKÚ/NLC. Na západnom sklone nižšej časti je po zarovnaní 3 301 vzoriek medián odchýlky 6,8 cm. Sedem otvorov má hĺbku 11 až 22 cm podľa 388 bodov. Najvyššia zo štyroch tyčí siaha po 9,74 m. Dvor a zadná strana ostávajú neoverené.",
  "1034": "Sedliacka 40. Štyri okná na bočnej stene 6 boli v miestach, kde farebný sken ukazuje murivo. Pri kontrole stien na Sedliackej a J. Kráľa sme našli 235 bodov s odchýlkou od múru najviac 6,8 cm. Koruna v záhrade siaha do 10,97 m podľa prejazdu 10. Poloha kmeňa je odhad.",
  "1448": "J. Kráľa 12. V mieste pôvodného okna v štíte 5 je v skene súvislá stena. Päť susedných okien zostáva. Výška koruny stromu v záhrade je 14,38 m nad nulou domu podľa prejazdu 48. Os kmeňa je odhad.",
  "1428": "Kpt. Šmála 11. Koruna v záhrade siaha po 12,68 m nad nulou domu podľa jazdy 49 a ortofota GKÚ/NLC. Os kmeňa je odhad.",
  "1503": "J. Kráľa 26. Ortofoto GKÚ/NLC a prejazd 48 dokladajú umiestnenie stromu aj koruny. Jej 99. výškový percentil je 17,21 m nad nulou domu.",
  "5018": "K. Mikszátha 302/71. Na bočnej stene 4 dokladá 238 bodov súvislý múr. Na stene 5 je dvojdielne okno 2,32 × 1,43 m so stredom posunutým o 21 cm podľa oboch prejazdov. Sokel siaha po 1,30 m. Podklady 5018_3 a _7 a farebné rezy _4 a _5. Koruna siaha po 20,16 m podľa jazdy 32, ostatné prejazdy sú výškovo posunuté.",
  "3052": "Na novšej ortofotomape GKÚ/NLC je v mieste staršieho obrysu spevnená plocha s vegetáciou. Na mieste nie je pevná kolízia budovy. Pôvodný obrys ostal v evidencii. Súčasný stav treba potvrdiť v teréne.",
  "3833": "Na novšej ortofotomape GKÚ/NLC je v mieste staršieho obrysu spevnená plocha s vegetáciou. Na mieste nie je pevná kolízia budovy. Pôvodný obrys ostal v evidencii. Súčasný stav treba potvrdiť v teréne.",
  "6117": "Sobôtka. Rohy BU slúžia ako oporné body pre ortofotomapu GKÚ/NLC. Na streche sú samostatné tmavé polia. Celkovo bolo porovnaných 92 plôch na siedmich strechách. Účel, presný sklon, uchytenie a fasády sa z tohto podkladu nedajú potvrdiť.",
  "6267": "Sobôtka. Rohy BU slúžia ako oporné body pre ortofotomapu GKÚ/NLC. Na streche sú samostatné tmavé polia. Celkovo bolo porovnaných 92 plôch na siedmich strechách. Účel, presný sklon, uchytenie a fasády sa z tohto podkladu nedajú potvrdiť.",
  "6279": "Sobôtka. Rohy BU slúžia ako oporné body pre ortofotomapu GKÚ/NLC. Na streche sú merané pásy. Celkovo bolo porovnaných 92 plôch na siedmich strechách. Účel, presný sklon, uchytenie a fasády sa z tohto podkladu nedajú potvrdiť.",
  "6313": "Sobôtka. Rohy BU slúžia ako oporné body pre ortofotomapu GKÚ/NLC. Na streche sú samostatné tmavé polia. Celkovo bolo porovnaných 92 plôch na siedmich strechách. Účel, presný sklon, uchytenie a fasády sa z tohto podkladu nedajú potvrdiť.",
  "6317": "Sobôtka. Rohy BU slúžia ako oporné body pre ortofotomapu GKÚ/NLC. Na streche sú merané pásy. Celkovo bolo porovnaných 92 plôch na siedmich strechách. Účel, presný sklon, uchytenie a fasády sa z tohto podkladu nedajú potvrdiť.",
  "6372": "Sobôtka. Rohy BU slúžia ako oporné body pre ortofotomapu GKÚ/NLC. Na streche sú samostatné tmavé polia. Celkovo bolo porovnaných 92 plôch na siedmich strechách. Účel, presný sklon, uchytenie a fasády sa z tohto podkladu nedajú potvrdiť.",
  "6377": "Sobôtka. Rohy BU slúžia ako oporné body pre ortofotomapu GKÚ/NLC. Na streche sú samostatné tmavé polia. Celkovo bolo porovnaných 92 plôch na siedmich strechách. Účel, presný sklon, uchytenie a fasády sa z tohto podkladu nedajú potvrdiť.",
  "6275": "Sobôtka. Delenie farieb strechy z ortofotomapy GKÚ/NLC. V skupine siedmich striech sa hranice na 26 profiloch líšili o najviac dva pixely. Pôdorys a výška ostali zachované. Farbu stien treba zistiť samostatne.",
  "6277": "Sobôtka. Delenie farieb strechy z ortofotomapy GKÚ/NLC. V skupine siedmich striech sa hranice na 26 profiloch líšili o najviac dva pixely. Pôdorys a výška ostali zachované. Farbu stien treba zistiť samostatne.",
  "6373": "Sobôtka. Delenie farieb strechy z ortofotomapy GKÚ/NLC. V skupine siedmich striech sa hranice na 26 profiloch líšili o najviac dva pixely. Pôdorys a výška ostali zachované. Farbu stien treba zistiť samostatne.",
  "6417": "Sobôtka. Delenie farieb strechy z ortofotomapy GKÚ/NLC. V skupine siedmich striech sa hranice na 26 profiloch líšili o najviac dva pixely. Pôdorys a výška ostali zachované. Farbu stien treba zistiť samostatne.",
  "6418": "Sobôtka. Delenie farieb strechy z ortofotomapy GKÚ/NLC. V skupine siedmich striech sa hranice na 26 profiloch líšili o najviac dva pixely. Pôdorys a výška ostali zachované. Farbu stien treba zistiť samostatne.",
  "6430": "Sobôtka. Delenie farieb strechy z ortofotomapy GKÚ/NLC. V skupine siedmich striech sa hranice na 26 profiloch líšili o najviac dva pixely. Pôdorys a výška ostali zachované. Farbu stien treba zistiť samostatne.",
  "6451": "Sobôtka. Delenie farieb strechy z ortofotomapy GKÚ/NLC. V skupine siedmich striech sa hranice na 26 profiloch líšili o najviac dva pixely. Pôdorys a výška ostali zachované. Farbu stien treba zistiť samostatne.",
  "6059": "Sobôtka 92 až 99. Na streche je šesť prvkov s polohou podľa ortofotomapy GKÚ/NLC. Rozdiely medzi štyrmi blokmi sú do 5 % šírky a 3,1 % dĺžky. Presný tvar a výška pod úrovňou atiky sú odhad.",
  "6232": "Sobôtka 92 až 99. Na streche je šesť prvkov s polohou podľa ortofotomapy GKÚ/NLC. Rozdiely medzi štyrmi blokmi sú do 5 % šírky a 3,1 % dĺžky. Presný tvar a výška pod úrovňou atiky sú odhad.",
  "6244": "Sobôtka 92 až 99. Na streche je šesť prvkov s polohou podľa ortofotomapy GKÚ/NLC. Rozdiely medzi štyrmi blokmi sú do 5 % šírky a 3,1 % dĺžky. Presný tvar a výška pod úrovňou atiky sú odhad.",
  "6312": "Sobôtka 92 až 99. Na streche je šesť prvkov s polohou podľa ortofotomapy GKÚ/NLC. Rozdiely medzi štyrmi blokmi sú do 5 % šírky a 3,1 % dĺžky. Presný tvar a výška pod úrovňou atiky sú odhad.",
  "5131": "Parcela C 483/10. Výška v registri BU je 4 m. Sklon podľa 4 276 bodov s mediánom odchýlky 4,7 cm, dva otvory a delený modrý sokel.",
  "5013": "Parcela C 358/4. Výška v registri BU je 8 m. Podľa skenu 9,03 m. Dvojité zapustené dvere, dva výklady a presklenie na poschodí podľa SRF1 a 5013_4. Zaparkované auto zakrýva časť spodku.",
  "3834": "Parcela C 1156/4. Výška v registri BU je 4 m. Podľa skenu 6,26 m. Plochá strecha podľa ortofota GKÚ/NLC. Chýba úplný pohľad na fasády.",
  "4046": "Parcela C 2200/50. Výška v registri BU je 4 m. Podľa skenu 4,11 m. Červená atika, zelené dvere a dva prieduchy podľa farebného skenu.",
  "4389": "Parcela C 1060/23. Výška v registri BU je 6 m. Podľa skenu 7,56 m. Plochá strecha podľa ortofota GKÚ/NLC. Chýba úplný pohľad na fasády.",
  "3865": "Parcela C 3778/7. Výška v registri BU je 6 m. Plochá strecha podľa ortofota GKÚ/NLC. Chýba úplný pohľad na fasády.",
  "3879": "Parcela C 3675/28. Výška v registri BU je 4 m. Plochá strecha podľa ortofota GKÚ/NLC. Chýba úplný pohľad na fasády.",
  "1214": "Parcela C 2379/5. Výška v registri BU je 6 m. Administratívna budova so sedlovou strechou podľa BU a ortofota.",
  "2023": "Parcela C 1754/2. Výška v registri BU je 7 m. Plochá strecha podľa ortofota GKÚ/NLC. Chýba úplný pohľad na fasády.",
  "4100": "Parcela C 2730/19. Výška v registri BU je 9 m. Obchod a služby so samostatným prekrytím prístavby. Sklon podľa 1 068 bodov, medián odchýlky 4,4 cm.",
  "3080": "Parcela C 628. Výška v registri BU je 8 m. Podľa skenu 10,05 m. Valba podľa 569 vzoriek s mediánom odchýlky 5,8 cm. Tri výklenky sú hlboké 10,9 až 13,3 cm. Zasklenie nie je doložené.",
  "5584": "Parcela C 3220/2. Výška v registri BU je 8 m. Podľa skenu 8,42 m. Západná hrana stúpa zo 4,88 na 6,98 m na úseku 5,5 m podľa 20 rezov s odchýlkou 13,3 cm. Zadné sklony a dolný hrebeň sú odhad.",
  "2891": "Záber 2891_2, 252 bodov SRF1 a ortofotomapa GKÚ/NLC. Ľavá strana brány leží mimo záberu, pravá hrana je zameraná. Pôvodný obrys ostáva, poloha priečelia voči nemu nie je potvrdená.",
  "2083": "Záber 2083_3, 1075 bodov SRF1 a ortofotomapa GKÚ/NLC. Zvislé drážky na plechu, tmavý sokel a pás škridly. Hĺbka presahu je odhad. Pôvodný obrys ostáva, poloha priečelia voči nemu nie je potvrdená.",
  "2831": "Záber 2831_3, 228 bodov SRF1 a ortofotomapa GKÚ/NLC. Červené steny a tmavá brána s tabuľkou. Text nie je čitateľný. Pôvodný obrys ostáva, poloha priečelia voči nemu nie je potvrdená.",
  "2649": "Záber 2649_3, 371 bodov SRF1 a ortofotomapa GKÚ/NLC. Vedľa brány je samostatné okno. Časť brány a parapet za plotom nie sú viditeľné. Pôvodný obrys ostáva, poloha priečelia voči nemu nie je potvrdená.",
  "3167": "Záber 3167_1, 468 bodov SRF1 a ortofotomapa GKÚ/NLC. Plochá strecha a jedna zapustená brána, vodorovné členenie. Pôvodný model mal valbu do 7,57 m. Výška atiky je odhad podľa viditeľného prahu. Pôvodný obrys ostáva, poloha priečelia voči nemu nie je potvrdená.",
  "2697": "Záber 2697_1, 334 bodov SRF1 a ortofotomapa GKÚ/NLC. Plochá strecha a široká brána. Ľavé ostenie skrývajú kríky, presná šírka a výška atiky sú odhad. Pôvodný obrys ostáva, poloha priečelia voči nemu nie je potvrdená."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2229": "Malohontská 1532/11–13, parkovisko. SRF1 (dlaždice -6_1, -6_2, -5_2), GKÚ 2024. Červené prístrešky a štyri osi lodžií v SRF1. Schody stúpajú približne o 0,68 a 0,94 m vzhľadom na chodník v tom istom prejazde. Vysoký druhý prejazd zahŕňa aj vozovku. Krátke výstupky sú pri vstupoch, horná časť fasády pokračuje v jednej rovine. Model má 24 lodžií, rozstup osí 3,60 m. V každej osi sú merané najmenej tri úrovne. Opakovanie zakrytých radov, počet stupňov a členenie dverí sú odhady. Chýba detailná fotografia zadnej strany a krytých vstupov.",
  "2230": "Malohontská 1532/29–31, parkovisko. SRF1 (dlaždice -8_0, -7_0, -7_1), GKÚ 2024. Záber 2230_2 patrí k uličnej strane. Na druhej strane profil 2230_9 dokladá dvojicu lodžií s bledými zábradliami. Schody stúpajú približne o 0,55 a 0,54 m vzhľadom na chodník v tom istom prejazde. Vysoký druhý prejazd zahŕňa aj vozovku. Krátke výstupky sú pri vstupoch, horná časť fasády pokračuje v jednej rovine. Model má 24 lodžií, rozstup osí 3,60 m. V každej osi sú merané najmenej tri úrovne. Opakovanie zakrytých radov, počet stupňov a členenie dverí sú odhady. Chýba detailná fotografia zadnej strany a krytých vstupov.",
  "2231": "Malohontská 1532/15–17, parkovisko. SRF1 (dlaždice -6_1, -6_2), GKÚ 2024. Červené prístrešky a štyri osi lodžií v SRF1. Schody stúpajú približne o 0,76 a 0,88 m vzhľadom na chodník v tom istom prejazde. Vysoký druhý prejazd zahŕňa aj vozovku. Krátke výstupky sú pri vstupoch, horná časť fasády pokračuje v jednej rovine. Model má 24 lodžií, rozstup osí 3,60 m. V každej osi sú merané najmenej tri úrovne. Opakovanie zakrytých radov, počet stupňov a členenie dverí sú odhady. Chýba detailná fotografia zadnej strany a krytých vstupov.",
  "2232": "Malohontská 1532/23–27, parkovisko. SRF1 (dlaždica -7_1), GKÚ 2024. Záber 2232_7 je z uličnej strany. Na opačnej strane je v SRF1 šesť osí lodžií a tri červené prístrešky. Schody stúpajú približne o 0,97, 0,98 a 0,79 m vzhľadom na chodník v tom istom prejazde. Vysoký druhý prejazd zahŕňa aj vozovku. Krátke výstupky sú pri vstupoch, horná časť fasády pokračuje v jednej rovine. Model má 36 lodžií, rozstup osí 3,60 m. V každej osi sú merané najmenej tri úrovne. Opakovanie zakrytých radov, počet stupňov a členenie dverí sú odhady. Chýba detailná fotografia zadnej strany a krytých vstupov.",
  "2233": "Malohontská 1532/19–21, parkovisko. SRF1 (dlaždice -7_1, -6_1), GKÚ 2024. Červené prístrešky a štyri osi lodžií v SRF1. Schody stúpajú približne o 0,88 a 0,88 m vzhľadom na chodník v tom istom prejazde. Vysoký druhý prejazd zahŕňa aj vozovku. Krátke výstupky sú pri vstupoch, horná časť fasády pokračuje v jednej rovine. Model má 24 lodžií, rozstup osí 3,60 m. V každej osi sú merané najmenej tri úrovne. Opakovanie zakrytých radov, počet stupňov a členenie dverí sú odhady. Chýba detailná fotografia zadnej strany a krytých vstupov.",
  "5": "Okružná. Dve červené podesty a dvere v úrovniach 3,24 a 6,83 m podľa SRF1. Na bočných stenách je 30 otvorov zameraných a 18 odvodených z opakovania. Pri dvoch závitoch schodov je počet stupňov a tvar zábradlia odhadnutý.",
  "2527": "Školská 867/7. Snímky 1776946588.319130 a 1776946579.624542, prejazdy 26 a 15. Za štyrmi schodiskovými ramenami je vstup zapustený 4,05 až 4,08 m. Stupne majú približne 16 × 30 cm. Na bočnej fasáde sa osi 28 okien posunuli o 38 cm. Obruby, tvar krov a členenie skiel sú odhadnuté.",
  "2792": "Ďalšie zábery 1776946607.107438 a 1776946605.808245, 575 bodov SRF1. Sedem okien a vstup, za nimi po 5,4 m nasleduje krídlo so šiestimi trojdielnymi oknami. Strecha nízkej časti stúpa z 4,68 na 5,94 m. Na 11 rezoch klesol medián odchýlky z 37 na 14 cm.",
  "6136": "Sobôtka. Na ortofotomape GKÚ/NLC sú štyri krátke línie valieb a 26 tmavých polí v rozložení 2 + 12 + 12. Výška hrebeňa aj fasády sú odhady.",
  "6301": "Žánovská 138/22. Obe ortofotomapy ukazujú priečny hrebeň. Na snímke GKÚ/NLC je šesť a päť tmavých polí. Výška bočného krytu a vzhľad fasád sú odhady.",
  "6198": "Sobôtka. Na streche vidno na ortofotomape GKÚ/NLC 60 polí v ôsmich radoch po oboch stranách hrebeňa. Farba krytiny je podľa plôch medzi nimi. Presná výška a spôsob montáže nie sú známe.",
  "6176": "Žánovská 5885/1A. Dve oddelené polia na šikmej streche a farba krytiny podľa ortofotomapy GKÚ/NLC. Presná výška a spôsob montáže nie sú známe.",
  "1189": "Sedliacka 49. Na dvoch susedných stenách 2 a 3 sú tri menšie otvory od 2,24 do 2,89 m nad základňou. Zapustenie dokladá SRF1, členenie rámov je odhad.",
  "1567": "Novosadská 17. Na stene 1 je v bodoch SRF1 vidieť jeden vyššie položený otvor. Spodná hrana je vo výške 2,21 m, horná 3,36 m. Členenie rámu je odhad.",
  "4950": "Gorkého 18. Stena 8 má podľa SRF1 jeden vysoký otvor a dva užšie nad sebou s medzerou 28 cm. Členenie rámov je odhad.",
  "1212": "Na C 2416/1 vidno pri kruhovom objazde staré spevnené pásy prerastené trávou. Podľa ortofotomapy GKÚ/NLC je v modeli otvorená plocha. Rozpor s evidovaným pôdorysom vyžaduje overenie na mieste.",
  "1660": "Na C 2/1 vidno záhradu. Dva body skenu nad trávnikom ležia v tom istom mieste, obvod stavby nezachytili. ZBGIS uvádza výšku 6 m. Podľa ortofotomapy GKÚ/NLC je v modeli otvorená plocha. Rozpor s evidovaným pôdorysom vyžaduje overenie na mieste.",
  "3184": "Na C 1157/177 je svetlá betónová plocha napojená na asfaltový dvor. Podľa ortofotomapy GKÚ/NLC je v modeli otvorená plocha. Rozpor s evidovaným pôdorysom vyžaduje overenie na mieste.",
  "5407": "Na C 306/2 pokračuje trávnik popri vyjazdených koľajach. Podľa ortofotomapy GKÚ/NLC je v modeli otvorená plocha. Rozpor s evidovaným pôdorysom vyžaduje overenie na mieste.",
  "6324": "Sobôtka · na C 2847/14 vidno v staršom cykle strechu, v novšom trávnatú plochu. ZBGIS uvádza 5 m. Podľa ortofotomapy GKÚ/NLC je v modeli otvorená plocha. Rozpor s evidovaným pôdorysom vyžaduje overenie na mieste.",
  "6422": "Sobôtka · na C 2847/15 vidno v staršom cykle strechu, v novšom otvorený dvor. ZBGIS uvádza 5 m. Podľa ortofotomapy GKÚ/NLC je v modeli otvorená plocha. Rozpor s evidovaným pôdorysom vyžaduje overenie na mieste.",
  "1157": "Stena 8. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "1428": "Stena 6. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "1471": "Stena 6. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "1501": "Stena 7. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "1529": "Stena 0. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "1536": "Stena 0. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "1550": "Stena 6. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "1581": "Stena 7. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "1597": "Stena 4. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "1600": "Stena 2. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm. Stena 0. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "2147": "Stena 8. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "2839": "Stena 5. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "3043": "Stena 3. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "4259": "Stena 0. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "4626": "Stena 4. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "4968": "Stena 2. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "4978": "Stena 3. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "5081": "Stena 3. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "5100": "Stena 3. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "5332": "Stena 0. V miestach pôvodne kreslených okien pokračuje súvislá omietka podľa farebných bodov SRF1. Rovina bola meraná mimo otvorov, odchýlka v nich bola najviac 5,9 cm.",
  "2024": "Doplnený výrez steny 5 z panorámy 1776945857.673983 podľa roviny SRF1. Nepotvrdzuje celú fasádu. Doplnený výrez steny 4 z panorámy 1776945785.518950 podľa roviny SRF1. Nepotvrdzuje celú fasádu. Doplnený výrez steny 1 z panorámy 1776945887.955116 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2796": "Doplnený výrez steny 5 z panorámy 1776945887.955116 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2603": "Doplnený výrez steny 3 z panorámy 1776946476.688596 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2803": "Doplnený výrez steny 8 z panorámy 1776945887.955116 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2723": "Doplnený výrez steny 6 z panorámy 1776946628.394189 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2710": "Doplnený výrez steny 7 z panorámy 1776946254.726770 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2848": "Doplnený výrez steny 8 z panorámy 1776946324.683211 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2774": "Doplnený výrez steny 11 z panorámy 1776946628.394189 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2607": "Doplnený výrez steny 2 z panorámy 1776946172.477950 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2675": "Doplnený výrez steny 4 z panorámy 1776946352.865672 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2739": "Doplnený výrez steny 9 z panorámy 1776946372.153664 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2658": "Doplnený výrez steny 2 z panorámy 1776946387.144351 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2638": "Doplnený výrez steny 6 z panorámy 1776946374.951922 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2735": "Doplnený výrez steny 0 z panorámy 1776946363.259199 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2754": "Doplnený výrez steny 9 z panorámy 1776946650.080692 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2747": "Doplnený výrez steny 1 z panorámy 1776946651.679696 podľa roviny SRF1. Nepotvrdzuje celú fasádu.",
  "2705": "Doplnený výrez steny 2 z panorámy 1776946273.614995 podľa roviny SRF1. Nepotvrdzuje celú fasádu."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2603": "Školská 880/18–20. Snímka 1776946476.688596 (2603_3) potvrdzuje dva balkóny so svetlým čelom a otvorenými bokmi nad vchodom, 4 dvojice pivničných okien, dve klimatizácie a slepý pás nad nízkou spojovacou budovou. Profil SRF1 t_4_5 a t_4_6 dokladá polohu jednotiek aj oboch zábradlí. Vstup má nízky stupeň, posledný prah je odhad. Za spojovacím krídlom vidieť len časť posledného spodného otvoru, jeho úplná šírka a zákryty ostávajú neoverené.",
  "2796": "Mlynská 5669/2A. Snímka 1776945887.955116 sa vzťahuje na západný spojovací trakt a pravú časť pôvodnej steny 2796_5. Vpravo tri osi cez štyri podlažia. Prízemné okná majú priečku a medzi prvými dvoma osami je súvislá omietka bez vchodu. Meranie SRF1 t_0_5 potvrdzuje polohu svietidla na 26,4 m od pôvodného rohu. Naľavo šesť vysokých a dve kratšie okná. Skoršia oprava 11 okien na východnom štíte nad červenou strechou ostáva samostatná. Chýba detail zakrytých spodných hrán okien a pohľad za plot.",
  "2381": "Malohontská 1546/2–8. Snímka 2381_16 ukazuje vpravo na druhej lodžii zdola pruhovanú markízu a pri ľavej na tretej úrovni modrú parabolu. Mračno SRF1 t_-4_1 potvrdzuje pred lícom fasády 48 a 21 bodov na týchto miestach. Na 2381_12 sú viditeľné mreže nad spodnými zábradliami. Presný počet pruhov a priečok a naklonenie paraboly sú odhad. Ďalšie zakryté pohľady a interiéry ostávajú neoverené.",
  "2629": "Školská 878/10–12. Zábery 1776946514.365147, 1776946612.104329 a 1776946523.159684 na stenách 2, 6 a 10 ukazujú okná pod dvoma radmi balkónov. SRF1 t_3_5 a t_4_5 dáva 24–74 bodov na každý z ôsmich horných balkónov, dole iba 0–1 bod na os. Odstránené štyri spodné balkóny, opravené osi, panely zábradlí a dvojica pivničných okien na stene 10. Na strednom krídle pribudla strieška, klimatizácia a držiak pod oknom. Garáže zakrývajú spodok stien 2 a 6, presné odtiene a profily zostávajú odhadom.",
  "2598": "Školská 881/22–24. Na stene 9 snímka 1776946439.311864 ukazuje malé pivničné okno takmer v osi nadzemných okien. Polohu oboch spodných otvorov spresnili zapustené body SRF1 t_5_6 (7 a 8 bodov), upravené aj osi dvoch zvislých radov. Konáre zakrývajú vnútornú časť fasády.",
  "26": "Na parcele C 895/21 vidno v oboch ortofotomapách GKÚ a NLC otvorenú obdĺžnikovú nádrž so svetlým lemom. Stavba má v registri súpisné číslo 3349. Výška obruby a úroveň hladiny sú odhadnuté. Chýba pohľad zo zeme.",
  "3950": "Na oboch ortofotomapách GKÚ a NLC leží svetlá strecha približne sedem metrov západne od stredu parcely C 2903/145. Zodpovedá jej samostatný obrys ZBGIS Building.2274404 s plochou 34,84 m². Hra zobrazuje tento obrys. Pôvodný mapový záznam ostáva na parcele. ZBGIS výšku neuvádza. Odhad 3,9 m a vzhľad stien čakajú na overenie.",
  "4134": "Pri parcele C 2903/144 vidno na oboch ortofotomapách GKÚ a NLC obdĺžnikovú nádrž. Jej stred je oproti stredu parcely posunutý približne päť metrov na západ a tri metre na sever. Pri budovách RS_4142 a RS_4147 je odchýlka do 1,2 m. Hra zobrazuje nádrž v polohe podľa snímok. Úradný obrys ostáva zachovaný. Výška obruby a hladina sú odhadnuté.",
  "4138": "Na parcele C 2780/20 vidno v novšej ortofotomape GKÚ a NLC kruhovú nádrž s priemerom približne 11 m, krátky mostík z juhu a dosku na severozápade. Staršiu snímku sčasti zakrývajú stromy. Chýba pohľad zo zeme, meranie výšky a potvrdenie obsahu nádrže.",
  "6475": "Sobôtka, parcela C 2902/2. Na troch ortofotomapách GKÚ a NLC vidno dve nezastrešené polia so spoločnou priečkou. Odhad výšky múrov je 2,9 m. V skene je nad východným poľom 25 bodov vo výške 6 až 8,2 m na ploche menšej než 2 × 2 m. Ich pôvod a výšku múrov treba preveriť zo zeme.",
  "6309": "Priemyselná hala na C 2841/20 má vo všetkých troch ortofotomozaikách GKÚ a NLC oblúkovú strechu a svetlý prístrešok na východnej strane. ZBGIS uvádza výšku 5 m od najnižšieho bodu pri budove. Zakrivenie a výška prístrešku sú odhadnuté. Chýba pohľad zo zeme na steny a vstupy.",
  "909": "Dr. Clementisa 1857/13. Šesť častí na ortofotomape GKÚ/NLC, päť výšok od 4,66 po 16,01 m. SRF1 potvrdzuje polohu atiky na 325 bodoch, vstupov na 499, schodov na 147 a strojovne na 383. Pri nízkom krídle neboli na pôvodnej vysokej stene body. Plocha pôdorysu zostala 4 156,05 m². Členenie okien, zakryté rady a výška svetlíkov zostávajú odhadom.",
  "1795": "Dr. Clementisa, súp. č. 3028. Na stene 5 je znak SSOŠ zo snímky 1795_5. Polohu potvrdzujú aj farebné body SRF1. Označenie na snímke sa líši od evidovaného názvu školy. Názov v registri zostal zachovaný.",
  "2792": "Zadné priečelie Q-Service Autoservis Molnár. Zábery 1776946590.617701, 1776946592.716394 a 1776946594.215461, ortofotomapa GKÚ/NLC a SRF1. Štyri brány sú zapustené 66 až 70 cm. Z pôvodného súvislého modelu je 26,84 m² otvorený dvor, nad 66 m² je nižšia strecha. Nižšia tabuľa na zábere patrí recepcii RS_2786.",
  "2786": "Q-Service Molnár, príjem vozidiel. Päť panorám od 1776946592.716394 po 1776946602.610239. Merania SRF1 potvrdzujú zapustenie vstupu a presklenej brány 30 a 35 cm, strieška presahuje o 1,06 m. Dva výstupky v pôdoryse nenachádzajú oporu v skene. Obrys v registri zostal zachovaný. Texty na štyroch tabuliach sú podľa čitateľných častí snímok.",
  "2024": "Mlynská 1030/4. Panorámy 1776945857.673983, 1776945887.955116 a 1776945785.518950, rezy SRF1 a ortofotomapa GKÚ/NLC. Vysoká časť na stene 5 začína po 6,45 m a končí po 25,46 m. Na piatich úsekoch vyšla typická výška nízkej časti 4,42 až 4,58 m a vysokej 10,82 až 10,98 m. Model má dve nízke strechy vo výške 4,52 m, vysokú časť 10,87 m a strojovňu 13,43 m. Na troch priečeliach pribudlo vlastné členenie 43 presklených otvorov. Členenie rámov a za stromom zakryté časti sú čiastočne odhadnuté.",
  "2803": "Súp. č. 2168. Na stene 8 ukazuje záber 1776945887.955116 tri úzke horné okná a jeden vyšší zamrežovaný otvor. Polohu steny potvrdilo 2 643 bodov SRF1. Spodný okraj za vedením a tvar mreže sú odhady.",
  "2607": "Nová 1. Na stene 2 ukazuje snímka 1776946172.477950 dve okná v jednej osi. Sken má 147 bodov na oknách a 399 na omietke. Typické zapustenie je 8,5 cm.",
  "2723": "Tržná 5. Na 5 185 bodoch SRF1 klesol medián výškovej odchýlky z 54,7 na 6,3 cm. Tri sedlové časti, štyri komíny, dva vyvýšené vstupy so strieškami a schodmi. Snímka 1776946628.394189 na stene 6 dokladá dvojicu malých okien. Zakryté prízemie vzadu a hrúbky prvkov sú odhadnuté.",
  "6387": "Sobôtka. Dve ortofotomapy dokladajú priebežný hrebeň. Na južnej strane sú dva krajné vikiere, jedno tmavé a dve svetlé polia. Tvar vikierov a výška sú odhady.",
  "6290": "Sobôtka. Kolmé sedlové strechy, 18 tmavých polí v troch skupinách a štyri svetlé polia podľa dvoch ortofotomáp. Hrebene boli viditeľné na 11 z 12 a na všetkých 12 rezoch. Výška a západný kryt ostávajú odhadom.",
  "6209": "Sobôtka. Západný hrebeň je na ortofotomape približne o 2,9 m dlhší na sever, na streche je 36 polí. Sklon východného krídla má podľa 91 bodov SRF1 hodnotu 0,4223 m na meter, model 0,4228. Výška montáže polí nie je známa.",
  "2710": "Nová 15. Dve malé vetracie okná pod odkvapom. Zdrojom je snímka 1776946254.726770 a farebné body SRF1.",
  "2658": "Mládeže 5. Sken zachytáva aj druhé okno pod tehlovým pásom, na snímke ho zakrýva vedľajší dom. Zdrojom je snímka 1776946387.144351 a farebné body SRF1.",
  "2638": "Mládeže 14. Nad plotom je vidieť len vrch pivničného okna. Spodná hrana aj hĺbka rámu sú odhad. Zdrojom je snímka 1776946374.951922 a farebné body SRF1.",
  "2668": "Mládeže 23. Úzky otvor čiastočne zakrýva vedenie. Hĺbka rámu je odhad. Zdrojom je snímka 1776946352.865672 a farebné body SRF1.",
  "2735": "Mládeže 24. Okno napravo je na bližšej stene domu RS_2738, táto stena je súvislá. Zdrojom je snímka 1776946363.259199 a farebné body SRF1.",
  "2747": "Tržná 13. Za stromom je jeden vysoký otvor. Zdrojom je snímka 1776946651.679696 a farebné body SRF1.",
  "2754": "Tržná 10. Drevená brána s preskleným nadsvetlíkom a menšie okno vedľa. Zdrojom je snímka 1776946650.080692 a farebné body SRF1."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2602": "Mládeže 917/1. Zábery 1776946404.333636 a 1776946410.829595 ukazujú dvojdielne a jednoduché okno na stenách 1 a 9. Doplnené v rozdielnych výškach, SRF1 t_4_6 má v otvoroch 44 a 39 zapustených bodov. Na štíte za nižšou strechou snímka 1776946500.673672 ukazuje dve malé štvorcové okná a poloblúk pri osi hrebeňa. Doplnené obe okná a posunutý poloblúk, podopiera ich 7, 11 a 10 bodov. Ostáva zakrytá zadná časť a priestor za plotmi.",
  "2605": "Mládeže 918/3. Snímky 1776946391.141848, 1776946392.740852 a 1776946394.439793 odhaľujú nižšiu presklenú prístavbu pred štítom. Stena je 2,00 m pred hranou 1. SRF1 t_4_6 má 75 a 49 bodov na sklonoch strechy s hrebeňom vo výške 4,59 m, ďalších 123 a 83 pred omietkou a zapusteným zasklením. Doplnená prístavba s otvorenou ľavou stranou, stĺpikom a vlastnou kolíziou bez zmeny evidovaného pôdorysu. Spodok za živým plotom a presné rozmery oplechovania zostávajú neurčené.",
  "2796": "Mlynská 5669/2A. Bočná stena východného prízemného krídla na hrane 8 bola bez otvorov. Zábery 1776945898.648454 a 1776945901.746523 ukazujú dve úzke okná. SRF1 t_0_5 dáva po 21 zapustených bodoch na os. Okno pri 1,13 m je užšie a hlbšie, druhé pri 2,48 m plytšie. V oboch je po úprave cez výrez priamo viditeľné sklo. Pri rohu prekrýva výhľad stĺpik, časť za ním ostáva neurčená.",
  "48": "Katastrálne územie 852473, C 854/2. Na mieste 53 m dlhej haly je v troch ortofotomozaikách GKÚ a NLC lesná čistina pretínaná líniou stĺpov. ZBGIS v nej nemá obrys budovy. Medzi stromami môžu byť zvyšky starších konštrukcií, na mieste chýba uličný sken.",
  "1706": "Katastrálne územie 852473, C 869/6. Vidno otvorený okraj dvora s trávou a spevneným prístupom vedľa priemyselnej haly. Miesto sa dá porovnať vo všetkých troch ortofotomozaikách GKÚ a NLC. Chýba uličný sken.",
  "4600": "Na C 2548 pri ulici K. Mikszátha vidno v troch ortofotomozaikách GKÚ a NLC záhradu pri konci dlhej sivej strechy. ZBGIS tu eviduje obytný objekt bez výšky. Uličný sken do záhrady nedosiahol, mapový údaj zostal zachovaný.",
  "5937": "C 3803/1. Na starších ortofotomozaikách GKÚ a NLC vidno úzku poľnohospodársku stavbu pri dlhej hale. Na snímke HRES ostali pásy prerastené trávou. ZBGIS uvádza výšku 3 m. Chýba aktuálny pohľad zo zeme.",
  "6062": "Sobôtka, C 4335/3. V troch ortofotomozaikách GKÚ a NLC je medzi susednými domami trávnik. ZBGIS eviduje pôdorys od roku 2018, bez údaja o výške. Súpisné číslo 4845 a evidovaný adresný bod ostávajú zachované. Chýba aktuálny záber zo zeme.",
  "6425": "Sobôtka, C 4396/3. Pred domom 6389 je v troch ortofotomozaikách GKÚ a NLC viditeľný príjazd a predzáhradka s chodníkom. Červenohnedá strecha patrí domu na C 4396/2. ZBGIS vedie oba pôdorysy od roku 2018 bez výšky. Chýba pohľad z ulice.",
  "6360": "Žánovská 4884/8, C 4412/20. Na ortofotomozaike GKÚ a NLC vidno sedlovú strechu, výstupok nad príjazdom a nižšie prestrešenie pri bazéne. Severozápadná časť evidovaného obrysu zasahuje do voľnej plochy pri chodníku. Výška, steny a uzavretie zadnej časti ostávajú neoverené.",
  "6389": "Sobôtka, C 4396/2. Na ortofotomozaike GKÚ a NLC vidno valbovú strechu s krátkym odskokom pri ulici. Južný výstupok patrí nekrytej terase. V registri je zachovaný celý pôdorys vrátane terasy. Chýba pohľad zo zeme a meranie výšky.",
  "2069": "Na C 1218/3 vidno trávnik a malú červenú strechu pri severozápadnom rohu. Samostatný obrys ZBGIS Building.1965533 zaberá 16,70 m² z parcely s výmerou 137 m². Vnútri obrysu aspoň pol metra od okraja je osem bodov, najvyšší dosahuje 3,59 m od modelovej základne. Na západe sa miešajú s bodmi pri susednom prístrešku. Tvar strechy, výška a steny vyžadujú kontrolu zo zeme.",
  "1795": "Dr. Clementisa, súp. č. 3028. Záber 1795_5, ortofotomapa GKÚ/NLC a SRF1. Päť rôznych výšok od 8,36 do 13,20 m. Vystupujúci vchod 3,84 × 2,78 m, strieška a 10 svetlíkov. Pri dverách je 130 bodov, na bočných stenách 503, pod strieškou 94 a na atike 319. Výška spojovacej časti je odhadnutá.",
  "1223": "Zimný štadión. Šikmé oplotenie servisného dvora dlhé 24,02 m a dve priečky podľa ortofotomapy GKÚ/NLC a 2 122 bodov SRF1. Vyvýšená technológia vnútri dvora, 526 bodov. Atika nízkej prístavby presahuje o 75 až 83 cm, 729 bodov. Pred dvojicou brán je prístrešok hlboký 68 cm, 164 bodov. Rozstup stĺpikov, rebrovanie skriní a členenie brán sú odhadnuté.",
  "1285": "Dobšinského, telocvičňa. Dva presklené pásy dlhé po 24 m. Úzky dolný rad ustupuje o 25 cm a vyšší o 19 cm. Podľa SRF1 je na parapete 405 bodov, v dolnom rade 322 a v hornom 1 046. Zostáva pilier a plná stena pri rohu. Počet priečok skiel je odhadnutý.",
  "2780": "Mlynská, dielňa pri autoservise. Panorámy 1776946590.617701, 1776946592.716394 a 1776946594.215461 a ortofotomapa GKÚ/NLC. Na zadnom krídle pribudlo 107,69 m² vrátane kolízie pri nezmenenom zdrojovom obryse. Dva sklony od 4,68 cez 7,04 po 5,22 m, v SRF1 majú 2 153 a 113 bodov. Doplnených päť brán, dvoje dvier a šesť červených tabúľ bez nečitateľného textu. Posledný otvor je zakrytý vozidlom.",
  "2795": "Mlynská, súp. č. 2170. V zábere 2795_3 bolo vyznačených 14 plôch v editore reklám. Kopírujú zalomenia steny a šikmý okraj transparentu, kým nepridáš vlastnú grafiku, zostane viditeľná pôvodná snímka.",
  "2791": "Mlynská. Snímky 1778490998.542449, 1778490999.641766, 1778490826.149708, 1778490864.725706, 1778490870.721977 a 1776946861.748949. Namiesto garážovej brány je stena so smerovkou SFOS. Zozadu sú dvere, svetlo, vonkajšia jednotka a skrinka. Atika 2,83 až 3,10 m. V SRF1 je pri žltej tabuli 75 bodov. Dve výšky terénu sa líšia o 1,12 m. Účel objektu ostáva v evidencii podľa zdroja.",
  "2848": "Dukelských hrdinov 969/24. Záber 1776946324.683211 ukazuje sivomodrú bočnú stenu, 1776945982.696100 okná s tehlovým ostením. Dve okná posunuté o 44 až 47 cm. Na 4 776 bodoch strechy klesla stredná absolútna odchýlka zo 64 na 7,8 cm. Komín má 58 bodov. Západný sklon a odvrátenú stenu možno len odhadnúť.",
  "2834": "Dukelských hrdinov 4682/8A. Valbu ukazuje ortofotomapa GKÚ/NLC. Severovýchodný sklon vychádza z 556 bodov SRF1 v troch pásoch. Pri výške odkvapu 4,64 m a hrebeňa 7,21 m klesol medián absolútnej odchýlky z 1,37 m na 8,1 cm. Juhozápadný koniec je odvodený symetricky. Stromy v záberoch 1776945947.518014 a 1776946693.753516 zakrývajú veľkú časť fasády.",
  "6293": "Žánovská 5409/5. Predĺženie západného hrebeňa potvrdzuje všetkých 19 rezov staršej ortofotomapy GKÚ/NLC a 17 z 19 v novej. Doplnených 19 polí podľa viditeľných rozmerov a 11 priečok. Dva rezy pri západnom okraji sú nejednoznačné, výška a fasády sú neoverené.",
  "6187": "Pavla Jozefa Šafárika 5266/2. Na ortofotomape GKÚ/NLC je päť skupín so 16 tmavými poľami na troch sklonoch. Dve umelé zalomenia na východe boli odstránené. Jedna z jedenástich medzier je menej zreteľná. Fasády a výšky vyžadujú ďalšie meranie.",
  "6226": "Pavla Jozefa Šafárika 4867/15. Na južnej streche sú štyri rady po 3, 3, 4 a 4 poliach a dve menšie plochy. Na ortofotomape GKÚ/NLC vyšla na všetkých 56 stranách svetlejšia obruba ako výplň. Výšky a bočné steny ostávajú odhadom.",
  "3086": "Dobšinského, súp. č. 2519 a 2520. Obe časti majú spoločnú svetlú strechu podľa ortofotomapy GKÚ/NLC a 197 bodov hrán. V 39. prejazde vidno dvojicu zapustených brán, pásové okná, technické dvere, vysunutú skrinku a bočný rebrík. Hrúbka strechy a dolný koniec rebríka sú odhadnuté. Pri južnej stene sú dve koruny s konármi nad strechou. Polohu kmeňov potvrdilo 68 a 159 bodov.",
  "3127": "Dobšinského, súp. č. 2519 a 2520. Obe časti majú spoločnú svetlú strechu podľa ortofotomapy GKÚ/NLC a 197 bodov hrán. V 39. prejazde vidno dvojicu zapustených brán, pásové okná, technické dvere, vysunutú skrinku a bočný rebrík. Hrúbka strechy a dolný koniec rebríka sú odhadnuté.",
  "6465": "Žánovská pri čísle 31. Strešná rovina je spoločná pre RS_6465 a RS_6467. Výškový schod 29,53 cm na spoji bol odstránený. Na ortofotomape GKÚ/NLC sú v siedmich radoch 2, 3, 3, 6, 6, 13 a 13 polí. Rozlíšiteľných je všetkých 39 medzier. Záznamy aj kolízie ostávajú samostatné. Skutočná výška a vrchná časť sú odhadom.",
  "6467": "Žánovská pri čísle 31. Strešná rovina je spoločná pre RS_6465 a RS_6467. Výškový schod 29,53 cm na spoji bol odstránený. Na ortofotomape GKÚ/NLC sú v siedmich radoch 2, 3, 3, 6, 6, 13 a 13 polí. Rozlíšiteľných je všetkých 39 medzier. Záznamy aj kolízie ostávajú samostatné. Skutočná výška a vrchná časť sú odhadom."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "4045": "Cukrovarská 1604/16–28. Fotografia 4045_5 a farebné rezy SRF1 na ôsmich dvorných stenách ukazujú svetlé výplne zábradlí pred zelenou omietkou. Zmeraný rozdiel medzi 2 919 svetlými a 1 101 zelenými bodmi je po stenách 0,77–0,88 m. Na 65 balkónoch upravené osi, rámovanie a výplne. Pod nimi je 50 malých okien so spodnou hranou vo výške 2,19–2,34 m. Na stene 26 sú pod korunami čitateľné iba dve ľavé okná. Presné odtiene a prípadné ďalšie zasklenia ostávajú neurčené.",
  "3333": "Rožňavská 862/32–34. Fotografia 3333_0 a farebné rezy 3333_5, 3333_9 a 3333_10 ukazujú iné členenie okien, tmavšie prízemie a červené polia až od prvého balkóna. Po zarovnaní na dvojicu vchodov upravené osi troch úsekov na modul 3,60 m, rozšírených 16 balkónov a doplnené štyri horné krycie dosky. V pásme 13,99–14,15 m ich podopiera 55, 32, 29 a 29 bodov SRF1. Odstup od omietky a odtiene sú približné. Opačná dlhá strana nemá rovnako podrobný záber.",
  "3341": "Družstevná 839/8. V štyroch záberoch 1778481982.863755, 1778481988.160460, 1778481993.657031 a 1778481996.655161 nad plotom vidno piate, vyššie položené okno. Pribudol otvor cez stenu aj predsadenú časť schodiska a upravené rozmery štyroch bočných okien na poschodí. Relatívnu polohu určuje fotografia podľa odkvapu. Plot zakrýva dvere a prízemie, ich poloha zostáva odhadom.",
  "2376": "P. Dobšinského 1096/44–46. Na zadnej stene 2376_2 sú dve zvislé pásma po štyroch drážkach. SRF1 t_-4_7 a t_-4_8 zachytáva 442 a 338 zapustených bodov vo výškach 1,62–24,13 m. Nahradené ploché pásy skutočne zapustenými profilmi s nepriehľadným pozadím. Pri prvom páse pribudlo svetlé zariadenie podľa 18 bodov pred stenou. Presný typ zariadenia ani druhý výškový posun na streche nie sú potvrdené.",
  "6574": "Na C 3803/12 a 3803/13 je samostatná červená strecha zodpovedajúca obrysu ZBGIS Building.1062651. Plocha 29,04 m² a výška 2 m sú z registra. Ortofotomozaika GKÚ a NLC potvrdzuje obrys a farbu. Sklon a steny nie sú overené.",
  "4293": "Súpisné číslo 4722. Na južnej strane sedlovej strechy vidno dve rady po deväť tmavých panelov. Súradnice všetkých 18 modulov vychádzajú zo snímky GKÚ a NLC. Chýba meranie výšky a pohľad na steny.",
  "4826": "Hviezdoslavova 452/32. Spoločný hrebeň so susedným objektom 5372 vidno na ortofotomozaike GKÚ a NLC. ZBGIS Building.343397 uvádza pre spoločnú budovu 10 m. Prienik pôdorysov s registrom tvorí 89,75 % ich zjednotenia. Sklon, výška malého výstupku a steny čakajú na overenie.",
  "5372": "Hviezdoslavova 451/30. Spoločný hrebeň so susedným objektom 4826 vidno na ortofotomozaike GKÚ a NLC. ZBGIS Building.343397 uvádza pre spoločnú budovu 10 m. Prienik pôdorysov s registrom tvorí 89,75 % ich zjednotenia. Sklon, výška malého výstupku a steny čakajú na overenie.",
  "5739": "Na C 3803/3 a C 3803/64 vidno sedlovú strechu s odlišnou krytinou na každej polovici. ZBGIS udáva výšku 6 m. Odkvap, sklon a steny nie sú potvrdené pohľadom zo zeme.",
  "4657": "Úrad práce na Čerenčianskej 18. Dvojspádová strecha s vrcholom 19,06 m, červený štít a prístrešok na stĺpoch. Pri vstupe sú vonkajšie schody, tri ramená rampy, nad dverami tri zapustené pásy a vedľa nich ďalších 16 okien. Na konci strechy má 58 zo 61 priečnych rezov odchýlku do 25 cm. SRF1 zachytáva 287 bodov schodov, 368 rampy, 197 dverí, 333 horných pásov a 870 striešky. Madlá, počet 13 stupňov, členenie skiel a pokračovanie sklonu na konci sú odhady.",
  "6306": "Šafárika 11. Hrebeň dlhý 8,17 m namiesto 2,35 m potvrdzuje farebný prechod ortofotomozaiky GKÚ a NLC v 15 zo 16 profilov. Dvanásť profilov okolo jediného tmavého poľa má kontrast aspoň 61,7. Účel plochy, presná výška a otvory v stenách sú nepotvrdené.",
  "6250": "Štefánika 42. Súvislá valba nad výklenkom a dve polia oddelené deliacou čiarou. Rozhranie potvrdzuje všetkých sedem profilov GKÚ a NLC, polohu tmavej plochy aj štyri z piatich profilov staršieho ortofota. Podhľad s plochou 7,53 m² uzatvára presah, kolízia ostala. Steny pod ním nie sú overené.",
  "6335": "Štefánika 2. Posunuté hrebene 6,72 m a 8,05 m potvrdzujú všetky 34 profily nového a 30 z 34 profilov staršieho ortofota. Dva vikiere, jedna tmavá a tri svetlé plochy vrátane severnej. Spoje nad odkvapom sú uzavreté bez zmeny kolízie. Výplne a výšky zostávajú odhadom.",
  "2775": "Pri Tržnej, súp. č. 3357. Namiesto valby s výškou 6,87 m červená pultová strecha s výškami 4,57 a 2,81 m pri stenách. Pri 949 bodoch je medián odchýlky 4,8 cm. Ďalších 645 a 62 bodov dokladá múr a bránku pri budove 2793. Chodník ostal priechodný. Dve koruny upravené podľa 1 937 a 1 473 bodov. Panorámy 1776946810.181045, 1776946813.279117, 1776946814.378433 a ortofoto. Kmene a zakrytá časť pod strechou vyžadujú ďalší záber.",
  "3130": "Záber 3130_2 a panorámy 1778490919.491632, 1778490921.990077 a 1778490953.270608. Sivá stena bez otvorov, pultová strecha s výškami 5,18 a 4,16 m, horný plech a svetlý sokel. Na fasáde je 952 bodov, na spodnej rovine 622 bodov s mediánom odchýlky 6,6 cm. Voči dvom pásom chodníka dosahuje ľavý lem 5,22 a 5,18 m. Posledných 6 m strechy pokračuje odhadom na evidovaný obrys. Bočné otvory a účel nepotvrdené.",
  "1690": "Na parcelách Tomášová C 38/2 a 38/3 vedie ZBGIS spoločnú stavbu Building.695535. Opravený obrys z 39,84 na 87,39 m², na streche je 1 984 bodov s mediánom odchýlky 9,3 cm. Na doplnenej časti je to 726 bodov a 8,2 cm. Doložené sú tri okná. Členenie skiel sa nedá presne určiť.",
  "6575": "Samostatná hospodárska stavba Building.2388810 na C 36/2. Po odčítaní presahu susedného domu 1694 zostáva 54,80 m². Strechu podporuje 1 138 bodov s mediánom odchýlky 7,5 cm. Otvory nie sú overené.",
  "1694": "Okružná 98. Podľa záberu 1694_3 je vedľa predného okna klimatizačná jednotka. Na bočnej stene je pri okne 132 bodov steny a 70 bodov otvoru. Odstránené prekryté okná, pri dome je doplnená samostatná hospodárska stavba 6575. Presný model jednotky sa nedá určiť.",
  "2058": "Súpisné číslo 3305. Panorámy 1776946095.226041 a 1776946280.110954 ukazujú dve rozdielne brány s pilierom. Výška stavby sa zmenila z 1,97 na 3,66 m. Dráhu nadpražia určuje 163 bodov, brány 40 a 65 bodov a medzi nimi 11 bodov piliera. Horné hrany sú 2,41 a 2,44 m nad terénom, roviny brán sú ustúpené o 10 a 12 cm. Auto a drevo zakrývajú spodné hrany, preto siahajú odhadom po zem."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "2380": "P. Hostinského 1717/24–26. Na štíte 2380_1 bol zelený pás príliš vysoko a siahal až po strechu. Snímka končí pod atikou. Po započítaní odchýlok susedných stien sedí rozsah 6,95–15,92 m so 134 zo 142 zelených bodov v ľavej časti štítu v tolerancii 10 cm. Upravené aj ďalšie tri farebné polia a výška sokla, štít zostáva bez okien. Odtiene a zakryté kúty sú približné.",
  "4885": "Gorkého 1674/2–6. Samostatné sivé a oranžové polia na oboch štítoch podľa 4885_1 a 4885_16 a farebných bodov SRF1 t_3_-5 a t_3_-4. Na každom sokli je iný vystupujúci prvok (12 a 18 bodov). Jeden štít nesie parabolu vo výške približne 3,76 m, zhodne s 22 bodmi pred fasádou. Odtiene a tvar konzoly sú približné. Funkcia skriniek a zakryté detaily sa z fotografií nedajú určiť.",
  "3324": "Rožňavská 850/7. Štíty nad bočnými prístavbami sú rovné. Na osiach 2 a 8 je v SRF1 hore 633 a 566 bodov v páse, bez bodov ďalej ako 45 cm pred fasádou. Výstupky sú vysoké približne 3,10 a 3,08 m. Upravený aj raster 20 okien po zohľadnení odchýlky susednej steny o 79 cm. Snímky 3324_2, _4, _10 a _11. Presné využitie prístavieb a časť povrchov nie sú známe.",
  "3326": "Rožňavská 848/3. Bočné výstupky na osiach 9 a 15 končia pri +2,96 a +2,97 m. Vyššie pokračuje súvislá stena. Snímka 3326_9 a dva priečne rezy SRF1 s podopretím 71 a 133 bodmi na vystupujúcom čele do 3 m. Vegetácia prekrýva časť druhého štítu, funkcia prístavieb nepotvrdená.",
  "3818": "Rožňavská 847/1. Výšky dvoch bočných výstupkov znížené na približne 3,04 a 3,08 m podľa bodov SRF1 na osiach 7 a 13. Na vystupujúcich čelách je 93 a 107 bodov. Fotografie 3818_7, _9 a _15 ukazujú aj rozhranie sokla a hornej fasády. Detail povrchov a využitie výstupkov nie sú potvrdené.",
  "2530": "Rožňavská 849/5. Na osiach 8 a 14 majú bočné výstupky približne 2,05 a 2,26 m podľa 37 a 71 bodov SRF1 na čele a snímky 2530_8. Horný štít zostáva rovný až po strechu. Detaily pod previsom nie sú viditeľné.",
  "2313": "Sídlisko Rimava 1060/5. Na osiach 1 a 11 končia výstupky po 3,04 a 2,88 m od miestneho terénu. SRF1 svedčí o rovnej hornej stene a nízkych čelách asi 1,08 a 1,05 m pred ňou. Snímka 2313_3 a ortofoto ukazujú aj nadväzujúci štít. Výhľad na spodnú časť z jednej strany zakrýva auto. Presný účel oboch výstupkov zostáva neznámy.",
  "2314": "Sídlisko Rimava 1061/7. Na zadnej stene 8 je v SRF1 v každom z 10 podlaží 7–18 bodov za rovnou fasádou, medzi oknami takmer žiadne. Doplnilo sa desať zapustení pri schodisku. Štít 13 má výstupok len vpravo pri zemi, vo výške do približne 0,94 m. Funkcia, farba a delenie rámov sa nedajú bezpečne určiť.",
  "2315": "Sídlisko Rimava 1059/3. Snímky 2315_3, _7 a _9, pozdĺžne profily SRF1 a ortofoto. Horné štíty v meraní nevyčnievajú na osiach 1 a 7. Prejazdy sa v spodnej časti rozchádzajú, preto je ponechaná zaznamenaná hĺbka 1,30 m. Výška nízkych objemov podľa spodného profilu dlažby je odhad (2,52 a 2,40 m). Potrebné sú bližšie zábery oboch soklov.",
  "2316": "Sídlisko Rimava 1058/1. Výstupky na štítoch 9 a 15 ukončené pri 2,88 a 2,72 m nad príslušnou dlažbou z rovnakého prejazdu. V ortofote a v horných rezoch SRF1 končí strecha v líci štítov. Pri osi 15 časť mračna zasahuje do stromu, presný povrch a tvar zakončenia sú neisté.",
  "4828": "Hviezdoslavova 450/28, C 241. ZBGIS Building.2063373 uvádza pre dve spojené krídla výšku 9 m. Prienik so spoločným pôdorysom 4828 a 4825 tvorí 82,01 % ich zjednotenia. Na oboch leteckých snímkach GKÚ a NLC vidno valbu, hrebeň pozdĺž ulice a svetlý prístrešok vo dvore. Sklon, odkvap, výška prístrešku aj steny vyžadujú pohľad zo zeme.",
  "4825": "Dvorové krídlo na C 241. ZBGIS Building.2063373 a dve letecké snímky ho spájajú s objektom 4828. Krytina klesá smerom do dvora k svetlému prístrešku. Spoločná výška podľa registra je 9 m. Sklon, výška odkvapu, prístrešku aj vzhľad stien sú neisté.",
  "4368": "Súpisné číslo 4705. Pôvodný obrys na C 3162/357 zaberá 31,13 m². ZBGIS Building.1610980 zahŕňa aj východnú časť pod spoločnou sedlovou strechou, spolu 51,21 m². Polohu potvrdzujú dva cykly ortofotomozaiky GKÚ a NLC. Chýba meranie výšky a pohľad na steny a vráta.",
  "5940": "C 3803/13. Úradný obrys ZBGIS Building.2064507 má 63,27 m². Tri letecké snímky GKÚ a NLC ukazujú na severe záhradu. Plechovú strechu na juhozápade potvrdzujú dva novšie cykly. Model ponecháva v registri celý obrys a v scéne zobrazuje 24,85 m² pri pôvodnej výške 2 m. Hranicu strechy pri spevnenej ploche na východe, sklon a steny treba zamerať.",
  "5965": "C 3803/65 a 3803/66. Obrys ZBGIS Building.1398393 s výmerou 58,99 m² zasahuje na východe do záhrady. Všetky tri letecké snímky GKÚ a NLC ukazujú na tomto mieste zeleň. Západnú časť s plechovou strechou a svetlejšie kolmé krídlo vidno na dvoch novších snímkach. V registri zostáva celý obrys. V scéne má objekt 45,76 m² pri úradnej výške 3 m. Rozsah presahov, sklon a vzhľad stien treba preveriť zo zeme.",
  "507": "Čistiareň pri Rimave, C 3783/16. Na oboch leteckých snímkach GKÚ a NLC vidno šesť priečok a sedem otvorených polí v obdĺžnikovej nádrži. Pôvodný obchodný objekt nemal oporu v podkladoch. Chýba výška obruby a hladiny.",
  "527": "Čistiareň pri Rimave, C 3783/15. Dve ortofotomapy ukazujú kruhovú nádrž so spojnicou protiľahlých okrajov. Severný okraj čiastočne prekrývajú stromy. Výška obruby a podrobnosti spojnice nie sú zamerané.",
  "529": "Čistiareň pri Rimave, C 3783/2. Na pôdoryse 6 013,21 m² sú otvorené nádrže, priečky a šesť skupín roštov. Rozstup piatich hlavných priečnych línií potvrdzujú dva cykly GKÚ a NLC. Tóny 54 polí zachytávajú stav na novšej snímke. Výška obruby, roštov a hladiny je odhadnutá.",
  "530": "Čistiareň pri Rimave, C 3783/14. Dve ortofotomapy ukazujú kruhovú nádrž s úzkou spojnicou protiľahlých okrajov. Výška obruby, hladiny a podrobnosti spojnice nie sú zamerané.",
  "532": "Čistiareň pri Rimave, C 3783/18. Na dvoch leteckých snímkach vidno kruhovú otvorenú nádrž. Rameno má na každej inú polohu, model používa smer z novšej snímky. Chýba meranie výšky a detail mechanizmu.",
  "533": "Čistiareň pri Rimave, C 3783/30. Na dvoch leteckých snímkach vidno kruhovú otvorenú nádrž. Rameno má na každej inú polohu, model používa smer z novšej snímky. Chýba meranie výšky a detail mechanizmu.",
  "534": "Čistiareň pri Rimave, C 3783/17. Dve letecké snímky potvrdzujú kruhovú nádrž s ramenom zo stredu po okraj. Smer ramena vychádza z novšej snímky. Chýba meranie výšky a detail mechanizmu.",
  "1425": "Novosadská 34. Podľa obrysu ZBGIS, leteckej snímky a uličného skenu mal dom v modeli len 58,31 m² z pôdorysu 151,06 m². Doplnené krídlo, zalomená strecha s vikierom, rolety a okná. Kolízia po stenách pod presahom pokrýva 136,12 m². Medián odchýlky od 1 870 buniek strechy je 10,1 cm, na 1 200 bunkách doplnenej časti 8,5 cm. Členenie okien zostáva približné.",
  "1512": "Lipová 10. Pôdorys 63 m² sa podľa ZBGIS a ortofota rozšíril na 153,53 m². Doplnený plný štít, uzavretá vysunutá časť vľavo, balkón a okná. Kolízia po stenách pod presahom pokrýva 123,52 m². Medián odchýlky na 1 880 bunkách strechy je 6,9 cm, na 1 018 bunkách dostavanej časti 7,2 cm. Skryté prvky balkóna nie sú overené.",
  "2789": "Mlynská, dvor pri vstupe. Podľa ortofota GKÚ a NLC a skenu má stavba tvar L. Z pôvodného obdĺžnika 554,14 m² zostáva 366,04 m². Múr je o 5,60 m ďalej, dokladá ho 461 bodov. Dva pásy strechy zachytáva 552 a 959 bodov s mediánmi odchýlok 6,4 a 7,4 cm. Tri komíny podporuje 56 bodov. Prechod od 1B preverený po 25 cm. Východný sklon je odvodený a zadné otvory neznáme.",
  "3129": "Mlynská 1B. Tri panorámy, 856 bodov steny, 53 odkvapu a 265 bodov priechodu preukázali, že stena a strecha majú byť o 1,62 m kratšie. Presah má 45 cm. Ďalšie dva zábery a 78 a 102 bodov zo skenu ukazujú za plotom dve štvorpolové okná s mediánom zapustenia 31 a 32 cm. Spodok fasády nie je celý viditeľný.",
  "3131": "ATHENA a SFOS. Podhľady kolmých striech zachytáva 1 812 a 1 732 bodov, mediány 4,6 a 5,0 cm. Výšky hrebeňov 6,95 a 5,39 m. Šesť panorám ukazuje troje dverí, štyri oblúky, striešku, vysoké okná, odkvapy, výduch a anténu. Ďalšie zábery 1776946912.217539 a 1776946866.745840 potvrdzujú horné časti troch okien do dvora. Päť samostatných tabúľ, drobné logá na druhej tabuli SFOS sú nečitateľné a ostali nevyplnené.",
  "2909": "Bottova, súp. č. 4078. Podľa záberu 2909_2, ortofotomapy GKÚ a NLC a SRF1 je rímsa vo výške 6,18 m, hrebeň 10,35 m a najvyšší komín 11,31 m. Štyri osi, šesť vikierov, tri komíny a dve krídla. V kontrolných pásoch má 1 579 z 1 632 vynechaných bodov odchýlku do 30 cm, medián 6,4 cm. Členenie okien, výplne vikierov a krytky komínov ostávajú odhadom.",
  "4704": "Svätoplukova 20. Tri cykly ortofotomáp, ZBGIS a C 64/2 ukazujú voľný zadný dvor a o 3,35 m dlhšie priečelie. Priemet strechy 218,56 m², plocha parcely 219 m². Na dvoch pretínajúcich sa strechách vidno 23 svetlíkov. Výška 9,87 m je odvodená z registra po zohľadnení terénu. Chýba uličný sken. Fasáda, sklon a rozmery rámov sú odhady.",
  "6102": "Štefánika 5. Jedenásť profilov z dvoch ortofotomáp potvrdzuje svetlý severozápadný roh. Priečny zlom strechy má vo všetkých 13 profiloch kontrast nad 61. Na západnom sklone sú dve tmavé polia. Ich funkcia a presná výška strechy nie sú známe.",
  "6154": "Lesná 16. Priečny hrebeň a štyri stupňovité valby. Na ortofotomape po miestnom zarovnaní má šesť dvojíc čiar odchýlku 0,3 až 2,1 pixlu. Svetlú časť vidno aj na staršej snímke, tmavú potvrdzuje 12 profilov. Pohľad na steny a výškové meranie chýbajú.",
  "6249": "Štefánika 4. Priečny hrebeň 7,92 m namiesto 1,75 m potvrdzuje všetkých 19 profilov staršieho ortofota a 16 z 19 novšieho. Tri miesta prekrýva svetlý predmet. Vidno vikier, dvojicu bočných polí a dve modré polia s bielym rámom. Sklon a výšky zostávajú odhadom.",
  "6328": "Žánovská 33. Na západnom krídle má hrebeň 3,05 m, na streche je sedem polí. Dvanásť profilov cez hrebeň má kontrast aspoň 69,7. Západné zostavy sú zarovnané podľa okraja krytiny, ktorá presahuje cez obrys ZBGIS. Chýba presná výška a pohľad zo zeme."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "3330": "Rožňavská 863/36. Obe horné štítové steny sú v rovine so susednými poľami (SRF1, 1 011 a 663 stredových bodov vo výške 12–30 m). Na východe 3330_10 je nízka platňa v +0,64 m a užší diel široký približne 0,96 m do +1,44 m voči výškovej nule modelu (31 a 17 bodov). Na 3330_12 je päť okrových polí vo výške okien, 47, 50, 33, 28 a 21 farebných bodov v kontrolnom pruhu. Oproti pri 3330_0 poznáme pôdorys, ale chýba pohľad na terén a prízemie. Výška nízkej hmoty na tejto strane je odhad podľa druhej strany. Kontrola je čiastočná.",
  "2482": "Družstevná 841/16–18. Farebný profil 2482_3 a registrované body SRF1 na oboch dlhých stenách dokladajú tri rady bytov nad nízkou pivnicou. Na 51 polohách bežných okien sa vracia meranie za rovinou omietky. Dve schodiská so samostatnými vchodmi sú v osiach 8,61 a 28,87 m po zarovnaní rohov. Chodník a nízky prah vychádzajú v tom istom profile na 0,37 a 0,53 m. Dom má deväť viditeľných pivničných okien na ulici. Vzadu je stredný výstupok a dva predsadené pásy. Farebný profil je z bodov, fotografia 2482_0 zachytáva iba štít. Chýba detail predných dverí, zadného výstupku a zakrytých pivničných okien. Členenie rámov a šírku prahu odhadujeme.",
  "517": "Čistiareň pri Rimave, C 3783/6. Pôvodný objekt zaberá dve časti. Pri technickom krídle s tmavou strechou a pozdĺžnym pásom vidno otvorený kruhový priestor. V oboch cykloch GKÚ a NLC je vnútri zeleň, preto model nepredpokladá vodnú hladinu. Výšky, steny a účel kruhovej časti treba overiť zo zeme.",
  "522": "Hala pri čistiarni, C 3784/3. Svetlá valbová strecha má na oboch leteckých snímkach GKÚ a NLC zhodnú líniu hrebeňa. Na severovýchode je kratšia valba. Výšku, sklon a steny treba zamerať. Typ prevádzky z pohľadu zhora nemožno určiť.",
  "524": "Čistiareň pri Rimave, C 3783/29. Pri juhozápadnom konci objektu 517 je na oboch ortofotomapách svetlá nízka prístavba. Dom so sedlovou strechou nezodpovedal pozorovaniu. Výška prístavby a jej steny nie sú zamerané.",
  "528": "Čistiareň pri Rimave, C 3783/7. Na dvoch leteckých snímkach je kruhový technologický objekt so svetlým plášťom a tmavším vrchným uzáverom. Spojnica smeruje k objektu 517. Priemer vychádza z obrysu, výška a profil vrchnej časti sú odhadnuté.",
  "531": "Čistiareň pri Rimave, C 3783/8. Na dvoch leteckých snímkach je kruhový technologický objekt so svetlým plášťom a tmavším vrchným uzáverom. Spojnica smeruje k objektu 517. Priemer vychádza z obrysu, výška a profil vrchnej časti sú odhadnuté.",
  "556": "Čistiareň pri Rimave, C 3783/1. Sedlovú strechu a smer hrebeňa potvrdzujú dva cykly ortofotomozaiky. Na novšej snímke je krytina modrosivá. Sklon, výška a vzhľad stien sú neisté.",
  "6222": "Sobôtka, garáže. Západná polovica je prevažne červená, vo východnej vidno svetlosivé až biele pásy. ZBGIS Building.1395284 uvádza 4 m. Odtiene podľa ortofotomapy HRES od GKÚ a NLC. Chýba pohľad na vráta aj meranie sklonu.",
  "6239": "Sobôtka, garáže. Na západnej polovici vidno na južnom konci svetlý pás, na východe striedanie modrosivej a sivej. ZBGIS Building.1063250 uvádza 4 m. Odtiene podľa ortofotomapy HRES od GKÚ a NLC. Chýba pohľad na vráta aj meranie sklonu.",
  "6255": "Sobôtka, garáže. Na severnej polovici svetlý priečny pás, južná časť tmavšia. ZBGIS Building.1752598 uvádza 3 m. Odtiene podľa ortofotomapy HRES od GKÚ a NLC. Chýba pohľad na vráta aj meranie sklonu.",
  "6060": "Sobôtka, garáže. Jednotný sivomodrý pás po celej šírke. ZBGIS Building.2618086 neuvádza výšku. Odtiene podľa ortofotomapy HRES od GKÚ a NLC. Chýba pohľad na vráta aj meranie sklonu.",
  "6489": "Sobôtka, garáže. Severná časť dvojice na C 2849/240, tmavosivá krytina. Výška zostáva odhadom. Odtiene podľa ortofotomapy HRES od GKÚ a NLC. Chýba pohľad na vráta aj meranie sklonu.",
  "6488": "Sobôtka, garáže. Južná časť dvojice na C 2849/241, sivá krytina. Výška zostáva odhadom. Odtiene podľa ortofotomapy HRES od GKÚ a NLC. Chýba pohľad na vráta aj meranie sklonu.",
  "5814": "C 2780/8. ZBGIS Building.3572172 eviduje priemyselnú halu 674,83 m² s výškou 6 m. Záznam začína v roku 2018. Prvý aj druhý cyklus ortofotomáp GKÚ a NLC ukazujú porast, na HRES je odkrytá plocha spojená so svetlým dvorom zo západu aj juhu. V registri zostáva hala, v scéne je terén. Chýba aktuálny pohľad zo zeme a sken na potvrdenie stavu.",
  "1627": "Súpisné číslo 4014. Na snímke 1627_2 sú dvoje červené a jedny svetloružové dvere. Vo farebnom skene má každý vstup samostatnú skupinu 20 až 26 bodov. Pod piatimi pásmi je sedem dolných polí, 533 bodov skla a 153 bodov podesty. Pred fasádou sú tri prístupy, trávnik a ker vysoký 4,56 m. Členenie okien, okraje chodníkov a obrys kra sú približné. Vyššie body pri komínoch treba preveriť.",
  "1628": "Súpisné číslo 4010. Spojka má sedlovú strechu s vrcholom 5,07 m, hlavné hrebene majú 6,42 a 6,40 m. Podľa snímok 1628_0 a 1628_8, jázd 40 a 48 a ortofotomapy HRES. Pri 1 569 z 1 572 kontrolných bodov je rozdiel pod 16 cm. Medián na spojke klesol zo 61 na 3,3 cm. Ľavý sklon je zrkadlový odhad. Koruny stromov zasahujú nad hranu 7. Presná poloha kmeňov nie je zmeraná.",
  "2784": "Školská 2. Na snímkach XGRIDS 1776946599.811977, 1776946596.514031, 1776946594.215461 a 1776946907.920215 vidno päť otvorov nad garážami, klimatizáciu, zvody, západné okná na medzipodestách a päť komínov. Na dvoch sklonoch valbovej časti je 2 809 bodov, mediány rozdielu 6,2 a 7,5 cm. Otvory koncových stien a časť zadného prízemia ostávajú neznáme.",
  "2790": "Dvor pri Školskej 4B. Na snímkach 1776946599.811977 a 1776946596.514031 sú štyri brány a dva bočné otvory. V skenoch 15 a 26 je 128 bodov pilierov a 455 bodov brán. Po korekcii podľa dlažby má 41 bodov strechy medián rozdielu 4 cm. Svetlá pultová strecha má výšky 3,54 až 4,52 m. Zóna kolízie siaha o 1,04 m ďalej. Nápis nad strednými bránami nie je čitateľný a spodok posledného otvoru zakrýva auto.",
  "6091": "Šafárika 4. Priečny hrebeň dlhý 17,25 m na ortofotomape HRES. Susedný dom č. 19 má samostatné rozloženie svetlých pásov. Pri oboch domoch spolu potvrdzuje polohu hrebeňa 39 zo 42 priečnych profilov a staršia snímka. Výšku a presné napojenie strechy treba overiť z ulice.",
  "6167": "Šafárika 19. Priečny hrebeň dlhý 16,08 m a svetlé pásy podľa ortofotomapy HRES. Pri porovnaní s domom č. 4 sa tmavé línie potvrdili vo všetkých 44 vzorkách. Výšky a napojenie strešných rovín sú odhadnuté.",
  "6432": "Žánovská 12. Ortofoto HRES ukazuje dva posunuté priečne hrebene, menší štít na juhu a dve úžľabia. Rozdiel na desiatich hranách po zarovnaní snímky je 0,2 až 1,2 obrazového bodu. Výšku a fasády treba overiť zo zeme.",
  "6349": "Štefánika 51. Presah južnej strechy na západ vidno v deviatich bodoch na oboch leteckých snímkach. V juhovýchodnom kúte je vzdialenosť evidovanej hrany od snímky 1,34 m. Poloha steny zostala podľa registra, presah v tomto kúte je neistý.",
  "1710": "Okružná 5047/106A. Pôvodný obrys mal iba 42,35 m². ZBGIS a ortofoto ukazujú priemet strechy 127,40 m². Obvod kolízie na C 41/3 kopíruje múry a schody na ploche 104,30 m². Doplnené vonkajšie schodisko, zábradlie a balkón. V 1 213 horných bunkách je medián rozdielu strechy oproti skenu 7 cm. Zakryté strany treba preveriť.",
  "1711": "Okružná, C 46/2. Obrys 36,44 m² zachytával len časť stavby. Červená strecha podľa ortofota a SRF1 má priemet 83,52 m². Múry vymedzujú 67,06 m². Doplnený balkón. Medián rozdielu v 816 horných bunkách je 9,3 cm. Výška pochádza zo skenu, v registri chýba.",
  "1476": "J. Kráľa 1286/22. ZBGIS Building.346766, Tomášová C 651 a 652. Priemet strechy 168,71 m² oproti pôvodným 73,77 m². V 2 117 horných bunkách je medián rozdielu 8,5 cm, v pridanej časti 9,4 cm. Dve nadstavby a dva komíny, oblúkové okná, päťdielna drevená brána s nadsvetlíkom, schody a bočné vonkajšie jednotky. Kolízie sa riadia múrmi a schodmi. Zakryté otvory ostávajú neoverené."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "4798": "Gorkého 319/29–31. Podľa 4798_4, _9, _13, _15 a registrovaného SRF1 sú na strane lodžií dva nízke prístrešky, oproti dve zvislé schodiskové presklenia. Horná stena bez výstupkov, raster 3,60 × 2,80 m. Krytie 84 a 98 bodov, rozdiel od chodníka k podeste 0,32 m na oboch vstupoch. Štyri zvislé rady zapustených lodžií, úzke prízemné okná na čitateľných úsekoch. Hĺbka horných lodžií opakuje nižšie rady, presné výplne, časti prízemia a strecha ostávajú nepotvrdené.",
  "4799": "Daxnerova 490/38–40. Pohľady 4799_2, _4, _8, _12 a registrovaný SRF1 odlišujú dva nízke prístrešky na strane lodžií od dvoch presklených schodísk oproti. Krytie 38 a 49 bodov, výška podest nad chodníkom 0,21–0,22 m, hĺbka prístreškov približne 1,3 m. Päť pravidelných úrovní, štyri zvislé rady zapustených lodžií a úzke prízemné okná na odkrytých úsekoch. Hĺbka horných lodžií je prenesená zo spodných, skryté výplne a časti prízemia ostávajú nepotvrdené.",
  "4863": "Kraskova 619/10–12. Pohľady 4863_1, _3, _4, _5 a SRF1 ukazujú dve obytné podlažia nad pivnicou namiesto štyroch. Opravených 24 okien v dvoch odlišných radoch a osem pivničných otvorov. Dva vstupy pod červenými pásmi majú samostatné schodiská s prevýšením 0,64 a 0,96 m. Vo dvore ustúpené schodiskové časti a štyri horné balkóny. Valbová strecha s odkvapom 8,91 m a hrebeňom 13,94 m podľa štyroch rovín SRF1. Na odloženej vzorke 6 393 bodov medián odchýlky 8,1 cm a 90. percentil 75,7 cm. Skryté časti dvora, detaily balkónov, tabule a lokálne odchýlky strechy zostávajú nedoložené.",
  "4086": "C 2771/4, súp. č. 4979. Na východnom krídle vo všetkých troch cykloch GKÚ a NLC vidno dve kruhové ústia. Uzly OpenStreetMap 12460435334 a 12460448624 uvádzajú po 35 m. Vyššia strecha podľa SRF1 zostáva na 28,38 m, plocha pod komínmi je tmavá. Priemer ústí približne 4 m a priebeh drieku sú odhadom zhora. Výšku komínov a vzhľad stien treba preveriť zo zeme.",
  "4085": "Súp. č. 2461, C 2771/104. Na HRES vidno tmavšiu južnú časť a svetlejšiu severnú časť s dvoma hnedými pásmi na západe. Krátka prístavba na juhu z druhého cyklu už nemá pôvodné prekrytie ani tieň. V scéne je tam spevnená plocha. Hala sleduje hlavné krídlo Building.1269121. Výšku, sklon, steny a stav južného okraja treba overiť zo zeme.",
  "4296": "Narcisová, C 3177/24. ZBGIS Building.710601 uvádza výšku 5 m. Na vonkajšej východnej stene je 19 bodov SRF1 po úroveň 24,41 m v lokálnom systéme. Vysoký pás pri susednej hale patrí spoločnej stene. Svetlý béžový odtieň je z HRES. Výšku po celej dĺžke a vjazdy treba ešte overiť.",
  "4334": "Narcisová, súp. č. 2677. ZBGIS Building.2428396 uvádza výšku 10 m. Pri spoločnej stene s číslom 2676 siaha 570 bodov SRF1 po úroveň 30,13 m v lokálnom systéme. Na troch ortofotomapách vidno výškový stupeň. Svetlú krytinu ukazuje HRES. Chýbajú pohľady na vonkajšie steny.",
  "1109": "Tomášová, súpisné číslo 4509, C 313/4. Podľa ortofotomapy HRES má svetlá strecha na juhozápade presah nad dvorom. Priemet podľa strešných hrán meria približne 221 m², steny a kolízia ostávajú na 139,81 m². Pri 51 bodoch z malej časti južného sklonu klesol medián rozdielu z 2,20 na 0,22 m. Šesť bodov sa stále líši o viac než 80 cm. Výšky ostatných sklonov, účel a fasády treba preveriť zo zeme.",
  "2727": "Tržná 988/21. Obrys s výmerou 95,83 m² neobsahoval zadné krídlo. ZBGIS zobrazuje celú strechu vrátane objektu 2721 na oboch parcelách. Bránu pod nižším štítom vpredu potvrdzujú merania. V 2 767 horných bunkách je medián rozdielu 7,2 cm, v doplnenej časti 6,7 cm. Pohľad do zadného kúta je neúplný.",
  "2721": "Tržná, C 1276. Na spoločnej streche s číslom 988/21 sa roviny v mieste styku zhodujú v 100 polohách. Doterajší symbol garáže na zadnej stene nemá oporu v podkladoch. V rohu je len 33 horných buniek skenu s mediánom rozdielu 5,7 cm. Potrebný je detail dvora. Samostatný záznam ostáva zachovaný.",
  "1694": "Nad Okružnou 98 vidno dve súvislé vetvy vedenia medzi stĺpmi vzdialenými 33,7 m. Na každej leží 241 z 241 kontrolných vzoriek do 24 cm od skenu. Všetkých 49 vyšších bodov je do 31 cm od vetvy. Pri oboch stĺpoch je zmeraných 17 výškových pásiem po 0,5 m. Upravený je aj úsek prístupovej cesty pri stĺpe. Počet jednotlivých drôtov a koncovky sa nedajú overiť.",
  "4769": "Gorkého 328/28. ZBGIS Building.1395802 na C 386/1 aj C 386/2, priemet strechy 166,47 m² oproti pôvodným 106,12 m². V 1 942 bunkách skenu sa strecha líši o 7,9 cm v mediáne. V doplnenej časti je to 8,4 cm. Doložené sú tri okná z ulice, dve zozadu, komín a hnedočervené oplotenie so samostatnou kolíziou. Plot zakrýva parapety, ich výška a materiály sú odhad.",
  "2781": "Školská 4A. Žltočervená prevádzka s piatimi oknami nad dvoma výkladmi a dvoma vstupmi. Jazdy 26, 44 a 45 zachytili 756 bodov otvorov a 226 bodov zadného odskoku. Hrebeň je vo výške 11,50 m, modrosivá hlavica 12,25 m. Na 2 210 bodoch strechy majú jednotlivé sklony medián rozdielu 5,2 až 6,5 cm. Text na tabuliach nie je čitateľný. Členenie prízemia, úžľabie pri č. 2 a zadný výstupok vyžadujú ďalší pohľad.",
  "3195": "Mlynská 5712/1A. Šesť panorám, ortofoto a SRF1 dokladajú nízku tmavú strechu do výšky 6,90 m. Pôvodný hrebeň vo výške 9,94 m patril susednej stavbe. Zmeraných je 204 bodov troch vstupov, 603 bodov hrán strechy a 845 bodov desiatich okien. Na tabuli je čitateľný nápis ADVOKÁTSKA KANCELÁRIA. Drobný text, druhú tabuľu, zadnú stranu a prekrytú plochu za atikou treba preveriť.",
  "6426": "Sobôtka. Ortofoto HRES ukazuje súvislý sklon na západe, bočný štít, tri susedné južné polia a päť svetlých plôch. Na ôsmich hranách vychádza rozdiel 0,1 až 2,2 obrazového bodu po zarovnaní. Výška a fasády ostávajú neisté.",
  "6193": "Sobôtka. Polohu priečneho hrebeňa potvrdilo po 19 profilov na novšej aj staršej ortofotomape. Na juhu je štít a na streche šesť svetlých polí. Tvar prístrešku na juhozápade ani pohľad zo zeme nepoznáme.",
  "6223": "Sobôtka. Na západe sú dve samostatné časti, zalomenia valieb a dve oddelené polia. Na jedenástich hranách je odchýlka do 1,7 obrazového bodu na HRES. Prerušovanú uhlopriečku a strešné výšky treba ešte preveriť.",
  "6241": "Sobôtka. Podľa dvanástich čiar HRES je na dome priečny hrebeň, južný vikier a dve dvojice tmavých polí oddelené svetlými pásmi. Odchýlky po zarovnaní sú 0,1 až 4,9 obrazového bodu. Severné napojenie a výšky sú odhad.",
  "6233": "Sobôtka. Podľa snímky HRES má strecha dlhý priečny hrebeň, tri južné vikiere, juhovýchodné prestrešenie a päť viditeľných plôch. Na štrnástich hranách je rozdiel 0,2 až 4,0 obrazového bodu. Výšky a fasády ostávajú neoverené.",
  "1286": "Dobšinského. Dopravné ihrisko s tromi pásmi priechodu v oblúku má približne 431 m². Na osi priľahlého stromu je 85 bodov. Výška koruny v jazdách 48 a 8 je 15,08 a 14,94 m. Úseky dráhy v tieni a okraje sú odhadnuté.",
  "3082": "Dobšinského. Druhé dopravné ihrisko má približne 372 m². Dva priechody a prerušované osi boli určené z ortofotomapy HRES. Zakryté úseky a presnú šírku pruhov treba zmerať."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "931": "L. Novomeského 1735/2–8. Podľa SRF1 a 931_3, _7, _11, _19 sú tu štyri výsuvy hĺbky približne 1,68 m. Schodiskové okná patria do ľavých pásov, pravé časti výťahov ostávajú plné. Dva nízke kryté vstupy z 931_5 a _15 sú pod spoločnou rovinou priečelia, nad druhým bol v modeli chybný piaty výsuv. Na protiľahlej strane 931_23 a _24 sú štyri vchody pod vystupujúcimi lodžiami a ďalšie štyri zapustené zvislé rady lodžií. Podesty, schody a šírky rámov sú približné. Chýbajú podrobné zábery presklenia v tieni lodžií a zakrytých častí prízemia.",
  "4296": "Narcisová, súp. č. 2676. DMR 5.0 upravuje dolný roh na Y 20,08 m. Pri východnej stene je 19 bodov SRF1 po Y 24,41 m. Vrch je po oprave terénu o 0,81 m nižší ako údaj 5 m zo ZBGIS po prepočte na základňu modelu. HRES ukazuje svetlú krytinu. Chýbajú pohľady na vjazdy a výškový profil celej strechy.",
  "4334": "Narcisová, súp. č. 2677. Pri spoločnej stene s číslom 2676 siaha 570 bodov SRF1 po Y 30,13 m. DMR 5.0 upravuje dolný roh na Y 20,15 m. Rozdiel voči výške 10 m zo ZBGIS je po prepočte 0,16 m. HRES ukazuje svetlú krytinu a stupeň medzi halami. Chýbajú pohľady na vonkajšie steny.",
  "5264": "Narcisová, súp. č. 2679. Pôvodný terén prechádzal cez strechu. DMR 5.0 ukazuje takmer rovný dvor. Z 1 526 bodov SRF1 do metra od obvodu dosahujú najvyššie Y 25,95 m. Model sleduje túto výšku, o 1 m nižšie ako prepočet 7 m zo ZBGIS. HRES ukazuje svetlú plochú strechu a tmavší výstupok. Neznáma ostáva výška nad vzdialenejšou časťou, otvory a kryté plochy pri južnej stene.",
  "5265": "Narcisová, súp. č. 2678. V prvom cykle ortofotomozaiky má tieň severného čela tvar oblúka. HRES ukazuje klenutú strechu, pozdĺžny svetlý pás a dve bočné prístavby. ZBGIS uvádza 8 m nad dolným rohom z DMR 5.0. Vzopätie klenby 3,4 m a výška prístavieb sú odhady. Pri obvode je iba jeden bod SRF1, chýbajú pohľady na steny.",
  "5387": "Priemyselný dvor na Narcisovej. DMR 5.0 opravuje priečny sklon v modeli. HRES ukazuje modrú sedlovú strechu so svetlým pásom asi 40 × 2 m. Pri stenách nie sú body SRF1 a chýba výška zo ZBGIS. Odkvap 3,8 m a vzopätie 1,15 m sú odhady. Vstupy ani členenie stien sa nedajú overiť.",
  "5782": "Drobný objekt pri južnej stene haly súp. č. 2679. ZBGIS 4D0210E0-D27B-48FE-AA66-30DB29D960A9 uvádza 3 m nad dolným rohom. DMR 5.0 ho spresňuje na Y 19,89 m. Chýbajú snímky stien a body SRF1 pri obvode.",
  "5260": "Narcisová. Dlažba kopíruje trojuholníky upraveného terénu. Na zalesnenej zadnej strane pôvodné spevnenie nemá oporu v ortofotomape. Šírky viditeľných prístupov sú odhady. Obrys a plášť budovy sa nemenili.",
  "5267": "Narcisová. Dlažba sa pri bočnej stene po zmene výšky terénu vznášala až o 69 cm. Kopíruje už terén. Šírku prístupov a stenu pri prístreškoch treba preveriť zo zeme.",
  "5273": "Narcisová. Na parkovisku a pred objektom kopíruje povrch trojuholníky terénu podľa DMR 5.0. Hranice pri severnom prístavku treba preveriť na zemi.",
  "2021": "Školská 2A a 4, Mlynská 1. Sken zachytil dve schodiská so strieškami a osem čelných okien. Na červenej streche sú dva vikiere, dvanásť strešných okien a krátka valba. V 2 144 horných bunkách je medián rozdielu 7 až 8 cm. Posun medzi jazdami dosahuje 32 až 118 cm. Zadnú a koncovú stenu čiastočne zachytávajú panorámy 1776946907.920215, 1776946909.719094 a 1778490557.317027. Chýba čelná snímka a časť dvora je zakrytá.",
  "4626": "Záhradnícka, C 2612/1. Uličný štít, valba a nižší prístavok vo dvore sú podľa GKÚ a NLC a merania SRF1. Sken zachytáva dve zapustené okná, okienko v štíte a stožiar s dvoma priečnikmi. Pri 1 306 bunkách strechy je medián rozdielu 9,5 cm, v doplnenej časti pri ulici 10,2 cm. Obrys BU 341863 je evidovaný osobitne, zhodu celej fasády treba overiť.",
  "1570": "Krajná 1309/12. Priestor pod 62,62 m² horného podlažia ostáva priechodný okolo siedmich podpier. Spodnú stranu stropu zachytilo 1 792 bodov. Na troch okrajoch strechy je medián rozdielu 7 až 12 cm. Viditeľné sú aj dve zapustené lodžie, štít a vikier. BU 2424836 na C 757/1 a 757/2 pokrýva uličné krídlo. Treba overiť zvyšok dvora a nezachytené fasády.",
  "6070": "Sobôtka, Žánovská 7. Na ortofotomape HRES vidno priečny hrebeň dlhý 9,75 m, dva severné presahy, južnú valbu s deviatimi pásmi a tri tmavé polia. Na trinástich kontrolovaných hranách je odchýlka 0,3 až 2,3 obrazového bodu. Výšky a fasády treba overiť.",
  "6245": "Sobôtka, Šafárika 12. Priečny hrebeň dlhý 10,19 m, sedlová strecha s dvoma nízkymi bočnými krytmi a dve dvojice svetlých polí. Smer sedí v 21 rezoch novšej i staršej ortofotomapy GKÚ a NLC. Chýba meranie výšok a fasád.",
  "6322": "Sobôtka, Šafárika 3. Podľa ortofotomapy HRES má strecha priečny hrebeň dlhý 6,17 m, severozápadné krídlo, priebežný západný okraj, dva bočné štíty a dve polia. Na 23 líniách je odchýlka 0,2 až 2,5 obrazového bodu. Výšky a steny nie sú overené.",
  "6436": "Sobôtka, Šafárika 8. Dva západné vikiere, pozdĺžny hrebeň, nižšia severná a priečna východná strecha a dve svetlé polia. Obe hlavné roviny vidno v dvoch cykloch ortofotomapy. Na desiatich líniách HRES je odchýlka 0,3 až 4,1 obrazového bodu. Výšky a členenie stien sú neisté.",
  "1287": "Dobšinského. Antukový ovál s polomerom 19,33 m a rovinkami dlhými 46,17 m. V strede je vyše 1 048 m² asfaltu. Sedem osí čiar vidno na oboch ortofotomapách. Približné sú rozmery bránok a košov. Vnútro športoviska v skene chýba.",
  "1294": "Pri garáži na ortofotomape GKÚ a NLC vidno korunu stromu. Sken SRF1 ukazuje výšku približne 16,67 m nad terénom. Polohy kmeňov, šírka a druh drevín sú odhady. Body nad garážou preto ostávajú na preverenie.",
  "1924": "Pri garáži na ortofotomape GKÚ a NLC vidno korunu stromu. Sken SRF1 ukazuje výšku približne 10,87 m nad terénom. Polohy kmeňov, šírka a druh drevín sú odhady. Body nad garážou preto ostávajú na preverenie.",
  "3711": "Pri garáži na ortofotomape GKÚ a NLC vidno korunu stromu. Sken SRF1 ukazuje výšku približne 15,23 m nad terénom. Polohy kmeňov, šírka a druh drevín sú odhady. Body nad garážou preto ostávajú na preverenie.",
  "3937": "Pri garáži na ortofotomape GKÚ a NLC vidno koruny stromov. Sken SRF1 ukazuje výšky približne 8,64 m a 9,11 m nad terénom. Polohy kmeňov, šírka a druh drevín sú odhady. Body nad garážou preto ostávajú na preverenie.",
  "3942": "Pri garáži na ortofotomape GKÚ a NLC vidno koruny stromov. Sken SRF1 ukazuje výšky približne 13,33 m a 12,49 m nad terénom. Polohy kmeňov, šírka a druh drevín sú odhady. Body nad garážou preto ostávajú na preverenie.",
  "4394": "Pri garáži na ortofotomape GKÚ a NLC vidno korunu stromu. Sken SRF1 ukazuje výšku približne 8,08 m nad terénom. Polohy kmeňov, šírka a druh drevín sú odhady. Body nad garážou preto ostávajú na preverenie."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "945": "Sedliacka 123/14–16. V SRF1 je šesť obytných radov s rozstupom 2,8 m nad suterénom. Model mal sedem. Dve červené schodiskové časti vystupujú asi 1,69 m, pôvodný pôdorys ich na všetkých podlažiach vysúval až o 5,4 m. Doplnených deväť schodiskových okien v ľavých pásoch, pravé časti výťahov sú plné. Dva nízke kryté vstupy sú oproti nim, pod červenými pásmi na druhej strane. Záber 945_6 zachytáva spodok štítu. Členenie dverí, výška prahov, časti prízemia a dolné schodiská za stromami nie sú dostatočne viditeľné.",
  "929": "L. Svobodu 1741. Na severnej strane zostali štyri kryté vstupy. Snímky 929_19 a _31 ukazujú okná suterénu, _21 a _49 schodiskové pásy a sokel. Zo štyroch chybných miest odstránené automaticky doplnené dvere, schody aj chodníčky. SRF1 tam po odrátaní rohov nepotvrdzuje vystupujúce striešky. Podrobnosť dverí za zeleňou na _45 a celá zadná strana ostávajú na kontrolu.",
  "930": "L. Svobodu 1751. Štyri doložené severné vstupy zachované. Odstránené štyri navyše dopočítané portály aj so schodmi a prístupmi. Na 930_2 a _10 sú v tých miestach nízke okná v červenom sokli. SRF1 na _20 a _26 potvrdzuje rovinu stien bez ďalšej vysunutej striešky. Pretože pre _20 a _26 nemáme detailné snímky pri zemi a zadný pohľad nie je úplný, výsledok je čiastočný.",
  "5260": "Severná hala na parcele C 3177/12, k. ú. Rimavská Sobota. DMR 5.0 ukazuje pri rohoch Y 20,45 – 21,09 m. Pôvodný terén vystupoval až na Y 26,46 m. V pôdoryse a do 0,85 m od obvodu leží iba 20 bodov SRF1 s maximom Y 26,17 m. Druhý cyklus ortofotomozaiky a HRES ukazujú dve svetlé polia so samostatnými hrebeňmi, striebornú časť vzadu a bočnú prístavbu. Vzopätia, celková výška a výška prístavieb zostávajú odhadom. Chýba pohľad na vstupy a meranie hrebeňov.",
  "2104": "Mlynská 3370. Spolu s č. 2107 má spoločnú pultovú strechu hlbokú približne 7 m. Na 598 bodoch strechy je medián odchýlky podľa časti 3,9 až 4,9 cm. Zábery 1776946907.920215 a 1776946909.719094 ukazujú aj malé okná a zapustené vstupy. Dvor a východ sú zakryté.",
  "2107": "Druhá časť pri Mlynskej 3370. Zachované dva samostatné záznamy, strecha prechádza cez hranicu. Záber 1776946896.527303 ukazuje prekrytie. Polohu západnej steny a zapustených vstupov oboch častí podporuje 418 a 159 bodov SRF1. Zadná časť je neúplná.",
  "2669": "Nová 908/10, C 1180/139. Na ulici chýbalo 54,33 m², teraz má dom aj v kolíziách 167,41 m². Pribudli tri bočné otvory, dva komíny a tmavá plocha na sklone. Medián odchýlky strechy v 1 694 bunkách je 7,2 cm, v doplnenej časti 8,7 cm. Úradný obrys ostal samostatne.",
  "2753": "Kúpeľná 5478. Hra zohľadňuje dĺžku 10,45 m po tretí otvor, kým evidovaný obrys meria 7,07 m. Zábery 1776946778.700640, 1776946816.377189 a 1776946814.678247 a 868 bodov strechy, 358 bodov prístrešku a 408 bodov pri múre a bráne dokladajú tvar. Zadný štít a vnútorná strana múru nie sú viditeľné.",
  "3160": "Mlynská 6020/1C. Dve okná pod otvoreným štítom v hĺbke 2,21 m, desať strešných okien, odkvap 9,74 m a hrebeň 12,88 m. Podklady 3160_3, 1776946907.920215, 1776946909.719094, HRES a 2 175 bodov vnútorných sklonov. Pravá nika, zadné prízemie a východný štít sú neisté.",
  "4227": "Cukrovarská 5555/1F. Na snímkach 4227_0 a 4227_2 sú nad bránami farebné pásy, pri bráne sú tabule a nad dverami tmavé výplne. Text nie je spoľahlivo čitateľný. Na druhom zábere je brána zatvorená. Voľný prejazd nie je potvrdený.",
  "4235": "Umyváreň Christ. Na 4235_0 je medzi dvoma väčšími výkladmi presklený vstup s dvoma úzkymi bočnými tabuľami a tromi hornými poliami. Kovanie a priechod autom cez budovu sa zo záberu nedajú potvrdiť.",
  "5267": "Priľahlá spevnená plocha pri severnej hale sa výškovo prispôsobila terénu DMR 5.0. Úprava sa netýka členenia fasády.",
  "5273": "Pri severnej hale bol opravený priebeh terénu podľa DMR 5.0. Zmena pri tomto objekte sa týka napojenia na terén.",
  "6242": "Žánovská 27. Evidovaný obrys BU meria 245,49 m². V troch cykloch ortofotomáp je na juhovýchode viditeľný vjazd. V hre je uvoľnených 20,21 m², zostáva 225,28 m². Overená jazda oboma smermi. Najbližšia dostupná poloha kamery je vzdialená 423,1 m. Chýba čelný pohľad a presné výšky.",
  "6260": "Žánovská 9. Dve sedlové časti s odlišnou hĺbkou, dva protiľahlé vikiere, šesť polí a tri pásy na južnom prekrytí. Porovnaných 28 rezov v každej z dvoch ortofotomáp a 11 hrán HRES. Výšky a fasády nie sú doložené.",
  "6358": "Žánovská 4. Pozdĺžny hrebeň s priečnym západným krídlom, dve tmavé polia pod svetlým pásom, štyri svetlé miesta a pás na východe. Osem hrán v HRES s odchýlkou do 2,8 obrazového bodu. Výšky ani otvory na fasáde nie sú potvrdené.",
  "6444": "Sobôtka č. 10. Štyri krídla so spoločným vrcholom, prechod od červeného prekrytia k svetlému a severozápadný prístrešok. Pre posun medzi snímkami o 25 obrazových bodov sa podklady zarovnali oddelene. V oboch obdobiach sa zhoduje 52 rezov. Výšky a členenie stien sú neisté.",
  "3082": "Pri škole na Dobšinského bol podľa HRES opravený vjazd na parkovisko. Zachovaný nájazd a preverená prejazdnosť všetkými piatimi typmi vozidiel v krokoch po 10 cm.",
  "3114": "Na autobusovej stanici vedie obslužná trasa otvoreným priestorom medzi nástupišťom a autobusom podľa HRES. Priechodnosť sa preverila v krokoch po 10 cm.",
  "3106": "Na 3106_2 nemožno overiť voľný prejazd cez garáž č. 5184. Pôvodná kolízia ostáva.",
  "610": "Úprava športovísk v okolí podľa GKÚ HRES. Na siedmich plochách sa porovnalo 54 osí značenia a na troch plotoch 19 144 bodov zo skenov 24, 26 a 47. Výšky konštrukcií a časti čiar v tieni ostávajú odhadom.",
  "1722": "Úprava športovísk v okolí podľa GKÚ HRES. Na siedmich plochách sa porovnalo 54 osí značenia a na troch plotoch 19 144 bodov zo skenov 24, 26 a 47. Výšky konštrukcií a časti čiar v tieni ostávajú odhadom.",
  "909": "Úprava športovísk v okolí podľa GKÚ HRES. Na siedmich plochách sa porovnalo 54 osí značenia a na troch plotoch 19 144 bodov zo skenov 24, 26 a 47. Výšky konštrukcií a časti čiar v tieni ostávajú odhadom.",
  "2827": "Úprava športovísk v okolí podľa GKÚ HRES. Na siedmich plochách sa porovnalo 54 osí značenia a na troch plotoch 19 144 bodov zo skenov 24, 26 a 47. Výšky konštrukcií a časti čiar v tieni ostávajú odhadom.",
  "3111": "Úprava športovísk v okolí podľa GKÚ HRES. Na siedmich plochách sa porovnalo 54 osí značenia a na troch plotoch 19 144 bodov zo skenov 24, 26 a 47. Výšky konštrukcií a časti čiar v tieni ostávajú odhadom.",
  "2528": "Úprava športovísk v okolí podľa GKÚ HRES. Na siedmich plochách sa porovnalo 54 osí značenia a na troch plotoch 19 144 bodov zo skenov 24, 26 a 47. Výšky konštrukcií a časti čiar v tieni ostávajú odhadom.",
  "4801": "Úprava športovísk v okolí podľa GKÚ HRES. Na siedmich plochách sa porovnalo 54 osí značenia a na troch plotoch 19 144 bodov zo skenov 24, 26 a 47. Výšky konštrukcií a časti čiar v tieni ostávajú odhadom."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "929": "L. Svobodu 1741. Sedem predsadených schodísk s výťahmi. Zúžený pás schodiskového skla vľavo podľa 929_21, _29, _33, _41, _49, _53 a SRF1, plná pravá strana. Merané predsadenie 1,68 až 1,80 m. Výstupok 6,18 m na prvom nároží zahŕňal schody a podestu. Záber 929_17 a sken dokladajú ďalší zvýšený vstup, podestu približne 1,69 m nad prístupom, ramená zábradlia a striešku vo výške 4,4 m. Desať rovnomerných výšok schodu je prispôsobenie nameranému prevýšeniu, jednotlivé hrany sken nerozlišuje. Prístrešky na _25, _37, _45 končia nad dverami. Päť severných vstupov vrátane nízkeho na _55, bez štyroch falošných portálov. Chýba detail zakrytého otvoru _45 a úplný pohľad na zadnú stranu.",
  "930": "L. Svobodu 1751. Zmeraný severojužný rez namiesto rozširujúceho sa pôdorysu. V hre sú múry vzdialené 11,57 m, vzájomný krok osí je 3,61 m. Na severe osem schodísk s preskleným ľavým pásom, plným výťahom napravo a ôsmimi strojovňami v osi. Vyčnievajú približne 1,76 m. Na 930_73 je iba strieška. Severné vchody na 930_6, _14, _22 a _73 bez interpolovaných prekrývaní. Na opačnej strane 36 osí v každom z ôsmich podlaží, z toho osem predsadených a šesť zapustených stĺpcov červených lodžií podľa SRF1. Vstupy pod zadnými lodžiami sa nedajú bezpečne určiť, pri zemi sú rozdiely výšky bodov približne 1,37 m. Potrebné sú fotografie zo zadnej strany.",
  "2483": "Družstevná 842/20–24. Počet adries sa predtým opakoval v oboch krídlach. Odobraté tri duplicitné portály so schodmi a chodníkmi. Na 2483_15 sú pri sokli štyri osi okien, na fotografii 2483_5 je pás zelenej omietky. V troch osiach SRF1 103, 173 a 134 bodov steny bez vysunutých striešok. Ostávajú 2 + 1 vchody. Potrebné sú detailné zábery prahov.",
  "2484": "Družstevná 846/40–44. Dva vchody v nižšom a jeden vo vyššom krídle. Na skenoch 2484_10 a 2484_0 boli tri duplicitné prístrešky a schody cez sokel a okná. SRF1 v týchto osiach 86, 77 a 84 bodov steny bez predsadených striešok. Na potvrdenie presného výškového členenia chýbajú zábery prahov.",
  "2486": "Družstevná 843/26–30. Zachované 2 + 1 vchody. Na fotografii 2486_5 pri sokli štyri osi okien, na 2486_14 podľa SRF1 vľavo plná stena a vpravo štyri rady okien. V troch miestach duplicitných vchodov 74, 153 a 153 bodov steny, bez striešok. Chýbajú detailné fotografie samotných schodov a prahov.",
  "2487": "Družstevná 840/10–14. Ponechané 2 + 1 vchody. Na fotografii 2487_0 sú pri sokli štyri osi okien. Na 2487_10 sú podľa SRF1 naľavo plná stena a vpravo okná nad tmavým soklom. V troch polohách odstránených portálov 127, 167 a 176 bodov steny bez striešok. Presná výška prahov zostáva otvorená.",
  "5267": "Súpisné číslo 2674. Pôvodný model prekryl súbor striech jedinou plochou vo výške Y 27,04 m. V pôdoryse je 2 976 bodov SRF1. Na oboch čelách modrej haly dosahujú body Y 28,37 m, na zadnom nižšom krídle Y 22,43 m. Východný hrebeň Y 23,97 m nadväzuje na susednú prístavbu. Druhý cyklus ortofotomozaiky a HRES ukazujú aj dve tmavé pozdĺžne plochy. HRES dopĺňa polia panelov. Chýbajú pohľady na vstupy a meranie krátkych spojovacích striech.",
  "6578": "Východná hala na parcelách C 3177/33, 3177/44 a 3177/42. ZBGIS Building.2623216 má výmeru pôdorysu 973,01 m², bez úradnej výšky a účelu. Po zarovnaní spoločnej steny s č. 2674 je samostatná plocha 950,99 m². V pôdoryse je 8 651 bodov SRF1. Na čele sa výšky dvíhajú od Y 21,77 m k hrebeňu približne Y 23,97 m a klesajú k Y 22,21 m. Polia panelov vrátane skráteného kraja vychádzajú zo snímky HRES. Výška montáže je odhadnutá. Chýbajú zábery vstupov a bočných stien.",
  "5273": "Súpisné číslo 3730, pôvodná parcela C 3177/19 pri Tormáši. ZBGIS uvádza 5 m pre dlhú halu. Druhý cyklus ortofotomozaiky aj HRES ukazujú aj vyššie severné krídlo so zrezaným rohom. V rozšírenom pôdoryse 607,83 m² je 2 104 bodov SRF1. Na východnom štíte dosahujú body Y 25,51 m. Od spoločnej hrany Y 27,49 m klesá strecha prístavby k Y 26,17 m. Otvorené prestrešenia na východe a severe vychádzajú zo skenu a HRES. Obrys zo staršieho modelu ostáva samostatne. Chýba meranie západného ukončenia prístavby, vchodov a detailov kotvenia.",
  "5459": "Súpisné číslo 2681. SRF1 na východnom okraji svetlej steny podporuje úroveň okolo Y 26,39 m. Vyššie body ležia pri severnom okraji, kde strechu v oboch ortofotomozaikách zakrýva koruna stromu. Z bodov nad Y 27 m nemožno spoľahlivo určiť, či ide o vybavenie strechy alebo vegetáciu. Potrebný je detailný pohľad zo severu.",
  "1": "Okružná 1884/118. Pri šiestich bránach je dlhá plná stena, dvojkrídlové dvere s nadsvetlíkom a dve horné okenné polia pod presahom. Jazda 9 má 1 853 a 428 bodov rovín, 96 bodov dverí v hĺbke 32,7 cm, 13 a 8 bodov horných polí v hĺbke 23,3 a 22,4 cm. Členenie rámov je odhad.",
  "1507": "E. Putru 1290/11. BU 1064717 na parcelách C 685/1 a 685/2. Po doplnení krídla s osembokou vežičkou majú múry pôdorys 159,83 m², strecha 172,67 m². Šesť okien podľa snímok 1507_4 a 1507_6 a meraní. V 1 592 bunkách strechy je medián odchýlky 7,3 cm. V 768 doplnených bunkách je to 6,8 cm. Spoj pri zadnej hranici je horšie viditeľný.",
  "2724": "Mládeže 944/30. V pôdoryse múrov chýbalo 55,83 m², spolu majú 141,69 m². Tri sedlové časti podľa 2 049 buniek skenu s mediánom odchýlky 7,7 cm. Pohľady 1776945976.799774 a 1776945982.696100 ukazujú aj lodžiu a tri nízke bočné okienka. Dve sa predtým zobrazovali na susednej stavbe. Záhrada je viditeľná iba čiastočne.",
  "2732": "Hospodárska stavba pri Mládeže 30, súp. č. 5307. Pultová strecha, okná, brána a komín podľa dvorového záberu 1776945976.799774 a SRF1. Na 609 bunkách strechy je medián odchýlky 4,8 cm. Detail za oplotením je zakrytý.",
  "6576": "Dvojgaráž pri Mládeže 30. Dve svetlé sekcionálne brány, dve malé zadné okná a satelit podľa 1776945982.696100 a 1776945976.799774. V 768 bunkách strechy je medián odchýlky 4,7 cm. ZBGIS pri tomto objekte neuvádza výšku ani účel.",
  "6577": "Zadná stavba na C 1192/10. Priebeh čela je v skene súvislý, strecha pod korunou má len 40 buniek, medián odchýlky 6,3 cm. Zakryté steny nemajú dostatočný fotografický podklad.",
  "2758": "Kúpeľná 1002/1. Zábery 1776946814.378433 a 1776946816.377189 ukazujú dvorovú lodžiu hlbokú 1,05 m a vstup pod otvorenou strieškou. Hrebeň podľa 1 722 bodov strechy je 8,44 m. Komín s hlavicou siaha do 9,48 m. Ďalších 319 bodov lodžie, 114 striešky a 60 komína. Spodok vstupu a dolného okna zakrýva brána.",
  "6314": "M. R. Štefánika 4452/23. Dva hlavné hrebene, šesť bočných štítov, dvojica tmavých polí oddelených svetlými pruhmi a západné prekrytie. Porovnaných 16 úsekov HRES do 3,2 obrazového bodu, druhý cyklus potvrdzuje sklony a polohu prekrytia. Presné výšky a steny nie sú overené.",
  "6086": "Žánovská 5029/26. Tri ortofotomozaiky ukazujú kruhový stred s priemerom približne 4,4 m a štyri krídla. Poloha 21 úsekov je do 2,35 obrazového bodu od zistených hrán, kruh sa porovnal v 36 smeroch. Výšky a steny nepoznáme presne.",
  "6285": "Žánovská 4838/25, C 4334/3. Tri cykly ortofotomozaiky ukazujú terasu. V hre je uvoľnených 18,64 m², pôvodných 22 vrcholov BU zostalo osobitne. Na HRES je modrý kruh s priemerom 2,92 m. Na severe je obrys pre presah BU dlhší asi o 0,9 m. Najbližšia dostupná poloha kamery je 490,3 m od domu. Chýbajú pohľady z ulice.",
  "6413": "M. R. Štefánika 4997/28. Dva posunuté priečne hrebene a tmavá štvorcová plocha so štyrmi menšími prvkami podľa HRES a druhého cyklu ortofotomozaiky. Deväť úsekov do 3,42 obrazového bodu. Účel plochy, presné výšky a vzhľad stien sú neisté.",
  "2757": "Vedenie nad Kúpeľnou pokračuje k stĺpu pri súp. č. 5478. Zábery 1776946819.675136 a 1776946786.495788 ukazujú stĺp a šesť vodičov na úseku 31,49 m. Z 301 vzoriek na každý vodič je 296 až 299 do 19 cm od skenu. Najmenšia vzdialenosť od strechy v modeli je vyše 76 cm.",
  "909": "Na športovisku pri Clementisa potvrdil HRES antukový povrch v 512 z 512 vzoriek stredu oválu. Rozmer a výška bránok sú prispôsobené viditeľnej šírke, výšky nie sú zmerané.",
  "911": "Zaoblený mantinel pri Clementisa má podľa HRES 23,08 × 14,36 m, medián odchýlky od 964 profilov je 7,5 cm. V dvoch obdobiach vidno 19 osí škár. Výška, hrúbka a otvor na strane chodníka sú odhady.",
  "2827": "Ovál pri Hostinského má v 477 z 512 vzoriek HRES teplejší odtieň antuky. Staršia snímka ukazuje zarastenú dráhu. Zakryté časti a výšky bránok sú odhadom."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "5783": "Tomášová, parcela C 833/70. Všetky tri spojené krídla. Na hranách 7, 9 a 11 zlúčeného pôdorysu sú po dve zadné červené vstupné niky na štvrtinách dĺžky. Pôvodné portály boli o približne 1,26 m mimo osí. Opravené obidve bočnice každej niky až po striešku, dosah približne 1,23 m. SRF1 v každej nike 26 až 38 červených bodov vysunutých bočníc, 14 až 25 nad hlavou a tmavšia plocha vľavo. Odobratých šesť kolidujúcich pivničných okien. Na opačnej strane ostáva šesť vysokých schodísk. Chýbajú detailné fotografie zadných dverí a zameranie prahov, záznamy povrchu sa výškovo rozchádzajú.",
  "602": "Športová 1539/2–8. Merané z bodov SRF1, bez fotografie. Na uličnej fasáde 19 osí s krokom 3,60 m, osem obytných radov s krokom 2,85 m a šesť doložených pivničných okien. Na dvoch najlepšie zameraných osiach spadá do okenných polí 655 zo 685 bodov ostení pri tolerancii 12 cm, pred opravou 171. Atika 25,72 m, prvá strojovňa do 28,14 m nad základňou, 188 horných bodov a údaj GKÚ 28,0 m. Osi štyroch vstupov zhodné s výstupkami na opačnej strane, bez druhého vymysleného radu na výťahoch. Na prvom schodisku dve stopy s rozdielom absolútnej výšky asi 0,5 m ukazujú podobný sklon a prevýšenie približne 1,38 m. Ostatné tri schodiská a zakryté časti rastra sú odhadom podľa prvého. Chýbajú priame zábery ďalších troch vstupov, odvrátených stien, pohľad na celú strechu a presné zameranie prahov.",
  "3951": "C 2399/20, k. ú. Rimavská Sobota. V prvom a druhom cykle ortofotomozaiky a na HRES leží v severnom páse dvora premenlivá zásoba materiálu. Samostatnú strechu garáže v pôdoryse 25,91 m² nevidno. BU v tomto mieste nemá samostatnú budovu. V auditnom výreze SRF1 nie sú body nad terénom. Chýba bližší pohľad na severný pás dvora.",
  "3960": "C 4151/50, k. ú. Rimavská Sobota. HRES a oba staršie cykly ortofotomozaiky ukazujú spevnený dvor s meniacou sa polohou techniky. BU na tomto mieste nemá samostatnú budovu. V pôdoryse 61,62 m² má SRF1 175 auditných bodov v oddelených skupinách. Steny ani strechu domu z nich nemožno spoľahlivo odvodiť. Výškový nález zostáva otvorený, potrebný je pohľad cez dvor.",
  "3940": "C 2399/19. ZBGIS Building.1939536 vymedzuje plochu 66,70 m² bez úradnej výšky. V troch cykloch ortofotomozaiky vidno dlhšiu svetlomodrú strechu. SRF1 ukazuje stenu pri vnútorných vrcholoch, preto je východný koniec pod strechou otvorený. Hrebeň Y 5,27 m je odhad zo skenu. Na západe sa prekrýva druhá stopa merania a koruna stromu. Chýba čelný pohľad a meranie presahu.",
  "3958": "C 4151/49. Nižšie svetlomodré krídlo tvorí súvislú sedlovú strechu so susedným objektom na C 4151/29. Hrebeň Y 4,39 m vychádza z východného štítu a zmeny výšky na spoločnej stene. SRF1 má aj druhý štít posunutý zhruba o 6,9 m a 1,54 m nahor. Na snímkach HRES a v oboch starších cykloch v tomto mieste zlom nie je. Chýba pohľad na okná a brány.",
  "3975": "C 4151/29. Východný štít v skene pokračuje až do hĺbky približne 5,1 m. Obrys Building.1744332 a tri cykly snímok potvrdzujú spoločnú svetlomodrú strechu s vedľajším krídlom. Skenovaný štít dosahuje Y 4,39 m. Pôvodný terén bol v tomto kúte až o 2,8 m vyšší ako DMR 5.0. Chýbajú uličné pohľady.",
  "3991": "C 2831/13, hlavná časť Building.1744332. Údaje BU uvádzajú 5 m pre celý objekt vrátane nižších častí. V skene je na čele meraný hrebeň Y 6,15 m a na streche komín Y 7,25 m. Z 369 bodov čela má 326 ďalšiu stopu po posune 6,73 m a 1,54 m nahor. Prvé meranie sedí s polohou štítu a komína na troch snímkach. Vyšší priečny hrebeň Y 7,05 m ostáva odhadom zo šírky a sklonu. Potrebný je nový nezávislý sken a pohľady do dvora.",
  "2147": "Mlynská 1022/9. Okná v bočnom výklenku, steny bez okien na jeho ramenách. Lodžia s tromi tabuľami a štyrmi výplňami zábradlia podľa výrezov 2147_5 a 2147_6 a piatich panorám 1776946945 až 1776946956. V skene je 81 bodov zasklenia s mediánom hĺbky 1,13 m a 166 bodov zábradlia v hĺbke 15 cm. Spodnú časť zakrýva plot a garáž.",
  "2770": "Dukelských hrdinov 946/3. Terasa so zábradlím, dva prístrešky a brána podľa štyroch panorám 1776945923 až 1776945928. Prístrešky spolu 857 bodov s mediánom odchýlky 5,4 a 7 cm, zábradlie 89 bodov, brána s plotom 307 bodov. V 400 bunkách strechy klesla odchýlka z 35,0 na 30,9 cm. Neisté je zadné napojenie strechy aj spodky stĺpov pod živým plotom.",
  "4502": "I. Hatvaniho 4126/15. Terasa je o 22 cm vyššie ako priľahlý chodník podľa 2 261 a 993 bodov z jazdy 36. Štyri stoly, štyri kvetináče, bočné vetranie. Na zadnej stene je 608 bodov pri piatich klimatizačných skriniach. Dva svetlé slnečníky vidno iba na leteckej snímke HRES. Ich výška, počet stoličiek, zeleň a mriežky sú približné. Text nad dverami je nečitateľný a zadnú reklamu sken nepotvrdil.",
  "4964": "Tolstého 516/6. BU 2048843 na C 427. Sedlová strecha 207,62 m², plocha pri zemi 131,71 m² a stojka. Osem stupňov po 16 cm a voľný priestor pod balkónom. Tri strešné okná, dva svetlé pásy, anténa a satelit podľa 4964_4, panorám, ortofotomozaiky a skenu. V 1 766 bunkách strechy je medián 9,7 cm, do 30 cm je 86,5 % vrátane prvkov na streche. Výhľad do dvora je obmedzený.",
  "4977": "Tolstého 522/18. Plocha pôdorysu múrov sa zväčšila zo 123,11 na 209,90 m², strecha má 240,20 m². Lodžia v hĺbke 1,04 m, garážová brána, dva komíny, stožiar a deväť presklených polí vrátane štyroch z výrezu 4977_1. Medián odchýlky v 2 629 bunkách strechy je 8,8 cm. BU je priradená k C 440, na C 439 siaha 25,48 m² úradného obrysu a 37,31 m² modelu. Túto väzbu treba preveriť v katastri.",
  "6068": "P. J. Šafárika 4797/1. Samostatné severné zastrešenie a šikmé pásy s vejárovitými lomami na východe. Porovnanie 24 úsekov do 4,9 obrazového bodu na HRES a deviatich do 5,1 bodu v staršom cykle. Vidno desať polí s rôznymi odtieňmi. Výška a fasády sú bez priameho potvrdenia.",
  "6169": "M. R. Štefánika 5727/56. Hlavný krov so štyrmi diagonálami doložený 26 úsekmi v troch ortofotomozaikách. Najväčšia odchýlka po zarovnaní je 3,6 obrazového bodu. Severný a južný výbežok, výšky a steny nie sú dostatočne doložené.",
  "6171": "P. J. Šafárika 4681/7. Samostatné hrebene troch krídel a 11 polí vrátane dvoch trojíc. Porovnanie 17 úsekov HRES do 3,56 obrazového bodu a siedmich v staršom cykle do 4,9 bodu. Steny aj výšky čakajú na potvrdenie.",
  "6348": "M. R. Štefánika 137/9. Upravené hrebene, štyri polia a dve modrosivé prekrytia nad voľnou plochou. Poloha 23 úsekov do 4,2 obrazového bodu po zarovnaní s ortofotomozaikou. Zachovaný vstup na pôvodnej osi. Presné výšky a fasády nie sú doložené.",
  "6576": "Pri Mládeže 30 je v priamom porovnaní dostupná čelná snímka 6576_0 z panorámy 1776945982.696100. Na oboch bránach vidno členenie svetlých panelov, svetlá nad nimi a tmavší sokel. Zakryté bočné steny ostávajú bez porovnania.",
  "3943": "Po osadení terénu pri dielňach podľa DMR 5.0 sa zmenilo napojenie modelu na zem. Dotknuté vrcholy sú nižšie až o 65,2 cm. Poloha v pôdoryse sa nezmenila. Úprava terénu nepotvrdzuje vzhľad fasády.",
  "3995": "Po osadení terénu pri dielňach podľa DMR 5.0 sa zmenilo napojenie modelu na zem. Dotknuté vrcholy sú nižšie až o 6 cm. Poloha v pôdoryse sa nezmenila. Úprava terénu nepotvrdzuje vzhľad fasády.",
  "4166": "Po osadení terénu pri dielňach podľa DMR 5.0 sa zmenilo napojenie modelu na zem. Dotknuté vrcholy sú vyššie až o 4,2 cm. Poloha v pôdoryse sa nezmenila. Úprava terénu nepotvrdzuje vzhľad fasády.",
  "2104": "Doplnené porovnanie častí dvoch stien z panorám 1776946896.527303 a 1776946907.920215. Vidno zadné okno a západné dvere so strieškou. Zadná stena je 3,27 m za pôvodnou hranou. Spodok zakrýva múrik.",
  "2107": "Doplnené porovnanie zadnej brány z panorámy 1776946896.527303. Rovinu brány treba hľadať 3,4 m za pôvodnou hranou. Ľavý roh zakrýva susedný objekt a značka, východná stena nie je viditeľná."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
for(const [id,note] of Object.entries({
  "933": "L. Novomeského 1752/1–11. Na spoločnej súradnicovej osi SRF1 sa dvorová stena nachádza 16,22 m od začiatku rámca a dve vystúpené lodžie 17,45 m. Na napojení so Svobodu 1751 sú štyri ďalšie rady po osem okien a tri suterénne okná. Popri šiestich schodiskách z ulice je vo dvore šesť nízkych vstupov. Na osiach 18,27, 32,72, 47,16, 65,21, 79,66 a 94,10 m má každý v jednom prejazde minimálne 24 bodov v ústupe dverí, 10 na podeste a 20 v páse striešky. Prvý má vlastnú striešku, ostatných päť leží pod lodžiami. Presný detail rámov, prahov a čiastočne krytých pohľadov na dvor chýba. Dva prejazdy východnej časti majú rozdielne výškové nuly. Fotografie 933_15, 21, 28, 34 a 54 dokladajú predné polia a štít, kontrola celého objektu zostáva čiastočná.",
  "607": "Jánošíkova 1524/20–24, SRF1. Na stene 607_1 meranie rozlišuje šesť vystúpených pásov so skladbou 1 + 2 + 2 + 1. Pri rozstupe 2,8 m má každý z 30 balkónov aspoň šesť bodov na prednom páse. Výška bola porovnaná s 324 bodmi vozovky z toho istého prejazdu, ktorého miestny posun je +4,97 m. Trom vstupom zodpovedajú striešky šírky približne 4,3 m. Na stene 607_3 pribudol meraný výstup na podestu v osi 8,93 m. Od vozovky po horný stupeň je rozdiel 1,32 m, osem stupňov je odhad. Ďalšie dva zadné vstupy sú doložené iba bočnými profilmi. Ich prevýšenie, horné okná zadnej fasády a detaily povrchov treba overiť fotografiami.",
  "5151": "C 470/18, nízky samostatný objekt pri parkovisku. Všetky tri snímkovania ukazujú svetlú plochú strechu. Výška 3 m je zo ZBGIS Building.342401 od najnižšieho rohu podľa DMR 5.0. Záznam SRF1 neobsahuje stenu ani doklad brány. Chýba pohľad na boky a vstup.",
  "5152": "Košická cesta, súp. č. 2822, C 470/14. BU Building.2423096 zahŕňa aj prístrešok čerpacej stanice a uvádza 6 m. V skene končí bočná stena pri Y 29,20 m a čelo pod oblúkom pri Y 29,68 m. Dve nadstavby majú Y 30,32 a 30,00 m. Použité sú len merané objemy a farebné pásy. Chýba čitateľná uličná snímka vstupu a výkladov.",
  "5359": "C 470/29, malý prístrešok na okraji spevnenej plochy pri Košickej ceste. DMR 5.0 ukazuje terén Y 24,06 až 24,19 m. V pôdoryse je 128 bodov SRF1 iba na časti okraja a v strede do Y 26,48 m. Neurčujú spoľahlivo výšku zastrešenia. Pôvodný odhad 4,30 m treba nezávisle zmerať. Chýba pohľad zboku.",
  "5433": "Košická cesta, C 470/9 a 470/13. DMR 5.0 ukazuje pod prístreškom terén Y 24,57 až 24,82 m. Pôvodná sieť bola na dolnom okraji takmer o 4 m nižšie. V SRF1 je 668 bodov na čele strechy do Y 30,80 m a 212 v profile oblúka do Y 31,60 m. Zachované sú riadky podpier a voľný prejazd. Chýbajú podrobné zábery technológie a označenia.",
  "5755": "C 470/3 pri čerpacej stanici na Košickej ceste. ZBGIS uvádza výšku 3 m, v SRF1 nie sú body v pôdoryse. Na snímkach HRES a v prvom aj druhom cykle leží v tomto mieste trávnatý pás pri oplotení. Záznam ostáva otvorený, potrebná je aktuálna snímka z okraja parkoviska.",
  "2847": "Hala pri Rimave, súp. č. 2834. Dve kamery 1776945817.598955 a 1776945819.897523, sken aj tri cykly leteckého snímkovania vyvracajú starší predpoklad, že na tomto mieste nič nestojí. Hlavná strecha má štyri výduchy. Vyššia časť má samostatný plášť, 343 bodov s mediánom odchýlky 5,7 cm. Samostatný tehlový komín siaha do 34,26 m nad základňou. Na 983 bodoch je medián odchýlky polomeru 5,5 cm. ZBGIS uvádza 15 m, výška samotnej budovy je v modeli 14,45 m. Vedľajšie steny, okná za stromami a tvar zadnej časti nie sú potvrdené.",
  "3123": "Hala so zeleným komínom, súp. č. 5100. Na mieste predtým chybne odstránenej budovy sú v troch ortofotomozaikách oddelené strechy, zelený zásobník a nižšie krídlo. Zásobník zachytáva aj sedem bodov vo výške nad Y 8 m. Dva pohľady 1776945817.598955 a 1776945819.897523 potvrdzujú farby, výškový zlom a bránu. Tri roviny majú 118, 140 a 682 bodov s mediánmi odchýlky 6,2, 5,1 a 6,4 cm. Výška úzkeho komína je odhad z kamier a leteckého podkladu. Chýbajú pohľady od rieky.",
  "2485": "Družstevná 833/5. Osi na čelnej stene od 2,03 m s rozstupom 3,10 m. Bočné dva rady po päť otvorov v rozstupe 6 m, výklenky 23 cm podľa jázd 44, 46 a 47. Smerom k Rožňavskej má krytá spojka presklený vstup (1 806 bodov) a tri strešné skrine (797 bodov). Za stĺpom je v modeli 171 voľných polôh pre polomer 1,1 m a výška cez 3,6 m. Odhadom je posledných 1,4 m strechy, členenie rámov a odtiene.",
  "3322": "Rožňavská 722/27. Vpredu 18 m prístrešok na troch stĺpoch a zvýšená podesta (346 bodov oproti 162 na chodníku). Zadná plošina má šesť polí v hĺbke 2,61 m na piatich stĺpoch (354 a 97 bodov). Nižšie krídlo je vysoké 4,59 m. Členenie presklenia za stromami, počet stupňov a rámy sú približné. Spojka k č. 833 je vedená na susednej budove.",
  "2629": "Školská 878/10 a 12. Podľa šiestich panorám 1776946571 až 1776946584 má budova dva zapustené vstupy, striešky, schránky, lavičku, klimatizáciu, zelený stred a desať pivničných okien. Na dverách je 88 bodov, ústup 34 a 30 cm, na strieškach 56 bodov. Nápis JOBAL-STAV a tri čitateľné služby podľa snímok a 433 červených a 58 modrých bodov. Ďalšie riadky a kontakty zakrýva susedná strecha. Výšky vozovky z dvoch prejazdov sa líšia o 63 cm.",
  "829": "Tomašovská 1220/6. BU 342905 na C 2374/3. Krytina 173,61 m², telo 134,44 m², deväť stupňov, dva otvorené prístrešky a štyri zachované okná z výrezu 829_6. Na rovnakých 961 bunkách klesol medián odchýlky strechy z 22,9 na 13,5 cm. Na 495 doplnených bunkách je 21,1 cm. V skene sú dve vrstvy vzdialené zvisle približne 35 cm.",
  "4066": "Pivovarská 173/14. BU 1063642 odkazuje na C 2716/2, zameraná stena presahuje na dvor C 2716/3 o 11,05 m². Hrebeň 7,57 m, nadstavec 9,69 m, podľa BU 6 m. Na 855 porovnateľných bunkách strechy klesol medián odchýlky z 39,1 na 7,9 cm. V 458 ďalších bunkách sú dve výškové vrstvy a medián je až 104,6 cm. Prístrešok s plochou 31,50 m² na štyroch stĺpoch má pri 1 277 bodoch medián 6,1 cm. Na spresnenie treba snímky z bočnej strany.",
  "6276": "Žánovská 5183/2A. Dve koncové valby, priečne sedlo, šikmé pásy a šesť svetlých polí. Porovnanie 20 úsekov HRES a 14 v staršom cykle s odchýlkou do 3,75 obrazového bodu. Bočné steny ani výšky nie sú overené.",
  "6463": "Žánovská 4533/16. Priečny hrebeň dlhý 13,17 m, dva protiľahlé vikiere, oddelené západné prestrešenie a štyri svetlé polia. Na troch ortofotomozaikách je zhodných 16, 18 a 10 úsekov do 4,2 obrazového bodu. Chýba pohľad na fasády a výškové meranie.",
  "6374": "Žánovská 4573/6. Protiľahlé vikiere, dve južné valby, štyri svetlé polia a tmavé pole so svetlou hornou hranou. V troch obdobiach je doložených 13, 17 a 18 úsekov s odchýlkou do 4,3 obrazového bodu po zarovnaní. Výšky a steny sú odhadom.",
  "6141": "M. R. Štefánika 4540/17. Obrys BU s 25 vrcholmi sa uchováva osobitne. V modeli je odkrytých 3,44 m² prístupu od juhu, viditeľného v troch obdobiach snímkovania. Dva vikiere, nižšia východná strecha a šesť svetlých polí. Odhadom je výška hrebeňa aj vstup na konci chodníka. Najbližší známy záber je 358,6 m od domu."
})) {
  observations[id]=[observations[id],note].filter(Boolean).join(' ');
}
const views = {2847:'rimava-komin',3123:'rimava-zasobnik',3322:'roznava-zasobovanie',2485:'druzstevna-spojka',5433:'kosicka-klenba',5152:'kosicka-2822',5151:'kosicka-5151',5359:'kosicka-5359',5755:'kosicka-5755',4066:'pivovarska-14',6276:'sobotka-6276',6463:'sobotka-6463',6374:'sobotka-6374',6141:'sobotka-6141',4964:'tolsteho-6',4977:'tolsteho-18',2107:'mlynska-brana',3940:'zapad-4057',3951:'zapad-dvor',3958:'zapad-3980',3960:'zapad-plocha',3975:'zapad-kridlo',3991:'zapad-3979',6068:'sobotka-6068',6169:'sobotka-6169',6171:'sobotka-6171',6348:'sobotka-6348',3995:'zapad-3995',4166:'zapad-3978',4502:'hatvaniho-terasa',2484:'druzstevna-846',2486:'druzstevna-843',2487:'druzstevna-840',2732:'mladeze-5307',6576:'mladeze-garaz',6577:'mladeze-prislusenstvo',1507:'putru-11',5267:'tormas-2674',6578:'tormas-panely',5273:'tormas-3730',6314:'sobotka-6314',6086:'sobotka-6086',6285:'sobotka-6285',6413:'sobotka-6413',945:'sedliacka-vchody',3160:'mlynska-1c',2104:'mlynska-3370',2669:'nova-10',2753:'kupelna-5478',5260:'narcisova-sever',6260:'sobotka-6260',6358:'sobotka-6358',6444:'sobotka-6444',6242:'sobotka-6242',4227:'cukrovarska-5555',4235:'umyvaren-christ',3114:'stanica-prejazd',931:'novomeskeho-1735-lodzie',2021:'skolska-4',4626:'zahradnicka-2612',1570:'krajna-12',5264:'narcisova-2679',5265:'narcisova-2678',5387:'narcisova-5912',6070:'sobotka-6070',6245:'sobotka-6245',6322:'sobotka-6322',6436:'sobotka-6436',3942:'koruny-3942',3937:'koruny-3937',2727:'trzna-21',4769:'gorkeho-28',4798:'gorkeho-29',4799:'daxnerova-38',4863:'kraskova-10',2781:'skolska-4a',3195:'mlynska-1a',1109:'tomasova-4509',6193:'sobotka-6193',6223:'sobotka-6223',6233:'sobotka-6233',6241:'sobotka-6241',6426:'sobotka-6426',4085:'hala-2461',4296:'narcisova-2676',1286:'dobsinskeho-ihrisko',2784:'skolska-2',2790:'skolska-4b-garaze',1476:'krala-22',1710:'okruzna-106a',1711:'okruzna-46-2',2482:'druzstevna-16-18',3330:'roznavska-36-stit',1627:'kotolna-4014',1628:'spojka-4010',6091:'sobotka-6091',6167:'sobotka-6167',6432:'sobotka-6432',6349:'sobotka-6349',6239:'garaze-sobotka-6239',6255:'garaze-sobotka-6255',5814:'dvor-2780-8',517:'cistiaren-prevadzka',556:'cistiaren-hala',1425:'novosadska-34',1512:'lipova-10',2380:'hostinskeho-24',2909:'bottova-4078',4704:'svatoplukova-20',3131:'athena-sfos',2789:'mlynska-dvor-kominy',4825:'hviezdoslavova-28',4368:'garaz-4705',5940:'zahrady-3803',6102:'sobotka-6102',6154:'sobotka-6154',6249:'sobotka-6249',6328:'sobotka-6328',507:'cistiaren-polia',1690:'okruzna-38',1694:'okruzna-98',6575:'okruzna-dvor',2058:'brany-3305',2775:'trzna-dvor',3130:'mlynska-5945',3333:'roznavska-34',4826:'hviezdoslavova-32',4293:'strecha-4722',5739:'strecha-3803',6574:'stavba-3803-12',6250:'sobotka-6250',6306:'sobotka-6306',6335:'sobotka-6335',2834:'dukel-8a',2848:'dukel-24',2791:'sfos-panel',2780:'mlynska-brany',3086:'dobsinskeho-brany',1285:'telocvicna-dobsinskeho',6293:'sobotka-6293',6187:'sobotka-6187',6226:'sobotka-6226',6465:'sobotka-6465',6389:'sobotka-6389',6360:'sobotka-6360',2603:'skolska-18-balkony',2629:'skolska-10-dvor',2598:'skolska-881',2024:'mlynska-4-strecha',2803:'dielna-2168',2786:'q-service-prijem',2723:'trzna-5-schody',2607:'nova-1-okna',2710:'nova-15-otvory',2658:'mladeze-5-sokel',6387:'sobotka-6387',6290:'sobotka-6290',6209:'sobotka-6209',6309:'sobotka-6309',2792:'mlynska-prevadzka',2229:'malohontska-11-dvor',2231:'malohontska-15-dvor',2232:'malohontska-25-dvor',2233:'malohontska-19-dvor',6136:'sobotka-6136',6301:'zanovska-22',6198:'sobotka-6198',6176:'zanovska-1a',1189:'sedliacka-49-okna',1567:'novosadska-17',4950:'gorkeho-18',6117:'sobotka-policka',6373:'sobotka-51-52',6312:'sobotka-atika',1287:'dobsinskeho-3669',2525:'druzstevna-tribuna',3128:'mlynska-2172',2800:'mlynska-dielna',2795:'mlynska-valba',5018:'mikszatha-71',3167:'garaz-5835',2083:'garaz-4748',2649:'garaz-5426',6092:'sobotka-4846',6130:'sobotka-4852',2313:'rimava-1060',2315:'rimava-1059',2316:'rimava-1058',4503:'mikszatha-skola',4505:'mikszatha-pavilon',2920:'fucikova-5',2946:'fucikova-11',2142:'dvor-kos',2667:'garaz-svetliky',3818:'roznavska-1',2530:'roznavska-5',2798:'sklad-2426',2801:'objekt-2425',4493:'hala-2778',4572:'hatvaniho-8',4652:'susedne-domy',4655:'dom-4655',2797:'mlynska-gastany',2828:'mlynska-dvor',3042:'zeleny-dvor',3263:'ostrov-parkovisko',3979:'vedenie-hala',1038:'sedliacka-44-vikiere',3311:'skolska-4890',4150:'obilne-sila',6569:'kryt-vlecky',4876:'gorkeho-8-vstup',1420:'novosadska-44',1438:'tomasovska-55-dom',2385:'hotel-spojenie',2729:'dukel-hrdinov-5',2794:'mlynska-2171',3301:'skolska-17-schody',6566:'nakladka-2651',4386:'cerencianska-22',5043:'pavilon-2625',2776:'kupelna-parkovisko',1127:'modra-hala',1725:'skola-3117',2210:'janosikova-brany',5665:'garaz-5665',5760:'garaz-5760',6542:'zapad-2730',6547:'oblukova-hala',2022:'rimava-4380',2355:'dobsinskeho-30',1276:'rimava-41',1277:'rimava-35',2528:'druzstevna-7-triedy',6539:'dvor-priemysel',6540:'rimava-pristresok',1064:'sedliacka-5',829:'tomasovska-6',6538:'kaplnka',2751:'trzna-6',2362:'dobsinskeho-1949',6537:'dostojevskeho-stity',5036:'jarna-strechy',2793:'trzna-4',5872:'svobodu-1670-vchody',2599:'dvor-1445',3159:'dvor-tabula-2019',5718:'garaz-6184',5759:'cervene-dvere',5434:'dvor-pristresok',2937:'fucikova-17',2924:'tompova-8',2652:'nova-2a',2877:'terasa-4170',2057:'garaz-4457',2376:'dobsinskeho-44',2356:'dobsinskeho-26',2605:'mladeze-3',2772:'kupelna-16',2771:'kupelna-8',3023:'bakulinyho-4-stity',2788:'skolska-4b',3158:'nova-reklamy',3157:'nova-ihrisko',1379:'fresh-1968',2379:'hostinskeho-20',2796:'mlynska-2a',2709:'nova-19',3102:'bartoka-roh',2619:'brana-2303',2358:'dobsinskeho-1527',2361:'dobsinskeho-1529',4801:'daxnerova-42',4731:'daxnerova-2',4657:'urad-schody',2015:'kridlo-2015',4030:'amfiteater-zapad',4007:'amfiteater-vychod',5069:'zeleznicna-stanica',2542:'bartoka-1057',2416:'technologia-2416',2627:'garaze-6018',2672:'nova-24-strecha',2685:'dukel-15-strecha',5558:'benko',1724:'lodzie-3115',5045:'kridlo-2627',2105:'hurbanova-kominy',3082:'dobsinskeho-38a',2384:'malohontska-1545',2357:'vitriny-1943',5473:'cintorinska-2a',2879:'dukel-38',4428:'pristavba-3211',1664:'kastiel-tomasovska',2749:'trzna-19-lodzia',2724:'mladeze-30-stit',3074:'mlynska-13-lodzia',4540:'hatvaniho-2a',2364:'rimava-banner',2577:'skolska-15-vstup',930:'svobodu-1751-lodzie',2529:'druzstevna-9-schody',1282:'dobsinskeho-triedy-1282',4558:'tomasikova-4-komin',2009:'dukelskych-9-stit',2073:'dukelskych-30-strecha',2570:'bartoka-40',2799:'mlynska-2',2802:'solarna-2802',2604:'nova-2',2477:'stanica-pasaz',2769:'kupelna-9-kridlo',4936:'zeleznicna-29',2087:'policia-rampa',3341:'druzstevna-8',2202:'janosikova-panely',3108:'stanica-obchody',2601:'skolska-30-trakt',2874:'dukelskych-32',2078:'billa-rampa',2396:'malohontska-16a',2844:'dukelskych-12',4733:'dom-osvety',2391:'bartoka-8',561:'tomasovska-2',856:'kirejevska-1173',3668:'druzstevna-3',2634:'skolska-8',2618:'pekaren-2021',6353:'sobotka-5116',916:'rybarska-1634',3111:'srobarova-11',4933:'zeleznicna-37',3207:'garaze-6092',5412:'cerencianska-20a',5120:'prevadzka-404',1736:'okruzna-50',5057:'hurbanova-1a',672:'dom-672',1837:'stit-1837',4954:'dostojevskeho-1',4272:'cukrovarska-38',2670:'mladeze-27',2190:'knihkupectvo',2020:'kvety',2189:'namestie-19',2188:'namestie-16',2392:'bartoka-jedalen',2393:'bartoka-balkon',2613:'skolska-30',3326:'roznavska-balkony',4501:'hatvaniho-13',2602:'mladeze-1',2752:'mlynska-3',1560:'krajna-4',4739:'povstania-7',944:'ceska-3457',2623:'trzna-1',2985:'skolska-3',1797:'telocvicna-4466',4927:'zeleznicna-9',4926:'zeleznicna-23',2638:'mladeze-14',2702:'nova-7',2851:'dukel-18',2754:'trzna-10',4189:'cukrovarska-2461',3115:'stanica-nastupistia',5112:'markusa-7',5116:'markusa-9',2841:'dukelskych-16',2660:'nova-26',2819:'bottova-9',4529:'skultetyho-lodzie',4922:'zeleznicna-1',2352:'druzstevny',4322:'mikszatha-47',2141:'bottova-2',2160:'kupelna-14',2653:'nova-4',2757:'kupelna-2',2770:'dukelskych-3',2201:'hatvaniho-vstup',2381:'malohontska-2',2774:'podjazd',5138:'mikszi-62',5070:'vrata-4061',4736:'jesenskeho-1',2675:'mladeze-19',2758:'kupelna-1',2734:'trzna-3',2843:'dukelskych-8',3129:'mlynska-1b',2042:'nova-29',3075:'kupelna-stit',2825:'trhove-4',2990:'skolska-1',2136:'mlynska-stit',2527:'skolska-7',2321:'hostinskeho-6',3328:'roznavska-3',2910:'skola-2910',6346:'sobotka-dielna',2405:'nemocnica-okna',2564:'bartoka-22',5103:'markusa-11',4567:'mikszatha-3',6199:'garaze-zapad',2813:'trhova-brana',2483:'druzstevna-20',2597:'skolska-26',3050:'dve-schodiska',908:'plavaren',5579:'hotel-celo',3852:'dielne-1864',1920:'biele-brany',3943:'modre-haly',4048:'cukrovarska-43',4858:'dom-2016',3078:'fabryho-1',4752:'gorkeho-7',4738:'dve-podlazia',4928:'zeleznicna-39',4911:'kraskova-2',4051:'vyvody',4086:'stupne-haly',4605:'mikszatha-51',6385:'sobotka-4',4049:'evanjelicky',2351:'teatrium',3213:'zaboj',3868:'mimesis-strechy',3897:'skolska-stk',3849:'pristresok',3208:'predajna-1',2378:'hostinskeho-32',2472:'hurbanova-15',5362:'nemocnica-kridlo',2404:'nemocnica-kridla',3037:'hostinskeho-40',2377:'dob-42',4045:'cukrovarska-schody',2383:'presklenie',4885:'gorkeho-rady',2812:'bottova-3',6535:'hala-2830',1223:'zimny-stadion',3055:'sporitelna',2168:'pavilon',6364:'sobotka-4851',6437:'sobotka-100',5348:'hatvaniho-64',2811:'srobarova-748',4043:'rozvodna',4518:'salvova-1',2203:'janosikova-4',4107:'svetliky',3147:'vikiere',4711:'gorkeho-307',3324:'roznava-850',854:'zapad-247',2198:'posta',2147:'lodzia',2596:'roznava-skola',4137:'sila',3509:'stoziar',2408:'zupny-dom',4709:'tompu-609',2230:'malohontska-vchod',1280:'dobsinskeho',934:'rampa',4057:'lidl',4929:'zeleznicna-31',3901:'cerpacka',2046:'muzeum',1874:'tomasovska',2132:'obchodny-dom',5300:'markusa',5094:'markusa',5098:'markusa-25',2128:'bartoka',2167:'namestie-15',6089:'sobotka-117',1132:'sedliacka',4321:'zeleznicna',5778:'haly',4097:'dielne',6075:'zapad-garaze',4542:'tomasikova',6064:'sobotka-6',4313:'stavbarov',4346:'stavbarov',4352:'cerencianska',6082:'depo',6139:'kastiel',6219:'sobotka-okna',6258:'sobotka-stit',6534:'sobotka-hala',2166:'kultura',2119:'kultura',2217:'povstania',2218:'povstania',2221:'povstania',2222:'povstania',2178:'tatra',4516:'svatoplukova',2228:'daxner',917:'potraviny',36:'duzavska',37:'duzavska',41:'duzavska',44:'duzavska',2059:'sportova',2827:'gymnazium',610:'uciliste',909:'skola',1795:'tompa',6098:'garaze-svobodu',4003:'amfiteater',4031:'amfiteater',4042:'zahrada',4267:'zahrada',6370:'sobotka',5942:'restauracia',857:'kollara',5783:'kridla',922:'rybarska',921:'bodona',2319:'veza',2199:'malohontska',
  2350:'rimava-vchod',2310:'veziaky',2314:'rieka',3334:'roznavska',928:'usiaka',933:'novomeskeho',1999:'radnica',2099:'kostol',2165:'centrum',2169:'kniznica',2182:'roh',2972:'dom',3124:'rad',6057:'orol'};
// Orthographic projections of the same returns counted in the table.
// All depths overlap. Never infer a roof change or clear a flag from a dot.
let profileData;
function showProfile(b) {
  const panel=el('profile');
  panel.open=false;
  panel.hidden=(!!embedded && !profileData) || b.status!=='review' || !b.count || b.top==null;
  panel.ontoggle=null;
  const graph=el('profilePlot'),message=el('profileMsg');
  graph.hidden=true;
  message.textContent='';
  if (panel.hidden) return;
  panel.ontoggle=async () => {
    if (!panel.open || !graph.hidden) return;
    message.textContent='Načítavam profil…';
    try {
      profileData ??= load('rs-street-profiles').catch(err=>{profileData=null;throw err;});
      const data=(await profileData)[b.id];
      if (selected!==b || !panel.open) return;
      if (!data || data[0]!==b.count || data[1]!==b.top || data[2]!==b.highCells) {
        message.textContent='K aktuálnej verzii modelu chýba zodpovedajúci profil.';
        return;
      }
      const buttons=[el('profileAlong'),el('profileAcross')];
      const draw=i=>{
        const [width,low,high,text]=data[i+3];
        const src=atob(text),W=192,H=104;
        if (src.length!==W+W*H/8 || !(high>low)) throw new Error('profile');
        const plot=el('heightProfile'),ctx=plot.getContext('2d');
        const x=34,y=8,scale=1.5,right=x+W*scale,dy=(high-low)/H;
        const Y=h=>y+(high-h)*scale/dy;
        ctx.setTransform(2,0,0,2,0,0);
        ctx.clearRect(0,0,332,190);
        ctx.font='12px system-ui';
        ctx.fillStyle=colors.all;
        ctx.textAlign='right';
        const step=[1,2,5,10,20,50].find(d=>d*5>=high-low) || 100;
        for(let h=0;h<=high;h+=step) {
          ctx.fillText(n(h),x-6,Y(h)+4);
          ctx.fillStyle='#d5dfdf';
          ctx.fillRect(x,Y(h),right-x,1);
          ctx.fillStyle=colors.all;
        }
        ctx.fillText('šírka '+unit(width,'m'),right,184);
        ctx.textAlign='left';
        ctx.fillText('výška v m',x,184);
        let last=0;
        ctx.strokeStyle=colors.ok;
        ctx.lineWidth=1.6;
        ctx.beginPath();
        for(let c=0;c<W;c++){
          const index=src.charCodeAt(c),left=x+c*scale;
          if (index) {
            const start=y+(H-index+.5)*scale;
            ctx.fillStyle='#207a702a';
            ctx.fillRect(left,start,scale,Math.max(0,Y(0)-start));
            if (!last) ctx.moveTo(left,start);
            else ctx.lineTo(left,start);
            ctx.lineTo(left+scale,start);
          }
          last=index;
        }
        const limit=(b.structureTop??b.top)+1.5;
        for(let r=0;r<H;r++){
          ctx.fillStyle=low+(r+.5)*dy>limit ? colors.review : '#142e3e';
          for(let c=0;c<W;c++){
            if(src.charCodeAt(W+((r*W+c)>>3)) & (1<<(c&7)))
              ctx.fillRect(x+c*scale,y+(H-r-1)*scale,scale,scale);
          }
        }
        // Trace the envelope last so dense returns cannot obscure the model.
        ctx.strokeStyle="white";
        ctx.lineWidth=4;
        ctx.stroke();
        ctx.strokeStyle=colors.ok;
        ctx.lineWidth=2;
        ctx.stroke();
        buttons.forEach((button,j)=>button.setAttribute('aria-pressed',String(j===i)));
        plot.setAttribute('aria-label',buttons[i].textContent+' pohľad na model a sken, šírka '+unit(width,'m')+', výšky od '+unit(low,'m')+' do '+unit(high,'m'));
        graph.hidden=false;
        message.textContent='';
      };
      buttons.forEach((button,i)=>button.onclick=()=>draw(i));
      draw(0);
    } catch {
      if(selected===b) message.textContent='Profil sa nepodarilo načítať. Zatvor ho a skús znova.';
    }
  };
}
function showReturns(b) {
  showProfile(b);
  el('lidar').hidden = b.count == null;
  if (b.count == null) return;
  const comparable = b.count > 0 && b.top != null && b.highCells != null;
  const measurements = [['Počet bodov', n(b.count)]];
  if (comparable) measurements.push(['Štvorce s bodmi nad vrcholom', n(b.highCells)]);
  if (b.rawHighCells != null) {
    measurements.push(['Štvorce pred zarovnaním', n(b.rawHighCells)]);
    measurements.push(['Vzorky pred zarovnaním', n(b.rawCount)]);
  }
  facts('returns', measurements);
  el('measurement').open = false;
  el('cellRule').hidden = !comparable;
  el('range').textContent = 'Počítame body z uličného skenu SRF1 vnútri pôdorysu vyššie ako 0,48 m nad terénom' +
    (b.top == null ? ' bez hornej hranice.' : b.structureTop != null
      ? ' po úroveň 5 m nad stavbou bez antény. Rovnakú výšku stavby porovnávame s údajom ZBGIS.'
      : ' po úroveň 5 m nad vrcholom modelu.');
  el('returnNote').textContent = !b.count
    ? 'V pôdoryse sme nenašli body v sledovanom rozsahu výšok. Steny môžu mať podklady aj zo skenu okolia.'
    : 'Body môžu zachytávať aj strechu alebo vegetáciu. Podklady k jednotlivým stenám počítame samostatne.';
  if (b.id >= 1913 && b.id <= 1932) {
    el('issues').append(make('p','Rad má spoločný hrebeň. Medzi prejazdmi skenera je výškový posun až 1,8 m. Model vychádza z prejazdu, ktorý najlepšie sedí s terénom.'));
  } else if (comparable && b.highCells > 0 && !observations[b.id]) {
    const warning = 'Vyššie body môžu patriť stromom, komínom alebo anténam. Pred úpravou výšky skontroluj sken.';
    if (b.flags.includes('higher_points')) el('issues').append(make('p',warning));
    else el('returnNote').textContent = warning;
  }
}
function showRoof(b) {
  const m = b.roof;
  el('aerial').hidden = !m;
  if (!m) return;
  const ready = measuredRoof(b);
  el('roofMethod').open = false;
  el('aerial').classList.toggle('roof-warning',roofError(b));
  facts('roofStats',ready ? [
    ['Medián odchýlky',unit(m.medianCm,'cm')],
    ['Štvorce s odchýlkou do 50 cm',unit(m.within50Pct,'%')],
    ['Porovnaná časť vnútra pôdorysu',unit(m.supportPct,'%')]
  ] : [['Pôdorys v oblasti skenu',unit(m.coveragePct,'%')]]);
  el('roofNote').textContent = !ready
    ? 'Na výpočet odchýlky strechy chýba dostatok použiteľných bodov.'
    : m.coveragePct < 100
      ? 'Letecký sken pokrýva iba časť budovy. Výsledok platí len pre porovnané štvorce.'
      : 'Výsledok platí len pre štvorce s dostatkom bodov.';
  facts('roofDetail',[
    ...(ready ? [['Pôdorys v oblasti skenu',unit(m.coveragePct,'%')]] : []),
    ['Porovnané body',n(m.points)],['Porovnané štvorce',n(m.cells)],
    ...(ready ? [
      ['90. percentil odchýlky',unit(m.p90Cm,'cm')],
      ['Výškový posun (medián)',(m.biasCm > 0 ? '+' : '') + unit(m.biasCm,'cm')]
    ] : [])
  ]);
}
// The atlas edge numbers follow the acquisition plan, which can run in
// reverse order to the outline on this map. Use the original key throughout.
let wallIndex,wallRequest=0;
function getWallIndex(){
  return wallIndex ??= load('rs-scan-facades').then(atlas=>{
    const byBuilding=new Map(),photos=new Set(atlas.photoKeys);
    for(const [key,rect] of Object.entries(atlas.facades)){
      const [id,edge]=key.split('_').map(Number);
      if(!byBuilding.has(id))byBuilding.set(id,[]);
      byBuilding.get(id).push({key,edge,rect,photo:photos.has(key),file:atlas.atlases[rect[0]]});
    }
    for(const entries of byBuilding.values())entries.sort((a,b)=>Number(b.photo)-Number(a.photo)||a.edge-b.edge);
    return byBuilding;
  }).catch(err=>{wallIndex=null;throw err;});
}
async function wallEvidence(b){
  const token=++wallRequest, panel=el('wallEvidence'),image=el('evidenceImage');
  panel.hidden=!!embedded || !b.scanWalls;
  image.replaceChildren();
  el('wallCompare').hidden=true;
  el('wallSteps').hidden=true;
  if(panel.hidden)return;
  const valid=()=>selected===b && wallRequest===token;
  const retry=()=>{
    if(!valid())return;
    image.replaceChildren(make('span','Podklad sa nepodarilo načítať.'));
    const button=make('button','Skúsiť znova');
    button.onclick=()=>wallEvidence(b);
    image.append(button);
  };
  el('wallKind').textContent='Načítavam podklad…';
  let entries;
  try {
    const frames=(b.photoCrops??[]).map(edge=>({
      edge,photo:true,cropped:true,file:b.id+'_'+edge+'.jpg',rect:[0,0,0,1,1]
    }));
    entries=frames.concat((await getWallIndex()).get(b.id)??[]);
  }
  catch{ if(valid())el('wallKind').textContent='Podklad steny';return retry(); }
  if(!valid())return;
  if(!entries?.length){panel.hidden=true;return;}
  let current=0,frame=0;
  async function display(index){
    current=index;
    const pending=++frame;
    const {edge,rect,photo,file,cropped}=entries[index];
    el('wallKind').textContent=(cropped&&b.blendedCrops?.includes(edge)?'Panoráma a LiDAR':cropped?'Výrez z panorámy':photo?'Fotoprojekcia':'Farebný sken')+' · stena '+edge;
    el('wallPosition').textContent=(index+1)+' / '+entries.length;
    el('wallSteps').hidden=entries.length===1;
    el('wallCompare').hidden=true;
    image.replaceChildren(make('span','Načítavam…'));
    const img=new Image();
    img.src=cropped?'/textures/wall-reviews/'+file:'/textures/scan-atlases/'+file+'?v=32';
    try{await img.decode();}
    catch{if(pending===frame)retry();return;}
    if(!valid() || pending!==frame)return;
    const [,u,v,p,q]=rect;
    const x=Math.floor(u*img.width),y=Math.floor((1-q)*img.height);
    const crop=make('canvas');
    crop.width=Math.ceil(p*img.width)-x;
    crop.height=Math.ceil((1-v)*img.height)-y;
    crop.setAttribute('role','img');
    crop.setAttribute('aria-label',el('wallKind').textContent+' · '+b.ref);
    crop.getContext('2d').drawImage(img,x,y,crop.width,crop.height,0,0,crop.width,crop.height);
    image.replaceChildren(crop);
    el('wallCompare').href='/?budovy='+b.id+'&stena='+edge+
      (!cropped && b.photoCrops?.includes(edge)?'&zdroj=sken':'');
    el('wallCompare').hidden=b.id===2795;
  }
  el('wallBack').onclick=()=>display((current+entries.length-1)%entries.length);
  el('wallNext').onclick=()=>display((current+1)%entries.length);
  display(0);
}

function openReport(b, zoomIn = true) {
  if (!selected) scroll = el('list').scrollTop;
  if (!b.shown) { reset(); scroll = 0; }
  selected = b;
  const index = matches.indexOf(b);
  if (Math.floor(index/perPage) !== page) { renderPage(Math.floor(index/perPage)); scroll = 0; }
  el('position').textContent = n(index+1) + ' / ' + n(matches.length);
  el('before').disabled = index === 0;
  el('after').disabled = index === matches.length-1;
  el('before').onclick = () => openReport(matches[index-1]);
  el('after').onclick = () => openReport(matches[index+1]);
  el('report').style.setProperty('--c', colors[b.status]);
  el('ref').textContent = b.ref;
  el('name').textContent = b.title;
  const entrances = b.address?.split(' · ').filter(Boolean) || [];
  el('address').replaceChildren();
  if (entrances.length) {
    el('address').append(entrances[0], b.id===38 || b.id===41 ? ' · OSM' : ' · MV SR');
    if (entrances.length > 1) {
      const details = make('details');
      details.append(make('summary','Ďalšie vchody (' + (entrances.length-1) + ')'));
      for (const address of entrances.slice(1)) details.append(make('div', address));
      el('address').append(details);
    }
  }
  el('badge').textContent = roofError(b) && b.status==='ok' ? 'Skontroluj strechu' : labels[b.status];
  el('badge').classList.toggle('roof-warning',roofError(b));
  el('subtitle').textContent = [b.name ? b.type : '', b.kind === 'missing' ? 'Iba pôdorys' :
    b.kind === 'landmark' ? 'Samostatný model' : '3D model', unit(b.area,'m²')].filter(Boolean).join(' · ');
  const issues = findings(b);
  if (roofError(b)) issues.push('V porovnanej časti strechy presahuje medián odchýlky 1 m.');
  if (issues.length) {
    const ul = make('ul');
    ul.append(...issues.map(label => make('li', label)));
    el('issues').replaceChildren(ul);
  } else el('issues').textContent = observations[b.id] ? 'Kontrola podľa skenu' :
    'Automatická kontrola nenašla problém. Vzhľad budovy treba porovnať s realitou osobitne.';
  if ([6082,6092,6219,6346,6333].includes(b.id)) el('issues').append(make('p',
    'Na spiatočnej trase pri Cukrovarskej sa časť meraní opakuje o 5 až 7 m vyššie. Pri porovnávaní zohľadni posun medzi prejazdmi.'));
  if (b.evidence || b.garageEvidence) {
    const {reason,note}=b.evidence || b.garageEvidence;
    const titles=b.garageEvidence ? garageFindings : houseFindings;
    const panel=make('div');
    panel.className='scan-note';
    panel.append(make('strong',titles[reason]),make('p',note));
    el('issues').append(panel);
  }
  if (b.roofSamples != null) {
    const panel=make('div');
    panel.className='scan-note roof-fit';
    const sparse=b.roofChecks.includes('sparse');
    const title=b.flags.includes('roof_scan')?'Preveriť tvar strechy':
      sparse?'Na posúdenie strechy chýbajú body':'Porovnanie strešnej plochy';
    const values=b.roofSamples ? ' Medián odchýlky je '+unit(b.roofMedianCm,'cm')+
      '. Do 30 cm od modelu je '+unit(b.roofWithin30Pct,'%')+' bodov.' : '';
    panel.append(make('strong',title),make('p','Počet bodov uličného skenu na porovnanie je '+
      n(b.roofSamples)+'.'+values),make('p',sparse?
      'Na posúdenie treba aspoň 1 400 bodov. Výsledok je iba orientačný.':
      'Pri hodnotení strechy musí byť medián pod 9 cm a aspoň 90 % bodov bližšie ako 30 cm. Fasády sa posudzujú zvlášť.'));
    el('issues').append(panel);
  }
  if (b.oldPhotoEdges || b.oldScanEdges) {
    const panel=make('div');
    panel.className='scan-note old-edges';
    panel.append(make('strong','Podklad k staršiemu obrysu'),
      make('p','Po zmene pôdorysu sa koncové body steny nezhodujú. Záber ostáva pri budove. Pri porovnaní treba znova určiť, ktorú časť steny zachytáva.'));
    if (b.oldPhotoEdges) panel.append(make('p','Fotografie · '+b.oldPhotoEdges.split(' ').join(', ')));
    if (b.oldScanEdges) panel.append(make('p','Skeny · '+b.oldScanEdges.split(' ').join(', ')));
    el('issues').append(panel);
  }
  if (observations[b.id]) el('issues').append(make('p',observations[b.id]));
  if (b.rawHighCells != null) el('issues').append(make('p',
    'Po výškovom zarovnaní skenov sa pri tejto budove zmenili počty v tabuľke meraní. Obe hodnoty sú dostupné na porovnanie. Korekcia vychádza z povrchu ciest a nezávislého modelu terénu. Úseky bez dostatočného pokrytia ostali v pôvodnej výške.'));
  wallEvidence(b);
  showRoof(b);
  showReturns(b);
  el('overlaps').replaceChildren();
  if (views[b.id] && (!embedded || base)) {
    const view = make('a','Pozrieť v meste →');
    view.href = base + '/?pohlad=' + views[b.id] + '&cas=den';
    el('overlaps').append(view);
  }
  if (b.id === 2020 || b.id === 2099) {
    const other = byID.get(b.id === 2020 ? 2099 : 2020);
    const btn = make('button',b.id === 2020 ? 'Reformovaný kostol →' : 'Hlavné námestie 16A →');
    btn.onclick = () => openReport(other);
    el('overlaps').append(btn);
  }
  if (b.overlaps?.length) {
    el('overlaps').append(make('h3', 'Prekryvy pôdorysov'));
    for (const overlap of b.overlaps) {
      const other = byID.get(overlap.id);
      if (!other) continue;
      const btn = make('button', other.ref + ' · ' + unit(overlap.area,'m²') + ' →');
      btn.onclick = () => openReport(other);
      el('overlaps').append(btn);
    }
  }
  const court=b.category==='openCourt';
  const site102=b.category==='openSite' && openSites102[b.id];
  facts('shape', site102 ? [
    ['Pôvodný obrys v mape',unit(b.area,'m²')],
    ...(b.h>0 ? [[b.id===2798?'Výška zastrešenia':'Výška ohradenia',unit(b.h,'m')]] : []),
  ] : court ? [
    ['Pôvodný obrys v mape',unit(b.area,'m²')],['Výška oplotenia',unit(b.h,'m')],
    ['Zdroj výšky',audit.heightLabels[b.heightSource] || '—']
  ] : [
    ['Plocha pôdorysu',unit(b.area,'m²')], ['Výška steny',unit(b.h,'m')],
    ...(b.storeys ? [['Obytné poschodia',String(b.storeys)],['Zvýšený suterén','samostatne']] : []),
    ...(b.structureTop != null ? [['Stavba bez antény',unit(b.structureTop,'m')],['Vrchol s anténou',unit(b.top,'m')]]
      : [['Vrchol nad terénom',unit(b.top,'m')]]),
    ['Zdroj výšky',audit.heightLabels[b.heightSource] || '—'],
    ...(b.referenceTop != null ? [['Výška podľa ZBGIS',unit(b.referenceTop,'m')]] : [])
  ]);
  facts('walls', site102 ? [
    ['Povrch',site102[1]],['Prvok',site102[2]],
    ['Porovnanie','Ortofoto GKÚ a NLC a uličný sken']
  ] : court ? [
    ['Povrch','Asfalt a trávnatý pás'],['Dreviny','4 zamerané koruny'],
    ['Porovnanie','Ortofoto, panorámy a uličný sken']
  ] : [
    ...(b.aerial && !b.roof ? [['Letecký sken',b.aerial==='full'?'Celý pôdorys':'Časť pôdorysu']] : []),
    ['Uličné steny', b.streetWalls ?? '—'], ['Steny so skenom', b.scanWalls],
    ['Z nich s fotografiou', b.photoWalls], ['Textúry zo snímok v 3D', b.renderPhotos ?? 0]
  ]);
  el('westData').hidden = !b.westPlan;
  if (b.westPlan) {
    const plan = {bu:'ZBGIS', osm:'OpenStreetMap', ortho:'GKÚ / NLC 2024'}[b.westPlan];
    facts('westFacts', [
      ['Zdroj pôdorysu', b.buFootprint ? 'ZBGIS + ortofoto' : plan],
      ['Najbližšia panoráma', unit(b.nearestCameraM,'m')],
    ]);
    const frames = audit.westCameras?.frames;
    const source = frames ? ' Porovnali sme ' + n(frames) + ' polôh kamier.' : '';
    el('westNote').textContent = 'Vzdialenosť meriame po pôdorys budovy.' + source +
      ([6082,6219].includes(b.id) ? ' Pri modelovaní sme použili aj pohľady z pôvodných fotografií. Fotografia celej steny v editore chýba.' : b.photoWalls ? ' Blízka kamera nezaručuje viditeľnosť všetkých stien.' :
        ' K fasáde tu zatiaľ chýba priradená fotografia. Vzhľad je odhadnutý.');
  }
  el('coords').textContent = b.lat != null && b.lon != null ? b.lat.toFixed(6) + '° N  ·  ' + b.lon.toFixed(6) + '° E' : '';
  el('editor').href = base + '/?budovy=' + b.id;
  el('editor').textContent = b.kind === 'missing' ? 'Otvoriť náhľad pôdorysu' : 'Otvoriť v 3D editore';
  el('coverage').href = link('/pokrytie.html', b.id);
  el('coverage').hidden = b.id >= coverageCount || (embedded && !base);
  el('browse').hidden = true;
  el('report').hidden = false;
  document.querySelector('article').scrollTop = 0;
  document.querySelector('aside').scrollTop = 0;
  el('name').focus({preventScroll: true});
  writeURL();
  highlight(null);
  if (zoomIn) frameBuildings([b]);
}
function closeReport() {
  const old = selected;
  selected = null;
  el('report').hidden = true;
  el('browse').hidden = false;
  el('list').scrollTop = scroll;
  rows.get(old.id)?.focus({preventScroll:true});
  rows.get(old.id)?.scrollIntoView({block:'nearest'});
  writeURL();
  schedule();
}

function controls() {
  const url = new URLSearchParams(location.search);
  const counts = {};
  for (const b of audit.buildings) for (const flag of b.flags) counts[flag] = (counts[flag] || 0) + 1;
  for (const [value, text] of Object.entries(labels)) {
    const btn = make('button'), count = value === 'all' ? audit.buildings.length : audit.buildings.filter(b => b.status === value).length;
    btn.value = value;
    btn.append(make('strong',n(count)),text);
    btn.style.setProperty('--c',colors[value]);
    btn.onclick = () => {
      state = value;
      el('finding').value = '';
      filter();
    };
    el('states').append(btn);
  }
  const groups = [make('optgroup'), make('optgroup')];
  groups[0].label = 'Nálezy';
  groups[1].label = 'Podklady';
  for (const code of Object.keys(audit.flagLabels)) {
    if (counts[code]) groups[0].append(new Option(findingLabel(code) + ' (' + n(counts[code]) + ')', code));
  }
  for (const [code, [label, test]] of Object.entries(sources)) {
    counts[code] = audit.buildings.filter(test).length;
    if (counts[code]) groups[1].append(new Option(label + ' (' + n(counts[code]) + ')', code));
  }
  el('finding').append(...groups);
  if (!audit.buildings.some(measuredRoof)) el('order').querySelector('[value=roof]').remove();
  if (!counts.lidar && !counts.no_lidar) el('order').querySelector('[value=points]').remove();
  if (Object.hasOwn(labels, url.get('stav'))) state = url.get('stav');
  if (Object.hasOwn(counts, url.get('nalez'))) el('finding').value = url.get('nalez');
  el('query').value = url.get('q') || '';
  if ([...el('order').options].some(opt => opt.value === url.get('poradie'))) el('order').value = url.get('poradie');
  el('order').onchange = () => filter(false);
  el('query').oninput = () => filter();
  el('finding').onchange = () => { state = 'all'; filter(); };
  el('reset').onclick = reset;
  document.querySelector('form').onsubmit = e => {
    e.preventDefault();
    if (matches.length) openReport(matches[0]);
  };
  el('prev').onclick = () => renderPage(page-1);
  el('next').onclick = () => renderPage(page+1);
  el('back').onclick = closeReport;
  el('locate').onclick = () => frameBuildings([selected]);
  if (/Mac/.test(navigator.platform)) el('shortcut').textContent = '⌘ K';
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && selected) closeReport();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (selected) closeReport();
      el('query').focus();
      el('query').select();
    }
  });
  el('loading').hidden = true;
  el('browse').hidden = false;
  filter();
  if (/^\d+$/.test(url.get('id')) && byID.has(+url.get('id'))) openReport(byID.get(+url.get('id')));
}

// Map coordinates are local metres, x eastward and z southward.
const canvas = document.querySelector('#atlas canvas'), ctx = canvas.getContext('2d');
const pointers = new Map(), layers = [], streets = [], bounds = {};
let w, h, ratio, zoom, cx, cz, frame, hover;
function schedule() { if (!frame) frame = requestAnimationFrame(draw); }
function center() { cx=-167; cz=70; zoom=Math.min(w/1040,h/970); schedule(); }
function allZoom() { return Math.min(w/(bounds.right-bounds.left),h/(bounds.down-bounds.up)) * .9 || .04; }
function limits(group) {
  let left=Infinity, right=-Infinity, up=Infinity, down=-Infinity;
  for (const b of group) {
    left=Math.min(left,b.left); right=Math.max(right,b.right);
    up=Math.min(up,b.up); down=Math.max(down,b.down);
  }
  return {left,right,up,down};
}
function frameBuildings(group) {
  const box=limits(group);
  cx=(box.left+box.right)/2;
  cz=(box.up+box.down)/2;
  const pad=group.length===1 ? .51 : .8;
  zoom=Math.min(18,pad*w/Math.max(4,box.right-box.left),pad*h/Math.max(4,box.down-box.up));
  schedule();
}
function fit() {
  w=canvas.clientWidth; h=canvas.clientHeight; ratio=Math.min(devicePixelRatio,2);
  canvas.width=w*ratio; canvas.height=h*ratio;
  if (!zoom) center();
  schedule();
}
new ResizeObserver(fit).observe(canvas);
fit();
function highlight(b) {
  rows.get(hover?.id)?.classList.remove('highlight');
  hover=b;
  rows.get(hover?.id)?.classList.add('highlight');
  if (!hover) el('tip').hidden=true;
  schedule();
}
function basemap(osm) {
  coverageCount = osm.buildings?.length ?? osm.count ?? 0;
  if (selected) el('coverage').hidden = selected.id >= coverageCount || (embedded && !base);
  for (const [key,color,width] of [
    ['parks','#d1e2cf',0], ['waterAreas','#abd1e3',0], ['waterways','#abd1e3',10],
    ['railways','#c6ccc7',2], ['walks','#f3eee1',2], ['roads','#fff',6]
  ]) {
    const path=new Path2D();
    for (const feature of osm[key] || []) {
      const p=feature.p;
      path.moveTo(...p[0]);
      for (let i=1;i<p.length;i++) path.lineTo(...p[i]);
      if (!width) path.closePath();
      if (key !== 'roads' || !feature.n) continue;
      for (let i=1;i<p.length;i++) {
        const [x,z]=p[i], [u,v]=p[i-1];
        const length=Math.hypot(x-u,z-v);
        if (length>15) streets.push({x:(x+u)/2,z:(z+v)/2,angle:Math.atan((z-v)/(x-u)),text:feature.n,length});
      }
    }
    layers.push({path,color,width});
  }
  streets.sort((a,b)=>b.length-a.length);
  schedule();
}
function draw() {
  frame=0;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.translate(w/2,h/2); ctx.scale(zoom,zoom); ctx.translate(-cx,-cz);
  ctx.lineJoin='round'; ctx.lineCap='round';
  for (const layer of layers) {
    if (layer.width) {
      ctx.lineWidth=Math.max(1/zoom,layer.width);
      ctx.strokeStyle=layer.color;
      ctx.stroke(layer.path);
    } else { ctx.fillStyle=layer.color; ctx.fill(layer.path); }
  }
  const visible = b => b.right>cx-w/zoom/2 && b.left<cx+w/zoom/2 && b.up<cz+h/zoom/2 && b.down>cz-h/zoom/2;
  for (const b of byID.values()) if (visible(b)) {
    ctx.fillStyle=b.shown ? colors[b.status] : '#cdd5d3';
    ctx.fill(b.path,'evenodd');
    if (zoom>.55) {
      ctx.lineWidth=.85/zoom; ctx.strokeStyle='#ffffffce'; ctx.stroke(b.path);
    }
    if (b.shown && (b.status==='review' || matches.length<25) && b.dx*zoom<20) {
      ctx.beginPath(); ctx.arc(b.x,b.z,5/zoom,0,2*Math.PI); ctx.fill();
      ctx.strokeStyle='#fff'; ctx.lineWidth=1.5/zoom; ctx.stroke();
    }
  }
  for (const b of [hover,selected]) if (b) {
    ctx.lineWidth=6/zoom; ctx.strokeStyle='white'; ctx.stroke(b.path);
    ctx.lineWidth=3/zoom; ctx.strokeStyle='#142e38'; ctx.stroke(b.path);
    if (b===selected) {
      for (const {id} of b.overlaps) {
        const other=byID.get(id);
        if (!other) continue;
        ctx.save(); ctx.clip(b.path,'evenodd'); ctx.fillStyle='#ffcb48'; ctx.fill(other.path,'evenodd'); ctx.restore();
      }
    }
  }
  ctx.restore();
  const printed=new Set(), spots=[];
  ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.font='600 11px system-ui';
  for (const s of streets) {
    if (s.length*zoom<80) break;
    const x=(s.x-cx)*zoom+w/2, z=(s.z-cz)*zoom+h/2;
    if (printed.has(s.text) || x<60 || z<50 || x>w-60 || z>h-34) continue;
    if (spots.some(([u,v])=>Math.hypot(x-u,z-v)<118)) continue;
    if (ctx.measureText(s.text).width>s.length*zoom) continue;
    printed.add(s.text); spots.push([x,z]);
    ctx.save(); ctx.translate(x,z); ctx.rotate(s.angle);
    ctx.lineWidth=3; ctx.strokeStyle='white'; ctx.strokeText(s.text,0,0);
    ctx.fillStyle='#576b73'; ctx.fillText(s.text,0,0); ctx.restore();
  }
  const focus=hover || selected;
  if (focus) {
    const x=(focus.x-cx)*zoom+w/2, z=(focus.z-cz)*zoom+h/2;
    ctx.fillStyle='#102934'; ctx.beginPath(); ctx.roundRect(x-33,z-12,66,24,7); ctx.fill();
    ctx.fillStyle='white'; ctx.fillText(focus.ref,x,z);
  }
  const length=[1,2,5,10,20,50,100,200,500,1000,2000,5000].find(v=>v*zoom>=55)||5000;
  el('scale').textContent=length+' m'; el('scale').style.width=length*zoom+'px';
}
el('center').onclick=center;
el('all').onclick=()=>{if (audit) frameBuildings(audit.buildings);};
function magnify(f,x=w/2,y=h/2) {
  const next=Math.max(allZoom()*.9,Math.min(42,zoom*f));
  cx+=(x-w/2)*(1/zoom-1/next);cz+=(y-h/2)*(1/zoom-1/next);
  zoom=next;schedule();
}
el('plus').onclick=()=>magnify(1.7);
el('minus').onclick=()=>magnify(1/1.7);
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0019),e.offsetX,e.offsetY);};
canvas.onkeydown=e=>{
  if(e.key==='+'||e.key==='=')magnify(1.5);
  else if(e.key==='-')magnify(1/1.5);
  else if(e.key==='ArrowLeft')cx-=60/zoom;
  else if(e.key==='ArrowRight')cx+=60/zoom;
  else if(e.key==='ArrowUp')cz-=60/zoom;
  else if(e.key==='ArrowDown')cz+=60/zoom;
  else return;
  e.preventDefault();schedule();
};
let tap;
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,[e.offsetX,e.offsetY]);
  tap=pointers.size===1?[e.offsetX,e.offsetY]:null;
};
function gesture(){
  const [a,b]=pointers.values();
  return b?[(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])]:[...a,0];
}
canvas.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  const [a,b,c]=gesture();
  pointers.set(e.pointerId,[e.offsetX,e.offsetY]);
  const [x,y,d]=gesture();
  if(tap&&Math.hypot(x-tap[0],y-tap[1])>5)tap=null;
  cx-=(x-a)/zoom;cz-=(y-b)/zoom;
  if(c&&d)magnify(d/c,x,y);
  schedule();
};
canvas.onpointercancel=canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);tap=null;};
function hit(e) {
  const x=cx+(e.offsetX-w/2)/zoom,z=cz+(e.offsetY-h/2)/zoom;
  ctx.save(); ctx.resetTransform();
  const found=matches.find(b=>x>=b.left && x<=b.right && z>=b.up && z<=b.down && ctx.isPointInPath(b.path,x,z,'evenodd'));
  ctx.restore();
  return found || matches.find(b=>Math.hypot(b.x-x,b.z-z)*zoom < 7);
}
canvas.onpointerup=e=>{
  pointers.delete(e.pointerId);
  if (!tap) return;
  tap=null;
  const found=hit(e);
  if (found) openReport(found,false);
};
canvas.addEventListener('pointermove',e=>{
  if (e.pointerType!=='mouse' || pointers.size) return;
  const b=hit(e);
  if (hover!==b) highlight(b);
  canvas.style.cursor=b?'pointer':'grab';
  if (!b) return;
  const tip=el('tip');
  tip.hidden=false;
  tip.textContent=b.title+' · '+labels[b.status];
  tip.style.left=Math.max(4,Math.min(w-tip.offsetWidth-5,e.offsetX+12))+'px';
  tip.style.top=Math.max(4,e.offsetY-tip.offsetHeight-12)+'px';
});
canvas.onpointerleave=()=>highlight(null);

async function load(file) {
  const res=await fetch('/data/'+file+'.json',{cache:'no-cache'});
  if (!res.ok) throw new Error(file);
  return res.json();
}
async function start() {
  let roofAudit,evidence,garages;
  if (embedded) {
    const snapshot=JSON.parse(embedded.textContent);
    audit=snapshot.audit;
    roofAudit=snapshot.airborne;
    evidence=snapshot.evidence;
    garages=snapshot.garages;
    if(snapshot.profiles)profileData=Promise.resolve(snapshot.profiles);
    basemap(snapshot.map);
    el('download').href=URL.createObjectURL(new Blob([snapshot.csv], {type:'text/csv;charset=utf-8'}));
    if (!base) el('editor').hidden=true;
  } else {
    load('rs-city-map').then(basemap).catch(()=>{});
    [audit,roofAudit,evidence,garages]=await Promise.all([load('rs-city-audit'),
      load('rs-airborne-audit').catch(()=>null),load('rs-house-evidence72').catch(()=>null),
      load('rs-garage-evidence114').catch(()=>null)]);
  }
  // Explanations are secondary to the audit. Do not mix cached evidence
  // from a different roof or scan revision with the current measurements.
  const garageCases=new Map(garages?.schema===1 && Array.isArray(garages.buildings)
    ? garages.buildings.map(r=>[r.id,r]) : []);
  const cases=new Map(evidence?.schema===1 && Array.isArray(evidence.buildings)
    ? evidence.buildings.map(r=>[r.id,r]) : []);
  for (const b of audit.buildings) {
    const g=garageCases.get(b.id);
    if (b.category==='garage' && b.status==='review' && g
        && Object.hasOwn(garageFindings,g.reason) && typeof g.note==='string'
        && g.count===b.count && g.highCells===b.highCells && g.baseY===b.baseY
        && g.referenceTop===(b.referenceTop??null) && g.structureTop===(b.structureTop??b.top)
        && JSON.stringify(g.outline)===JSON.stringify(b.p)) b.garageEvidence=g;
    const record=cases.get(b.id);
    if (b.category==='house' && b.status==='review' && record
        && Object.hasOwn(houseFindings,record.reason) && typeof record.note==='string'
        && record.highCells===b.highCells && record.referenceTop===b.referenceTop
        && record.structureTop===(b.structureTop??b.top)) b.evidence=record;
    const m=roofAudit?.[b.id];
    if (b.aerial && m && Number.isFinite(m.supportPct) && Number.isFinite(m.coveragePct) &&
        Number.isInteger(m.cells) && Number.isInteger(m.points) &&
        (m.medianCm===null || [m.medianCm,m.p90Cm,m.biasCm,m.within50Pct].every(Number.isFinite))) b.roof=m;
    b.ref='RS_'+String(b.id).padStart(4,'0');
    b.type=(b.category==='openSite' && openSites102[b.id]?.[0]) || categories[b.category] || 'Budova';
    b.title=b.name || b.type;
    b.search=terms([b.title,b.type,b.address].filter(Boolean).join(' '));
    const xs=b.p.map(p=>p[0]), zs=b.p.map(p=>p[1]);
    b.left=Math.min(...xs); b.right=Math.max(...xs); b.up=Math.min(...zs); b.down=Math.max(...zs);
    b.dx=b.right-b.left; b.dz=b.down-b.up;
    b.outline=[b.p,...(b.ho || [])].map(ring=>'M'+ring.join('L')+'Z').join('');
    b.path=new Path2D(b.outline);
    byID.set(b.id,b);
  }
  Object.assign(bounds,limits(audit.buildings));
  controls();
}
start().catch(e=>{
  console.error(e);
  el('loading').textContent='Správy budov sa nepodarilo načítať. ';
  const retry=make('button','Skúsiť znova');
  retry.onclick=()=>location.reload();
  el('loading').append(retry);
});
