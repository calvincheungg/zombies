import { scaled } from '../abilities/Ability';
import { CONFIG } from '../config';
import type { Enemy } from '../entities/Enemy';
import { angleDelta, angleOf, distance, lerp, sub, vec2, type Vec2 } from '../math/vec2';
import type { Projectile, World } from '../World';
import { applyKnockback, damageEnemy } from './AttackSystem';
import { rayCircle, rayObstacle } from './pellets';

/** Advances the Q slug and the R mine charge. */
export function updateProjectiles(world: World, dt: number): void {
  const keep: Projectile[] = [];
  for (const pr of world.projectiles) {
    pr.prevPos = pr.pos;
    const alive =
      pr.kind === 'slug' ? updateSlug(world, pr, dt) : pr.kind === 'mine' ? updateMine(world, pr, dt) : updateCanister(world, pr, dt);
    if (alive) keep.push(pr);
  }
  world.projectiles = keep;
}

function updateSlug(world: World, s: Extract<Projectile, { kind: 'slug' }>, dt: number): boolean {
  const Q = CONFIG.abilities.Q;
  const step = Math.min(Q.speed * dt, Q.range - s.traveled);
  let hitT = step;
  let hitEnemy: Enemy | null = null;
  for (const ob of world.statics.projectileBlockers) hitT = Math.min(hitT, rayObstacle(s.pos, s.dir, ob));
  const wallT = hitT;
  for (const e of world.enemies) {
    if (!e.alive) continue;
    const t = rayCircle(s.pos, s.dir, e.pos, e.radius + Q.width);
    if (t <= hitT) {
      hitT = t;
      hitEnemy = e;
    }
  }
  const at = vec2(s.pos.x + s.dir.x * hitT, s.pos.y + s.dir.y * hitT);
  if (hitEnemy || wallT < step) {
    s.pos = at;
    detonateSlug(world, at, s.dir, hitEnemy);
    return false;
  }
  s.pos = at;
  s.traveled += step;
  // Out of range with no impact: the slug fizzles.
  return s.traveled < Q.range - 1e-6;
}

/** Impact damage on the enemy struck, then a cone of flame behind the impact point. */
export function detonateSlug(world: World, at: Vec2, dir: Vec2, struck: Enemy | null): void {
  const Q = CONFIG.abilities.Q;
  const ad = world.player.attackDamage;
  world.events.push({ type: 'slugBurst', at, dir });
  if (struck && !damageEnemy(world, struck, scaled(Q.impactBase, Q.impactAdRatio, ad))) {
    applyKnockback(struck, world.player.pos, Q.impactKnockback, 0.16, Q.impactStunSec);
  }
  const aim = angleOf(dir);
  const half = (Q.flareAngleDeg * Math.PI) / 360;
  const flare = scaled(Q.flareBase, Q.flareAdRatio, ad);
  for (const e of world.enemies) {
    if (!e.alive || e === struck) continue;
    const to = sub(e.pos, at);
    const d = Math.hypot(to.x, to.y);
    if (d - e.radius > Q.flareLength) continue;
    // Inside the cone, or touching its apex.
    if (d > e.radius && Math.abs(angleDelta(aim, angleOf(to))) > half + Math.asin(Math.min(1, e.radius / d))) continue;
    if (!damageEnemy(world, e, flare)) applyKnockback(e, at, 40, 0.1, 0.2);
  }
}

function updateCanister(world: World, c: Extract<Projectile, { kind: 'canister' }>, dt: number): boolean {
  const W = CONFIG.abilities.W;
  c.t += dt;
  c.pos = lerp(c.from, c.to, Math.min(1, c.t / W.flightSec));
  if (c.t < W.flightSec) return true;
  burstSmoke(world, c.to);
  return false;
}

/** The canister pops: flat damage to everyone in the cloud's radius, then the cloud. */
export function burstSmoke(world: World, at: Vec2): void {
  const W = CONFIG.abilities.W;
  world.events.push({ type: 'smokeBurst', at });
  for (const e of world.enemies) {
    if (e.alive && distance(e.pos, at) - e.radius <= W.radius) damageEnemy(world, e, W.impactDamage);
  }
  world.areas.push({ id: world.nextEntityId++, kind: 'smoke', pos: at, radius: W.radius, remaining: W.durationSec, total: W.durationSec, dps: 0 });
}

function updateMine(world: World, m: Extract<Projectile, { kind: 'mine' }>, dt: number): boolean {
  const R = CONFIG.abilities.R;
  m.t += dt;
  m.pos = m.t < R.flightSec ? lerp(m.from, m.to, m.t / R.flightSec) : m.to;
  if (!m.landed && m.t >= R.flightSec) {
    m.landed = true;
    world.events.push({ type: 'mineLanded', id: m.id, at: m.to });
  }
  if (m.t < R.flightSec + R.fuseSec) return true;
  detonateMine(world, m.to);
  return false;
}

/** The blast: damage, stun and a big shove (stronger near the centre), then burning ground. */
export function detonateMine(world: World, at: Vec2): void {
  const R = CONFIG.abilities.R;
  const ad = world.player.attackDamage;
  world.events.push({ type: 'mineBlast', at });
  const dmg = scaled(R.blastBase, R.blastAdRatio, ad);
  for (const e of world.enemies) {
    if (!e.alive) continue;
    const d = distance(e.pos, at);
    if (d - e.radius > R.blastRadius) continue;
    const falloff = 1 - 0.5 * Math.min(1, d / R.blastRadius);
    if (!damageEnemy(world, e, dmg)) applyKnockback(e, at, R.blastKnockback * falloff, 0.22, R.blastStunSec);
  }
  world.areas.push({
    id: world.nextEntityId++,
    kind: 'fire',
    pos: at,
    radius: R.fireRadius,
    remaining: R.fireDurationSec,
    total: R.fireDurationSec,
    dps: scaled(R.burnDpsBase, R.burnDpsAdRatio, ad),
  });
}
