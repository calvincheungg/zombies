import { describe, expect, it } from 'vitest';
import { scaled } from '../abilities/Ability';
import { CONFIG } from '../config';
import { distance, vec2 } from '../math/vec2';
import { runTicks, testWorld } from '../testing/fixtures';
import { spawnEnemy, type World } from '../World';
import { beginCast, canCast, updateAbilities, updateDash } from './AbilitySystem';
import { updateEnemies } from './AISystem';
import { playerInSmoke, updateAreas } from './AreaSystem';
import { orderAttack, updatePlayerAttack, windupTime } from './AttackSystem';
import { updatePlayerMovement } from './MovementSystem';
import { updateProjectiles } from './ProjectileSystem';

const A = CONFIG.abilities;

/** The ability-relevant part of Game.tick. */
const step = (w: World) => (dt: number) => {
  updateAbilities(w, dt);
  if (!updateDash(w, dt)) {
    updatePlayerAttack(w, dt);
    updatePlayerMovement(w.player, dt, w.statics);
  }
  updateProjectiles(w, dt);
  updateAreas(w, dt);
  updateEnemies(w, dt);
};

const damageTo = (w: World, id: number): number =>
  w.events.reduce((s, e) => (e.type === 'damage' && e.targetId === id ? s + e.amount : s), 0);

describe('Q · Hellfire Slug', () => {
  it('hits the first enemy for impact damage, flares the ones behind it, and recoils the player', () => {
    const w = testWorld();
    const front = spawnEnemy(w, 'dummy', vec2(400, 0))!;
    const behind = spawnEnemy(w, 'dummy', vec2(600, 30))!;
    const beside = spawnEnemy(w, 'dummy', vec2(0, 500))!;
    expect(beginCast(w, 'Q', vec2(1000, 0))).toBe(true);
    runTicks(w, 30, step(w));
    const ad = w.player.attackDamage;
    expect(damageTo(w, front.id)).toBeCloseTo(scaled(A.Q.impactBase, A.Q.impactAdRatio, ad));
    expect(damageTo(w, behind.id)).toBeCloseTo(scaled(A.Q.flareBase, A.Q.flareAdRatio, ad));
    expect(damageTo(w, beside.id)).toBe(0);
    expect(w.player.pos.x).toBeLessThan(-A.Q.selfKnockback * 0.9);
    expect(w.player.cooldowns.Q.remaining).toBeGreaterThan(A.Q.cooldownSec - 1.1);
    expect(canCast(w.player, 'Q')).toBe(false);
  });

  it('scales with attack damage', () => {
    const w = testWorld();
    w.player.attackDamage = 200;
    const d = spawnEnemy(w, 'dummy', vec2(300, 0))!;
    beginCast(w, 'Q', vec2(1000, 0));
    runTicks(w, 30, step(w));
    expect(damageTo(w, d.id)).toBeCloseTo(A.Q.impactBase + A.Q.impactAdRatio * 200);
  });

  it('fizzles at max range if it hits nothing', () => {
    const w = testWorld();
    beginCast(w, 'Q', vec2(1000, 0));
    runTicks(w, 60, step(w));
    expect(w.projectiles).toHaveLength(0);
    expect(w.events.some((e) => e.type === 'slugBurst')).toBe(false);
  });
});

describe('W · Grave Smoke', () => {
  const landTicks = Math.ceil(A.W.flightSec * 30) + 1;

  it('is thrown like a grenade: it lands, bursts for flat damage (no AD scaling) and leaves smoke', () => {
    const w = testWorld();
    w.player.attackDamage = 500;
    const near = spawnEnemy(w, 'dummy', vec2(500, 100))!;
    const far = spawnEnemy(w, 'dummy', vec2(500, 600))!;
    beginCast(w, 'W', vec2(500, 0));
    expect(w.projectiles.some((p) => p.kind === 'canister')).toBe(true);
    expect(w.areas).toHaveLength(0);
    runTicks(w, landTicks, step(w));
    expect(w.events.some((e) => e.type === 'smokeBurst')).toBe(true);
    expect(damageTo(w, near.id)).toBe(A.W.impactDamage);
    expect(damageTo(w, far.id)).toBe(0);
    expect(w.areas.some((a) => a.kind === 'smoke')).toBe(true);
  });

  it('is thrown at most its range', () => {
    const w = testWorld();
    beginCast(w, 'W', vec2(5000, 0));
    runTicks(w, landTicks, step(w));
    const burst = w.events.find((e) => e.type === 'smokeBurst');
    expect(burst && burst.type === 'smokeBurst' && Math.round(burst.at.x)).toBe(A.W.range);
  });

  it('slows and blinds enemies inside: their swings always miss', () => {
    const w = testWorld();
    const z = spawnEnemy(w, 'zombie', vec2(110, 0))!;
    z.hp = z.maxHp = 5000;
    beginCast(w, 'W', vec2(0, 0));
    runTicks(w, landTicks, step(w));
    expect(playerInSmoke(w)).toBe(true);
    w.events.length = 0;
    const hp = w.player.hp;
    runTicks(w, 90, step(w));
    expect(z.blind).toBeGreaterThan(0);
    expect(z.moveSpeed).toBeCloseTo(z.baseMoveSpeed * (1 - A.W.slow));
    expect(w.events.some((e) => e.type === 'zombieWhiff')).toBe(true);
    expect(w.player.hp).toBe(hp);
  });

  it('a blinded zombie loses a player outside the smoke and wanders', () => {
    const w = testWorld();
    const z = spawnEnemy(w, 'zombie', vec2(500, 0))!;
    z.hp = z.maxHp = 5000;
    beginCast(w, 'W', vec2(500, 0));
    runTicks(w, landTicks + 3, step(w));
    expect(playerInSmoke(w)).toBe(false);
    expect(z.brain.wander).not.toBeNull();
    const d0 = distance(z.pos, w.player.pos);
    // It isn't homing in: after a second it's not much closer than it started.
    runTicks(w, 30, step(w));
    expect(distance(z.pos, w.player.pos)).toBeGreaterThan(d0 - z.baseMoveSpeed * (1 - A.W.slow) - 1);
  });
});

describe('E · Quickdraw', () => {
  it('dashes toward the cursor and loads one shell', () => {
    const w = testWorld();
    w.player.weapon.shells = 0;
    w.player.weapon.reloading = 1;
    beginCast(w, 'E', vec2(0, 1000));
    expect(w.player.weapon.shells).toBe(1);
    expect(w.player.weapon.reloading).toBe(1);
    runTicks(w, 10, step(w));
    expect(w.player.pos.y).toBeCloseTo(A.E.distance, 0);
  });

  it('a shell that fills the gun ends the reload', () => {
    const w = testWorld();
    w.player.weapon.shells = 1;
    w.player.weapon.reloading = 1;
    beginCast(w, 'E', vec2(0, 1000));
    expect(w.player.weapon.shells).toBe(2);
    expect(w.player.weapon.reloading).toBeNull();
  });
});

describe('R · Brimstone Charge', () => {
  it('lands at most 750 away, blasts enemies away, then sets them burning', () => {
    const w = testWorld();
    const z = spawnEnemy(w, 'zombie', vec2(750, 0))!;
    z.hp = z.maxHp = 5000;
    beginCast(w, 'R', vec2(2000, 0));
    runTicks(w, Math.ceil((A.R.castTimeSec + A.R.flightSec + A.R.fuseSec) * 30) + 2, step(w));
    const blast = w.events.find((e) => e.type === 'mineBlast');
    expect(blast && blast.type === 'mineBlast' && Math.round(blast.at.x)).toBe(A.R.range);
    expect(damageTo(w, z.id)).toBeCloseTo(scaled(A.R.blastBase, A.R.blastAdRatio, w.player.attackDamage));
    expect(z.stun > 0 || z.knock.t > 0).toBe(true);
    expect(w.areas.some((a) => a.kind === 'fire')).toBe(true);
    // Hold it in the fire: it catches alight and takes damage over time.
    w.events.length = 0;
    z.pos = vec2(750, 0);
    runTicks(w, 60, (dt) => {
      z.pos = vec2(750, 0);
      step(w)(dt);
    });
    expect(z.burn.remaining).toBeGreaterThan(0);
    const dot = w.events.filter((e) => e.type === 'damage' && e.dot);
    expect(dot.length).toBeGreaterThan(0);
  });
});

describe('casting', () => {
  it('a cast mid-windup refunds the attack, and the attack resumes afterwards', () => {
    const w = testWorld();
    const d = spawnEnemy(w, 'dummy', vec2(300, 0))!;
    orderAttack(w.player, d.id);
    runTicks(w, 1, step(w));
    expect(w.player.attack.windup).not.toBeNull();
    beginCast(w, 'Q', vec2(0, -1000));
    expect(w.player.attack.windup).toBeNull();
    expect(w.player.attack.cooldown).toBe(0);
    expect(w.player.attack.targetId).toBe(d.id);
  });

  it('no-cooldowns mode lets abilities be recast at once', () => {
    const w = testWorld({ noCooldowns: true });
    beginCast(w, 'E', vec2(100, 0));
    runTicks(w, 10, step(w));
    expect(canCast(w.player, 'E')).toBe(true);
  });
});

describe('attack responsiveness', () => {
  it('a clicked attack fires within a fifth of a second', () => {
    const w = testWorld();
    expect(windupTime(w.player)).toBeLessThanOrEqual(0.2);
    const d = spawnEnemy(w, 'dummy', vec2(300, 0))!;
    orderAttack(w.player, d.id);
    runTicks(w, Math.ceil(0.2 * 30), step(w));
    expect(w.events.some((e) => e.type === 'shot')).toBe(true);
  });
});
