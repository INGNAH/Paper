// great-plateau-book/js/audio.js
// Soft papercraft foley built directly on the installed papercraft PaperSound engine,
// augmented with restrained Breath of the Wild-inspired tactile sound cues.
import { PaperSound, FLAP_PRESETS } from 'papercraft/lib/paper-sound.js';

export class GreatPlateauAudio {
  constructor() {
    this.paper = new PaperSound({ flap: FLAP_PRESETS.warm });
    this.muted = false;
    this._lastTurnCue = 0;
    this._activeNodes = new Set();
  }

  unlock() {
    this.paper.unlock();
  }

  toggleMute() {
    this.muted = !this.muted;
    this.paper.muted = this.muted;
    if (this.muted) this.stopAllCues();
    return this.muted;
  }

  stopAllCues() {
    for (const node of this._activeNodes) {
      try { node.stop(); } catch (_) {}
    }
    this._activeNodes.clear();
  }

  _track(node) {
    this._activeNodes.add(node);
    node.onended = () => this._activeNodes.delete(node);
    return node;
  }

  _ctx() {
    this.unlock();
    return this.paper.ctx;
  }

  /** Soft throttled paper rustle during scrubbing or page flip */
  playPageRustle(pan = 0, up = true) {
    if (this.muted) return;
    const now = performance.now();
    if (now - this._lastTurnCue < 260) return;
    this._lastTurnCue = now;
    this.paper.flap({ size: 0.72, up, pan });
  }

  playStep(surface = 'grass', foot = 0) {
    if (this.muted) return;
    this.paper.step({ surface, foot });
  }

  playFlap(size = 0.45, up = true, pan = 0) {
    if (this.muted) return;
    this.paper.flap({ size, up, pan });
  }

  /** Soft crystalline Sheikah blue chime (Shrine of Resurrection & Final Shrine) */
  playSheikahChime(ascending = true) {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = ascending ? [587.33, 739.99, 880.0, 1174.66] : [880.0, 739.99, 587.33];
    notes.forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = this._track(ctx.createOscillator());
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0005, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0006, t + 0.65);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }

  /** Gentle warm wooden chime when picking up baked apple or king reveal */
  playStoryBeat(pitch = 440) {
    if (this.muted) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [pitch, pitch * 1.5].forEach((f, i) => {
      const osc = this._track(ctx.createOscillator());
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.048 / (i + 1), now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.75);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + 0.8);
    });
  }

  /** Crisp crackle when stoking campfire */
  playFireCrackle() {
    if (this.muted) return;
    this.paper.flap({ size: 0.28, up: true, pan: 0 });
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.06;
      const len = Math.floor(ctx.sampleRate * 0.05);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.exp(-k / (len * 0.35));
      const src = this._track(ctx.createBufferSource());
      src.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1900 + i * 380;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.07, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
      src.connect(hp).connect(g).connect(ctx.destination);
      src.start(t);
    }
  }

  /** Wooden shield block + crisp paper bounce */
  playShieldParry() {
    if (this.muted) return;
    this.paper.flap({ size: 0.52, up: true, pan: -0.1 });
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = this._track(ctx.createOscillator());
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** Warm soaring wind as the paraglider opens */
  playGliderWind() {
    if (this.muted) return;
    this.paper.flap({ size: 0.85, up: true, pan: 0.15 });
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 1.35);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
    }
    const src = this._track(ctx.createBufferSource());
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(320, now);
    bp.frequency.exponentialRampToValueAtTime(840, now + 0.55);
    bp.frequency.exponentialRampToValueAtTime(360, now + 1.3);
    bp.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.32);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
  }
}
