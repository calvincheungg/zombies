import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { distance, vec2 } from '../math/vec2';
import { runTicks, testWorld } from '../testing/fixtures';
import { spawnEnemy, type World } from '../World';
import { updateEnemies } from './AISystem';
import { applyShotImpact, orderAttack, startReload, updatePlayerAttack, updateReload, windupTime } from './AttackSystem';
import { damagePlayer } from './HealthSystem';
import { updatePlayerMovement } from './MovementSystem';
import { canRoll, tryRoll, updateRoll } from './RollSystem';

/** Same order as Game.tick, minus input. */
const fullTick = (w: World) => (dt: number): void => {
  const rolling = updateRoll(w, dt);
  updateReload(w, dt);
  if (!rolling) {
    updatePlayerAttack(w, dt);
    updatePlayerMovement(w.player, dt, w.statics);
  }
  updateEnemies(w, dt);
};

const shots = (w: World): number => w.events.filter((e) => e.type === 'shot').length;

describe('shotgun shells and reload', () => {
  it('fires two shells, then reloads automatically before firing again', () => {
    const w = testWorld();
    const d = spawnEnemy(w, 'dummy', vec2(300, 0))!;
    orderAttack(w.player, d.id);
    const period = 1 / w.player.attackSpeed;
    // Two shots take one attack period plus a windup.
    runTicks(w, Math.ceil((period + windupTime(w.player)) * 30) + 2, fullTick(w));
    expect(shots(w)).toBe(2);
    expect(w.player.weapon.shells).toBe(0);
    expect(w.player.weapon.reloading).not.toBeNull();
    expect(w.events.some((e) => e.type === 'reloadStart')).toBe(true);

    // Nothing fires during the reload...
    const before = shots(w);
    runTicks(w, Math.floor((w.player.reloadTime - 0.1) * 30), fullTick(w));
    expect(shots(w)).toBe(before);
    // ...and it resumes once reloaded.
    runTicks(w, Math.ceil(1.0 * 30), fullTick(w));
    expect(w.player.weapon.shells).toBeLessThan(2);
    expect(shots(w)).toBeGreaterThan(before);
  });

  it('reload takes reloadTime and refills both barrels', () => {
    const w = testWorld();
    w.player.weapon.shells = 1;
    expect(startReload(w)).toBe(true);
    runTicks(w, Math.round(w.player.reloadTime * 30) - 1, (dt) => updateReload(w, dt));
    expect(w.player.weapon.shells).toBe(1);
    runTicks(w, 2, (dt) => updateReload(w, dt));
    expect(w.player.weapon.shells).toBe(2);
  });

  it('manual reload does nothing when full', () => {
    const w = testWorld();
    expect(startReload(w)).toBe(false);
  });
});

describe('stun and knockback', () => {
  it('pushes a zombie away from the shooter and interrupts its swing', () => {
    const w = testWorld();
    const z = spawnEnemy(w, 'zombie', vec2(100, 0))!;
    z.brain.windup = 0.2;
    applyShotImpact(z, w.player.pos);
    expect(z.brain.windup).toBeNull();
    runTicks(w, Math.ceil(CONFIG.weapon.knockbackSec * 30) + 1, (dt) => updateEnemies(w, dt));
    expect(z.pos.x).toBeCloseTo(100 + CONFIG.weapon.knockback, 0);
  });

  it('keeps the zombie still while stunned', () => {
    const w = testWorld();
    const z = spawnEnemy(w, 'zombie', vec2(600, 0))!;
    applyShotImpact(z, vec2(1000, 0));
    runTicks(w, Math.ceil(CONFIG.weapon.knockbackSec * 30) + 1, (dt) => updateEnemies(w, dt));
    const held = z.pos;
    runTicks(w, 3, (dt) => updateEnemies(w, dt));
    if (z.stun > 0) expect(z.pos).toEqual(held);
    runTicks(w, Math.ceil(CONFIG.weapon.stunSec * 30) + 3, (dt) => updateEnemies(w, dt));
    expect(distance(z.pos, w.player.pos)).toBeLessThan(distance(held, w.player.pos));
  });

  it('stuns but does not move dummies', () => {
    const w = testWorld();
    const d = spawnEnemy(w, 'dummy', vec2(300, 0))!;
    applyShotImpact(d, w.player.pos);
    runTicks(w, 6, (dt) => updateEnemies(w, dt));
    expect(d.pos).toEqual(vec2(300, 0));
  });
});

describe('roll', () => {
  it('dashes the roll distance toward the target', () => {
    const w = testWorld();
    expect(tryRoll(w, vec2(0, -1000))).toBe(true);
    runTicks(w, Math.ceil(CONFIG.roll.durationSec * 30) + 1, fullTick(w));
    expect(w.player.pos.x).toBeCloseTo(0);
    expect(w.player.pos.y).toBeCloseTo(-CONFIG.roll.distance, 0);
  });

  it('is invincible during i-frames, vulnerable after', () => {
    const w = testWorld();
    tryRoll(w, vec2(500, 0));
    expect(damagePlayer(w, 60)).toBe(0);
    expect(w.events.some((e) => e.type === 'playerDodged')).toBe(true);
    runTicks(w, Math.ceil(CONFIG.roll.iframeSec * 30) + 1, fullTick(w));
    expect(damagePlayer(w, 60)).toBe(60);
  });

  it('has a cooldown, unless the practice no-cooldowns toggle is on', () => {
    const w = testWorld();
    tryRoll(w, vec2(500, 0));
    runTicks(w, Math.ceil(CONFIG.roll.durationSec * 30) + 1, fullTick(w));
    expect(canRoll(w.player)).toBe(false);
    expect(tryRoll(w, vec2(500, 0))).toBe(false);
    runTicks(w, Math.ceil(CONFIG.roll.cooldownSec * 30), fullTick(w));
    expect(canRoll(w.player)).toBe(true);

    const free = testWorld({ noCooldowns: true });
    tryRoll(free, vec2(500, 0));
    runTicks(free, Math.ceil(CONFIG.roll.durationSec * 30) + 1, fullTick(free));
    expect(canRoll(free.player)).toBe(true);
  });

  it('cancels an attack windup with a refund, but keeps reloading', () => {
    const w = testWorld();
    const d = spawnEnemy(w, 'dummy', vec2(300, 0))!;
    orderAttack(w.player, d.id);
    runTicks(w, 2, fullTick(w));
    expect(w.player.attack.windup).not.toBeNull();
    w.player.weapon.reloading = 1;
    tryRoll(w, vec2(-500, 0));
    expect(w.player.attack.windup).toBeNull();
    expect(w.player.attack.cooldown).toBe(0);
    expect(w.player.weapon.reloading).toBe(1);
  });

  it('rolls through zombies', () => {
    const w = testWorld();
    spawnEnemy(w, 'zombie', vec2(120, 0));
    tryRoll(w, vec2(1000, 0));
    runTicks(w, Math.ceil(CONFIG.roll.durationSec * 30) + 1, fullTick(w));
    expect(w.player.pos.x).toBeGreaterThan(200);
  });
});
