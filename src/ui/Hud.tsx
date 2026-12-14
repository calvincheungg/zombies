import { useCallback, useEffect, useState } from 'react';
import { useGameStore, useSettingsStore } from '../state/store';
import { HealthBar } from './HealthBar';
import { OptionsMenu } from './OptionsMenu';
import { PracticeTool } from './PracticeTool';
import { Shop } from './Shop';
import { StatsPanel } from './StatsPanel';

export function Hud() {
  const cameraLocked = useGameStore((s) => s.cameraLocked);
  const api = useGameStore((s) => s.api);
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
    [wasd ? 'Left-click' : 'Left-click / A', 'Attack-move: hit the nearest enemy, or fight your way there'],
    ...(wasd ? ([['WASD', 'Move']] as const) : []),
    [wasd ? 'H' : 'S / H', 'Stop'],
    ['Q', 'Hellfire Slug: skillshot that explodes in a cone'],
    [wasd ? 'F' : 'W', 'Grave Smoke: slows and blinds enemies'],
    ['E', 'Quickdraw: dash and load a shell'],
    ['R', 'Brimstone Charge: mine that blasts and burns'],
    ['Space', 'Roll toward the cursor'],
    ['C (hold)', 'Show attack range'],
    ['T', 'Reload'],
    ['Y', 'Lock / unlock camera'],
    ['Z (hold)', 'Centre camera'],
    ['Edges / arrows', 'Pan (unlocked)'],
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

      <HealthBar />
      <StatsPanel />

      <OptionsMenu open={optionsOpen} onClose={closeOptions} />
    </div>
  );
}
