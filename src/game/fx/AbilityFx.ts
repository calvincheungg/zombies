import * as THREE from 'three';
import { PALETTE } from '../art/palette';
import { CONFIG, RENDER_SCALE } from '../config';
import type { EntityId } from '../commands';
import { lerp, type Vec2 } from '../math/vec2';
import type { AreaEffect, Projectile } from '../World';

const S = RENDER_SCALE;
/** How long a smoke cloud takes to evaporate after it ends. */
const SMOKE_CLEAR_SEC = 1.6;
/** Peak opacity of each smoke wisp: low, so enemies inside stay visible. */
const SMOKE_OPACITY = 0.26;

/** A soft round sprite texture: `inner` fading to transparent `outer`. */
function radialTexture(inner: string, mid: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.45, mid);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface Burst {
  sprite: THREE.Sprite;
  light: THREE.PointLight;
  age: number;
  life: number;
  size: number;
  power: number;
}

interface Flare {
  mesh: THREE.Mesh;
  age: number;
}

interface AreaView {
  root: THREE.Group;
  kind: AreaEffect['kind'];
  /** Seconds since the area ended, while smoke evaporates; null while active. */
  clearing: number | null;
  puffs: { sprite: THREE.Sprite; phase: number; r: number; a: number; w: number; h: number }[];
  disk: THREE.Mesh | null;
  light: THREE.PointLight | null;
}

/**
 * Everything the shotgunner's abilities draw: the slug and its trail, the
 * thrown charge, explosions, the cone of flame, smoke clouds and burning
 * ground. Lights are pooled and always in the scene (intensity 0 when idle).
 */
export class AbilityFx {
  private readonly smokeTex = radialTexture('rgba(150,142,170,0.85)', 'rgba(90,84,110,0.5)');
  /** Thin, soft wisps for the cloud itself, so enemies inside stay readable. */
  private readonly wispTex = radialTexture('rgba(185,180,205,0.55)', 'rgba(130,125,150,0.2)');
  private readonly fireTex = radialTexture('rgba(255,230,150,1)', 'rgba(255,110,30,0.6)');
  private readonly emberTex = radialTexture('rgba(255,120,40,0.75)', 'rgba(150,30,10,0.35)');
  private readonly slugs = new Map<EntityId, THREE.Group>();
  private readonly mines = new Map<EntityId, THREE.Group>();
  private readonly areas = new Map<EntityId, AreaView>();
  private readonly bursts: Burst[] = [];
  private readonly flares: Flare[] = [];
  private readonly fireLights: THREE.PointLight[] = [];
  private readonly pops: { sprite: THREE.Sprite; age: number }[] = [];
  private time = 0;
  private lastDt = 0;

  constructor(private readonly scene: THREE.Scene) {
    for (let i = 0; i < 3; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: this.fireTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
      );
      sprite.visible = false;
      const light = new THREE.PointLight(PALETTE.flame, 0, 9, 1.6);
      scene.add(sprite, light);
      this.bursts.push({ sprite, light, age: Infinity, life: 1, size: 1, power: 0 });
    }
    for (let i = 0; i < 2; i++) {
      const geo = new THREE.CircleGeometry(1, 20, 0, 1);
      const mat = new THREE.MeshBasicMaterial({
        color: PALETTE.ember,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      this.flares.push({ mesh, age: Infinity });
    }
    for (let i = 0; i < 2; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false }));
      sprite.visible = false;
      scene.add(sprite);
      this.pops.push({ sprite, age: Infinity });
    }
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight(PALETTE.ember, 0, 6, 1.4);
      scene.add(l);
      this.fireLights.push(l);
    }
  }

  /** An explosion flash at a world point. */
  burst(at: Vec2, big: boolean): void {
    const b = this.bursts.reduce((oldest, x) => (x.age > oldest.age ? x : oldest));
    b.age = 0;
    b.life = big ? 0.55 : 0.35;
    b.size = big ? 5.4 : 2.6;
    b.power = big ? 90 : 45;
    b.sprite.position.set(at.x * S, 0.5, at.y * S);
    b.light.position.set(at.x * S, 1.2, at.y * S);
    b.sprite.visible = true;
  }

  /** Q's flame cone fanning out from `at` along `dir`. */
  flare(at: Vec2, dir: Vec2): void {
    const Q = CONFIG.abilities.Q;
    const f = this.flares.reduce((oldest, x) => (x.age > oldest.age ? x : oldest));
    const half = (Q.flareAngleDeg * Math.PI) / 360;
    f.mesh.geometry.dispose();
    f.mesh.geometry = new THREE.CircleGeometry(Q.flareLength * S, 20, -half, half * 2);
    f.mesh.position.set(at.x * S, 0.06, at.y * S);
    // CircleGeometry fans around +x in its own plane; after laying it flat, rotate so +x points along dir.
    f.mesh.rotation.set(-Math.PI / 2, 0, Math.atan2(-dir.y, dir.x));
    f.age = 0;
    f.mesh.visible = true;
  }

  sync(projectiles: readonly Projectile[], areas: readonly AreaEffect[], alpha: number, dtSec: number): void {
    this.time += dtSec;
    this.lastDt = dtSec;
    this.syncProjectiles(projectiles, alpha);
    this.syncAreas(areas);
    for (const b of this.bursts) {
      b.age += dtSec;
      if (b.age >= b.life) {
        b.sprite.visible = false;
        b.light.intensity = 0;
        continue;
      }
      const k = b.age / b.life;
      b.sprite.scale.setScalar(b.size * (0.35 + 0.65 * Math.sqrt(k)));
      (b.sprite.material as THREE.SpriteMaterial).opacity = 1 - k;
      b.light.intensity = b.power * (1 - k) * (1 - k);
    }
    for (const p of this.pops) {
      p.age += dtSec;
      const life = 0.5;
      if (p.age >= life) {
        p.sprite.visible = false;
        continue;
      }
      const k = p.age / life;
      p.sprite.scale.setScalar(CONFIG.abilities.W.radius * S * 2.2 * (0.25 + 0.75 * Math.sqrt(k)));
      (p.sprite.material as THREE.SpriteMaterial).opacity = 0.9 * (1 - k);
    }
    for (const f of this.flares) {
      f.age += dtSec;
      const life = 0.32;
      const mat = f.mesh.material as THREE.MeshBasicMaterial;
      if (f.age >= life) {
        f.mesh.visible = false;
        continue;
      }
      const k = f.age / life;
      mat.opacity = 0.85 * (1 - k);
      f.mesh.scale.setScalar(0.4 + 0.6 * Math.min(1, k * 3));
    }
  }

  private syncProjectiles(projectiles: readonly Projectile[], alpha: number): void {
    const liveSlugs = new Set<EntityId>();
    const liveMines = new Set<EntityId>();
    for (const pr of projectiles) {
      const pos = lerp(pr.prevPos, pr.pos, alpha);
      if (pr.kind === 'slug') {
        liveSlugs.add(pr.id);
        let g = this.slugs.get(pr.id);
        if (!g) {
          g = this.buildSlug();
          this.slugs.set(pr.id, g);
          this.scene.add(g);
        }
        g.position.set(pos.x * S, 0.85, pos.y * S);
        g.rotation.y = Math.atan2(pr.dir.x, pr.dir.y);
      } else if (pr.kind === 'canister') {
        // Canisters share the thrown-object map with mines (ids are unique).
        liveMines.add(pr.id);
        let g = this.mines.get(pr.id);
        if (!g) {
          g = this.buildCanister();
          this.mines.set(pr.id, g);
          this.scene.add(g);
        }
        const k = Math.min(1, pr.t / CONFIG.abilities.W.flightSec);
        g.position.set(pos.x * S, 0.15 + 1.9 * 4 * k * (1 - k), pos.y * S);
        g.rotation.set(k * 14, Math.atan2(pr.to.x - pr.from.x, pr.to.y - pr.from.y), 0);
      } else {
        liveMines.add(pr.id);
        let g = this.mines.get(pr.id);
        if (!g) {
          g = this.buildMine();
          this.mines.set(pr.id, g);
          this.scene.add(g);
        }
        const R = CONFIG.abilities.R;
        const k = Math.min(1, pr.t / R.flightSec);
        g.position.set(pos.x * S, 0.1 + 2.6 * 4 * k * (1 - k), pos.y * S);
        g.rotation.x = k < 1 ? k * 9 : 0;
        // The fuse light blinks faster as it burns down.
        const blink = g.getObjectByName('fuse');
        if (blink) blink.visible = !pr.landed || Math.sin(this.time * 40) > 0;
      }
    }
    this.prune(this.slugs, liveSlugs);
    this.prune(this.mines, liveMines);
  }

  private syncAreas(areas: readonly AreaEffect[]): void {
    const live = new Set<EntityId>();
    let fireLight = 0;
    for (const a of areas) {
      live.add(a.id);
      let v = this.areas.get(a.id);
      if (!v) {
        v = a.kind === 'smoke' ? this.buildSmoke(a) : this.buildFire(a);
        this.areas.set(a.id, v);
        this.scene.add(v.root);
      }
      const age = a.total - a.remaining;
      if (a.kind === 'smoke') {
        this.animateSmoke(v, age, 0);
        continue;
      }
      // Swell in quickly, thin out at the end.
      const fade = Math.min(1, age / 0.35) * Math.min(1, a.remaining / 0.6);
      for (const pf of v.puffs) {
        const flick = 0.75 + 0.25 * Math.sin(this.time * 13 + pf.phase * 7);
        pf.sprite.scale.set(pf.w * flick, pf.h * flick, 1);
        pf.sprite.position.y = 0.4 + 0.08 * Math.sin(this.time * 9 + pf.phase);
        (pf.sprite.material as THREE.SpriteMaterial).opacity = fade * flick;
      }
      if (v.disk) (v.disk.material as THREE.MeshBasicMaterial).opacity = 0.7 * fade;
      const l = this.fireLights[fireLight++];
      if (l) {
        l.position.set(a.pos.x * S, 0.8, a.pos.y * S);
        l.intensity = 14 * fade * (0.85 + 0.15 * Math.sin(this.time * 17));
      }
    }
    for (let i = fireLight; i < this.fireLights.length; i++) (this.fireLights[i] as THREE.PointLight).intensity = 0;
    for (const [id, v] of this.areas) {
      if (live.has(id)) continue;
      if (v.kind === 'smoke') {
        // The cloud doesn't vanish: it lifts, spreads and thins out.
        v.clearing = (v.clearing ?? 0) + this.lastDt;
        if (v.clearing < SMOKE_CLEAR_SEC) {
          this.animateSmoke(v, Infinity, v.clearing / SMOKE_CLEAR_SEC);
          continue;
        }
      }
      this.disposeObject(v.root);
      this.areas.delete(id);
    }
  }

  /**
   * Smoke: faint, low, slowly swirling wisps plus a soft ring at the edge, so
   * the area reads clearly and the enemies inside stay visible. `clear` runs
   * 0 → 1 as the cloud evaporates after it ends.
   */
  private animateSmoke(v: AreaView, age: number, clear: number): void {
    const form = Math.min(1, age / 0.5);
    const lift = clear * clear;
    const thin = Math.pow(1 - clear, 1.6);
    for (const pf of v.puffs) {
      const ang = pf.a + this.time * 0.15;
      // Billows out from the canister, then (when clearing) drifts outward and up.
      const spread = pf.r * (0.3 + 0.7 * form) * (1 + 0.45 * clear);
      pf.sprite.position.set(
        Math.cos(ang) * spread,
        0.45 + 0.1 * Math.sin(this.time * 0.8 + pf.phase) + 1.3 * lift,
        Math.sin(ang) * spread,
      );
      pf.sprite.scale.set(pf.w * (1 + 0.5 * clear), pf.h * (1 + 0.9 * clear), 1);
      (pf.sprite.material as THREE.SpriteMaterial).opacity = SMOKE_OPACITY * Math.min(1, age / 0.35) * thin;
    }
    if (v.disk) {
      (v.disk.material as THREE.MeshBasicMaterial).opacity = 0.22 * form * Math.max(0, 1 - clear * 3);
      v.disk.rotation.z = -this.time * 0.15;
    }
  }

  private buildSlug(): THREE.Group {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: PALETTE.flameCore, fog: false }));
    g.add(core);
    const trail = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 1.4, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: PALETTE.ember, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    // Cone tip at the slug, widening behind it.
    trail.rotation.x = Math.PI / 2;
    trail.position.z = -0.7;
    g.add(trail);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.fireTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    glow.scale.setScalar(0.8);
    g.add(glow);
    return g;
  }

  /** A dented tin smoke canister with a verdigris band, trailing a wisp. */
  private buildCanister(): THREE.Group {
    const g = new THREE.Group();
    const tin = new THREE.MeshStandardMaterial({ color: 0x55525e, roughness: 0.5, metalness: 0.7 });
    const band = new THREE.MeshStandardMaterial({ color: 0x3f7a5a, roughness: 0.6, metalness: 0.3, emissive: 0x0d2a1a });
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.26, 8), tin));
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 8), band));
    const pin = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.01, 4, 8), tin);
    pin.position.y = 0.15;
    g.add(pin);
    const wisp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, opacity: 0.6, depthWrite: false }));
    wisp.scale.setScalar(0.5);
    g.add(wisp);
    return g;
  }

  /** The canister popping: a quick ballooning puff of smoke (the cloud itself follows). */
  smokePop(at: Vec2): void {
    const p = this.pops.reduce((oldest, x) => (x.age > oldest.age ? x : oldest));
    p.age = 0;
    p.sprite.position.set(at.x * S, 0.6, at.y * S);
    p.sprite.visible = true;
  }

  private buildMine(): THREE.Group {
    const g = new THREE.Group();
    const iron = new THREE.MeshStandardMaterial({ color: PALETTE.iron, roughness: 0.6, metalness: 0.6 });
    const brass = new THREE.MeshStandardMaterial({ color: 0x8a6a2a, roughness: 0.4, metalness: 0.8 });
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.12, 8), iron));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.08, 8), brass);
    cap.position.y = 0.09;
    g.add(cap);
    const fuse = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff3020, fog: false }));
    fuse.name = 'fuse';
    fuse.position.y = 0.16;
    g.add(fuse);
    return g;
  }

  private buildSmoke(a: AreaEffect): AreaView {
    const root = new THREE.Group();
    root.position.set(a.pos.x * S, 0, a.pos.y * S);
    const puffs: AreaView['puffs'] = [];
    const R = a.radius * S;
    for (let i = 0; i < 18; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.wispTex, transparent: true, depthWrite: false, opacity: 0 }));
      const r = i === 0 ? 0 : R * (0.25 + 0.7 * ((i * 0.618) % 1));
      // Wide, low wisps rather than tall balls: they hug the ground.
      const size = R * (0.7 + 0.35 * ((i * 0.37) % 1));
      root.add(sprite);
      puffs.push({ sprite, phase: i * 1.7, r, a: i * 2.4, w: size, h: size * 0.6 });
    }
    // A faint ring marks exactly where the smoke's edge is.
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(R * 0.96, R, 48),
      new THREE.MeshBasicMaterial({ color: 0xb8b2d0, transparent: true, opacity: 0, depthWrite: false, fog: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    root.add(ring);
    return { root, kind: 'smoke', clearing: null, puffs, disk: ring, light: null };
  }

  private buildFire(a: AreaEffect): AreaView {
    const root = new THREE.Group();
    root.position.set(a.pos.x * S, 0, a.pos.y * S);
    const R = a.radius * S;
    const disk = new THREE.Mesh(
      new THREE.CircleGeometry(R, 28),
      new THREE.MeshBasicMaterial({ map: this.emberTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    disk.rotation.x = -Math.PI / 2;
    disk.position.y = 0.03;
    disk.scale.setScalar(1.6);
    root.add(disk);
    const puffs: AreaView['puffs'] = [];
    for (let i = 0; i < 14; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: this.fireTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false }),
      );
      const r = R * Math.sqrt((i + 0.5) / 14) * 0.9;
      const ang = i * 2.4;
      sprite.position.set(Math.cos(ang) * r, 0.4, Math.sin(ang) * r);
      root.add(sprite);
      puffs.push({ sprite, phase: i * 1.3, r, a: ang, w: 0.55, h: 0.95 });
    }
    return { root, kind: 'fire', clearing: null, puffs, disk, light: null };
  }

  private prune(map: Map<EntityId, THREE.Group>, live: Set<EntityId>): void {
    for (const [id, g] of map) {
      if (live.has(id)) continue;
      this.disposeObject(g);
      map.delete(id);
    }
  }

  private disposeObject(root: THREE.Object3D): void {
    this.scene.remove(root);
    root.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
        // Sprites share one geometry inside three.js; textures here are shared too.
        if (!(o instanceof THREE.Sprite)) o.geometry.dispose();
        const mats: THREE.Material[] = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) m.dispose();
      }
    });
  }
}
