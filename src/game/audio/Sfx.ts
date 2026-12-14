export type SfxChannel = 'weapon' | 'movement';

export interface VolumeSettings {
  master: number;
  weapon: number;
  movement: number;
  muted: boolean;
}

/**
 * Synthesized sound effects (Web Audio): no audio files to load or license.
 * Each sound plays through a channel gain (weapon, movement) into the master gain.
 * Browsers only allow audio after a user gesture, so the context is created
 * lazily by `unlock()`, which the game calls on the first click or key press.
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly channels = new Map<SfxChannel, GainNode>();
  private noise: AudioBuffer | null = null;
  private volumes: VolumeSettings;
  /** Channel the building blocks below route into; set by each public sound. */
  private bus: AudioNode | null = null;

  constructor(volumes: VolumeSettings) {
    this.volumes = volumes;
  }

  unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.masterGain();
      for (const ch of ['weapon', 'movement'] as const) {
        const g = this.ctx.createGain();
        g.gain.value = this.volumes[ch];
        g.connect(this.master);
        this.channels.set(ch, g);
      }
      // A gentle compressor keeps stacked blasts from clipping.
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(this.ctx.destination);
      // 2s of noise: long enough for the longest burst plus a random start offset.
      const len = this.ctx.sampleRate * 2;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setVolumes(v: VolumeSettings): void {
    this.volumes = v;
    if (this.master) this.master.gain.value = this.masterGain();
    for (const [ch, g] of this.channels) g.gain.value = v[ch];
  }

  private masterGain(): number {
    return this.volumes.muted ? 0 : this.volumes.master;
  }

  /**
   * A deep, heavy blast: a sub-bass drop for the chest thump, saturated low
   * body, a muffled crack on top, and a long rolling echo off the graveyard.
   */
  shotgunBlast(): void {
    const ctx = this.ready('weapon');
    if (!ctx) return;
    const t = ctx.currentTime;
    const pitch = 0.94 + Math.random() * 0.1;

    // Sub-bass drop: the "boom" you feel.
    this.tone(t, 'sine', 85 * pitch, 26, 0.5, 1.3, 0.9);
    // Saturated low punch, driven through a soft clipper for weight.
    this.tone(t, 'triangle', 160 * pitch, 45, 0.16, 0.9, 0.35, true);

    // Body: noise through a lowpass that starts dark and gets darker.
    this.noiseBurst(t, 0.9, 1.0, (f) => {
      f.type = 'lowpass';
      f.Q.value = 0.9;
      f.frequency.setValueAtTime(3200 * pitch, t);
      f.frequency.exponentialRampToValueAtTime(140, t + 0.7);
    });
    // Short muffled crack, kept low in the mix so it doesn't sound thin.
    this.noiseBurst(t, 0.03, 0.28, (f) => {
      f.type = 'bandpass';
      f.frequency.value = 1800;
      f.Q.value = 0.8;
    });
    // Rolling echoes, each darker and quieter.
    for (const [delay, gain, cutoff] of [[0.13, 0.32, 900], [0.29, 0.18, 600], [0.5, 0.09, 400]] as const) {
      this.noiseBurst(t + delay, 0.7, gain, (f) => {
        f.type = 'lowpass';
        f.frequency.setValueAtTime(cutoff, t + delay);
        f.frequency.exponentialRampToValueAtTime(110, t + delay + 0.6);
      });
      this.tone(t + delay, 'sine', 60, 30, 0.4, gain * 0.9, 0.5);
    }
  }

  /** Break open, eject both shells, slide two new ones in. Timed to the reload duration. */
  reloadStart(durationSec: number): void {
    const ctx = this.ready('weapon');
    if (!ctx) return;
    const t = ctx.currentTime;
    this.click(t, 1300, 0.5, 0.03);
    this.click(t + 0.03, 800, 0.35, 0.04);
    // Spent shells clatter out
    this.tink(t + 0.14, 2900, 0.12);
    this.tink(t + 0.19, 2500, 0.1);
    this.tink(t + 0.3, 2200, 0.06);
    // Fresh shells pushed home
    this.click(t + durationSec * 0.45, 600, 0.45, 0.05);
    this.click(t + durationSec * 0.68, 650, 0.45, 0.05);
  }

  /** Cloth-and-dirt whoosh for a roll. */
  roll(): void {
    const ctx = this.ready('movement');
    if (!ctx) return;
    const t = ctx.currentTime;
    this.noiseBurst(t, 0.3, 0.35, (f) => {
      f.type = 'bandpass';
      f.Q.value = 1.2;
      f.frequency.setValueAtTime(500, t);
      f.frequency.exponentialRampToValueAtTime(1800, t + 0.12);
      f.frequency.exponentialRampToValueAtTime(400, t + 0.3);
    });
    this.click(t + 0.28, 300, 0.3, 0.06);
  }

  /** The action snapping shut. */
  reloadDone(): void {
    const ctx = this.ready('weapon');
    if (!ctx) return;
    const t = ctx.currentTime;
    this.click(t, 1700, 0.8, 0.025);
    this.click(t + 0.012, 420, 0.6, 0.06);
  }

  /** Q: a heavier, drier boom than a normal shot, with the slug's whistle. */
  slugFire(): void {
    const ctx = this.ready('weapon');
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tone(t, 'sine', 70, 22, 0.6, 1.2, 1.1);
    this.tone(t, 'triangle', 220, 50, 0.12, 0.5, 0.3, true);
    this.noiseBurst(t, 0.5, 0.8, (f) => {
      f.type = 'lowpass';
      f.frequency.setValueAtTime(2600, t);
      f.frequency.exponentialRampToValueAtTime(160, t + 0.45);
    });
    this.tone(t + 0.02, 'sine', 2400, 900, 0.35, 0.05, 0.4);
  }

  /** A blast: Q's flare is `small`, the R mine is the big one. */
  explosion(big: boolean): void {
    const ctx = this.ready('weapon');
    if (!ctx) return;
    const t = ctx.currentTime;
    const k = big ? 1 : 0.6;
    this.tone(t, 'sine', big ? 60 : 90, 20, big ? 0.9 : 0.5, 1.1 * k, big ? 1.6 : 0.9);
    this.tone(t, 'triangle', 140, 35, 0.25, 0.5 * k, 0.6, true);
    this.noiseBurst(t, big ? 1.6 : 0.8, 1.0 * k, (f) => {
      f.type = 'lowpass';
      f.Q.value = 0.7;
      f.frequency.setValueAtTime(big ? 4000 : 3000, t);
      f.frequency.exponentialRampToValueAtTime(120, t + (big ? 1.4 : 0.7));
    });
    if (big) {
      // Debris pattering down.
      for (let i = 0; i < 6; i++) this.tink(t + 0.35 + i * 0.09 + Math.random() * 0.05, 900 + Math.random() * 1400, 0.03);
    }
  }

  /** W: the canister clanking down, popping, and a long hiss of smoke. */
  smoke(): void {
    const ctx = this.ready('weapon');
    if (!ctx) return;
    const t = ctx.currentTime;
    this.tink(t, 1900, 0.08);
    this.tone(t, 'sine', 140, 50, 0.15, 0.5, 0.3);
    this.noiseBurst(t, 0.25, 0.5, (f) => {
      f.type = 'lowpass';
      f.frequency.setValueAtTime(2200, t);
      f.frequency.exponentialRampToValueAtTime(300, t + 0.2);
    });
    this.noiseBurst(t + 0.03, 1.6, 0.3, (f) => {
      f.type = 'highpass';
      f.frequency.setValueAtTime(2500, t);
      f.frequency.exponentialRampToValueAtTime(900, t + 1.5);
    });
  }

  /** E: a sharp whoosh, then a shell clicking into the breech. */
  dash(): void {
    const ctx = this.ready('movement');
    if (!ctx) return;
    const t = ctx.currentTime;
    this.noiseBurst(t, 0.18, 0.4, (f) => {
      f.type = 'bandpass';
      f.Q.value = 1.5;
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(3000, t + 0.08);
      f.frequency.exponentialRampToValueAtTime(700, t + 0.18);
    });
    if (this.ready('weapon')) this.click(t + 0.12, 650, 0.45, 0.05);
  }

  /** R: the charge leaving the hand. */
  throwCharge(): void {
    const ctx = this.ready('weapon');
    if (!ctx) return;
    const t = ctx.currentTime;
    this.noiseBurst(t, 0.3, 0.25, (f) => {
      f.type = 'bandpass';
      f.frequency.setValueAtTime(400, t);
      f.frequency.exponentialRampToValueAtTime(1200, t + 0.25);
    });
  }

  /** R: the charge thudding down and its fuse hissing. */
  mineLanded(): void {
    const ctx = this.ready('weapon');
    if (!ctx) return;
    const t = ctx.currentTime;
    this.click(t, 260, 0.6, 0.08);
    this.tink(t + 0.02, 1500, 0.06);
    this.noiseBurst(t + 0.05, 0.25, 0.18, (f) => {
      f.type = 'highpass';
      f.frequency.value = 4000;
    });
  }

  dispose(): void {
    void this.ctx?.close();
    this.ctx = null;
  }

  // ---------------------------------------------------------------- building blocks

  /** The context if this channel is audible, and routes the building blocks into it. */
  private ready(channel: SfxChannel): AudioContext | null {
    if (!this.ctx || this.ctx.state !== 'running' || this.masterGain() <= 0 || this.volumes[channel] <= 0) return null;
    this.bus = this.channels.get(channel) ?? null;
    return this.bus ? this.ctx : null;
  }

  private out(): AudioNode {
    return this.bus as AudioNode;
  }

  private noiseBurst(start: number, dur: number, gain: number, shape: (f: BiquadFilterNode) => void): void {
    const ctx = this.ctx as AudioContext;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    shape(f);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(f).connect(g).connect(this.out());
    src.start(start, Math.random() * 0.5);
    src.stop(start + dur + 0.02);
  }

  /** A pitch-dropping oscillator hit, optionally saturated. */
  private tone(
    start: number,
    type: OscillatorType,
    from: number,
    to: number,
    dropSec: number,
    gain: number,
    decaySec: number,
    saturate = false,
  ): void {
    const ctx = this.ctx as AudioContext;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + dropSec);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, start + decaySec);
    let node: AudioNode = osc;
    if (saturate) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.softClip();
      node = osc.connect(shaper);
    }
    node.connect(g).connect(this.out());
    osc.start(start);
    osc.stop(start + decaySec + 0.05);
  }

  private clipCurve: Float32Array<ArrayBuffer> | null = null;

  private softClip(): Float32Array<ArrayBuffer> {
    if (!this.clipCurve) {
      const n = 1024;
      this.clipCurve = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * 2 - 1;
        this.clipCurve[i] = Math.tanh(x * 3);
      }
    }
    return this.clipCurve;
  }

  /** Short metallic click: band-passed noise. */
  private click(start: number, freq: number, gain: number, dur: number): void {
    this.noiseBurst(start, dur, gain, (f) => {
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = 3;
    });
  }

  /** Small ringing tink, like a brass shell hitting stone. */
  private tink(start: number, freq: number, gain: number): void {
    const ctx = this.ctx as AudioContext;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
    osc.connect(g).connect(this.out());
    osc.start(start);
    osc.stop(start + 0.14);
  }
}
