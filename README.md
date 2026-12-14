# Graveyard Vigil

Gothic-horror zombie survival in the browser, with League of Legends-style controls.
Vite + React + TypeScript, Three.js (imperative), Zustand.

## Run it

Requires Node 20+.

```sh
npm install
npm run dev
```

Open the URL Vite prints (normally http://localhost:5173).

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` | TypeScript strict check |
| `npm run build` | Production build into `dist/` |

## Controls

| Input | Action |
|---|---|
| Right-click / hold | Move, or attack the unit under the cursor |
| WASD | Move (when enabled in Options; Stop moves to H) |
| S / H | Stop |
| Y | Lock / unlock camera |
| Space (hold) | Centre camera |
| Screen edges / arrows | Pan the free camera |
| Wheel | Zoom |
| B | Upgrade shop |
| P | Practice tool panel |
| 1 / 2 / 3 | Spawn a dummy at the cursor / a zombie at the cursor / a zombie horde |
| Esc | Options |
| ` | Debug overlay |

## Where things live

- `src/game/config.ts`: every tunable number
- `src/game/upgrades/catalog.ts`: the upgrade list (add an entry to add an upgrade)
- `src/game/settings.ts`: player options
- `src/game/art/`: palette and procedural models, accessed through `manifest.ts`
