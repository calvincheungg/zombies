import { useGameStore, useSettingsStore } from '../state/store';
import { Toggle } from './Toggle';

/** League-style practice tool: spawn targets, clear them, and bend the rules. */
export function PracticeTool() {
  const api = useGameStore((s) => s.api);
  const unitCount = useGameStore((s) => s.unitCount);
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);

  return (
    <div className="hud-panel practice" onContextMenu={(e) => e.preventDefault()}>
      <div className="practice-head">
        <span className="hud-title small">Practice Tool</span>
        <span className="practice-count">{unitCount} units</span>
      </div>

      <div className="practice-grid">
        <button className="prac-btn" onClick={() => api?.send({ type: 'practice', action: { kind: 'spawn', archetype: 'dummy', at: null } })}>
          Target dummy <kbd>1</kbd>
        </button>
        <button className="prac-btn" onClick={() => api?.send({ type: 'practice', action: { kind: 'spawn', archetype: 'zombie', at: null } })}>
          Zombie <kbd>2</kbd>
        </button>
        <button className="prac-btn" onClick={() => api?.send({ type: 'practice', action: { kind: 'spawnBurst' } })}>
          Zombie horde <kbd>3</kbd>
        </button>
        <button className="prac-btn danger" onClick={() => api?.send({ type: 'practice', action: { kind: 'clearUnits' } })}>
          Clear units
        </button>
      </div>
      <div className="practice-note">Hotkeys spawn at the cursor; buttons spawn in front of you.</div>

      <Toggle
        label="No cooldowns"
        hint="Abilities ignore cooldowns (abilities aren't built yet). Attack speed is unaffected."
        checked={settings.noCooldowns}
        onChange={(v) => update({ noCooldowns: v })}
      />
      <Toggle label="Invulnerable" checked={settings.invulnerable} onChange={(v) => update({ invulnerable: v })} />
      <div className="hud-row practice-links">
        <button className="hud-link" onClick={() => api?.send({ type: 'practice', action: { kind: 'resetPlayer' } })}>
          Refill health
        </button>
        <button className="hud-link" onClick={() => api?.send({ type: 'practice', action: { kind: 'grantGold' } })}>
          +500 gold
        </button>
        <button className="hud-link" onClick={() => api?.send({ type: 'practice', action: { kind: 'resetUpgrades' } })}>
          Refund upgrades
        </button>
      </div>
    </div>
  );
}
