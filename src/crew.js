// Puts the people on the ground, runs conversations, and keeps count of who you
// have met. The count is saved in the browser, so it survives closing the page.
import * as THREE from 'three';
import { world } from './settings.js';
import { people } from './people.js';
import { heightAt } from './terrain.js';
import { Kit, suit } from './kit.js';

const SAVE = 'moon-landscape/met';
const $ = (id) => document.getElementById(id);

export class Crew {
  constructor(materials) {
    this.group = new THREE.Group();
    this.met = new Set(load());
    this.talking = null;
    const solid = materials.moonlit(new THREE.MeshLambertMaterial({ vertexColors: true }));
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    const marker = new THREE.SpriteMaterial({ color: '#ff9a2e', rotation: Math.PI / 4, toneMapped: false });

    this.people = people.map((info) => {
      const site = world.sites.find((s) => s.id === info.site) ?? { x: 0, z: 0 };
      const x = site.x + info.at[0], z = site.z + info.at[1];
      const body = new THREE.Group(), kit = new Kit(), lights = new Kit();
      ({ suit, terminal, drone })[info.looks ?? 'suit'](kit, info.trim, false, lights);
      body.add(kit.mesh(solid));
      if (lights.parts.length) body.add(lights.mesh(glow));
      body.position.set(x, heightAt(x, z), z);
      const light = new THREE.Sprite(marker);
      light.scale.setScalar(0.24);
      light.position.y = info.looks === 'drone' ? 1.6 : 2.4;
      body.add(light);
      this.group.add(body);
      const person = { ...info, x, z, body, light, visits: 0 };
      person.turn = body.rotation.y = this.facing(person, site.x, site.z) + Math.PI; // backs to their work
      return person;
    });
    this.obstacles = this.people.map(({ x, z }) => ({ x, z, r: 0.75 }));

    $('restart').addEventListener('click', () => {
      this.met.clear();
      this.save();
      this.refresh();
      $('restart').blur();
    });
    $('talk').addEventListener('click', () => this.next());
    this.refresh();
  }

  get progress() { return this.met.size / this.people.length; }
  get complete() { return this.met.size === this.people.length; }
  countAt(site) {
    const here = this.people.filter((p) => p.site === site);
    return { met: here.filter((p) => this.met.has(p.id)).length, of: here.length };
  }

  facing(person, x, z) { return Math.atan2(person.x - x, person.z - z); }

  nearest(x, z, reach) {
    let best = null, closest = reach;
    for (const p of this.people) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < closest) { best = p; closest = d; }
    }
    return best;
  }

  update(dt, time, x, z) {
    for (const p of this.people) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (p.looks !== 'terminal' && d < 14) {
        const off = THREE.MathUtils.euclideanModulo(this.facing(p, x, z) - p.body.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
        p.body.rotation.y += off * (1 - Math.exp(-4 * dt));
      }
      p.light.position.y = (p.looks === 'drone' ? 1.6 : 2.4) + Math.sin(time * 2.2 + p.x) * 0.06;
    }
    if (this.talking && Math.hypot(this.talking.x - x, this.talking.z - z) > 7) this.close();
  }

  // ---- Talking
  open(person) {
    this.talking = person;
    this.line = 0;
    this.isNew = !this.met.has(person.id);
    if (this.isNew) {
      this.lines = person.first;
      this.met.add(person.id);
      this.save();
      this.refresh();
    } else {
      const pool = this.complete && person.done ? person.done : person.again;
      this.lines = [pool[person.visits++ % pool.length]];
    }
    $('who').textContent = person.name;
    $('role').textContent = person.role;
    this.show();
    $('talk').hidden = false;
    beep(2525); // the tone that opened every Apollo radio call
  }

  show() {
    $('words').textContent = this.lines[this.line];
    $('more').textContent = this.line < this.lines.length - 1 ? 'Next' : 'Goodbye';
    $('count').textContent = this.lines.length > 1 ? `${this.line + 1} of ${this.lines.length}` : '';
  }

  next() {
    if (!this.talking) return;
    if (++this.line < this.lines.length) this.show();
    else this.close();
  }

  close() {
    if (!this.talking) return;
    const { name } = this.talking;
    this.talking = null;
    $('talk').hidden = true;
    beep(2475);
    if (!this.isNew) return;
    const left = this.people.length - this.met.size;
    say(left ? `${name} signed. ${left} ${left === 1 ? 'person' : 'people'} left to meet.`
      : 'Everyone has signed! The ribbon is coming down. Look north.', left ? 4 : 10);
  }

  // ---- Keeping count
  save() {
    try { localStorage.setItem(SAVE, JSON.stringify([...this.met])); } catch { /* private window: play on without saving */ }
  }

  refresh() {
    for (const p of this.people) p.light.visible = !this.met.has(p.id);
    $('met').textContent = `${this.met.size} of ${this.people.length}`;
    $('sites').replaceChildren(...[{ id: 'lander', name: 'Lander' }, ...world.sites].map((site) => {
      const { met, of } = this.countAt(site.id);
      const row = document.createElement('li');
      row.className = met === of ? 'all' : '';
      const dots = document.createElement('span');
      dots.className = 'dots';
      dots.setAttribute('aria-label', `${met} of ${of} met`);
      for (let i = 0; i < of; i++) dots.append(Object.assign(document.createElement('i'), { className: i < met ? 'on' : '' }));
      row.append(site.name, dots);
      return row;
    }));
    $('restart').hidden = !this.complete;
  }
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE));
    return Array.isArray(saved) ? saved.filter((id) => people.some((p) => p.id === id)) : [];
  } catch { return []; }
}

// A short message in the middle of the screen
let timer;
export function say(text, seconds = 4) {
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => $('toast').classList.remove('on'), seconds * 1000);
}

let audio;
function beep(pitch) {
  try {
    audio ??= new AudioContext();
    const tone = audio.createOscillator(), volume = audio.createGain(), t = audio.currentTime;
    tone.frequency.value = pitch;
    volume.gain.setValueAtTime(0, t);
    volume.gain.linearRampToValueAtTime(0.025, t + 0.01);
    volume.gain.setValueAtTime(0.025, t + 0.2);
    volume.gain.linearRampToValueAtTime(0, t + 0.22);
    tone.connect(volume).connect(audio.destination);
    tone.start(t);
    tone.stop(t + 0.25);
  } catch { /* no sound available */ }
}

// ---- People who are not people
function terminal(kit, trim, _, lights) {
  kit.box('#d9d7d0', [1.5, 1.9, 0.9], [0, 0.95, 0]).box('#34363b', [1.6, 0.2, 1], [0, 0.1, 0]);
  kit.box('#34363b', [1.2, 0.8, 0.1], [0, 1.4, -0.43]).box('#b9bbbd', [1.2, 0.1, 0.5], [0, 0.85, -0.6], [0.2, 0, 0]);
  kit.box(trim, [1.52, 0.08, 0.92], [0, 1.82, 0]).rod('#b9bbbd', [0.6, 1.9, 0.2], [0.6, 3, 0.2], 0.02);
  lights.box('#7dffb0', [0.12, 0.2, 0.02], [-0.25, 1.48, -0.49]).box('#7dffb0', [0.12, 0.2, 0.02], [0.25, 1.48, -0.49]);
  lights.box('#7dffb0', [0.6, 0.05, 0.02], [0, 1.18, -0.49]);
  for (let i = 0; i < 5; i++) lights.box(['#ffb02e', '#ff5a3c', '#7dffb0'][i % 3], [0.1, 0.03, 0.1], [-0.4 + i * 0.2, 0.92, -0.62], [0.2, 0, 0]);
}

function drone(kit, trim, _, lights) {
  kit.box('#d9d7d0', [0.75, 0.62, 0.5], [0, 0.72, 0]).box(trim, [0.77, 0.08, 0.52], [0, 0.95, 0]);
  for (const s of [-1, 1]) {
    kit.box('#85878a', [0.2, 0.4, 0.24], [s * 0.22, 0.25, 0]).box('#34363b', [0.28, 0.1, 0.42], [s * 0.22, 0.05, -0.04]);
  }
  kit.rod('#85878a', [0.38, 0.75, 0], [0.5, 0.6, -0.4], 0.04);
  kit.drum('#2f7fb8', 0.1, 0.12, 0.2, [0.5, 0.52, -0.46]).rod('#2f7fb8', [0.5, 0.5, -0.55], [0.5, 0.64, -0.72], 0.02);
  kit.box('#34363b', [0.46, 0.2, 0.04], [0, 0.74, -0.26]);
  lights.box('#bfe6ff', [0.1, 0.1, 0.02], [-0.1, 0.74, -0.29]).box('#bfe6ff', [0.1, 0.1, 0.02], [0.1, 0.74, -0.29]);
}
