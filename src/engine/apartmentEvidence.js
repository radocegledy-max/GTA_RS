import {prepareApproaches147} from './estateApproaches147.js';
import {prepareEstateSurvey48} from './estateSurvey48.js';
import {prepareEstateEntrances} from './estateEntrances.js';
import {prepareApartmentSections} from './apartmentSections.js';

// Orthorectified elevation measurements. Keys match rs-scan-facades.json,
// including the registered SRF elevations for faces outside photoKeys.
// Each key was checked separately. Read from p[i] towards p[i+1] in percent
// of that wall, with clear widths in metres. Only the repeated storeys set
// the grid; cellar vents, doorways and shadows are not additional columns.
const observed = new Map();
function row(keys, centres, width = 1.52, balconies = []) {
  for (const key of keys.split(' ')) {
    const [id,edge] = key.split('_').map(Number);
    if (!observed.has(id)) observed.set(id, []);
    observed.get(id).push({edge,centres,width,balconies});
  }
}

// Jánošíkova, Hatvaniho, Malohontská, B. Bartóka, Cukrovarská.
// Recessed paired balconies are between two broad windows. Their positions
// reverse on individual end segments. The approach side has no such decks.
row('2203_5 2203_17 2203_28 2201_1 2201_5 2201_10 2201_15 2201_27 ' +
    '2381_7 2381_12 2381_16 2384_16 2384_20 2384_24 2542_2 ' +
    '4045_1 4045_18 4045_22 4045_32 4045_36',
    [11.5,37,63,88.5],[2.22,2.4,2.4,2.22],[1,2]);
row('2203_1 2203_12 2203_24 2201_23 2381_3 2384_11 2542_16 4045_13 4045_28',
    [27,74],[2.22,2.02],[0]);
row('2203_10 2203_22 2203_33 2381_21 2384_29 2542_12 4045_5 4045_26',
    [25,73],[2.02,2.22],[1]);
row('2203_35 2203_39',[34,77],2.08);
row('2203_37',[9,23.5,38,53,67,81.5,95],[2.13,2.13,2.13,2.13,1.98,2.13,2.03]);
row('2203_40',[6.5,19,31,43.5,56,68,80,92],[1.98,2.13,2.13,2.13,2.13,1.98,2.13,2.13]);
row('2203_42',[4,14,24,34,44,54,64,74,84,94],[2.13,2.13,1.98,2.13,2.13,2.13,2.13,1.98,2.13,2.13]);
row('2202_2',[7,17.5,28,38.5,49,59.5,70,80.5,91],
    [1.91,1.24,1.91,1.24,1.91,1.24,1.91,1.24,1.91],[1,3,5,7]);
row('2381_2 2384_10',[41],1.09);
row('2381_22 2384_30',[59],1.09);
row('2381_25 2381_29 2384_3 2384_35',[14,38,63,87],2.15);
row('2381_1 2384_31',[31,72],1.98);
row('2381_23',[26,58,87],[2.22,2.22,1.34]);
row('2381_32',[13,33,53,73,91],[2.22,2.22,2.22,2.22,1.32]);
row('2384_5',[11,32,52,72,92],[1.32,2.22,2.22,2.22,2.22]);
row('2384_9',[27,71],[1.36,2.04]);
row('2203_0 2201_20 2201_22 4045_6 4045_12 4045_27',[]);

// Gorkého. The three-metre setbacks are individual balcony stacks.
row('4885_0',[23,69],2.16);
row('4885_2',[25,71],[2.33,2.15],[0]);
row('4885_15',[21,66],[2.15,2.33],[1]);
row('4885_7 4885_11',[13,37,62,85],[2.18,2.4,2.4,2.18],[1,2]);
row('4885_9 4885_13',[44],2.08,[0]);
row('4885_17',[37,79],2.1);
row('4885_21 4885_25',[13,38,63,88],2.17);
row('4876_11',[6,22.5,39,55.5,72,88.5],2.06);
row('4876_9',[45],2.16,[0]);

// Česká. The end elevations mirror one another. The long wall has two
// pairs of adjoining stacks, each flanked by narrower windows.
row('944_0',[26,55,85],[1.18,2.02,2.22],[1,2]);
row('944_10',[14,44,74],[2.22,2.02,1.18],[0,1]);
row('944_11',[4,13.4,21.5,29.3,38,46.2,53,61,69,77.1,84.8,94.5],
    [1.93,2.24,1.37,2.24,2.24,1.38,1.38,2.24,2.24,1.37,2.24,1.93],[1,3,4,7,8,10]);

// Družstevná. Decorative concentric rectangles are painted gables.
// The longer spans on 842 and 846 turn solid after the third opening.
row('2481_11 2481_17 2483_4 2484_4 2484_20 2486_10 2486_15 2487_6 2487_11 2488_0 2488_10 3341_3',[]);
row('2481_5 2488_5',[10,29.5,49,69,88.5],[1.42,1.42,2.13,1.42,1.42]);
row('2481_12 2488_11',[19,38,58,78,94],[1.92,1.4,2.1,1.4,1.4],[0]);
row('2481_16',[7,25,44,63,83],[1.4,1.4,2.1,1.4,1.92],[4]);
row('2483_10',[45,86],1.46);
row('2483_0',[55],1.28);
row('2483_5 2484_0',[12,35,56],[2.22,1.28,2.22]);
row('2483_15 2484_10 2486_5 2487_0',[18,42,65,89],[1.55,1.42,1.42,1.55]);
row('2481_0 2484_5 2486_16 2487_12 2488_9',[25,69],1.48);
row('2481_10 2483_19 2484_14 2484_19 2486_0 2486_9 2487_5 2487_17 2488_1',[37,80],1.46);
row('3341_0',[13,37,62,86],1.97);

// Školská and adjacent streets. An off-centre vertical strip of glazing
// on an end wall is not a full residential grid.
row('2597_6',[14],1.56);
row('2603_1',[73],1.8);
row('2613_0',[83],1.52);
row('2616_7',[16],1.48);
row('2603_2',[52,84],[1.44,1.45],[1]);
row('2616_6',[8,18,30,43,56,68,81],[1.29,1.29,1.6,2.12,1.29,1.5,1.29],[5]);
row('2598_14',[9,21,32,44,56,68,81,93],[1.35,1.35,1.35,1.35,1.35,1.94,1.35,1.35]);
row('2629_15',[7,19,29,39.5,50,60.5,72,84,95],1.27);
row('2985_2',[10,34,59,83],2.16);
row('2985_4',[13,33,53,73,93],[2,2,1.46,2,1.82]);
row('2602_11 2607_3',[13,35,60,84],[1.32,2.11,2.11,1.32]);
row('1052_5',[34],1.3);
row('1052_7',[65],1.3);
row('1052_6',[18,41,62,83],[1.26,1.45,1.45,1.26],[0,3]);
row('1409_0 1409_2 2629_1 2378_5 2379_0 2380_1 4605_0 945_6 2363_6 2482_0',[]);
row('2377_2',[19,67],[1.1,1.63],[1]);
row('4926_1',[46],1.34);
row('4926_3',[44],1.69,[0]);
// 2015_2 belongs to the end of 2087. Its surveyed grid lives in serviceWing81.
row('4753_3',[23,49,74],1.26);
row('4934_1',[13,20,31.5,38.5,49.5,56.5,68,75,86,93],1.11);
row('4934_3',[5,18,25,37,44,56,63,79],[1.75,1.05,1.05,1.05,1.05,1.05,1.05,2],[0,7]);

// Západ. Preserve the blind shaft mask and the existing entrance records.
row('929_12',[69],1.45);
row('929_13',[39,88],[1.57,1.28]);
row('929_31 929_51',[9,47,85],[1.36,1.9,1.36]);
row('929_39',[30,88],[1.87,1.17]);
row('929_19',[20,55,90],[1.36,1.9,1.36]);
row('929_21 929_41',[44],1.06);
row('929_49 929_53',[25],1.06);
row('929_55',[15,68],[1.36,1.91]);
row('927_3 927_15 927_37',[19,52,84],[1.41,1.87,1.41]);
row('933_21 933_28',[14,48,82],[1.46,1.97,1.46]);
row('933_40',[27,63,93],[1.46,1.97,1.03]);
row('933_47',[17,42,68,92],[1.48,1.95,1.95,1.48]);
row('933_15',[49,87],1.59);
row('853_21',[44],1.84);
row('853_32 853_34 853_35',[52],1.51);
row('855_6 855_10 855_18',[43],1.19);

// The rear elevation of 2321 has a repeated pair of sheltered balconies
// between windows, independent of the stair side. The gables each have a
// single narrow column, visible on both registered side scans.
row('2321_2',[26,73],[2.12,2.38],[1]);
row('2321_6',[36,82],[2.38,2.12],[0]);
row('2321_3',[60],1.04);
row('2321_5',[38],1.04);
row('2321_11 2321_16 2321_20 2321_24 2321_28 2321_33',
    [14,39,66,91],[2.08,2.27,2.27,2.08],[1,2]);
row('2230_9 2231_5 2231_17 2229_14 2233_6',
    [14,39,64,89],[2.11,2.33,2.33,2.11],[1,2]);
row('2231_15 2231_19 2229_12 2229_16',[54],2.22,[0]);
row('2229_9',[]);
row('2379_3',[5.5,17,26.5,36,45.5,55,64.5,74,83.5,94],
    [1.87,1.82,1.82,1.82,2.05,2.05,1.82,1.82,1.82,1.87],[0,4,5,9]);

// Škultétyho. Several loggias have been glazed. The remaining reveals
// identify each bay independently, including the short return walls.
row('4529_0',[4,25,52,80],[.72,2.37,2.37,2.37],[1,2,3]);
row('4529_2',[57],1.28);
row('4529_4',[9,21,45,75],[1.03,1.03,2.45,2.45],[2,3]);
row('4529_22',[19,56,87],[2.38,2.38,1.23],[0,1]);
row('4529_30',[8,51],[.72,2.14],[1]);
row('4529_32 4529_33',[40],2.08,[0]);
row('4529_34',[27,57],[1.06,1.06]);

// The two panels on Gorkého share the paired back windows, but the
// sheltered bays are on opposite ends of the street-facing elevations.
row('4798_15 4799_2',[7,16.5,35,44.5,54.5,64,83,92.5],2.02);
row('4798_14',[]);
row('4799_3',[36],1.03);
row('4798_9 4799_8',[13,38,64,89],[2.07,2.35,2.35,2.07],[1,2]);
row('4798_4 4799_4',[35,82],[2.12,1.84],[0]);
row('4798_13 4799_12',[21,68],[1.84,2.12],[1]);

// Short wings and recessed side elevations confirmed by the scan atlas.
row('2414_5',[68],2.41);
row('2414_7 2415_3',[34],2.41);
row('3665_7 4711_1',[]);
row('3665_8',[14,33,71,90],2.12);
row('4648_0 5022_0',[13,33,68,89],2.04);
row('4649_0',[20,51,82],2.06);
row('4659_0',[21,55,74],1.48);
row('4659_2',[25,45,78],1.48);
row('4659_3',[23,38,50,62,77],[1.54,1.82,1.82,1.82,1.54],[0,4]);
row('4386_2',[50],1.68);
row('4386_5',[15,29,42,56,69],1.06);
row('4347_0',[31,53],1.49);
row('2587_5',[34,77],1.81);
row('2587_9',[13,38,63,88],2.16);
row('2587_14',[22,56],2.24);
row('4711_2',[4,12,20,28,36,44,52,60,68,76,84,92],1.95);

// The measured wings and roof corrections share these elevations.
row('2202_0',[7,20,32,44,57,69,82],[1.33,1.35,1.46,1.37,1.36,1.46,1.42],[2,5]);
row('2202_3',[74],1.23);
row('2383_1',[4,19,37,55,73,91],[.95,2.38,2.38,2.38,2.38,2.38]);
row('2383_3',[11,18,26,33,40,47,54,61,68,75,82,89],2.05);
row('2383_5',[73,92],[2.25,1.89]);
row('3128_1',[5,14,23,32,41,50,59,68,77,86,95],1.76);
row('4093_2',[5,15,25,35,45,55,65,75,85,95],2.08);
row('2587_22',[6,15,34,43,53,62,81,91],2.11);

export function prepareApartmentEvidence(models) {
  prepareApartmentSections(models);
  for (const b of models) {
    const plan = observed.get(b.i);
    if (!plan || (b.c !== 'cinziak' && b.c !== 'tower')) continue;
    const edges = {...b.series?.edges};
    for (const {edge, centres, width, balconies} of plan) {
      const [x,z] = b.p[edge], [u,v] = b.p[(edge+1)%b.p.length];
      const length = Math.hypot(u-x,v-z);
      const windows = centres.map((p,j) => [length*p/100,Array.isArray(width) ? width[j] : width]);
      edges[edge] = {windows, balconies:[...balconies], surveyKey:b.i+'_'+edge};
    }
    b.series = {...b.series, edges};
  }
  prepareEstateEntrances(models);
  prepareEstateSurvey48(models);
  prepareApproaches147(models);
}
