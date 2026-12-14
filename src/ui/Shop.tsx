import { useEffect, useMemo } from 'react';
import { UPGRADES, upgradeCost, type UpgradeCategory } from '../game/upgrades/catalog';
import { describeModifier, STAT_KEYS, STAT_LABELS } from '../game/stats';
import { useGameStore } from '../state/store';

const CATEGORY_LABEL: Readonly<Record<UpgradeCategory, string>> = {
  offense: 'Offense',
  defense: 'Defense',
  utility: 'Utility',
};

export function Shop({ open, onClose }: { open: boolean; onClose(): void }) {
  const api = useGameStore((s) => s.api);
  const gold = useGameStore((s) => s.gold);
  const upgradesJson = useGameStore((s) => s.upgrades);
  const stats = useGameStore((s) => s.stats);
  const levels = useMemo(() => JSON.parse(upgradesJson) as Record<string, number>, [upgradesJson]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const categories: UpgradeCategory[] = ['offense', 'defense', 'utility'];

  return (
    <div className="hud-panel shop" onContextMenu={(e) => e.preventDefault()}>
      <div className="shop-head">
        <span className="modal-title">Reliquary</span>
        <span className="gold">{Math.floor(gold)} g</span>
      </div>

      <div className="shop-body">
        <div className="shop-list">
          {categories.map((cat) => (
            <div key={cat}>
              <div className="opt-section">{CATEGORY_LABEL[cat]}</div>
              {UPGRADES.filter((u) => u.category === cat).map((u) => {
                const lvl = levels[u.id] ?? 0;
                const maxed = lvl >= u.maxLevel;
                const cost = upgradeCost(u, lvl);
                const affordable = gold >= cost;
                return (
                  <div key={u.id} className="upgrade">
                    <div className="upgrade-main">
                      <div className="upgrade-name">
                        {u.name}
                        <span className="pips">
                          {Array.from({ length: u.maxLevel }, (_, i) => (
                            <span key={i} className={`pip ${i < lvl ? 'is-on' : ''}`} />
                          ))}
                        </span>
                      </div>
                      <div className="upgrade-effect">{u.perLevel.map(describeModifier).join(' · ')} per level</div>
                      <div className="opt-hint">{u.flavor}</div>
                    </div>
                    <button
                      className={`buy-btn ${affordable && !maxed ? '' : 'is-disabled'}`}
                      disabled={maxed || !affordable}
                      onClick={() => api?.send({ type: 'buyUpgrade', upgradeId: u.id })}
                    >
                      {maxed ? 'Max' : `${cost} g`}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <div className="shop-stats">
          <div className="opt-section">Your stats</div>
          {STAT_KEYS.map((k) => (
            <div key={k} className="stat-row">
              <span>{STAT_LABELS[k].label}</span>
              <span>{STAT_LABELS[k].format(stats[k])}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="practice-note">Kill zombies for gold. <kbd>B</kbd> or <kbd>Esc</kbd> to close.</div>
    </div>
  );
}
