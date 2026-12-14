import * as THREE from 'three';
import { Rng } from '../rng';
import type { Bounds } from '../map/types';
import { PALETTE } from './palette';

/**
 * Procedural stylized low-poly models, built in render units with forward = local +z.
 * They stand in until authored models exist. Reach them through art/manifest.ts only,
 * so they can be swapped for loaded assets without touching game code.
 */

interface MatOpts {
  emissive?: number;
  emissiveIntensity?: number;
  roughness?: number;
  metalness?: number;
}

function mat(color: number, opts: MatOpts = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.9,
    metalness: opts.metalness ?? 0,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
  });
}

function mesh(
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  shadows = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadows;
  m.receiveShadow = shadows;
  return m;
}

// ---------------------------------------------------------------- Player

/** The vigil-keeper: long crimson coat, wide-brimmed hat, lantern in the right hand, shotgun in the left. */
export function buildPlayer(): THREE.Group {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = 'body';
  root.add(body);

  const leather = mat(PALETTE.leather);
  const coat = mat(PALETTE.crimsonDark, { roughness: 0.8 });
  const trim = mat(PALETTE.crimson);
  const iron = mat(PALETTE.iron, { roughness: 0.5, metalness: 0.6 });
  const skin = mat(PALETTE.bone);

  // Boots
  body.add(mesh(new THREE.BoxGeometry(0.12, 0.22, 0.17), leather, -0.09, 0.11, 0.01));
  body.add(mesh(new THREE.BoxGeometry(0.12, 0.22, 0.17), leather, 0.09, 0.11, 0.01));
  // Flared coat and torso
  body.add(mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.72, 7), coat, 0, 0.56, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.23, 0.2, 0.28, 7), leather, 0, 1.04, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.1, 7), trim, 0, 1.2, 0));
  // Head and hat
  body.add(mesh(new THREE.IcosahedronGeometry(0.14, 0), skin, 0, 1.33, 0.01));
  body.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 9), iron, 0, 1.43, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.22, 7), iron, 0, 1.55, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.04, 7), trim, 0, 1.47, 0));

  // Right arm reaching forward with the lantern
  const rArm = mesh(new THREE.BoxGeometry(0.09, 0.09, 0.36), coat, 0.27, 0.96, 0.12);
  rArm.rotation.x = 0.5;
  body.add(rArm);
  const lantern = new THREE.Group();
  lantern.position.set(0.3, 0.68, 0.32);
  lantern.add(mesh(new THREE.BoxGeometry(0.12, 0.02, 0.12), iron, 0, -0.08, 0));
  lantern.add(
    mesh(
      new THREE.BoxGeometry(0.09, 0.13, 0.09),
      mat(PALETTE.flameCore, { emissive: PALETTE.flame, emissiveIntensity: 2.6 }),
      0,
      0,
      0,
      false,
    ),
  );
  const cap = mesh(new THREE.ConeGeometry(0.09, 0.08, 4), iron, 0, 0.11, 0);
  cap.rotation.y = Math.PI / 4;
  lantern.add(cap);
  lantern.add(mesh(new THREE.TorusGeometry(0.04, 0.008, 4, 8), iron, 0, 0.17, 0));
  const anchor = new THREE.Object3D();
  anchor.name = 'lanternAnchor';
  lantern.add(anchor);
  body.add(lantern);

  // Left arm with a sawn-off shotgun
  const lArm = mesh(new THREE.BoxGeometry(0.09, 0.09, 0.32), coat, -0.27, 0.98, 0.1);
  lArm.rotation.x = 0.3;
  body.add(lArm);
  const barrel = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), iron, -0.25, 0.9, 0.4);
  barrel.rotation.x = Math.PI / 2;
  body.add(barrel);
  body.add(mesh(new THREE.BoxGeometry(0.07, 0.1, 0.2), mat(PALETTE.wood), -0.25, 0.87, 0.08));
  const muzzle = new THREE.Object3D();
  muzzle.name = 'muzzleAnchor';
  muzzle.position.set(-0.25, 0.9, 0.66);
  body.add(muzzle);

  return root;
}

// ---------------------------------------------------------------- Graveyard props

export function buildTombstone(variant: number): THREE.Group {
  const g = new THREE.Group();
  const rng = new Rng(variant * 7919 + 13);
  const stone = mat(rng.pick([PALETTE.stone, PALETTE.stoneDark, PALETTE.stoneLight]));
  const moss = mat(PALETTE.moss);

  switch (variant % 4) {
    case 0: {
      // Rounded slab
      g.add(mesh(new THREE.BoxGeometry(0.4, 0.44, 0.1), stone, 0, 0.22, 0));
      // Disc whose lower half is hidden in the slab, giving a rounded top.
      const top = new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10);
      top.rotateX(Math.PI / 2);
      g.add(mesh(top, stone, 0, 0.44, 0));
      g.add(mesh(new THREE.BoxGeometry(0.46, 0.06, 0.2), moss, 0, 0.03, 0));
      break;
    }
    case 1: {
      // Cross
      g.add(mesh(new THREE.BoxGeometry(0.28, 0.1, 0.2), stone, 0, 0.05, 0));
      g.add(mesh(new THREE.BoxGeometry(0.09, 0.62, 0.08), stone, 0, 0.4, 0));
      g.add(mesh(new THREE.BoxGeometry(0.32, 0.08, 0.08), stone, 0, 0.52, 0));
      break;
    }
    case 2: {
      // Obelisk
      g.add(mesh(new THREE.BoxGeometry(0.26, 0.12, 0.26), stone, 0, 0.06, 0));
      const shaft = mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.62, 4), stone, 0, 0.43, 0);
      shaft.rotation.y = Math.PI / 4;
      g.add(shaft);
      const tip = mesh(new THREE.ConeGeometry(0.06, 0.1, 4), stone, 0, 0.79, 0);
      tip.rotation.y = Math.PI / 4;
      g.add(tip);
      break;
    }
    default: {
      // Cracked, leaning slab
      const slab = mesh(new THREE.BoxGeometry(0.38, 0.34, 0.1), stone, 0, 0.16, 0);
      slab.rotation.x = -0.35;
      slab.rotation.z = 0.12;
      g.add(slab);
      g.add(mesh(new THREE.DodecahedronGeometry(0.07, 0), stone, 0.16, 0.04, 0.18));
      g.add(mesh(new THREE.BoxGeometry(0.44, 0.05, 0.22), moss, 0, 0.025, 0.02));
    }
  }
  return g;
}

export function buildDeadTree(variant: number): THREE.Group {
  const g = new THREE.Group();
  const rng = new Rng(variant * 104729 + 7);
  const wood = mat(PALETTE.deadWood);
  const height = rng.range(1.7, 2.3);

  const trunk = mesh(new THREE.CylinderGeometry(0.07, 0.17, height, 5), wood, 0, height / 2, 0);
  trunk.rotation.z = rng.range(-0.08, 0.08);
  g.add(trunk);
  // Root flare
  for (let i = 0; i < 3; i++) {
    const root = mesh(new THREE.ConeGeometry(0.06, 0.4, 4), wood, 0, 0.08, 0);
    const a = (i / 3) * Math.PI * 2 + rng.range(0, 1);
    root.position.set(Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15);
    root.rotation.set(Math.sin(a) * 1.3, 0, -Math.cos(a) * 1.3);
    g.add(root);
  }
  // Gnarled branches
  const branches = rng.int(4, 6);
  for (let i = 0; i < branches; i++) {
    const pivot = new THREE.Group();
    pivot.position.y = height * rng.range(0.55, 0.95);
    pivot.rotation.y = (i / branches) * Math.PI * 2 + rng.range(-0.4, 0.4);
    pivot.rotation.z = rng.range(0.6, 1.1);
    const len = rng.range(0.5, 0.9);
    pivot.add(mesh(new THREE.CylinderGeometry(0.015, 0.045, len, 4), wood, 0, len / 2, 0));
    const twig = new THREE.Group();
    twig.position.y = len * 0.7;
    twig.rotation.z = rng.range(-0.9, -0.5);
    twig.add(mesh(new THREE.CylinderGeometry(0.008, 0.02, len * 0.5, 3), wood, 0, len * 0.25, 0));
    pivot.add(twig);
    g.add(pivot);
  }
  return g;
}

/** Footprint 3.0 × 2.2 render units (300 × 220 world), door facing +z. */
export function buildMausoleum(variant: number): THREE.Group {
  const g = new THREE.Group();
  const dark = mat(PALETTE.stoneDark);
  const stone = mat(PALETTE.stone);
  const light = mat(PALETTE.stoneLight);

  g.add(mesh(new THREE.BoxGeometry(3.0, 0.2, 2.2), stone, 0, 0.1, 0));
  g.add(mesh(new THREE.BoxGeometry(2.5, 1.7, 1.6), dark, 0, 1.05, -0.15));
  // Gable roof as an extruded triangle
  const shape = new THREE.Shape();
  shape.moveTo(-1.45, 0);
  shape.lineTo(1.45, 0);
  shape.lineTo(0, 0.75);
  shape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 2.0, bevelEnabled: false });
  roofGeo.translate(0, 0, -1.0);
  g.add(mesh(roofGeo, stone, 0, 1.9, -0.05));
  g.add(mesh(new THREE.BoxGeometry(2.95, 0.08, 2.05), light, 0, 1.9, -0.05));
  // Columns
  for (const x of [-1.15, -0.55, 0.55, 1.15]) {
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.7, 6), light, x, 1.05, 0.88));
  }
  // Door and step
  g.add(mesh(new THREE.BoxGeometry(0.62, 1.1, 0.05), mat(PALETTE.void), 0, 0.75, 0.66));
  g.add(mesh(new THREE.BoxGeometry(1.0, 0.1, 0.3), stone, 0, 0.25, 1.0));
  // Cross on the gable
  const crossMat = variant % 2 === 0 ? light : mat(PALETTE.iron, { metalness: 0.5, roughness: 0.6 });
  g.add(mesh(new THREE.BoxGeometry(0.07, 0.42, 0.07), crossMat, 0, 2.86, 0.9));
  g.add(mesh(new THREE.BoxGeometry(0.26, 0.07, 0.07), crossMat, 0, 2.94, 0.9));
  return g;
}

export function buildStatue(variant: number): THREE.Group {
  const g = new THREE.Group();
  const stone = mat(PALETTE.stoneLight);
  const moss = mat(PALETTE.moss);
  g.add(mesh(new THREE.BoxGeometry(0.62, 0.42, 0.62), mat(PALETTE.stoneDark), 0, 0.21, 0));
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.06, 0.7), moss, 0, 0.44, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.25, 0.9, 6), stone, 0, 0.92, 0));
  // Variant 2 is beheaded.
  if (variant % 3 !== 2) g.add(mesh(new THREE.IcosahedronGeometry(0.11, 0), stone, 0, 1.47, 0.02));
  // Wings (variant 0 has lost one)
  for (const side of [-1, 1]) {
    if (variant % 3 === 0 && side === 1) continue;
    const wing = mesh(new THREE.BoxGeometry(0.05, 0.6, 0.32), stone, side * 0.16, 1.15, -0.14);
    wing.rotation.z = side * -0.45;
    wing.rotation.y = side * 0.35;
    g.add(wing);
  }
  // A raised arm, broken off at the elbow
  const arm = mesh(new THREE.BoxGeometry(0.07, 0.28, 0.07), stone, 0.15, 1.26, 0.08);
  arm.rotation.z = -0.6;
  g.add(arm);
  return g;
}

export function buildBrazier(): THREE.Group {
  const g = new THREE.Group();
  const iron = mat(PALETTE.iron, { metalness: 0.6, roughness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.8, 4), iron, Math.cos(a) * 0.12, 0.38, Math.sin(a) * 0.12);
    leg.rotation.set(Math.sin(a) * -0.25, 0, Math.cos(a) * 0.25);
    g.add(leg);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.28, 0.13, 0.18, 8), iron, 0, 0.82, 0));
  g.add(
    mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 8), mat(PALETTE.ember, { emissive: PALETTE.ember, emissiveIntensity: 0.7 }), 0, 0.9, 0, false),
  );
  const flame = mesh(
    new THREE.ConeGeometry(0.16, 0.42, 5),
    mat(PALETTE.flame, { emissive: PALETTE.ember, emissiveIntensity: 1.6 }),
    0,
    1.1,
    0,
    false,
  );
  flame.name = 'flame';
  g.add(flame);
  const anchor = new THREE.Object3D();
  anchor.name = 'flameAnchor';
  anchor.position.y = 1.7;
  g.add(anchor);
  return g;
}

// ---------------------------------------------------------------- Environment

/** Wrought-iron fence with spear-tipped posts around the map border. `bounds` in render units. */
export function buildFence(bounds: Bounds): THREE.Group {
  const g = new THREE.Group();
  const iron = mat(PALETTE.iron, { metalness: 0.6, roughness: 0.55 });
  const spacing = 0.28;
  const postGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.0, 4);
  const tipGeo = new THREE.ConeGeometry(0.04, 0.12, 4);

  const points: { x: number; z: number }[] = [];
  const w = bounds.maxX - bounds.minX;
  const h = bounds.maxY - bounds.minY;
  for (let d = 0; d < w; d += spacing) {
    points.push({ x: bounds.minX + d, z: bounds.minY }, { x: bounds.minX + d, z: bounds.maxY });
  }
  for (let d = 0; d < h; d += spacing) {
    points.push({ x: bounds.minX, z: bounds.minY + d }, { x: bounds.maxX, z: bounds.minY + d });
  }

  const posts = new THREE.InstancedMesh(postGeo, iron, points.length);
  const tips = new THREE.InstancedMesh(tipGeo, iron, points.length);
  const m = new THREE.Matrix4();
  points.forEach((p, i) => {
    m.makeTranslation(p.x, 0.5, p.z);
    posts.setMatrixAt(i, m);
    m.makeTranslation(p.x, 1.05, p.z);
    tips.setMatrixAt(i, m);
  });
  posts.castShadow = true;
  g.add(posts, tips);

  const railGeoX = new THREE.BoxGeometry(w, 0.03, 0.03);
  const railGeoZ = new THREE.BoxGeometry(0.03, 0.03, h);
  for (const y of [0.25, 0.85]) {
    g.add(mesh(railGeoX, iron, (bounds.minX + bounds.maxX) / 2, y, bounds.minY, false));
    g.add(mesh(railGeoX, iron, (bounds.minX + bounds.maxX) / 2, y, bounds.maxY, false));
    g.add(mesh(railGeoZ, iron, bounds.minX, y, (bounds.minY + bounds.maxY) / 2, false));
    g.add(mesh(railGeoZ, iron, bounds.maxX, y, (bounds.minY + bounds.maxY) / 2, false));
  }
  // Stone corner pillars
  const pillar = mat(PALETTE.stoneDark);
  for (const x of [bounds.minX, bounds.maxX]) {
    for (const z of [bounds.minY, bounds.maxY]) {
      g.add(mesh(new THREE.BoxGeometry(0.4, 1.4, 0.4), pillar, x, 0.7, z));
      g.add(mesh(new THREE.ConeGeometry(0.3, 0.3, 4), pillar, x, 1.55, z));
    }
  }
  return g;
}

/** Ground with low-frequency colour variation, plus instanced grass and pebbles. `half` in render units. */
export function buildGround(half: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const rng = new Rng(seed);
  const size = half * 2 + 30;
  const geo = new THREE.PlaneGeometry(size, size, 110, 110);
  geo.rotateX(-Math.PI / 2);

  const base = new THREE.Color(PALETTE.ground);
  const dirt = new THREE.Color(PALETTE.groundDirt);
  const grass = new THREE.Color(PALETTE.grass);
  const outside = new THREE.Color(PALETTE.void);
  const phases = Array.from({ length: 6 }, () => rng.range(0, Math.PI * 2));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 0.23 + (phases[0] as number)) * Math.cos(z * 0.19 + (phases[1] as number));
    const n2 = Math.sin(x * 0.61 + z * 0.37 + (phases[2] as number)) * 0.5;
    const n3 = Math.sin(x * 1.7 + (phases[3] as number)) * Math.sin(z * 1.9 + (phases[4] as number)) * 0.25;
    const n = n1 + n2 + n3;
    c.copy(base).lerp(n > 0 ? grass : dirt, Math.min(1, Math.abs(n) * 0.6));
    if (Math.abs(x) > half || Math.abs(z) > half) c.lerp(outside, 0.7);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  ground.receiveShadow = true;
  ground.name = 'ground';
  g.add(ground);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const tuftCount = 2200;
  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 0.22, 3), mat(PALETTE.moss), tuftCount);
  for (let i = 0; i < tuftCount; i++) {
    p.set(rng.range(-half, half), 0.08, rng.range(-half, half));
    q.setFromAxisAngle(up, rng.range(0, Math.PI * 2));
    const k = rng.range(0.6, 1.4);
    s.set(k, k * rng.range(0.7, 1.5), k);
    m.compose(p, q, s);
    tufts.setMatrixAt(i, m);
  }
  g.add(tufts);

  const pebbleCount = 260;
  const pebbles = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.06, 0), mat(PALETTE.stoneDark), pebbleCount);
  for (let i = 0; i < pebbleCount; i++) {
    p.set(rng.range(-half, half), 0.02, rng.range(-half, half));
    q.setFromAxisAngle(up, rng.range(0, Math.PI * 2));
    const k = rng.range(0.5, 1.8);
    s.set(k, k * 0.6, k);
    m.compose(p, q, s);
    pebbles.setMatrixAt(i, m);
  }
  pebbles.receiveShadow = true;
  g.add(pebbles);
  return g;
}

// ---------------------------------------------------------------- Enemies

/** Hunched, shambling corpse with arms reaching forward. Exposes `body`, `armL`, `armR`. */
export function buildZombie(variant: number): THREE.Group {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = 'body';
  root.add(body);
  const rng = new Rng(variant * 31 + 5);
  const skin = mat(rng.pick([PALETTE.zombieGreen, PALETTE.sickly, 0x6b8a43]));
  const cloth = mat(rng.pick([PALETTE.leather, PALETTE.moonPurple, PALETTE.nightShadow, PALETTE.crimsonDark]));
  const trousers = mat(PALETTE.nightShadow);

  body.add(mesh(new THREE.BoxGeometry(0.12, 0.42, 0.13), trousers, -0.1, 0.21, 0));
  body.add(mesh(new THREE.BoxGeometry(0.12, 0.42, 0.13), trousers, 0.1, 0.21, 0.04));
  const torso = mesh(new THREE.BoxGeometry(0.4, 0.46, 0.24), cloth, 0, 0.66, 0.02);
  torso.rotation.x = 0.35;
  body.add(torso);
  // Exposed ribs on the torn shirt
  body.add(mesh(new THREE.BoxGeometry(0.16, 0.14, 0.02), mat(PALETTE.bone), 0.06, 0.7, 0.16));
  const head = mesh(new THREE.DodecahedronGeometry(0.13, 0), skin, 0.02, 1.0, 0.16);
  head.rotation.z = rng.range(-0.3, 0.3);
  body.add(head);
  // Glowing eyes
  const eyes = mat(PALETTE.sickly, { emissive: PALETTE.sickly, emissiveIntensity: 2 });
  body.add(mesh(new THREE.BoxGeometry(0.03, 0.02, 0.02), eyes, -0.04, 1.02, 0.28, false));
  body.add(mesh(new THREE.BoxGeometry(0.03, 0.02, 0.02), eyes, 0.07, 1.02, 0.28, false));

  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = side < 0 ? 'armL' : 'armR';
    arm.position.set(side * 0.24, 0.84, 0.08);
    arm.rotation.x = -1.25 + rng.range(-0.2, 0.2);
    arm.add(mesh(new THREE.BoxGeometry(0.08, 0.44, 0.08), skin, 0, -0.2, 0));
    body.add(arm);
  }
  return root;
}

/** Straw training dummy on a post, with a painted target. Exposes `body`. */
export function buildDummy(): THREE.Group {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = 'body';
  root.add(body);
  const wood = mat(PALETTE.wood);
  const burlap = mat(0x8a7350);
  const straw = mat(0xb59a52);

  root.add(mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 8), mat(PALETTE.stoneDark), 0, 0.04, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.3, 5), wood, 0, 0.65, 0));
  body.add(mesh(new THREE.BoxGeometry(0.9, 0.07, 0.07), wood, 0, 1.0, 0));
  body.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.55, 7), burlap, 0, 0.86, 0));
  body.add(mesh(new THREE.IcosahedronGeometry(0.15, 0), burlap, 0, 1.3, 0));
  for (const side of [-1, 1]) {
    const tuft = mesh(new THREE.ConeGeometry(0.06, 0.18, 4), straw, side * 0.47, 1.0, 0);
    tuft.rotation.z = side * -Math.PI / 2;
    body.add(tuft);
  }
  const ringGeo = new THREE.TorusGeometry(0.11, 0.025, 4, 14);
  const ring = mesh(ringGeo, mat(PALETTE.crimson), 0, 0.9, 0.22, false);
  body.add(ring);
  body.add(mesh(new THREE.CircleGeometry(0.04, 10), mat(PALETTE.crimson), 0, 0.9, 0.235, false));
  return root;
}
