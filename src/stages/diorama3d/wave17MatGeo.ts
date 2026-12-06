import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { registerDiorama3DScene } from './registry';
import type { Diorama3DSceneContext } from './registry';

/**
 * Wave 17 — World 03 Materials & Geometry batch:
 *   texel-density · virtual-texturing · scanned-photogrammetry-materials · material-layering-blending (materials, #EC4899)
 *   virtualized-geometry-meshlets (geometry, #A855F7)
 * Every scene is self-contained: own geometry, custom GLSL, overlay panels and full GPU disposal.
 */

const ACCENT = '#EC4899';
const ACCENT_GEO = '#A855F7';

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
  varying vec2 vUv;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWPos = wp.xyz;
    vWNor = normalize(mat3(modelMatrix) * normal);
    vLocal = position;
    vLNor = normal;
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

/** Shared fragment library: varyings, noise, sRGB→linear helper, compact GGX shading. */
const FRAG_LIB = /* glsl */ `
  varying vec3 vWPos;
  varying vec3 vWNor;
  varying vec3 vLocal;
  varying vec3 vLNor;
  varying vec2 vUv;
  #define K_PI 3.14159265359

  vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }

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

  // Compact GGX + Smith + Schlick with a hemispheric ambient term.
  vec3 w_shade(vec3 N, vec3 V, vec3 L, vec3 albedo, float rough, float ao, float lightI, vec3 lightCol) {
    rough = clamp(rough, 0.05, 1.0);
    float NoL = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V);
    float NoH = max(dot(N, H), 0.0);
    float NoV = max(dot(N, V), 1e-3);
    float VoH = max(dot(V, H), 0.0);
    float a = rough * rough;
    float a2 = a * a;
    float dd = NoH * NoH * (a2 - 1.0) + 1.0;
    float D = a2 / (K_PI * dd * dd);
    float k = (rough + 1.0);
    k = k * k / 8.0;
    float G = (NoL / (NoL * (1.0 - k) + k)) * (NoV / (NoV * (1.0 - k) + k));
    float F = 0.04 + 0.96 * pow(1.0 - VoH, 5.0);
    float spec = D * G * F / max(4.0 * NoV, 1e-3);
    vec3 amb = mix(vec3(0.10, 0.095, 0.11), vec3(0.34, 0.38, 0.46), N.y * 0.5 + 0.5);
    return albedo * (amb * ao + lightCol * lightI * NoL) + lightCol * lightI * spec * ao;
  }
`;

const FRAG_FINISH = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

function makeShader(
  T: Tracker,
  uniforms: Uniforms,
  body: string,
  opts: { vert?: string; lib?: boolean; side?: THREE.Side } = {}
): THREE.ShaderMaterial {
  return T.add(
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: opts.vert ?? VERT,
      fragmentShader: `${opts.lib === false ? '' : FRAG_LIB}\n${body}`,
      side: opts.side ?? THREE.FrontSide,
    })
  );
}

function addFloor(
  ctx: Diorama3DSceneContext,
  T: Tracker,
  opts: { color: number; roughness: number; radius?: number }
): THREE.MeshStandardMaterial {
  const mat = T.add(new THREE.MeshStandardMaterial({ color: opts.color, roughness: opts.roughness, metalness: 0 }));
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
    g.fillStyle = 'rgba(6,6,10,0.74)';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.strokeStyle = c;
    g.lineWidth = 4;
    g.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
    g.fillStyle = c;
    g.font = '700 38px ui-monospace, Menlo, monospace';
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

function panelBackground(g: CanvasRenderingContext2D, w: number, h: number, stroke = 'rgba(236,72,153,0.8)') {
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(7,7,11,0.86)';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = stroke;
  g.lineWidth = 2;
  g.strokeRect(1, 1, w - 2, h - 2);
}

/** Top-left X-Ray legend (title + colored rows). */
function makeLegendOverlay(T: Tracker, title: string, rows: Array<[string, string]>, stroke = 'rgba(236,72,153,0.8)') {
  const overlayScene = new THREE.Scene();
  const pxW = 470;
  const pxH = 44 + rows.length * 30;
  const legend = makeOverlayPanel(T, pxW, pxH, 1.0);
  overlayScene.add(legend.mesh);
  const g = legend.g;
  if (g) {
    panelBackground(g, pxW, pxH, stroke);
    g.font = '600 15px ui-monospace, Menlo, monospace';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = '#e5e7eb';
    g.fillText(title, 14, 22);
    rows.forEach(([c, t], i) => {
      g.fillStyle = c;
      g.fillRect(14, 40 + i * 30, 20, 20);
      g.fillStyle = '#d1d5db';
      g.fillText(t, 46, 51 + i * 30);
    });
    legend.tex.needsUpdate = true;
  }
  const layoutOverlay = (aspect: number) => {
    const s = Math.min(1, (aspect * 2 * 0.62) / legend.w);
    legend.mesh.scale.setScalar(s);
    legend.mesh.position.set(-aspect + (legend.w * s) / 2 + 0.04, 1 - (legend.h * s) / 2 - 0.04, 0);
  };
  return { overlayScene, layoutOverlay, panel: legend };
}

// ───────────────────────────── CPU noise helpers ─────────────────────────────

function ihash(x: number, y: number, s: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function smooth01(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
function vn2(x: number, y: number, s: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = ihash(x0, y0, s);
  const b = ihash(x0 + 1, y0, s);
  const c = ihash(x0, y0 + 1, s);
  const d = ihash(x0 + 1, y0 + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function vfbm2(x: number, y: number, oct: number, s: number): number {
  let amp = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * vn2(x, y, s + i * 13);
    norm += amp;
    amp *= 0.5;
    x *= 2.03;
    y *= 2.03;
  }
  return sum / norm;
}
function vn3(x: number, y: number, z: number, s: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fy = y - y0;
  const fz = z - z0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const sz = fz * fz * (3 - 2 * fz);
  const h = (i: number, j: number, k: number) => ihash(x0 + i + Math.imul(z0 + k, 1619), y0 + j, s);
  const l = (k: number) => {
    const a = h(0, 0, k);
    const b = h(1, 0, k);
    const c = h(0, 1, k);
    const d = h(1, 1, k);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
  const l0 = l(0);
  return l0 + (l(1) - l0) * sz;
}
function vfbm3(x: number, y: number, z: number, oct: number, s: number): number {
  let amp = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * vn3(x, y, z, s + i * 11);
    norm += amp;
    amp *= 0.5;
    x *= 2.03;
    y *= 2.03;
    z *= 2.03;
  }
  return sum / norm;
}

// ═════════════════════════════ 1 · Texel density ═════════════════════════════

const NOMINAL_TEX = 512; // nominal map resolution used for the px/cm readout (a 128px stand-in is sampled)

function bakeCheckerTexture(T: Tracker, aniso: number): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const g = canvas.getContext('2d');
  if (g) {
    const cells = 4;
    const cs = S / cells;
    g.imageSmoothingEnabled = false;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const dark = (x + y) % 2 === 1;
        g.fillStyle = dark ? '#252a36' : '#f2ede2';
        g.fillRect(x * cs, y * cs, cs, cs);
        g.fillStyle = dark ? '#f2ede2' : '#252a36';
        g.font = '700 15px ui-monospace, Menlo, monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(y * cells + x + 1).padStart(2, '0'), x * cs + cs / 2, y * cs + cs / 2 + 1);
        // texel ruler ticks
        g.fillStyle = dark ? 'rgba(242,237,226,0.5)' : 'rgba(37,42,54,0.5)';
        for (let i = 2; i < cs; i += 4) {
          g.fillRect(x * cs + i, y * cs + 1, 1, 3);
          g.fillRect(x * cs + 1, y * cs + i, 3, 1);
        }
      }
    }
    g.strokeStyle = '#ec4899';
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, S - 1, S - 1);
  }
  const tex = T.add(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(8, aniso);
  return tex;
}

const TEXEL_FRAG = /* glsl */ `
  uniform sampler2D uTex;
  uniform float uOn;
  uniform float uTarget;
  uniform float uXray;
  uniform vec3 uSize;
  uniform vec3 uTint;
  uniform vec3 uLightDir;

  vec2 faceSize() {
    vec3 a = abs(vLNor);
    if (a.x > 0.5) return uSize.zy;
    if (a.y > 0.5) return uSize.xz;
    return uSize.xy;
  }

  void main() {
    vec2 fs = faceSize();
    // ON: UV repeat is proportional to the real-world surface size so px/cm == target everywhere.
    vec2 rep = mix(vec2(1.0), fs * 100.0 * uTarget / ${NOMINAL_TEX.toFixed(1)}, uOn);
    vec2 uv = vUv * rep;
    vec3 tex = texture2D(uTex, uv).rgb * uTint;
    float dens = ${NOMINAL_TEX.toFixed(1)} * 0.5 * (rep.x / (fs.x * 100.0) + rep.y / (fs.y * 100.0));
    float ratio = dens / uTarget;

    vec3 N = normalize(vWNor);
    vec3 V = normalize(cameraPosition - vWPos);
    vec3 L = normalize(uLightDir);
    float lit = 0.38 + 0.62 * max(dot(N, L), 0.0);
    // the checker map is an sRGB texture: it is already decoded to linear on sampling
    vec3 col = tex * (lit * 1.25 + 0.04 * pow(1.0 - max(dot(N, V), 0.0), 3.0));

    if (uXray > 0.5) {
      vec3 zone = ratio < 0.8 ? vec3(0.95, 0.15, 0.15) : (ratio > 1.25 ? vec3(0.15, 0.38, 1.0) : vec3(0.12, 0.85, 0.30));
      float lum = dot(tex, vec3(0.3, 0.55, 0.15));
      col = mix(col, lin(zone) * (0.35 + 0.9 * lum) * (0.55 + 0.6 * lit), 0.82);
    }
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

registerDiorama3DScene('texel-density', {
  meta: {
    code: 'SCENE · TEXEL DENSITY',
    title: 'WALL · CRATE · CONSOLE CALIBRATION',
    hint: 'OFF: every prop shares 0..1 UVs · ON: UV repeat follows real size · X-Ray: GREEN on target · RED blurry · BLUE wasted VRAM',
    accent: ACCENT,
  },
  orbit: { radius: 10.5, targetY: 1.1, theta: 1.4, phi: 1.22 },
  setup(ctx) {
    const T = createTracker();
    ctx.scene.background = new THREE.Color(0x14151b);
    const tex = bakeCheckerTexture(T, ctx.renderer.capabilities.getMaxAnisotropy());
    addFloor(ctx, T, { color: 0x1e1f27, roughness: 0.92, radius: 10 });

    const shared: Uniforms = {
      uTex: { value: tex },
      uOn: { value: 0 },
      uTarget: { value: 5.12 },
      uXray: { value: 0 },
      uLightDir: { value: new THREE.Vector3(0.45, 0.8, 0.6).normalize() },
    };
    const defs: Array<{ name: string; size: [number, number, number]; pos: [number, number, number]; tint: number[]; widthM: number }> = [
      { name: 'WALL', size: [4, 2.4, 0.3], pos: [-3.3, 1.2, 0], tint: [1.0, 0.9, 0.8], widthM: 4 },
      { name: 'CRATE', size: [1.5, 1.5, 1.5], pos: [0.1, 0.75, 0.55], tint: [0.95, 1.0, 0.9], widthM: 1.5 },
      { name: 'CONSOLE', size: [0.5, 0.7, 0.4], pos: [1.8, 0.35, 0.7], tint: [0.9, 0.95, 1.05], widthM: 0.5 },
    ];
    const labels: Array<{ set: (t: string, c: string) => void; widthM: number; name: string }> = [];
    for (const d of defs) {
      const mat = makeShader(
        T,
        { ...shared, uSize: { value: new THREE.Vector3(...d.size) }, uTint: { value: new THREE.Vector3(...d.tint) } },
        TEXEL_FRAG
      );
      const mesh = new THREE.Mesh(T.add(new THREE.BoxGeometry(...d.size)), mat);
      mesh.position.set(...d.pos);
      mesh.castShadow = true;
      ctx.scene.add(mesh);
      const label = makeLabel3D(T, d.name, '#e5e7eb', 2.0);
      label.sprite.position.set(d.pos[0], d.pos[1] + d.size[1] / 2 + 0.45, d.pos[2]);
      ctx.scene.add(label.sprite);
      labels.push({ set: label.set, widthM: d.widthM, name: d.name });
    }

    const lg = makeLegendOverlay(T, 'TEXEL DENSITY DEVIATION vs TARGET', [
      ['#1fd94d', 'GREEN  on target (±25%)'],
      ['#f22626', 'RED    under-res · blurry'],
      ['#2661ff', 'BLUE   over-res · wasted VRAM'],
    ]);

    return {
      overlayScene: lg.overlayScene,
      layoutOverlay: lg.layoutOverlay,
      update: () => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const target = p.density ?? 5.12;
        shared.uOn.value = on ? 1 : 0;
        shared.uTarget.value = target;
        shared.uXray.value = xray ? 1 : 0;
        lg.panel.mesh.visible = xray;
        for (const l of labels) {
          const dens = on ? target : NOMINAL_TEX / (l.widthM * 100);
          const ratio = dens / target;
          const col = ratio < 0.8 ? '#f87171' : ratio > 1.25 ? '#60a5fa' : '#4ade80';
          l.set(`${l.name} ${l.widthM}m · ${dens.toFixed(2)} px/cm`, col);
        }
        const dW = on ? target : NOMINAL_TEX / 400;
        const dC = on ? target : NOMINAL_TEX / 50;
        return `Target ${target.toFixed(2)} px/cm · Wall ${dW.toFixed(2)} vs Console ${dC.toFixed(2)} px/cm (${(dC / dW).toFixed(1)}×) · Parity ${on ? 'UNIFORM' : 'MISMATCHED UVs'}`;
      },
      dispose: () => T.disposeAll(),
    };
  },
});

// ═════════════════════════════ 2 · Virtual texturing ═════════════════════════════

const VT_SIZE = 16384;
const VT_PAGE = 128;
const VT_PAGES0 = VT_SIZE / VT_PAGE; // 128 pages per side at mip 0
const VT_MAX_MIP = 7;
const VT_WORLD = 64;
const VT_TEXEL0 = VT_WORLD / VT_SIZE;
const VT_HVIRT = 400; // virtual screen height used for mip selection (keeps the working set cache-sized)
const VT_FORCED_MIP = 4; // monolithic texture clamped to 1K² to fit the budget
const VT_GRID = 200;
const VT_TAIL = 5; // always-resident mip tail: 1 page @ mip7 + 4 pages @ mip6
const VT_PAGE_BYTES = VT_PAGE * VT_PAGE * 4;
const VT_MIP_HEX = ['#ff2d6f', '#ff8a2d', '#ffd92d', '#6bff3a', '#2dd4ff', '#4a6bff', '#b44aff', '#ffffff'];

const meander = (x: number) => 4 * Math.sin(x * 0.12) + 2 * Math.sin(x * 0.31 + 1);
function terrainHeight(x: number, z: number): number {
  const d = Math.abs(z - meander(x));
  const cliff = smooth01(5.0, 10.0, d);
  const n = vfbm2(x * 0.09 + 3.1, z * 0.09 + 7.7, 4, 5);
  let h = cliff * (5 + 9 * n) + cliff * 0.8 * vfbm2(x * 0.5, z * 0.5, 3, 9) + (1 - cliff) * 0.14 * vfbm2(x * 0.8, z * 0.8, 3, 21);
  h *= smooth01(5.6, 9.0, Math.hypot(x, z - 1.7)); // flat plaza carved into the canyon
  return h;
}

const VT_FRAG = /* glsl */ `
  uniform sampler2D uPT;
  uniform float uOn;
  uniform float uXray;
  uniform float uForcedMip;
  uniform float uPixK;
  uniform float uTexel0;
  uniform float uWorld;
  uniform vec3 uSunDir;
  uniform vec3 uFog;

  const vec3 MIP_COL[8] = vec3[8](
    vec3(1.00, 0.18, 0.44), vec3(1.00, 0.54, 0.18), vec3(1.00, 0.85, 0.18), vec3(0.42, 1.00, 0.23),
    vec3(0.18, 0.83, 1.00), vec3(0.29, 0.42, 1.00), vec3(0.71, 0.29, 1.00), vec3(1.00, 1.00, 1.00));

  float fd(float freq, float ts) { return 1.0 - smoothstep(0.35 / freq, 1.2 / freq, ts); }

  // Unique, non-repeating painted canyon: strata, sand, mosaic plaza, stream and fine grain (fades with mip).
  vec3 paint(vec3 p, vec3 n, float ts) {
    float mean = 4.0 * sin(p.x * 0.12) + 2.0 * sin(p.x * 0.31 + 1.0);
    float wob = k_fbm(p * vec3(0.35, 0.6, 0.35)) * 2.0;
    float band = sin(p.y * 2.6 + wob * 3.0) * 0.5 + 0.5;
    vec3 rock = mix(vec3(0.62, 0.28, 0.17), vec3(0.86, 0.55, 0.30), band);
    rock = mix(rock, vec3(0.93, 0.80, 0.58), smoothstep(0.72, 1.0, k_noise(p * vec3(0.4, 2.5, 0.4))));
    rock *= 1.0 + (k_fbm(p * 14.0) - 0.5) * 0.7 * fd(14.0, ts);
    rock *= 1.0 + (k_noise(p * 90.0) - 0.5) * 0.45 * fd(90.0, ts);
    float crack = smoothstep(0.92, 0.985, 1.0 - abs(2.0 * k_noise(p * 7.0) - 1.0));
    rock *= 1.0 - crack * 0.5 * fd(7.0, ts);

    vec3 sand = mix(vec3(0.76, 0.60, 0.38), vec3(0.88, 0.74, 0.50), k_fbm(p * vec3(3.0, 1.0, 3.0)));
    sand *= 1.0 + (k_noise(p * vec3(60.0, 8.0, 60.0)) - 0.5) * 0.4 * fd(60.0, ts);
    float ripple = sin((p.x * 6.0 + k_fbm(p * 2.0) * 6.0)) * 0.5 + 0.5;
    sand *= 0.92 + 0.12 * ripple * fd(6.0, ts);

    float cliffW = 1.0 - smoothstep(0.55, 0.82, n.y);
    vec3 col = mix(sand, rock, cliffW);

    // stream down the canyon floor
    float rv = abs(p.z - mean);
    float stream = (1.0 - smoothstep(0.5, 1.05, rv + (k_fbm(p * 2.5) - 0.5) * 0.7)) * (1.0 - cliffW);
    vec3 water = mix(vec3(0.10, 0.45, 0.50), vec3(0.20, 0.70, 0.72), k_fbm(p * 9.0));
    col = mix(col, water, stream * 0.85);

    // painted mosaic plaza (centre) – every tile is unique
    vec2 q = p.xz - vec2(0.0, 1.7);
    float r = length(q);
    float plaza = 1.0 - smoothstep(4.6, 5.6, r);
    vec2 tc = floor(q / 0.14);
    vec3 tile = mix(vec3(0.12, 0.33, 0.55), vec3(0.92, 0.74, 0.28), step(0.5, fract(r * 0.9)));
    tile *= 0.78 + 0.45 * k_hash(vec3(tc, 3.0));
    float ang = atan(q.y, q.x);
    float star = 1.0 - smoothstep(0.0, 0.05, abs(r - (1.5 + 0.55 * sin(ang * 8.0))) - 0.05);
    tile = mix(tile, vec3(0.92, 0.22, 0.18), star);
    float rune = smoothstep(0.55, 0.62, k_noise(vec3(q * 3.2, 1.0))) * smoothstep(2.4, 2.8, r) * (1.0 - smoothstep(4.2, 4.5, r));
    tile = mix(tile, vec3(0.95, 0.95, 0.85), rune * 0.8);
    vec2 f = abs(fract(q / 0.14) - 0.5);
    float grout = smoothstep(0.44, 0.48, max(f.x, f.y)) * fd(7.0, ts);
    tile = mix(tile, vec3(0.08), grout * 0.9);
    col = mix(col, tile, plaza * (1.0 - cliffW));
    return col;
  }

  void main() {
    vec3 N = normalize(vWNor);
    vec3 toCam = cameraPosition - vWPos;
    float dist = length(toCam);
    vec2 uv = (vWPos.xz + 0.5 * uWorld) / uWorld;
    float neededF = max(0.0, log2(dist * uPixK / uTexel0));
    float needed = min(7.0, floor(neededF));
    float resMip = floor(texture2D(uPT, uv).r * 255.0 + 0.5);
    float eff = uOn > 0.5 ? max(needed, resMip) : max(needed, uForcedMip);
    eff = min(eff, 7.0);
    float ts = uTexel0 * exp2(eff);
    vec3 q = (floor(vWPos / ts) + 0.5) * ts;
    vec3 albedo = lin(paint(q, N, ts));

    float lam = max(dot(N, normalize(uSunDir)), 0.0);
    float ao = 0.72 + 0.28 * smoothstep(0.0, 3.0, vWPos.y);
    vec3 amb = mix(vec3(0.10, 0.09, 0.10), vec3(0.34, 0.38, 0.48), N.y * 0.5 + 0.5);
    vec3 col = albedo * (amb * ao + vec3(1.0, 0.92, 0.80) * 2.4 * lam);
    float fog = 1.0 - exp(-dist * 0.012);
    col = mix(col, uFog, fog);

    if (uXray > 0.5) {
      vec3 mc = lin(MIP_COL[int(eff)]);
      vec2 pg = uv * (128.0 / exp2(eff));
      vec2 g = fract(pg);
      vec2 fw = fwidth(pg) * 1.1 + 1e-4;
      vec2 e = min(g, 1.0 - g);
      float line = 1.0 - smoothstep(0.0, 1.0, min(e.x / fw.x, e.y / fw.y));
      float fallback = (uOn > 0.5 && resMip > needed + 0.5) ? 1.0 : 0.0;
      vec3 base = mix(col * 0.5, mc, 0.5);
      float hatch = fallback * step(0.5, fract((gl_FragCoord.x + gl_FragCoord.y) * 0.1));
      base = mix(base, vec3(0.85, 0.05, 0.1), hatch * 0.55);
      col = mix(base, vec3(1.0), line * 0.85);
    }
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

registerDiorama3DScene('virtual-texturing', {
  meta: {
    code: 'SCENE · VIRTUAL TEXTURING',
    title: '16K×16K PAINTED CANYON ATLAS',
    hint: 'OFF: monolithic 16K map forced into VRAM (bloat / blur) · ON: stream only visible 128² pages · X-Ray: page grid by mip + resident cache',
    accent: ACCENT,
  },
  orbit: { radius: 13, targetY: 1.0, theta: 0.9, phi: 1.05 },
  setup(ctx) {
    const T = createTracker();
    ctx.scene.background = new THREE.Color(0x2a2e44);
    ctx.floorGrid.visible = false;

    // heightfield grid shared between rendering and CPU view-sampling
    const N1 = VT_GRID + 1;
    const grid = new Float32Array(N1 * N1);
    for (let iz = 0; iz < N1; iz++) {
      for (let ix = 0; ix < N1; ix++) {
        grid[iz * N1 + ix] = terrainHeight(-VT_WORLD / 2 + (ix / VT_GRID) * VT_WORLD, -VT_WORLD / 2 + (iz / VT_GRID) * VT_WORLD);
      }
    }
    const hAt = (x: number, z: number): number => {
      const gx = Math.min(VT_GRID - 1e-3, Math.max(0, ((x + VT_WORLD / 2) / VT_WORLD) * VT_GRID));
      const gz = Math.min(VT_GRID - 1e-3, Math.max(0, ((z + VT_WORLD / 2) / VT_WORLD) * VT_GRID));
      const ix = Math.floor(gx);
      const iz = Math.floor(gz);
      const fx = gx - ix;
      const fz = gz - iz;
      const i = iz * N1 + ix;
      return (
        grid[i] * (1 - fx) * (1 - fz) + grid[i + 1] * fx * (1 - fz) + grid[i + N1] * (1 - fx) * fz + grid[i + N1 + 1] * fx * fz
      );
    };

    const geo = T.add(new THREE.PlaneGeometry(VT_WORLD, VT_WORLD, VT_GRID, VT_GRID));
    geo.rotateX(-Math.PI / 2);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)));
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    // indirection / page-table texture: finest resident mip per mip-0 page tile
    const pt = new Uint8Array(VT_PAGES0 * VT_PAGES0).fill(VT_MAX_MIP);
    const ptTex = T.add(new THREE.DataTexture(pt, VT_PAGES0, VT_PAGES0, THREE.RedFormat, THREE.UnsignedByteType));
    ptTex.minFilter = THREE.NearestFilter;
    ptTex.magFilter = THREE.NearestFilter;
    ptTex.unpackAlignment = 1;
    ptTex.needsUpdate = true;

    const uniforms: Uniforms = {
      uPT: { value: ptTex },
      uOn: { value: 1 },
      uXray: { value: 0 },
      uForcedMip: { value: VT_FORCED_MIP },
      uPixK: { value: (2 * Math.tan((ctx.camera.fov * Math.PI) / 360)) / VT_HVIRT },
      uTexel0: { value: VT_TEXEL0 },
      uWorld: { value: VT_WORLD },
      uSunDir: { value: new THREE.Vector3(0.5, 0.62, 0.42).normalize() },
      uFog: { value: new THREE.Color(0x2a2e44) },
    };
    const mat = T.add(
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: VERT,
        fragmentShader: `${FRAG_LIB}\n${VT_FRAG}`,
      })
    );
    const terrain = new THREE.Mesh(geo, mat);
    terrain.frustumCulled = false;
    ctx.scene.add(terrain);

    // ── residency simulation ──
    const NX = 56;
    const NY = 32;
    const sU = new Float32Array(NX * NY);
    const sV = new Float32Array(NX * NY);
    const sM = new Float32Array(NX * NY);
    let sN = 0;
    const tmp = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const sampleView = () => {
      const cam = ctx.camera;
      cam.updateMatrixWorld();
      const pixK = uniforms.uPixK.value as number;
      sN = 0;
      for (let iy = 0; iy < NY; iy++) {
        for (let ix = 0; ix < NX; ix++) {
          tmp.set(((ix + 0.5) / NX) * 2 - 1, 1 - ((iy + 0.5) / NY) * 2, 0.5).unproject(cam);
          dir.copy(tmp).sub(cam.position).normalize();
          let t = 0.3;
          let prev = t;
          let hit = false;
          while (t < 90) {
            const x = cam.position.x + dir.x * t;
            const y = cam.position.y + dir.y * t;
            const z = cam.position.z + dir.z * t;
            if (Math.abs(x) > VT_WORLD / 2 - 0.05 || Math.abs(z) > VT_WORLD / 2 - 0.05) break;
            if (y < hAt(x, z)) {
              hit = true;
              break;
            }
            prev = t;
            t += Math.max(0.12, 0.03 * t);
          }
          if (!hit) continue;
          let lo = prev;
          let hi = t;
          for (let b = 0; b < 5; b++) {
            const mid = (lo + hi) / 2;
            const y = cam.position.y + dir.y * mid;
            if (y < hAt(cam.position.x + dir.x * mid, cam.position.z + dir.z * mid)) hi = mid;
            else lo = mid;
          }
          const d = (lo + hi) / 2;
          const x = cam.position.x + dir.x * d;
          const z = cam.position.z + dir.z * d;
          sU[sN] = (x + VT_WORLD / 2) / VT_WORLD;
          sV[sN] = (z + VT_WORLD / 2) / VT_WORLD;
          sM[sN] = Math.max(0, Math.log2((d * pixK) / VT_TEXEL0));
          sN++;
        }
      }
    };

    const keyOf = (m: number, px: number, py: number) => m * 16384 + py * 128 + px;
    const resident = new Map<number, number>();
    for (let py = 0; py < 2; py++) for (let px = 0; px < 2; px++) resident.set(keyOf(6, px, py), 0);
    resident.set(keyOf(7, 0, 0), 0);
    let tickNo = 0;
    let lastCap = 48;
    let bias = 0;
    let pending = 0;
    let dirty = true;

    const buildNeeded = (b: number) => {
      const s = new Set<number>();
      for (let i = 0; i < sN; i++) {
        const m = Math.min(VT_MAX_MIP, Math.floor(sM[i]) + b);
        const n = VT_PAGES0 >> m;
        const px = Math.min(n - 1, Math.floor(sU[i] * n));
        const py = Math.min(n - 1, Math.floor(sV[i] * n));
        s.add(keyOf(m, px, py));
      }
      return s;
    };
    const evictLRU = (needed: Set<number>): boolean => {
      let victim = -1;
      let best = Infinity;
      for (const [k, used] of resident) {
        if (Math.floor(k / 16384) >= 6 || needed.has(k)) continue;
        if (used < best) {
          best = used;
          victim = k;
        }
      }
      if (victim < 0) return false;
      resident.delete(victim);
      return true;
    };
    const rebuildPageTable = () => {
      pt.fill(VT_MAX_MIP);
      for (const k of resident.keys()) {
        const m = Math.floor(k / 16384);
        if (m >= VT_MAX_MIP) continue;
        const rem = k - m * 16384;
        const py = Math.floor(rem / 128);
        const px = rem - py * 128;
        const span = 1 << m;
        const x0 = px << m;
        const y0 = py << m;
        for (let yy = 0; yy < span; yy++) {
          const row = (y0 + yy) * VT_PAGES0 + x0;
          for (let xx = 0; xx < span; xx++) if (pt[row + xx] > m) pt[row + xx] = m;
        }
      }
      ptTex.needsUpdate = true;
    };
    const tick = (cap: number) => {
      tickNo++;
      sampleView();
      bias = 0;
      let needed = buildNeeded(0);
      while (needed.size + VT_TAIL > cap && bias < VT_MAX_MIP) {
        bias++;
        needed = buildNeeded(bias);
      }
      const missing: number[] = [];
      for (const k of needed) {
        if (resident.has(k)) resident.set(k, tickNo);
        else missing.push(k);
      }
      missing.sort((a, b) => b - a); // coarse mips first
      let loaded = 0;
      for (const k of missing) {
        if (loaded >= 3) break;
        while (resident.size >= cap) if (!evictLRU(needed)) break;
        if (resident.size >= cap) break;
        resident.set(k, tickNo);
        loaded++;
      }
      while (resident.size > cap) if (!evictLRU(needed)) break;
      pending = missing.length - loaded;
      if (loaded > 0 || lastCap !== cap || tickNo % 6 === 0) dirty = true;
      rebuildPageTable();
    };

    // ── X-Ray overlay: atlas map + cache slots ──
    const overlayScene = new THREE.Scene();
    const panel = makeOverlayPanel(T, 470, 270, 1.05);
    overlayScene.add(panel.mesh);
    const atlasCanvas = document.createElement('canvas');
    atlasCanvas.width = VT_PAGES0;
    atlasCanvas.height = VT_PAGES0;
    const ag = atlasCanvas.getContext('2d');
    const drawPanel = (cap: number, on: boolean) => {
      const g = panel.g;
      if (!g) return;
      panelBackground(g, panel.pxW, panel.pxH);
      g.font = '600 13px ui-monospace, Menlo, monospace';
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillStyle = '#e5e7eb';
      if (!on) {
        g.fillText('MONOLITHIC 16K×16K = 1365 MB (RGBA8+mips)', 14, 24);
        g.fillStyle = '#f87171';
        g.fillText('exceeds VRAM budget → clamped to 1K×1K (mip 4)', 14, 48);
        g.fillStyle = VT_MIP_HEX[VT_FORCED_MIP];
        g.fillRect(14, 70, panel.pxW - 28, 150);
        g.fillStyle = '#05050a';
        g.fillText('EVERY PIXEL BLURRED TO THE SAME MIP', 24, 145);
        panel.tex.needsUpdate = true;
        return;
      }
      g.fillText('VIRTUAL PAGE GRID (128×128 pages @ mip0)', 14, 18);
      if (ag) {
        ag.fillStyle = '#10121a';
        ag.fillRect(0, 0, VT_PAGES0, VT_PAGES0);
        const keys = [...resident.keys()].sort((a, b) => b - a);
        for (const k of keys) {
          const m = Math.floor(k / 16384);
          const rem = k - m * 16384;
          const py = Math.floor(rem / 128);
          const px = rem - py * 128;
          ag.fillStyle = VT_MIP_HEX[m];
          ag.globalAlpha = m >= 6 ? 0.25 : 0.9;
          ag.fillRect(px << m, py << m, 1 << m, 1 << m);
        }
        ag.globalAlpha = 1;
        g.imageSmoothingEnabled = false;
        g.drawImage(atlasCanvas, 14, 30, 190, 190);
      }
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.strokeRect(14.5, 30.5, 190, 190);
      g.fillStyle = '#e5e7eb';
      g.fillText(`PHYSICAL CACHE · ${cap} tiles`, 224, 18);
      const cols = 16;
      const cell = 14;
      const keys = [...resident.keys()].sort((a, b) => a - b);
      for (let i = 0; i < cap; i++) {
        const cx = 224 + (i % cols) * (cell + 1);
        const cy = 32 + Math.floor(i / cols) * (cell + 1);
        if (i < keys.length) {
          g.fillStyle = VT_MIP_HEX[Math.floor(keys[i] / 16384)];
          g.fillRect(cx, cy, cell, cell);
        } else {
          g.fillStyle = 'rgba(255,255,255,0.08)';
          g.fillRect(cx, cy, cell, cell);
        }
      }
      for (let m = 0; m <= VT_MAX_MIP; m++) {
        g.fillStyle = VT_MIP_HEX[m];
        g.fillRect(224 + m * 29, 238, 25, 12);
        g.fillStyle = '#9ca3af';
        g.font = '600 10px ui-monospace, Menlo, monospace';
        g.fillText(`m${m}`, 227 + m * 29, 258);
      }
      panel.tex.needsUpdate = true;
    };
    const layoutOverlay = (aspect: number) => {
      const s = Math.min(1, (aspect * 2 * 0.7) / panel.w);
      panel.mesh.scale.setScalar(s);
      panel.mesh.position.set(-aspect + (panel.w * s) / 2 + 0.04, 1 - (panel.h * s) / 2 - 0.04, 0);
    };

    let tNow = 0;
    let acc = 1;
    let lastOn = true;
    return {
      overlayScene,
      layoutOverlay,
      placeCamera: () => {
        const { params: p } = ctx.getState();
        const z = Math.min(1, Math.max(0, (p.zoom ?? 40) / 100));
        const r = 26 - 19 * z;
        const { theta, phi } = ctx.orbit;
        const tx = Math.sin(tNow * 0.12) * (3 + 7 * z);
        const tz = 1.5;
        const cam = ctx.camera;
        cam.position.set(tx + Math.sin(phi) * Math.cos(theta) * r, Math.cos(phi) * r + 1.0, tz + Math.sin(phi) * Math.sin(theta) * r);
        const floorY = hAt(cam.position.x, cam.position.z) + 1.4;
        if (cam.position.y < floorY) cam.position.y = floorY;
        cam.lookAt(tx, 1.0, tz);
      },
      update: (t, dt) => {
        tNow = t;
        const { enabled: on, params: p, xray } = ctx.getState();
        const cap = Math.round(p.cache ?? 48);
        uniforms.uOn.value = on ? 1 : 0;
        uniforms.uXray.value = xray ? 1 : 0;
        acc += dt;
        if (on && (acc > 0.1 || cap !== lastCap)) {
          acc = 0;
          tick(cap);
        }
        if (on !== lastOn) {
          dirty = true;
          lastOn = on;
        }
        lastCap = cap;
        panel.mesh.visible = xray;
        if (xray && dirty) {
          drawPanel(cap, on);
          dirty = false;
        }
        const monoMB = (VT_SIZE * VT_SIZE * 4 * (4 / 3)) / 1048576;
        if (!on) return `Virtual 16K×16K · Physical ${monoMB.toFixed(0)} MB demanded (monolithic → clamped 1K²) · Resident ALL pages · blurred`;
        const physMB = (cap * VT_PAGE_BYTES) / 1048576;
        const saved = (1 - physMB / monoMB) * 100;
        return `Virtual 16K×16K · Physical Cache ${physMB.toFixed(1)} MB (−${saved.toFixed(1)}%) · Resident ${resident.size}/${cap} pages${pending > 0 ? ` · streaming ${pending}` : ''}${bias > 0 ? ` · mip bias +${bias}` : ''}`;
      },
      dispose: () => {
        resident.clear();
        T.disposeAll();
      },
    };
  },
});

// ═════════════════════════════ 3 · Photogrammetry materials ═════════════════════════════

function buildBoulder(T: Tracker): { geo: THREE.BufferGeometry; minY: number } {
  const base = new THREE.IcosahedronGeometry(1.55, 5);
  base.deleteAttribute('normal');
  base.deleteAttribute('uv');
  const geo = T.add(mergeVertices(base, 1e-4));
  base.dispose();
  // facet planes for an angular cliff-boulder silhouette
  const planes: Array<{ n: THREE.Vector3; off: number }> = [];
  for (let i = 0; i < 11; i++) {
    const a = ihash(i, 1, 77) * Math.PI * 2;
    const y = ihash(i, 2, 77) * 1.8 - 0.9;
    const r = Math.sqrt(1 - y * y);
    planes.push({ n: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), off: 1.05 + ihash(i, 3, 77) * 0.45 });
  }
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const d = new THREE.Vector3();
  let minY = Infinity;
  for (let i = 0; i < pos.count; i++) {
    d.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
    let r = 1.5 * (0.82 + 0.4 * vfbm3(d.x * 1.3 + 4, d.y * 1.3, d.z * 1.3, 3, 31));
    for (const pl of planes) {
      const c = d.dot(pl.n);
      if (c > 0.05) r = Math.min(r, pl.off / c);
    }
    r *= 1 + 0.025 * vfbm3(d.x * 7, d.y * 7, d.z * 7, 3, 55);
    pos.setXYZ(i, d.x * r, d.y * r * 0.82, d.z * r);
    minY = Math.min(minY, d.y * r * 0.82);
  }
  geo.computeVertexNormals();
  return { geo, minY };
}

function buildTrunk(T: Tracker): THREE.BufferGeometry {
  const cyl = new THREE.CylinderGeometry(0.5, 0.68, 3.4, 56, 90, false);
  cyl.deleteAttribute('normal');
  cyl.deleteAttribute('uv');
  const geo = T.add(mergeVertices(cyl, 1e-4));
  cyl.dispose();
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = pos.getY(i);
    const rad = Math.hypot(x, z);
    if (rad < 1e-3) continue;
    const ang = Math.atan2(z, x);
    const ridge = 1 - Math.abs(Math.sin(ang * 6 + vn2(ang * 2, y * 0.7, 9) * 5) );
    const f = 1 + 0.07 * ridge + 0.05 * (vfbm2(ang * 3 + 5, y * 1.6, 3, 19) - 0.5);
    if (y > 1.62) y += (vn2(ang * 2.5, 3, 7) - 0.5) * 0.55 * Math.min(1, rad / 0.4);
    pos.setXYZ(i, x * f, y, z * f);
  }
  geo.computeVertexNormals();
  return geo;
}

const PHOTO_FRAG = /* glsl */ `
  uniform float uOn;
  uniform float uXray;
  uniform float uDelight;
  uniform float uMicro;
  uniform float uKind;
  uniform vec3 uSun;
  uniform vec3 uCap;
  uniform vec3 uSeed;
  uniform vec2 uRes;

  // multi-scale fracture / bark-ridge height field (organic, high frequency)
  float hf(vec3 p) {
    if (uKind < 0.5) {
      float b = k_fbm(p * 2.2);
      float r = 1.0 - abs(2.0 * k_noise(p * 6.0 + b * 1.5) - 1.0);
      r *= r;
      float r2 = 1.0 - abs(2.0 * k_noise(p * 14.0 + 3.7) - 1.0);
      r2 *= r2;
      return 0.30 * b + 0.42 * r + 0.18 * r2 + 0.22 * k_fbm(p * 34.0);
    }
    vec3 q = vec3(p.x * 7.0, p.y * 1.1, p.z * 7.0);
    float ridge = 1.0 - abs(2.0 * k_noise(q + k_fbm(p * 3.0) * 1.2) - 1.0);
    float plates = k_noise(vec3(p.x * 3.0, p.y * 5.0, p.z * 3.0));
    return 0.50 * ridge + 0.25 * plates + 0.22 * k_fbm(p * 26.0);
  }
  float hfSyn(vec3 p) { return 0.5 * k_noise(p * 2.5) + 0.25; }

  vec3 albClean(vec3 p, vec3 N, float h) {
    vec3 c;
    if (uKind < 0.5) {
      float t = k_fbm(p * 5.0);
      c = mix(vec3(0.36, 0.34, 0.31), vec3(0.64, 0.60, 0.54), t);
      c *= 0.65 + 0.7 * smoothstep(0.1, 0.8, h);
      float vein = smoothstep(0.78, 0.9, k_noise(p * vec3(3.0, 14.0, 3.0)));
      c = mix(c, c * 0.45, vein * 0.7);
      float lich = smoothstep(0.74, 0.82, k_noise(p * 8.0 + 4.0));
      c = mix(c, vec3(0.78, 0.58, 0.16), lich * 0.8);
      c *= 0.88 + 0.24 * k_noise(p * 60.0);
    } else {
      c = mix(vec3(0.07, 0.045, 0.03), vec3(0.30, 0.20, 0.12), smoothstep(0.1, 0.85, h));
      c *= 0.8 + 0.4 * k_noise(p * 45.0);
      float lich = smoothstep(0.72, 0.8, k_noise(p * 6.0 + 2.0));
      c = mix(c, vec3(0.62, 0.66, 0.5), lich * 0.55);
    }
    float up = N.y * 0.5 + 0.5;
    float mm = smoothstep(0.5, 0.78, up + (k_fbm(p * 4.0 + 9.0) - 0.5) * 0.9 + (1.0 - smoothstep(0.1, 0.55, h)) * 0.25);
    vec3 moss = vec3(0.10, 0.27, 0.05) * (0.6 + 0.8 * k_fbm(p * 32.0));
    return mix(c, moss, mm * 0.92);
  }
  vec3 albSyn(vec3 p, vec3 N) {
    float t = k_noise(p * 1.6);
    vec3 c = uKind < 0.5 ? mix(vec3(0.46, 0.44, 0.40), vec3(0.58, 0.55, 0.50), t) : mix(vec3(0.16, 0.11, 0.08), vec3(0.24, 0.17, 0.11), t);
    float up = N.y * 0.5 + 0.5;
    float mm = smoothstep(0.55, 0.75, up + (k_noise(p * 1.4 + 5.0) - 0.5) * 0.5);
    return mix(c, vec3(0.16, 0.32, 0.09), mm * 0.85);
  }
  // lighting captured on site gets baked into the scan's colour map
  float bake(vec3 Ng, float hn) {
    float d = dot(Ng, normalize(uCap));
    float s = 0.20 + 0.98 * smoothstep(-0.35, 0.8, d);
    return s * (0.7 + 0.3 * smoothstep(0.1, 0.7, hn));
  }

  void main() {
    vec3 Ng = normalize(vWNor);
    vec3 V = normalize(cameraPosition - vWPos);
    vec3 L = normalize(uSun);
    vec3 p = vLocal + uSeed;
    vec3 N = Ng;
    vec3 albedo;
    float rough;
    float ao = 1.0;
    if (uOn > 0.5) {
      float e = 0.014;
      float h = hf(p);
      vec3 gr = vec3(hf(p + vec3(e, 0.0, 0.0)) - h, hf(p + vec3(0.0, e, 0.0)) - h, hf(p + vec3(0.0, 0.0, e)) - h) / e;
      vec3 gt = gr - dot(gr, Ng) * Ng;
      N = normalize(Ng - 0.085 * gt);
      float hn = clamp(h / 1.05, 0.0, 1.0);
      float cavity = smoothstep(0.10, 0.70, hn);
      ao = mix(1.0, 0.18 + 0.82 * cavity, uDelight);
      vec3 clean = lin(albClean(p, Ng, hn));
      albedo = mix(clean * bake(Ng, hn), clean, uDelight);
      float rn = k_fbm(p * 11.0 + 3.0);
      rough = clamp(0.64 + (rn - 0.5) * 1.9 * uMicro + (cavity - 0.5) * 0.40 * uMicro, 0.10, 1.0);
    } else {
      albedo = lin(albSyn(p, Ng)) * bake(Ng, 0.3 + 0.4 * k_noise(p * 2.0));
      rough = 0.55;
    }
    vec3 col = w_shade(N, V, L, albedo, rough, ao, 2.6, vec3(1.0, 0.93, 0.82));

    if (uXray > 0.5) {
      float fx = gl_FragCoord.x / uRes.x;
      int ch = int(floor(fx * 4.0));
      vec3 xc;
      if (ch == 0) xc = albedo;
      else if (ch == 1) xc = pow(N * 0.5 + 0.5, vec3(2.2));
      else if (ch == 2) xc = vec3(pow(rough, 2.2));
      else xc = vec3(pow(ao, 2.2));
      float dv = min(fract(fx * 4.0), 1.0 - fract(fx * 4.0)) * uRes.x * 0.25;
      col = mix(xc, vec3(1.0), 1.0 - smoothstep(0.0, 2.5, dv));
    }
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

registerDiorama3DScene('scanned-photogrammetry-materials', {
  meta: {
    code: 'SCENE · PHOTOGRAMMETRY PBR',
    title: 'CLIFF BOULDER · MOSSY BARK UNDER AN ORBITING SUN',
    hint: 'OFF: smooth procedural + baked shadows · ON: de-lit albedo + cavity + matched normal/roughness · X-Ray: 4 channels split across the screen',
    accent: ACCENT,
  },
  orbit: { radius: 9.5, targetY: 1.5, theta: 1.35, phi: 1.2 },
  setup(ctx) {
    const T = createTracker();
    ctx.scene.background = new THREE.Color(0x15181d);
    addFloor(ctx, T, { color: 0x171c14, roughness: 0.95, radius: 9 });

    const sunDir = new THREE.Vector3(1, 0.6, 0.3).normalize();
    const shared: Uniforms = {
      uOn: { value: 1 },
      uXray: { value: 0 },
      uDelight: { value: 0.85 },
      uMicro: { value: 0.8 },
      uSun: { value: sunDir },
      uCap: { value: new THREE.Vector3(0.8, 0.45, 0.4).normalize() },
      uRes: { value: new THREE.Vector2(1, 1) },
    };
    const rockMat = makeShader(T, { ...shared, uKind: { value: 0 }, uSeed: { value: new THREE.Vector3(1.7, 4.1, 2.3) } }, PHOTO_FRAG);
    const barkMat = makeShader(T, { ...shared, uKind: { value: 1 }, uSeed: { value: new THREE.Vector3(6.2, 0.4, 3.9) } }, PHOTO_FRAG);

    const boulder = buildBoulder(T);
    const rock = new THREE.Mesh(boulder.geo, rockMat);
    rock.position.set(-1.9, -boulder.minY, 0);
    rock.castShadow = true;
    ctx.scene.add(rock);

    const trunk = new THREE.Mesh(buildTrunk(T), barkMat);
    trunk.position.set(2.1, 1.7, -0.3);
    trunk.rotation.z = 0.07;
    trunk.castShadow = true;
    ctx.scene.add(trunk);

    const sun = new THREE.Mesh(T.add(new THREE.SphereGeometry(0.28, 20, 14)), T.add(new THREE.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false })));
    ctx.scene.add(sun);

    // X-Ray channel labels spanning the full width (quarters match the shader split)
    const overlayScene = new THREE.Scene();
    const strip = makeOverlayPanel(T, 1200, 56, 2);
    overlayScene.add(strip.mesh);
    let stripKey = '';
    const drawStrip = (on: boolean) => {
      const key = on ? 'on' : 'off';
      if (key === stripKey || !strip.g) return;
      stripKey = key;
      const g = strip.g;
      g.clearRect(0, 0, strip.pxW, strip.pxH);
      g.fillStyle = 'rgba(7,7,11,0.82)';
      g.fillRect(0, 0, strip.pxW, strip.pxH);
      const names = on ? ['DE-LIT ALBEDO', 'NORMAL', 'ROUGHNESS', 'CAVITY AO'] : ['BAKED-IN COLOR', 'FLAT NORMAL', 'UNIFORM ROUGH', 'NO CAVITY'];
      const cols = ['#f9a8d4', '#93c5fd', '#fcd34d', '#86efac'];
      g.font = '700 24px ui-monospace, Menlo, monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      names.forEach((n, i) => {
        g.fillStyle = cols[i];
        g.fillText(n, strip.pxW * (i + 0.5) / 4, strip.pxH / 2);
      });
      strip.tex.needsUpdate = true;
    };
    const layoutOverlay = (aspect: number) => {
      const s = (aspect * 2) / strip.w;
      strip.mesh.scale.setScalar(s);
      strip.mesh.position.set(0, -1 + (strip.h * s) / 2, 0);
    };

    const size = new THREE.Vector2();
    const cap = shared.uCap.value as THREE.Vector3;
    return {
      overlayScene,
      layoutOverlay,
      update: (t) => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const delight = Math.min(1, Math.max(0, (p.delight ?? 85) / 100));
        const micro = Math.min(1, Math.max(0, (p.microRough ?? 80) / 100));
        const a = t * 0.55;
        sunDir.set(Math.cos(a), 0.55 + 0.25 * Math.sin(t * 0.31), Math.sin(a)).normalize();
        ctx.keyLight.position.copy(sunDir).multiplyScalar(9);
        sun.position.copy(sunDir).multiplyScalar(8);
        shared.uOn.value = on ? 1 : 0;
        shared.uXray.value = xray ? 1 : 0;
        shared.uDelight.value = delight;
        shared.uMicro.value = micro;
        ctx.renderer.getDrawingBufferSize(size);
        (shared.uRes.value as THREE.Vector2).copy(size);
        strip.mesh.visible = xray;
        if (xray) drawStrip(on);
        const align = Math.max(0, sunDir.dot(cap));
        if (on) {
          const q = 100 * (0.45 + 0.43 * delight + 0.12 * micro);
          return `Channels 4 PBR Maps · Shadow Bake DE-LIT (${(delight * 100).toFixed(0)}%) · Relight Quality ${q.toFixed(0)}%`;
        }
        const q = 100 * (0.18 + 0.4 * align);
        return `Channels 1 (color only) · Shadow Bake BAKED IN · Relight Quality ${q.toFixed(0)}% (wrong off capture angle)`;
      },
      dispose: () => T.disposeAll(),
    };
  },
});

// ═════════════════════════════ 4 · Material layering / blending ═════════════════════════════

const BLEND_FRAG = /* glsl */ `
  uniform float uOn;
  uniform float uContrast;
  uniform float uCover;
  uniform float uXray;
  uniform float uFloor;
  uniform vec3 uLightDir;

  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p, float z) { return k_noise(vec3(p, z)); }
  float f2(vec2 p, float z) { return k_fbm(vec3(p, z)); }

  // brick / cobble running-bond pattern: x = height, y = face mask, z = per-brick id
  vec3 brickPat(vec2 st, vec2 size, float rnd) {
    float row = floor(st.y / size.y);
    vec2 c = vec2(st.x / size.x + mod(row, 2.0) * 0.5, st.y / size.y);
    vec2 id = floor(c);
    vec2 f = fract(c);
    vec2 e2 = min(f, 1.0 - f) * size;
    float e = min(e2.x, e2.y);
    float face = smoothstep(0.010, 0.028, e);
    float r = smoothstep(0.02, 0.02 + rnd, e);
    return vec3(mix(0.06, 0.72 + 0.26 * r, face), face, h2(id));
  }

  struct Blend {
    vec3 col;
    float rough;
    float h;
    vec3 w;
    float line;
  };

  float top2gap(vec3 v) {
    float a = max(v.x, max(v.y, v.z));
    float c = min(v.x, min(v.y, v.z));
    float b = v.x + v.y + v.z - a - c;
    return a - b;
  }

  Blend evalBlend(vec2 st) {
    bool fl = uFloor > 0.5;
    vec2 s = st;
    if (fl) s += 0.12 * vec2(n2(st * 4.0, 1.0) - 0.5, n2(st * 4.0, 2.0) - 0.5);
    vec3 bp = fl ? brickPat(s, vec2(0.40, 0.31), 0.07) : brickPat(s, vec2(0.46, 0.17), 0.035);
    float eros = f2(st * 14.0, 1.0);
    float hB = clamp(bp.x + (eros - 0.5) * 0.22 * bp.y + (n2(st * 60.0, 3.0) - 0.5) * 0.06, 0.0, 1.0);
    vec3 brickCol = fl ? mix(vec3(0.34, 0.33, 0.32), vec3(0.50, 0.48, 0.44), bp.z) : mix(vec3(0.46, 0.17, 0.11), vec3(0.72, 0.34, 0.20), bp.z);
    brickCol *= 0.8 + 0.4 * eros;
    vec3 mortarCol = fl ? vec3(0.17, 0.13, 0.09) : vec3(0.58, 0.54, 0.47);
    vec3 cB = lin(mix(mortarCol, brickCol, bp.y));

    float cr1 = 1.0 - abs(2.0 * n2(st * 8.0, 4.0) - 1.0);
    float cr2 = 1.0 - abs(2.0 * n2(st * 19.0 + 3.0, 5.0) - 1.0);
    float crack = max(smoothstep(0.90, 0.985, cr1), 0.7 * smoothstep(0.93, 0.99, cr2));
    float hP = 0.62 + (f2(st * 7.0, 6.0) - 0.5) * 0.30 - crack * 0.5;
    vec3 cP = lin(mix(vec3(0.84, 0.79, 0.67), vec3(0.62, 0.56, 0.45), f2(st * 5.0, 7.0)));
    cP *= 1.0 - crack * 0.65;

    float mf = f2(st * 38.0, 9.0);
    float hM = 0.42 + 0.55 * mf;
    vec3 cM = lin(mix(vec3(0.07, 0.20, 0.04), vec3(0.30, 0.48, 0.10), f2(st * 22.0, 10.0))) * (0.7 + 0.6 * mf);

    float bias = (uCover / 100.0 - 0.5) * 1.5;
    float mP = clamp(0.5 + (f2(st * 1.4, 5.0) - 0.5) * 2.4 + bias + (st.y - 1.4) * 0.3, 0.0, 1.0);
    float mM;
    if (fl) mM = clamp(0.5 + (f2(st * 2.2, 11.0) - 0.5) * 2.4 + bias + 0.15, 0.0, 1.0);
    else mM = clamp(0.5 + (f2(st * 2.2, 11.0) - 0.5) * 2.4 + bias * 0.9 + (0.8 - st.y) * 0.9, 0.0, 1.0);
    if (fl) mP = 0.0;

    float sB = hB + 0.15;
    float sP = hP + (mP - 0.5) * 1.6 - (fl ? 2.0 : 0.0);
    float sM = hM + (mM - 0.5) * 1.6;
    vec3 w;
    float line;
    if (uOn > 0.5) {
      // height-lerp: the layer whose (height + mask) is tallest wins; contrast sets the transition width
      float m = max(sB, max(sP, sM));
      w = clamp(vec3(1.0) - (vec3(m) - vec3(sB, sP, sM)) * uContrast, 0.0, 1.0);
      line = 1.0 - smoothstep(0.0, 0.03, top2gap(vec3(sB, sP, sM)));
    } else {
      // naive linear alpha: mix(mix(brick, plaster, a1), moss, a2)
      w = vec3((1.0 - mM) * (1.0 - mP), (1.0 - mM) * mP, mM);
      line = 1.0 - smoothstep(0.0, 0.08, top2gap(w));
    }
    w /= (w.x + w.y + w.z + 1e-4);

    Blend r;
    r.w = w;
    r.col = cB * w.x + cP * w.y + cM * w.z;
    r.rough = 0.85 * w.x + 0.92 * w.y + (0.72 + 0.25 * mf) * w.z;
    r.h = hB * w.x + hP * w.y + hM * w.z;
    r.line = line;
    return r;
  }

  void main() {
    vec3 N = normalize(vWNor);
    vec3 V = normalize(cameraPosition - vWPos);
    vec3 L = normalize(uLightDir);
    vec3 an = abs(N);
    vec2 st;
    vec3 T;
    vec3 B;
    if (uFloor > 0.5) { st = vWPos.xz; T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 0.0, 1.0); }
    else if (an.z > 0.6) { st = vWPos.xy; T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 1.0, 0.0); }
    else if (an.x > 0.6) { st = vWPos.zy; T = vec3(0.0, 0.0, 1.0); B = vec3(0.0, 1.0, 0.0); }
    else { st = vWPos.xz; T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 0.0, 1.0); }

    Blend b0 = evalBlend(st);
    float e = 0.012;
    Blend bx = evalBlend(st + vec2(e, 0.0));
    Blend by = evalBlend(st + vec2(0.0, e));
    vec3 g = (bx.h - b0.h) / e * T + (by.h - b0.h) / e * B;
    vec3 Nb = normalize(N - 0.012 * g);
    float ao = 0.55 + 0.45 * smoothstep(0.08, 0.8, b0.h);
    vec3 col = w_shade(Nb, V, L, b0.col, b0.rough, ao, 2.6, vec3(1.0, 0.94, 0.85));

    if (uXray > 0.5) {
      float lit = 0.6 + 0.4 * max(dot(Nb, L), 0.0);
      vec3 mask = vec3(b0.w.x, b0.w.z, b0.w.y); // R = Brick, G = Moss, B = Plaster
      col = mix(pow(mask, vec3(2.2)) * lit, vec3(1.0), b0.line * 0.9);
    }
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

registerDiorama3DScene('material-layering-blending', {
  meta: {
    code: 'SCENE · MATERIAL BLENDING',
    title: 'BRICK · CRACKED PLASTER · MOSS',
    hint: 'OFF: linear alpha ghosts layers · ON: height-lerp settles moss/plaster into joints first · X-Ray: R=Brick G=Moss B=Plaster + seam contours',
    accent: ACCENT,
  },
  orbit: { radius: 8.6, targetY: 1.3, theta: 1.5, phi: 1.25 },
  setup(ctx) {
    const T = createTracker();
    ctx.scene.background = new THREE.Color(0x15171c);
    ctx.floorGrid.visible = false;

    const shared: Uniforms = {
      uOn: { value: 1 },
      uContrast: { value: 12 },
      uCover: { value: 52 },
      uXray: { value: 0 },
      uLightDir: { value: new THREE.Vector3(0.3, 0.85, 0.7).normalize() },
    };
    const wallMat = makeShader(T, { ...shared, uFloor: { value: 0 } }, BLEND_FRAG);
    const floorMat = makeShader(T, { ...shared, uFloor: { value: 1 } }, BLEND_FRAG);

    const wall = new THREE.Mesh(T.add(new THREE.BoxGeometry(6, 3.2, 0.5)), wallMat);
    wall.position.set(0, 1.6, 0);
    ctx.scene.add(wall);
    const ret = new THREE.Mesh(T.add(new THREE.BoxGeometry(0.5, 2.2, 2.6)), wallMat);
    ret.position.set(-2.75, 1.1, 1.55);
    ctx.scene.add(ret);
    const floorGeo = T.add(new THREE.PlaneGeometry(10, 7));
    floorGeo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, 0, 1.2);
    ctx.scene.add(floor);

    const lg = makeLegendOverlay(T, 'LAYER WEIGHT MASK (RGB)', [
      ['#ff2a2a', 'R  Brick'],
      ['#2aff55', 'G  Moss'],
      ['#3a6bff', 'B  Cracked Plaster'],
      ['#ffffff', 'White lines = height seams'],
    ]);

    const light = shared.uLightDir.value as THREE.Vector3;
    return {
      overlayScene: lg.overlayScene,
      layoutOverlay: lg.layoutOverlay,
      update: (t) => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const contrast = p.contrast ?? 12;
        shared.uOn.value = on ? 1 : 0;
        shared.uContrast.value = contrast;
        shared.uCover.value = p.coverage ?? 52;
        shared.uXray.value = xray ? 1 : 0;
        light.set(0.5 * Math.sin(t * 0.3) + 0.2, 0.85, 0.7).normalize();
        lg.panel.mesh.visible = xray;
        const crisp = on ? 100 * (1 - Math.exp(-contrast / 6)) : 12;
        return `Blend ${on ? 'HEIGHT-LERP' : 'LINEAR ALPHA'} · Layers 3 PBR · Transition Crispness ${crisp.toFixed(0)}%`;
      },
      dispose: () => T.disposeAll(),
    };
  },
});

// ═════════════════════════════ 5 · Virtualized geometry / meshlets ═════════════════════════════

const MESHLET_NU = 8; // quads per cluster along u
const MESHLET_NV = 4; // quads per cluster along v  → 8×4×2 = 64 triangles
const MESHLET_VERTS = (MESHLET_NU + 1) * (MESHLET_NV + 1); // 45
const MESHLET_SKIRT = 2 * (MESHLET_NU + MESHLET_NV); // 24 boundary verts
const MESHLET_NV_TOTAL = MESHLET_VERTS + MESHLET_SKIRT;
const MESHLET_IDX_MAIN = MESHLET_NU * MESHLET_NV * 2 * 3; // 192
const MESHLET_IDX = MESHLET_IDX_MAIN + MESHLET_SKIRT * 2 * 3; // 336

interface SurfaceDef {
  depth: number;
  fn: (u: number, v: number, out: THREE.Vector3) => void;
  ctr: (u: number, v: number, out: THREE.Vector3) => void;
  tint: [number, number, number];
}
interface MNode {
  id: number;
  surf: number;
  depth: number;
  center: THREE.Vector3;
  radius: number;
  axis: THREE.Vector3;
  sinCone: number;
  cullable: boolean;
  err: number;
  children: number[];
  idxOff: number;
}

const MARBLE: [number, number, number] = [0.86, 0.82, 0.74];
const ROCK: [number, number, number] = [0.46, 0.40, 0.34];

function ellipsoidSurface(c: [number, number, number], r: [number, number, number], disp: number, seed: number, depth: number, tint: [number, number, number]): SurfaceDef {
  const dir = new THREE.Vector3();
  return {
    depth,
    tint,
    ctr: (_u, _v, out) => out.set(c[0], c[1], c[2]),
    fn: (u, v, out) => {
      const phi = u * Math.PI * 2;
      const th = v * Math.PI;
      dir.set(Math.sin(th) * Math.cos(phi), Math.cos(th), Math.sin(th) * Math.sin(phi));
      const k = 1 + disp * (vfbm3(dir.x * 2.2 + 3, dir.y * 2.2, dir.z * 2.2, 4, seed) - 0.5) * 2;
      out.set(c[0] + dir.x * r[0] * k, c[1] + dir.y * r[1] * k, c[2] + dir.z * r[2] * k);
    },
  };
}

function lathe(yA: number, yB: number, prof: (v: number, ang: number) => number, depth: number, tint: [number, number, number]): SurfaceDef {
  return {
    depth,
    tint,
    ctr: (_u, v, out) => out.set(0, yA + (yB - yA) * v, 0),
    fn: (u, v, out) => {
      const ang = u * Math.PI * 2;
      const r = prof(v, ang);
      out.set(Math.cos(ang) * r, yA + (yB - yA) * v, Math.sin(ang) * r);
    },
  };
}

function tubeSurface(
  path: (v: number, out: THREE.Vector3) => void,
  radius: (v: number, ang: number) => number,
  depth: number,
  tint: [number, number, number]
): SurfaceDef {
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const t = new THREE.Vector3();
  const n1 = new THREE.Vector3();
  const n2 = new THREE.Vector3();
  const helper = new THREE.Vector3(0, 0, 1);
  const frame = (v: number) => {
    const e = 1e-3;
    path(Math.max(0, v - e), a);
    path(Math.min(1, v + e), b);
    t.copy(b).sub(a).normalize();
    const hp = Math.abs(t.z) > 0.9 ? new THREE.Vector3(0, 1, 0) : helper;
    n1.crossVectors(t, hp).normalize();
    n2.crossVectors(t, n1);
  };
  return {
    depth,
    tint,
    ctr: (_u, v, out) => path(v, out),
    fn: (u, v, out) => {
      frame(v);
      path(v, out);
      const ang = u * Math.PI * 2;
      const r = radius(v, ang);
      out.addScaledVector(n1, Math.cos(ang) * r).addScaledVector(n2, Math.sin(ang) * r);
    },
  };
}

function buildStatueSurfaces(): SurfaceDef[] {
  const surfaces: SurfaceDef[] = [];
  const smooth = (e0: number, e1: number, x: number) => smooth01(e0, e1, x);
  // pedestal
  surfaces.push(
    lathe(0, 0.5, (v, a) => (v < 0.22 ? 1.2 : 1.0 - 0.05 * v) * (1 + 0.012 * (vn2(a * 3, v * 5, 4) - 0.5)), 2, ROCK)
  );
  // robe
  const keys: Array<[number, number]> = [[0, 0.92], [0.28, 0.76], [0.55, 0.42], [0.8, 0.56], [0.93, 0.42], [1, 0.16]];
  const robeR = (v: number) => {
    for (let i = 0; i < keys.length - 1; i++) {
      if (v <= keys[i + 1][0]) {
        const t = smooth((keys[i][0]), keys[i + 1][0], v);
        return keys[i][1] + (keys[i + 1][1] - keys[i][1]) * t;
      }
    }
    return keys[keys.length - 1][1];
  };
  surfaces.push(
    lathe(0.5, 2.38, (v, a) => robeR(v) * (1 + 0.07 * Math.sin(a * 11 + 3 * v) * (1 - v) + 0.03 * (vn2(a * 2, v * 6, 8) - 0.5)), 4, MARBLE)
  );
  // head
  surfaces.push(ellipsoidSurface([0, 2.64, 0], [0.26, 0.31, 0.27], 0.05, 12, 3, MARBLE));
  // arms
  for (const sx of [-1, 1]) {
    surfaces.push(
      tubeSurface(
        (v, out) => {
          const o = 1 - v;
          out.set(
            sx * (o * o * 0.5 + 2 * o * v * 0.78 + v * v * 0.34),
            o * o * 2.12 + 2 * o * v * 1.72 + v * v * 1.46,
            o * o * 0.0 + 2 * o * v * 0.08 + v * v * 0.55
          );
        },
        (v, a) => (0.125 - 0.05 * v) * (1 + 0.04 * Math.sin(a * 3 + v * 7)),
        3,
        MARBLE
      )
    );
  }
  // held orb
  surfaces.push(ellipsoidSurface([0, 1.46, 0.62], [0.22, 0.22, 0.22], 0.02, 30, 2, MARBLE));
  // rock arch
  surfaces.push(
    tubeSurface(
      (v, out) => out.set(2.1 * Math.cos(Math.PI * v), 2.4 * Math.sin(Math.PI * v), -2.1),
      (v, a) => {
        const base = 0.62 + 0.28 * (1 - Math.sin(Math.PI * v));
        return base * (0.75 + 0.5 * vfbm3(Math.cos(a) * 1.4 + v * 3, Math.sin(a) * 1.4, v * 6, 4, 61));
      },
      4,
      ROCK
    )
  );
  // foot boulders
  surfaces.push(ellipsoidSurface([2.15, 0.45, -2.1], [0.95, 0.7, 0.85], 0.22, 71, 3, ROCK));
  surfaces.push(ellipsoidSurface([-2.15, 0.45, -2.1], [0.95, 0.7, 0.85], 0.22, 83, 3, ROCK));
  return surfaces;
}

const MESHLET_VERT = /* glsl */ `
  attribute vec3 pastel;
  attribute vec3 tint;
  varying vec3 vWPos;
  varying vec3 vWNor;
  varying vec3 vPastel;
  varying vec3 vTint;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWPos = wp.xyz;
    vWNor = normalize(mat3(modelMatrix) * normal);
    vPastel = pastel;
    vTint = tint;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const MESHLET_FRAG = /* glsl */ `
  varying vec3 vWPos;
  varying vec3 vWNor;
  varying vec3 vPastel;
  varying vec3 vTint;
  uniform float uXray;
  uniform vec3 uLightDir;
  ${FRAG_LIB.slice(FRAG_LIB.indexOf('#define K_PI'))}
  void main() {
    vec3 N = normalize(vWNor);
    vec3 V = normalize(cameraPosition - vWPos);
    N = faceforward(N, -V, N);
    vec3 L = normalize(uLightDir);
    float lam = max(dot(N, L), 0.0);
    vec3 col = w_shade(N, V, L, lin(vTint), 0.55, 1.0, 2.4, vec3(1.0, 0.95, 0.88));
    if (uXray > 0.5) col = lin(vPastel) * (0.38 + 0.85 * lam) + vec3(0.03);
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

registerDiorama3DScene('virtualized-geometry-meshlets', {
  meta: {
    code: 'SCENE · MESHLET CLUSTERS',
    title: 'STATUE & ROCK ARCH · 64-TRIANGLE CLUSTERS',
    hint: 'OFF: whole-mesh LOD swaps (pop) + draws hidden parts · ON: per-cluster DAG refine + backface-cone cull · X-Ray: pastel meshlets',
    accent: ACCENT_GEO,
  },
  orbit: { radius: 9.5, targetY: 1.5, theta: 0.7, phi: 1.2 },
  setup(ctx) {
    const T = createTracker();
    ctx.scene.background = new THREE.Color(0x14161d);
    addFloor(ctx, T, { color: 0x1c1d25, roughness: 0.9, radius: 9 });

    // ── build the cluster DAG: each surface is a quadtree of 8×4-quad patches (always 64 triangles) ──
    const surfaces = buildStatueSurfaces();
    let nodeTotal = 0;
    for (const s of surfaces) nodeTotal += (Math.pow(4, s.depth + 1) - 1) / 3;
    const positions = new Float32Array(nodeTotal * MESHLET_NV_TOTAL * 3);
    const normals = new Float32Array(nodeTotal * MESHLET_NV_TOTAL * 3);
    const pastelArr = new Float32Array(nodeTotal * MESHLET_NV_TOTAL * 3);
    const tintArr = new Float32Array(nodeTotal * MESHLET_NV_TOTAL * 3);
    const nodeIdx = new Uint32Array(nodeTotal * MESHLET_IDX);
    const nodes: MNode[] = [];
    const roots: number[] = [];
    const levelNodes: number[][][] = surfaces.map((s) => Array.from({ length: s.depth + 1 }, () => []));

    const P = new THREE.Vector3();
    const Pu = new THREE.Vector3();
    const Pv = new THREE.Vector3();
    const C = new THREE.Vector3();
    const nrm = new THREE.Vector3();
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const perimeter: Array<[number, number]> = [];
    for (let a = 0; a < MESHLET_NU; a++) perimeter.push([a, 0]);
    for (let b = 0; b < MESHLET_NV; b++) perimeter.push([MESHLET_NU, b]);
    for (let a = MESHLET_NU; a >= 1; a--) perimeter.push([a, MESHLET_NV]);
    for (let b = MESHLET_NV; b >= 1; b--) perimeter.push([0, b]);

    const col = new THREE.Color();
    const buildNode = (si: number, depth: number, ix: number, iy: number): number => {
      const s = surfaces[si];
      const id = nodes.length;
      const span = 1 / (1 << depth);
      const u0 = ix * span;
      const v0 = iy * span;
      const vBase = id * MESHLET_NV_TOTAL;
      col.setHSL((id * 0.61803398875) % 1, 0.55, 0.78);
      const cen = new THREE.Vector3();
      const axis = new THREE.Vector3();
      const mn = new THREE.Vector3(Infinity, Infinity, Infinity);
      const mx = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
      let maxEdge = 0;
      const eps = 1e-3;
      const gridNormals: THREE.Vector3[] = [];
      const gridPos: THREE.Vector3[] = [];
      for (let b = 0; b <= MESHLET_NV; b++) {
        for (let a = 0; a <= MESHLET_NU; a++) {
          const u = u0 + (span * a) / MESHLET_NU;
          const v = v0 + (span * b) / MESHLET_NV;
          s.fn(u, v, P);
          s.fn(u + eps, v, Pu);
          s.fn(u, v + eps, Pv);
          Pu.sub(P);
          Pv.sub(P);
          nrm.crossVectors(Pu, Pv);
          s.ctr(u, v, C);
          if (nrm.lengthSq() < 1e-14) nrm.copy(P).sub(C);
          nrm.normalize();
          if (nrm.dot(tmpA.copy(P).sub(C)) < 0) nrm.negate();
          gridPos.push(P.clone());
          gridNormals.push(nrm.clone());
          mn.min(P);
          mx.max(P);
          axis.add(nrm);
          const vi = (vBase + b * (MESHLET_NU + 1) + a) * 3;
          positions[vi] = P.x;
          positions[vi + 1] = P.y;
          positions[vi + 2] = P.z;
          normals[vi] = nrm.x;
          normals[vi + 1] = nrm.y;
          normals[vi + 2] = nrm.z;
        }
      }
      for (let b = 0; b <= MESHLET_NV; b++) {
        for (let a = 0; a <= MESHLET_NU; a++) {
          const i = b * (MESHLET_NU + 1) + a;
          if (a < MESHLET_NU) maxEdge = Math.max(maxEdge, gridPos[i].distanceTo(gridPos[i + 1]));
          if (b < MESHLET_NV) maxEdge = Math.max(maxEdge, gridPos[i].distanceTo(gridPos[i + MESHLET_NU + 1]));
        }
      }
      cen.copy(mn).add(mx).multiplyScalar(0.5);
      let radius = 0;
      for (const gp of gridPos) radius = Math.max(radius, gp.distanceTo(cen));
      axis.normalize();
      let minDot = 1;
      for (const gn of gridNormals) minDot = Math.min(minDot, gn.dot(axis));
      const cosC = minDot - 0.05;
      const err = 0.14 * maxEdge;
      const skirt = 2.5 * err + 0.004;
      // skirt vertices (pulled inward) hide cracks between clusters of different LOD
      perimeter.forEach(([a, b], k) => {
        const i = b * (MESHLET_NU + 1) + a;
        const vi = (vBase + MESHLET_VERTS + k) * 3;
        tmpB.copy(gridPos[i]).addScaledVector(gridNormals[i], -skirt);
        positions[vi] = tmpB.x;
        positions[vi + 1] = tmpB.y;
        positions[vi + 2] = tmpB.z;
        normals[vi] = gridNormals[i].x;
        normals[vi + 1] = gridNormals[i].y;
        normals[vi + 2] = gridNormals[i].z;
      });
      for (let k = 0; k < MESHLET_NV_TOTAL; k++) {
        const vi = (vBase + k) * 3;
        pastelArr[vi] = col.r;
        pastelArr[vi + 1] = col.g;
        pastelArr[vi + 2] = col.b;
        tintArr[vi] = s.tint[0];
        tintArr[vi + 1] = s.tint[1];
        tintArr[vi + 2] = s.tint[2];
      }
      // indices (64 main triangles, then 48 skirt triangles)
      const io = id * MESHLET_IDX;
      let w = 0;
      for (let b = 0; b < MESHLET_NV; b++) {
        for (let a = 0; a < MESHLET_NU; a++) {
          const i0 = vBase + b * (MESHLET_NU + 1) + a;
          const i1 = i0 + 1;
          const i2 = i0 + MESHLET_NU + 1;
          const i3 = i2 + 1;
          nodeIdx[io + w++] = i0;
          nodeIdx[io + w++] = i2;
          nodeIdx[io + w++] = i1;
          nodeIdx[io + w++] = i1;
          nodeIdx[io + w++] = i2;
          nodeIdx[io + w++] = i3;
        }
      }
      for (let k = 0; k < MESHLET_SKIRT; k++) {
        const k1 = (k + 1) % MESHLET_SKIRT;
        const [a0, b0] = perimeter[k];
        const [a1, b1] = perimeter[k1];
        const m0 = vBase + b0 * (MESHLET_NU + 1) + a0;
        const m1 = vBase + b1 * (MESHLET_NU + 1) + a1;
        const s0 = vBase + MESHLET_VERTS + k;
        const s1 = vBase + MESHLET_VERTS + k1;
        nodeIdx[io + w++] = m0;
        nodeIdx[io + w++] = s0;
        nodeIdx[io + w++] = m1;
        nodeIdx[io + w++] = m1;
        nodeIdx[io + w++] = s0;
        nodeIdx[io + w++] = s1;
      }
      const node: MNode = {
        id,
        surf: si,
        depth,
        center: cen,
        radius: radius + skirt,
        axis,
        sinCone: cosC > 0 ? Math.sqrt(1 - cosC * cosC) : 1,
        cullable: cosC > 0.1,
        err,
        children: [],
        idxOff: io,
      };
      nodes.push(node);
      levelNodes[si][depth].push(id);
      if (depth < s.depth) {
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) node.children.push(buildNode(si, depth + 1, ix * 2 + dx, iy * 2 + dy));
        }
      }
      return id;
    };
    surfaces.forEach((_s, si) => roots.push(buildNode(si, 0, 0, 0)));
    // enforce monotone error up the DAG
    for (let i = nodes.length - 1; i >= 0; i--) {
      for (const c of nodes[i].children) nodes[i].err = Math.max(nodes[i].err, nodes[c].err * 1.05);
    }
    const finestClusters = surfaces.reduce((acc, s) => acc + Math.pow(4, s.depth), 0);

    const geo = T.add(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('pastel', new THREE.BufferAttribute(pastelArr, 3));
    geo.setAttribute('tint', new THREE.BufferAttribute(tintArr, 3));
    const idxArr = new Uint32Array(nodeTotal * MESHLET_IDX);
    const idxAttr = new THREE.BufferAttribute(idxArr, 1);
    idxAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setIndex(idxAttr);
    geo.setDrawRange(0, 0);
    const mat = makeShader(
      T,
      { uXray: { value: 0 }, uLightDir: { value: new THREE.Vector3(0.5, 0.8, 0.45).normalize() } },
      MESHLET_FRAG,
      { vert: MESHLET_VERT, lib: false, side: THREE.DoubleSide }
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    ctx.scene.add(mesh);

    // wireframe of culled clusters (X-Ray)
    const wireGeo = T.add(new THREE.BufferGeometry());
    wireGeo.setAttribute('position', geo.getAttribute('position'));
    const wireArr = new Uint32Array(nodeTotal * MESHLET_IDX_MAIN);
    const wireAttr = new THREE.BufferAttribute(wireArr, 1);
    wireAttr.setUsage(THREE.DynamicDrawUsage);
    wireGeo.setIndex(wireAttr);
    wireGeo.setDrawRange(0, 0);
    const wireMat = T.add(new THREE.MeshBasicMaterial({ color: 0xff6b88, wireframe: true, transparent: true, opacity: 0.45, depthWrite: false }));
    const wire = new THREE.Mesh(wireGeo, wireMat);
    wire.frustumCulled = false;
    wire.visible = false;
    ctx.scene.add(wire);

    const lg = makeLegendOverlay(
      T,
      'NANITE-STYLE CLUSTER VIEW',
      [
        ['#f4b6d8', 'Each pastel patch = one 64-triangle meshlet'],
        ['#ff6b88', 'Red wire = culled cluster (cone / frustum)'],
      ],
      'rgba(168,85,247,0.85)'
    );

    // ── per-frame selection ──
    const frustum = new THREE.Frustum();
    const pv = new THREE.Matrix4();
    const sph = new THREE.Sphere();
    const camPos = new THREE.Vector3();
    const toNode = new THREE.Vector3();
    const sizeV = new THREE.Vector2();
    const active: MNode[] = [];
    const culled: MNode[] = [];
    let sig = -1;
    let sigWire = -1;
    let stats = { active: 0, culled: 0, tris: 0, maxErrPx: 0, submitted: 0 };
    const modelCenter = new THREE.Vector3(0, 1.4, -0.7);
    const eRef = (() => {
      let sum = 0;
      let n = 0;
      for (const nd of nodes) if (nd.children.length === 0) { sum += nd.err; n++; }
      return sum / Math.max(1, n);
    })();
    let tNow = 0;

    const errPx = (n: MNode, pxPerRad: number): number => {
      const d = Math.max(camPos.distanceTo(n.center) - n.radius, 0.35);
      return (n.err * pxPerRad) / d;
    };

    const select = (on: boolean, target: number) => {
      const cam = ctx.camera;
      cam.updateMatrixWorld();
      camPos.copy(cam.position);
      pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      frustum.setFromProjectionMatrix(pv);
      ctx.renderer.getSize(sizeV);
      const pxPerRad = sizeV.y / (2 * Math.tan((cam.fov * Math.PI) / 360));
      active.length = 0;
      culled.length = 0;
      let maxErr = 0;
      if (on) {
        const stack: number[] = [...roots];
        while (stack.length) {
          const n = nodes[stack.pop() as number];
          sph.center.copy(n.center);
          sph.radius = n.radius;
          if (!frustum.intersectsSphere(sph)) {
            culled.push(n);
            continue;
          }
          if (n.cullable) {
            toNode.copy(n.center).sub(camPos);
            const dist = toNode.length();
            if (dist > n.radius && n.axis.dot(toNode.divideScalar(dist)) > n.sinCone + n.radius / dist) {
              culled.push(n);
              continue;
            }
          }
          const px = errPx(n, pxPerRad);
          if (n.children.length === 0 || px <= target) {
            active.push(n);
            maxErr = Math.max(maxErr, px);
          } else {
            for (const c of n.children) stack.push(c);
          }
        }
      } else {
        // monolithic: one LOD level for the whole mesh from the centre distance — everything is submitted
        const d0 = Math.max(camPos.distanceTo(modelCenter) - 1.0, 0.5);
        const pxFinest = (eRef * pxPerRad) / d0;
        const lod = Math.max(0, Math.min(4, Math.floor(Math.log2(target / Math.max(pxFinest, 1e-4)))));
        surfaces.forEach((s, si) => {
          const depth = Math.max(0, s.depth - lod);
          for (const id of levelNodes[si][depth]) {
            active.push(nodes[id]);
            maxErr = Math.max(maxErr, errPx(nodes[id], pxPerRad));
          }
        });
      }
      let h = active.length;
      for (const n of active) h = (Math.imul(h, 31) + n.id) | 0;
      if (h !== sig) {
        sig = h;
        let w = 0;
        for (const n of active) {
          idxArr.set(nodeIdx.subarray(n.idxOff, n.idxOff + MESHLET_IDX), w);
          w += MESHLET_IDX;
        }
        idxAttr.needsUpdate = true;
        geo.setDrawRange(0, w);
      }
      let hw = culled.length + 7;
      for (const n of culled) hw = (Math.imul(hw, 31) + n.id) | 0;
      if (hw !== sigWire) {
        sigWire = hw;
        let w = 0;
        for (const n of culled) {
          wireArr.set(nodeIdx.subarray(n.idxOff, n.idxOff + MESHLET_IDX_MAIN), w);
          w += MESHLET_IDX_MAIN;
        }
        wireAttr.needsUpdate = true;
        wireGeo.setDrawRange(0, w);
      }
      stats = {
        active: active.length,
        culled: culled.length,
        tris: active.length * MESHLET_NU * MESHLET_NV * 2,
        maxErrPx: maxErr,
        submitted: active.length,
      };
    };

    return {
      overlayScene: lg.overlayScene,
      layoutOverlay: lg.layoutOverlay,
      placeCamera: () => {
        const { params: p } = ctx.getState();
        const r = (p.dist ?? 9.5) * (1 + 0.14 * Math.sin(tNow * 0.45));
        const { theta, phi, targetY } = ctx.orbit;
        ctx.camera.position.set(
          Math.sin(phi) * Math.cos(theta) * r,
          Math.cos(phi) * r + targetY,
          Math.sin(phi) * Math.sin(theta) * r - 0.4
        );
        ctx.camera.lookAt(0, targetY, -0.5);
      },
      update: (t) => {
        tNow = t;
        const { enabled: on, params: p, xray } = ctx.getState();
        const target = p.pixelError ?? 1.5;
        (mat.uniforms.uXray as THREE.IUniform).value = xray ? 1 : 0;
        select(on, target);
        wire.visible = xray && on;
        lg.panel.mesh.visible = xray;
        const total = active.length + culled.length;
        const culledPct = on && total > 0 ? (100 * culled.length) / total : 0;
        const tris = stats.tris >= 1000 ? `${(stats.tris / 1000).toFixed(1)}K` : `${stats.tris}`;
        return on
          ? `Active Meshlets ${stats.active} (${tris} tris) of ${finestClusters} · Culled Clusters ${culledPct.toFixed(0)}% · Screen Error ${stats.maxErrPx.toFixed(2)} px`
          : `Monolithic LOD · Submitted ${stats.submitted} meshlets (${tris} tris) · Culled 0% · Screen Error ${stats.maxErrPx.toFixed(2)} px`;
      },
      dispose: () => {
        active.length = 0;
        culled.length = 0;
        T.disposeAll();
      },
    };
  },
});
