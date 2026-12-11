import * as THREE from 'three';
import { look, world } from './settings.js';
import { heightAt, makeGround, makeGroundMaterials, sunDirection } from './terrain.js';
import { makeAstronautShadow, makeLander, makeRocks, makeSky } from './objects.js';
import { ChartMap, gridSquare } from './map.js';
import { Player } from './player.js';
import { Rover } from './rover.js';
import { makeCamp, makeSites } from './sites.js';
import { Crew, say } from './crew.js';

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(look.sky);
const camera = new THREE.PerspectiveCamera(look.fieldOfView, 1, 0.12, 5000);

// Light
const sun = new THREE.DirectionalLight(look.sunColor, look.sunStrength);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(Math.min(2048, renderer.capabilities.maxTextureSize));
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 500 });
sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(look.shadowFill, look.ground, look.shadowFillStrength));

// World
const materials = makeGroundMaterials(renderer.capabilities.getMaxAnisotropy());
const rocks = makeRocks(materials.rock);
const astronaut = makeAstronautShadow();
const sky = makeSky();
const sites = makeSites(materials);
const camp = makeCamp(materials);
const crew = new Crew(materials);
const rover = new Rover(materials, world.rover);
scene.add(makeGround(materials.ground), rocks.group, makeLander(), astronaut, sky, crew.group, rover.group);
scene.add(camp.group, ...sites.map((s) => s.group));

// One lamp serves every settlement: it moves to whichever is nearest
const lamp = new THREE.PointLight('#fff', 0, 60);
scene.add(lamp);

const obstacles = [{ x: 0, z: 0, r: 4.9 }, rover.obstacle, ...crew.obstacles, ...camp.obstacles, ...sites.flatMap((s) => s.obstacles), ...rocks.solid];
const player = new Player(camera, canvas, obstacles);
player.onFirstMove = () => document.querySelectorAll('.help').forEach((p) => p.classList.add('done'));
player.onLookStop = () => say('Click, or start walking, to look around again.', 3);
const tower = sites.find((s) => s.ladder);
player.ladder = tower.ladder;
player.deck = tower.deck;
const chart = new ChartMap($('chart'));

const toggleMap = () => $('map').classList.toggle('big');
$('map').addEventListener('click', toggleMap);
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyM') toggleMap();
  if (e.code === 'KeyE') interact();
});
$('prompt').addEventListener('click', () => { interact(); $('prompt').blur(); });

// ---- Pressing E: talk, climb into the rover, or climb out
let driving = false, toldHowToDrive = false, toldHowToClimb = false;

function choices() {
  if (crew.talking || player.climbing) return null;
  if (driving) return Math.abs(rover.speed) < 3 ? { text: 'Get out', go: leaveRover } : null;
  const { x, y, z } = player.position, { foot, top } = player.ladder;
  if (player.onDeck) return Math.hypot(x - top.x, z - top.z) < 1.9 ? { text: 'Climb down', go: () => climbLadder(true) } : null;
  if (Math.hypot(x - foot.x, z - foot.z) < 2.2 && y < foot.y + 3) return { text: 'Climb the tower', go: () => climbLadder(false) };
  const person = crew.nearest(x, z, 3.8);
  if (person) return { text: `Talk to ${person.name}`, go: () => crew.open(person) };
  if (Math.hypot(rover.x - x, rover.z - z) < 4) return { text: 'Drive the rover', go: enterRover };
  return null;
}

function interact() {
  if (crew.talking) crew.next();
  else choices()?.go();
}

function climbLadder(fromTop) {
  player.grabLadder(fromTop);
  if (!toldHowToClimb) say(matchMedia('(pointer: coarse)').matches ? 'Drag up or down on the left to climb.' : 'W to climb, S to go down, Shift to hurry, Space to let go.', 6);
  toldHowToClimb = true;
}

function enterRover() {
  driving = rover.driver.visible = true;
  astronaut.visible = false;
  player.yaw = rover.yaw;
  player.pitch = -0.15;
  if (!toldHowToDrive) say(matchMedia('(pointer: coarse)').matches ? 'Drag on the left to drive and steer.' : 'W and S to drive, A and D to steer, Space to brake.', 6);
  toldHowToDrive = true;
}

function leaveRover() {
  driving = rover.driver.visible = false;
  astronaut.visible = true;
  rover.speed = 0;
  // Step down on the left
  const x = rover.x - Math.cos(rover.yaw) * 2.3, z = rover.z + Math.sin(rover.yaw) * 2.3;
  player.position.set(x, heightAt(x, z), z);
  player.velocity.set(0, 0, 0);
  player.grounded = true;
  player.pitch = 0;
}

// Ride behind the rover, swinging round to follow it
const behind = new THREE.Vector3();
function chase(dt) {
  player.position.copy(rover.position);
  if (Math.abs(rover.speed) > 1) player.easeView(rover.yaw, -0.15, 1 - Math.exp(-2.2 * dt));
  camera.rotation.set(player.pitch, player.yaw, 0);
  camera.getWorldDirection(behind);
  camera.position.copy(rover.position).addScaledVector(behind, -7.5);
  camera.position.y += 1.9;
  camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 0.7);
}

// ---- The info panel. The moon waits while it is open.
const info = $('info');
let wasLooking = false;
function openInfo() {
  wasLooking = player.looking.active;
  player.looking.release();
  player.keys.clear();
  info.showModal();
}
$('info-open').addEventListener('click', () => { $('info-open').blur(); openInfo(); });
$('info-close').addEventListener('click', () => info.close());
info.addEventListener('click', (e) => { // a click on the dark area around the panel
  const box = info.getBoundingClientRect();
  if (e.target === info && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)) info.close();
});
info.addEventListener('close', () => { if (wasLooking) player.looking.start(); });
// Runs before every other key handler, so nothing walks or talks behind the panel
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const toggle = e.code === 'KeyI' && !e.repeat;
  if (info.open) {
    e.stopImmediatePropagation();
    if (toggle) info.close();
  } else if (toggle) openInfo();
}, true);

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// Rock and lander shadows are only drawn near you. Move that area in steps
// rather than every frame, so shadow edges do not shimmer.
const shadowCentre = new THREE.Vector3(Infinity, 0, 0);
function followWithShadows() {
  if (shadowCentre.distanceTo(player.position) < 10) return;
  shadowCentre.copy(player.position);
  sun.target.position.copy(shadowCentre);
  sun.position.copy(shadowCentre).addScaledVector(sunDirection, 250);
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function updateReadout() {
  const { x, y, z } = player.position;
  chart.draw(x, z, player.heading, driving ? null : rover, (id) => { const c = crew.countAt(id); return c.met === c.of; });
  $('grid').textContent = `Square ${gridSquare(x, z)}`;
  $('range').textContent = `${Math.round(Math.hypot(x, z))} m from lander`;
  const degrees = THREE.MathUtils.euclideanModulo(Math.round(THREE.MathUtils.radToDeg(player.heading)), 360);
  $('heading').textContent = `${String(degrees).padStart(3, '0')}° ${COMPASS[Math.round(degrees / 45) % 8]}`;
  const choice = choices();
  $('prompt').hidden = !choice;
  if (choice) $('action').textContent = choice.text;

  const near = sites.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b));
  lamp.position.set(...near.lamp.at).add(near.group.position);
  lamp.color.set(near.lamp.color);
  lamp.intensity = near.lamp.power;

  const up = Math.round(y - heightAt(0, 0));
  $('elevation').textContent = `${up > 0 ? '+' : up < 0 ? '−' : ''}${Math.abs(up)} m`;
}

let before = performance.now(), sinceReadout = 1, time = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, Math.max(0, (now - before) / 1000));
  before = now;
  if (!info.open) step(dt);
  renderer.render(scene, camera);
});

let signatures = -1;
function step(dt) {
  time += dt;
  player.looking.update(dt);
  if (crew.met.size !== signatures) {
    signatures = crew.met.size;
    camp.signed((id) => crew.met.has(id));
  }
  rover.update(dt, driving ? player.driving : undefined, obstacles);
  if (driving) chase(dt);
  else {
    const friend = crew.talking;
    player.still = !!friend;
    if (friend) player.easeView(crew.facing(friend, player.position.x, player.position.z) + Math.PI, -0.05, 1 - Math.exp(-5 * dt));
    player.update(dt);
  }
  crew.update(dt, time, player.position.x, player.position.z);
  for (const s of sites) {
    s.showNear(player.position.x, player.position.z);
    s.update(dt, time, crew.progress);
  }
  followWithShadows();

  astronaut.position.copy(player.position);
  astronaut.rotation.y = player.yaw;
  astronaut.userData.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(player.stride + i * Math.PI) * 0.45; });
  sky.position.copy(camera.position);

  sinceReadout += dt;
  if (sinceReadout > 0.08) { updateReadout(); sinceReadout = 0; }
}

// Handy for poking at the scene from the browser console while learning
if (import.meta.env.DEV) Object.assign(window, { THREE, scene, camera, player, renderer, rover, crew, sites, step, interact, choices });
