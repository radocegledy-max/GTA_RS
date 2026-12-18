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
const categories = {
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
const sources = {
  inspect: ['Chýba fotografia alebo je nález', needsReview],
  photo_clear: ['S fotkou bez nálezu geometrie', b => !needsReview(b)],
  no_photo: ['Bez priradenej fotografie fasády', b => !b.photoWalls],
  scan_only: ['Sken fasády bez fotografie', b => b.scanWalls > 0 && !b.photoWalls],
  photo_issue: ['S fotografiou a nálezom', b => b.photoWalls > 0 && b.status !== 'ok'],
  sobotka: ['Sobôtka a západné rozšírenie', b => !!b.westPlan],
  sobotka_homes: ['Sobôtka a okolie · rodinné domy', b => b.westPlan && b.category === 'house'],
  sobotka_scan: ['Sobôtka a okolie · s bodmi v pôdoryse', b => b.westPlan && b.count > 0],
  sobotka_near: ['Sobôtka a okolie · kamera do 50 m', b => b.westPlan && b.nearestCameraM <= 50],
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
  5433: 'Sken zachytil podpery a oblúk, ale chýba priľahlá vozovka. Výšku nad terénom odhadujeme podľa tvarovo podobnej strechy 4234.',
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
for (const id of [2229,2230,2231,2232,2233]) {
  observations[id]='Na Malohontskej sa úroveň vozovky aj strechy medzi prejazdmi skenera líši o 4 až 5 m. Model vychádza z prejazdu, ktorý lepšie zodpovedá terénu.';
}
for (const id of [2309,2310,2350]) {
  observations[id]='Oba dlhé domy na Sídlisku Rimava majú osem podlaží a rovnaký raster fasády. Časti 2309 a 2310 sú spojené. Polohy vchodov sú odhadnuté.';
}
const views = {1132:'sedliacka',4321:'zeleznicna',5778:'haly',4097:'dielne',6075:'zapad-garaze',4542:'tomasikova',6064:'sobotka-6',4313:'stavbarov',4346:'stavbarov',4352:'cerencianska',6082:'depo',6139:'kastiel',6219:'sobotka-okna',6258:'sobotka-stit',6534:'sobotka-hala',2166:'kultura',2119:'kultura',2217:'povstania',2218:'povstania',2221:'povstania',2222:'povstania',2178:'tatra',4516:'svatoplukova',2228:'daxner',917:'potraviny',36:'duzavska',37:'duzavska',41:'duzavska',44:'duzavska',2059:'sportova',2827:'gymnazium',610:'uciliste',909:'skola',1795:'tompa',6098:'garaze-zapad',4003:'amfiteater',4031:'amfiteater',4042:'zahrada',4267:'zahrada',6370:'sobotka',5942:'restauracia',857:'kollara',5783:'kridla',922:'rybarska',921:'bodona',2319:'veza',2199:'malohontska',
  2350:'rimava',2310:'veziaky',2314:'rieka',3334:'roznavska',928:'usiaka',933:'novomeskeho',1999:'radnica',2099:'kostol',2165:'centrum',2169:'kniznica',2182:'roh',2972:'dom',3124:'rad',6057:'orol'};
function showReturns(b) {
  el('lidar').hidden = b.count == null;
  if (b.count == null) return;
  const comparable = b.count > 0 && b.top != null && b.highCells != null;
  const measurements = [['Počet bodov', n(b.count)]];
  if (comparable) measurements.push(['Štvorce s bodmi nad vrcholom', n(b.highCells)]);
  facts('returns', measurements);
  el('measurement').open = false;
  el('cellRule').hidden = !comparable;
  el('range').textContent = 'Počítame body z uličného skenu SRF1 vnútri pôdorysu vyššie ako 0,48 m nad terénom' +
    (b.top == null ? ' bez hornej hranice.' : ' po úroveň 5 m nad vrcholom modelu.');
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
  if (observations[b.id]) el('issues').append(make('p',observations[b.id]));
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
  facts('shape', [
    ['Plocha pôdorysu',unit(b.area,'m²')], ['Výška steny',unit(b.h,'m')],
    ...(b.storeys ? [['Obytné poschodia',String(b.storeys)],['Zvýšený suterén','samostatne']] : []),
    ['Vrchol nad terénom',unit(b.top,'m')], ['Zdroj výšky',audit.heightLabels[b.heightSource] || '—'],
    ...(b.referenceTop != null ? [['Výška podľa ZBGIS',unit(b.referenceTop,'m')]] : [])
  ]);
  facts('walls', [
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
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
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
  let roofAudit;
  if (embedded) {
    const snapshot=JSON.parse(embedded.textContent);
    audit=snapshot.audit;
    roofAudit=snapshot.airborne;
    basemap(snapshot.map);
    el('download').href=URL.createObjectURL(new Blob([snapshot.csv], {type:'text/csv;charset=utf-8'}));
    if (!base) el('editor').hidden=true;
  } else {
    load('rs-city-map').then(basemap).catch(()=>{});
    [audit,roofAudit]=await Promise.all([load('rs-city-audit'),load('rs-airborne-audit').catch(()=>null)]);
  }
  for (const b of audit.buildings) {
    const m=roofAudit?.[b.id];
    if (b.aerial && m && Number.isFinite(m.supportPct) && Number.isFinite(m.coveragePct) &&
        Number.isInteger(m.cells) && Number.isInteger(m.points) &&
        (m.medianCm===null || [m.medianCm,m.p90Cm,m.biasCm,m.within50Pct].every(Number.isFinite))) b.roof=m;
    b.ref='RS_'+String(b.id).padStart(4,'0');
    b.type=categories[b.category] || 'Budova';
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
