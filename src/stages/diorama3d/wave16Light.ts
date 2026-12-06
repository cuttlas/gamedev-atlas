/**
 * Wave 16 — World 03 lighting concepts (modular batch):
 *   global-illumination-gi · multi-bounce-gi · path-tracing ·
 *   ray-tracing-hardware-ray-queries · bvh-blas-tlas
 *
 * Every scene registers itself through the diorama registry and owns (and disposes) all
 * extra GPU resources it creates.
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

const damp = (cur: number, target: number, rate: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-rate * dt));

/** Hide the stock studio rig so a scene can own all of its lighting. */
function ownLighting(ctx: Diorama3DSceneContext, bg: number) {
  ctx.hemi.visible = false;
  ctx.keyLight.visible = false;
  ctx.floorGrid.visible = false;
  ctx.scene.environment = null;
  ctx.scene.background = new THREE.Color(bg);
}

const UP = new THREE.Vector3(0, 1, 0);

/* ═══════════════════════ 1. GLOBAL ILLUMINATION (Cornell) ═══════════════════════ */

function makeArrowSet(kit: Kit, root: THREE.Group, color: number, pairs: [THREE.Vector3, THREE.Vector3][]) {
  const coneGeo = kit.track(new THREE.ConeGeometry(0.1, 0.3, 12));
  coneGeo.translate(0, -0.15, 0);
  const photonGeo = kit.track(new THREE.SphereGeometry(0.07, 10, 8));
  const mat = kit.track(new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  const lineMat = kit.track(new THREE.LineBasicMaterial({ color, toneMapped: false }));
  const items = pairs.map(([a, b], i) => {
    const g = kit.track(new THREE.BufferGeometry().setFromPoints([a, b]));
    const line = new THREE.Line(g, lineMat);
    const cone = new THREE.Mesh(coneGeo, mat);
    cone.position.copy(b);
    cone.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
    const ph = new THREE.Mesh(photonGeo, mat);
    root.add(line, cone, ph);
    return { a, b, ph, off: i * 0.23 };
  });
  return (t: number) => {
    for (const it of items) it.ph.position.lerpVectors(it.a, it.b, (t * 0.7 + it.off) % 1);
  };
}

function setupGlobalIllumination(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, renderer } = ctx;
  const kit = createKit();
  ownLighting(ctx, 0x050507);
  renderer.toneMappingExposure = 1.0;

  const W = 3; // half width
  const H = 5;
  const mkWallMat = (c: number) =>
    kit.track(new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, emissive: c, emissiveIntensity: 0 }));
  const whiteMat = kit.track(new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 1, metalness: 0 }));
  const redMat = mkWallMat(0xc4222a);
  const cyanMat = mkWallMat(0x1fb6d6);
  const planeGeo = kit.track(new THREE.PlaneGeometry(W * 2, W * 2));
  const sideGeo = kit.track(new THREE.PlaneGeometry(W * 2, H));
  const backGeo = kit.track(new THREE.PlaneGeometry(W * 2, H));

  const floor = new THREE.Mesh(planeGeo, whiteMat);
  floor.rotation.x = -Math.PI / 2;
  const ceil = new THREE.Mesh(planeGeo, whiteMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = H;
  const back = new THREE.Mesh(backGeo, whiteMat);
  back.position.set(0, H / 2, -W);
  const left = new THREE.Mesh(sideGeo, redMat);
  left.rotation.y = Math.PI / 2;
  left.position.set(-W, H / 2, 0);
  const right = new THREE.Mesh(sideGeo, cyanMat);
  right.rotation.y = -Math.PI / 2;
  right.position.set(W, H / 2, 0);
  for (const m of [floor, ceil, back, left, right]) {
    m.receiveShadow = true;
    scene.add(m);
  }

  // Hero props (matte white)
  const propMat = kit.track(new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 1, metalness: 0 }));
  const tallGeo = kit.track(new THREE.BoxGeometry(1.4, 2.8, 1.4));
  const shortGeo = kit.track(new THREE.BoxGeometry(1.3, 1.3, 1.3));
  const ballGeo = kit.track(new THREE.SphereGeometry(0.75, 40, 28));
  const tall = new THREE.Mesh(tallGeo, propMat);
  tall.position.set(-1.1, 1.4, -0.9);
  tall.rotation.y = 0.35;
  const short = new THREE.Mesh(shortGeo, propMat);
  short.position.set(1.2, 0.65, 0.3);
  short.rotation.y = -0.4;
  const ball = new THREE.Mesh(ballGeo, propMat);
  ball.position.set(-0.1, 0.75, 1.5);
  for (const m of [tall, short, ball]) {
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }

  // Ceiling emitter panel + direct key light
  const panelMat = kit.track(new THREE.MeshBasicMaterial({ color: 0xfff6e0, toneMapped: false }));
  const panelGeo = kit.track(new THREE.PlaneGeometry(1.6, 1.6));
  const panel = new THREE.Mesh(panelGeo, panelMat);
  panel.rotation.x = Math.PI / 2;
  panel.position.y = H - 0.01;
  scene.add(panel);

  const key = new THREE.PointLight(0xfff2dd, 34, 0, 2);
  key.position.set(0, H - 0.4, 0.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.002;
  key.shadow.camera.near = 0.3;
  key.shadow.camera.far = 14;
  scene.add(key);

  const amb = new THREE.AmbientLight(0xc8d0e0, 0.6);
  scene.add(amb);

  // Indirect (bounce) lights — sit just behind each coloured wall so they paint only what the wall "sees"
  const bounceLights: { light: THREE.PointLight; base: number }[] = [];
  const addBounce = (color: number, x: number, y: number, z: number) => {
    const l = new THREE.PointLight(color, 0, 12, 2);
    l.position.set(x, y, z);
    scene.add(l);
    bounceLights.push({ light: l, base: 1.3 });
  };
  for (const [y, z] of [
    [2.3, -1.5],
    [2.3, 1.5],
    [0.9, 0],
  ] as const) {
    addBounce(0xff2a18, -W - 0.05, y, z);
    addBounce(0x18c8ff, W + 0.05, y, z);
  }

  // X-Ray: bounce-ray arrows from each wall to the cube faces they paint
  const arrowRoot = new THREE.Group();
  arrowRoot.visible = false;
  scene.add(arrowRoot);
  const redPairs: [THREE.Vector3, THREE.Vector3][] = [0.7, 1.6, 2.4].map((y, i) => [
    new THREE.Vector3(-W + 0.05, y + 0.2, -1.6 + i * 0.9),
    new THREE.Vector3(-1.95, y, -0.9),
  ]);
  const cyanPairs: [THREE.Vector3, THREE.Vector3][] = [0.3, 0.7, 1.1].map((y, i) => [
    new THREE.Vector3(W - 0.05, y + 0.5, -0.8 + i * 1.0),
    new THREE.Vector3(2.0, y, 0.3),
  ]);
  const tickRed = makeArrowSet(kit, arrowRoot, 0xff4455, redPairs);
  const tickCyan = makeArrowSet(kit, arrowRoot, 0x33ddff, cyanPairs);

  let k = 0;
  return {
    autoOrbit: false,
    placeCamera: () => {
      const o = ctx.orbit;
      const yaw = THREE.MathUtils.clamp(o.theta - Math.PI / 2, -0.95, 0.95);
      const r = o.radius;
      ctx.camera.position.set(Math.sin(yaw) * r, Math.cos(o.phi) * r + o.targetY, Math.cos(yaw) * r * Math.sin(o.phi));
      ctx.camera.lookAt(0, o.targetY, 0);
    },
    update: (t, dt) => {
      const s = ctx.getState();
      const b = s.params.bounce ?? 1.3;
      k = damp(k, s.enabled ? 1 : 0, 7, dt);
      const x = s.xray;
      key.intensity = x ? 0 : 34;
      amb.intensity = x ? 0 : 0.6;
      const gi = k * b * (x ? 2.6 : 1);
      for (const bl of bounceLights) bl.light.intensity = bl.base * gi;
      const em = x ? 0.18 : 0;
      redMat.emissiveIntensity = em;
      cyanMat.emissiveIntensity = em;
      panelMat.color.setHex(x ? 0x30303a : 0xfff6e0);
      arrowRoot.visible = x && k > 0.05;
      if (arrowRoot.visible) {
        tickRed(t);
        tickCyan(t);
      }
      const bleed = s.enabled && b > 0.01;
      return `Bounce Strength ${b.toFixed(2)}× · Color Bleed ${bleed ? 'RED + CYAN' : 'NONE'} · Light ${s.enabled ? 'DIRECT + GI' : 'DIRECT ONLY'}`;
    },
    dispose: () => {
      key.shadow.dispose();
      kit.disposeAll();
    },
  };
}

/* ═══════════════════════ 2. MULTI-BOUNCE GI (L corridor) ═══════════════════════ */

function setupMultiBounce(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, camera, renderer } = ctx;
  const kit = createKit();
  ownLighting(ctx, 0x040406);
  renderer.toneMappingExposure = 1.5;

  const WALL_H = 3;
  const litMat = kit.track(new THREE.MeshStandardMaterial({ color: 0xb8b8b8, roughness: 1, metalness: 0 }));
  const tileGeo = kit.track(new THREE.BoxGeometry(1, 0.1, 1));
  const geoCache = new Map<string, THREE.BoxGeometry>();
  const boxGeo = (x: number, y: number, z: number) => {
    const key = `${x.toFixed(3)}|${y}|${z.toFixed(3)}`;
    let g = geoCache.get(key);
    if (!g) {
      g = kit.track(new THREE.BoxGeometry(x, y, z));
      geoCache.set(key, g);
    }
    return g;
  };

  interface Surf {
    mesh: THREE.Mesh;
    c: THREE.Vector3;
    n: THREE.Vector3;
    xmat: THREE.MeshBasicMaterial;
    direct: boolean;
  }
  const surfaces: Surf[] = [];
  const occluders: THREE.Mesh[] = [];

  const addSurf = (mesh: THREE.Mesh, c: THREE.Vector3, n: THREE.Vector3) => {
    scene.add(mesh);
    surfaces.push({ mesh, c, n, xmat: kit.track(new THREE.MeshBasicMaterial({ color: 0x101016 })), direct: false });
  };
  const addFloor = (x0: number, z0: number, x1: number, z1: number) => {
    for (let x = x0; x < x1; x += 1) {
      for (let z = z0; z < z1; z += 1) {
        const m = new THREE.Mesh(tileGeo, litMat);
        m.position.set(x + 0.5, -0.05, z + 0.5);
        m.receiveShadow = true;
        addSurf(m, new THREE.Vector3(x + 0.5, 0, z + 0.5), new THREE.Vector3(0, 1, 0));
      }
    }
  };
  /** Wall along an axis from (x1,z1) to (x2,z2); (nx,nz) is the interior-facing normal. */
  const addWall = (x1: number, z1: number, x2: number, z2: number, nx: number, nz: number) => {
    const len = Math.abs(x2 - x1) + Math.abs(z2 - z1);
    const segs = Math.max(1, Math.ceil(len / 1.5));
    const along = new THREE.Vector3(x2 - x1, 0, z2 - z1).normalize();
    for (let i = 0; i < segs; i++) {
      const a = (i + 0.5) / segs;
      const cx = x1 + (x2 - x1) * a;
      const cz = z1 + (z2 - z1) * a;
      const segLen = len / segs;
      const horiz = Math.abs(along.x) > 0.5;
      const m = new THREE.Mesh(horiz ? boxGeo(segLen, WALL_H, 0.2) : boxGeo(0.2, WALL_H, segLen), litMat);
      m.position.set(cx - nx * 0.1, WALL_H / 2, cz - nz * 0.1);
      m.castShadow = true;
      m.receiveShadow = true;
      occluders.push(m);
      addSurf(m, new THREE.Vector3(cx, WALL_H / 2, cz), new THREE.Vector3(nx, 0, nz));
    }
  };

  // Floors: entry court, corridor A, corridor B, inner alcove
  addFloor(-6, -2, -2, 2);
  addFloor(-2, -1, 3, 1);
  addFloor(1, 1, 3, 6);
  addFloor(-1, 6, 3, 10);
  // Walls (interior normals)
  addWall(-6, -2, -6, 2, 1, 0); // court west
  addWall(-6, -2, -2, -2, 0, 1); // court north
  addWall(-6, 2, -2, 2, 0, -1); // court south
  addWall(-2, -2, -2, -1, -1, 0); // court → corridor end walls
  addWall(-2, 1, -2, 2, -1, 0);
  addWall(-2, -1, 3, -1, 0, 1); // corridor A north
  addWall(-2, 1, 1, 1, 0, -1); // corridor A south
  addWall(1, 1, 1, 6, 1, 0); // corridor B west (inner corner)
  addWall(3, -1, 3, 10, -1, 0); // east outer wall
  addWall(-1, 6, 1, 6, 0, 1); // alcove south (west of opening)
  addWall(-1, 6, -1, 10, 1, 0); // alcove west
  addWall(-1, 10, 3, 10, 0, -1); // alcove far wall

  // Invisible roof over corridor + alcove (casts shadow only, faint ghost for orientation)
  const roofMat = kit.track(
    new THREE.MeshBasicMaterial({ color: 0x8899aa, transparent: true, opacity: 0.07, depthWrite: false })
  );
  const addRoof = (x0: number, z0: number, x1: number, z1: number) => {
    const m = new THREE.Mesh(boxGeo(x1 - x0, 0.2, z1 - z0), roofMat);
    m.position.set((x0 + x1) / 2, WALL_H + 0.1, (z0 + z1) / 2);
    m.castShadow = true;
    scene.add(m);
    occluders.push(m);
  };
  addRoof(-2, -1.1, 3.1, 1.1);
  addRoof(0.9, 1, 3.1, 6.1);
  addRoof(-1.1, 6, 3.1, 10.1);

  // Sun
  const sunDir = new THREE.Vector3(-6, 8, -2.5).normalize();
  const sun = new THREE.DirectionalLight(0xffe2a8, 3.0);
  sun.position.copy(sunDir).multiplyScalar(22).add(new THREE.Vector3(-2, 0, 0));
  sun.target.position.set(-2, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  const sc = sun.shadow.camera;
  sc.left = -14;
  sc.right = 14;
  sc.top = 14;
  sc.bottom = -14;
  sc.near = 1;
  sc.far = 60;
  scene.add(sun, sun.target);
  const amb = new THREE.AmbientLight(0x202838, 0.35);
  scene.add(amb);

  // Bounce injection lights along the corridor path
  const bouncePos = [
    new THREE.Vector3(-1.0, 1.2, 0.0),
    new THREE.Vector3(1.8, 1.4, 0.0),
    new THREE.Vector3(2.0, 1.4, 3.3),
    new THREE.Vector3(1.5, 1.5, 7.2),
  ];
  const DECAY = 1.6;
  const bLights = bouncePos.map((p) => {
    const l = new THREE.PointLight(0xffc86a, 0, 0, DECAY);
    l.position.copy(p);
    scene.add(l);
    return { light: l, k: 0 };
  });

  // Which surfaces does the sun reach directly? (real raycast against walls + roof)
  scene.updateMatrixWorld(true);
  const rc = new THREE.Raycaster();
  for (const s of surfaces) {
    const o = s.c.clone().addScaledVector(s.n, 0.2);
    if (s.n.y === 0) o.y = 1.5;
    else o.y = 0.05;
    if (s.n.dot(sunDir) <= 0) continue;
    rc.set(o, sunDir);
    rc.far = 40;
    s.direct = rc.intersectObjects(occluders, false).length === 0;
  }

  // X-Ray bounce polyline + markers
  const pathPts = [
    new THREE.Vector3(-4.8, 4.8, -1.5),
    new THREE.Vector3(-1.2, 0.03, 0.0),
    new THREE.Vector3(2.9, 1.2, 0.35),
    new THREE.Vector3(1.05, 1.1, 2.7),
    new THREE.Vector3(2.9, 0.9, 4.5),
    new THREE.Vector3(1.2, 1.0, 9.8),
  ];
  const ORDER_COL = [0xffffff, 0xfacc15, 0xf97316, 0xa855f7];
  const xrayRoot = new THREE.Group();
  xrayRoot.visible = false;
  scene.add(xrayRoot);
  const lineGeo = kit.track(new THREE.BufferGeometry().setFromPoints(pathPts));
  const lineCols = new Float32Array(pathPts.length * 3);
  const tmpC = new THREE.Color();
  pathPts.forEach((_, i) => {
    tmpC.setHex(ORDER_COL[Math.min(i, 3)]);
    lineCols.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
  });
  lineGeo.setAttribute('color', new THREE.BufferAttribute(lineCols, 3));
  const lineMat = kit.track(new THREE.LineBasicMaterial({ vertexColors: true, toneMapped: false }));
  const polyline = new THREE.Line(lineGeo, lineMat);
  polyline.frustumCulled = false;
  xrayRoot.add(polyline);
  const nodeGeo = kit.track(new THREE.SphereGeometry(0.16, 14, 10));
  const nodes = pathPts.map((p, i) => {
    const m = new THREE.Mesh(nodeGeo, kit.track(new THREE.MeshBasicMaterial({ color: ORDER_COL[Math.min(i === 0 ? 0 : i, 3)], toneMapped: false })));
    m.position.copy(p);
    xrayRoot.add(m);
    return m;
  });
  const photon = new THREE.Mesh(nodeGeo, kit.track(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })));
  photon.scale.setScalar(0.7);
  xrayRoot.add(photon);

  const alcove = new THREE.Vector3(1.5, 1, 8);
  const segLen = pathPts.slice(1).map((p, i) => p.distanceTo(pathPts[i]));

  const cx = -1.5;
  const cz = 4;
  return {
    autoOrbit: false,
    placeCamera: () => {
      const o = ctx.orbit;
      const r = o.radius;
      camera.position.set(
        cx + Math.sin(o.phi) * Math.cos(o.theta) * r,
        Math.cos(o.phi) * r,
        cz + Math.sin(o.phi) * Math.sin(o.theta) * r
      );
      camera.lookAt(cx, 0, cz);
    },
    update: (t, dt) => {
      const s = ctx.getState();
      const rho = s.params.albedo ?? 0.72;
      const nSlider = Math.round(s.params.bounces ?? 3);
      const eff = s.enabled ? nSlider : 0;
      litMat.color.setScalar(rho);

      let lux = 0.35 * 28;
      bLights.forEach((bl, i) => {
        bl.k = damp(bl.k, i + 1 <= eff ? 1 : 0, 5, dt);
        const I = 6.5 * Math.pow(rho, i + 1) * bl.k;
        bl.light.intensity = I;
        bl.light.color.setHex(i === 0 ? 0xffd27a : i === 1 ? 0xffb347 : i === 2 ? 0xe89a5a : 0xc88aff);
        lux += (I / Math.pow(bouncePos[i].distanceTo(alcove), DECAY)) * 90;
      });

      const x = s.xray;
      for (const sf of surfaces) {
        if (x) {
          sf.mesh.material = sf.xmat;
          let order = -1;
          let best = 0;
          let total = 0;
          if (sf.direct) {
            order = 0;
            total = 2;
          } else {
            bLights.forEach((bl, i) => {
              const d2 = Math.max(0.5, bouncePos[i].distanceToSquared(sf.c));
              const e = bl.light.intensity / Math.pow(d2, DECAY / 2);
              total += e;
              if (e > best) {
                best = e;
                order = i + 1;
              }
            });
            if (best < 0.02) order = -1;
          }
          if (order < 0) sf.xmat.color.setHex(0x101016);
          else {
            sf.xmat.color.setHex(ORDER_COL[Math.min(order, 3)]);
            sf.xmat.color.multiplyScalar(THREE.MathUtils.clamp(0.22 + total * 0.6, 0.22, 1));
          }
        } else {
          sf.mesh.material = litMat;
        }
      }

      xrayRoot.visible = x;
      if (x) {
        const visiblePts = 2 + eff;
        lineGeo.setDrawRange(0, Math.min(pathPts.length, visiblePts));
        nodes.forEach((m, i) => (m.visible = i < visiblePts));
        // animated photon along visible polyline
        const segs = Math.min(pathPts.length - 1, visiblePts - 1);
        let total = 0;
        for (let i = 0; i < segs; i++) total += segLen[i];
        let d = ((t * 3.2) % Math.max(total, 0.001)) as number;
        photon.position.copy(pathPts[0]);
        for (let i = 0; i < segs; i++) {
          if (d <= segLen[i]) {
            photon.position.lerpVectors(pathPts[i], pathPts[i + 1], d / segLen[i]);
            break;
          }
          d -= segLen[i];
        }
      }

      const decay = Math.pow(rho, Math.max(eff, 1));
      return `Bounces ${eff} · Alcove Lux ${Math.round(lux)} lx · Energy Decay ρ^${Math.max(eff, 1)} = ${(decay * 100).toFixed(0)}%`;
    },
    dispose: () => {
      sun.shadow.dispose();
      kit.disposeAll();
    },
  };
}

/* ═══════════════════════ 3. PATH TRACING (progressive GLSL) ═══════════════════════ */

const PT_VERT = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const PT_FRAG = /* glsl */ `
precision highp float;
precision highp sampler2D;
layout(location = 0) out vec4 _fragColor;
#define gl_FragColor _fragColor
uniform sampler2D tPrev;
uniform vec2 uRes;
uniform mat4 uCamWorld;
uniform mat4 uProjInv;
uniform float uCount;
uniform int uSpp;
uniform int uDepth;
uniform int uSeed;
uniform float uNEE;
uniform float uClamp;

uint rngState;
uint pcg(uint v) {
  uint s = v * 747796405u + 2891336453u;
  uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
float rnd() {
  rngState = pcg(rngState);
  return float(rngState) * (1.0 / 4294967296.0);
}

const float EPS = 1e-3;
const vec3 LIGHT_E = vec3(1.0, 0.9, 0.75) * 18.0;
const vec2 LHALF = vec2(0.32);
const vec4 S0 = vec4(-0.45, -0.55, -0.35, 0.45); // chrome
const vec4 S1 = vec4(0.5, -0.65, -0.45, 0.35);   // matte
const vec4 S2 = vec4(0.05, -0.78, 0.35, 0.22);   // glass

struct Hit { float t; vec3 n; int m; };

void sph(vec3 ro, vec3 rd, vec4 s, int mid, inout Hit h) {
  vec3 oc = ro - s.xyz;
  float b = dot(oc, rd);
  float c = dot(oc, oc) - s.w * s.w;
  float d = b * b - c;
  if (d < 0.0) return;
  float sq = sqrt(d);
  float t = -b - sq;
  if (t < EPS) t = -b + sq;
  if (t < EPS || t >= h.t) return;
  h.t = t;
  h.n = (ro + rd * t - s.xyz) / s.w;
  h.m = mid;
}
void wallX(vec3 ro, vec3 rd, float x, float nx, int mid, inout Hit h) {
  if (rd.x * nx >= 0.0) return;
  float t = (x - ro.x) / rd.x;
  if (t < EPS || t >= h.t) return;
  vec3 p = ro + rd * t;
  if (abs(p.y) > 1.0001 || abs(p.z) > 1.0001) return;
  h.t = t; h.n = vec3(nx, 0.0, 0.0); h.m = mid;
}
void wallY(vec3 ro, vec3 rd, float y, float ny, int mid, inout Hit h) {
  if (rd.y * ny >= 0.0) return;
  float t = (y - ro.y) / rd.y;
  if (t < EPS || t >= h.t) return;
  vec3 p = ro + rd * t;
  if (abs(p.x) > 1.0001 || abs(p.z) > 1.0001) return;
  h.t = t; h.n = vec3(0.0, ny, 0.0);
  h.m = (mid == 0 && ny < 0.0 && abs(p.x) < LHALF.x && abs(p.z) < LHALF.y) ? 5 : mid;
}
void wallZ(vec3 ro, vec3 rd, float z, float nz, int mid, inout Hit h) {
  if (rd.z * nz >= 0.0) return;
  float t = (z - ro.z) / rd.z;
  if (t < EPS || t >= h.t) return;
  vec3 p = ro + rd * t;
  if (abs(p.x) > 1.0001 || abs(p.y) > 1.0001) return;
  h.t = t; h.n = vec3(0.0, 0.0, nz); h.m = mid;
}
void scene(vec3 ro, vec3 rd, inout Hit h) {
  wallX(ro, rd, -1.0, 1.0, 1, h);
  wallX(ro, rd, 1.0, -1.0, 2, h);
  wallY(ro, rd, -1.0, 1.0, 7, h);
  wallY(ro, rd, 1.0, -1.0, 0, h);
  wallZ(ro, rd, -1.0, 1.0, 0, h);
  sph(ro, rd, S0, 3, h);
  sph(ro, rd, S1, 6, h);
  sph(ro, rd, S2, 4, h);
}
bool occluded(vec3 ro, vec3 rd, float tmax) {
  Hit h; h.t = tmax; h.n = vec3(0.0); h.m = -1;
  sph(ro, rd, S0, 3, h);
  sph(ro, rd, S1, 6, h);
  sph(ro, rd, S2, 4, h);
  return h.m >= 0;
}
vec3 albedoOf(int m) {
  if (m == 1) return vec3(0.68, 0.06, 0.05);
  if (m == 2) return vec3(0.10, 0.50, 0.15);
  if (m == 6) return vec3(0.35, 0.50, 0.90);
  if (m == 7) return vec3(0.73);
  return vec3(0.73);
}
vec3 cosDir(vec3 n) {
  float r1 = 6.2831853 * rnd();
  float r2 = rnd();
  float s = sqrt(r2);
  vec3 u = normalize(cross(abs(n.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), n));
  vec3 v = cross(n, u);
  return normalize(u * cos(r1) * s + v * sin(r1) * s + n * sqrt(1.0 - r2));
}

vec3 trace(vec3 ro, vec3 rd) {
  vec3 L = vec3(0.0);
  vec3 T = vec3(1.0);
  bool addEmit = true;
  for (int b = 0; b < 7; b++) {
    if (b > uDepth) break;
    Hit h; h.t = 1e9; h.n = vec3(0.0); h.m = -1;
    scene(ro, rd, h);
    if (h.m < 0) break;
    vec3 p = ro + rd * h.t;
    vec3 n = h.n;
    bool inside = dot(rd, n) > 0.0;
    if (inside) n = -n;
    if (h.m == 5) { if (addEmit) L += T * LIGHT_E; break; }
    if (h.m == 3) { ro = p + n * EPS; rd = reflect(rd, n); T *= vec3(0.92); addEmit = true; continue; }
    if (h.m == 4) {
      float cosI = clamp(dot(-rd, n), 0.0, 1.0);
      float F = 0.04 + 0.96 * pow(1.0 - cosI, 5.0);
      float eta = inside ? 1.5 : 1.0 / 1.5;
      vec3 rf = refract(rd, n, eta);
      if (dot(rf, rf) < 1e-6 || rnd() < F) { rd = reflect(rd, n); ro = p + n * EPS; }
      else { rd = normalize(rf); ro = p - n * EPS; }
      T *= vec3(0.98);
      addEmit = true;
      continue;
    }
    vec3 alb = albedoOf(h.m);
    if (uNEE > 0.5) {
      vec3 lp = vec3(mix(-LHALF.x, LHALF.x, rnd()), 0.999, mix(-LHALF.y, LHALF.y, rnd()));
      vec3 d = lp - p;
      float d2 = dot(d, d);
      float dist = sqrt(d2);
      vec3 wi = d / dist;
      float cs = dot(n, wi);
      float cl = wi.y;
      if (cs > 0.0 && cl > 0.0 && !occluded(p + n * EPS, wi, dist - EPS)) {
        L += T * alb * LIGHT_E * cs * cl * (4.0 * LHALF.x * LHALF.y) / (3.14159265 * d2);
      }
      addEmit = false;
    } else {
      addEmit = true;
    }
    if (b == uDepth) break;
    T *= alb;
    ro = p + n * EPS;
    rd = cosDir(n);
  }
  return L;
}

void main() {
  uvec2 px = uvec2(gl_FragCoord.xy);
  rngState = px.x * 1973u + px.y * 9277u + uint(uSeed) * 26699u + 1u;
  pcg(rngState); rnd(); rnd();
  vec3 camPos = (uCamWorld * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 sum = vec3(0.0);
  float sum2 = 0.0;
  int n = uSpp;
  for (int s = 0; s < 8; s++) {
    if (s >= n) break;
    vec2 uv = (gl_FragCoord.xy + vec2(rnd(), rnd())) / uRes;
    vec4 vv = uProjInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
    vec3 dirV = normalize(vv.xyz / vv.w);
    vec3 dirW = normalize((uCamWorld * vec4(dirV, 0.0)).xyz);
    vec3 c = trace(camPos, dirW);
    if (uClamp > 0.5) c = min(c, vec3(24.0));
    sum += c;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    sum2 += l * l;
  }
  float fn = float(max(n, 1));
  vec4 cur = vec4(sum / fn, sum2 / fn);
  if (uCount < 0.5) {
    gl_FragColor = cur;
  } else {
    vec4 prev = texture(tPrev, gl_FragCoord.xy / uRes);
    gl_FragColor = mix(prev, cur, fn / (uCount + fn));
  }
}
`;

const PT_DISPLAY_FRAG = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform sampler2D tAcc;
uniform float uXray;
uniform float uCount;
uniform float uExposure;
in vec2 vUv;
layout(location = 0) out vec4 _fragColor;
#define gl_FragColor _fragColor
vec3 aces(vec3 x) {
  x *= 0.6;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
vec3 heat(float t) {
  t = clamp(t, 0.0, 1.0);
  return vec3(min(1.0, t * 1.8), t * t * 1.3, pow(t, 3.0) * 0.7 + (1.0 - t) * 0.22 * t);
}
void main() {
  vec4 a = texture(tAcc, vUv);
  vec3 base = pow(aces(a.rgb * uExposure), vec3(1.0 / 2.2));
  vec3 col = base;
  if (uXray > 0.5) {
    float lum = dot(a.rgb, vec3(0.2126, 0.7152, 0.0722));
    float v = max(a.a - lum * lum, 0.0);
    float se = sqrt(v / max(uCount, 1.0));
    float rel = se / (lum + 0.05);
    col = mix(base * 0.18, heat(rel * 2.5), 0.9);
    if (vUv.y < 0.03) {
      float frac = clamp(log2(max(uCount, 1.0)) / 9.0, 0.0, 1.0);
      col = vUv.x < frac ? vec3(0.98, 0.8, 0.08) : vec3(0.07);
    }
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

function setupPathTracing(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { camera, renderer } = ctx;
  const kit = createKit();

  const quadGeo = kit.track(new THREE.PlaneGeometry(2, 2));
  const ptMat = kit.track(
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: PT_VERT,
      fragmentShader: PT_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tPrev: { value: null as THREE.Texture | null },
        uRes: { value: new THREE.Vector2(2, 2) },
        uCamWorld: { value: camera.matrixWorld },
        uProjInv: { value: camera.projectionMatrixInverse },
        uCount: { value: 0 },
        uSpp: { value: 2 },
        uDepth: { value: 3 },
        uSeed: { value: 0 },
        uNEE: { value: 1 },
        uClamp: { value: 1 },
      },
    })
  );
  const dispMat = kit.track(
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: PT_VERT,
      fragmentShader: PT_DISPLAY_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tAcc: { value: null as THREE.Texture | null },
        uXray: { value: 0 },
        uCount: { value: 1 },
        uExposure: { value: 1.0 },
      },
    })
  );
  const ptScene = new THREE.Scene();
  const ptQuad = new THREE.Mesh(quadGeo, ptMat);
  ptQuad.frustumCulled = false;
  ptScene.add(ptQuad);
  const dispScene = new THREE.Scene();
  const dispQuad = new THREE.Mesh(quadGeo, dispMat);
  dispQuad.frustumCulled = false;
  dispScene.add(dispQuad);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let rts: THREE.WebGLRenderTarget[] = [];
  let cur = 0;
  let count = 0;
  let seed = 1;
  let dirty = true;
  const lastCam = new Float32Array(16);
  let lastKey = '';

  const makeRT = (w: number, h: number) =>
    new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    });
  const resize = (pw: number, ph: number) => {
    const sc = Math.min(1, 560 / Math.max(pw, ph, 1));
    const w = Math.max(2, Math.floor(pw * sc));
    const h = Math.max(2, Math.floor(ph * sc));
    if (rts.length && rts[0].width === w && rts[0].height === h) return;
    rts.forEach((r) => r.dispose());
    rts = [makeRT(w, h), makeRT(w, h)];
    ptMat.uniforms.uRes.value.set(w, h);
    dirty = true;
  };

  let spp = 2;
  let depth = 3;
  let on = true;
  let xray = false;

  return {
    autoOrbit: false,
    resizePost: resize,
    update: () => {
      const s = ctx.getState();
      on = s.enabled;
      xray = s.xray;
      const nSpp = on ? Math.round(s.params.spp ?? 2) : 1;
      const nDepth = Math.round(s.params.depth ?? 3);
      const key = `${on}|${nDepth}`;
      if (key !== lastKey) {
        lastKey = key;
        dirty = true;
      }
      spp = nSpp;
      depth = nDepth;
      const conv = count > 0 ? 1 - 1 / Math.sqrt(count) : 0;
      const shown = on ? Math.max(count, 1) : 1;
      return `Accumulated SPP ${shown} · Bounces ${depth} · Convergence ${on ? (conv * 100).toFixed(0) : 0}%`;
    },
    renderFrame: () => {
      if (!rts.length) {
        const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
        resize(sz.x, sz.y);
      }
      camera.updateMatrixWorld();
      const e = camera.matrixWorld.elements;
      for (let i = 0; i < 16; i++) {
        if (Math.abs(e[i] - lastCam[i]) > 1e-6) {
          dirty = true;
          break;
        }
      }
      for (let i = 0; i < 16; i++) lastCam[i] = e[i];

      if (dirty || !on) count = 0;
      dirty = false;

      if (on ? count < 2048 : true) {
        const read = rts[cur];
        const write = rts[1 - cur];
        const u = ptMat.uniforms;
        u.tPrev.value = read.texture;
        u.uCount.value = on ? count : 0;
        u.uSpp.value = spp;
        u.uDepth.value = depth;
        u.uSeed.value = seed++;
        u.uNEE.value = on ? 1 : 0;
        u.uClamp.value = on ? 1 : 0;
        renderer.setRenderTarget(write);
        renderer.render(ptScene, quadCam);
        cur = 1 - cur;
        count = on ? count + spp : 0;
      }

      renderer.setRenderTarget(null);
      renderer.clear();
      dispMat.uniforms.tAcc.value = rts[cur].texture;
      dispMat.uniforms.uXray.value = xray ? 1 : 0;
      dispMat.uniforms.uCount.value = Math.max(on ? count : 1, 1);
      renderer.render(dispScene, quadCam);
    },
    dispose: () => {
      rts.forEach((r) => r.dispose());
      rts = [];
      kit.disposeAll();
    },
  };
}

/* ═══════════════════════ 4. RAY QUERIES (inline ray tracing) ═══════════════════════ */

const RQ_FLOOR_VERT = /* glsl */ `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const RQ_FLOOR_FRAG = /* glsl */ `
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>
varying vec3 vW;
uniform vec3 uBMin[17];
uniform vec3 uBMax[17];
uniform int uNB;
uniform vec4 uSph;
uniform vec3 uLight;
uniform float uLR;
uniform vec3 uT1;
uniform vec3 uT2;
uniform int uRays;
uniform float uRange;
uniform float uOn;

bool boxHit(vec3 ro, vec3 inv, vec3 bmin, vec3 bmax, float tmax) {
  vec3 t0 = (bmin - ro) * inv;
  vec3 t1 = (bmax - ro) * inv;
  vec3 tmn = min(t0, t1);
  vec3 tmx = max(t0, t1);
  float tn = max(max(tmn.x, tmn.y), tmn.z);
  float tf = min(min(tmx.x, tmx.y), tmx.z);
  return tf >= max(tn, 0.0) && tn < tmax;
}
bool sphHit(vec3 ro, vec3 rd, vec4 s, float tmax) {
  vec3 oc = ro - s.xyz;
  float b = dot(oc, rd);
  float c = dot(oc, oc) - s.w * s.w;
  float d = b * b - c;
  if (d < 0.0) return false;
  float t = -b - sqrt(d);
  return t > 0.0 && t < tmax;
}
bool occluded(vec3 ro, vec3 rd, float tmax) {
  vec3 inv = 1.0 / (sign(rd + 1e-9) * max(abs(rd), vec3(1e-6)));
  for (int j = 0; j < 17; j++) {
    if (j >= uNB) break;
    if (boxHit(ro, inv, uBMin[j], uBMax[j], tmax)) return true;
  }
  return sphHit(ro, rd, uSph, tmax);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec3 p = vW;
  vec3 L = uLight - p;
  float d = length(L);
  vec3 wl = L / d;
  float diff = max(wl.y, 0.0);
  float vis = 1.0;
  if (uOn > 0.5) {
    float occ = 0.0;
    float rot = hash(floor(p.xz * 40.0)) * 6.2831853;
    for (int i = 0; i < 32; i++) {
      if (i >= uRays) break;
      float a = 2.39996323 * float(i) + rot;
      float rr = uLR * sqrt((float(i) + 0.5) / float(uRays));
      vec3 s = uLight + (uT1 * cos(a) + uT2 * sin(a)) * rr;
      vec3 rd = s - (p + vec3(0.0, 0.02, 0.0));
      float dist = length(rd);
      rd /= dist;
      if (occluded(p + vec3(0.0, 0.02, 0.0), rd, min(dist, uRange))) occ += 1.0;
    }
    vis = 1.0 - occ / float(uRays);
  }
  float atten = 1.0 / (1.0 + 0.035 * d * d);
  vec2 g = abs(fract(p.xz) - 0.5);
  float line = smoothstep(0.47, 0.5, max(g.x, g.y));
  vec3 alb = mix(vec3(0.16, 0.17, 0.2), vec3(0.3, 0.32, 0.38), line);
  float fade = 1.0 - smoothstep(9.0, 13.0, length(p.xz));
  vec3 col = alb * (0.12 + 2.6 * diff * vis * atten * vec3(1.0, 0.93, 0.8));
  col *= fade;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function setupRayQueries(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, camera } = ctx;
  const kit = createKit();
  ownLighting(ctx, 0x07070b);
  ctx.renderer.toneMappingExposure = 1.1;

  // ── occluders: 4 corner pillars + 4 gates (2 legs + lintel) + plinth = 17 AABBs ──
  const bmin: number[] = [];
  const bmax: number[] = [];
  const occMeshes: THREE.Mesh[] = [];
  const stoneMat = kit.track(new THREE.MeshStandardMaterial({ color: 0x8a93a8, roughness: 0.7, metalness: 0.05 }));
  const addBox = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, mat = stoneMat) => {
    const m = new THREE.Mesh(kit.track(new THREE.BoxGeometry(sx, sy, sz)), mat);
    m.position.set(cx, cy, cz);
    scene.add(m);
    m.updateMatrixWorld(true);
    bmin.push(cx - sx / 2, cy - sy / 2, cz - sz / 2);
    bmax.push(cx + sx / 2, cy + sy / 2, cz + sz / 2);
    return m;
  };
  const R = 3.4;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) occMeshes.push(addBox(sx * R, 1.8, sz * R, 0.8, 3.6, 0.8));
  // gates on ±x (span along z) and ±z (span along x)
  for (const s of [-1, 1]) {
    occMeshes.push(addBox(s * R, 1.3, -0.95, 0.45, 2.6, 0.4));
    occMeshes.push(addBox(s * R, 1.3, 0.95, 0.45, 2.6, 0.4));
    occMeshes.push(addBox(s * R, 2.65, 0, 0.5, 0.5, 2.5));
  }
  // (6 gate boxes for ±x → 12 total so far incl. pillars=4; add ±z gates compactly: legs only + lintel)
  const zGateCount = 17 - bmin.length / 3 - 1;
  for (let i = 0; i < zGateCount; i++) {
    // fill remaining slots with the ±z gate pieces
    const s = i < 3 ? -1 : 1;
    const piece = i % 3;
    if (piece === 0) occMeshes.push(addBox(-0.95, 1.3, s * R, 0.4, 2.6, 0.45));
    else if (piece === 1) occMeshes.push(addBox(0.95, 1.3, s * R, 0.4, 2.6, 0.45));
    else occMeshes.push(addBox(0, 2.65, s * R, 2.5, 0.5, 0.5));
  }
  // plinth (last box)
  const plinth = addBox(0, 0.175, 0, 1.3, 0.35, 1.3);
  occMeshes.push(plinth);
  const NB = bmin.length / 3;

  // ── hero sphere with CPU-shaded vertex colours ──
  const HERO_C = new THREE.Vector3(0, 1.35, 0);
  const HERO_R = 1.0;
  const heroGeo = kit.track(new THREE.IcosahedronGeometry(HERO_R, 6));
  const nVert = heroGeo.attributes.position.count;
  const heroCol = new Float32Array(nVert * 3);
  heroGeo.setAttribute('color', new THREE.BufferAttribute(heroCol, 3));
  const heroMat = kit.track(new THREE.MeshBasicMaterial({ vertexColors: true }));
  const hero = new THREE.Mesh(heroGeo, heroMat);
  hero.position.copy(HERO_C);
  scene.add(hero);
  const hp = heroGeo.attributes.position.array as Float32Array;
  const hnor = new Float32Array(nVert * 3);
  for (let i = 0; i < nVert; i++) {
    const x = hp[i * 3];
    const y = hp[i * 3 + 1];
    const z = hp[i * 3 + 2];
    const l = Math.hypot(x, y, z) || 1;
    hnor[i * 3] = x / l;
    hnor[i * 3 + 1] = y / l;
    hnor[i * 3 + 2] = z / l;
  }

  // ── floor: GLSL inline ray queries against the same AABBs ──
  const floorGeo = kit.track(new THREE.PlaneGeometry(28, 28));
  floorGeo.rotateX(-Math.PI / 2);
  const uBMin: THREE.Vector3[] = [];
  const uBMax: THREE.Vector3[] = [];
  for (let i = 0; i < 17; i++) {
    const j = Math.min(i, NB - 1);
    uBMin.push(new THREE.Vector3(bmin[j * 3], bmin[j * 3 + 1], bmin[j * 3 + 2]));
    uBMax.push(new THREE.Vector3(bmax[j * 3], bmax[j * 3 + 1], bmax[j * 3 + 2]));
  }
  const floorMat = kit.track(
    new THREE.ShaderMaterial({
      vertexShader: RQ_FLOOR_VERT,
      fragmentShader: RQ_FLOOR_FRAG,
      uniforms: {
        uBMin: { value: uBMin },
        uBMax: { value: uBMax },
        uNB: { value: NB },
        uSph: { value: new THREE.Vector4(HERO_C.x, HERO_C.y, HERO_C.z, HERO_R) },
        uLight: { value: new THREE.Vector3() },
        uLR: { value: 0.45 },
        uT1: { value: new THREE.Vector3(1, 0, 0) },
        uT2: { value: new THREE.Vector3(0, 0, 1) },
        uRays: { value: 16 },
        uRange: { value: 10 },
        uOn: { value: 1 },
      },
    })
  );
  const floor = new THREE.Mesh(floorGeo, floorMat);
  scene.add(floor);

  // ── orbiting light ──
  const LIGHT_R = 0.45;
  const lightMesh = new THREE.Mesh(
    kit.track(new THREE.SphereGeometry(LIGHT_R, 20, 14)),
    kit.track(new THREE.MeshBasicMaterial({ color: 0xfff1cc, toneMapped: false }))
  );
  scene.add(lightMesh);
  const pl = new THREE.PointLight(0xffe8c0, 110, 0, 2);
  scene.add(pl);
  scene.add(new THREE.AmbientLight(0x303848, 1.4));

  // ── debug ray beams + hit markers ──
  const MAX_SEG = 24 + 3;
  const segPos = new Float32Array(MAX_SEG * 6);
  const segCol = new Float32Array(MAX_SEG * 6);
  const segGeo = kit.track(new THREE.BufferGeometry());
  segGeo.setAttribute('position', new THREE.BufferAttribute(segPos, 3));
  segGeo.setAttribute('color', new THREE.BufferAttribute(segCol, 3));
  const segMat = kit.track(new THREE.LineBasicMaterial({ vertexColors: true, toneMapped: false }));
  const segs = new THREE.LineSegments(segGeo, segMat);
  segs.frustumCulled = false;
  scene.add(segs);
  const markerGeo = kit.track(new THREE.SphereGeometry(1, 12, 10));
  const markers = new THREE.InstancedMesh(
    markerGeo,
    kit.track(new THREE.MeshBasicMaterial({ color: 0xff3a4a, toneMapped: false })),
    MAX_SEG
  );
  const halos = new THREE.InstancedMesh(
    markerGeo,
    kit.track(new THREE.MeshBasicMaterial({ color: 0xff6070, toneMapped: false, transparent: true, opacity: 0.28, depthWrite: false })),
    MAX_SEG
  );
  markers.frustumCulled = false;
  halos.frustumCulled = false;
  scene.add(markers, halos);

  const raycaster = new THREE.Raycaster();
  const mtx = new THREE.Matrix4();
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);

  // ── CPU ray-query helpers (analytic slab test) ──
  const rayBoxT = (ox: number, oy: number, oz: number, ix: number, iy: number, iz: number, b: number): number => {
    const i3 = b * 3;
    let t0 = (bmin[i3] - ox) * ix;
    let t1 = (bmax[i3] - ox) * ix;
    let tn = Math.min(t0, t1);
    let tf = Math.max(t0, t1);
    t0 = (bmin[i3 + 1] - oy) * iy;
    t1 = (bmax[i3 + 1] - oy) * iy;
    tn = Math.max(tn, Math.min(t0, t1));
    tf = Math.min(tf, Math.max(t0, t1));
    t0 = (bmin[i3 + 2] - oz) * iz;
    t1 = (bmax[i3 + 2] - oz) * iz;
    tn = Math.max(tn, Math.min(t0, t1));
    tf = Math.min(tf, Math.max(t0, t1));
    return tf >= Math.max(tn, 0) ? Math.max(tn, 0) : Infinity;
  };
  const safeInv = (d: number) => 1 / (Math.abs(d) < 1e-6 ? (d < 0 ? -1e-6 : 1e-6) : d);

  const lightPos = new THREE.Vector3();
  const t1v = new THREE.Vector3();
  const t2v = new THREE.Vector3();
  const offs: THREE.Vector3[] = Array.from({ length: 32 }, () => new THREE.Vector3());

  let lastQueries = 0;
  let lastHitPct = 0;

  return {
    autoOrbit: false,
    update: (t) => {
      const s = ctx.getState();
      const on = s.enabled;
      const N = Math.round(s.params.rays ?? 16);
      const range = s.params.range ?? 10;
      const xray = s.xray;

      const a = t * 0.35;
      lightPos.set(Math.cos(a) * 5.2, 3.4 + 0.4 * Math.sin(a * 1.7), Math.sin(a) * 5.2);
      lightMesh.position.copy(lightPos);
      pl.position.copy(lightPos);

      // light-disc tangent frame facing the hero
      const toHero = HERO_C.clone().sub(lightPos).normalize();
      t1v.crossVectors(toHero, UP).normalize();
      t2v.crossVectors(toHero, t1v).normalize();
      for (let i = 0; i < N; i++) {
        const ang = 2.39996323 * i;
        const rr = LIGHT_R * Math.sqrt((i + 0.5) / N);
        offs[i].copy(t1v).multiplyScalar(Math.cos(ang) * rr).addScaledVector(t2v, Math.sin(ang) * rr);
      }

      // floor uniforms
      const u = floorMat.uniforms;
      u.uLight.value.copy(lightPos);
      u.uLR.value = LIGHT_R;
      u.uT1.value.copy(t1v);
      u.uT2.value.copy(t2v);
      u.uRays.value = N;
      u.uRange.value = range;
      u.uOn.value = on ? 1 : 0;

      // ── hero vertex shading (inline ray queries: shadow + reflection) ──
      const lx = lightPos.x;
      const ly = lightPos.y;
      const lz = lightPos.z;
      const cp = camera.position;
      let queries = 0;
      let hits = 0;
      for (let i = 0; i < nVert; i++) {
        const nx = hnor[i * 3];
        const ny = hnor[i * 3 + 1];
        const nz = hnor[i * 3 + 2];
        const px = HERO_C.x + hp[i * 3];
        const py = HERO_C.y + hp[i * 3 + 1];
        const pz = HERO_C.z + hp[i * 3 + 2];
        let dx = lx - px;
        let dy = ly - py;
        let dz = lz - pz;
        const dist = Math.hypot(dx, dy, dz);
        dx /= dist;
        dy /= dist;
        dz /= dist;
        const nl = nx * dx + ny * dy + nz * dz;
        let vis = 1;
        if (nl > 0 && on) {
          const ox = px + nx * 0.03;
          const oy = py + ny * 0.03;
          const oz = pz + nz * 0.03;
          let occ = 0;
          for (let sIdx = 0; sIdx < N; sIdx++) {
            const sx = lx + offs[sIdx].x - ox;
            const sy = ly + offs[sIdx].y - oy;
            const sz = lz + offs[sIdx].z - oz;
            const sd = Math.hypot(sx, sy, sz);
            const ix = safeInv(sx / sd);
            const iy = safeInv(sy / sd);
            const iz = safeInv(sz / sd);
            const tmax = Math.min(sd, range);
            let blocked = false;
            for (let b = 0; b < NB - 1; b++) {
              if (rayBoxT(ox, oy, oz, ix, iy, iz, b) < tmax) {
                blocked = true;
                break;
              }
            }
            queries++;
            if (blocked) {
              occ++;
              hits++;
            }
          }
          vis = 1 - occ / N;
        }
        // view + Fresnel
        let vx = cp.x - px;
        let vy = cp.y - py;
        let vz = cp.z - pz;
        const vl = Math.hypot(vx, vy, vz);
        vx /= vl;
        vy /= vl;
        vz /= vl;
        const nv = Math.max(0, nx * vx + ny * vy + nz * vz);
        const fres = Math.pow(1 - nv, 5);
        const w = 0.1 + 0.55 * fres;
        // reflection ray
        const rx = 2 * nv * nx - vx;
        const ry = 2 * nv * ny - vy;
        const rz = 2 * nv * nz - vz;
        let rr = 0.1;
        let rg = 0.11;
        let rb = 0.15; // default: sky gradient
        const sky = 0.5 + 0.5 * ry;
        rr = 0.06 + 0.2 * sky;
        rg = 0.07 + 0.26 * sky;
        rb = 0.1 + 0.42 * sky;
        if (on) {
          const ox = px + nx * 0.03;
          const oy = py + ny * 0.03;
          const oz = pz + nz * 0.03;
          const ix = safeInv(rx);
          const iy = safeInv(ry);
          const iz = safeInv(rz);
          let best = range;
          let hitCol = 0;
          for (let b = 0; b < NB; b++) {
            const tt = rayBoxT(ox, oy, oz, ix, iy, iz, b);
            if (tt < best) {
              best = tt;
              hitCol = 1;
            }
          }
          if (ry < -1e-4) {
            const tf = -oy / ry;
            if (tf > 0 && tf < best) {
              best = tf;
              hitCol = 2;
            }
          }
          if (hitCol === 1) {
            rr = 0.5;
            rg = 0.54;
            rb = 0.64;
          } else if (hitCol === 2) {
            rr = 0.16;
            rg = 0.17;
            rb = 0.21;
          }
        }
        const lit = 0.18 + 0.1 * ny + 2.2 * nl * (nl > 0 ? vis : 0) / (1 + 0.035 * dist * dist);
        let spec = 0;
        if (nl > 0) {
          let hx = dx + vx;
          let hy = dy + vy;
          let hz = dz + vz;
          const hl = Math.hypot(hx, hy, hz) || 1;
          hx /= hl;
          hy /= hl;
          hz /= hl;
          spec = Math.pow(Math.max(0, nx * hx + ny * hy + nz * hz), 70) * vis * 0.9;
        }
        heroCol[i * 3] = 0.86 * lit * (1 - w) + rr * w + spec;
        heroCol[i * 3 + 1] = 0.83 * lit * (1 - w) + rg * w + spec * 0.95;
        heroCol[i * 3 + 2] = 0.79 * lit * (1 - w) + rb * w + spec * 0.85;
      }
      (heroGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      lastQueries = queries;
      lastHitPct = queries > 0 ? (hits / queries) * 100 : 0;

      // ── visible debug rays: THREE.Raycaster against the real meshes ──
      let seg = 0;
      let shown = 0;
      const dim = xray ? 1 : 0.45;
      const setSeg = (a3: THREE.Vector3, b3: THREE.Vector3, r: number, g: number, bl: number, hit: boolean) => {
        const o = seg * 6;
        segPos[o] = a3.x;
        segPos[o + 1] = a3.y;
        segPos[o + 2] = a3.z;
        segPos[o + 3] = b3.x;
        segPos[o + 4] = b3.y;
        segPos[o + 5] = b3.z;
        segCol[o] = segCol[o + 3] = r * dim;
        segCol[o + 1] = segCol[o + 4] = g * dim;
        segCol[o + 2] = segCol[o + 5] = bl * dim;
        if (hit) {
          mtx.makeScale(xray ? 0.13 : 0.07, xray ? 0.13 : 0.07, xray ? 0.13 : 0.07).setPosition(b3);
          markers.setMatrixAt(shown, mtx);
          mtx.makeScale(0.3, 0.3, 0.3).setPosition(b3);
          halos.setMatrixAt(shown, mtx);
          shown++;
        }
        seg++;
      };
      if (on) {
        const phiL = Math.atan2(lz - HERO_C.z, lx - HERO_C.x);
        const probes = [
          { az: phiL - 0.7, el: 0.2 },
          { az: phiL, el: 0.55 },
          { az: phiL + 0.7, el: 0.25 },
        ];
        const K = Math.min(8, N);
        const stride = Math.max(1, Math.floor(N / K));
        const org = new THREE.Vector3();
        const dir = new THREE.Vector3();
        const end = new THREE.Vector3();
        const nrm = new THREE.Vector3();
        for (const pr of probes) {
          nrm.set(Math.cos(pr.az) * Math.cos(pr.el), Math.sin(pr.el), Math.sin(pr.az) * Math.cos(pr.el)).normalize();
          org.copy(HERO_C).addScaledVector(nrm, HERO_R + 0.03);
          for (let j = 0; j < K; j++) {
            const sIdx = Math.min(N - 1, j * stride);
            dir.set(lx + offs[sIdx].x, ly + offs[sIdx].y, lz + offs[sIdx].z).sub(org);
            const dist = dir.length();
            dir.divideScalar(dist);
            raycaster.set(org, dir);
            raycaster.near = 0;
            raycaster.far = Math.min(dist, range);
            const hit = raycaster.intersectObjects(occMeshes, false)[0];
            if (hit) setSeg(org, hit.point, 1, 0.22, 0.28, true);
            else {
              end.copy(org).addScaledVector(dir, Math.min(dist, range));
              setSeg(org, end, 0.2, 1, 0.45, false);
            }
          }
          // reflection ray
          const v = camera.position.clone().sub(org).normalize();
          const refl = nrm.clone().multiplyScalar(2 * nrm.dot(v)).sub(v).normalize();
          raycaster.set(org, refl);
          raycaster.far = range;
          const rh = raycaster.intersectObjects(occMeshes, false)[0];
          if (rh) setSeg(org, rh.point, 0.2, 0.85, 1, true);
          else {
            end.copy(org).addScaledVector(refl, Math.min(range, 6));
            setSeg(org, end, 0.15, 0.45, 0.6, false);
          }
        }
      }
      segGeo.setDrawRange(0, seg * 2);
      (segGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (segGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      for (let i = shown; i < MAX_SEG; i++) {
        markers.setMatrixAt(i, zeroM);
        halos.setMatrixAt(i, zeroM);
      }
      markers.instanceMatrix.needsUpdate = true;
      halos.instanceMatrix.needsUpdate = true;
      halos.visible = xray;
      segs.visible = on;

      const active = on ? lastQueries : 0;
      return `Active Queries ${active.toLocaleString('en-US')} · Hit Rate ${on ? lastHitPct.toFixed(0) : 0}% · Mode ${on ? 'INLINE RAY QUERY' : 'APPROX'}`;
    },
    dispose: () => {
      markers.dispose();
      halos.dispose();
      kit.disposeAll();
    },
  };
}

/* ═══════════════════════ 5. BVH / BLAS / TLAS ═══════════════════════ */

interface BvhNode {
  min: THREE.Vector3;
  max: THREE.Vector3;
  kids: BvhNode[];
  items: number[];
  level: number;
  poolIdx: number;
  state: 0 | 1 | 2; // 0 pruned, 1 tested miss, 2 tested hit
}

function setupBvh(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene } = ctx;
  const kit = createKit();
  const N = 16;

  // ── props ──
  const shapes: THREE.BufferGeometry[] = [
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.SphereGeometry(0.6, 20, 14),
    new THREE.ConeGeometry(0.55, 1.2, 16),
    new THREE.OctahedronGeometry(0.65),
    new THREE.TorusGeometry(0.5, 0.2, 12, 24),
    new THREE.CylinderGeometry(0.45, 0.45, 1.1, 18),
    new THREE.DodecahedronGeometry(0.62),
    new THREE.IcosahedronGeometry(0.6),
  ].map((g) => kit.track(g));
  const centers = [
    new THREE.Vector3(-4.2, 1.3, -3.4),
    new THREE.Vector3(3.8, 1.5, -3.0),
    new THREE.Vector3(-3.6, 1.2, 3.2),
    new THREE.Vector3(4.2, 1.4, 3.6),
  ];
  interface Prop {
    mesh: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    bbMin: THREE.Vector3;
    bbMax: THREE.Vector3;
    cluster: number;
    phase: number;
    dir: number;
    min: THREE.Vector3;
    max: THREE.Vector3;
    c: THREE.Vector3;
    state: 0 | 1 | 2;
  }
  const props: Prop[] = [];
  for (let i = 0; i < N; i++) {
    const cluster = i % 4;
    const geo = shapes[i % shapes.length];
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const hue = [0.08, 0.55, 0.78, 0.33][cluster];
    const mat = kit.track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(hue, 0.55, 0.55),
        roughness: 0.5,
        metalness: 0.1,
        emissive: 0x000000,
        emissiveIntensity: 1,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.setScalar(0.8 + 0.15 * ((i >> 2) % 3));
    scene.add(mesh);
    props.push({
      mesh,
      mat,
      bbMin: bb.min.clone().multiplyScalar(mesh.scale.x),
      bbMax: bb.max.clone().multiplyScalar(mesh.scale.x),
      cluster,
      phase: (Math.floor(i / 4) / 4) * Math.PI * 2 + cluster,
      dir: cluster % 2 === 0 ? 1 : -1,
      min: new THREE.Vector3(),
      max: new THREE.Vector3(),
      c: new THREE.Vector3(),
      state: 0,
    });
  }

  // ── wireframe box pool (31 BVH nodes max + 16 BLAS leaf boxes) ──
  const edgeGeo = kit.track(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)));
  const mkLine = (c: number, opacity = 1) =>
    kit.track(new THREE.LineBasicMaterial({ color: c, transparent: opacity < 1, opacity, toneMapped: false, depthWrite: false }));
  const lineMats = {
    gold: mkLine(0xfacc15),
    cyan: mkLine(0x22d3ee),
    red: mkLine(0xff3b4a),
    redSoft: mkLine(0xb02a3a, 0.8),
    dim: mkLine(0x3a3f50, 0.35),
    dimTested: mkLine(0x5b6a86, 0.7),
  };
  const nodeBoxes: THREE.LineSegments[] = [];
  for (let i = 0; i < 31; i++) {
    const l = new THREE.LineSegments(edgeGeo, lineMats.dim);
    l.visible = false;
    l.frustumCulled = false;
    scene.add(l);
    nodeBoxes.push(l);
  }
  const leafBoxes: THREE.LineSegments[] = [];
  for (let i = 0; i < N; i++) {
    const l = new THREE.LineSegments(edgeGeo, lineMats.dim);
    l.visible = false;
    l.frustumCulled = false;
    scene.add(l);
    leafBoxes.push(l);
  }

  // ── sweeping ray ──
  const rayGeo = kit.track(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]));
  const rayLine = new THREE.Line(rayGeo, kit.track(new THREE.LineBasicMaterial({ color: 0xfff3b0, toneMapped: false })));
  rayLine.frustumCulled = false;
  scene.add(rayLine);
  const sphereGeo = kit.track(new THREE.SphereGeometry(1, 14, 10));
  const tracer = new THREE.Mesh(sphereGeo, kit.track(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })));
  tracer.scale.setScalar(0.12);
  scene.add(tracer);
  const emitter = new THREE.Mesh(sphereGeo, kit.track(new THREE.MeshBasicMaterial({ color: 0xfacc15, toneMapped: false })));
  emitter.scale.setScalar(0.22);
  scene.add(emitter);
  const hitMarkers = new THREE.InstancedMesh(
    sphereGeo,
    kit.track(new THREE.MeshBasicMaterial({ color: 0xff3b4a, toneMapped: false })),
    N
  );
  hitMarkers.frustumCulled = false;
  scene.add(hitMarkers);
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  const mtx = new THREE.Matrix4();

  const ro = new THREE.Vector3();
  const rd = new THREE.Vector3();
  let sweepT = 0;

  const slab = (min: THREE.Vector3, max: THREE.Vector3, ix: number, iy: number, iz: number): number => {
    let t0 = (min.x - ro.x) * ix;
    let t1 = (max.x - ro.x) * ix;
    let tn = Math.min(t0, t1);
    let tf = Math.max(t0, t1);
    t0 = (min.y - ro.y) * iy;
    t1 = (max.y - ro.y) * iy;
    tn = Math.max(tn, Math.min(t0, t1));
    tf = Math.min(tf, Math.max(t0, t1));
    t0 = (min.z - ro.z) * iz;
    t1 = (max.z - ro.z) * iz;
    tn = Math.max(tn, Math.min(t0, t1));
    tf = Math.min(tf, Math.max(t0, t1));
    return tf >= Math.max(tn, 0) ? Math.max(tn, 0) : -1;
  };
  const inv = (d: number) => 1 / (Math.abs(d) < 1e-6 ? 1e-6 : d);

  const build = (items: number[], level: number, maxLevel: number, out: BvhNode[]): BvhNode => {
    const node: BvhNode = {
      min: new THREE.Vector3(Infinity, Infinity, Infinity),
      max: new THREE.Vector3(-Infinity, -Infinity, -Infinity),
      kids: [],
      items: [],
      level,
      poolIdx: out.length,
      state: 0,
    };
    out.push(node);
    for (const i of items) {
      node.min.min(props[i].min);
      node.max.max(props[i].max);
    }
    if (level >= maxLevel || items.length <= 1) {
      node.items = items;
      return node;
    }
    const ext = node.max.clone().sub(node.min);
    const axis: 'x' | 'y' | 'z' = ext.x >= ext.y && ext.x >= ext.z ? 'x' : ext.y >= ext.z ? 'y' : 'z';
    const sorted = [...items].sort((a, b) => props[a].c[axis] - props[b].c[axis]);
    const mid = sorted.length >> 1;
    node.kids = [build(sorted.slice(0, mid), level + 1, maxLevel, out), build(sorted.slice(mid), level + 1, maxLevel, out)];
    return node;
  };

  return {
    autoOrbit: false,
    update: (t, dt) => {
      const s = ctx.getState();
      const on = s.enabled;
      const depth = Math.round(s.params.depth ?? 3);
      const speed = s.params.speed ?? 1;
      const xray = s.xray;
      sweepT += dt * speed;

      // move props + refresh world AABBs
      for (const p of props) {
        const a = t * 0.4 * p.dir + p.phase;
        const cc = centers[p.cluster];
        p.mesh.position.set(cc.x + Math.cos(a) * 1.15, cc.y + Math.sin(t * 0.9 + p.phase) * 0.25, cc.z + Math.sin(a) * 1.15);
        p.min.copy(p.mesh.position).add(p.bbMin);
        p.max.copy(p.mesh.position).add(p.bbMax);
        p.c.copy(p.mesh.position);
        p.state = 0;
      }

      // sweeping ray: origin glides over a Lissajous on the x = -9 plane, travels +x
      ro.set(-9, 1.3 + 1.0 * Math.sin(sweepT * 1.45 + 1), 4.3 * Math.sin(sweepT * 0.9));
      rd.set(1, 0, 0.25 * Math.cos(sweepT * 0.7)).normalize();
      const ix = inv(rd.x);
      const iy = inv(rd.y);
      const iz = inv(rd.z);

      let tests = 0;
      let testedProps = 0;
      const hitT: number[] = [];
      const hitProp: number[] = [];
      const flat: BvhNode[] = [];

      if (on) {
        const root = build(
          Array.from({ length: N }, (_, i) => i),
          0,
          depth,
          flat
        );
        const stack: BvhNode[] = [root];
        while (stack.length) {
          const nd = stack.pop()!;
          tests++;
          const tt = slab(nd.min, nd.max, ix, iy, iz);
          if (tt < 0) {
            nd.state = 1;
            continue;
          }
          nd.state = 2;
          if (nd.kids.length) {
            for (const k of nd.kids) stack.push(k);
          } else {
            for (const i of nd.items) {
              tests++;
              testedProps++;
              const pt = slab(props[i].min, props[i].max, ix, iy, iz);
              if (pt >= 0) {
                props[i].state = 2;
                hitT.push(pt);
                hitProp.push(i);
              } else props[i].state = 1;
            }
          }
        }
      } else {
        for (let i = 0; i < N; i++) {
          tests++;
          testedProps++;
          const pt = slab(props[i].min, props[i].max, ix, iy, iz);
          if (pt >= 0) {
            props[i].state = 2;
            hitT.push(pt);
            hitProp.push(i);
          } else props[i].state = 1;
        }
      }

      // prop highlights
      for (const p of props) {
        if (p.state === 0) p.mat.emissive.setHex(0x000000);
        else if (p.state === 2) p.mat.emissive.setHex(0xff2030);
        else p.mat.emissive.setHex(on ? 0x0a5a6a : 0x6a1420);
        p.mat.emissiveIntensity = p.state === 2 ? 0.9 : 0.6;
      }

      // ray line + tracer
      const endT = 20;
      const pos = rayGeo.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, ro.x, ro.y, ro.z);
      pos.setXYZ(1, ro.x + rd.x * endT, ro.y + rd.y * endT, ro.z + rd.z * endT);
      pos.needsUpdate = true;
      emitter.position.copy(ro);
      tracer.position.copy(ro).addScaledVector(rd, (t * 6) % endT);
      for (let i = 0; i < N; i++) hitMarkers.setMatrixAt(i, zeroM);
      hitT.forEach((tt, i) => {
        mtx.makeScale(0.16, 0.16, 0.16).setPosition(ro.x + rd.x * tt, ro.y + rd.y * tt, ro.z + rd.z * tt);
        hitMarkers.setMatrixAt(i, mtx);
      });
      hitMarkers.instanceMatrix.needsUpdate = true;

      // wireframes (X-Ray only)
      const poseBox = (l: THREE.LineSegments, mn: THREE.Vector3, mx: THREE.Vector3, pad: number, m: THREE.LineBasicMaterial) => {
        l.visible = true;
        l.position.set((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, (mn.z + mx.z) / 2);
        l.scale.set(mx.x - mn.x + pad, mx.y - mn.y + pad, mx.z - mn.z + pad);
        l.material = m;
      };
      nodeBoxes.forEach((l) => (l.visible = false));
      leafBoxes.forEach((l) => (l.visible = false));
      if (xray) {
        if (on) {
          for (const nd of flat) {
            const m =
              nd.level === 0
                ? lineMats.gold
                : nd.state === 2
                  ? lineMats.cyan
                  : nd.state === 1
                    ? lineMats.dimTested
                    : lineMats.dim;
            // nodes that were never tested are dim
            poseBox(nodeBoxes[nd.poolIdx], nd.min, nd.max, 0.06 + nd.level * 0.07, m);
          }
        }
        props.forEach((p, i) => {
          const m =
            p.state === 2 ? lineMats.red : p.state === 1 ? (on ? lineMats.cyan : lineMats.redSoft) : lineMats.dim;
          poseBox(leafBoxes[i], p.min, p.max, 0.02, m);
        });
      }

      const prunedPct = ((N - testedProps) / N) * 100;
      return `Box Tests ${tests} · Pruned ${prunedPct.toFixed(0)}% · Structure ${on ? 'TLAS + BLAS' : 'LINEAR'}`;
    },
    dispose: () => {
      hitMarkers.dispose();
      kit.disposeAll();
    },
  };
}

/* ───────────────────────────── registration ───────────────────────────── */

registerDiorama3DScene('global-illumination-gi', {
  meta: {
    code: 'SCENE · GLOBAL ILLUMINATION',
    title: 'CORNELL BOX STUDIO',
    hint: 'Drag to orbit — toggle GI and watch the red & cyan walls bleed colour onto the white cubes',
    accent: '#FACC15',
  },
  orbit: { radius: 9.5, targetY: 2.4, theta: Math.PI / 2, phi: 1.28 },
  setup: setupGlobalIllumination,
});

registerDiorama3DScene('multi-bounce-gi', {
  meta: {
    code: 'SCENE · MULTI-BOUNCE GI',
    title: 'SUNLIT L-CORRIDOR',
    hint: 'Drag to orbit — slide Light Bounces to carry golden light around the corner into the alcove',
    accent: '#FACC15',
  },
  orbit: { radius: 19, targetY: 0, theta: 1.9, phi: 0.62 },
  setup: setupMultiBounce,
});

registerDiorama3DScene('path-tracing', {
  meta: {
    code: 'SCENE · PATH TRACING',
    title: 'PROGRESSIVE CORNELL BOX',
    hint: 'Hold still to converge — drag to orbit (resets accumulation); OFF = one noisy sample per frame',
    accent: '#FACC15',
  },
  orbit: { radius: 3.7, targetY: 0, theta: Math.PI / 2, phi: 1.4 },
  setup: setupPathTracing,
});

registerDiorama3DScene('ray-tracing-hardware-ray-queries', {
  meta: {
    code: 'SCENE · RAY QUERIES',
    title: 'PILLAR GALLERY',
    hint: 'Drag to orbit — watch rays stop dead on pillars; toggle OFF to see light leak through the walls',
    accent: '#FACC15',
  },
  orbit: { radius: 12.5, targetY: 1.4, theta: 0.9, phi: 1.0 },
  setup: setupRayQueries,
});

registerDiorama3DScene('bvh-blas-tlas', {
  meta: {
    code: 'SCENE · BVH / BLAS / TLAS',
    title: 'ACCELERATION STRUCTURE',
    hint: 'Drag to orbit — OFF tests all 16 boxes linearly; ON descends only the nodes the ray touches',
    accent: '#FACC15',
  },
  orbit: { radius: 17, targetY: 1.2, theta: 0.6, phi: 1.05 },
  setup: setupBvh,
});
