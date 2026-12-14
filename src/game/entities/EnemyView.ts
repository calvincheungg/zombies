import * as THREE from 'three';
import { ANCHORS, createModel } from '../art/manifest';
import { CONFIG, RENDER_SCALE } from '../config';
import { MaterialTint } from '../fx/MaterialTint';
import { facingToRotationY, lerp, smoothAngle, type Vec2 } from '../math/vec2';
import type { Enemy } from './Enemy';

const BAR_W = 0.8;
const BAR_H = 0.075;

/** Renders one enemy: interpolated motion, HP bar, hover tint, hit flash, swing telegraph, death. */
export class EnemyView {
  readonly root: THREE.Object3D;
  renderPos: Vec2;
  private readonly body: THREE.Object3D;
  private readonly arms: THREE.Object3D[];
  private readonly tint: MaterialTint;
  private readonly bar = new THREE.Group();
  private readonly barFill: THREE.Sprite;
  private readonly height: number;
  private flash = 0;
  private wobble = 0;
  private walkPhase: number;
  private deathT = 0;
  private visualFacing: number;

  constructor(e: Enemy) {
    this.root = createModel(e.archetype, e.id);
    this.body = this.root.getObjectByName(ANCHORS.body) ?? this.root;
    this.arms = [ANCHORS.armL, ANCHORS.armR]
      .map((n) => this.root.getObjectByName(n))
      .filter((o): o is THREE.Object3D => o !== undefined);
    this.tint = new MaterialTint(this.root);
    this.height = e.archetype === 'dummy' ? 1.45 : 1.15;
    this.renderPos = e.pos;
    this.walkPhase = e.id * 1.7;
    this.visualFacing = e.facing;

    const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x0b0608, fog: false, depthWrite: false }));
    bg.scale.set(BAR_W + 0.04, BAR_H + 0.04, 1);
    const fillColor = e.archetype === 'dummy' ? 0xc9b98f : 0xc0283c;
    this.barFill = new THREE.Sprite(new THREE.SpriteMaterial({ color: fillColor, fog: false, depthWrite: false }));
    this.barFill.center.set(0, 0.5);
    this.barFill.position.x = -BAR_W / 2;
    this.barFill.scale.set(BAR_W, BAR_H, 1);
    this.barFill.renderOrder = 21;
    bg.renderOrder = 20;
    this.bar.add(bg, this.barFill);
    this.bar.position.y = this.height + 0.35;
    this.root.add(this.bar);
  }

  /** Called when this enemy takes damage. */
  onHit(): void {
    this.flash = 1;
    this.wobble = 1;
  }

  sync(e: Enemy, alpha: number, dtSec: number, hovered: boolean): void {
    this.renderPos = lerp(e.prevPos, e.pos, alpha);
    this.root.position.set(this.renderPos.x * RENDER_SCALE, 0, this.renderPos.y * RENDER_SCALE);
    this.visualFacing = smoothAngle(this.visualFacing, e.facing, CONFIG.render.enemyTurnRate, dtSec);
    this.root.rotation.y = facingToRotationY(this.visualFacing);

    // HP bar: dummies always show it, zombies once hurt.
    const frac = e.hp / e.maxHp;
    this.barFill.scale.x = BAR_W * frac;
    this.bar.visible = e.alive && (e.archetype === 'dummy' || frac < 1);
    // Keep the bar level: undo the model's facing rotation.
    this.bar.rotation.y = -this.root.rotation.y;

    // Death: zombies topple, dummies collapse into the ground.
    if (!e.alive) {
      this.deathT = Math.min(1, this.deathT + dtSec * 2.5);
      if (e.archetype === 'zombie') {
        this.body.rotation.x = -this.deathT * (Math.PI / 2);
        this.root.position.y = -Math.max(0, e.deadFor - 1.0) * 0.6;
      } else {
        this.body.scale.y = Math.max(0.05, 1 - this.deathT);
      }
      this.tint.apply(0x000000, 0);
      return;
    }
    this.deathT = 0;
    this.body.scale.y = 1;

    const moving = e.prevPos.x !== e.pos.x || e.prevPos.y !== e.pos.y;
    if (e.stun > 0 && e.archetype === 'zombie') {
      // Staggered: rocked back, arms flung, swaying.
      const k = Math.min(1, e.stun / 0.15);
      this.body.rotation.x = -0.45 * k;
      this.body.rotation.z = Math.sin(performance.now() * 0.03) * 0.1 * k;
      for (const arm of this.arms) arm.rotation.x = -0.6;
    } else if (e.archetype === 'zombie') {
      const windup = e.brain.windup;
      if (moving) this.walkPhase += dtSec * 7;
      // Shambling lurch, or an arms-up lunge during the swing telegraph.
      const swing = windup !== null ? 1 - windup / CONFIG.enemies.zombie.windupSec : 0;
      this.body.rotation.x = 0.15 + (moving ? Math.sin(this.walkPhase) * 0.06 : 0) - swing * 0.35;
      this.body.rotation.z = moving ? Math.sin(this.walkPhase * 0.5) * 0.12 : 0;
      for (const arm of this.arms) arm.rotation.x = -1.25 - swing * 1.4;
    } else {
      this.wobble = Math.max(0, this.wobble - dtSec * 3);
      this.body.rotation.z = Math.sin(this.wobble * 18) * 0.12 * this.wobble;
    }

    // Tint priority: hit flash > swing telegraph > hover highlight.
    this.flash = Math.max(0, this.flash - dtSec * 7);
    if (this.flash > 0) this.tint.apply(0xffffff, this.flash * 0.8);
    else if (e.brain.windup !== null) this.tint.apply(0xff1a2a, 0.35 + 0.25 * Math.sin(performance.now() * 0.03));
    else if (hovered) this.tint.apply(0xd2283f, 0.32);
    else if (e.burn.remaining > 0) this.tint.apply(0xff6a1f, 0.4 + 0.2 * Math.sin(performance.now() * 0.02 + e.id));
    else if (e.blind > 0) this.tint.apply(0x6a6480, 0.35);
    else this.tint.apply(0x000000, 0);
  }

  /** World-space point for aiming tracers at (render units). */
  aimPoint(out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.root.position.x, this.height * 0.6, this.root.position.z);
  }

  /** Where floating numbers start, just above the head (render units). */
  numberAnchor(out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.root.position.x, this.height + 0.55, this.root.position.z);
  }

  get pickHeight(): number {
    return this.height;
  }
}
