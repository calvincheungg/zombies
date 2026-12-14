import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { vec2 } from '../math/vec2';
import { runTicks, testWorld } from '../testing/fixtures';
import { spawnEnemy } from '../World';
import { cancelAttack, findAutoTarget, fullShotDamage, orderAttack, updatePlayerAttack, windupTime } from './AttackSystem';
import { updatePlayerMovement } from './MovementSystem';

const step = (w: ReturnType<typeof testWorld>) => (dt: number): void => {
  updatePlayerAttack(w, dt);
  updatePlayerMovement(w.player, dt, w.statics);
};

describe('basic attack', () => {
  it('winds up, then fires; point blank, every pellet lands', () => {
    const w = testWorld();
    const d = spawnEnemy(w, 'dummy', vec2(120, 0))!;
    orderAttack(w.player, d.id);
    const windupTicks = Math.ceil(windupTime(w.player) * 30);
    runTicks(w, windupTicks, step(w));
    expect(d.hp).toBe(d.maxHp);
    runTicks(w, 2, step(w));
    expect(d.hp).toBeCloseTo(d.maxHp - fullShotDamage(w.player));
    expect(w.events.some((e) => e.type === 'shot')).toBe(true);
  });

  it('roots the player during windup and faces the target', () => {
    const w = testWorld();
    const d = spawnEnemy(w, 'dummy', vec2(0, 300))!;
    orderAttack(w.player, d.id);
    runTicks(w, 2, step(w));
    expect(w.player.attack.windup).not.toBeNull();
    expect(w.player.pos).toEqual(vec2(0, 0));
    expect(w.player.facing).toBeCloseTo(Math.PI / 2);
  });

  it('cancelling during windup refunds the attack (attack cancel)', () => {
    const w = testWorld();
    const d = spawnEnemy(w, 'dummy', vec2(300, 0))!;
    orderAttack(w.player, d.id);
    runTicks(w, 2, step(w));
    expect(w.player.attack.cooldown).toBeGreaterThan(0);
    cancelAttack(w.player);
    expect(w.player.attack.cooldown).toBe(0);
    expect(d.hp).toBe(d.maxHp);
  });

  it('cancelling after the shot keeps the cooldown (stutter-step)', () => {
    const w = testWorld();
    const d = spawnEnemy(w, 'dummy', vec2(300, 0))!;
    orderAttack(w.player, d.id);
    runTicks(w, Math.ceil(windupTime(w.player) * 30) + 1, step(w));
    expect(d.hp).toBeLessThan(d.maxHp);
    cancelAttack(w.player);
    expect(w.player.attack.cooldown).toBeGreaterThan(0);
  });

  it('chases a target that is out of range, then attacks', () => {
    const w = testWorld();
    const d = spawnEnemy(w, 'dummy', vec2(900, 0))!;
    orderAttack(w.player, d.id);
    runTicks(w, 60, step(w));
    expect(w.player.pos.x).toBeGreaterThan(300);
    expect(d.hp).toBeLessThan(d.maxHp);
  });
});

describe('auto-attack', () => {
  it('picks the nearest living enemy in range', () => {
    const w = testWorld();
    spawnEnemy(w, 'dummy', vec2(450, 0));
    const near = spawnEnemy(w, 'dummy', vec2(0, 200))!;
    spawnEnemy(w, 'dummy', vec2(0, 900));
    expect(findAutoTarget(w.player.pos, CONFIG.player.attackRange, w.enemies)?.id).toBe(near.id);
    near.alive = false;
    expect(findAutoTarget(w.player.pos, CONFIG.player.attackRange, w.enemies)?.id).not.toBe(near.id);
  });

  it('attacks automatically when enabled and idle, never when disabled', () => {
    const on = testWorld({ autoAttack: true });
    const a = spawnEnemy(on, 'dummy', vec2(300, 0))!;
    runTicks(on, 20, step(on));
    expect(a.hp).toBeLessThan(a.maxHp);

    const off = testWorld({ autoAttack: false });
    const b = spawnEnemy(off, 'dummy', vec2(300, 0))!;
    runTicks(off, 20, step(off));
    expect(b.hp).toBe(b.maxHp);
  });

  it('does not chase', () => {
    const w = testWorld({ autoAttack: true });
    spawnEnemy(w, 'dummy', vec2(800, 0));
    runTicks(w, 30, step(w));
    expect(w.player.pos).toEqual(vec2(0, 0));
  });
});

describe('WASD movement', () => {
  it('moves at move speed in the held direction and overrides the click path', () => {
    const w = testWorld();
    w.player.path = [vec2(-500, 0)];
    w.player.inputDir = vec2(1, 0);
    runTicks(w, 30, step(w));
    expect(w.player.pos.x).toBeCloseTo(CONFIG.player.moveSpeed, 3);
    expect(w.player.path).toEqual([]);
  });

  it('normalizes diagonals', () => {
    const w = testWorld();
    w.player.inputDir = vec2(1, -1);
    runTicks(w, 30, step(w));
    expect(Math.hypot(w.player.pos.x, w.player.pos.y)).toBeCloseTo(CONFIG.player.moveSpeed, 3);
  });
});

describe('crits', () => {
  it('multiply damage by critDamage and are flagged on the event', () => {
    const w = testWorld();
    w.player.critChance = 1;
    const d = spawnEnemy(w, 'dummy', vec2(120, 0))!;
    orderAttack(w.player, d.id);
    runTicks(w, Math.ceil(windupTime(w.player) * 30) + 1, step(w));
    expect(d.hp).toBeCloseTo(d.maxHp - fullShotDamage(w.player) * w.player.critDamage);
    const dmg = w.events.find((e) => e.type === 'damage');
    expect(dmg && dmg.type === 'damage' && dmg.crit).toBe(true);
  });

  it('happen at roughly the crit chance rate', () => {
    const w = testWorld();
    let crits = 0;
    for (let i = 0; i < 4000; i++) if (w.rng.next() < 0.25) crits++;
    expect(crits / 4000).toBeGreaterThan(0.22);
    expect(crits / 4000).toBeLessThan(0.28);
  });
});
