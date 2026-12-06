import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { registerDiorama3DScene } from './registry';
import type { Diorama3DSceneContext } from './registry';

/**
 * Wave 18C — World 03 final Geometry batch (completes the Geometry category):
 *   mesh-shaders · alpha-to-coverage · order-independent-transparency · hair-and-fur-strands · skinning-blend-shapes
 * Every scene is self-contained: own geometry, custom GLSL, real render targets / instancing, overlay panels and full GPU disposal.
 */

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

const FSQ_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const OVERLAY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Tone-map + sRGB encode a final on-screen colour (render-target passes skip both automatically). */
const FRAG_FINISH = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

function createPass(renderer: THREE.WebGLRenderer) {
  const passScene = new THREE.Scene();
  const passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geo = new THREE.PlaneGeometry(2, 2);
  const quad = new THREE.Mesh(geo);
  quad.frustumCulled = false;
  passScene.add(quad);
  return {
    run(material: THREE.Material, target: THREE.WebGLRenderTarget | null, clear = true) {
      quad.material = material;
      renderer.setRenderTarget(target);
      if (clear) renderer.clear();
      renderer.render(passScene, passCam);
      renderer.setRenderTarget(null);
    },
    dispose() {
      geo.dispose();
    },
  };
}

function makeRT(w: number, h: number, opts: { depth?: boolean; nearest?: boolean; type?: THREE.TextureDataType } = {}) {
  const f = opts.nearest ? THREE.NearestFilter : THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)), {
    type: opts.type ?? THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: f,
    magFilter: f,
    depthBuffer: !!opts.depth,
    generateMipmaps: false,
  });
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

function panelBackground(g: CanvasRenderingContext2D, w: number, h: number, stroke = 'rgba(168,85,247,0.85)') {
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(7,7,11,0.86)';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = stroke;
  g.lineWidth = 2;
  g.strokeRect(1, 1, w - 2, h - 2);
}

/** Top-left X-Ray legend (title + coloured rows). */
function makeLegendOverlay(T: Tracker, title: string, rows: Array<[string, string]>, stroke = 'rgba(168,85,247,0.85)') {
  const overlayScene = new THREE.Scene();
  const pxW = 520;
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

/** 2-D value noise in [0,1]. */
function vn2(x: number, y: number, s: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = ihash(xi, yi, s);
  const b = ihash(xi + 1, yi, s);
  const c = ihash(xi, yi + 1, s);
  const d = ihash(xi + 1, yi + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Small deterministic PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** GLSL value-noise library shared by several fragment shaders. */
const GLSL_NOISE = /* glsl */ `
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
`;

function disposeRT(rt: THREE.WebGLRenderTarget | null | undefined) {
  if (!rt) return;
  rt.dispose();
}

// ═════════════════════════════════ 1 · MESH SHADERS ═════════════════════════════════

const MS_NU = 8; // quads per meshlet along u  → 8×4×2 = 64 triangles at amplification level 1
const MS_NV = 4;
const MS_SKIRT_DEPTH = 0.075;

interface MsSurface {
  fn: (u: number, v: number, out: THREE.Vector3) => void;
  /** Undisplaced base surface + displacement bound: the task shader culls on these (like virtualized geometry). */
  base: (u: number, v: number, out: THREE.Vector3) => void;
  disp: number;
  /** Hint pointing to the outward side of the surface (used to orient normals). */
  hint: (u: number, v: number, p: THREE.Vector3, out: THREE.Vector3) => void;
  pu: number; // patches along u
  pv: number; // patches along v
  tint: [number, number, number, number]; // rgb + kind (0 knot / 1 terrain)
}

interface MsMeshlet {
  id: number;
  surf: number;
  center: THREE.Vector3;
  radius: number;
  axis: THREE.Vector3;
  sinCone: number;
  cullable: boolean;
}

const KNOT_CENTER = new THREE.Vector3(0, 8.3, 0);
const KNOT_R = 1.5;
const KNOT_TUBE = 0.42;

function knotCurve(u: number, out: THREE.Vector3) {
  const p = 2;
  const q = 3;
  const cu = Math.cos(u);
  const su = Math.sin(u);
  const qp = (q / p) * u;
  const cs = Math.cos(qp);
  out.set(KNOT_R * (2 + cs) * 0.5 * cu, KNOT_R * (2 + cs) * su * 0.5, KNOT_R * Math.sin(qp) * 0.5);
}

const _kP = new THREE.Vector3();
const _kP1 = new THREE.Vector3();
const _kT = new THREE.Vector3();
const _kN = new THREE.Vector3();
const _kB = new THREE.Vector3();

function knotCore(u01: number, v01: number, out: THREE.Vector3, ridged: boolean) {
  const u = u01 * Math.PI * 2 * 2;
  const vv = v01 * Math.PI * 2;
  knotCurve(u, _kP);
  knotCurve(u + 0.01, _kP1);
  _kT.copy(_kP1).sub(_kP);
  _kN.copy(_kP1).add(_kP);
  _kB.crossVectors(_kT, _kN);
  _kN.crossVectors(_kB, _kT);
  _kB.normalize();
  _kN.normalize();
  // ribbed, sculpted tube: spiral ridges that only fine tessellation can resolve
  const ridge = ridged ? 1 + 0.17 * Math.sin(20 * u + 2 * vv) + 0.05 * Math.sin(5 * vv + 3 * u) : 1;
  const r = KNOT_TUBE * ridge;
  const cx = -r * Math.cos(vv);
  const cy = r * Math.sin(vv);
  out.set(
    _kP.x + cx * _kN.x + cy * _kB.x + KNOT_CENTER.x,
    _kP.y + cx * _kN.y + cy * _kB.y + KNOT_CENTER.y,
    _kP.z + cx * _kN.z + cy * _kB.z + KNOT_CENTER.z
  );
}
const knotSurface = (u: number, v: number, o: THREE.Vector3) => knotCore(u, v, o, true);
const knotBase = (u: number, v: number, o: THREE.Vector3) => knotCore(u, v, o, false);

const TERR_HALF = 7.5;

function terrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  // steep rocky dome: the far side faces away from the camera, so whole meshlets can be cone-culled
  const k = Math.max(0, 1 - Math.pow(r / 6.6, 2));
  const dome = 5.0 * Math.sqrt(k);
  const rid = 1 - Math.abs(2 * vn2(x * 0.45 + 3.1, z * 0.45 - 1.7, 5) - 1);
  const rid2 = 1 - Math.abs(2 * vn2(x * 1.1 + 1.3, z * 1.1 + 4.2, 9) - 1);
  const shape = Math.min(1, k * 3);
  const rock = (0.5 * rid * rid + 0.22 * rid2 * rid2) * shape;
  const bump = (0.3 * vn2(x * 0.95, z * 0.95, 11) + 0.14 * vn2(x * 2.5 + 7, z * 2.5, 17) + 0.07 * vn2(x * 6.1, z * 6.1 + 3, 23)) * (0.3 + 0.7 * shape);
  return dome + rock + bump;
}

function terrainBaseHeight(x: number, z: number): number {
  const k = Math.max(0, 1 - Math.pow(Math.hypot(x, z) / 6.6, 2));
  return 5.0 * Math.sqrt(k);
}

function terrainBase(u: number, v: number, out: THREE.Vector3) {
  const x = -TERR_HALF + 2 * TERR_HALF * u;
  const z = -TERR_HALF + 2 * TERR_HALF * v;
  out.set(x, terrainBaseHeight(x, z), z);
}

function terrainSurface(u: number, v: number, out: THREE.Vector3) {
  const x = -TERR_HALF + 2 * TERR_HALF * u;
  const z = -TERR_HALF + 2 * TERR_HALF * v;
  out.set(x, terrainHeight(x, z), z);
}

const MS_SURFACES: MsSurface[] = [
  {
    fn: knotSurface,
    base: knotBase,
    disp: 0.1,
    hint: (u, _v, p, out) => {
      knotCurve(u * Math.PI * 4, _kP1);
      out.copy(p).sub(KNOT_CENTER).sub(_kP1);
    },
    pu: 16,
    pv: 4,
    tint: [0.95, 0.66, 0.24, 0],
  },
  {
    fn: terrainSurface,
    base: terrainBase,
    disp: 0.55,
    hint: (_u, _v, _p, out) => {
      out.set(0, 1, 0);
    },
    pu: 12,
    pv: 12,
    tint: [0.42, 0.37, 0.34, 1],
  },
];

function msPerimeter(nu: number, nv: number): Array<[number, number]> {
  const per: Array<[number, number]> = [];
  for (let a = 0; a < nu; a++) per.push([a, 0]);
  for (let b = 0; b < nv; b++) per.push([nu, b]);
  for (let a = nu; a >= 1; a--) per.push([a, nv]);
  for (let b = nv; b >= 1; b--) per.push([0, b]);
  return per;
}

interface MsLevel {
  nu: number;
  nv: number;
  vpm: number; // vertices per meshlet
  ipm: number; // triangle indices per meshlet (grid + skirt)
  imain: number; // grid-only indices per meshlet
  wpm: number; // wire indices per meshlet
  geo: THREE.BufferGeometry;
  idxArr: Uint32Array;
  idxAttr: THREE.BufferAttribute;
  template: Uint32Array; // relative triangle indices
  wireTemplate: Uint32Array; // relative wire indices
}

function buildMsLevel(L: number, total: number, infos: MsMeshlet[] | null): MsLevel {
  const nu = MS_NU * L;
  const nv = MS_NV * L;
  const grid = (nu + 1) * (nv + 1);
  const per = msPerimeter(nu, nv);
  const vpm = grid + per.length;
  const imain = nu * nv * 6;
  const ipm = imain + per.length * 6;
  const positions = new Float32Array(total * vpm * 3);
  const normals = new Float32Array(total * vpm * 3);
  const pastel = new Float32Array(total * vpm * 3);
  const tint = new Float32Array(total * vpm * 4);

  // relative triangle template (grid + skirt)
  const template = new Uint32Array(ipm);
  let w = 0;
  for (let b = 0; b < nv; b++) {
    for (let a = 0; a < nu; a++) {
      const i0 = b * (nu + 1) + a;
      const i1 = i0 + 1;
      const i2 = i0 + nu + 1;
      const i3 = i2 + 1;
      template[w++] = i0;
      template[w++] = i2;
      template[w++] = i1;
      template[w++] = i1;
      template[w++] = i2;
      template[w++] = i3;
    }
  }
  for (let k = 0; k < per.length; k++) {
    const k1 = (k + 1) % per.length;
    const m0 = per[k][1] * (nu + 1) + per[k][0];
    const m1 = per[k1][1] * (nu + 1) + per[k1][0];
    template[w++] = m0;
    template[w++] = grid + k;
    template[w++] = m1;
    template[w++] = m1;
    template[w++] = grid + k;
    template[w++] = grid + k1;
  }
  // relative wire template: grid rows, columns and the quad diagonals
  const wl: number[] = [];
  for (let b = 0; b <= nv; b++) for (let a = 0; a < nu; a++) wl.push(b * (nu + 1) + a, b * (nu + 1) + a + 1);
  for (let a = 0; a <= nu; a++) for (let b = 0; b < nv; b++) wl.push(b * (nu + 1) + a, (b + 1) * (nu + 1) + a);
  for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) wl.push(b * (nu + 1) + a + 1, (b + 1) * (nu + 1) + a);
  const wireTemplate = Uint32Array.from(wl);

  const P = new THREE.Vector3();
  const Pu0 = new THREE.Vector3();
  const Pu1 = new THREE.Vector3();
  const Pv0 = new THREE.Vector3();
  const Pv1 = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const hint = new THREE.Vector3();
  const col = new THREE.Color();
  const gridN: THREE.Vector3[] = [];
  const gridP: THREE.Vector3[] = [];
  let id = 0;
  MS_SURFACES.forEach((s, si) => {
    for (let pvI = 0; pvI < s.pv; pvI++) {
      for (let puI = 0; puI < s.pu; puI++) {
        const u0 = puI / s.pu;
        const v0 = pvI / s.pv;
        const su = 1 / s.pu;
        const sv = 1 / s.pv;
        const du = su / nu;
        const dv = sv / nv;
        const vBase = id * vpm;
        col.setHSL((id * 0.61803398875) % 1, 0.7, 0.6);
        gridN.length = 0;
        gridP.length = 0;
        const mn = new THREE.Vector3(Infinity, Infinity, Infinity);
        const mx = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
        for (let b = 0; b <= nv; b++) {
          for (let a = 0; a <= nu; a++) {
            const u = u0 + du * a;
            const v = v0 + dv * b;
            s.fn(u, v, P);
            s.fn(u + du, v, Pu1);
            s.fn(u - du, v, Pu0);
            s.fn(u, v + dv, Pv1);
            s.fn(u, v - dv, Pv0);
            Pu1.sub(Pu0);
            Pv1.sub(Pv0);
            nrm.crossVectors(Pu1, Pv1);
            if (nrm.lengthSq() < 1e-14) nrm.set(0, 1, 0);
            nrm.normalize();
            s.hint(u, v, P, hint);
            if (nrm.dot(hint) < 0) nrm.negate();
            const vi = (vBase + b * (nu + 1) + a) * 3;
            positions[vi] = P.x;
            positions[vi + 1] = P.y;
            positions[vi + 2] = P.z;
            normals[vi] = nrm.x;
            normals[vi + 1] = nrm.y;
            normals[vi + 2] = nrm.z;
            gridN.push(nrm.clone());
            gridP.push(P.clone());
            mn.min(P);
            mx.max(P);
          }
        }
        per.forEach(([a, b], k) => {
          const g = b * (nu + 1) + a;
          const vi = (vBase + grid + k) * 3;
          positions[vi] = gridP[g].x - gridN[g].x * MS_SKIRT_DEPTH;
          positions[vi + 1] = gridP[g].y - gridN[g].y * MS_SKIRT_DEPTH;
          positions[vi + 2] = gridP[g].z - gridN[g].z * MS_SKIRT_DEPTH;
          normals[vi] = gridN[g].x;
          normals[vi + 1] = gridN[g].y;
          normals[vi + 2] = gridN[g].z;
        });
        for (let k = 0; k < vpm; k++) {
          const vi = (vBase + k) * 3;
          pastel[vi] = col.r;
          pastel[vi + 1] = col.g;
          pastel[vi + 2] = col.b;
          const ti = (vBase + k) * 4;
          tint[ti] = s.tint[0];
          tint[ti + 1] = s.tint[1];
          tint[ti + 2] = s.tint[2];
          tint[ti + 3] = s.tint[3];
        }
        if (infos) {
          // cone + sphere from the undisplaced base surface, padded by the displacement bound
          const bn: THREE.Vector3[] = [];
          const bmn = new THREE.Vector3(Infinity, Infinity, Infinity);
          const bmx = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
          const bpts: THREE.Vector3[] = [];
          for (let b = 0; b <= nv; b++) {
            for (let a = 0; a <= nu; a++) {
              const u = u0 + du * a;
              const v = v0 + dv * b;
              s.base(u, v, P);
              s.base(u + du, v, Pu1);
              s.base(u - du, v, Pu0);
              s.base(u, v + dv, Pv1);
              s.base(u, v - dv, Pv0);
              Pu1.sub(Pu0);
              Pv1.sub(Pv0);
              nrm.crossVectors(Pu1, Pv1);
              if (nrm.lengthSq() < 1e-14) nrm.set(0, 1, 0);
              nrm.normalize();
              s.hint(u, v, P, hint);
              if (nrm.dot(hint) < 0) nrm.negate();
              bn.push(nrm.clone());
              bpts.push(P.clone());
              bmn.min(P);
              bmx.max(P);
            }
          }
          const cen = bmn.clone().add(bmx).multiplyScalar(0.5);
          let radius = 0;
          for (const gp of bpts) radius = Math.max(radius, gp.distanceTo(cen));
          const axis = new THREE.Vector3();
          for (const gn of bn) axis.add(gn);
          axis.normalize();
          let minDot = 1;
          for (const gn of bn) minDot = Math.min(minDot, gn.dot(axis));
          const cosC = minDot - 0.12; // + ~7° for displaced detail
          infos.push({
            id,
            surf: si,
            center: cen,
            radius: radius + s.disp + MS_SKIRT_DEPTH,
            axis,
            sinCone: cosC > 0 ? Math.sqrt(1 - cosC * cosC) : 1,
            cullable: cosC > 0.08,
          });
        }
        id++;
      }
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('pastel', new THREE.BufferAttribute(pastel, 3));
  geo.setAttribute('tint', new THREE.BufferAttribute(tint, 4));
  const idxArr = new Uint32Array(total * ipm);
  const idxAttr = new THREE.BufferAttribute(idxArr, 1);
  idxAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setIndex(idxAttr);
  geo.setDrawRange(0, 0);
  return { nu, nv, vpm, ipm, imain, wpm: wireTemplate.length, geo, idxArr, idxAttr, template, wireTemplate };
}

const MS_VERT = /* glsl */ `
  attribute vec3 pastel;
  attribute vec4 tint;
  varying vec3 vN;
  varying vec3 vW;
  varying vec3 vPastel;
  varying vec4 vTint;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vPastel = pastel;
    vTint = tint;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const MS_FRAG = /* glsl */ `
  uniform float uXray;
  uniform vec3 uLightDir;
  varying vec3 vN;
  varying vec3 vW;
  varying vec3 vPastel;
  varying vec4 vTint;
  ${GLSL_NOISE}
  void main() {
    vec3 V = normalize(cameraPosition - vW);
    vec3 N = normalize(vN);
    if (dot(N, V) < 0.0) N = -N;
    vec3 L = normalize(uLightDir);
    float ndl = max(dot(N, L), 0.0);
    vec3 hemi = mix(vec3(0.10, 0.11, 0.16), vec3(0.42, 0.46, 0.60), N.y * 0.5 + 0.5);
    vec3 albedo;
    float spec = 0.0;
    if (uXray > 0.5) {
      albedo = vPastel;
    } else if (vTint.a < 0.5) {
      float band = 0.5 + 0.5 * sin(vW.x * 9.0 + vW.y * 7.0 + vW.z * 5.0);
      albedo = pow(vTint.rgb, vec3(2.2)) * (0.85 + 0.3 * band);
      vec3 H = normalize(L + V);
      spec = pow(max(dot(N, H), 0.0), 60.0) * 0.9;
    } else {
      float hgt = smoothstep(0.0, 5.5, vW.y);
      float n = k_noise(vW * 2.2) * 0.6 + k_noise(vW * 7.0) * 0.4;
      float strata = 0.5 + 0.5 * sin(vW.y * 11.0 + k_noise(vW * 1.3) * 5.0);
      vec3 rock = mix(vec3(0.07, 0.055, 0.05), vec3(0.30, 0.23, 0.18), n) * (0.75 + 0.5 * strata);
      vec3 moss = vec3(0.07, 0.13, 0.05) * (0.7 + 0.6 * n);
      float slope = smoothstep(0.55, 0.92, N.y);
      albedo = mix(rock, moss, slope * (1.0 - hgt * 0.9) * 0.8);
      albedo = mix(albedo, vec3(0.34, 0.35, 0.38), smoothstep(5.0, 6.0, vW.y) * slope * 0.5);
    }
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec3 col = albedo * (hemi + vec3(1.0, 0.93, 0.80) * 1.6 * ndl) + vec3(1.0, 0.95, 0.85) * spec * ndl + vec3(0.45, 0.55, 1.0) * rim * 0.25;
    if (uXray > 0.5) col = vPastel * (0.35 + 0.65 * ndl) + rim * 0.08;
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

registerDiorama3DScene('mesh-shaders', {
  meta: {
    code: 'SCENE · MESH SHADERS',
    title: 'MESHLET KNOT & ROCK ISLAND · TASK + MESH PIPELINE',
    hint: 'OFF: classic vertex pipeline submits every triangle · ON: amplification shader culls cones & frustum, mesh shader re-emits silhouette meshlets denser · X-Ray: pastel meshlets, red culled wire, cone arrows',
    accent: ACCENT_GEO,
  },
  orbit: { radius: 15.5, targetY: 5.0, theta: 0.7, phi: 1.3 },
  setup(ctx) {
    const T = createTracker();
    ctx.scene.background = new THREE.Color(0x12141c);
    ctx.floorGrid.visible = false;

    // ── build all three tessellation levels for 128 meshlets + CPU culling data ──
    let total = 0;
    for (const s of MS_SURFACES) total += s.pu * s.pv;
    const infos: MsMeshlet[] = [];
    const levels: MsLevel[] = [buildMsLevel(1, total, infos), buildMsLevel(2, total, null), buildMsLevel(3, total, null)];
    for (const l of levels) T.add(l.geo);
    const tris1 = MS_NU * MS_NV * 2; // 64
    const baselineTris = total * tris1;

    const mat = T.add(
      new THREE.ShaderMaterial({
        uniforms: { uXray: { value: 0 }, uLightDir: { value: new THREE.Vector3(0.55, 0.8, 0.4).normalize() } },
        vertexShader: MS_VERT,
        fragmentShader: MS_FRAG,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      })
    );
    const meshes = levels.map((l) => {
      const m = new THREE.Mesh(l.geo, mat);
      m.frustumCulled = false;
      ctx.scene.add(m);
      return m;
    });

    // X-Ray: survivor wire per level, culled wire (level-1 geometry) and normal-cone arrows
    const survWireMat = T.add(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false }));
    const survWires = levels.map((l) => {
      const g = T.add(new THREE.BufferGeometry());
      g.setAttribute('position', l.geo.getAttribute('position'));
      const arr = new Uint32Array(total * l.wpm);
      const attr = new THREE.BufferAttribute(arr, 1);
      attr.setUsage(THREE.DynamicDrawUsage);
      g.setIndex(attr);
      g.setDrawRange(0, 0);
      const ls = new THREE.LineSegments(g, survWireMat);
      ls.frustumCulled = false;
      ls.visible = false;
      ctx.scene.add(ls);
      return { g, arr, attr, ls };
    });
    const cullWireMat = T.add(new THREE.LineBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.55, depthWrite: false, depthTest: false }));
    const cullWire = (() => {
      const l = levels[0];
      const g = T.add(new THREE.BufferGeometry());
      g.setAttribute('position', l.geo.getAttribute('position'));
      const arr = new Uint32Array(total * l.wpm);
      const attr = new THREE.BufferAttribute(arr, 1);
      attr.setUsage(THREE.DynamicDrawUsage);
      g.setIndex(attr);
      g.setDrawRange(0, 0);
      const ls = new THREE.LineSegments(g, cullWireMat);
      ls.frustumCulled = false;
      ls.visible = false;
      ctx.scene.add(ls);
      return { g, arr, attr, ls };
    })();

    const arrowPos = new Float32Array(total * 2 * 3);
    const arrowCol = new Float32Array(total * 2 * 3);
    infos.forEach((m, i) => {
      const len = 0.3 + m.radius * 0.45;
      arrowPos.set([m.center.x, m.center.y, m.center.z], i * 6);
      arrowPos.set([m.center.x + m.axis.x * len, m.center.y + m.axis.y * len, m.center.z + m.axis.z * len], i * 6 + 3);
    });
    const arrowGeo = T.add(new THREE.BufferGeometry());
    arrowGeo.setAttribute('position', new THREE.BufferAttribute(arrowPos, 3));
    const arrowColAttr = new THREE.BufferAttribute(arrowCol, 3);
    arrowColAttr.setUsage(THREE.DynamicDrawUsage);
    arrowGeo.setAttribute('color', arrowColAttr);
    const arrowMat = T.add(new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.9 }));
    const arrows = new THREE.LineSegments(arrowGeo, arrowMat);
    arrows.frustumCulled = false;
    arrows.renderOrder = 5;
    arrows.visible = false;
    ctx.scene.add(arrows);

    const lg = makeLegendOverlay(T, 'TASK + MESH SHADER VIEW', [
      ['#f4b6d8', 'Pastel patch = surviving 64-tri meshlet'],
      ['#ff4d6d', 'Red wire = culled (cone or frustum)'],
      ['#4ade80', 'Arrow = normal-cone axis (green kept)'],
      ['#ffffff', 'White mesh lines = amplified triangles'],
    ]);

    // ── per-frame task-shader emulation ──
    const frustum = new THREE.Frustum();
    const pv = new THREE.Matrix4();
    const sph = new THREE.Sphere();
    const camPos = new THREE.Vector3();
    const toC = new THREE.Vector3();
    const levelOf = new Uint8Array(total); // 0 = culled, otherwise amplification level
    let sig = -12345;
    let stats = { surv: total, tris: baselineTris, culledPct: 0 };
    const green = new THREE.Color(0x4ade80);
    const red = new THREE.Color(0xff4d6d);

    const select = (on: boolean, coneCull: number, amp: number, xray: boolean) => {
      const cam = ctx.camera;
      cam.updateMatrixWorld();
      camPos.copy(cam.position);
      pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      frustum.setFromProjectionMatrix(pv);
      let h = on ? 7 : 3;
      let surv = 0;
      let tris = 0;
      // 0.6 = exact conservative bound; above it culls tighter than the cone (risking silhouette pops), below it keeps more
      const slack = (0.6 - coneCull) * 1.3;
      for (let i = 0; i < total; i++) {
        const m = infos[i];
        let lvl = 1;
        let kept = true;
        if (on) {
          sph.center.copy(m.center);
          sph.radius = m.radius;
          if (!frustum.intersectsSphere(sph)) {
            kept = false;
          } else if (m.cullable) {
            toC.copy(m.center).sub(camPos);
            const dist = toC.length();
            if (dist > m.radius) {
              const d = m.axis.dot(toC.divideScalar(dist));
              const thr = m.sinCone + m.radius / dist + slack;
              if (d > thr) kept = false;
              else if (Math.abs(d) < 0.55 * (m.sinCone + m.radius / dist) + 0.04) lvl = amp; // silhouette meshlet → amplify
              else if (dist < 8.5 && amp >= 2) lvl = 2;
            }
          }
          if (kept && lvl === 1 && !m.cullable) {
            toC.copy(m.center).sub(camPos);
            if (toC.length() < 8.5 && amp >= 2) lvl = 2;
          }
        }
        levelOf[i] = kept ? lvl : 0;
        if (kept) {
          surv++;
          tris += tris1 * lvl * lvl;
        }
        h = (Math.imul(h, 31) + (kept ? lvl : 0) + i * 5) | 0;
      }
      h = (h + (xray ? 99991 : 0)) | 0;
      if (h !== sig) {
        sig = h;
        const wc = [0, 0, 0];
        const wcull = { n: 0 };
        const ic = [0, 0, 0];
        for (let i = 0; i < total; i++) {
          const lv = levelOf[i];
          if (lv === 0) {
            // culled wire uses level-1 geometry
            if (xray) {
              const l0 = levels[0];
              const base = i * l0.vpm;
              for (let k = 0; k < l0.wpm; k++) cullWire.arr[wcull.n * l0.wpm + k] = base + l0.wireTemplate[k];
              wcull.n++;
            }
            continue;
          }
          const li = lv - 1;
          const L = levels[li];
          const base = i * L.vpm;
          const off = ic[li];
          for (let k = 0; k < L.ipm; k++) L.idxArr[off + k] = base + L.template[k];
          ic[li] += L.ipm;
          if (xray) {
            const sw = survWires[li];
            for (let k = 0; k < L.wpm; k++) sw.arr[wc[li] + k] = base + L.wireTemplate[k];
            wc[li] += L.wpm;
          }
        }
        for (let li = 0; li < 3; li++) {
          levels[li].idxAttr.needsUpdate = true;
          levels[li].geo.setDrawRange(0, ic[li]);
          survWires[li].attr.needsUpdate = true;
          survWires[li].g.setDrawRange(0, wc[li]);
        }
        cullWire.attr.needsUpdate = true;
        cullWire.g.setDrawRange(0, wcull.n * levels[0].wpm);
        if (xray) {
          for (let i = 0; i < total; i++) {
            const c = levelOf[i] > 0 ? green : red;
            arrowCol.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6);
          }
          arrowColAttr.needsUpdate = true;
        }
      }
      stats = { surv, tris, culledPct: Math.round((100 * (total - surv)) / total) };
    };

    return {
      overlayScene: lg.overlayScene,
      layoutOverlay: lg.layoutOverlay,
      update: () => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const coneCull = p.coneCull ?? 0.85;
        const amp = Math.max(1, Math.min(3, Math.round(p.ampDetail ?? 2)));
        mat.uniforms.uXray.value = xray ? 1 : 0;
        select(on, coneCull, amp, xray);
        for (const s of survWires) s.ls.visible = xray;
        cullWire.ls.visible = xray && on;
        arrows.visible = xray && on;
        lg.panel.mesh.visible = xray;
        if (!on) return `CLASSIC VS · ${total}/${total} · 0% CULLED · ${baselineTris.toLocaleString('en-US')} TRIS SUBMITTED`;
        const emitted = stats.tris >= 1000 ? `${(stats.tris / 1000).toFixed(1)}K` : `${stats.tris}`;
        return `MESH SHADERS ON · ${stats.surv}/${total} MESHLETS · −${stats.culledPct}% TRIS · AMP ${amp}× (${emitted} emitted)`;
      },
      dispose: () => {
        for (const m of meshes) ctx.scene.remove(m);
        T.disposeAll();
      },
    };
  },
});

// ═════════════════════════════════ 2 · ALPHA-TO-COVERAGE ═════════════════════════════════

const A2C_LW = 18; // loupe region in render-target pixels
const A2C_LH = 11;

function a2cPattern(n: number): Array<[number, number]> {
  switch (n) {
    case 1:
      return [[0, 0]];
    case 2:
      return [
        [-0.25, -0.25],
        [0.25, 0.25],
      ];
    case 4:
      return [
        [-0.125, -0.375],
        [0.375, -0.125],
        [-0.375, 0.125],
        [0.125, 0.375],
      ];
    case 8:
      return ([
        [1, -3],
        [-1, 3],
        [5, 1],
        [-3, -5],
        [-5, 5],
        [-7, -1],
        [3, 7],
        [7, -7],
      ] as Array<[number, number]>).map(([x, y]) => [x / 16, y / 16] as [number, number]);
    default: {
      const out: Array<[number, number]> = [];
      for (let i = 1; i <= n; i++) {
        const x = ((0.5 + i * 0.7548776662) % 1) - 0.5;
        const y = ((0.5 + i * 0.569840291) % 1) - 0.5;
        out.push([x * 0.9, y * 0.9]);
      }
      return out;
    }
  }
}

/** Chain-link alpha map: R = alpha (wire), G = cross-section shading. */
function bakeFenceTexture(T: Tracker, maxAniso: number): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'butt';
    const pass = (w: number, color: string) => {
      g.lineWidth = w;
      g.strokeStyle = color;
      for (let i = -3; i <= 5; i++) {
        g.beginPath();
        g.moveTo(i * 128, 0);
        g.lineTo(i * 128 + S, S);
        g.stroke();
        g.beginPath();
        g.moveTo(i * 128, S);
        g.lineTo(i * 128 + S, 0);
        g.stroke();
      }
    };
    pass(6, 'rgb(255,70,0)');
    pass(2.2, 'rgb(0,170,0)');
  }
  const tex = T.add(new THREE.CanvasTexture(c));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Pinnate fern frond alpha map: R = alpha, G = vein shading. */
function bakeFernTexture(T: Tracker, maxAniso: number): THREE.CanvasTexture {
  const W = 512;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const cx = W / 2;
    const yBase = H - 14;
    const yTip = 26;
    const pairs = 48;
    // rachis (central stem)
    g.lineCap = 'round';
    g.strokeStyle = 'rgb(255,70,0)';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(cx, yBase);
    g.lineTo(cx, yTip);
    g.stroke();
    g.strokeStyle = 'rgb(0,150,0)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx, yBase);
    g.lineTo(cx, yTip);
    g.stroke();
    for (let i = 0; i < pairs; i++) {
      const t = 0.05 + (0.93 * i) / (pairs - 1);
      const y = yBase + (yTip - yBase) * t;
      const len = 214 * Math.pow(1 - t, 0.6) * (0.35 + 0.65 * Math.min(1, t * 5)) + 12;
      const wid = 2.6 + 4.2 * (1 - t);
      for (const side of [-1, 1]) {
        const ang = (62 - 28 * t) * (Math.PI / 180);
        g.save();
        g.translate(cx, y);
        g.rotate(side * (Math.PI / 2 - ang));
        // after rotation the leaflet points "up-and-out"
        g.beginPath();
        g.ellipse(0, -len / 2, wid, len / 2, 0, 0, Math.PI * 2);
        g.fillStyle = 'rgb(255,40,0)';
        g.fill();
        g.strokeStyle = 'rgb(0,170,0)';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -len * 0.96);
        g.stroke();
        g.restore();
      }
    }
    // terminal leaflet
    g.save();
    g.translate(cx, yTip + 30);
    g.beginPath();
    g.ellipse(0, -15, 5, 36, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgb(255,40,0)';
    g.fill();
    g.restore();
  }
  const tex = T.add(new THREE.CanvasTexture(c));
  tex.anisotropy = maxAniso;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const A2C_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vW;
  varying vec3 vN;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const A2C_FOLIAGE_FRAG = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec2 uTexSize;
  uniform vec2 uRepeat;
  uniform float uKind;     // 0 = fence wire, 1 = fern leaf
  uniform float uMode;     // 0 = hard alpha test, 1 = alpha-to-coverage
  uniform float uSharp;
  uniform float uIndex;
  uniform float uSamples;
  uniform vec3 uSunDir;
  varying vec2 vUv;
  varying vec3 vW;
  varying vec3 vN;
  void main() {
    vec2 uv = vUv * uRepeat;
    vec4 t = texture2D(uTex, uv);
    float a = t.r;
    if (uMode > 0.5) {
      // mip-compensated alpha (keeps minified thin features alive), then sharpened
      vec2 dx = dFdx(uv * uTexSize);
      vec2 dy = dFdy(uv * uTexSize);
      float mip = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
      a = a * (1.0 + mip * 0.25);
      a = clamp((a - 0.5) * uSharp + 0.5, 0.0, 1.0);
      // alpha -> coverage mask: this pass is MSAA sample 'uIndex'; the per-pixel dither picks a different subset in neighbours
      float d = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float thr = (uIndex + d) / uSamples;
      if (a <= thr) discard;
    } else {
      if (a < 0.5) discard;
    }
    vec3 V = normalize(cameraPosition - vW);
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    vec3 L = normalize(uSunDir);
    float ndl = dot(N, L) * 0.5 + 0.5;
    float trans = pow(max(-dot(L, V), 0.0), 2.0);
    vec3 col;
    if (uKind < 0.5) {
      float sh = t.g * t.g;
      vec3 metal = mix(vec3(0.045, 0.05, 0.058), vec3(0.70, 0.72, 0.74), sh);
      col = metal * (0.35 + 0.65 * ndl) + vec3(1.0, 0.62, 0.25) * sh * trans * 1.1;
    } else {
      float g = t.g;
      vec3 base = mix(vec3(0.015, 0.09, 0.025), vec3(0.34, 0.58, 0.07), pow(vUv.y, 0.8));
      base *= 0.8 + 0.5 * g;
      col = base * (0.3 + 0.4 * ndl) + base * vec3(1.5, 1.15, 0.35) * trans * (0.7 + 0.7 * g) * 1.7;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

const A2C_BACKDROP_FRAG = /* glsl */ `
  uniform float uGround;
  varying vec2 vUv;
  varying vec3 vW;
  varying vec3 vN;
  ${GLSL_NOISE}
  void main() {
    vec3 col;
    if (uGround > 0.5) {
      float n = k_noise(vW * 1.3) * 0.6 + k_noise(vW * 5.0) * 0.4;
      float fade = smoothstep(2.0, 16.0, length(vW.xz - vec2(0.0, 0.0)));
      col = mix(vec3(0.22, 0.13, 0.06), vec3(0.50, 0.26, 0.08), n) * mix(0.9, 0.45, fade);
      col += vec3(0.9, 0.45, 0.12) * pow(max(0.0, 1.0 - abs(vW.z + 5.0) * 0.12), 3.0) * 0.12;
    } else {
      vec2 p = vUv;
      vec2 sunP = vec2(0.58, 0.36);
      float sd = length((p - sunP) * vec2(1.7, 1.0));
      vec3 sky = mix(vec3(1.35, 0.60, 0.16), vec3(0.34, 0.30, 0.62), smoothstep(0.12, 0.95, p.y));
      sky += vec3(1.4, 1.05, 0.55) * exp(-sd * sd * 260.0) * 1.1;
      sky += vec3(1.0, 0.5, 0.18) * exp(-sd * 3.8) * 0.45;
      float cl = k_noise(vec3(p.x * 6.0, p.y * 22.0, 1.3));
      sky += vec3(0.5, 0.2, 0.05) * smoothstep(0.55, 0.9, cl) * 0.35 * (1.0 - smoothstep(0.1, 0.6, p.y));
      float tl = 0.25 + 0.05 * sin(p.x * 31.0) + 0.035 * sin(p.x * 83.0 + 1.0) + 0.02 * sin(p.x * 211.0);
      float tree = 1.0 - smoothstep(tl - 0.004, tl + 0.004, p.y);
      col = mix(sky, vec3(0.045, 0.03, 0.035), tree);
    }
    gl_FragColor = vec4(col, 0.0);
  }
`;

const A2C_ACCUM_FRAG = /* glsl */ `
  uniform sampler2D tSample;
  uniform float uWeight;
  varying vec2 vUv;
  void main() {
    vec4 s = texture2D(tSample, vUv);
    gl_FragColor = vec4(s.rgb * uWeight, s.a * uWeight);
  }
`;

const A2C_MASK_FRAG = /* glsl */ `
  uniform sampler2D tSample;
  uniform vec2 uOrigin;
  uniform vec2 uCells;
  uniform vec2 uRT;
  uniform float uBit;
  varying vec2 vUv;
  void main() {
    vec2 cell = floor(vUv * uCells);
    float cov = texture2D(tSample, (uOrigin + cell + 0.5) / uRT).a;
    gl_FragColor = vec4(step(0.5, cov) * uBit, 0.0, 0.0, 1.0);
  }
`;

const A2C_SHOW_FRAG = /* glsl */ `
  uniform sampler2D tAccum;
  varying vec2 vUv;
  void main() {
    gl_FragColor = vec4(texture2D(tAccum, vUv).rgb, 1.0);
    ${FRAG_FINISH}
  }
`;

const A2C_LOUPE_FRAG = /* glsl */ `
  uniform sampler2D tMask;
  uniform sampler2D tAccum;
  uniform vec2 uOrigin;
  uniform vec2 uCells;
  uniform vec2 uRT;
  uniform float uCount;
  uniform vec2 uOff[8];
  varying vec2 vUv;
  void main() {
    vec2 cp = vUv * uCells;
    vec2 cell = floor(cp);
    vec2 f = fract(cp);
    float mask = texture2D(tMask, (cell + 0.5) / uCells).r;
    vec3 pix = texture2D(tAccum, (uOrigin + cell + 0.5) / uRT).rgb;
    pix = pix / (1.0 + pix);
    float full = exp2(uCount) - 1.0;
    bool partial = mask > 0.5 && mask < full - 0.5;
    vec3 col = pix * 0.5 + vec3(0.025);
    if (min(f.x, f.y) < 0.045 || max(f.x, f.y) > 0.955) col *= 0.35;
    if (partial) col += vec3(0.16, 0.12, 0.02);
    vec3 cyan = vec3(0.18, 0.92, 1.0);
    vec3 gold = vec3(1.0, 0.78, 0.18);
    for (int i = 0; i < 8; i++) {
      if (float(i) >= uCount) break;
      vec2 pos = vec2(0.5) + uOff[i] * 0.86;
      float d = length(f - pos);
      float bit = mod(floor(mask / exp2(float(i)) + 0.01), 2.0);
      float rad = uCount > 4.5 ? 0.11 : 0.15;
      if (d < rad) {
        col = bit > 0.5 ? (partial ? gold : cyan) : vec3(0.02, 0.02, 0.03);
      } else if (d < rad + 0.025) {
        col = mix(col, bit > 0.5 ? vec3(1.0) : vec3(0.35), 0.55);
      }
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

registerDiorama3DScene('alpha-to-coverage', {
  meta: {
    code: 'SCENE · ALPHA-TO-COVERAGE',
    title: 'CHAIN-LINK & FERN THICKET AT SUNSET',
    hint: 'OFF: hard alpha test — jagged edges, shattered far wires · ON: alpha → N-sample coverage mask, silky and sort-free · X-Ray: live subpixel coverage-bit loupe',
    accent: ACCENT_GEO,
  },
  orbit: { radius: 8.6, targetY: 1.7, theta: Math.PI / 2, phi: 1.4 },
  setup(ctx) {
    const T = createTracker();
    const { renderer, scene, camera } = ctx;
    scene.background = null;
    ctx.floorGrid.visible = false;
    let tNow = 0;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const fenceTex = bakeFenceTexture(T, maxAniso);
    const fernTex = bakeFernTexture(T, maxAniso);
    const sunDir = new THREE.Vector3(0.28, 0.32, -1).normalize();

    const foliageUniforms = (tex: THREE.Texture, size: [number, number], repeat: [number, number], kind: number): Uniforms => ({
      uTex: { value: tex },
      uTexSize: { value: new THREE.Vector2(size[0], size[1]) },
      uRepeat: { value: new THREE.Vector2(repeat[0], repeat[1]) },
      uKind: { value: kind },
      uMode: { value: 1 },
      uSharp: { value: 1.2 },
      uIndex: { value: 0 },
      uSamples: { value: 4 },
      uSunDir: { value: sunDir },
    });
    const foliageMats: THREE.ShaderMaterial[] = [];
    const makeFoliage = (u: Uniforms) => {
      const m = T.add(new THREE.ShaderMaterial({ uniforms: u, vertexShader: A2C_VERT, fragmentShader: A2C_FOLIAGE_FRAG, side: THREE.DoubleSide }));
      foliageMats.push(m);
      return m;
    };

    // backdrop + ground (never part of the coverage flag)
    const bgMat = T.add(new THREE.ShaderMaterial({ uniforms: { uGround: { value: 0 } }, vertexShader: A2C_VERT, fragmentShader: A2C_BACKDROP_FRAG }));
    const groundMat = T.add(new THREE.ShaderMaterial({ uniforms: { uGround: { value: 1 } }, vertexShader: A2C_VERT, fragmentShader: A2C_BACKDROP_FRAG }));
    const bgGeo = T.add(new THREE.PlaneGeometry(70, 32));
    const bg = new THREE.Mesh(bgGeo, bgMat);
    bg.position.set(0, 9, -16);
    scene.add(bg);
    const groundGeo = T.add(new THREE.PlaneGeometry(60, 60));
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    // two layered chain-link fences (second one rotated → moiré stress test)
    const fenceGeo = T.add(new THREE.PlaneGeometry(15, 7.2));
    const fenceA = new THREE.Mesh(fenceGeo, makeFoliage(foliageUniforms(fenceTex, [256, 256], [15 / 0.44, 7.2 / 0.44], 0)));
    fenceA.position.set(0, 3.5, 3.4);
    scene.add(fenceA);
    const fenceB = new THREE.Mesh(fenceGeo, makeFoliage(foliageUniforms(fenceTex, [256, 256], [15 / 0.36, 7.2 / 0.36], 0)));
    fenceB.position.set(0, 3.6, -2.2);
    fenceB.rotation.z = 0.3;
    fenceB.scale.setScalar(1.5);
    scene.add(fenceB);

    // fence frame (opaque geometry)
    const frameMat = T.add(
      new THREE.ShaderMaterial({
        vertexShader: A2C_VERT,
        fragmentShader: /* glsl */ `
          varying vec2 vUv; varying vec3 vW; varying vec3 vN;
          void main() {
            vec3 N = normalize(vN);
            float l = 0.25 + 0.75 * max(dot(N, normalize(vec3(0.2, 0.6, 0.8))), 0.0);
            gl_FragColor = vec4(vec3(0.11, 0.115, 0.12) * l + vec3(0.9, 0.4, 0.1) * 0.05 * pow(1.0 - abs(N.z), 2.0), 0.0);
          }
        `,
      })
    );
    const postGeo = T.add(new THREE.CylinderGeometry(0.09, 0.09, 7.4, 10));
    for (const x of [-7.2, 0, 7.2]) {
      const post = new THREE.Mesh(postGeo, frameMat);
      post.position.set(x, 3.7, 3.45);
      scene.add(post);
    }
    const railGeo = T.add(new THREE.CylinderGeometry(0.07, 0.07, 14.6, 10));
    for (const y of [0.1, 7.1]) {
      const rail = new THREE.Mesh(railGeo, frameMat);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0, y, 3.45);
      scene.add(rail);
    }

    // fern fronds: bent camera-agnostic card strips, merged into one geometry
    const rand = rng(1812);
    const fernPos: number[] = [];
    const fernNor: number[] = [];
    const fernUv: number[] = [];
    const fernIdx: number[] = [];
    const addFrond = (rx: number, ry: number, rz: number, yaw: number, pitch0: number, droop: number, len: number, wid: number) => {
      const SEG = 9;
      const hx = Math.sin(yaw);
      const hz = Math.cos(yaw);
      const rightX = hz;
      const rightZ = -hx;
      let px = rx;
      let py = ry;
      let pz = rz;
      const base = fernPos.length / 3;
      for (let s = 0; s <= SEG; s++) {
        const t = s / SEG;
        const th = pitch0 + droop * t; // angle from vertical
        const dx = Math.sin(th) * hx;
        const dy = Math.cos(th);
        const dz = Math.sin(th) * hz;
        if (s > 0) {
          px += dx * (len / SEG);
          py += dy * (len / SEG);
          pz += dz * (len / SEG);
        }
        const hw = (wid / 2) * (0.92 + 0.12 * Math.sin(t * Math.PI));
        // normal = tangent × right
        const nx = dy * rightZ - dz * 0;
        const ny = dz * rightX - dx * rightZ;
        const nz = dx * 0 - dy * rightX;
        const nl = Math.hypot(nx, ny, nz) || 1;
        for (const sd of [-1, 1]) {
          fernPos.push(px + rightX * hw * sd, py, pz + rightZ * hw * sd);
          fernNor.push(nx / nl, ny / nl, nz / nl);
          fernUv.push(sd < 0 ? 0 : 1, t);
        }
      }
      for (let s = 0; s < SEG; s++) {
        const a = base + s * 2;
        fernIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    };
    const clumps: Array<[number, number, number, number]> = [
      [-5.6, 0, 0.6, 8],
      [-3.0, 0, 1.9, 7],
      [-0.6, 0, 0.2, 9],
      [1.9, 0, 2.2, 8],
      [4.4, 0, 0.9, 8],
      [6.2, 0, -0.6, 6],
      [-6.9, 0, -0.9, 6],
      [0.9, 0, -1.4, 7],
    ];
    for (const [cx, , cz, n] of clumps) {
      for (let k = 0; k < n; k++) {
        const yaw = (k / n) * Math.PI * 2 + rand() * 0.5;
        const pitch = 0.35 + rand() * 0.75;
        addFrond(cx + (rand() - 0.5) * 0.3, 0.02, cz + (rand() - 0.5) * 0.3, yaw, pitch, 0.5 + rand() * 0.9, 2.1 + rand() * 1.5, 1.45 + rand() * 0.35);
      }
    }
    const fernGeo = T.add(new THREE.BufferGeometry());
    fernGeo.setAttribute('position', new THREE.Float32BufferAttribute(fernPos, 3));
    fernGeo.setAttribute('normal', new THREE.Float32BufferAttribute(fernNor, 3));
    fernGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fernUv, 2));
    fernGeo.setIndex(fernIdx);
    const fernMesh = new THREE.Mesh(fernGeo, makeFoliage(foliageUniforms(fernTex, [512, 1024], [1, 1], 1)));
    fernMesh.frustumCulled = false;
    scene.add(fernMesh);

    // ── render targets & passes ──
    const pass = createPass(renderer);
    let rtW = 2;
    let rtH = 2;
    let sampleRT = makeRT(2, 2, { depth: true });
    let accumRT = makeRT(2, 2);
    const maskRT = makeRT(A2C_LW, A2C_LH, { nearest: true });
    const accumMat = T.add(
      new THREE.ShaderMaterial({
        uniforms: { tSample: { value: null }, uWeight: { value: 1 } },
        vertexShader: FSQ_VERT,
        fragmentShader: A2C_ACCUM_FRAG,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneFactor,
      })
    );
    const maskMat = T.add(
      new THREE.ShaderMaterial({
        uniforms: {
          tSample: { value: null },
          uOrigin: { value: new THREE.Vector2() },
          uCells: { value: new THREE.Vector2(A2C_LW, A2C_LH) },
          uRT: { value: new THREE.Vector2(2, 2) },
          uBit: { value: 1 },
        },
        vertexShader: FSQ_VERT,
        fragmentShader: A2C_MASK_FRAG,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneFactor,
      })
    );
    const showMat = T.add(
      new THREE.ShaderMaterial({
        uniforms: { tAccum: { value: null } },
        vertexShader: FSQ_VERT,
        fragmentShader: A2C_SHOW_FRAG,
        depthTest: false,
        depthWrite: false,
      })
    );

    // ── X-Ray overlay: legend, loupe, reticle ──
    const lg = makeLegendOverlay(T, 'SUBPIXEL COVERAGE LOUPE', [
      ['#2ee6ff', 'Cyan dot = sample covered (interior pixel)'],
      ['#ffc72e', 'Gold dot = sample covered (edge pixel)'],
      ['#2a2a33', 'Dark dot = sample not covered'],
    ]);
    const loupeUniforms: Uniforms = {
      tMask: { value: maskRT.texture },
      tAccum: { value: null },
      uOrigin: { value: new THREE.Vector2() },
      uCells: { value: new THREE.Vector2(A2C_LW, A2C_LH) },
      uRT: { value: new THREE.Vector2(2, 2) },
      uCount: { value: 4 },
      uOff: { value: Array.from({ length: 8 }, () => new THREE.Vector2()) },
    };
    const loupeMat = T.add(new THREE.ShaderMaterial({ uniforms: loupeUniforms, vertexShader: OVERLAY_VERT, fragmentShader: A2C_LOUPE_FRAG, depthTest: false }));
    const LOUPE_W = 1.35;
    const LOUPE_H = (LOUPE_W * A2C_LH) / A2C_LW;
    const loupeGeo = T.add(new THREE.PlaneGeometry(LOUPE_W, LOUPE_H));
    const loupe = new THREE.Mesh(loupeGeo, loupeMat);
    loupe.renderOrder = 11;
    loupe.visible = false;
    lg.overlayScene.add(loupe);
    const loupeFrameGeo = T.add(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.5, -0.5, 0), new THREE.Vector3(0.5, -0.5, 0), new THREE.Vector3(0.5, 0.5, 0), new THREE.Vector3(-0.5, 0.5, 0)]));
    const frameLineMat = T.add(new THREE.LineBasicMaterial({ color: 0x2ee6ff, depthTest: false, toneMapped: false }));
    const loupeFrame = new THREE.LineLoop(loupeFrameGeo, frameLineMat);
    loupeFrame.scale.set(LOUPE_W + 0.012, LOUPE_H + 0.012, 1);
    loupeFrame.renderOrder = 12;
    loupeFrame.visible = false;
    lg.overlayScene.add(loupeFrame);
    const reticle = new THREE.LineLoop(loupeFrameGeo, frameLineMat);
    reticle.renderOrder = 12;
    reticle.visible = false;
    lg.overlayScene.add(reticle);
    let aspectNow = 1.6;
    const layout = (aspect: number) => {
      aspectNow = aspect;
      lg.layoutOverlay(aspect);
      const lx = aspect - LOUPE_W / 2 - 0.05;
      const ly = -1 + LOUPE_H / 2 + 0.05;
      loupe.position.set(lx, ly, 0);
      loupeFrame.position.set(lx, ly, 0);
    };

    let originX = 0;
    let originY = 0;
    let lastN = 0;
    let curPattern = a2cPattern(4);
    const prevClear = new THREE.Color();
    const sizeV = new THREE.Vector2();

    return {
      overlayScene: lg.overlayScene,
      layoutOverlay: layout,
      autoOrbit: false,
      resizePost: (pw, ph) => {
        const scale = Math.min(1, Math.sqrt(2.4e6 / Math.max(1, pw * ph)));
        rtW = Math.max(2, Math.floor(pw * scale));
        rtH = Math.max(2, Math.floor(ph * scale));
        sampleRT.setSize(rtW, rtH);
        accumRT.setSize(rtW, rtH);
        originX = Math.floor(rtW * 0.4);
        originY = Math.floor(rtH * 0.7);
      },
      placeCamera: () => {
        const o = ctx.orbit;
        o.theta = Math.max(Math.PI / 2 - 0.75, Math.min(Math.PI / 2 + 0.75, o.theta));
        o.phi = Math.max(1.28, Math.min(1.5, o.phi));
        const th = o.theta + (o.dragging ? 0 : 0.1 * Math.sin(tNow * 0.35));
        camera.position.set(Math.sin(o.phi) * Math.cos(th) * o.radius, Math.cos(o.phi) * o.radius + o.targetY, Math.sin(o.phi) * Math.sin(th) * o.radius);
        camera.lookAt(0, o.targetY, 0);
      },
      renderFrame: () => {
        const st = ctx.getState();
        const on = st.enabled;
        const n = on ? Math.max(2, Math.min(8, Math.round((st.params.msaa ?? 4) / 2) * 2)) : 1;
        if (n !== lastN) {
          lastN = n;
          curPattern = a2cPattern(n);
          const offs = loupeUniforms.uOff.value as THREE.Vector2[];
          for (let i = 0; i < 8; i++) {
            const p = curPattern[i] ?? [0, 0];
            offs[i].set(p[0], p[1]);
          }
        }
        const sharp = st.params.sharpness ?? 1.2;
        for (const m of foliageMats) {
          m.uniforms.uMode.value = on ? 1 : 0;
          m.uniforms.uSharp.value = sharp;
          m.uniforms.uSamples.value = n;
        }
        renderer.getClearColor(prevClear);
        const prevAlpha = renderer.getClearAlpha();
        renderer.setClearColor(0x000000, 0);
        renderer.setRenderTarget(accumRT);
        renderer.clear();
        renderer.setRenderTarget(maskRT);
        renderer.clear();
        renderer.setRenderTarget(null);
        accumMat.uniforms.uWeight.value = 1 / n;
        maskMat.uniforms.uOrigin.value.set(originX, originY);
        maskMat.uniforms.uRT.value.set(rtW, rtH);
        for (let i = 0; i < n; i++) {
          const [jx, jy] = curPattern[i];
          camera.setViewOffset(rtW, rtH, on ? jx : 0, on ? jy : 0, rtW, rtH);
          for (const m of foliageMats) m.uniforms.uIndex.value = i;
          renderer.setRenderTarget(sampleRT);
          renderer.clear();
          renderer.render(scene, camera);
          renderer.setRenderTarget(null);
          accumMat.uniforms.tSample.value = sampleRT.texture;
          pass.run(accumMat, accumRT, false);
          if (st.xray) {
            maskMat.uniforms.tSample.value = sampleRT.texture;
            maskMat.uniforms.uBit.value = Math.pow(2, i);
            pass.run(maskMat, maskRT, false);
          }
        }
        camera.clearViewOffset();
        renderer.setClearColor(prevClear, prevAlpha);
        showMat.uniforms.tAccum.value = accumRT.texture;
        pass.run(showMat, null, true);

        loupe.visible = st.xray;
        loupeFrame.visible = st.xray;
        reticle.visible = st.xray;
        lg.panel.mesh.visible = st.xray;
        if (st.xray) {
          loupeUniforms.tAccum.value = accumRT.texture;
          (loupeUniforms.uOrigin.value as THREE.Vector2).set(originX, originY);
          (loupeUniforms.uRT.value as THREE.Vector2).set(rtW, rtH);
          loupeUniforms.uCount.value = n;
          renderer.getSize(sizeV);
          const cx = (((originX + A2C_LW / 2) / rtW) * 2 - 1) * aspectNow;
          const cy = ((originY + A2C_LH / 2) / rtH) * 2 - 1;
          reticle.position.set(cx, cy, 0);
          reticle.scale.set(((A2C_LW + 1.2) / rtW) * 2 * aspectNow, ((A2C_LH + 1.2) / rtH) * 2, 1);
        }
      },
      update: (t) => {
        tNow = t;
        const on = ctx.getState().enabled;
        const n = Math.max(2, Math.min(8, Math.round((ctx.getState().params.msaa ?? 4) / 2) * 2));
        return on ? `A2C ON · ${n}× COVERAGE MASK · ORDER-FREE` : 'BINARY CUTOUT · JAGGED ALIASING';
      },
      dispose: () => {
        camera.clearViewOffset();
        pass.dispose();
        disposeRT(sampleRT);
        disposeRT(accumRT);
        disposeRT(maskRT);
        T.disposeAll();
      },
    };
  },
});

// ═════════════════════════════════ 3 · ORDER-INDEPENDENT TRANSPARENCY ═════════════════════════════════

const OIT_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vW;
  varying vec2 vUv;
  varying float vViewZ;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 mv = viewMatrix * wp;
    vViewZ = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

/** MODE 0 = classic alpha blend · 1 = WBOIT accumulation pass · 2 = WBOIT revealage pass */
const OIT_FRAG = /* glsl */ `
  uniform vec3 uTint;
  uniform float uKind;
  uniform float uOpacity;
  uniform float uWPow;
  uniform vec3 uLightDir;
  varying vec3 vN;
  varying vec3 vW;
  varying vec2 vUv;
  varying float vViewZ;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec3 V = normalize(cameraPosition - vW);
    vec3 N = normalize(vN);
    if (dot(N, V) < 0.0) N = -N;
    float ndv = max(dot(N, V), 0.0);
    float fres = pow(1.0 - ndv, 3.0);
    vec2 g;
    if (uKind < 0.5) g = vec2(vUv.x * 28.0, vUv.y * 4.0);
    else if (uKind < 1.5) g = vUv * 3.0;
    else g = vec2(vUv.x * 36.0, vUv.y * 2.0);
    vec2 fr = fract(g);
    vec2 dd = min(fr, 1.0 - fr);
    float edgeD = min(dd.x, dd.y);
    float lead = 1.0 - smoothstep(0.05, 0.09, edgeD);
    float h = hash12(floor(g) + uKind * 17.0);
    vec3 pane = uTint * (0.7 + 0.6 * h);
    vec3 L = normalize(uLightDir);
    float ndl = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 80.0);
    vec3 col = pane * (0.45 + 0.95 * ndl) + vec3(1.0) * spec * 0.9 + pane * fres * 1.1;
    float alpha = uOpacity * (0.82 + 0.45 * fres);
    col = mix(col, vec3(0.025, 0.02, 0.03), lead);
    alpha = mix(alpha, min(0.96, uOpacity + 0.42), lead);
    alpha = clamp(alpha, 0.0, 0.98);
    #if MODE == 0
      gl_FragColor = vec4(col, alpha);
      ${FRAG_FINISH}
    #elif MODE == 1
      float z = vViewZ;
      float w = alpha * clamp(0.3 / (1e-5 + pow(z / 10.0, uWPow)), 1e-2, 3e3);
      gl_FragColor = vec4(col * alpha * w, alpha * w);
    #else
      gl_FragColor = vec4(alpha);
    #endif
  }
`;

const OIT_COMPOSITE_FRAG = /* glsl */ `
  uniform sampler2D tAccum;
  uniform sampler2D tReveal;
  varying vec2 vUv;
  void main() {
    vec4 a = texture2D(tAccum, vUv);
    float cov = texture2D(tReveal, vUv).r;
    if (cov < 1e-4) discard;
    vec3 avg = a.rgb / max(a.a, 1e-5);
    gl_FragColor = vec4(avg, clamp(cov, 0.0, 1.0));
    ${FRAG_FINISH}
  }
`;

const OIT_SPLIT_FRAG = /* glsl */ `
  uniform sampler2D tAccum;
  uniform sampler2D tReveal;
  varying vec2 vUv;
  void main() {
    vec4 a = texture2D(tAccum, vUv);
    float cov = texture2D(tReveal, vUv).r;
    vec3 col;
    if (vUv.x < 0.5) {
      vec3 c = a.rgb * 7.0;
      col = vec3(0.025, 0.025, 0.04) + c / (1.0 + c);
    } else {
      float rev = 1.0 - clamp(cov, 0.0, 1.0);
      col = vec3(rev);
      col = mix(vec3(0.1, 0.12, 0.18), vec3(1.0), rev);
    }
    float line = 1.0 - smoothstep(0.0, 0.0022, abs(vUv.x - 0.5));
    col = mix(col, vec3(1.0, 0.82, 0.25), line);
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

/** Closed twisting ribbon around a Lissajous loop (uv.x along the loop, uv.y across the width). */
function buildRibbonGeometry(radius: number, height: number, halfWidth: number, k: number, lobes: number, phase: number): THREE.BufferGeometry {
  const N = 220;
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const C = (s: number, o: THREE.Vector3) => o.set(radius * Math.cos(s), height * Math.sin(lobes * s + phase), radius * Math.sin(s));
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const w = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    const s = (i / N) * Math.PI * 2;
    C(s, a);
    C(s + 0.01, b);
    tan.copy(b).sub(a).normalize();
    const ang = k * s;
    w.set(Math.cos(s) * Math.sin(ang), Math.cos(ang), Math.sin(s) * Math.sin(ang)).normalize();
    n.crossVectors(tan, w).normalize();
    for (const sd of [-1, 1]) {
      pos.push(a.x + w.x * halfWidth * sd, a.y + w.y * halfWidth * sd, a.z + w.z * halfWidth * sd);
      nor.push(n.x, n.y, n.z);
      uvs.push(i / N, sd < 0 ? 0 : 1);
    }
  }
  for (let i = 0; i < N; i++) {
    const q = i * 2;
    idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

registerDiorama3DScene('order-independent-transparency', {
  meta: {
    code: 'SCENE · WEIGHTED BLENDED OIT',
    title: 'STAINED-GLASS GYROSCOPE · RINGS, CRYSTALS & RIBBONS',
    hint: 'Orbit the glass — OFF sorts whole objects (wrong order, popping) · ON accumulates Σ(C·α·w) and Π(1−α) in 2 passes, then composites · X-Ray: accumulation | revealage split',
    accent: ACCENT_GEO,
  },
  orbit: { radius: 10.5, targetY: 2.3, theta: 0.9, phi: 1.12 },
  setup(ctx) {
    const T = createTracker();
    const { renderer, scene, camera } = ctx;
    const bgColor = new THREE.Color(0x0c0d14);
    scene.background = bgColor;
    ctx.floorGrid.visible = false;

    // ── opaque backdrop (layer 0): checker floor, striped wall, pillars ──
    const checker = document.createElement('canvas');
    checker.width = 512;
    checker.height = 512;
    const cg = checker.getContext('2d');
    if (cg) {
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          cg.fillStyle = (x + y) % 2 === 0 ? '#e8d9c0' : '#2b2f48';
          cg.fillRect(x * 64, y * 64, 64, 64);
        }
      }
    }
    const checkerTex = T.add(new THREE.CanvasTexture(checker));
    checkerTex.colorSpace = THREE.SRGBColorSpace;
    checkerTex.wrapS = THREE.RepeatWrapping;
    checkerTex.wrapT = THREE.RepeatWrapping;
    checkerTex.repeat.set(3.6, 3.6);
    checkerTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const floorMat = T.add(new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.85, metalness: 0 }));
    const floorGeo = T.add(new THREE.CircleGeometry(13, 64));
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const stripes = document.createElement('canvas');
    stripes.width = 512;
    stripes.height = 128;
    const sg = stripes.getContext('2d');
    if (sg) {
      for (let i = 0; i < 16; i++) {
        sg.fillStyle = i % 2 === 0 ? '#f2c14e' : '#1e2a44';
        sg.fillRect(i * 32, 0, 32, 128);
      }
      sg.fillStyle = 'rgba(0,0,0,0.25)';
      sg.fillRect(0, 96, 512, 32);
    }
    const stripeTex = T.add(new THREE.CanvasTexture(stripes));
    stripeTex.colorSpace = THREE.SRGBColorSpace;
    stripeTex.wrapS = THREE.RepeatWrapping;
    stripeTex.repeat.set(3, 1);
    const wallMat = T.add(new THREE.MeshBasicMaterial({ map: stripeTex, side: THREE.BackSide }));
    // the wall must enclose the orbiting camera so the depth-only pass (front faces) never sees it
    const wallGeo = T.add(new THREE.CylinderGeometry(14.5, 14.5, 16, 72, 1, true));
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.y = 7;
    scene.add(wall);

    const pillarGeo = T.add(new THREE.BoxGeometry(0.5, 1, 0.5));
    const pillarMat = T.add(new THREE.MeshStandardMaterial({ color: 0xe8e8f0, roughness: 0.5, metalness: 0.1 }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const p = new THREE.Mesh(pillarGeo, pillarMat);
      const hh = 2.6 + (i % 3) * 0.9;
      p.scale.y = hh;
      p.position.set(Math.cos(a) * 5.4, hh / 2, Math.sin(a) * 5.4);
      scene.add(p);
    }

    // ── transparent glass (layer 1) ──
    const shared: Uniforms = {
      uOpacity: { value: 0.42 },
      uWPow: { value: 3 },
      uLightDir: { value: new THREE.Vector3(0.45, 0.85, 0.35).normalize() },
    };
    interface GlassMesh {
      mesh: THREE.Mesh;
      blend: THREE.ShaderMaterial;
      accum: THREE.ShaderMaterial;
      reveal: THREE.ShaderMaterial;
    }
    const glass: GlassMesh[] = [];
    const makeGlass = (geo: THREE.BufferGeometry, tint: [number, number, number], kind: number): GlassMesh => {
      const own: Uniforms = { ...shared, uTint: { value: new THREE.Vector3(...tint) }, uKind: { value: kind } };
      const common = { uniforms: own, vertexShader: OIT_VERT, fragmentShader: OIT_FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false } as const;
      const blend = T.add(new THREE.ShaderMaterial({ ...common, defines: { MODE: 0 } }));
      const accum = T.add(
        new THREE.ShaderMaterial({
          ...common,
          defines: { MODE: 1 },
          blending: THREE.CustomBlending,
          blendEquation: THREE.AddEquation,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
          blendSrcAlpha: THREE.OneFactor,
          blendDstAlpha: THREE.OneFactor,
        })
      );
      const reveal = T.add(
        new THREE.ShaderMaterial({
          ...common,
          defines: { MODE: 2 },
          blending: THREE.CustomBlending,
          blendEquation: THREE.AddEquation,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
          blendSrcAlpha: THREE.OneFactor,
          blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
        })
      );
      const mesh = new THREE.Mesh(geo, blend);
      mesh.layers.set(1);
      mesh.frustumCulled = false;
      scene.add(mesh);
      const gm = { mesh, blend, accum, reveal };
      glass.push(gm);
      return gm;
    };
    const CENTER = new THREE.Vector3(0, 2.5, 0);
    const ruby: [number, number, number] = [0.95, 0.1, 0.16];
    const sapphire: [number, number, number] = [0.1, 0.28, 1.0];
    const emerald: [number, number, number] = [0.08, 0.85, 0.32];
    const amber: [number, number, number] = [1.0, 0.62, 0.08];
    const violet: [number, number, number] = [0.62, 0.18, 0.95];
    const cyan: [number, number, number] = [0.08, 0.82, 0.92];
    const rose: [number, number, number] = [1.0, 0.28, 0.6];

    const ringRadii = [2.55, 1.95, 1.35];
    const ringColors = [ruby, sapphire, emerald];
    const rings = ringRadii.map((r, i) => {
      const geo = T.add(new THREE.TorusGeometry(r, 0.15, 24, 110));
      return makeGlass(geo, ringColors[i], 0);
    });
    const cubeSizes = [1.55, 1.08, 0.66];
    const cubeColors = [amber, violet, cyan];
    const cubes = cubeSizes.map((s, i) => {
      const geo = T.add(new THREE.BoxGeometry(s, s, s));
      return makeGlass(geo, cubeColors[i], 1);
    });
    const gemGeo = T.add(new THREE.OctahedronGeometry(0.34, 0));
    const gem = makeGlass(gemGeo, rose, 1);
    const ribbonGeos = [
      T.add(buildRibbonGeometry(2.1, 0.9, 0.34, 3, 3, 0.3)),
      T.add(buildRibbonGeometry(1.7, 1.2, 0.3, 2, 2, 1.7)),
      T.add(buildRibbonGeometry(2.8, 0.6, 0.38, 5, 4, 3.1)),
    ];
    const ribbonColors = [rose, emerald, amber];
    const ribbons = ribbonGeos.map((g, i) => makeGlass(g, ribbonColors[i], 2));

    // ── WBOIT render targets ──
    const msaa = Math.min(4, renderer.capabilities.maxSamples || 0);
    const makeOitRT = () => {
      const rt = new THREE.WebGLRenderTarget(2, 2, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
        generateMipmaps: false,
        samples: msaa,
      });
      return rt;
    };
    const accumRT = makeOitRT();
    const revealRT = makeOitRT();
    const pass = createPass(renderer);
    const compMat = T.add(
      new THREE.ShaderMaterial({
        uniforms: { tAccum: { value: accumRT.texture }, tReveal: { value: revealRT.texture } },
        vertexShader: FSQ_VERT,
        fragmentShader: OIT_COMPOSITE_FRAG,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })
    );
    const splitMat = T.add(
      new THREE.ShaderMaterial({
        uniforms: { tAccum: { value: accumRT.texture }, tReveal: { value: revealRT.texture } },
        vertexShader: FSQ_VERT,
        fragmentShader: OIT_SPLIT_FRAG,
        depthTest: false,
        depthWrite: false,
      })
    );
    const depthOnly = T.add(new THREE.MeshBasicMaterial({ colorWrite: false }));

    const lg = makeLegendOverlay(T, 'WBOIT BUFFERS (SPLIT VIEW)', [
      ['#c4b5fd', 'LEFT · accum RGBA16F = Σ(C·α·w) , Σ(α·w)'],
      ['#ffffff', 'RIGHT · revealage = 1 − Π(1−α) (white = clear)'],
      ['#fbbf24', 'Buffers also preview in OFF — only ON composites them'],
    ]);

    // ── sort-pop counter (what the painter\'s algorithm gets wrong) ──
    const keys = new Float32Array(glass.length);
    const prevKeys = new Float32Array(glass.length);
    let havePrev = false;
    let pops = 0;
    let lastOn = true;
    const tmpV = new THREE.Vector3();
    const vm = new THREE.Matrix4();
    const countPops = () => {
      vm.copy(camera.matrixWorldInverse);
      glass.forEach((gm, i) => {
        tmpV.setFromMatrixPosition(gm.mesh.matrixWorld).applyMatrix4(vm);
        keys[i] = -tmpV.z;
      });
      if (havePrev) {
        for (let i = 0; i < keys.length; i++) {
          for (let j = i + 1; j < keys.length; j++) {
            if ((keys[i] - keys[j]) * (prevKeys[i] - prevKeys[j]) < 0) pops++;
          }
        }
      }
      prevKeys.set(keys);
      havePrev = true;
    };

    const setMaterials = (which: 'blend' | 'accum' | 'reveal') => {
      for (const gm of glass) gm.mesh.material = gm[which];
    };

    const buffersPass = () => {
      const prevClear = new THREE.Color();
      renderer.getClearColor(prevClear);
      const prevAlpha = renderer.getClearAlpha();
      renderer.setClearColor(0x000000, 0);
      scene.background = null;
      const targets: Array<[THREE.WebGLRenderTarget, 'accum' | 'reveal']> = [
        [accumRT, 'accum'],
        [revealRT, 'reveal'],
      ];
      for (const [rt, which] of targets) {
        renderer.setRenderTarget(rt);
        renderer.clear(true, true, true);
        // opaque depth first (colour writes off) so glass is occluded correctly
        camera.layers.set(0);
        scene.overrideMaterial = depthOnly;
        renderer.render(scene, camera);
        scene.overrideMaterial = null;
        camera.layers.set(1);
        setMaterials(which);
        renderer.render(scene, camera);
      }
      renderer.setRenderTarget(null);
      renderer.setClearColor(prevClear, prevAlpha);
      scene.background = bgColor;
      camera.layers.set(0);
    };

    return {
      overlayScene: lg.overlayScene,
      layoutOverlay: lg.layoutOverlay,
      resizePost: (pw, ph) => {
        accumRT.setSize(pw, ph);
        revealRT.setSize(pw, ph);
      },
      renderFrame: () => {
        const st = ctx.getState();
        camera.updateMatrixWorld();
        shared.uOpacity.value = st.params.opacity ?? 0.42;
        shared.uWPow.value = st.params.weightPower ?? 3;
        if (st.enabled !== lastOn) {
          lastOn = st.enabled;
          pops = 0;
          havePrev = false;
        }
        if (!st.enabled) countPops();
        lg.panel.mesh.visible = st.xray;
        if (st.xray) {
          buffersPass();
          pass.run(splitMat, null, true);
          return;
        }
        if (!st.enabled) {
          // classic painter's algorithm: three sorts whole objects back-to-front by centre
          setMaterials('blend');
          camera.layers.enable(1);
          renderer.setRenderTarget(null);
          renderer.clear();
          renderer.render(scene, camera);
          camera.layers.set(0);
          return;
        }
        // 1) opaque scene
        camera.layers.set(0);
        renderer.setRenderTarget(null);
        renderer.clear();
        renderer.render(scene, camera);
        // 2) two WBOIT passes, 3) composite over the opaque image
        buffersPass();
        pass.run(compMat, null, false);
      },
      update: (t) => {
        const ph = t * 0.6;
        rings.forEach((r, i) => {
          r.mesh.position.set(CENTER.x + 0.34 * Math.cos(ph * 0.7 + i * 2.1), CENTER.y + 0.2 * Math.sin(ph + i), CENTER.z + 0.34 * Math.sin(ph * 0.7 + i * 2.1));
        });
        rings[0].mesh.rotation.set(ph * 0.9, 0.2, ph * 0.35);
        rings[1].mesh.rotation.set(Math.PI / 2 + ph * 0.3, ph * 0.8, 0);
        rings[2].mesh.rotation.set(0.5, Math.PI / 2 + ph * 1.1, ph * 0.4);
        cubes.forEach((c, i) => {
          c.mesh.position.set(CENTER.x + 0.12 * Math.sin(ph + i * 1.7), CENTER.y + 0.1 * Math.cos(ph * 1.3 + i), CENTER.z + 0.12 * Math.cos(ph + i * 1.7));
          c.mesh.rotation.set(ph * (0.4 + i * 0.25), ph * (0.55 - i * 0.2), ph * 0.3 * (i + 1));
        });
        gem.mesh.position.copy(CENTER);
        gem.mesh.rotation.set(ph * 1.3, ph * 0.9, 0);
        const rp: Array<[number, number, number]> = [
          [0.5, 0.2, 0.2],
          [-0.6, -0.1, 0.4],
          [0.1, 0.3, -0.6],
        ];
        ribbons.forEach((r, i) => {
          r.mesh.position.set(CENTER.x + rp[i][0], CENTER.y + rp[i][1], CENTER.z + rp[i][2]);
          r.mesh.rotation.set(ph * (0.25 + 0.1 * i), ph * (0.45 - 0.17 * i) * (i === 1 ? -1 : 1), 0.4 * i);
        });
        const on = ctx.getState().enabled;
        return on ? 'WBOIT ON · 0 SORT POPS · 2 PASSES' : `ALPHA BLEND · SORT ARTIFACTS · ${pops} POPS`;
      },
      dispose: () => {
        pass.dispose();
        disposeRT(accumRT);
        disposeRT(revealRT);
        scene.overrideMaterial = null;
        camera.layers.set(0);
        T.disposeAll();
      },
    };
  },
});

// ═════════════════════════════════ 4 · HAIR & FUR STRANDS ═════════════════════════════════

const HAIR_MAX = 1650;
const HAIR_SEG = 8;

const HAIR_VERT = /* glsl */ `
  attribute vec3 aRoot;
  attribute vec3 aNor;
  attribute vec3 aDir;
  attribute vec4 aMisc; // length, width, curl, seed
  uniform float uTime;
  uniform float uWind;
  varying vec3 vT;
  varying vec3 vN;
  varying vec3 vW;
  varying float vT01;
  varying float vSeed;

  vec3 strandPos(float t) {
    float L = aMisc.x;
    float seed = aMisc.w;
    vec3 p = aRoot + aDir * (L * t) + vec3(0.0, -1.0, 0.0) * (0.5 * L * t * t);
    vec3 perp = normalize(cross(aDir, aNor) + vec3(1e-4));
    p += perp * sin(t * 6.0 + seed * 10.0) * aMisc.z * L * 0.10 * t;
    float ph = uTime * 1.7 + dot(aRoot, vec3(1.3, 0.7, 1.1)) + seed * 6.2831;
    float gust = sin(ph) + 0.5 * sin(ph * 2.3 + 1.7) + 0.8 + 0.6 * sin(uTime * 0.6 + aRoot.y * 0.8);
    vec3 windDir = normalize(vec3(1.0, 0.1, 0.35));
    p += windDir * uWind * L * 0.34 * t * t * gust;
    p += vec3(0.0, 1.0, 0.0) * uWind * L * 0.06 * t * sin(ph * 1.3);
    p.y = max(p.y, -0.5);
    return p;
  }

  void main() {
    float t = position.y;
    float sd = position.x;
    vec3 p = strandPos(t);
    vec3 pa = strandPos(min(t + 0.04, 1.0));
    vec3 pb = strandPos(max(t - 0.04, 0.0));
    vec3 T = normalize(pa - pb);
    vec3 wp = (modelMatrix * vec4(p, 1.0)).xyz;
    vec3 Tw = normalize(mat3(modelMatrix) * T);
    vec3 toCam = normalize(cameraPosition - wp);
    vec3 sideV = cross(Tw, toCam);
    sideV = sideV / max(length(sideV), 1e-4);
    float taper = 1.0 - 0.93 * pow(t, 1.6);
    wp += sideV * sd * aMisc.y * taper;
    vT = Tw;
    vN = normalize(mat3(modelMatrix) * aNor);
    vW = wp;
    vT01 = t;
    vSeed = aMisc.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;

const HAIR_FRAG = /* glsl */ `
  uniform vec3 uLightDir;
  uniform vec3 uRimDir;
  uniform float uXray;
  varying vec3 vT;
  varying vec3 vN;
  varying vec3 vW;
  varying float vT01;
  varying float vSeed;
  void main() {
    vec3 T = normalize(vT);
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    if (uXray > 0.5) {
      vec3 flow = clamp((T * 0.5) * 1.9 + 0.5, 0.0, 1.0);
      float g = mix(0.3, 1.0, smoothstep(0.0, 1.0, vT01));
      vec3 c = flow * g;
      c = mix(c, vec3(vT01, 0.2, 1.0 - vT01) * 0.6 + c * 0.6, 0.25);
      gl_FragColor = vec4(c, 1.0);
      ${FRAG_FINISH}
      return;
    }
    vec3 L = normalize(uLightDir);
    vec3 R = normalize(uRimDir);
    vec3 rootCol = pow(vec3(0.20, 0.06, 0.42), vec3(2.2));
    vec3 tipCol = pow(vec3(0.96, 0.52, 0.86), vec3(2.2));
    vec3 base = mix(rootCol, tipCol, smoothstep(0.0, 0.9, vT01));
    base *= 0.82 + 0.36 * vSeed;
    float ao = mix(0.14, 1.0, smoothstep(0.0, 0.7, vT01));
    float nl = dot(N, L);
    float spMask = smoothstep(-0.25, 0.45, nl);
    float shiftNoise = (vSeed - 0.5) * 0.14;
    vec3 T1 = normalize(T + N * (-0.10 + shiftNoise));
    vec3 T2 = normalize(T + N * (0.24 + shiftNoise));
    vec3 H = normalize(L + V);
    float th1 = dot(T1, H);
    float th2 = dot(T2, H);
    float sp1 = pow(sqrt(max(0.0, 1.0 - th1 * th1)), 240.0);
    float sp2 = pow(sqrt(max(0.0, 1.0 - th2 * th2)), 70.0);
    float tl = dot(T, L);
    float diff = mix(sqrt(max(0.0, 1.0 - tl * tl)), nl * 0.5 + 0.5, 0.5);
    vec3 Hr = normalize(R + V);
    float thr = dot(T1, Hr);
    float spRim = pow(sqrt(max(0.0, 1.0 - thr * thr)), 140.0) * smoothstep(-0.1, 0.5, dot(N, R));
    float back = pow(clamp(dot(-V, R), 0.0, 1.0), 3.0);
    vec3 trans = vec3(1.0, 0.55, 0.8) * back * smoothstep(0.25, 1.0, vT01) * 1.2;
    vec3 amb = mix(vec3(0.07, 0.06, 0.12), vec3(0.30, 0.32, 0.48), N.y * 0.5 + 0.5);
    vec3 lightCol = vec3(1.0, 0.94, 0.84) * 0.85;
    vec3 col = base * (amb * ao + lightCol * diff * ao * 0.9);
    col += vec3(1.0) * sp1 * spMask * 0.9 * ao;
    col += vec3(0.25, 0.85, 1.0) * sp2 * spMask * 0.7 * ao;
    col += vec3(0.7, 0.8, 1.0) * spRim * 0.8 * ao;
    col += base * trans * ao;
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

const SHELL_FRAG = /* glsl */ `
  uniform vec3 uLightDir;
  uniform vec3 uCenter;
  uniform vec3 uRadii;
  uniform float uFace;
  uniform float uXray;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vec3 d = normalize((vW - uCenter) / uRadii);
    if (uFace > 0.5 && d.z > 0.4 && d.y > -0.6 && d.y < 0.5) discard;
    if (uFace < 0.5 && vW.y < 0.45) discard;
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    vec3 L = normalize(uLightDir);
    vec3 col;
    if (uXray > 0.5) {
      col = N * 0.5 + 0.5;
    } else {
      vec3 base = pow(vec3(0.62, 0.30, 0.78), vec3(2.2));
      float nl = max(dot(N, L), 0.0);
      vec3 H = normalize(L + V);
      float sp = pow(max(dot(N, H), 0.0), 36.0);
      vec3 amb = mix(vec3(0.07, 0.06, 0.12), vec3(0.28, 0.30, 0.44), N.y * 0.5 + 0.5);
      col = base * (amb + vec3(1.0, 0.94, 0.84) * 1.8 * nl) + vec3(1.0) * sp * 0.55;
    }
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

const SHELL_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

registerDiorama3DScene('hair-and-fur-strands', {
  meta: {
    code: 'SCENE · HAIR & FUR STRANDS',
    title: 'FURRY CREATURE BUST · 1,400 RIBBON STRANDS',
    hint: 'Orbit the creature — OFF is a matte plastic shell · ON instances curved ribbon strands with Kajiya-Kay dual-lobe highlights, root-to-tip AO and wind · X-Ray: tangent flow RGB',
    accent: ACCENT_GEO,
  },
  orbit: { radius: 9.2, targetY: 2.05, theta: 0.62, phi: 1.2 },
  setup(ctx) {
    const T = createTracker();
    const { scene } = ctx;
    scene.background = new THREE.Color(0x0d0b14);
    ctx.floorGrid.position.y = -0.6;

    // ── anatomy ──
    const HEAD_C = new THREE.Vector3(0, 3.05, 0.1);
    const HEAD_R = new THREE.Vector3(1.1, 1.15, 1.15);
    const BODY_C = new THREE.Vector3(0, 0.9, -0.1);
    const BODY_R = new THREE.Vector3(1.7, 1.5, 1.2);
    const sphereGeo = T.add(new THREE.SphereGeometry(1, 64, 48));
    const skinMat = T.add(new THREE.MeshStandardMaterial({ color: 0x4a3470, roughness: 0.8, metalness: 0 }));
    const head = new THREE.Mesh(sphereGeo, skinMat);
    head.position.copy(HEAD_C);
    head.scale.copy(HEAD_R);
    scene.add(head);
    const body = new THREE.Mesh(sphereGeo, skinMat);
    body.position.copy(BODY_C);
    body.scale.copy(BODY_R);
    scene.add(body);

    const plinthMat = T.add(new THREE.MeshStandardMaterial({ color: 0x1d1a28, roughness: 0.6, metalness: 0.2 }));
    const plinthGeo = T.add(new THREE.CylinderGeometry(2.05, 2.25, 1.0, 64));
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.12;
    scene.add(plinth);

    const muzzleMat = T.add(new THREE.MeshStandardMaterial({ color: 0xe9c9d9, roughness: 0.65 }));
    const muzzle = new THREE.Mesh(sphereGeo, muzzleMat);
    muzzle.position.set(0, 2.78, 1.12);
    muzzle.scale.set(0.52, 0.38, 0.5);
    scene.add(muzzle);
    const noseMat = T.add(new THREE.MeshStandardMaterial({ color: 0x120a18, roughness: 0.2, metalness: 0.1 }));
    const nose = new THREE.Mesh(sphereGeo, noseMat);
    nose.position.set(0, 2.93, 1.55);
    nose.scale.set(0.17, 0.12, 0.13);
    scene.add(nose);
    const eyeMat = T.add(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 }));
    const pupilMat = T.add(new THREE.MeshStandardMaterial({ color: 0x0b0714, roughness: 0.1 }));
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(sphereGeo, eyeMat);
      eye.position.set(0.44 * s, 3.3, 1.05);
      eye.scale.setScalar(0.21);
      scene.add(eye);
      const pupil = new THREE.Mesh(sphereGeo, pupilMat);
      pupil.position.set(0.44 * s + 0.01 * s, 3.3, 1.24);
      pupil.scale.setScalar(0.11);
      scene.add(pupil);
    }
    const earGeo = T.add(new THREE.ConeGeometry(0.4, 0.95, 24));
    const earMat = T.add(new THREE.MeshStandardMaterial({ color: 0xf0a0c8, roughness: 0.7 }));
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, earMat);
      ear.position.set(0.82 * s, 4.1, -0.05);
      ear.rotation.z = -0.5 * s;
      scene.add(ear);
    }

    // ── strand roots on the head and torso (face stays bare) ──
    const rand = rng(77);
    interface Root {
      p: THREE.Vector3;
      n: THREE.Vector3;
      len: number;
    }
    const roots: Root[] = [];
    const dirV = new THREE.Vector3();
    const sampleEllipsoid = (c: THREE.Vector3, r: THREE.Vector3, count: number, accept: (d: THREE.Vector3, p: THREE.Vector3) => boolean, lenRange: [number, number]) => {
      let made = 0;
      let guard = 0;
      while (made < count && guard++ < count * 40) {
        const z = rand() * 2 - 1;
        const a = rand() * Math.PI * 2;
        const rr = Math.sqrt(1 - z * z);
        dirV.set(rr * Math.cos(a), z, rr * Math.sin(a));
        // swap axes so poles aren't over-sampled on the vertical axis
        dirV.set(dirV.x, dirV.z, dirV.y);
        const p = new THREE.Vector3(c.x + dirV.x * r.x, c.y + dirV.y * r.y, c.z + dirV.z * r.z);
        if (!accept(dirV, p)) continue;
        const n = new THREE.Vector3(dirV.x / r.x, dirV.y / r.y, dirV.z / r.z).normalize();
        roots.push({ p, n, len: lenRange[0] + rand() * (lenRange[1] - lenRange[0]) });
        made++;
      }
    };
    sampleEllipsoid(HEAD_C, HEAD_R, 620, (d) => !(d.z > 0.42 && d.y > -0.6 && d.y < 0.5), [0.5, 0.82]);
    sampleEllipsoid(BODY_C, BODY_R, HAIR_MAX - 620, (d, p) => p.y > 0.5 && d.y < 0.85, [0.7, 1.2]);
    for (let i = roots.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [roots[i], roots[j]] = [roots[j], roots[i]];
    }
    const total = roots.length;
    const aRoot = new Float32Array(total * 3);
    const aNor = new Float32Array(total * 3);
    const aDir = new Float32Array(total * 3);
    const aMisc = new Float32Array(total * 4);
    const comb = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const down = new THREE.Vector3(0, -1, 0);
    roots.forEach((r, i) => {
      comb.copy(down).addScaledVector(r.n, -down.dot(r.n));
      const cl = comb.length();
      if (cl < 0.25) comb.set(0, 0, -1).addScaledVector(r.n, r.n.z).multiplyScalar(-1);
      comb.normalize();
      const flow = 0.55 + 0.45 * Math.min(1, cl * 1.6);
      dir.copy(r.n).multiplyScalar(0.8).addScaledVector(comb, 0.75 * flow);
      dir.x += (rand() - 0.5) * 0.35;
      dir.y += (rand() - 0.5) * 0.35;
      dir.z += (rand() - 0.5) * 0.35;
      dir.normalize();
      aRoot.set([r.p.x, r.p.y, r.p.z], i * 3);
      aNor.set([r.n.x, r.n.y, r.n.z], i * 3);
      aDir.set([dir.x, dir.y, dir.z], i * 3);
      aMisc.set([r.len, 0.075 + rand() * 0.04, (rand() - 0.5) * 2, rand()], i * 4);
    });

    // base ribbon: (side, t) packed into position.xy
    const bp: number[] = [];
    const bi: number[] = [];
    for (let s = 0; s <= HAIR_SEG; s++) {
      const t = s / HAIR_SEG;
      bp.push(-1, t, 0, 1, t, 0);
    }
    for (let s = 0; s < HAIR_SEG; s++) {
      const q = s * 2;
      bi.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
    const strandGeo = T.add(new THREE.InstancedBufferGeometry());
    strandGeo.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
    strandGeo.setIndex(bi);
    strandGeo.setAttribute('aRoot', new THREE.InstancedBufferAttribute(aRoot, 3));
    strandGeo.setAttribute('aNor', new THREE.InstancedBufferAttribute(aNor, 3));
    strandGeo.setAttribute('aDir', new THREE.InstancedBufferAttribute(aDir, 3));
    strandGeo.setAttribute('aMisc', new THREE.InstancedBufferAttribute(aMisc, 4));
    strandGeo.instanceCount = total;
    const lightDir = ctx.keyLight.position.clone().normalize();
    const hairU: Uniforms = {
      uTime: { value: 0 },
      uWind: { value: 0.8 },
      uXray: { value: 0 },
      uLightDir: { value: lightDir },
      uRimDir: { value: new THREE.Vector3(-0.5, 0.35, -0.8).normalize() },
    };
    const hairMat = T.add(new THREE.ShaderMaterial({ uniforms: hairU, vertexShader: HAIR_VERT, fragmentShader: HAIR_FRAG, side: THREE.DoubleSide }));
    const strands = new THREE.Mesh(strandGeo, hairMat);
    strands.frustumCulled = false;
    scene.add(strands);

    // OFF: solid plastic shell (same silhouette volume, single isotropic highlight)
    const shellHeadU: Uniforms = { uLightDir: { value: lightDir }, uCenter: { value: HEAD_C.clone() }, uRadii: { value: HEAD_R.clone().addScalar(0.3) }, uFace: { value: 1 }, uXray: { value: 0 } };
    const shellBodyU: Uniforms = { uLightDir: { value: lightDir }, uCenter: { value: BODY_C.clone() }, uRadii: { value: BODY_R.clone().addScalar(0.4) }, uFace: { value: 0 }, uXray: shellHeadU.uXray };
    const shellHeadMat = T.add(new THREE.ShaderMaterial({ uniforms: shellHeadU, vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, side: THREE.DoubleSide }));
    const shellBodyMat = T.add(new THREE.ShaderMaterial({ uniforms: shellBodyU, vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, side: THREE.DoubleSide }));
    const shellHead = new THREE.Mesh(sphereGeo, shellHeadMat);
    shellHead.position.copy(HEAD_C);
    shellHead.scale.copy(HEAD_R).addScalar(0.3);
    const shellBody = new THREE.Mesh(sphereGeo, shellBodyMat);
    shellBody.position.copy(BODY_C);
    shellBody.scale.copy(BODY_R).addScalar(0.4);
    scene.add(shellHead, shellBody);

    const lg = makeLegendOverlay(T, 'STRAND TANGENT FLOW', [
      ['#ff5a5a', 'R = tangent X (strands pointing right)'],
      ['#5aff7a', 'G = tangent Y (strands pointing up)'],
      ['#5a8aff', 'B = tangent Z (strands pointing toward you)'],
      ['#ffffff', 'Dark root → bright tip gradient'],
    ]);

    return {
      overlayScene: lg.overlayScene,
      layoutOverlay: lg.layoutOverlay,
      update: (t) => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const density = Math.max(0.25, Math.min(1, p.density ?? 0.85));
        const count = Math.floor(total * density);
        strandGeo.instanceCount = count;
        hairU.uTime.value = t;
        hairU.uWind.value = p.wind ?? 0.8;
        hairU.uXray.value = xray ? 1 : 0;
        shellHeadU.uXray.value = xray ? 1 : 0;
        strands.visible = on;
        shellHead.visible = !on;
        shellBody.visible = !on;
        lg.panel.mesh.visible = xray && on;
        return on ? `STRANDS ON · ${count.toLocaleString('en-US')} RIBBONS · DUAL-LOBE SPEC` : 'SOLID SHELL · NO ANISOTROPY';
      },
      dispose: () => {
        T.disposeAll();
      },
    };
  },
});

// ═════════════════════════════════ 5 · SKINNING & BLEND SHAPES ═════════════════════════════════

const SK_S = new THREE.Vector3(1.25, 1.75, 0); // shoulder joint
const SK_L1 = 1.7; // upper arm length
const SK_L2 = 1.55; // forearm length
const SK_N = new THREE.Vector3(0, 2.3, 0); // neck joint
const SK_HEAD_C = new THREE.Vector3(0, 3.38, 0);
const SK_OFFSET = new THREE.Vector3(-1.9, 0, 0);
const SK_XE = SK_S.x + SK_L1; // elbow x (rest)
const SK_XW = SK_XE + SK_L2; // wrist x (rest)
const SK_BONE_COL = ['#ff3b3b', '#3bff5c', '#4a7bff', '#ffc933'];

const SKIN_VERT = /* glsl */ `
  attribute vec4 aW;
  #ifdef MORPH
    attribute vec3 aD0;
    attribute vec3 aD1;
    attribute vec3 aD2;
    attribute vec3 aD3;
    attribute vec3 aN0;
    attribute vec3 aN1;
    attribute vec3 aN2;
    attribute vec3 aN3;
  #endif
  uniform vec4 uMW;
  uniform mat4 uM[4];
  uniform vec4 uQr[4];
  uniform vec4 uQd[4];
  uniform float uSkin; // 0 rigid · 1 dual-quaternion · 2 linear blend
  varying vec3 vN;
  varying vec3 vW;
  varying vec3 vRest;
  varying vec4 vWt;

  vec3 dqPoint(vec3 p, vec4 qr, vec4 qd) {
    vec3 t = 2.0 * (qr.w * qd.xyz - qd.w * qr.xyz + cross(qr.xyz, qd.xyz));
    return p + 2.0 * cross(qr.xyz, cross(qr.xyz, p) + qr.w * p) + t;
  }
  vec3 dqNormal(vec3 n, vec4 qr) {
    return n + 2.0 * cross(qr.xyz, cross(qr.xyz, n) + qr.w * n);
  }

  void main() {
    vec3 p = position;
    vec3 n = normal;
    #ifdef MORPH
      p += aD0 * uMW.x + aD1 * uMW.y + aD2 * uMW.z + aD3 * uMW.w;
      n += aN0 * uMW.x + aN1 * uMW.y + aN2 * uMW.z + aN3 * uMW.w;
      n = normalize(n);
    #endif
    vec4 w = aW;
    if (uSkin < 0.5) {
      float m = max(max(w.x, w.y), max(w.z, w.w));
      w = vec4(step(m, w.x), step(m, w.y) * (1.0 - step(m, w.x)), 0.0, 0.0);
      w.z = step(m, aW.z) * (1.0 - w.x - w.y);
      w.w = step(m, aW.w) * (1.0 - w.x - w.y - w.z);
    }
    vec3 sp;
    vec3 sn;
    if (uSkin > 1.5) {
      sp = vec3(0.0);
      sn = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        float wi = i == 0 ? w.x : (i == 1 ? w.y : (i == 2 ? w.z : w.w));
        sp += wi * (uM[i] * vec4(p, 1.0)).xyz;
        sn += wi * (mat3(uM[i]) * n);
      }
    } else {
      vec4 qr = vec4(0.0);
      vec4 qd = vec4(0.0);
      vec4 pivot = uQr[0];
      for (int i = 0; i < 4; i++) {
        float wi = i == 0 ? w.x : (i == 1 ? w.y : (i == 2 ? w.z : w.w));
        vec4 r = uQr[i];
        vec4 d = uQd[i];
        if (dot(r, pivot) < 0.0) {
          r = -r;
          d = -d;
        }
        qr += wi * r;
        qd += wi * d;
      }
      float len = length(qr);
      qr /= len;
      qd /= len;
      sp = dqPoint(p, qr, qd);
      sn = dqNormal(n, qr);
    }
    vec4 wp = modelMatrix * vec4(sp, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * sn);
    vRest = position;
    vWt = aW;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKIN_FRAG = /* glsl */ `
  uniform float uXray;
  uniform float uSkin;
  uniform float uPart; // 0 torso · 1 arm · 2 head
  uniform float uTime;
  uniform vec4 uMW;
  uniform vec3 uHeadC;
  uniform vec3 uLightDir;
  varying vec3 vN;
  varying vec3 vW;
  varying vec3 vRest;
  varying vec4 vWt;

  float seg(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
  }

  vec3 facePaint(vec3 skin, vec3 d, vec4 mw) {
    float front = smoothstep(0.08, 0.34, d.z);
    vec2 fp = d.xy;
    float wS = mw.x;
    float wU = mw.y;
    float wF = mw.z;
    vec3 col = skin;
    float cap = smoothstep(0.50, 0.58, d.y + 0.22 * d.z);
    col = mix(col, pow(vec3(0.38, 0.16, 0.62), vec3(2.2)), cap);
    for (int k = 0; k < 2; k++) {
      float s = k == 0 ? -1.0 : 1.0;
      vec2 c = fp - vec2(0.44 * s, -0.17);
      float b = exp(-dot(c * vec2(5.0, 7.5), c * vec2(5.0, 7.5)));
      col = mix(col, vec3(0.95, 0.32, 0.38), b * 0.38 * (0.45 + wS) * front);
    }
    float blink = 1.0 - 0.92 * smoothstep(0.965, 0.995, sin(uTime * 1.1) * 0.5 + 0.5) * step(0.5, fract(uTime * 0.17));
    for (int k = 0; k < 2; k++) {
      float s = k == 0 ? -1.0 : 1.0;
      vec2 e = fp - vec2(0.30 * s, 0.14);
      float er = 0.105 * (1.0 + 0.55 * wU - 0.22 * wF);
      vec2 q = e / vec2(er, er * 1.22 * blink);
      float r = length(q);
      float scl = 1.0 - smoothstep(0.92, 1.0, r);
      col = mix(col, vec3(0.97, 0.97, 0.95), scl * front);
      vec2 look = vec2(0.10 * sin(uTime * 0.7), 0.05 * sin(uTime * 0.9)) * (1.0 - wU * 0.8);
      float qi = length(q - look);
      col = mix(col, vec3(0.10, 0.50, 0.62), (1.0 - smoothstep(0.46, 0.54, qi)) * scl * front);
      col = mix(col, vec3(0.02), (1.0 - smoothstep(0.20, 0.27, qi)) * scl * front);
      float ol = smoothstep(0.86, 0.97, r) * (1.0 - smoothstep(1.0, 1.14, r));
      col = mix(col, vec3(0.10, 0.04, 0.08), ol * front * 0.92);
    }
    for (int k = 0; k < 2; k++) {
      float s = k == 0 ? -1.0 : 1.0;
      vec2 inner = vec2(0.12 * s, 0.318 + 0.055 * wU - 0.08 * wF);
      vec2 outer = vec2(0.47 * s, 0.372 + 0.07 * wU + 0.035 * wF);
      float dist = seg(fp, inner, outer);
      float brow = 1.0 - smoothstep(0.016, 0.03, dist);
      col = mix(col, vec3(0.16, 0.06, 0.12), brow * front);
    }
    float hw = 0.17 + 0.10 * wS;
    float ym = -0.345 + (0.012 + 0.17 * wS) * pow(fp.x / 0.25, 2.0) - 0.03 * wU;
    float line = (1.0 - smoothstep(0.011, 0.022, abs(fp.y - ym))) * (1.0 - smoothstep(hw - 0.02, hw, abs(fp.x)));
    col = mix(col, vec3(0.30, 0.07, 0.12), line * front * (1.0 - wU));
    vec2 mo = (fp - vec2(0.0, -0.385)) / vec2(0.045 + 0.05 * wU, 0.012 + 0.085 * wU);
    float open = (1.0 - smoothstep(0.88, 1.0, length(mo))) * smoothstep(0.04, 0.2, wU);
    col = mix(col, vec3(0.12, 0.01, 0.04), open * front);
    return col;
  }

  void main() {
    vec3 V = normalize(cameraPosition - vW);
    vec3 N = normalize(vN);
    if (uSkin < 0.5) {
      vec3 fn = normalize(cross(dFdx(vW), dFdy(vW)));
      if (dot(fn, N) < 0.0) fn = -fn;
      N = fn;
    }
    if (dot(N, V) < 0.0) N = -N;
    vec3 L = normalize(uLightDir);
    vec3 alb;
    vec3 spec = vec3(0.0);
    float shine = 40.0;
    if (uXray > 0.5) {
      alb = vWt.x * vec3(1.0, 0.13, 0.13) + vWt.y * vec3(0.15, 1.0, 0.25) + vWt.z * vec3(0.2, 0.36, 1.0) + vWt.w * vec3(1.0, 0.78, 0.15);
      alb = pow(alb, vec3(2.2)) * 0.9;
    } else if (uSkin < 0.5) {
      float m = max(max(vWt.x, vWt.y), max(vWt.z, vWt.w));
      vec3 steel = vec3(0.30, 0.32, 0.37);
      if (vWt.y >= m && vWt.y > vWt.x) steel = vec3(0.55, 0.30, 0.16);
      if (vWt.z >= m && vWt.z > vWt.y && vWt.z > vWt.x) steel = vec3(0.30, 0.42, 0.56);
      if (vWt.w >= m && vWt.w > vWt.x && vWt.w > vWt.y && vWt.w > vWt.z) steel = vec3(0.38, 0.38, 0.42);
      float panel = smoothstep(0.015, 0.0, abs(fract(vRest.x * 1.7 + vRest.y * 1.7) - 0.5) - 0.47);
      alb = steel * (1.0 - 0.5 * panel);
      if (uPart > 1.5) alb = facePaint(vec3(0.42, 0.45, 0.52), normalize(vRest - uHeadC), uMW);
      spec = vec3(0.7) * 0.5;
      shine = 30.0;
    } else {
      if (uPart < 0.5) {
        // torso tunic + neck
        vec3 tunic = pow(vec3(0.10, 0.55, 0.70), vec3(2.2));
        vec3 skinC = pow(vec3(0.96, 0.72, 0.58), vec3(2.2));
        float neck = smoothstep(2.05, 2.25, vRest.y);
        float belt = smoothstep(0.03, 0.0, abs(vRest.y - 0.55) - 0.08);
        alb = mix(tunic, vec3(0.02, 0.03, 0.05), belt);
        alb = mix(alb, skinC, neck);
        float trim = smoothstep(0.02, 0.0, abs(vRest.y - 1.98) - 0.03);
        alb = mix(alb, vec3(0.9, 0.7, 0.2), trim * (1.0 - neck));
      } else if (uPart < 1.5) {
        // arm: striped sleeve, elbow pad, skin hand
        vec3 sleeve = pow(vec3(0.58, 0.26, 0.90), vec3(2.2));
        vec3 stripe = pow(vec3(0.95, 0.80, 0.30), vec3(2.2));
        vec3 skinC = pow(vec3(0.96, 0.72, 0.58), vec3(2.2));
        float band = smoothstep(0.46, 0.5, abs(fract(vRest.x * 3.2) - 0.5));
        alb = mix(sleeve, stripe, band);
        float pad = exp(-pow((vRest.x - ${SK_XE.toFixed(3)}) / 0.2, 2.0));
        alb = mix(alb, pow(vec3(1.0, 0.62, 0.15), vec3(2.2)), pad * 0.9);
        float hand = smoothstep(${(SK_XW + 0.04).toFixed(3)}, ${(SK_XW + 0.12).toFixed(3)}, vRest.x);
        alb = mix(alb, skinC, hand);
        float cuff = exp(-pow((vRest.x - ${(SK_XW - 0.03).toFixed(3)}) / 0.06, 2.0));
        alb = mix(alb, stripe, cuff);
      } else {
        vec3 skinC = pow(vec3(0.97, 0.74, 0.60), vec3(2.2));
        alb = facePaint(skinC, normalize(vRest - uHeadC), uMW);
        spec = vec3(0.25);
        shine = 22.0;
      }
    }
    float nl = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V);
    float sp = pow(max(dot(N, H), 0.0), shine);
    vec3 amb = mix(vec3(0.08, 0.085, 0.12), vec3(0.34, 0.37, 0.50), N.y * 0.5 + 0.5);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec3 col = alb * (amb + vec3(1.0, 0.94, 0.84) * 2.0 * nl) + spec * sp * nl + vec3(0.5, 0.6, 1.0) * rim * 0.18;
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_FINISH}
  }
`;

const SK_WIRE_FRAG = /* glsl */ `
  void main() {
    gl_FragColor = vec4(1.0, 1.0, 1.0, 0.32);
  }
`;

const SK_ARROW_VERT = /* glsl */ `
  attribute float aEnd;
  attribute vec3 aD0;
  attribute vec3 aD1;
  attribute vec3 aD2;
  attribute vec3 aD3;
  uniform vec4 uMW;
  uniform vec4 uQr[4];
  uniform vec4 uQd[4];
  varying vec3 vCol;
  vec3 dqPoint(vec3 p, vec4 qr, vec4 qd) {
    vec3 t = 2.0 * (qr.w * qd.xyz - qd.w * qr.xyz + cross(qr.xyz, qd.xyz));
    return p + 2.0 * cross(qr.xyz, cross(qr.xyz, p) + qr.w * p) + t;
  }
  void main() {
    vec3 p = position + aD0 * uMW.x + aD1 * uMW.y + aD2 * uMW.z + aD3 * uMW.w;
    vec4 k = uMW + vec4(0.3);
    vec3 delta = aD0 * k.x + aD1 * k.y + aD2 * k.z + aD3 * k.w;
    p += delta * 2.2 * aEnd;
    float m0 = length(aD0) * k.x;
    float m1 = length(aD1) * k.y;
    float m2 = length(aD2) * k.z;
    float m3 = length(aD3) * k.w;
    float mx = max(max(m0, m1), max(m2, m3));
    vec3 c = vec3(1.0, 0.8, 0.2);
    if (m1 >= mx) c = vec3(0.2, 0.9, 1.0);
    if (m2 >= mx) c = vec3(1.0, 0.3, 0.3);
    if (m3 >= mx) c = vec3(0.4, 1.0, 0.4);
    vCol = mix(c * 0.55, c, aEnd);
    vec4 qr = uQr[3];
    vec4 qd = uQd[3];
    vec3 sp = dqPoint(p, qr, qd);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(sp, 1.0);
  }
`;

const SK_ARROW_FRAG = /* glsl */ `
  varying vec3 vCol;
  void main() {
    gl_FragColor = vec4(vCol, 1.0);
  }
`;

registerDiorama3DScene('skinning-blend-shapes', {
  meta: {
    code: 'SCENE · SKINNING & BLEND SHAPES',
    title: 'ARTICULATED HERO · 4-BONE DUAL-QUATERNION SKIN + MORPH TARGETS',
    hint: 'Drag Joint Bend & Blend Shape Morph — OFF is rigid robot blocks with a cracked elbow · ON blends 4 bones (volume-preserving) and cycles smile, surprise, brow furrow, twist · X-Ray: skeleton, weight heatmap, LBS ghost, morph deltas',
    accent: ACCENT_GEO,
  },
  orbit: { radius: 9.8, targetY: 2.5, theta: 0.55, phi: 1.2 },
  setup(ctx) {
    const T = createTracker();
    const { scene } = ctx;
    scene.background = new THREE.Color(0x0e1018);

    const floorGeo = T.add(new THREE.CircleGeometry(9, 64));
    const floorMat = T.add(new THREE.MeshStandardMaterial({ color: 0x2c3046, roughness: 0.85 }));
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    scene.add(floor);

    // ── skeleton: 0 torso · 1 upper arm · 2 forearm · 3 head ──
    const rig = new THREE.Group();
    rig.position.copy(SK_OFFSET);
    scene.add(rig);
    const b0 = new THREE.Object3D();
    const b1 = new THREE.Object3D();
    const b2 = new THREE.Object3D();
    const b3 = new THREE.Object3D();
    b1.position.copy(SK_S);
    b2.position.set(SK_L1, 0, 0);
    b3.position.copy(SK_N);
    b0.add(b1, b3);
    b1.add(b2);
    rig.add(b0);
    const bones = [b0, b1, b2, b3];
    const rigMat = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
    const computeRig = () => {
      for (const b of bones) b.updateMatrix();
      rigMat[0].copy(b0.matrix);
      rigMat[1].multiplyMatrices(rigMat[0], b1.matrix);
      rigMat[2].multiplyMatrices(rigMat[1], b2.matrix);
      rigMat[3].multiplyMatrices(rigMat[0], b3.matrix);
    };
    computeRig();
    const bindInv = rigMat.map((m) => m.clone().invert());

    const skinU: Uniforms = {
      uM: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
      uQr: { value: [new THREE.Vector4(0, 0, 0, 1), new THREE.Vector4(0, 0, 0, 1), new THREE.Vector4(0, 0, 0, 1), new THREE.Vector4(0, 0, 0, 1)] },
      uQd: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uSkin: { value: 1 },
      uMW: { value: new THREE.Vector4() },
      uXray: { value: 0 },
      uTime: { value: 0 },
      uHeadC: { value: SK_HEAD_C.clone() },
      uLightDir: { value: ctx.keyLight.position.clone().normalize() },
    };
    const tmpM = new THREE.Matrix4();
    const tp = new THREE.Vector3();
    const tq = new THREE.Quaternion();
    const ts = new THREE.Vector3();
    const dqQ = new THREE.Quaternion();
    const updateSkinUniforms = () => {
      const Ms = skinU.uM.value as THREE.Matrix4[];
      const Qr = skinU.uQr.value as THREE.Vector4[];
      const Qd = skinU.uQd.value as THREE.Vector4[];
      for (let i = 0; i < 4; i++) {
        tmpM.multiplyMatrices(rigMat[i], bindInv[i]);
        Ms[i].copy(tmpM);
        tmpM.decompose(tp, tq, ts);
        Qr[i].set(tq.x, tq.y, tq.z, tq.w);
        dqQ.set(tp.x, tp.y, tp.z, 0).multiply(tq);
        Qd[i].set(dqQ.x * 0.5, dqQ.y * 0.5, dqQ.z * 0.5, dqQ.w * 0.5);
      }
    };

    // ── torso + neck (lathe, flattened in Z) ──
    const profile: Array<[number, number]> = [
      [0.0, 0.001],
      [0.04, 0.82],
      [0.35, 0.95],
      [0.9, 1.02],
      [1.4, 1.1],
      [1.8, 1.14],
      [2.0, 0.95],
      [2.12, 0.55],
      [2.25, 0.4],
      [2.6, 0.37],
      [2.95, 0.37],
      [3.02, 0.001],
    ];
    const torsoRaw = new THREE.LatheGeometry(
      profile.map(([y, r]) => new THREE.Vector2(r, y)),
      56
    );
    torsoRaw.deleteAttribute('uv');
    torsoRaw.deleteAttribute('normal');
    const torso = mergeVertices(torsoRaw, 1e-4);
    torsoRaw.dispose();
    {
      const pos = torso.getAttribute('position') as THREE.BufferAttribute;
      const w = new Float32Array(pos.count * 4);
      for (let i = 0; i < pos.count; i++) {
        pos.setZ(i, pos.getZ(i) * 0.66);
        const x = pos.getX(i);
        const y = pos.getY(i);
        const neck = smooth01(2.0, 2.55, y);
        let w1 = 0.65 * smooth01(0.6, 1.15, x) * (1 - smooth01(0.35, 0.8, Math.abs(y - 1.75)));
        w1 = Math.min(w1, 1 - neck);
        w.set([1 - neck - w1, w1, 0, neck], i * 4);
      }
      torso.setAttribute('aW', new THREE.BufferAttribute(w, 4));
      torso.computeVertexNormals();
    }
    T.add(torso);

    // ── arm sleeve + hand (tube swept along +X) ──
    const armRingN = 160;
    const armSeg = 30;
    const armX0 = SK_S.x - 0.5;
    const armX1 = SK_XW + 0.62;
    const armR = (x: number): number => {
      const xS = SK_S.x;
      if (x < xS + 0.1) {
        const k = (xS + 0.1 - x) / 0.6;
        return 0.52 * Math.sqrt(Math.max(0, 1 - k * k));
      }
      let r: number;
      if (x < SK_XE) r = 0.52 + (0.36 - 0.52) * smooth01(xS + 0.1, SK_XE, x);
      else r = 0.37 + (0.255 - 0.37) * smooth01(SK_XE, SK_XW - 0.1, x);
      r += 0.07 * Math.exp(-Math.pow((x - SK_XE) / 0.22, 2));
      if (x > SK_XW - 0.12) r = Math.min(r, 0.255 - 0.045 * smooth01(SK_XW - 0.12, SK_XW + 0.02, x));
      if (x > SK_XW + 0.02) {
        const c = SK_XW + 0.34;
        const k = (x - c) / 0.28;
        const fist = 0.4 * Math.sqrt(Math.max(0, 1 - k * k));
        const wrist = 0.21 * (1 - smooth01(SK_XW + 0.02, SK_XW + 0.22, x));
        r = Math.max(fist, wrist);
      }
      return Math.max(r, 0.002);
    };
    const armGeo = T.add(new THREE.BufferGeometry());
    {
      const apos: number[] = [];
      const aw: number[] = [];
      const aidx: number[] = [];
      for (let i = 0; i <= armRingN; i++) {
        const x = armX0 + ((armX1 - armX0) * i) / armRingN;
        const r = i === armRingN ? 0.002 : armR(x);
        const s0 = smooth01(SK_S.x - 0.25, SK_S.x + 0.45, x);
        const s2 = smooth01(SK_XE - 0.38, SK_XE + 0.38, x);
        for (let k = 0; k < armSeg; k++) {
          const a = (k / armSeg) * Math.PI * 2;
          apos.push(x, SK_S.y + r * Math.cos(a), SK_S.z + r * Math.sin(a));
          aw.push(1 - s0, s0 * (1 - s2), s0 * s2, 0);
        }
      }
      for (let i = 0; i < armRingN; i++) {
        for (let k = 0; k < armSeg; k++) {
          const k1 = (k + 1) % armSeg;
          const a = i * armSeg + k;
          const b = i * armSeg + k1;
          const c = (i + 1) * armSeg + k;
          const d = (i + 1) * armSeg + k1;
          aidx.push(a, c, b, b, c, d);
        }
      }
      armGeo.setAttribute('position', new THREE.Float32BufferAttribute(apos, 3));
      armGeo.setAttribute('aW', new THREE.Float32BufferAttribute(aw, 4));
      armGeo.setIndex(aidx);
      armGeo.computeVertexNormals();
    }

    // ── head (sphere with sculpted brow/nose + 4 morph targets) ──
    const headRaw = new THREE.SphereGeometry(0.9, 72, 52);
    headRaw.deleteAttribute('uv');
    headRaw.deleteAttribute('normal');
    const headGeo = T.add(mergeVertices(headRaw, 1e-4));
    headRaw.dispose();
    const hp = headGeo.getAttribute('position') as THREE.BufferAttribute;
    const hn = hp.count;
    const dirs = new Float32Array(hn * 3);
    {
      const v = new THREE.Vector3();
      for (let i = 0; i < hn; i++) {
        v.set(hp.getX(i), hp.getY(i), hp.getZ(i)).normalize();
        dirs.set([v.x, v.y, v.z], i * 3);
        const dx = v.x;
        const dy = v.y;
        const dz = v.z;
        const frontW = smooth01(0.35, 0.75, dz);
        const nose = 0.15 * Math.exp(-(Math.pow(dx / 0.13, 2) + Math.pow((dy + 0.04) / 0.2, 2))) * frontW;
        const brow = 0.075 * Math.exp(-Math.pow((dy - 0.38 + 0.18 * Math.abs(dx)) / 0.07, 2)) * smooth01(0.08, 0.22, Math.abs(dx)) * smooth01(0.3, 0.6, dz) * (1 - smooth01(0.5, 0.7, Math.abs(dx)));
        const chin = 0.05 * Math.exp(-(Math.pow(dx / 0.25, 2) + Math.pow((dy + 0.62) / 0.16, 2))) * frontW;
        const r = 0.9 + nose + brow + chin;
        hp.setXYZ(i, dx * r * 1.0, dy * r * 1.08 + SK_HEAD_C.y, dz * r * 0.98);
      }
      hp.needsUpdate = true;
      headGeo.computeVertexNormals();
    }
    const restN = (headGeo.getAttribute('normal') as THREE.BufferAttribute).array.slice() as Float32Array;
    const targets: Float32Array[] = [0, 1, 2, 3].map(() => new Float32Array(hn * 3));
    {
      for (let i = 0; i < hn; i++) {
        const dx = dirs[i * 3];
        const dy = dirs[i * 3 + 1];
        const dz = dirs[i * 3 + 2];
        const front = smooth01(0.2, 0.55, dz);
        const ax = Math.abs(dx);
        const sx = dx < 0 ? -1 : 1;
        // Smile: corners up/out, cheeks puff
        {
          const m = Math.exp(-(Math.pow(dx / 0.42, 2) + Math.pow((dy + 0.34) / 0.2, 2))) * front;
          const cheek = Math.exp(-(Math.pow((ax - 0.46) / 0.22, 2) + Math.pow((dy + 0.08) / 0.25, 2))) * front;
          targets[0][i * 3] = sx * 0.07 * m + dx * 0.05 * cheek;
          targets[0][i * 3 + 1] = 0.2 * m * Math.min(1, Math.pow(ax / 0.34, 2)) + 0.03 * cheek;
          targets[0][i * 3 + 2] = 0.05 * m + dz * 0.07 * cheek;
        }
        // Surprise: jaw drops, brows lift, eyes bulge
        {
          const jaw = smooth01(-0.2, -0.62, dy) * smooth01(0.0, 0.4, dz);
          const brow = Math.exp(-Math.pow((dy - 0.36) / 0.13, 2)) * front;
          const eye = Math.exp(-(Math.pow((ax - 0.3) / 0.16, 2) + Math.pow((dy - 0.14) / 0.14, 2))) * front;
          targets[1][i * 3] = dx * 0.04 * eye;
          targets[1][i * 3 + 1] = -0.26 * jaw + 0.11 * brow;
          targets[1][i * 3 + 2] = 0.07 * eye + dz * 0.0;
        }
        // Brow furrow: brows drop and pinch inwards, glabella bulges
        {
          const brow = Math.exp(-Math.pow((dy - 0.36) / 0.1, 2)) * front * smooth01(0.06, 0.2, ax);
          const gl = Math.exp(-(Math.pow(dx / 0.1, 2) + Math.pow((dy - 0.3) / 0.1, 2))) * front;
          targets[2][i * 3] = -sx * 0.07 * brow;
          targets[2][i * 3 + 1] = -0.11 * brow - 0.02 * gl;
          targets[2][i * 3 + 2] = 0.08 * gl + 0.03 * brow;
        }
        // Twist: rotate about the vertical axis, more towards the crown
        {
          const yRel = dy * 0.9 * 1.08;
          const ang = 0.9 * (yRel / 0.9);
          const px = dx * 0.9;
          const pz = dz * 0.9;
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          targets[3][i * 3] = px * c + pz * s - px;
          targets[3][i * 3 + 1] = 0;
          targets[3][i * 3 + 2] = -px * s + pz * c - pz;
        }
      }
    }
    {
      const tmpGeo = new THREE.BufferGeometry();
      tmpGeo.setIndex(headGeo.getIndex());
      const tpos = new Float32Array(hn * 3);
      for (let k = 0; k < 4; k++) {
        for (let i = 0; i < hn * 3; i++) tpos[i] = (hp.array as Float32Array)[i] + targets[k][i];
        tmpGeo.setAttribute('position', new THREE.BufferAttribute(tpos, 3));
        tmpGeo.computeVertexNormals();
        const tn = (tmpGeo.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array;
        const dn = new Float32Array(hn * 3);
        for (let i = 0; i < hn * 3; i++) dn[i] = tn[i] - restN[i];
        headGeo.setAttribute(`aD${k}`, new THREE.BufferAttribute(targets[k], 3));
        headGeo.setAttribute(`aN${k}`, new THREE.BufferAttribute(dn, 3));
      }
      tmpGeo.dispose();
      const hw = new Float32Array(hn * 4);
      for (let i = 0; i < hn; i++) hw.set([0, 0, 0, 1], i * 4);
      headGeo.setAttribute('aW', new THREE.BufferAttribute(hw, 4));
    }

    // ── materials ──
    const makeSkinMat = (part: number, defines?: Record<string, string>) =>
      T.add(
        new THREE.ShaderMaterial({
          uniforms: { ...skinU, uPart: { value: part } },
          vertexShader: SKIN_VERT,
          fragmentShader: SKIN_FRAG,
          side: THREE.DoubleSide,
          ...(defines ? { defines } : {}),
        })
      );
    const torsoMesh = new THREE.Mesh(torso, makeSkinMat(0));
    const armMesh = new THREE.Mesh(armGeo, makeSkinMat(1));
    const headMesh = new THREE.Mesh(headGeo, makeSkinMat(2, { MORPH: '1' }));
    for (const m of [torsoMesh, armMesh, headMesh]) {
      m.position.copy(SK_OFFSET);
      m.frustumCulled = false;
      scene.add(m);
    }
    // X-Ray: plain-LBS ghost wire (shows the candy-wrapper / volume collapse DQS avoids)
    const wireU = { ...skinU, uSkin: { value: 2 } };
    const wireMat = T.add(
      new THREE.ShaderMaterial({ uniforms: wireU, vertexShader: SKIN_VERT, fragmentShader: SK_WIRE_FRAG, wireframe: true, transparent: true, depthWrite: false })
    );
    const wireMeshes = [torso, armGeo].map((g) => {
      const m = new THREE.Mesh(g, wireMat);
      m.position.copy(SK_OFFSET);
      m.frustumCulled = false;
      m.visible = false;
      scene.add(m);
      return m;
    });

    // X-Ray: glowing skeleton (children of the bones, drawn through the skin)
    const jointGeo = T.add(new THREE.SphereGeometry(0.15, 16, 12));
    const boneVisMats = SK_BONE_COL.map((c) => T.add(new THREE.MeshBasicMaterial({ color: c, depthTest: false, depthWrite: false, transparent: true, opacity: 0.95, toneMapped: false })));
    const boneVisGroup: THREE.Object3D[] = [];
    const addBoneVis = (bone: THREE.Object3D, idx: number, len: number, axis: 'x' | 'y') => {
      const g = T.add(new THREE.ConeGeometry(0.12, len, 4));
      g.translate(0, len / 2, 0);
      if (axis === 'x') g.rotateZ(-Math.PI / 2);
      const mesh = new THREE.Mesh(g, boneVisMats[idx]);
      mesh.renderOrder = 20;
      mesh.visible = false;
      bone.add(mesh);
      boneVisGroup.push(mesh);
      const j = new THREE.Mesh(jointGeo, boneVisMats[idx]);
      j.renderOrder = 21;
      j.visible = false;
      bone.add(j);
      boneVisGroup.push(j);
    };
    addBoneVis(b0, 0, SK_N.y, 'y');
    addBoneVis(b1, 1, SK_L1, 'x');
    addBoneVis(b2, 2, SK_L2 + 0.55, 'x');
    addBoneVis(b3, 3, 1.5, 'y');
    // shoulder yoke (torso bone reaching the shoulder)
    {
      const g = T.add(new THREE.ConeGeometry(0.1, SK_S.x, 4));
      g.translate(0, SK_S.x / 2, 0);
      g.rotateZ(-Math.PI / 2);
      const yoke = new THREE.Mesh(g, boneVisMats[0]);
      yoke.position.y = SK_S.y;
      yoke.renderOrder = 20;
      yoke.visible = false;
      b0.add(yoke);
      boneVisGroup.push(yoke);
    }

    // X-Ray: morph delta vectors on the head
    const arrowSrc: number[] = [];
    {
      const sel: number[] = [];
      for (let i = 0; i < hn; i += 17) {
        let m = 0;
        for (let k = 0; k < 4; k++) m = Math.max(m, Math.hypot(targets[k][i * 3], targets[k][i * 3 + 1], targets[k][i * 3 + 2]));
        if (m > 0.02) sel.push(i);
      }
      for (const i of sel) arrowSrc.push(i);
    }
    const arrowGeo = T.add(new THREE.BufferGeometry());
    {
      const n = arrowSrc.length;
      const pos = new Float32Array(n * 2 * 3);
      const end = new Float32Array(n * 2);
      const ds = [0, 1, 2, 3].map(() => new Float32Array(n * 2 * 3));
      arrowSrc.forEach((vi, j) => {
        for (let e = 0; e < 2; e++) {
          const o = (j * 2 + e) * 3;
          pos[o] = hp.getX(vi);
          pos[o + 1] = hp.getY(vi);
          pos[o + 2] = hp.getZ(vi);
          end[j * 2 + e] = e;
          for (let k = 0; k < 4; k++) {
            ds[k][o] = targets[k][vi * 3];
            ds[k][o + 1] = targets[k][vi * 3 + 1];
            ds[k][o + 2] = targets[k][vi * 3 + 2];
          }
        }
      });
      arrowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      arrowGeo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
      ds.forEach((d, k) => arrowGeo.setAttribute(`aD${k}`, new THREE.BufferAttribute(d, 3)));
    }
    const arrowMat = T.add(
      new THREE.ShaderMaterial({
        uniforms: { uMW: skinU.uMW, uQr: skinU.uQr, uQd: skinU.uQd },
        vertexShader: SK_ARROW_VERT,
        fragmentShader: SK_ARROW_FRAG,
        depthTest: false,
        transparent: true,
      })
    );
    const arrows = new THREE.LineSegments(arrowGeo, arrowMat);
    arrows.position.copy(SK_OFFSET);
    arrows.frustumCulled = false;
    arrows.renderOrder = 22;
    arrows.visible = false;
    scene.add(arrows);

    const lg = makeLegendOverlay(T, 'SKELETON · WEIGHTS · MORPH DELTAS', [
      [SK_BONE_COL[0], 'Red = Bone 0 weight (torso)'],
      [SK_BONE_COL[1], 'Green = Bone 1 weight (upper arm)'],
      [SK_BONE_COL[2], 'Blue = Bone 2 weight (forearm)'],
      [SK_BONE_COL[3], 'Amber = Bone 3 weight (head / neck)'],
      ['#ffffff', 'White wire = plain LBS (note the pinch)'],
      ['#ffc933', 'Arrows = morph deltas (smile · surprise · furrow · twist)'],
    ]);

    // ── per-frame pose ──
    const qz = new THREE.Quaternion();
    const qx = new THREE.Quaternion();
    const eul = new THREE.Euler();
    const zAxis = new THREE.Vector3(0, 0, 1);
    const xAxis = new THREE.Vector3(1, 0, 0);
    const pulse = (x: number) => Math.pow(Math.max(0, Math.sin(x) * 0.5 + 0.5), 1.6);

    return {
      overlayScene: lg.overlayScene,
      layoutOverlay: lg.layoutOverlay,
      update: (t) => {
        const { enabled: on, params: p, xray } = ctx.getState();
        const bend = THREE.MathUtils.degToRad(p.bend ?? 75);
        const expr = on ? Math.max(0, Math.min(1, p.expression ?? 0.65)) : 0;
        const wob = on ? Math.sin(t * 0.9) * 0.06 : 0;
        // shoulder lifts a little as the elbow bends; the forearm also rolls (candy-wrapper stress test)
        qz.setFromAxisAngle(zAxis, THREE.MathUtils.degToRad(-28) + bend * 0.22 + wob);
        b1.quaternion.copy(qz);
        qz.setFromAxisAngle(zAxis, bend);
        qx.setFromAxisAngle(xAxis, bend * 0.5);
        b2.quaternion.copy(qz).multiply(qx);
        eul.set(0.1 * Math.sin(t * 0.8) * (on ? 1 : 0), 0.35 * Math.sin(t * 0.5) * (on ? 1 : 0.6), 0);
        b3.quaternion.setFromEuler(eul);
        eul.set(0, 0.1 * Math.sin(t * 0.35), 0);
        b0.quaternion.setFromEuler(eul);
        computeRig();
        updateSkinUniforms();
        const mw = skinU.uMW.value as THREE.Vector4;
        const ph = t * 0.9;
        mw.set(expr * pulse(ph), expr * pulse(ph + Math.PI * 0.5), expr * pulse(ph + Math.PI), expr * pulse(ph + Math.PI * 1.5));
        skinU.uSkin.value = on ? 1 : 0;
        skinU.uXray.value = xray ? 1 : 0;
        skinU.uTime.value = t;
        for (const m of wireMeshes) m.visible = xray && on;
        for (const o of boneVisGroup) o.visible = xray;
        arrows.visible = xray && on && expr > 0.001;
        lg.panel.mesh.visible = xray;
        return on ? `SKIN + MORPH ON · 4 BONES · BLEND ${Math.round(expr * 100)}%` : 'RIGID SEGMENTS · NO DEFORM';
      },
      dispose: () => {
        T.disposeAll();
      },
    };
  },
});
