// The five settlements. Each builder gets an empty group at the middle of its
// levelled ground (x east, y up, z south) and returns what moves and what is solid.
import * as THREE from 'three';
import { world } from './settings.js';
import { heightAt } from './terrain.js';
import { earthDirection } from './objects.js';
import { Kit } from './kit.js';
import { dress, dressTower } from './stories.js';

const STEEL = '#9da0a3', WHITE = '#d9d7d0', DARK = '#2a2b2f', ORANGE = '#d4641f', WARM = '#ffd58a';

export function makeSites(materials) {
  const solid = material(materials, { vertexColors: true });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const builders = { tether, dig, catapult, forest, columbiad };

  return world.sites.map((site) => {
    const group = new THREE.Group();
    group.position.set(site.x, heightAt(site.x, site.z), site.z);
    const kit = new Kit(), lights = new Kit();
    const made = builders[site.id]({ site, group, kit, lights, solid, glow, materials });
    const story = dress(site.id, { group, materials, solid, glow, x: site.x, z: site.z });
    group.add(kit.mesh(solid));
    if (lights.parts.length) {
      const m = lights.mesh(glow);
      m.castShadow = false;
      group.add(m);
    }
    return {
      ...site, group, lamp: made.lamp, deck: made.deck, ladder: made.ladder,
      showNear: story.showNear,
      update(...args) { made.update?.(...args); story.update(...args); },
      obstacles: [...made.obstacles, ...story.obstacles].map(([x, z, r, limits]) => ({ x: site.x + x, z: site.z + z, r, ...limits })),
    };
  });
}

// What Pell keeps beside the lander
export function makeCamp(materials) {
  const group = new THREE.Group();
  group.position.y = heightAt(0, 0);
  const solid = material(materials, { vertexColors: true }), glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const { obstacles, signed } = dress('lander', { group, materials, solid, glow, x: 0, z: 0 });
  return { group, signed, obstacles: obstacles.map(([x, z, r]) => ({ x, z, r })) };
}

const material = (materials, options) => materials.moonlit(new THREE.MeshLambertMaterial(options));

// A cabin lying on its side, with an airlock and lit windows
function cabin(kit, lights, x, z, turn, length = 7) {
  const c = Math.cos(turn), s = Math.sin(turn);
  const at = (a, y, b) => [x + a * c + b * s, y, z - a * s + b * c];
  kit.place(new THREE.CylinderGeometry(1.6, 1.6, length, 18).rotateZ(Math.PI / 2), WHITE, at(0, 1.75, 0), [0, turn, 0]);
  for (const e of [-1, 1]) {
    kit.place(new THREE.SphereGeometry(1.6, 18, 10), WHITE, at((e * length) / 2, 1.75, 0), [0, turn, 0], [0.45, 1, 1]);
    kit.place(new THREE.CylinderGeometry(1.66, 1.66, 0.25, 18).rotateZ(Math.PI / 2), ORANGE, at(e * length * 0.36, 1.75, 0), [0, turn, 0]);
    kit.box(STEEL, [0.3, 0.6, 3], at(e * length * 0.3, 0.3, 0), [0, turn, 0]);
  }
  kit.box(STEEL, [1.5, 2.3, 1.2], at(0, 1.25, 1.6), [0, turn, 0]).box(DARK, [1, 1.8, 0.1], at(0, 1.15, 2.2), [0, turn, 0]);
  lights.box(WARM, [0.5, 0.12, 0.05], at(0, 2.25, 2.23), [0, turn, 0]);
  for (const a of [-0.3, 0.3]) lights.box(WARM, [0.8, 0.4, 0.08], at(a * length, 2.1, 1.56), [0.2, turn, 0, 'YXZ']);
  return [-0.33, 0, 0.33].map((a) => { const p = at(a * length, 0, 0.2); return [p[0], p[2], 2.2]; });
}

function lampPost(kit, lights, x, z, height = 4) {
  kit.rod(STEEL, [x, -0.5, z], [x, height, z], 0.06).box(DARK, [0.5, 0.22, 0.5], [x, height, z]);
  lights.box('#fff3d6', [0.4, 0.08, 0.4], [x, height - 0.14, z]);
}

// ---------------------------------------------------------------------------
// Space elevator: a finished tower, and a ribbon from the sky not yet joined to it
function tether({ site, group, kit, lights, solid, glow, materials }) {
  const TOP = 34, GAP = 70, deckSpots = [], base = group.position.y;
  const half = (y) => 4.2 - (y / TOP) * 2.9; // the tower narrows as it rises
  kit.drum('#77756f', 6.6, 7.4, 1.2, [0, 0.3, 0], [0, 0, 0], 8);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let k = 0; k < 8; k++) {
    const y0 = (k * TOP) / 8, y1 = ((k + 1) * TOP) / 8, a = half(y0), b = half(y1);
    corners.forEach(([x, z], i) => {
      const [nx, nz] = corners[(i + 1) % 4];
      kit.rod(k % 2 ? WHITE : ORANGE, [x * a, y0, z * a], [x * b, y1, z * b], 0.16);
      kit.rod(STEEL, [x * b, y1, z * b], [nx * b, y1, nz * b], 0.08);
      kit.rod(STEEL, [x * a, y0, z * a], [nx * b, y1, nz * b], 0.06);
    });
  }
  // Top deck, its railing, and the ladder up the south side
  const HALF = 4.6, FLOOR = TOP + 0.13, foot = [0, 7.95], head = [TOP, HALF + 0.06]; // [height, z]
  kit.box(STEEL, [HALF * 2, 0.25, HALF * 2], [0, TOP, 0]);
  for (const [x, z] of corners) {
    kit.rod(STEEL, [x * 1.5, TOP - 3.5, z * 1.5], [x * 4.2, TOP, z * 4.2], 0.1);
    kit.rod(ORANGE, [x * 4.5, TOP, z * 4.5], [x * 4.5, TOP + 1.2, z * 4.5], 0.05);
  }
  for (const y of [0.65, 1.2]) {
    for (const s of [-1, 1]) kit.rod(WHITE, [s * 4.5, TOP + y, -4.5], [s * 4.5, TOP + y, 4.5], 0.03).rod(WHITE, [s * 4.5, TOP + y, 4.5], [s * 0.45, TOP + y, 4.5], 0.03);
    kit.rod(WHITE, [-4.5, TOP + y, -4.5], [4.5, TOP + y, -4.5], 0.03);
  }
  const rail = (h) => foot[1] + ((head[1] - foot[1]) * h) / TOP;
  for (const s of [-0.3, 0.3]) kit.rod(ORANGE, [s, -0.3, rail(-0.3)], [s, TOP + 1.3, rail(TOP + 1.3)], 0.04);
  for (let h = 0.35; h < TOP; h += 0.36) kit.rod(WHITE, [-0.3, h, rail(h)], [0.3, h, rail(h)], 0.022, 5);
  for (let k = 1; k < 8; k++) { // struts hold it to the tower
    const y = (k * TOP) / 8;
    for (const s of [-1, 1]) kit.rod(STEEL, [s * 0.3, y, rail(y)], [s * half(y), y, half(y)], 0.04);
  }
  dressTower({ group, materials, solid, glow, spots: deckSpots }, { top: FLOOR, half: HALF, ladder: { from: foot, to: head } });
  deckSpots.forEach((s) => s.finish());
  kit.drum(DARK, 0.7, 1, 1.2, [0, TOP + 0.6, 0]);
  for (const [x, z] of corners) lights.box('#ff5a3c', [0.25, 0.25, 0.25], [x * 4.5, TOP + 1.32, z * 4.5]);

  // Crane, ribbon drums, cabins
  kit.rod(ORANGE, [15, -1, -9], [15, 17, -9], 0.3).rod(ORANGE, [19, 17, -11], [3.5, 17, -3.2], 0.22);
  kit.rod(STEEL, [15, 20, -9], [4, 17, -3.5], 0.05).rod(STEEL, [15, 17, -9], [15, 20, -9], 0.15);
  kit.box(DARK, [1.8, 1.6, 1.8], [18.6, 16.2, -10.8]).rod(STEEL, [5, 17, -4], [5, 9, -4], 0.03).box(STEEL, [1, 0.8, 1], [5, 8.6, -4]);
  for (const x of [-3, 0.5]) {
    kit.drum('#3a3d44', 1.2, 1.2, 1.7, [x, 1.3, -17.5], [0, 0, Math.PI / 2]);
    for (const e of [-0.9, 0.9]) kit.drum(WHITE, 1.5, 1.5, 0.15, [x + e, 1.4, -17.5], [0, 0, Math.PI / 2]);
  }
  const homes = [...cabin(kit, lights, -16, -4, 1.1), ...cabin(kit, lights, 16, 9, -0.9)];
  lampPost(kit, lights, 8, 15);
  lampPost(kit, lights, -10, 10);

  // The ribbon leaves straight up, then bends away toward Earth
  const earth = earthDirection, up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  const points = [new THREE.Vector3()];
  for (let i = 1, was = 0; i <= 90; i++) {
    const s = (i / 90) ** 2 * 3300;
    dir.copy(up).lerp(earth, THREE.MathUtils.smoothstep(s, 60, 1500)).normalize();
    points.push(points.at(-1).clone().addScaledVector(dir, s - was));
    was = s;
  }
  const ribbon = new THREE.Group();
  const line = new THREE.BufferGeometry().setFromPoints(points);
  const fade = points.flatMap((_, i) => { const b = 0.85 * (1 - (i / 90) * 0.8); return [b, b * 0.95, b * 0.85]; });
  line.setAttribute('color', new THREE.Float32BufferAttribute(fade, 3));
  ribbon.add(new THREE.Line(line, new THREE.LineBasicMaterial({ vertexColors: true })));
  const curve = new THREE.CatmullRomCurve3(points);
  const near = new Kit();
  near.place(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.slice(0, 36)), 40, 0.1, 5), '#d8d2c0');
  ribbon.add(near.mesh(glow));
  const plug = new Kit();
  plug.drum(ORANGE, 0.5, 0.28, 1.6, [0, 0.8, 0]).drum(STEEL, 0.75, 0.75, 0.2, [0, 1.7, 0]);
  ribbon.add(plug.mesh(solid));
  const beacon = new Kit();
  beacon.ball('#ff5a3c', 0.28, [0, 2.1, 0]);
  ribbon.add(beacon.mesh(glow));
  ribbon.traverse((o) => { o.castShadow = false; o.frustumCulled = false; });
  group.add(ribbon);

  // The car that climbs once everything is joined up
  const carKit = new Kit(), carLights = new Kit();
  carKit.drum(WHITE, 1.1, 1.1, 2.2, [0, 0, 0]).drum(ORANGE, 0.5, 1.1, 0.7, [0, 1.45, 0]).drum(ORANGE, 1.1, 0.5, 0.7, [0, -1.45, 0]);
  carLights.drum(WARM, 1.13, 1.13, 0.45, [0, 0.3, 0]);
  const car = new THREE.Group();
  car.add(carKit.mesh(solid), carLights.mesh(glow));
  car.visible = false;
  ribbon.add(car);

  let gap = null, climb = 0;
  return {
    lamp: { at: [4, 9, 10], color: '#ffe2b0', power: 260 },
    deck: { x: site.x, z: site.z, y: base + FLOOR, half: HALF },
    ladder: {
      foot: new THREE.Vector3(site.x, base + foot[0], site.z + foot[1]),
      top: new THREE.Vector3(site.x, base + head[0], site.z + head[1]),
    },
    // The tower only blocks you near the ground; on deck, the anchor and table do
    obstacles: [[0, 0, 7, { top: base + 2.5 }], [0, 0, 1.4, { bottom: base + TOP - 1 }], [2.9, -2.6, 1, { bottom: base + TOP - 1 }], [15, -9, 1], [-1, -17.5, 2.8], ...homes],
    // progress runs from 0 (nobody met) to 1 (everybody met)
    update(dt, time, progress) {
      const target = GAP * (1 - progress);
      gap = gap === null ? target : gap + (target - gap) * (1 - Math.exp(-dt * 0.5));
      if (progress === 1 && gap < 0.05) gap = 0;
      ribbon.position.y = TOP + 1.2 + gap;
      car.visible = gap === 0;
      if (car.visible) {
        climb = (climb + dt * Math.min(30, 3 + climb * 0.1)) % 1400;
        car.position.copy(curve.getPointAt((climb + 3) / curve.getLength()));
      }
    },
  };
}

// ---------------------------------------------------------------------------
// The Dig: a black slab, one by four by nine, ringed with work lights
function dig({ group, kit, lights, materials }) {
  const slab = new THREE.Mesh(new THREE.BoxGeometry(5.2, 11.7, 1.3), material(materials, { color: '#050506' }));
  slab.position.y = 5.2;
  slab.castShadow = true;
  group.add(slab);
  // Cut earth around the base, a walkway, and a fence of lamps
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, r = 6.2 + Math.sin(i * 5.1) * 0.5, size = 0.5 + 0.35 * Math.abs(Math.sin(i * 3.7));
    if (Math.abs(a - Math.PI / 2) < 0.4) continue; // the way in
    kit.place(new THREE.DodecahedronGeometry(size), '#8b867e', [Math.cos(a) * r, 0.1, Math.sin(a) * r], [i, i * 2, 0]);
  }
  kit.box(STEEL, [2, 0.1, 7], [0, 0.12, 5.2]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    lampPost(kit, lights, Math.cos(a) * 11, Math.sin(a) * 11, 5);
  }
  for (const [x, z] of [[5, 6.5], [-5.5, 6]]) {
    for (const t of [0, 2.1, 4.2]) kit.rod(STEEL, [x, 1.2, z], [x + Math.cos(t) * 0.5, 0, z + Math.sin(t) * 0.5], 0.03);
    kit.box(ORANGE, [0.5, 0.35, 0.6], [x, 1.35, z]);
  }
  const homes = cabin(kit, lights, -17, 9, 0.7);
  return {
    lamp: { at: [0, 6, 12], color: '#fff0d2', power: 420 },
    obstacles: [[-1.6, 0, 1.6], [0, 0, 1.6], [1.6, 0, 1.6], ...homes],
  };
}

// ---------------------------------------------------------------------------
// The Catapult: a long magnetic track that throws cargo at Earth
function catapult({ site, group, kit, lights, solid }) {
  const LENGTH = 135, run = new THREE.Vector3(0.74, 0, 0.67).normalize();
  const start = new THREE.Vector3(12, 2, 4), base = group.position.y;
  const ground = (x, z) => heightAt(site.x + x, site.z + z) - base;
  // Find the gentlest slope that still clears every bump on the way
  let slope = 0.09;
  for (let d = 10; d <= LENGTH; d += 3) slope = Math.max(slope, (ground(start.x + run.x * d, start.z + run.z * d) + 2 - start.y) / d);
  const along = (d, side = 0, lift = 0) => [
    start.x + run.x * d - run.z * side, start.y + slope * d + lift, start.z + run.z * d + run.x * side];
  for (const side of [-0.7, 0.7]) kit.rod(WHITE, along(0, side), along(LENGTH, side), 0.14);
  const heading = Math.atan2(-run.x, -run.z), tilt = Math.atan(slope);
  for (let d = 0; d <= LENGTH; d += 7.5) {
    kit.add(new THREE.TorusGeometry(1.5, 0.17, 6, 18), d % 15 ? STEEL : ORANGE, new THREE.Matrix4().compose(
      new THREE.Vector3(...along(d, 0, 0.8)),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, heading, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)));
    for (const side of [-1, 1]) {
      const foot = along(d, side * 2.2);
      foot[1] = ground(foot[0], foot[2]) - 0.5;
      kit.rod(STEEL, along(d, side * 0.7), foot, 0.11);
    }
  }
  // Loading shed, spare cans, cabin
  const [lx, , lz] = along(-4);
  kit.box(STEEL, [5, 4.4, 5], [lx, 2.2, lz], [0, heading, 0]).box(ORANGE, [5.2, 0.5, 5.2], [lx, 4.4, lz], [0, heading, 0]);
  lights.box(WARM, [5.04, 0.35, 2.5], [lx, 3.5, lz], [0, heading, 0]);
  const can = () => new THREE.CapsuleGeometry(0.6, 1.2, 4, 12).rotateX(Math.PI / 2);
  for (let i = 0; i < 6; i++) kit.place(can(), i % 2 ? WHITE : '#b7a27a', [-1 + (i % 3) * 1.5, 0.6 + (i > 2 ? 1.05 : 0), -8]);
  const homes = cabin(kit, lights, -12, -6, 0.5);
  lampPost(kit, lights, 1, 5);

  const canKit = new Kit();
  canKit.place(can(), ORANGE);
  const cargo = canKit.mesh(solid);
  cargo.rotation.order = 'YXZ';
  cargo.rotation.set(tilt, heading, 0);
  group.add(cargo);
  const PUSH = 3.2, speed = (2 * LENGTH) / PUSH;
  return {
    lamp: { at: [-1, 6, 14], color: '#ffe2b0', power: 160 },
    obstacles: [[lx, lz, 3.4], [0.5, -8, 2.4], ...homes,
      ...[0, 4, 8, 12, 16, 20].map((d) => { const p = along(d); return [p[0], p[2], 2.2]; })],
    update(dt, time) {
      const t = time % 10;
      cargo.visible = t < PUSH + 5;
      if (t < PUSH) cargo.position.set(...along(LENGTH * (t / PUSH) ** 2, 0, 0.8));
      else {
        const f = t - PUSH;
        cargo.position.set(...along(LENGTH + speed * f, 0, 0.8 - 0.81 * f * f));
      }
    },
  };
}

// ---------------------------------------------------------------------------
// The Last Forest: trees under glass on the dark floor of a crater
function forest({ group, kit, lights, materials }) {
  const glass = new THREE.MeshBasicMaterial({ color: '#bfe6d2', transparent: true, opacity: 0.1, depthWrite: false });
  const leaves = new Kit();
  const domes = [[0, -2, 10], [-16, -8, 7], [14, -11, 7.5]];
  for (const [x, z, r] of domes) {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(r * 0.985, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass);
    shell.position.set(x, 0.6, z);
    group.add(shell);
    kit.drum(WHITE, r + 0.3, r + 0.6, 1.4, [x, 0, z], [0, 0, 0], 32).drum('#4b3a28', r - 0.2, r - 0.2, 0.1, [x, 0.75, z], [0, 0, 0], 32);
    // Struts follow the edges of a many-sided ball
    const edges = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(r, 2), 1).attributes.position;
    for (let i = 0; i < edges.count; i += 2) {
      const a = [edges.getX(i), edges.getY(i), edges.getZ(i)], b = [edges.getX(i + 1), edges.getY(i + 1), edges.getZ(i + 1)];
      if (a[1] < -0.1 && b[1] < -0.1) continue;
      kit.rod(WHITE, [x + a[0], 0.6 + Math.max(0, a[1]), z + a[2]], [x + b[0], 0.6 + Math.max(0, b[1]), z + b[2]], 0.07, 5);
    }
    // Trees stand closest together in the middle
    const count = Math.round(r * 2.2);
    for (let i = 0; i < count; i++) {
      const d = Math.sqrt((i + 0.5) / count) * (r - 1.6), a = i * 2.4;
      const tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d;
      const tall = (1 - d / r) * r * 0.52 + 1.1 + Math.sin(i * 7) * 0.35;
      leaves.rod('#5a4029', [tx, 0.7, tz], [tx, 0.8 + tall * 0.5, tz], 0.09);
      const green = ['#2f7d32', '#4f9a3a', '#6fae3f', '#2b6b45'][i % 4];
      if (i % 3) leaves.place(new THREE.IcosahedronGeometry(tall * 0.3, 1), green, [tx, 0.8 + tall * 0.75, tz], [i, i, 0]);
      else leaves.drum(green, 0, tall * 0.28, tall * 0.8, [tx, 0.9 + tall * 0.65, tz], [0, 0, 0], 9);
    }
    lights.drum('#e6ffd9', 0.5, 0.5, 0.12, [x, r * 0.9, z]);
  }
  // Lit by grow lamps rather than the sun, so they keep their own brightness
  const trees = leaves.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3c5a34', emissiveIntensity: 0.35 }));
  trees.castShadow = false;
  group.add(trees);
  kit.rod(WHITE, [-8, 1, -5], [-11, 1, -6.5], 1.1, 14).rod(WHITE, [7, 1, -6.5], [9, 1, -8], 1.1, 14);
  kit.box(STEEL, [2, 2.4, 2], [0, 1.2, 9.2]).box(DARK, [1.1, 1.9, 0.1], [0, 1.1, 10.22]);
  lights.box('#c9f7b5', [1.4, 0.14, 0.08], [0, 2.25, 10.24]);
  lampPost(kit, lights, 7, 14);
  return {
    lamp: { at: [1, 7, 20], color: '#d2ffbe', power: 300 },
    obstacles: [...domes.map(([x, z, r]) => [x, z, r + 1]), [0, 9.2, 1.8], [-9.5, -5.7, 2], [8, -7.3, 2]],
  };
}

// ---------------------------------------------------------------------------
// Columbiad Landing: a Victorian cannon shell, nose up, kept as a museum
function columbiad({ group, kit, lights, solid }) {
  const shell = new Kit(), brass = '#b58a3c', metal = '#a9aaa8';
  const outline = [[2.5, 0], [2.5, 5.5], [2.35, 7], [1.9, 8.5], [1.2, 9.7], [0.5, 10.4], [0.01, 10.6]].map(([x, y]) => new THREE.Vector2(x, y));
  shell.place(new THREE.LatheGeometry(outline, 32), metal);
  for (const y of [0.4, 3.2, 5.5]) shell.drum(brass, 2.58, 2.58, 0.35, [0, y, 0], [0, 0, 0], 32);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    for (const y of [1.1, 2.5, 3.9, 4.9]) shell.ball(brass, 0.07, [Math.cos(a) * 2.5, y, Math.sin(a) * 2.5]);
  }
  const windows = new Kit();
  for (const a of [0.5, 1.57, 2.64]) {
    const turn = [Math.PI / 2, 0, Math.PI / 2 - a, 'YXZ'];
    const spot = (r) => [Math.cos(a) * r, 4.3, Math.sin(a) * r];
    shell.rod(brass, spot(2.3), spot(2.62), 0.62, 20);
    windows.rod(WARM, spot(2.3), spot(2.66), 0.45, 20);
  }
  const tilted = new THREE.Group();
  const lit = windows.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }));
  lit.castShadow = false;
  tilted.add(shell.mesh(solid), lit);
  tilted.position.y = -1.3;
  tilted.rotation.set(-0.1, 0, 0.2);
  group.add(tilted);

  // Dust thrown up by the landing
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    kit.place(new THREE.DodecahedronGeometry(0.55 + 0.3 * Math.sin(i * 4.3)), '#8b867e', [Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6], [i, i, 0]);
  }
  // Brass posts and a velvet rope
  for (let i = 0; i < 14; i++) {
    const p = (k) => { const a = (k / 14) * Math.PI * 2; return [Math.cos(a) * 5.6, Math.sin(a) * 5.6]; };
    const [x, z] = p(i), [nx, nz] = p(i + 1), mx = (x + nx) / 2, mz = (z + nz) / 2;
    kit.rod(brass, [x, -0.3, z], [x, 1.05, z], 0.05).ball(brass, 0.1, [x, 1.1, z]);
    kit.rod('#9b1730', [x, 0.95, z], [mx, 0.7, mz], 0.045).rod('#9b1730', [mx, 0.7, mz], [nx, 0.95, nz], 0.045);
  }
  kit.box(DARK, [0.1, 1, 0.1], [2, 0.5, 7]).box(brass, [1.3, 0.8, 0.08], [2, 1.2, 7], [-0.5, 0, 0]);
  // The gift shop is on the left
  const homes = cabin(kit, lights, -14, -3, 0.9, 6);
  lampPost(kit, lights, 7, 5);
  return {
    lamp: { at: [0, 6, 14], color: '#ffd9a0', power: 200 },
    obstacles: [[0, 0, 5.9], [2, 7, 0.8], ...homes],
  };
}
