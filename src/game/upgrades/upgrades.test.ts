import { describe, expect, it } from 'vitest';
import { CONFIG } from '../config';
import { createPlayer } from '../entities/Player';
import { vec2 } from '../math/vec2';
import { computeStats, describeModifier, type Stats } from '../stats';
import { effectiveCooldown } from '../systems/cooldowns';
import { findUpgrade, upgradeCost, UPGRADES } from './catalog';
import { buyUpgrade } from './upgrades';

const base: Stats = { maxHp: 100, hpRegen: 1, greyFraction: 0.5, moveSpeed: 300, attackDamage: 50, attackSpeed: 1, attackRange: 500, pellets: 4, pelletDamage: 0.35, reloadTime: 1.5, critChance: 0, critDamage: 1.75 };

describe('computeStats', () => {
  it('adds flat bonuses before percentage bonuses', () => {
    const s = computeStats(base, [
      { stat: 'attackDamage', flat: 10 },
      { stat: 'attackDamage', percent: 0.5 },
      { stat: 'attackSpeed', percent: 0.1 },
      { stat: 'attackSpeed', percent: 0.1 },
    ]);
    expect(s.attackDamage).toBe(90);
    expect(s.attackSpeed).toBeCloseTo(1.2);
    expect(s.moveSpeed).toBe(300);
  });

  it('describes modifiers', () => {
    expect(describeModifier({ stat: 'attackDamage', flat: 8 })).toBe('+8 Attack damage');
    expect(describeModifier({ stat: 'attackSpeed', percent: 0.1 })).toBe('+10% Attack speed');
  });
});

describe('buyUpgrade', () => {
  const def = UPGRADES[0]!;

  it('spends gold, levels up and applies the stats', () => {
    const p = createPlayer(1, vec2(0, 0));
    p.gold = 1000;
    expect(buyUpgrade(p, 'blessedBuckshot')).toBe('ok');
    expect(p.gold).toBe(1000 - upgradeCost(def, 0));
    expect(p.upgrades.blessedBuckshot).toBe(1);
    expect(p.attackDamage).toBe(CONFIG.player.attackDamage + 8);
  });

  it('refuses when too poor, maxed or unknown', () => {
    const p = createPlayer(1, vec2(0, 0));
    expect(buyUpgrade(p, 'blessedBuckshot')).toBe('tooPoor');
    p.gold = 1_000_000;
    for (let i = 0; i < def.maxLevel; i++) expect(buyUpgrade(p, def.id)).toBe('ok');
    expect(buyUpgrade(p, def.id)).toBe('maxed');
    expect(buyUpgrade(p, 'nope')).toBe('unknown');
  });

  it('raises current health along with max health', () => {
    const p = createPlayer(1, vec2(0, 0));
    p.gold = 1000;
    p.hp = 100;
    buyUpgrade(p, 'ironHeart');
    expect(p.maxHp).toBe(CONFIG.player.maxHp + 80);
    expect(p.hp).toBe(180);
  });

  it('has unique ids and sane prices in the catalog', () => {
    const ids = new Set(UPGRADES.map((u) => u.id));
    expect(ids.size).toBe(UPGRADES.length);
    for (const u of UPGRADES) {
      expect(findUpgrade(u.id)).toBe(u);
      expect(u.baseCost).toBeGreaterThan(0);
      expect(u.maxLevel).toBeGreaterThan(0);
    }
  });
});

describe('effectiveCooldown', () => {
  it('is zero with the practice toggle on', () => {
    expect(effectiveCooldown(8, { autoAttack: true, noCooldowns: true, invulnerable: false })).toBe(0);
    expect(effectiveCooldown(8, { autoAttack: true, noCooldowns: false, invulnerable: false })).toBe(8);
  });
});
