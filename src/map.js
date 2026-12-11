// The corner map: a tinted contour chart of the same ground you are walking on.
import { map as theme, world } from './settings.js';
import { heightAt, WALK_RADIUS } from './terrain.js';

const SPAN = 1280;      // metres shown, edge to edge
const LETTERS = 'ABCDEFGH';
const SQUARES = LETTERS.length;
const PIXELS = 1024;

// Grid square such as "D5" for a position
export function gridSquare(x, z) {
  const n = (m) => Math.min(SQUARES - 1, Math.max(0, Math.floor((m / SPAN + 0.5) * SQUARES)));
  return LETTERS[n(x)] + (n(z) + 1);
}

export class ChartMap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.font = getComputedStyle(canvas).fontFamily;
    this.sheet = drawSheet();
    this.trail = [];
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.size = this.canvas.clientWidth;
    this.canvas.width = this.canvas.height = Math.round(this.size * this.dpr);
    if (this.last) this.draw(...this.last);
  }

  // heading is in radians, clockwise from north. rover is its position, or null
  // while you are driving it. finished(id) says if you have met everyone at a site.
  draw(x, z, heading, rover, finished) {
    this.last = [x, z, heading, rover, finished];
    const { ctx, size: S } = this;
    const at = (m) => (m / SPAN + 0.5) * S;
    const big = S > 420;

    const end = this.trail.at(-1);
    if (!end || Math.hypot(end[0] - x, end[1] - z) > 4) {
      this.trail.push([x, z]);
      if (this.trail.length > 3000) this.trail.shift();
    }

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.sheet, 0, 0, S, S);

    // Grid
    ctx.strokeStyle = theme.ink;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let i = 1; i < SQUARES; i++) {
      const p = (i / SQUARES) * S;
      ctx.moveTo(p, 0); ctx.lineTo(p, S);
      ctx.moveTo(0, p); ctx.lineTo(S, p);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const label = (text, px, py, pt, weight = 600) => {
      ctx.font = `${weight} ${pt}px ${this.font}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(246,238,214,.8)';
      ctx.strokeText(text, px, py);
      ctx.fillStyle = theme.ink;
      ctx.fillText(text, px, py);
    };
    const inset = big ? 12 : 8, gridSize = big ? 14 : 11;
    const roomy = S > 200; // on a phone there is only space for the picture; tap to enlarge
    for (let i = 0; roomy && i < SQUARES; i++) {
      const p = ((i + 0.5) / SQUARES) * S;
      label(LETTERS[i], p, inset, gridSize, 400);
      label(String(i + 1), inset, p, gridSize, 400);
    }
    if (big) {
      for (const c of [...world.craters, ...world.hills]) {
        const shared = world.sites.some((s) => Math.hypot(s.x - c.x, s.z - c.z) < 40);
        label(c.name, at(c.x), at(c.z) + (shared ? 24 : 0), 14, 400);
      }
    }

    // Settlements: an open circle, filled in once you have met everyone there
    for (const s of world.sites) {
      ctx.beginPath();
      ctx.arc(at(s.x), at(s.z), big ? 7 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = finished(s.id) ? theme.ink : '#fff';
      ctx.fill();
      ctx.lineWidth = big ? 2.5 : 1.75;
      ctx.strokeStyle = theme.ink;
      ctx.stroke();
      if (roomy) label(big ? s.name : s.short, at(s.x), at(s.z) - (big ? 19 : 12), big ? 17 : 12, 700);
    }

    // Lander
    const middle = at(0), q = big ? 6 : 4;
    ctx.fillStyle = ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 1;
    ctx.fillRect(middle - q / 2, middle - q / 2, q, q);
    ctx.strokeRect(middle - q, middle - q, q * 2, q * 2);
    if (big) label('Lander', middle, middle - 16, 14);

    // Where you have been
    ctx.strokeStyle = theme.you;
    ctx.lineWidth = big ? 2 : 1.25;
    ctx.beginPath();
    ctx.moveTo(at(this.trail[0][0]), at(this.trail[0][1]));
    for (const [tx, tz] of this.trail) ctx.lineTo(at(tx), at(tz));
    ctx.lineTo(at(x), at(z));
    ctx.stroke();

    // The parked rover
    if (rover) {
      const r = big ? 5 : 3.5;
      ctx.fillStyle = theme.you;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(at(rover.x) - r, at(rover.z) - r, r * 2, r * 2);
      ctx.stroke();
      ctx.fill();
      if (big) label('Rover', at(rover.x) + 28, at(rover.z) + 1, 14);
    }

    // Where you are and which way you face
    const k = big ? 1.5 : 1;
    ctx.save();
    ctx.translate(at(x), at(z));
    ctx.rotate(heading);
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = theme.you;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 34 * k, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -9 * k);
    ctx.lineTo(6 * k, 6 * k);
    ctx.lineTo(0, 3 * k);
    ctx.lineTo(-6 * k, 6 * k);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
}

// Draw tint, hill shading and contour lines once; every update reuses the picture.
function drawSheet() {
  const c = document.createElement('canvas');
  c.width = c.height = PIXELS;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(PIXELS, PIXELS);
  const step = SPAN / PIXELS, last = PIXELS - 1;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const tints = theme.tints.map(rgb), ink = rgb(theme.ink);

  const h = new Float32Array(PIXELS * PIXELS), walkable = [];
  for (let j = 0; j < PIXELS; j++) {
    for (let i = 0; i < PIXELS; i++) {
      const x = (i + 0.5) * step - SPAN / 2, z = (j + 0.5) * step - SPAN / 2;
      const v = h[j * PIXELS + i] = heightAt(x, z);
      if (Math.hypot(x, z) < WALK_RADIUS - 60) walkable.push(v);
    }
  }
  // Spread the colours over the ground you can reach, not the mountains around it
  const sorted = Float32Array.from(walkable).sort();
  const low = sorted[Math.floor(sorted.length * 0.02)], high = sorted[Math.floor(sorted.length * 0.98)];

  for (let j = 0; j < PIXELS; j++) {
    for (let i = 0; i < PIXELS; i++) {
      const v = h[j * PIXELS + i];
      const dx = (h[j * PIXELS + Math.min(last, i + 1)] - h[j * PIXELS + Math.max(0, i - 1)]) / (2 * step);
      const dz = (h[Math.min(last, j + 1) * PIXELS + i] - h[Math.max(0, j - 1) * PIXELS + i]) / (2 * step);

      const t = Math.min(0.9999, Math.max(0, (v - low) / (high - low))) * (tints.length - 1);
      const a = tints[t | 0], b = tints[(t | 0) + 1], f = t - (t | 0);
      const shade = Math.min(1.12, Math.max(0.62, 1 + (dx + dz) * 0.55)); // lit from the north-west, as maps are

      // Distance in pixels to the nearest contour; every fifth one is heavier
      const slope = Math.hypot(dx, dz) * step + 0.02;
      const n = Math.round(v / theme.contourEvery);
      const away = Math.abs(v - n * theme.contourEvery) / slope;
      const heavy = n % 5 === 0;
      const line = Math.max(0, Math.min(1, (heavy ? 1.5 : 0.95) - away)) * (heavy ? 0.7 : 0.38);

      const o = (j * PIXELS + i) * 4;
      for (let k = 0; k < 3; k++) {
        const base = (a[k] + (b[k] - a[k]) * f) * shade;
        img.data[o + k] = base + (ink[k] - base) * line;
      }
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
