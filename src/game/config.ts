/**
 * Every tunable number lives here. Gameplay values are in League-style world
 * units (1 unit ≈ 1 LoL unit); `world.renderScale` converts them to Three.js units.
 */
export const CONFIG = {
  sim: {
    /** Fixed simulation rate, like a League server tick. */
    tickHz: 30,
    /** Cap on catch-up ticks per frame; the rest is dropped to avoid a spiral of death. */
    maxStepsPerFrame: 5,
  },

  world: {
    /** World units → render units. 325 move speed = 3.25 render units/sec. */
    renderScale: 0.01,
    /** Playable area is a square from -mapHalfSize to +mapHalfSize. */
    mapHalfSize: 1600,
  },

  player: {
    moveSpeed: 325,
    radius: 40,
    spawn: { x: 0, y: 0 },
    maxHp: 600,
    /** Health per second. Zero by default: health comes back through grey health and upgrades. */
    hpRegen: 0,
    /** Share of damage taken that becomes recoverable grey health. */
    greyFraction: 0.6,
    startingGold: 0,
    /** Basic attack (shotgun). Range is measured to the target's edge, as in League. */
    attackRange: 500,
    /** Attacks per second. */
    attackSpeed: 0.9,
    /** Share of the attack period spent winding up. Moving during windup cancels the shot. */
    windupFraction: 0.25,
    attackDamage: 60,
    /** Chance for a basic attack to crit (0–1). */
    critChance: 0.1,
    /** Damage multiplier on a crit. */
    critDamage: 1.75,
    /** How often a chasing attack order re-paths toward a moving target. */
    chaseRepathSec: 0.2,
  },

  enemies: {
    dummy: {
      hp: 1500,
      radius: 42,
      moveSpeed: 0,
      /** Seconds without damage before a dummy heals to full. */
      regenDelaySec: 4,
      respawnSec: 2.5,
      /** Gold per kill. Dummies pay nothing; use the practice tool's gold button. */
      gold: 0,
    },
    zombie: {
      hp: 240,
      radius: 34,
      moveSpeed: 250,
      /** Reach measured edge to edge. */
      meleeRange: 70,
      /** Telegraphed windup. Leave reach before it ends to dodge. */
      windupSec: 0.45,
      /** Extra reach checked when the swing lands, so a dodge has to be a real step. */
      whiffSlack: 15,
      attackCooldownSec: 1.1,
      /** Hits hard: about 10 hits from full. Expect to get hit, and win it back with kills. */
      damage: 60,
      repathSec: 0.5,
      corpseSec: 1.6,
      gold: 15,
    },
  },

  greyHealth: {
    /** Seconds after the last hit to recover grey health. */
    windowSec: 4,
    /** Kills that recover all the grey gained in a window. */
    killsToRecover: 3,
    /** Each kill adds this much time to the window (up to windowSec). */
    killExtendSec: 1,
    /** Once the window expires, the grey drains away over this long. */
    drainSec: 0.6,
  },

  practice: {
    maxUnits: 80,
    burstCount: 6,
    burstRingMin: 650,
    burstRingMax: 950,
    /** Spawn distance in front of the player when spawning from a button. */
    spawnAhead: 380,
    goldGrant: 500,
  },

  input: {
    /** While right-click is held, re-issue a move toward the cursor this often. */
    holdRepathIntervalMs: 90,
    /** Skip a held-repath if the cursor's ground point moved less than this. */
    minRepathDistance: 6,
    /** How long a command waits in the buffer while the player can't act. */
    bufferWindowMs: 250,
    edgePanMarginPx: 16,
  },

  camera: {
    fovDeg: 38,
    /** Angle of the view above the ground plane. */
    pitchDeg: 56,
    /** Distance from the focus point to the camera, in world units. */
    zoomMin: 900,
    zoomMax: 2100,
    zoomDefault: 1450,
    zoomStep: 150,
    /** Exponential smoothing rate for zoom (higher = snappier). */
    zoomSmoothing: 14,
    /** Edge/arrow-key pan speed in world units per second. */
    panSpeed: 2200,
    startLocked: true,
  },

  nav: {
    cellSize: 25,
    /** Extra margin added to the agent radius when baking blocked cells. */
    agentClearance: 4,
  },

  arena: {
    seed: 1337,
    spawnClearRadius: 320,
    mausoleums: 3,
    statues: 5,
    trees: 18,
    tombstoneRows: 22,
    looseTombstones: 26,
    braziers: 4,
    /** Minimum gap left between obstacles from different groups, so paths exist. */
    clearance: 110,
  },

  lighting: {
    hemiSky: 0x3a4270,
    hemiGround: 0x0a0910,
    hemiIntensity: 1.6,
    moonIntensity: 2.6,
    moonShadowMapSize: 2048,
    /** Half-size of the moon's shadow frustum around the camera focus, render units. */
    moonShadowExtent: 14,
    lantern: {
      /** Light radius in world units. */
      radius: 300,
      intensity: 9,
      decay: 1.4,
      flickerAmount: 0.12,
    },
    brazier: {
      radius: 480,
      intensity: 14,
      decay: 1.5,
      flickerAmount: 0.22,
    },
    fogDensity: 0.024,
    exposure: 1.15,
  },

  fx: {
    clickMarkerDurationSec: 0.38,
  },

  ui: {
    /** How often the game publishes state to the Zustand store. */
    publishHz: 10,
  },
} as const;

export const TICK_MS = 1000 / CONFIG.sim.tickHz;
export const TICK_SEC = 1 / CONFIG.sim.tickHz;
export const RENDER_SCALE = CONFIG.world.renderScale;
