/** Gothic-horror palette: moonlit blue-purple, near-black, crimson, bone, candle flame, sickly green. */
export const PALETTE = {
  // Darks and night
  void: 0x07060c,
  fog: 0x0e0d1a,
  nightShadow: 0x1a1830,
  moonBlue: 0x9db0e6,
  moonPurple: 0x4b3f72,

  // Ground
  ground: 0x1c1d24,
  groundDirt: 0x2a2420,
  grass: 0x243024,
  moss: 0x34442c,

  // Stone
  stoneDark: 0x3b3a47,
  stone: 0x5f5e6e,
  stoneLight: 0x8c8a99,

  // Accents
  bone: 0xe6dcc6,
  crimson: 0x8f1528,
  crimsonDark: 0x4c0b16,

  // Fire
  flame: 0xff9a3c,
  flameCore: 0xffd47e,
  ember: 0xff5a1f,

  // Undead
  zombieGreen: 0x7fa04a,
  sickly: 0xa4c23c,

  // Materials
  iron: 0x1d1d24,
  wood: 0x3d2b20,
  deadWood: 0x2e2621,
  leather: 0x2c1d17,
} as const;

export type PaletteKey = keyof typeof PALETTE;

export const cssHex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
