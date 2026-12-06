/**
 * Wave 18D — World 03 Nature batch (final 6, all `nature`, #22C55E):
 *   procedural-scattering · biome-ecotope-rules · tree-growth-models-space-colonization-l-systems ·
 *   leaf-litter · terrain-blending-objects-into-ground · erosion-hydrology
 *
 * Every scene runs a REAL procedural system on the CPU/GPU (Poisson-disk scattering, Whittaker-style
 * ecotope rules, an attractor-guided L-system with da Vinci tapering, density-field leaf litter,
 * a world-height terrain-blend shader and a hydraulic droplet erosion simulation) and owns / disposes
 * every GPU resource it creates.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { registerDiorama3DScene } from './registry';
import type { Diorama3DSceneContext } from './registry';

const ACCENT = '#22C55E';
const DEG = Math.PI / 180;

// ───────────────────────────── shared helpers ─────────────────────────────

type Disposable = { dispose(): void };

function createTracker() {
  const items: Disposable[] = [];
  return {
    add<T extends Disposable>(o: T): T {
      items.push(o);
      return o;
    },
    disposeAll() {
      for (const i of items) i.dispose();
      items.length = 0;
    },
  };
}
type Tracker = ReturnType<typeof createTracker>;

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
function smooth(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash2(ix: number, iz: number): number {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  let xf = x - xi;
  let zf = z - zi;
  xf = xf * xf * (3 - 2 * xf);
  zf = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);
  return lerp(lerp(a, b, xf), lerp(c, d, xf), zf);
}
function fbm(x: number, z: number, oct = 4): number {
  let a = 0.5;
  let s = 0;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x, z);
    n += a;
    x = x * 2.03 + 17.3;
    z = z * 2.03 - 9.1;
    a *= 0.5;
  }
  return s / n;
}
function hash3(x: number, y: number, z: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

function paintHex(g: THREE.BufferGeometry, hex: number, vary = 0): THREE.BufferGeometry {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = vary ? 1 + (hash3(i, i * 0.37, 1.3) - 0.5) * vary : 1;
    arr[i * 3] = c.r * k;
    arr[i * 3 + 1] = c.g * k;
    arr[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const g = mergeGeometries(flat, false);
  parts.forEach((p) => p.dispose());
  flat.forEach((p) => p.dispose());
  if (!g) throw new Error('mergeGeometries failed');
  return g;
}

/** Regular (N×N) height grid, y = 0. Positions span [-size/2, size/2] on XZ. */
function makeGrid(T: Tracker, N: number, size: number): THREE.BufferGeometry {
  const pos = new Float32Array(N * N * 3);
  const nor = new Float32Array(N * N * 3);
  const uv = new Float32Array(N * N * 2);
  const col = new Float32Array(N * N * 3);
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const i = iz * N + ix;
      pos[i * 3] = (ix / (N - 1) - 0.5) * size;
      pos[i * 3 + 2] = (iz / (N - 1) - 0.5) * size;
      nor[i * 3 + 1] = 1;
      uv[i * 2] = ix / (N - 1);
      uv[i * 2 + 1] = iz / (N - 1);
    }
  }
  const idx = new Uint32Array((N - 1) * (N - 1) * 6);
  let k = 0;
  for (let iz = 0; iz < N - 1; iz++) {
    for (let ix = 0; ix < N - 1; ix++) {
      const a = iz * N + ix;
      const b = a + 1;
      const c = a + N;
      const d = c + 1;
      idx[k++] = a;
      idx[k++] = c;
      idx[k++] = b;
      idx[k++] = b;
      idx[k++] = c;
      idx[k++] = d;
    }
  }
  const g = T.add(new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

/** Write heights (already scaled) into the grid and rebuild central-difference normals. */
function applyHeights(g: THREE.BufferGeometry, N: number, size: number, h: ArrayLike<number>) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const step = size / (N - 1);
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const i = iz * N + ix;
      pos.setY(i, h[i]);
      const hl = h[iz * N + Math.max(ix - 1, 0)];
      const hr = h[iz * N + Math.min(ix + 1, N - 1)];
      const hd = h[Math.max(iz - 1, 0) * N + ix];
      const hu = h[Math.min(iz + 1, N - 1) * N + ix];
      const dx = (Math.min(ix + 1, N - 1) - Math.max(ix - 1, 0)) * step;
      const dz = (Math.min(iz + 1, N - 1) - Math.max(iz - 1, 0)) * step;
      let nx = (hl - hr) / dx;
      let nz = (hd - hu) / dz;
      const inv = 1 / Math.sqrt(nx * nx + 1 + nz * nz);
      nx *= inv;
      nz *= inv;
      nor.setXYZ(i, nx, inv, nz);
    }
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
  g.computeBoundingSphere();
  g.computeBoundingBox();
}

function sampleGrid(h: ArrayLike<number>, N: number, size: number, x: number, z: number): number {
  const fx = clamp((x / size + 0.5) * (N - 1), 0, N - 1.001);
  const fz = clamp((z / size + 0.5) * (N - 1), 0, N - 1.001);
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  const tx = fx - ix;
  const tz = fz - iz;
  const i = iz * N + ix;
  return lerp(lerp(h[i], h[i + 1], tx), lerp(h[i + N], h[i + N + 1], tx), tz);
}

/** Diorama side walls hanging from the terrain edge down to `bottomY`. */
function makeSkirt(T: Tracker, scene: THREE.Scene, N: number, bottomY: number, hex: number) {
  const edges: number[][] = [[], [], [], []];
  for (let i = 0; i < N; i++) {
    edges[0].push(i);
    edges[1].push((N - 1) * N + i);
    edges[2].push(i * N);
    edges[3].push(i * N + N - 1);
  }
  const verts = new Float32Array(4 * 2 * N * 3);
  const idx: number[] = [];
  edges.forEach((_, k) => {
    const base = k * 2 * N;
    for (let i = 0; i < N - 1; i++) {
      const t0 = base + i;
      const t1 = base + i + 1;
      const b0 = base + N + i;
      const b1 = base + N + i + 1;
      idx.push(t0, b0, t1, t1, b0, b1);
    }
  });
  const geo = T.add(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(idx);
  const mat = T.add(new THREE.MeshStandardMaterial({ color: hex, roughness: 1, side: THREE.DoubleSide }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  const update = (terrainPos: THREE.BufferAttribute) => {
    const a = geo.attributes.position as THREE.BufferAttribute;
    edges.forEach((e, k) => {
      const base = k * 2 * N;
      e.forEach((ti, i) => {
        a.setXYZ(base + i, terrainPos.getX(ti), terrainPos.getY(ti), terrainPos.getZ(ti));
        a.setXYZ(base + N + i, terrainPos.getX(ti), bottomY, terrainPos.getZ(ti));
      });
    });
    a.needsUpdate = true;
    geo.computeVertexNormals();
  };
  return { mesh, update };
}

function makeInst(
  T: Tracker,
  scene: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  cap: number,
  opts: { cast?: boolean; receive?: boolean } = {}
): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, mat, cap);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
  m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  m.count = 0;
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? true;
  m.frustumCulled = false;
  scene.add(m);
  T.add(m);
  return m;
}
function flushInst(m: THREE.InstancedMesh, count: number) {
  m.count = count;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
}

function setupSun(
  ctx: Diorama3DSceneContext,
  o: {
    pos: THREE.Vector3;
    color?: number;
    intensity: number;
    extent: number;
    mapSize?: number;
    sky: number;
    ground: number;
    hemiI: number;
    bg: number;
    fog?: [number, number];
  }
) {
  ctx.scene.environment = null;
  ctx.floorGrid.visible = false;
  ctx.hemi.color.set(o.sky);
  ctx.hemi.groundColor.set(o.ground);
  ctx.hemi.intensity = o.hemiI;
  const k = ctx.keyLight;
  k.position.copy(o.pos);
  k.color.set(o.color ?? 0xfff1dc);
  k.intensity = o.intensity;
  k.castShadow = true;
  k.shadow.mapSize.set(o.mapSize ?? 2048, o.mapSize ?? 2048);
  const c = k.shadow.camera;
  c.left = -o.extent;
  c.right = o.extent;
  c.top = o.extent;
  c.bottom = -o.extent;
  c.near = 1;
  c.far = o.pos.length() + o.extent * 2.2;
  c.updateProjectionMatrix();
  k.shadow.bias = -0.0005;
  k.shadow.normalBias = 0.04;
  ctx.scene.background = new THREE.Color(o.bg);
  if (o.fog) ctx.scene.fog = new THREE.Fog(o.bg, o.fog[0], o.fog[1]);
}

function makePineGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.05, 0.08, 0.5, 6);
  trunk.translate(0, 0.25, 0);
  parts.push(paintHex(trunk, 0x5a3d22));
  const tiers: Array<[number, number, number, number]> = [
    [0.55, 0.9, 0.85, 0x2a6234],
    [0.42, 0.8, 1.3, 0x2f6b3a],
    [0.3, 0.7, 1.7, 0x37784a],
  ];
  for (const [r, h, y, col] of tiers) {
    const c = new THREE.ConeGeometry(r, h, 8, 1);
    c.translate(0, y, 0);
    parts.push(paintHex(c, col, 0.12));
  }
  return mergeParts(parts);
}

function makeBoulderGeo(detail = 1, squash = 0.78): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const s = 0.8 + 0.4 * hash3(x * 2.3, y * 2.3, z * 2.3);
    p.setXYZ(i, x * s, y * s * squash, z * s);
  }
  g.computeVertexNormals();
  return g;
}

function colorAt(c: THREE.Color, hex: number, k = 1) {
  c.set(hex);
  c.multiplyScalar(k);
  return c;
}

// ═══════════════════════════ 1 · PROCEDURAL SCATTERING ═══════════════════════════

const MEADOW_N = 97;
const MEADOW_S = 18;

function meadowHeight(x: number, z: number): number {
  let h = (fbm(x * 0.17 + 3.1, z * 0.17 - 1.7, 4) - 0.45) * 3.0 + 1.0;
  h += 3.9 * smooth(0.0, 1.35, x * 0.9 + z * 0.43 - 4.2); // cliff band
  const k = Math.hypot(x + 4.6, z - 3.4);
  h += 1.1 * Math.exp(-(k * k) / 5.0); // knoll
  return h;
}
/** Winding dirt trail used as an exclusion mask. */
function trailDist(x: number, z: number): number {
  return Math.abs(x - (-1.6 + 1.5 * Math.sin(z * 0.38 + 0.4)));
}

interface Prop {
  x: number;
  y: number;
  z: number;
  type: number; // 0 boulder · 1 pine · 2 flower
  s: number;
  rot: number;
  r: number; // spacing radius
  bad: boolean;
  slopeBad: boolean;
}
const SPACING = [0.6, 0.5, 0.28];

registerDiorama3DScene('procedural-scattering', {
  meta: {
    code: 'SCENE · PROCEDURAL SCATTERING',
    title: 'ALPINE MEADOW · POISSON vs WHITE NOISE',
    hint: 'Toggle OFF for white-noise clumps & cliff clips — slide Min Spacing & Max Slope — X-Ray shows exclusion rings',
    accent: ACCENT,
  },
  orbit: { radius: 17.5, targetY: 1.4, theta: 0.7, phi: 1.0 },
  setup(ctx) {
    const T = createTracker();
    setupSun(ctx, {
      pos: new THREE.Vector3(8, 12, 6),
      intensity: 2.6,
      extent: 13,
      sky: 0xcfe3ff,
      ground: 0x4b5b34,
      hemiI: 0.85,
      bg: 0xa9c9e6,
      fog: [28, 70],
    });

    const geo = makeGrid(T, MEADOW_N, MEADOW_S);
    const H = new Float32Array(MEADOW_N * MEADOW_N);
    for (let iz = 0; iz < MEADOW_N; iz++) {
      for (let ix = 0; ix < MEADOW_N; ix++) {
        H[iz * MEADOW_N + ix] = meadowHeight(
          (ix / (MEADOW_N - 1) - 0.5) * MEADOW_S,
          (iz / (MEADOW_N - 1) - 0.5) * MEADOW_S
        );
      }
    }
    applyHeights(geo, MEADOW_N, MEADOW_S, H);
    const slopeDeg = new Float32Array(MEADOW_N * MEADOW_N);
    {
      const nor = geo.attributes.normal as THREE.BufferAttribute;
      for (let i = 0; i < slopeDeg.length; i++) slopeDeg[i] = Math.acos(clamp(nor.getY(i), -1, 1)) / DEG;
    }
    const terrainMat = T.add(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    const terrain = new THREE.Mesh(geo, terrainMat);
    terrain.receiveShadow = true;
    ctx.scene.add(terrain);
    const skirt = makeSkirt(T, ctx.scene, MEADOW_N, -0.6, 0x3b2c1c);
    skirt.update(geo.attributes.position as THREE.BufferAttribute);

    const slopeAt = (x: number, z: number) => {
      const ix = clamp(Math.round((x / MEADOW_S + 0.5) * (MEADOW_N - 1)), 0, MEADOW_N - 1);
      const iz = clamp(Math.round((z / MEADOW_S + 0.5) * (MEADOW_N - 1)), 0, MEADOW_N - 1);
      return slopeDeg[iz * MEADOW_N + ix];
    };
    const heightAt = (x: number, z: number) => sampleGrid(H, MEADOW_N, MEADOW_S, x, z);

    // terrain colours (normal / X-Ray slope-rejection map)
    const cA = new THREE.Color();
    const cB = new THREE.Color();
    const writeColors = (xray: boolean, slopeLimit: number) => {
      const col = geo.attributes.color as THREE.BufferAttribute;
      for (let iz = 0; iz < MEADOW_N; iz++) {
        for (let ix = 0; ix < MEADOW_N; ix++) {
          const i = iz * MEADOW_N + ix;
          const x = (ix / (MEADOW_N - 1) - 0.5) * MEADOW_S;
          const z = (iz / (MEADOW_N - 1) - 0.5) * MEADOW_S;
          const n = fbm(x * 0.9, z * 0.9, 3);
          colorAt(cA, 0x4c8a38).lerp(colorAt(cB, 0x86a844), n);
          cA.multiplyScalar(0.8 + 0.3 * n);
          const sl = slopeDeg[i];
          cA.lerp(colorAt(cB, 0x77736c, 0.9 + 0.2 * n), smooth(34, 52, sl));
          cA.lerp(colorAt(cB, 0xa88b5a), (1 - smooth(0.35, 0.75, trailDist(x, z))) * 0.8);
          if (xray) {
            cA.multiplyScalar(0.4);
            if (sl > slopeLimit) {
              cA.lerp(colorAt(cB, 0xff2418), 0.55 + 0.4 * smooth(slopeLimit, slopeLimit + 14, sl));
            }
          }
          col.setXYZ(i, cA.r, cA.g, cA.b);
        }
      }
      col.needsUpdate = true;
    };

    // candidate pool for Poisson / rule-based scattering (type-priority order: big first)
    const pool = (() => {
      const r = rng(1234);
      const arr: Array<{ x: number; z: number; type: number; s: number; rot: number }> = [];
      for (let i = 0; i < 2700; i++) {
        const u = r();
        arr.push({
          x: (r() * 2 - 1) * 8.5,
          z: (r() * 2 - 1) * 8.5,
          type: u < 0.022 ? 0 : u < 0.3 ? 1 : 2,
          s: r(),
          rot: r() * Math.PI * 2,
        });
      }
      return arr.sort((a, b) => a.type - b.type);
    })();

    const finalize = (props: Prop[], slopeLimit: number) => {
      // spacing-violation detection via spatial hash + union-find → clump count
      const cell = 1.4;
      const grid = new Map<number, number[]>();
      const key = (cx: number, cz: number) => (cx + 64) * 256 + (cz + 64);
      props.forEach((p, i) => {
        const k = key(Math.floor(p.x / cell), Math.floor(p.z / cell));
        const l = grid.get(k);
        if (l) l.push(i);
        else grid.set(k, [i]);
      });
      const parent = props.map((_, i) => i);
      const find = (a: number): number => (parent[a] === a ? a : (parent[a] = find(parent[a])));
      let overlaps = 0;
      props.forEach((p, i) => {
        p.bad = false;
      });
      props.forEach((p, i) => {
        const cx = Math.floor(p.x / cell);
        const cz = Math.floor(p.z / cell);
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            const l = grid.get(key(cx + dx, cz + dz));
            if (!l) continue;
            for (const j of l) {
              if (j <= i) continue;
              const q = props[j];
              if (Math.hypot(p.x - q.x, p.z - q.z) < p.r + q.r) {
                overlaps++;
                p.bad = true;
                q.bad = true;
                parent[find(i)] = find(j);
              }
            }
          }
        }
      });
      const sizes = new Map<number, number>();
      props.forEach((p, i) => {
        if (!p.bad) return;
        const f = find(i);
        sizes.set(f, (sizes.get(f) ?? 0) + 1);
      });
      let cliff = 0;
      props.forEach((p) => {
        p.slopeBad = p.type !== 0 ? slopeAt(p.x, p.z) > slopeLimit : slopeAt(p.x, p.z) > slopeLimit + 28;
        if (p.slopeBad) {
          cliff++;
          p.bad = true;
        }
      });
      return { overlaps, clumps: sizes.size, cliff };
    };

    const scatterPoisson = (minDist: number, slopeLimit: number): Prop[] => {
      const cell = 1.3;
      const grid = new Map<number, Prop[]>();
      const key = (cx: number, cz: number) => (cx + 64) * 256 + (cz + 64);
      const out: Prop[] = [];
      for (const c of pool) {
        const sl = slopeAt(c.x, c.z);
        const y = heightAt(c.x, c.z);
        const td = trailDist(c.x, c.z);
        // rule set: slope, altitude & exclusion mask (trail)
        if (c.type === 0 && sl > slopeLimit + 28) continue;
        if (c.type === 1 && (sl > slopeLimit || y > 3.9 || td < 0.75)) continue;
        if (c.type === 2 && (sl > slopeLimit * 0.8 || y > 3.0 || td < 0.5)) continue;
        const R = SPACING[c.type] * minDist;
        const cx = Math.floor(c.x / cell);
        const cz = Math.floor(c.z / cell);
        let ok = true;
        for (let dx = -2; dx <= 2 && ok; dx++) {
          for (let dz = -2; dz <= 2 && ok; dz++) {
            const l = grid.get(key(cx + dx, cz + dz));
            if (!l) continue;
            for (const q of l) {
              const extra = c.type !== q.type && (c.type === 0 || q.type === 0) ? 0.1 * minDist : 0;
              if (Math.hypot(c.x - q.x, c.z - q.z) < R + q.r + extra) {
                ok = false;
                break;
              }
            }
          }
        }
        if (!ok) continue;
        const p: Prop = { x: c.x, y, z: c.z, type: c.type, s: c.s, rot: c.rot, r: R, bad: false, slopeBad: false };
        out.push(p);
        const k = key(cx, cz);
        const l = grid.get(k);
        if (l) l.push(p);
        else grid.set(k, [p]);
      }
      return out;
    };

    const scatterWhite = (count: number, minDist: number): Prop[] => {
      const r = rng(777);
      const out: Prop[] = [];
      for (let i = 0; i < count; i++) {
        const u = r();
        const type = u < 0.022 ? 0 : u < 0.3 ? 1 : 2;
        const x = (r() * 2 - 1) * 8.5;
        const z = (r() * 2 - 1) * 8.5;
        out.push({
          x,
          z,
          y: heightAt(x, z),
          type,
          s: r(),
          rot: r() * Math.PI * 2,
          r: SPACING[type] * minDist,
          bad: false,
          slopeBad: false,
        });
      }
      return out;
    };

    // instanced props
    const boulderGeo = T.add(makeBoulderGeo(1));
    const pineGeo = T.add(makePineGeo());
    const flowerGeo = T.add(
      mergeParts([
        paintHex(new THREE.CylinderGeometry(0.012, 0.014, 0.22, 4).translate(0, 0.11, 0), 0x3f8a2e),
        paintHex(new THREE.SphereGeometry(0.065, 6, 4).translate(0, 0.25, 0), 0xffffff),
      ])
    );
    const solid = T.add(new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }));
    const vcol = T.add(new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true }));
    const CAP = 1300;
    const boulders = makeInst(T, ctx.scene, boulderGeo, solid, CAP);
    const pines = makeInst(T, ctx.scene, pineGeo, vcol, CAP);
    const flowers = makeInst(T, ctx.scene, flowerGeo, vcol, CAP, { cast: false });
    const ringGeo = T.add(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2));
    const ringMat = T.add(
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.95,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );
    const rings = makeInst(T, ctx.scene, ringGeo, ringMat, CAP, { cast: false, receive: false });
    rings.renderOrder = 6;
    rings.visible = false;

    const dummy = new THREE.Object3D();
    const tmpC = new THREE.Color();
    const FLOWERS = [0xffd23f, 0xff6fa5, 0xf5f5f5, 0xa78bfa, 0xff8a3d];
    const writeProps = (props: Prop[]) => {
      let nb = 0;
      let np = 0;
      let nf = 0;
      props.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rot, 0);
        if (p.type === 0) {
          const sc = 0.38 + 0.34 * p.s;
          dummy.position.y -= 0.1;
          dummy.scale.set(sc * 1.1, sc, sc * (0.85 + 0.3 * p.s));
          dummy.updateMatrix();
          boulders.setMatrixAt(nb, dummy.matrix);
          boulders.setColorAt(nb, colorAt(tmpC, 0x8a867e, 0.7 + 0.5 * hash2(i, 5)));
          nb++;
        } else if (p.type === 1) {
          dummy.scale.setScalar(0.55 + 0.5 * p.s);
          dummy.updateMatrix();
          pines.setMatrixAt(np, dummy.matrix);
          pines.setColorAt(np, colorAt(tmpC, 0xffffff, 0.8 + 0.35 * hash2(i, 9)));
          np++;
        } else {
          dummy.scale.setScalar(0.7 + 0.7 * p.s);
          dummy.updateMatrix();
          flowers.setMatrixAt(nf, dummy.matrix);
          flowers.setColorAt(nf, tmpC.set(FLOWERS[i % FLOWERS.length]));
          nf++;
        }
        // exclusion ring
        dummy.position.set(p.x, p.y + 0.07, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(0.12, p.r));
        dummy.updateMatrix();
        rings.setMatrixAt(i, dummy.matrix);
        rings.setColorAt(i, p.bad ? tmpC.set(0xff3030) : tmpC.set(0x22e5ff));
      });
      flushInst(boulders, nb);
      flushInst(pines, np);
      flushInst(flowers, nf);
      flushInst(rings, props.length);
    };

    let lastKey = '';
    let lastColKey = '';
    let readout = '';
    return {
      update: () => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const minDist = p.minDist ?? 0.75;
        const slopeLimit = p.slopeLimit ?? 32;
        const key = `${on}|${minDist.toFixed(2)}|${slopeLimit.toFixed(0)}`;
        if (key !== lastKey) {
          lastKey = key;
          const poisson = scatterPoisson(minDist, slopeLimit);
          const st = finalize(poisson, slopeLimit);
          if (on) {
            writeProps(poisson);
            readout = `POISSON ON · ${poisson.length} PROPS · ${st.overlaps} OVERLAPS · MIN ${minDist.toFixed(2)}m`;
          } else {
            const white = scatterWhite(poisson.length, minDist);
            const ws = finalize(white, slopeLimit);
            writeProps(white);
            readout = `WHITE NOISE · ${ws.clumps} CLUMPS · ${ws.cliff} CLIFF CLIPS`;
          }
        }
        const colKey = `${xray}|${slopeLimit.toFixed(0)}`;
        if (colKey !== lastColKey) {
          lastColKey = colKey;
          writeColors(xray, slopeLimit);
        }
        rings.visible = xray;
        return readout;
      },
      dispose: () => T.disposeAll(),
    };
  },
});

// ═══════════════════════════ 2 · BIOME & ECOTOPE RULES ═══════════════════════════

const ECO_N = 129;
const ECO_S = 17;
const ECO_PEAK = { x: 0.6, z: -0.4 };

function islandHeight(x: number, z: number): number {
  const r = Math.hypot(x / 9.2, z / 8.8);
  const fall = 1 - smooth(0.3, 1.0, r);
  const peak = Math.exp(-((x - ECO_PEAK.x) ** 2 + (z - ECO_PEAK.z) ** 2) / (2 * 2.3 * 2.3));
  const ridge = Math.exp(-((x + 2.2) ** 2 + (z - 1.8) ** 2) / (2 * 1.7 * 1.7));
  const n = fbm(x * 0.33 + 9, z * 0.33 + 4, 5) - 0.5;
  return fall * fall * (2.0 + peak * 3.2 + ridge * 1.2 + n * 2.6) * 0.72 - 0.3;
}

/** Contour lines + glowing categorical colours for the ecotope X-Ray map. */
function patchContours(
  mat: THREE.MeshStandardMaterial,
  u: { uXray: { value: number }; uContour: { value: number } }
) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uXray = u.uXray;
    sh.uniforms.uContour = u.uContour;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHgt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHgt = position.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHgt;\nuniform float uXray;\nuniform float uContour;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uXray > 0.5) {
          float f = fract(vHgt * uContour);
          float w = fwidth(vHgt * uContour) * 1.3;
          float line = 1.0 - smoothstep(0.0, w + 0.015, min(f, 1.0 - f));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), line * 0.8);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uXray > 0.5) totalEmissiveRadiance += diffuseColor.rgb * 0.55;`
      );
  };
  mat.customProgramCacheKey = () => 'w18-contour';
}

registerDiorama3DScene('biome-ecotope-rules', {
  meta: {
    code: 'SCENE · BIOME ECOTOPES',
    title: 'ISLAND · ALTITUDE × MOISTURE × SLOPE',
    hint: 'Toggle OFF for one flat biome — slide Moisture & Snowline — X-Ray paints the categorical ecotope map',
    accent: ACCENT,
  },
  orbit: { radius: 19, targetY: 1.5, theta: 0.5, phi: 1.0 },
  setup(ctx) {
    const T = createTracker();
    setupSun(ctx, {
      pos: new THREE.Vector3(9, 11, 6),
      intensity: 2.5,
      extent: 12.5,
      sky: 0xd6e8ff,
      ground: 0x35503a,
      hemiI: 0.9,
      bg: 0x9ec3e0,
      fog: [30, 80],
    });

    const geo = makeGrid(T, ECO_N, ECO_S);
    const H = new Float32Array(ECO_N * ECO_N);
    let hMax = 0.01;
    for (let iz = 0; iz < ECO_N; iz++) {
      for (let ix = 0; ix < ECO_N; ix++) {
        const h = islandHeight((ix / (ECO_N - 1) - 0.5) * ECO_S, (iz / (ECO_N - 1) - 0.5) * ECO_S);
        H[iz * ECO_N + ix] = h;
        if (h > hMax) hMax = h;
      }
    }
    applyHeights(geo, ECO_N, ECO_S, H);
    const A = new Float32Array(ECO_N * ECO_N); // normalised altitude
    const TS = new Float32Array(ECO_N * ECO_N); // tan(slope)
    const LM = new Float32Array(ECO_N * ECO_N); // local moisture noise
    const NZ = new Float32Array(ECO_N * ECO_N);
    {
      const nor = geo.attributes.normal as THREE.BufferAttribute;
      for (let iz = 0; iz < ECO_N; iz++) {
        for (let ix = 0; ix < ECO_N; ix++) {
          const i = iz * ECO_N + ix;
          const x = (ix / (ECO_N - 1) - 0.5) * ECO_S;
          const z = (iz / (ECO_N - 1) - 0.5) * ECO_S;
          A[i] = Math.max(0, H[i]) / hMax;
          const ny = Math.max(nor.getY(i), 0.01);
          TS[i] = Math.hypot(nor.getX(i), nor.getZ(i)) / ny;
          LM[i] = fbm(x * 0.4 + 20, z * 0.4 + 11, 3);
          NZ[i] = fbm(x * 2.2, z * 2.2, 3);
        }
      }
    }

    const U = { uXray: { value: 0 }, uContour: { value: 2.4 } };
    const terrainMat = T.add(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }));
    patchContours(terrainMat, U);
    const terrain = new THREE.Mesh(geo, terrainMat);
    terrain.receiveShadow = true;
    terrain.castShadow = true;
    ctx.scene.add(terrain);

    // glassy sea block
    const water = new THREE.Mesh(
      T.add(new THREE.BoxGeometry(ECO_S, 1.6, ECO_S)),
      T.add(
        new THREE.MeshStandardMaterial({
          color: 0x1b6fa0,
          roughness: 0.12,
          metalness: 0.0,
          transparent: true,
          opacity: 0.78,
        })
      )
    );
    water.position.y = -0.8;
    ctx.scene.add(water);

    // classification
    const cls = new Int8Array(ECO_N * ECO_N); // -1 water · 0 shore · 1 forest · 2 pine · 3 scree · 4 alpine
    const moistArr = new Float32Array(ECO_N * ECO_N);
    const colOn = new Float32Array(ECO_N * ECO_N * 3);
    const colTmp = new Float32Array(ECO_N * ECO_N * 3);
    const XRAY_COL = [0xfacc15, 0x059669, 0x2dd4bf, 0xf97316, 0xf8fafc].map((h) => new THREE.Color(h));
    const counts = [0, 0, 0, 0, 0];
    const cc = new THREE.Color();
    const cc2 = new THREE.Color();
    const classify = (moist: number, snowline: number) => {
      counts.fill(0);
      for (let i = 0; i < cls.length; i++) {
        const a = A[i];
        const h = H[i];
        const coast = 1 - smooth(0, 0.22, a);
        const m = clamp(0.12 + moist * 1.0 + (LM[i] - 0.5) * 0.65 - 0.5 * a + 0.25 * coast, 0, 1);
        moistArr[i] = m;
        const aj = a + (NZ[i] - 0.5) * 0.07;
        let c: number;
        if (h <= 0.02) c = -1;
        else if (a < 0.045) c = 0;
        else if (aj > snowline) c = TS[i] > 1.3 ? 3 : 4;
        else if (TS[i] > 0.95) c = 3;
        else if (m > 0.5 && aj < snowline * 0.55) c = 1;
        else if (aj < snowline * 0.9) c = 2;
        else c = 4;
        cls[i] = c;
        if (c >= 0) counts[c]++;
      }
      // colours
      for (let i = 0; i < cls.length; i++) {
        const c = cls[i];
        const n = NZ[i];
        const a = A[i];
        if (c === -1) cc.set(0xc9b27a);
        else if (c === 0) cc.set(0xe0cf8c).lerp(cc2.set(0xb7a96b), n * 0.6);
        else if (c === 1) cc.set(0x2e8b3a).lerp(cc2.set(0x1a6a2a), n).multiplyScalar(0.85 + 0.3 * moistArr[i]);
        else if (c === 2) cc.set(0x1f5a3c).lerp(cc2.set(0x3a6b34), n);
        else if (c === 3) cc.set(0x7b756c).lerp(cc2.set(0x9a9186), n);
        else {
          const sf = smooth(snowline - 0.03, snowline + 0.1, a + (n - 0.5) * 0.08);
          cc.set(0x8b8660).lerp(cc2.set(0xf4f8ff), sf);
        }
        colOn[i * 3] = cc.r;
        colOn[i * 3 + 1] = cc.g;
        colOn[i * 3 + 2] = cc.b;
      }
      // 3x3 blur → soft ecotone boundaries
      for (let iz = 0; iz < ECO_N; iz++) {
        for (let ix = 0; ix < ECO_N; ix++) {
          let r = 0;
          let g = 0;
          let b = 0;
          let w = 0;
          for (let dz = -1; dz <= 1; dz++) {
            for (let dx = -1; dx <= 1; dx++) {
              const jx = clamp(ix + dx, 0, ECO_N - 1);
              const jz = clamp(iz + dz, 0, ECO_N - 1);
              const j = (jz * ECO_N + jx) * 3;
              const k = dx === 0 && dz === 0 ? 2 : 1;
              r += colOn[j] * k;
              g += colOn[j + 1] * k;
              b += colOn[j + 2] * k;
              w += k;
            }
          }
          const o = (iz * ECO_N + ix) * 3;
          colTmp[o] = r / w;
          colTmp[o + 1] = g / w;
          colTmp[o + 2] = b / w;
        }
      }
      colOn.set(colTmp);
    };
    const flatGreen = new THREE.Color(0x4a9a3c);
    const writeColors = (mode: 'on' | 'off' | 'xray') => {
      const col = geo.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < cls.length; i++) {
        if (mode === 'on') col.setXYZ(i, colOn[i * 3], colOn[i * 3 + 1], colOn[i * 3 + 2]);
        else if (mode === 'off') {
          const k = 0.92 + 0.16 * NZ[i];
          col.setXYZ(i, flatGreen.r * k, flatGreen.g * k, flatGreen.b * k);
        } else {
          const c = cls[i];
          if (c < 0) col.setXYZ(i, 0.05, 0.1, 0.16);
          else {
            const xc = XRAY_COL[c];
            col.setXYZ(i, xc.r, xc.g, xc.b);
          }
        }
      }
      col.needsUpdate = true;
    };

    // candidate pool (jittered grid) for props
    const cands = (() => {
      const r = rng(4242);
      const arr: Array<{ x: number; z: number; u: number; v: number; s: number; rot: number; i: number }> = [];
      const G = 100;
      const cell = 16.4 / G;
      for (let gz = 0; gz < G; gz++) {
        for (let gx = 0; gx < G; gx++) {
          const x = -8.2 + (gx + r()) * cell;
          const z = -8.2 + (gz + r()) * cell;
          const ix = clamp(Math.round((x / ECO_S + 0.5) * (ECO_N - 1)), 0, ECO_N - 1);
          const iz = clamp(Math.round((z / ECO_S + 0.5) * (ECO_N - 1)), 0, ECO_N - 1);
          const i = iz * ECO_N + ix;
          if (H[i] <= 0.06) continue;
          arr.push({ x, z, u: r(), v: r(), s: r(), rot: r() * Math.PI * 2, i });
        }
      }
      return arr;
    })();

    const broadGeo = T.add(
      mergeParts([
        paintHex(new THREE.CylinderGeometry(0.04, 0.06, 0.4, 5).translate(0, 0.2, 0), 0x5b3f25),
        paintHex(new THREE.IcosahedronGeometry(0.3, 1).translate(0, 0.62, 0), 0x3f9a45, 0.25),
      ])
    );
    const pineGeo = T.add(makePineGeo());
    const reedGeo = T.add(
      mergeParts([
        paintHex(new THREE.ConeGeometry(0.025, 0.5, 4).translate(0, 0.25, 0), 0xb8b36a),
        paintHex(new THREE.ConeGeometry(0.02, 0.4, 4).translate(0.07, 0.2, 0.03), 0x9fae5a),
        paintHex(new THREE.ConeGeometry(0.02, 0.45, 4).translate(-0.05, 0.22, 0.06), 0xc6bd78),
      ])
    );
    const rockGeo = T.add(makeBoulderGeo(1, 0.8));
    const vcol = T.add(new THREE.MeshStandardMaterial({ roughness: 0.88, vertexColors: true }));
    const rockMat = T.add(new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }));
    const CAP = 2600;
    const broad = makeInst(T, ctx.scene, broadGeo, vcol, CAP);
    const pines = makeInst(T, ctx.scene, pineGeo, vcol, CAP);
    const reeds = makeInst(T, ctx.scene, reedGeo, vcol, CAP, { cast: false });
    const rocks = makeInst(T, ctx.scene, rockGeo, rockMat, CAP);

    const dummy = new THREE.Object3D();
    const tc = new THREE.Color();
    const writeProps = (on: boolean, snowline: number) => {
      let nb = 0;
      let np = 0;
      let nr = 0;
      let nk = 0;
      for (const c of cands) {
        const k = c.i;
        const y = Math.max(H[k], 0);
        dummy.position.set(c.x, y, c.z);
        dummy.rotation.set(0, c.rot, 0);
        if (!on) {
          // identical trees everywhere — uniform grid-like scatter, same size & tint
          if (c.u > 0.085) continue;
          dummy.scale.setScalar(1.0);
          dummy.rotation.y = 0;
          dummy.updateMatrix();
          broad.setMatrixAt(nb, dummy.matrix);
          broad.setColorAt(nb, tc.setRGB(1, 1, 1));
          nb++;
          continue;
        }
        const cl = cls[k];
        const m = moistArr[k];
        if (cl === 0) {
          if (c.u < 0.14 && H[k] < 0.4) {
            dummy.scale.setScalar(0.8 + 0.7 * c.s);
            dummy.updateMatrix();
            reeds.setMatrixAt(nr, dummy.matrix);
            reeds.setColorAt(nr, tc.setRGB(1, 1, 1));
            nr++;
          }
        } else if (cl === 1) {
          if (c.u < 0.06 + 0.07 * m) {
            dummy.scale.setScalar(0.85 + 0.6 * c.s);
            dummy.updateMatrix();
            broad.setMatrixAt(nb, dummy.matrix);
            broad.setColorAt(nb, tc.setRGB(0.75 + 0.5 * c.v, 0.9 + 0.2 * c.v, 0.7 + 0.3 * c.s));
            nb++;
          }
        } else if (cl === 2) {
          if (c.u < 0.075) {
            dummy.scale.setScalar(0.45 + 0.35 * c.s);
            dummy.updateMatrix();
            pines.setMatrixAt(np, dummy.matrix);
            pines.setColorAt(np, tc.setRGB(0.8 + 0.4 * c.v, 0.85 + 0.3 * c.v, 0.85));
            np++;
          }
        } else if (cl === 3) {
          if (c.u < 0.05) {
            dummy.scale.setScalar(0.12 + 0.2 * c.s);
            dummy.position.y -= 0.03;
            dummy.updateMatrix();
            rocks.setMatrixAt(nk, dummy.matrix);
            colorAt(tc, 0x8a8478, 0.7 + 0.5 * c.v);
            rocks.setColorAt(nk, tc);
            nk++;
          }
        } else if (cl === 4) {
          if (c.u < 0.03 + (A[k] > snowline ? 0.0 : 0.02)) {
            dummy.scale.setScalar(0.1 + 0.16 * c.s);
            dummy.position.y -= 0.02;
            dummy.updateMatrix();
            rocks.setMatrixAt(nk, dummy.matrix);
            rocks.setColorAt(nk, tc.set(A[k] > snowline ? 0xeef3ff : 0xa09a7c));
            nk++;
          }
        }
      }
      flushInst(broad, nb);
      flushInst(pines, np);
      flushInst(reeds, nr);
      flushInst(rocks, nk);
    };

    let lastKey = '';
    let lastColKey = '';
    let readout = '';
    return {
      update: () => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const moist = p.moisture ?? 0.55;
        const snowline = p.snowline ?? 0.68;
        const ecoKey = `${moist.toFixed(2)}|${snowline.toFixed(2)}`;
        if (ecoKey !== lastKey) {
          lastKey = ecoKey;
          classify(moist, snowline);
          lastColKey = '';
          writeProps(on, snowline);
        }
        const colKey = `${on}|${xray}|${ecoKey}`;
        if (colKey !== lastColKey) {
          lastColKey = colKey;
          writeColors(xray ? 'xray' : on ? 'on' : 'off');
          writeProps(on, snowline);
        }
        U.uXray.value = xray ? 1 : 0;
        const visible = !xray;
        broad.visible = visible;
        pines.visible = visible;
        reeds.visible = visible;
        rocks.visible = visible;
        readout = on
          ? `ECOTOPES ON · 5 BIOMES · MOIST ${(moist * 100).toFixed(0)}% · SNOWLINE ${(snowline * 100).toFixed(0)}%`
          : 'SINGLE BIOME · NO ZONING';
        return readout;
      },
      dispose: () => T.disposeAll(),
    };
  },
});

// ───────────────────────────── tube helper (tapered branches / roots) ─────────────────────────────

interface TubeAcc {
  pos: number[];
  nor: number[];
  colA: number[];
  colB: number[];
  idx: number[];
}
function newTubeAcc(): TubeAcc {
  return { pos: [], nor: [], colA: [], colB: [], idx: [] };
}
const _t = new THREE.Vector3();
const _u = new THREE.Vector3();
const _v = new THREE.Vector3();
const _ref = new THREE.Vector3();
function pushTube(
  acc: TubeAcc,
  pts: THREE.Vector3[],
  radii: number[],
  radial: number,
  ca: THREE.Color,
  cb: THREE.Color
) {
  const base = acc.pos.length / 3;
  const m = pts.length;
  for (let i = 0; i < m; i++) {
    _t.subVectors(pts[Math.min(i + 1, m - 1)], pts[Math.max(i - 1, 0)]).normalize();
    _ref.set(0, 1, 0);
    if (Math.abs(_t.y) > 0.95) _ref.set(1, 0, 0);
    _u.crossVectors(_t, _ref).normalize();
    _v.crossVectors(_t, _u);
    for (let k = 0; k < radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      const cx = Math.cos(a);
      const sx = Math.sin(a);
      const nx = _u.x * cx + _v.x * sx;
      const ny = _u.y * cx + _v.y * sx;
      const nz = _u.z * cx + _v.z * sx;
      acc.pos.push(pts[i].x + nx * radii[i], pts[i].y + ny * radii[i], pts[i].z + nz * radii[i]);
      acc.nor.push(nx, ny, nz);
      acc.colA.push(ca.r, ca.g, ca.b);
      acc.colB.push(cb.r, cb.g, cb.b);
    }
  }
  for (let i = 0; i < m - 1; i++) {
    for (let k = 0; k < radial; k++) {
      const a = base + i * radial + k;
      const b = base + i * radial + ((k + 1) % radial);
      const c = a + radial;
      const d = b + radial;
      acc.idx.push(a, b, c, b, d, c);
    }
  }
}
function tubeToGeometry(acc: TubeAcc, second: boolean): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(acc.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(acc.colA, 3));
  if (second) g.setAttribute('colorAlt', new THREE.Float32BufferAttribute(acc.colB, 3));
  g.setIndex(acc.idx);
  g.computeBoundingSphere();
  return g;
}

function makeLeafGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.45, 0.15, 0.4, 0.75, 0, 1.0);
  s.bezierCurveTo(-0.4, 0.75, -0.45, 0.15, 0, 0);
  return new THREE.ShapeGeometry(s, 5);
}

// ═══════════════════ 3 · TREE GROWTH (ATTRACTOR-GUIDED L-SYSTEM) ═══════════════════

interface TreeBranch {
  a: THREE.Vector3;
  b: THREE.Vector3;
  level: number;
  kids: TreeBranch[];
  rBase: number;
  rEnd: number;
}

const SUN_DIR = new THREE.Vector3(0.5, 1.0, 0.35).normalize();
const LEVEL_XRAY = [0xf97316, 0xfacc15, 0x4ade80, 0x22d3ee, 0xa78bfa, 0xf472b6, 0xffffff].map((h) => new THREE.Color(h));
const BARK_LEVEL = [0x3f2d1e, 0x4b3524, 0x5a4230, 0x6b5139, 0x7a5f44, 0x866a4c, 0x8a6f50].map((h) => new THREE.Color(h));

function growTree(depth: number, tropism: number) {
  const rand = rng(31337);
  // canopy attractor cloud (space-colonization style auxin sources)
  const attractors: THREE.Vector3[] = [];
  const rx = 2.3 + 1.7 * tropism;
  const ry = 2.1 + 0.4 * tropism;
  for (let i = 0; i < 280; i++) {
    let x: number;
    let y: number;
    let z: number;
    do {
      x = rand() * 2 - 1;
      y = rand() * 2 - 1;
      z = rand() * 2 - 1;
    } while (x * x + y * y + z * z > 1);
    attractors.push(new THREE.Vector3(x * rx, 5.3 + y * ry, z * rx));
  }
  const alive = attractors.map(() => true);
  const branches: TreeBranch[] = [];

  const rotateAround = (dir: THREE.Vector3, ang: number, az: number) => {
    const ref = Math.abs(dir.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(dir, ref).normalize();
    const v = new THREE.Vector3().crossVectors(dir, u);
    const axis = u.multiplyScalar(Math.cos(az)).addScaledVector(v, Math.sin(az));
    return dir.clone().multiplyScalar(Math.cos(ang)).addScaledVector(axis, Math.sin(ang));
  };

  const grow = (start: THREE.Vector3, dir: THREE.Vector3, len: number, level: number): TreeBranch => {
    const end = start.clone().addScaledVector(dir, len);
    const br: TreeBranch = { a: start, b: end, level, kids: [], rBase: 0, rEnd: 0 };
    branches.push(br);
    for (let k = 0; k < attractors.length; k++) {
      if (alive[k] && end.distanceToSquared(attractors[k]) < 0.5 * 0.5) alive[k] = false;
    }
    if (level < depth) {
      const n = level === 0 ? 3 : rand() < 0.4 ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const ang = (20 + 30 * tropism) * DEG * (0.7 + 0.6 * rand());
        const az = (k / n) * Math.PI * 2 + rand() * 1.1;
        const d = rotateAround(dir, ang, az);
        let best = -1;
        let bd = 1e9;
        for (let q = 0; q < attractors.length; q++) {
          if (!alive[q]) continue;
          const dist = end.distanceToSquared(attractors[q]);
          if (dist >= bd) continue;
          const to = attractors[q].clone().sub(end).normalize();
          if (to.dot(d) < 0.15) continue;
          bd = dist;
          best = q;
        }
        if (best >= 0) {
          const to = attractors[best].clone().sub(end).normalize();
          d.addScaledVector(to, 0.55 * tropism);
        }
        d.addScaledVector(SUN_DIR, 0.35 * tropism);
        if (d.y < 0.06) d.y = 0.06;
        d.normalize();
        br.kids.push(grow(end, d, len * (0.68 + 0.14 * rand()), level + 1));
      }
    }
    return br;
  };
  const root = grow(new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(0.05, 1, 0.03).normalize(), 2.7, 0);

  // da Vinci's rule: r_parent_end² = Σ r_child_base²
  const TWIG = 0.026;
  const setR = (b: TreeBranch) => {
    if (b.kids.length === 0) {
      b.rBase = TWIG;
      b.rEnd = TWIG * 0.45;
      return;
    }
    let s2 = 0;
    for (const k of b.kids) {
      setR(k);
      s2 += k.rBase * k.rBase;
    }
    b.rEnd = Math.sqrt(s2);
    b.rBase = b.rEnd * 1.12;
  };
  setR(root);
  return { branches, attractors };
}

registerDiorama3DScene('tree-growth-models-space-colonization-l-systems', {
  meta: {
    code: 'SCENE · TREE GROWTH',
    title: 'COURTYARD TREE · L-SYSTEM + PHOTOTROPISM',
    hint: 'Toggle OFF for the lollipop proxy — slide Depth & Tropism — X-Ray reveals the branch hierarchy & attractors',
    accent: ACCENT,
  },
  orbit: { radius: 16, targetY: 3.0, theta: 0.6, phi: 1.25 },
  setup(ctx) {
    const T = createTracker();
    setupSun(ctx, {
      pos: new THREE.Vector3(6, 11, 4),
      intensity: 2.8,
      extent: 9.5,
      sky: 0xcfe6ff,
      ground: 0x6d6a5a,
      hemiI: 0.95,
      bg: 0xbfe0f5,
      fog: [30, 75],
    });

    // stone paving texture
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 512;
    const g = cv.getContext('2d');
    if (g) {
      const r = rng(55);
      g.fillStyle = '#4b4843';
      g.fillRect(0, 0, 512, 512);
      for (let ty = 0; ty < 8; ty++) {
        for (let tx = 0; tx < 8; tx++) {
          const v = 150 + Math.floor(r() * 50);
          g.fillStyle = `rgb(${v},${v - 6},${v - 16})`;
          g.fillRect(tx * 64 + 3, ty * 64 + 3, 58, 58);
          for (let k = 0; k < 18; k++) {
            g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`;
            g.fillRect(tx * 64 + 3 + r() * 54, ty * 64 + 3 + r() * 54, 2 + r() * 6, 2 + r() * 6);
          }
        }
      }
    }
    const paveTex = T.add(new THREE.CanvasTexture(cv));
    paveTex.colorSpace = THREE.SRGBColorSpace;
    paveTex.wrapS = paveTex.wrapT = THREE.RepeatWrapping;
    paveTex.repeat.set(2.4, 2.4);
    paveTex.anisotropy = 4;
    const floor = new THREE.Mesh(
      T.add(new THREE.BoxGeometry(15, 0.4, 15)),
      T.add(new THREE.MeshStandardMaterial({ map: paveTex, roughness: 0.92 }))
    );
    floor.position.y = -0.2;
    floor.receiveShadow = true;
    ctx.scene.add(floor);

    const stone = T.add(new THREE.MeshStandardMaterial({ color: 0x9a958a, roughness: 0.9 }));
    const soil = new THREE.Mesh(
      T.add(new THREE.CircleGeometry(1.45, 32)),
      T.add(new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }))
    );
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.03;
    soil.receiveShadow = true;
    ctx.scene.add(soil);
    const curbGeo = T.add(new THREE.BoxGeometry(0.62, 0.34, 0.4));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const m = new THREE.Mesh(curbGeo, stone);
      m.position.set(Math.cos(a) * 1.55, 0.17, Math.sin(a) * 1.55);
      m.rotation.y = -a + Math.PI / 2 + (hash2(i, 3) - 0.5) * 0.1;
      m.castShadow = true;
      m.receiveShadow = true;
      ctx.scene.add(m);
    }
    const wallGeo = T.add(new THREE.BoxGeometry(15, 1.0, 0.55));
    const wall = new THREE.Mesh(wallGeo, stone);
    wall.position.set(0, 0.5, -7.2);
    wall.castShadow = true;
    wall.receiveShadow = true;
    ctx.scene.add(wall);
    const pillarGeo = T.add(new THREE.CylinderGeometry(0.34, 0.4, 2.4, 14));
    const capGeo = T.add(new THREE.SphereGeometry(0.42, 14, 10));
    for (const sx of [-6.6, 6.6]) {
      const p = new THREE.Mesh(pillarGeo, stone);
      p.position.set(sx, 1.2, -6.6);
      p.castShadow = true;
      p.receiveShadow = true;
      const c = new THREE.Mesh(capGeo, stone);
      c.position.set(sx, 2.65, -6.6);
      c.castShadow = true;
      ctx.scene.add(p, c);
    }
    const sun = new THREE.Mesh(
      T.add(new THREE.SphereGeometry(1.1, 20, 14)),
      T.add(new THREE.MeshBasicMaterial({ color: 0xfff1b8, fog: false, toneMapped: false }))
    );
    sun.position.copy(ctx.keyLight.position).multiplyScalar(2.4);
    ctx.scene.add(sun);

    // ── grown tree (ON)
    const grown = new THREE.Group();
    ctx.scene.add(grown);
    const barkMat = T.add(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    const xrayMat = T.add(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    const trunkMesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BufferGeometry(), barkMat);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    trunkMesh.frustumCulled = false;
    grown.add(trunkMesh);

    const leafGeo = T.add(makeLeafGeo());
    const leafMat = T.add(new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }));
    const leaves = makeInst(T, grown, leafGeo, leafMat, 6500);
    const attrMat = T.add(new THREE.PointsMaterial({ color: 0x67e8f9, size: 0.14, toneMapped: false, depthTest: false }));
    const attrPts = new THREE.Points(new THREE.BufferGeometry(), attrMat);
    attrPts.renderOrder = 5;
    attrPts.frustumCulled = false;
    grown.add(attrPts);

    // ── lollipop proxy (OFF)
    const lolli = new THREE.Group();
    const lolliTrunkMat = T.add(new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.5 }));
    const lolliCrownMat = T.add(new THREE.MeshStandardMaterial({ color: 0x3aa04a, roughness: 0.45 }));
    const lt = new THREE.Mesh(T.add(new THREE.CylinderGeometry(0.24, 0.32, 3.4, 12)), lolliTrunkMat);
    lt.position.y = 1.7;
    const lc = new THREE.Mesh(T.add(new THREE.SphereGeometry(2.3, 24, 16)), lolliCrownMat);
    lc.position.y = 5.0;
    lt.castShadow = lc.castShadow = true;
    lolli.add(lt, lc);
    ctx.scene.add(lolli);

    let curGeo: THREE.BufferGeometry | null = null;
    let curAttr: THREE.BufferGeometry | null = null;
    let branchCount = 0;
    let lastKey = '';
    let lastXray: boolean | null = null;
    const dummy = new THREE.Object3D();
    const tc = new THREE.Color();

    const rebuild = (depth: number, tropism: number) => {
      const { branches, attractors } = growTree(depth, tropism);
      branchCount = branches.length;
      const acc = newTubeAcc();
      const rr = rng(8080);
      for (const b of branches) {
        const mid = b.a.clone().add(b.b).multiplyScalar(0.5);
        const dir = b.b.clone().sub(b.a);
        const len = dir.length();
        const off = new THREE.Vector3(rr() - 0.5, (rr() - 0.5) * 0.3, rr() - 0.5).multiplyScalar(0.16 * len);
        mid.add(off);
        const rm = (b.rBase + b.rEnd) * 0.5;
        const lv = Math.min(b.level, 6);
        const bark = tc.clone().copy(BARK_LEVEL[lv]).multiplyScalar(0.85 + 0.3 * rr());
        pushTube(acc, [b.a, mid, b.b], [b.rBase, rm, b.rEnd], 7, bark, LEVEL_XRAY[lv]);
      }
      if (curGeo) curGeo.dispose();
      curGeo = tubeToGeometry(acc, true);
      trunkMesh.geometry = curGeo;
      lastXray = null;

      // attractor points
      if (curAttr) curAttr.dispose();
      curAttr = new THREE.BufferGeometry().setFromPoints(attractors);
      attrPts.geometry = curAttr;

      // leaf clusters at the terminal twigs
      const tips = branches.filter((b) => b.kids.length === 0);
      const per = clamp(Math.round(1500 / tips.length), 8, 60);
      const lr = rng(909);
      let n = 0;
      for (const tip of tips) {
        for (let k = 0; k < per && n < 6500; k++) {
          const ox = (lr() - 0.5) * 1.0;
          const oy = (lr() - 0.3) * 0.8;
          const oz = (lr() - 0.5) * 1.0;
          dummy.position.set(tip.b.x + ox, tip.b.y + oy, tip.b.z + oz);
          dummy.rotation.set(lr() * Math.PI * 2, lr() * Math.PI * 2, lr() * Math.PI * 2);
          dummy.scale.setScalar(0.38 + 0.2 * lr());
          dummy.updateMatrix();
          leaves.setMatrixAt(n, dummy.matrix);
          const sunlit = clamp((tip.b.y - 3.5) / 3.5, 0, 1);
          leaves.setColorAt(n, tc.setRGB(0.1 + 0.12 * lr() + 0.06 * sunlit, 0.34 + 0.22 * lr() + 0.08 * sunlit, 0.07 + 0.06 * lr()));
          n++;
        }
      }
      flushInst(leaves, n);
    };

    rebuild(5, 0.55);
    lastKey = '5|0.55';

    return {
      update: (t) => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const depth = Math.round(clamp(p.depth ?? 5, 2, 6));
        const tropism = p.tropism ?? 0.55;
        const key = `${depth}|${tropism.toFixed(2)}`;
        if (key !== lastKey) {
          lastKey = key;
          rebuild(depth, tropism);
        }
        if (xray !== lastXray && curGeo) {
          lastXray = xray;
          const alt = curGeo.getAttribute('colorAlt');
          const base = curGeo.getAttribute('color');
          // swap: keep bark colours in `colorBark`, xray colours in `colorAlt`
          if (!curGeo.getAttribute('colorBark')) curGeo.setAttribute('colorBark', base);
          curGeo.setAttribute('color', xray ? alt : curGeo.getAttribute('colorBark'));
          trunkMesh.material = xray ? xrayMat : barkMat;
        }
        grown.visible = on;
        lolli.visible = !on;
        leaves.visible = !xray;
        attrPts.visible = xray;
        lolliTrunkMat.wireframe = xray;
        lolliCrownMat.wireframe = xray;
        grown.rotation.z = Math.sin(t * 0.7) * 0.004;
        return on ? `GROWTH ON · DEPTH ${depth} · ${branchCount} BRANCHES` : 'LOLLIPOP PROXY · 2 PRIMITIVES';
      },
      dispose: () => {
        curGeo?.dispose();
        curAttr?.dispose();
        T.disposeAll();
      },
    };
  },
});

// ═══════════════════════════ 4 · LEAF LITTER & DETRITUS ═══════════════════════════

const LL_N = 97;
const LL_S = 15;
const WIND = new THREE.Vector2(1, 0.35).normalize();
const LL_BOULDERS: Array<{ x: number; z: number; r: number }> = [
  { x: 3.9, z: -1.7, r: 0.95 },
  { x: -3.3, z: 2.7, r: 0.8 },
  { x: -0.8, z: -4.2, r: 0.72 },
];

function litterHeight(x: number, z: number): number {
  const base = (fbm(x * 0.25 + 5, z * 0.25 + 2, 3) - 0.5) * 0.9;
  const hollow =
    -0.28 * Math.exp(-((x - 2.2) ** 2 + (z + 2.6) ** 2) / 1.3) -
    0.24 * Math.exp(-((x + 2.4) ** 2 + (z - 1.6) ** 2) / 1.1) -
    0.2 * Math.exp(-((x - 0.5) ** 2 + (z - 4.0) ** 2) / 1.6);
  const mound = 0.3 * Math.exp(-(x * x + z * z) / 6);
  return base + hollow + mound;
}

registerDiorama3DScene('leaf-litter', {
  meta: {
    code: 'SCENE · LEAF LITTER',
    title: 'FOREST FLOOR · CANOPY FALLOFF + WIND POOLING',
    hint: 'Toggle OFF for sterile soil — slide Density & Wind Pooling — X-Ray shows drip-line, wind & accumulation heatmap',
    accent: ACCENT,
  },
  orbit: { radius: 13.5, targetY: 1.4, theta: 0.6, phi: 1.15 },
  setup(ctx) {
    const T = createTracker();
    setupSun(ctx, {
      pos: new THREE.Vector3(5, 12, 4),
      color: 0xffe3b0,
      intensity: 3.6,
      extent: 9.5,
      sky: 0xb4d4b0,
      ground: 0x3a2b1c,
      hemiI: 0.5,
      bg: 0x7fa07e,
      fog: [22, 60],
    });

    // terrain
    const geo = makeGrid(T, LL_N, LL_S);
    const H = new Float32Array(LL_N * LL_N);
    for (let iz = 0; iz < LL_N; iz++) {
      for (let ix = 0; ix < LL_N; ix++) {
        H[iz * LL_N + ix] = litterHeight((ix / (LL_N - 1) - 0.5) * LL_S, (iz / (LL_N - 1) - 0.5) * LL_S);
      }
    }
    applyHeights(geo, LL_N, LL_S, H);
    const heightAt = (x: number, z: number) => sampleGrid(H, LL_N, LL_S, x, z);
    const groundMat = T.add(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    const ground = new THREE.Mesh(geo, groundMat);
    ground.receiveShadow = true;
    ctx.scene.add(ground);
    const skirt = makeSkirt(T, ctx.scene, LL_N, -0.8, 0x2a1d12);
    skirt.update(geo.attributes.position as THREE.BufferAttribute);
    let lastGroundMode = '';
    const writeGround = (on: boolean) => {
      const col = geo.attributes.color as THREE.BufferAttribute;
      const c1 = new THREE.Color(on ? 0x3a2a1b : 0xc9ae7e);
      const c2 = new THREE.Color(on ? 0x57422a : 0xc9ae7e);
      const tmp = new THREE.Color();
      for (let iz = 0; iz < LL_N; iz++) {
        for (let ix = 0; ix < LL_N; ix++) {
          const i = iz * LL_N + ix;
          const x = (ix / (LL_N - 1) - 0.5) * LL_S;
          const z = (iz / (LL_N - 1) - 0.5) * LL_S;
          tmp.copy(c1).lerp(c2, fbm(x * 0.8, z * 0.8, 3));
          groundMat.roughness = on ? 1 : 0.45;
          col.setXYZ(i, tmp.r, tmp.g, tmp.b);
        }
      }
      col.needsUpdate = true;
    };

    // gnarled trunk
    const trunkGeo = T.add(new THREE.CylinderGeometry(0.62, 0.95, 10, 28, 48));
    {
      const p = trunkGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i) + 5;
        const z = p.getZ(i);
        const a = Math.atan2(z, x) + y * 0.14;
        const r0 = Math.hypot(x, z);
        const bump = 1 + 0.16 * Math.sin(3 * a + y * 1.1) + 0.09 * Math.sin(5 * a - y * 2.1) + 0.06 * Math.sin(9 * a + y * 0.7);
        const flare = 1 + 1.1 * Math.exp(-y / 0.8);
        const rr = r0 * bump * flare;
        p.setXYZ(i, Math.cos(a) * rr + Math.sin(y * 0.5) * 0.12, y, Math.sin(a) * rr);
      }
      trunkGeo.computeVertexNormals();
    }
    const trunk = new THREE.Mesh(trunkGeo, T.add(new THREE.MeshStandardMaterial({ color: 0x4a3828, roughness: 1 })));
    trunk.position.y = 0.15;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    ctx.scene.add(trunk);

    // roots (tapered tubes hugging the terrain) + obstacle discs + moss cushions
    const obstacles: Array<{ x: number; z: number; r: number; w: number; solid: number }> = [
      { x: 0, z: 0, r: 1.0, w: 1.0, solid: 1.0 },
    ];
    for (const b of LL_BOULDERS) obstacles.push({ x: b.x, z: b.z, r: b.r, w: 0.9, solid: 0.95 });
    const rootAcc = newTubeAcc();
    const mossPts: THREE.Vector3[] = [];
    const rootCol = new THREE.Color(0x4a3828);
    for (let k = 0; k < 7; k++) {
      const th = (k / 7) * Math.PI * 2 + (hash2(k, 11) - 0.5) * 0.5;
      const L = 3.0 + hash2(k, 5) * 1.5;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 1.0001; s += 1 / 20) {
        const d = lerp(0.5, L, s);
        const wig = Math.sin(s * 5 + k) * 0.28 * s;
        const x = Math.cos(th) * d - Math.sin(th) * wig;
        const z = Math.sin(th) * d + Math.cos(th) * wig;
        const y = litterHeight(x, z) + 0.15 + (1 - s) * (1 - s) * 0.85 + 0.03;
        pts.push(new THREE.Vector3(x, y, z));
      }
      const radii = pts.map((_, i) => 0.09 + 0.32 * Math.pow(1 - i / (pts.length - 1), 1.4));
      pushTube(rootAcc, pts, radii, 8, rootCol, rootCol);
      pts.forEach((pt, i) => {
        if (i % 3 === 1 && i > 2) {
          mossPts.push(pt.clone().add(new THREE.Vector3(0, radii[i] * 0.7, 0)));
          obstacles.push({ x: pt.x, z: pt.z, r: radii[i] + 0.15, w: 0.5, solid: 0.7 });
        }
      });
    }
    const rootGeo = T.add(tubeToGeometry(rootAcc, false));
    const roots = new THREE.Mesh(rootGeo, T.add(new THREE.MeshStandardMaterial({ color: 0x4d3a28, roughness: 1 })));
    roots.castShadow = true;
    roots.receiveShadow = true;
    roots.frustumCulled = false;
    ctx.scene.add(roots);

    const mossGeo = T.add(new THREE.IcosahedronGeometry(1, 1));
    const mossMat = T.add(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }));
    const moss = makeInst(T, ctx.scene, mossGeo, mossMat, 120, { cast: false });
    const dummy = new THREE.Object3D();
    const tc = new THREE.Color();
    mossPts.forEach((p, i) => {
      dummy.position.copy(p);
      dummy.rotation.set(0, hash2(i, 2) * 6, 0);
      const s = 0.16 + 0.12 * hash2(i, 4);
      dummy.scale.set(s * 1.5, s * 0.6, s * 1.2);
      dummy.updateMatrix();
      moss.setMatrixAt(i, dummy.matrix);
      moss.setColorAt(i, tc.setRGB(0.12 + 0.1 * hash2(i, 6), 0.35 + 0.2 * hash2(i, 8), 0.08));
    });
    flushInst(moss, mossPts.length);

    // mossy boulders
    const boulderGeo = T.add(makeBoulderGeo(2, 0.8));
    {
      const p = boulderGeo.attributes.position as THREE.BufferAttribute;
      const n = boulderGeo.attributes.normal as THREE.BufferAttribute;
      const col = new Float32Array(p.count * 3);
      const rock = new THREE.Color(0x77736a);
      const mo = new THREE.Color(0x3c6a2a);
      const c = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const m = smooth(0.35, 0.8, n.getY(i) + (hash3(p.getX(i) * 4, p.getZ(i) * 4, 1) - 0.5) * 0.4);
        c.copy(rock).lerp(mo, m);
        col[i * 3] = c.r;
        col[i * 3 + 1] = c.g;
        col[i * 3 + 2] = c.b;
      }
      boulderGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    const boulderMat = T.add(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
    for (const b of LL_BOULDERS) {
      const m = new THREE.Mesh(boulderGeo, boulderMat);
      m.position.set(b.x, heightAt(b.x, b.z) + b.r * 0.25, b.z);
      m.scale.set(b.r * 1.1, b.r * 0.95, b.r);
      m.rotation.y = b.x;
      m.castShadow = true;
      m.receiveShadow = true;
      ctx.scene.add(m);
    }

    // invisible canopy → dappled sunlight (shadow-only leaf cards)
    const canopyMat = T.add(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
    const canopy = makeInst(T, ctx.scene, T.add(new THREE.PlaneGeometry(1.8, 1.3)), canopyMat, 190, { receive: false });
    {
      const r = rng(606);
      for (let i = 0; i < 190; i++) {
        const a = r() * Math.PI * 2;
        const d = 7.5 * Math.sqrt(r());
        dummy.position.set(Math.cos(a) * d, 7.4 + r() * 2.2, Math.sin(a) * d);
        dummy.rotation.set(r() * 3, r() * 3, r() * 3);
        dummy.scale.setScalar(0.7 + r() * 0.9);
        dummy.updateMatrix();
        canopy.setMatrixAt(i, dummy.matrix);
      }
      flushInst(canopy, 190);
    }

    // ── density field: canopy falloff + wind-drift pooling + hollows
    const density = (x: number, z: number, wind: number): number => {
      const r = Math.hypot(x, z);
      for (const o of obstacles) {
        if (Math.hypot(x - o.x, z - o.z) < o.r * o.solid) return 0;
      }
      const rs = Math.hypot(x - WIND.x * wind * 1.4, z - WIND.y * wind * 1.4);
      let d = (0.07 + 0.62 * (1 - smooth(3.4, 6.6, rs))) * (1 - 0.3 * wind);
      let pool = 0;
      for (const o of obstacles) {
        const dx = x - o.x;
        const dz = z - o.z;
        const along = (dx * WIND.x + dz * WIND.y) / o.r;
        const lat = (-dx * WIND.y + dz * WIND.x) / o.r;
        if (Math.abs(lat) > 3 || along < -2.5 || along > 4.5) continue;
        const latF = Math.exp((-lat * lat) / 1.1);
        const lee = along > 0 ? smooth(0, 0.8, along) * Math.exp(-along * 0.55) : 0;
        const windward = along < 0 ? Math.exp(-((along + 1.15) * (along + 1.15)) / 0.35) : 0;
        pool += o.w * latF * (1.05 * lee + 0.65 * windward);
      }
      d += wind * pool * (0.3 + 0.7 * (1 - smooth(4, 9, r)));
      d += 0.35 * smooth(-0.05, -0.28, heightAt(x, z));
      return Math.max(d, 0);
    };

    const leafGeo = T.add(makeLeafGeo().rotateX(-Math.PI / 2));
    const leafMat = T.add(new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }));
    const twigGeo = T.add(new THREE.CylinderGeometry(0.012, 0.017, 0.55, 5).rotateZ(Math.PI / 2));
    const twigMat = T.add(new THREE.MeshStandardMaterial({ color: 0x5b4126, roughness: 1 }));
    const needleGeo = T.add(new THREE.BoxGeometry(0.012, 0.008, 0.17));
    const needleMat = T.add(new THREE.MeshStandardMaterial({ roughness: 0.9 }));
    const litter = new THREE.Group();
    ctx.scene.add(litter);
    const leaves = makeInst(T, litter, leafGeo, leafMat, 2300);
    const twigs = makeInst(T, litter, twigGeo, twigMat, 320);
    const needles = makeInst(T, litter, needleGeo, needleMat, 720);
    const LEAF_PAL = [0xd9a521, 0xc7891b, 0xa8441b, 0x6b3d1e, 0xd9741e, 0x8a7a2b, 0xb08a4a, 0x9a3a18];

    const sampleField = (count: number, wind: number, seed: number, fn: (x: number, z: number, d: number, r: () => number, i: number) => void) => {
      const r = rng(seed);
      let n = 0;
      let tries = 0;
      while (n < count && tries < count * 60 + 200) {
        tries++;
        const a = r() * Math.PI * 2;
        const rad = 7.2 * Math.sqrt(r());
        const x = Math.cos(a) * rad;
        const z = Math.sin(a) * rad;
        const d = density(x, z, wind);
        if (r() < Math.min(1, d)) {
          fn(x, z, d, r, n);
          n++;
        }
      }
      return n;
    };

    const buildLitter = (dens: number, wind: number) => {
      const nl = sampleField(Math.round(2000 * dens), wind, 2024, (x, z, d, r, i) => {
        dummy.position.set(x, heightAt(x, z) + 0.014 + r() * 0.05 * clamp(d, 0, 1.8), z);
        dummy.rotation.set((r() - 0.5) * 0.5, r() * Math.PI * 2, (r() - 0.5) * 0.5);
        dummy.scale.setScalar(0.34 + 0.3 * r());
        dummy.updateMatrix();
        leaves.setMatrixAt(i, dummy.matrix);
        const pal = LEAF_PAL[Math.floor(r() * r() * LEAF_PAL.length)];
        leaves.setColorAt(i, colorAt(tc, pal, 0.75 + 0.5 * r()));
      });
      const nt = sampleField(Math.round(260 * dens), wind, 99, (x, z, d, r, i) => {
        dummy.position.set(x, heightAt(x, z) + 0.035 + r() * 0.03, z);
        dummy.rotation.set((r() - 0.5) * 0.2, r() * Math.PI * 2, (r() - 0.5) * 0.2);
        dummy.scale.set(0.5 + r() * 1.0, 1, 1);
        dummy.updateMatrix();
        twigs.setMatrixAt(i, dummy.matrix);
        twigs.setColorAt(i, colorAt(tc, 0x6b4a2a, 0.7 + 0.6 * r()));
      });
      const nn = sampleField(Math.round(560 * dens), wind, 31, (x, z, d, r, i) => {
        dummy.position.set(x, heightAt(x, z) + 0.03 + r() * 0.04, z);
        dummy.rotation.set((r() - 0.5) * 0.4, r() * Math.PI * 2, 0);
        dummy.scale.setScalar(0.7 + 0.6 * r());
        dummy.updateMatrix();
        needles.setMatrixAt(i, dummy.matrix);
        needles.setColorAt(i, colorAt(tc, r() < 0.5 ? 0xa0883a : 0x6f7a2a, 0.8 + 0.4 * r()));
      });
      flushInst(leaves, nl);
      flushInst(twigs, nt);
      flushInst(needles, nn);
      return nl;
    };

    // ── X-Ray: heatmap, drip-line, wind arrows
    const HM = 96;
    const heatData = new Uint8Array(HM * HM * 4);
    const heatTex = T.add(new THREE.DataTexture(heatData, HM, HM, THREE.RGBAFormat));
    heatTex.magFilter = THREE.LinearFilter;
    heatTex.minFilter = THREE.LinearFilter;
    heatTex.colorSpace = THREE.SRGBColorSpace;
    const heat = new THREE.Mesh(
      geo,
      T.add(
        new THREE.MeshBasicMaterial({
          map: heatTex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
          toneMapped: false,
        })
      )
    );
    heat.position.y = 0.04;
    heat.renderOrder = 3;
    heat.visible = false;
    ctx.scene.add(heat);
    const heatC = new THREE.Color();
    const writeHeat = (wind: number) => {
      for (let iz = 0; iz < HM; iz++) {
        for (let ix = 0; ix < HM; ix++) {
          const x = (ix / (HM - 1) - 0.5) * LL_S;
          const z = (iz / (HM - 1) - 0.5) * LL_S;
          const d = density(x, z, wind);
          const t = clamp(d / 1.4, 0, 1);
          // blue (sparse) → cyan → green → gold (deep drift)
          if (t < 0.33) heatC.set(0x2563eb).lerp(new THREE.Color(0x22d3ee), t / 0.33);
          else if (t < 0.66) heatC.set(0x22d3ee).lerp(new THREE.Color(0x84cc16), (t - 0.33) / 0.33);
          else heatC.set(0x84cc16).lerp(new THREE.Color(0xfbbf24), (t - 0.66) / 0.34);
          const o = (iz * HM + ix) * 4;
          const inside = Math.hypot(x, z) < 7.3 && d > 0.001;
          heatData[o] = Math.round(heatC.r * 255);
          heatData[o + 1] = Math.round(heatC.g * 255);
          heatData[o + 2] = Math.round(heatC.b * 255);
          heatData[o + 3] = inside ? 150 : 0;
        }
      }
      heatTex.needsUpdate = true;
    };

    const DRIP = 4.4;
    const dripGeo = T.add(new THREE.BufferGeometry());
    {
      const segs = 180;
      const pos: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        for (const rr of [DRIP - 0.045, DRIP + 0.045]) {
          const x = Math.cos(a) * rr;
          const z = Math.sin(a) * rr;
          pos.push(x, heightAt(x, z) + 0.08, z);
        }
        if (i < segs) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      dripGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      dripGeo.setIndex(idx);
    }
    const drip = new THREE.Mesh(
      dripGeo,
      T.add(new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, depthTest: false, toneMapped: false }))
    );
    drip.renderOrder = 5;
    drip.visible = false;
    drip.frustumCulled = false;
    ctx.scene.add(drip);

    const arrowGeo = T.add(
      mergeParts([
        new THREE.CylinderGeometry(0.028, 0.028, 0.6, 6).rotateZ(-Math.PI / 2).translate(0.3, 0, 0),
        new THREE.ConeGeometry(0.1, 0.26, 8).rotateZ(-Math.PI / 2).translate(0.73, 0, 0),
      ])
    );
    const arrows = makeInst(
      T,
      ctx.scene,
      arrowGeo,
      T.add(new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false, depthTest: false })),
      100,
      { cast: false, receive: false }
    );
    arrows.renderOrder = 5;
    arrows.visible = false;
    const writeArrows = (wind: number) => {
      let n = 0;
      for (let gz = -4; gz <= 4; gz++) {
        for (let gx = -4; gx <= 4; gx++) {
          const x = gx * 1.55;
          const z = gz * 1.55;
          const r = Math.hypot(x, z);
          if (r < 1.5 || r > 7) continue;
          const ang = Math.atan2(WIND.y, WIND.x) + 0.3 * Math.sin(x * 0.55 + 1) * Math.cos(z * 0.5);
          dummy.position.set(x, heightAt(x, z) + 0.5, z);
          dummy.rotation.set(0, -ang, 0);
          dummy.scale.setScalar(0.35 + 0.9 * wind);
          dummy.updateMatrix();
          arrows.setMatrixAt(n, dummy.matrix);
          arrows.setColorAt(n, tc.set(0xfbbf24));
          n++;
        }
      }
      flushInst(arrows, n);
    };

    let lastKey = '';
    let lastWind = -1;
    let leafCount = 0;
    return {
      update: (t) => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const dens = p.density ?? 0.8;
        const wind = p.windDrift ?? 0.65;
        const key = `${dens.toFixed(2)}|${wind.toFixed(2)}`;
        if (key !== lastKey) {
          lastKey = key;
          leafCount = buildLitter(dens, wind);
        }
        const gMode = on ? 'on' : 'off';
        if (gMode !== lastGroundMode) {
          lastGroundMode = gMode;
          writeGround(on);
        }
        if (xray && wind !== lastWind) {
          lastWind = wind;
          writeHeat(wind);
          writeArrows(wind);
        }
        litter.visible = on && !xray;
        heat.visible = xray;
        drip.visible = xray;
        arrows.visible = xray;
        canopy.position.set(Math.sin(t * 0.45) * 0.35, 0, Math.cos(t * 0.33) * 0.25);
        return on ? `LITTER ON · ${leafCount.toLocaleString('en-US')} LEAVES · WIND POOLED` : 'BARE SOIL · STERILE FLOOR';
      },
      dispose: () => T.disposeAll(),
    };
  },
});

// ───────────────────────────── shared GLSL noise ─────────────────────────────

const NOISE_GLSL = /* glsl */ `
  float gh21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float gn(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(gh21(i), gh21(i + vec2(1.0, 0.0)), f.x), mix(gh21(i + vec2(0.0, 1.0)), gh21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float gfbm(vec2 p) {
    float a = 0.5; float s = 0.0;
    for (int i = 0; i < 5; i++) { s += a * gn(p); p = p * 2.03 + vec2(17.3, -9.1); a *= 0.5; }
    return s;
  }
  float gh31(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float gn3(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(gh31(i), gh31(i + vec3(1, 0, 0)), f.x), mix(gh31(i + vec3(0, 1, 0)), gh31(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(gh31(i + vec3(0, 0, 1)), gh31(i + vec3(1, 0, 1)), f.x), mix(gh31(i + vec3(0, 1, 1)), gh31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float gfbm3(vec3 p) {
    float a = 0.5; float s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * gn3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
    return s;
  }
`;

// ═══════════════════════ 5 · TERRAIN BLENDING (OBJECTS INTO GROUND) ═══════════════════════

const TB_N = 129;
const TB_S = 22;

function ruinHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const plaza = 1 - smooth(5, 9.5, r);
  const n = (fbm(x * 0.2 + 2, z * 0.2 + 8, 4) - 0.5) * 1.8;
  const detail = (fbm(x * 0.9, z * 0.9, 3) - 0.5) * 0.25;
  return 0.75 + n * (1 - plaza * 0.6) + detail * (1 - plaza * 0.5) + 0.25 * plaza;
}

/** Smooth, lumpy stone: box/cylinder/ico with positional noise displacement (coherent across duplicated verts). */
function lumpy(g: THREE.BufferGeometry, seed: number, amp: number, radial = true): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const len = Math.max(v.length(), 1e-4);
    const lump = (vnoise(v.x * 2.4 + seed, v.y * 2.4 + v.z * 1.7) - 0.5) * 2 * amp;
    const fine = (hash3(v.x * 9 + seed, v.y * 9, v.z * 9) - 0.5) * amp * 0.5;
    const k = (lump + fine) / (radial ? len : 1);
    p.setXYZ(i, v.x + v.x * k * (radial ? 1 : 0.6), v.y + v.y * k * (radial ? 1 : 0.6), v.z + v.z * k * (radial ? 1 : 0.6));
  }
  g.computeVertexNormals();
  return g;
}

function smoothIco(detail: number, seed: number, amp: number): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-4);
  return lumpy(g, seed, amp, true);
}

const BLEND_GLSL = /* glsl */ `
  uniform sampler2D uHeightTex;
  uniform float uSize;
  uniform vec2 uTP;
  uniform float uOn;
  uniform float uBlendH;
  uniform float uMoss;
  uniform float uXray;
  varying vec3 vWP;
  varying vec3 vWN;
  ${NOISE_GLSL}
  float terrH(vec2 xz) { return texture2D(uHeightTex, (xz / uSize + 0.5) * uTP.x + uTP.y).r; }
  vec3 terrN(vec2 xz) {
    float e = 0.14;
    float hl = terrH(xz - vec2(e, 0.0)); float hr = terrH(xz + vec2(e, 0.0));
    float hd = terrH(xz - vec2(0.0, e)); float hu = terrH(xz + vec2(0.0, e));
    return normalize(vec3(hl - hr, 2.0 * e, hd - hu));
  }
  vec3 groundAlbedo(vec2 xz) {
    float n = gfbm(xz * 1.4);
    float m = gfbm(xz * 0.55 + 7.0);
    vec3 grass = mix(vec3(0.12, 0.29, 0.07), vec3(0.30, 0.46, 0.12), n);
    vec3 soil = mix(vec3(0.20, 0.13, 0.08), vec3(0.29, 0.20, 0.11), n);
    return mix(grass, soil, smoothstep(0.52, 0.7, m));
  }
`;

function patchBlend(mat: THREE.MeshStandardMaterial, U: Record<string, THREE.IUniform>, isStone: boolean) {
  mat.onBeforeCompile = (sh) => {
    for (const k of Object.keys(U)) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nvarying vec3 vWN;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWN = normalize(mat3(modelMatrix) * objectNormal);`
      );
    const colorChunk = isStone
      ? `#include <color_fragment>
        float hh = vWP.y - terrH(vWP.xz);
        vec3 rockA = vec3(0.50, 0.48, 0.44) * (0.7 + 0.6 * gfbm3(vWP * 3.1 + 3.0));
        rockA = mix(rockA, rockA * vec3(0.84, 0.80, 0.70), smoothstep(0.4, 0.7, gn3(vec3(vWP.xz * 1.3, vWP.y * 6.0))));
        float noiseH = gfbm3(vWP * 1.8 + 11.0) - 0.5;
        float hn = hh + noiseH * 0.9 * uBlendH;
        float tOn = 1.0 - smoothstep(0.0, uBlendH, hn);
        float tOff = 1.0 - smoothstep(0.0, 0.035, hh);
        float tt = uOn > 0.5 ? tOn : 0.0;
        float mossN = gfbm3(vWP * 2.6 + 4.0);
        float mossM = 0.0;
        if (uOn > 0.5) {
          mossM = uMoss * smoothstep(0.25, 0.8, vWN.y + (mossN - 0.5) * 0.5)
                * (1.0 - smoothstep(0.0, 0.45 + uBlendH * 1.8, hh + (mossN - 0.5) * 0.5));
          mossM += uMoss * 0.35 * smoothstep(0.55, 0.9, vWN.y) * smoothstep(0.45, 0.7, mossN);
        }
        mossM = clamp(mossM, 0.0, 1.0);
        vec3 mossC = mix(vec3(0.09, 0.24, 0.05), vec3(0.22, 0.40, 0.09), gn3(vWP * 9.0));
        vec3 alb = mix(rockA, mossC, mossM);
        alb = mix(alb, groundAlbedo(vWP.xz), tt);
        float xt = uOn > 0.5 ? tOn : tOff;
        float xm = smoothstep(0.0, 0.05, xt);
        vec3 hot = mix(vec3(0.0, 0.95, 1.0), vec3(1.0, 0.0, 0.8), xt);
        if (uXray > 0.5) alb = mix(vec3(0.10), hot, xm);
        diffuseColor.rgb = alb;`
      : `#include <color_fragment>
        vec3 gA = groundAlbedo(vWP.xz);
        if (uXray > 0.5) gA = vec3(0.07) * (0.6 + 0.8 * gfbm(vWP.xz));
        diffuseColor.rgb = gA;`;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${BLEND_GLSL}`)
      .replace('#include <color_fragment>', colorChunk);
    if (isStone) {
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(0.74, 0.97, clamp(max(tt, mossM), 0.0, 1.0));`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          vec3 tN = normalize((viewMatrix * vec4(terrN(vWP.xz), 0.0)).xyz);
          normal = normalize(mix(normal, tN, clamp(tt * 0.85, 0.0, 1.0)));`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          if (uXray > 0.5) totalEmissiveRadiance = hot * xm * 2.0;`
        );
    }
  };
  mat.customProgramCacheKey = () => (isStone ? 'w18-blend-stone' : 'w18-blend-ground');
}

registerDiorama3DScene('terrain-blending-objects-into-ground', {
  meta: {
    code: 'SCENE · TERRAIN BLENDING',
    title: 'MOSSY RUINS · WORLD-HEIGHT BLEND SHADER',
    hint: 'Toggle OFF for razor-sharp seams — slide Blend Height & Moss Creep — X-Ray paints the blend factor t',
    accent: ACCENT,
  },
  orbit: { radius: 15.5, targetY: 1.8, theta: 0.55, phi: 1.12 },
  setup(ctx) {
    const T = createTracker();
    setupSun(ctx, {
      pos: new THREE.Vector3(7, 10, 5),
      intensity: 2.9,
      extent: 13.5,
      sky: 0xd8e9ff,
      ground: 0x4a5a35,
      hemiI: 0.9,
      bg: 0xb4d3ea,
      fog: [30, 80],
    });

    // terrain heightfield + baked half-float height texture for the blend shader
    const geo = makeGrid(T, TB_N, TB_S);
    const H = new Float32Array(TB_N * TB_N);
    const half = new Uint16Array(TB_N * TB_N);
    for (let iz = 0; iz < TB_N; iz++) {
      for (let ix = 0; ix < TB_N; ix++) {
        const h = ruinHeight((ix / (TB_N - 1) - 0.5) * TB_S, (iz / (TB_N - 1) - 0.5) * TB_S);
        H[iz * TB_N + ix] = h;
        half[iz * TB_N + ix] = THREE.DataUtils.toHalfFloat(h);
      }
    }
    applyHeights(geo, TB_N, TB_S, H);
    const heightTex = T.add(new THREE.DataTexture(half, TB_N, TB_N, THREE.RedFormat, THREE.HalfFloatType));
    heightTex.magFilter = THREE.LinearFilter;
    heightTex.minFilter = THREE.LinearFilter;
    heightTex.wrapS = heightTex.wrapT = THREE.ClampToEdgeWrapping;
    heightTex.needsUpdate = true;
    const heightAt = (x: number, z: number) => sampleGrid(H, TB_N, TB_S, x, z);

    const U: Record<string, THREE.IUniform> = {
      uHeightTex: { value: heightTex },
      uSize: { value: TB_S },
      uTP: { value: new THREE.Vector2((TB_N - 1) / TB_N, 0.5 / TB_N) },
      uOn: { value: 1 },
      uBlendH: { value: 0.45 },
      uMoss: { value: 0.7 },
      uXray: { value: 0 },
    };
    const groundMat = T.add(new THREE.MeshStandardMaterial({ roughness: 0.95 }));
    patchBlend(groundMat, U, false);
    const ground = new THREE.Mesh(geo, groundMat);
    ground.receiveShadow = true;
    ctx.scene.add(ground);
    const skirt = makeSkirt(T, ctx.scene, TB_N, -0.8, 0x3a2a1a);
    skirt.update(geo.attributes.position as THREE.BufferAttribute);

    const stoneMat = T.add(new THREE.MeshStandardMaterial({ roughness: 0.8 }));
    patchBlend(stoneMat, U, true);
    const addStone = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx: number, ry: number, rz: number, sc?: THREE.Vector3) => {
      T.add(g);
      const m = new THREE.Mesh(g, stoneMat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      if (sc) m.scale.copy(sc);
      m.castShadow = true;
      m.receiveShadow = true;
      ctx.scene.add(m);
      return m;
    };

    // pillars
    const baseY = Math.max(heightAt(-1.95, 0), heightAt(1.95, 0)) - 0.4;
    for (const sx of [-1.95, 1.95]) {
      for (let k = 0; k < 3; k++) {
        const j = hash2(k + (sx > 0 ? 10 : 0), 7);
        addStone(
          lumpy(new THREE.BoxGeometry(1.15, 1.0, 1.15, 8, 8, 8), k * 3 + sx, 0.07, false),
          sx + (j - 0.5) * 0.08,
          baseY + 0.5 + k * 1.0,
          (hash2(k, 3) - 0.5) * 0.1,
          0,
          (j - 0.5) * 0.12,
          0
        );
      }
    }
    // arch voussoirs
    const archC = new THREE.Vector2(0, baseY + 3.0);
    const nVous = 9;
    for (let k = 0; k < nVous; k++) {
      const a = (k / (nVous - 1)) * Math.PI;
      const keystone = k === (nVous - 1) / 2;
      addStone(
        lumpy(new THREE.BoxGeometry(0.82, keystone ? 0.9 : 0.7, 1.15, 8, 8, 8), 40 + k, 0.06, false),
        archC.x + Math.cos(a) * 1.95,
        archC.y + Math.sin(a) * 1.95,
        0,
        0,
        0,
        a + Math.PI / 2
      );
    }
    // broken wall + fallen column + boulders + rubble
    addStone(lumpy(new THREE.BoxGeometry(1.5, 0.9, 1.0, 8, 8, 8), 70, 0.08, false), -4.5, heightAt(-4.5, 1.2) + 0.25, 1.2, 0, 0.5, 0.04);
    addStone(lumpy(new THREE.BoxGeometry(1.2, 0.8, 0.9, 8, 8, 8), 71, 0.08, false), -4.2, heightAt(-4.2, 1.1) + 1.0, 1.15, 0.05, 0.7, 0.02);
    addStone(
      lumpy(new THREE.CylinderGeometry(0.55, 0.55, 3.2, 20, 14), 77, 0.06, false),
      3.7,
      heightAt(3.7, -2.7) + 0.25,
      -2.7,
      0.1,
      0.6,
      Math.PI / 2 + 0.05
    );
    const bou: Array<[number, number, number]> = [
      [-3.3, -2.5, 1.25],
      [4.9, 2.3, 1.05],
      [-5.2, 3.8, 0.85],
      [1.9, 4.1, 0.75],
      [2.7, -4.8, 0.9],
    ];
    bou.forEach(([x, z, r], i) => {
      addStone(smoothIco(3, i * 5, 0.2), x, heightAt(x, z) + r * 0.15, z, 0, i, 0, new THREE.Vector3(r, r * 0.8, r * 0.95));
    });
    for (let i = 0; i < 11; i++) {
      const a = hash2(i, 31) * Math.PI * 2;
      const d = 2.6 + hash2(i, 32) * 4.4;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const r = 0.16 + hash2(i, 33) * 0.26;
      addStone(smoothIco(2, 90 + i, 0.25), x, heightAt(x, z) + r * 0.1, z, 0, i, 0, new THREE.Vector3(r * 1.2, r * 0.8, r));
    }

    return {
      update: () => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const blendH = p.blendHeight ?? 0.45;
        U.uOn.value = on ? 1 : 0;
        U.uBlendH.value = Math.max(0.02, blendH);
        U.uMoss.value = p.mossUp ?? 0.7;
        U.uXray.value = xray ? 1 : 0;
        return on
          ? `TERRAIN BLEND ON · SEAM ${blendH.toFixed(2)}m · NORMALS MERGED`
          : 'HARD INTERSECTION · VISIBLE SEAM';
      },
      dispose: () => T.disposeAll(),
    };
  },
});

// ═══════════════════════ 6 · EROSION & HYDROLOGY ═══════════════════════

const ER_N = 128;
const ER_S = 18;
const ER_HS = 6.2;
const ER_MAX_DROPLETS = 32000;

function erosionBase(): Float32Array {
  const base = new Float32Array(ER_N * ER_N);
  for (let iz = 0; iz < ER_N; iz++) {
    for (let ix = 0; ix < ER_N; ix++) {
      const u = ix / (ER_N - 1);
      const v = iz / (ER_N - 1);
      const wx = fbm(u * 3.2 + 4.1, v * 3.2 + 1.3, 3);
      const wz = fbm(u * 3.2 - 2.2, v * 3.2 + 7.7, 3);
      let h = fbm(u * 3.0 + wx * 0.7, v * 3.0 + wz * 0.7, 4);
      h = clamp((h - 0.25) / 0.5, 0, 1);
      const d = Math.hypot(u - 0.5, v - 0.5) / 0.5;
      const mask = 1 - smooth(0.5, 1.0, d);
      const bump = 0.3 * Math.exp(-d * d * 5);
      base[iz * ER_N + ix] = clamp((0.06 + 0.8 * h + bump) * mask, 0, 1.2);
    }
  }
  return base;
}

/** Hydraulic droplet erosion (Beyer / Lague): inertia-steered droplets carry sediment downhill. */
function createErosionSim(base: Float32Array) {
  const N = ER_N;
  const INERTIA = 0.05;
  const CAPF = 3.0;
  const MIN_SLOPE = 0.01;
  const ERODE = 0.2;
  const DEPOSIT = 0.3;
  const EVAP = 0.012;
  const GRAV = 4;
  const MAXLIFE = 40;
  const BR = 3;
  const brx: number[] = [];
  const brz: number[] = [];
  const brw: number[] = [];
  for (let dz = -BR; dz <= BR; dz++) {
    for (let dx = -BR; dx <= BR; dx++) {
      const d = Math.hypot(dx, dz);
      if (d < BR) {
        brx.push(dx);
        brz.push(dz);
        brw.push(1 - d / BR);
      }
    }
  }
  const sim = {
    h: new Float32Array(base),
    flow: new Float32Array(N * N),
    ero: new Float32Array(N * N),
    dep: new Float32Array(N * N),
    done: 0,
    rand: rng(5150),
    reset() {
      sim.h.set(base);
      sim.flow.fill(0);
      sim.ero.fill(0);
      sim.dep.fill(0);
      sim.done = 0;
      sim.rand = rng(5150);
    },
    run(count: number) {
      const { h, flow, ero, dep, rand } = sim;
      for (let it = 0; it < count; it++) {
        let px = 1 + rand() * (N - 3);
        let pz = 1 + rand() * (N - 3);
        let dx = 0;
        let dz = 0;
        let speed = 1;
        let water = 1;
        let sed = 0;
        for (let life = 0; life < MAXLIFE; life++) {
          const nx = px | 0;
          const nz = pz | 0;
          const ox = px - nx;
          const oz = pz - nz;
          const i = nz * N + nx;
          const hNW = h[i];
          const hNE = h[i + 1];
          const hSW = h[i + N];
          const hSE = h[i + N + 1];
          const gx = (hNE - hNW) * (1 - oz) + (hSE - hSW) * oz;
          const gz = (hSW - hNW) * (1 - ox) + (hSE - hNE) * ox;
          const height = hNW * (1 - ox) * (1 - oz) + hNE * ox * (1 - oz) + hSW * (1 - ox) * oz + hSE * ox * oz;
          dx = dx * INERTIA - gx * (1 - INERTIA);
          dz = dz * INERTIA - gz * (1 - INERTIA);
          const len = Math.hypot(dx, dz);
          if (len !== 0) {
            dx /= len;
            dz /= len;
          }
          flow[i] += water * (1 - ox) * (1 - oz);
          flow[i + 1] += water * ox * (1 - oz);
          flow[i + N] += water * (1 - ox) * oz;
          flow[i + N + 1] += water * ox * oz;
          px += dx;
          pz += dz;
          if ((dx === 0 && dz === 0) || px < 0 || px >= N - 1 || pz < 0 || pz >= N - 1) break;
          const mx = px | 0;
          const mz = pz | 0;
          const qx = px - mx;
          const qz = pz - mz;
          const mi = mz * N + mx;
          const newH = h[mi] * (1 - qx) * (1 - qz) + h[mi + 1] * qx * (1 - qz) + h[mi + N] * (1 - qx) * qz + h[mi + N + 1] * qx * qz;
          const dH = newH - height;
          const cap = Math.max(-dH, MIN_SLOPE) * speed * water * CAPF;
          if (sed > cap || dH > 0) {
            const amt = dH > 0 ? Math.min(dH, sed) : (sed - cap) * DEPOSIT;
            sed -= amt;
            const a0 = amt * (1 - ox) * (1 - oz);
            const a1 = amt * ox * (1 - oz);
            const a2 = amt * (1 - ox) * oz;
            const a3 = amt * ox * oz;
            h[i] += a0;
            h[i + 1] += a1;
            h[i + N] += a2;
            h[i + N + 1] += a3;
            dep[i] += a0;
            dep[i + 1] += a1;
            dep[i + N] += a2;
            dep[i + N + 1] += a3;
          } else {
            const amt = Math.min((cap - sed) * ERODE, -dH);
            let sw = 0;
            for (let k = 0; k < brw.length; k++) {
              const cx = nx + brx[k];
              const cz = nz + brz[k];
              if (cx >= 0 && cx < N && cz >= 0 && cz < N) sw += brw[k];
            }
            for (let k = 0; k < brw.length; k++) {
              const cx = nx + brx[k];
              const cz = nz + brz[k];
              if (cx < 0 || cx >= N || cz < 0 || cz >= N) continue;
              const j = cz * N + cx;
              const take = Math.min(h[j], (amt * brw[k]) / sw);
              h[j] -= take;
              sed += take;
              ero[j] += take;
            }
          }
          speed = Math.sqrt(Math.max(0, speed * speed + dH * GRAV));
          water *= 1 - EVAP;
        }
      }
      sim.done += count;
    },
  };
  return sim;
}

registerDiorama3DScene('erosion-hydrology', {
  meta: {
    code: 'SCENE · EROSION & HYDROLOGY',
    title: 'MASSIF · HYDRAULIC DROPLET EROSION',
    hint: 'Toggle OFF for raw fBm hills — slide Droplets & Flow Visibility — X-Ray shows rivers, carved ridges & sediment fans',
    accent: ACCENT,
  },
  orbit: { radius: 17.5, targetY: 1.8, theta: 0.7, phi: 1.0 },
  setup(ctx) {
    const T = createTracker();
    setupSun(ctx, {
      pos: new THREE.Vector3(8, 10, 5),
      intensity: 2.8,
      extent: 14,
      sky: 0xd2e4ff,
      ground: 0x4b5240,
      hemiI: 0.85,
      bg: 0xa8c4de,
      fog: [28, 80],
    });

    const base = erosionBase();
    const sim = createErosionSim(base);
    const geo = makeGrid(T, ER_N, ER_S);
    const disp = new Float32Array(ER_N * ER_N);
    const showHeights = (src: Float32Array) => {
      for (let i = 0; i < disp.length; i++) disp[i] = src[i] * ER_HS;
      applyHeights(geo, ER_N, ER_S, disp);
      skirt.update(geo.attributes.position as THREE.BufferAttribute);
    };

    // hydrology map: R = flow accumulation (log), G = carved, B = deposited
    const mapData = new Uint8Array(ER_N * ER_N * 4);
    const mapTex = T.add(new THREE.DataTexture(mapData, ER_N, ER_N, THREE.RGBAFormat));
    mapTex.magFilter = THREE.LinearFilter;
    mapTex.minFilter = THREE.LinearFilter;
    mapTex.wrapS = mapTex.wrapT = THREE.ClampToEdgeWrapping;
    const refreshMap = () => {
      let fMax = 1;
      let eMax = 1e-6;
      let dMax = 1e-6;
      for (let i = 0; i < mapData.length / 4; i++) {
        if (sim.flow[i] > fMax) fMax = sim.flow[i];
        if (sim.ero[i] > eMax) eMax = sim.ero[i];
        if (sim.dep[i] > dMax) dMax = sim.dep[i];
      }
      const lf = Math.log(1 + fMax);
      for (let i = 0; i < mapData.length / 4; i++) {
        const f = Math.pow(clamp(Math.log(1 + sim.flow[i]) / lf, 0, 1), 2.2);
        mapData[i * 4] = Math.round(f * 255);
        mapData[i * 4 + 1] = Math.round(clamp(sim.ero[i] / (eMax * 0.2), 0, 1) * 255);
        mapData[i * 4 + 2] = Math.round(clamp(sim.dep[i] / (dMax * 0.2), 0, 1) * 255);
        mapData[i * 4 + 3] = 255;
      }
      mapTex.needsUpdate = true;
    };

    const U: Record<string, THREE.IUniform> = {
      uHydro: { value: mapTex },
      uTP: { value: new THREE.Vector2((ER_N - 1) / ER_N / ER_S, 0.5 / ER_N + 0.5 * ((ER_N - 1) / ER_N)) },
      uOn: { value: 1 },
      uRain: { value: 0.7 },
      uXray: { value: 0 },
      uTime: { value: 0 },
      uHS: { value: ER_HS },
    };
    const terrainMat = T.add(new THREE.MeshStandardMaterial({ roughness: 0.92 }));
    terrainMat.onBeforeCompile = (sh) => {
      for (const k of Object.keys(U)) sh.uniforms[k] = U[k];
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec2 uTP;
          varying vec2 vMapUv; varying vec3 vN; varying float vHgt; varying vec2 vWXZ;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vMapUv = position.xz * uTP.x + uTP.y;
          vN = normal; vHgt = position.y; vWXZ = position.xz;`
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uHydro; uniform float uOn; uniform float uRain; uniform float uXray; uniform float uTime; uniform float uHS;
          varying vec2 vMapUv; varying vec3 vN; varying float vHgt; varying vec2 vWXZ;
          ${NOISE_GLSL}`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec4 hm = texture2D(uHydro, vMapUv) * uOn;
          float sl = 1.0 - clamp(normalize(vN).y, 0.0, 1.0);
          float hn = vHgt / uHS;
          float nn = gfbm(vWXZ * 2.0);
          vec3 grass = mix(vec3(0.16, 0.30, 0.08), vec3(0.28, 0.40, 0.12), nn);
          vec3 rock = mix(vec3(0.34, 0.31, 0.28), vec3(0.50, 0.46, 0.41), nn);
          vec3 ccol = mix(grass, rock, smoothstep(0.10, 0.30, sl));
          ccol = mix(ccol, rock * 0.85, smoothstep(0.35, 0.6, hn));
          ccol = mix(ccol, vec3(0.93, 0.95, 0.98), smoothstep(0.62, 0.74, hn + (nn - 0.5) * 0.08) * (1.0 - smoothstep(0.25, 0.45, sl)));
          ccol = mix(ccol, vec3(0.64, 0.55, 0.38), clamp(hm.b * 1.6, 0.0, 1.0) * 0.75);
          float river = smoothstep(0.30, 0.62, hm.r) * uRain;
          ccol = mix(ccol, vec3(0.07, 0.40, 0.74), river * 0.92);
          vec3 xcol = vec3(0.10 + 0.07 * hn);
          xcol = mix(xcol, vec3(1.0, 0.12, 0.08), clamp(hm.g * 1.4, 0.0, 1.0) * 0.9);
          xcol = mix(xcol, vec3(1.0, 0.72, 0.10), clamp(hm.b * 1.6, 0.0, 1.0) * 0.9);
          float xr = smoothstep(0.25, 0.6, hm.r);
          xcol = mix(xcol, vec3(0.05, 0.9, 1.0), xr);
          diffuseColor.rgb = uXray > 0.5 ? xcol : ccol;`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(0.92, 0.1, river);`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          if (uXray > 0.5) totalEmissiveRadiance += vec3(0.05, 0.9, 1.0) * xr * 1.8 + vec3(0.25, 0.04, 0.02) * clamp(hm.g, 0.0, 1.0) + vec3(0.3, 0.2, 0.0) * clamp(hm.b, 0.0, 1.0);
          else totalEmissiveRadiance += vec3(0.08, 0.45, 0.9) * river * (0.3 + 0.22 * sin(uTime * 3.0 + vWXZ.x * 7.0 + vWXZ.y * 5.0));`
        );
    };
    terrainMat.customProgramCacheKey = () => 'w18-erosion';
    const terrain = new THREE.Mesh(geo, terrainMat);
    terrain.castShadow = true;
    terrain.receiveShadow = true;
    ctx.scene.add(terrain);
    const skirt = makeSkirt(T, ctx.scene, ER_N, -1.0, 0x3a3128);

    showHeights(sim.h);
    refreshMap();
    let shownOn = true;
    let lastTarget = Math.round(0.75 * ER_MAX_DROPLETS);
    const PER_FRAME = 1400;

    return {
      update: (t) => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const iterations = p.iterations ?? 0.75;
        const target = Math.round(iterations * ER_MAX_DROPLETS);
        let dirty = false;
        if (target < sim.done) {
          sim.reset();
          dirty = true;
        }
        lastTarget = target;
        if (sim.done < target) {
          sim.run(Math.min(PER_FRAME, target - sim.done));
          dirty = true;
        }
        if (dirty) refreshMap();
        if (dirty || on !== shownOn) {
          shownOn = on;
          showHeights(on ? sim.h : base);
        }
        U.uOn.value = on ? 1 : 0;
        U.uRain.value = p.rain ?? 0.7;
        U.uXray.value = xray ? 1 : 0;
        U.uTime.value = t;
        if (!on) return 'RAW FBM NOISE · NO DRAINAGE';
        const k = (sim.done / 1000).toFixed(sim.done < 10000 ? 1 : 0);
        const progress = sim.done < lastTarget ? ` · SIMULATING ${Math.round((sim.done / lastTarget) * 100)}%` : '';
        return `EROSION ON · ${k}k DROPLETS · DENDRITIC VALLEYS${progress}`;
      },
      dispose: () => T.disposeAll(),
    };
  },
});
