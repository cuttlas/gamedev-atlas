/**
 * Wave 18A — World 03 Light & Monte Carlo sampling (batch B):
 *   restir-di-gi · importance-sampling · next-event-estimation · russian-roulette
 *
 * Every scene is a real full-screen WebGL2 / GLSL Monte Carlo renderer over a small analytic scene:
 *   - ReSTIR runs genuine weighted-reservoir resampling with temporal + spatial reuse through
 *     ping-pong float render targets (reservoir = light id, weight W, sample count M, depth).
 *   - Importance sampling integrates the GGX specular lobe against an HDR sun / area-light
 *     environment with uniform-hemisphere vs. GGX-VNDF sampling.
 *   - NEE / Russian roulette are tiny path tracers (cosine BSDF sampling, explicit light sampling
 *     with MIS, probabilistic path termination).
 * Each scene owns (and disposes) every GPU resource it creates.
 */
import * as THREE from 'three';
import { registerDiorama3DScene } from './registry';
import type { Diorama3DSceneContext, Diorama3DSceneHooks } from './registry';

/* ───────────────────────────── shared helpers ───────────────────────────── */

interface Disposable {
  dispose(): void;
}

function createKit() {
  const items: Disposable[] = [];
  return {
    track<T extends Disposable>(x: T): T {
      items.push(x);
      return x;
    },
    disposeAll() {
      for (const i of items) i.dispose();
      items.length = 0;
    },
  };
}
type Kit = ReturnType<typeof createKit>;

/** Hide the stock studio rig — these scenes render everything in their own shader. */
function ownLighting(ctx: Diorama3DSceneContext) {
  ctx.hemi.visible = false;
  ctx.keyLight.visible = false;
  ctx.floorGrid.visible = false;
  ctx.scene.environment = null;
  ctx.scene.background = new THREE.Color(0x000000);
}

const FS_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FS_PRELUDE = /* glsl */ `
precision highp float;
precision highp int;
layout(location = 0) out highp vec4 fragOut;
#define gl_FragColor fragOut
uniform mat4 uCamWorld;
uniform mat4 uProjInv;
uniform float uTime;
uniform float uFrame;
uniform float uOn;
uniform float uXray;
uniform float uAspect;
varying vec2 vUv;

#define PI 3.14159265

vec3 camPos() { return uCamWorld[3].xyz; }
vec3 camRayUv(vec2 uv) {
  vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  return normalize((uCamWorld * vec4(normalize(v.xyz / v.w), 0.0)).xyz);
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}
vec3 aces(vec3 x) {
  x *= 0.6;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
vec3 finish(vec3 c) { return pow(aces(max(c, vec3(0.0))), vec3(1.0 / 2.2)); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 heat(float t) {
  t = clamp(t, 0.0, 1.0);
  return vec3(min(1.0, t * 1.8), t * t * 1.3, pow(t, 3.0) * 0.7 + (1.0 - t) * 0.22 * t);
}
vec2 boxI(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax) {
  vec3 safe = mix(rd, vec3(1e-6), lessThan(abs(rd), vec3(1e-6)));
  vec3 inv = 1.0 / safe;
  vec3 t0 = (bmin - ro) * inv;
  vec3 t1 = (bmax - ro) * inv;
  vec3 tmn = min(t0, t1);
  vec3 tmx = max(t0, t1);
  return vec2(max(max(tmn.x, tmn.y), tmn.z), min(min(tmx.x, tmx.y), tmx.z));
}

/* PCG random numbers (per pixel, per frame) */
uint gRng;
uint pcg(uint v) {
  uint s = v * 747796405u + 2891336653u;
  uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
void rngInit() {
  gRng = pcg(uint(gl_FragCoord.x) + pcg(uint(gl_FragCoord.y) + pcg(uint(uFrame))));
}
float rnd() {
  gRng = pcg(gRng);
  return float(gRng) * (1.0 / 4294967296.0);
}
void basis(vec3 n, out vec3 t, out vec3 b) {
  vec3 up = abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  t = normalize(cross(up, n));
  b = cross(n, t);
}
vec3 cosHemi(vec3 n) {
  float u1 = rnd();
  float u2 = rnd();
  float r = sqrt(u1);
  float ph = 2.0 * PI * u2;
  vec3 t;
  vec3 b;
  basis(n, t, b);
  return normalize(t * (r * cos(ph)) + b * (r * sin(ph)) + n * sqrt(max(0.0, 1.0 - u1)));
}
`;

interface Fullscreen {
  mat: THREE.ShaderMaterial;
  u: Record<string, THREE.IUniform>;
  viewProj: THREE.Matrix4;
  draw: (time: number, target?: THREE.WebGLRenderTarget | null) => void;
}

function createFullscreen(
  ctx: Diorama3DSceneContext,
  kit: Kit,
  frag: string,
  extra: Record<string, THREE.IUniform>
): Fullscreen {
  const { camera, renderer } = ctx;
  const viewProj = new THREE.Matrix4();
  const size = new THREE.Vector2();
  const mat = kit.track(
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: FS_VERT,
      fragmentShader: FS_PRELUDE + frag,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uCamWorld: { value: camera.matrixWorld },
        uProjInv: { value: camera.projectionMatrixInverse },
        uTime: { value: 0 },
        uFrame: { value: 0 },
        uOn: { value: 1 },
        uXray: { value: 0 },
        uAspect: { value: 1 },
        ...extra,
      },
    })
  );
  const geo = kit.track(new THREE.PlaneGeometry(2, 2));
  const quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(geo, mat);
  quad.frustumCulled = false;
  quadScene.add(quad);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    mat,
    u: mat.uniforms,
    viewProj,
    draw(time, target = null) {
      camera.updateMatrixWorld();
      viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
      mat.uniforms.uTime.value = time;
      if (target) size.set(target.width, target.height);
      else renderer.getDrawingBufferSize(size);
      mat.uniforms.uAspect.value = size.x / Math.max(1, size.y);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(quadScene, quadCam);
      renderer.setRenderTarget(null);
    },
  };
}

/** Yaw-limited camera orbiting a pivot, radius clamped so it stays inside an enclosed room. */
function roomCamera(
  ctx: Diorama3DSceneContext,
  pivot: THREE.Vector3,
  maxYaw: number,
  swayAmp: number,
  maxRadius: number,
  timeRef: { t: number }
) {
  return () => {
    const o = ctx.orbit;
    const radius = Math.min(o.radius, maxRadius);
    const yaw =
      THREE.MathUtils.clamp(o.theta - Math.PI / 2, -maxYaw, maxYaw) + Math.sin(timeRef.t * 0.21) * swayAmp;
    const horiz = Math.sin(o.phi) * radius;
    ctx.camera.position.set(
      pivot.x + Math.sin(yaw) * horiz,
      pivot.y + Math.cos(o.phi) * radius,
      pivot.z + Math.cos(yaw) * horiz
    );
    ctx.camera.lookAt(pivot);
  };
}

/* ═══════════════════════ 1. ReSTIR DI / GI ═══════════════════════ */

const RESTIR_COMMON = /* glsl */ `
const int NL = 64;
const float LI = 2.4;

vec3 lightPos(int i) {
  float fi = float(i);
  float a = fi * 2.39996 + 0.4 + 0.06 * sin(uTime * 0.3 + fi);
  float r = 2.6 + 3.0 * sqrt((fi + 0.5) / 64.0);
  float hy = hash12(vec2(fi, 7.13));
  float y = 0.5 + 2.6 * hy + 0.22 * sin(uTime * (0.6 + hy) + fi);
  return vec3(cos(a) * r, y, sin(a) * r);
}
vec3 lightCol(int i) {
  float h = fract(float(i) * 0.381966 + 0.07);
  vec3 c = clamp(abs(fract(h + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  return mix(vec3(1.0), c, 0.88);
}

struct Hit { float t; int id; vec3 n; vec3 alb; float spec; float shin; int k; };

void hitSph(vec3 ro, vec3 rd, vec3 c, float r, int id, vec3 alb, float spec, float shin, inout Hit h) {
  vec3 oc = ro - c;
  float b = dot(oc, rd);
  float cc = dot(oc, oc) - r * r;
  float d = b * b - cc;
  if (d < 0.0) return;
  float t = -b - sqrt(d);
  if (t > 1e-3 && t < h.t) {
    h.t = t; h.id = id; h.n = normalize(oc + rd * t); h.alb = alb; h.spec = spec; h.shin = shin;
  }
}
const vec2 PIL_XZ = vec2(1.7, 0.8);
const float PIL_R = 0.35;
const float PIL_H = 1.6;
void hitPillar(vec3 ro, vec3 rd, inout Hit h) {
  vec2 oc = ro.xz - PIL_XZ;
  vec2 d = rd.xz;
  float a = dot(d, d);
  if (a > 1e-8) {
    float b = dot(oc, d);
    float cc = dot(oc, oc) - PIL_R * PIL_R;
    float disc = b * b - a * cc;
    if (disc >= 0.0) {
      float t = (-b - sqrt(disc)) / a;
      float y = ro.y + rd.y * t;
      if (t > 1e-3 && t < h.t && y >= 0.0 && y <= PIL_H) {
        h.t = t; h.id = 5; h.n = normalize(vec3(oc.x + d.x * t, 0.0, oc.y + d.y * t));
        h.alb = vec3(0.72, 0.70, 0.64); h.spec = 0.3; h.shin = 60.0;
      }
    }
  }
  if (rd.y < -1e-5) {
    float t = (PIL_H - ro.y) / rd.y;
    vec2 q = ro.xz + rd.xz * t - PIL_XZ;
    if (t > 1e-3 && t < h.t && dot(q, q) < PIL_R * PIL_R) {
      h.t = t; h.id = 5; h.n = vec3(0.0, 1.0, 0.0);
      h.alb = vec3(0.72, 0.70, 0.64); h.spec = 0.3; h.shin = 60.0;
    }
  }
}
void trace(vec3 ro, vec3 rd, bool lant, out Hit h) {
  h.t = 1e9; h.id = 0; h.n = vec3(0.0, 1.0, 0.0); h.alb = vec3(0.0); h.spec = 0.0; h.shin = 1.0; h.k = 0;
  if (rd.y < -1e-5) {
    float t = -ro.y / rd.y;
    if (t > 1e-3) {
      vec3 p = ro + rd * t;
      float ck = mod(floor(p.x * 0.8) + floor(p.z * 0.8), 2.0);
      h.t = t; h.id = 1; h.n = vec3(0.0, 1.0, 0.0);
      h.alb = mix(vec3(0.28, 0.29, 0.32), vec3(0.50, 0.50, 0.53), ck);
      h.spec = 0.35; h.shin = 90.0;
    }
  }
  hitSph(ro, rd, vec3(0.0, 1.0, 0.0), 1.0, 2, vec3(0.80, 0.76, 0.72), 0.45, 120.0, h);
  hitSph(ro, rd, vec3(-1.4, 0.45, 1.0), 0.45, 3, vec3(0.92, 0.32, 0.26), 0.3, 70.0, h);
  hitSph(ro, rd, vec3(1.0, 0.35, -1.5), 0.35, 4, vec3(0.28, 0.52, 0.92), 0.3, 70.0, h);
  hitPillar(ro, rd, h);
  if (lant) {
    for (int i = 0; i < NL; i++) {
      vec3 oc = ro - lightPos(i);
      float b = dot(oc, rd);
      float d = b * b - (dot(oc, oc) - 0.01);
      if (d > 0.0) {
        float t = -b - sqrt(d);
        if (t > 1e-3 && t < h.t) { h.t = t; h.id = 6; h.k = i; }
      }
    }
  }
}
bool occluded(vec3 ro, vec3 rd, float tmax) {
  Hit h;
  h.t = tmax; h.id = 0; h.n = vec3(0.0); h.alb = vec3(0.0); h.spec = 0.0; h.shin = 1.0; h.k = 0;
  hitSph(ro, rd, vec3(0.0, 1.0, 0.0), 1.0, 2, vec3(0.0), 0.0, 1.0, h);
  hitSph(ro, rd, vec3(-1.4, 0.45, 1.0), 0.45, 3, vec3(0.0), 0.0, 1.0, h);
  hitSph(ro, rd, vec3(1.0, 0.35, -1.5), 0.35, 4, vec3(0.0), 0.0, 1.0, h);
  hitPillar(ro, rd, h);
  return h.id != 0;
}
vec3 shadeL(int i, vec3 p, vec3 n, vec3 v, vec3 alb, float spec, float shin) {
  vec3 d = lightPos(i) - p;
  float r2 = dot(d, d);
  vec3 l = d * inversesqrt(r2);
  float ndl = max(dot(n, l), 0.0);
  vec3 hv = normalize(l + v);
  float sp = spec * pow(max(dot(n, hv), 0.0), shin) * (shin + 8.0) * 0.04;
  return lightCol(i) * (LI / (r2 + 0.3)) * ndl * (alb + vec3(sp));
}
`;

const RESTIR_PASS_A = /* glsl */ `
uniform sampler2D tPrev;
uniform mat4 uPrevViewProj;
uniform vec3 uPrevCam;
uniform float uM;
uniform float uMcap;
uniform float uReuse;
uniform float uHist;
uniform vec2 uRes;

void main() {
  rngInit();
  vec3 ro = camPos();
  vec3 rd = camRayUv(vUv);
  Hit h;
  trace(ro, rd, false, h);
  if (h.id == 0) { gl_FragColor = vec4(-1.0, 0.0, 0.0, 0.0); return; }
  vec3 p = ro + rd * h.t;
  vec3 n = h.n;
  vec3 v = -rd;
  float dNow = h.t;

  // 1. fresh resampled importance sampling: M uniform candidates, keep one by weighted reservoir
  float wsum = 0.0;
  int sel = -1;
  float selP = 0.0;
  for (int k = 0; k < 32; k++) {
    if (float(k) >= uM) break;
    int id = min(int(rnd() * 64.0), 63);
    float ph = luma(shadeL(id, p, n, v, h.alb, h.spec, h.shin));
    float w = ph * 64.0;
    wsum += w;
    if (rnd() * wsum < w) { sel = id; selP = ph; }
  }
  float M = uM;

  // 2. temporal (reprojected previous reservoir) + spatial (neighbouring reservoirs) reuse
  if (uReuse > 0.001 && uHist > 0.5) {
    vec4 pc = uPrevViewProj * vec4(p, 1.0);
    if (pc.w > 0.05) {
      vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
      float dPrev = length(p - uPrevCam);
      for (int s = 0; s < 4; s++) {
        vec2 off = vec2(0.0);
        if (s > 0) off = (vec2(rnd(), rnd()) - 0.5) * 2.0 * 16.0 / uRes;
        vec2 q = puv + off;
        if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) continue;
        vec4 r = texture(tPrev, q);
        if (r.x < -0.5 || r.z < 0.5) continue;
        if (abs(r.w - dPrev) > 0.04 * dPrev + 0.05) continue;
        int id = int(r.x + 0.5);
        float ph = luma(shadeL(id, p, n, v, h.alb, h.spec, h.shin));
        float Mi = min(r.z, uMcap);
        float w = ph * r.y * Mi;
        wsum += w;
        M += Mi;
        if (rnd() * wsum < w) { sel = id; selP = ph; }
      }
    }
  }

  // 3. contribution weight W = (1 / p̂(y)) · (wsum / M); one shadow ray for the survivor
  float W = 0.0;
  if (sel >= 0 && selP > 0.0) {
    W = wsum / (M * selP);
    vec3 lp = lightPos(sel);
    vec3 dd = lp - p;
    float dist = length(dd);
    if (occluded(p + n * 0.003, dd / dist, dist)) W = 0.0;
  }
  gl_FragColor = vec4(float(sel), W, min(M, uMcap), dNow);
}
`;

const RESTIR_PASS_B = /* glsl */ `
uniform sampler2D tRes;
uniform float uMcap;

void main() {
  rngInit();
  vec3 ro = camPos();
  vec3 rd = camRayUv(vUv);
  Hit h;
  trace(ro, rd, true, h);
  vec3 col = vec3(0.004, 0.005, 0.009);
  float Mshow = 0.0;
  int idShow = -1;
  bool surf = false;
  if (h.id == 6) {
    col = lightCol(h.k) * 4.0;
  } else if (h.id != 0) {
    surf = true;
    vec3 p = ro + rd * h.t;
    vec3 n = h.n;
    vec3 v = -rd;
    col = h.alb * vec3(0.018, 0.02, 0.03);
    if (uOn > 0.5) {
      // ReSTIR: shade the reservoir survivor (visibility already folded into W)
      vec4 r = texture(tRes, vUv);
      if (r.x > -0.5) {
        idShow = int(r.x + 0.5);
        col += shadeL(idShow, p, n, v, h.alb, h.spec, h.shin) * r.y;
        Mshow = r.z;
      }
    } else {
      // naive: ONE uniformly random light per pixel, one shadow ray, unbiased x64
      int id = min(int(rnd() * 64.0), 63);
      idShow = id;
      Mshow = 1.0;
      vec3 c = shadeL(id, p, n, v, h.alb, h.spec, h.shin) * 64.0;
      vec3 dd = lightPos(id) - p;
      float dist = length(dd);
      if (dot(c, c) > 0.0 && occluded(p + n * 0.003, dd / dist, dist)) c = vec3(0.0);
      col += c;
    }
    col *= 1.0 / (1.0 + dot(p.xz, p.xz) * 0.004);
  }
  // lantern halos
  for (int i = 0; i < NL; i++) {
    vec3 oc = lightPos(i) - ro;
    float tc = dot(oc, rd);
    if (tc > 0.0 && (h.id == 0 || tc < h.t)) {
      float d2 = dot(oc, oc) - tc * tc;
      col += lightCol(i) * 0.012 / ((d2 + 0.01) * (1.0 + tc * 0.06));
    }
  }
  vec3 outc = finish(col);
  if (uXray > 0.5 && surf) {
    float t = log2(1.0 + Mshow) / log2(1.0 + uMcap);
    vec3 hc = heat(t);
    vec3 lc = idShow >= 0 ? lightCol(idShow) : vec3(0.1);
    float stripe = step(0.5, fract((gl_FragCoord.x + gl_FragCoord.y) * 0.05));
    vec3 xr = mix(hc, lc, stripe * 0.92);
    outc = mix(outc * 0.22, xr, 0.85);
  }
  vec2 q = vUv - 0.5;
  outc *= 1.0 - 0.3 * dot(q, q);
  gl_FragColor = vec4(outc, 1.0);
}
`;

function makeReservoirRT(w: number, h: number) {
  return new THREE.WebGLRenderTarget(Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)), {
    type: THREE.FloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: false,
    stencilBuffer: false,
  });
}

function setupReSTIR(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const kit = createKit();
  ownLighting(ctx);
  const { renderer, camera } = ctx;
  let rtRead = makeReservoirRT(2, 2);
  let rtWrite = makeReservoirRT(2, 2);

  const passA = createFullscreen(ctx, kit, RESTIR_COMMON + RESTIR_PASS_A, {
    tPrev: { value: rtRead.texture },
    uPrevViewProj: { value: new THREE.Matrix4() },
    uPrevCam: { value: new THREE.Vector3() },
    uM: { value: 16 },
    uMcap: { value: 100 },
    uReuse: { value: 0.85 },
    uHist: { value: 0 },
    uRes: { value: new THREE.Vector2(2, 2) },
  });
  const passB = createFullscreen(ctx, kit, RESTIR_COMMON + RESTIR_PASS_B, {
    tRes: { value: rtRead.texture },
    uMcap: { value: 100 },
  });

  let time = 0;
  let frame = 0;
  let histValid = false;
  const size = new THREE.Vector2();
  const prevVP = new THREE.Matrix4();
  const prevCam = new THREE.Vector3();

  const ensureTargets = () => {
    renderer.getDrawingBufferSize(size);
    const scale = Math.min(1, 1280 / Math.max(1, Math.max(size.x, size.y)));
    const w = Math.max(2, Math.floor(size.x * scale));
    const h = Math.max(2, Math.floor(size.y * scale));
    if (rtRead.width !== w || rtRead.height !== h) {
      rtRead.dispose();
      rtWrite.dispose();
      rtRead = makeReservoirRT(w, h);
      rtWrite = makeReservoirRT(w, h);
      passA.u.uRes.value.set(w, h);
      histValid = false;
    }
  };

  return {
    update: (t) => {
      time = t;
      const s = ctx.getState();
      const cand = Math.round(s.params.candidates ?? 16);
      const reuse = s.params.reuse ?? 0.85;
      const mEff = 1 + cand * (0.35 + 0.8 * reuse);
      const varCut = Math.round((1 - 1 / mEff) * 100);
      const mcap = cand * (1 + 7 * reuse);
      passA.u.uM.value = cand;
      passA.u.uReuse.value = reuse;
      passA.u.uMcap.value = mcap;
      passB.u.uMcap.value = mcap;
      for (const fs of [passA, passB]) {
        fs.u.uOn.value = s.enabled ? 1 : 0;
        fs.u.uXray.value = s.xray ? 1 : 0;
      }
      return s.enabled
        ? `ReSTIR ON · 64 LIGHTS · M=${cand} · VAR −${varCut}%`
        : 'OFF · UNIFORM 1/64 · EXTREME NOISE';
    },
    renderFrame: () => {
      ensureTargets();
      frame++;
      const on = passB.u.uOn.value > 0.5;
      passA.u.uFrame.value = frame;
      passB.u.uFrame.value = frame;
      if (on) {
        passA.u.tPrev.value = rtRead.texture;
        passA.u.uPrevViewProj.value.copy(prevVP);
        passA.u.uPrevCam.value.copy(prevCam);
        passA.u.uHist.value = histValid ? 1 : 0;
        passA.draw(time, rtWrite);
        const tmp = rtRead;
        rtRead = rtWrite;
        rtWrite = tmp;
        passB.u.tRes.value = rtRead.texture;
        prevVP.copy(passA.viewProj);
        prevCam.setFromMatrixPosition(camera.matrixWorld);
        histValid = true;
      } else {
        histValid = false;
      }
      passB.draw(time, null);
    },
    dispose: () => {
      rtRead.dispose();
      rtWrite.dispose();
      kit.disposeAll();
    },
  };
}

/* ═══════════════════════ 2. IMPORTANCE SAMPLING ═══════════════════════ */

const IS_FRAG = /* glsl */ `
uniform float uN;
uniform float uRough;

const vec3 SUN = vec3(-0.4772, 0.6574, 0.5832);
const vec4 S_DOME = vec4(0.0, -0.85, 0.0, 1.6);
const vec4 S_GOLD = vec4(0.0, 1.5, 0.0, 0.78);
const vec4 S_COPR = vec4(2.0, 0.38, 0.9, 0.38);
const vec4 S_STEEL = vec4(-2.3, 0.5, -0.6, 0.5);

float wrapA(float a) { return mod(a + PI, 2.0 * PI) - PI; }

vec3 envL(vec3 d) {
  float up = d.y;
  vec3 sky = mix(vec3(0.16, 0.15, 0.14), vec3(0.20, 0.34, 0.62), smoothstep(-0.05, 0.85, up)) * 1.0;
  if (up < 0.0) sky = vec3(0.14, 0.11, 0.09) * (1.0 + up * 0.4);
  float cs = dot(d, SUN);
  sky += vec3(1.0, 0.86, 0.62) * 0.5 * pow(max(cs, 0.0), 30.0);
  sky += vec3(1.0, 0.87, 0.64) * 110.0 * smoothstep(0.9990, 0.99935, cs);
  float az = atan(d.x, d.z);
  float el = asin(clamp(d.y, -1.0, 1.0));
  vec2 q1 = vec2(wrapA(az - 2.35) / 0.30, (el - 0.40) / 0.17);
  float m1 = (1.0 - smoothstep(0.82, 1.0, abs(q1.x))) * (1.0 - smoothstep(0.82, 1.0, abs(q1.y)));
  sky += vec3(1.0, 0.18, 0.62) * 9.0 * m1;
  vec2 q2 = vec2(wrapA(az + 2.45) / 0.22, (el - 0.22) / 0.30);
  float m2 = (1.0 - smoothstep(0.82, 1.0, abs(q2.x))) * (1.0 - smoothstep(0.82, 1.0, abs(q2.y)));
  sky += vec3(0.12, 0.85, 1.0) * 8.0 * m2;
  return sky;
}

float sphT(vec3 ro, vec3 rd, vec4 s) {
  vec3 oc = ro - s.xyz;
  float b = dot(oc, rd);
  float d = b * b - (dot(oc, oc) - s.w * s.w);
  if (d < 0.0) return -1.0;
  float t = -b - sqrt(d);
  return t > 1e-3 ? t : -1.0;
}
bool occl(vec3 ro, vec3 rd) {
  return sphT(ro, rd, S_DOME) > 0.0 || sphT(ro, rd, S_GOLD) > 0.0 ||
         sphT(ro, rd, S_COPR) > 0.0 || sphT(ro, rd, S_STEEL) > 0.0;
}

float g1(float c, float a2) { return 2.0 * c / (c + sqrt(a2 + (1.0 - a2) * c * c)); }

// Heitz 2018 — sampling the GGX distribution of visible normals (isotropic, local frame z = N)
vec3 sampleVNDF(vec3 Ve, float a, float U1, float U2) {
  vec3 Vh = normalize(vec3(a * Ve.x, a * Ve.y, Ve.z));
  float lensq = Vh.x * Vh.x + Vh.y * Vh.y;
  vec3 T1 = lensq > 0.0 ? vec3(-Vh.y, Vh.x, 0.0) * inversesqrt(lensq) : vec3(1.0, 0.0, 0.0);
  vec3 T2 = cross(Vh, T1);
  float r = sqrt(U1);
  float phi = 2.0 * PI * U2;
  float t1 = r * cos(phi);
  float t2 = r * sin(phi);
  float s = 0.5 * (1.0 + Vh.z);
  t2 = (1.0 - s) * sqrt(max(0.0, 1.0 - t1 * t1)) + s * t2;
  vec3 Nh = t1 * T1 + t2 * T2 + sqrt(max(0.0, 1.0 - t1 * t1 - t2 * t2)) * Vh;
  return normalize(vec3(a * Nh.x, a * Nh.y, max(0.0, Nh.z)));
}

vec3 specMC(vec3 p, vec3 n, vec3 v, vec3 F0, float rough) {
  float a = max(rough * rough, 0.003);
  float a2 = a * a;
  vec3 t;
  vec3 b;
  basis(n, t, b);
  vec3 Vl = normalize(vec3(dot(v, t), dot(v, b), max(dot(v, n), 1e-3)));
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 32; i++) {
    if (float(i) >= uN) break;
    float u1 = rnd();
    float u2 = rnd();
    vec3 Ll;
    vec3 w;
    if (uOn > 0.5) {
      // GGX VNDF importance sampling: f·cosθ / pdf collapses to F · G1(l)
      vec3 Hl = sampleVNDF(Vl, a, u1, u2);
      Ll = reflect(-Vl, Hl);
      if (Ll.z <= 0.0) continue;
      float vh = max(dot(Vl, Hl), 0.0);
      vec3 F = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0);
      w = F * g1(Ll.z, a2);
    } else {
      // uniform hemisphere: p = 1 / 2π, the integrand is a spike
      float cz = u1;
      float sz = sqrt(max(0.0, 1.0 - cz * cz));
      float ph = 2.0 * PI * u2;
      Ll = vec3(sz * cos(ph), sz * sin(ph), cz);
      vec3 Hl = normalize(Vl + Ll);
      float nl = Ll.z;
      float nv = Vl.z;
      float nh = Hl.z;
      float vh = max(dot(Vl, Hl), 0.0);
      float dd = nh * nh * (a2 - 1.0) + 1.0;
      float D = a2 / (PI * dd * dd);
      vec3 F = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0);
      float G = g1(nl, a2) * g1(nv, a2);
      w = F * (D * G / (4.0 * nl * nv)) * nl * 2.0 * PI;
    }
    vec3 Lw = t * Ll.x + b * Ll.y + n * Ll.z;
    vec3 rad = occl(p + n * 0.002, Lw) ? vec3(0.02) : envL(Lw);
    acc += min(w * rad, vec3(500.0));
  }
  return acc / uN;
}

float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  rngInit();
  vec3 ro = camPos();
  vec3 rd = camRayUv(vUv);
  float tBest = 1e9;
  int id = 0;
  vec3 n = vec3(0.0, 1.0, 0.0);
  if (rd.y < -1e-5) { float t = -ro.y / rd.y; if (t > 1e-3) { tBest = t; id = 1; } }
  float t0 = sphT(ro, rd, S_DOME);   if (t0 > 0.0 && t0 < tBest) { tBest = t0; id = 2; }
  float t1 = sphT(ro, rd, S_GOLD);   if (t1 > 0.0 && t1 < tBest) { tBest = t1; id = 3; }
  float t2 = sphT(ro, rd, S_COPR);   if (t2 > 0.0 && t2 < tBest) { tBest = t2; id = 4; }
  float t3 = sphT(ro, rd, S_STEEL);  if (t3 > 0.0 && t3 < tBest) { tBest = t3; id = 5; }
  vec3 col;
  if (id == 0) {
    col = envL(rd);
  } else {
    vec3 p = ro + rd * tBest;
    vec3 v = -rd;
    vec3 F0 = vec3(0.04);
    float rough = uRough;
    vec3 diffAlb = vec3(0.0);
    if (id == 1) {
      n = vec3(0.0, 1.0, 0.0);
      float ck = mod(floor(p.x * 0.7) + floor(p.z * 0.7), 2.0);
      diffAlb = mix(vec3(0.05, 0.055, 0.065), vec3(0.11, 0.115, 0.13), ck);
    } else if (id == 2) {
      n = normalize(p - S_DOME.xyz); F0 = vec3(0.95, 0.95, 0.97); rough = uRough * 0.5;
    } else if (id == 3) {
      n = normalize(p - S_GOLD.xyz); F0 = vec3(1.0, 0.78, 0.34);
    } else if (id == 4) {
      n = normalize(p - S_COPR.xyz); F0 = vec3(0.95, 0.64, 0.54);
    } else {
      n = normalize(p - S_STEEL.xyz); F0 = vec3(0.55, 0.62, 0.92);
    }
    col = specMC(p, n, v, F0, rough);
    if (id == 1) {
      float sunVis = occl(p + n * 0.003, SUN) ? 0.0 : 1.0;
      float sunNL = max(dot(n, SUN), 0.0);
      col += diffAlb * (vec3(1.0, 0.88, 0.7) * 3.0 * sunNL * sunVis + vec3(0.25, 0.3, 0.42));
    }
  }
  vec3 outc = finish(col);
  vec2 q0 = vUv - 0.5;
  outc *= 1.0 - 0.3 * dot(q0, q0);

  if (uXray > 0.5) {
    outc *= 0.62;
    float ang = 0.75;
    vec2 pp = (vUv - vec2(0.835, 0.3));
    pp.x *= uAspect;
    pp /= 0.2;
    if (abs(pp.x) < 1.22 && pp.y > -0.28 && pp.y < 1.2) {
      float a = max(uRough * uRough, 0.003);
      float a2 = a * a;
      vec3 Vl = vec3(-sin(ang), 0.0, cos(ang));
      vec3 pc = vec3(0.015, 0.02, 0.035);
      float r = length(pp);
      if (pp.y > 0.0 && r < 1.0) {
        vec3 l = vec3(pp.x, 0.0, pp.y) / r;
        float tt = 0.3;
        if (uOn > 0.5) {
          vec3 H = normalize(Vl + l);
          float dd = H.z * H.z * (a2 - 1.0) + 1.0;
          float pdf = g1(Vl.z, a2) * (a2 / (PI * dd * dd)) / (4.0 * Vl.z);
          float dp = a2 / (PI * a2 * a2);
          float pk = g1(Vl.z, a2) * dp / (4.0 * Vl.z);
          tt = log(1.0 + pdf * 2.0) / log(1.0 + pk * 2.0);
        }
        pc = mix(pc, heat(tt), 0.9);
      }
      float ring = (1.0 - smoothstep(0.008, 0.016, abs(r - 1.0))) * step(-0.02, pp.y);
      pc = mix(pc, vec3(0.9), ring);
      pc = mix(pc, vec3(0.5, 0.55, 0.65), 1.0 - smoothstep(0.006, 0.012, abs(pp.y)));
      vec2 R2 = vec2(sin(ang), cos(ang));
      pc = mix(pc, vec3(0.2, 0.9, 1.0), 1.0 - smoothstep(0.008, 0.016, segD(pp, vec2(0.0), R2)));
      pc = mix(pc, vec3(1.0, 0.3, 0.8), 1.0 - smoothstep(0.008, 0.016, segD(pp, vec2(0.0), vec2(-sin(ang), cos(ang)))));
      for (int i = 0; i < 32; i++) {
        if (float(i) >= uN) break;
        float u1 = hash12(vec2(float(i) * 3.71, uFrame * 0.37));
        float u2 = hash12(vec2(float(i) * 5.13 + 9.0, uFrame * 0.61));
        vec3 Ll;
        if (uOn > 0.5) {
          Ll = reflect(-Vl, sampleVNDF(Vl, a, u1, u2));
        } else {
          float sz = sqrt(max(0.0, 1.0 - u1 * u1));
          Ll = vec3(sz * cos(6.2831853 * u2), sz * sin(6.2831853 * u2), u1);
        }
        if (Ll.z > 0.0) {
          pc = mix(pc, vec3(1.0), 1.0 - smoothstep(0.03, 0.05, length(pp - vec2(Ll.x, Ll.z))));
        }
      }
      outc = pc;
    }
  }
  gl_FragColor = vec4(outc, 1.0);
}
`;

function setupImportance(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const kit = createKit();
  ownLighting(ctx);
  const fs = createFullscreen(ctx, kit, IS_FRAG, {
    uN: { value: 8 },
    uRough: { value: 0.16 },
  });
  let time = 0;
  let frame = 0;
  return {
    update: (t) => {
      time = t;
      const s = ctx.getState();
      const n = Math.round(s.params.samples ?? 8);
      const rough = s.params.roughness ?? 0.16;
      fs.u.uOn.value = s.enabled ? 1 : 0;
      fs.u.uXray.value = s.xray ? 1 : 0;
      fs.u.uN.value = n;
      fs.u.uRough.value = rough;
      const varCut = Math.round((1 - (0.06 + rough * 0.3)) * 100);
      return s.enabled ? `GGX IMPORTANCE · N=${n} · VAR −${varCut}%` : `UNIFORM HEMISPHERE · N=${n} · NOISY`;
    },
    renderFrame: () => {
      frame++;
      fs.u.uFrame.value = frame;
      fs.draw(time);
    },
    dispose: () => kit.disposeAll(),
  };
}

/* ═══════════════════════ 3. NEXT-EVENT ESTIMATION ═══════════════════════ */

const NEE_FRAG = /* glsl */ `
uniform float uSize;
uniform float uSpp;

const float RW = 4.0;
const float RHT = 4.0;
const float LP_POWER = 70.0;
const vec3 LC = vec3(0.0, 3.998, -0.2);
const vec3 B1MIN = vec3(1.5, 0.0, -1.0);
const vec3 B1MAX = vec3(2.2, 2.1, -0.3);
const vec3 B2MIN = vec3(-2.5, 0.0, 0.4);
const vec3 B2MAX = vec3(-1.5, 0.9, 1.4);
const vec4 SPH = vec4(0.0, 0.75, 0.0, 0.75);

struct Hit { float t; int id; vec3 n; vec3 alb; };

vec3 stone(vec3 p, vec3 n) {
  vec2 uv = abs(n.y) > 0.5 ? p.xz : (abs(n.x) > 0.5 ? p.zy : p.xy);
  vec2 g = abs(fract(uv * 0.75) - 0.5);
  float line = smoothstep(0.455, 0.5, max(g.x, g.y));
  float v = vnoise(vec3(uv * 3.0, 1.0));
  return mix(vec3(0.58, 0.52, 0.45), vec3(0.40, 0.37, 0.34), v * 0.7) * (1.0 - 0.55 * line);
}
void boxHit(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, inout Hit h) {
  vec2 ti = boxI(ro, rd, bmin, bmax);
  if (ti.x > 1e-3 && ti.x < ti.y && ti.x < h.t) {
    vec3 p = ro + rd * ti.x;
    vec3 c = 0.5 * (bmin + bmax);
    vec3 e = 0.5 * (bmax - bmin);
    vec3 q = (p - c) / e;
    vec3 aq = abs(q);
    vec3 nn = aq.x > aq.y && aq.x > aq.z ? vec3(sign(q.x), 0.0, 0.0)
            : (aq.y > aq.z ? vec3(0.0, sign(q.y), 0.0) : vec3(0.0, 0.0, sign(q.z)));
    h.t = ti.x; h.id = 1; h.n = nn; h.alb = stone(p, nn) * vec3(0.95, 0.9, 0.85);
  }
}
void sphHit(vec3 ro, vec3 rd, inout Hit h) {
  vec3 oc = ro - SPH.xyz;
  float b = dot(oc, rd);
  float d = b * b - (dot(oc, oc) - SPH.w * SPH.w);
  if (d < 0.0) return;
  float t = -b - sqrt(d);
  if (t > 1e-3 && t < h.t) { h.t = t; h.id = 1; h.n = normalize(oc + rd * t); h.alb = vec3(0.62, 0.6, 0.66); }
}
void intersect(vec3 ro, vec3 rd, out Hit h) {
  h.t = 1e9; h.id = 0; h.n = vec3(0.0, 1.0, 0.0); h.alb = vec3(0.5);
  float tx = rd.x > 0.0 ? (RW - ro.x) / rd.x : (-RW - ro.x) / rd.x;
  float tz = rd.z > 0.0 ? (RW - ro.z) / rd.z : (-RW - ro.z) / rd.z;
  float ty = rd.y > 0.0 ? (RHT - ro.y) / rd.y : (0.0 - ro.y) / rd.y;
  if (abs(rd.x) < 1e-6) tx = 1e9;
  if (abs(rd.z) < 1e-6) tz = 1e9;
  if (abs(rd.y) < 1e-6) ty = 1e9;
  float t = min(tx, min(tz, ty));
  vec3 p = ro + rd * t;
  vec3 n;
  if (t == tx) n = vec3(-sign(rd.x), 0.0, 0.0);
  else if (t == tz) n = vec3(0.0, 0.0, -sign(rd.z));
  else n = vec3(0.0, -sign(rd.y), 0.0);
  h.t = t; h.id = 1; h.n = n; h.alb = stone(p, n);
  if (t == ty && rd.y < 0.0) h.alb *= 0.8;
  if (t == ty && rd.y > 0.0) {
    h.alb = vec3(0.22, 0.2, 0.19);
    if (abs(p.x - LC.x) < 0.5 * uSize && abs(p.z - LC.z) < 0.5 * uSize) h.id = 2;
  }
  boxHit(ro, rd, B1MIN, B1MAX, h);
  boxHit(ro, rd, B2MIN, B2MAX, h);
  sphHit(ro, rd, h);
}
bool occludedN(vec3 ro, vec3 rd, float tmax) {
  Hit h;
  h.t = tmax; h.id = 0; h.n = vec3(0.0); h.alb = vec3(0.0);
  boxHit(ro, rd, B1MIN, B1MAX, h);
  boxHit(ro, rd, B2MIN, B2MAX, h);
  sphHit(ro, rd, h);
  return h.id != 0;
}

float gXrWl;
float gXrVis;
float gXrBsdfHit;

vec3 pathTrace(vec3 ro, vec3 rd, bool first) {
  float area = uSize * uSize;
  float Le = LP_POWER / area;
  bool nee = uOn > 0.5;
  vec3 L = vec3(0.0);
  vec3 thr = vec3(1.0);
  float pdfBPrev = 1.0;
  for (int b = 0; b < 4; b++) {
    Hit h;
    intersect(ro, rd, h);
    if (h.id == 2) {
      if (b == 0) {
        L += thr * Le;
      } else if (!nee) {
        L += thr * Le;
        if (first && b == 1) gXrBsdfHit = 1.0;
      } else {
        float cosL = max(rd.y, 1e-3);
        float pdfL = h.t * h.t / (area * cosL);
        float w = pdfBPrev * pdfBPrev / (pdfBPrev * pdfBPrev + pdfL * pdfL);
        L += thr * Le * w;
      }
      break;
    }
    vec3 p = ro + rd * h.t;
    vec3 n = h.n;
    vec3 alb = h.alb;
    L += thr * alb * 0.006;
    if (nee) {
      vec3 lp = LC + vec3((rnd() - 0.5) * uSize, 0.0, (rnd() - 0.5) * uSize);
      vec3 d = lp - p;
      float d2 = dot(d, d);
      float dist = sqrt(d2);
      vec3 l = d / dist;
      float cosS = dot(n, l);
      float cosL = l.y;
      bool vis = false;
      float wl = 0.0;
      if (cosS > 0.0 && cosL > 0.0) {
        vis = !occludedN(p + n * 0.003, l, dist - 0.01);
        float pdfL = d2 / (area * cosL);
        float pdfB = cosS / PI;
        wl = pdfL * pdfL / (pdfL * pdfL + pdfB * pdfB);
        if (vis) L += thr * alb / PI * Le * cosS / pdfL * wl;
      }
      if (first && b == 0) { gXrVis = vis ? 1.0 : 0.0; gXrWl = wl; }
    }
    vec3 nd = cosHemi(n);
    pdfBPrev = max(dot(n, nd), 1e-3) / PI;
    thr *= alb;
    ro = p + n * 0.003;
    rd = nd;
  }
  return L;
}

void main() {
  rngInit();
  vec3 ro = camPos();
  vec3 rd = camRayUv(vUv);
  vec3 col = vec3(0.0);
  gXrWl = 0.0; gXrVis = -1.0; gXrBsdfHit = 0.0;
  float xrAcc = 0.0;
  for (int s = 0; s < 16; s++) {
    if (float(s) >= uSpp) break;
    gXrBsdfHit = 0.0;
    col += pathTrace(ro, rd, true);
    xrAcc += gXrBsdfHit;
  }
  col /= uSpp;
  vec3 outc = finish(col);
  Hit h0;
  intersect(ro, rd, h0);
  if (uXray > 0.5) {
    if (h0.id == 2) {
      outc = vec3(1.0);
    } else if (uOn > 0.5) {
      vec3 tint = gXrVis > 0.5 ? vec3(0.1, 0.9, 1.0) : vec3(1.0, 0.15, 0.12);
      outc = mix(outc * 0.3, tint * (0.25 + 0.75 * clamp(gXrWl, 0.0, 1.0)), 0.78);
    } else {
      float f = clamp(xrAcc / uSpp * 4.0, 0.0, 1.0);
      outc = mix(outc * 0.28, vec3(1.0, 0.9, 0.1), f);
    }
  }
  vec2 q = vUv - 0.5;
  outc *= 1.0 - 0.3 * dot(q, q);
  gl_FragColor = vec4(outc, 1.0);
}
`;

function setupNEE(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const kit = createKit();
  ownLighting(ctx);
  ctx.camera.fov = 65;
  ctx.camera.updateProjectionMatrix();
  const fs = createFullscreen(ctx, kit, NEE_FRAG, {
    uSize: { value: 0.25 },
    uSpp: { value: 4 },
  });
  const timeRef = { t: 0 };
  let frame = 0;
  return {
    autoOrbit: false,
    placeCamera: roomCamera(ctx, new THREE.Vector3(0, 1.2, 0), 0.6, 0.1, 3.4, timeRef),
    update: (t) => {
      timeRef.t = t;
      const s = ctx.getState();
      const size = s.params.lightSize ?? 0.25;
      const spp = Math.round(s.params.spp ?? 4);
      fs.u.uOn.value = s.enabled ? 1 : 0;
      fs.u.uXray.value = s.xray ? 1 : 0;
      fs.u.uSize.value = size;
      fs.u.uSpp.value = spp;
      return s.enabled
        ? `NEE ON · DIRECT SHADOW RAYS · CLEAN · ${spp} SPP · LIGHT ${size.toFixed(2)}m`
        : `BSDF ONLY · TINY LIGHT MISSED · FIREFLIES · ${spp} SPP`;
    },
    renderFrame: () => {
      frame++;
      fs.u.uFrame.value = frame;
      fs.draw(timeRef.t);
    },
    dispose: () => kit.disposeAll(),
  };
}

/* ═══════════════════════ 4. RUSSIAN ROULETTE ═══════════════════════ */

const RR_FRAG = /* glsl */ `
uniform float uSurv;
uniform float uDepth;

const vec3 RMIN = vec3(-2.5, 0.0, -3.0);
const vec3 RMAX = vec3(2.5, 5.0, 3.0);
const vec3 LC = vec3(0.0, 4.998, -0.2);
const float LH = 0.7;
const float LE = 16.0;
const vec3 B1MIN = vec3(-1.6, 0.0, -2.1);
const vec3 B1MAX = vec3(-0.4, 2.6, -0.9);
const vec3 B2MIN = vec3(0.5, 0.0, -0.6);
const vec3 B2MAX = vec3(1.7, 1.2, 0.6);
const vec4 SPH = vec4(-0.2, 0.55, 1.0, 0.55);

struct Hit { float t; int id; vec3 n; vec3 alb; };

void boxHit(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, vec3 alb, inout Hit h) {
  vec2 ti = boxI(ro, rd, bmin, bmax);
  if (ti.x > 1e-3 && ti.x < ti.y && ti.x < h.t) {
    vec3 p = ro + rd * ti.x;
    vec3 c = 0.5 * (bmin + bmax);
    vec3 e = 0.5 * (bmax - bmin);
    vec3 q = (p - c) / e;
    vec3 aq = abs(q);
    vec3 nn = aq.x > aq.y && aq.x > aq.z ? vec3(sign(q.x), 0.0, 0.0)
            : (aq.y > aq.z ? vec3(0.0, sign(q.y), 0.0) : vec3(0.0, 0.0, sign(q.z)));
    h.t = ti.x; h.id = 1; h.n = nn; h.alb = alb;
  }
}
void sphHit(vec3 ro, vec3 rd, inout Hit h) {
  vec3 oc = ro - SPH.xyz;
  float b = dot(oc, rd);
  float d = b * b - (dot(oc, oc) - SPH.w * SPH.w);
  if (d < 0.0) return;
  float t = -b - sqrt(d);
  if (t > 1e-3 && t < h.t) { h.t = t; h.id = 1; h.n = normalize(oc + rd * t); h.alb = vec3(0.85, 0.84, 0.82); }
}
void intersect(vec3 ro, vec3 rd, out Hit h) {
  h.t = 1e9; h.id = 0; h.n = vec3(0.0, 1.0, 0.0); h.alb = vec3(0.8);
  vec3 safe = mix(rd, vec3(1e-6), lessThan(abs(rd), vec3(1e-6)));
  vec3 tmaxv = mix((RMIN - ro) / safe, (RMAX - ro) / safe, greaterThan(safe, vec3(0.0)));
  float t = min(tmaxv.x, min(tmaxv.y, tmaxv.z));
  vec3 p = ro + rd * t;
  vec3 n;
  vec3 alb = vec3(0.90, 0.89, 0.86);
  if (t == tmaxv.x) {
    n = vec3(-sign(safe.x), 0.0, 0.0);
    alb = safe.x < 0.0 ? vec3(0.95, 0.34, 0.28) : vec3(0.98, 0.60, 0.44);
  } else if (t == tmaxv.y) {
    n = vec3(0.0, -sign(safe.y), 0.0);
  } else {
    n = vec3(0.0, 0.0, -sign(safe.z));
  }
  h.t = t; h.id = 1; h.n = n; h.alb = alb;
  if (t == tmaxv.y && safe.y > 0.0 && abs(p.x - LC.x) < LH && abs(p.z - LC.z) < LH) h.id = 2;
  boxHit(ro, rd, B1MIN, B1MAX, vec3(0.86, 0.85, 0.82), h);
  boxHit(ro, rd, B2MIN, B2MAX, vec3(0.96, 0.52, 0.40), h);
  sphHit(ro, rd, h);
}
bool occludedR(vec3 ro, vec3 rd, float tmax) {
  Hit h;
  h.t = tmax; h.id = 0; h.n = vec3(0.0); h.alb = vec3(0.0);
  boxHit(ro, rd, B1MIN, B1MAX, vec3(0.0), h);
  boxHit(ro, rd, B2MIN, B2MAX, vec3(0.0), h);
  sphHit(ro, rd, h);
  return h.id != 0;
}

vec3 pathRR(vec3 ro, vec3 rd, out float len) {
  float area = 4.0 * LH * LH;
  vec3 L = vec3(0.0);
  vec3 thr = vec3(1.0);
  bool rr = uOn > 0.5;
  int lim = rr ? int(uDepth) : 2;
  len = 0.0;
  for (int b = 0; b < 10; b++) {
    if (b >= lim) break;
    Hit h;
    intersect(ro, rd, h);
    if (h.id == 2) { if (b == 0) L += thr * LE; break; }
    vec3 p = ro + rd * h.t;
    vec3 n = h.n;
    len += 1.0;
    // next-event estimation (direct light at every vertex)
    vec3 lp = LC + vec3((rnd() * 2.0 - 1.0) * LH, 0.0, (rnd() * 2.0 - 1.0) * LH);
    vec3 d = lp - p;
    float d2 = dot(d, d);
    float dist = sqrt(d2);
    vec3 l = d / dist;
    float cosS = dot(n, l);
    float cosL = l.y;
    if (cosS > 0.0 && cosL > 0.0 && !occludedR(p + n * 0.003, l, dist - 0.01)) {
      L += thr * h.alb / PI * LE * cosS * cosL * area / d2;
    }
    if (b + 1 >= lim) break;
    thr *= h.alb;
    if (rr && b + 1 >= 2) {
      // Russian roulette: survive with q = min(q_max, throughput); weight survivors by 1/q
      float q = clamp(max(thr.r, max(thr.g, thr.b)), 0.05, uSurv);
      if (rnd() > q) break;
      thr /= q;
    }
    ro = p + n * 0.003;
    rd = cosHemi(n);
  }
  return L;
}

vec3 depthCol(float d) {
  vec3 c = vec3(0.12, 0.3, 1.0);
  c = mix(c, vec3(0.18, 0.9, 0.3), smoothstep(2.0, 3.0, d));
  c = mix(c, vec3(1.0, 0.9, 0.2), smoothstep(4.0, 5.0, d));
  c = mix(c, vec3(1.0, 0.18, 0.1), smoothstep(6.0, 8.0, d));
  return c;
}

void main() {
  rngInit();
  vec3 ro = camPos();
  vec3 rd = camRayUv(vUv);
  vec3 col = vec3(0.0);
  float lenSum = 0.0;
  for (int s = 0; s < 4; s++) {
    float len;
    col += pathRR(ro, rd, len);
    lenSum += len;
  }
  col *= 0.25;
  float lenAvg = lenSum * 0.25;
  vec3 outc = finish(col);
  if (uXray > 0.5) {
    vec3 dc = depthCol(lenAvg);
    float l = luma(outc);
    outc = lenAvg < 0.5 ? vec3(1.0) : mix(outc * 0.3, dc * (0.45 + 0.55 * clamp(l * 1.6, 0.0, 1.0)), 0.8);
  }
  vec2 q = vUv - 0.5;
  outc *= 1.0 - 0.3 * dot(q, q);
  gl_FragColor = vec4(outc, 1.0);
}
`;

/** Expected path length (vertices) and energy bookkeeping for a mean albedo `a`. */
function rrStats(surv: number, depth: number, a = 0.7) {
  let len = 0;
  let prob = 1;
  let thr = 1;
  for (let k = 1; k <= depth; k++) {
    len += prob;
    if (k >= depth) break;
    thr *= a;
    if (k >= 2) {
      const q = Math.min(Math.max(thr, 0.05), surv);
      prob *= q;
      thr /= q;
    }
  }
  const rayCut = Math.round((1 - len / depth) * 100);
  const energyLoss = Math.round((1 - (1 - a * a) / (1 - Math.pow(a, depth))) * 100);
  return { len, rayCut, energyLoss };
}

function setupRR(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const kit = createKit();
  ownLighting(ctx);
  ctx.camera.fov = 70;
  ctx.camera.updateProjectionMatrix();
  const fs = createFullscreen(ctx, kit, RR_FRAG, {
    uSurv: { value: 0.75 },
    uDepth: { value: 8 },
  });
  const timeRef = { t: 0 };
  let frame = 0;
  return {
    autoOrbit: false,
    placeCamera: roomCamera(ctx, new THREE.Vector3(0, 2.4, 0), 0.5, 0.08, 2.7, timeRef),
    update: (t) => {
      timeRef.t = t;
      const s = ctx.getState();
      const surv = s.params.survival ?? 0.75;
      const depth = Math.round(s.params.maxDepth ?? 8);
      fs.u.uOn.value = s.enabled ? 1 : 0;
      fs.u.uXray.value = s.xray ? 1 : 0;
      fs.u.uSurv.value = surv;
      fs.u.uDepth.value = depth;
      const st = rrStats(surv, depth);
      return s.enabled
        ? `RR UNBIASED · AVG ${st.len.toFixed(1)} BOUNCES · −${st.rayCut}% RAYS`
        : `HARD CUTOFF · ENERGY BIASED · MAX 2 BOUNCES · −${st.energyLoss}% ENERGY`;
    },
    renderFrame: () => {
      frame++;
      fs.u.uFrame.value = frame;
      fs.draw(timeRef.t);
    },
    dispose: () => kit.disposeAll(),
  };
}

/* ───────────────────────────── registration ───────────────────────────── */

registerDiorama3DScene('restir-di-gi', {
  meta: {
    code: 'SCENE · ReSTIR DI / GI',
    title: '64-LANTERN NIGHT GALLERY',
    hint: 'Drag to orbit — OFF picks 1 random light per pixel (fireflies); ON resamples 64 lights via reservoirs; X-Ray shows M_eff + chosen light IDs',
    accent: '#FACC15',
  },
  orbit: { radius: 11, targetY: 1.1, theta: 1.0, phi: 1.2 },
  setup: setupReSTIR,
});

registerDiorama3DScene('importance-sampling', {
  meta: {
    code: 'SCENE · IMPORTANCE SAMPLING',
    title: 'GOLD SCULPTURE ON CHROME PLINTH',
    hint: 'Drag to orbit — same N samples: uniform hemisphere is salt-and-pepper, GGX VNDF sampling is razor clean; X-Ray opens the lobe inset',
    accent: '#FACC15',
  },
  orbit: { radius: 6.0, targetY: 1.0, theta: 0.9, phi: 1.3 },
  setup: setupImportance,
});

registerDiorama3DScene('next-event-estimation', {
  meta: {
    code: 'SCENE · NEXT-EVENT ESTIMATION',
    title: 'STONE CHAMBER · TINY SKYLIGHT',
    hint: 'Drag to look around — OFF waits for random rays to find the tiny light; ON fires an explicit shadow ray every hit (X-Ray: cyan = lit, red = blocked)',
    accent: '#FACC15',
  },
  orbit: { radius: 3.3, targetY: 1.2, theta: Math.PI / 2, phi: 1.45 },
  setup: setupNEE,
});

registerDiorama3DScene('russian-roulette', {
  meta: {
    code: 'SCENE · RUSSIAN ROULETTE',
    title: 'CORAL BOUNCE CHAMBER',
    hint: 'Drag to look around — OFF chops paths at 2 bounces (dark, biased); ON terminates unbiasedly with 1/q weighting (X-Ray: path depth heatmap)',
    accent: '#FACC15',
  },
  orbit: { radius: 2.6, targetY: 2.4, theta: Math.PI / 2, phi: Math.PI / 2 },
  setup: setupRR,
});
