// A box of parts. Snap simple shapes together, then turn the whole lot into a
// single mesh, which is far quicker to draw than dozens of small ones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);

export class Kit {
  constructor() { this.parts = []; }

  add(shape, color, matrix) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.deleteAttribute('uv');
    g.applyMatrix4(matrix);
    const c = new THREE.Color(color), n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
    return this;
  }

  place(shape, color, at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1]) {
    return this.add(shape, color, new THREE.Matrix4().compose(
      new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...scale)));
  }

  box(color, size, at, turn) { return this.place(new THREE.BoxGeometry(...size), color, at, turn); }
  ball(color, r, at, scale) { return this.place(new THREE.SphereGeometry(r, 16, 12), color, at, [0, 0, 0], scale); }
  drum(color, top, bottom, height, at, turn, sides = 16) {
    return this.place(new THREE.CylinderGeometry(top, bottom, height, sides), color, at, turn);
  }

  // A rod between two points
  rod(color, from, to, r, sides = 6) {
    const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), length = d.length();
    return this.add(new THREE.CylinderGeometry(r, r, length, sides), color, new THREE.Matrix4().compose(
      a.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1)));
  }

  // A rounded limb between two points
  limb(color, from, to, r) {
    const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), length = d.length();
    return this.add(new THREE.CapsuleGeometry(r, length, 4, 10), color, new THREE.Matrix4().compose(
      a.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1)));
  }

  mesh(material) {
    const m = new THREE.Mesh(mergeGeometries(this.parts), material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

// Someone in a suit, feet at zero, facing north (-z)
export function suit(kit, trim, seated = false) {
  const white = '#e4e2dc', grey = '#8d8f93', gold = '#d69a35';
  const hip = seated ? 0.55 : 0.88;
  const s = hip - 0.88;
  for (const side of [-1, 1]) {
    const x = side * 0.13;
    const knee = seated ? [x, hip - 0.02, -0.46] : [x, 0.5, -0.02];
    const foot = seated ? [x, 0.14, -0.6] : [x, 0.14, 0];
    kit.limb(white, [x, hip, 0], knee, 0.115).limb(white, knee, foot, 0.105);
    kit.box(grey, [0.2, 0.14, 0.36], [x, 0.07, foot[2] - 0.05]);
    const elbow = [side * 0.39, 1.14 + s, -0.06];
    const hand = seated ? [side * 0.2, 1.02 + s, -0.42] : [side * 0.36, 0.92 + s, -0.2];
    kit.limb(white, [side * 0.28, 1.4 + s, 0.02], elbow, 0.09).limb(white, elbow, hand, 0.08).ball(grey, 0.085, hand);
    kit.drum(trim, 0.105, 0.105, 0.07, [side * 0.34, 1.27 + s, -0.02], [0, 0, side * 0.35]);
    if (!seated) kit.drum(trim, 0.125, 0.125, 0.07, [x, 0.68, -0.01]);
  }
  kit.limb(white, [0, 1.0 + s, 0], [0, 1.32 + s, 0], 0.245);
  kit.box(white, [0.5, 0.72, 0.24], [0, 1.28 + s, 0.31]).box(grey, [0.42, 0.1, 0.2], [0, 1.69 + s, 0.31]);
  kit.box(grey, [0.24, 0.17, 0.1], [0, 1.2 + s, -0.25]).box(trim, [0.09, 0.05, 0.02], [-0.05, 1.23 + s, -0.305]);
  kit.ball(white, 0.21, [0, 1.68 + s, 0]).ball(gold, 0.185, [0, 1.69 + s, -0.055], [0.98, 0.88, 1]);
}
