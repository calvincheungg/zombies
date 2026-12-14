import * as THREE from 'three';
import { useGameStore } from '../state/store';
import { PALETTE } from './art/palette';
import { CameraController } from './camera/CameraController';
import {
  assertNever,
  type EntityId,
  type GameApi,
  type GameCommand,
  type PracticeAction,
  type UiCommand,
} from './commands';
import { CONFIG, RENDER_SCALE, TICK_MS, TICK_SEC } from './config';
import { EnemyView } from './entities/EnemyView';
import { canAct, isIdle } from './entities/Player';
import { PlayerView } from './entities/PlayerView';
import { Sfx } from './audio/Sfx';
import { ClickMarkerPool } from './fx/ClickMarker';
import { CooldownRing } from './fx/CooldownRing';
import { RangeIndicator } from './fx/RangeIndicator';
import { DamageNumbers } from './fx/DamageNumbers';
import { cursorCss, type CursorKind } from './fx/cursors';
import { createSceneLighting, FlickerLight, GroundHalo, type SceneLighting } from './fx/lighting';
import { PathDebugLine } from './fx/PathDebug';
import { ShotFx } from './fx/ShotFx';
import { TargetReticle } from './fx/TargetReticle';
import { CommandBuffer } from './input/CommandBuffer';
import { InputManager } from './input/InputManager';
import { FixedStepLoop, runLoop } from './loop';
import { generateArena } from './map/arena';
import { buildArenaView } from './map/arenaView';
import { add, fromAngle, ZERO, type Vec2 } from './math/vec2';
import { Rng } from './rng';
import { CURSOR_PX, volumesOf, type GameSettings } from './settings';
import { blockPlayerByUnits, updateEnemies } from './systems/AISystem';
import {
  cancelAttack,
  clearAttackOrders,
  findAutoTarget,
  orderAttack,
  orderAttackMove,
  startReload,
  updatePlayerAttack,
  updateReload,
} from './systems/AttackSystem';
import { canRoll, tryRoll, updateRoll } from './systems/RollSystem';
import { beginCast, canCast, updateAbilities, updateDash } from './systems/AbilitySystem';
import { updateAreas } from './systems/AreaSystem';
import { updateProjectiles } from './systems/ProjectileSystem';
import { AbilityFx } from './fx/AbilityFx';
import { ABILITY_SLOTS, SHOTGUNNER_KIT } from './abilities';
import type { AbilitySlot } from './commands';
import { emptyGrey, updatePlayerHealth } from './systems/HealthSystem';
import { issueMove, stopUnit, updatePlayerMovement } from './systems/MovementSystem';
import { buyUpgrade, currentStats, refreshPlayerStats } from './upgrades/upgrades';
import { createWorld, findEnemy, spawnEnemy, type World } from './World';

/**
 * Owns the renderer, scene, camera and loop. Lives entirely outside React:
 * React mounts it, sends UiCommands through GameApi, and reads the store.
 */
export class Game implements GameApi {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly world: World;
  private readonly cameraCtl: CameraController;
  private readonly input: InputManager;
  private readonly buffer = new CommandBuffer<GameCommand>(Math.round(CONFIG.input.bufferWindowMs / TICK_MS));
  private readonly pending: GameCommand[] = [];
  private settings: GameSettings;

  private readonly playerView: PlayerView;
  private readonly enemyViews = new Map<EntityId, EnemyView>();
  private readonly lantern: FlickerLight;
  private readonly halo: GroundHalo;
  private readonly flickers: FlickerLight[] = [];
  private readonly lighting: SceneLighting;
  private readonly clickMarkers: ClickMarkerPool;
  private readonly reticle: TargetReticle;
  private readonly shotFx: ShotFx;
  private readonly numbers: DamageNumbers;
  private readonly rangeRing: RangeIndicator;
  private readonly cooldownRing: CooldownRing;
  private readonly sfx: Sfx;
  /** Rolls get their own buffer so a move clicked in the same tick can't swallow them. */
  private readonly rollBuffer = new CommandBuffer<{ target: Vec2 | null }>(Math.round(CONFIG.input.bufferWindowMs / TICK_MS));
  /** Abilities too: pressing Q mid-windup or just before it's ready still casts. */
  private readonly castBuffer = new CommandBuffer<{ slot: AbilitySlot; target: Vec2 | null }>(Math.round(CONFIG.input.bufferWindowMs / TICK_MS));
  private readonly abilityFx: AbilityFx;
  private showRangeHeld = false;
  private readonly unlockAudio = (): void => this.sfx.unlock();
  private readonly pathDebug: PathDebugLine;
  private readonly resizeObserver: ResizeObserver;
  private readonly rng = new Rng(777);
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();

  private stopLoop: (() => void) | null = null;
  private debugVisible = false;
  private timeSec = 0;
  private hoverId: EntityId | null = null;
  private cursorKey = '';
  private lastPublishMs = 0;
  private fpsFrames = 0;
  private fpsWindowStart = 0;
  private fps = 0;
  private cameraInput = { pan: ZERO, centerHeld: false };
  /** Gold spent on upgrades, refunded by the practice tool's reset. */
  private spentGold = 0;
  private publishedUpgradesKey = '{}';
  private publishedAbilitiesKey = '';

  constructor(
    private readonly container: HTMLElement,
    initialSettings: GameSettings,
  ) {
    this.settings = initialSettings;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = CONFIG.lighting.exposure;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(PALETTE.fog);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.outline = 'none';
    container.appendChild(this.renderer.domElement);

    const layout = generateArena();
    this.world = createWorld(layout);
    this.applyRules();

    this.lighting = createSceneLighting(this.scene);
    const arena = buildArenaView(layout);
    this.scene.add(arena.root);
    this.flickers.push(...arena.flickers);

    this.playerView = new PlayerView(this.world.player);
    this.scene.add(this.playerView.root);
    const L = CONFIG.lighting.lantern;
    this.lantern = new FlickerLight(L.color, L.intensity, L.radius, L.decay, L.flickerAmount, 99);
    this.playerView.lanternAnchor.add(this.lantern.light);
    const aura = new FlickerLight(L.color, L.auraIntensity, L.auraRadius, L.auraDecay, L.flickerAmount * 0.6, 98);
    aura.light.position.y = L.auraHeight;
    this.playerView.root.add(aura.light);
    this.flickers.push(aura);
    this.halo = new GroundHalo(this.playerView.root, L.color, L.haloRadius, L.haloOpacity);
    this.flickers.push(this.lantern);

    this.clickMarkers = new ClickMarkerPool(this.scene);
    this.reticle = new TargetReticle(this.scene);
    this.shotFx = new ShotFx(this.scene);
    this.numbers = new DamageNumbers(container);
    this.rangeRing = new RangeIndicator(this.scene);
    this.cooldownRing = new CooldownRing(this.scene);
    this.abilityFx = new AbilityFx(this.scene);
    this.sfx = new Sfx(volumesOf(this.settings));
    // Browsers only allow audio to start from a user gesture.
    window.addEventListener('pointerdown', this.unlockAudio);
    window.addEventListener('keydown', this.unlockAudio);
    this.pathDebug = new PathDebugLine(this.scene);

    const { clientWidth: w, clientHeight: h } = container;
    this.cameraCtl = new CameraController(w / Math.max(1, h), this.world.player.pos, layout.bounds);
    this.renderer.setSize(w, h);

    this.input = new InputManager(this.renderer.domElement, this.cameraCtl.camera, {
      command: (cmd) => this.pending.push(cmd),
      ui: (cmd) => this.send(cmd),
      moveMarker: (p, kind) => this.clickMarkers.spawn(p.x * RENDER_SCALE, p.y * RENDER_SCALE, kind),
      pickUnit: (ray) => this.pickUnit(ray),
    });
    this.input.setWasd(this.settings.wasdMovement);

    // A couple of dummies north of the courtyard, so there's something to shoot at once.
    spawnEnemy(this.world, 'dummy', add(layout.spawn, { x: -150, y: -330 }));
    spawnEnemy(this.world, 'dummy', add(layout.spawn, { x: 170, y: -350 }));

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
  }

  start(): void {
    if (this.stopLoop) return;
    this.fpsWindowStart = performance.now();
    this.stopLoop = runLoop(new FixedStepLoop(TICK_MS, CONFIG.sim.maxStepsPerFrame), {
      beforeTicks: (now) => this.beforeTicks(now),
      tick: () => this.tick(),
      render: (alpha, dt, now) => this.render(alpha, dt, now),
    });
    this.publishUi(true);
  }

  dispose(): void {
    this.stopLoop?.();
    this.stopLoop = null;
    this.input.dispose();
    window.removeEventListener('pointerdown', this.unlockAudio);
    window.removeEventListener('keydown', this.unlockAudio);
    this.sfx.dispose();
    this.numbers.dispose();
    this.resizeObserver.disconnect();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Sprite) {
        // Sprites share one geometry inside three.js; only their materials are ours.
        if (!(obj instanceof THREE.Sprite)) obj.geometry.dispose();
        const mats: THREE.Material[] = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ---------------------------------------------------------------- GameApi

  send(cmd: UiCommand): void {
    switch (cmd.type) {
      case 'setCameraLock':
        this.cameraCtl.locked = cmd.locked;
        break;
      case 'toggleCameraLock':
        this.cameraCtl.locked = !this.cameraCtl.locked;
        break;
      case 'setDebugVisible':
        this.debugVisible = cmd.visible;
        break;
      case 'toggleDebug':
        this.debugVisible = !this.debugVisible;
        break;
      case 'applySettings':
        this.settings = cmd.settings;
        this.sfx.setVolumes(volumesOf(cmd.settings));
        if (!cmd.settings.showDamageNumbers) this.numbers.clear();
        this.applyRules();
        this.input.setWasd(cmd.settings.wasdMovement);
        break;
      case 'practice':
        this.practice(cmd.action);
        break;
      case 'buyUpgrade':
        this.pending.push({ type: 'buyUpgrade', upgradeId: cmd.upgradeId });
        break;
      default:
        assertNever(cmd);
    }
    this.publishUi(true);
  }

  private applyRules(): void {
    this.world.rules = {
      autoAttack: this.settings.autoAttack,
      noCooldowns: this.settings.noCooldowns,
      invulnerable: this.settings.invulnerable,
    };
  }

  private practice(action: PracticeAction): void {
    const w = this.world;
    const P = CONFIG.practice;
    const room = (): boolean => w.enemies.filter((e) => e.alive).length < P.maxUnits;
    switch (action.kind) {
      case 'spawn': {
        if (!room()) return;
        const at = action.at ?? add(w.player.pos, fromAngle(w.player.facing, P.spawnAhead));
        spawnEnemy(w, action.archetype, at);
        break;
      }
      case 'spawnBurst': {
        for (let i = 0; i < P.burstCount && room(); i++) {
          const a = this.rng.range(0, Math.PI * 2);
          spawnEnemy(w, 'zombie', add(w.player.pos, fromAngle(a, this.rng.range(P.burstRingMin, P.burstRingMax))));
        }
        break;
      }
      case 'clearUnits':
        w.enemies = [];
        cancelAttack(w.player);
        break;
      case 'resetPlayer':
        w.player.hp = w.player.maxHp;
        w.player.grey = emptyGrey();
        break;
      case 'grantGold':
        w.player.gold += P.goldGrant;
        break;
      case 'resetUpgrades': {
        const p = w.player;
        p.upgrades = {};
        // Refund at full price, as practice is about trying builds.
        p.gold += this.spentGold;
        this.spentGold = 0;
        refreshPlayerStats(p);
        p.hp = Math.min(p.hp, p.maxHp);
        break;
      }
      default:
        assertNever(action);
    }
  }

  // ---------------------------------------------------------------- Frame phases

  private beforeTicks(nowMs: number): void {
    const frame = this.input.update(nowMs);
    this.cameraInput = frame.camera;
    this.hoverId = frame.hoverId;
    this.showRangeHeld = frame.showRange;
  }

  /** One fixed simulation step (CONFIG.sim.tickHz). */
  private tick(): void {
    const w = this.world;
    w.tick++;

    // WASD is held state and purchases aren't orders, so both bypass the buffer
    // (which keeps only the latest order): a key release or a buy must never be lost.
    for (const cmd of this.pending) {
      if (cmd.type === 'moveDir' || cmd.type === 'buyUpgrade') this.applyCommand(cmd);
      else if (cmd.type === 'roll') this.rollBuffer.push({ target: cmd.target }, w.tick);
      else if (cmd.type === 'cast') this.castBuffer.push({ slot: cmd.slot, target: cmd.target }, w.tick);
      else this.buffer.push(cmd, w.tick);
    }
    this.pending.length = 0;
    // A roll pressed just before its cooldown ends still comes out (input buffering).
    const p = w.player;
    const roll = this.rollBuffer.take(w.tick, canRoll(p) && p.dash === null && p.casting === null);
    if (roll) tryRoll(w, roll.target);
    const pendingCast = this.castBuffer.peek();
    const cast = this.castBuffer.take(w.tick, pendingCast !== null && canCast(p, pendingCast.slot));
    if (cast) beginCast(w, cast.slot, cast.target);
    const cmd = this.buffer.take(w.tick, canAct(p));
    if (cmd) this.applyCommand(cmd);

    updateAbilities(w, TICK_SEC);
    const rolling = updateRoll(w, TICK_SEC);
    const dashing = !rolling && updateDash(w, TICK_SEC);
    updateReload(w, TICK_SEC);
    if (!rolling && !dashing) {
      updatePlayerAttack(w, TICK_SEC);
      updatePlayerMovement(w.player, TICK_SEC, w.statics);
      // Rolling passes through units; walking doesn't.
      blockPlayerByUnits(w);
    }
    updateProjectiles(w, TICK_SEC);
    updateAreas(w, TICK_SEC);
    updateEnemies(w, TICK_SEC);
    updatePlayerHealth(w.player, TICK_SEC);
  }

  private applyCommand(cmd: GameCommand): void {
    const p = this.world.player;
    switch (cmd.type) {
      case 'move':
        clearAttackOrders(p);
        issueMove(p, cmd.target, this.world.statics);
        break;
      case 'moveDir':
        if (cmd.dir.x !== 0 || cmd.dir.y !== 0) clearAttackOrders(p);
        p.inputDir = cmd.dir;
        break;
      case 'stop':
        clearAttackOrders(p);
        stopUnit(p);
        break;
      case 'attack': {
        const target = findEnemy(this.world, cmd.targetId);
        if (target?.alive) {
          p.attack.moveDest = null;
          orderAttack(p, cmd.targetId);
        }
        break;
      }
      case 'attackMove':
        orderAttackMove(this.world, cmd.target);
        break;
      case 'buyUpgrade': {
        const before = p.gold;
        if (buyUpgrade(p, cmd.upgradeId) === 'ok') this.spentGold += before - p.gold;
        break;
      }
      case 'reload':
        startReload(this.world);
        break;
      case 'roll':
        tryRoll(this.world, cmd.target);
        break;
      case 'cast':
        beginCast(this.world, cmd.slot, cmd.target);
        break;
      default:
        assertNever(cmd);
    }
  }

  private render(alpha: number, dtSec: number, nowMs: number): void {
    this.timeSec += dtSec;
    const w = this.world;
    const player = w.player;

    this.syncEnemyViews(alpha, dtSec);
    this.playerView.sync(player, alpha, dtSec);
    this.abilityFx.sync(w.projectiles, w.areas, alpha, dtSec);
    this.consumeEvents();

    this.cameraCtl.update(dtSec, this.playerView.renderPos, this.cameraInput);
    this.lighting.follow(this.cameraCtl.focusRender);
    for (const f of this.flickers) f.update(this.timeSec);
    this.halo.update(this.lantern.level);
    this.clickMarkers.update(dtSec);
    this.numbers.update(dtSec, this.cameraCtl.camera, this.container.clientWidth, this.container.clientHeight);
    this.shotFx.update(dtSec);
    this.rangeRing.update(dtSec, this.playerView.renderPos, player.attackRange, this.settings.alwaysShowRange || this.showRangeHeld);
    this.cooldownRing.update(dtSec, this.playerView.renderPos, player.roll.cooldown, player.roll.cooldownTotal);
    this.reticle.update(dtSec, this.settings.targetIndicator ? this.reticleTarget() : null);
    this.pathDebug.update(player, this.playerView.renderPos, this.debugVisible);
    this.updateCursor();

    this.renderer.render(this.scene, this.cameraCtl.camera);

    this.fpsFrames++;
    if (nowMs - this.fpsWindowStart >= 500) {
      this.fps = (this.fpsFrames * 1000) / (nowMs - this.fpsWindowStart);
      this.fpsFrames = 0;
      this.fpsWindowStart = nowMs;
    }
    if (nowMs - this.lastPublishMs >= 1000 / CONFIG.ui.publishHz) {
      this.lastPublishMs = nowMs;
      this.publishUi(false);
    }
  }

  private syncEnemyViews(alpha: number, dtSec: number): void {
    const live = new Set<EntityId>();
    for (const e of this.world.enemies) {
      live.add(e.id);
      let view = this.enemyViews.get(e.id);
      if (!view) {
        view = new EnemyView(e);
        this.enemyViews.set(e.id, view);
        this.scene.add(view.root);
      }
      const hovered = this.settings.hoverHighlight && this.hoverId === e.id;
      view.sync(e, alpha, dtSec, hovered);
    }
    for (const [id, view] of this.enemyViews) {
      if (live.has(id)) continue;
      this.scene.remove(view.root);
      view.root.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
          if (!(o instanceof THREE.Sprite)) o.geometry.dispose();
          const mats: THREE.Material[] = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) m.dispose();
        }
      });
      this.enemyViews.delete(id);
    }
  }

  private consumeEvents(): void {
    for (const ev of this.world.events) {
      switch (ev.type) {
        case 'shot': {
          this.playerView.onShot();
          this.sfx.shotgunBlast();
          const muzzle = this.playerView.muzzleWorld(this.tmpA);
          // Tracers end at chest height on a hit and drop toward the ground on a miss.
          this.shotFx.fire(
            muzzle,
            ev.pellets.map((pl) => ({ x: pl.end.x * RENDER_SCALE, y: pl.hit ? 0.7 : 0.25, z: pl.end.y * RENDER_SCALE })),
          );
          break;
        }
        case 'damage': {
          const view = this.enemyViews.get(ev.targetId);
          view?.onHit();
          if (view && this.settings.showDamageNumbers) {
            const crit = ev.crit && this.settings.showCrits;
            const kind = ev.dot ? 'burn' : crit ? 'crit' : 'damage';
            this.numbers.spawn(kind, `${Math.round(ev.amount)}${crit ? '!' : ''}`, view.numberAnchor(this.tmpA));
          }
          break;
        }
        case 'playerHit':
          if (ev.amount <= 0) break;
          this.playerView.onHurt();
          if (this.settings.showDamageNumbers) this.numbers.spawn('playerHurt', `-${Math.round(ev.amount)}`, this.playerNumberAnchor());
          break;
        case 'greyRecovered':
          if (this.settings.showDamageNumbers && ev.amount >= 1) {
            this.numbers.spawn('heal', `+${Math.round(ev.amount)}`, this.playerNumberAnchor());
          }
          break;
        case 'goldGained':
          if (this.settings.showDamageNumbers) {
            this.numbers.spawn('gold', `+${ev.amount}g`, this.tmpA.set(ev.at.x * RENDER_SCALE, 0.6, ev.at.y * RENDER_SCALE));
          }
          break;
        case 'reloadStart':
          this.sfx.reloadStart(ev.duration);
          break;
        case 'reloadDone':
          this.sfx.reloadDone();
          break;
        case 'roll':
          this.sfx.roll();
          break;
        case 'playerDodged':
          if (this.settings.showDamageNumbers) this.numbers.spawn('dodge', 'Dodged', this.playerNumberAnchor());
          break;
        case 'cast':
          this.playerView.onCast(ev.slot);
          if (ev.slot === 'Q') this.sfx.slugFire();
          else if (ev.slot === 'W') this.sfx.throwCharge();
          else if (ev.slot === 'E') this.sfx.dash();
          else this.sfx.throwCharge();
          break;
        case 'slugBurst':
          this.abilityFx.burst(ev.at, false);
          this.abilityFx.flare(ev.at, ev.dir);
          this.sfx.explosion(false);
          break;
        case 'smokeBurst':
          this.abilityFx.smokePop(ev.at);
          this.sfx.smoke();
          break;
        case 'mineLanded':
          this.sfx.mineLanded();
          break;
        case 'mineBlast':
          this.abilityFx.burst(ev.at, true);
          this.sfx.explosion(true);
          break;
        case 'zombieSwing':
        case 'zombieWhiff':
        case 'playerDied':
          break;
        default:
          assertNever(ev);
      }
    }
    this.world.events.length = 0;
  }

  private playerNumberAnchor(): THREE.Vector3 {
    const r = this.playerView.root.position;
    return this.tmpB.set(r.x, 1.9, r.z);
  }

  /** The committed attack target, or else who auto-attack would pick next. */
  private reticleTarget(): { x: number; y: number; radiusWorld: number; locked: boolean } | null {
    const w = this.world;
    const p = w.player;
    const committed = findEnemy(w, p.attack.targetId);
    const candidate = committed?.alive
      ? committed
      : w.rules.autoAttack && isIdle(p)
        ? findAutoTarget(p.pos, p.attackRange, w.enemies)
        : null;
    if (!candidate) return null;
    const view = this.enemyViews.get(candidate.id);
    const pos: Vec2 = view ? view.renderPos : candidate.pos;
    return { x: pos.x, y: pos.y, radiusWorld: candidate.radius, locked: candidate === committed };
  }

  /** Closest living enemy whose upright capsule (approximated by a sphere) the ray passes through. */
  private pickUnit(ray: THREE.Ray): EntityId | null {
    let best: EntityId | null = null;
    let bestT = Infinity;
    const c = this.tmpA;
    for (const e of this.world.enemies) {
      if (!e.alive) continue;
      const view = this.enemyViews.get(e.id);
      const h = view ? view.pickHeight : 1.2;
      const pos = view ? view.renderPos : e.pos;
      c.set(pos.x * RENDER_SCALE, h * 0.5, pos.y * RENDER_SCALE);
      const r = Math.max(h * 0.5, e.radius * RENDER_SCALE * 1.3);
      if (ray.distanceSqToPoint(c) > r * r) continue;
      const t = ray.origin.distanceTo(c);
      if (t < bestT) {
        bestT = t;
        best = e.id;
      }
    }
    return best;
  }

  private updateCursor(): void {
    const kind: CursorKind = this.hoverId !== null ? 'attack' : 'default';
    const px = CURSOR_PX[this.settings.cursorSize];
    const key = `${kind}:${px}`;
    if (key === this.cursorKey) return;
    this.cursorKey = key;
    this.renderer.domElement.style.cursor = cursorCss(kind, px);
  }

  private publishUi(force: boolean): void {
    const p = this.world.player;
    const buffered = this.buffer.peek();
    const state = useGameStore.getState();
    const unitCount = this.world.enemies.filter((e) => e.alive).length;
    if (
      force ||
      state.cameraLocked !== this.cameraCtl.locked ||
      state.debugVisible !== this.debugVisible ||
      state.hp !== p.hp ||
      state.grey.hp !== p.grey.hp ||
      state.grey.timer !== p.grey.timer ||
      state.maxHp !== p.maxHp ||
      state.gold !== p.gold ||
      state.upgrades !== this.publishedUpgradesKey ||
      state.unitCount !== unitCount
    ) {
      this.publishedUpgradesKey = JSON.stringify(p.upgrades);
      useGameStore.setState({
        cameraLocked: this.cameraCtl.locked,
        debugVisible: this.debugVisible,
        hp: p.hp,
        maxHp: p.maxHp,
        grey: {
          hp: p.grey.hp,
          timer: p.grey.timer,
          windowSec: CONFIG.greyHealth.windowSec,
          kills: p.grey.kills,
          killsNeeded: CONFIG.greyHealth.killsToRecover,
          draining: p.grey.draining,
        },
        gold: p.gold,
        upgrades: this.publishedUpgradesKey,
        stats: currentStats(p),
        unitCount,
      });
    }
    const abilities = [
      ...ABILITY_SLOTS.map((slot) => {
        const def = SHOTGUNNER_KIT[slot];
        const cd = p.cooldowns[slot];
        return { slot, name: def.name, remaining: cd.remaining, total: cd.total, description: def.describe(p.attackDamage) };
      }),
      {
        slot: 'Roll',
        name: 'Roll',
        remaining: p.roll.cooldown,
        total: p.roll.cooldownTotal,
        description: `Roll ${CONFIG.roll.distance} toward the cursor, invulnerable while rolling.`,
      },
    ];
    const abilitiesKey = abilities.map((a) => `${a.remaining.toFixed(1)}|${a.description}`).join(',');
    if (force || abilitiesKey !== this.publishedAbilitiesKey) {
      this.publishedAbilitiesKey = abilitiesKey;
      useGameStore.setState({ abilities });
    }
    const wp = p.weapon;
    const reloadFrac = wp.reloading === null ? null : 1 - wp.reloading / p.reloadTime;
    if (force || state.weapon.shells !== wp.shells || state.weapon.reloadFrac !== reloadFrac) {
      useGameStore.setState({ weapon: { shells: wp.shells, maxShells: wp.maxShells, reloadFrac } });
    }
    if (this.debugVisible || force) {
      useGameStore.setState({
        debug: {
          fps: Math.round(this.fps),
          tick: this.world.tick,
          playerX: Math.round(p.pos.x),
          playerY: Math.round(p.pos.y),
          waypointsLeft: p.path.length - p.pathIndex,
          drawCalls: this.renderer.info.render.calls,
          bufferedCommand: buffered ? buffered.type : '-',
          attack: p.attack.windup !== null ? 'windup' : p.attack.targetId !== null ? `target ${p.attack.targetId}` : '-',
        },
      });
    }
  }

  private resize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h);
    this.cameraCtl.resize(w / h);
  }
}
