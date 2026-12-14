import type { PropKind } from './map/types';
/**
 * Every tunable number lives here. Gameplay values are in League-style world
 * units (1 unit ≈ 1 LoL unit); `world.renderScale` converts them to Three.js units.
 */
export const CONFIG = {
  sim: {
    /** Fixed simulation rate. 60 Hz (League runs 30) halves input latency for snappier control. */
    tickHz: 60,
    /** Cap on catch-up ticks per frame; the rest is dropped to avoid a spiral of death. */
    maxStepsPerFrame: 8,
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
    attackRange: 400,
    /** Attacks per second: the time between shots is 1 / attackSpeed. */
    attackSpeed: 0.75,
    /**
     * Share of the attack period spent winding up (0.75 attacks/s gives a
     * 0.16 s windup, so a click fires almost at once). Moving during windup
     * cancels the shot and refunds it; moving after the shot cancels the
     * follow-through animation for free.
     */
    windupFraction: 0.12,
    attackDamage: 60,
    /** Pellets per shot. A stat, so upgrades can add more. */
    pellets: 4,
    /** Each pellet deals this share of attack damage (0.35 = 35%), so attack damage scales every pellet. */
    pelletDamage: 0.35,
    /** Chance for a basic attack to crit (0–1). */
    critChance: 0.1,
    /** Damage multiplier on a crit. */
    critDamage: 1.75,
    /** Seconds to reload both barrels. A stat, so upgrades can shorten it. */
    reloadTime: 1.7,
    /** How often a chasing attack order re-paths toward a moving target. */
    chaseRepathSec: 0.2,
  },

  /** Every character's roll (Space): a dash toward the cursor with invincibility frames. */
  roll: {
    distance: 300,
    durationSec: 0.32,
    /** Invincible for this long from the start of the roll. */
    iframeSec: 0.32,
    cooldownSec: 4,
  },

  /**
   * The shotgunner's abilities. Damage is `base + adRatio × attack damage`.
   * Cooldowns pass through effectiveCooldown, so the practice toggle zeroes them.
   */
  abilities: {
    /** Q: a slug skillshot that bursts into a cone of flame behind whatever it hits. */
    Q: {
      cooldownSec: 10,
      /** League-style cast time: rooted unless you're mid-roll or mid-dash (see AbilitySystem). */
      castTimeSec: 0.25,
      range: 850,
      speed: 1500,
      /** Collision radius of the slug. */
      width: 28,
      impactBase: 90,
      impactAdRatio: 1.3,
      flareBase: 55,
      flareAdRatio: 0.9,
      flareLength: 320,
      flareAngleDeg: 70,
      /** The slug hits like a truck: knockback and stun on the target struck. */
      impactKnockback: 110,
      impactStunSec: 0.5,
      /** The kick shoves the player backwards. */
      selfKnockback: 110,
      selfKnockbackSec: 0.14,
    },
    /** W: a smoke cloud that slows and blinds enemies inside. */
    W: {
      cooldownSec: 16,
      /** The wind-up and throw. Cast it during a roll or E dash and you keep moving while you throw. */
      castTimeSec: 0.28,
      range: 650,
      /** The canister's flight time; it bursts into smoke where it lands. */
      flightSec: 0.45,
      /** Flat burst damage to enemies inside the cloud when it pops (no AD scaling). */
      impactDamage: 45,
      radius: 270,
      durationSec: 4.5,
      /** Move speed lost inside (0.45 = 45% slower). */
      slow: 0.45,
      /** Slow and blind linger this long after leaving the cloud. */
      lingerSec: 0.6,
      /** Blinded zombies that can't see the player wander within this radius. */
      wanderRadius: 260,
    },
    /** E: a quick dash toward the cursor that loads one shell. */
    E: {
      cooldownSec: 8,
      /** E is movement itself: no cast time. */
      castTimeSec: 0,
      /** Further and faster than a roll (300 over 0.32 s). */
      distance: 430,
      durationSec: 0.17,
    },
    /** R: a shaped mine charge thrown at the cursor: a blast, then burning ground. */
    R: {
      cooldownSec: 45,
      castTimeSec: 0.3,
      range: 750,
      flightSec: 0.55,
      /** Delay between landing and detonating. */
      fuseSec: 0.25,
      blastRadius: 260,
      blastBase: 160,
      blastAdRatio: 1.0,
      blastKnockback: 220,
      blastStunSec: 0.6,
      fireRadius: 230,
      fireDurationSec: 5,
      /** Burning damage per second while burning. Standing in the fire keeps re-igniting. */
      burnDpsBase: 22,
      burnDpsAdRatio: 0.25,
      /** Burning continues this long after leaving the fire. */
      burnAfterSec: 2.5,
      /** Burn damage is applied (and shown) in pulses this far apart. */
      burnPulseSec: 0.5,
    },
  },

  /** The double-barrelled shotgun. */
  projectiles: {
    /**
     * Props that stop shotgun pellets and ability projectiles. Everything
     * else (trees, tombstones, statues, braziers) still blocks walking, but
     * shots fly straight through.
     */
    blockedBy: ['mausoleum'] as readonly PropKind[],
  },
  weapon: {
    /** Shells per reload (two barrels). */
    shells: 2,
    /** Full width of the pellet cone, in degrees. */
    spreadDeg: 22,
    /** Pellets fly a little past attack range, so a target at the edge of range can still be hit. */
    pelletTravelBonus: 60,
    /** Every hit briefly stuns: the target stops, and a zombie's swing is interrupted. */
    stunSec: 0.3,
    /** Distance a hit shoves the target, in world units. */
    knockback: 45,
    /** How long the shove takes. */
    knockbackSec: 0.12,
  },

  enemies: {
    dummy: {
      hp: 1500,
      radius: 42,
      moveSpeed: 0,
      /** Seconds without damage before a dummy heals to full. */
      regenDelaySec: 4,
      respawnSec: 2.5,
      /** Dummies are bolted down: they get stunned but not pushed. */
      knockbackImmune: true,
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
      knockbackImmune: false,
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
    holdRepathIntervalMs: 40,
    /** Skip a held-repath if the cursor's ground point moved less than this. */
    minRepathDistance: 4,
    /** How long a command waits in the buffer while the player can't act. */
    bufferWindowMs: 250,
    edgePanMarginPx: 16,
    /** Attack-move on the ground targets the enemy nearest the click within this radius (world units). */
    attackMoveClickRadius: 260,
  },

  render: {
    /**
     * Turning is instant in the simulation; models swing to the new facing
     * with this exponential rate (per second) so turns read smoothly.
     * 35 ≈ 90% of the way in 65 ms.
     */
    playerTurnRate: 35,
    enemyTurnRate: 14,
  },

  camera: {
    fovDeg: 38,
    /** Angle of the view above the ground plane. */
    pitchDeg: 56,
    /** Fixed distance from the focus point to the camera, in world units. There is no zoom. */
    distance: 2500,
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
      /** Warm candle-orange. */
      color: 0xff8a2e,
      /** The lantern itself: close to the body, so kept moderate or it blows out the model. */
      radius: 360,
      intensity: 9,
      decay: 1.3,
      flickerAmount: 0.1,
      /** A wide warm glow held above the player that lights the ground around them. */
      auraHeight: 3.4,
      auraRadius: 820,
      auraIntensity: 34,
      auraDecay: 1.0,
      /** Soft warm glow painted on the ground around the player, so they're easy to find in a crowd. */
      haloRadius: 340,
      haloOpacity: 0.32,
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
