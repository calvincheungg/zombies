import * as THREE from 'three';
import { CONFIG } from '../config';
import { PALETTE } from '../art/palette';

interface Marker {
  readonly group: THREE.Group;
  readonly materials: THREE.MeshBasicMaterial[];
  age: number;
}

/** League-style move-click feedback: a ring with four chevrons that collapses inward and fades. */
export class ClickMarkerPool {
  private readonly markers: Marker[] = [];
  private next = 0;

  constructor(parent: THREE.Object3D, size = 4) {
    for (let i = 0; i < size; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const ringMat = new THREE.MeshBasicMaterial({
        color: PALETTE.moonBlue,
        transparent: true,
        depthWrite: false,
        fog: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.22, 28), ringMat);
      ring.rotation.x = -Math.PI / 2;
      group.add(ring);

      const chevronMat = ringMat.clone();
      chevronMat.color.set(PALETTE.bone);
      for (let k = 0; k < 4; k++) {
        const chevron = new THREE.Mesh(new THREE.CircleGeometry(0.07, 3), chevronMat);
        chevron.rotation.x = -Math.PI / 2;
        const pivot = new THREE.Group();
        pivot.rotation.y = (k * Math.PI) / 2;
        chevron.position.set(0, 0, 0.3);
        chevron.rotation.z = -Math.PI / 2;
        pivot.add(chevron);
        group.add(pivot);
      }
      parent.add(group);
      this.markers.push({ group, materials: [ringMat, chevronMat], age: Infinity });
    }
  }

  /** 'move' is moonlight blue; 'attack' (attack-move) is crimson, as in League. */
  spawn(x: number, z: number, kind: 'move' | 'attack' = 'move'): void {
    const m = this.markers[this.next] as Marker;
    this.next = (this.next + 1) % this.markers.length;
    const [ring, chevrons] = m.materials as [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];
    ring.color.set(kind === 'attack' ? 0xd2283f : PALETTE.moonBlue);
    chevrons.color.set(kind === 'attack' ? 0xff8a8a : PALETTE.bone);
    m.group.position.set(x, 0.03, z);
    m.group.visible = true;
    m.age = 0;
  }

  update(dtSec: number): void {
    const dur = CONFIG.fx.clickMarkerDurationSec;
    for (const m of this.markers) {
      if (!m.group.visible) continue;
      m.age += dtSec;
      const t = m.age / dur;
      if (t >= 1) {
        m.group.visible = false;
        continue;
      }
      const ease = 1 - (1 - t) * (1 - t);
      m.group.scale.setScalar(1.5 - ease * 0.9);
      for (const mat of m.materials) mat.opacity = 1 - t * t;
    }
  }
}
