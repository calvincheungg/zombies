import { useGameStore } from '../state/store';

export function DebugOverlay() {
  const visible = useGameStore((s) => s.debugVisible);
  const d = useGameStore((s) => s.debug);
  if (!visible) return null;
  return (
    <div className="hud-panel debug-overlay">
      <div>fps {d.fps}</div>
      <div>tick {d.tick}</div>
      <div>pos {d.playerX}, {d.playerY}</div>
      <div>waypoints {d.waypointsLeft}</div>
      <div>buffered {d.bufferedCommand}</div>
      <div>attack {d.attack}</div>
      <div>zoom {d.zoom}</div>
      <div>draw calls {d.drawCalls}</div>
    </div>
  );
}
