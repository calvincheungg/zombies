import { useEffect } from 'react';
import type { CursorSize } from '../game/settings';
import { useSettingsStore } from '../state/store';
import { Slider } from './Slider';
import { Toggle } from './Toggle';

const SIZES: ReadonlyArray<readonly [CursorSize, string]> = [
  ['small', 'S'],
  ['medium', 'M'],
  ['large', 'L'],
  ['xl', 'XL'],
];

export function OptionsMenu({ open, onClose }: { open: boolean; onClose(): void }) {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={onClose} onContextMenu={(e) => e.preventDefault()}>
      <div className="hud-panel modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-title">Options</div>

        <div className="opt-section">Controls</div>
        <Toggle
          label="WASD movement"
          hint="Move with WASD. Right-click still moves and attacks. Stop moves to H."
          checked={settings.wasdMovement}
          onChange={(v) => update({ wasdMovement: v })}
        />
        <Toggle
          label="Auto-attack"
          hint="When idle, shoot the nearest enemy in range. Never chases."
          checked={settings.autoAttack}
          onChange={(v) => update({ autoAttack: v })}
        />

        <div className="opt-section">Interface</div>
        <Toggle
          label="Target indicator"
          hint="Reticle under your target: faint for the auto-attack pick, solid once committed."
          checked={settings.targetIndicator}
          onChange={(v) => update({ targetIndicator: v })}
        />
        <Toggle
          label="Highlight units on hover"
          checked={settings.hoverHighlight}
          onChange={(v) => update({ hoverHighlight: v })}
        />
        <Toggle
          label="Always show attack range"
          hint="Otherwise hold C to show it."
          checked={settings.alwaysShowRange}
          onChange={(v) => update({ alwaysShowRange: v })}
        />
        <Toggle
          label="Show damage numbers"
          hint="Damage dealt and taken, grey health recovered, gold."
          checked={settings.showDamageNumbers}
          onChange={(v) => update({ showDamageNumbers: v })}
        />
        <Toggle
          label="Show crits"
          hint="Critical hits pop larger in gold with a “!”."
          checked={settings.showCrits}
          onChange={(v) => update({ showCrits: v })}
        />
        <Toggle
          label="Show stats"
          hint="Stats panel in the bottom-left corner."
          checked={settings.showStats}
          onChange={(v) => update({ showStats: v })}
        />
        <div className="opt-row">
          <span className="opt-text">
            <span className="opt-label">Cursor size</span>
          </span>
          <div className="seg">
            {SIZES.map(([size, label]) => (
              <button
                key={size}
                className={`seg-btn ${settings.cursorSize === size ? 'is-on' : ''}`}
                onClick={() => update({ cursorSize: size })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="opt-section">Audio</div>
        <Slider label="Master" value={settings.volume} disabled={settings.muted} onChange={(v) => update({ volume: v })} />
        <Slider label="Weapon" hint="Shots and reloads" value={settings.volumeWeapon} disabled={settings.muted} onChange={(v) => update({ volumeWeapon: v })} />
        <Slider label="Movement" hint="Rolls" value={settings.volumeMovement} disabled={settings.muted} onChange={(v) => update({ volumeMovement: v })} />
        <Toggle label="Mute all" checked={settings.muted} onChange={(v) => update({ muted: v })} />

        <button className="hud-pill is-on modal-close" onClick={onClose}>
          Close <kbd>Esc</kbd>
        </button>
      </div>
    </div>
  );
}
