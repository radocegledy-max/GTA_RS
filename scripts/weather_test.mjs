// Run with node --test scripts/weather_test.mjs. No network or browser required.
import assert from 'node:assert/strict';
import test from 'node:test';
import { weatherState } from '../src/engine/weatherModel.js';

const utc = day => Date.parse(day + 'Z');
const noon = utc('2026-06-21T10:42');
const state = (weather_code, rest = {}) => weatherState({weather_code, ...rest}, noon);
function close(actual, expected, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≠ ${expected}`);
}

test('All WMO codes give finite state and a Slovak label', () => {
  for (let code = 0; code < 100; code++) {
    const s = state(code);
    for (const k of ['rain','snow','night','cloud','fog']) assert.ok(s[k] >= 0 && s[k] <= 1);
    assert.ok(s.description && s.description !== 'Bez údajov');
    assert.equal(s.thunder, code === 17 || code >= 95);
    if (code >= 20 && code <= 29) assert.equal(s.rain + s.snow, 0);
    if (code >= 40 && code <= 49) assert.ok(s.fog > 0);
    if ((code >= 50 && code < 70) || (code >= 80 && code <= 84) || code >= 95) assert.ok(s.rain > 0);
    if ((code >= 68 && code < 80) || (code >= 83 && code <= 90)) assert.ok(s.snow > 0);
  }
  assert.equal(state(61).description, 'Slabý dážď');
  assert.match(state(48).description, /námraz/);
  assert.match(state(67).description, /Mrznúci/);
  assert.match(state(99).description, /krúp/);
  assert.ok(state(61).rain < state(63).rain && state(63).rain < state(65).rain);
  assert.ok(state(71).snow < state(73).snow && state(73).snow < state(75).snow);
});

test('Measured precipitation wins, with no second count for total or a missing phase', () => {

  assert.equal(state(99,{rain:0,showers:0}).rain,0);
  const a = state(68,{rain:.5,showers:.25,snowfall:.175,precipitation:1,interval:900});
  close(a.rain,state(61,{rain:3,interval:3600}).rain);
  close(a.snow,state(73,{snowfall:.7,interval:3600}).snow);
  close(a.snow,state(68,{rain:.75,precipitation:1,interval:900}).snow);
  close(a.rain,state(68,{snowfall:.175,precipitation:1,interval:900}).rain);
  assert.equal(state(68,{rain:1,snowfall:0}).description,'Dážď');
  assert.equal(state(1,{rain:1,snowfall:.4}).description,'Dážď so snehom');
  assert.ok(state(85,{snowfall:null,precipitation:1}).snow>0);
  assert.equal(state(66,{precipitation:1,temperature_2m:-5}).snow,0);
  assert.equal(state(null,{precipitation:2,temperature_2m:-4}).rain,0);
  assert.equal(state(null,{precipitation:2,temperature_2m:12}).snow,0);
  assert.equal(state(0,{rain:400,snowfall:300}).rain,1);
});

test('Cloud, fog, wind and missing telemetry', () => {
  const values = Object.freeze({wind_speed_10m:6.25,wind_direction_10m:292.4,cloud_cover:37,temperature_2m:0});
  const s = weatherState(values,noon);
  close(s.windDirection,292.4);
  assert.equal(s.wind,6.25);
  assert.equal(s.temperature,0);
  assert.equal(s.cloud,.37);
  assert.equal(state(0,{wind_direction_10m:-10}).windDirection,350);
  assert.equal(state(0,{wind_direction_10m:360}).windDirection,0);
  assert.ok(state(45,{visibility:200}).fog>state(45,{visibility:2900}).fog);
  assert.ok(state(45,{visibility:0}).fog===1);
  assert.equal(weatherState({},noon).description,'Bez údajov');
  assert.equal(weatherState(null,noon).temperature,null);
  assert.deepEqual(weatherState(null,noon),weatherState({cloud_cover:NaN,temperature_2m:Infinity},noon));
});

test('Bratislava civil time follows both DST transitions independently of host time zone', () => {
  for (const [at,expected] of [
    ['2026-03-29T00:59','01:59'],['2026-03-29T01:00','03:00'],
    ['2026-10-25T00:59','02:59'],['2026-10-25T01:00','02:00'],
    ['2026-01-15T23:01','00:01'],
  ]) assert.equal(weatherState({},utc(at)).clock,expected);
});

test('Solar noon at both solstices, equinox east and west, continuous twilight', () => {
  // At local transit altitude is 90° minus latitude plus declination.
  const summer = weatherState({is_day:0},noon);
  const winter = weatherState({},utc('2026-12-21T10:38'));
  close(summer.sunElevation,90-48.383+23.44,.05);
  close(winter.sunElevation,90-48.383-23.44,.05);
  for(const s of [summer,winter])close(s.sunAzimuth,180,.25);
  close(weatherState({},utc('2026-03-20T04:47')).sunAzimuth,90,.5);
  close(weatherState({},utc('2026-03-20T16:47')).sunAzimuth,270,.5);
  assert.equal(summer.night,0);
  assert.equal(weatherState({is_day:1},utc('2026-06-21T00:00')).night,1);
  for(const hour of [4,16]) {
    const rising=hour===4;
    let last=rising?1:0;
    for(let i=0;i<110;i++) {
      const ms=Date.UTC(2026,2,20,hour,i);
      const n=weatherState({is_day:i%2},ms).night;
      assert.ok(Math.abs(n-last)<.025);
      assert.ok(rising?n<=last:n>=last);
      last=n;
    }
    assert.equal(last,rising?0:1);
  }
});

test('Rounded zero totals permit a trace only for ongoing rain and snow', () => {
  const dry = {rain:0,showers:0,snowfall:0,precipitation:0,interval:900};
  for(let code=0;code<=99;code++) {
    const {rain,snow} = state(code,dry);
    assert.ok(rain>=0 && rain<.1 && snow>=0 && snow<.1);
    assert.equal(rain>0, (code>=51 && code<=69) || (code>=80 && code<=84),String(code));
    assert.equal(snow>0, code===68 || code===69 || (code>=71 && code<=77) || (code>=83 && code<=86),String(code));
  }
  assert.equal(state(73,{...dry,rain:.1,precipitation:.1}).snow,0);
  assert.equal(state(63,{...dry,snowfall:.07,precipitation:.1}).rain,0);
});

import * as THREE from 'three';
import {streetWeather, weatherLight} from '../src/engine/weatherLight.js';

test('Local lighting, precipitation and manual weather restoration',()=>{
  const noon=Date.parse('2026-06-21T11:00:00Z');
  const sunny=weatherState({weather_code:0},noon);
  const wet=weatherState({weather_code:65,rain:3,interval:900},noon);
  const cold=weatherState({weather_code:75,snowfall:1.5,interval:900},noon+43200000);
  const day=weatherLight(sunny), night=weatherLight(cold);
  assert.ok(day.sunIntensity>weatherLight(wet).sunIntensity);
  assert.ok(day.sunIntensity>night.sunIntensity && night.isNight && !day.isNight);
  assert.ok(Math.abs(day.azimuth)<20); // local noon, +Z = south
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera();
  const roadPlain=new THREE.MeshStandardMaterial({color:0xbbaacc,roughness:.8});
  const effects=streetWeather(scene,camera,{roadPlain});
  effects.set(sunny);
  assert.equal(scene.children.length,0);
  effects.set(wet);
  effects.update(.02);
  const drops=scene.getObjectByName('Rain');
  assert.ok(drops.visible && drops.geometry.instanceCount>0);
  assert.ok(roadPlain.roughness<.8);
  assert.ok(drops.material.uniforms.drift.value.y<0);
  effects.set(cold);
  assert.equal(drops.visible,false);
  assert.ok(scene.getObjectByName('Snow').visible);
  effects.set(null);
  assert.ok(scene.children.every(mesh=>!mesh.visible));
  assert.equal(roadPlain.color.getHex(),0xbbaacc);
  assert.equal(roadPlain.roughness,.8);
});
