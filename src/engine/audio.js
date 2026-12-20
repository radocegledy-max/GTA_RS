/**
 * Rimavská Sobota Studio Audio & Radio Engine (v22):
 *  - 2 cheerful, studio-mastered Higgsfield Cloud background radio tracks:
 *      1) Gemer Groove (upbeat sunny funk / brass / nu-disco cruising groove)
 *      2) Rimava Chill (happy Mediterranean acoustic guitar & marimba café groove)
 *  - Distinct classic Czechoslovak engine timbre (Škoda 120, Tatra 603 V8, TAZ 1203, Lada 1200)
 *  - Classic dual-tone horn (H) with gentle music ducking
 *  - 100% iOS Safari & Chrome autoplay-safe unlock on first tap/click/key
 */
const RADIO_STATIONS = [
  { id: 'pulp_surf', label: 'Pulp Surf', url: '/audio/radio_pulp_surf.mp3?v=27' },
  { id: 'pulp_groove', label: 'Pulp Groove', url: '/audio/radio_pulp_groove.mp3?v=27' },
  { id: 'gemer_groove', label: 'Gemer Groove', url: '/audio/radio_gemer_groove.mp3?v=27' },
  { id: 'rimava_chill', label: 'Rimava Chill', url: '/audio/radio_rimava_chill.mp3?v=27' },
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.musicEnabled = false;
    this.stationIndex = 0;
    this.master = null;
    this.osc1 = null;
    this.osc2 = null;
    this.engineGain = null;
    this.started = false;
    this.musicEl = null;
    this.musicVolume = 0.34;
    this._duckTimer = null;
  }

  _ensureMusicElement() {
    if (this.musicEl) return this.musicEl;
    try {
      const a = new Audio();
      a.loop = true;
      a.preload = 'auto';
      a.playsInline = true;
      a.crossOrigin = 'anonymous';
      a.src = RADIO_STATIONS[this.stationIndex].url;
      a.volume = this.enabled && this.musicEnabled ? this.musicVolume : 0.0;
      this.musicEl = a;
      return a;
    } catch {
      return null;
    }
  }

  _syncMusicPlayback() {
    const a = this._ensureMusicElement();
    if (!a) return;
    if (this.enabled && this.musicEnabled) {
      a.volume = this.musicVolume;
      if (a.paused) {
        a.play().catch(() => {
          // Will retry automatically on next user gesture via unlock()
        });
      }
    } else {
      a.pause();
    }
  }

  getMusicLabel() {
    if (!this.enabled || !this.musicEnabled) return 'Hudba: Vyp.';
    return `♪ ${RADIO_STATIONS[this.stationIndex].label}`;
  }

  cycleMusic() {
    this.unlock();
    if (!this.enabled) {
      this.setEnabled(true);
      this.musicEnabled = true;
      this.stationIndex = 0;
    } else if (!this.musicEnabled) {
      this.musicEnabled = true;
      this.stationIndex = 0;
    } else if (this.stationIndex + 1 < RADIO_STATIONS.length) {
      this.stationIndex += 1;
    } else {
      this.musicEnabled = false;
    }
    const a = this._ensureMusicElement();
    if (a && this.musicEnabled) {
      const targetUrl = RADIO_STATIONS[this.stationIndex].url;
      if (!a.src.endsWith(targetUrl)) {
        a.src = targetUrl;
        a.currentTime = 0;
      }
    }
    this._syncMusicPlayback();
    return this.getMusicLabel();
  }

  unlock() {
    this._syncMusicPlayback();
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.30 : 0.0;
      this.master.connect(this.ctx.destination);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      lp.connect(this.master);

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;
      this.engineGain.connect(lp);

      this.osc1 = this.ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc1.frequency.value = 55;
      this.osc1.connect(this.engineGain);
      this.osc1.start();

      this.osc2 = this.ctx.createOscillator();
      this.osc2.type = 'triangle';
      this.osc2.frequency.value = 110;
      this.osc2.connect(this.engineGain);
      this.osc2.start();

      this.started = true;
    } catch {
      // Ignore audio block in headless browsers
    }
  }

  setEnabled(flag) {
    this.enabled = !!flag;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled ? 0.30 : 0.0, this.ctx.currentTime, 0.04);
    }
    this._syncMusicPlayback();
  }

  updateEngine(driving, rpmNorm, baseHz = 52, isV8 = false) {
    if (!this.started || !this.ctx || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!driving || !this.enabled) {
      this.engineGain.gain.setTargetAtTime(0.0, now, 0.08);
      return;
    }
    const f1 = baseHz * (0.75 + rpmNorm * 2.35);
    const f2 = f1 * (isV8 ? 1.5 : 2.0);
    this.osc1.frequency.setTargetAtTime(f1, now, 0.05);
    this.osc2.frequency.setTargetAtTime(f2, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.09 + rpmNorm * 0.11, now, 0.06);
  }

  playHorn() {
    if (!this.enabled) return;
    this.unlock();
    if (this.musicEl && !this.musicEl.paused) {
      this.musicEl.volume = this.musicVolume * 0.55;
      clearTimeout(this._duckTimer);
      this._duckTimer = setTimeout(() => {
        if (this.musicEl && this.enabled && this.musicEnabled) {
          this.musicEl.volume = this.musicVolume;
        }
      }, 420);
    }
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    for (const freq of [392, 494]) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.36);
    }
  }

  playUiTap() {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(740, now);
    o.frequency.exponentialRampToValueAtTime(980, now + 0.06);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    o.connect(g);
    g.connect(this.master);
    o.start(now);
    o.stop(now + 0.10);
  }

  playCheckpointChime() {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t0 = now + i * 0.07;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.15, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      o.connect(g);
      g.connect(this.master);
      o.start(t0);
      o.stop(t0 + 0.30);
    });
  }

  playTrophyFanfare() {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((freq, i) => {
      const t0 = now + i * 0.085;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.18, t0 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
      o.connect(g);
      g.connect(this.master);
      o.start(t0);
      o.stop(t0 + 0.58);
    });
  }
}
