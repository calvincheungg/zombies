import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { vec2 } from '../math/vec2';
import { runTicks, testWorld } from '../testing/fixtures';
import { spawnEnemy } from '../World';
import { damageEnemy } from './AttackSystem';
import { damagePlayer, onEnemyKilled, updatePlayerHealth } from './HealthSystem';

const G = CONFIG.greyHealth;
const MAX = CONFIG.player.maxHp;
const FRAC = CONFIG.player.greyFraction;

describe('grey health', () => {
  it('stores a share of damage taken as grey health', () => {
    const w = testWorld();
    damagePlayer(w, 100);
    expect(w.player.hp).toBe(MAX - 100);
    expect(w.player.grey.hp).toBeCloseTo(100 * FRAC);
    expect(w.player.grey.timer).toBe(G.windowSec);
  });

  it('recovers 1/N of the window grey per kill, all of it after N kills', () => {
    const w = testWorld();
    damagePlayer(w, 150);
    const grey = w.player.grey.hp;
    onEnemyKilled(w);
    expect(w.player.hp).toBeCloseTo(MAX - 150 + grey / G.killsToRecover);
    for (let i = 1; i < G.killsToRecover; i++) onEnemyKilled(w);
    expect(w.player.hp).toBeCloseTo(MAX - 150 + grey);
    expect(w.player.grey.hp).toBe(0);
  });

  it('counts kills made through the attack system', () => {
    const w = testWorld();
    damagePlayer(w, 150);
    const z = spawnEnemy(w, 'zombie', vec2(300, 0))!;
    damageEnemy(w, z, 10_000);
    expect(w.player.grey.kills).toBe(1);
  });

  it('expires after the window and drains away', () => {
    const w = testWorld();
    damagePlayer(w, 100);
    runTicks(w, Math.ceil(G.windowSec * 30) + 1, (dt) => updatePlayerHealth(w.player, dt));
    expect(w.player.grey.draining).toBe(true);
    runTicks(w, Math.ceil(G.drainSec * 30) + 2, (dt) => updatePlayerHealth(w.player, dt));
    expect(w.player.grey.hp).toBe(0);
    expect(w.player.hp).toBe(MAX - 100);
    // Kills after expiry heal nothing.
    onEnemyKilled(w);
    expect(w.player.hp).toBe(MAX - 100);
  });

  it('a new hit adds grey and restarts the window', () => {
    const w = testWorld();
    damagePlayer(w, 100);
    runTicks(w, 60, (dt) => updatePlayerHealth(w.player, dt));
    damagePlayer(w, 100);
    expect(w.player.grey.hp).toBeCloseTo(200 * FRAC);
    expect(w.player.grey.timer).toBe(G.windowSec);
  });

  it('a kill extends the window, capped at its full length', () => {
    const w = testWorld();
    damagePlayer(w, 200);
    runTicks(w, 60, (dt) => updatePlayerHealth(w.player, dt));
    const before = w.player.grey.timer;
    onEnemyKilled(w);
    expect(w.player.grey.timer).toBeCloseTo(Math.min(G.windowSec, before + G.killExtendSec));
  });

  it('never stacks above max health together with current health', () => {
    const w = testWorld();
    damagePlayer(w, 50);
    w.player.hp = MAX - 10;
    updatePlayerHealth(w.player, 1 / 30);
    expect(w.player.hp + w.player.grey.hp).toBeLessThanOrEqual(MAX + 1e-9);
  });

  it('takes no damage and builds no grey while invulnerable', () => {
    const w = testWorld({ invulnerable: true });
    damagePlayer(w, 100);
    expect(w.player.hp).toBe(MAX);
    expect(w.player.grey.hp).toBe(0);
  });
});
