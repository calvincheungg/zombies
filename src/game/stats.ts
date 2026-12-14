/**
 * Player stats as base values plus modifiers. Every upgrade, item or buff is
 * just a list of StatModifiers, so new sources plug in without touching systems.
 *
 *   final = (base + Σ flat) × (1 + Σ percent)
 */
export const STAT_KEYS = [
  'maxHp',
  'hpRegen',
  'greyFraction',
  'moveSpeed',
  'attackDamage',
  'attackSpeed',
  'attackRange',
] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type Stats = Record<StatKey, number>;

export interface StatModifier {
  readonly stat: StatKey;
  readonly flat?: number;
  /** 0.1 = +10%. */
  readonly percent?: number;
}

export function computeStats(base: Stats, mods: readonly StatModifier[]): Stats {
  const flat = Object.fromEntries(STAT_KEYS.map((k) => [k, 0])) as Stats;
  const pct = Object.fromEntries(STAT_KEYS.map((k) => [k, 0])) as Stats;
  for (const m of mods) {
    flat[m.stat] += m.flat ?? 0;
    pct[m.stat] += m.percent ?? 0;
  }
  const out = {} as Stats;
  for (const k of STAT_KEYS) out[k] = (base[k] + flat[k]) * (1 + pct[k]);
  return out;
}

export const STAT_LABELS: Readonly<Record<StatKey, { label: string; format(v: number): string }>> = {
  maxHp: { label: 'Health', format: (v) => `${Math.round(v)}` },
  hpRegen: { label: 'Health regen', format: (v) => `${v.toFixed(1)}/s` },
  greyFraction: { label: 'Recoverable damage', format: (v) => `${Math.round(v * 100)}%` },
  moveSpeed: { label: 'Move speed', format: (v) => `${Math.round(v)}` },
  attackDamage: { label: 'Attack damage', format: (v) => `${Math.round(v)}` },
  attackSpeed: { label: 'Attack speed', format: (v) => `${v.toFixed(2)}/s` },
  attackRange: { label: 'Attack range', format: (v) => `${Math.round(v)}` },
};

/** Human-readable text for one modifier, e.g. "+8 Attack damage" or "+10% Attack speed". */
export function describeModifier(m: StatModifier): string {
  const parts: string[] = [];
  const label = STAT_LABELS[m.stat].label;
  if (m.flat) {
    // Fraction stats read better as percentages.
    const v = m.stat === 'greyFraction' ? `${Math.round(m.flat * 100)}%` : `${m.flat}`;
    parts.push(`${m.flat > 0 ? '+' : ''}${v} ${label}`);
  }
  if (m.percent) parts.push(`${m.percent > 0 ? '+' : ''}${Math.round(m.percent * 100)}% ${label}`);
  return parts.join(', ');
}
