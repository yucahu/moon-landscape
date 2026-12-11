// The shape of the moon: one grid of heights that the 3D ground, the shadows,
// the walking and the map all read from.
import * as THREE from 'three';
import { look, world } from './settings.js';
import { makeNoise, makeRandom, smoothstep } from './noise.js';

const CELL = 2;                    // metres between grid points
const CELLS = 768;
const N = CELLS + 1;
export const SIZE = CELLS * CELL;  // metres across
const HALF = SIZE / 2;
export const WALK_RADIUS = 590;    // the ring of mountains starts here

// The line in Three.js's own lighting code where sunlight arrives
const SUN_HOOK = 'getDirectionalLightInfo( directionalLight, directLight );';

const heights = new Float32Array(N * N);

const az = THREE.MathUtils.degToRad(look.sunAzimuth);
const alt = THREE.MathUtils.degToRad(look.sunAltitude);
export const sunDirection = new THREE.Vector3(
  Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));

buildHeights();

export function heightAt(x, z) {
  const gx = Math.min(CELLS - 0.001, Math.max(0, (x + HALF) / CELL));
  const gz = Math.min(CELLS - 0.001, Math.max(0, (z + HALF) / CELL));
  const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz;
  const i = iz * N + ix;
  const a = heights[i] + (heights[i + 1] - heights[i]) * fx;
  const b = heights[i + N] + (heights[i + N + 1] - heights[i + N]) * fx;
  return a + (b - a) * fz;
}

function buildHeights() {
  const noise = makeNoise(world.seed);
  const random = makeRandom(world.seed + 1);

  // Rolling hills, from broad swells down to small lumps
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF;
      const wx = x + 40 * noise(x / 190 + 9, z / 190), wz = z + 40 * noise(x / 190, z / 190 + 31);
      let h = world.hillHeight * noise(wx / 270, wz / 270);
      h += world.hillHeight * 0.3 * noise(wx / 95 + 50, wz / 95);
      h += 1.3 * noise(x / 31, z / 31 + 70) + 0.35 * noise(x / 11, z / 11);

      for (const hill of world.hills) {
        const d = Math.hypot(x - hill.x, z - hill.z) / hill.r * (1 + 0.3 * noise(x / 70, z / 70 + 40));
        if (d < 2.6) h += hill.height * Math.exp(-d * d) * (1 + 0.12 * noise(x / 24, z / 24));
      }

      // A ring of mountains hides the edge of the world
      const r = Math.hypot(x, z) + 45 * noise(x / 160 + 80, z / 160);
      h += smoothstep(570, 720, r) * (105 + 55 * noise(x / 120, z / 120 + 12));
      heights[j * N + i] = h;
    }
  }

  // Craters: a few named ones, then hundreds where small is far commoner than large
  const craters = world.craters.map((c) => ({ ...c, depth: 0.3 }));
  for (let k = 0; k < 650; k++) {
    const r = Math.min(34, 3.2 / Math.pow(random() + 0.012, 0.55));
    const x = (random() - 0.5) * SIZE, z = (random() - 0.5) * SIZE;
    if (Math.hypot(x, z) < r * 2 + 16) continue; // keep the landing site clear
    craters.push({ x, z, r, depth: 0.1 + 0.22 * random() });
  }
  for (const c of craters) {
    const reach = c.r * 3;
    const first = (m) => Math.max(0, Math.ceil((m - reach + HALF) / CELL));
    const last = (m) => Math.min(CELLS, Math.floor((m + reach + HALF) / CELL));
    const rim = c.r * c.depth * 0.28, floor = c.r * c.depth;
    for (let j = first(c.z); j <= last(c.z); j++) {
      for (let i = first(c.x); i <= last(c.x); i++) {
        const dx = i * CELL - HALF - c.x, dz = j * CELL - HALF - c.z;
        const wobble = 1 + 0.12 * noise(dx / c.r * 1.3 + c.x, dz / c.r * 1.3 + c.z);
        const t = Math.hypot(dx, dz) / c.r * wobble;
        if (t < 1) heights[j * N + i] += -floor + (floor + rim) * t * t * (1.6 - 0.6 * t * t);
        else if (t < 2.6) heights[j * N + i] += rim * Math.exp(-(t - 1) * 2.6) * (1 - smoothstep(1.8, 2.6, t));
      }
    }
  }

  // Level the ground for the lander and each settlement
  for (const { x, z, flat, blend = flat + 24 } of [{ x: 0, z: 0, flat: 8, blend: 60 }, ...world.sites]) {
    const level = heightAt(x, z);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const d = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z);
        if (d < blend) heights[j * N + i] += (level - heights[j * N + i]) * (1 - smoothstep(flat, blend, d));
      }
    }
  }
}

// For every grid point, how high the land rises in the direction of the sun.
// Where that beats the sun's own height, the point is in shadow. This gives
// long hill shadows across the whole landscape for almost no cost per frame.
function buildHorizonTexture() {
  const flat = Math.hypot(sunDirection.x, sunDirection.z);
  const dx = sunDirection.x / flat, dz = sunDirection.z / flat;
  const sunTan = sunDirection.y / flat;
  const data = new Uint16Array(N * N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF, h = heights[j * N + i];
      let highest = -1;
      for (let d = CELL; d < 800; d = d * 1.06 + 0.6) {
        const px = x + dx * d, pz = z + dz * d;
        if (Math.abs(px) > HALF || Math.abs(pz) > HALF) break;
        const rise = (heightAt(px, pz) - h) / d;
        if (rise > highest) highest = rise;
      }
      data[j * N + i] = THREE.DataUtils.toHalfFloat(sunTan - highest);
    }
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.unpackAlignment = 1; // rows have an odd number of 2-byte values
  t.needsUpdate = true;
  return t;
}

// A tiling close-up texture of dust, pits and pebbles.
// Red and green hold the slope, blue holds light and dark patches.
function buildDustTexture(anisotropy) {
  const S = 512, wrap = S - 1;
  const noise = makeNoise(world.seed + 5), random = makeRandom(world.seed + 6);
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let v = 0;
      for (let p = 8, amp = 1; p <= 128; p *= 2, amp *= 0.56) v += amp * noise((x / S) * p, (y / S) * p, p);
      h[y * S + x] = v * 2.4;
    }
  }
  for (let k = 0; k < 190; k++) {
    const cx = Math.floor(random() * S), cy = Math.floor(random() * S);
    const r = 1.5 + 17 * Math.pow(random(), 7), sign = random() < 0.4 ? -0.8 : 1; // some are pebbles
    const R = Math.ceil(r * 1.8);
    for (let y = -R; y <= R; y++) {
      for (let x = -R; x <= R; x++) {
        const t = Math.hypot(x, y) / r;
        if (t > 1.8) continue;
        const v = t < 1 ? t * t * 1.25 - 1 : 0.25 * (1 - smoothstep(1, 1.8, t));
        h[((cy + y) & wrap) * S + ((cx + x) & wrap)] += v * r * 0.36 * sign;
      }
    }
  }
  const data = new Uint8Array(S * S * 4);
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 127.5 + 127.5)));
  const at = (x, y) => h[(y & wrap) * S + (x & wrap)];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      data[i] = byte((at(x + 1, y) - at(x - 1, y)) * 0.5);
      data[i + 1] = byte((at(x, y + 1) - at(x, y - 1)) * 0.5);
      data[i + 2] = byte(0.6 * noise((x / S) * 6, (y / S) * 6, 6) + 0.5 * noise((x / S) * 60, (y / S) * 60, 60));
      data[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

// Materials that know about the hill shadows. Anything standing on the moon
// should go through moonlit(), or it would shine in the dark side of a crater.
// DUSTY adds close-up dust. LUNAR adds the flat, chalky look of moon rock,
// which hardly darkens toward the distance.
export function makeGroundMaterials(anisotropy) {
  const uniforms = {
    uHorizon: { value: buildHorizonTexture() },
    uDust: { value: buildDustTexture(anisotropy) },
  };
  const moonlit = (m, defines = {}) => {
    m.defines = { ...m.defines, ...defines };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          vec4 wPos = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wPos = instanceMatrix * wPos;
          #endif
          vWorld = (modelMatrix * wPos).xyz;`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vWorld;
          uniform sampler2D uHorizon, uDust;
          float sunReaching(vec3 n, vec3 toEye, vec3 toSun) {
            vec2 uv = (vWorld.xz / ${CELL.toFixed(1)} + ${(CELLS / 2).toFixed(1)} + 0.5) / ${N.toFixed(1)};
            float lit = smoothstep(-0.012, 0.02, texture2D(uHorizon, uv).r);
            #ifdef LUNAR
              float chalk = 1.0 / (max(dot(n, toSun), 0.0) + max(dot(n, toEye), 0.0) + 0.35);
              float glow = 1.0 + 0.45 * pow(max(dot(toEye, toSun), 0.0), 12.0); // bright patch around your own shadow
              lit *= mix(1.0, chalk, 0.75) * glow;
            #endif
            return lit;
          }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          #ifdef DUSTY
          {
            // Three sizes, turned against each other so the tiling never shows
            const mat2 turnA = mat2(0.8, 0.6, -0.6, 0.8);
            const mat2 turnB = mat2(0.28, 0.96, -0.96, 0.28);
            float far = length(vViewPosition);
            vec3 a = texture2D(uDust, vWorld.xz / 5.3).rgb * 2.0 - 1.0;
            vec3 b = texture2D(uDust, turnA * vWorld.xz / 23.0).rgb * 2.0 - 1.0;
            vec3 c = texture2D(uDust, turnB * vWorld.xz / 117.0).rgb * 2.0 - 1.0;
            vec2 slope = a.xy * 0.42 * (1.0 - smoothstep(15.0, 70.0, far))
              + (b.xy * turnA) * 0.36 * (1.0 - smoothstep(90.0, 400.0, far))
              + (c.xy * turnB) * 0.22;
            normal = normalize(normal - (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz);
            diffuseColor.rgb *= 1.0 + 0.10 * a.z * (1.0 - smoothstep(10.0, 60.0, far)) + 0.14 * b.z + 0.22 * c.z;
          }
          #endif`)
        // Only sunlight is blocked by hills; lamps and headlights still work in the dark
        .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(SUN_HOOK,
          `${SUN_HOOK}\n directLight.color *= sunReaching(normal, normalize(vViewPosition), directLight.direction);`));
    };
    return m;
  };
  return {
    moonlit,
    ground: moonlit(new THREE.MeshLambertMaterial({ color: look.ground }), { DUSTY: '', LUNAR: '' }),
    rock: moonlit(new THREE.MeshLambertMaterial({ color: look.rock, flatShading: true }), { LUNAR: '' }),
  };
}

// The ground is cut into tiles so the graphics card can skip those behind you.
export function makeGround(material) {
  const group = new THREE.Group();
  const T = 96, V = T + 1;
  const index = new Uint16Array(T * T * 6);
  let n = 0;
  for (let j = 0; j < T; j++) {
    for (let i = 0; i < T; i++) {
      const a = j * V + i;
      index.set([a, a + V, a + 1, a + 1, a + V, a + V + 1], n);
      n += 6;
    }
  }
  const sharedIndex = new THREE.BufferAttribute(index, 1);
  const normal = new THREE.Vector3();
  for (let tz = 0; tz < CELLS / T; tz++) {
    for (let tx = 0; tx < CELLS / T; tx++) {
      const position = new Float32Array(V * V * 3), normals = new Float32Array(V * V * 3);
      for (let j = 0; j < V; j++) {
        for (let i = 0; i < V; i++) {
          const gi = tx * T + i, gj = tz * T + j, k = (j * V + i) * 3;
          position[k] = gi * CELL - HALF;
          position[k + 1] = heights[gj * N + gi];
          position[k + 2] = gj * CELL - HALF;
          const l = heights[gj * N + Math.max(0, gi - 1)], r = heights[gj * N + Math.min(CELLS, gi + 1)];
          const u = heights[Math.max(0, gj - 1) * N + gi], d = heights[Math.min(CELLS, gj + 1) * N + gi];
          normal.set(l - r, 2 * CELL, u - d).normalize().toArray(normals, k);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setIndex(sharedIndex);
      g.setAttribute('position', new THREE.BufferAttribute(position, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      const mesh = new THREE.Mesh(g, material);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  return group;
}
