// Things on and above the ground: rocks, the lander, your shadow, Earth, sun, stars.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { look, world } from './settings.js';
import { makeRandom } from './noise.js';
import { heightAt, sunDirection, SIZE } from './terrain.js';

// Just east of north, 21 degrees up: in view as you start, above the elevator
export const earthDirection = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 21), Math.PI - 0.07);

// Returns the meshes plus a list of rocks big enough to bump into.
export function makeRocks(material) {
  const random = makeRandom(world.seed + 2);
  const group = new THREE.Group(), solid = [];
  // Boulders get a finer shape; the many small stones get a cheap one
  const shapes = [2, 2, 1, 1, 1].map((detail) => rockShape(random, detail));
  // Rocks are sorted into squares of ground, so those out of view can be skipped
  const ACROSS = 4, placed = new Map();
  const dummy = new THREE.Object3D();

  // No rocks on the lander, the start point, the rover or the settlements
  const clear = [{ x: 0, z: 0, r: 9 }, { ...world.start, r: 5 }, { ...world.rover, r: 4 }, { x: 11, z: 19.5, r: 7 },
    ...world.sites.map((s) => ({ ...s, r: s.flat + 3 }))];

  for (let i = 0; i < world.rockCount; i++) {
    let x, z;
    do {
      if (world.craters.length && random() < 0.45) {
        // Impacts throw rocks out, so they gather around crater rims
        const c = world.craters[Math.floor(random() * world.craters.length)];
        const a = random() * Math.PI * 2, d = c.r * (0.75 + 1.1 * random() ** 1.6);
        x = c.x + Math.cos(a) * d;
        z = c.z + Math.sin(a) * d;
      } else {
        const spread = random() < 0.35 ? 220 : SIZE * 0.85;
        x = (random() - 0.5) * spread;
        z = (random() - 0.5) * spread;
      }
    } while (clear.some((c) => Math.hypot(x - c.x, z - c.z) < c.r));
    const nearStart = Math.hypot(x, z) < 60; // keep big boulders out of the opening view
    const s = Math.min(nearStart ? 0.6 : 3.4, 0.12 / (random() + 0.03) ** 0.95);
    dummy.position.set(x, heightAt(x, z) + s * 0.12, z);
    dummy.rotation.set(random() * 0.6, random() * 6.28, random() * 0.6);
    dummy.scale.set(s * (0.8 + 0.5 * random()), s * (0.55 + 0.4 * random()), s * (0.8 + 0.5 * random()));
    dummy.updateMatrix();
    const shape = s > 0.5 ? i % 2 : 2 + (i % 3);
    const square = [x, z].map((m) => Math.min(ACROSS - 1, Math.max(0, Math.floor((m / SIZE + 0.5) * ACROSS))));
    const key = `${shape} ${square}`;
    if (!placed.has(key)) placed.set(key, { shape, matrices: [] });
    placed.get(key).matrices.push(dummy.matrix.clone());
    if (s > 0.7) solid.push({ x, z, r: s * 0.95 + 0.35 });
  }

  for (const { shape, matrices } of placed.values()) {
    const mesh = new THREE.InstancedMesh(shapes[shape], material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { group, solid };
}

// A ball with random flat slices taken off it
function rockShape(random, detail) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-3);
  const cuts = Array.from({ length: 11 }, () => ({
    n: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
    d: 0.6 + 0.28 * random(),
  }));
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const c of cuts) {
      const over = v.dot(c.n) - c.d;
      if (over > 0) v.addScaledVector(c.n, -over * 0.92);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function makeLander() {
  const lander = new THREE.Group();
  const foil = new THREE.MeshStandardMaterial({ color: '#c8923a', metalness: 0.35, roughness: 0.5, flatShading: true });
  const hull = new THREE.MeshStandardMaterial({ color: '#b9b8b2', metalness: 0.1, roughness: 0.65, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: '#25262a', roughness: 0.7, flatShading: true });
  const add = (geometry, material, x, y, z) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    lander.add(m);
    return m;
  };
  const up = new THREE.Vector3(0, 1, 0);
  const strut = (a, b, r, material) => {
    const d = new THREE.Vector3().subVectors(b, a);
    const mid = a.clone().addScaledVector(d, 0.5);
    const m = add(new THREE.CylinderGeometry(r, r, d.length(), 8), material, mid.x, mid.y, mid.z);
    m.quaternion.setFromUnitVectors(up, d.normalize());
  };

  // Lower stage
  add(new THREE.CylinderGeometry(2.25, 2.25, 1.6, 8).rotateY(Math.PI / 8), foil, 0, 2.2, 0);
  add(new THREE.CylinderGeometry(0.35, 0.75, 0.9, 16, 1, true), dark, 0, 1.0, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const at = (r, y, off = 0) =>
      new THREE.Vector3(Math.cos(a) * r - Math.sin(a) * off, y, Math.sin(a) * r + Math.cos(a) * off);
    strut(at(2.1, 2.9), at(4.1, 0.2), 0.1, foil);
    strut(at(2.0, 1.6, 0.8), at(3.5, 1.0), 0.05, foil);
    strut(at(2.0, 1.6, -0.8), at(3.5, 1.0), 0.05, foil);
    const foot = at(4.1, 0.1);
    add(new THREE.CylinderGeometry(0.5, 0.38, 0.16, 16), foil, foot.x, foot.y, foot.z);
  }
  // Ladder on the front leg
  for (let k = 0; k < 8; k++) {
    const t = k / 8;
    add(new THREE.BoxGeometry(0.5, 0.04, 0.04), hull, 0, 2.95 - t * 2.4, 2.28 + t * 1.78);
  }
  // Upper stage
  add(new THREE.BoxGeometry(2.5, 1.9, 2.2), hull, 0, 4.1, 0);
  add(new THREE.CylinderGeometry(1.15, 1.3, 0.8, 10).rotateX(Math.PI / 2), hull, 0, 4.2, 1.35);
  add(new THREE.BoxGeometry(0.85, 0.95, 0.12), dark, 0, 3.75, 1.74);
  for (const s of [-1, 1]) {
    const pane = new THREE.Shape([[0.14, 0.2], [0.72, 0.3], [0.34, -0.2]].map(([x, y]) => new THREE.Vector2(x * s, y)));
    add(new THREE.ShapeGeometry(pane), dark, 0, 4.72, 1.765);
    add(new THREE.SphereGeometry(0.78, 12, 8), foil, s * 1.5, 3.95, -0.2);
    for (const q of [-1, 1]) add(new THREE.BoxGeometry(0.28, 0.5, 0.28), dark, s * 1.55, 4.55, q * 1.35);
  }
  strut(new THREE.Vector3(0.7, 5, -0.4), new THREE.Vector3(0.9, 6.2, -0.5), 0.03, hull);
  const dishMaterial = hull.clone();
  dishMaterial.side = THREE.DoubleSide;
  add(new THREE.SphereGeometry(0.5, 16, 6, 0, 6.2832, 0, 0.9), dishMaterial, 0.9, 6.35, -0.5).rotation.x = 2.2;

  lander.position.y = heightAt(0, 0);
  lander.rotation.y = 0.35;
  return lander;
}

// You never see yourself, but the sun does: this only casts a shadow.
export function makeAstronautShadow() {
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const g = new THREE.Group();
  const add = (geometry, x, y, z) => {
    const m = new THREE.Mesh(geometry, ghost);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  add(new THREE.SphereGeometry(0.19, 12, 8), 0, 1.68, 0);
  add(new THREE.CapsuleGeometry(0.25, 0.4, 4, 10), 0, 1.15, 0);
  add(new THREE.BoxGeometry(0.46, 0.75, 0.25), 0, 1.3, 0.32);
  g.userData.legs = [-1, 1].map((s) => {
    add(new THREE.CapsuleGeometry(0.085, 0.5, 4, 8), s * 0.34, 1.12, -0.04).rotation.z = s * 0.2;
    return add(new THREE.CapsuleGeometry(0.12, 0.68, 4, 8).translate(0, -0.4, 0), s * 0.14, 0.88, 0);
  });
  return g;
}

export function makeSky() {
  const sky = new THREE.Group();
  const D = 3500;

  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(D * Math.tan(THREE.MathUtils.degToRad(look.earthSize)), 48, 32),
    new THREE.ShaderMaterial({
      uniforms: { uSun: { value: sunDirection } },
      vertexShader: `
        varying vec3 vP, vN, vW;
        void main() {
          vP = normalize(position);
          vN = normalize(mat3(modelMatrix) * normal);
          vW = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uSun;
        varying vec3 vP, vN, vW;
        float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float noise(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
        void main() {
          vec3 n = normalize(vN);
          float land = smoothstep(0.50, 0.54, fbm(vP * 2.1 + 4.0));
          vec3 ground = mix(vec3(0.16, 0.20, 0.07), vec3(0.42, 0.30, 0.16), fbm(vP * 5.0));
          vec3 c = mix(vec3(0.012, 0.07, 0.24), ground, land);
          vec3 q = vP * vec3(2.6, 5.0, 2.6);
          float cloud = smoothstep(0.46, 0.70, fbm(q + 1.8 * fbm(q * 0.8 + 3.0)));
          cloud = max(cloud, smoothstep(0.82, 0.93, abs(vP.y) + 0.12 * fbm(vP * 6.0)));
          c = mix(c, vec3(0.92), cloud * 0.95);
          float edge = 1.0 - max(dot(n, normalize(cameraPosition - vW)), 0.0);
          c += vec3(0.08, 0.22, 0.55) * pow(edge, 4.0) * 0.6;
          float day = smoothstep(-0.06, 0.45, dot(n, uSun));
          gl_FragColor = vec4(c * day * 1.7, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
  earth.position.copy(earthDirection).multiplyScalar(D);
  earth.rotation.set(0.4, 2.1, 0.3);
  sky.add(earth);

  // Sun: a small white disc with a soft glow
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const glow = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.07, '#fff');
  glow.addColorStop(0.1, 'rgba(255,250,240,.42)');
  glow.addColorStop(0.3, 'rgba(255,246,232,.1)');
  glow.addColorStop(1, 'rgba(255,246,232,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  sun.position.copy(sunDirection).multiplyScalar(D);
  sun.scale.setScalar(D * 0.55);
  sky.add(sun);

  const random = makeRandom(world.seed + 3);
  const points = [], colors = [], v = new THREE.Vector3();
  for (let i = 0; i < look.stars; i++) {
    const y = random(), a = random() * Math.PI * 2, r = Math.sqrt(1 - y * y), b = 0.12 + 0.6 * random() ** 5;
    v.set(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(4000);
    points.push(v.x, v.y, v.z);
    colors.push(b, b, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const stars = new THREE.Points(g, new THREE.PointsMaterial({
    size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, toneMapped: false,
  }));
  stars.frustumCulled = false;
  sky.add(stars);
  return sky;
}
