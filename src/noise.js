// Small seeded random and noise helpers, so the moon is the same every visit.

export function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 2D gradient noise, roughly -1..1. Pass a period (max 256) to make it tile.
export function makeNoise(seed) {
  const random = makeRandom(seed);
  const perm = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  const gx = new Float32Array(256), gy = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const a = random() * Math.PI * 2;
    gx[i] = Math.cos(a);
    gy[i] = Math.sin(a);
  }
  const mod = (n, m) => ((n % m) + m) % m;
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const dot = (ix, iy, dx, dy) => {
    const g = perm[(perm[ix] + iy) & 255];
    return gx[g] * dx + gy[g] * dy;
  };

  return (x, y, period = 256) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const x0 = mod(xi, period), x1 = mod(xi + 1, period);
    const y0 = mod(yi, period), y1 = mod(yi + 1, period);
    const u = fade(fx), v = fade(fy);
    const a = dot(x0, y0, fx, fy), b = dot(x1, y0, fx - 1, fy);
    const c = dot(x0, y1, fx, fy - 1), d = dot(x1, y1, fx - 1, fy - 1);
    const top = a + (b - a) * u, bottom = c + (d - c) * u;
    return (top + (bottom - top) * v) * 1.5;
  };
}

export const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
