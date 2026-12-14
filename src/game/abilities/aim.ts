import { distance, lerp, type Vec2 } from '../math/vec2';

/** `target`, pulled back along the line from `from` so it's at most `range` away. */
export function clampToRange(from: Vec2, target: Vec2, range: number): Vec2 {
  const d = distance(from, target);
  return d <= range ? target : lerp(from, target, range / d);
}
