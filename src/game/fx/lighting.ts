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
}
