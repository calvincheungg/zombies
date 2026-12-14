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
      const len = this.ctx.sampleRate;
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

  /** Big low boom, a bright crack, and a short echo off the graveyard walls. */
  shotgunBlast(): void {
    const ctx = this.ready('weapon');
    if (!ctx) return;
    const t = ctx.currentTime;
    const pitch = 0.92 + Math.random() * 0.16;

    // Body of the blast: noise through a falling lowpass.
    this.noiseBurst(t, 0.55, 1.0, (f) => {
      f.type = 'lowpass';
      f.frequency.setValueAtTime(7000 * pitch, t);
      f.frequency.exponentialRampToValueAtTime(320, t + 0.4);
    });
    // Crack
    this.noiseBurst(t, 0.035, 0.7, (f) => {
      f.type = 'highpass';
      f.frequency.value = 2500;
    });
    // Thump
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.18);
    og.gain.setValueAtTime(1.1, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(og).connect(this.out());
    osc.start(t);
    osc.stop(t + 0.32);
    // Echo
    this.noiseBurst(t + 0.11, 0.5, 0.18, (f) => {
      f.type = 'lowpass';
      f.frequency.setValueAtTime(1400, t + 0.11);
      f.frequency.exponentialRampToValueAtTime(200, t + 0.6);
    });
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
