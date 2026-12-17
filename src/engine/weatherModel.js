// Fixed location in Rimavská Sobota. Sun geometry uses UTC. Only the clock
// uses civil time, so changing to/from summer time cannot move the sun.
const LAT = 48.383, LON = 20.019;
const RAD = Math.PI / 180;
const dayMs = 86_400_000;
const civilTime = new Intl.DateTimeFormat('sk-SK', {
  timeZone: 'Europe/Bratislava', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const clamp = x => Math.min(1, Math.max(0, x));
const degrees = x => ((x % 360) + 360) % 360;
const nonnegative = x => Number.isFinite(x) ? Math.max(0, x) : null;

function smooth(lo, hi, value) {
  const x = clamp((value - lo) / (hi - lo));
  return x * x * (3 - 2 * x);
}

// NOAA solar calculator equations (Meeus). Elevation is the geometric
// centre above a level horizon, without local terrain or refraction.
// https://gml.noaa.gov/grad/solcalc/calcdetails.html
function sun(ms) {
  const t = (ms / dayMs + 2440587.5 - 2451545) / 36525;
  const L = degrees(280.46646 + t * (36000.76983 + .0003032 * t)) * RAD;
  const M = degrees(357.52911 + t * (35999.05029 - .0001537 * t)) * RAD;
  const e = .016708634 - t * (.000042037 + .0000001267 * t);
  const C = Math.sin(M) * (1.914602 - t * (.004817 + .000014 * t))
          + Math.sin(2 * M) * (.019993 - .000101 * t)
          + Math.sin(3 * M) * .000289;
  const omega = (125.04 - 1934.136 * t) * RAD;
  const lambda = L + (C - .00569 - .00478 * Math.sin(omega)) * RAD;
  const tilt = (23 + (26 + (21.448 - t * (46.815 + t * (.00059 - .001813 * t))) / 60) / 60
                + .00256 * Math.cos(omega)) * RAD;
  const decl = Math.asin(Math.sin(tilt) * Math.sin(lambda));
  const y = Math.tan(tilt / 2) ** 2;
  const equationDeg = (y * Math.sin(2 * L) - 2 * e * Math.sin(M)
    + 4 * e * y * Math.sin(M) * Math.cos(2 * L) - .5 * y * y * Math.sin(4 * L)
    - 1.25 * e * e * Math.sin(2 * M)) / RAD;
  const hourAngle = ((ms % dayMs) * 360 / dayMs + LON + equationDeg - 180) * RAD;
  const lat = LAT * RAD;
  const elevation = Math.asin(Math.sin(lat) * Math.sin(decl)
    + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle)) / RAD;
  const azimuth = degrees(180 + Math.atan2(Math.sin(hourAngle),
    Math.cos(hourAngle) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat)) / RAD);
  return {
    sunElevation: elevation,
    sunAzimuth: azimuth,
    // Use solar altitude instead of the API's binary is_day flag.
    night: 1 - smooth(-8, 4, elevation),
  };
}

// WMO 4677. Open-Meteo exposes a subset. Entries 20–29 refer to the
// preceding hour and by themselves do not cause precipitation now.
const labels = [
  'Jasno', 'Prevažne jasno', 'Polooblačno', 'Zamračené', 'Dym', 'Zákal',
  'Prach v ovzduší', 'Zvírený prach', 'Prachové víry', 'Prachová búrka',
  'Hmlisto', 'Miestami prízemná hmla', 'Prízemná hmla', 'Blýskavica',
  'Zrážky vo výške', 'Vzdialené zrážky', 'Zrážky v okolí', 'Búrka', 'Nárazy vetra', 'Lievikovitý oblak',
  'Po mrholení', 'Po daždi', 'Po snežení', 'Po daždi so snehom', 'Po mrznúcich zrážkach',
  'Po prehánke', 'Po snehovej prehánke', 'Po krupobití', 'Po hmle', 'Po búrke',
];
function wmo(code) {
  if (code == null) return { text: '' };
  if (code < 30) return { text: labels[code], haze: [10, 11, 12].includes(code) ? .35 : 0 };
  if (code < 36) return { text: 'Prachová búrka', haze: .55 };
  if (code < 40) return { text: 'Zvírený sneh', solid: code < 38 ? .2 : .8 };
  if (code < 50) return {
    text: code >= 48 ? 'Hmla s námrazou' : code < 42 ? 'Miestami hmla' : 'Hmla',
    haze: code < 42 ? .42 : .8,
  };
  if (code < 56) {
    const i = Math.floor((code - 50) / 2);
    return { text: ['Slabé mrholenie', 'Mrholenie', 'Silné mrholenie'][i], liquid: [.08, .22, .45][i] };
  }
  if (code < 58) return { text: 'Mrznúce mrholenie', liquid: code === 56 ? .12 : .4 };
  if (code < 60) return { text: 'Dážď s mrholením', liquid: code === 58 ? .6 : 1.5 };
  if (code < 66) {
    const i = Math.floor((code - 60) / 2);
    return { text: ['Slabý dážď', 'Dážď', 'Silný dážď'][i], liquid: [.55, 2.5, 8][i] };
  }
  if (code < 68) return { text: 'Mrznúci dážď', liquid: code === 66 ? .6 : 3.5 };
  if (code < 70) return { text: 'Dážď so snehom', mixed: true, liquid: code === 68 ? .7 : 3 };
  if (code < 76) {
    const i = Math.floor((code - 70) / 2);
    return { text: ['Slabé sneženie', 'Sneženie', 'Silné sneženie'][i], solid: [.35, 1.2, 4][i] };
  }
  if (code < 80) return { text: ['Ľadové kryštáliky', 'Snehové zrná', 'Snehové vločky', 'Ľadové zrná'][code - 76], solid: .3 };
  if (code < 83) return { text: ['Slabé prehánky', 'Prehánky', 'Silné prehánky'][code - 80], liquid: [.8, 3.5, 12][code - 80] };
  if (code < 85) return { text: 'Prehánky dažďa so snehom', mixed: true, liquid: code === 83 ? 1 : 4 };
  if (code < 87) return { text: 'Snehové prehánky', solid: code === 85 ? .6 : 3 };
  if (code < 91) return { text: code < 89 ? 'Snehová krupica' : 'Krupobitie', solid: code % 2 ? .8 : 3 };
  if (code < 93) return { text: 'Dážď po búrke', liquid: code === 91 ? .7 : 4 };
  if (code < 95) return { text: 'Sneh po búrke', solid: code === 93 ? .7 : 3 };
  const hail = code === 96 || code === 99;
  return { text: hail ? 'Búrka s krúpami' : code === 98 ? 'Búrka s prachom'
    : code === 97 ? 'Silná búrka' : 'Búrka', liquid: code >= 97 ? 12 : 4.5 };
}

function precipitation(c, sky, temperature) {
  // Open-Meteo gives liquid in mm, snowfall in cm (0.7 cm per mm
  // water equivalent). Use per-hour rates for consistent 15/60 min feeds.
  const rate = Number.isFinite(c.interval) && c.interval > 0 ? 3600 / c.interval : 1;
  const rain = nonnegative(c.rain), showers = nonnegative(c.showers);
  const snow = nonnegative(c.snowfall), total = nonnegative(c.precipitation);
  const wet = (rain ?? 0) + (showers ?? 0);
  const ice = (snow ?? 0) / .7;
  let liquid = wet * rate;
  let solid = ice * rate;
  if (total != null) {
    // Precipitation is a total, not a third liquid component. Infer a
    // missing phase only for the remaining amount, allowing for rounding.
    const extra = Math.max(0, total - wet - ice) * rate;
    if (wet + ice === 0) {
      const frozen = sky.mixed ? .5 : sky.solid ? 1 : sky.liquid ? 0
        : temperature == null ? 0 : 1 - smooth(-1, 2, temperature);
      liquid = extra * (1 - frozen);
      solid = extra * frozen;
    } else if (snow == null && (sky.mixed || sky.solid)) solid += extra;
    else if (rain == null && showers == null && (sky.mixed || sky.liquid)) liquid += extra;
  } else if (wet + ice === 0) {
    // Use full WMO estimates only when measurements are unavailable.
    if (rain == null && showers == null) liquid = (sky.liquid ?? 0) * (sky.mixed ? .5 : 1);
    if (snow == null) solid = sky.mixed ? sky.liquid * .5 : sky.solid ?? 0;
  }
  // A rounded zero in the preceding 15-minute interval is compatible
  // with precipitation starting now. Keep the trace effect exclusive to
  // current rain/snow codes. A thunderstorm alone need not produce rain.
  if (!liquid && !solid) {
    const code = c.weather_code;
    if (sky.mixed) {
      liquid = .035;
      solid = .012;
    } else if (Number.isInteger(code)) {
      if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) liquid = .07;
      if ((code >= 71 && code <= 77) || code === 85 || code === 86) solid = .025;
    }
  }
  return {
    rain: clamp(Math.sqrt(liquid / 12)),
    snow: clamp(Math.sqrt(solid / 4)),
  };
}

export function weatherState(current, nowMs = Date.now()) {
  const c = current ?? {};
  const code = Number.isInteger(c.weather_code) && c.weather_code >= 0 && c.weather_code <= 99
    ? c.weather_code : null;
  const sky = wmo(code);
  const temperature = Number.isFinite(c.temperature_2m) ? c.temperature_2m : null;
  const { rain, snow } = precipitation(c, sky, temperature);
  const thunder = code === 17 || code >= 95;
  const visibility = nonnegative(c.visibility);
  const humidity = nonnegative(c.relative_humidity_2m);
  const fog = visibility != null ? 1 - smooth(100, 5500, visibility)
    : sky.haze ?? (humidity == null ? 0 : .12 * smooth(95, 100, humidity));
  const cloud = Number.isFinite(c.cloud_cover) ? clamp(c.cloud_cover / 100)
    : code != null && code <= 3 ? [0, .22, .58, 1][code]
    : thunder || rain || snow ? .9 : fog > .4 ? .8 : .45;
  let description = sky.text;
  if (!thunder && rain && snow && !sky.mixed) description = 'Dážď so snehom';
  else if (!thunder && rain && !snow && (!sky.liquid || sky.mixed)) description = 'Dážď';
  else if (!thunder && snow && !rain && !sky.solid) description = 'Sneženie';
  if (!description) description = fog > .5 ? 'Hmla' : !Number.isFinite(c.cloud_cover) ? 'Bez údajov'
    : labels[cloud < .1 ? 0 : cloud < .4 ? 1 : cloud < .8 ? 2 : 3];
  return {
    rain, snow, wind: nonnegative(c.wind_speed_10m) ?? 0,
    windDirection: degrees(Number.isFinite(c.wind_direction_10m) ? c.wind_direction_10m : 0),
    cloud, fog, temperature, description, thunder,
    ...sun(nowMs), clock: civilTime.format(nowMs),
  };
}
