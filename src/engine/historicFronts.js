// Historic street survey. The horizontal ordinates are metres along one
// specific OSM wall. Inset glazing and the masonry are built in 3D by
// squareMasonry. No part of a scan atlas is displayed as a wall texture.
const fronts=new Map();
const row=(bottom,top,...groups)=>({bottom,top,openings:groups.flat().sort((a,b)=>a.x-b.x)});
const run=(xs,w,type='window')=>xs.map(x=>({x,w,type}));
const bay=(x,w,type,b,t)=>({x,w,type,b,t});
const door=(x,w=1.22,t=2.86)=>bay(x,w,'door',0,t);
const shop=(x,w,b=.54,t=2.86)=>bay(x,w,'shop',b,t);
const portal=(x,w,t)=>bay(x,w,'portal',0,t);
const series=(x,step,n)=>Array.from({length:n},(_,i)=>x+step*i);
const reference="Členenie podľa snímky priečelia alebo farebného skenu. Rozmery ostení a neviditeľné časti sú odhadnuté.";
const lateral='Povstania · výškové pásy z leteckého skenu. Prevádzky podľa OpenStreetMap. Členenie okien, farby a presné polohy dverí sú približné.';
const poi='Povstania · poloha prevádzok podľa OpenStreetMap. V tomto úseku chýba snímka priečelia, členenie a farby sú približné.';
function add(id,edge,eave,color,ground,style,floors,extra={}){
  fronts.set(id+'_'+edge,{eave,color,ground,style,trim:'#f1e8d6',floors,notes:reference,...extra});
}
export function historicElevation(b,edge){
  return b.c==='historic' ? fronts.get(b.i+'_'+edge) : undefined;
}

// Tatra: returns on the long side at 4.2, 5.12, 7.7 and 9.0 m.
// The final 11.6 m of the roof is lower. The front arches and palette
// continue around the corner from the photographed square elevation.
const hall=[1.93,5.69,9.46,13.13,16.9,20.56,24.22,27.88,31.54,35.2,38.86,42.52];
add(2178,5,10.51,'#ead9b5','#d4bd96','baroque',[
  row(1.32,2.38,shop(1.65,2.25),door(3.82,1.34),bay(6.76,2.11,'arch',.77,3.04),
    run([10.01,13.53,17.05],1.29),shop(20.37,2.28),portal(23.79,2.44,3.49),
    run([27.42,30.96,34.41],1.84,'arch'),run([38.12,41.55],1.26),
    run([45.8,49.12,52.44],1.39),door(55.16,1.16)),
  row(4.14,7.71,run(hall,2.08,'arch'),run([46.15,49.84,53.59],1.76)),
  row(8.35,9.21,run(hall,1.16)),
],{trim:'#faf1dd',notes:'Tatra · bočná fasáda na ulici Povstania. Výškové pásy podľa leteckého skenu, farby podľa hlavnej fasády. Rozstup a tvar otvorov sú približné.'});
add(2222,0,10.12,'#e1d7bc','#cab89a','classic',[
  row(1.05,3.36,run([1.54,4.07,6.69],1.37),portal(8.92,1.64,3.5)),
  row(4.9,7.36,run([1.54,4.07,6.69,8.92],1.39)),
],{notes:lateral});
add(2217,1,11.06,'#cfcebd','#b6b3a4','classic',[
  row(.54,3.45,shop(1.39,2.05,.48,3.26),door(3.46,1.48,3.26),shop(5.15,1.44,.48,3.26),portal(8.02,2.49,3.79)),
  row(4.11,5.69,run([1.64,4.07,6.38,8.87],1.41)),
  row(6.61,8.97,run([1.64,4.07,6.38,8.87],1.24)),
],{notes:lateral});
add(2221,0,9.01,'#e6d9bb','#ccbea2','classic',[
  row(.55,3.41,shop(2.12,3.47,.5,3.41),door(5.18,2.07,3.41),shop(8.35,3.61,.5,3.41)),
  row(4.63,6.98,run([1.39,4.02,6.68,9.29],1.27)),
],{notes:lateral});
// Projecting returns from x=4.03 to 7.26, height 5.25 m.
add(2220,1,8.78,'#e4d7b8','#d0bfa1','classic',[
  row(.66,3.46,shop(1.58,2.21),door(3.68),portal(5.76,2.03,3.55),door(8.12),shop(10.21,2.24)),
  row(5.22,7.49,run([1.27,3.46,8.23,10.55],1.21),bay(5.73,1.48,'door',5.22,7.49)),
],{notes:lateral,balcony:{x:5.72,w:3.26,y:5.22}});
add(2218,0,8.31,'#d7cdb5','#b4a795','classic',[
  row(.68,3.36,run([1.8,4.86,7.92,10.98],1.56),shop(14.81,3.56),door(17.7,1.6),shop(20.66,3.55),
    shop(24.67,3.39),door(27.79),door(31.45,2.4),shop(34.56,2.63),door(38.1),shop(40.44,2.04)),
  row(4.08,6.68,run(series(1.43,2.79,15),1.42)),
],{notes:'Povstania 10 · letecký sken pokrýva západných 18 m priečelia. Pokračovanie strechy, členenie výkladov a okien sú odhadnuté podľa skenu a prevádzok v OpenStreetMap.'});

// Beyond the survey boundary, preserve the building's existing paint,
// eave and upper storey. Place the shops at the measured map offsets.
// No shop names or reconstructed brands are printed on the model.
for(const [id,edge,h,color,parter,upper] of [
  [2194,6,7.5,'#eae7e6',[shop(1.59,2.32),door(3.71),shop(6.19,2.95),door(8.79),shop(10.54,1.42)],[1.68,4.32,7.08,9.94]],
  [2197,5,7.5,'#eae7e6',[shop(1.14,1.54),door(2.81),door(5.91),shop(7.85,2.16)],[1.34,3.63,5.91,8.2]],
  [2219,4,11.32,'#ece9e8',[door(2.5),shop(5.04,3.11),shop(8.22,2.55)],[1.64,5.04,8.22]],
  [2399,3,10.42,'#cdc7bb',[shop(1.87,2.59),shop(4.85,2.56),door(7.43,1.53),shop(9.49,1.71)],[1.87,4.85,7.43,9.49]],
  [3057,3,7.5,'#eeeee6',[shop(2.18,3.52),door(5.1,1.76),shop(8.07,3.52)],[2.18,5.1,8.07]],
  [4507,6,6.6,'#eee8d6',[shop(1.51,2.11),door(3.72),shop(6.14,2.84),shop(9.4,2.82),door(11.98,1.13)],[1.47,3.93,6.22,8.63,11.27]],
  [2398,1,7.5,'#eee6d1',[...run(series(1.64,3.09,4),1.53),shop(12.79,1.81),door(14.63),
    shop(17.14,2.87),...run(series(20.46,3.14,4),1.53),shop(33.18,2.49),shop(36.03,2.55),door(38.54),shop(40.61,1.72)],series(1.56,2.97,14)],
]){
  const levels=h>10?3:2;
  const floors=[row(.66,3.05,parter),row(4.12,levels===3?6.28:h-.93,run(upper,1.26))];
  if(levels===3)floors.push(row(7.48,h-.99,run(upper,1.26)));
  add(id,edge,h,color,'#b4a892','modern',floors,{notes:poi});
}

// B. Bartóka. Juxtaposed survey walls show the archways on the left,
// a single door on the right of 14A and three repeated arcades on 14.
add(2388,1,9.46,'#efd8cd','#e9cdc5','baroque',[
  row(1.48,4.12,portal(2.84,2.52,3.98),run([6.17],1.18,'arch'),bay(8.97,1.12,'arch',2.24,4.12),door(8.97,1.19,2.14)),
  row(5.58,8.11,run([1.51,4.22,6.17,8.97],1.26)),
]);
add(2389,1,9.31,'#eee0ca','#ead1b1','baroque',[
  row(.83,3.61,portal(1.95,2.81,4.02),run([4.75,7.04,9.39],1.23,'arch')),
  row(5.56,8.08,run([1.96,4.75,7.04,9.39],1.26)),
]);
add(2395,0,7.8,'#dedcd0','#d3cfc6','classic',[
  row(1.02,3.43,run([3.56,9.09,17.41],1.49),door(13.14,1.57,2.45),
    run([21.66,24.09,26.64,29.24],1.02).map(o=>({...o,b:2.41}))),
  row(4.96,7.18,run([3.56,9.09,17.41,21.66,27.83],1.48),bay(13.14,1.57,'window',2.61,7.18)),
]);
add(2395,3,7.8,'#dad6ce','#d3cfc6','plain',[
  row(1.08,2.19,run([2.62],1.19)),row(4.8,6.92,run([2.62],1.12)),
]);
add(2391,3,7.8,'#e5d6c6','#d5c6b6','classic',[
  row(1.03,4.38,run([2.37,4.69,7.12],1.27,'arch')),
]);

// Tomášikova. Gate, stone base and basement vents from the short face.
// The continuous elevation has eight bays, the entrance on axis six.
add(2184,1,9.59,'#dcdbe0','#bcbec4','classic',[
  row(2.42,4.51,portal(2.1,2.29,4.57),run([6.12,10.72],1.23),
    run([6.12,10.72],.89).map(o=>({...o,b:.81,t:1.55}))),
  row(6.09,8.47,run([2.1,6.12,10.72],1.19)),
]);
const longBlue=[1.99,4.09,6.95,9.94,12.88,14.95,16.86,18.86];
// Tall gate only on the short front. The door under the sign on
// the longer return has a rectangular head below the first row.
add(2184,2,9.59,'#a5bdd6','#acbfd4','classic',[
  row(2.54,4.59,run(longBlue.filter(x=>x!==14.95),1.01),door(14.95,1.43,2.38)),
  row(6.23,8.54,run(longBlue,1.06)),
]);
add(4542,2,7,'#ebd4c3','#dfc8b7','classic',[
  row(1.01,3.13,run([1.82,4.36,8.51,11.02,13.43],1.16)),
  row(4.45,6.22,run([1.82,4.36,8.51,11.02,13.43],1.16)),
]);

// Námestie M. Tompu. Three separately aligned courses of the corner
// building. The atlas resolves wide twin windows on projecting returns,
// single narrow axes on the links and a round-headed central gate.
for(const [edge,xs] of [
  [0,[2.93]],[2,[2.75,6.14,9.43]],[3,[3.07]],[5,[2.52]],[7,[2.71]],[9,[1.54]],
  [11,[2.36]],[13,[2.05]],[15,[2.35]],[18,[2.58]],[21,[1.36,4.55,7.92,11.05]],
  [23,[3.31]],[26,[2.82]],[28,[1.83,4.78,7.39,10.42,13.29]],[30,[1.87]],
  [32,[1.34]],[36,[1.26]],[40,[1.25]],[42,[2.93]],[44,[1.67,4.28,7.01,9.74,12.47]],
  [46,[2.93]],[86,[2.28,5.78]],[90,[1.52]],[94,[1.47]],[98,[1.41]],
]){
  const gate=edge===11||edge===36;
  const twin=[0,5,7,18,26,30,42,46].includes(edge);
  const mid=twin?xs.flatMap(x=>[x-.58,x+.58]):xs;
  add(2408,edge,15.32,'#e1c79f','#d3b88f','baroque',[
    row(1.36,4.38,gate?portal(xs[0],edge===11?3.11:2.13,4.51):run(xs,1.32)),
    row(6.23,9.41,run(mid,twin?.98:1.46)),
    row(11.45,14.08,run(xs,1.33,'arch')),
  ],{trim:'#f5e1bf',...(edge===11?{balcony:{x:xs[0],w:3.71,y:5.25}}:{})});
}
for(const [edge,xs] of [[29,[1.8,5.18,8.8,12.39,15.73]],[31,[2.31,6.18,10.14]],
  [35,[1.69]],[37,[2.02,5.69,9.14,12.27]]]){
  add(2404,edge,11.48,'#d8bd83','#cfab6b','classic',[
    row(2.44,4.93,run(xs,1.36,'arch')),row(7.21,9.99,run(xs,1.34,'arch')),
  ]);
}

// J. Fábryho and Šrobárova. The four deep-set openings and high sills
// here occupy just one tall storey, including the adjoining rusticated bay.
for(const [id,edge,xs] of [[2420,12,[2.48,6.05,9.11,12.54]],[2420,11,[2.37,5.35,11.88,15.32,18.71,22.17]],
  [2421,1,[2.53]],[2421,3,[2.17,4.52]],[2421,5,[2.76]],[3020,1,[2.27]],[3020,3,[2.11,4.91]],[3020,5,[2.22]]]){
  const h={2420:7.04,2421:7.36,3020:7.12}[id];
  const tone={2420:'#e3c6b1',2421:'#dbbe9f',3020:'#cfccd1'}[id];
  add(id,edge,h,tone,tone,'classic',[row(1.81,id===2420?4.47:4.85,run(xs,1.23))]);
}
add(4733,0,10.53,'#91b0a7','#7f9d94','classic',[
  row(2.65,5.56,run([2.61,5.66,8.77,11.79,14.36],1.53)),
  row(7.2,9.81,run([2.61,5.66,8.77,11.79,14.36],1.55)),
],{trim:'#d8d1a7'});
add(4733,11,10.53,'#9cb6aa','#8ca69c','classic',[
  row(1.56,4.79,run(series(2.8,3.42,6),1.9),door(24.67,1.99,4.12),run([29.26],1.46)),
  row(6.39,9.16,run([...series(2.8,3.42,6),24.67,29.26],1.75)),
],{trim:'#e2d6af'});
