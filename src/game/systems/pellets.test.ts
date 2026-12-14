import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { vec2 } from '../math/vec2';
import { Rng } from '../rng';
import { testWorld } from '../testing/fixtures';
import { spawnEnemy } from '../World';
import { fireShot, fullShotDamage } from './AttackSystem';
import { firePellets, rayCircle, rayRect } from './pellets';

const SPREAD = (CONFIG.weapon.spreadDeg * Math.PI) / 180;

describe('ray casts', () => {
  it('hit circles and rects at the right distance', () => {
    expect(rayCircle(vec2(0, 0), vec2(1, 0), vec2(100, 0), 10)).toBeCloseTo(90);
    expect(rayCircle(vec2(0, 0), vec2(1, 0), vec2(100, 50), 10)).toBe(Infinity);
    expect(rayCircle(vec2(0, 0), vec2(-1, 0), vec2(100, 0), 10)).toBe(Infinity);
    expect(rayRect(vec2(0, 0), vec2(1, 0), vec2(50, -10), vec2(70, 10))).toBeCloseTo(50);
    expect(rayRect(vec2(0, 0), vec2(0, 1), vec2(50, -10), vec2(70, 10))).toBe(Infinity);
  });
});

describe('firePellets', () => {
  it('lands every pellet on one target up close', () => {
    const r = firePellets(vec2(0, 0), 0, 4, SPREAD, 460, [{ id: 7, pos: vec2(100, 0), radius: 34 }], [], new Rng(1));
    expect(r.filter((p) => p.hitId === 7)).toHaveLength(4);
  });

  it('can miss entirely when nothing is in the cone', () => {
    const r = firePellets(vec2(0, 0), 0, 4, SPREAD, 460, [{ id: 7, pos: vec2(0, 300), radius: 34 }], [], new Rng(1));
    expect(r.every((p) => p.hitId === null)).toBe(true);
    // Misses fly to max range.
    for (const p of r) expect(Math.hypot(p.end.x, p.end.y)).toBeCloseTo(460);
  });

  it('spreads out at range: a lone far target takes only some pellets', () => {
    const r = firePellets(vec2(0, 0), 0, 4, SPREAD, 460, [{ id: 7, pos: vec2(400, 0), radius: 34 }], [], new Rng(1));
    const hits = r.filter((p) => p.hitId === 7).length;
    expect(hits).toBeGreaterThan(0);
    expect(hits).toBeLessThan(4);
  });

  it('splits between several targets, each pellet hitting the nearest in its path', () => {
    const targets = [
      { id: 1, pos: vec2(300, -45), radius: 34 },
      { id: 2, pos: vec2(300, 45), radius: 34 },
    ];
    const r = firePellets(vec2(0, 0), 0, 4, SPREAD, 460, targets, [], new Rng(3));
    const ids = new Set(r.map((p) => p.hitId).filter((x) => x !== null));
    expect(ids).toEqual(new Set([1, 2]));
  });

  it('is blocked by obstacles', () => {
    const r = firePellets(
      vec2(0, 0),
      0,
      4,
      SPREAD,
      460,
      [{ id: 7, pos: vec2(200, 0), radius: 34 }],
      [{ kind: 'rect', min: vec2(80, -100), max: vec2(100, 100) }],
      new Rng(1),
    );
    expect(r.every((p) => p.hitId === null)).toBe(true);
    for (const p of r) expect(p.end.x).toBeCloseTo(80, 0);
  });
});

describe('fireShot', () => {
  it('deals one combined damage instance per target and scales with attack damage', () => {
    const w = testWorld();
    const d = spawnEnemy(w, 'dummy', vec2(110, 0))!;
    fireShot(w, 0);
    expect(d.hp).toBeCloseTo(d.maxHp - fullShotDamage(w.player));
    const dmg = w.events.filter((e) => e.type === 'damage');
    expect(dmg).toHaveLength(1);
    expect(dmg[0]?.type === 'damage' && dmg[0].pellets).toBe(w.player.pellets);

    const strong = testWorld();
    strong.player.attackDamage *= 2;
    const d2 = spawnEnemy(strong, 'dummy', vec2(110, 0))!;
    fireShot(strong, 0);
    expect(d2.maxHp - d2.hp).toBeCloseTo(2 * (d.maxHp - d.hp));
  });

  it('uses a shell even on a complete miss', () => {
    const w = testWorld();
    fireShot(w, 0);
    expect(w.player.weapon.shells).toBe(w.player.weapon.maxShells - 1);
    expect(w.events.some((e) => e.type === 'damage')).toBe(false);
    expect(w.events.some((e) => e.type === 'shot')).toBe(true);
  });

  it('shoves harder when more pellets land', () => {
    const near = testWorld();
    const z1 = spawnEnemy(near, 'zombie', vec2(110, 0))!;
    fireShot(near, 0);
    const far = testWorld();
    const z2 = spawnEnemy(far, 'zombie', vec2(400, 0))!;
    fireShot(far, 0);
    const farHit = far.events.find((e) => e.type === 'damage');
    expect(farHit?.type === 'damage' && farHit.pellets).toBeLessThan(near.player.pellets);
    expect(Math.hypot(z2.knock.vx, z2.knock.vy)).toBeLessThan(Math.hypot(z1.knock.vx, z1.knock.vy));
  });
});

describe('only buildings stop shots', () => {
  it('pellets fly through trees and graves but stop at a mausoleum', async () => {
    const { testWorld } = await import('../testing/fixtures');
    const { spawnEnemy } = await import('../World');
    const { fireShot } = await import('./AttackSystem');
    const { vec2 } = await import('../math/vec2');
    const tree = { kind: 'circle' as const, center: vec2(150, 0), radius: 40, projectilesPass: true };
    const w = testWorld({}, [tree]);
    const d = spawnEnemy(w, 'dummy', vec2(300, 0))!;
    fireShot(w, 0);
    expect(w.events.some((e) => e.type === 'damage' && e.targetId === d.id)).toBe(true);

    const crypt = { kind: 'rect' as const, min: vec2(140, -100), max: vec2(200, 100) };
    const w2 = testWorld({}, [crypt]);
    const d2 = spawnEnemy(w2, 'dummy', vec2(300, 0))!;
    fireShot(w2, 0);
    expect(w2.events.some((e) => e.type === 'damage' && e.targetId === d2.id)).toBe(false);
  });
});
