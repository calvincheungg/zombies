import type { StatModifier } from '../stats';

export type UpgradeCategory = 'offense' | 'defense' | 'utility';

/**
 * One purchasable upgrade. Each level grants `perLevel` again; the price of
 * the next level is baseCost + costPerLevel × currentLevel.
 * To add an upgrade, add an entry to UPGRADES. Nothing else needs to change.
 */
export interface UpgradeDef {
  readonly id: string;
  readonly name: string;
  readonly flavor: string;
  readonly category: UpgradeCategory;
  readonly maxLevel: number;
  readonly baseCost: number;
  readonly costPerLevel: number;
  readonly perLevel: readonly StatModifier[];
}

/** Placeholder catalog. Replace or extend with the real list. */
export const UPGRADES: readonly UpgradeDef[] = [
  {
    id: 'blessedBuckshot',
    name: 'Blessed Buckshot',
    flavor: 'Shot cast from melted chapel silver.',
    category: 'offense',
    maxLevel: 5,
    baseCost: 100,
    costPerLevel: 60,
    perLevel: [{ stat: 'attackDamage', flat: 8 }],
  },
  {
    id: 'buckshotLoad',
    name: 'Buckshot Load',
    flavor: 'More lead in every shell.',
    category: 'offense',
    maxLevel: 3,
    baseCost: 220,
    costPerLevel: 140,
    perLevel: [{ stat: 'pellets', flat: 1 }],
  },
  {
    id: 'quickHands',
    name: 'Quick Hands',
    flavor: 'Reload before the dead can blink.',
    category: 'offense',
    maxLevel: 5,
    baseCost: 120,
    costPerLevel: 70,
    perLevel: [{ stat: 'attackSpeed', percent: 0.1 }],
  },
  {
    id: 'longBarrel',
    name: 'Long Barrel',
    flavor: 'Reach the ones still crawling out.',
    category: 'offense',
    maxLevel: 3,
    baseCost: 150,
    costPerLevel: 100,
    perLevel: [{ stat: 'attackRange', flat: 40 }],
  },
  {
    id: 'hollowPoint',
    name: 'Hollow Point',
    flavor: 'Some shells are carved with a cross.',
    category: 'offense',
    maxLevel: 5,
    baseCost: 130,
    costPerLevel: 70,
    perLevel: [{ stat: 'critChance', flat: 0.08 }],
  },
  {
    id: 'ironHeart',
    name: 'Iron Heart',
    flavor: 'A cage of iron about the ribs.',
    category: 'defense',
    maxLevel: 5,
    baseCost: 100,
    costPerLevel: 50,
    perLevel: [{ stat: 'maxHp', flat: 80 }],
  },
  {
    id: 'vigilCandle',
    name: 'Vigil Candle',
    flavor: 'Its warmth mends what the cold takes.',
    category: 'defense',
    maxLevel: 3,
    baseCost: 140,
    costPerLevel: 80,
    perLevel: [{ stat: 'hpRegen', flat: 3 }],
  },
  {
    id: 'bloodRite',
    name: 'Blood Rite',
    flavor: 'What the dead take, the hunt returns.',
    category: 'defense',
    maxLevel: 3,
    baseCost: 160,
    costPerLevel: 90,
    perLevel: [{ stat: 'greyFraction', flat: 0.1 }],
  },
  {
    id: 'gravewalkerBoots',
    name: 'Gravewalker Boots',
    flavor: 'Soles that never sink in the grave-mud.',
    category: 'utility',
    maxLevel: 3,
    baseCost: 120,
    costPerLevel: 80,
    perLevel: [{ stat: 'moveSpeed', percent: 0.05 }],
  },
];

export const findUpgrade = (id: string): UpgradeDef | undefined => UPGRADES.find((u) => u.id === id);

export const upgradeCost = (def: UpgradeDef, currentLevel: number): number =>
  def.baseCost + def.costPerLevel * currentLevel;
