/**
 * Clean Web Audio synthesizer for Rimavská Sobota:
 *  - Distinct classic Czechoslovak engine timbre (Škoda 120, Tatra 603 V8, TAZ 1203, Lada 1200)
 *  - Classic dual-tone horn (H)
 *  - Subtle footsteps on cobblestones
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.osc1 = null;
    this.osc2 = null;
    this.engineGain = null;
    this.started = false;
  }

  unlock() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.32 : 0.0;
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
      this.master.gain.setTargetAtTime(this.enabled ? 0.32 : 0.0, this.ctx.currentTime, 0.04);
    }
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
    this.engineGain.gain.setTargetAtTime(0.11 + rpmNorm * 0.13, now, 0.06);
  }

  playHorn() {
    if (!this.enabled) return;
    this.unlock();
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
}
