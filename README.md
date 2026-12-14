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
| Left-click / A | Attack-move: attack the enemy nearest the click, or walk there and fight anything that comes into range (A is click-to-move mode only) |
| WASD | Move (when enabled in Options; Stop moves to H) |
| S / H | Stop |
| Space | Roll toward the cursor (i-frames, 2s cooldown shown at your feet) |
| C (hold) | Show attack range (or always show it in Options) |
| T | Reload |
| Y | Lock / unlock camera |
| Z (hold) | Centre camera |
| Screen edges / arrows | Pan the free camera |
| B | Upgrade shop |
| P | Practice tool panel |
| 1 / 2 / 3 | Spawn a dummy at the cursor / a zombie at the cursor / a zombie horde |
| Esc | Options |
| ` | Debug overlay |

The camera has no zoom, by design.

## The shotgun

A double-barrelled coach gun with a 400 range: two shells, then a reload (`reloadTime`, a stat).

Each shot sprays **4 pellets** (the `pellets` stat) in a 22° cone. Each pellet deals **35% of
attack damage** (`pelletDamage`), so attack damage upgrades scale every pellet. Pellets are
hitscan: each one hits the first enemy (or tombstone, wall or other obstacle) in its path. Up close the whole
spread lands on one target; at range it fans out, so pellets can split across several enemies or
miss. Damage is combined per target, one number per target per shot, and a crit applies to the
whole shot.

Every target hit is briefly stunned (interrupting a zombie's swing) and knocked back, harder
the more pellets landed. Tune it in `CONFIG.weapon` and `CONFIG.player`. Sounds are
synthesized in `src/game/audio/Sfx.ts`.

## Health

The game is meant to be hard: expect to get hit. A share of every hit (60% at the start) becomes
**grey health**, the striped part of the health bar. Kill enemies before the timer strip under the bar
runs out: each kill wins back a third, and 3 kills win it all back (each kill also adds a little time).
Get hit again and the timer restarts. When it runs out, the grey drains away. There is no passive regen.
Tune it in `CONFIG.greyHealth` and `CONFIG.player.greyFraction`.

## Where things live

- `src/game/config.ts`: every tunable number
- `src/game/upgrades/catalog.ts`: the upgrade list (add an entry to add an upgrade)
- `src/game/settings.ts`: player options
- `src/game/art/`: palette and procedural models, accessed through `manifest.ts`
