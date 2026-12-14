import type { Player } from '../entities/Player';

export function updatePlayerRegen(p: Player, dtSec: number): void {
  if (p.alive && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.hpRegen * dtSec);
}
