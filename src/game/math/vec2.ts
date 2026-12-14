/** Immutable 2D vector on the ground plane (world units). World y maps to Three.js z. */
export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export const vec2 = (x: number, y: number): Vec2 => ({ x, y });
export const ZERO: Vec2 = vec2(0, 0);

export const add = (a: Vec2, b: Vec2): Vec2 => vec2(a.x + b.x, a.y + b.y);
export const sub = (a: Vec2, b: Vec2): Vec2 => vec2(a.x - b.x, a.y - b.y);
export const scale = (a: Vec2, s: number): Vec2 => vec2(a.x * s, a.y * s);
export const length = (a: Vec2): number => Math.hypot(a.x, a.y);
export const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);
export const distanceSq = (a: Vec2, b: Vec2): number => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
};
export const normalize = (a: Vec2): Vec2 => {
  const len = length(a);
  return len > 1e-9 ? vec2(a.x / len, a.y / len) : ZERO;
};
export const lerp = (a: Vec2, b: Vec2, t: number): Vec2 =>
  vec2(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
/** Angle of a direction in radians, measured from +x toward +y. */
export const angleOf = (a: Vec2): number => Math.atan2(a.y, a.x);
export const fromAngle = (radians: number, len = 1): Vec2 =>
  vec2(Math.cos(radians) * len, Math.sin(radians) * len);
export const clamp = (v: number, min: number, max: number): number =>
  v < min ? min : v > max ? max : v;

/**
 * Converts a world facing angle to a Three.js `rotation.y`, for models whose
 * forward axis is local +z.
 */
export const facingToRotationY = (facing: number): number => Math.PI / 2 - facing;
