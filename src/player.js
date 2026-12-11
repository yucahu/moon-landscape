// Walking, jumping and climbing in one-sixth gravity, with keys or touch.
import * as THREE from 'three';
import { world } from './settings.js';
import { heightAt, WALK_RADIUS } from './terrain.js';
import { Looking } from './looking.js';

const EYE = 1.7, GRAVITY = 1.62, WALK = 4, RUN = 11, JUMP = 2.3;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = THREE.MathUtils.clamp;

export class Player {
  constructor(camera, canvas, obstacles) {
    this.camera = camera;
    this.obstacles = obstacles;
    this.position = new THREE.Vector3(world.start.x, heightAt(world.start.x, world.start.z), world.start.z);
    this.velocity = new THREE.Vector3();
    this.yaw = -THREE.MathUtils.degToRad(world.start.facing);
    this.pitch = 0.07;
    this.grounded = true;
    this.stride = 0;
    this.lookedAt = 0;      // when you last moved the view yourself
    this.still = false;     // true while talking
    this.keys = new Set();
    this.stick = { x: 0, y: 0 };
    this.onFirstMove = () => {};
    this.onLookStop = () => {};
    this.climbing = false;
    camera.rotation.order = 'YXZ';
    this.listen(canvas);
  }

  get heading() { return -this.yaw; }

  turn(dx, dy, speed) {
    this.lookedAt = performance.now();
    this.yaw -= dx * speed;
    this.pitch = clamp(this.pitch - dy * speed, -1.45, 1.45);
  }

  listen(canvas) {
    this.looking = new Looking(canvas, (dx, dy, speed) => this.turn(dx, dy, speed), () => this.onLookStop());

    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (/^(Key[WASD]$|Arrow)/.test(e.code)) {
        this.onFirstMove();
        // Setting off also switches looking back on, so no extra click is needed
        if (!e.repeat && !this.looking.active) this.looking.start();
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    // Touch: drag the left half of the screen to walk, the right half to look
    const fingers = new Map();
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') {
        this.looking.start(e.clientX, e.clientY);
        return;
      }
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, walks: e.clientX < innerWidth / 2 });
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      if (f.walks) {
        this.stick.x = clamp((e.clientX - f.x) / 60, -1, 1);
        this.stick.y = clamp((e.clientY - f.y) / 60, -1, 1);
        this.onFirstMove();
      } else {
        this.turn(e.clientX - f.x, e.clientY - f.y, 0.004);
        f.x = e.clientX;
        f.y = e.clientY;
      }
    });
    const lift = (e) => {
      if (fingers.get(e.pointerId)?.walks) this.stick.x = this.stick.y = 0;
      fingers.delete(e.pointerId);
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
  }

  // What is underfoot: the moon, or the tower's top deck if you are up there
  groundAt(x, z) {
    const d = this.deck;
    if (d && this.position.y > d.y - 0.6 && Math.abs(x - d.x) <= d.half && Math.abs(z - d.z) <= d.half) return d.y;
    return heightAt(x, z);
  }

  get onDeck() { return !!this.deck && this.grounded && Math.abs(this.position.y - this.deck.y) < 0.05; }

  // ---- The ladder. `climbed` is how many metres up it you are.
  grabLadder(fromTop) {
    const l = this.ladder;
    this.climbing = true;
    this.climbed = fromTop ? l.top.y - l.foot.y - 0.1 : 0;
    this.grabbed = performance.now();
    this.lookedAt = 0;
    this.velocity.set(0, 0, 0);
  }

  climb(dt) {
    const l = this.ladder, p = this.position, height = l.top.y - l.foot.y;
    const move = clamp(this.down('KeyW', 'ArrowUp') - this.down('KeyS', 'ArrowDown') - this.stick.y, -1, 1);
    this.climbed += move * (this.down('ShiftLeft', 'ShiftRight') ? 6.5 : 3.6) * dt;
    this.stride += Math.abs(move) * dt * 4;
    const fromTop = this.climbed > height / 2;
    if (performance.now() - this.grabbed < 900) this.easeView(0, fromTop ? -0.25 : 0.3, 1 - Math.exp(-6 * dt));

    if (this.climbed >= height && move > 0) { // step onto the deck
      this.climbing = false;
      this.grounded = true;
      p.set(l.top.x, this.deck.y, this.deck.z + this.deck.half - 0.9);
    } else if (this.climbed <= 0 && move < 0) { // step off at the bottom
      this.climbing = false;
      p.set(l.foot.x, heightAt(l.foot.x, l.foot.z + 0.8), l.foot.z + 0.8);
    } else if (this.down('Space') && this.climbed > 0.5) { // let go
      this.climbing = this.grounded = false;
      this.velocity.set(0, 0, 1.6);
    } else {
      this.climbed = clamp(this.climbed, 0, height);
      p.lerpVectors(l.foot, l.top, this.climbed / height);
      p.z += 0.55;
    }
    const sway = calm.matches ? 0 : Math.sin(this.stride * 2) * 0.03;
    this.camera.position.set(p.x + sway, p.y + EYE, p.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  // 1 if any of these keys is held, otherwise 0
  down(...codes) { return codes.some((c) => this.keys.has(c)) ? 1 : 0; }

  // Swing the view gently toward a direction, unless you have just looked elsewhere
  easeView(yaw, pitch, amount) {
    if (performance.now() - this.lookedAt < 1500) return;
    this.yaw += (THREE.MathUtils.euclideanModulo(yaw - this.yaw + Math.PI, Math.PI * 2) - Math.PI) * amount;
    this.pitch += (pitch - this.pitch) * amount;
  }

  // The same keys and touch stick, read as a steering wheel and pedals
  get driving() {
    return {
      throttle: clamp(this.down('KeyW', 'ArrowUp') - this.down('KeyS', 'ArrowDown') - this.stick.y, -1, 1),
      steer: clamp(this.down('KeyD', 'ArrowRight') - this.down('KeyA', 'ArrowLeft') + this.stick.x, -1, 1),
      brake: !!this.down('Space'),
    };
  }

  update(dt) {
    if (this.climbing) return this.climb(dt);
    const down = (...codes) => (this.still ? 0 : this.down(...codes));
    const p = this.position, v = this.velocity;

    this.yaw += (down('ArrowLeft') - down('ArrowRight')) * 1.6 * dt;

    let side = this.still ? 0 : down('KeyD') - down('KeyA') + this.stick.x;
    let ahead = this.still ? 0 : down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') - this.stick.y;
    const push = Math.hypot(side, ahead);
    if (push > 1) { side /= push; ahead /= push; }
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const dx = -sin * ahead + cos * side, dz = -cos * ahead - sin * side;

    // Climbing is slower than walking on the flat
    const climb = this.groundAt(p.x + dx, p.z + dz) - this.groundAt(p.x, p.z);
    const speed = (down('ShiftLeft', 'ShiftRight') ? RUN : WALK) * clamp(1 - climb * 0.9, 0.2, 1);
    const grip = 1 - Math.exp(-dt * (this.grounded ? 6 : 0.8)); // little control in mid-air
    v.x += (dx * speed - v.x) * grip;
    v.z += (dz * speed - v.z) * grip;
    p.x += v.x * dt;
    p.z += v.z * dt;

    // The railing: walking cannot take you off the deck, but jumping can
    const onDeck = this.onDeck;
    if (onDeck) {
      const d = this.deck, edge = d.half - 0.4;
      p.x = clamp(p.x, d.x - edge, d.x + edge);
      p.z = clamp(p.z, d.z - edge, d.z + edge);
    }

    for (const o of this.obstacles) {
      if (p.y > (o.top ?? Infinity) || p.y < (o.bottom ?? -Infinity)) continue;
      const ox = p.x - o.x, oz = p.z - o.z, d = Math.hypot(ox, oz);
      if (d < o.r && d > 0.001) {
        p.x = o.x + (ox / d) * o.r;
        p.z = o.z + (oz / d) * o.r;
      }
    }
    const out = Math.hypot(p.x, p.z);
    if (out > WALK_RADIUS) { p.x *= WALK_RADIUS / out; p.z *= WALK_RADIUS / out; }

    let jumped = false;
    if (this.grounded && down('Space')) { v.y = JUMP; jumped = true; }
    v.y -= GRAVITY * dt;
    p.y += v.y * dt;
    const ground = this.groundAt(p.x, p.z);
    const stuck = this.grounded && !jumped && p.y - ground < 0.3; // follow the ground downhill
    this.grounded = p.y <= ground || stuck;
    if (this.grounded) { p.y = ground; v.y = 0; }

    const pace = Math.hypot(v.x, v.z);
    if (this.grounded) this.stride += pace * dt * 1.5;
    const bob = calm.matches ? 0 : Math.sin(this.stride * 2) * 0.05 * Math.min(1, pace / WALK);
    this.camera.position.set(p.x, p.y + EYE + bob, p.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
}
