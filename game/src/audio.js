// Wreckyard sound: every effect is synthesized with WebAudio oscillators
// and filtered noise, so the game ships no audio files and loads nothing.
// The context is created on the first user gesture; muted stays muted.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  blip(freq, dur, type, gain) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  noise(dur, filterFreq, gain) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter).connect(g).connect(this.ctx.destination);
      src.start(t);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  thud(strength) {
    const s = Math.min(1, strength / 14);
    if (s < 0.25) return;
    this.noise(0.09, 420, 0.22 * s);
    this.blip(90, 0.1, 'sine', 0.2 * s);
  }

  crack() {
    this.noise(0.12, 1800, 0.3);
    this.blip(320, 0.07, 'square', 0.08);
  }

  boom() {
    this.noise(0.7, 220, 0.6);
    this.blip(55, 0.6, 'sine', 0.5);
  }

  pop() {
    this.blip(660, 0.09, 'triangle', 0.2);
  }

  goal() {
    this.blip(523, 0.14, 'triangle', 0.25);
    setTimeout(() => this.blip(659, 0.14, 'triangle', 0.25), 130);
    setTimeout(() => this.blip(784, 0.22, 'triangle', 0.3), 260);
  }

  click() {
    this.blip(880, 0.05, 'triangle', 0.12);
  }
}
