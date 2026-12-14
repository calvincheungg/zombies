import * as THREE from 'three';

export type NumberKind = 'damage' | 'crit' | 'playerHurt' | 'heal' | 'gold' | 'dodge' | 'burn';

interface FloatingNumber {
  readonly el: HTMLDivElement;
  readonly pos: THREE.Vector3;
  kind: NumberKind;
  age: number;
  life: number;
  driftX: number;
  active: boolean;
}

const LIFE: Readonly<Record<NumberKind, number>> = {
  damage: 0.7,
  crit: 0.95,
  playerHurt: 0.9,
  heal: 1.0,
  gold: 1.1,
  dodge: 0.8,
  burn: 0.6,
};
const POOL_SIZE = 96;

/**
 * Floating combat text, drawn as a pooled DOM layer over the canvas: crisp
 * text, no font textures, no React. Positions are world points projected
 * every frame, so numbers stick to the spot that was hit while they rise.
 */
export class DamageNumbers {
  private readonly layer: HTMLDivElement;
  private readonly pool: FloatingNumber[] = [];
  private next = 0;
  private readonly projected = new THREE.Vector3();

  constructor(container: HTMLElement) {
    this.layer = document.createElement('div');
    this.layer.className = 'dmg-layer';
    container.appendChild(this.layer);
    for (let i = 0; i < POOL_SIZE; i++) {
      const el = document.createElement('div');
      el.className = 'dmg';
      el.style.display = 'none';
      this.layer.appendChild(el);
      this.pool.push({ el, pos: new THREE.Vector3(), kind: 'damage', age: 0, life: 1, driftX: 0, active: false });
    }
  }

  /** `at` is a world point in render units. */
  spawn(kind: NumberKind, text: string, at: THREE.Vector3): void {
    const n = this.pool[this.next] as FloatingNumber;
    this.next = (this.next + 1) % this.pool.length;
    n.kind = kind;
    n.pos.copy(at);
    n.age = 0;
    n.life = LIFE[kind];
    n.driftX = (Math.random() - 0.5) * 40;
    n.active = true;
    n.el.textContent = text;
    n.el.className = `dmg dmg-${kind}`;
    n.el.style.display = 'block';
  }

  update(dtSec: number, camera: THREE.Camera, width: number, height: number): void {
    for (const n of this.pool) {
      if (!n.active) continue;
      n.age += dtSec;
      const t = n.age / n.life;
      if (t >= 1) {
        n.active = false;
        n.el.style.display = 'none';
        continue;
      }
      this.projected.copy(n.pos).project(camera);
      if (this.projected.z > 1) {
        n.el.style.display = 'none';
        continue;
      }
      n.el.style.display = 'block';
      const x = (this.projected.x * 0.5 + 0.5) * width + n.driftX * t;
      const rise = n.kind === 'playerHurt' ? 30 : 55;
      const y = (-this.projected.y * 0.5 + 0.5) * height - rise * (1 - (1 - t) * (1 - t));
      // Crits pop in large and settle; everything fades out over the last 40%.
      const pop = n.kind === 'crit' ? 1 + 0.6 * Math.max(0, 1 - t * 6) : 1 + 0.25 * Math.max(0, 1 - t * 8);
      n.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${pop.toFixed(3)})`;
      n.el.style.opacity = t < 0.6 ? '1' : String(1 - (t - 0.6) / 0.4);
    }
  }

  clear(): void {
    for (const n of this.pool) {
      n.active = false;
      n.el.style.display = 'none';
    }
  }

  dispose(): void {
    this.layer.remove();
  }
}
