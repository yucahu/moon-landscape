// Props that back up what people say. If someone in people.js mentions a thing,
// you should be able to find it here. Each function dresses one place.
import * as THREE from 'three';
import { world } from './settings.js';
import { people } from './people.js';
import { heightAt } from './terrain.js';
import { Kit } from './kit.js';

const STEEL = '#9da0a3', WHITE = '#d9d7d0', DARK = '#2a2b2f', ORANGE = '#d4641f', BRASS = '#b58a3c', WOOD = '#8a6239';
const WARM = '#ffd58a';

const STYLES = {
  paper: { back: '#f3ead0', ink: '#43291f', font: "Bahnschrift, 'DIN Alternate', 'Arial Narrow', sans-serif" },
  chalk: { back: '#22302b', ink: '#eef2e6', font: "'Segoe Print', 'Bradley Hand', 'Chalkboard SE', cursive" },
  note: { back: '#efe7d2', ink: '#23324a', font: "'Segoe Print', 'Bradley Hand', 'Chalkboard SE', cursive" },
  brass: { back: '#b58a3c', ink: '#2b1c08', font: "Georgia, 'Times New Roman', serif" },
  warning: { back: '#e8b31f', ink: '#1c1a14', font: "Bahnschrift, 'DIN Alternate', 'Arial Narrow', sans-serif" },
  orange: { back: '#d4641f', ink: '#fff5e6', font: "Bahnschrift, 'DIN Alternate', 'Arial Narrow', sans-serif" },
};

// A small scene of its own inside a settlement: put it down, turn it, dress it
export class Spot {
  constructor(place, x, z, turn = 0, y = place.ground(x, z)) {
    Object.assign(this, { place, kit: new Kit(), lights: new Kit(), group: new THREE.Group() });
    this.group.position.set(x, y, z);
    this.group.rotation.y = turn;
    place.group.add(this.group);
    place.spots.push(this);
  }

  // lines: text, or [text, relative size]. Text shrinks to fit the board.
  sign({ at, size: [w, h], lines, style = 'paper', tilt = 0, turn = 0, legs = true, align = 'center' }) {
    const [x, y, z] = at;
    this.kit.place(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.05), DARK, at, [tilt, turn, 0, 'YXZ']);
    if (legs) for (const s of [-0.38, 0.38]) this.kit.rod(STEEL, [x + s * w, y, z - 0.04], [x + s * w, -0.4, z - 0.04], 0.03);
    const canvas = document.createElement('canvas');
    const sharp = Math.min(420, 1024 / Math.max(w, h));
    canvas.width = Math.round(w * sharp);
    canvas.height = Math.round(h * sharp);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    // A little light of its own keeps it readable in the shade
    const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.place.materials.moonlit(
      new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.3 })));
    const out = new THREE.Vector3(0, 0, 0.032).applyEuler(new THREE.Euler(tilt, turn, 0, 'YXZ'));
    board.position.set(x, y, z).add(out);
    board.rotation.set(tilt, turn, 0, 'YXZ');
    board.receiveShadow = true;
    this.group.add(board);
    const write = (text) => { drawText(canvas, text, STYLES[style], align); map.needsUpdate = true; };
    write(lines);
    return { canvas, map, write };
  }

  table(w, d, h, color = STEEL) {
    this.kit.box(color, [w, 0.06, d], [0, h, 0]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) this.kit.rod(STEEL, [x * (w / 2 - 0.06), h, z * (d / 2 - 0.06)], [x * (w / 2 - 0.06), -0.2, z * (d / 2 - 0.06)], 0.025);
    return this;
  }

  mug(x, y, z, color = WHITE) {
    this.kit.drum(color, 0.06, 0.055, 0.13, [x, y + 0.065, z]).box(color, [0.05, 0.07, 0.02], [x + 0.08, y + 0.065, z]);
    return this;
  }

  finish() {
    if (this.kit.parts.length) this.group.add(this.kit.mesh(this.place.solid));
    if (this.lights.parts.length) {
      const m = this.lights.mesh(this.place.glow);
      m.castShadow = false;
      this.group.add(m);
    }
  }
}

function drawText(canvas, lines, { back, ink, font }, align) {
  const ctx = canvas.getContext('2d'), { width: W, height: H } = canvas;
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = ink;
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  const rows = lines.map((l) => (Array.isArray(l) ? l : [l, 1]));
  const unit = (H * 0.86) / rows.reduce((sum, [, s]) => sum + s * 1.3, 0);
  let y = H * 0.07;
  for (const [text, s] of rows) {
    ctx.font = `600 100px ${font}`;
    const px = Math.min(unit * s, ((W * 0.88) / Math.max(1, ctx.measureText(text).width)) * 100);
    ctx.font = `600 ${px}px ${font}`;
    ctx.fillText(text, align === 'left' ? W * 0.06 : W / 2, y + unit * s * 0.65);
    y += unit * s * 1.3;
  }
}

// Dress a settlement. Returns what is solid, and anything that changes.
export function dress(id, { group, materials, solid, glow, x, z }) {
  const base = group.position.y;
  const place = { group, materials, solid, glow, spots: [], ground: (dx, dz) => heightAt(x + dx, z + dz) - base };
  const made = places[id](place) ?? {};
  place.spots.forEach((s) => s.finish());
  return {
    obstacles: [], update() {}, ...made,
    // Small things far away are not worth drawing
    showNear(px, pz) {
      const near = Math.hypot(px - x, pz - z) < 200;
      for (const s of place.spots) s.group.visible = near;
    },
  };
}

const places = { lander, tether, dig, catapult, forest, columbiad };

// ---------------------------------------------------------------------------
// Pell: the sign-off sheet, forty crates of filters and one trombone
function lander(place) {
  const board = new Spot(place, 14.2, 16.2, 0.12);
  const sheet = board.sign({ at: [0, 1.25, 0], size: [1.25, 1.5], lines: [''], align: 'left', tilt: -0.08 });

  const stack = new Spot(place, 7, 22.5, 0.5);
  for (let i = 0; i < 40; i++) {
    const layer = Math.floor(i / 10), col = i % 5, row = Math.floor((i % 10) / 5);
    stack.kit.box(i % 7 === 3 ? '#b7a27a' : WHITE, [0.52, 0.4, 0.52], [(col - 2) * 0.56 + Math.sin(i * 9) * 0.02, 0.2 + layer * 0.41, (row - 0.5) * 0.56], [0, Math.sin(i * 5) * 0.05, 0]);
  }
  stack.sign({ at: [-0.4, 1.0, 0.6], size: [1.5, 0.45], lines: [['AIR FILTERS', 1.2], '40 crates. Yes, I counted.'], legs: false });
  // One trombone, on its own crate
  stack.kit.box(WOOD, [1.3, 0.35, 0.5], [2.7, 0.17, 0.3]);
  for (const d of [-0.07, 0.07]) stack.kit.rod(BRASS, [2.05, 0.75, 0.3 + d], [3.2, 0.75, 0.3 + d], 0.018, 8);
  stack.kit.rod(BRASS, [3.2, 0.75, 0.23], [3.2, 0.75, 0.37], 0.018, 8).rod(BRASS, [2.05, 0.75, 0.37], [2.05, 0.95, 0.4], 0.018, 8);
  stack.kit.rod(BRASS, [2.05, 0.95, 0.4], [2.8, 0.95, 0.4], 0.025, 8);
  stack.kit.place(new THREE.ConeGeometry(0.17, 0.35, 18, 1, true).rotateZ(Math.PI / 2), BRASS, [2.95, 0.95, 0.4]);
  for (const x of [2.3, 3.0]) stack.kit.rod(STEEL, [x, 0.35, 0.3], [x, 0.75, 0.3], 0.02);
  stack.sign({ at: [2.7, 0.18, 0.57], size: [0.9, 0.24], lines: ['1 x trombone. Do not ask.'], style: 'note', legs: false });

  return {
    obstacles: [[14.2, 16.2, 0.8], [7, 22.5, 1.9], [9.4, 21.5, 1]],
    // met(id) says whether that person has signed
    signed(met) {
      const town = (id) => world.sites.find((s) => s.id === id)?.name ?? 'Lander';
      sheet.write([['ELEVATOR TIE-IN: SIGN HERE', 1.3],
        ...people.map((p) => (met(p.id) ? `✓  ${p.name}` : `–  (${town(p.site)})`))]);
    },
  };
}

// ---------------------------------------------------------------------------
// Tether Head: the bakery, Juno's rocks, Rafe's wrench
function tether(place) {
  const shop = new Spot(place, -11, 15.5, 0.5), k = shop.kit;
  k.box(STEEL, [4.6, 0.2, 3.2], [0, 0.05, 0]).box(WHITE, [4.4, 2.6, 0.12], [0, 1.4, -1.45]);
  for (const s of [-1, 1]) k.box(WHITE, [0.12, 2.6, 2.9], [s * 2.14, 1.4, 0]).box(ORANGE, [0.16, 2.7, 0.16], [s * 2.14, 1.4, 1.45]);
  k.box(WOOD, [4.2, 0.95, 0.12], [0, 0.6, 1.42]).box(WOOD, [4.3, 0.08, 0.6], [0, 1.1, 1.3]).box(STEEL, [4.7, 0.16, 3.3], [0, 2.75, 0]);
  for (let i = 0; i < 9; i++) k.box(i % 2 ? WHITE : '#b3322b', [0.5, 0.04, 1.15], [(i - 4) * 0.5, 2.5, 1.95], [0.35, 0, 0]);
  // Oven, its chimney, and a great many empty shelves
  k.box(DARK, [1.2, 1.5, 0.8], [-1.35, 0.9, -0.95]).drum(STEEL, 0.16, 0.16, 1.6, [-1.35, 3.4, -0.95]).drum(STEEL, 0.26, 0.2, 0.15, [-1.35, 4.2, -0.95]);
  shop.lights.box('#ff8a3c', [0.7, 0.35, 0.04], [-1.35, 0.95, -0.54]).box(WARM, [3.9, 0.07, 0.07], [0, 2.6, 0.9]);
  for (const y of [1.2, 1.65, 2.1]) k.box(WOOD, [2.4, 0.05, 0.4], [0.75, y, -1.2]);
  // The loaf
  k.drum(WHITE, 0.3, 0.3, 0.04, [0.2, 1.3, 1.25]).drum(WHITE, 0.05, 0.12, 0.14, [0.2, 1.2, 1.25]);
  k.ball('#b56a2a', 0.2, [0.2, 1.43, 1.25], [1.35, 0.75, 0.8]);
  for (const d of [-0.12, 0, 0.12]) k.box('#e6b878', [0.03, 0.02, 0.2], [0.2 + d, 1.575 - Math.abs(d) * 0.15, 1.25], [0, 0.5, 0]);
  shop.sign({ at: [0, 3.2, 1.35], size: [3.2, 0.72], lines: ['BAKERY'], style: 'orange', legs: false });
  shop.sign({ at: [2.95, 0.95, 1.9], size: [0.9, 1.1], lines: [['TODAY', 1.2], '1 loaf', ['(it is taken)', 0.8]], style: 'chalk', tilt: -0.12 });
  shop.sign({ at: [-3.05, 1.2, 1.8], size: [1.15, 1.5], style: 'note', align: 'left', tilt: -0.08,
    lines: [['LOAF WAITING LIST', 1.15], '1. Juno', '2. Pell', '3. Rafe', '4. Rafe, again', '5. Bruno + crickets', '6. Adam (just curious)', '7. everyone at choir', '31. you'] });

  // Rocks for Juno's mother, and what is wrong with each of them
  const rocks = new Spot(place, 7.5, -12.5, -0.9);
  rocks.table(2.4, 0.7, 0.75, WOOD);
  ['#8b867e', '#6d6a66', '#a59f95', '#77736c'].forEach((c, i) =>
    rocks.kit.place(new THREE.DodecahedronGeometry(0.13 + (i % 2) * 0.05), c, [-0.9 + i * 0.6, 0.91, 0], [i, i * 2, 0]));
  rocks.sign({ at: [0, 0.6, 0.38], size: [2.2, 0.28], style: 'note', legs: false, lines: ['too rocky      too round      too grey      MAYBE?'] });

  // Dropped from thirty-four metres. It took its time.
  const wrench = new Spot(place, 5.5, 8.2, 0.7);
  wrench.kit.box(STEEL, [0.09, 0.05, 0.75], [0, 0.35, 0], [0.9, 0, 0]);
  for (const s of [-0.07, 0.07]) wrench.kit.box(STEEL, [0.06, 0.06, 0.16], [s, 0.64, 0.25], [0.9, 0, 0]);
  wrench.sign({ at: [0.75, 0.45, 0], size: [0.8, 0.4], lines: ['RAFE.', 'Is this yours?  I.V.'], style: 'note', tilt: -0.2 });
  return { obstacles: [[-11, 15.5, 2.7], [7.5, -12.5, 1.1]] };
}

// Lunch at the top of the tower, and the nine bolts Rafe has named on the way up.
// The tower in sites.js calls this with the deck's height and the ladder's path.
export function dressTower(place, { top, half, ladder }) {
  const deck = new Spot(place, 2.9, -2.6, 0, top);
  deck.table(1.2, 0.8, 0.72, ORANGE);
  deck.mug(-0.35, 0.75, 0.1).mug(0.3, 0.75, -0.2, '#2f7fb8');
  deck.kit.box('#b3322b', [0.4, 0.22, 0.24], [0.05, 0.86, 0.15]).rod(STEEL, [-0.08, 0.99, 0.15], [0.18, 0.99, 0.15], 0.015);
  deck.kit.drum('#3f9b6b', 0.07, 0.07, 0.32, [-0.45, 0.91, -0.2]);
  for (const [x, z] of [[-1, 0.2], [1, -0.1]]) deck.kit.drum(STEEL, 0.24, 0.2, 0.45, [x, 0.22, z]);
  const note = new Spot(place, -half + 0.5, -2.4, 1.2, top);
  note.sign({ at: [0, 1.0, 0], size: [1, 0.75], style: 'chalk', lines: [['LUNCH, 12:00', 1.1], 'bring your own sandwich', '(bread: see waiting list)'] });

  // Facing out from the edge, big enough to read from the ground
  const plate = new Spot(place, 0, half + 0.08, 0, top - 0.95);
  plate.sign({ at: [0, 0, 0], size: [5.4, 1.4], lines: [['MORGAN', 1.5], ['our tower on a mountain', 0.5]], style: 'orange', legs: false });

  ['Gerald', 'Big Susan', 'Susan', 'Doubtful', 'The Duke', 'Lefty', 'Lefty II', 'Pudding', 'Steve'].forEach((name, i) => {
    const t = (i + 1) / 10, side = i % 2 ? 1 : -1;
    const bolt = new Spot(place, side * 0.62, ladder.from[1] + (ladder.to[1] - ladder.from[1]) * t - 0.05, -side * 0.25, ladder.from[0] + (ladder.to[0] - ladder.from[0]) * t);
    bolt.kit.place(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 6).rotateX(Math.PI / 2), BRASS, [0, 0.17, 0.02]);
    bolt.kit.rod(STEEL, [-side * 0.35, 0, -0.03], [side * 0.2, 0, -0.03], 0.015);
    bolt.sign({ at: [0, 0, 0], size: [0.44, 0.17], lines: [name], style: 'note', legs: false });
  });
}

// ---------------------------------------------------------------------------
// The Dig: the cover story, the very short log, chess, tools and coffee
function dig(place) {
  new Spot(place, 5, 17.5, 0.1).sign({ at: [0, 1.35, 0], size: [1.7, 1], style: 'warning',
    lines: [['CLOSED', 1.5], 'DUE TO EPIDEMIC', ['please cough if asked', 0.6]] });
  new Spot(place, 2.7, 8.4, 0.15).sign({ at: [0, 0.9, 0], size: [1.1, 0.62], style: 'note', tilt: -0.25,
    lines: ['1 : 4 : 9', ['checked again: 1 : 4 : 9', 0.6], ['new ruler: 1 : 4 : 9', 0.6]] });
  new Spot(place, 11, 8.5, -0.4).sign({ at: [0, 1.25, 0], size: [1.2, 1.35], style: 'chalk', align: 'left',
    lines: [['THINGS IT HAS DONE', 1.1], 'Mon: nothing', 'Tue: nothing', 'Wed: nothing', 'Thu: nothing?', 'Fri: nothing (Theo was tired)'] });

  // Chess against the computer. White has a suspiciously easy win.
  const chess = new Spot(place, -10.5, 9.5, 0.6);
  chess.table(1, 1, 0.75, WOOD);
  for (let i = 0; i < 64; i++) {
    const c = i % 8, r = Math.floor(i / 8);
    chess.kit.box((c + r) % 2 ? '#3a2a1c' : '#e8dcc0', [0.1, 0.02, 0.1], [(c - 3.5) * 0.1, 0.79, (r - 3.5) * 0.1]);
  }
  const piece = (color, c, r, h) => chess.kit.drum(color, 0.02, 0.035, h, [(c - 3.5) * 0.1, 0.8 + h / 2, (r - 3.5) * 0.1], [0, 0, 0], 8).ball(color, 0.026, [(c - 3.5) * 0.1, 0.81 + h, (r - 3.5) * 0.1]);
  for (const [c, r, h] of [[0, 7, 0.1], [3, 7, 0.17], [4, 7, 0.19], [7, 7, 0.1], [1, 6, 0.07], [2, 6, 0.07], [5, 5, 0.12], [4, 4, 0.07], [6, 6, 0.07], [5, 2, 0.15]]) piece('#f2ecdc', c, r, h);
  for (const [c, r, h] of [[7, 0, 0.19], [6, 1, 0.07], [7, 1, 0.07]]) piece('#1c1c20', c, r, h);
  chess.kit.box(DARK, [0.6, 0.42, 0.08], [0, 1.05, -0.62], [-0.1, 0, 0]).rod(STEEL, [0, 0.75, -0.5], [0, 0.9, -0.62], 0.03).drum(STEEL, 0.22, 0.2, 0.45, [0, 0.22, 0.95]);
  chess.lights.ball('#ff3b26', 0.045, [0, 1.06, -0.57]);
  chess.sign({ at: [0.95, 0.8, 0.1], size: [0.75, 0.7], style: 'note', tilt: -0.15, lines: ['Theo: 212', 'Computer: 0', ['it says "well done"', 0.7]] });

  // Theo's tools, in an order only Theo understands
  const tools = new Spot(place, -12, 3, 1.1);
  tools.table(1.9, 0.7, 0.8);
  for (let i = 0; i < 11; i++) tools.kit.box(i % 3 ? STEEL : ORANGE, [0.05, 0.04, 0.12 + i * 0.035], [-0.8 + i * 0.16, 0.85, 0]);
  tools.kit.limb('#e6dcc4', [-0.4, 0.9, -0.28], [0.15, 0.9, -0.28], 0.03).ball('#e6dcc4', 0.06, [-0.43, 0.9, -0.28]).ball('#e6dcc4', 0.06, [0.18, 0.9, -0.28]); // a bone, for luck

  // Three mugs, put down facing the sunrise
  const coffee = new Spot(place, 12.5, 3, -1.2);
  coffee.kit.box(WHITE, [1.1, 0.5, 0.6], [0, 0.25, 0]);
  coffee.mug(-0.3, 0.5, 0.05).mug(0, 0.5, -0.1, ORANGE).mug(0.32, 0.5, 0.08, '#3f9b6b');
  return { obstacles: [[5, 17.5, 0.7], [11, 8.5, 0.6], [-10.5, 9.5, 1], [-12, 3, 1], [12.5, 3, 0.8]] };
}

// ---------------------------------------------------------------------------
// The Catapult: the line, the score, the vote, the jokes, and the potatoes
function catapult(place) {
  const line = new Spot(place, 0, 0);
  for (let i = 0; i < 9; i++) line.kit.box(i % 2 ? DARK : '#e8b31f', [1.2, 0.05, 0.3], [2.5 + i * 1.2, 0.03, 7.4]);
  new Spot(place, 1, 7.6, 0).sign({ at: [0, 1.1, 0], size: [1.1, 0.7], style: 'warning', lines: [['BEHIND THE LINE', 1], ['It throws things at Earth.', 0.6]] });
  const score = new Spot(place, 7.6, 10.2, -0.3).sign({ at: [0, 1.3, 0], size: [1.4, 1.05], style: 'chalk', lines: [''] });

  const vote = new Spot(place, -11, 4.5, 0.7);
  vote.table(0.9, 0.6, 0.8, WOOD);
  vote.kit.box(WHITE, [0.45, 0.4, 0.35], [0, 1.03, 0]).box(DARK, [0.25, 0.01, 0.04], [0, 1.235, 0]);
  vote.sign({ at: [1.15, 1.05, 0], size: [1.05, 1], style: 'note', lines: [['SHOULD WE VOTE', 1], ['ON THINGS?', 1], 'Yes: 6', 'No: 5', ['Recount: also by vote', 0.7]] });

  new Spot(place, -8.2, 6.2, 0.3).sign({ at: [0, 1.15, 0], size: [1.15, 1], style: 'paper', align: 'left',
    lines: [['JOKES BY ADAM', 1.2], 'Not funny: 2,950', 'Funny once: 1,061', 'Funny always: 1'] });

  const spuds = new Spot(place, -3.5, -2.5, 0.3);
  for (const [x, y, z] of [[-1, 0, 0], [0.1, 0, 0.1], [1.2, 0, -0.05], [-0.45, 0.62, 0], [0.7, 0.62, 0.05], [0.1, 1.24, 0]]) {
    spuds.kit.box(WOOD, [1, 0.5, 0.8], [x, y + 0.25, z]);
    for (let i = 0; i < 9; i++) spuds.kit.ball('#b08a55', 0.12, [x - 0.32 + (i % 3) * 0.32, y + 0.52, z - 0.24 + Math.floor(i / 3) * 0.24], [1.25, 0.8, 0.9]);
  }
  for (const [x, z] of [[2.1, 0.7], [-1.9, 0.9], [0.5, 1.1], [1.5, 1.2]]) spuds.kit.ball('#b08a55', 0.12, [x, 0.08, z], [1.25, 0.8, 0.9]);
  spuds.sign({ at: [-0.2, 0.95, 0.95], size: [1.1, 0.55], style: 'note', lines: [['FREE POTATOES', 1.2], 'Please. We are begging.'] });

  let cans = -1;
  return {
    obstacles: [[1, 7.6, 0.6], [7.6, 10.2, 0.8], [-10.6, 4.5, 1.2], [-8.2, 6.2, 0.6], [-3.5, -2.5, 1.9]],
    // The board really counts: one more for each can the track throws
    update(dt, time) {
      const now = Math.floor((time + 6.8) / 10);
      if (now === cans) return;
      cans = now;
      score.write([['THIS WEEK', 1], `Cans thrown: ${203 + cans}`, 'Ocean missed: 0']);
    },
  };
}

// ---------------------------------------------------------------------------
// The Last Forest: the leaf, the tomato, the card game, the first three, the soil
function forest(place) {
  const leaf = new Spot(place, 9.5, 17.5, -0.35);
  leaf.kit.drum(WHITE, 0.28, 0.34, 0.9, [0, 0.45, 0]).rod('#5a4029', [0, 0.9, 0], [0, 1.15, 0], 0.012);
  leaf.kit.place(new THREE.SphereGeometry(0.14, 12, 8), '#58a83c', [0.06, 1.24, 0], [0, 0, 0.7], [0.55, 1, 0.12]);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), new THREE.MeshBasicMaterial({ color: '#cfeee0', transparent: true, opacity: 0.16, depthWrite: false }));
  glass.position.y = 1.2;
  leaf.group.add(glass);
  leaf.sign({ at: [0.95, 0.85, 0], size: [1, 0.6], style: 'paper', lines: [['THIS IS A LEAF', 1.1], ['It is not switched on.', 0.8]], tilt: -0.15 });
  // Small boots, left in a row by a school trip
  for (let i = 0; i < 5; i++) for (const s of [0, 0.16]) leaf.kit.box(['#b3322b', '#2f7fb8', '#e8b31f', '#3f9b6b', '#8a5bb5'][i], [0.11, 0.13, 0.22], [-1.9 + i * 0.4 + s, 0.07, 1.1], [0, Math.sin(i * 3) * 0.15, 0]);

  const tomato = new Spot(place, -2.6, 13, 0.2);
  tomato.kit.drum('#a8552f', 0.3, 0.22, 0.4, [0, 0.2, 0]).rod('#4f9a3a', [0, 0.4, 0], [0.05, 1.15, 0], 0.02);
  for (let i = 0; i < 6; i++) tomato.kit.place(new THREE.SphereGeometry(0.13, 8, 6), '#4f9a3a', [Math.cos(i * 2.4) * 0.16, 0.55 + i * 0.1, Math.sin(i * 2.4) * 0.16], [0, i, 0.4], [1, 0.25, 0.6]);
  tomato.sign({ at: [0.8, 0.6, 0.1], size: [0.85, 0.55], style: 'note', lines: ['TOMATO', ['Tuesday. We all had some.', 0.65]], tilt: -0.15 });

  const cards = new Spot(place, -8.2, 16, 0.5);
  cards.table(0.9, 0.7, 0.5, WOOD);
  for (let i = 0; i < 5; i++) cards.kit.box(i === 2 ? '#f6f1e4' : '#b3322b', [0.11, 0.008, 0.16], [-0.28 + i * 0.14, 0.54, 0.15], [0, (i - 2) * 0.12, 0]);
  cards.kit.box('#b3322b', [0.11, 0.07, 0.16], [0.15, 0.57, -0.15]);
  for (const x of [-0.8, 0.8]) cards.kit.box(STEEL, [0.35, 0.3, 0.35], [x, 0.15, 0]);
  cards.sign({ at: [0, 0.78, -0.4], size: [0.55, 0.5], style: 'note', legs: false, lines: ['FOUR: 88', 'Bruno: 3'] });

  // The three who came before Four
  const three = new Spot(place, -12.5, 12.5, 0.6);
  for (let i = 0; i < 3; i++) three.kit.box('#b9b5ab', [0.42, 0.5, 0.3], [(i - 1) * 0.75, 0.24, 0]).box('#2f7fb8', [0.14, 0.14, 0.14], [(i - 1) * 0.75, 0.56, 0]);
  three.sign({ at: [0, 0.35, 0.55], size: [1.5, 0.34], style: 'brass', tilt: -0.5, legs: false, lines: ['ONE, TWO AND THREE', ['Good gardeners.', 0.8]] });

  // Bruno's one condition, delivered once everybody has signed
  const soil = new Spot(place, 2, 18.5, 0.2);
  for (const [x, y, t] of [[-0.35, 0.14, 0], [0.35, 0.14, 0.2], [0, 0.4, 0.1]]) soil.kit.place(new THREE.SphereGeometry(0.36, 14, 10), '#7b5233', [x, y, 0], [0, t, 0], [1, 0.45, 0.65]);
  soil.sign({ at: [1.1, 0.7, 0], size: [0.9, 0.6], style: 'orange', lines: ['SOIL', ['First delivery by elevator', 0.6]] });
  return {
    obstacles: [[9.5, 17.5, 0.8], [-2.6, 13, 0.6], [-8.2, 16, 0.9], [-12.5, 12.5, 1.2]],
    update(dt, time, progress) { soil.group.visible &&= progress === 1; },
  };
}

// ---------------------------------------------------------------------------
// Columbiad Landing: plaque, gift shop, poster, dogs, chickens, buttons, choir
function columbiad(place) {
  new Spot(place, 2, 7.06).sign({ at: [0, 1.22, 0], size: [1.2, 0.7], tilt: -0.5, style: 'brass', legs: false,
    lines: [['FIRED FROM FLORIDA', 1.2], 'Three gentlemen, two dogs,', 'some chickens. No brakes.'] });

  const shop = new Spot(place, -14, -3, 0.9);
  shop.sign({ at: [0, 3, 1.95], size: [2.4, 0.6], style: 'orange', legs: false, lines: ['GIFT SHOP'] });
  shop.sign({ at: [2, 1, 2.9], size: [1, 0.9], style: 'chalk', tilt: -0.12, lines: [['VISITORS', 1.1], ['THIS WEEK', 1.1], '1 lost', '1 you', '1 me'] });

  // The old film: a shell in the Moon's eye
  const film = new Spot(place, 10.5, 8, -0.5);
  const poster = film.sign({ at: [0, 1.5, 0], size: [1.3, 1.8], lines: [''] });
  drawPoster(poster.canvas);
  poster.map.needsUpdate = true;

  // Bowls for two dogs, and a brass hen
  const pets = new Spot(place, 7, 1.5, -0.8);
  for (const x of [-0.5, 0.3]) pets.kit.drum('#b3322b', 0.2, 0.26, 0.14, [x, 0.07, 0.5]).drum(DARK, 0.16, 0.16, 0.02, [x, 0.14, 0.5]);
  pets.kit.box(WHITE, [0.5, 0.5, 0.5], [1.3, 0.25, 0]).ball(BRASS, 0.2, [1.3, 0.7, 0], [1.25, 0.95, 0.85]).ball(BRASS, 0.1, [1.52, 0.93, 0]);
  pets.kit.place(new THREE.ConeGeometry(0.04, 0.1, 8), ORANGE, [1.64, 0.93, 0], [0, 0, -1.57]).box('#b3322b', [0.1, 0.08, 0.03], [1.52, 1.05, 0]).box(BRASS, [0.12, 0.25, 0.1], [1.06, 0.82, 0], [0, 0, 0.5]);
  pets.sign({ at: [-0.1, 0.6, 0], size: [1.3, 0.4], style: 'brass', lines: ['DIANA   and   SATELLITE', ['Good dogs. Very surprised.', 0.7]] });

  // Sunday's evidence so far
  const proof = new Spot(place, -11, 8.5, 0.6);
  proof.table(1, 0.6, 0.85, WOOD);
  for (const x of [-0.3, -0.12]) proof.kit.drum(BRASS, 0.055, 0.055, 0.02, [x, 0.9, 0.05]);
  proof.kit.place(new THREE.SphereGeometry(0.16, 10, 6), '#f4efe2', [0.2, 0.9, 0.05], [0, 0.6, 0], [1, 0.08, 0.28]);
  proof.sign({ at: [0, 1.15, -0.28], size: [0.95, 0.45], style: 'note', legs: false, lines: ['EVIDENCE', ['2 buttons, 1 feather', 0.8]] });

  // Choir practice
  const choir = new Spot(place, -8.5, 13.5, 0.3);
  for (let i = 0; i < 9; i++) {
    const a = -1.1 + (i / 8) * 2.2, x = Math.sin(a) * 2.3, z = -Math.cos(a) * 2.3 + 1.2;
    choir.kit.rod(STEEL, [x, -0.2, z], [x, 1.1, z], 0.02).place(new THREE.BoxGeometry(0.42, 0.32, 0.02), DARK, [x, 1.2, z], [0.4, -a + Math.PI, 0, 'YXZ']);
    choir.kit.place(new THREE.BoxGeometry(0.3, 0.24, 0.012), '#f3ead0', [x + Math.sin(a) * -0.015, 1.215, z + Math.cos(a) * 0.015], [-0.4, -a, 0, 'YXZ']);
  }
  choir.sign({ at: [3.4, 1.2, 0.6], size: [1.5, 1], style: 'paper', lines: [['CHOIR', 1.5], 'Thursdays, channel 4', ['All nine of us. Sing up.', 0.8]] });
  return { obstacles: [[10.5, 8, 0.8], [7.4, 1.2, 1.1], [-11, 8.5, 0.9], [-5.1, 13.1, 0.8], [-12, -0.7, 0.8]] };
}

function drawPoster(canvas) {
  const c = canvas.getContext('2d'), { width: W, height: H } = canvas;
  c.fillStyle = '#1f3342';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#f3ead0';
  for (let i = 0; i < 40; i++) c.fillRect((i * 137) % W, (i * 89) % (H * 0.7), 3, 3);
  const x = W / 2, y = H * 0.42, r = W * 0.36;
  const disc = (dx, dy, size, color, squash = 1) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x + dx * r, y + dy * r, size * r, size * r * squash, 0, 0, Math.PI * 2);
    c.fill();
  };
  disc(0, 0, 1, '#ece0a8');
  disc(-0.55, 0.5, 0.14, '#d3c387');
  disc(0.1, -0.72, 0.12, '#d3c387');
  disc(0.7, 0.3, 0.1, '#d3c387');
  disc(-0.36, -0.18, 0.17, '#fffbe8', 0.75);
  disc(-0.32, -0.16, 0.08, '#2b1c08');
  c.strokeStyle = '#2b1c08';
  c.lineWidth = r * 0.05;
  c.lineCap = 'round';
  const curve = (x0, y0, cx, cy, x1, y1) => {
    c.beginPath();
    c.moveTo(x + x0 * r, y + y0 * r);
    c.quadraticCurveTo(x + cx * r, y + cy * r, x + x1 * r, y + y1 * r);
    c.stroke();
  };
  curve(-0.58, -0.38, -0.4, -0.5, -0.18, -0.36);
  curve(0, -0.1, 0.12, 0.2, -0.06, 0.2);
  curve(-0.32, 0.56, 0, 0.36, 0.34, 0.52); // not pleased
  // The shell, arriving
  c.save();
  c.translate(x + 0.4 * r, y - 0.2 * r);
  c.rotate(0.75);
  c.fillStyle = '#b58a3c';
  c.beginPath();
  c.moveTo(-0.17 * r, -0.75 * r);
  c.lineTo(0.17 * r, -0.75 * r);
  c.lineTo(0.17 * r, -0.15 * r);
  c.quadraticCurveTo(0.12 * r, 0.1 * r, 0, 0.16 * r);
  c.quadraticCurveTo(-0.12 * r, 0.1 * r, -0.17 * r, -0.15 * r);
  c.fill();
  c.stroke();
  c.restore();
  c.fillStyle = '#f3ead0';
  c.textAlign = 'center';
  c.font = `700 ${W * 0.13}px Georgia, serif`;
  c.fillText('RIGHT IN', W / 2, H * 0.8);
  c.fillText('THE EYE', W / 2, H * 0.89);
  c.font = `400 ${W * 0.06}px Georgia, serif`;
  c.fillText('We are still sorry.', W / 2, H * 0.955);
}
