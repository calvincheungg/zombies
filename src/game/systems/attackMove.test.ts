import { describe, expect, it } from 'vitest';
import { distance, vec2 } from '../math/vec2';
import { runTicks, testWorld } from '../testing/fixtures';
import { spawnEnemy, type World } from '../World';
import { updateEnemies } from './AISystem';
import { clearAttackOrders, orderAttackMove, updatePlayerAttack, updateReload } from './AttackSystem';
import { updatePlayerMovement } from './MovementSystem';

const tick = (w: World) => (dt: number): void => {
  updateReload(w, dt);
  updatePlayerAttack(w, dt);
  updatePlayerMovement(w.player, dt, w.statics);
  updateEnemies(w, dt);
};

describe('attack-move', () => {
  it('clicking near an enemy targets it and walks into range to attack', () => {
    const w = testWorld();
    const d = spawnEnemy(w, 'dummy', vec2(800, 0))!;
    orderAttackMove(w, vec2(820, 60));
    expect(w.player.attack.targetId).toBe(d.id);
    runTicks(w, 90, tick(w));
    expect(distance(w.player.pos, d.pos)).toBeLessThanOrEqual(w.player.attackRange + d.radius + 1);
    expect(d.hp).toBeLessThan(d.maxHp);
  });

  it('clicking empty ground walks there and engages enemies that come into range', () => {
    const w = testWorld();
    // An enemy beside the road, far from the click.
    const d = spawnEnemy(w, 'dummy', vec2(500, 250))!;
    orderAttackMove(w, vec2(900, 0));
    expect(w.player.attack.targetId).toBeNull();
    expect(w.player.attack.moveDest).toEqual(vec2(900, 0));
    runTicks(w, 60, tick(w));
    expect(w.player.attack.targetId).toBe(d.id);
    expect(d.hp).toBeLessThan(d.maxHp);
  });

  it('resumes walking to the destination after the target dies', () => {
    const w = testWorld();
    const z = spawnEnemy(w, 'zombie', vec2(450, 0))!;
    z.hp = 1;
    orderAttackMove(w, vec2(900, 300));
    runTicks(w, 30 * 6, tick(w));
    expect(z.alive).toBe(false);
    expect(distance(w.player.pos, vec2(900, 300))).toBeLessThan(10);
    expect(w.player.attack.moveDest).toBeNull();
  });

  it('a plain move cancels the attack-move', () => {
    const w = testWorld();
    orderAttackMove(w, vec2(900, 0));
    clearAttackOrders(w.player);
    expect(w.player.attack.moveDest).toBeNull();
  });
});
