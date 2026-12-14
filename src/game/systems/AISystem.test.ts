import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { distance, vec2 } from '../math/vec2';
import { runTicks, testWorld } from '../testing/fixtures';
import { spawnEnemy } from '../World';
import { updateEnemies } from './AISystem';
import { damageEnemy } from './AttackSystem';

const Z = CONFIG.enemies.zombie;

describe('zombies', () => {
  it('walk toward the player', () => {
    const w = testWorld();
    const z = spawnEnemy(w, 'zombie', vec2(600, 0))!;
    runTicks(w, 30, (dt) => updateEnemies(w, dt));
    expect(distance(z.pos, w.player.pos)).toBeLessThan(600 - Z.moveSpeed * 0.9);
  });

  it('telegraph a swing and hit a player who stays in reach', () => {
    const w = testWorld();
    spawnEnemy(w, 'zombie', vec2(CONFIG.player.radius + Z.radius + 30, 0));
    runTicks(w, Math.ceil(Z.windupSec * 30) + 2, (dt) => updateEnemies(w, dt));
    expect(w.events.some((e) => e.type === 'zombieSwing')).toBe(true);
    expect(w.player.hp).toBe(CONFIG.player.maxHp - Z.damage);
  });

  it('whiff when the player steps out during the windup', () => {
    const w = testWorld();
    spawnEnemy(w, 'zombie', vec2(CONFIG.player.radius + Z.radius + 30, 0));
    runTicks(w, 2, (dt) => updateEnemies(w, dt));
    w.player.pos = vec2(-300, 0);
    runTicks(w, Math.ceil(Z.windupSec * 30) + 1, (dt) => updateEnemies(w, dt));
    expect(w.player.hp).toBe(CONFIG.player.maxHp);
    expect(w.events.some((e) => e.type === 'zombieWhiff')).toBe(true);
  });

  it('deal no damage while invulnerable', () => {
    const w = testWorld({ invulnerable: true });
    spawnEnemy(w, 'zombie', vec2(CONFIG.player.radius + Z.radius + 30, 0));
    runTicks(w, 30, (dt) => updateEnemies(w, dt));
    expect(w.player.hp).toBe(CONFIG.player.maxHp);
  });

  it('pay gold when killed and are removed after the corpse time', () => {
    const w = testWorld();
    const z = spawnEnemy(w, 'zombie', vec2(600, 0))!;
    damageEnemy(w, z, 10_000);
    expect(w.player.gold).toBe(Z.gold);
    runTicks(w, Math.ceil(Z.corpseSec * 30) + 1, (dt) => updateEnemies(w, dt));
    expect(w.enemies).toHaveLength(0);
  });
});

describe('dummies', () => {
  it('heal after a quiet period and respawn after death', () => {
    const w = testWorld();
    const d = spawnEnemy(w, 'dummy', vec2(300, 0))!;
    damageEnemy(w, d, 100);
    runTicks(w, CONFIG.enemies.dummy.regenDelaySec * 30 + 1, (dt) => updateEnemies(w, dt));
    expect(d.hp).toBe(d.maxHp);

    damageEnemy(w, d, 10_000);
    expect(d.alive).toBe(false);
    expect(w.player.gold).toBe(0);
    runTicks(w, Math.ceil(CONFIG.enemies.dummy.respawnSec * 30) + 1, (dt) => updateEnemies(w, dt));
    expect(d.alive).toBe(true);
    expect(d.hp).toBe(d.maxHp);
  });
});
