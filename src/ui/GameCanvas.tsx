import { useEffect, useRef } from 'react';
import { Game } from '../game/Game';
import { useGameStore, useSettingsStore } from '../state/store';

/** Mounts the imperative Three.js game. React never touches game objects after this. */
export function GameCanvas() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const game = new Game(el, useSettingsStore.getState().settings);
    game.start();
    useGameStore.setState({ api: game });
    // Settings reach the game only as commands.
    const unsubscribe = useSettingsStore.subscribe((s, prev) => {
      if (s.settings !== prev.settings) game.send({ type: 'applySettings', settings: s.settings });
    });
    return () => {
      unsubscribe();
      useGameStore.setState({ api: null });
      game.dispose();
    };
  }, []);

  return <div ref={ref} className="game-canvas" />;
}
