// The rover: four wire wheels, two seats, and light gravity.
import * as THREE from 'three';
import { heightAt, WALK_RADIUS } from './terrain.js';
import { Kit, suit } from './kit.js';

const TOP_SPEED = 17, REVERSE = 5, BASE = 2.5, TRACK = 2.1, WHEEL = 0.43;
const GRAVITY = 8; // far more than the real Moon's 1.6: true moon jumps leave you drifting for ages
const { clamp } = THREE.MathUtils;

export class Rover {
  constructor(materials, { x, z, facing }) {
    this.position = new THREE.Vector3(x, heightAt(x, z), z);
    this.yaw = -THREE.MathUtils.degToRad(facing);
    this.speed = 0;
    this.lift = 0;       // vertical speed
    this.steer = 0;
    this.grounded = true;
    this.obstacle = { x, z, r: 1.9, rover: true }; // so you cannot walk through it
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';
    this.build(materials.moonlit(new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.update(0);
    this.group.rotation.set(...this.slopeAngles(), 'YXZ');
  }

  get x() { return this.position.x; }
  get z() { return this.position.z; }

  build(material) {
    const body = new Kit(), metal = '#b9bbbd', dark = '#34363b', gold = '#c8923a', orange = '#d4641f';
    body.box(metal, [1.5, 0.12, 3.1], [0, 0.62, 0]).box(dark, [1.3, 0.1, 2.6], [0, 0.52, 0]);
    for (const x of [-0.75, 0.75]) body.rod(metal, [x, 0.66, -1.6], [x, 0.66, 1.6], 0.05);
    for (const z of [-BASE / 2, BASE / 2]) {
      body.rod(dark, [-TRACK / 2, WHEEL, z], [TRACK / 2, WHEEL, z], 0.06);
      for (const s of [-1, 1]) {
        // Mudguards: an arc over each wheel
        for (let k = 0; k < 5; k++) {
          const a = -0.95 + k * 0.475;
          body.box(orange, [0.36, 0.03, 0.27], [(s * TRACK) / 2, WHEEL + Math.cos(a) * 0.56, z + Math.sin(a) * 0.56], [a, 0, 0]);
        }
      }
    }
    for (const x of [-0.4, 0.4]) {
      body.box(dark, [0.56, 0.08, 0.52], [x, 0.86, 0.25]).box(dark, [0.56, 0.62, 0.07], [x, 1.16, 0.52], [0.15, 0, 0]);
      body.rod(metal, [x, 0.66, 0.25], [x, 0.86, 0.25], 0.05);
    }
    body.box(metal, [0.5, 0.36, 0.28], [0, 1.02, -0.62], [-0.4, 0, 0]).rod(metal, [0, 0.66, -0.6], [0, 1, -0.6], 0.05);
    body.rod(dark, [0, 1.0, -0.2], [0, 1.22, -0.25], 0.03).rod(dark, [-0.12, 1.22, -0.25], [0.12, 1.22, -0.25], 0.035);
    body.box(gold, [1.3, 0.45, 0.6], [0, 0.92, 1.2]).box('#d9d7d0', [0.5, 0.35, 0.45], [-0.3, 1.32, 1.2]);
    body.rod(metal, [0.55, 0.9, 1.4], [0.55, 2.6, 1.4], 0.02);
    // The umbrella-shaped dish
    body.rod(metal, [0.62, 0.66, -1.4], [0.62, 1.95, -1.4], 0.035);
    body.place(new THREE.ConeGeometry(0.55, 0.2, 18, 1), gold, [0.62, 2.08, -1.4], [2.5, 0, 0]);
    for (const x of [-0.5, 0.35]) body.drum(dark, 0.13, 0.13, 0.14, [x, 0.8, -1.58], [Math.PI / 2, 0, 0]);
    this.group.add(body.mesh(material));

    const lamps = new Kit();
    for (const x of [-0.5, 0.35]) lamps.drum('#fff6dc', 0.1, 0.1, 0.02, [x, 0.8, -1.66], [Math.PI / 2, 0, 0]);
    lamps.box('#ff4a30', [0.2, 0.07, 0.02], [-0.5, 0.74, 1.62]).box('#ff4a30', [0.2, 0.07, 0.02], [0.5, 0.74, 1.62]);
    const lit = lamps.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }));
    lit.castShadow = false;
    this.group.add(lit);

    this.wheels = [];
    for (const z of [-BASE / 2, BASE / 2]) {
      for (const s of [-1, 1]) {
        const kit = new Kit();
        kit.place(new THREE.TorusGeometry(WHEEL - 0.09, 0.1, 8, 22).rotateY(Math.PI / 2).scale(1.5, 1, 1), '#85878a');
        kit.drum(gold, 0.12, 0.12, 0.2, [0, 0, 0], [0, 0, Math.PI / 2]);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          kit.rod(metal, [0, 0, 0], [0, Math.cos(a) * 0.32, Math.sin(a) * 0.32], 0.018);
          kit.box(dark, [0.26, 0.03, 0.1], [0, Math.cos(a) * (WHEEL - 0.01), Math.sin(a) * (WHEEL - 0.01)], [a, 0, 0]);
        }
        const wheel = kit.mesh(material);
        wheel.rotation.order = 'YXZ';
        wheel.position.set((s * TRACK) / 2, WHEEL, z);
        this.group.add(wheel);
        this.wheels.push(wheel);
      }
    }

    const you = new Kit();
    suit(you, '#f0a020', true);
    this.driver = you.mesh(material);
    this.driver.position.set(-0.4, 0.42, 0.2);
    this.driver.visible = false;
    this.group.add(this.driver);

    this.headlight = new THREE.SpotLight('#ffefcf', 420, 75, 0.55, 0.7);
    this.headlight.position.set(0, 1.1, -1.6);
    this.headlight.target.position.set(0, -0.8, -14);
    this.group.add(this.headlight, this.headlight.target);
  }

  groundUnder() {
    const { x, z } = this.position, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const at = (f, s) => heightAt(x + fx * f - fz * s, z + fz * f + fx * s);
    const front = (at(BASE / 2, -1) + at(BASE / 2, 1)) / 2, back = (at(-BASE / 2, -1) + at(-BASE / 2, 1)) / 2;
    const left = (at(BASE / 2, -1) + at(-BASE / 2, -1)) / 2, right = (at(BASE / 2, 1) + at(-BASE / 2, 1)) / 2;
    return { height: Math.max((front + back) / 2, heightAt(x, z) - 0.15), rise: (front - back) / BASE, lean: (right - left) / 2 };
  }

  slopeAngles() {
    const g = this.groundUnder();
    return [Math.atan(g.rise), this.yaw, Math.atan(g.lean)];
  }

  // input is empty when parked: { throttle: -1..1, steer: -1..1, brake }
  update(dt, { throttle = 0, steer = 0, brake = true } = {}, obstacles = []) {
    const p = this.position;
    const uphill = Math.max(0, this.groundUnder().rise * Math.sign(throttle));
    const target = brake ? 0 : throttle > 0 ? throttle * TOP_SPEED * clamp(1 - uphill, 0.35, 1) : throttle * REVERSE;
    const slowing = brake ? 3.2 : throttle === 0 ? 0.6 : Math.sign(throttle) !== Math.sign(this.speed) ? 2.2 : 0.9;
    if (this.grounded) this.speed += (target - this.speed) * (1 - Math.exp(-slowing * dt));
    if (Math.abs(this.speed) < 0.03 && target === 0) this.speed = 0;

    this.steer += (steer * 0.5 - this.steer) * (1 - Math.exp(-6 * dt));
    if (this.grounded) this.yaw -= clamp((this.speed / BASE) * Math.tan(this.steer), -0.95, 0.95) * dt;
    p.x -= Math.sin(this.yaw) * this.speed * dt;
    p.z -= Math.cos(this.yaw) * this.speed * dt;

    for (const o of obstacles) {
      if (o.rover || p.y < (o.bottom ?? -Infinity)) continue;
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), gap = o.r + 1.3;
      if (d < gap && d > 0.001) {
        p.x = o.x + (dx / d) * gap;
        p.z = o.z + (dz / d) * gap;
        // Head-on stops you; a glancing touch lets you slide past
        const ahead = Math.abs((-Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz) / d);
        this.speed *= Math.exp(-dt * 12 * ahead);
      }
    }
    const out = Math.hypot(p.x, p.z);
    if (out > WALK_RADIUS) { p.x *= WALK_RADIUS / out; p.z *= WALK_RADIUS / out; this.speed *= Math.exp(-dt * 3); }

    const ground = this.groundUnder().height;
    if (dt > 0) {
      if (this.grounded) {
        const rising = (ground - p.y) / dt;
        // Follow the ground, unless it drops away faster than we would fall
        if (rising < this.lift - GRAVITY * dt - 1.6) this.grounded = false;
        else { this.lift = clamp(rising, -6, 2); p.y = ground; }
      }
      if (!this.grounded) {
        this.lift -= GRAVITY * dt;
        p.y += this.lift * dt;
        if (p.y <= ground) { p.y = ground; this.lift = 0; this.grounded = true; }
      }
    }

    this.obstacle.x = p.x;
    this.obstacle.z = p.z;
    const [pitch, , roll] = this.slopeAngles(), r = this.group.rotation, ease = 1 - Math.exp(-(this.grounded ? 9 : 1.5) * dt);
    r.x += (pitch - r.x) * ease;
    r.z += (roll - r.z) * ease;
    r.y = this.yaw;
    this.group.position.copy(p);
    this.wheels.forEach((w, i) => {
      w.rotation.x -= (this.speed * dt) / WHEEL;
      if (i < 2) w.rotation.y = -this.steer;
    });
  }
}
