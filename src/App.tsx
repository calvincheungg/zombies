import { GameCanvas } from './ui/GameCanvas';
import { Hud } from './ui/Hud';
import { DebugOverlay } from './ui/DebugOverlay';

export function App() {
  return (
    <div className="app">
      <GameCanvas />
      <Hud />
      <DebugOverlay />
    </div>
  );
}
