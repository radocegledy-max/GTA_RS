/**
 * GTA: Rimavská Sobota — Virtual Advertising & Building Signage Studio (AdStudio)
 * Turns playable 3D Rimavská Sobota into an editable virtual advertising & signage platform:
 *  - Edit signs/banners on 10 iconic Rimavská Sobota buildings with 1-click teleport
 *  - Click ANY of the 5,664 building walls in 3D (Raycaster wall-snap) to mount a new 3D billboard
 *  - Supports live text signboards (custom headline, subtitle, colors, presets, night LED glow)
 *    AND custom uploaded graphic banners (PNG/JPG/WebP) or external image URLs
 *  - Clickable sponsored banners with client URL during gameplay
 *  - Auto-persists in localStorage + 1-click Export/Import JSON + optional public /data/rs-ads.json
 */
import * as THREE from 'three';
import {panels3131,panel3131} from './panels3131.js';
import {jobal2629,jobalPaint} from './jobal2629.js';
import {panels2791,sfosPanel} from './panel2791.js';
import {officePanels2795,officePanel,officeArtwork} from './officePanels2795.js';
import { novaBoards74, novaMounted74 } from './novaBoards74.js';
import { amfiBoard70 } from './amfiBoard70.js';
import { premisesBoards67, board1949, bartokBoard, millBoards, millFilms, millFascia, millFilmCanvas, utilityBanner, millBanner2171 } from './premisesBoards67.js';
import { hostinskehoBoards65 } from './hostinskehoBoards65.js';
import { estateBoards67 } from './estateBoards67.js';
import { roadsideSlots, roadsideGeometry } from './roadsideBoards.js';
import { readTourArtwork, layoutImage } from './billboardArt.js';
import { createBillboardStudio } from './billboardStudio.js';
import {
  createBillingManager,
  readBillingState,
  evaluateSlotSchedule,
  todayIso,
  addDaysIso,
  addMonthsIso,
  formatSkDate,
  formatEur,
} from './billing.js';

const STORAGE_KEY = 'gta_rs_adstudio_v1';
const STORAGE_VERSION = 3;

const COLOR_PRESETS = [
  { name: 'Zlatá / Čierna', bg: '#111827', fg: '#facc15' },
  { name: 'Telekom', bg: '#d8006c', fg: '#ffffff' },
  { name: 'Lekáreň Zelená', bg: '#15803d', fg: '#ffffff' },
  { name: 'RSNET Modrá', bg: '#1d4ed8', fg: '#ffffff' },
  { name: 'Akcia Červená', bg: '#dc2626', fg: '#ffffff' },
  { name: 'Biela Minimal', bg: '#f8fafc', fg: '#0f172a' },
];

function defaultScheduleFields(tier = 'A') {
  return {
    tier,
    scheduleEnabled: false,
    startDate: '',
    endDate: '',
    clientName: '',
    clientIco: '',
    clientDic: '',
    clientIcDph: '',
    clientAddress: '',
    clientEmail: '',
    customMonthlyPrice: 0,
  };
}

// Two optional, empty placements on the street side of the open-air cinema.
// Keep the projection wall and screen unobstructed.
function cinemaPanel(u, number) {
  const theta = Math.atan2(11.9,13.9), tx = Math.cos(theta), tz = Math.sin(theta);
  const x = -1504.5 + tx*u + tz*13.75, z = -329.6 + tz*u - tx*13.75;
  return {id:'amfi_'+number, label:'Amfiteáter · Cukrovarská / '+number,
    builtin:true, enabled:false, x,z, yOff:4.65, rotY:Math.atan2(tz,-tx), w:7.65, h:3.2,
    viewX:x+tz*16, viewZ:z-tx*16, mode:'text', title:'Amfiteáter', subtitle:'',
    bg:'#17202c', fg:'#ffffff', glow:false, imageData:'', url:'', ...defaultScheduleFields('B')};
}
const DEFAULT_SLOTS = [
  {
    id: 'hekschov',
    label: 'Hekschov roh (Hlavné nám. 1)',
    builtin: true,
    enabled: false,
    x: -398.899, z: -109.951, yOff: 4.02, rotY: 0.619, w: 5.75, h: 0.6,
    viewX: -386, viewZ: -95,
    mode: 'text',
    title: 'RSNET • OPTICKÝ INTERNET',
    subtitle: 'Hlavné námestie 1 • Rimavská Sobota • rsnet.sk',
    bg: '#1d4ed8', fg: '#ffffff', glow: true,
    imageData: '', url: 'https://rsnet.sk',
    ...defaultScheduleFields('A'),
  },
  {
    id: 'cierny_orol',
    label: 'Čierny orol (Hlavné nám. 19)',
    builtin: true,
    enabled: false,
    x: -396.681, z: -81.643, yOff: 4.55, rotY: 2.2617, w: 6.4, h: 0.74,
    viewX: -378, viewZ: -92,
    mode: 'text',
    title: 'ČIERNY OROL • DENNÉ MENU',
    subtitle: 'Hlavné námestie 19 • Rezervácie & Eventy',
    bg: '#111827', fg: '#facc15', glow: true,
    imageData: '', url: '',
    ...defaultScheduleFields('A'),
  },
  {
    id: 'lacubana',
    label: 'La Cubana (Hlavné námestie)',
    builtin: true,
    enabled: false,
    x: -390.6, z: -116.1, yOff: 4.2, rotY: 0.641, w: 7.2, h: 1.35,
    viewX: -378, viewZ: -102,
    mode: 'text',
    title: 'LA CUBANA • COCKTAIL BAR',
    subtitle: 'Letná terasa • Hlavné námestie RS',
    bg: '#b45309', fg: '#fef3c7', glow: true,
    imageData: '', url: '',
    ...defaultScheduleFields('A'),
  },
  {
    id: 'slsp',
    label: 'SLSP / Jánošíkova roh',
    builtin: true,
    enabled: false,
    x: -422.66, z: -103.91, yOff: 4.2, rotY: 0.6909, w: 7.8, h: 1.4,
    viewX: -414, viewZ: -94,
    mode: 'text',
    title: 'LEKÁREŇ MARGARÉTKA',
    subtitle: 'Váš partner pre zdravie • Rimavská Sobota',
    bg: '#15803d', fg: '#ffffff', glow: true,
    imageData: '', url: '',
    ...defaultScheduleFields('A'),
  },
  {
    id: 'radnica',
    label: 'Mestský úrad / Radnica',
    builtin: true,
    enabled: false,
    x: -291.19, z: -130.82, yOff: 4.1, rotY: -0.851, w: 7.4, h: 1.35,
    viewX: -306, viewZ: -116,
    mode: 'text',
    title: 'MESTO RIMAVSKÁ SOBOTA',
    subtitle: 'Kultúrne leto na Hlavnom námestí',
    bg: '#172030', fg: '#f8fafc', glow: true,
    imageData: '', url: '',
    ...defaultScheduleFields('A'),
  },
  {
    id: 'tatra',
    label: 'Hotel Tatra (Hlavné nám. SE)',
    builtin: true,
    enabled: false,
    x: -252.19, z: -86.57, yOff: 4.1, rotY: -0.853, w: 7.4, h: 1.35,
    viewX: -272, viewZ: -74,
    mode: 'text',
    title: 'HOTEL TATRA • UBYTOVANIE',
    subtitle: 'Centrum Rimavskej Soboty',
    bg: '#111827', fg: '#facc15', glow: true,
    imageData: '', url: '',
    ...defaultScheduleFields('A'),
  },
  {
    id: 'dom_kultury',
    label: 'Dom kultúry — Hlavný billboard',
    builtin: true,
    enabled: false,
    x: -180.34, z: 83.88, yOff: 8.2, rotY: 3.8346, w: 12.0, h: 3.0,
    viewX: -195, viewZ: 68,
    mode: 'text',
    title: 'DOM KULTÚRY • PROGRAM',
    subtitle: 'Koncerty • Divadlo • Kino • Rimavská Sobota',
    bg: '#0f172a', fg: '#38bdf8', glow: true,
    imageData: '', url: '',
    ...defaultScheduleFields('B'),
  },
  {
    id: 'posta',
    label: 'Slovenská pošta 1 (Jánošíkova)',
    builtin: true,
    enabled: false,
    x: -451.72, z: -12.16, yOff: 6.2, rotY: -2.428, w: 10.0, h: 1.65,
    viewX: -464, viewZ: -25,
    mode: 'text',
    title: 'VAŠA REKLAMA TU',
    subtitle: 'Centrálne parkovisko pri Pošte • Kontaktujte nás',
    bg: '#facc15', fg: '#1e3a8a', glow: true,
    imageData: '', url: '',
    ...defaultScheduleFields('B'),
  },
  {
    id: 'kaufland',
    label: 'Kaufland — Obchodná zóna',
    builtin: true,
    enabled: false,
    x: -101.64, z: -7.56, yOff: 6.4, rotY: -2.399, w: 12.5, h: 2.3,
    viewX: -120, viewZ: -26,
    mode: 'text',
    title: 'KAUFLAND • TÝŽDEŇ AKCIÍ',
    subtitle: 'Obchodná zóna Rimavská Sobota',
    bg: '#dc2626', fg: '#ffffff', glow: true,
    imageData: '', url: '',
    ...defaultScheduleFields('B'),
  },
  {
    id: 'muzeum',
    label: 'Gemersko-malohontské múzeum',
    builtin: true,
    enabled: false,
    x: -35.92, z: -173.95, yOff: 5.66, rotY: 2.271, w: 11.8, h: .85,
    viewX: -21.51, viewZ: -186.08,
    mode: 'text',
    title: 'GEMERSKO-MALOHONTSKÉ MÚZEUM',
    subtitle: 'Aktuálne výstavy • Námestie M. Tompu',
    bg: '#1e293b', fg: '#f8fafc', glow: true,
    imageData: '', url: '',
    ...defaultScheduleFields('B'),
  },
  {
    id: 'hatvaniho_imm',
    label: 'Hatvaniho 2 — IMM / microDENT / iSkin',
    builtin: true,
    enabled: false,
    x: -423.842, z: -128.562, yOff: 5.3, rotY: -0.879, w: 5.75, h: 0.66,
    viewX: -431, viewZ: -122,
    mode: 'text',
    title: 'microDENT clinic  •  iSkin',
    subtitle: 'Istvána Hatvaniho 2 • IMM s.r.o. • Rimavská Sobota',
    bg: '#262530', fg: '#50c6dd', glow: true,
    imageData: '', url: '',
    ...defaultScheduleFields('A'),
  },
  {
    id: 'teatrium_rsnet',
    label: 'Teátrium — RSNET / TeatrO / Správcovia',
    builtin: true,
    enabled: false,
    x: -93.8, z: 428.8, yOff: 4.12, rotY: 0.963, w: 9.2, h: 1.25,
    viewX: -82, viewZ: 438,
    mode: 'text',
    title: 'RSNET  •  OPTICKÝ INTERNET & TeatrO TV',
    subtitle: 'Petra Hostinského 2593 • Teátrium • rsnet.sk',
    bg: '#2d3138', fg: '#8dc63f', glow: true,
    imageData: '', url: 'https://rsnet.sk',
    ...defaultScheduleFields('B'),
  },
  {
    id: 'stk_skolska',
    label: 'STK u Myšiaka (Školská 38/A)',
    builtin: true,
    enabled: false,
    x: 883.2, z: 919.4, yOff: 5.5, rotY: 2.373, w: 12.0, h: 1.65,
    viewX: 896, viewZ: 906,
    mode: 'text',
    title: 'STK u Myšiaka • BEZ ČAKANIA',
    subtitle: 'Technická & Emisná kontrola • Kontrola originality • Školská 38/A',
    bg: '#141619', fg: '#eaba0c', glow: true,
    imageData: '', url: '',
    ...defaultScheduleFields('B'),
  },
  {
    id: 'mimesis_skolska',
    label: 'MIMESIS Nábytok & štúdio (Školská)',
    builtin: true,
    enabled: false,
    x: 808.5, z: 676.6, yOff: 5.2, rotY: -2.225, w: 10.4, h: 1.45,
    viewX: 792, viewZ: 666,
    mode: 'text',
    title: 'MIMESIS • NÁBYTOK NA MIERU',
    subtitle: 'Dizajnové štúdio & výroba • Školská • Rimavská Sobota',
    bg: '#111317', fg: '#ffc700', glow: true,
    imageData: '', url: '',
    ...defaultScheduleFields('B'),
  },
  // SRF1 1797_1. The square wall panel is at U=12.24 m.
  {
    id:'hala_1797_1', label:'Hala 4466 · štvorcový banner pri ihrisku',
    builtin:true, enabled:false,
    x:-1498.25, z:234.84, yOff:6.66, rotY:2.38717, w:9.78, h:9.68,
    viewX:-1485.29, viewZ:221.05,
    mode:'text', title:'', subtitle:'', bg:'#c0c6c8', fg:'#ffffff',
    glow:false, imageData:'', url:'', ...defaultScheduleFields('B')
  },
  // 2638, wall 4. SRF1 41 and 42 resolve the blue panel up to
  // the right corner. Leave the illegible artwork for the owner.
  {
    id:'rs_2364_4', label:'Súp. č. 2638 · banner na čele pri Rimave',
    builtin:true, enabled:true, gable:true,
    x:-362.89163, z:481.81257, yOff:6.097, rotY:-.534001, w:5.14, h:4.2,
    viewX:-372.05, viewZ:497.31,
    mode:'text', title:'', subtitle:'', bg:'#c3cfde', fg:'#24324c',
    glow:false, imageData:'', url:'', ...defaultScheduleFields('B')
  },
  cinemaPanel(-4.45,1), cinemaPanel(4.45,2),
  // 2774_12. Preserve the two legible fields of colour. Artwork and
  // text cannot be resolved and are replaceable as a single panel.
  {id:'rs_2774_12',label:'Podjazd RS 2774 · zvislý pútač',
    x:248.31968,z:434.54647,yOff:6.77968,rotY:1.06341005,
    w:1.2,h:3.4,viewX:257.934,viewZ:439.891,
    builtin:true,enabled:true,gable:true,mode:'text',title:'',subtitle:'',
    bg:'#231b32',fg:'#ffffff',imageData:'',url:'',glow:false,...defaultScheduleFields('B')},
  // Sedliacka 1177/44. Retain the photographed board without
  // transcribing the partly legible lettering.
  {id:'rs_1038_2',label:'Sedliacka 1177/44 · štít',x:-1377.996548,z:400.519752,
    yOff:3.951666,rotY:.68319145,w:1.9,h:.9,
    viewX:-1371.68383,viewZ:408.27537,builtin:true,enabled:true,gable:true,
    mode:'text',title:'',subtitle:'',imageData:'',url:'',glow:false,
    bg:'#1b6e55',fg:'#ffffff',...defaultScheduleFields('B')},
  // 1127_0. The panorama resolves a pale panel, but not its lettering.
  {id:'rs_1127_0',label:'Oblúková hala · RS 1127',x:-1265.248178,z:357.318892,
    yOff:2.931993,rotY:-2.3825042,w:6.02,h:1.88,
    viewX:-1272.75572,viewZ:349.40553,builtin:true,enabled:true,gable:true,
    mode:'text',title:'',subtitle:'',imageData:'',url:'',glow:false,
    bg:'#918f96',fg:'#222222',...defaultScheduleFields('B')},
  ...novaBoards74.map(slot => ({...slot, ...defaultScheduleFields('B')})),
  // 3159_4 / 3159_7. Transverse roof sign, centre Y=2.565 m.
  // Leave the partially visible wording unfilled. The frame measures
  // 2.19 x 1.73 m including the 12 cm inset on each side.
  {id:'rs_3159_7',label:'Súp. č. 2019 · strešná tabuľa',
    x:464.766835,z:516.169024,rotY:.930439862,yOff:6.302595,w:1.95,h:1.49,
    viewX:477.30,viewZ:525.51,builtin:true,enabled:true,gable:true,
    bg:'#c3c4bc',fg:'#182027',mode:'text',title:'',subtitle:'',imageData:'',url:'',glow:false,
    ...defaultScheduleFields('B')},
  // Súp. č. 2847, dark sign over the glass frontage. Passes 5 and 6
  // locate the frame. The wording is not legible in the colour samples.
  {id:'rs_5847_12_1',label:'Západ · súp. č. 2847 · nad vstupom',
    x:-1809.170065,z:-145.972466,rotY:2.409550575,yOff:3.582404,w:2.69,h:.6,
    viewX:-1803.338,viewZ:-152.462,builtin:true,enabled:true,gable:true,
    bg:'#292638',fg:'#eeeae5',mode:'text',title:'',subtitle:'',imageData:'',url:'',glow:false,
    ...defaultScheduleFields('B')},
  {...amfiBoard70, ...defaultScheduleFields('B')},
  {...board1949, ...defaultScheduleFields('B')},
  {...bartokBoard, ...defaultScheduleFields('B')},
  // 1778491068.498934 and 1778490671.346041. The panel facing the
  // parking yard is blank. The entrance banner has a readable headline.
  {id:'rs_2800_6',label:'Mlynská · súp. č. 2043 · štít',x:101.511369,z:336.089879,
    yOff:5.179444,rotY:2.608909,w:5.97,h:1.42,viewX:104.81,viewZ:330.01,
    bg:'#d7d4d7',fg:'#57535b',builtin:true,enabled:true,gable:true,mode:'text',
    title:'ZÁHRADNÁ TECHNIKA',subtitle:'',imageData:'',url:'',glow:false,...defaultScheduleFields('B')},
  {id:'rs_2800_5',label:'Mlynská · súp. č. 2043 · parkovisko',x:105.660854,z:342.401699,
    yOff:2.835275,rotY:1.038113,w:2.33,h:1.17,viewX:112.97,viewZ:345.26,
    bg:'#7c8991',fg:'#ede7e5',builtin:true,enabled:true,gable:true,mode:'text',
    title:'',subtitle:'',imageData:'',url:'',glow:false,...defaultScheduleFields('B')},
  // 1776946592.716394 and 1776946594.215461, higher gable behind reception.
  {id:'rs_2792_3',label:'Q-Service Molnár · štít servisu',x:251.875004,z:399.314787,
    yOff:8.364356,rotY:2.618149451,w:12.06,h:.69,viewX:258.8731,viewZ:387.1893,
    bg:'#941433',fg:'#ffffff',builtin:true,enabled:true,gable:true,mode:'text',
    title:'Q-SERVICE    AUTOSERVIS    MOLNÁR',subtitle:'',imageData:'',url:'',glow:false,...defaultScheduleFields('B')},
  // Q-Service Molnár reception. On the lower plaque, only the first
  // phrase is reliably legible. The two notice boards retain colour only.
  ...[
    ['1','čelo',266.452272,395.082809,4.750216,5.86,.75,'Q-SERVICE  MOLNÁR'],
    ['2','nad dverami',265.499559,394.532957,3.155091,3.05,.26,'PRÍJEM VOZIDIEL'],
    ['3','vľavo od dverí',266.478255,395.097805,1.999947,.77,1.50,''],
    ['4','vpravo od dverí',264.373625,393.883132,2.391703,.48,.67,''],
  ].map(([id,label,x,z,yOff,w,h,title])=>({
    id:'rs_2786_1_'+id,label:'Q-Service Molnár · '+label,x,z,yOff,w,h,title,
    rotY:2.618149451,viewX:273.45,viewZ:382.96,bg:'#92162f',fg:'#ffffff',mode:'text',
    builtin:true,enabled:true,gable:true,subtitle:'',imageData:'',url:'',glow:false,...defaultScheduleFields('B')
  })),
  // The first plaque has a readable heading. Smaller lines, numbers
  // and the text on the far right plaque are intentionally omitted.
  ...[
    [1,190.49730,314.70764,3.58167,1.74,.42,'ADVOKÁTSKA KANCELÁRIA','ľavá tabuľa'],
    [2,183.48785,327.41228,3.41912,1.52,.40,'','pravá tabuľa']
  ].map(([i,x,z,yOff,w,h,title,name])=>({
    id:'rs_3195_3_'+i,label:'Mlynská 1A · '+name,x,z,yOff,w,h,
    rotY:Math.atan2(-14.5,-8),viewX:x-6.57,viewZ:z-3.62,
    bg:'#e9e7ea',fg:'#24202e',mode:'text',title,subtitle:'',
    builtin:true,enabled:true,gable:true,imageData:'',url:'',glow:false,...defaultScheduleFields('B')
  })),
  // The vertical insert and the fascia above the glazing at Školská 4A
  // can be distinguished in SRF1. No legible artwork is available.
  ...[
    [1,226.15052,347.24607,2.7965,.94,1.52,'bočná tabuľa'],
    [2,221.17851,343.62645,3.9266,10.59,.66,'pás nad výkladmi']
  ].map(([i,x,z,yOff,w,h,title])=>({
    id:'rs_2781_0_'+i,label:'Školská 4A · '+title,x,z,yOff,w,h,
    rotY:Math.atan2(9.1,-12.5),viewX:x+4.71,viewZ:z-6.47,
    bg:'#bfbcc5',fg:'#282227',mode:'text',title:'',subtitle:'',
    builtin:true,enabled:true,gable:true,imageData:'',url:'',glow:false,...defaultScheduleFields('B')
  })),
  // The small plate over the two inner gates is visible in both views.
  // Leave the original words blank pending a legible photograph.
  {id:'rs_2790_4',label:'Školská · dvor pri dielňach',title:'',subtitle:'',
    x:226.33299,z:371.01299,yOff:3.12264,w:2.12,h:.38,rotY:Math.atan2(16.5,9.3),
    viewX:234.17336,viewZ:375.43210,bg:'#a79d9e',fg:'#282227',mode:'text',
    builtin:true,enabled:true,gable:true,imageData:'',url:'',glow:false,...defaultScheduleFields('B')},
  // Six red panels above the #2780 doors and gates in 1776946592.716394.
  // The text cannot be resolved in the available photographs.
  ...[
    [238.54110,391.63833,4.22357],[235.40174,389.83589,4.23190],
    [231.69001,387.70482,4.23782],[228.04766,385.61358,4.23949],
    [224.15381,383.37795,4.23674],[220.31199,381.17219,4.22610]
  ].map(([x,z,yOff],i)=>({
    id:'rs_2780_0_'+(i+1),label:'Q-Service Molnár · dielňa '+(i+1),x,z,yOff,w:2.61,h:.34,
    rotY:Math.atan2(15.1,-26.3),viewX:x+4.98,viewZ:z-8.67,bg:'#92162f',fg:'#ffffff',mode:'text',
    builtin:true,enabled:true,gable:true,title:'',subtitle:'',imageData:'',url:'',glow:false,...defaultScheduleFields('B')
  })),
  ...[...panels2791,...panels3131,jobal2629].map(slot=>({...slot,builtin:true,enabled:true,gable:true,mode:'text',
    imageData:'',url:'',glow:false,...defaultScheduleFields('B')})),
  ...officePanels2795.map(slot=>({...slot,...defaultScheduleFields('B')})),
  {...utilityBanner, ...defaultScheduleFields('B')},
  {...millBanner2171, ...defaultScheduleFields('B')},
  ...[...millBoards,...millFilms,millFascia].map(slot => ({...slot, ...defaultScheduleFields('B')})),
  ...premisesBoards67.map(slot => ({...slot, ...defaultScheduleFields('B')})),
  ...hostinskehoBoards65.map(slot => ({...slot, ...defaultScheduleFields('B')})),
  ...estateBoards67.map(slot => ({...slot, ...defaultScheduleFields('B')})),
  ...roadsideSlots.map(slot => ({...slot, ...defaultScheduleFields('B')})),
];

// The static comparison uses the original frames. Browser storage and
// campaign status must never be embedded in the exported diagrams.
export function surveyedPanels(id){
  return DEFAULT_SLOTS.filter(s=>s.gable&&!officePanel(s.id)&&s.id.startsWith('rs_'+id+'_'))
    .map(({x,z,yOff,rotY,w,h,bg})=>({x,z,yOff,rotY,w,h,bg}));
}

// Preserve narrow signs and plaques when editing adjacent fields.
const minimumWidth=s=>({rs_2781_0_1:.94,rs_2802_3_1:1,rs_2786_1_3:.77,rs_2786_1_4:.48})[s.id]??1.2;
const minimumHeight=s=>String(s.id).startsWith('rs_3195_3_') ? .40 : s.id==='rs_2790_4' ? .38 : String(s.id).startsWith('rs_2780_0_') ? .34 : s.id==='rs_2786_1_2' ? .26 : .6;

// Version 2 stored every slot when any single ad changed. Only these four
// templates were visible by default. Keep the old anchors for comparison
// even if a newer building model moves the corresponding blank ad space.
const legacyPlacements = new Map([
  ['hekschov', { x:-398.78, z:-110.50, yOff:3.7, rotY:.619, w:8.6, h:1.35, viewX:-386, viewZ:-95 }],
  ['cierny_orol', { x:-395.59, z:-82.55, yOff:4.55, rotY:2.2617, w:10.6, h:1.55, viewX:-378, viewZ:-92 }],
  ['hatvaniho_imm', { x:-421.3, z:-129.9, yOff:4.35, rotY:-.952, w:8.4, h:1.25, viewX:-431, viewZ:-122 }],
  ['teatrium_rsnet', { x:-93.8, z:428.8, yOff:4.12, rotY:.963, w:9.2, h:1.25, viewX:-82, viewZ:438 }],
]);

function isUnchangedDemo(slot, invoices) {
  const placement = legacyPlacements.get(slot?.id);
  if (!placement || !slot.enabled || invoices.some(inv => inv?.slotId === slot.id)) return false;
  const template = DEFAULT_SLOTS.find(s => s.id === slot.id);
  const legacy = { ...template, ...placement, enabled: true };
  const keys = Object.keys(legacy);
  // Keep partial records and any extra campaign, artwork or billing fields.
  return keys.length === Object.keys(slot).length && keys.every(k => slot[k] === legacy[k]);
}

// Register only the sign, never the surrounding facade. An uploaded
// graphic or edited text takes precedence over these atlas rectangles.
const atlasPanels=new Map([
  ['rs_1038_2',['#1b6e55',22,887,107,39,18]],
  // The two Jánošíkova signs have separate owners' controls. Keep the
  // dark gap out of both crops and the adjacent windows out of all five.
  ['rs_2202_1_upper',['#e1e3e7',7,1388,1625,113,104]],
  ['rs_2202_1_lower',['#344861',7,1388,1737,112,31]],
  ['rs_2381_22',['#e2dfd9',6,1123,289,115,202]],
  ['rs_4711_1',['#e6e5e3',7,1830,1397,138,35]],
  ['rs_4605_16',['#ebe6eb',7,1737,836,117,115]],
  [millBanner2171.id,[millBanner2171.bg,10,41,1364,65,47]]
]);

function makeTextBannerTexture(title, subtitle, bg, fg) {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 256;
  const ctx = cv.getContext('2d');

  // Rich subtle gradient background + crisp frame
  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, bg || '#111827');
  grad.addColorStop(1, bg || '#111827');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle metallic highlight bar at top
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(0, 0, 1024, 18);

  // Crisp border frame
  ctx.strokeStyle = fg || '#ffffff';
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 1004, 236);
  ctx.globalAlpha = 1.0;

  ctx.fillStyle = fg || '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const mainText = (title || 'VAŠA REKLAMA').trim();
  const subText = (subtitle || '').trim();
  let fontSize = mainText.length > 26 ? 56 : mainText.length > 18 ? 70 : 84;
  ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif`;
  while (ctx.measureText(mainText).width > 940 && fontSize > 32) {
    fontSize -= 4;
    ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif`;
  }
  ctx.fillText(mainText, 512, subText ? 104 : 130);

  if (subText) {
    let subSize = 34;
    ctx.font = `600 ${subSize}px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif`;
    while (ctx.measureText(subText).width > 920 && subSize > 20) {
      subSize -= 2;
      ctx.font = `600 ${subSize}px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif`;
    }
    ctx.globalAlpha = 0.90;
    ctx.fillText(subText, 512, 184);
    ctx.globalAlpha = 1.0;
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function mergeLoadedSlots(loadedSlots, base = DEFAULT_SLOTS) {
  if (!Array.isArray(loadedSlots)) return base.map(s => ({ ...s }));
  const byId = new Map(base.map((s) => [s.id, { ...s }]));
  for (const item of loadedSlots) {
    if (!item || !item.id) continue;
    if (byId.has(item.id)) {
      byId.set(item.id, { ...byId.get(item.id), ...item });
    } else {
      byId.set(item.id, { ...defaultScheduleFields('C'), ...item, builtin: false });
    }
  }
  return Array.from(byId.values());
}

async function loadCampaign(invoices) {
  let slots = DEFAULT_SLOTS.map(s => ({ ...s }));
  try {
    const res = await fetch('/data/rs-ads.json?v=27', { cache: 'no-cache' });
    if (res.ok) {
      const pub = await res.json();
      slots = mergeLoadedSlots(pub.slots || pub);
    }
  } catch {
    // Optional public file
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Migrate only old local snapshots in memory. A subsequent edit
      // saves version 3, so explicit reactivation survives future loads.
      const local = parsed.version === 2 && Array.isArray(parsed.slots)
        ? parsed.slots.filter(s => !isUnchangedDemo(s, invoices))
        : parsed.slots || parsed;
      slots = mergeLoadedSlots(local, slots);
    }
  } catch {
    // Ignore corrupt storage
  }
  return slots;
}

// Both modes use the same positions, visibility gates, textures and lighting.
// No editor, billing controls or input listeners are installed by this layer.
function createAdLayer({scene, dem, billing, artwork, repaint = () => {}}) {
  const adGroup = new THREE.Group();
  adGroup.name = 'AdStudioRoot';
  scene.add(adGroup);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e242d, roughness: 0.35, metalness: 0.72 });
  const backingMat = new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.65, metalness: 0.3 });

  const meshMap = new Map(); // id -> { group, faceMesh, frameMesh, slot }
  let isNightMode = false;

  // Several gables use atlas 7. Decode it once per batch, retain just
  // their small canvases and recheck the active material on completion.
  const loading=new Map();
  function loadPanels(index,paint){
    const pending=loading.get(index);
    if(pending){pending.push(paint);return;}
    const queue=[paint],img=new Image();
    loading.set(index,queue);
    img.onload=()=>{
      loading.delete(index);
      if(img.naturalWidth===2048&&img.naturalHeight===2048)for(const draw of queue)draw(img);
    };
    img.onerror=()=>loading.delete(index);
    img.src='/textures/scan-atlases/atlas_'+index+'.jpg?v=32';
  }

  function rebuildSlotMesh(slot) {
    const old = meshMap.get(slot.id);
    if (old) {
      adGroup.remove(old.group);
      old.group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material && obj.material !== frameMat && obj.material !== backingMat) {
          if (obj.material.map) obj.material.map.dispose();
          obj.material.dispose();
        }
      });
      meshMap.delete(slot.id);
    }

    // Automatic time-frame & billing visibility gate!
    // Expired, not-yet-started, disabled, or unpaid-gated banners are automatically removed from the 3D building.
    const status = billing.evaluateSlot(slot);
    if (!status.visible) return;

    const grp = new THREE.Group();
    const baseY = dem.heightAt(slot.x, slot.z);
    grp.position.set(slot.x, baseY + (Number(slot.yOff) || 4.0), slot.z);
    grp.rotation.y = Number(slot.rotY) || 0;

    const w = Math.max(minimumWidth(slot), Math.min(28, Number(slot.w) || 8.0));
    const h = Math.max(minimumHeight(slot), Math.min(14, Number(slot.h) || 2.0));

    const board = slot.roadside && roadsideGeometry(slot,w,h,dem);
    // On Nová the two 66 cm banners share a thin horizontal seam.
    const panelSource=atlasPanels.get(slot.id);
    const inset = novaMounted74(slot.id)||slot.id==='rs_1127_0'||slot.id==='rs_2802_3_1'||slot.id===millFascia.id||slot.id==='rs_2801_0'||slot.id==='rs_2800_6'||slot.id==='rs_2800_5'||slot.id==='rs_2792_3'||String(slot.id).startsWith('rs_3195_3_')||String(slot.id).startsWith('rs_2781_0_')||slot.id==='rs_2790_4'||String(slot.id).startsWith('rs_2780_0_')||String(slot.id).startsWith('rs_2786_1_')||panelSource ? .015 : .12;
    // Adhesive films are bonded to the panes inside their recesses.
    const office=officePanel(slot.id);
    const film=office||slot.id===jobal2629.id||panels3131.some(q=>q.id===slot.id)||panels2791.some(q=>q.id===slot.id)||millFilms.some(q=>q.id===slot.id);
    if(!film){
      const housing = new THREE.Mesh(board?.frame ?? new THREE.BoxGeometry(w + 2*inset, h + 2*inset, 0.16), frameMat);
      housing.position.z = board ? 0 : -0.06;
      housing.castShadow = true;
      grp.add(housing);

      if (!board) {
        const back = new THREE.Mesh(new THREE.PlaneGeometry(w + 1.5*inset, h + 1.5*inset), backingMat);
        back.position.z = -0.15;
        back.rotation.y = Math.PI;
        grp.add(back);
      }
    }

    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.38,
      metalness: 0.04,
      emissive: new THREE.Color(slot.glow ? 0xffffff : 0x000000),
      emissiveIntensity: slot.glow ? (isNightMode ? 0.95 : 0.22) : 0.0,
    });

    const applyTex = (tex) => {
      if (!tex) return;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      faceMat.map = tex;
      if (slot.glow) faceMat.emissiveMap = tex;
      faceMat.needsUpdate = true;
      repaint();
    };

    const graphic = artwork.get(slot.id) || (slot.mode === 'image' && slot.imageData);
    const vacant = (!!board || slot.gable) && !graphic && !slot.title?.trim() && !slot.subtitle?.trim();
    if (vacant || (!graphic && typeof document === 'undefined')) {
      if(slot.id==='rs_2802_3_1'&&slot.bg==='#bd9e37'){
        // Three yellow strips separated by pale rows. No readable copy.
        const pixels=Array.from('100001100011',s=>s==='1'?[189,158,55,255]:[190,185,173,255]);
        const tex=new THREE.DataTexture(new Uint8Array(pixels.flat()),1,pixels.length);
        tex.colorSpace=THREE.SRGBColorSpace;
        tex.needsUpdate=true;
        faceMat.map=tex;
      }else if(slot.id==='rs_2774_12'&&slot.bg==='#231b32'){
        const tex=new THREE.DataTexture(new Uint8Array([35,27,50,255,140,41,83,255]),2,1);
        tex.colorSpace=THREE.SRGBColorSpace;
        tex.needsUpdate=true;
        faceMat.map=tex;
      }else if(panelSource&&slot.bg===panelSource[0]&&typeof document!=='undefined'){
        const [,index,x,y,width,height]=panelSource;
        faceMat.color.set(slot.bg);
        loadPanels(index,img=>{
          if(meshMap.get(slot.id)?.faceMat!==faceMat)return;
          const panel=document.createElement('canvas');
          panel.width=width;panel.height=height;
          const ctx=panel.getContext('2d');
          if(!ctx)return;
          ctx.drawImage(img,x,y,width,height,0,0,width,height);
          faceMat.color.set(0xffffff);
          applyTex(new THREE.CanvasTexture(panel));
        });
      }else faceMat.color.set(slot.bg);
      faceMat.roughness = .78;
    } else if (graphic) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (meshMap.get(slot.id)?.faceMat !== faceMat) return;
        const tex = new THREE.Texture(img);
        tex.needsUpdate = true;
        applyTex(tex);
      };
      img.onerror = () => {
        if (meshMap.get(slot.id)?.faceMat !== faceMat) return;
        applyTex(makeTextBannerTexture(slot.title || slot.label, 'Nepodarilo sa načítať obrázok', slot.bg, slot.fg));
      };
      img.src = graphic;
    } else {
      const painted=jobalPaint(slot);
      if(painted){faceMat.alphaTest=.35;faceMat.roughness=.85;}
      const originalFilm=painted||panel3131(slot)||sfosPanel(slot)||(film&&!office&&millFilmCanvas(slot));
      if(originalFilm)applyTex(new THREE.CanvasTexture(originalFilm));
      else if ((board || slot.gable) && !slot.title?.trim()) {
        applyTex(makeTextBannerTexture(slot.subtitle, '', slot.bg, slot.fg));
      } else {
        applyTex(makeTextBannerTexture(slot.title, slot.subtitle, slot.bg, slot.fg));
      }
    }

    // Original artwork at the office is already in the registered
    // facade photograph. Keep the empty surface raycastable in the
    // editor and draw it only when the owner supplies a replacement.
    if(office&&vacant)faceMat.visible=false;
    const geometry=office ? officeArtwork(slot.id,w,h) : board?.face ?? new THREE.PlaneGeometry(w,h);
    const faceMesh = new THREE.Mesh(geometry, faceMat);
    faceMesh.position.z = board || film ? 0 : 0.035;
    faceMesh.userData.vacant = vacant;
    faceMesh.userData.adSlotId = slot.id;
    faceMesh.userData.adLabel = slot.label || ''; // v66 measurement
    grp.add(faceMesh);

    adGroup.add(grp);
    meshMap.set(slot.id, { group: grp, faceMesh, faceMat, slot });
  }

  function setNight(flag) {
    isNightMode = !!flag;
    for (const { faceMat, slot } of meshMap.values()) {
      faceMat.emissiveIntensity = slot.glow ? (isNightMode ? 0.95 : 0.22) : 0.0;
    }
  }

  function refreshVisibility(slots) {
    let changed = false;
    for (const s of slots) {
      const shouldShow = billing.evaluateSlot(s).visible;
      const isShown = meshMap.has(s.id);
      if (shouldShow !== isShown) {
        rebuildSlotMesh(s);
        changed = true;
      }
    }
    return changed;
  }

  return {meshMap, rebuildSlotMesh, setNight, refreshVisibility};
}

export function createTourBoards({scene, dem, repaint}) {
  const {config, invoices} = readBillingState();
  const billing = {evaluateSlot: slot => evaluateSlotSchedule(slot, todayIso(), invoices, config)};
  const artwork = new Map();
  const layer = createAdLayer({scene, dem, billing, artwork, repaint});
  let timer, closed = false;
  const ready = Promise.all([loadCampaign(invoices), readTourArtwork()]).then(([slots, saved]) => {
    if (closed) return;
    for (const [id, art] of saved) artwork.set(id, art);
    const refresh = () => {
      if (layer.refreshVisibility(slots)) repaint();
    };
    refresh();
    timer = setInterval(refresh, 60000);
  });
  return {setNight: layer.setNight, ready, dispose() {
    closed = true;
    clearInterval(timer);
  }};
}

export function createAdStudio({ scene, camera, canvas, dem, raycastRoots, onTeleport, onToast }) {
  let slots = DEFAULT_SLOTS.map((s) => ({ ...s }));
  let selectedId = slots[0].id;
  let panelOpen = false;
  let panelMode = 'simple';
  let placingMode = false;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  // DOM refs
  const panelEl = document.getElementById('ad-studio-panel');
  const placeBannerEl = document.getElementById('ad-place-banner');
  const slotListEl = document.getElementById('ad-slot-list');
  const offerCardEl = document.getElementById('ad-offer-card');
  const offerTitleEl = document.getElementById('ad-offer-title');
  const offerSubEl = document.getElementById('ad-offer-sub');
  const offerLinkEl = document.getElementById('ad-offer-link');
  const offerEditBtn = document.getElementById('ad-offer-edit');
  let activeOfferSlotId = null;
  // v66 measurement: a visitor following an ad's link counts as a click on that surface
  offerLinkEl?.addEventListener('click', () => {
    if (activeOfferSlotId) window.dispatchEvent(new CustomEvent('gta-rs-ad-click', { detail: { slotId: activeOfferSlotId } }));
  });

  const inpEnabled = document.getElementById('ad-enabled');
  const inpLabel = document.getElementById('ad-label');
  const inpMode = document.getElementById('ad-mode');
  const grpText = document.getElementById('ad-group-text');
  const grpImage = document.getElementById('ad-group-image');
  const inpTitle = document.getElementById('ad-title');
  const inpSub = document.getElementById('ad-subtitle');
  const inpBg = document.getElementById('ad-bg');
  const inpFg = document.getElementById('ad-fg');
  const inpGlow = document.getElementById('ad-glow');
  const inpImgUrl = document.getElementById('ad-img-url');
  const inpImgFile = document.getElementById('ad-img-file');
  const inpUrl = document.getElementById('ad-link-url');
  const inpW = document.getElementById('ad-w');
  const inpH = document.getElementById('ad-h');
  const inpY = document.getElementById('ad-y');
  const sliders = [inpW, inpH, inpY].map(input => ({input,step:input.step,max:input.max,min:input.min}));
  const valW = document.getElementById('ad-w-val');
  const valH = document.getElementById('ad-h-val');
  const valY = document.getElementById('ad-y-val');
  const btnDelete = document.getElementById('ad-btn-delete');
  const presetsWrap = document.getElementById('ad-color-presets');

  // Schedule & Client Billing DOM refs
  const inpSchedEnabled = document.getElementById('ad-sched-enabled');
  const grpSchedDates = document.getElementById('ad-sched-dates');
  const inpStartDate = document.getElementById('ad-start-date');
  const inpEndDate = document.getElementById('ad-end-date');
  const elSchedStatus = document.getElementById('ad-sched-status');
  const inpClientName = document.getElementById('ad-client-name');
  const inpClientIco = document.getElementById('ad-client-ico');
  const inpClientEmail = document.getElementById('ad-client-email');
  const inpClientAddress = document.getElementById('ad-client-address');
  const inpCustomPrice = document.getElementById('ad-custom-price');
  const elPriceSummary = document.getElementById('ad-price-summary');

  function getSelected() {
    return slots.find((s) => s.id === selectedId) || slots[0];
  }

  function saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, slots }));
    } catch {
      // Ignore quota exceeded gracefully
    }
  }

  const billing = createBillingManager({
    getSlots: () => slots,
    onSelectSlot: (slotId) => {
      selectedId = slotId;
      setOpen(true);
      syncFormFromSelected();
      renderSlotList();
    },
    onSlotsChanged: () => {
      rebuildAll();
      syncFormFromSelected();
      saveLocal();
    },
    onToast,
  });

  const artwork = createBillboardStudio({
    panel:panelEl, canvas, list:slotListEl, selected:getSelected, all:() => slots,
    select(id) {
      selectedId = id;
      syncFormFromSelected();
      renderSlotList();
    },
    hit(x,y) {
      const r = canvas.getBoundingClientRect();
      pointerNdc.set(2*(x-r.left)/r.width-1, 1-2*(y-r.top)/r.height);
      raycaster.setFromCamera(pointerNdc,camera);
      const [hit] = raycaster.intersectObjects(Array.from(meshMap.values(), m => m.faceMesh),false);
      if (hit && hit.distance<120) return hit.object.userData.adSlotId;
    },
    apply(slot,enabled) {
      slot.enabled = enabled;
      rebuildSlotMesh(slot);
      syncFormFromSelected();
      renderSlotList();
      saveLocal();
      return billing.evaluateSlot(slot).visible;
    },
  });

  const {meshMap, rebuildSlotMesh, setNight, refreshVisibility} = createAdLayer({scene, dem, billing, artwork});

  function rebuildAll() {
    for (const s of slots) rebuildSlotMesh(s);
    renderSlotList();
    billing.renderModal();
  }

  function renderSlotList() {
    if (!slotListEl) return;
    const offset = slotListEl.scrollTop;
    slotListEl.innerHTML = '';
    for (const s of slots) {
      const st = billing.evaluateSlot(s);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ad-slot-item${s.id === selectedId ? ' active' : ''}${st.visible ? ' on' : ''}`;
      const dotCls =
        st.state === 'active' || st.state === 'always'
          ? 'on'
          : st.state === 'expiring'
          ? 'warn'
          : st.state === 'scheduled'
          ? 'sched'
          : st.state === 'expired' || st.state === 'unpaid'
          ? 'exp'
          : '';
      const tagHtml = st.shortLabel ? `<span class="ad-slot-tag ${dotCls}">${st.shortLabel}</span>` : '';
      btn.innerHTML = `<span class="ad-dot ${dotCls}"></span><span class="ad-slot-name"></span>${tagHtml}`;
      btn.dataset.slot = s.id;
      btn.querySelector('.ad-slot-name').textContent = s.label;
      btn.addEventListener('click', () => {
        selectedId = s.id;
        syncFormFromSelected();
        renderSlotList();
      });
      slotListEl.appendChild(btn);
    }
    slotListEl.scrollTop = offset;
  }

  function updateScheduleAndPriceUI(s) {
    if (!s) return;
    const st = billing.evaluateSlot(s);
    if (elSchedStatus) {
      elSchedStatus.textContent = st.label;
      elSchedStatus.className = `ad-sched-status st-${st.state}`;
    }
    if (elPriceSummary) {
      const pr = billing.calculatePrice(s);
      const discText = pr.discountPct ? ` • zľava −${pr.discountPct} %` : '';
      const ledText = pr.ledMonthly > 0 ? ` (vr. LED +${pr.ledMonthly} €)` : '';
      elPriceSummary.innerHTML = `
        <div class="ad-price-top">
          <span>${pr.zone.name} • ${pr.days} dní${discText}</span>
          <strong>${formatEur(pr.gross)} s DPH</strong>
        </div>
        <div class="ad-price-sub">
          Základ ${formatEur(pr.net)} + DPH ${pr.vatRate} % (${formatEur(pr.vat)}) • ${formatEur(pr.totalMonthly)}/mes${ledText}
        </div>
      `;
    }
  }

  function syncFormFromSelected() {
    artwork.sync();
    const s = getSelected();
    if (!s || !inpLabel) return;
    inpEnabled.checked = !!s.enabled;
    inpLabel.value = s.label || '';
    inpMode.value = s.mode || 'text';
    grpText.classList.toggle('hidden', s.mode === 'image');
    grpImage.classList.toggle('hidden', s.mode !== 'image');
    inpTitle.value = s.title || '';
    inpSub.value = s.subtitle || '';
    inpBg.value = s.bg || '#111827';
    inpFg.value = s.fg || '#ffffff';
    inpGlow.checked = !!s.glow;
    inpImgUrl.value = (s.imageData && !s.imageData.startsWith('data:')) ? s.imageData : '';
    inpUrl.value = s.url || '';
    // Match the limits of the mesh. Otherwise an unrelated label edit
    // raises the amfi gate and #2357, or widens the vertical sign at #2774.
    for (const {input,step,max,min} of sliders) {
      if(s.gable){
        input.min = input === inpH ? String(minimumHeight(s)) : input === inpW ? String(minimumWidth(s)) : '1';
        input.max = input === inpH ? '14' : input === inpW ? '28' : max;
        input.step = input === inpY ? '0.000001' : '0.001';
      }else{
        input.min = min;
        input.max = max;
        input.step = step;
      }
    }
    inpW.value = String(s.w ?? 8.0);
    inpH.value = String(s.h ?? 1.8);
    inpY.value = String(s.yOff ?? 4.2);
    valW.textContent = `${Number(inpW.value).toFixed(1)} m`;
    valH.textContent = `${Number(inpH.value).toFixed(1)} m`;
    valY.textContent = `${Number(inpY.value).toFixed(1)} m`;
    btnDelete.classList.toggle('hidden', !!s.builtin);

    // Schedule & Client fields
    if (inpSchedEnabled) inpSchedEnabled.checked = !!s.scheduleEnabled;
    grpSchedDates?.classList.toggle('hidden', !s.scheduleEnabled);
    if (inpStartDate) inpStartDate.value = s.startDate || todayIso();
    if (inpEndDate) inpEndDate.value = s.endDate || addMonthsIso(s.startDate || todayIso(), 1);
    if (inpClientName) inpClientName.value = s.clientName || '';
    if (inpClientIco) inpClientIco.value = s.clientIco || '';
    if (inpClientEmail) inpClientEmail.value = s.clientEmail || '';
    if (inpClientAddress) inpClientAddress.value = s.clientAddress || '';
    if (inpCustomPrice) inpCustomPrice.value = s.customMonthlyPrice > 0 ? String(s.customMonthlyPrice) : '';
    updateScheduleAndPriceUI(s);
  }

  function applyFormChange(autoEnable = false) {
    const s = getSelected();
    if (!s) return;
    if (autoEnable && !s.enabled) {
      s.enabled = true;
      inpEnabled.checked = true;
    } else {
      s.enabled = inpEnabled.checked;
    }
    s.label = inpLabel.value.trim() || s.label;
    s.mode = inpMode.value;
    grpText.classList.toggle('hidden', s.mode === 'image');
    grpImage.classList.toggle('hidden', s.mode !== 'image');
    s.title = inpTitle.value;
    s.subtitle = inpSub.value;
    s.bg = inpBg.value;
    s.fg = inpFg.value;
    s.glow = inpGlow.checked;
    if (s.mode === 'image' && inpImgUrl.value.trim()) {
      s.imageData = inpImgUrl.value.trim();
    }
    s.url = inpUrl.value.trim();
    s.w = parseFloat(inpW.value) || 8.0;
    s.h = parseFloat(inpH.value) || 1.8;
    s.yOff = parseFloat(inpY.value) || 4.2;
    valW.textContent = `${s.w.toFixed(1)} m`;
    valH.textContent = `${s.h.toFixed(1)} m`;
    valY.textContent = `${s.yOff.toFixed(1)} m`;

    // Schedule & Client fields
    if (inpSchedEnabled) {
      s.scheduleEnabled = inpSchedEnabled.checked;
      grpSchedDates?.classList.toggle('hidden', !s.scheduleEnabled);
      if (s.scheduleEnabled) {
        s.startDate = inpStartDate?.value || s.startDate || todayIso();
        s.endDate = inpEndDate?.value || s.endDate || addMonthsIso(s.startDate, 1);
        if (s.endDate < s.startDate) {
          s.endDate = addDaysIso(s.startDate, 1);
          if (inpEndDate) inpEndDate.value = s.endDate;
        }
      }
    }
    if (inpClientName) s.clientName = inpClientName.value;
    if (inpClientIco) s.clientIco = inpClientIco.value;
    if (inpClientEmail) s.clientEmail = inpClientEmail.value;
    if (inpClientAddress) s.clientAddress = inpClientAddress.value;
    if (inpCustomPrice) s.customMonthlyPrice = Math.max(0, parseFloat(inpCustomPrice.value) || 0);

    rebuildSlotMesh(s);
    renderSlotList();
    updateScheduleAndPriceUI(s);
    billing.renderModal();
    saveLocal();
  }

  function setPlacingMode(flag) {
    placingMode = !!flag;
    placeBannerEl?.classList.toggle('hidden', !placingMode);
    document.body.classList.toggle('ad-placing', placingMode);
    canvas.style.cursor = placingMode ? 'crosshair' : '';
    if (placingMode) {
      onToast?.('Klikni na ľubovoľnú stenu budovy v Rimavskej Sobote pre vloženie nápisu (Esc = zrušiť)', 3.6);
    }
  }

  function setPanelMode(mode = 'simple') {
    panelMode = ['admin','pro'].includes(mode) ? mode : 'simple';
    setPlacingMode(false);
    panelEl.classList.toggle('ad-mode-admin', panelMode === 'admin');
    artwork.sync();
    panelEl?.classList.toggle('ad-mode-simple', panelMode === 'simple');
    panelEl?.classList.toggle('ad-mode-pro', panelMode === 'pro');
    document.querySelectorAll('.ad-seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.admode === panelMode);
    });
  }
  setPanelMode('simple');
  document.querySelectorAll('.ad-seg-btn').forEach((b) => {
    b.addEventListener('click', () => setPanelMode(b.dataset.admode));
  });

  function setOpen(flag, modeOverride = null) {
    panelOpen = !!flag;
    if (modeOverride) setPanelMode(modeOverride);
    panelEl?.classList.toggle('hidden', !panelOpen);
    document.body.classList.toggle('ad-studio-open', panelOpen);
    document.getElementById('tb-ads')?.classList.toggle('active-pill', panelOpen);
    if (!panelOpen) { setPlacingMode(false); artwork.sync(); }
    if (panelOpen) {
      offerCardEl?.classList.add('hidden');
      syncFormFromSelected();
      renderSlotList();
    }
  }

  // Build color preset chips
  if (presetsWrap) {
    presetsWrap.innerHTML = '';
    for (const pr of COLOR_PRESETS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ad-preset-chip';
      b.style.background = pr.bg;
      b.style.color = pr.fg;
      b.textContent = pr.name;
      b.addEventListener('click', () => {
        inpBg.value = pr.bg;
        inpFg.value = pr.fg;
        applyFormChange(true);
      });
      presetsWrap.appendChild(b);
    }
  }

  // Bind editor form listeners
  inpEnabled?.addEventListener('change', () => applyFormChange(false));
  inpLabel?.addEventListener('input', () => applyFormChange(false));
  inpMode?.addEventListener('change', () => applyFormChange(true));
  inpTitle?.addEventListener('input', () => applyFormChange(true));
  inpSub?.addEventListener('input', () => applyFormChange(true));
  inpBg?.addEventListener('input', () => applyFormChange(true));
  inpFg?.addEventListener('input', () => applyFormChange(true));
  inpGlow?.addEventListener('change', () => applyFormChange(true));
  inpImgUrl?.addEventListener('change', () => {
    const s = getSelected();
    if (s && inpImgUrl.value.trim()) {
      s.imageData = inpImgUrl.value.trim();
      s.mode = 'image';
      inpMode.value = 'image';
      applyFormChange(true);
    }
  });
  inpUrl?.addEventListener('input', () => applyFormChange(false));
  inpW?.addEventListener('input', () => applyFormChange(true));
  inpH?.addEventListener('input', () => applyFormChange(true));
  inpY?.addEventListener('input', () => applyFormChange(true));

  // Schedule & Client billing listeners
  inpSchedEnabled?.addEventListener('change', () => {
    const s = getSelected();
    if (s && inpSchedEnabled.checked) {
      if (!s.startDate) s.startDate = todayIso();
      if (!s.endDate || s.endDate < s.startDate) s.endDate = addMonthsIso(s.startDate, 1);
      if (inpStartDate) inpStartDate.value = s.startDate;
      if (inpEndDate) inpEndDate.value = s.endDate;
    }
    applyFormChange(false);
  });
  inpStartDate?.addEventListener('change', () => applyFormChange(false));
  inpEndDate?.addEventListener('change', () => applyFormChange(false));
  inpClientName?.addEventListener('input', () => applyFormChange(false));
  inpClientIco?.addEventListener('input', () => applyFormChange(false));
  inpClientEmail?.addEventListener('input', () => applyFormChange(false));
  inpClientAddress?.addEventListener('input', () => applyFormChange(false));
  inpCustomPrice?.addEventListener('input', () => applyFormChange(false));

  // Quick duration preset buttons (7 dní, 1 mes., 3 mes., 1 rok, Bez limitu)
  document.querySelectorAll('.ad-dur-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = getSelected();
      if (!s) return;
      const mode = btn.dataset.dur;
      const start = todayIso();
      if (mode === 'unlimited') {
        s.scheduleEnabled = false;
      } else {
        s.enabled = true;
        s.scheduleEnabled = true;
        s.startDate = start;
        if (mode === '7d') s.endDate = addDaysIso(start, 7);
        else if (mode === '1m') s.endDate = addMonthsIso(start, 1);
        else if (mode === '3m') s.endDate = addMonthsIso(start, 3);
        else if (mode === '1y') s.endDate = addMonthsIso(start, 12);
      }
      syncFormFromSelected();
      rebuildSlotMesh(s);
      renderSlotList();
      billing.renderModal();
      saveLocal();
      onToast?.(
        mode === 'unlimited'
          ? 'Časový limit odstránený (banner svieti trvalo)'
          : `Časový rámec nastavený: ${formatSkDate(s.startDate)} – ${formatSkDate(s.endDate)}`
      );
    });
  });

  // 1-click Create Invoice directly from the banner editor
  document.getElementById('ad-btn-invoice')?.addEventListener('click', () => {
    const s = getSelected();
    if (!s) return;
    const inv = billing.createInvoiceForSlot(s);
    if (inv) {
      syncFormFromSelected();
      billing.setModalOpen(true, 'invoices');
    }
  });

  // Open full Billing & Invoices modal
  document.getElementById('ad-btn-billing')?.addEventListener('click', () => {
    billing.setModalOpen(true, 'invoices');
  });

  // Image file upload -> crisp auto-resized JPEG dataURL saved right into campaign!
  inpImgFile?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1024;
        const maxH = 512;
        let tw = img.width;
        let th = img.height;
        const scale = Math.min(1, maxW / tw, maxH / th);
        tw = Math.max(64, Math.round(tw * scale));
        th = Math.max(64, Math.round(th * scale));
        const c = document.createElement('canvas');
        const s = getSelected();
        if (s) {
          if (s.gable && s.builtin) {
            // Keep the installed frame fixed for the ordinary file picker,
            // just as when dropping art onto it in the owner editor.
            const ratio = Math.max(minimumWidth(s), Math.min(28, Number(s.w)||8)) / Math.max(minimumHeight(s), Math.min(14, Number(s.h)||2));
            const fit=layoutImage(ratio,img.width,img.height,false);
            c.width=fit.w; c.height=fit.h;
            const ctx=c.getContext('2d');
            ctx.fillStyle=s.bg;
            ctx.fillRect(0,0,c.width,c.height);
            ctx.drawImage(img,fit.x,fit.y,fit.iw,fit.ih);
          } else {
            c.width = tw; c.height = th;
            c.getContext('2d').drawImage(img, 0, 0, tw, th);
            s.h = Number(Math.max(0.8, Math.min(8.0, s.w * (th / tw))).toFixed(1));
          }
          s.imageData = c.toDataURL('image/jpeg', 0.86);
          s.mode = 'image';
          s.enabled = true;
          syncFormFromSelected();
          rebuildSlotMesh(s);
          renderSlotList();
          saveLocal();
          onToast?.(`Banner "${file.name}" nahratý na budovu!`);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    inpImgFile.value = '';
  });

  // Action buttons
  document.getElementById('ad-btn-close')?.addEventListener('click', () => setOpen(false));
  document.getElementById('ad-btn-place')?.addEventListener('click', () => setPlacingMode(!placingMode));
  document.getElementById('ad-btn-cancel-place')?.addEventListener('click', () => setPlacingMode(false));

  document.getElementById('ad-btn-goto')?.addEventListener('click', () => {
    const s = getSelected();
    if (!s) return;
    const vx = s.viewX ?? (s.x + Math.sin(s.rotY) * 14);
    const vz = s.viewZ ?? (s.z + Math.cos(s.rotY) * 14);
    const heading = Math.atan2(s.x - vx, s.z - vz);
    onTeleport?.(vx, vz, s.label, heading);
  });

  btnDelete?.addEventListener('click', () => {
    const s = getSelected();
    if (!s || s.builtin) return;
    s.enabled = false;
    rebuildSlotMesh(s);
    slots = slots.filter((x) => x.id !== s.id);
    selectedId = slots[0].id;
    syncFormFromSelected();
    renderSlotList();
    billing.renderModal();
    saveLocal();
    onToast?.('3D nápis bol odstránený');
  });

  // Export campaign + billing JSON
  document.getElementById('ad-btn-export')?.addEventListener('click', () => {
    const payload = {
      version: 2,
      city: 'Rimavská Sobota',
      slots: slots.map(s => artwork.get(s.id) ? {...s, mode:'image',imageData:artwork.get(s.id)} : s),
      billing: billing.exportPayload(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'rimavska-sobota-reklamy.json';
    a.click();
    URL.revokeObjectURL(a.href);
    onToast?.('Kampaň + faktúry exportované do rimavska-sobota-reklamy.json');
  });

  // Import campaign + billing JSON
  const inpImport = document.getElementById('ad-import-file');
  document.getElementById('ad-btn-import')?.addEventListener('click', () => inpImport?.click());
  inpImport?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        slots = mergeLoadedSlots(parsed.slots || parsed);
        if (parsed.billing) billing.importPayload(parsed.billing);
        selectedId = slots[0].id;
        rebuildAll();
        syncFormFromSelected();
        saveLocal();
        onToast?.('Reklamná kampaň aj fakturácia úspešne načítané!');
      } catch {
        onToast?.('Chybný JSON súbor kampane');
      }
    };
    reader.readAsText(file);
    inpImport.value = '';
  });

  // Reset all
  document.getElementById('ad-btn-reset')?.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    for (const s of slots) { s.enabled = false; rebuildSlotMesh(s); }
    slots = DEFAULT_SLOTS.map((s) => ({ ...s }));
    selectedId = slots[0].id;
    billing.resetAll();
    rebuildAll();
    syncFormFromSelected();
    onToast?.('Všetky reklamné plochy aj faktúry zresetované');
  });

  document.getElementById('ad-offer-close')?.addEventListener('click', () => {
    offerCardEl?.classList.add('hidden');
  });
  offerEditBtn?.addEventListener('click', () => {
    if (activeOfferSlotId) selectedId = activeOfferSlotId;
    offerCardEl?.classList.add('hidden');
    setOpen(true);
  });

  // 3D Canvas Click Handler:
  //  - In Placing Mode: Raycast ANY of the 5,664 Rimavská Sobota building walls & snap a new 3D banner!
  //  - In Play Mode: Clicking an active banner opens its client offer card (or selects it if AdStudio is open)!
  function handleCanvasClick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);

    if (placingMode) {
      const hits = raycaster.intersectObjects(raycastRoots, true);
      // Find first vertical-ish building wall hit (avoid flat ground / sky!)
      const wallHit = hits.find((h) => {
        if (!h.face || h.distance > 180) return false;
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize();
        return Math.abs(n.y) < 0.45;
      });
      if (!wallHit) {
        onToast?.('Klikni priamo na zvislú stenu budovy (nie na zem alebo oblohu)');
        return true;
      }
      const n = wallHit.face.normal.clone().transformDirection(wallHit.object.matrixWorld).normalize();
      const px = wallHit.point.x + n.x * 0.22;
      const pz = wallHit.point.z + n.z * 0.22;
      const groundY = dem.heightAt(px, pz);
      const yOff = Math.max(1.8, Math.min(28.0, wallHit.point.y - groundY));
      const rotY = Math.atan2(n.x, n.z);

      const id = `custom_${Date.now()}`;
      const num = slots.filter((s) => !s.builtin).length + 1;
      const start = todayIso();
      const newSlot = {
        id,
        label: `Vlastný banner #${num}`,
        builtin: false,
        enabled: true,
        x: Number(px.toFixed(2)),
        z: Number(pz.toFixed(2)),
        yOff: Number(yOff.toFixed(1)),
        rotY: Number(rotY.toFixed(3)),
        w: 6.4,
        h: 2.2,
        viewX: Number((px + n.x * 13).toFixed(1)),
        viewZ: Number((pz + n.z * 13).toFixed(1)),
        mode: 'text',
        title: 'VAŠA FIRMA • RIMAVSKÁ SOBOTA',
        subtitle: 'Uprav tento nápis alebo nahraj vlastný banner vpravo',
        bg: '#111827',
        fg: '#facc15',
        glow: true,
        imageData: '',
        url: '',
        ...defaultScheduleFields('C'),
        scheduleEnabled: false,
        startDate: start,
        endDate: addMonthsIso(start, 1),
      };
      slots.push(newSlot);
      selectedId = id;
      setPlacingMode(false);
      rebuildSlotMesh(newSlot);
      syncFormFromSelected();
      renderSlotList();
      billing.renderModal();
      saveLocal();
      onToast?.('✨ Banner umiestnený na budovu! Teraz si uprav jeho text alebo farbu vpravo.');
      return true;
    }

    // Check clicks on active 3D ad banners
    const adMeshes = Array.from(meshMap.values()).map((m) => m.faceMesh);
    if (adMeshes.length > 0) {
      const adHits = raycaster.intersectObjects(adMeshes, false);
      if (adHits.length > 0 && adHits[0].distance < 120) {
        const hitId = adHits[0].object.userData.adSlotId;
        const slot = slots.find((s) => s.id === hitId);
        if (slot) {
          if (panelOpen) {
            selectedId = slot.id;
            syncFormFromSelected();
            renderSlotList();
            return true;
          }
          if (adHits[0].object.userData.vacant) return false;
          // Show clean interactive sponsor offer card in play mode!
          if (offerCardEl) {
            activeOfferSlotId = slot.id;
            offerTitleEl.textContent = slot.title || slot.label;
            const validNote = slot.scheduleEnabled && slot.endDate ? ` • Platí do ${formatSkDate(slot.endDate)}` : '';
            offerSubEl.textContent = `${slot.subtitle || slot.label}${validNote}`;
            if (slot.url) {
              offerLinkEl.href = slot.url.startsWith('http') ? slot.url : `https://${slot.url}`;
              offerLinkEl.classList.remove('hidden');
            } else {
              offerLinkEl.classList.add('hidden');
            }
            offerCardEl.classList.remove('hidden');
            return true;
          }
        }
      }
    }
    return false;
  }

  // Automatic 60-second expiration & schedule activation watchdog
  setInterval(() => {
    if (refreshVisibility(slots)) {
      renderSlotList();
      syncFormFromSelected();
      billing.renderModal();
    }
  }, 60000);

  (async () => {
    slots = await loadCampaign(billing.getInvoices());
    await artwork.ready;
    rebuildAll();
    syncFormFromSelected();
  })();

  const campaignBackups = new Map();

  return {
    setOpen,
    setPanelMode,
    isOpen: () => panelOpen,
    isPlacing: () => placingMode,
    setPlacingMode,
    handleCanvasClick,
    setNight,
    getSlots: () => slots,
    getVisibleBannerCount: () => meshMap.size,
    billing,
    applyCampaignArt: (id, dataUrl, title = '', subtitle = '') => {
      const s = slots.find((x) => x.id === id);
      if (!s) return false;
      if (!campaignBackups.has(id)) {
        campaignBackups.set(id, {
          enabled: s.enabled,
          mode: s.mode,
          imageData: s.imageData,
          title: s.title,
          subtitle: s.subtitle,
          glow: s.glow,
        });
      }
      s.enabled = true;
      s.mode = 'image';
      s.imageData = dataUrl;
      if (title) s.title = title;
      if (subtitle) s.subtitle = subtitle;
      s.glow = true;
      rebuildSlotMesh(s);
      return true;
    },
    clearCampaignArt: () => {
      for (const [id, prev] of campaignBackups.entries()) {
        const s = slots.find((x) => x.id === id);
        if (s) {
          Object.assign(s, prev);
          rebuildSlotMesh(s);
        }
      }
      campaignBackups.clear();
    },
    setSlotHidden: (id, hide) => {
      const m = meshMap.get(id);
      if (m) m.visible = !hide;
    },
    enableSlot: (id, patch = {}) => {
      const s = slots.find((x) => x.id === id);
      if (!s) return;
      Object.assign(s, patch, { enabled: true });
      selectedId = s.id;
      rebuildSlotMesh(s);
      syncFormFromSelected();
      renderSlotList();
      billing.renderModal();
      saveLocal();
    },
  };
}
