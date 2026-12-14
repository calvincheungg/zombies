import * as THREE from 'three';
import type { CameraInput } from '../camera/CameraController';
import type { AbilitySlot, EntityId, GameCommand, UiCommand } from '../commands';
import { CONFIG, RENDER_SCALE } from '../config';
import { distance, vec2, ZERO, type Vec2 } from '../math/vec2';

export interface InputSink {
  command(cmd: GameCommand): void;
  ui(cmd: UiCommand): void;
  /** Visual feedback for a fresh click on the ground (not for held re-paths). */
  moveMarker(target: Vec2, kind: 'move' | 'attack'): void;
  /** The enemy under a ray from the cursor, if any. */
  pickUnit(ray: THREE.Ray): EntityId | null;
}

export interface FrameInput {
  readonly camera: CameraInput;
  /** Enemy under the cursor this frame. */
  readonly hoverId: EntityId | null;
  /** C held: show attack range. */
  readonly showRange: boolean;
}

/**
 * Turns raw mouse and keyboard events into typed commands. Ground picking
 * raycasts against the y=0 plane; unit picking asks the sink.
 *
 * Bindings:
 *   Right-click / hold     move, or attack the unit under the cursor
 *   Left-click / A         attack-move: attack the enemy nearest the click,
 *                          or walk there fighting anything that comes into range
 *   WASD (option)          direct movement; S then no longer means stop
 *   S (click mode) / H     stop
 *   C (hold)               show attack range
 *   T                      reload (R is kept free for abilities)
 *   Y                      toggle camera lock
 *   Space                  roll toward the cursor
 *   Z (hold)               centre camera on player
 *   Arrows / screen edge   pan camera (when unlocked)
 *   1 / 2 / 3              practice: dummy at cursor / zombie at cursor / zombie burst
 *   `                      debug overlay
 */
export class InputManager {
  private mouseX = 0;
  private mouseY = 0;
  private mouseInside = false;
  private rightHeld = false;
  private lastRepathMs = 0;
  private lastHoldTarget: Vec2 | null = null;
  private lastHoldAttackId: EntityId | null = null;
  private wasd = false;
  private lastDir: Vec2 = ZERO;
  private hoverId: EntityId | null = null;
  private readonly keys = new Set<string>();

  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly hit = new THREE.Vector3();
  private readonly cleanups: Array<() => void> = [];

  constructor(
    private readonly dom: HTMLElement,
    private readonly camera: THREE.Camera,
    private readonly sink: InputSink,
  ) {
    this.listen(dom, 'contextmenu', (e) => e.preventDefault());
    this.listen(dom, 'pointerdown', (e) => this.onPointerDown(e));
    this.listen(dom, 'pointermove', (e) => this.trackPointer(e));
    this.listen(dom, 'pointerenter', (e) => this.trackPointer(e));
    this.listen(dom, 'pointerleave', () => {
      this.mouseInside = false;
    });
    this.listen(dom, 'wheel', (e) => this.onWheel(e), { passive: false });
    this.listen(window, 'pointerup', (e) => {
      if (e.button === 2) {
        this.rightHeld = false;
        this.lastHoldAttackId = null;
      }
    });
    this.listen(window, 'keydown', (e) => this.onKeyDown(e));
    this.listen(window, 'keyup', (e) => this.keys.delete(e.code));
    this.listen(window, 'blur', () => {
      this.keys.clear();
      this.rightHeld = false;
      this.mouseInside = false;
    });
  }

  setWasd(enabled: boolean): void {
    this.wasd = enabled;
  }

  /** Call once per frame before simulation ticks. */
  update(nowMs: number): FrameInput {
    this.hoverId = this.mouseInside ? this.pickUnitAt(this.mouseX, this.mouseY) : null;

    if (this.rightHeld && nowMs - this.lastRepathMs >= CONFIG.input.holdRepathIntervalMs) {
      this.lastRepathMs = nowMs;
      if (this.hoverId !== null) {
        if (this.hoverId !== this.lastHoldAttackId) {
          this.lastHoldAttackId = this.hoverId;
          this.lastHoldTarget = null;
          this.sink.command({ type: 'attack', targetId: this.hoverId });
        }
      } else {
        const target = this.pickGround(this.mouseX, this.mouseY);
        // The ground point under a still cursor changes as a locked camera follows the player.
        if (target && (!this.lastHoldTarget || distance(target, this.lastHoldTarget) >= CONFIG.input.minRepathDistance)) {
          this.lastHoldTarget = target;
          this.lastHoldAttackId = null;
          this.sink.command({ type: 'move', target });
        }
      }
    }

    // WASD only sends on change, so a held key costs nothing per frame.
    const dir = this.wasd ? this.wasdDirection() : ZERO;
    if (dir.x !== this.lastDir.x || dir.y !== this.lastDir.y) {
      this.lastDir = dir;
      this.sink.command({ type: 'moveDir', dir });
    }

    return {
      camera: { pan: this.panDirection(), centerHeld: this.keys.has('KeyZ') },
      hoverId: this.hoverId,
      showRange: this.keys.has('KeyC'),
    };
  }

  dispose(): void {
    for (const c of this.cleanups) c();
    this.cleanups.length = 0;
  }

  /** Mouse position (relative to the canvas) → world point on the ground plane. */
  pickGround(localX: number, localY: number): Vec2 | null {
    if (!this.setRay(localX, localY)) return null;
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, this.hit)) return null;
    return vec2(this.hit.x / RENDER_SCALE, this.hit.z / RENDER_SCALE);
  }

  /** Ground point under the cursor, for practice spawns. */
  cursorGround(): Vec2 | null {
    return this.mouseInside ? this.pickGround(this.mouseX, this.mouseY) : null;
  }

  private pickUnitAt(localX: number, localY: number): EntityId | null {
    if (!this.setRay(localX, localY)) return null;
    return this.sink.pickUnit(this.raycaster.ray);
  }

  private setRay(localX: number, localY: number): boolean {
    const rect = this.dom.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    this.ndc.set((localX / rect.width) * 2 - 1, -(localY / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    return true;
  }

  private onPointerDown(e: PointerEvent): void {
    this.trackPointer(e);
    if (e.button === 0) {
      this.attackMoveAtCursor();
      return;
    }
    if (e.button !== 2) return;
    e.preventDefault();
    this.rightHeld = true;
    this.lastRepathMs = performance.now();
    const unit = this.pickUnitAt(this.mouseX, this.mouseY);
    if (unit !== null) {
      this.lastHoldAttackId = unit;
      this.lastHoldTarget = null;
      this.sink.command({ type: 'attack', targetId: unit });
      return;
    }
    const target = this.pickGround(this.mouseX, this.mouseY);
    if (!target) return;
    this.lastHoldTarget = target;
    this.lastHoldAttackId = null;
    this.sink.command({ type: 'move', target });
    this.sink.moveMarker(target, 'move');
  }

  /** Left-click (or A): attack the unit under the cursor, or attack-move to the ground point. */
  private attackMoveAtCursor(): void {
    const unit = this.pickUnitAt(this.mouseX, this.mouseY);
    if (unit !== null) {
      this.sink.command({ type: 'attack', targetId: unit });
      return;
    }
    const target = this.pickGround(this.mouseX, this.mouseY);
    if (!target) return;
    this.sink.command({ type: 'attackMove', target });
    this.sink.moveMarker(target, 'attack');
  }

  private trackPointer(e: PointerEvent): void {
    const rect = this.dom.getBoundingClientRect();
    this.mouseX = e.clientX - rect.left;
    this.mouseY = e.clientY - rect.top;
    this.mouseInside = true;
  }

  /** No zoom by design; just keep the wheel from scrolling the page. */
  private onWheel(e: WheelEvent): void {
    e.preventDefault();
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    this.keys.add(e.code);
    if (e.repeat) return;
    const slot = abilityForKey(e.code, this.wasd);
    if (slot) {
      this.sink.command({ type: 'cast', slot, target: this.cursorGround() });
      return;
    }
    switch (e.code) {
      case 'KeyS':
        if (!this.wasd) this.sink.command({ type: 'stop' });
        break;
      case 'KeyA':
        // League's A-click: attack-move to the cursor. In WASD mode A moves instead.
        if (!this.wasd && this.mouseInside) this.attackMoveAtCursor();
        break;
      case 'KeyH':
        this.sink.command({ type: 'stop' });
        break;
      case 'Space':
        this.sink.command({ type: 'roll', target: this.cursorGround() });
        break;
      case 'KeyT':
        this.sink.command({ type: 'reload' });
        break;
      case 'KeyY':
        this.sink.ui({ type: 'toggleCameraLock' });
        break;
      case 'Backquote':
        this.sink.ui({ type: 'toggleDebug' });
        break;
      case 'Digit1':
        this.sink.ui({ type: 'practice', action: { kind: 'spawn', archetype: 'dummy', at: this.cursorGround() } });
        break;
      case 'Digit2':
        this.sink.ui({ type: 'practice', action: { kind: 'spawn', archetype: 'zombie', at: this.cursorGround() } });
        break;
      case 'Digit3':
        this.sink.ui({ type: 'practice', action: { kind: 'spawnBurst' } });
        break;
    }
  }

  /** Camera looks north, so W is world −y. */
  private wasdDirection(): Vec2 {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW')) y -= 1;
    if (this.keys.has('KeyS')) y += 1;
    if (this.keys.has('KeyA')) x -= 1;
    if (this.keys.has('KeyD')) x += 1;
    return x === 0 && y === 0 ? ZERO : vec2(x, y);
  }

  private panDirection(): Vec2 {
    let x = 0;
    let y = 0;
    if (this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('ArrowDown')) y += 1;
    if (this.mouseInside && document.hasFocus()) {
      const rect = this.dom.getBoundingClientRect();
      const m = CONFIG.input.edgePanMarginPx;
      if (this.mouseX <= m) x = -1;
      else if (this.mouseX >= rect.width - m) x = 1;
      if (this.mouseY <= m) y = -1;
      else if (this.mouseY >= rect.height - m) y = 1;
    }
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return vec2(x, y);
  }

  private listen<K extends keyof WindowEventMap>(
    target: Window | HTMLElement,
    type: K,
    handler: (e: WindowEventMap[K]) => void,
    options?: AddEventListenerOptions,
  ): void {
    const h = handler as EventListener;
    target.addEventListener(type, h, options);
    this.cleanups.push(() => target.removeEventListener(type, h, options));
  }
}

/**
 * Ability keys. Click mode uses Q W E R. In WASD mode W is taken by movement,
 * so the W ability moves to F (Q, E and R stay put).
 */
export const ABILITY_KEYS: Readonly<Record<'click' | 'wasd', Readonly<Record<AbilitySlot, string>>>> = {
  click: { Q: 'KeyQ', W: 'KeyW', E: 'KeyE', R: 'KeyR' },
  wasd: { Q: 'KeyQ', W: 'KeyF', E: 'KeyE', R: 'KeyR' },
};

export function abilityForKey(code: string, wasd: boolean): AbilitySlot | null {
  const keys = ABILITY_KEYS[wasd ? 'wasd' : 'click'];
  for (const slot of ['Q', 'W', 'E', 'R'] as const) if (keys[slot] === code) return slot;
  return null;
}

/** Display label for an ability's key ("KeyF" → "F"). */
export const abilityKeyLabel = (slot: AbilitySlot, wasd: boolean): string =>
  ABILITY_KEYS[wasd ? 'wasd' : 'click'][slot].replace('Key', '');
