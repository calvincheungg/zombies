import * as THREE from 'three';
import { CONFIG, RENDER_SCALE } from '../config';
import { PALETTE } from '../art/palette';
import { Rng } from '../rng';

export interface SceneLighting {
  readonly moon: THREE.DirectionalLight;
  /** Moves the moon's shadow frustum to follow the camera focus (render units). */
  follow(focus: THREE.Vector3): void;
}

/** Cool, dark ambient light plus faint blue moonlight with soft shadows, and fog. */
export function createSceneLighting(scene: THREE.Scene): SceneLighting {
  const L = CONFIG.lighting;
  scene.background = new THREE.Color(PALETTE.fog);
  scene.fog = new THREE.FogExp2(PALETTE.fog, L.fogDensity);

  scene.add(new THREE.HemisphereLight(L.hemiSky, L.hemiGround, L.hemiIntensity));

  const moon = new THREE.DirectionalLight(PALETTE.moonBlue, L.moonIntensity);
  moon.castShadow = true;
  moon.shadow.mapSize.set(L.moonShadowMapSize, L.moonShadowMapSize);
  const e = L.moonShadowExtent;
  moon.shadow.camera.left = -e;
  moon.shadow.camera.right = e;
  moon.shadow.camera.top = e;
  moon.shadow.camera.bottom = -e;
  moon.shadow.camera.near = 1;
  moon.shadow.camera.far = 60;
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.02;
  moon.shadow.radius = 3;
  scene.add(moon, moon.target);

  // Moon high in the north-west, so shadows fall toward the camera.
  const offset = new THREE.Vector3(-10, 22, -14);
  return {
    moon,
    follow(focus) {
      moon.position.copy(focus).add(offset);
      moon.target.position.copy(focus);
    },
  };
}

/**
 * A warm additive glow disk on the ground (a child of `parent`). It reads as
 * lantern light pooling at the player's feet and keeps them visible in a horde.
 * `flicker` scales its opacity each frame.
 */
export class GroundHalo {
  readonly mesh: THREE.Mesh;
  private readonly material: THREE.MeshBasicMaterial;

  constructor(parent: THREE.Object3D, color: number, radiusWorld: number, private readonly opacity: number) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    this.material = new THREE.MeshBasicMaterial({
      map: tex,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = 0.02;
    this.mesh.scale.setScalar(radiusWorld * RENDER_SCALE);
    this.mesh.renderOrder = -1;
    parent.add(this.mesh);
  }

  update(flicker: number): void {
    this.material.opacity = this.opacity * flicker;
  }
}

/** A warm point light whose intensity flickers like a flame. */
export class FlickerLight {
  readonly light: THREE.PointLight;
  private readonly phases: readonly number[];

  constructor(
    color: number,
    private readonly baseIntensity: number,
    radiusWorld: number,
    decay: number,
    private readonly amount: number,
    seed: number,
  ) {
    this.light = new THREE.PointLight(color, baseIntensity, radiusWorld * RENDER_SCALE, decay);
    const rng = new Rng(seed);
    this.phases = [rng.range(0, 6.28), rng.range(0, 6.28), rng.range(0, 6.28)];
  }

  update(timeSec: number): void {
    const [a, b, c] = this.phases as [number, number, number];
    const n =
      0.5 * Math.sin(timeSec * 7.1 + a) +
      0.3 * Math.sin(timeSec * 13.7 + b) +
      0.2 * Math.sin(timeSec * 23.3 + c);
    this.light.intensity = this.baseIntensity * (1 + this.amount * n);
  }

  /** Current intensity relative to the base, around 1. */
  get level(): number {
    return this.light.intensity / this.baseIntensity;
  }
}
