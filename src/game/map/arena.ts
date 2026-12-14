import { CONFIG } from '../config';
import { add, angleOf, distance, fromAngle, sub, vec2, type Vec2 } from '../math/vec2';
import { Rng } from '../rng';
import { obstacleGap } from './geometry';
import type { ArenaLayout, Bounds, Obstacle, PropKind, PropPlacement } from './types';

/**
 * Phase 1 graveyard: a seeded scatter of props around an open courtyard, so
 * movement and pathing can be tested against real obstacles. The full
 * semi-random map generator in a later phase will replace or extend this; it
 * returns the same ArenaLayout shape.
 */
export function generateArena(seed: number = CONFIG.arena.seed): ArenaLayout {
  const cfg = CONFIG.arena;
  const half = CONFIG.world.mapHalfSize;
  const bounds: Bounds = { minX: -half, minY: -half, maxX: half, maxY: half };
  const spawn = vec2(CONFIG.player.spawn.x, CONFIG.player.spawn.y);
  const rng = new Rng(seed);

  const obstacles: Obstacle[] = [];
  const props: PropPlacement[] = [];
  /** Obstacles of the group being placed: these may sit closer to each other. */
  let groupStart = 0;

  const edgeMargin = 140;
  const fits = (o: Obstacle, clearance: number): boolean => {
    const c = o.kind === 'circle' ? o.center : vec2((o.min.x + o.max.x) / 2, (o.min.y + o.max.y) / 2);
    const r = o.kind === 'circle' ? o.radius : Math.hypot(o.max.x - o.min.x, o.max.y - o.min.y) / 2;
    if (Math.abs(c.x) + r > half - edgeMargin || Math.abs(c.y) + r > half - edgeMargin) return false;
    if (distance(c, spawn) - r < cfg.spawnClearRadius) return false;
    for (let i = 0; i < obstacles.length; i++) {
      const gap = i >= groupStart ? 0 : clearance;
      if (obstacleGap(o, obstacles[i] as Obstacle) < gap) return false;
    }
    return true;
  };

  const place = (o: Obstacle, prop: Omit<PropPlacement, 'pos'> & { pos?: Vec2 }): void => {
    const pos = prop.pos ?? (o.kind === 'circle' ? o.center : vec2((o.min.x + o.max.x) / 2, (o.min.y + o.max.y) / 2));
    obstacles.push(CONFIG.projectiles.blockedBy.includes(prop.kind) ? o : { ...o, projectilesPass: true });
    props.push({ ...prop, pos });
  };

  const randomPoint = (minR: number): Vec2 => {
    for (;;) {
      const p = vec2(rng.range(-half, half), rng.range(-half, half));
      if (distance(p, spawn) >= minR) return p;
    }
  };

  const tryPlace = (attempts: number, make: () => { o: Obstacle; prop: Omit<PropPlacement, 'pos'> } | null): boolean => {
    for (let a = 0; a < attempts; a++) {
      const made = make();
      if (made && fits(made.o, cfg.clearance)) {
        groupStart = obstacles.length;
        place(made.o, made.prop);
        groupStart = obstacles.length;
        return true;
      }
    }
    return false;
  };

  // Braziers ring the spawn courtyard. They sit inside the clear radius on purpose.
  for (let i = 0; i < cfg.braziers; i++) {
    const p = add(spawn, fromAngle(Math.PI / 4 + (i * Math.PI * 2) / cfg.braziers, cfg.spawnClearRadius - 60));
    place({ kind: 'circle', center: p, radius: 28 }, { kind: 'brazier', rotation: 0, scale: 1, variant: 0 });
  }
  groupStart = obstacles.length;

  // Mausoleums: big rectangles, doors turned toward the courtyard.
  for (let i = 0; i < cfg.mausoleums; i++) {
    tryPlace(80, () => {
      const c = randomPoint(700);
      const facing = snapToCardinal(angleOf(sub(spawn, c)));
      const sideways = Math.abs(Math.cos(facing)) > 0.5;
      const hx = sideways ? 110 : 150;
      const hy = sideways ? 150 : 110;
      return {
        o: { kind: 'rect', min: vec2(c.x - hx, c.y - hy), max: vec2(c.x + hx, c.y + hy) },
        prop: { kind: 'mausoleum', rotation: facing, scale: 1, variant: i },
      };
    });
  }

  const circleProp = (kind: PropKind, radius: number, minR: number, variants: number) => (): {
    o: Obstacle;
    prop: Omit<PropPlacement, 'pos'>;
  } => {
    const c = randomPoint(minR);
    const s = rng.range(0.85, 1.2);
    return {
      o: { kind: 'circle', center: c, radius: radius * s },
      prop: { kind, rotation: rng.range(-Math.PI, Math.PI), scale: s, variant: rng.int(0, variants - 1) },
    };
  };

  for (let i = 0; i < cfg.statues; i++) tryPlace(60, circleProp('statue', 42, 450, 3));
  for (let i = 0; i < cfg.trees; i++) tryPlace(60, circleProp('tree', 34, 400, 4));

  // Tombstone rows: short walls of 3–6 graves facing the same way.
  for (let i = 0; i < cfg.tombstoneRows; i++) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const start = randomPoint(cfg.spawnClearRadius + 60);
      const rowAngle = rng.chance(0.7) ? snapToCardinal(rng.range(-Math.PI, Math.PI)) + rng.range(-0.08, 0.08) : rng.range(-Math.PI, Math.PI);
      const count = rng.int(3, 6);
      const spacing = rng.range(88, 104);
      const facing = rowAngle + Math.PI / 2;
      const row: { o: Obstacle; prop: Omit<PropPlacement, 'pos'> }[] = [];
      for (let k = 0; k < count; k++) {
        const s = rng.range(0.85, 1.15);
        const c = add(start, fromAngle(rowAngle, k * spacing));
        row.push({
          o: { kind: 'circle', center: c, radius: 22 * s },
          prop: { kind: 'tombstone', rotation: facing + rng.range(-0.15, 0.15), scale: s, variant: rng.int(0, 3) },
        });
      }
      groupStart = obstacles.length;
      if (row.every((r) => fits(r.o, cfg.clearance))) {
        for (const r of row) place(r.o, r.prop);
        groupStart = obstacles.length;
        break;
      }
    }
  }

  for (let i = 0; i < cfg.looseTombstones; i++) tryPlace(40, circleProp('tombstone', 22, cfg.spawnClearRadius + 40, 4));

  return { seed, bounds, spawn, obstacles, props };
}

function snapToCardinal(angle: number): number {
  return Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
}
