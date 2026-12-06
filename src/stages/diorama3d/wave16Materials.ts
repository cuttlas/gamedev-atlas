import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { registerDiorama3DScene } from './registry';
import type { Diorama3DSceneContext } from './registry';

/**
 * Wave 16 — World 03 Materials batch (all `materials`, #EC4899):
 *   ggx-microfacet-model · multi-scatter-energy-compensation · roughness-metalness-workflow
 *   detail-maps · weathering-wear-masks
 * Every scene is self-contained: own geometry, custom GLSL, overlay plots and full GPU disposal.
 */

const ACCENT = '#EC4899';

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

type Uniforms = Record<string, THREE.IUniform>;

const VERT = /* glsl */ `
  varying vec3 vWPos;
  varying vec3 vWNor;
  varying vec3 vLocal;
  varying vec3 vLNor;
  varying vec3 vModelX;
  varying vec3 vModelY;
  varying vec3 vModelZ;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWPos = wp.xyz;
    vWNor = normalize(mat3(modelMatrix) * normal);
    vModelX = mat3(modelMatrix) * vec3(1.0, 0.0, 0.0);
    vModelY = mat3(modelMatrix) * vec3(0.0, 1.0, 0.0);
    vModelZ = mat3(modelMatrix) * vec3(0.0, 0.0, 1.0);
    vLocal = position;
    vLNor = normal;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

/** Shared fragment library: noise, GGX/Beckmann NDFs, Smith visibility, DFG split-sum, studio env, multi-scatter shading. */
const FRAG_LIB = /* glsl */ `
  varying vec3 vWPos;
  varying vec3 vWNor;
  varying vec3 vLocal;
  varying vec3 vLNor;
  varying vec3 vModelX;
  varying vec3 vModelY;
  varying vec3 vModelZ;
  #define K_PI 3.14159265359

  float k_sat(float x) { return clamp(x, 0.0, 1.0); }
  float k_lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

  float k_hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float k_noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(k_hash(i + vec3(0, 0, 0)), k_hash(i + vec3(1, 0, 0)), f.x),
          mix(k_hash(i + vec3(0, 1, 0)), k_hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(k_hash(i + vec3(0, 0, 1)), k_hash(i + vec3(1, 0, 1)), f.x),
          mix(k_hash(i + vec3(0, 1, 1)), k_hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float k_fbm(vec3 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 4; i++) {
      s += a * k_noise(p);
      p = p * 2.03 + vec3(1.7, 9.2, 3.1);
      a *= 0.5;
    }
    return s;
  }

  // Trowbridge-Reitz GGX:  D = a^2 / (pi * ((N.H)^2 (a^2 - 1) + 1)^2)
  float k_D_GGX(float NoH, float a) {
    float a2 = a * a;
    float d = NoH * NoH * (a2 - 1.0) + 1.0;
    return a2 / (K_PI * d * d);
  }
  // Beckmann:  D = exp((N.H^2 - 1) / (a^2 N.H^2)) / (pi a^2 N.H^4)
  float k_D_Beckmann(float NoH, float a) {
    float a2 = a * a;
    float n2 = max(NoH * NoH, 1e-4);
    return exp((n2 - 1.0) / (a2 * n2)) / (K_PI * a2 * n2 * n2);
  }
  // Height-correlated Smith-GGX visibility (V = G / (4 N.L N.V))
  float k_V_Smith(float NoL, float NoV, float a) {
    float a2 = a * a;
    float gv = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2);
    float gl = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2);
    return 0.5 / max(gv + gl, 1e-4);
  }
  vec3 k_F_Schlick(vec3 f0, float VoH) {
    return f0 + (1.0 - f0) * pow(1.0 - VoH, 5.0);
  }
  // Karis analytic DFG (split-sum scale/bias). Ess = x + y is the single-scatter albedo for F0 = 1.
  vec2 k_dfg(float rough, float NoV) {
    const vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022);
    const vec4 c1 = vec4(1.0, 0.0425, 1.04, -0.04);
    vec4 r = rough * c0 + c1;
    float a004 = min(r.x * r.x, exp2(-9.28 * NoV)) * r.x + r.y;
    return vec2(-1.04, 1.04) * a004 + r.zw;
  }

  // Analytic bright studio environment, pre-filtered by roughness (lobes widen, energy is preserved).
  float k_lobe(vec3 d, vec3 c, float size, float rough) {
    float s = size + rough * rough * 1.5;
    float a = acos(clamp(dot(d, c), -1.0, 1.0));
    return (size * size) / (s * s) * exp(-(a * a) / (s * s));
  }
  vec3 k_env(vec3 d, float rough) {
    float r2 = rough * rough;
    vec3 sky = mix(vec3(0.55, 0.60, 0.70), vec3(1.25, 1.28, 1.35), d.y * 0.5 + 0.5);
    vec3 flr = vec3(0.16, 0.14, 0.13);
    float h = smoothstep(-0.15 - r2 * 0.5, 0.15 + r2 * 0.5, d.y);
    vec3 base = mix(flr, sky, h);
    base = mix(base, vec3(0.62, 0.62, 0.66), r2 * 0.6);
    base += vec3(1.0, 0.93, 0.82) * 6.0 * k_lobe(d, normalize(vec3(0.5, 0.6, 0.7)), 0.35, rough);
    base += vec3(0.75, 0.85, 1.0) * 3.5 * k_lobe(d, normalize(vec3(-0.8, 0.35, 0.2)), 0.28, rough);
    base += vec3(1.0) * 4.0 * k_lobe(d, normalize(vec3(0.0, 1.0, -0.2)), 0.45, rough);
    base += vec3(1.0, 0.6, 0.4) * 2.0 * k_lobe(d, normalize(vec3(-0.2, 0.2, -1.0)), 0.3, rough);
    return base;
  }

  // Metal/rough PBR with Kulla-Conty / Fdez-Aguera multi-scatter compensation.
  //   Ess = E_s (single-scatter albedo), Ems = 1 - Ess, Favg = F0 + (1 - F0)/21
  //   f_ms = Favg^2 * Ess / (1 - Favg * Ems)   -> energy added = f_ms * Ems
  // 'delta' returns the recovered multi-scatter energy (scaled by compX) for X-Ray display.
  vec3 k_shadeMS(vec3 N, vec3 V, vec3 L, vec3 albedo, float metal, float rough, float lightI,
                 float ao, float comp, float compX, out vec3 delta) {
    rough = clamp(rough, 0.04, 1.0);
    float NoV = max(dot(N, V), 1e-3);
    float a = rough * rough;
    vec3 F0 = mix(vec3(0.04), albedo, metal);
    vec3 diffC = albedo * (1.0 - metal);
    vec2 ab = k_dfg(rough, NoV);
    float Ess = max(ab.x + ab.y, 0.05);
    float Ems = 1.0 - Ess;
    vec3 FssEss = F0 * ab.x + ab.y;
    vec3 Favg = F0 + (1.0 - F0) / 21.0;
    vec3 Fms = Favg * Favg * Ess / (1.0 - Favg * Ems);
    vec3 FmsEms = Fms * Ems;
    vec3 R = normalize(mix(reflect(-V, N), N, a));
    vec3 irr = k_env(N, 1.0);
    vec3 kd = diffC * max(vec3(1.0) - FssEss - comp * FmsEms, vec3(0.0));
    vec3 col = (kd * irr + FssEss * k_env(R, rough) + comp * FmsEms * irr) * ao;

    float NoL = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V);
    float NoH = max(dot(N, H), 1e-3);
    float VoH = max(dot(V, H), 0.0);
    vec3 F = k_F_Schlick(F0, VoH);
    vec3 dBase = K_PI * k_D_GGX(NoH, a) * k_V_Smith(NoL, NoV, a) * F * NoL * lightI;
    vec3 msGain = F0 * (1.0 / Ess - 1.0);
    col += kd * NoL * lightI + dBase * (vec3(1.0) + comp * msGain);
    delta = (FmsEms * irr * ao + dBase * msGain) * compX;
    return col;
  }
  vec3 k_shade(vec3 N, vec3 V, vec3 L, vec3 albedo, float metal, float rough, float lightI, float ao) {
    vec3 d;
    return k_shadeMS(N, V, L, albedo, metal, rough, lightI, ao, 1.0, 1.0, d);
  }
`;

const FRAG_FINISH = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

function makeShader(T: Tracker, uniforms: Uniforms, body: string): THREE.ShaderMaterial {
  return T.add(
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERT,
      fragmentShader: `${FRAG_LIB}\n${body}`,
    })
  );
}

function addFloor(
  ctx: Diorama3DSceneContext,
  T: Tracker,
  opts: { color: number; roughness: number; metalness?: number; radius?: number; map?: THREE.Texture | null }
): THREE.MeshStandardMaterial {
  const mat = T.add(
    new THREE.MeshStandardMaterial({
      color: opts.color,
      roughness: opts.roughness,
      metalness: opts.metalness ?? 0.0,
      map: opts.map ?? null,
    })
  );
  const geo = T.add(new THREE.CircleGeometry(opts.radius ?? 9, 72));
  const floor = new THREE.Mesh(geo, mat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  ctx.scene.add(floor);
  return mat;
}

/** World-space text label (sprite) with re-drawable text. */
function makeLabel3D(T: Tracker, text: string, color: string, worldW: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 112;
  const g = canvas.getContext('2d');
  const tex = T.add(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = T.add(new THREE.SpriteMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(worldW, (worldW * canvas.height) / canvas.width, 1);
  let last = '';
  const set = (t: string, c: string) => {
    const key = `${t}|${c}`;
    if (key === last || !g) return;
    last = key;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = 'rgba(6,6,10,0.72)';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.strokeStyle = c;
    g.lineWidth = 4;
    g.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
    g.fillStyle = c;
    g.font = '700 40px ui-monospace, Menlo, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t, canvas.width / 2, canvas.height / 2 + 2);
    tex.needsUpdate = true;
  };
  set(text, color);
  return { sprite, set };
}

/** Canvas-backed HUD plane drawn in the screen-space overlay pass. */
function makeOverlayPanel(T: Tracker, pxW: number, pxH: number, unitsW: number) {
  const canvas = document.createElement('canvas');
  canvas.width = pxW;
  canvas.height = pxH;
  const g = canvas.getContext('2d');
  const tex = T.add(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const geo = T.add(new THREE.PlaneGeometry(unitsW, (unitsW * pxH) / pxW));
  const mat = T.add(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 10;
  mesh.visible = false;
  return { mesh, g, tex, w: unitsW, h: (unitsW * pxH) / pxW, pxW, pxH };
}

function panelBackground(g: CanvasRenderingContext2D, w: number, h: number) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(7,7,11,0.86)';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(236,72,153,0.8)';
  g.lineWidth = 2;
  g.strokeRect(1, 1, w - 2, h - 2);
}

// ───────────────────────────── periodic noise / texture baking ─────────────────────────────

function ihash(x: number, y: number, s: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function pnoise(x: number, y: number, px: number, py: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const xa = ((x0 % px) + px) % px;
  const ya = ((y0 % py) + py) % py;
  const xb = (xa + 1) % px;
  const yb = (ya + 1) % py;
  const a = ihash(xa, ya, seed);
  const b = ihash(xb, ya, seed);
  const c = ihash(xa, yb, seed);
  const d = ihash(xb, yb, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
/** Tileable fBm; (u, v) in [0,1). px/py are the integer lattice periods of octave 0. */
function pfbm(u: number, v: number, px: number, py: number, oct: number, seed: number): number {
  let amp = 1;
  let sum = 0;
  let norm = 0;
  let fx = px;
  let fy = py;
  for (let i = 0; i < oct; i++) {
    sum += amp * pnoise(u * fx, v * fy, fx, fy, seed + i * 17);
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}
function smooth01(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
function byte(x: number): number {
  return Math.max(0, Math.min(255, Math.round(x * 255)));
}

/** Wrapped central-difference normal map (tangent space, +Z out) from a height field. */
function normalsFromHeight(h: Float32Array, size: number, strength: number): Float32Array {
  const out = new Float32Array(size * size * 3);
  for (let y = 0; y < size; y++) {
    const ym = ((y - 1 + size) % size) * size;
    const yp = ((y + 1) % size) * size;
    const yc = y * size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (h[yc + xp] - h[yc + xm]) * strength;
      const dy = (h[yp + x] - h[ym + x]) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const o = (yc + x) * 3;
      out[o] = -dx * inv;
      out[o + 1] = dy * inv;
      out[o + 2] = inv;
    }
  }
  return out;
}

function dataTexture(
  T: Tracker,
  data: Uint8Array,
  size: number,
  srgb: boolean
): THREE.DataTexture {
  const tex = T.add(new THREE.DataTexture(data, size, size, THREE.RGBAFormat));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function bakeNormalMap(T: Tracker, n: Float32Array, size: number, extra?: (i: number) => [number, number]): THREE.DataTexture {
  // RGB = encoded normal; A = 1  (when `extra` given: RG = normal xy, B/A = extra(i))
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = byte(n[i * 3] * 0.5 + 0.5);
    data[i * 4 + 1] = byte(n[i * 3 + 1] * 0.5 + 0.5);
    if (extra) {
      const [b, a] = extra(i);
      data[i * 4 + 2] = byte(b);
      data[i * 4 + 3] = byte(a);
    } else {
      data[i * 4 + 2] = byte(n[i * 3 + 2] * 0.5 + 0.5);
      data[i * 4 + 3] = 255;
    }
  }
  return dataTexture(T, data, size, false);
}

interface MaterialTextureSet {
  macroA: THREE.DataTexture;
  macroN: THREE.DataTexture;
  detail: THREE.DataTexture;
}

const MACRO_PX = 512;
const DETAIL_PX = 512;

function bakeStoneSet(T: Tracker): MaterialTextureSet {
  const S = MACRO_PX;
  const h = new Float32Array(S * S);
  const alb = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const base = pfbm(u, v, 3, 3, 3, 11);
      const vein = Math.pow(1 - Math.abs(pfbm(u, v, 2, 2, 3, 23) * 2 - 1), 7);
      const i = y * S + x;
      h[i] = base * 0.9 - vein * 0.25;
      const g = 0.36 + 0.34 * base - 0.16 * vein;
      alb[i * 4] = byte(g * 1.02);
      alb[i * 4 + 1] = byte(g * 0.97);
      alb[i * 4 + 2] = byte(g * 0.9);
      alb[i * 4 + 3] = 255;
    }
  }
  const macroN = bakeNormalMap(T, normalsFromHeight(h, S, 5), S);
  const macroA = dataTexture(T, alb, S, true);

  const D = DETAIL_PX;
  const dh = new Float32Array(D * D);
  const rough = new Float32Array(D * D);
  const cav = new Float32Array(D * D);
  for (let y = 0; y < D; y++) {
    for (let x = 0; x < D; x++) {
      const u = x / D;
      const v = y / D;
      const n1 = pfbm(u, v, 24, 24, 4, 31);
      const pore = smooth01(0.58, 0.72, pfbm(u, v, 40, 40, 2, 47));
      const grain = pfbm(u, v, 128, 128, 2, 53);
      const i = y * D + x;
      dh[i] = n1 * 0.7 - pore * 0.9 + grain * 0.3;
      rough[i] = 0.5 + (n1 - 0.5) * 0.9 + pore * 0.35;
      cav[i] = 1 - pore * 0.6 - (1 - grain) * 0.08;
    }
  }
  const detail = bakeNormalMap(T, normalsFromHeight(dh, D, 7), D, (i) => [rough[i], cav[i]]);
  return { macroA, macroN, detail };
}

function bakePanelSet(T: Tracker): MaterialTextureSet {
  const S = MACRO_PX / 2;
  const h = new Float32Array(S * S);
  const alb = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const base = pfbm(u, v, 2, 2, 3, 71);
      const patina = smooth01(0.55, 0.8, pfbm(u, v, 3, 3, 3, 79));
      const i = y * S + x;
      h[i] = base * 0.6;
      const g = 0.62 + 0.1 * (base - 0.5) - 0.18 * patina;
      alb[i * 4] = byte(g);
      alb[i * 4 + 1] = byte(g * 0.99 - patina * 0.02);
      alb[i * 4 + 2] = byte(g * 1.02 - patina * 0.05);
      alb[i * 4 + 3] = 255;
    }
  }
  const macroN = bakeNormalMap(T, normalsFromHeight(h, S, 3), S);
  const macroA = dataTexture(T, alb, S, true);

  const D = DETAIL_PX;
  const dh = new Float32Array(D * D);
  const rough = new Float32Array(D * D);
  const cav = new Float32Array(D * D);
  for (let y = 0; y < D; y++) {
    for (let x = 0; x < D; x++) {
      const u = x / D;
      const v = y / D;
      const brush = pfbm(u, v, 2, 300, 3, 61);
      const sc = smooth01(0.8, 0.92, pfbm(u, v, 1, 700, 1, 67));
      const sc2 = smooth01(0.84, 0.95, pfbm(u, v, 5, 220, 1, 83));
      const i = y * D + x;
      dh[i] = brush * 0.5 - (sc + sc2 * 0.7) * 0.7;
      rough[i] = 0.4 + 0.3 * brush + 0.25 * (sc + sc2);
      cav[i] = 1 - 0.25 * (sc + sc2);
    }
  }
  const detail = bakeNormalMap(T, normalsFromHeight(dh, D, 5), D, (i) => [rough[i], cav[i]]);
  return { macroA, macroN, detail };
}

function bakeDirtTexture(T: Tracker): THREE.DataTexture {
  const S = 256;
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const n = pfbm(u, v, 4, 4, 5, 91);
      const wet = smooth01(0.5, 0.7, pfbm(u, v, 3, 3, 3, 97));
      const g = 0.5 + n * 0.7 - wet * 0.25;
      const i = (y * S + x) * 4;
      data[i] = byte(0.2 * g + 0.02);
      data[i + 1] = byte(0.14 * g + 0.015);
      data[i + 2] = byte(0.09 * g + 0.01);
      data[i + 3] = 255;
    }
  }
  const tex = dataTexture(T, data, S, true);
  tex.repeat.set(5, 5);
  return tex;
}

// ───────────────────────────── 1 · GGX microfacet model ─────────────────────────────

const ggxD = (nh: number, a: number) => {
  const a2 = a * a;
  const d = nh * nh * (a2 - 1) + 1;
  return a2 / (Math.PI * d * d);
};
const beckD = (nh: number, a: number) => {
  const a2 = a * a;
  const n2 = Math.max(nh * nh, 1e-4);
  return Math.exp((n2 - 1) / (a2 * n2)) / (Math.PI * a2 * n2 * n2);
};
/** Fraction of cos-weighted NDF energy beyond `cutDeg` half-vector angle (tail energy). */
function tailEnergy(fn: (nh: number, a: number) => number, a: number, cutDeg: number): number {
  const steps = 600;
  let tail = 0;
  let total = 0;
  for (let i = 0; i < steps; i++) {
    const th = ((i + 0.5) / steps) * (Math.PI / 2);
    const w = fn(Math.cos(th), a) * Math.cos(th) * Math.sin(th);
    total += w;
    if ((th * 180) / Math.PI > cutDeg) tail += w;
  }
  return total > 0 ? tail / total : 0;
}

const GGX_FRAG = /* glsl */ `
  uniform vec3 uLightDir;
  uniform float uLightI;
  uniform float uAlpha;
  uniform float uMode;   // 0 = Beckmann, 1 = GGX
  uniform float uXray;
  uniform vec3 uF0;
  void main() {
    vec3 N = normalize(vWNor);
    vec3 V = normalize(cameraPosition - vWPos);
    vec3 L = normalize(uLightDir);
    vec3 H = normalize(L + V);
    float NoL = max(dot(N, L), 0.0);
    float NoV = max(dot(N, V), 1e-3);
    float NoH = max(dot(N, H), 1e-3);
    float VoH = max(dot(V, H), 0.0);
    float D = uMode > 0.5 ? k_D_GGX(NoH, uAlpha) : k_D_Beckmann(NoH, uAlpha);
    float Vis = k_V_Smith(NoL, NoV, uAlpha);
    vec3 F = k_F_Schlick(uF0, VoH);
    vec3 spec = D * Vis * F * NoL * uLightI * 1.6;
    vec3 R = reflect(-V, N);
    vec3 amb = uF0 * (0.035 + 0.07 * (R.y * 0.5 + 0.5)) * (0.5 + 0.5 * pow(1.0 - NoV, 2.0));
    vec3 col = spec + amb;
    if (uXray > 0.5) {
      // microfacet slope heatmap: log10(D) of the half-vector distribution at this pixel
      float t = clamp((log2(max(D, 1e-7)) + 12.0) / 20.0, 0.0, 1.0);
      vec3 tint = uMode > 0.5 ? vec3(0.93, 0.28, 0.6) : vec3(0.62, 0.66, 0.72);
      col = mix(vec3(0.015, 0.015, 0.04), tint, smoothstep(0.0, 0.85, t));
      col += vec3(1.0, 0.95, 0.9) * smoothstep(0.82, 1.0, t);
      col *= 0.78 + 0.22 * smoothstep(0.0, 0.12, abs(fract(t * 8.0) - 0.5) * 2.0);
    }
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

registerDiorama3DScene('ggx-microfacet-model', {
  meta: {
    code: 'SCENE · GGX MICROFACET',
    title: 'TWIN CHROME · BECKMANN vs GGX',
    hint: 'Drag to orbit — slide Roughness, toggle GGX OFF, X-Ray plots the NDF tails',
    accent: ACCENT,
  },
  orbit: { radius: 10.8, targetY: 1.3, theta: Math.PI / 2, phi: 1.2 },
  setup(ctx) {
    const T = createTracker();
    ctx.scene.environment = null;
    ctx.scene.background = new THREE.Color(0x07070b);
    ctx.hemi.intensity = 0.1;
    addFloor(ctx, T, { color: 0x15151c, roughness: 0.6, radius: 9 });

    const shared: Uniforms = {
      uLightDir: { value: new THREE.Vector3(0.5, 0.6, 0.6).normalize() },
      uLightI: { value: 2.4 },
      uAlpha: { value: 0.1 },
      uXray: { value: 0 },
    };
    const makeMat = (mode: number) =>
      makeShader(
        T,
        { ...shared, uMode: { value: mode }, uF0: { value: new THREE.Color(0.95, 0.93, 0.88) } },
        GGX_FRAG
      );
    const beckMat = makeMat(0);
    const ggxMat = makeMat(1);

    const sphereGeo = T.add(new THREE.SphereGeometry(1.0, 96, 64));
    const torusGeo = T.add(new THREE.TorusGeometry(0.62, 0.24, 48, 128));
    const ringGeo = T.add(new THREE.RingGeometry(1.35, 1.5, 64));
    const ringGrey = T.add(new THREE.MeshBasicMaterial({ color: 0x8a8f99, side: THREE.DoubleSide }));
    const ringPink = T.add(new THREE.MeshBasicMaterial({ color: 0xec4899, side: THREE.DoubleSide }));

    const xs = [-2.9, 2.9];
    const spheres: THREE.Mesh[] = [];
    const tori: THREE.Mesh[] = [];
    const rings: THREE.Mesh[] = [];
    xs.forEach((x, i) => {
      const s = new THREE.Mesh(sphereGeo, i === 0 ? beckMat : ggxMat);
      s.position.set(x, 1.25, -0.6);
      s.castShadow = true;
      ctx.scene.add(s);
      spheres.push(s);
      const t = new THREE.Mesh(torusGeo, i === 0 ? beckMat : ggxMat);
      t.position.set(x, 0.9, 1.75);
      t.castShadow = true;
      ctx.scene.add(t);
      tori.push(t);
      const r = new THREE.Mesh(ringGeo, i === 0 ? ringGrey : ringPink);
      r.rotation.x = -Math.PI / 2;
      r.position.set(x, 0.03, 0.55);
      r.scale.set(1.5, 2.6, 1);
      ctx.scene.add(r);
      rings.push(r);
    });

    const labelL = makeLabel3D(T, 'BECKMANN · BLINN-PHONG', '#9ca3af', 3.4);
    labelL.sprite.position.set(-2.9, 3.05, -0.6);
    const labelR = makeLabel3D(T, 'GGX · TROWBRIDGE-REITZ', ACCENT, 3.4);
    labelR.sprite.position.set(2.9, 3.05, -0.6);
    ctx.scene.add(labelL.sprite, labelR.sprite);

    const lightMarker = new THREE.Mesh(
      T.add(new THREE.SphereGeometry(0.16, 16, 12)),
      T.add(new THREE.MeshBasicMaterial({ color: 0xfff1dc }))
    );
    ctx.scene.add(lightMarker);

    // X-Ray overlay: log-scale NDF curves
    const overlayScene = new THREE.Scene();
    const plot = makeOverlayPanel(T, 560, 340, 1.12);
    overlayScene.add(plot.mesh);
    let plotKey = '';
    const drawPlot = (rough: number) => {
      const g = plot.g;
      if (!g) return;
      const W = plot.pxW;
      const H = plot.pxH;
      const a = Math.max(rough * rough, 1e-3);
      panelBackground(g, W, H);
      const x0 = 62;
      const y0 = 58;
      const pw = W - 86;
      const ph = H - 124;
      const thMax = 60;
      const yMin = -7;
      const px = (deg: number) => x0 + (deg / thMax) * pw;
      const py = (lg: number) => y0 + (-lg / -yMin) * ph;
      g.font = '600 16px ui-monospace, Menlo, monospace';
      g.fillStyle = '#e5e7eb';
      g.textAlign = 'left';
      g.fillText('NDF  D(θh) / D(0)   [log scale]', 16, 26);
      g.fillStyle = '#9ca3af';
      g.font = '14px ui-monospace, Menlo, monospace';
      g.fillText(`α = roughness² = ${a.toFixed(3)}`, 16, 46);
      g.strokeStyle = 'rgba(255,255,255,0.12)';
      g.fillStyle = '#9ca3af';
      g.lineWidth = 1;
      for (let lg = 0; lg >= yMin; lg -= 1) {
        g.beginPath();
        g.moveTo(x0, py(lg));
        g.lineTo(x0 + pw, py(lg));
        g.stroke();
        if (lg % 2 === 0) {
          g.textAlign = 'right';
          g.fillText(lg === 0 ? '1' : `1e${lg}`, x0 - 6, py(lg) + 4);
        }
      }
      g.textAlign = 'center';
      for (let d = 0; d <= thMax; d += 15) {
        g.fillText(`${d}°`, px(d), y0 + ph + 18);
        g.beginPath();
        g.moveTo(px(d), y0);
        g.lineTo(px(d), y0 + ph);
        g.stroke();
      }
      g.fillText('half-vector angle θh', x0 + pw / 2, y0 + ph + 38);
      const N = 160;
      const curve = (fn: (nh: number, al: number) => number) => {
        const d0 = fn(1, a);
        const pts: Array<[number, number]> = [];
        for (let i = 0; i <= N; i++) {
          const deg = (i / N) * thMax;
          const v = fn(Math.cos((deg * Math.PI) / 180), a) / d0;
          const lg = Math.max(yMin, Math.min(0, Math.log10(Math.max(v, 1e-12))));
          pts.push([px(deg), py(lg)]);
        }
        return pts;
      };
      const gg = curve(ggxD);
      const bk = curve(beckD);
      g.fillStyle = 'rgba(236,72,153,0.2)';
      g.beginPath();
      gg.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      for (let i = bk.length - 1; i >= 0; i--) g.lineTo(bk[i][0], bk[i][1]);
      g.closePath();
      g.fill();
      const stroke = (pts: Array<[number, number]>, color: string, w: number) => {
        g.strokeStyle = color;
        g.lineWidth = w;
        g.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
        g.stroke();
      };
      stroke(bk, '#9ca3af', 3);
      stroke(gg, '#ec4899', 3.5);
      g.textAlign = 'left';
      g.font = '600 14px ui-monospace, Menlo, monospace';
      g.fillStyle = '#ec4899';
      g.fillText('━ GGX · long tail', x0 + pw - 190, y0 + 18);
      g.fillStyle = '#9ca3af';
      g.fillText('━ Beckmann · tight cutoff', x0 + pw - 190, y0 + 38);
      g.fillStyle = '#f9a8d4';
      g.fillText('3D: slope heatmap = log D(θh)', 16, H - 10);
      plot.tex.needsUpdate = true;
    };

    const layoutOverlay = (aspect: number) => {
      const s = Math.min(1, (aspect * 2 * 0.62) / plot.w);
      plot.mesh.scale.setScalar(s);
      plot.mesh.position.set(-aspect + (plot.w * s) / 2 + 0.04, 1 - (plot.h * s) / 2 - 0.04, 0);
    };

    return {
      autoOrbit: false,
      overlayScene,
      layoutOverlay,
      update: (t) => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const rough = p.roughness ?? 0.32;
        const inten = p.lightIntensity ?? 2.4;
        const alpha = Math.max(rough * rough, 1e-3);
        const az = 0.9 + t * 0.32;
        const el = 0.55 + 0.12 * Math.sin(t * 0.21);
        const dir = shared.uLightDir.value as THREE.Vector3;
        dir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
        ctx.keyLight.position.copy(dir).multiplyScalar(9);
        ctx.keyLight.intensity = inten * 0.35;
        lightMarker.position.copy(dir).multiplyScalar(7.2);
        shared.uAlpha.value = alpha;
        shared.uLightI.value = inten;
        shared.uXray.value = xray ? 1 : 0;

        spheres[1].material = on ? ggxMat : beckMat;
        tori[1].material = on ? ggxMat : beckMat;
        rings[1].material = on ? ringPink : ringGrey;
        labelR.set(on ? 'GGX · TROWBRIDGE-REITZ' : 'BECKMANN (GGX OFF)', on ? ACCENT : '#9ca3af');
        spheres.forEach((s, i) => (s.rotation.y = t * (i ? 0.3 : -0.3)));
        tori.forEach((m, i) => {
          m.rotation.set(Math.PI / 2 - 0.55 + Math.sin(t * 0.5) * 0.35, t * (i ? 0.45 : -0.45), 0);
        });

        plot.mesh.visible = xray;
        if (xray) {
          const key = rough.toFixed(3);
          if (key !== plotKey) {
            plotKey = key;
            drawPlot(rough);
          }
        }
        const tg = tailEnergy(ggxD, alpha, 12) * 100;
        const tb = tailEnergy(beckD, alpha, 12) * 100;
        return on
          ? `NDF GGX Trowbridge-Reitz · α ${alpha.toFixed(3)} · Tail Energy ${tg.toFixed(1)}% (Beckmann ${tb.toFixed(1)}%)`
          : `NDF BECKMANN · α ${alpha.toFixed(3)} · Tail Energy ${tb.toFixed(1)}%`;
      },
      dispose: () => T.disposeAll(),
    };
  },
});

// ───────────────────────────── 2 · Multi-scatter energy compensation ─────────────────────────────

const GOLD_F0 = new THREE.Color(1.0, 0.766, 0.336);
const SILVER_F0 = new THREE.Color(0.972, 0.96, 0.915);
const MS_ROUGH = [0.1, 0.3, 0.5, 0.75, 0.95];

/** JS mirror of the Karis DFG fit (single-scatter albedo E_s for F0 = 1). */
function dfgEss(rough: number, nov: number): number {
  const c0 = [-1, -0.0275, -0.572, 0.022];
  const c1 = [1, 0.0425, 1.04, -0.04];
  const r = c0.map((c, i) => rough * c + c1[i]);
  const a004 = Math.min(r[0] * r[0], Math.pow(2, -9.28 * nov)) * r[0] + r[1];
  return -1.04 * a004 + r[2] + 1.04 * a004 + r[3];
}

const MS_FRAG = /* glsl */ `
  uniform vec3 uF0;
  uniform float uRough;
  uniform float uComp;
  uniform float uCompX;
  uniform float uXray;
  uniform vec3 uLightDir;
  uniform float uLightI;
  void main() {
    vec3 N = normalize(vWNor);
    vec3 V = normalize(cameraPosition - vWPos);
    vec3 L = normalize(uLightDir);
    vec3 delta;
    vec3 col = k_shadeMS(N, V, L, uF0, 1.0, uRough, uLightI, 1.0, uComp, uCompX, delta);
    if (uXray > 0.5) {
      float g = k_sat(k_lum(delta) * 3.4);
      col = mix(vec3(0.012, 0.008, 0.004), vec3(1.0, 0.68, 0.1), g);
      col += vec3(1.0, 0.9, 0.55) * pow(g, 3.0) * 0.7;
    }
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

registerDiorama3DScene('multi-scatter-energy-compensation', {
  meta: {
    code: 'SCENE · MULTI-SCATTER PBR',
    title: 'GOLD & SILVER ROUGHNESS RAMP',
    hint: 'Toggle OFF — rough gold turns muddy; X-Ray shows the recovered E_ms energy',
    accent: ACCENT,
  },
  orbit: { radius: 12.5, targetY: 1.1, theta: Math.PI / 2, phi: 1.22 },
  setup(ctx) {
    const T = createTracker();
    ctx.scene.background = new THREE.Color(0x2a2e3a);
    ctx.hemi.intensity = 0.4;
    addFloor(ctx, T, { color: 0x8d93a0, roughness: 0.55, radius: 10 });

    const shared: Uniforms = {
      uComp: { value: 1 },
      uCompX: { value: 1 },
      uXray: { value: 0 },
      uLightDir: { value: new THREE.Vector3(0.5, 0.6, 0.7).normalize() },
      uLightI: { value: 1.3 },
    };
    const geo = T.add(new THREE.SphereGeometry(0.88, 80, 56));
    const mats: THREE.ShaderMaterial[] = [];
    const rows: Array<{ f0: THREE.Color; z: number }> = [
      { f0: GOLD_F0, z: 1.2 },
      { f0: SILVER_F0, z: -1.9 },
    ];
    rows.forEach((row) => {
      MS_ROUGH.forEach((r, i) => {
        const m = makeShader(
          T,
          { ...shared, uF0: { value: row.f0.clone() }, uRough: { value: r } },
          MS_FRAG
        );
        mats.push(m);
        const s = new THREE.Mesh(geo, m);
        s.position.set((i - 2) * 2.15, 0.9, row.z);
        s.castShadow = true;
        ctx.scene.add(s);
      });
    });
    const lbl = makeLabel3D(T, 'ROUGHNESS 0.10 → 0.95', '#f5c453', 4.4);
    lbl.sprite.position.set(0, 2.55, 1.2);
    ctx.scene.add(lbl.sprite);

    // legend overlay for X-Ray
    const overlayScene = new THREE.Scene();
    const legend = makeOverlayPanel(T, 460, 120, 0.95);
    overlayScene.add(legend.mesh);
    if (legend.g) {
      const g = legend.g;
      panelBackground(g, legend.pxW, legend.pxH);
      g.font = '600 15px ui-monospace, Menlo, monospace';
      g.fillStyle = '#fcd34d';
      g.textAlign = 'left';
      g.fillText('RECOVERED MULTI-SCATTER ENERGY  E_ms', 14, 28);
      const grad = g.createLinearGradient(14, 0, legend.pxW - 14, 0);
      grad.addColorStop(0, '#030201');
      grad.addColorStop(0.5, '#a86a0a');
      grad.addColorStop(1, '#ffe089');
      g.fillStyle = grad;
      g.fillRect(14, 44, legend.pxW - 28, 22);
      g.fillStyle = '#d1d5db';
      g.font = '13px ui-monospace, Menlo, monospace';
      g.fillText('0  (smooth: nothing lost)', 14, 90);
      g.textAlign = 'right';
      g.fillText('max  (rough: bounces between micro-valleys)', legend.pxW - 14, 90);
      legend.tex.needsUpdate = true;
    }
    const layoutOverlay = (aspect: number) => {
      const s = Math.min(1, (aspect * 2 * 0.62) / legend.w);
      legend.mesh.scale.setScalar(s);
      legend.mesh.position.set(-aspect + (legend.w * s) / 2 + 0.04, 1 - (legend.h * s) / 2 - 0.04, 0);
    };

    return {
      overlayScene,
      layoutOverlay,
      update: (t) => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const strength = Math.max(0, Math.min(1, (p.compensation ?? 100) / 100));
        const bias = p.roughBias ?? 0;
        const comp = on ? strength : 0;
        shared.uComp.value = comp;
        shared.uCompX.value = on ? strength : 1;
        shared.uXray.value = xray ? 1 : 0;
        const az = 0.7 + Math.sin(t * 0.3) * 0.5;
        (shared.uLightDir.value as THREE.Vector3).set(Math.cos(az) * 0.6, 0.65, Math.sin(az) * 0.6 + 0.5).normalize();
        mats.forEach((m, k) => {
          m.uniforms.uRough.value = Math.min(1, MS_ROUGH[k % MS_ROUGH.length] + bias);
        });
        legend.mesh.visible = xray;

        // Energy lost on the roughest sphere (white-metal albedo, averaged over view angles)
        const rr = Math.min(1, MS_ROUGH[4] + bias);
        let lost = 0;
        const navs = [0.3, 0.5, 0.7, 0.9, 1.0];
        for (const n of navs) lost += 1 - dfgEss(rr, n);
        lost /= navs.length;
        const residual = lost * (1 - comp);
        return `Energy Lost ${(residual * 100).toFixed(0)}% (single-scatter ${(lost * 100).toFixed(0)}%) · Compensation ${(comp * 100).toFixed(0)}% · Model ${
          comp > 0 ? 'MULTI-SCATTER' : 'SINGLE'
        }`;
      },
      dispose: () => T.disposeAll(),
    };
  },
});

// ───────────────────────────── 3 · Roughness / metalness workflow ─────────────────────────────

const RM_FRAG = /* glsl */ `
  uniform vec3 uAlbedo;
  uniform float uRough;
  uniform float uMetal;
  uniform float uOn;
  uniform float uXray;
  uniform vec3 uLightDir;
  uniform float uLightI;
  void main() {
    vec3 N = normalize(vWNor);
    vec3 V = normalize(cameraPosition - vWPos);
    vec3 L = normalize(uLightDir);
    float NoV = max(dot(N, V), 1e-3);
    float NoL = max(dot(N, L), 0.0);
    vec3 col;
    if (uOn > 0.5) {
      col = k_shade(N, V, L, uAlbedo, uMetal, uRough, uLightI, 1.0);
    } else {
      // legacy non-PBR: coloured Blinn-Phong spec for everything, full diffuse tint even on metals
      vec3 irr = k_env(N, 1.0);
      vec3 H = normalize(L + V);
      float shin = mix(8.0, 256.0, pow(1.0 - uRough, 2.0));
      float blinn = pow(max(dot(N, H), 0.0), shin) * (shin + 8.0) / (8.0 * K_PI);
      vec3 diffuse = uAlbedo * (irr * 0.9 + NoL * uLightI);
      vec3 spec = uAlbedo * blinn * NoL * (0.5 + 0.5 * uMetal) * uLightI * 1.4;
      vec3 fakeRefl = uAlbedo * 0.12;
      col = diffuse + spec + fakeRefl;
    }
    if (uXray > 0.5) {
      col = vec3(uRough, 0.03, uMetal) * (0.62 + 0.38 * NoV) + vec3(0.12) * pow(1.0 - NoV, 3.0);
    }
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

registerDiorama3DScene('roughness-metalness-workflow', {
  meta: {
    code: 'SCENE · METAL / ROUGH PBR',
    title: 'PBR CALIBRATION MATRIX',
    hint: 'Slide hero Metalness & Roughness — toggle OFF for legacy spec/diffuse, X-Ray shows R/B channels',
    accent: ACCENT,
  },
  orbit: { radius: 13, targetY: 3.1, theta: Math.PI / 2, phi: 1.3 },
  setup(ctx) {
    const T = createTracker();
    ctx.scene.background = new THREE.Color(0x15161d);
    ctx.hemi.intensity = 0.35;
    addFloor(ctx, T, { color: 0x1d1e27, roughness: 0.6, radius: 10 });

    const albedo = new THREE.Color(0xd9793a);
    const shared: Uniforms = {
      uOn: { value: 1 },
      uXray: { value: 0 },
      uLightDir: { value: new THREE.Vector3(0.5, 0.7, 0.7).normalize() },
      uLightI: { value: 1.4 },
    };
    const mk = (rough: number, metal: number) =>
      makeShader(
        T,
        { ...shared, uAlbedo: { value: albedo.clone() }, uRough: { value: rough }, uMetal: { value: metal } },
        RM_FRAG
      );

    const geo = T.add(new THREE.SphereGeometry(0.4, 48, 32));
    const sp = 1.0;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const m = new THREE.Mesh(geo, mk(0.05 + c * 0.225, r / 4));
        m.position.set((c - 2) * sp, 2.0 + r * sp, -0.8);
        m.castShadow = true;
        ctx.scene.add(m);
      }
    }
    const lblX = makeLabel3D(T, 'ROUGHNESS 0.05 → 0.95', '#fb7185', 3.2);
    lblX.sprite.position.set(0, 1.15, -0.8);
    const lblY = makeLabel3D(T, 'METALNESS 0 ↑ 1', '#60a5fa', 2.6);
    lblY.sprite.position.set(-3.6, 4.0, -0.8);
    ctx.scene.add(lblX.sprite, lblY.sprite);

    // sculpted hero orb
    let orbGeo: THREE.BufferGeometry = new THREE.SphereGeometry(0.9, 128, 96);
    orbGeo.deleteAttribute('normal');
    orbGeo.deleteAttribute('uv');
    orbGeo = mergeVertices(orbGeo);
    const pos = orbGeo.getAttribute('position') as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = v.clone().normalize();
      const d =
        1 +
        0.06 * Math.sin(6 * n.x + 2 * n.y) * Math.sin(5 * n.y - 3 * n.z) +
        0.035 * Math.sin(11 * n.z + 4 * n.x) +
        0.02 * Math.sin(19 * n.y) * Math.cos(13 * n.x);
      v.copy(n).multiplyScalar(0.9 * d);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    orbGeo.computeVertexNormals();
    T.add(orbGeo);
    const heroMat = mk(0.25, 0.85);
    const hero = new THREE.Mesh(orbGeo, heroMat);
    hero.position.set(0, 1.0, 2.6);
    hero.castShadow = true;
    ctx.scene.add(hero);

    return {
      update: (t) => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const metal = p.metalness ?? 0.85;
        const rough = p.roughness ?? 0.25;
        heroMat.uniforms.uMetal.value = metal;
        heroMat.uniforms.uRough.value = rough;
        shared.uOn.value = on ? 1 : 0;
        shared.uXray.value = xray ? 1 : 0;
        hero.rotation.y = t * 0.4;
        hero.rotation.x = Math.sin(t * 0.3) * 0.15;
        if (!on) return `LEGACY SPEC/DIFFUSE · Metalness ${metal.toFixed(2)} (ignored) · Roughness ${rough.toFixed(2)} · F0 tinted on everything`;
        const kind = metal >= 0.5 ? 'CONDUCTOR (coloured F0, 0% diffuse)' : 'DIELECTRIC (4% white F0)';
        return `Metalness ${metal.toFixed(2)} · Roughness ${rough.toFixed(2)} · F0 Specular ${kind}`;
      },
      dispose: () => T.disposeAll(),
    };
  },
});

// ───────────────────────────── 4 · Detail maps ─────────────────────────────

const DETAIL_FRAG = /* glsl */ `
  uniform sampler2D uMacroA;
  uniform sampler2D uMacroN;
  uniform sampler2D uDetail;
  uniform float uStrength;
  uniform float uTiling;
  uniform float uOn;
  uniform float uXray;
  uniform float uMacroScale;
  uniform float uBaseRough;
  uniform float uMetal;
  uniform float uFadeNear;
  uniform float uFadeFar;
  uniform vec2 uRes;
  uniform vec3 uTint;
  uniform vec3 uLightDir;
  uniform float uLightI;

  // Reoriented Normal Mapping (Barre-Jurado): t = base, u = detail, both unit tangent-space normals
  vec3 rnmBlend(vec3 t, vec3 u) {
    t = vec3(t.xy, t.z + 1.0);
    u = vec3(-u.xy, u.z);
    return normalize(t * dot(t, u) / t.z - u);
  }

  void main() {
    vec3 nl = normalize(vLNor);
    vec3 an = abs(nl);
    vec3 Nf, T, B;
    if (an.x >= an.y && an.x >= an.z) {
      Nf = vec3(sign(nl.x), 0.0, 0.0); T = vec3(0.0, 0.0, -Nf.x); B = vec3(0.0, 1.0, 0.0);
    } else if (an.y >= an.z) {
      Nf = vec3(0.0, sign(nl.y), 0.0); T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 0.0, -Nf.y);
    } else {
      Nf = vec3(0.0, 0.0, sign(nl.z)); T = vec3(Nf.z, 0.0, 0.0); B = vec3(0.0, 1.0, 0.0);
    }
    vec2 p = vec2(dot(vLocal, T), dot(vLocal, B));
    vec2 uvM = p * uMacroScale + 0.5;
    vec3 mn = normalize(texture2D(uMacroN, uvM).xyz * 2.0 - 1.0);
    vec4 dt = texture2D(uDetail, uvM * uTiling);
    vec3 dn;
    dn.xy = dt.xy * 2.0 - 1.0;
    dn.z = sqrt(max(0.0, 1.0 - dot(dn.xy, dn.xy)));

    float dist = length(cameraPosition - vWPos);
    float fade = 1.0 - smoothstep(uFadeNear, uFadeFar, dist);
    float s = uStrength * fade * uOn;
    vec3 dnS = normalize(vec3(dn.xy * s, dn.z));
    vec3 nTS = rnmBlend(mn, dnS);
    vec3 nLocal = T * nTS.x + B * nTS.y + Nf * nTS.z;
    vec3 N = normalize(mat3(vModelX, vModelY, vModelZ) * nLocal);

    vec3 albedo = texture2D(uMacroA, uvM).rgb * uTint;
    albedo *= mix(1.0, dt.a, clamp(s * 0.7, 0.0, 1.0));
    float rough = clamp(uBaseRough + (dt.b - 0.5) * 0.8 * s, 0.08, 1.0);

    vec3 V = normalize(cameraPosition - vWPos);
    vec3 L = normalize(uLightDir);
    vec3 col = k_shade(N, V, L, albedo, uMetal, rough, uLightI, 0.55 + 0.45 * mix(1.0, dt.a, uOn));

    if (uXray > 0.5) {
      vec3 dnX = normalize(vec3(dn.xy * max(uStrength, 0.0001), dn.z));
      vec3 macroC = mn * 0.5 + 0.5;
      vec3 detailC = dnX * 0.5 + 0.5;
      col = gl_FragCoord.x < uRes.x * 0.5 ? macroC : detailC;
      col = pow(col, vec3(2.2)) * 1.1;
      if (abs(gl_FragCoord.x - uRes.x * 0.5) < 1.5) col = vec3(1.0);
    }
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

registerDiorama3DScene('detail-maps', {
  meta: {
    code: 'SCENE · DETAIL MAPS',
    title: 'CLOSE-UP MONOLITH & PANEL',
    hint: 'Camera dollies in close — toggle OFF for macro-only blur, X-Ray splits macro | detail normals',
    accent: ACCENT,
  },
  orbit: { radius: 5.2, targetY: 1.5, theta: 1.2, phi: 1.3 },
  setup(ctx) {
    const T = createTracker();
    ctx.scene.background = new THREE.Color(0x0d0e13);
    ctx.hemi.intensity = 0.3;
    addFloor(ctx, T, { color: 0x14151b, roughness: 0.7, radius: 9 });

    const stone = bakeStoneSet(T);
    const panel = bakePanelSet(T);
    const shared: Uniforms = {
      uStrength: { value: 1.2 },
      uTiling: { value: 14 },
      uOn: { value: 1 },
      uXray: { value: 0 },
      uFadeNear: { value: 4.5 },
      uFadeFar: { value: 15 },
      uRes: { value: new THREE.Vector2(1, 1) },
      uLightDir: { value: new THREE.Vector3(0.6, 0.55, 0.65).normalize() },
      uLightI: { value: 1.5 },
    };
    const mk = (set: MaterialTextureSet, o: { scale: number; rough: number; metal: number; tint: THREE.Color }) =>
      makeShader(
        T,
        {
          ...shared,
          uMacroA: { value: set.macroA },
          uMacroN: { value: set.macroN },
          uDetail: { value: set.detail },
          uMacroScale: { value: o.scale },
          uBaseRough: { value: o.rough },
          uMetal: { value: o.metal },
          uTint: { value: o.tint },
        },
        DETAIL_FRAG
      );
    const stoneMat = mk(stone, { scale: 1 / 3.4, rough: 0.78, metal: 0, tint: new THREE.Color(1.2, 1.15, 1.05) });
    const panelMat = mk(panel, { scale: 1 / 2.6, rough: 0.5, metal: 0.9, tint: new THREE.Color(1.1, 1.08, 1.05) });

    const monolith = new THREE.Mesh(T.add(new THREE.BoxGeometry(1.7, 3.4, 1.1)), stoneMat);
    monolith.position.set(-1.5, 1.7, 0);
    monolith.castShadow = true;
    monolith.receiveShadow = true;
    ctx.scene.add(monolith);

    const slab = new THREE.Mesh(T.add(new THREE.BoxGeometry(2.6, 1.7, 0.14)), panelMat);
    slab.position.set(1.7, 1.25, 0.35);
    slab.rotation.y = -0.35;
    slab.castShadow = true;
    ctx.scene.add(slab);
    const legMat = T.add(new THREE.MeshStandardMaterial({ color: 0x23242c, roughness: 0.5, metalness: 0.7 }));
    const legGeo = T.add(new THREE.BoxGeometry(0.12, 0.45, 0.4));
    for (const dx of [-1.0, 1.0]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(1.7 + dx * Math.cos(0.35), 0.225, 0.35 + dx * Math.sin(0.35) * 1.0);
      leg.rotation.y = -0.35;
      ctx.scene.add(leg);
    }

    // X-Ray overlay label
    const overlayScene = new THREE.Scene();
    const label = makeOverlayPanel(T, 760, 84, 1.7);
    overlayScene.add(label.mesh);
    let labelKey = '';
    const drawLabel = (tiling: number) => {
      const g = label.g;
      if (!g) return;
      panelBackground(g, label.pxW, label.pxH);
      g.font = '600 20px ui-monospace, Menlo, monospace';
      g.textBaseline = 'middle';
      g.fillStyle = '#93c5fd';
      g.textAlign = 'center';
      g.fillText('◀ MACRO normal · 1× · low frequency', label.pxW * 0.25, label.pxH / 2);
      g.fillStyle = '#f9a8d4';
      g.fillText(`DETAIL normal · ${tiling}× · high frequency ▶`, label.pxW * 0.75, label.pxH / 2);
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.fillRect(label.pxW / 2 - 1, 8, 2, label.pxH - 16);
      label.tex.needsUpdate = true;
    };
    const layoutOverlay = (aspect: number) => {
      const s = Math.min(1, (aspect * 2 * 0.92) / label.w);
      label.mesh.scale.setScalar(s);
      label.mesh.position.set(0, -1 + (label.h * s) / 2 + 0.05, 0);
    };

    const size = new THREE.Vector2();
    let tNow = 0;
    return {
      overlayScene,
      layoutOverlay,
      placeCamera: () => {
        // slow dolly so the viewer repeatedly gets right up to the surface
        const r = ctx.orbit.radius * (0.7 + 0.4 * (0.5 + 0.5 * Math.sin(tNow * 0.22)));
        const { theta, phi, targetY } = ctx.orbit;
        ctx.camera.position.set(
          Math.sin(phi) * Math.cos(theta) * r,
          Math.cos(phi) * r + targetY,
          Math.sin(phi) * Math.sin(theta) * r
        );
        ctx.camera.lookAt(0.1, targetY, 0);
      },
      update: (t) => {
        tNow = t;
        const { enabled: on, params: p, xray } = ctx.getState();
        const strength = p.strength ?? 1.2;
        const tiling = Math.round(p.tiling ?? 14);
        shared.uStrength.value = strength;
        shared.uTiling.value = tiling;
        shared.uOn.value = on ? 1 : 0;
        shared.uXray.value = xray ? 1 : 0;
        ctx.renderer.getDrawingBufferSize(size);
        (shared.uRes.value as THREE.Vector2).copy(size);
        label.mesh.visible = xray;
        if (xray && labelKey !== String(tiling)) {
          labelKey = String(tiling);
          drawLabel(tiling);
        }
        const effK = (DETAIL_PX * tiling) / 1024;
        return on
          ? `Detail Tiling ${tiling}× · Effective Res ~${effK.toFixed(1)}K Equiv · Blend RNM (strength ${strength.toFixed(2)})`
          : `Detail Tiling OFF · Effective Res ${MACRO_PX}px · Blend NONE (macro only)`;
      },
      dispose: () => T.disposeAll(),
    };
  },
});

// ───────────────────────────── 5 · Weathering wear masks ─────────────────────────────

const WEATHER_FRAG = /* glsl */ `
  uniform vec3 uPaint;
  uniform vec3 uSub;
  uniform float uSubMetal;
  uniform float uPaintRough;
  uniform vec3 uHalf;
  uniform vec3 uSeam;
  uniform float uAge;
  uniform float uRust;
  uniform float uXray;
  uniform vec3 uLightDir;
  uniform float uLightI;

  float seamLine(float x, float period, float width) {
    if (period <= 0.0) return 0.0;
    float q = x / period;
    return 1.0 - smoothstep(0.0, width, abs(q - floor(q + 0.5)) * period);
  }

  void main() {
    vec3 N0 = normalize(vWNor);
    vec3 V = normalize(cameraPosition - vWPos);
    vec3 L = normalize(uLightDir);
    vec3 pL = vLocal;
    vec3 pW = vWPos;
    float age = uAge;

    float nLow = k_fbm(pW * 1.3);
    float nMid = k_fbm(pW * 5.0 + vec3(3.1));
    float nHigh = k_fbm(pW * 22.0 + vec3(7.7));

    // ── R: edge chip + scratched, sun-exposed top paint
    vec3 d = uHalf - abs(pL);
    float m1 = min(d.x, min(d.y, d.z));
    float m3 = max(d.x, max(d.y, d.z));
    float edgeDist = d.x + d.y + d.z - m1 - m3;       // distance to the nearest box edge
    float edge = 1.0 - smoothstep(0.0, 0.16, edgeDist);
    float sun = smoothstep(0.35, 0.95, N0.y);
    float chipNoise = nMid * 0.6 + nHigh * 0.4;
    float score = edge * 0.75 + chipNoise * 0.6 + sun * 0.12;
    float thr = mix(1.3, 0.62, age);
    float chip = smoothstep(thr, thr + 0.1, score);
    float scr1 = smoothstep(0.72, 0.86, k_noise(vec3(pW.x * 60.0, 1.7, pW.z * 4.0)));
    float scr2 = smoothstep(0.74, 0.88, k_noise(vec3(pW.x * 4.0, 5.3, pW.z * 60.0)));
    float scratch = sun * max(scr1, scr2) * smoothstep(0.1, 0.5, age);
    float maskR = clamp(max(chip, scratch), 0.0, 1.0) * step(0.001, age);

    // ── G: ground splash mud / moss rising from y = 0
    float mudTop = 0.25 + 1.6 * age;
    float hh = pW.y + (nMid - 0.5) * 0.6 + (nHigh - 0.5) * 0.18;
    float mud = 1.0 - smoothstep(mudTop * 0.5, mudTop, hh);
    float speck = step(0.8, nHigh) * (1.0 - smoothstep(mudTop, mudTop * 1.9, pW.y)) * 0.85;
    float maskG = clamp(max(mud, speck), 0.0, 1.0) * smoothstep(0.0, 0.08, age);
    float moss = smoothstep(0.35, 0.65, nLow + sun * 0.25 + 0.15) * smoothstep(0.2, 0.6, age);

    // ── B: crevice rust & grime (seams, weld lines, corrosion blotches, streaks below seams)
    float w = 0.035;
    float seam = max(max(seamLine(pL.y, uSeam.y, w), seamLine(pL.x, uSeam.x, w)), seamLine(pL.z, uSeam.z, w));
    float qy = uSeam.y > 0.0 ? pL.y / uSeam.y : 0.0;
    float belowDist = uSeam.y > 0.0 ? (1.0 - fract(qy)) * uSeam.y : 1.0;
    float streak = exp(-belowDist * 4.0) * smoothstep(0.4, 0.75, k_noise(vec3((pW.x + pW.z) * 16.0, pW.y * 0.9, 0.5))) * step(0.01, uSeam.y);
    float blot = smoothstep(0.62 - 0.1 * (uRust - 1.0), 0.84, k_fbm(pW * 7.0 + vec3(9.0)));
    float crevice = clamp(seam + streak * 0.8 + blot * 0.65 + edge * 0.1 * blot, 0.0, 1.0);
    float maskB = clamp(crevice * age * 1.3 * uRust, 0.0, 1.0);

    // ── compose surface layers
    vec3 paint = uPaint;
    float bleach = sun * age * (0.35 + 0.5 * nMid);
    paint = mix(paint, mix(paint, vec3(0.82), 0.55), bleach);
    vec3 base = paint;
    float metal = 0.0;
    float rough = uPaintRough;

    base = mix(base, uSub, maskR);
    metal = mix(metal, uSubMetal, maskR);
    rough = mix(rough, 0.5, maskR);

    vec3 rustCol = mix(vec3(0.2, 0.065, 0.025), vec3(0.55, 0.21, 0.065), nHigh);
    base *= 1.0 - 0.35 * crevice * age;                       // grime
    base = mix(base, rustCol, maskB * 0.92);
    metal *= 1.0 - maskB;
    rough = mix(rough, 0.88, maskB);

    vec3 mudCol = vec3(0.13, 0.085, 0.05) * (0.7 + 0.6 * nHigh);
    vec3 mossCol = vec3(0.1, 0.19, 0.045) * (0.7 + 0.6 * nMid);
    base = mix(base, mix(mudCol, mossCol, moss * smoothstep(0.1, 0.6, hh)), maskG * 0.95);
    metal *= 1.0 - maskG;
    rough = mix(rough, 0.95, maskG);

    base *= mix(1.0, 0.72 + 0.5 * nLow, age * 0.6);            // general dirt
    float ao = 1.0 - 0.35 * (1.0 - smoothstep(0.0, 1.3, pW.y)) * age;

    vec3 col = k_shade(N0, V, L, base, metal, rough, uLightI, ao);
    if (uXray > 0.5) {
      col = vec3(maskR, maskG, maskB) * (0.65 + 0.35 * max(dot(N0, L), 0.0)) + vec3(0.02);
    }
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

registerDiorama3DScene('weathering-wear-masks', {
  meta: {
    code: 'SCENE · WEATHERING MASKS',
    title: 'INDUSTRIAL PROPS ON DAMP EARTH',
    hint: 'Drag Age 0→100% — OFF is factory-fresh, X-Ray shows R=Edge Chip · G=Ground · B=Rust',
    accent: ACCENT,
  },
  orbit: { radius: 14.5, targetY: 2.2, theta: 1.0, phi: 1.12 },
  setup(ctx) {
    const T = createTracker();
    ctx.scene.background = new THREE.Color(0x14151a);
    ctx.hemi.intensity = 0.4;
    const dirt = bakeDirtTexture(T);
    const floorMat = addFloor(ctx, T, { color: 0xffffff, roughness: 0.55, radius: 11, map: dirt });

    const shared: Uniforms = {
      uAge: { value: 0.78 },
      uRust: { value: 1 },
      uXray: { value: 0 },
      uLightDir: { value: ctx.keyLight.position.clone().normalize() },
      uLightI: { value: 1.35 },
    };
    const mk = (o: {
      paint: number;
      sub: THREE.ColorRepresentation;
      subMetal: number;
      rough: number;
      half: [number, number, number];
      seam?: [number, number, number];
    }) =>
      makeShader(
        T,
        {
          ...shared,
          uPaint: { value: new THREE.Color(o.paint) },
          uSub: { value: new THREE.Color(o.sub) },
          uSubMetal: { value: o.subMetal },
          uPaintRough: { value: o.rough },
          uHalf: { value: new THREE.Vector3(...o.half) },
          uSeam: { value: new THREE.Vector3(...(o.seam ?? [0, 0, 0])) },
        },
        WEATHER_FRAG
      );
    const addBox = (
      size: [number, number, number],
      pos: [number, number, number],
      mat: THREE.ShaderMaterial
    ) => {
      const m = new THREE.Mesh(T.add(new THREE.BoxGeometry(...size)), mat);
      m.position.set(...pos);
      m.castShadow = true;
      m.receiveShadow = true;
      ctx.scene.add(m);
      return m;
    };

    // Steel pillar: base flange, shaft with weld seams, collars, cap, bolts
    const steel = (half: [number, number, number], seam?: [number, number, number]) =>
      mk({ paint: 0xd9a21b, sub: new THREE.Color(0.35, 0.36, 0.4), subMetal: 1, rough: 0.28, half, seam });
    const px = -3.4;
    const pz = -0.8;
    addBox([1.4, 0.28, 1.4], [px, 0.14, pz], steel([0.7, 0.14, 0.7], [0, 0, 0]));
    addBox([0.8, 4.4, 0.8], [px, 2.48, pz], steel([0.4, 2.2, 0.4], [0, 1.1, 0]));
    addBox([0.96, 0.18, 0.96], [px, 1.5, pz], steel([0.48, 0.09, 0.48], [0, 0, 0]));
    addBox([0.96, 0.18, 0.96], [px, 3.3, pz], steel([0.48, 0.09, 0.48], [0, 0, 0]));
    addBox([1.2, 0.22, 1.2], [px, 4.79, pz], steel([0.6, 0.11, 0.6], [0, 0, 0]));
    const boltGeo = T.add(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 8));
    const boltMat = steel([0.09, 0.05, 0.09], [0, 0, 0]);
    for (const [bx, bz] of [[0.52, 0.52], [-0.52, 0.52], [0.52, -0.52], [-0.52, -0.52]]) {
      const b = new THREE.Mesh(boltGeo, boltMat);
      b.position.set(px + bx, 0.33, pz + bz);
      b.castShadow = true;
      ctx.scene.add(b);
    }

    // Bolted crate: planked body, corner posts, straps
    const cx = 0.2;
    const cz = 1.6;
    const crate = (half: [number, number, number], seam?: [number, number, number], paint = 0x4a6b3a) =>
      mk({ paint, sub: new THREE.Color(0.45, 0.3, 0.15), subMetal: 0, rough: 0.35, half, seam });
    addBox([1.5, 1.4, 1.5], [cx, 0.7, cz], crate([0.75, 0.7, 0.75], [0.5, 0, 0.5]));
    for (const [dx, dz] of [[0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]]) {
      addBox([0.18, 1.5, 0.18], [cx + dx, 0.75, cz + dz], crate([0.09, 0.75, 0.09], [0, 0.75, 0], 0x33482b));
    }
    for (const y of [0.3, 1.1]) {
      addBox([1.58, 0.1, 1.58], [cx, y, cz], mk({ paint: 0x2f3a45, sub: new THREE.Color(0.35, 0.36, 0.4), subMetal: 1, rough: 0.3, half: [0.79, 0.05, 0.79], seam: [0.4, 0, 0.4] }));
    }
    const rivetGeo = T.add(new THREE.SphereGeometry(0.05, 10, 8));
    const rivetMat = mk({ paint: 0x2f3a45, sub: new THREE.Color(0.35, 0.36, 0.4), subMetal: 1, rough: 0.3, half: [0.05, 0.05, 0.05] });
    for (let i = 0; i < 4; i++) {
      for (const y of [0.3, 1.1]) {
        const r = new THREE.Mesh(rivetGeo, rivetMat);
        r.position.set(cx - 0.55 + i * 0.37, y, cz + 0.8);
        ctx.scene.add(r);
      }
    }

    // Stone plinth
    const stone = (half: [number, number, number], seam?: [number, number, number]) =>
      mk({ paint: 0x6e6a64, sub: new THREE.Color(0.55, 0.52, 0.48), subMetal: 0, rough: 0.62, half, seam });
    const sx = 3.5;
    const sz = -0.4;
    addBox([2.3, 0.5, 2.3], [sx, 0.25, sz], stone([1.15, 0.25, 1.15], [0, 0.25, 0]));
    addBox([1.5, 0.9, 1.5], [sx, 0.95, sz], stone([0.75, 0.45, 0.75], [0, 0.45, 0]));
    addBox([1.85, 0.22, 1.85], [sx, 1.51, sz], stone([0.92, 0.11, 0.92], [0, 0, 0]));

    // X-Ray legend overlay
    const overlayScene = new THREE.Scene();
    const legend = makeOverlayPanel(T, 420, 150, 0.9);
    overlayScene.add(legend.mesh);
    if (legend.g) {
      const g = legend.g;
      panelBackground(g, legend.pxW, legend.pxH);
      g.font = '600 15px ui-monospace, Menlo, monospace';
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillStyle = '#e5e7eb';
      g.fillText('WEATHERING MASK · RGB PACKED', 14, 24);
      const rows: Array<[string, string]> = [
        ['#ff2a2a', 'R  Edge Chip / Top Scratches'],
        ['#2aff55', 'G  Ground Moss / Mud'],
        ['#3a6bff', 'B  Crevice Rust'],
      ];
      rows.forEach(([c, t], i) => {
        g.fillStyle = c;
        g.fillRect(14, 48 + i * 32, 22, 22);
        g.fillStyle = '#d1d5db';
        g.fillText(t, 48, 60 + i * 32);
      });
      legend.tex.needsUpdate = true;
    }
    const layoutOverlay = (aspect: number) => {
      const s = Math.min(1, (aspect * 2 * 0.62) / legend.w);
      legend.mesh.scale.setScalar(s);
      legend.mesh.position.set(-aspect + (legend.w * s) / 2 + 0.04, 1 - (legend.h * s) / 2 - 0.04, 0);
    };

    return {
      overlayScene,
      layoutOverlay,
      update: () => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const agePct = p.age ?? 78;
        const rust = p.rust ?? 1;
        const age = on ? Math.max(0, Math.min(1, agePct / 100)) : 0;
        shared.uAge.value = age;
        shared.uRust.value = rust;
        shared.uXray.value = xray ? 1 : 0;
        legend.mesh.visible = xray;
        floorMat.emissive.set(xray ? 0x00b030 : 0x000000);
        floorMat.emissiveIntensity = xray ? 0.45 : 0;
        const layers = age > 0 ? 1 + 1 + (rust > 0 ? 1 : 0) : 0;
        return `Age ${(age * 100).toFixed(0)}% · Active Wear Layers ${layers}/3 · Mask RGB PACKED`;
      },
      dispose: () => T.disposeAll(),
    };
  },
});
