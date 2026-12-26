import assert from 'node:assert/strict';
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { RADIO_STATIONS, SoundEngine } from '../src/engine/audio.js';

// v86: the only music is the owner's song; nothing else is shipped or referenced.
assert.deepEqual(RADIO_STATIONS.map((s) => s.label), ['So-so-sobota']);
const dir = new URL('../public/audio/', import.meta.url);
assert.deepEqual(readdirSync(dir), ['so-so-sobota.mp3']);
for (const s of RADIO_STATIONS) {
  const file = new URL('../public' + s.url.split('?')[0], import.meta.url);
  assert.ok(statSync(file).size > 1e6, 'the song file is there');
  assert.equal(readFileSync(file).subarray(0, 3).toString('latin1'), 'ID3');
}
assert.doesNotMatch(readFileSync(new URL('../src/engine/audio.js', import.meta.url), 'utf8'), /radio_(pulp|gemer|rimava)/);

// The music button: playing -> off -> playing again, with the song's name on the label.
const played = [];
globalThis.Audio = class { constructor() { this.paused = true; this.src = ''; } play() { this.paused = false; played.push(this.src); return Promise.resolve(); } pause() { this.paused = true; } };
const sound = new SoundEngine();
sound.unlock = () => {}; // no Web Audio in node; the engine/horn part is not under test
assert.equal(sound.getMusicLabel(), '♪ So-so-sobota');
assert.equal(sound.cycleMusic(), 'Hudba: Vyp.');
assert.equal(sound.musicEl.paused, true);
assert.equal(sound.cycleMusic(), '♪ So-so-sobota');
assert.equal(sound.musicEl.paused, false);
assert.match(sound.musicEl.src, /so-so-sobota\.mp3/);
assert.equal(sound.musicEl.loop, true);
console.log('music86: ok');
