import type { Vec2 } from '../math/vec2';
import type { NavGrid } from './NavGrid';

export interface PathResult {
  /** Waypoints to walk, excluding the start position. Empty if there is nowhere to go. */
  readonly waypoints: Vec2[];
  /** False when the goal was unreachable and the path ends at the closest reachable point. */
  readonly reachedGoal: boolean;
}

const SQRT2 = Math.SQRT2;
const DIRS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, SQRT2], [1, -1, SQRT2], [-1, 1, SQRT2], [-1, -1, SQRT2],
];

/** Binary min-heap of cell indices keyed by f-score. Duplicates allowed (lazy deletion). */
class MinHeap {
  private ids: number[] = [];
  private keys: number[] = [];

  get size(): number {
    return this.ids.length;
  }

  push(id: number, key: number): void {
    const ids = this.ids;
    const keys = this.keys;
    let i = ids.length;
    ids.push(id);
    keys.push(key);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if ((keys[parent] as number) <= key) break;
      ids[i] = ids[parent] as number;
      keys[i] = keys[parent] as number;
      i = parent;
    }
    ids[i] = id;
    keys[i] = key;
  }

  pop(): number {
    const ids = this.ids;
    const keys = this.keys;
    const top = ids[0] as number;
    const lastId = ids.pop() as number;
    const lastKey = keys.pop() as number;
    const n = ids.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= n) break;
        const r = l + 1;
        const c = r < n && (keys[r] as number) < (keys[l] as number) ? r : l;
        if ((keys[c] as number) >= lastKey) break;
        ids[i] = ids[c] as number;
        keys[i] = keys[c] as number;
        i = c;
      }
      ids[i] = lastId;
      keys[i] = lastKey;
    }
    return top;
  }
}

/**
 * Finds a path on the grid from `start` to `goal`.
 * - Goal inside an obstacle: walks to the nearest walkable point (League behaviour).
 * - Goal unreachable: walks to the reachable cell closest to it.
 * - Clear line of sight: a single straight waypoint, no grid at all.
 * Grid paths are smoothed with line-of-sight string pulling.
 */
export function findPath(grid: NavGrid, start: Vec2, goal: Vec2): PathResult {
  const startCell = grid.indexOf(start);
  const startIdx = grid.nearestWalkable(start);
  if (startIdx < 0) return { waypoints: [], reachedGoal: false };
  const startBlocked = startIdx !== startCell;

  const goalCell = grid.indexOf(goal);
  const goalIdx = grid.nearestWalkable(goal);
  if (goalIdx < 0) return { waypoints: [], reachedGoal: false };
  const goalPoint = goalIdx === goalCell && grid.isWalkable(goal) ? goal : grid.centerOf(goalIdx);

  if (!startBlocked && grid.lineOfSight(start, goalPoint)) {
    return { waypoints: [goalPoint], reachedGoal: true };
  }

  const n = grid.cols * grid.rows;
  const g = new Float64Array(n).fill(Infinity);
  const parent = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const heap = new MinHeap();
  const gx = grid.cellX(goalIdx);
  const gy = grid.cellY(goalIdx);
  const heuristic = (idx: number): number => {
    const dx = Math.abs(grid.cellX(idx) - gx);
    const dy = Math.abs(grid.cellY(idx) - gy);
    return dx + dy + (SQRT2 - 2) * Math.min(dx, dy);
  };

  g[startIdx] = 0;
  heap.push(startIdx, heuristic(startIdx));
  let found = false;
  let bestIdx = startIdx;
  let bestH = heuristic(startIdx);

  while (heap.size > 0) {
    const cur = heap.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    if (cur === goalIdx) {
      found = true;
      break;
    }
    const h = heuristic(cur);
    if (h < bestH) {
      bestH = h;
      bestIdx = cur;
    }
    const cx = grid.cellX(cur);
    const cy = grid.cellY(cur);
    const gCur = g[cur] as number;
    for (const [dx, dy, cost] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (grid.isBlocked(nx, ny)) continue;
      // No corner cutting: a diagonal needs both orthogonal neighbours free.
      if (dx !== 0 && dy !== 0 && (grid.isBlocked(cx + dx, cy) || grid.isBlocked(cx, cy + dy))) continue;
      const ni = grid.index(nx, ny);
      if (closed[ni]) continue;
      const tentative = gCur + cost;
      if (tentative < (g[ni] as number)) {
        g[ni] = tentative;
        parent[ni] = cur;
        heap.push(ni, tentative + heuristic(ni));
      }
    }
  }

  const endIdx = found ? goalIdx : bestIdx;
  const cells: number[] = [];
  for (let c = endIdx; c !== -1; c = parent[c] as number) cells.push(c);
  cells.reverse();

  const points: Vec2[] = [start, ...cells.map((c) => grid.centerOf(c))];
  if (found) points[points.length - 1] = goalPoint;

  return { waypoints: smoothPath(grid, points).slice(1), reachedGoal: found };
}

/**
 * Greedy string pulling: from each anchor, jump to the farthest point still in
 * line of sight. Gives up after a few consecutive misses to stay cheap during
 * hold-to-move repaths.
 */
export function smoothPath(grid: NavGrid, points: readonly Vec2[]): Vec2[] {
  if (points.length <= 2) return [...points];
  const out: Vec2[] = [points[0] as Vec2];
  let anchor = 0;
  const maxMisses = 8;
  while (anchor < points.length - 1) {
    let next = anchor + 1;
    let misses = 0;
    for (let j = anchor + 2; j < points.length; j++) {
      if (grid.lineOfSight(points[anchor] as Vec2, points[j] as Vec2)) {
        next = j;
        misses = 0;
      } else if (++misses >= maxMisses) {
        break;
      }
    }
    out.push(points[next] as Vec2);
    anchor = next;
  }
  return out;
}
