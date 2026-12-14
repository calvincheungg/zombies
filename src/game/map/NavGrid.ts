import { vec2, type Vec2 } from '../math/vec2';
import { distanceToObstacle, obstacleAabb } from './geometry';
import type { Bounds, Obstacle } from './types';

/**
 * Walkability grid. Obstacles are inflated by the agent radius when baked, so
 * paths can treat the agent as a point. Later phases build flow fields on it too.
 */
export class NavGrid {
  readonly cols: number;
  readonly rows: number;
  readonly blocked: Uint8Array;

  constructor(
    readonly bounds: Bounds,
    readonly cellSize: number,
  ) {
    this.cols = Math.ceil((bounds.maxX - bounds.minX) / cellSize);
    this.rows = Math.ceil((bounds.maxY - bounds.minY) / cellSize);
    this.blocked = new Uint8Array(this.cols * this.rows);
  }

  static fromObstacles(
    bounds: Bounds,
    cellSize: number,
    obstacles: readonly Obstacle[],
    inflate: number,
  ): NavGrid {
    const g = new NavGrid(bounds, cellSize);

    // Edge band: the agent's centre can't get closer than `inflate` to the map border.
    for (let cy = 0; cy < g.rows; cy++) {
      for (let cx = 0; cx < g.cols; cx++) {
        const c = g.cellCenter(cx, cy);
        if (
          c.x - bounds.minX < inflate ||
          bounds.maxX - c.x < inflate ||
          c.y - bounds.minY < inflate ||
          bounds.maxY - c.y < inflate
        ) {
          g.blocked[g.index(cx, cy)] = 1;
        }
      }
    }

    // Rasterize each obstacle over its own bounding box only.
    for (const o of obstacles) {
      const box = obstacleAabb(o, inflate);
      const x0 = Math.max(0, Math.floor((box.minX - bounds.minX) / cellSize));
      const x1 = Math.min(g.cols - 1, Math.floor((box.maxX - bounds.minX) / cellSize));
      const y0 = Math.max(0, Math.floor((box.minY - bounds.minY) / cellSize));
      const y1 = Math.min(g.rows - 1, Math.floor((box.maxY - bounds.minY) / cellSize));
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          if (distanceToObstacle(g.cellCenter(cx, cy), o) < inflate) g.blocked[g.index(cx, cy)] = 1;
        }
      }
    }
    return g;
  }

  index(cx: number, cy: number): number {
    return cy * this.cols + cx;
  }

  cellX(index: number): number {
    return index % this.cols;
  }

  cellY(index: number): number {
    return Math.floor(index / this.cols);
  }

  inGrid(cx: number, cy: number): boolean {
    return cx >= 0 && cy >= 0 && cx < this.cols && cy < this.rows;
  }

  /** Index of the cell containing `p`, clamped to the grid. */
  indexOf(p: Vec2): number {
    const cx = Math.min(this.cols - 1, Math.max(0, Math.floor((p.x - this.bounds.minX) / this.cellSize)));
    const cy = Math.min(this.rows - 1, Math.max(0, Math.floor((p.y - this.bounds.minY) / this.cellSize)));
    return this.index(cx, cy);
  }

  cellCenter(cx: number, cy: number): Vec2 {
    return vec2(
      this.bounds.minX + (cx + 0.5) * this.cellSize,
      this.bounds.minY + (cy + 0.5) * this.cellSize,
    );
  }

  centerOf(index: number): Vec2 {
    return this.cellCenter(this.cellX(index), this.cellY(index));
  }

  isBlocked(cx: number, cy: number): boolean {
    return !this.inGrid(cx, cy) || this.blocked[this.index(cx, cy)] === 1;
  }

  isWalkable(p: Vec2): boolean {
    const cx = Math.floor((p.x - this.bounds.minX) / this.cellSize);
    const cy = Math.floor((p.y - this.bounds.minY) / this.cellSize);
    return !this.isBlocked(cx, cy);
  }

  /** True if the straight segment a→b crosses only walkable cells. */
  lineOfSight(a: Vec2, b: Vec2): boolean {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(len / (this.cellSize * 0.35)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (!this.isWalkable(vec2(a.x + dx * t, a.y + dy * t))) return false;
    }
    return true;
  }

  /**
   * The walkable cell closest to `p`, searching outward in square rings.
   * Returns -1 if none is found within `maxRings`.
   */
  nearestWalkable(p: Vec2, maxRings = 48): number {
    const start = this.indexOf(p);
    if (this.blocked[start] === 0) return start;
    const sx = this.cellX(start);
    const sy = this.cellY(start);
    for (let r = 1; r <= maxRings; r++) {
      let best = -1;
      let bestD = Infinity;
      for (let cy = sy - r; cy <= sy + r; cy++) {
        for (let cx = sx - r; cx <= sx + r; cx++) {
          const onRing = Math.abs(cx - sx) === r || Math.abs(cy - sy) === r;
          if (!onRing || this.isBlocked(cx, cy)) continue;
          const c = this.cellCenter(cx, cy);
          const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2;
          if (d < bestD) {
            bestD = d;
            best = this.index(cx, cy);
          }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
}
