import * as THREE from 'three';

/**
 * Overrides the emissive colour of every standard material under a model, for
 * hover highlights, hit flashes and telegraphs. Models own their materials
 * (the procedural builders don't share them), so this never leaks to others.
 */
export class MaterialTint {
  private readonly entries: { mat: THREE.MeshStandardMaterial; base: THREE.Color }[] = [];
  private readonly scratch = new THREE.Color();

  constructor(root: THREE.Object3D) {
    const seen = new Set<THREE.Material>();
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mats: THREE.Material[] = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!(m instanceof THREE.MeshStandardMaterial) || seen.has(m)) continue;
        seen.add(m);
        this.entries.push({ mat: m, base: m.emissive.clone().multiplyScalar(m.emissiveIntensity) });
      }
    });
  }

  /** Blend each material's own emissive toward `color` by `strength` (0 = untouched). */
  apply(color: THREE.ColorRepresentation, strength: number): void {
    const target = this.scratch.set(color);
    for (const { mat, base } of this.entries) {
      mat.emissiveIntensity = 1;
      mat.emissive.copy(base).lerp(target, Math.min(1, Math.max(0, strength)));
    }
  }
}
