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
| Q | Hellfire Slug (ability) |
| W (F in WASD mode) | Grave Smoke (ability) |
| E | Quickdraw (ability) |
| R | Brimstone Charge (ability) |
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
hitscan: each one hits the first enemy (or building) in its path. Trees, tombstones and other
small props block walking but not shots (`CONFIG.projectiles.blockedBy`). Up close the whole
spread lands on one target; at range it fans out, so pellets can split across several enemies or
miss. Damage is combined per target, one number per target per shot, and a crit applies to the
whole shot.

Attacks are League-style: a short windup (12% of the attack period, about 0.16 s) shoulders the gun, then
it fires. Moving during the windup cancels the shot and refunds it; moving after the shot cancels the
follow-through animation at no cost, so you can stutter-step.

Every target hit is briefly stunned (interrupting a zombie's swing) and knocked back, harder
the more pellets landed. Tune it in `CONFIG.weapon` and `CONFIG.player`. Sounds are
synthesized in `src/game/audio/Sfx.ts`.

## Abilities

Abilities quick-cast toward the cursor, and pressing one slightly early (during a windup or just before
it's ready) buffers it.

Abilities have League-style cast times (Q 0.25s, W 0.28s, R 0.3s). Standing still, a cast roots you.
Cast during a roll or an E dash and the movement carries on while you throw: **roll + W**, **E + W** and
**E + R** are the combos. Rolling mid-cast doesn't cancel the cast either. E itself is instant, and it
can't start mid-roll (it's buffered until the roll ends). Hover the ability bar for exact damage at your current attack damage.
Tune everything in `CONFIG.abilities`; each ability is its own file in `src/game/abilities/`.

| Key | Ability | Cooldown | What it does |
|---|---|---|---|
| Q | Hellfire Slug | 10s | Skillshot slug (850 range). Big damage + knockback on the first enemy hit (90 + 130% AD), then a 70° cone of flame behind the impact (55 + 90% AD). The recoil shoves you back. Fizzles if it hits nothing. |
| W | Grave Smoke | 16s | Throw a smoke canister (650 range). It bursts where it lands for 45 flat damage (no AD scaling) and leaves a smoke cloud (radius 270, 4.5s). Enemies inside are slowed 45% and blinded: their swings always miss, and if you're outside the smoke they lose you and wander. |
| E | Quickdraw | 8s | Quick 430 dash toward the cursor (further and faster than a roll) that loads one shell. |
| R | Brimstone Charge | 45s | Lob a mine up to 750 away. It blasts enemies in 260 (160 + 100% AD), hurls them back and stuns them, then the ground burns for 5s. Enemies on the fire catch alight: 22 + 25% AD per second, lasting 2.5s after they leave. |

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
