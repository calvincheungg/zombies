import { STAT_KEYS, STAT_LABELS } from '../game/stats';
import { useGameStore, useSettingsStore } from '../state/store';

/** Compact stat readout, bottom-left, League-style. */
export function StatsPanel() {
  const visible = useSettingsStore((s) => s.settings.showStats);
  const stats = useGameStore((s) => s.stats);
  if (!visible) return null;
  return (
    <div className="hud-panel stats-panel" onContextMenu={(e) => e.preventDefault()}>
      {STAT_KEYS.map((k) => (
        <div key={k} className="stats-cell" title={STAT_LABELS[k].label}>
          <span className="stats-label">{STAT_LABELS[k].label}</span>
          <span className="stats-value">{STAT_LABELS[k].format(stats[k])}</span>
        </div>
      ))}
    </div>
  );
}
