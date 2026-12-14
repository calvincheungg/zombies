import { useCallback, useEffect, useState } from 'react';
import { useGameStore, useSettingsStore } from '../state/store';
import { OptionsMenu } from './OptionsMenu';
import { PracticeTool } from './PracticeTool';
import { Shop } from './Shop';

export function Hud() {
  const cameraLocked = useGameStore((s) => s.cameraLocked);
  const api = useGameStore((s) => s.api);
  const hp = useGameStore((s) => s.hp);
  const maxHp = useGameStore((s) => s.maxHp);
  const gold = useGameStore((s) => s.gold);
  const [shopOpen, setShopOpen] = useState(false);
  const closeShop = useCallback(() => setShopOpen(false), []);
  const wasd = useSettingsStore((s) => s.settings.wasdMovement);
  const [showHelp, setShowHelp] = useState(true);
  const [showPractice, setShowPractice] = useState(true);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const closeOptions = useCallback(() => setOptionsOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.repeat) return;
      if (e.code === 'Escape' && !optionsOpen && !shopOpen) setOptionsOpen(true);
      if (e.code === 'KeyB' && !optionsOpen) setShopOpen((v) => !v);
      if (e.code === 'KeyP') setShowPractice((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [optionsOpen, shopOpen]);

  const controls: ReadonlyArray<readonly [string, string]> = [
    ['Right-click', 'Move, or attack the unit under the cursor'],
    ...(wasd ? ([['WASD', 'Move']] as const) : []),
    [wasd ? 'H' : 'S / H', 'Stop'],
    ['Y', 'Lock / unlock camera'],
    ['Space (hold)', 'Centre camera'],
    ['Edges / arrows', 'Pan (unlocked)'],
    ['Wheel', 'Zoom'],
    ['B', 'Upgrade shop'],
    ['P', 'Practice tool'],
    ['Esc', 'Options'],
    ['`', 'Debug overlay'],
  ];

  return (
    <div className="hud">
      <div className="hud-panel hud-top-left" onContextMenu={(e) => e.preventDefault()}>
        <div className="hud-title">Graveyard Vigil</div>
        <div className="hud-sub">Practice tool · movement &amp; attack sandbox</div>
        <div className="hud-row">
          <button
            className={`hud-pill ${cameraLocked ? 'is-on' : ''}`}
            onClick={() => api?.send({ type: 'setCameraLock', locked: !cameraLocked })}
          >
            Camera {cameraLocked ? 'locked' : 'free'} <kbd>Y</kbd>
          </button>
          <button className="hud-pill" onClick={() => setOptionsOpen(true)}>
            Options <kbd>Esc</kbd>
          </button>
        </div>
        <button className="hud-link" onClick={() => setShowHelp((v) => !v)}>
          {showHelp ? 'Hide controls' : 'Show controls'}
        </button>
        {showHelp && (
          <table className="hud-controls">
            <tbody>
              {controls.map(([key, action]) => (
                <tr key={key}>
                  <td><kbd>{key}</kbd></td>
                  <td>{action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showPractice && <PracticeTool />}

      <button className="gold-chip" onClick={() => setShopOpen((v) => !v)} onContextMenu={(e) => e.preventDefault()}>
        {Math.floor(gold)} g <kbd>B</kbd>
      </button>
      <Shop open={shopOpen} onClose={closeShop} />

      <div className="hp-frame">
        <div className="hp-fill" style={{ width: `${(100 * hp) / Math.max(1, maxHp)}%` }} />
        <div className="hp-text">{Math.ceil(hp)} / {maxHp}</div>
      </div>

      <OptionsMenu open={optionsOpen} onClose={closeOptions} />
    </div>
  );
}
