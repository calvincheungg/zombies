import { cssHex, PALETTE } from '../art/palette';

export type CursorKind = 'default' | 'attack';

const BONE = cssHex(PALETTE.bone);
const CRIMSON = '#d2283f';
const INK = '#1a0710';

/** SVGs drawn on a 32×32 grid; hotspots in the same grid units. */
const SHAPES: Readonly<Record<CursorKind, { svg: string; hotspot: readonly [number, number]; fallback: string }>> = {
  default: {
    svg: `<path d="M3 2 L3 25 L9 19.5 L13.5 29 L17.5 27.2 L13 18 L21 18 Z" fill="${BONE}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`,
    hotspot: [3, 2],
    fallback: 'default',
  },
  attack: {
    svg:
      `<circle cx="16" cy="16" r="9" fill="none" stroke="${INK}" stroke-width="4.5"/>` +
      `<circle cx="16" cy="16" r="9" fill="none" stroke="${CRIMSON}" stroke-width="2.2"/>` +
      `<path d="M16 1 V8 M16 24 V31 M1 16 H8 M24 16 H31" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>` +
      `<path d="M16 2 V8 M16 24 V30 M2 16 H8 M24 16 H30" stroke="${CRIMSON}" stroke-width="2.2" stroke-linecap="round"/>` +
      `<circle cx="16" cy="16" r="1.8" fill="${BONE}"/>`,
    hotspot: [16, 16],
    fallback: 'crosshair',
  },
};

/** A CSS `cursor` value for the given kind at `px` pixels square. */
export function cursorCss(kind: CursorKind, px: number): string {
  const s = SHAPES[kind];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 32 32">${s.svg}</svg>`;
  const k = px / 32;
  const hx = Math.round(s.hotspot[0] * k);
  const hy = Math.round(s.hotspot[1] * k);
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hx} ${hy}, ${s.fallback}`;
}
