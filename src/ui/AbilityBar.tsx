import { abilityKeyLabel } from '../game/input/InputManager';
import type { AbilitySlot } from '../game/commands';
import { useGameStore, useSettingsStore } from '../state/store';

const isSlot = (s: string): s is AbilitySlot => s === 'Q' || s === 'W' || s === 'E' || s === 'R';

/** Ability buttons with a cooldown sweep. Hover one for its (AD-scaled) tooltip. */
export function AbilityBar() {
  const abilities = useGameStore((s) => s.abilities);
  const wasd = useSettingsStore((s) => s.settings.wasdMovement);
  return (
    <div className="ability-bar" onContextMenu={(e) => e.preventDefault()}>
      {abilities.map((a) => {
        const cooling = a.remaining > 0.05;
        const frac = cooling ? a.remaining / Math.max(1e-6, a.total) : 0;
        const key = isSlot(a.slot) ? abilityKeyLabel(a.slot, wasd) : 'Space';
        return (
          <div key={a.slot} className={`ability ${cooling ? 'is-cooling' : ''} ${a.slot === 'Roll' ? 'is-roll' : ''}`}>
            <div className="ability-icon">{isSlot(a.slot) ? a.slot : '⟳'}</div>
            {cooling && <div className="ability-sweep" style={{ background: `conic-gradient(rgba(5,4,10,0.78) ${frac * 360}deg, transparent 0)` }} />}
            {cooling && <div className="ability-cd">{a.remaining >= 1 ? Math.ceil(a.remaining) : a.remaining.toFixed(1)}</div>}
            <kbd className="ability-key">{key}</kbd>
            <div className="ability-tip">
              <div className="ability-tip-name">
                {a.name} <span className="ability-tip-cd">{a.total > 0 ? `${a.total.toFixed(0)}s` : ''}</span>
              </div>
              <div>{a.description}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
