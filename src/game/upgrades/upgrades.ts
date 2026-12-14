import type { Player } from '../entities/Player';
import { computeStats, STAT_KEYS, type StatModifier, type Stats } from '../stats';
import { findUpgrade, upgradeCost, UPGRADES } from './catalog';

export type BuyResult = 'ok' | 'unknown' | 'maxed' | 'tooPoor';

/** All modifiers granted by the player's upgrade levels. */
export function upgradeModifiers(levels: Readonly<Record<string, number>>): StatModifier[] {
  const mods: StatModifier[] = [];
  for (const def of UPGRADES) {
    const lvl = levels[def.id] ?? 0;
    for (let i = 0; i < lvl; i++) mods.push(...def.perLevel);
  }
  return mods;
}

/**
 * Recomputes derived stats from base + upgrades. A higher max health also
 * raises current health by the same amount, so buying health heals.
 */
export function refreshPlayerStats(p: Player): void {
  const s = computeStats(p.baseStats, upgradeModifiers(p.upgrades));
  const hpGain = s.maxHp - p.maxHp;
  p.maxHp = s.maxHp;
  p.hp = Math.min(p.maxHp, Math.max(0, p.hp + Math.max(0, hpGain)));
  p.hpRegen = s.hpRegen;
  p.greyFraction = Math.min(1, s.greyFraction);
  p.moveSpeed = s.moveSpeed;
  p.attackDamage = s.attackDamage;
  p.attackSpeed = s.attackSpeed;
  p.attackRange = s.attackRange;
  p.pellets = Math.max(1, Math.floor(s.pellets));
  p.pelletDamage = s.pelletDamage;
  p.critChance = Math.min(1, s.critChance);
  p.critDamage = s.critDamage;
  p.reloadTime = Math.max(0.2, s.reloadTime);
}

/** The player's current (post-upgrade) stats. */
export function currentStats(p: Player): Stats {
  return Object.fromEntries(STAT_KEYS.map((k) => [k, p[k]])) as Stats;
}

export function buyUpgrade(p: Player, id: string): BuyResult {
  const def = findUpgrade(id);
  if (!def) return 'unknown';
  const lvl = p.upgrades[id] ?? 0;
  if (lvl >= def.maxLevel) return 'maxed';
  const cost = upgradeCost(def, lvl);
  if (p.gold < cost) return 'tooPoor';
  p.gold -= cost;
  p.upgrades[id] = lvl + 1;
  refreshPlayerStats(p);
  return 'ok';
}
