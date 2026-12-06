/**
 * Wave 17 — World 03 Reflections & Sky/Volumetrics concepts (modular batch):
 *   ray-traced-reflections · glossy-reflections ·
 *   hybrid-reflections-screen-space-ray-traced-probe-fallback ·
 *   volumetric-fog-froxels · participating-media
 *
 * Every scene renders a full-screen analytic shader (real ray tracing / ray marching of a small
 * analytic scene) driven by the orbit camera, registers itself through the diorama registry and
 * owns (and disposes) all extra GPU resources it creates.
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
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FS_PRELUDE = /* glsl */ `
precision highp float;
uniform mat4 uCamWorld;
uniform mat4 uProjInv;
uniform mat4 uViewProj;
uniform float uTime;
in vec2 vUv;
layout(location = 0) out vec4 _fragColor;
#define gl_FragColor _fragColor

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
vec3 finish(vec3 c) { return pow(aces(c), vec3(1.0 / 2.2)); }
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
`;

interface Fullscreen {
  mat: THREE.ShaderMaterial;
  u: Record<string, THREE.IUniform>;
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
        uViewProj: { value: viewProj },
        uTime: { value: 0 },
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
    draw(time, target = null) {
      camera.updateMatrixWorld();
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      mat.uniforms.uTime.value = time;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(quadScene, quadCam);
      renderer.setRenderTarget(null);
    },
  };
}

/** Yaw-limited camera that orbits a pivot (keeps the camera inside an enclosed room). */
function yawCamera(
  ctx: Diorama3DSceneContext,
  pivot: THREE.Vector3,
  maxYaw: number,
  swayAmp: number,
  timeRef: { t: number }
) {
  return () => {
    const o = ctx.orbit;
    const yaw =
      THREE.MathUtils.clamp(o.theta - Math.PI / 2, -maxYaw, maxYaw) + Math.sin(timeRef.t * 0.21) * swayAmp;
    const horiz = Math.sin(o.phi) * o.radius;
    ctx.camera.position.set(
      pivot.x + Math.sin(yaw) * horiz,
      pivot.y + Math.cos(o.phi) * o.radius,
      pivot.z + Math.cos(yaw) * horiz
    );
    ctx.camera.lookAt(pivot);
  };
}

/* ═══════════════════════ 1. RAY-TRACED REFLECTIONS ═══════════════════════ */

const RT_FRAG = /* glsl */ `
uniform float uOn;
uniform float uRefl;
uniform float uRough;
uniform float uXray;

const float RH = 6.0;
const float RXZ = 9.0;
const float PR = 0.28;
const float PH = 4.6;

vec3 pillarPos(int i) {
  float a = float(i) * 0.7853982 + 0.3927;
  return vec3(cos(a) * 6.4, 0.0, sin(a) * 6.4);
}
vec3 pillarCol(int i) {
  int k = i - (i / 5) * 5;
  if (k == 0) return vec3(0.10, 0.85, 1.00);
  if (k == 1) return vec3(1.00, 0.15, 0.70);
  if (k == 2) return vec3(1.00, 0.65, 0.10);
  if (k == 3) return vec3(0.35, 1.00, 0.30);
  return vec3(0.60, 0.30, 1.00);
}

struct Hit { float t; int id; vec3 n; int k; };

void hitSphere(vec3 ro, vec3 rd, vec3 c, float r, int id, int k, inout Hit h) {
  vec3 oc = ro - c;
  float b = dot(oc, rd);
  float cc = dot(oc, oc) - r * r;
  float d = b * b - cc;
  if (d < 0.0) return;
  float t = -b - sqrt(d);
  if (t > 1e-3 && t < h.t) { h.t = t; h.id = id; h.n = normalize(oc + rd * t); h.k = k; }
}
void hitPillar(vec3 ro, vec3 rd, int i, inout Hit h) {
  vec3 c = pillarPos(i);
  vec2 oc = ro.xz - c.xz;
  vec2 d = rd.xz;
  float a = dot(d, d);
  if (a < 1e-8) return;
  float b = dot(oc, d);
  float cc = dot(oc, oc) - PR * PR;
  float disc = b * b - a * cc;
  if (disc < 0.0) return;
  float t = (-b - sqrt(disc)) / a;
  if (t < 1e-3 || t >= h.t) return;
  float y = ro.y + rd.y * t;
  if (y < 0.0 || y > PH) return;
  h.t = t; h.id = 3; h.n = normalize(vec3(oc.x + d.x * t, 0.0, oc.y + d.y * t)); h.k = i;
}
void trace(vec3 ro, vec3 rd, out Hit h) {
  h.t = 1e9; h.id = 0; h.n = vec3(0.0, 1.0, 0.0); h.k = 0;
  if (rd.y < -1e-5) { float t = -ro.y / rd.y; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 1; h.n = vec3(0.0, 1.0, 0.0); } }
  if (rd.y > 1e-5) { float t = (RH - ro.y) / rd.y; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 7; h.n = vec3(0.0, -1.0, 0.0); } }
  if (abs(rd.x) > 1e-5) { float w = rd.x > 0.0 ? RXZ : -RXZ; float t = (w - ro.x) / rd.x; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 5; h.n = vec3(-sign(rd.x), 0.0, 0.0); } }
  if (abs(rd.z) > 1e-5) { float w = rd.z > 0.0 ? RXZ : -RXZ; float t = (w - ro.z) / rd.z; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 5; h.n = vec3(0.0, 0.0, -sign(rd.z)); } }
  hitSphere(ro, rd, vec3(0.0, 1.1, 0.0), 1.1, 2, 0, h);
  hitSphere(ro, rd, vec3(2.6, 0.5, 1.4), 0.5, 6, 0, h);
  hitSphere(ro, rd, vec3(-2.3, 0.38, -1.9), 0.38, 6, 1, h);
  hitSphere(ro, rd, vec3(-1.5, 0.3, 2.6), 0.3, 6, 2, h);
  for (int i = 0; i < 8; i++) hitPillar(ro, rd, i, h);
}

vec3 floorBase(vec3 p) {
  vec2 g = abs(fract(p.xz * 0.5) - 0.5);
  float line = smoothstep(0.485, 0.5, max(g.x, g.y));
  vec3 base = vec3(0.012, 0.013, 0.018) + line * vec3(0.02, 0.03, 0.045);
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 d = p - pillarPos(i);
    d.y = 0.0;
    glow += pillarCol(i) * 0.55 / (1.0 + dot(d, d) * 0.55);
  }
  return base + glow * 0.12;
}

vec3 shadeSurf(Hit h, vec3 p, vec3 rd) {
  if (h.id == 3) {
    float c = clamp(dot(h.n, -rd), 0.0, 1.0);
    vec3 col = pillarCol(h.k);
    return mix(col * 1.6, vec3(1.0), pow(c, 3.0) * 0.6) * 2.2;
  }
  if (h.id == 7) {
    float s = (1.0 - smoothstep(0.3, 0.45, abs(abs(p.x) - 2.5))) * step(abs(p.z), 7.0);
    return vec3(0.012, 0.013, 0.018) + vec3(1.0, 0.94, 0.82) * 4.0 * s;
  }
  if (h.id == 5) {
    bool xw = abs(h.n.x) > 0.5;
    float along = xw ? p.z : p.x;
    float s1 = 1.0 - smoothstep(0.0, 0.06, abs(p.y - 3.0));
    float s2 = 1.0 - smoothstep(0.0, 0.05, abs(p.y - 0.3));
    vec3 neon = xw ? vec3(0.10, 0.70, 1.0) : vec3(1.0, 0.20, 0.70);
    float g = smoothstep(0.46, 0.5, abs(fract(along * 0.25) - 0.5));
    return vec3(0.016, 0.018, 0.026) * (1.0 - 0.5 * g) + neon * (s1 * 1.6 + s2 * 0.9);
  }
  if (h.id == 6) {
    vec3 pc = h.k == 0 ? vec3(1.0, 0.6, 0.1) : (h.k == 1 ? vec3(1.0, 0.2, 0.7) : vec3(0.1, 0.8, 1.0));
    float up = 0.5 + 0.5 * h.n.y;
    return pc * (0.12 + 0.5 * up) + pc * pow(max(reflect(rd, h.n).y, 0.0), 6.0) * 0.8;
  }
  return vec3(0.0);
}

bool ssrVisible(vec3 p2) {
  vec4 cp = uViewProj * vec4(p2, 1.0);
  if (cp.w <= 0.05) return false;
  vec2 uv = cp.xy / cp.w * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return false;
  vec3 cpos = camPos();
  vec3 d = camRayUv(uv);
  Hit hp;
  trace(cpos, d, hp);
  return hp.t > length(p2 - cpos) - 0.08;
}

void main() {
  vec3 ro = camPos();
  vec3 rd = camRayUv(vUv);
  vec3 col = vec3(0.0);
  vec3 thr = vec3(1.0);
  bool refl0 = false;
  float off0 = -1.0;
  for (int b = 0; b < 3; b++) {
    Hit h;
    trace(ro, rd, h);
    vec3 p = ro + rd * h.t;
    if (h.id == 1 || h.id == 2) {
      float cs = clamp(dot(h.n, -rd), 0.0, 1.0);
      float fr = pow(1.0 - cs, 4.0);
      vec3 F;
      vec3 base;
      if (h.id == 1) {
        float f = uRefl * mix(0.55, 1.0, fr);
        F = vec3(f);
        base = floorBase(p) * (1.0 - f);
      } else {
        F = vec3(0.93, 0.96, 1.0) * mix(0.82, 1.0, fr);
        base = vec3(0.004);
      }
      if (b == 0) refl0 = true;
      col += thr * base;
      if (uOn < 0.5 && b >= 1) break;
      thr *= F;
      vec3 nn = h.n;
      if (uRough > 0.001) {
        vec3 j = hash33(vec3(gl_FragCoord.xy, float(b) + 1.0)) - 0.5;
        nn = normalize(h.n + uRough * 2.5 * j);
      }
      vec3 rr = reflect(rd, nn);
      float dn = dot(rr, h.n);
      if (dn < 0.02) rr = normalize(rr + h.n * (0.02 - dn));
      ro = p + h.n * 0.004;
      if (uOn < 0.5 || (uXray > 0.5 && b == 0)) {
        Hit h2;
        trace(ro, rr, h2);
        vec3 p2 = ro + rr * h2.t;
        bool vis = ssrVisible(p2);
        if (b == 0) off0 = vis ? 0.0 : 1.0;
        if (uOn < 0.5 && !vis) {
          col += thr * vec3(0.0, 0.0, 0.006);
          break;
        }
      }
      rd = rr;
      continue;
    }
    col += thr * shadeSurf(h, p, rd);
    break;
  }
  vec3 outc = finish(col);
  if (uXray > 0.5) {
    if (refl0) {
      vec3 tint = off0 > 0.5 ? vec3(0.10, 0.95, 1.0) : vec3(1.0);
      float l = luma(col);
      outc = mix(outc * 0.3, tint * (0.3 + 0.7 * clamp(l * 1.6, 0.0, 1.0)), 0.78);
    } else {
      outc *= 0.25;
    }
  }
  vec2 q = vUv - 0.5;
  outc *= 1.0 - 0.3 * dot(q, q);
  gl_FragColor = vec4(outc, 1.0);
}
`;

function setupRayTraced(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const kit = createKit();
  ownLighting(ctx);
  const fs = createFullscreen(ctx, kit, RT_FRAG, {
    uOn: { value: 1 },
    uRefl: { value: 0.9 },
    uRough: { value: 0.04 },
    uXray: { value: 0 },
  });
  let time = 0;
  return {
    update: (t) => {
      time = t;
      const s = ctx.getState();
      const refl = s.params.reflectivity ?? 0.9;
      const rough = s.params.roughness ?? 0.04;
      fs.u.uOn.value = s.enabled ? 1 : 0;
      fs.u.uRefl.value = refl;
      fs.u.uRough.value = rough;
      fs.u.uXray.value = s.xray ? 1 : 0;
      return `Off-Screen Hits ${s.enabled ? 'CAPTURED' : 'MISSING'} · Bounces ${s.enabled ? 2 : 1} · Method ${s.enabled ? 'RAY TRACED' : 'SCREEN SPACE'}`;
    },
    renderFrame: () => fs.draw(time),
    dispose: () => kit.disposeAll(),
  };
}

/* ═══════════════════════ 2. GLOSSY (CONTACT-HARDENING) REFLECTIONS ═══════════════════════ */

const GLOSSY_FRAG = /* glsl */ `
uniform float uOn;
uniform float uRough;
uniform float uStretch;
uniform float uXray;

const float TH = 4.4;
const float TR = 0.2;

float erfA(float x) {
  float x2 = x * x;
  float v = sqrt(max(1.0 - exp(-x2 * (1.2732395 + 0.147 * x2) / (1.0 + 0.147 * x2)), 0.0));
  return x < 0.0 ? -v : v;
}

vec3 totemEmit(float y) {
  if (y < 0.0 || y > TH) return vec3(0.0);
  float k = y / TH;
  vec3 c = mix(vec3(0.05, 0.85, 1.0), vec3(1.0, 0.15, 0.75), smoothstep(0.1, 0.95, k));
  float ring = 0.65 + 0.55 * pow(abs(sin(y * 8.0 + uTime * 0.8)), 6.0);
  return c * 2.4 * ring;
}
vec3 totemBlur(float y, float sv) {
  vec3 acc = vec3(0.0);
  float ws = 0.0;
  for (int i = -4; i <= 4; i++) {
    float u = float(i) * 0.5;
    float w = exp(-0.5 * u * u);
    acc += totemEmit(y + u * sv) * w;
    ws += w;
  }
  return acc / ws;
}

// Gaussian-blurred reflection of the vertical totem: lobe width grows with the ray's travel distance
vec3 reflectTotem(vec3 p, vec3 rd, float rough, float stretch, out float sigH) {
  vec3 r = vec3(rd.x, -rd.y, rd.z);
  float a = dot(r.xz, r.xz);
  float tc = a > 1e-6 ? -dot(p.xz, r.xz) / a : -1.0;
  float s = tc > 0.0 ? tc : length(p.xz);
  float graze = mix(1.0, 3.0, pow(1.0 - clamp(-rd.y, 0.0, 1.0), 2.0));
  sigH = max(rough * 0.55 * s, 0.003);
  float sigV = sigH * stretch * graze;
  if (tc <= 0.0) return vec3(0.0);
  vec2 q = p.xz + r.xz * tc;
  float b = length(q);
  float y = r.y * tc;
  float sg = sigH * 1.41421356;
  float cov = 0.5 * (erfA((TR - b) / sg) + erfA((TR + b) / sg));
  return totemBlur(y, sigV) * cov;
}

vec3 envRefl(vec3 r, float rough) {
  float hz = exp(-abs(r.y) * 7.0);
  vec3 c = vec3(0.004, 0.006, 0.012) + vec3(0.02, 0.05, 0.10) * hz;
  vec3 sb = normalize(vec3(-0.35, 1.0, -0.45));
  float w = 0.10 + rough * 1.2;
  float d = distance(r, sb);
  float e = min(1.0, (0.12 / w) * (0.12 / w));
  c += vec3(1.0, 0.96, 0.9) * 1.1 * exp(-d * d / (w * w)) * e;
  return c;
}

vec3 backdrop(vec3 rd) {
  return vec3(0.006, 0.008, 0.016) + vec3(0.02, 0.045, 0.10) * exp(-abs(rd.y) * 8.0);
}

void main() {
  vec3 ro = camPos();
  vec3 rd = camRayUv(vUv);

  float tFloor = rd.y < -1e-4 ? -ro.y / rd.y : 1e9;
  float tCyl = 1e9;
  vec2 oc = ro.xz;
  vec2 d2 = rd.xz;
  float a = dot(d2, d2);
  float tStar = -1.0;
  if (a > 1e-8) {
    float b = dot(oc, d2);
    float cc = dot(oc, oc) - TR * TR;
    float disc = b * b - a * cc;
    if (disc > 0.0) {
      float t = (-b - sqrt(disc)) / a;
      float y = ro.y + rd.y * t;
      if (t > 0.0 && y > 0.0 && y < TH) tCyl = t;
    }
    tStar = -b / a;
  }
  float tCap = 1e9;
  if (rd.y < -1e-4) {
    float t = (TH - ro.y) / rd.y;
    if (t > 0.0) {
      vec3 pc = ro + rd * t;
      if (length(pc.xz) < TR) tCap = t;
    }
  }
  float tHit = min(min(tFloor, tCyl), tCap);

  vec3 col = backdrop(rd);
  bool isFloor = false;
  float coneW = 0.0;
  if (tCyl <= tHit) {
    vec3 p = ro + rd * tCyl;
    vec3 n = normalize(vec3(p.x, 0.0, p.z));
    float c = clamp(dot(n, -rd), 0.0, 1.0);
    col = mix(totemEmit(p.y), vec3(1.0), 0.35 * c * c) * (0.6 + 0.4 * c);
  } else if (tCap <= tHit) {
    col = vec3(1.0, 0.85, 0.95) * 2.4;
  } else if (tFloor < 1e8) {
    isFloor = true;
    vec3 p = ro + rd * tFloor;
    float cs = clamp(-rd.y, 0.0, 1.0);
    float fr = pow(1.0 - cs, 5.0);
    float F = 0.16 + 0.84 * fr;
    float rough = uOn > 0.5 ? uRough : 0.0;
    float stretch = uOn > 0.5 ? uStretch : 1.0;
    float sigH;
    vec3 rv = vec3(rd.x, -rd.y, rd.z);
    vec3 refl = reflectTotem(p, rd, rough, stretch, sigH) + envRefl(rv, rough);
    float pool = exp(-length(p.xz) * 0.5);
    float vein = vnoise(vec3(p.xz * 1.3, 0.0)) * 0.5 + vnoise(vec3(p.xz * 4.0, 1.0)) * 0.25;
    vec2 gp = abs(fract(p.xz * 0.4) - 0.5);
    float seam = smoothstep(0.485, 0.5, max(gp.x, gp.y));
    vec3 diff = (vec3(0.010, 0.011, 0.014) + mix(vec3(0.05, 0.4, 0.6), vec3(0.6, 0.12, 0.5), 0.4) * 0.28 * pool) * (0.7 + 0.8 * vein);
    diff *= 1.0 - 0.6 * seam;
    col = diff * (1.0 - F) + refl * F;
    float fd = 1.0 - exp(-tFloor * 0.035);
    col = mix(col, backdrop(rd), fd);
    coneW = clamp(sigH / 0.7, 0.0, 1.0);
  }

  // neon halo around the totem
  if (tStar > 0.0 && tStar < tHit) {
    vec2 q = ro.xz + rd.xz * tStar;
    float bb = dot(q, q);
    float y = ro.y + rd.y * tStar;
    col += totemEmit(clamp(y, 0.0, TH)) * 0.22 * exp(-bb / 0.35) * smoothstep(-0.2, 0.3, y);
  }

  vec3 outc = finish(col);
  if (uXray > 0.5) {
    if (isFloor) {
      vec3 ramp = mix(vec3(0.10, 0.95, 1.0), vec3(1.0, 0.20, 0.80), smoothstep(0.0, 1.0, coneW));
      float ln = smoothstep(0.44, 0.5, abs(fract(coneW * 8.0) - 0.5));
      outc = mix(outc * 0.3, ramp, 0.55) + ln * 0.25;
    }
    if (vUv.y < 0.035 && vUv.x > 0.3 && vUv.x < 0.7) {
      float u = (vUv.x - 0.3) / 0.4;
      outc = mix(vec3(0.10, 0.95, 1.0), vec3(1.0, 0.20, 0.80), u);
    }
  }
  vec2 qq = vUv - 0.5;
  outc *= 1.0 - 0.3 * dot(qq, qq);
  gl_FragColor = vec4(outc, 1.0);
}
`;

function setupGlossy(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const kit = createKit();
  ownLighting(ctx);
  const fs = createFullscreen(ctx, kit, GLOSSY_FRAG, {
    uOn: { value: 1 },
    uRough: { value: 0.18 },
    uStretch: { value: 1.2 },
    uXray: { value: 0 },
  });
  let time = 0;
  return {
    update: (t) => {
      time = t;
      const s = ctx.getState();
      const rough = s.params.roughness ?? 0.18;
      const stretch = s.params.stretch ?? 1.2;
      fs.u.uOn.value = s.enabled ? 1 : 0;
      fs.u.uRough.value = rough;
      fs.u.uStretch.value = stretch;
      fs.u.uXray.value = s.xray ? 1 : 0;
      // far lobe width in screen pixels (FWHM of the 6 m reflection lobe at grazing view)
      const canvasH = ctx.renderer.domElement.clientHeight || 600;
      const camDist = Math.max(ctx.camera.position.length(), 1);
      const fov = THREE.MathUtils.degToRad(ctx.camera.fov);
      const pxPerM = canvasH / (2 * Math.tan(fov / 2) * camDist);
      const farPx = 2.355 * rough * 0.55 * 6 * stretch * 1.8 * pxPerM;
      if (!s.enabled) return `Mirror OFF · Roughness 0.00 · Contact Blur 0px · Far Spread 0px (razor-sharp at every distance)`;
      return `Roughness ${rough.toFixed(2)} · Contact Blur 0px · Far Spread ${Math.round(farPx)}px · Stretch ${stretch.toFixed(2)}×`;
    },
    renderFrame: () => fs.draw(time),
    dispose: () => kit.disposeAll(),
  };
}

/* ═══════════════════════ 3. HYBRID REFLECTIONS (SSR + RT + PROBE) ═══════════════════════ */

const HYBRID_FRAG = /* glsl */ `
uniform float uOn;
uniform float uCutout;
uniform float uConf;
uniform float uXray;
uniform float uTierOut;

const float HY = 5.2;
const float HX = 6.0;
const float ZB = 7.5;
const float ZF = -18.0;
const float PR = 0.22;
const float PH = 4.7;
const vec3 PROBE = vec3(0.0, 1.4, -4.0);

vec3 pil(int i) {
  int row = i / 2;
  float sx = (i - row * 2) == 0 ? -1.0 : 1.0;
  return vec3(sx * 3.4, 0.0, 3.0 - float(row) * 5.0);
}
vec3 pilCol(int i) {
  return (i - (i / 2) * 2) == 0 ? vec3(0.10, 0.85, 1.0) : vec3(1.0, 0.18, 0.75);
}

struct Hit { float t; int id; vec3 n; int k; };

void hitPillar(vec3 ro, vec3 rd, int i, inout Hit h) {
  vec3 c = pil(i);
  vec2 oc = ro.xz - c.xz;
  vec2 d = rd.xz;
  float a = dot(d, d);
  if (a < 1e-8) return;
  float b = dot(oc, d);
  float cc = dot(oc, oc) - PR * PR;
  float disc = b * b - a * cc;
  if (disc < 0.0) return;
  float t = (-b - sqrt(disc)) / a;
  if (t < 1e-3 || t >= h.t) return;
  float y = ro.y + rd.y * t;
  if (y < 0.0 || y > PH) return;
  h.t = t; h.id = 3; h.n = normalize(vec3(oc.x + d.x * t, 0.0, oc.y + d.y * t)); h.k = i;
}
void trace(vec3 ro, vec3 rd, out Hit h) {
  h.t = 1e9; h.id = 0; h.n = vec3(0.0, 1.0, 0.0); h.k = 0;
  if (rd.y < -1e-5) { float t = -ro.y / rd.y; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 1; h.n = vec3(0.0, 1.0, 0.0); } }
  if (rd.y > 1e-5) { float t = (HY - ro.y) / rd.y; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 7; h.n = vec3(0.0, -1.0, 0.0); } }
  if (abs(rd.x) > 1e-5) { float w = rd.x > 0.0 ? HX : -HX; float t = (w - ro.x) / rd.x; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 5; h.n = vec3(-sign(rd.x), 0.0, 0.0); } }
  if (rd.z > 1e-5) { float t = (ZB - ro.z) / rd.z; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 5; h.n = vec3(0.0, 0.0, -1.0); } }
  if (rd.z < -1e-5) { float t = (ZF - ro.z) / rd.z; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 0; h.n = vec3(0.0, 0.0, 1.0); } }
  for (int i = 0; i < 8; i++) hitPillar(ro, rd, i, h);
}

vec3 skyCol(vec3 rd) {
  float y = rd.y;
  vec3 horizon = vec3(1.0, 0.42, 0.25);
  vec3 mid = vec3(0.45, 0.15, 0.55);
  vec3 top = vec3(0.03, 0.05, 0.18);
  vec3 c = mix(horizon, mid, smoothstep(0.0, 0.25, y));
  c = mix(c, top, smoothstep(0.15, 0.8, y));
  c = mix(c, mix(horizon * 0.25, vec3(0.02, 0.015, 0.03), smoothstep(0.0, 0.3, -y)), step(y, 0.0));
  vec3 sd = normalize(vec3(0.15, 0.12, -1.0));
  float s = max(dot(rd, sd), 0.0);
  c += vec3(1.0, 0.75, 0.45) * (pow(s, 600.0) * 8.0 + pow(s, 20.0) * 0.5);
  return c;
}

float roughAt(vec3 p) {
  float r = mix(0.08, 0.85, smoothstep(1.8, 4.6, abs(p.x)));
  return clamp(r + (vnoise(vec3(p.xz * 0.9, 2.0)) - 0.5) * 0.12, 0.05, 0.9);
}

vec3 floorBase(vec3 p, float rough) {
  vec2 g = abs(fract(p.xz * 0.5) - 0.5);
  float line = smoothstep(0.485, 0.5, max(g.x, g.y));
  vec3 base = mix(vec3(0.012, 0.013, 0.018), vec3(0.03, 0.032, 0.038), clamp(rough / 0.85, 0.0, 1.0));
  base += line * vec3(0.02, 0.03, 0.045);
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 d = p - pil(i);
    d.y = 0.0;
    glow += pilCol(i) * 0.5 / (1.0 + dot(d, d) * 0.5);
  }
  return base + glow * 0.1;
}

vec3 shadeRad(Hit h, vec3 p, vec3 rd) {
  if (h.id == 0) return skyCol(rd);
  if (h.id == 3) {
    float c = clamp(dot(h.n, -rd), 0.0, 1.0);
    vec3 col = pilCol(h.k);
    return mix(col * 1.6, vec3(1.0), pow(c, 3.0) * 0.6) * 2.2;
  }
  if (h.id == 7) {
    float s = (1.0 - smoothstep(0.25, 0.4, abs(abs(p.x) - 1.8))) * step(abs(p.z + 5.0), 12.0);
    return vec3(0.012, 0.013, 0.018) + vec3(1.0, 0.94, 0.82) * 3.5 * s;
  }
  if (h.id == 5) {
    bool xw = abs(h.n.x) > 0.5;
    float along = xw ? p.z : p.x;
    float s1 = 1.0 - smoothstep(0.0, 0.07, abs(p.y - 3.2));
    float s2 = 1.0 - smoothstep(0.0, 0.05, abs(p.y - 0.3));
    vec3 neon = xw ? (h.n.x > 0.0 ? vec3(0.10, 0.85, 1.0) : vec3(1.0, 0.18, 0.75)) : vec3(1.0, 0.55, 0.15);
    float g = smoothstep(0.46, 0.5, abs(fract(along * 0.2) - 0.5));
    return vec3(0.016, 0.018, 0.026) * (1.0 - 0.5 * g) + neon * (s1 * 1.5 + s2 * 0.8);
  }
  return floorBase(p, 0.2) * 0.5;
}

vec3 gather(vec3 o, vec3 rr, float rough, int taps) {
  vec3 acc = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    if (k >= taps) break;
    vec3 j = hash33(vec3(gl_FragCoord.xy, float(k) + 7.0)) - 0.5;
    vec3 d = normalize(rr + (k == 0 ? vec3(0.0) : j * rough * 1.8));
    if (d.y < 0.02) d = normalize(vec3(d.x, 0.02, d.z));
    Hit h;
    trace(o, d, h);
    acc += shadeRad(h, o + d * h.t, d);
  }
  return acc / float(taps);
}

vec3 probeSample(vec3 rr, float rough) {
  vec3 acc = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    vec3 j = hash33(vec3(gl_FragCoord.xy * 0.5, float(k) + 3.0)) - 0.5;
    vec3 d = normalize(rr + j * (0.22 + rough * 1.5));
    Hit h;
    trace(PROBE, d, h);
    acc += shadeRad(h, PROBE + d * h.t, d);
  }
  return acc * 0.25;
}

float ssrConf(vec3 p2, float rough, float tHit) {
  vec4 cp = uViewProj * vec4(p2, 1.0);
  if (cp.w <= 0.05) return 0.0;
  vec2 uv = cp.xy / cp.w * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  vec3 cpos = camPos();
  Hit hp;
  trace(cpos, camRayUv(uv), hp);
  if (hp.t < length(p2 - cpos) - 0.08) return 0.0;
  float e = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  float edge = smoothstep(0.0, 0.12, e);
  float rf = 1.0 - 0.6 * clamp(rough / max(uCutout, 0.05), 0.0, 1.0);
  float df = 1.0 - 0.5 * clamp(tHit / 20.0, 0.0, 1.0);
  return edge * rf * df;
}

vec3 hybridFloor(vec3 p, vec3 rd, out int tier) {
  float rough = roughAt(p);
  float cs = clamp(-rd.y, 0.0, 1.0);
  float fr = pow(1.0 - cs, 4.0);
  float F = (1.0 - 0.8 * clamp(rough / 0.85, 0.0, 1.0)) * mix(0.55, 1.0, fr);
  vec3 rr = vec3(rd.x, -rd.y, rd.z);
  vec3 refl;
  if (uOn < 0.5) {
    tier = 3;
    refl = probeSample(rr, max(rough, 0.35));
  } else {
    vec3 o2 = p + vec3(0.0, 0.004, 0.0);
    Hit h2;
    trace(o2, rr, h2);
    vec3 p2 = o2 + rr * h2.t;
    if (rough > uCutout || h2.id == 0) {
      tier = 3;
      refl = probeSample(rr, rough);
    } else {
      float conf = ssrConf(p2, rough, h2.t);
      float need = (1.0 - uConf) * 0.9;
      if (conf > need && conf > 0.01) {
        tier = 1;
        refl = gather(o2, rr, rough, 2);
      } else {
        tier = 2;
        refl = gather(o2, rr, rough, 4);
      }
    }
  }
  return floorBase(p, rough) * (1.0 - F) + refl * F;
}

void main() {
  vec3 ro = camPos();
  vec3 rd = camRayUv(vUv);
  Hit h;
  trace(ro, rd, h);
  vec3 p = ro + rd * h.t;
  vec3 col;
  int tier = 0;
  bool isFloor = h.id == 1;
  if (isFloor) col = hybridFloor(p, rd, tier);
  else col = shadeRad(h, p, rd);

  if (uTierOut > 0.5) {
    gl_FragColor = isFloor ? vec4(tier == 1 ? 1.0 : 0.0, tier == 2 ? 1.0 : 0.0, tier == 3 ? 1.0 : 0.0, 1.0) : vec4(0.0);
    return;
  }

  vec3 outc = finish(col);
  if (uXray > 0.5) {
    if (isFloor) {
      vec3 tint = tier == 1 ? vec3(0.10, 0.90, 1.0) : (tier == 2 ? vec3(1.0, 0.20, 0.80) : vec3(1.0, 0.70, 0.10));
      float l = luma(col);
      outc = mix(outc * 0.35, tint * (0.4 + 0.6 * clamp(l * 1.5, 0.0, 1.0)), 0.75);
    } else {
      outc *= 0.35;
    }
  }
  vec2 q = vUv - 0.5;
  outc *= 1.0 - 0.3 * dot(q, q);
  gl_FragColor = vec4(outc, 1.0);
}
`;

function setupHybrid(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const kit = createKit();
  ownLighting(ctx);
  const fs = createFullscreen(ctx, kit, HYBRID_FRAG, {
    uOn: { value: 1 },
    uCutout: { value: 0.45 },
    uConf: { value: 0.8 },
    uXray: { value: 0 },
    uTierOut: { value: 0 },
  });
  const TW = 48;
  const TH = 27;
  const tierRT = kit.track(
    new THREE.WebGLRenderTarget(TW, TH, {
      type: THREE.UnsignedByteType,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    })
  );
  const buf = new Uint8Array(TW * TH * 4);
  const timeRef = { t: 0 };
  let frame = 0;
  let split = { ssr: 0, rt: 0, probe: 100 };
  let on = true;
  let cost = 0.3;
  const place = yawCamera(ctx, new THREE.Vector3(0, 1.0, -4), 0.55, 0.1, timeRef);

  return {
    autoOrbit: false,
    placeCamera: place,
    update: (t) => {
      timeRef.t = t;
      const s = ctx.getState();
      on = s.enabled;
      fs.u.uOn.value = on ? 1 : 0;
      fs.u.uCutout.value = s.params.cutout ?? 0.45;
      fs.u.uConf.value = s.params.confidence ?? 0.8;
      fs.u.uXray.value = s.xray ? 1 : 0;
      const costStr = on ? `${cost.toFixed(1)}ms vs 4.8ms full RT` : '0.3ms (probe only)';
      return `SSR / RT / Probe ${split.ssr}% / ${split.rt}% / ${split.probe}% · Frame Cost ${costStr}`;
    },
    renderFrame: () => {
      const time = timeRef.t;
      // Occasionally render a tiny tier-id buffer and read it back for the live tier split.
      if (frame % 12 === 0) {
        fs.u.uTierOut.value = 1;
        fs.draw(time, tierRT);
        ctx.renderer.readRenderTargetPixels(tierRT, 0, 0, TW, TH, buf);
        fs.u.uTierOut.value = 0;
        let a = 0;
        let b = 0;
        let c = 0;
        for (let i = 0; i < buf.length; i += 4) {
          if (buf[i + 3] === 0) continue;
          if (buf[i] > 127) a++;
          else if (buf[i + 1] > 127) b++;
          else if (buf[i + 2] > 127) c++;
        }
        const tot = Math.max(a + b + c, 1);
        const sp = Math.round((a / tot) * 100);
        const sr = Math.round((b / tot) * 100);
        split = { ssr: sp, rt: sr, probe: Math.max(0, 100 - sp - sr) };
        cost = 0.35 + (a / tot) * 0.8 + (b / tot) * 4.4 + (c / tot) * 0.2;
      }
      frame++;
      fs.draw(time);
    },
    dispose: () => kit.disposeAll(),
  };
}

/* ═══════════════════════ 4. VOLUMETRIC FOG (FROXELS) ═══════════════════════ */

const FOG_FRAG = /* glsl */ `
uniform float uOn;
uniform float uDens;
uniform float uG;
uniform float uXray;

const vec3 HMIN = vec3(-12.0, 0.0, -16.0);
const vec3 HMAX = vec3(12.0, 9.0, 8.0);
const float COSO = 0.943;
const float COSI = 0.989;

vec3 lpos(int i) {
  if (i == 0) return vec3(-8.0, 8.6, -6.0);
  if (i == 1) return vec3(8.0, 8.6, -6.0);
  return vec3(0.0, 8.6, -15.0);
}
vec3 ltarget(int i) {
  float s = uTime;
  if (i == 0) return vec3(-1.5 + sin(s * 0.31) * 1.8, 0.0, -8.0 + cos(s * 0.23) * 1.5);
  if (i == 1) return vec3(1.5 + sin(s * 0.27 + 1.0) * 1.8, 0.0, -9.5 + cos(s * 0.19) * 1.5);
  return vec3(-0.5 + sin(s * 0.21 + 2.0) * 2.2, 0.0, -1.0 + cos(s * 0.17) * 1.2);
}
vec3 lcol(int i) {
  if (i == 0) return vec3(1.0, 0.68, 0.22);
  if (i == 1) return vec3(0.18, 0.82, 1.0);
  return vec3(1.0, 0.10, 0.18);
}
vec3 cbC(int i) {
  if (i == 0) return vec3(-3.0, 0.9, -7.0);
  if (i == 1) return vec3(-3.0, 2.4, -7.0);
  if (i == 2) return vec3(3.6, 0.7, -5.0);
  if (i == 3) return vec3(0.2, 1.2, -9.8);
  if (i == 4) return vec3(-6.8, 0.6, -3.0);
  return vec3(6.8, 1.0, -9.0);
}
vec3 cbH(int i) {
  if (i == 0) return vec3(0.9);
  if (i == 1) return vec3(0.6);
  if (i == 2) return vec3(0.7);
  if (i == 3) return vec3(1.2, 1.2, 0.8);
  if (i == 4) return vec3(0.6);
  return vec3(1.0, 1.0, 0.9);
}

struct Hit { float t; int id; vec3 n; int k; };

void trace(vec3 ro, vec3 rd, out Hit h) {
  h.t = 1e9; h.id = 0; h.n = vec3(0.0, 1.0, 0.0); h.k = 0;
  if (rd.y < -1e-5) { float t = -ro.y / rd.y; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 1; h.n = vec3(0.0, 1.0, 0.0); } }
  if (rd.y > 1e-5) { float t = (HMAX.y - ro.y) / rd.y; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 2; h.n = vec3(0.0, -1.0, 0.0); } }
  if (abs(rd.x) > 1e-5) { float w = rd.x > 0.0 ? HMAX.x : HMIN.x; float t = (w - ro.x) / rd.x; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 3; h.n = vec3(-sign(rd.x), 0.0, 0.0); } }
  if (abs(rd.z) > 1e-5) { float w = rd.z > 0.0 ? HMAX.z : HMIN.z; float t = (w - ro.z) / rd.z; if (t > 1e-3 && t < h.t) { h.t = t; h.id = 3; h.n = vec3(0.0, 0.0, -sign(rd.z)); } }
  for (int i = 0; i < 6; i++) {
    vec3 c = cbC(i);
    vec3 hs = cbH(i);
    vec2 tt = boxI(ro, rd, c - hs, c + hs);
    if (tt.x < tt.y && tt.x > 1e-3 && tt.x < h.t) {
      vec3 p = ro + rd * tt.x;
      vec3 q = (p - c) / hs;
      vec3 a = abs(q);
      vec3 n = (a.x > a.y && a.x > a.z) ? vec3(sign(q.x), 0.0, 0.0) : (a.y > a.z ? vec3(0.0, sign(q.y), 0.0) : vec3(0.0, 0.0, sign(q.z)));
      h.t = tt.x; h.id = 4; h.n = n; h.k = i;
    }
  }
  for (int i = 0; i < 3; i++) {
    vec3 oc = ro - lpos(i);
    float b = dot(oc, rd);
    float cc = dot(oc, oc) - 0.16;
    float d = b * b - cc;
    if (d > 0.0) {
      float t = -b - sqrt(d);
      if (t > 1e-3 && t < h.t) { h.t = t; h.id = 5; h.n = normalize(oc + rd * t); h.k = i; }
    }
  }
}

bool shadowed(vec3 p, vec3 lp) {
  vec3 dv = lp - p;
  float d = length(dv);
  vec3 dir = dv / d;
  for (int i = 0; i < 6; i++) {
    vec3 c = cbC(i);
    vec3 hs = cbH(i);
    vec2 tt = boxI(p, dir, c - hs, c + hs);
    if (tt.x < tt.y && tt.y > 0.0 && tt.x < d) return true;
  }
  return false;
}

vec3 surfLight(vec3 p, vec3 n) {
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    vec3 lp = lpos(i);
    vec3 L = lp - p;
    float d = length(L);
    vec3 l = L / d;
    float cd = dot(-l, normalize(ltarget(i) - lp));
    float sp = smoothstep(COSO, COSI, cd);
    float att = 1.0 / (1.0 + 0.018 * d * d);
    float nl = max(dot(n, l), 0.0);
    if (sp * nl > 0.001 && !shadowed(p + n * 0.02, lp)) acc += lcol(i) * 18.0 * sp * att * nl;
  }
  return acc;
}

vec3 shadeSurf(Hit h, vec3 p) {
  if (h.id == 5) return lcol(h.k) * 6.0;
  float alb = 0.05;
  if (h.id == 1) {
    vec2 g = abs(fract(p.xz * 0.5) - 0.5);
    alb = 0.07 * (1.0 - 0.5 * smoothstep(0.485, 0.5, max(g.x, g.y)));
  } else if (h.id == 2) {
    alb = 0.03;
  } else if (h.id == 4) {
    float slat = step(0.5, fract((p.y + p.x + p.z) * 2.5));
    alb = 0.10 * (0.75 + 0.25 * slat);
  }
  return vec3(alb) * (surfLight(p, h.n) + 0.015);
}

float hg(float g, float c) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * c, 1.5));
}

void main() {
  vec3 ro = camPos();
  vec3 rd = camRayUv(vUv);
  Hit h;
  trace(ro, rd, h);
  vec3 p = ro + rd * h.t;
  vec3 surf = shadeSurf(h, p);
  vec3 col;
  vec3 scat = vec3(0.0);
  if (uOn > 0.5) {
    vec3 LP[3];
    vec3 LA[3];
    vec3 LC[3];
    for (int i = 0; i < 3; i++) {
      LP[i] = lpos(i);
      LA[i] = normalize(ltarget(i) - LP[i]);
      LC[i] = lcol(i);
    }
    float tm = min(h.t, 40.0);
    const int N = 24;
    float ds = tm / float(N);
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float T = 1.0;
    float sigT = uDens * 0.075;
    for (int i = 0; i < N; i++) {
      float t = (float(i) + jit) * ds;
      vec3 q = ro + rd * t;
      float n1 = vnoise(q * 0.28 + vec3(0.07, 0.0, 0.04) * uTime);
      float n2 = vnoise(q * 0.71 - vec3(0.05, 0.02, 0.0) * uTime);
      float dn = (0.35 + 1.1 * (0.65 * n1 + 0.35 * n2)) * exp(-q.y * 0.1);
      float sT = sigT * dn;
      vec3 inS = vec3(0.5, 0.6, 0.8) * 0.012;
      for (int li = 0; li < 3; li++) {
        vec3 L = LP[li] - q;
        float d = length(L);
        vec3 l = L / d;
        float cd = dot(-l, LA[li]);
        float sp = smoothstep(COSO, COSI, cd);
        if (sp > 0.0) {
          float att = 1.0 / (1.0 + 0.018 * d * d);
          float ph = hg(uG, dot(-l, -rd));
          inS += LC[li] * 70.0 * sp * att * ph;
        }
      }
      scat += T * sT * 0.9 * min(inS, vec3(2.5)) * ds;
      T *= exp(-sT * ds);
    }
    col = surf * T + scat;
  } else {
    float f = 1.0 - exp(-h.t * 0.012 * (0.5 + uDens * 0.5));
    col = mix(surf, vec3(0.030, 0.036, 0.048), f);
  }

  vec3 outc = finish(col);
  if (uXray > 0.5) {
    float l = luma(scat);
    vec3 hm = heat(l * 1.4);
    outc = mix(outc * 0.25, hm, clamp(0.25 + l * 1.8, 0.0, 0.92));
    // froxel grid: 160x90 screen cells drawn every 4 cells, 64 exponential depth slices on surfaces
    vec2 cell = vUv * vec2(40.0, 22.5);
    vec2 gd = abs(fract(cell - 0.5) - 0.5) / fwidth(cell);
    float gridL = 1.0 - min(min(gd.x, gd.y), 1.0);
    outc = mix(outc, vec3(0.30, 0.85, 1.0), gridL * 0.35);
    float zv = max(dot(p - ro, -vec3(uCamWorld[2])), 0.05);
    float sc = 64.0 * log(max(zv / 0.3, 1.0)) / log(40.0 / 0.3);
    float lw = max(fwidth(sc), 0.001);
    float sl = min(fract(sc), 1.0 - fract(sc));
    float sline = 1.0 - smoothstep(0.0, lw * 1.2, sl);
    float s8 = min(fract(sc / 8.0), 1.0 - fract(sc / 8.0));
    float sline8 = 1.0 - smoothstep(0.0, max(fwidth(sc / 8.0), 0.001) * 1.8, s8);
    outc = mix(outc, vec3(0.5, 1.0, 1.0), sline * 0.28 + sline8 * 0.55);
  }
  vec2 qq = vUv - 0.5;
  outc *= 1.0 - 0.35 * dot(qq, qq);
  gl_FragColor = vec4(outc, 1.0);
}
`;

function setupFog(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const kit = createKit();
  ownLighting(ctx);
  const fs = createFullscreen(ctx, kit, FOG_FRAG, {
    uOn: { value: 1 },
    uDens: { value: 1.2 },
    uG: { value: 0.6 },
    uXray: { value: 0 },
  });
  const timeRef = { t: 0 };
  return {
    autoOrbit: false,
    placeCamera: yawCamera(ctx, new THREE.Vector3(0, 2.2, -4), 0.7, 0.12, timeRef),
    update: (t) => {
      timeRef.t = t;
      const s = ctx.getState();
      const dens = s.params.density ?? 1.2;
      const g = s.params.anisotropy ?? 0.6;
      fs.u.uOn.value = s.enabled ? 1 : 0;
      fs.u.uDens.value = dens;
      fs.u.uG.value = g;
      fs.u.uXray.value = s.xray ? 1 : 0;
      return `Froxel Grid 160×90×64 · Anisotropy g ${g.toFixed(2)} · Fog Density ${dens.toFixed(2)}${s.enabled ? '' : ' · FLAT DISTANCE FOG'}`;
    },
    renderFrame: () => fs.draw(timeRef.t),
    dispose: () => kit.disposeAll(),
  };
}

/* ═══════════════════════ 5. PARTICIPATING MEDIA ═══════════════════════ */

const MEDIA_FRAG = /* glsl */ `
uniform float uOn;
uniform float uAlbedo;
uniform float uExt;
uniform float uXray;

const vec3 BMIN = vec3(-1.0, 0.0, -1.0);
const vec3 BMAX = vec3(1.0, 2.0, 1.0);
const vec3 LP = vec3(-3.7, 1.1, 0.0);
const vec3 LD = vec3(1.0, 0.0, 0.0);
const vec3 LASER = vec3(0.30, 1.0, 0.55);
const vec3 WARM = vec3(1.0, 0.93, 0.82);

float sigT() { return uOn > 0.5 ? uExt : 0.0; }

float mediumLen(vec3 a, vec3 b) {
  vec3 dv = b - a;
  float seg = length(dv);
  vec2 tt = boxI(a, dv / seg, BMIN, BMAX);
  if (tt.x >= tt.y) return 0.0;
  return max(min(tt.y, seg) - max(tt.x, 0.0), 0.0);
}

// radiance of the wide spot cone + narrow laser core reaching point p (before medium attenuation)
vec3 beamRadiance(vec3 p) {
  vec3 rel = p - LP;
  float z = dot(rel, LD);
  if (z <= 0.0) return vec3(0.0);
  float l2 = dot(rel, rel);
  float perp2 = l2 - z * z;
  float cosA = z / sqrt(l2);
  float cone = smoothstep(0.935, 0.992, cosA) / (1.0 + 0.1 * l2);
  float core = exp(-perp2 / (2.0 * 0.045 * 0.045));
  return WARM * 18.0 * cone + LASER * 260.0 * core / (1.0 + 0.02 * l2);
}

float hg(float g, float c) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * c, 1.5));
}

vec3 surfCol(vec3 p, vec3 n, int id) {
  float alb = 0.06;
  if (id == 1) {
    vec2 g = abs(fract(p.xz * 1.0) - 0.5);
    alb = 0.07 * (1.0 - 0.6 * smoothstep(0.47, 0.5, max(g.x, g.y)));
  }
  vec3 toL = LP - p;
  float d = length(toL);
  float nl = max(dot(n, toL / d), 0.0);
  float Tl = exp(-sigT() * mediumLen(LP, p));
  vec3 E = beamRadiance(p) * nl * Tl;
  vec3 c = vec3(alb) * (E * 0.6 + 0.05);
  // laser dot where the beam hits the wall
  vec3 rel = p - LP;
  float z = dot(rel, LD);
  if (z > 0.0) {
    float perp2 = dot(rel, rel) - z * z;
    c += LASER * 9.0 * exp(-perp2 / (2.0 * 0.03 * 0.03)) * Tl * step(0.5, -n.x);
  }
  return c;
}

void main() {
  vec3 ro = camPos();
  vec3 rd = camRayUv(vUv);

  // lab: bench floor, back wall, side walls
  float ts = 1e9;
  int sid = 0;
  vec3 sn = vec3(0.0, 1.0, 0.0);
  if (rd.y < -1e-5) { float t = -ro.y / rd.y; if (t > 0.0 && t < ts) { ts = t; sid = 1; sn = vec3(0.0, 1.0, 0.0); } }
  if (rd.z < -1e-5) { float t = (-3.2 - ro.z) / rd.z; if (t > 0.0 && t < ts) { ts = t; sid = 2; sn = vec3(0.0, 0.0, 1.0); } }
  if (abs(rd.x) > 1e-5) { float w = rd.x > 0.0 ? 3.8 : -3.8; float t = (w - ro.x) / rd.x; if (t > 0.0 && t < ts) { ts = t; sid = 3; sn = vec3(-sign(rd.x), 0.0, 0.0); } }
  vec3 ps = ro + rd * ts;
  vec3 surf = ts < 1e8 ? surfCol(ps, sn, sid) : vec3(0.0);
  // laser emitter on the left wall
  vec3 emitC = vec3(-3.78, 1.1, 0.0);
  float emD = length(cross(emitC - ro, rd));
  if (dot(emitC - ro, rd) > 0.0 && dot(emitC - ro, rd) < ts + 0.2) surf += LASER * 4.0 * exp(-emD * emD / 0.004);

  vec2 tb = boxI(ro, rd, BMIN, BMAX);
  vec3 scat = vec3(0.0);
  vec3 absorbed = vec3(0.0);
  float T = 1.0;
  vec3 frame = vec3(0.0);
  if (tb.x < tb.y && tb.y > 0.0 && tb.x < ts) {
    float t0 = max(tb.x, 0.0);
    float t1 = min(tb.y, ts);
    // glass chamber frame edges (entry and exit points)
    for (int e = 0; e < 2; e++) {
      float te = e == 0 ? tb.x : tb.y;
      if (te > 0.0 && te < ts + 0.001) {
        vec3 pe = ro + rd * te;
        vec3 q = (pe - (BMIN + BMAX) * 0.5) / ((BMAX - BMIN) * 0.5);
        vec3 a = abs(q);
        float edge = step(0.975, a.x) + step(0.975, a.y) + step(0.975, a.z);
        if (edge >= 2.0) frame += vec3(0.55, 0.68, 0.8) * 0.9;
      }
    }
    if (uOn > 0.5) {
      const int N = 48;
      float ds = (t1 - t0) / float(N);
      float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float st = uExt;
      float ss = st * uAlbedo;
      float sa = st - ss;
      vec3 amb = vec3(0.5, 0.6, 0.8) * 3.0;
      for (int i = 0; i < N; i++) {
        float t = t0 + (float(i) + jit) * ds;
        vec3 p = ro + rd * t;
        float dn = 0.85 + 0.3 * vnoise(p * 1.8 + vec3(0.0, uTime * 0.1, 0.0));
        vec3 rel = p - LP;
        float dl = length(rel);
        vec3 ldir = rel / dl;
        float Tl = exp(-st * mediumLen(LP, p));
        vec3 Lin = beamRadiance(p) * Tl;
        float ph = hg(0.5, dot(ldir, -rd));
        scat += T * ss * dn * (Lin * ph + amb * 0.0796) * ds;
        absorbed += T * sa * dn * (vec3((Lin.r + Lin.g + Lin.b) * 0.1) + amb * 0.0796) * ds;
        T *= exp(-st * dn * ds);
      }
    }
  }
  vec3 col = surf * T + scat + frame;

  vec3 outc = finish(col);
  if (uXray > 0.5) {
    vec3 absV = vec3(1.0, 0.42, 0.08) * clamp(luma(absorbed) * 2.2, 0.0, 1.5);
    vec3 scV = vec3(0.35, 0.85, 1.0) * clamp(luma(scat) * 1.6, 0.0, 1.5);
    vec3 dim = outc * 0.25;
    outc = vUv.x < 0.5 ? dim + absV : dim + scV;
    outc += (1.0 - smoothstep(0.0, 0.0025, abs(vUv.x - 0.5))) * 0.8;
    if (vUv.y < 0.03) outc = vUv.x < 0.5 ? vec3(1.0, 0.42, 0.08) : vec3(0.35, 0.85, 1.0);
  }
  vec2 qq = vUv - 0.5;
  outc *= 1.0 - 0.3 * dot(qq, qq);
  gl_FragColor = vec4(outc, 1.0);
}
`;

function setupMedia(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const kit = createKit();
  ownLighting(ctx);
  const fs = createFullscreen(ctx, kit, MEDIA_FRAG, {
    uOn: { value: 1 },
    uAlbedo: { value: 0.85 },
    uExt: { value: 1.3 },
    uXray: { value: 0 },
  });
  const timeRef = { t: 0 };
  return {
    autoOrbit: false,
    placeCamera: yawCamera(ctx, new THREE.Vector3(0, 1.1, 0), 0.55, 0.08, timeRef),
    update: (t) => {
      timeRef.t = t;
      const s = ctx.getState();
      const albedo = s.params.albedo ?? 0.85;
      const ext = s.params.extinction ?? 1.3;
      fs.u.uOn.value = s.enabled ? 1 : 0;
      fs.u.uAlbedo.value = albedo;
      fs.u.uExt.value = ext;
      fs.u.uXray.value = s.xray ? 1 : 0;
      if (!s.enabled) return `Vacuum · Extinction σt 0.00 · Albedo — · Transmittance 100%`;
      const trans = Math.exp(-ext * 2.0) * 100;
      return `Extinction σt ${ext.toFixed(2)} · Single-Scatter Albedo ${albedo.toFixed(2)} · Transmittance ${trans.toFixed(1)}%`;
    },
    renderFrame: () => fs.draw(timeRef.t),
    dispose: () => kit.disposeAll(),
  };
}

/* ───────────────────────────── registrations ───────────────────────────── */

registerDiorama3DScene('ray-traced-reflections', {
  meta: {
    code: 'SCENE · RT REFLECTIONS',
    title: 'MIRROR-FLOOR SHOWROOM',
    hint: 'Drag to orbit — toggle OFF to see reflections vanish where the object is off-screen; ON traces pillars behind you',
    accent: '#38BDF8',
  },
  orbit: { radius: 5.2, targetY: 1.2, theta: 1.3, phi: 1.3 },
  setup: setupRayTraced,
});

registerDiorama3DScene('glossy-reflections', {
  meta: {
    code: 'SCENE · GLOSSY REFLECTIONS',
    title: 'POLISHED STONE & NEON TOTEM',
    hint: 'Drag to orbit — watch the reflection stay sharp at the totem base and melt into a wide lobe as it recedes',
    accent: '#38BDF8',
  },
  orbit: { radius: 7.2, targetY: 1.7, theta: 1.0, phi: 1.45 },
  setup: setupGlossy,
});

registerDiorama3DScene('hybrid-reflections-screen-space-ray-traced-probe-fallback', {
  meta: {
    code: 'SCENE · HYBRID REFLECTIONS',
    title: 'CYBER LOBBY',
    hint: 'Drag to look around — X-Ray colours each floor pixel by the tier that answered it (SSR / RT / probe)',
    accent: '#38BDF8',
  },
  orbit: { radius: 9.5, targetY: 1.0, theta: Math.PI / 2, phi: 1.38 },
  setup: setupHybrid,
});

registerDiorama3DScene('volumetric-fog-froxels', {
  meta: {
    code: 'SCENE · VOLUMETRIC FOG',
    title: 'MISTY HANGAR',
    hint: 'Drag to look around — toggle OFF to lose the glowing 3D shafts; X-Ray reveals the froxel slice grid',
    accent: '#0EA5E9',
  },
  orbit: { radius: 11, targetY: 2.2, theta: Math.PI / 2, phi: 1.38 },
  setup: setupFog,
});

registerDiorama3DScene('participating-media', {
  meta: {
    code: 'SCENE · PARTICIPATING MEDIA',
    title: 'LABORATORY GLASS CHAMBER',
    hint: 'Drag to orbit — slide albedo from dark soot to bright cloud while the laser pierces the chamber',
    accent: '#0EA5E9',
  },
  orbit: { radius: 5.8, targetY: 1.1, theta: Math.PI / 2, phi: 1.38 },
  setup: setupMedia,
});
