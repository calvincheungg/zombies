import { useGameStore } from '../state/store';
import { AbilityBar } from './AbilityBar';

/**
 * Health bar with grey (recoverable) health shown after the red fill.
 * Under it, a timer strip for the recovery window and one pip per kill needed.
 */
export function HealthBar() {
  const hp = useGameStore((s) => s.hp);
  const maxHp = useGameStore((s) => s.maxHp);
  const grey = useGameStore((s) => s.grey);
  const weapon = useGameStore((s) => s.weapon);
  const pct = (v: number): string => `${(100 * v) / Math.max(1, maxHp)}%`;
  const active = grey.hp > 0.5;

  return (
    <div className="hp-wrap">
      <AbilityBar />
      <div className="ammo" title="Shells (T to reload)">
        {weapon.reloadFrac !== null && <div className="reload-label">Reloading</div>}
        {Array.from({ length: weapon.maxShells }, (_, i) => (
          <div key={i} className={`shell ${i < weapon.shells ? '' : 'is-spent'}`} />
        ))}
        {weapon.reloadFrac !== null && (
          <div className="reload-bar">
            <div className="reload-fill" style={{ width: `${weapon.reloadFrac * 100}%` }} />
          </div>
        )}
      </div>
      <div className="hp-frame">
        <div className="hp-fill" style={{ width: pct(hp) }} />
        <div
          className={`hp-grey ${grey.draining ? 'is-draining' : ''}`}
          style={{ left: pct(hp), width: active ? pct(grey.hp) : '0%' }}
        />
        <div className="hp-text">
          {Math.ceil(hp)} / {Math.round(maxHp)}
          {active && <span className="hp-grey-text"> (+{Math.floor(grey.hp)})</span>}
        </div>
      </div>
      <div className={`grey-strip ${active && !grey.draining ? 'is-on' : ''}`}>
        <div className="grey-timer" style={{ width: `${(100 * grey.timer) / Math.max(0.001, grey.windowSec)}%` }} />
        <div className="grey-kills">
          {Array.from({ length: grey.killsNeeded }, (_, i) => (
            <span key={i} className={`grey-pip ${i < grey.kills ? 'is-on' : ''}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
