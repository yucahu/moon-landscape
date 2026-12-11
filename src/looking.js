// Looking around with the mouse.
//
// Games normally "lock" the mouse: the pointer vanishes and only its movement
// counts. Browsers may refuse that (some embedded ones always do) or take it
// back, for example when you press Esc or switch windows. So there are two ways
// to look, and we fall back from one to the other without you having to notice:
//   locked: the normal way
//   free:   the view follows the visible pointer, and keeps turning while the
//           pointer rests near the edge of the window
import * as THREE from 'three';

const EDGE = 0.14;        // how much of the window counts as "near the edge"
const EDGE_SPEED = 900;   // how fast it turns there, as pixels of movement a second

export class Looking {
  constructor(canvas, turn, onStop) {
    this.canvas = canvas;
    this.turn = turn;
    this.active = false;
    this.pointer = null;  // last place the free pointer was seen
    this.wasLocked = false;

    document.addEventListener('pointerlockchange', () => {
      const locked = this.locked;
      if (this.wasLocked && !locked) { this.stop(); onStop(); }
      this.wasLocked = locked;
      this.pointer = null;
    });
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.active && !this.locked) { this.stop(); onStop(); }
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || !this.active) return;
      if (this.locked) {
        // Windows sometimes reports one huge false jump; ignore those
        if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) this.turn(e.movementX, e.movementY, 0.0021);
        return;
      }
      if (this.pointer) this.turn(e.clientX - this.pointer.x, e.clientY - this.pointer.y, 0.003);
      this.pointer = { x: e.clientX, y: e.clientY };
    });
    // Forget the pointer when it leaves, so the view neither spins on nor jumps
    document.documentElement.addEventListener('pointerleave', () => { this.pointer = null; });
    addEventListener('blur', () => { this.pointer = null; });
  }

  get locked() { return document.pointerLockElement === this.canvas; }

  // Called by a click or a movement key. Looking works from this moment on,
  // whether or not the browser agrees to lock the mouse.
  start(x, y) {
    if (!this.active && x !== undefined) this.pointer = { x, y };
    this.active = true;
    this.canvas.classList.add('looking');
    if (this.locked) return;
    this.request(true);
  }

  request(again) {
    const refused = () => {
      // Just after Esc, browsers say no for about a second. Ask once more.
      if (again) setTimeout(() => { if (this.active && !this.locked) this.request(false); }, 1400);
    };
    try { this.canvas.requestPointerLock()?.catch?.(refused); } catch { refused(); }
  }

  // Let go of the mouse on purpose, without the "click to look again" hint
  release() {
    this.wasLocked = false;
    if (this.locked) document.exitPointerLock();
    this.stop();
  }

  stop() {
    this.active = false;
    this.pointer = null;
    this.canvas.classList.remove('looking');
  }

  update(dt) {
    if (!this.active || this.locked || !this.pointer) return;
    // 0 in the middle of the window, rising to 1 at the very edge
    const push = (v, size) => {
      const t = (v / size) * 2 - 1, start = 1 - EDGE * 2;
      return Math.sign(t) * THREE.MathUtils.clamp((Math.abs(t) - start) / (1 - start), 0, 1) ** 2;
    };
    const x = push(this.pointer.x, innerWidth), y = push(this.pointer.y, innerHeight) * 0.5;
    if (x || y) this.turn(x * EDGE_SPEED * dt, y * EDGE_SPEED * dt, 0.0021);
  }
}
