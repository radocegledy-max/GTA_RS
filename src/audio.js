// ==================== PROCEDURAL RETRO AUDIO ENGINE ====================
// Synthesizes authentic engine profiles per vehicle, tire screech, klaksón, and retro Gemer FM synth!

class RetroAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.screechGain = null;
    this.radioGain = null;
    this.radioIndex = 0; // 0 = off, 1 = Gemer FM 89.2, 2 = Malohont Retro, 3 = Kurinec Chill
    this.radioStations = ['Rádio vypnuté', 'Gemer FM 89.2', 'Malohont Retro', 'Kurinec Chill'];
    this.radioStep = 0;
    this.radioTimer = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.enabled = true;
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.enabled = true;

    // Master engine chain
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 380;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 65;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 130;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);

    this.engineOsc1.start();
    this.engineOsc2.start();

    // Tire screech noise buffer
    const bufSize = this.ctx.sampleRate * 1.5;
    const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const screechFilter = this.ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1850;
    screechFilter.Q.value = 6.5;

    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0.0;

    noiseSrc.connect(screechFilter);
    screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.ctx.destination);
    noiseSrc.start();

    // Radio gain
    this.radioGain = this.ctx.createGain();
    this.radioGain.gain.value = 0.055;
    this.radioGain.connect(this.ctx.destination);
  }

  toggle() {
    if (!this.ctx) {
      this.init();
      return true;
    }
    this.enabled = !this.enabled;
    if (!this.enabled) {
      if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      if (this.screechGain) this.screechGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      this.stopRadioLoop();
    } else if (this.radioIndex > 0) {
      this.startRadioLoop();
    }
    return this.enabled;
  }

  updateEngine(spec, speedAbs, throttle, drifting, inCar) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    if (!inCar) {
      this.engineGain.gain.setTargetAtTime(0.0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0.0, now, 0.06);
      return;
    }
    const speedNorm = Math.min(1, speedAbs / spec.maxSpeed);
    const gearMod = (speedNorm * 3.4) % 1.0;
    const freq = spec.pitchBase + (speedNorm * 0.65 + gearMod * 0.35) * spec.pitchRange + (throttle ? 12 : 0);

    // Tatra 603 V8 harmonic ratio vs Škoda/Lada inline-4
    const harmonic = spec.id === 'tatra603' ? 1.5 : 2.0;
    this.engineOsc1.frequency.setTargetAtTime(freq, now, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(freq * harmonic, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(240 + speedNorm * 650 + (throttle ? 200 : 0), now, 0.06);
    const vol = 0.045 + speedNorm * 0.045 + (throttle ? 0.02 : 0);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.06);

    const screechVol = drifting && speedAbs > 7 ? Math.min(0.08, (speedAbs - 7) * 0.004) : 0;
    this.screechGain.gain.setTargetAtTime(screechVol, now, 0.04);
  }

  honk(spec) {
    if (!this.ctx) this.init();
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    gain.connect(this.ctx.destination);

    for (const f of spec.hornFreq) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.33);
    }
  }

  playCrash() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.18);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  cycleRadio() {
    if (!this.ctx) this.init();
    this.radioIndex = (this.radioIndex + 1) % this.radioStations.length;
    this.stopRadioLoop();
    if (this.radioIndex > 0 && this.enabled) {
      this.startRadioLoop();
    }
    return this.radioStations[this.radioIndex];
  }

  startRadioLoop() {
    this.stopRadioLoop();
    const scales = {
      1: [220, 261.63, 293.66, 329.63, 392.0, 329.63, 293.66, 261.63], // Gemer FM synthwave
      2: [196, 246.94, 293.66, 329.63, 392.0, 440.0, 392.0, 293.66],   // Malohont Retro 80s
      3: [174.61, 220, 261.63, 329.63, 349.23, 329.63, 261.63, 220],   // Kurinec Chill
    };
    const tempo = this.radioIndex === 3 ? 420 : 250;
    this.radioTimer = setInterval(() => {
      if (!this.ctx || !this.enabled || this.radioIndex === 0) return;
      const notes = scales[this.radioIndex];
      const f = notes[this.radioStep % notes.length];
      const bass = notes[0] * 0.5;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = this.radioIndex === 3 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      env.gain.setValueAtTime(0.45, now);
      env.gain.exponentialRampToValueAtTime(0.01, now + tempo / 1000);
      osc.connect(env);
      env.connect(this.radioGain);
      osc.start(now);
      osc.stop(now + tempo / 1000 + 0.02);

      if (this.radioStep % 2 === 0) {
        const bOsc = this.ctx.createOscillator();
        const bEnv = this.ctx.createGain();
        bOsc.type = 'sawtooth';
        bOsc.frequency.setValueAtTime(bass, now);
        bEnv.gain.setValueAtTime(0.35, now);
        bEnv.gain.exponentialRampToValueAtTime(0.01, now + 0.19);
        bOsc.connect(bEnv);
        bEnv.connect(this.radioGain);
        bOsc.start(now);
        bOsc.stop(now + 0.2);
      }
      this.radioStep++;
    }, tempo);
  }

  stopRadioLoop() {
    if (this.radioTimer) {
      clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
  }
}
