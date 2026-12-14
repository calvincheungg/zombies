import type * as THREE from 'three';
import type { PropKind } from '../map/types';
import type { EnemyArchetype } from '../commands';
import {
  buildBrazier,
  buildDeadTree,
  buildDummy,
  buildMausoleum,
  buildPlayer,
  buildStatue,
  buildTombstone,
  buildZombie,
} from './procedural';

/**
 * Every model the game uses is referenced through here. Today they are all
 * procedural. When authored assets arrive, add a `{ kind: 'gltf', url, ... }`
 * entry type and a loader, and game code stays the same.
 */
export type ModelKey = 'player' | PropKind | EnemyArchetype;

export interface ProceduralModel {
  readonly kind: 'procedural';
  readonly build: (variant: number) => THREE.Object3D;
}

export type ModelEntry = ProceduralModel;

export const MODELS: Readonly<Record<ModelKey, ModelEntry>> = {
  player: { kind: 'procedural', build: () => buildPlayer() },
  tombstone: { kind: 'procedural', build: buildTombstone },
  tree: { kind: 'procedural', build: buildDeadTree },
  mausoleum: { kind: 'procedural', build: buildMausoleum },
  statue: { kind: 'procedural', build: buildStatue },
  brazier: { kind: 'procedural', build: () => buildBrazier() },
  zombie: { kind: 'procedural', build: buildZombie },
  dummy: { kind: 'procedural', build: () => buildDummy() },
};

/** Named attachment points that models expose. Code looks these up instead of hardcoding offsets. */
export const ANCHORS = {
  lantern: 'lanternAnchor',
  muzzle: 'muzzleAnchor',
  flame: 'flameAnchor',
  body: 'body',
  armL: 'armL',
  armR: 'armR',
  gun: 'gun',
  gunArm: 'gunArm',
  throwArm: 'throwArm',
} as const;

export function createModel(key: ModelKey, variant = 0): THREE.Object3D {
  return MODELS[key].build(variant);
}
