/**
 * Wave 18 — World 03 Light (modular batch C, completes the Light category):
 *   light-probes-reflection-probes · photometric-lights-ies-profiles ·
 *   light-clustering-tiled-lighting · physically-based-sun-and-sky-intensity
 *
 * Every scene registers itself through the diorama registry, owns its own lighting and disposes
 * every GPU resource it creates in `hooks.dispose()`.
 */
import * as THREE from 'three';
import { registerDiorama3DScene } from './registry';
import type { Diorama3DSceneContext, Diorama3DSceneHooks } from './registry';

/* ───────────────────────────── shared helpers ───────────────────────────── */

const ACCENT = '#FACC15';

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

const damp = (cur: number, target: number, rate: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-rate * dt));
const frac = (x: number) => x - Math.floor(x);
const clamp = THREE.MathUtils.clamp;
const sstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Hide the stock studio rig so a scene can own all of its lighting. */
function ownLighting(ctx: Diorama3DSceneContext, bg: number) {
  ctx.hemi.visible = false;
  ctx.keyLight.visible = false;
  ctx.floorGrid.visible = false;
  ctx.scene.environment = null;
  ctx.scene.background = new THREE.Color(bg);
}

/** Camera that stays on the open front of a set and only yaws within a clamped arc. */
function frontCamera(ctx: Diorama3DSceneContext, maxYaw: number, lookZ: number) {
  return () => {
    const o = ctx.orbit;
    const yaw = clamp(o.theta - Math.PI / 2, -maxYaw, maxYaw);
    const r = o.radius;
    ctx.camera.position.set(
      Math.sin(yaw) * r * Math.sin(o.phi),
      Math.cos(o.phi) * r + o.targetY,
      Math.cos(yaw) * r * Math.sin(o.phi) + lookZ
    );
    ctx.camera.lookAt(0, o.targetY, lookZ);
  };
}

/** Canvas-backed HUD panel for the overlay pass (X-Ray legends). */
function makePanel(kit: Kit, w: number, h: number, px: number, py: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = py;
  const g = canvas.getContext('2d');
  if (g) draw(g);
  const tex = kit.track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = kit.track(
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthTest: false, depthWrite: false })
  );
  const mesh = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(w, h)), mat);
  mesh.visible = false;
  return mesh;
}

function panelFrame(g: CanvasRenderingContext2D, w: number, h: number, title: string, color: string) {
  g.fillStyle = 'rgba(5,5,8,0.9)';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = color;
  g.lineWidth = 5;
  g.strokeRect(3, 3, w - 6, h - 6);
  g.fillStyle = color;
  g.font = 'bold 24px ui-monospace, Menlo, monospace';
  g.fillText(title, 20, 38);
}

/** Common vertex stage for all custom ShaderMaterials in this file. */
const VERT = /* glsl */ `
  varying vec3 vW;
  varying vec3 vN;
  varying float vVZ;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 mv = viewMatrix * wp;
    vVZ = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const HASH_GLSL = /* glsl */ `
  float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
               mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

const FRAG_TAIL = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

function shaderMat(
  kit: Kit,
  uniforms: Record<string, THREE.IUniform>,
  frag: string,
  extra: Partial<THREE.ShaderMaterialParameters> = {}
) {
  return kit.track(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, ...extra }));
}

/* ═══════════════════════════════════════════════════════════════════════════
 *  1 · LIGHT PROBES & REFLECTION PROBES
 * ═══════════════════════════════════════════════════════════════════════════ */

const ROOM_GLSL = /* glsl */ `
  const vec3 AMB = vec3(1.0, 0.60, 0.24);
  const vec3 CYN = vec3(0.28, 0.72, 1.0);
  const vec3 BMIN_A = vec3(-9.5, 0.0, -4.5);
  const vec3 BMAX_A = vec3(-0.25, 4.2, 4.5);
  const vec3 BMIN_B = vec3(0.25, 0.0, -4.5);
  const vec3 BMAX_B = vec3(9.5, 4.2, 4.5);
  const vec3 CEN_A = vec3(-4.9, 1.6, 0.0);
  const vec3 CEN_B = vec3(4.9, 1.6, 0.0);

  vec3 safeInv(vec3 d) { return 1.0 / (d + vec3(1.0e-5) * (step(0.0, d) * 2.0 - 1.0)); }

  float boxExit(vec3 o, vec3 d, vec3 bmin, vec3 bmax) {
    vec3 inv = safeInv(d);
    vec3 tf = max((bmin - o) * inv, (bmax - o) * inv);
    return min(min(tf.x, tf.y), tf.z);
  }

  /* What a probe "cubemap" captured: the room as seen from point o along direction d. */
  vec3 roomRad(vec3 o, vec3 d, int room) {
    vec3 bmin = room == 0 ? BMIN_A : BMIN_B;
    vec3 bmax = room == 0 ? BMAX_A : BMAX_B;
    vec3 lc = room == 0 ? AMB : CYN;
    vec3 oc = room == 0 ? CYN : AMB;
    float cx = room == 0 ? -4.9 : 4.9;
    vec3 inv = safeInv(d);
    vec3 tf = max((bmin - o) * inv, (bmax - o) * inv);
    float t = min(min(tf.x, tf.y), tf.z);
    vec3 h = o + d * t;
    vec3 col;
    if (t == tf.y) {
      if (d.y > 0.0) {
        float panel = smoothstep(1.9, 1.5, abs(h.z)) * smoothstep(3.3, 2.9, abs(h.x - cx));
        col = lc * (0.30 + 3.0 * panel);
      } else {
        float chk = mod(floor(h.x / 1.2) + floor(h.z / 1.2), 2.0);
        col = lc * 0.42 * (0.68 + 0.32 * chk);
      }
    } else if (t == tf.x) {
      bool isPart = room == 0 ? d.x > 0.0 : d.x < 0.0;
      if (isPart && abs(h.z) < 1.5 && h.y < 3.0) {
        col = oc * 0.80;
      } else {
        col = lc * 0.50 * (0.72 + 0.28 * (1.0 - h.y / 4.2));
      }
    } else {
      if (d.z < 0.0) {
        float fr = step(abs(h.x - (cx - 2.4)), 0.9) + step(abs(h.x - (cx + 2.4)), 0.9);
        fr *= step(abs(h.y - 2.15), 0.6);
        col = lc * (0.50 * (0.72 + 0.28 * (1.0 - h.y / 4.2)) + 0.8 * fr);
      } else {
        col = vec3(0.015, 0.02, 0.03) + lc * 0.08;
      }
    }
    return col;
  }

  uniform float uParallax;
  uniform vec3 uSH[16];

  vec3 shNode(int k, vec3 n) {
    return max(vec3(0.02), uSH[k * 4] + uSH[k * 4 + 1] * n.x + uSH[k * 4 + 2] * n.y + uSH[k * 4 + 3] * n.z);
  }
  vec3 shIrr(float x, vec3 n) {
    if (x <= -7.0) return shNode(0, n);
    if (x < -2.2) return mix(shNode(0, n), shNode(1, n), (x + 7.0) / 4.8);
    if (x < 2.2) return mix(shNode(1, n), shNode(2, n), (x + 2.2) / 4.4);
    if (x < 7.0) return mix(shNode(2, n), shNode(3, n), (x - 2.2) / 4.8);
    return shNode(3, n);
  }

  /* Box-projected (parallax-corrected) probe lookup. */
  vec3 probeSample(vec3 P, vec3 R, int room) {
    vec3 bmin = room == 0 ? BMIN_A : BMIN_B;
    vec3 bmax = room == 0 ? BMAX_A : BMAX_B;
    vec3 cen = room == 0 ? CEN_A : CEN_B;
    vec3 Pc = clamp(P, bmin + 0.05, bmax - 0.05);
    float t = boxExit(Pc, R, bmin, bmax);
    vec3 hit = Pc + R * t;
    vec3 db = normalize(hit - cen);
    vec3 d = normalize(mix(R, db, uParallax));
    return roomRad(cen, d, room);
  }
  vec3 envLocal(vec3 P, vec3 R) {
    float wB = smoothstep(-1.6, 1.6, P.x);
    vec3 c = vec3(0.0);
    if (wB < 0.999) c += probeSample(P, R, 0) * (1.0 - wB);
    if (wB > 0.001) c += probeSample(P, R, 1) * wB;
    return c;
  }
  vec3 globalEnv(vec3 r) {
    vec3 sky = vec3(0.50, 0.58, 0.72);
    vec3 gnd = vec3(0.16, 0.15, 0.16);
    vec3 c = mix(gnd, sky, smoothstep(-0.35, 0.45, r.y));
    c += vec3(0.55) * smoothstep(0.55, 0.95, r.y);
    return c * 0.85;
  }
  vec3 globalIrr(vec3 n) { return vec3(0.42, 0.46, 0.55) * (0.78 + 0.22 * n.y); }
`;

const ROOM_SURFACE_FRAG = /* glsl */ `
  uniform float uKind;
  uniform float uW;
  uniform float uXray;
  varying vec3 vW;
  varying vec3 vN;
  ${ROOM_GLSL}
  void main() {
    vec3 p = vW;
    vec3 n = normalize(vN);
    vec3 lc = mix(AMB, CYN, smoothstep(-uW, uW, p.x));
    float cx = p.x < 0.0 ? -4.9 : 4.9;
    vec3 col;
    if (uKind < 0.5) {
      vec2 g = p.xz / 1.2;
      vec2 f = fract(g);
      float chk = mod(floor(g.x) + floor(g.y), 2.0);
      float grout = smoothstep(0.0, 0.025, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
      vec3 alb = vec3(mix(0.55, 0.40, chk)) * mix(0.35, 1.0, grout);
      float pool = exp(-(pow(p.x - cx, 2.0) + p.z * p.z * 0.7) / 22.0);
      col = alb * lc * (0.55 + 0.6 * pool);
    } else if (uKind < 1.5) {
      float u = abs(n.z) > 0.5 ? p.x : p.z;
      float bat = smoothstep(0.0, 0.03, abs(fract(u / 1.5 + 0.5) - 0.5) * 2.0);
      vec3 alb = vec3(0.74) * mix(0.72, 1.0, bat);
      float lf = 0.42 + 0.48 * (1.0 - p.y / 4.2);
      col = alb * lc * lf;
      if (n.z > 0.5) {
        float fr = step(abs(p.x - (cx - 2.4)), 0.9) + step(abs(p.x - (cx + 2.4)), 0.9);
        fr *= step(abs(p.y - 2.15), 0.6);
        col += lc * 0.8 * fr;
      }
    } else {
      float panel = smoothstep(1.9, 1.5, abs(p.z)) * smoothstep(3.3, 2.9, abs(p.x - cx));
      col = lc * (0.12 + 3.0 * panel);
    }
    col *= mix(1.0, 0.6, uXray);
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_TAIL}
  }
`;

const ROVER_FRAG = /* glsl */ `
  uniform float uOn;
  uniform float uMetal;
  uniform vec3 uAlb;
  varying vec3 vW;
  varying vec3 vN;
  ${ROOM_GLSL}
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    float nv = clamp(dot(N, V), 0.0, 1.0);
    vec3 R = reflect(-V, N);
    vec3 col;
    if (uMetal > 0.5) {
      vec3 refl = uOn > 0.5 ? envLocal(vW, R) : globalEnv(R);
      vec3 F = mix(vec3(0.62, 0.60, 0.58), vec3(1.0), pow(1.0 - nv, 5.0));
      col = refl * F * 1.05;
    } else {
      vec3 irr = uOn > 0.5 ? shIrr(vW.x, N) : globalIrr(N);
      vec3 Rb = normalize(mix(R, N, 0.45));
      vec3 refl = uOn > 0.5 ? envLocal(vW, Rb) : globalEnv(Rb);
      float F = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
      col = uAlb * irr * 0.95 + refl * F * 0.9;
    }
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_TAIL}
  }
`;

const PROBE_BALL_FRAG = /* glsl */ `
  uniform float uRoom;
  uniform float uNode;
  uniform float uKindBall;
  varying vec3 vW;
  varying vec3 vN;
  ${ROOM_GLSL}
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    vec3 col;
    if (uKindBall < 0.5) {
      vec3 R = reflect(-V, N);
      int room = uRoom < 0.5 ? 0 : 1;
      col = roomRad(room == 0 ? CEN_A : CEN_B, R, room) * 1.1;
    } else {
      col = shNode(int(uNode + 0.5), N) * 1.25;
    }
    col += vec3(0.25) * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_TAIL}
  }
`;

function setupProbes(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, renderer } = ctx;
  const kit = createKit();
  ownLighting(ctx, 0x07080c);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const amber = new THREE.Vector3(1.0, 0.6, 0.24);
  const cyan = new THREE.Vector3(0.28, 0.72, 1.0);
  const sc = (v: THREE.Vector3, s: number) => v.clone().multiplyScalar(s);
  const add3 = (...vs: THREE.Vector3[]) => vs.reduce((a, b) => a.add(b), new THREE.Vector3());
  const zero = () => new THREE.Vector3();
  // Each node: L0, L1x, L1y, L1z (RGB)
  const shData: THREE.Vector3[] = [
    sc(amber, 0.78), sc(amber, 0.1), sc(amber, 0.3), zero(),
    add3(sc(amber, 0.74), sc(cyan, 0.06)), sc(cyan, 0.14), sc(amber, 0.3), zero(),
    add3(sc(cyan, 0.74), sc(amber, 0.06)), sc(amber, -0.14), sc(cyan, 0.3), zero(),
    sc(cyan, 0.78), sc(cyan, -0.1), sc(cyan, 0.3), zero(),
  ];
  const NODE_X = [-7.0, -2.2, 2.2, 7.0];
  const shWeights = (x: number) => {
    const w = [0, 0, 0, 0];
    if (x <= NODE_X[0]) w[0] = 1;
    else if (x >= NODE_X[3]) w[3] = 1;
    else
      for (let k = 0; k < 3; k++)
        if (x < NODE_X[k + 1]) {
          const f = (x - NODE_X[k]) / (NODE_X[k + 1] - NODE_X[k]);
          w[k] = 1 - f;
          w[k + 1] = f;
          break;
        }
    return w;
  };

  const shared: Record<string, THREE.IUniform> = {
    uOn: { value: 1 },
    uParallax: { value: 1 },
    uSH: { value: shData },
    uXray: { value: 0 },
  };

  /* ── architecture ── */
  const surf = (kind: number, w: number) =>
    shaderMat(kit, { uKind: { value: kind }, uW: { value: w }, uXray: shared.uXray }, ROOM_SURFACE_FRAG);
  const floorMat = surf(0, 1.4);
  const wallMat = surf(1, 0.05);
  const ceilMat = surf(2, 1.4);

  const floor = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(19, 9)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  const ceil = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(19, 9)), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = 4.2;
  const back = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(19, 4.2)), wallMat);
  back.position.set(0, 2.1, -4.5);
  const endL = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(9, 4.2)), wallMat);
  endL.rotation.y = Math.PI / 2;
  endL.position.set(-9.5, 2.1, 0);
  const endR = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(9, 4.2)), wallMat);
  endR.rotation.y = -Math.PI / 2;
  endR.position.set(9.5, 2.1, 0);
  scene.add(floor, ceil, back, endL, endR);

  const partGeoSide = kit.track(new THREE.BoxGeometry(0.5, 4.2, 3.0));
  const partGeoTop = kit.track(new THREE.BoxGeometry(0.5, 1.2, 3.0));
  const p1 = new THREE.Mesh(partGeoSide, wallMat);
  p1.position.set(0, 2.1, -3.0);
  const p2 = new THREE.Mesh(partGeoSide, wallMat);
  p2.position.set(0, 2.1, 3.0);
  const p3 = new THREE.Mesh(partGeoTop, wallMat);
  p3.position.set(0, 3.6, 0);
  scene.add(p1, p2, p3);

  /* ── rover ── */
  const mkRover = (metal: number, alb: THREE.Color) =>
    shaderMat(
      kit,
      {
        uOn: shared.uOn,
        uParallax: shared.uParallax,
        uSH: shared.uSH,
        uMetal: { value: metal },
        uAlb: { value: new THREE.Vector3(alb.r, alb.g, alb.b) },
      },
      ROVER_FRAG
    );
  const ceramicMat = mkRover(0, new THREE.Color(0.9, 0.88, 0.84));
  const darkCeramic = mkRover(0, new THREE.Color(0.2, 0.2, 0.22));
  const chromeMat = mkRover(1, new THREE.Color(1, 1, 1));

  const rover = new THREE.Group();
  const body = new THREE.Mesh(kit.track(new THREE.CapsuleGeometry(0.55, 1.1, 10, 28)), ceramicMat);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.8;
  const dome = new THREE.Mesh(kit.track(new THREE.SphereGeometry(0.66, 40, 28)), chromeMat);
  dome.position.set(0.1, 1.62, 0);
  const ring = new THREE.Mesh(kit.track(new THREE.TorusGeometry(1.0, 0.07, 18, 72)), chromeMat);
  ring.position.y = 0.82;
  const wheelGeo = kit.track(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 24));
  const hubGeo = kit.track(new THREE.SphereGeometry(0.2, 20, 14));
  for (const wx of [-0.65, 0.65])
    for (const wz of [-0.58, 0.58]) {
      const wheel = new THREE.Mesh(wheelGeo, darkCeramic);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.32, wz);
      const hub = new THREE.Mesh(hubGeo, chromeMat);
      hub.position.set(wx, 0.32, wz + Math.sign(wz) * 0.1);
      rover.add(wheel, hub);
    }
  rover.add(body, dome, ring);
  scene.add(rover);

  const shadowMat = kit.track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `varying vec2 vUv; void main(){ float a = 1.0 - smoothstep(0.0, 1.0, length(vUv*2.0-1.0)); gl_FragColor = vec4(0.0,0.0,0.0,a*a*0.7); }`,
    })
  );
  const blob = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(3.2, 2.2)), shadowMat);
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  scene.add(blob);

  /* ── X-Ray: probe volumes, mirror-ball reflection probes, SH nodes, influence links ── */
  const xr = new THREE.Group();
  xr.visible = false;
  scene.add(xr);
  const volMat = (c: number) =>
    kit.track(new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.95, depthTest: false }));
  const mkVol = (min: THREE.Vector3, max: THREE.Vector3, c: number) => {
    const size = max.clone().sub(min);
    const bg = kit.track(new THREE.BoxGeometry(size.x, size.y, size.z));
    const eg = kit.track(new THREE.EdgesGeometry(bg));
    const m = new THREE.LineSegments(eg, volMat(c));
    m.position.copy(min.clone().add(max).multiplyScalar(0.5));
    m.renderOrder = 20;
    xr.add(m);
  };
  mkVol(new THREE.Vector3(-9.45, 0.02, -4.45), new THREE.Vector3(-0.3, 4.15, 4.45), 0xffb347);
  mkVol(new THREE.Vector3(0.3, 0.02, -4.45), new THREE.Vector3(9.45, 4.15, 4.45), 0x4dd2ff);

  const ballGeo = kit.track(new THREE.SphereGeometry(1, 40, 28));
  const probeBalls: THREE.Mesh[] = [];
  for (let r = 0; r < 2; r++) {
    const m = new THREE.Mesh(
      ballGeo,
      shaderMat(kit, { uRoom: { value: r }, uNode: { value: 0 }, uKindBall: { value: 0 }, uParallax: shared.uParallax, uSH: shared.uSH }, PROBE_BALL_FRAG)
    );
    m.position.set(r === 0 ? -4.9 : 4.9, 1.6, 0);
    m.scale.setScalar(0.62);
    m.renderOrder = 21;
    (m.material as THREE.ShaderMaterial).depthTest = false;
    probeBalls.push(m);
    xr.add(m);
  }
  const shNodes: { mesh: THREE.Mesh; k: number; z: number }[] = [];
  for (let k = 0; k < 4; k++)
    for (const z of [-2.7, 2.7]) {
      const m = new THREE.Mesh(
        ballGeo,
        shaderMat(kit, { uRoom: { value: 0 }, uNode: { value: k }, uKindBall: { value: 1 }, uParallax: shared.uParallax, uSH: shared.uSH }, PROBE_BALL_FRAG)
      );
      m.position.set(NODE_X[k], 1.1, z);
      m.scale.setScalar(0.3);
      m.renderOrder = 21;
      (m.material as THREE.ShaderMaterial).depthTest = false;
      shNodes.push({ mesh: m, k, z });
      xr.add(m);
    }

  const LINK_N = 8 + 2;
  const linkPos = new Float32Array(LINK_N * 2 * 3);
  const linkCol = new Float32Array(LINK_N * 2 * 3);
  const linkGeo = kit.track(new THREE.BufferGeometry());
  linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3));
  linkGeo.setAttribute('color', new THREE.BufferAttribute(linkCol, 3));
  const links = new THREE.LineSegments(
    linkGeo,
    kit.track(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthTest: false }))
  );
  links.frustumCulled = false;
  links.renderOrder = 22;
  xr.add(links);

  const overlay = new THREE.Scene();
  const PW = 1.5;
  const PH = 0.52;
  const legend = makePanel(kit, PW, PH, 750, 260, (g) => {
    panelFrame(g, 750, 260, 'PROBE VOLUMES', ACCENT);
    g.font = '20px ui-monospace, Menlo, monospace';
    g.fillStyle = '#ffb347';
    g.fillText('▭ AMBER reflection-probe box (parallax volume)', 24, 80);
    g.fillStyle = '#4dd2ff';
    g.fillText('▭ CYAN reflection-probe box (parallax volume)', 24, 115);
    g.fillStyle = '#e5e7eb';
    g.fillText('◉ mirror ball = captured room cubemap', 24, 155);
    g.fillStyle = '#fde68a';
    g.fillText('● SH irradiance node (L0 + L1), size = weight', 24, 190);
    g.fillStyle = '#a1a1aa';
    g.fillText('— links: probes blending into the rover', 24, 225);
  });
  overlay.add(legend);

  const cam = frontCamera(ctx, 0.55, 0);
  let phase = 0.9;
  let heading = 0;
  const tmpC = new THREE.Color();

  return {
    autoOrbit: false,
    placeCamera: cam,
    overlayScene: overlay,
    layoutOverlay: (aspect) => legend.position.set(aspect - PW / 2 - 0.04, -1 + PH / 2 + 0.05, 0),
    update: (t, dt) => {
      const { enabled: on, params: p, xray } = ctx.getState();
      const speed = p.speed ?? 0.8;
      shared.uOn.value = on ? 1 : 0;
      shared.uParallax.value = p.parallax ?? 1;
      shared.uXray.value = xray ? 1 : 0;
      phase += dt * speed * 0.55;
      const x = 6.3 * Math.sin(phase);
      const vx = Math.cos(phase);
      const z = 0.5 * Math.sin(phase * 2.0);
      const targetHeading = vx >= 0 ? 0 : Math.PI;
      heading = damp(heading, targetHeading, 4, dt);
      rover.position.set(x, 0, z);
      rover.rotation.y = -heading;
      ring.rotation.set(Math.PI / 2 + 0.28, t * 1.4, 0);
      dome.position.y = 1.62 + 0.04 * Math.sin(t * 2);
      blob.position.x = x;
      blob.position.z = z;

      xr.visible = xray;
      legend.visible = xray;

      const wB = sstep(-1.6, 1.6, x);
      const sw = shWeights(x);
      if (xray) {
        probeBalls[0].scale.setScalar(0.45 + 0.4 * (1 - wB));
        probeBalls[1].scale.setScalar(0.45 + 0.4 * wB);
        const roverC = new THREE.Vector3(x, 1.3, z);
        let li = 0;
        const put = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Color, wgt: number) => {
          const on2 = wgt > 0.03;
          for (let q = 0; q < 2; q++) {
            const pt = q === 0 ? a : on2 ? b : a;
            const o = (li * 2 + q) * 3;
            linkPos[o] = pt.x;
            linkPos[o + 1] = pt.y;
            linkPos[o + 2] = pt.z;
            linkCol[o] = c.r * wgt;
            linkCol[o + 1] = c.g * wgt;
            linkCol[o + 2] = c.b * wgt;
          }
          li++;
        };
        for (const nd of shNodes) {
          const w = sw[nd.k];
          nd.mesh.scale.setScalar(0.2 + 0.28 * w);
          const i0 = nd.k * 4;
          tmpC.setRGB(shData[i0].x, shData[i0].y, shData[i0].z);
          put(nd.mesh.position, roverC, tmpC, w);
        }
        put(probeBalls[0].position, roverC, tmpC.set(0xffb347), 1 - wB);
        put(probeBalls[1].position, roverC, tmpC.set(0x4dd2ff), wB);
        linkGeo.attributes.position.needsUpdate = true;
        linkGeo.attributes.color.needsUpdate = true;
      }

      if (!on) return 'GLOBAL FALLBACK · NO LOCAL BOUNCE';
      const pa = Math.round((1 - wB) * 100);
      return `PROBES ON · BOX-PROJECTED · ROOM BLEND ${pa}% AMBER / ${100 - pa}% CYAN · PARALLAX ${(p.parallax ?? 1).toFixed(2)}`;
    },
    dispose: () => kit.disposeAll(),
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
 *  2 · PHOTOMETRIC LIGHTS · IES PROFILES
 * ═══════════════════════════════════════════════════════════════════════════ */

const IES_NAMES = ['SCONCE', 'TWIN-LOBE', 'LOUVER', 'STAR-BEAM'];
const IES_BASE_CD = [1700, 1415.4, 1150, 2000];
const gauss = (x: number, s: number) => Math.exp(-((x / s) * (x / s)));

/** Procedural candela distributions I(θ, φ) — θ from the nadir aim axis, φ around it. */
function iesRaw(p: number, th: number, ph: number): number {
  switch (p) {
    case 0:
      return (gauss(th, 0.42) + 0.38 * gauss(th - 0.88, 0.16)) * sstep(1.15, 0.95, th);
    case 1:
      return gauss(th - 0.62, 0.3) * (0.12 + 0.88 * Math.pow(Math.abs(Math.cos(ph)), 3)) + 0.12 * gauss(th, 0.3);
    case 2:
      return sstep(0.82, 0.7, th) * (1 - 0.5 * (th / 0.8) * (th / 0.8)) * (0.35 + 0.65 * sstep(0.2, 0.8, Math.abs(Math.cos(5 * ph))));
    default:
      return sstep(0.28 + 0.52 * Math.pow(Math.abs(Math.cos(3 * ph)), 4) + 0.06, 0.28 + 0.52 * Math.pow(Math.abs(Math.cos(3 * ph)), 4) - 0.06, th) * (0.7 + 0.3 * gauss(th, 0.5));
  }
}
const IES_MAX = [0, 1, 2, 3].map((p) => {
  let m = 1e-6;
  for (let i = 0; i < 90; i++) for (let j = 0; j < 72; j++) m = Math.max(m, iesRaw(p, (i / 89) * Math.PI, (j / 72) * Math.PI * 2));
  return m;
});
const iesNorm = (p: number, th: number, ph: number) => clamp(iesRaw(p, th, ph) / IES_MAX[p], 0, 1);
const isoNorm = (th: number) => sstep(0.72, 0.5, th);

const IES_FRAG = /* glsl */ `
  uniform sampler2D uIES;
  uniform float uOn;
  uniform float uProfile;
  uniform float uK;
  uniform vec3 uFixPos[4];
  uniform float uFixShift[4];
  uniform vec3 uBaseN;
  uniform vec3 uTan;
  uniform vec3 uAlb;
  uniform float uRib;
  uniform float uXray;
  varying vec3 vW;
  varying vec3 vN;
  ${HASH_GLSL}

  float iesLookup(float theta, float phi, float prof) {
    float u = clamp(theta / 3.14159265, 0.0, 1.0);
    u = (u * 127.0 + 0.5) / 128.0;
    float pf = fract(phi / 6.2831853) * 64.0 - 0.5;
    float f0 = floor(pf);
    float w = pf - f0;
    float r0 = mod(f0, 64.0);
    float r1 = mod(f0 + 1.0, 64.0);
    float v0 = (prof * 64.0 + r0 + 0.5) / 256.0;
    float v1 = (prof * 64.0 + r1 + 0.5) / 256.0;
    return mix(texture2D(uIES, vec2(u, v0)).r, texture2D(uIES, vec2(u, v1)).r, w);
  }
  float isoLookup(float th) { return 1.0 - smoothstep(0.5, 0.72, th); }

  void main() {
    vec3 P = vW;
    vec3 N = normalize(vN);
    if (uRib > 0.5) {
      float u = dot(P, uTan);
      float rib = sin(u * 6.2831853 / 0.24);
      N = normalize(uBaseN + uTan * rib * 0.6);
    }
    vec3 E = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      vec3 L = P - uFixPos[i];
      float d2 = dot(L, L);
      vec3 dir = L * inversesqrt(max(d2, 1.0e-4));
      float th = acos(clamp(-dir.y, -1.0, 1.0));
      float ph = atan(dir.z, dir.x + 1.0e-6) - uFixShift[i];
      float I = uOn > 0.5 ? iesLookup(th, ph, uProfile) : isoLookup(th);
      float ci = max(dot(N, -dir), 0.0);
      E += vec3(1.0, 0.88, 0.70) * I * ci / (d2 + 0.25);
    }
    float grain = 0.94 + 0.12 * hash21(floor(P.xy * 90.0) + floor(P.z * 90.0));
    vec3 col = uAlb * grain * (E * uK + 0.022);
    col *= mix(1.0, 0.7, uXray);
    gl_FragColor = vec4(col, 1.0);
    ${FRAG_TAIL}
  }
`;

function setupIES(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, renderer } = ctx;
  const kit = createKit();
  ownLighting(ctx, 0x050507);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.5;

  /* candela table: 128 θ samples × 64 φ rows × 4 profiles packed in one R8 texture */
  const TW = 128;
  const TH = 64;
  const data = new Uint8Array(TW * TH * 4);
  for (let p = 0; p < 4; p++)
    for (let j = 0; j < TH; j++)
      for (let i = 0; i < TW; i++)
        data[(p * TH + j) * TW + i] = Math.round(iesNorm(p, (i / (TW - 1)) * Math.PI, ((j + 0.5) / TH) * Math.PI * 2) * 255);
  const iesTex = kit.track(new THREE.DataTexture(data, TW, TH * 4, THREE.RedFormat, THREE.UnsignedByteType));
  iesTex.minFilter = THREE.LinearFilter;
  iesTex.magFilter = THREE.LinearFilter;
  iesTex.generateMipmaps = false;
  iesTex.needsUpdate = true;

  const FIX_X = [-7.5, -2.5, 2.5, 7.5];
  const FIX_Y = 3.5;
  const FIX_Z = -2.35;
  const fixPos = FIX_X.map((x) => new THREE.Vector3(x, FIX_Y, FIX_Z));
  const fixShift = [0, 0, 0, 0];

  const shared: Record<string, THREE.IUniform> = {
    uIES: { value: iesTex },
    uOn: { value: 1 },
    uProfile: { value: 1 },
    uK: { value: 2.4 },
    uFixPos: { value: fixPos },
    uFixShift: { value: fixShift },
    uXray: { value: 0 },
  };
  const mk = (alb: number, baseN: THREE.Vector3, tan: THREE.Vector3, rib: number) =>
    shaderMat(
      kit,
      {
        ...shared,
        uAlb: { value: new THREE.Vector3(alb, alb, alb) },
        uBaseN: { value: baseN },
        uTan: { value: tan },
        uRib: { value: rib },
      },
      IES_FRAG
    );
  const ribbedMat = mk(0.82, new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), 1);
  const floorMat = mk(0.3, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), 0);
  const ceilMat = mk(0.6, new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0), 0);
  const objMat = mk(0.8, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), 0);

  const wall = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(24, 3.6, 1, 1)), ribbedMat);
  wall.position.set(0, 1.8, -3);
  const floor = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(24, 10)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 2);
  const ceil = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(24, 10)), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, 3.6, 2);
  scene.add(wall, floor, ceil);

  const trimMat = kit.track(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.6, 1.8) }));
  const trimGeo = kit.track(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 28));
  const rimGeo = kit.track(new THREE.TorusGeometry(0.22, 0.03, 8, 28));
  const rimMat = kit.track(new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.4, metalness: 0.7 }));
  for (const f of fixPos) {
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(f.x, 3.57, f.z);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(f.x, 3.58, f.z);
    scene.add(trim, rim);
  }
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));

  /* pedestals + sculpture under each fixture show the light on 3D forms */
  const pedGeo = kit.track(new THREE.CylinderGeometry(0.36, 0.4, 0.9, 32));
  const orbGeo = kit.track(new THREE.SphereGeometry(0.34, 36, 24));
  for (const x of FIX_X) {
    const ped = new THREE.Mesh(pedGeo, objMat);
    ped.position.set(x, 0.45, -1.35);
    const orb = new THREE.Mesh(orbGeo, objMat);
    orb.position.set(x, 1.22, -1.35);
    scene.add(ped, orb);
  }

  /* ── X-Ray: 3D polar candela solids ── */
  const cageGeo = kit.track(new THREE.SphereGeometry(1, 56, 32));
  const cagePos = cageGeo.attributes.position as THREE.BufferAttribute;
  const dirs: THREE.Vector3[] = [];
  for (let i = 0; i < cagePos.count; i++) dirs.push(new THREE.Vector3().fromBufferAttribute(cagePos, i).normalize());
  const cageCol = new Float32Array(cagePos.count * 3);
  cageGeo.setAttribute('color', new THREE.BufferAttribute(cageCol, 3));
  const wireMat = kit.track(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      wireframe: true,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    })
  );
  const fillMat = kit.track(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.22,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const cages = new THREE.Group();
  cages.visible = false;
  const cageWires: THREE.Mesh[] = [];
  for (const f of fixPos) {
    const w = new THREE.Mesh(cageGeo, wireMat);
    const fl = new THREE.Mesh(cageGeo, fillMat);
    w.renderOrder = 30;
    fl.renderOrder = 29;
    const holder = new THREE.Group();
    holder.position.copy(f);
    holder.add(w, fl);
    cages.add(holder);
    cageWires.push(w, fl);
  }
  scene.add(cages);
  let cageKey = '';
  const rebuildCage = (on: boolean, prof: number) => {
    const key = `${on ? 1 : 0}:${prof}`;
    if (key === cageKey) return;
    cageKey = key;
    const SIZE = 1.7;
    for (let i = 0; i < dirs.length; i++) {
      const d = dirs[i];
      const th = Math.acos(clamp(-d.y, -1, 1));
      const ph = Math.atan2(d.z, d.x + 1e-6);
      const I = on ? iesNorm(prof, th, ph) : isoNorm(th);
      const r = 0.06 + SIZE * Math.pow(I, 0.85);
      cagePos.setXYZ(i, d.x * r, d.y * r, d.z * r);
      // amber (low) → white-hot (peak)
      cageCol[i * 3] = 0.55 + 0.45 * I;
      cageCol[i * 3 + 1] = 0.28 + 0.7 * I * I;
      cageCol[i * 3 + 2] = 0.05 + 0.75 * I * I * I;
    }
    cagePos.needsUpdate = true;
    (cageGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    cageGeo.computeBoundingSphere();
  };

  const overlay = new THREE.Scene();
  const PW = 1.4;
  const PH = 0.4;
  const legend = makePanel(kit, PW, PH, 700, 200, (g) => {
    panelFrame(g, 700, 200, 'POLAR CANDELA SOLID  I(θ, φ)', ACCENT);
    const grad = g.createLinearGradient(30, 0, 670, 0);
    grad.addColorStop(0, '#8c4a0d');
    grad.addColorStop(0.5, '#f5a623');
    grad.addColorStop(1, '#ffffff');
    g.fillStyle = grad;
    g.fillRect(30, 66, 640, 40);
    g.font = '19px ui-monospace, Menlo, monospace';
    g.fillStyle = '#fbbf24';
    g.fillText('0 cd', 30, 138);
    g.fillText('peak candela →', 480, 138);
    g.fillStyle = '#c9c9d6';
    g.fillText('radius of the cage = intensity in that direction', 30, 176);
  });
  overlay.add(legend);

  const cam = frontCamera(ctx, 0.7, -1);
  let spin = 0;

  return {
    autoOrbit: false,
    placeCamera: cam,
    overlayScene: overlay,
    layoutOverlay: (aspect) => legend.position.set(aspect - PW / 2 - 0.04, -1 + PH / 2 + 0.05, 0),
    update: (_t, dt) => {
      const { enabled: on, params: p, xray } = ctx.getState();
      const prof = clamp(Math.round(p.profile ?? 1), 0, 3);
      const inten = p.intensity ?? 1.3;
      spin += dt * 0.25;
      shared.uOn.value = on ? 1 : 0;
      shared.uProfile.value = prof;
      shared.uK.value = 3.6 * (inten / 1.3);
      shared.uXray.value = xray ? 1 : 0;
      for (let i = 0; i < 4; i++) fixShift[i] = on && prof >= 2 ? spin * (i % 2 ? 1 : -1) + i * 0.4 : 0;
      cages.visible = xray;
      legend.visible = xray;
      if (xray) {
        rebuildCage(on, prof);
        cages.children.forEach((holder, i) => {
          holder.rotation.y = -fixShift[i];
        });
      }
      if (!on) return 'ISOTROPIC SPOT · NO OPTICS';
      return `IES PROFILE · ${IES_NAMES[prof]} · ${Math.round(IES_BASE_CD[prof] * inten)} cd`;
    },
    dispose: () => {
      cageWires.length = 0;
      kit.disposeAll();
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
 *  3 · CLUSTERED / TILED LIGHTING
 * ═══════════════════════════════════════════════════════════════════════════ */

const NX = 16;
const NY = 9;
const NZ = 8;
const MAXL = 32;
const ZN = 3;
const ZF = 48;
const LOGR = Math.log(ZF / ZN);
const MAX_LIGHTS = 64;

const CLUSTER_FRAG = /* glsl */ `
  uniform vec3 uLP[${MAX_LIGHTS}];
  uniform vec3 uLC[${MAX_LIGHTS}];
  uniform float uCount;
  uniform float uRad;
  uniform float uMode;
  uniform float uXray;
  uniform vec2 uRes;
  uniform sampler2D uBins;
  uniform float uZN;
  uniform float uLogR;
  uniform float uTime;
  uniform vec3 uAlbedo;
  uniform float uShin;
  uniform float uKind;
  varying vec3 vW;
  varying vec3 vN;
  varying float vVZ;
  ${HASH_GLSL}

  vec3 shadeLight(int i, vec3 P, vec3 N, vec3 V, vec3 alb, float shin, float wet) {
    vec3 L = uLP[i] - P;
    float d2 = dot(L, L);
    float d = sqrt(d2);
    L /= max(d, 1.0e-4);
    float x = d / uRad;
    float win = clamp(1.0 - x * x * x * x, 0.0, 1.0);
    win *= win;
    float att = win / (d2 + 1.5);
    float nl = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V);
    float sp = pow(max(dot(N, H), 0.0), shin) * (shin + 8.0) / 70.0 * wet;
    return uLC[i] * (alb * nl + vec3(sp)) * att * 3.2;
  }

  vec3 heat(float c) {
    vec3 col = vec3(0.02, 0.05, 0.42);
    col = mix(col, vec3(0.05, 0.55, 0.95), smoothstep(0.0, 1.5, c));
    col = mix(col, vec3(0.08, 0.85, 0.30), smoothstep(1.5, 3.0, c));
    col = mix(col, vec3(0.80, 0.92, 0.10), smoothstep(4.0, 6.5, c));
    col = mix(col, vec3(1.00, 0.72, 0.05), smoothstep(7.0, 10.0, c));
    col = mix(col, vec3(1.00, 0.12, 0.06), smoothstep(10.5, 13.0, c));
    col = mix(col, vec3(1.00, 0.95, 0.90), smoothstep(16.0, 26.0, c));
    return col;
  }

  void main() {
    vec3 P = vW;
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - P);
    vec3 alb = uAlbedo;
    float shin = uShin;
    float wet = 0.5;
    vec3 emis = vec3(0.0);
    if (uKind < 0.5) {
      vec2 g = P.xz / 1.3;
      vec2 f = fract(g);
      float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
      float grout = smoothstep(0.0, 0.035, edge);
      alb = (vec3(0.07, 0.075, 0.095) + 0.05 * hash21(floor(g))) * mix(0.4, 1.0, grout);
      float wn = smoothstep(0.35, 0.7, vnoise(P.xz * 0.35));
      wet = mix(0.4, 1.4, wn);
      shin = mix(24.0, 220.0, wn);
    } else if (uKind > 1.5) {
      vec2 g = vec2(P.x + P.z, P.y) / vec2(1.7, 1.5);
      vec2 id = floor(g);
      vec2 f = fract(g);
      float win = step(0.18, f.x) * step(f.x, 0.82) * step(0.22, f.y) * step(f.y, 0.78);
      float lit = step(0.55, hash21(id)) * step(1.0, P.y);
      vec3 wc = mix(vec3(1.0, 0.62, 0.25), vec3(0.3, 0.8, 1.0), step(0.5, hash21(id + 7.3)));
      emis = wc * win * lit * 0.55;
      alb = vec3(0.05, 0.06, 0.09);
    }
    vec3 acc = vec3(0.0);
    int cnt = 0;
    if (uMode > 0.5) {
      vec2 tuv = gl_FragCoord.xy / uRes;
      int sx = int(clamp(floor(tuv.x * ${NX}.0), 0.0, ${NX - 1}.0));
      int sy = int(clamp(floor(tuv.y * ${NY}.0), 0.0, ${NY - 1}.0));
      float zl = log(max(vVZ, uZN) / uZN) / uLogR * ${NZ}.0;
      int sz = int(clamp(floor(zl), 0.0, ${NZ - 1}.0));
      int cl = sx + ${NX} * (sy + ${NY} * sz);
      int n = int(texelFetch(uBins, ivec2(0, cl), 0).r + 0.5);
      for (int k = 0; k < ${MAXL}; k++) {
        if (k >= n) break;
        int idx = int(texelFetch(uBins, ivec2(k + 1, cl), 0).r + 0.5);
        acc += shadeLight(idx, P, N, V, alb, shin, wet);
      }
      cnt = n;
    } else {
      int total = int(uCount + 0.5);
      for (int i = 0; i < ${MAX_LIGHTS}; i++) {
        if (i >= total) break;
        acc += shadeLight(i, P, N, V, alb, shin, wet);
      }
      cnt = total;
    }
    vec3 col = acc + alb * vec3(0.018, 0.02, 0.04) + emis;
    if (uXray > 0.5) {
      vec3 hc = heat(float(cnt));
      vec2 tg = gl_FragCoord.xy / uRes * vec2(${NX}.0, ${NY}.0);
      vec2 fr = fract(tg);
      vec2 fw = max(fwidth(tg), vec2(1.0e-4));
      float edge = min(min(fr.x, 1.0 - fr.x) / fw.x, min(fr.y, 1.0 - fr.y) / fw.y);
      float line = 1.0 - smoothstep(0.6, 1.6, edge);
      float l = dot(col, vec3(0.3, 0.55, 0.15));
      col = mix(vec3(l) * 0.35, hc, 0.82);
      col = mix(col, vec3(1.0), line * 0.5);
    }
    gl_FragColor = vec4(col, 1.0);
    #ifdef TONE_MAPPING
    if (uXray < 0.5) gl_FragColor.rgb = toneMapping(gl_FragColor.rgb);
    #endif
    #include <colorspace_fragment>
  }
`;

function setupClustered(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, camera, renderer } = ctx;
  const kit = createKit();
  ownLighting(ctx, 0x040409);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  /* cluster light-list texture: per cluster [count, idx0 … idx31] */
  const NC = NX * NY * NZ;
  const STRIDE = MAXL + 1;
  const binData = new Float32Array(STRIDE * NC);
  const binTex = kit.track(new THREE.DataTexture(binData, STRIDE, NC, THREE.RedFormat, THREE.FloatType));
  binTex.minFilter = THREE.NearestFilter;
  binTex.magFilter = THREE.NearestFilter;
  binTex.generateMipmaps = false;
  binTex.needsUpdate = true;

  const lpArr = Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3());
  const lcArr = Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3());
  const lightHue = (i: number) => new THREE.Color().setHSL(frac(i * 0.145 + 0.02), 0.95, 0.55);
  for (let i = 0; i < MAX_LIGHTS; i++) {
    const c = lightHue(i);
    lcArr[i].set(c.r, c.g, c.b);
  }

  const shared: Record<string, THREE.IUniform> = {
    uLP: { value: lpArr },
    uLC: { value: lcArr },
    uCount: { value: 48 },
    uRad: { value: 2.4 },
    uMode: { value: 1 },
    uXray: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uBins: { value: binTex },
    uZN: { value: ZN },
    uLogR: { value: LOGR },
    uTime: { value: 0 },
  };
  const mk = (alb: number[], shin: number, kind: number) =>
    shaderMat(kit, { ...shared, uAlbedo: { value: new THREE.Vector3(...alb) }, uShin: { value: shin }, uKind: { value: kind } }, CLUSTER_FRAG);

  /* plaza */
  const floor = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(26, 26)), mk([0.1, 0.1, 0.12], 60, 0));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const facadeMat = mk([0.05, 0.06, 0.09], 20, 2);
  const wallGeo = kit.track(new THREE.PlaneGeometry(26, 9));
  const mkWall = (x: number, z: number, ry: number) => {
    const w = new THREE.Mesh(wallGeo, facadeMat);
    w.position.set(x, 4.5, z);
    w.rotation.y = ry;
    scene.add(w);
  };
  mkWall(0, -13, 0);
  mkWall(0, 13, Math.PI);
  mkWall(-13, 0, Math.PI / 2);
  mkWall(13, 0, -Math.PI / 2);

  const spinners: THREE.Mesh[] = [];
  const addSculpt = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, spin = false) => {
    kit.track(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    scene.add(m);
    if (spin) spinners.push(m);
    return m;
  };
  const concrete = mk([0.55, 0.56, 0.6], 30, 1);
  const chromeish = mk([0.8, 0.82, 0.88], 140, 1);
  const magenta = mk([0.75, 0.2, 0.55], 50, 1);
  const teal = mk([0.15, 0.6, 0.62], 60, 1);
  const gold = mk([0.85, 0.62, 0.18], 90, 1);
  addSculpt(new THREE.CylinderGeometry(1.1, 1.3, 0.7, 40), concrete, 0, 0.35, 0);
  addSculpt(new THREE.TorusKnotGeometry(0.85, 0.28, 160, 24), chromeish, 0, 1.9, 0, true);
  addSculpt(new THREE.BoxGeometry(1.3, 3.2, 1.3), concrete, -6, 1.6, -4);
  addSculpt(new THREE.BoxGeometry(1.0, 4.4, 1.0), magenta, 6.5, 2.2, -5);
  addSculpt(new THREE.IcosahedronGeometry(1.25, 1), teal, 4, 1.35, 5, true);
  addSculpt(new THREE.CylinderGeometry(0.7, 0.7, 2.6, 36), gold, -5, 1.3, 4.5);
  addSculpt(new THREE.SphereGeometry(1.0, 48, 32), chromeish, -8.5, 1.0, -0.5);
  addSculpt(new THREE.OctahedronGeometry(1.4, 0), magenta, 8.5, 1.6, 2.5, true);
  addSculpt(new THREE.BoxGeometry(2.6, 0.9, 1.0), teal, 2, 0.45, -7);
  addSculpt(new THREE.ConeGeometry(0.9, 2.6, 5), gold, -2.5, 1.3, 7.5);

  /* orbiting point lights (visible as small emissive beads) */
  const beadGeo = kit.track(new THREE.SphereGeometry(0.17, 14, 10));
  const beadMat = kit.track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const beads = new THREE.InstancedMesh(beadGeo, beadMat, MAX_LIGHTS);
  beads.frustumCulled = false;
  const tmpCol = new THREE.Color();
  for (let i = 0; i < MAX_LIGHTS; i++) beads.setColorAt(i, tmpCol.copy(lightHue(i)).multiplyScalar(2.2));
  beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(beads);
  kit.track(beads as unknown as Disposable);
  const mtx = new THREE.Matrix4();

  /* overlay legend */
  const overlay = new THREE.Scene();
  const PW = 1.4;
  const PH = 0.46;
  const legend = makePanel(kit, PW, PH, 700, 230, (g) => {
    panelFrame(g, 700, 230, 'LIGHTS EVALUATED PER TILE', ACCENT);
    const grad = g.createLinearGradient(30, 0, 670, 0);
    grad.addColorStop(0, '#05106b');
    grad.addColorStop(0.1, '#0d8cf2');
    grad.addColorStop(0.22, '#14d94d');
    grad.addColorStop(0.45, '#ccea1a');
    grad.addColorStop(0.62, '#ffb80d');
    grad.addColorStop(0.82, '#ff1f0f');
    grad.addColorStop(1, '#fff2e6');
    g.fillStyle = grad;
    g.fillRect(30, 62, 640, 50);
    g.font = '19px ui-monospace, Menlo, monospace';
    g.fillStyle = '#93c5fd';
    g.fillText('0', 30, 142);
    g.fillStyle = '#86efac';
    g.fillText('2–4', 150, 142);
    g.fillStyle = '#fde047';
    g.fillText('6–10', 330, 142);
    g.fillStyle = '#fca5a5';
    g.fillText('12+', 520, 142);
    g.fillStyle = '#c9c9d6';
    g.fillText('white gridlines = 16×9 screen tiles (× 8 depth slices)', 30, 190);
  });
  overlay.add(legend);

  /* ── per-frame binning ── */
  const view = new THREE.Matrix4();
  const vp = new THREE.Vector3();
  const rayDir = new THREE.Vector3();
  const floorP = new THREE.Vector3();
  const sliceOf = (z: number) => clamp(Math.floor((Math.log(Math.max(z, ZN) / ZN) / LOGR) * NZ), 0, NZ - 1);

  const binLights = (count: number, R: number) => {
    for (let c = 0; c < NC; c++) binData[c * STRIDE] = 0;
    camera.updateMatrixWorld();
    view.copy(camera.matrixWorldInverse);
    const P00 = camera.projectionMatrix.elements[0];
    const P11 = camera.projectionMatrix.elements[5];
    for (let i = 0; i < count; i++) {
      vp.copy(lpArr[i]).applyMatrix4(view);
      const zc = -vp.z;
      const zmax = zc + R + 0.05;
      if (zmax <= 0.1) continue;
      const zmin = Math.max(zc - R - 0.05, 0.1);
      let nx0 = Infinity;
      let nx1 = -Infinity;
      let ny0 = Infinity;
      let ny1 = -Infinity;
      for (const zz of [zmin, zmax]) {
        for (const o of [-R, R]) {
          const nx = (P00 * (vp.x + o)) / zz;
          const ny = (P11 * (vp.y + o)) / zz;
          nx0 = Math.min(nx0, nx);
          nx1 = Math.max(nx1, nx);
          ny0 = Math.min(ny0, ny);
          ny1 = Math.max(ny1, ny);
        }
      }
      if (nx1 < -1 || nx0 > 1 || ny1 < -1 || ny0 > 1) continue;
      const sx0 = clamp(Math.floor((nx0 * 0.5 + 0.5) * NX), 0, NX - 1);
      const sx1 = clamp(Math.floor((nx1 * 0.5 + 0.5) * NX), 0, NX - 1);
      const sy0 = clamp(Math.floor((ny0 * 0.5 + 0.5) * NY), 0, NY - 1);
      const sy1 = clamp(Math.floor((ny1 * 0.5 + 0.5) * NY), 0, NY - 1);
      const s0 = sliceOf(zmin);
      const s1 = sliceOf(zmax);
      for (let sz = s0; sz <= s1; sz++)
        for (let sy = sy0; sy <= sy1; sy++)
          for (let sx = sx0; sx <= sx1; sx++) {
            const c = sx + NX * (sy + NY * sz);
            const n = binData[c * STRIDE];
            if (n < MAXL) {
              binData[c * STRIDE + 1 + n] = i;
              binData[c * STRIDE] = n + 1;
            }
          }
    }
    binTex.needsUpdate = true;

    // Average lights evaluated per screen tile where the plaza floor is visible
    let sum = 0;
    let valid = 0;
    for (let ty = 0; ty < NY; ty++)
      for (let tx = 0; tx < NX; tx++) {
        const ndcx = ((tx + 0.5) / NX) * 2 - 1;
        const ndcy = ((ty + 0.5) / NY) * 2 - 1;
        rayDir.set(ndcx, ndcy, 0.5).unproject(camera).sub(camera.position).normalize();
        if (rayDir.y >= -0.02) continue;
        const tt = -camera.position.y / rayDir.y;
        floorP.copy(camera.position).addScaledVector(rayDir, tt);
        if (Math.abs(floorP.x) > 13 || Math.abs(floorP.z) > 13) continue;
        vp.copy(floorP).applyMatrix4(view);
        const sz = sliceOf(-vp.z);
        sum += binData[(tx + NX * (ty + NY * sz)) * STRIDE];
        valid++;
      }
    return valid > 0 ? sum / valid : 0;
  };

  const sizeV = new THREE.Vector2();
  let avgShown = 5;

  return {
    update: (t, dt) => {
      const { enabled: on, params: p, xray } = ctx.getState();
      const count = clamp(Math.round(p.lightCount ?? 48), 8, MAX_LIGHTS);
      const R = p.radius ?? 2.4;

      for (let i = 0; i < MAX_LIGHTS; i++) {
        const ring = 2.5 + 7.2 * frac(i * 0.618 + 0.13);
        const dir = i % 2 ? 1 : -1;
        const w = (0.22 + 0.32 * frac(i * 0.37)) * dir * 0.7;
        const a = i * 2.39996 + t * w;
        const y = 0.7 + 1.7 * frac(i * 0.41) + 0.25 * Math.sin(t * 0.9 + i);
        lpArr[i].set(Math.cos(a) * ring, y, Math.sin(a) * ring);
        mtx.makeTranslation(lpArr[i].x, lpArr[i].y, lpArr[i].z);
        beads.setMatrixAt(i, mtx);
      }
      beads.count = count;
      beads.instanceMatrix.needsUpdate = true;
      if (beads.instanceColor) beads.instanceColor.needsUpdate = true;

      renderer.getDrawingBufferSize(sizeV);
      (shared.uRes.value as THREE.Vector2).copy(sizeV);
      shared.uCount.value = count;
      shared.uRad.value = R;
      shared.uMode.value = on ? 1 : 0;
      shared.uXray.value = xray ? 1 : 0;
      shared.uTime.value = t;
      for (const s of spinners) s.rotation.y += dt * 0.5;

      const avg = binLights(count, R);
      avgShown = damp(avgShown, avg, 4, dt);
      legend.visible = xray;

      if (!on) return `NAIVE FORWARD · ${count} LIGHTS/PX`;
      const red = Math.round((1 - Math.min(1, avgShown / count)) * 100);
      return `CLUSTERED ON · AVG ${avgShown.toFixed(1)} LIGHTS/TILE · −${red}% EVALS`;
    },
    overlayScene: overlay,
    layoutOverlay: (aspect) => legend.position.set(aspect - PW / 2 - 0.04, -1 + PH / 2 + 0.05, 0),
    dispose: () => {
      beads.dispose();
      kit.disposeAll();
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
 *  4 · PHYSICALLY BASED SUN & SKY INTENSITY
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Sun normal-incidence illuminance (lux) from elevation — Beer-Lambert air-mass model. */
const sunLux = (elevRad: number) => 133000 * Math.exp(-0.186 / Math.max(Math.sin(elevRad), 0.05));
/** Diffuse sky horizontal illuminance (lux). */
const skyLux = (elevRad: number) => 5000 + 14700 * Math.pow(Math.max(Math.sin(elevRad), 0), 0.8);
const EXPO_C = 0.2;
const BULB_L = 22600;
const LAMP_CD = 64;

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
  }
`;
const SKY_FRAG = /* glsl */ `
  uniform vec3 uSunDir;
  uniform float uSkyL;
  uniform float uSunL;
  uniform float uXray;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, 0.0, 1.0);
    vec3 zen = vec3(0.14, 0.36, 0.95);
    vec3 hor = vec3(0.66, 0.80, 1.0);
    vec3 c = mix(hor, zen, pow(h, 0.5));
    c = mix(vec3(0.42, 0.40, 0.38), c, smoothstep(-0.12, 0.04, d.y));
    float cs = max(dot(d, uSunDir), 0.0);
    c += vec3(1.0, 0.85, 0.6) * (pow(cs, 10.0) * 0.4 + pow(cs, 220.0) * 2.0);
    vec3 col = c * uSkyL;
    col = mix(col, vec3(1.0, 0.95, 0.85) * uSunL, smoothstep(0.99955, 0.99975, cs));
    if (uXray > 0.5) col = vec3(0.03, 0.035, 0.07);
    gl_FragColor = vec4(col, 1.0);
    #ifdef TONE_MAPPING
    if (uXray < 0.5) gl_FragColor.rgb = toneMapping(gl_FragColor.rgb);
    #endif
    #include <colorspace_fragment>
  }
`;

function setupSunSky(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, renderer } = ctx;
  const kit = createKit();
  ownLighting(ctx, 0x6aa2e8);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;

  const shared = {
    uMode: { value: 1 },
    uESky: { value: 15000 },
    uSkyCol: { value: new THREE.Vector3(0.80, 0.90, 1.0) },
    uGndCol: { value: new THREE.Vector3(0.75, 0.70, 0.62).multiplyScalar(0.28) },
    uXray: { value: 0 },
    uLuxScale: { value: 1 },
  };

  const patch = (mat: THREE.MeshStandardMaterial) => {
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGiWorld;\nvarying vec3 vGiNormal;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvGiWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvGiNormal = normalize(mat3(modelMatrix) * objectNormal);'
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `#include <common>
varying vec3 vGiWorld;
varying vec3 vGiNormal;
uniform float uMode; uniform float uESky; uniform vec3 uSkyCol; uniform vec3 uGndCol;
uniform float uXray; uniform float uLuxScale;
float gLux = 0.0;
float skyVis(vec3 p) {
  float inX = step(-2.75, p.x) * step(p.x, 2.75);
  float inZ = step(p.z, -2.99) * step(-9.8, p.z);
  float inY = step(p.y, 5.65);
  float d = max(-3.0 - p.z, 0.0);
  float vis = 0.55 * exp(-d / 3.2) + 0.01;
  return mix(1.0, vis, inX * inZ * inY);
}
vec3 luxFalse(float lux) {
  float t = log2(max(lux, 1.0)) / 3.321928;
  vec3 c0 = vec3(0.30, 0.05, 0.55);
  vec3 c1 = vec3(0.10, 0.28, 0.95);
  vec3 c2 = vec3(0.10, 0.82, 0.28);
  vec3 c3 = vec3(1.0, 0.90, 0.10);
  vec3 c4 = vec3(0.95, 0.12, 0.08);
  vec3 c = c0 * (0.35 + 0.65 * smoothstep(0.0, 2.0, t));
  c = mix(c, c1, smoothstep(2.0, 3.0, t));
  c = mix(c, c2, smoothstep(3.0, 4.0, t));
  c = mix(c, c3, smoothstep(4.0, 4.7, t));
  c = mix(c, c4, smoothstep(4.7, 5.0, t));
  return pow(c, vec3(2.2));
}`
        )
        .replace(
          '#include <lights_fragment_end>',
          /* glsl */ `#include <lights_fragment_end>
{
  vec3 gn = normalize(vGiNormal);
  float up = 0.5 + 0.5 * gn.y;
  float vis = skyVis(vGiWorld + gn * 0.06);
  if (uMode > 0.5) {
    vec3 irr = mix(uGndCol, uSkyCol, up) * uESky * vis;
    reflectedLight.indirectDiffuse += irr * diffuseColor.rgb * RECIPROCAL_PI;
  } else {
    reflectedLight.indirectDiffuse += vec3(0.5) * mix(0.6, 1.0, up) * diffuseColor.rgb;
  }
  vec3 dd = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  float lumA = max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.05);
  gLux = PI * dot(dd, vec3(0.2126, 0.7152, 0.0722)) / lumA * uLuxScale;
}`
        )
        .replace(
          '#include <tonemapping_fragment>',
          /* glsl */ `#ifdef TONE_MAPPING
  if (uXray < 0.5) gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif
  if (uXray > 0.5) gl_FragColor.rgb = luxFalse(gLux);`
        );
    };
    mat.customProgramCacheKey = () => 'w18-phys-sun-sky';
    mat.needsUpdate = true;
    return mat;
  };

  /* slab texture for the courtyard */
  const slabCanvas = document.createElement('canvas');
  slabCanvas.width = 256;
  slabCanvas.height = 256;
  {
    const g = slabCanvas.getContext('2d');
    if (g) {
      g.fillStyle = '#d9d2c3';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const v = 200 + Math.floor(((i * 7 + j * 13) % 5) * 5);
          g.fillStyle = `rgb(${v + 12},${v + 6},${v - 6})`;
          g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
        }
    }
  }
  const slabTex = kit.track(new THREE.CanvasTexture(slabCanvas));
  slabTex.colorSpace = THREE.SRGBColorSpace;
  slabTex.wrapS = THREE.RepeatWrapping;
  slabTex.wrapT = THREE.RepeatWrapping;
  slabTex.repeat.set(9, 9);
  slabTex.anisotropy = 4;

  const std = (color: number, rough = 0.92, map: THREE.Texture | null = null) =>
    patch(kit.track(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, map })));
  const concrete = std(0xcfc8bb);
  const whitewash = std(0xe9e4d8);
  const innerWall = std(0x8e8a82);
  const timber = std(0x7a5b3e, 0.7);
  const groundMat = std(0xffffff, 0.95, slabTex);
  const foliage = std(0x4f7a3a);
  const terracotta = std(0xb86a45);
  const woodSlat = std(0x9a7650, 0.7);

  const addBox = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, cast = true) => {
    const m = new THREE.Mesh(kit.track(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };

  // ground & interior floor
  const ground = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(60, 50)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.01, 8);
  ground.receiveShadow = true;
  scene.add(ground);
  const inFloor = new THREE.Mesh(kit.track(new THREE.PlaneGeometry(5.4, 6.2)), timber);
  inFloor.rotation.x = -Math.PI / 2;
  inFloor.position.set(0, 0.002, -6.1);
  inFloor.receiveShadow = true;
  scene.add(inFloor);

  // facade with arched opening
  const shape = new THREE.Shape();
  shape.moveTo(-10, 0);
  shape.lineTo(10, 0);
  shape.lineTo(10, 7.2);
  shape.lineTo(-10, 7.2);
  shape.lineTo(-10, 0);
  const hole = new THREE.Path();
  hole.moveTo(-2.6, 0);
  hole.lineTo(2.6, 0);
  hole.lineTo(2.6, 2.8);
  hole.absarc(0, 2.8, 2.6, 0, Math.PI, false);
  hole.lineTo(-2.6, 0);
  shape.holes.push(hole);
  const facade = new THREE.Mesh(kit.track(new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: false, curveSegments: 40 })), whitewash);
  facade.position.set(0, 0, -3.8);
  facade.castShadow = true;
  facade.receiveShadow = true;
  scene.add(facade);

  // roof, interior shell
  addBox(concrete, 20.6, 0.35, 7.2, 0, 7.375, -6.3);
  addBox(concrete, 5.4, 1.9, 6.0, 0, 6.55, -6.8);
  addBox(innerWall, 0.5, 5.6, 6.0, -2.95, 2.8, -6.8);
  addBox(innerWall, 0.5, 5.6, 6.0, 2.95, 2.8, -6.8);
  addBox(innerWall, 6.4, 5.6, 0.5, 0, 2.8, -9.75);
  // side wings and plinth
  addBox(whitewash, 0.6, 7.0, 7.0, -10.2, 3.5, -6.3);
  addBox(whitewash, 0.6, 7.0, 7.0, 10.2, 3.5, -6.3);
  addBox(concrete, 20.6, 0.3, 0.4, 0, 0.15, -2.8, false);

  // pergola over the front-left courtyard
  for (const px of [-9.2, -3.0])
    for (const pz of [1.5, 8.0]) addBox(woodSlat, 0.28, 3.4, 0.28, px, 1.7, pz);
  for (const pz of [1.5, 8.0]) addBox(woodSlat, 6.7, 0.22, 0.26, -6.1, 3.5, pz);
  for (let i = 0; i < 15; i++) addBox(woodSlat, 0.16, 0.12, 6.9, -9.0 + i * 0.44, 3.66, 4.75);

  // props: planters, cypress, bench
  const potGeo = kit.track(new THREE.CylinderGeometry(0.55, 0.42, 0.7, 24));
  const coneGeo = kit.track(new THREE.ConeGeometry(0.7, 3.4, 20));
  const bushGeo = kit.track(new THREE.IcosahedronGeometry(0.75, 1));
  for (const px of [-7.8, 7.8]) {
    const pot = new THREE.Mesh(potGeo, terracotta);
    pot.position.set(px, 0.35, 0.2);
    pot.castShadow = true;
    pot.receiveShadow = true;
    const cone = new THREE.Mesh(coneGeo, foliage);
    cone.position.set(px, 2.4, 0.2);
    cone.castShadow = true;
    cone.receiveShadow = true;
    scene.add(pot, cone);
  }
  for (const [bx, bz] of [[5, 5], [7, 3.6], [-0.5, 7]] as const) {
    const b = new THREE.Mesh(bushGeo, foliage);
    b.position.set(bx, 0.7, bz);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
  }
  addBox(concrete, 2.8, 0.45, 0.8, 5.5, 0.225, 7.8);
  addBox(concrete, 0.7, 0.7, 0.7, 5, 0.35, 0.8);

  // tungsten lamp (cord + shade + bulb + halo)
  const LAMP = new THREE.Vector3(0, 2.7, -6.9);
  addBox(innerWall, 0.04, 2.9, 0.04, LAMP.x, 4.15, LAMP.z, false);
  const bulbMat = kit.track(new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.62, 0.28).multiplyScalar(BULB_L) }));
  const bulb = new THREE.Mesh(kit.track(new THREE.SphereGeometry(0.14, 24, 16)), bulbMat);
  bulb.position.copy(LAMP);
  scene.add(bulb);
  const socket = new THREE.Mesh(kit.track(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 12)), std(0x222222, 0.5));
  socket.position.set(LAMP.x, LAMP.y + 0.22, LAMP.z);
  scene.add(socket);
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 128;
  haloCanvas.height = 128;
  {
    const g = haloCanvas.getContext('2d');
    if (g) {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,190,110,1)');
      gr.addColorStop(0.25, 'rgba(255,150,70,0.45)');
      gr.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
    }
  }
  const haloTex = kit.track(new THREE.CanvasTexture(haloCanvas));
  haloTex.colorSpace = THREE.SRGBColorSpace;
  const haloMat = kit.track(
    new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
  );
  const halo = new THREE.Sprite(haloMat);
  halo.position.copy(LAMP);
  scene.add(halo);

  // lights
  const sun = new THREE.DirectionalLight(0xfff4e0, 98000);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -20;
  sc.right = 20;
  sc.top = 20;
  sc.bottom = -20;
  sc.near = 5;
  sc.far = 110;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.target.position.set(0, 1.5, -1);
  scene.add(sun, sun.target);
  const lamp = new THREE.PointLight(0xffb870, LAMP_CD_FIT(), 0, 2);
  lamp.position.copy(LAMP);
  scene.add(lamp);

  // sky dome
  const skyU = {
    uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.6) },
    uSkyL: { value: 8000 },
    uSunL: { value: 600000 },
    uXray: shared.uXray,
  };
  const dome = new THREE.Mesh(
    kit.track(new THREE.SphereGeometry(80, 40, 20)),
    kit.track(
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        uniforms: skyU,
        side: THREE.BackSide,
        depthWrite: false,
      })
    )
  );
  dome.frustumCulled = false;
  dome.renderOrder = -100;
  scene.add(dome);

  // X-Ray legend
  const overlay = new THREE.Scene();
  const PW = 1.4;
  const PH = 0.5;
  const legend = makePanel(kit, PW, PH, 700, 250, (g) => {
    panelFrame(g, 700, 250, 'ILLUMINANCE (LUX METER)', ACCENT);
    const stops: [number, string][] = [
      [0, '#4d0d8c'],
      [0.28, '#1a47f2'],
      [0.55, '#1ad147'],
      [0.8, '#ffe61a'],
      [1, '#f21f14'],
    ];
    const grad = g.createLinearGradient(30, 0, 670, 0);
    for (const [o, c] of stops) grad.addColorStop(o, c);
    g.fillStyle = grad;
    g.fillRect(30, 60, 640, 50);
    g.font = '18px ui-monospace, Menlo, monospace';
    g.fillStyle = '#c4a3f5';
    g.fillText('<100 lx', 30, 140);
    g.fillStyle = '#7da2ff';
    g.fillText('1 k', 190, 140);
    g.fillStyle = '#6ee7a0';
    g.fillText('10 k', 360, 140);
    g.fillStyle = '#fde047';
    g.fillText('50 k', 510, 140);
    g.fillStyle = '#fca5a5';
    g.fillText('>100 k lx', 585, 140);
    g.fillStyle = '#c9c9d6';
    g.fillText('E = π · L / albedo   (log scale, 250:1 real range)', 30, 190);
    g.fillText('lamp ≈ 400 lx at 0.4 m · sky ≈ 15 k · sun ≈ 100 k', 30, 224);
  });
  overlay.add(legend);

  const cam = frontCamera(ctx, 0.8, -1);

  return {
    autoOrbit: false,
    placeCamera: cam,
    overlayScene: overlay,
    layoutOverlay: (aspect) => legend.position.set(aspect - PW / 2 - 0.04, -1 + PH / 2 + 0.05, 0),
    update: () => {
      const { enabled: on, params: p, xray } = ctx.getState();
      const ev = p.ev100 ?? 12.5;
      const elev = THREE.MathUtils.degToRad(p.sunElev ?? 38);
      const az = 0.9;
      const dir = new THREE.Vector3(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * Math.cos(az));
      sun.position.copy(sun.target.position).addScaledVector(dir, 55);
      skyU.uSunDir.value.copy(dir);

      const En = sunLux(elev);
      const Es = skyLux(elev);
      shared.uMode.value = on ? 1 : 0;
      shared.uXray.value = xray ? 1 : 0;
      legend.visible = xray;

      if (on) {
        sun.intensity = En;
        shared.uESky.value = Es;
        shared.uLuxScale.value = 1;
        lamp.intensity = LAMP_CD_FIT();
        lamp.decay = 2;
        lamp.distance = 0;
        skyU.uSkyL.value = Es * 0.55;
        skyU.uSunL.value = 600000;
        bulbMat.color.setRGB(1, 0.62, 0.28).multiplyScalar(BULB_L);
        renderer.toneMappingExposure = EXPO_C / Math.pow(2, ev);
      } else {
        sun.intensity = 2.0 * Math.PI;
        shared.uESky.value = 1;
        shared.uLuxScale.value = 14000;
        lamp.intensity = 1.5 * Math.PI;
        lamp.decay = 1;
        lamp.distance = 7;
        skyU.uSkyL.value = 1.0;
        skyU.uSunL.value = 8;
        bulbMat.color.setRGB(1, 0.62, 0.28).multiplyScalar(2.0);
        renderer.toneMappingExposure = 0.55 * Math.pow(2, 12.5 - ev);
      }
      // bulb glare grows as the camera opens up (lower EV)
      const bulbDisp = on ? (BULB_L * EXPO_C) / Math.pow(2, ev) : 0.9 * Math.pow(2, 12.5 - ev);
      haloMat.opacity = clamp(bulbDisp * 0.8, 0.04, 0.95);
      halo.scale.setScalar(clamp(0.5 + bulbDisp * 1.2, 0.5, 3.5));

      if (!on) return `ARBITRARY UNITS · BROKEN RATIO · SUN 2.0 : LAMP 1.5 · EV ${ev.toFixed(1)}`;
      return `PHYSICAL LUX · SUN ${Math.round(En / 1000)}k lx · SKY ${Math.round(Es / 1000)}k lx · LAMP 400 lx · EV ${ev.toFixed(1)}`;
    },
    dispose: () => kit.disposeAll(),
  };
}

/** 60 W tungsten ≈ 800 lm ≈ 64 cd, colour-normalised for the warm light tint. */
function LAMP_CD_FIT() {
  return LAMP_CD / 0.75;
}

/* ───────────────────────────── registration ───────────────────────────── */

registerDiorama3DScene('light-probes-reflection-probes', {
  meta: {
    code: 'SCENE · LIGHT & REFLECTION PROBES',
    title: 'AMBER STUDIO · CYAN LAB',
    hint: 'Drag to orbit — a chrome & ceramic rover rolls between rooms; OFF = one global fallback, ON = local probes blend',
    accent: ACCENT,
  },
  orbit: { radius: 15, targetY: 1.7, theta: Math.PI / 2, phi: 1.3 },
  setup: setupProbes,
});

registerDiorama3DScene('photometric-lights-ies-profiles', {
  meta: {
    code: 'SCENE · IES PHOTOMETRIC LIGHTS',
    title: 'RIBBED PLASTER WALL-WASH',
    hint: 'Drag to orbit — step the IES profile; OFF = plain isotropic spots; X-Ray shows each fixture’s 3D candela solid',
    accent: ACCENT,
  },
  orbit: { radius: 13.5, targetY: 1.8, theta: Math.PI / 2, phi: 1.5 },
  setup: setupIES,
});

registerDiorama3DScene('light-clustering-tiled-lighting', {
  meta: {
    code: 'SCENE · CLUSTERED LIGHTING',
    title: 'NEON WET-TILE PLAZA',
    hint: 'Drag to orbit — identical image, ~90% fewer light evaluations; X-Ray shows the per-tile light-count heatmap',
    accent: ACCENT,
  },
  orbit: { radius: 21, targetY: 1.2, theta: Math.PI / 2, phi: 1.0 },
  setup: setupClustered,
});

registerDiorama3DScene('physically-based-sun-and-sky-intensity', {
  meta: {
    code: 'SCENE · PHYSICAL SUN & SKY',
    title: 'MEDITERRANEAN PAVILION',
    hint: 'Drag to orbit — slide EV100 to expose for courtyard or interior; X-Ray is a false-colour lux meter',
    accent: ACCENT,
  },
  orbit: { radius: 17, targetY: 2.8, theta: Math.PI / 2, phi: 1.3 },
  setup: setupSunSky,
});
