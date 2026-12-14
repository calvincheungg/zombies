import * as THREE from 'three';
import { ANCHORS, createModel } from '../art/manifest';
import { CONFIG, RENDER_SCALE } from '../config';
import { MaterialTint } from '../fx/MaterialTint';
import { facingToRotationY, lerp, smoothAngle, type Vec2 } from '../math/vec2';
import { windupTime } from '../systems/AttackSystem';
import type { Player } from './Player';

/** Renders the player from simulation state. Reads the entity and never writes it. */
export class PlayerView {
  readonly root: THREE.Object3D;
  readonly lanternAnchor: THREE.Object3D;
  private readonly body: THREE.Object3D;
  readonly muzzleAnchor: THREE.Object3D;
  private readonly tint: MaterialTint;
  private walkPhase = 0;
  private hurt = 0;
  private recoil = 0;
  private readonly gun: THREE.Object3D | null;
  private readonly gunArm: THREE.Object3D | null;
  private readonly gunRest = { pos: new THREE.Vector3(), rot: new THREE.Euler() };
  private readonly armRestX: number;
  private readonly throwArm: THREE.Object3D | null;
  private readonly throwArmRest = new THREE.Euler();
  private readonly throwArmRestPos = new THREE.Vector3();
  /** Throw follow-through after release, 1 → 0. */
  private throwFollow = 0;
  private dashLean = 0;
  /** 0 at the hip, 1 shouldered. */
  private aim = 0;
  /** Muzzle kick on firing, decays fast. */
  private kick = 0;
  /** Follow-through after the shot (barrels break open and snap shut): 1 → 0. Moving cuts it short. */
  private follow = 0;
  private moveBlend = 0;
  private visualFacing: number;
  /** Interpolated position this frame (world units). */
  renderPos: Vec2;

  constructor(player: Player) {
    this.root = createModel('player');
    this.lanternAnchor = this.root.getObjectByName(ANCHORS.lantern) ?? this.root;
    this.body = this.root.getObjectByName(ANCHORS.body) ?? this.root;
    this.muzzleAnchor = this.root.getObjectByName(ANCHORS.muzzle) ?? this.root;
    this.tint = new MaterialTint(this.root);
    this.gun = this.root.getObjectByName(ANCHORS.gun) ?? null;
    this.gunArm = this.root.getObjectByName(ANCHORS.gunArm) ?? null;
    if (this.gun) {
      this.gunRest.pos.copy(this.gun.position);
      this.gunRest.rot.copy(this.gun.rotation);
    }
    this.armRestX = this.gunArm?.rotation.x ?? 0;
    this.throwArm = this.root.getObjectByName(ANCHORS.throwArm) ?? null;
    if (this.throwArm) {
      this.throwArmRest.copy(this.throwArm.rotation);
      this.throwArmRestPos.copy(this.throwArm.position);
    }
    this.renderPos = player.pos;
    this.visualFacing = player.facing;
  }

  sync(player: Player, alpha: number, dtSec: number): void {
    this.renderPos = lerp(player.prevPos, player.pos, alpha);
    this.root.position.set(this.renderPos.x * RENDER_SCALE, 0, this.renderPos.y * RENDER_SCALE);
    // The simulation turns instantly; the model swings there over a few frames so it reads smoothly.
    this.visualFacing = smoothAngle(this.visualFacing, player.facing, CONFIG.render.playerTurnRate, dtSec);
    this.root.rotation.y = facingToRotationY(this.visualFacing);

    const moving = player.prevPos.x !== player.pos.x || player.prevPos.y !== player.pos.y;
    this.moveBlend += ((moving ? 1 : 0) - this.moveBlend) * Math.min(1, dtSec * 14);
    this.walkPhase += dtSec * player.moveSpeed * 0.036;
    const bob = Math.abs(Math.sin(this.walkPhase)) * 0.045 * this.moveBlend;
    this.body.position.y = bob;
    this.body.rotation.x = 0.08 * this.moveBlend;
    this.body.rotation.z = Math.sin(this.walkPhase) * 0.04 * this.moveBlend;

    this.recoil = Math.max(0, this.recoil - dtSec * 8);
    this.body.position.z = -this.recoil * 0.08;
    this.animateGun(player, moving, dtSec);
    this.animateThrow(player, dtSec);
    // E dash: a low forward lunge (a roll has its own tumble below).
    const dashing = player.dash !== null && player.dash.kind === 'dash';
    this.dashLean += ((dashing ? 1 : 0) - this.dashLean) * Math.min(1, dtSec * (dashing ? 40 : 12));
    this.body.rotation.x += 0.45 * this.dashLean;
    this.body.position.y -= 0.12 * this.dashLean;
    this.hurt = Math.max(0, this.hurt - dtSec * 4);

    // Roll: a forward tumble around the hips, crouched low.
    const r = player.roll;
    if (r.t > 0) {
      const k = 1 - r.t / CONFIG.roll.durationSec;
      this.body.rotation.x = k * Math.PI * 2;
      this.body.position.y = 0.45 * Math.sin(k * Math.PI) * 0.3;
      this.body.scale.setScalar(1 - 0.25 * Math.sin(k * Math.PI));
    } else {
      this.body.scale.setScalar(1);
    }
    // I-frames glow a pale moonlight; damage flashes red.
    if (r.iframes > 0) this.tint.apply(0x9db0e6, 0.45);
    else this.tint.apply(0xff1020, this.hurt * 0.7);
  }

  /**
   * The shotgun's attack animation. Windup shoulders the gun (driven by the
   * simulation's windup, so it lines up exactly with the shot), firing kicks
   * the muzzle up, and the follow-through breaks the barrels open and snaps
   * them shut. Moving during the follow-through cancels it, League-style:
   * the shot has already happened, so nothing is lost.
   */
  private animateGun(player: Player, moving: boolean, dtSec: number): void {
    const gun = this.gun;
    if (!gun) return;
    const a = player.attack;
    const winding = a.windup !== null ? 1 - a.windup / Math.max(1e-6, windupTime(player)) : 0;
    const casting = player.casting !== null && player.casting.slot !== 'W';
    const aimTarget = a.windup !== null ? 0.6 + 0.4 * winding : casting ? 1 : 0;
    // Shoulder fast, lower more gently.
    const rate = aimTarget > this.aim ? 30 : moving ? 14 : 6;
    this.aim += (aimTarget - this.aim) * Math.min(1, dtSec * rate);
    this.kick = Math.max(0, this.kick - dtSec * 9);
    // Walking away cancels the follow-through almost at once.
    const cancel = moving && this.kick < 0.6;
    this.follow = Math.max(0, this.follow - dtSec * (cancel ? 9 : 1.9));
    const u = 1 - this.follow;
    const breakOpen = this.follow > 0 ? Math.sin(Math.PI * Math.min(1, u * 1.1)) * Math.min(1, this.follow * 4) : 0;

    const k = this.aim;
    gun.position.set(
      this.gunRest.pos.x + 0.09 * k,
      this.gunRest.pos.y + 0.15 * k - 0.07 * breakOpen,
      this.gunRest.pos.z + 0.1 * k - 0.13 * this.kick,
    );
    gun.rotation.set(
      this.gunRest.rot.x - 0.08 * k - 0.6 * this.kick + 0.8 * breakOpen,
      this.gunRest.rot.y + 0.12 * k,
      this.gunRest.rot.z - 0.35 * breakOpen,
    );
    if (this.gunArm) this.gunArm.rotation.x = this.armRestX - 0.35 * k + 0.35 * this.kick + 0.4 * breakOpen;
    // Lean into the shot.
    this.body.rotation.x += 0.08 * k - 0.1 * this.kick;
  }

  /**
   * W and R: an overhand throw with the lantern-side arm. It winds back over
   * the cast time (driven by the simulation, so the release lines up with the
   * projectile spawning) and whips through on release.
   */
  private animateThrow(player: Player, dtSec: number): void {
    const arm = this.throwArm;
    if (!arm) return;
    const c = player.casting;
    let windBack = 0;
    if (c && (c.slot === 'W' || c.slot === 'R')) {
      const total = CONFIG.abilities[c.slot].castTimeSec;
      windBack = Math.min(1, (1 - c.remaining / Math.max(1e-6, total)) * 1.25);
    }
    this.throwFollow = Math.max(0, this.throwFollow - dtSec * 4.5);
    // Back over the shoulder (negative x tips the arm up), then down and forward through the release.
    let swing = -2.3 * windBack;
    if (windBack === 0 && this.throwFollow > 0) {
      // Release: whip from over the shoulder to out in front (fast), then settle back to rest.
      const u = 1 - this.throwFollow;
      swing = u < 0.25 ? -2.3 + 3.3 * (u / 0.25) : 1.0 * (1 - (u - 0.25) / 0.75);
    }
    arm.rotation.set(this.throwArmRest.x + swing, this.throwArmRest.y, this.throwArmRest.z);
    arm.position.set(this.throwArmRestPos.x, this.throwArmRestPos.y + 0.12 * windBack, this.throwArmRestPos.z - 0.08 * windBack);
    // Shoulders turn into the throw.
    this.body.rotation.y = -0.35 * windBack + (windBack === 0 ? 0.25 * Math.sin(Math.PI * this.throwFollow) : 0);
  }

  onShot(): void {
    this.recoil = 1;
    this.kick = 1;
    this.follow = 1;
    this.aim = 1;
  }

  /** Q fires a slug: a bigger kick. E has its own motion; W and R are throws. */
  onCast(slot: 'Q' | 'W' | 'E' | 'R'): void {
    if (slot === 'W' || slot === 'R') this.throwFollow = 1;
    if (slot === 'Q') {
      this.recoil = 1.6;
      this.kick = 1.4;
      this.follow = 1;
    }
  }

  onHurt(): void {
    this.hurt = 1;
  }

  muzzleWorld(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld();
    return this.muzzleAnchor.getWorldPosition(out);
  }
}
