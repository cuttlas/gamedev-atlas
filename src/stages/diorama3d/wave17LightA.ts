/**
 * Wave 17 — World 03 global-illumination concepts (modular batch A):
 *   radiance-cache-irradiance-cache · ddgi-dynamic-diffuse-gi-probes · surfels ·
 *   voxel-gi · screen-space-gi-ssgi
 *
 * Every scene registers itself through the diorama registry and owns (and disposes) all
 * extra GPU resources it creates.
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
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Hide the stock studio rig so a scene can own all of its lighting. */
function ownLighting(ctx: Diorama3DSceneContext, bg: number) {
  ctx.hemi.visible = false;
  ctx.keyLight.visible = false;
  ctx.floorGrid.visible = false;
  ctx.scene.environment = null;
  ctx.scene.background = new THREE.Color(bg);
}

/** Camera that stays on the open front of a room and only yaws within a clamped arc. */
function frontCamera(ctx: Diorama3DSceneContext, maxYaw: number) {
  return () => {
    const o = ctx.orbit;
    const yaw = clamp(o.theta - Math.PI / 2, -maxYaw, maxYaw);
    const r = o.radius;
    ctx.camera.position.set(
      Math.sin(yaw) * r * Math.sin(o.phi),
      Math.cos(o.phi) * r + o.targetY,
      Math.cos(yaw) * r * Math.sin(o.phi)
    );
    ctx.camera.lookAt(0, o.targetY, 0);
  };
}

interface PatchOpts {
  key: string;
  uniforms: Record<string, THREE.IUniform>;
  vertDecl?: string;
  vertMain?: string;
  fragDecl?: string;
  /** Runs after `lights_fragment_end`: `diffuseColor`, `reflectedLight`, `vGiWorld`, `vGiNormal` are in scope. */
  fragIndirect?: string;
  /** Runs after `opaque_fragment`: `gl_FragColor` is in scope. */
  fragFinal?: string;
}

/** Injects a custom indirect-light term into a MeshStandardMaterial (world pos/normal varyings included). */
function patchStd(mat: THREE.MeshStandardMaterial, o: PatchOpts) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, o.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vGiWorld;\nvarying vec3 vGiNormal;\n${o.vertDecl ?? ''}`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>\nvGiWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvGiNormal = normalize(mat3(modelMatrix) * objectNormal);\n${o.vertMain ?? ''}`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vGiWorld;\nvarying vec3 vGiNormal;\n${o.fragDecl ?? ''}`
      )
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${o.fragIndirect ?? ''}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${o.fragFinal ?? ''}`);
  };
  mat.customProgramCacheKey = () => o.key;
  mat.needsUpdate = true;
}

/* ── world-space triangle sampling (low-discrepancy, area weighted) ── */

interface SurfPt {
  p: THREE.Vector3;
  n: THREE.Vector3;
}

interface WorldMesh {
  wp: THREE.Vector3[];
  wn: THREE.Vector3[];
  tri: number[];
}

function meshWorld(mesh: THREE.Mesh): WorldMesh {
  mesh.updateWorldMatrix(true, false);
  const geo = mesh.geometry as THREE.BufferGeometry;
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const index = geo.getIndex();
  const m = mesh.matrixWorld;
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const wp: THREE.Vector3[] = [];
  const wn: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i++) {
    wp.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m));
    wn.push(new THREE.Vector3().fromBufferAttribute(nor, i).applyMatrix3(nm).normalize());
  }
  const tri: number[] = [];
  const n = index ? index.count : pos.count;
  for (let i = 0; i < n; i++) tri.push(index ? index.getX(i) : i);
  return { wp, wn, tri };
}

function worldArea(w: WorldMesh): number {
  let a = 0;
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  for (let t = 0; t < w.tri.length; t += 3) {
    e1.subVectors(w.wp[w.tri[t + 1]], w.wp[w.tri[t]]);
    e2.subVectors(w.wp[w.tri[t + 2]], w.wp[w.tri[t]]);
    a += e1.cross(e2).length() * 0.5;
  }
  return a;
}

function sampleWorld(w: WorldMesh, count: number, seed: number): SurfPt[] {
  const cdf: number[] = [];
  let acc = 0;
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  for (let t = 0; t < w.tri.length; t += 3) {
    e1.subVectors(w.wp[w.tri[t + 1]], w.wp[w.tri[t]]);
    e2.subVectors(w.wp[w.tri[t + 2]], w.wp[w.tri[t]]);
    acc += e1.cross(e2).length() * 0.5;
    cdf.push(acc);
  }
  const out: SurfPt[] = [];
  for (let i = 0; i < count; i++) {
    const k = i + 1 + seed * 131;
    const u = frac(0.5 + k * 0.8191725134) * acc;
    let lo = 0;
    let hi = cdf.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < u) lo = mid + 1;
      else hi = mid;
    }
    let r1 = frac(0.5 + k * 0.6710436067);
    let r2 = frac(0.5 + k * 0.5497004779);
    if (r1 + r2 > 1) {
      r1 = 1 - r1;
      r2 = 1 - r2;
    }
    const ia = w.tri[lo * 3];
    const ib = w.tri[lo * 3 + 1];
    const ic = w.tri[lo * 3 + 2];
    const p = w.wp[ia]
      .clone()
      .addScaledVector(w.wp[ib].clone().sub(w.wp[ia]), r1)
      .addScaledVector(w.wp[ic].clone().sub(w.wp[ia]), r2);
    const n = w.wn[ia]
      .clone()
      .multiplyScalar(1 - r1 - r2)
      .addScaledVector(w.wn[ib], r1)
      .addScaledVector(w.wn[ic], r2)
      .normalize();
    out.push({ p, n });
  }
  return out;
}

/** CPU twin of the point-source irradiance gather used by the radiance cache + surfel scenes. */
function srcIrradiance(
  px: number,
  py: number,
  pz: number,
  n: THREE.Vector3,
  pos: THREE.Vector3[],
  nor: THREE.Vector3[],
  col: THREE.Vector3[],
  out: THREE.Vector3
) {
  out.set(0, 0, 0);
  for (let i = 0; i < pos.length; i++) {
    const dx = pos[i].x - px;
    const dy = pos[i].y - py;
    const dz = pos[i].z - pz;
    const r2 = dx * dx + dy * dy + dz * dz + 1e-4;
    const r = Math.sqrt(r2);
    const c1 = Math.max((n.x * dx + n.y * dy + n.z * dz) / r, 0);
    const c2 = Math.max(-(nor[i].x * dx + nor[i].y * dy + nor[i].z * dz) / r, 0);
    const w = (c1 * c2) / (r2 + 1);
    out.x += col[i].x * w;
    out.y += col[i].y * w;
    out.z += col[i].z * w;
  }
  return out;
}

const HASH_GLSL = /* glsl */ `
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
`;

/* ═══════════════════════ 1. RADIANCE / IRRADIANCE CACHE ═══════════════════════ */

const RC_MAX_NODES = 4096;
const RC_MAX_RINGS = 1400;

interface CacheNode {
  p: THREE.Vector3;
  n: THREE.Vector3;
}

function setupRadianceCache(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, renderer } = ctx;
  const kit = createKit();
  ownLighting(ctx, 0x0a0b10);
  renderer.toneMappingExposure = 1.1;

  const HALF = 5;
  const WALL_H = 5;
  const NS = 9;
  const srcPos = Array.from({ length: NS }, () => new THREE.Vector3());
  const srcNor = Array.from({ length: NS }, () => new THREE.Vector3());
  const srcCol = Array.from({ length: NS }, () => new THREE.Vector3());
  const BMIN = v3(-HALF + 0.05, 0.05, -HALF + 0.05);
  const BMAX = v3(HALF - 0.05, 8, HALF - 0.05);

  const uniforms: Record<string, THREE.IUniform> = {
    uSrcPos: { value: srcPos },
    uSrcNor: { value: srcNor },
    uSrcCol: { value: srcCol },
    uMode: { value: 1 },
    uCell: { value: 0.8 },
    uBlend: { value: 1 },
    uTime: { value: 0 },
    uDim: { value: 1 },
    uBMin: { value: BMIN },
    uBMax: { value: BMAX },
  };
  const patch: PatchOpts = {
    key: 'w17-radiance-cache',
    uniforms,
    fragDecl: /* glsl */ `
      uniform vec3 uSrcPos[9]; uniform vec3 uSrcNor[9]; uniform vec3 uSrcCol[9];
      uniform float uMode; uniform float uCell; uniform float uBlend; uniform float uTime; uniform float uDim;
      uniform vec3 uBMin; uniform vec3 uBMax;
      ${HASH_GLSL}
      vec3 srcE(int i, vec3 p, vec3 n) {
        vec3 d = uSrcPos[i] - p;
        float r2 = dot(d, d) + 1.0e-4;
        float r = sqrt(r2);
        d /= r;
        float c1 = max(dot(n, d), 0.0);
        float c2 = max(dot(uSrcNor[i], -d), 0.0);
        return uSrcCol[i] * (c1 * c2 / (r2 + 1.0));
      }
      vec3 irradAt(vec3 p, vec3 n) {
        p = clamp(p, uBMin, uBMax);
        vec3 e = vec3(0.0);
        for (int i = 0; i < 9; i++) e += srcE(i, p, n);
        return e;
      }
      vec3 cachedIrrad(vec3 p, vec3 n) {
        vec3 g = p / uCell - 0.5;
        vec3 i0 = floor(g);
        vec3 f = g - i0;
        vec3 acc = vec3(0.0);
        for (int k = 0; k < 8; k++) {
          vec3 o = vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1));
          vec3 w3 = mix(1.0 - f, f, o);
          vec3 cp = (i0 + o + 0.5) * uCell;
          acc += irradAt(cp, n) * (w3.x * w3.y * w3.z);
        }
        return acc;
      }
    `,
    fragIndirect: /* glsl */ `
      {
        vec3 gn = normalize(vGiNormal);
        vec3 irr;
        if (uMode > 0.5) {
          irr = cachedIrrad(vGiWorld, gn) * uBlend;
        } else {
          int idx = int(floor(hash12(gl_FragCoord.xy + vec2(uTime * 37.0, uTime * 91.0)) * 9.0));
          idx = min(idx, 8);
          irr = srcE(idx, vGiWorld, gn) * 9.0;
        }
        reflectedLight.indirectDiffuse += irr * diffuseColor.rgb * 0.35;
      }
    `,
    fragFinal: 'gl_FragColor.rgb *= uDim;',
  };
  const mkMat = (color: number, rough = 1) => {
    const m = kit.track(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));
    patchStd(m, patch);
    return m;
  };
  const floorMat = mkMat(0xcfc9bc);
  const backMat = mkMat(0xe6e1d6);
  const amberMat = mkMat(0xd98a1c);
  const tealMat = mkMat(0x1aa6a0);
  const stoneMat = mkMat(0xdad6cd, 0.95);

  const floorGeo = kit.track(new THREE.PlaneGeometry(HALF * 2, HALF * 2));
  const wallGeo = kit.track(new THREE.PlaneGeometry(HALF * 2, WALL_H));
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  const back = new THREE.Mesh(wallGeo, backMat);
  back.position.set(0, WALL_H / 2, -HALF);
  const left = new THREE.Mesh(wallGeo, amberMat);
  left.rotation.y = Math.PI / 2;
  left.position.set(-HALF, WALL_H / 2, 0);
  const right = new THREE.Mesh(wallGeo, tealMat);
  right.rotation.y = -Math.PI / 2;
  right.position.set(HALF, WALL_H / 2, 0);
  for (const m of [floor, back, left, right]) {
    m.receiveShadow = true;
    scene.add(m);
  }

  // Matte stone sculptures
  const sphere = new THREE.Mesh(kit.track(new THREE.SphereGeometry(0.95, 40, 28)), stoneMat);
  sphere.position.set(-1.9, 0.95, -0.9);
  const pedestal = new THREE.Mesh(kit.track(new THREE.BoxGeometry(1.3, 1.0, 1.3)), stoneMat);
  pedestal.position.set(1.7, 0.5, -1.5);
  const knot = new THREE.Mesh(kit.track(new THREE.TorusKnotGeometry(0.55, 0.19, 120, 16)), stoneMat);
  knot.position.set(1.7, 1.75, -1.5);
  const pillar = new THREE.Mesh(kit.track(new THREE.CylinderGeometry(0.5, 0.58, 2.2, 32)), stoneMat);
  pillar.position.set(0.1, 1.1, 1.8);
  const sculptures = [sphere, pedestal, knot, pillar];
  for (const m of sculptures) {
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }
  const sculptPts: SurfPt[] = [];
  sculptures.forEach((m, i) => sculptPts.push(...sampleWorld(meshWorld(m), 260, i)));

  // Moving sun (open roof)
  const sun = new THREE.DirectionalLight(0xffe6bf, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  const sc = sun.shadow.camera;
  sc.left = -9;
  sc.right = 9;
  sc.top = 9;
  sc.bottom = -9;
  sc.near = 1;
  sc.far = 50;
  scene.add(sun, sun.target);
  const ambient = new THREE.AmbientLight(0x9aa4c0, 0.28);
  scene.add(ambient);

  const albAmber = new THREE.Color(0xd98a1c);
  const albTeal = new THREE.Color(0x1aa6a0);
  const albBack = new THREE.Color(0xe6e1d6);
  const albFloor = new THREE.Color(0xcfc9bc);
  // fixed source layout: 3 amber, 3 teal, 2 back, 1 moving floor patch
  const layout: [number, number, number, number, number, number][] = [
    [-HALF + 0.05, 1.3, -2.8, 1, 0, 0],
    [-HALF + 0.05, 2.7, 0.2, 1, 0, 0],
    [-HALF + 0.05, 1.5, 3.0, 1, 0, 0],
    [HALF - 0.05, 1.3, -2.8, -1, 0, 0],
    [HALF - 0.05, 2.7, 0.2, -1, 0, 0],
    [HALF - 0.05, 1.5, 3.0, -1, 0, 0],
    [-2.4, 2.0, -HALF + 0.05, 0, 0, 1],
    [2.4, 2.4, -HALF + 0.05, 0, 0, 1],
    [0, 0.05, 0.5, 0, 1, 0],
  ];
  layout.forEach((l, i) => {
    srcPos[i].set(l[0], l[1], l[2]);
    srcNor[i].set(l[3], l[4], l[5]);
  });
  const sunL = new THREE.Vector3();
  const K_SRC = 9;
  const updateSources = (t: number) => {
    const a = Math.sin(t * 0.25);
    sunL.set(Math.sin(a) * 0.95, 1.0, 0.5).normalize();
    sun.position.copy(sunL).multiplyScalar(22);
    sun.target.position.set(0, 0, 0);
    const amber = 0.25 + 1.2 * Math.max(sunL.x, 0);
    const teal = 0.25 + 1.2 * Math.max(-sunL.x, 0);
    const bk = 0.25 + 1.2 * Math.max(sunL.z, 0);
    const fl = 0.3 + 1.0 * sunL.y;
    for (let i = 0; i < 3; i++) srcCol[i].set(albAmber.r, albAmber.g, albAmber.b).multiplyScalar(amber * K_SRC);
    for (let i = 3; i < 6; i++) srcCol[i].set(albTeal.r, albTeal.g, albTeal.b).multiplyScalar(teal * K_SRC);
    for (let i = 6; i < 8; i++) srcCol[i].set(albBack.r, albBack.g, albBack.b).multiplyScalar(bk * K_SRC);
    srcCol[8].set(albFloor.r, albFloor.g, albFloor.b).multiplyScalar(fl * K_SRC);
    srcPos[8].x = -sunL.x * 1.6;
  };
  updateSources(0);

  /* X-Ray: sparse world-space cache nodes + interpolation rings */
  const nodeGeo = kit.track(new THREE.SphereGeometry(1, 10, 8));
  const nodeMat = kit.track(new THREE.MeshBasicMaterial({ toneMapped: false }));
  const nodeMesh = kit.track(new THREE.InstancedMesh(nodeGeo, nodeMat, RC_MAX_NODES));
  nodeMesh.frustumCulled = false;
  nodeMesh.visible = false;
  nodeMesh.count = 0;
  nodeMesh.setColorAt(0, new THREE.Color(0, 0, 0));
  scene.add(nodeMesh);
  const ringGeo = kit.track(new THREE.RingGeometry(0.94, 1, 32));
  const ringMat = kit.track(
    new THREE.MeshBasicMaterial({
      color: 0xfff2b0,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const ringMesh = kit.track(new THREE.InstancedMesh(ringGeo, ringMat, RC_MAX_RINGS));
  ringMesh.frustumCulled = false;
  ringMesh.visible = false;
  ringMesh.count = 0;
  scene.add(ringMesh);

  let nodes: CacheNode[] = [];
  let builtCell = -1;
  const Z_AXIS = v3(0, 0, 1);
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const tmpE = new THREE.Vector3();
  const tmpC = new THREE.Color();

  const buildNodes = (cell: number) => {
    const seen = new Set<number>();
    const out: CacheNode[] = [];
    const add = (p: THREE.Vector3, n: THREE.Vector3) => {
      if (out.length >= RC_MAX_NODES) return;
      const ix = Math.floor(p.x / cell);
      const iy = Math.floor(p.y / cell);
      const iz = Math.floor(p.z / cell);
      const key = ((ix + 64) * 256 + (iy + 64)) * 256 + (iz + 64);
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ p: v3((ix + 0.5) * cell, (iy + 0.5) * cell, (iz + 0.5) * cell), n: n.clone() });
    };
    for (const s of sculptPts) add(s.p, s.n);
    const step = cell * 0.5;
    const ins = 0.02;
    const up = v3(0, 1, 0);
    for (let x = -HALF + ins; x <= HALF; x += step)
      for (let z = -HALF + ins; z <= HALF; z += step) add(v3(x, ins, z), up);
    const nz = v3(0, 0, 1);
    for (let x = -HALF + ins; x <= HALF; x += step)
      for (let y = ins; y <= WALL_H; y += step) add(v3(x, y, -HALF + ins), nz);
    const nxp = v3(1, 0, 0);
    const nxm = v3(-1, 0, 0);
    for (let z = -HALF + ins; z <= HALF; z += step)
      for (let y = ins; y <= WALL_H; y += step) {
        add(v3(-HALF + ins, y, z), nxp);
        add(v3(HALF - ins, y, z), nxm);
      }
    nodes = out;
    const r = clamp(cell * 0.16, 0.05, 0.26);
    tmpS.set(r, r, r);
    nodes.forEach((nd, i) => {
      tmpM.compose(nd.p, tmpQ.identity(), tmpS);
      nodeMesh.setMatrixAt(i, tmpM);
    });
    nodeMesh.count = nodes.length;
    nodeMesh.instanceMatrix.needsUpdate = true;
    let ri = 0;
    for (let i = 0; i < nodes.length && ri < RC_MAX_RINGS; i += 3) {
      tmpQ.setFromUnitVectors(Z_AXIS, nodes[i].n);
      tmpS.setScalar(cell * 0.5);
      tmpV.copy(nodes[i].p).addScaledVector(nodes[i].n, 0.01);
      tmpM.compose(tmpV, tmpQ, tmpS);
      ringMesh.setMatrixAt(ri++, tmpM);
    }
    ringMesh.count = ri;
    ringMesh.instanceMatrix.needsUpdate = true;
    builtCell = cell;
  };

  let frame = 0;
  return {
    autoOrbit: false,
    placeCamera: frontCamera(ctx, 0.9),
    update: (t) => {
      const s = ctx.getState();
      const cell = clamp(s.params.cell ?? 0.8, 0.3, 2.0);
      const blend = s.params.blend ?? 1;
      const on = s.enabled;
      updateSources(t);
      uniforms.uMode.value = on ? 1 : 0;
      uniforms.uCell.value = cell;
      uniforms.uBlend.value = blend;
      uniforms.uTime.value = t;
      uniforms.uDim.value = s.xray ? 0.32 : 1;
      ambient.intensity = s.xray ? 0.1 : 0.28;

      if (Math.abs(cell - builtCell) > 0.004) buildNodes(cell);
      nodeMesh.visible = s.xray;
      ringMesh.visible = s.xray;
      frame += 1;
      if (s.xray && frame % 3 === 0 && nodeMesh.instanceColor) {
        for (let i = 0; i < nodes.length; i++) {
          const nd = nodes[i];
          srcIrradiance(
            clamp(nd.p.x, BMIN.x, BMAX.x),
            clamp(nd.p.y, BMIN.y, BMAX.y),
            clamp(nd.p.z, BMIN.z, BMAX.z),
            nd.n,
            srcPos,
            srcNor,
            srcCol,
            tmpE
          );
          tmpE.multiplyScalar(0.55);
          tmpC.setRGB(1 - Math.exp(-tmpE.x), 1 - Math.exp(-tmpE.y), 1 - Math.exp(-tmpE.z));
          nodeMesh.setColorAt(i, tmpC);
        }
        nodeMesh.instanceColor.needsUpdate = true;
      }
      const reuse = on ? Math.max(1, Math.round(12 * Math.pow(cell / 0.8, 2))) : 1;
      return `Cache Entries ${on ? nodes.length : 0} · Cell Size ${cell.toFixed(1)} m · Reuse Factor ${reuse}× (${on ? 'WORLD-SPACE CACHE' : 'PER-PIXEL 1 SPP'})`;
    },
    dispose: () => {
      sun.shadow.dispose();
      kit.disposeAll();
    },
  };
}

/* ═══════════════════════ 2. DDGI — DYNAMIC DIFFUSE GI PROBES ═══════════════════════ */

const DDGI_MAX_PROBES = 48;
const DDGI_COLS = 12;

function segHitsBox(
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  mn: THREE.Vector3, mx: THREE.Vector3
): boolean {
  let t0 = 0;
  let t1 = 0.98;
  const d = [bx - ax, by - ay, bz - az];
  const o = [ax, ay, az];
  const lo = [mn.x, mn.y, mn.z];
  const hi = [mx.x, mx.y, mx.z];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < lo[i] || o[i] > hi[i]) return false;
    } else {
      let ta = (lo[i] - o[i]) / d[i];
      let tb = (hi[i] - o[i]) / d[i];
      if (ta > tb) {
        const s = ta;
        ta = tb;
        tb = s;
      }
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
      if (t0 > t1) return false;
    }
  }
  return true;
}

/** Distance along a unit ray to enter a box (0 if the origin is inside, Infinity on a miss). */
function rayBoxEnter(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  mn: THREE.Vector3, mx: THREE.Vector3
): number {
  let t0 = 0;
  let t1 = Infinity;
  const d = [dx, dy, dz];
  const o = [ox, oy, oz];
  const lo = [mn.x, mn.y, mn.z];
  const hi = [mx.x, mx.y, mx.z];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < lo[i] || o[i] > hi[i]) return Infinity;
    } else {
      let ta = (lo[i] - o[i]) / d[i];
      let tb = (hi[i] - o[i]) / d[i];
      if (ta > tb) {
        const s = ta;
        ta = tb;
        tb = s;
      }
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
      if (t0 > t1) return Infinity;
    }
  }
  return t0;
}

interface DdgiPatch {
  px: number; py: number; pz: number;
  nx: number; ny: number; nz: number;
  ar: number; ag: number; ab: number;
  area: number;
  lr: number; lg: number; lb: number;
  kind: 0 | 1 | 2; // 0 static, 1 divider, 2 strip emitter
  relY: number;
  relZ: number;
}

function setupDDGI(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, renderer } = ctx;
  const kit = createKit();
  ownLighting(ctx, 0x07080c);
  renderer.toneMappingExposure = 1.15;

  const RX0 = -5, RX1 = 5, RZ0 = -4, RZ1 = 4, RH = 4.5;
  const DIV_X = 1.4, DIV_T = 0.25, DIV_LEN = 5.5;
  const divMin = v3(DIV_X - DIV_T / 2, 0, -4);
  const divMax = v3(DIV_X + DIV_T / 2, RH, 1.5);
  const roomMin = v3(RX0, 0, RZ0);
  const roomMax = v3(RX1, RH, RZ1);

  /* probe field GPU data */
  const probeData = new Float32Array(DDGI_COLS * DDGI_MAX_PROBES * 4);
  const probeTex = kit.track(
    new THREE.DataTexture(probeData, DDGI_COLS, DDGI_MAX_PROBES, THREE.RGBAFormat, THREE.FloatType)
  );
  probeTex.minFilter = THREE.NearestFilter;
  probeTex.magFilter = THREE.NearestFilter;
  probeTex.generateMipmaps = false;
  probeTex.needsUpdate = true;

  const uniforms: Record<string, THREE.IUniform> = {
    uProbe: { value: probeTex },
    uGridDim: { value: v3(4, 3, 4) },
    uGridMin: { value: v3(-4, 0.9, -3) },
    uGridStep: { value: v3(8 / 3, 1.35, 2) },
    uK: { value: 1 },
    uBounce: { value: 1.2 },
    uFlat: { value: 0.22 },
    uBase: { value: 0.03 },
    uDim: { value: 1 },
  };
  const probeLookupGlsl = /* glsl */ `
    uniform sampler2D uProbe;
    uniform vec3 uGridDim; uniform vec3 uGridMin; uniform vec3 uGridStep;
    uniform float uK; uniform float uBounce; uniform float uFlat; uniform float uBase; uniform float uDim;
    vec3 probeIrr(int pi, vec3 n) {
      vec3 n2 = n * n;
      return n2.x * texelFetch(uProbe, ivec2(n.x < 0.0 ? 1 : 0, pi), 0).rgb
           + n2.y * texelFetch(uProbe, ivec2(n.y < 0.0 ? 3 : 2, pi), 0).rgb
           + n2.z * texelFetch(uProbe, ivec2(n.z < 0.0 ? 5 : 4, pi), 0).rgb;
    }
    vec2 probeMoments(int pi, vec3 dir) {
      vec3 d2 = dir * dir;
      return d2.x * texelFetch(uProbe, ivec2(dir.x < 0.0 ? 7 : 6, pi), 0).rg
           + d2.y * texelFetch(uProbe, ivec2(dir.y < 0.0 ? 9 : 8, pi), 0).rg
           + d2.z * texelFetch(uProbe, ivec2(dir.z < 0.0 ? 11 : 10, pi), 0).rg;
    }
    vec3 ddgiIrradiance(vec3 p, vec3 n) {
      ivec3 dim = ivec3(uGridDim + 0.5);
      vec3 g = clamp((p - uGridMin) / uGridStep, vec3(0.0), uGridDim - 1.0);
      ivec3 i0 = min(ivec3(floor(g)), dim - 2);
      vec3 f = g - vec3(i0);
      vec3 sum = vec3(0.0);
      float wsum = 0.0;
      for (int k = 0; k < 8; k++) {
        ivec3 o = ivec3(k & 1, (k >> 1) & 1, (k >> 2) & 1);
        ivec3 c = i0 + o;
        int pi = c.x + dim.x * (c.y + dim.y * c.z);
        vec3 pp = uGridMin + vec3(c) * uGridStep;
        vec3 w3 = mix(1.0 - f, f, vec3(o));
        float w = w3.x * w3.y * w3.z;
        vec3 toProbe = pp - p;
        float dist = length(toProbe);
        vec3 dir = -toProbe / max(dist, 1.0e-4);
        float bf = (dot(toProbe / max(dist, 1.0e-4), n) + 1.0) * 0.5;
        w *= bf * bf + 0.2;
        vec2 m = probeMoments(pi, dir);
        float mean = m.x;
        float variance = abs(m.y - mean * mean);
        if (dist > mean) {
          float dd = dist - mean;
          float cheb = variance / (variance + dd * dd);
          w *= cheb * cheb * cheb;
        }
        w = max(w, 1.0e-6);
        sum += probeIrr(pi, n) * w;
        wsum += w;
      }
      return sum / wsum;
    }
  `;
  const patch: PatchOpts = {
    key: 'w17-ddgi',
    uniforms,
    fragDecl: probeLookupGlsl,
    fragIndirect: /* glsl */ `
      {
        vec3 gn = normalize(vGiNormal);
        vec3 probeGi = ddgiIrradiance(vGiWorld + gn * 0.12, gn) * uBounce + vec3(uBase);
        reflectedLight.indirectDiffuse += mix(vec3(uFlat), probeGi, uK) * diffuseColor.rgb;
      }
    `,
    fragFinal: 'gl_FragColor.rgb *= uDim;',
  };
  const mkMat = (color: number) => {
    const m = kit.track(new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 }));
    patchStd(m, patch);
    return m;
  };
  const floorMat = mkMat(0x8d8d98);
  const ceilMat = mkMat(0xdcdce2);
  const backMat = mkMat(0xdedee4);
  const leftMat = mkMat(0xdcc6a6);
  const rightMat = mkMat(0xa6c6dc);
  const divMat = mkMat(0xf2f2f2);

  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const floorG = kit.track(new THREE.PlaneGeometry(RX1 - RX0, RZ1 - RZ0));
  const floor = mk(floorG, floorMat);
  floor.rotation.x = -Math.PI / 2;
  const ceil = mk(floorG, ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = RH;
  const back = mk(kit.track(new THREE.PlaneGeometry(RX1 - RX0, RH)), backMat);
  back.position.set(0, RH / 2, RZ0);
  const sideG = kit.track(new THREE.PlaneGeometry(RZ1 - RZ0, RH));
  const left = mk(sideG, leftMat);
  left.rotation.y = Math.PI / 2;
  left.position.set(RX0, RH / 2, 0);
  const right = mk(sideG, rightMat);
  right.rotation.y = -Math.PI / 2;
  right.position.set(RX1, RH / 2, 0);

  const divider = mk(kit.track(new THREE.BoxGeometry(DIV_T, RH, DIV_LEN)), divMat);
  divider.castShadow = true;
  divider.position.set(DIV_X, RH / 2, 0);

  const stripMat = kit.track(new THREE.MeshBasicMaterial({ color: 0xff40d0, toneMapped: false }));
  const strip = new THREE.Mesh(kit.track(new THREE.BoxGeometry(0.55, 0.06, 6.4)), stripMat);
  scene.add(strip);
  const lamp = new THREE.PointLight(0xff40d0, 22, 0, 2);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.003;
  lamp.shadow.camera.near = 0.3;
  lamp.shadow.camera.far = 22;
  scene.add(lamp);

  /* CPU patch field: room surfaces + divider faces + strip emitters (gathered by every probe) */
  const patches: DdgiPatch[] = [];
  const addPatch = (
    p: [number, number, number],
    n: [number, number, number],
    alb: THREE.Color,
    area: number,
    kind: 0 | 1 | 2,
    relY = 0,
    relZ = 0
  ) => {
    patches.push({
      px: p[0], py: p[1], pz: p[2], nx: n[0], ny: n[1], nz: n[2],
      ar: alb.r, ag: alb.g, ab: alb.b, area, lr: 0, lg: 0, lb: 0, kind, relY, relZ,
    });
  };
  const cFloor = new THREE.Color(0x8d8d98);
  const cCeil = new THREE.Color(0xdcdce2);
  const cBack = new THREE.Color(0xdedee4);
  const cLeft = new THREE.Color(0xdcc6a6);
  const cRight = new THREE.Color(0xa6c6dc);
  const cDiv = new THREE.Color(0xf2f2f2);
  const cWhite = new THREE.Color(1, 1, 1);
  for (let i = 0; i < 5; i++)
    for (let k = 0; k < 4; k++) {
      const x = RX0 + (i + 0.5) * 2;
      const z = RZ0 + (k + 0.5) * 2;
      addPatch([x, 0.02, z], [0, 1, 0], cFloor, 4, 0);
    }
  for (let i = 0; i < 4; i++)
    for (let k = 0; k < 3; k++)
      addPatch([RX0 + (i + 0.5) * 2.5, RH - 0.02, RZ0 + (k + 0.5) * (8 / 3)], [0, -1, 0], cCeil, (10 * 8) / 12, 0);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 2; j++) addPatch([RX0 + (i + 0.5) * 2, (j + 0.5) * (RH / 2), RZ0 + 0.02], [0, 0, 1], cBack, 4.5, 0);
  for (let k = 0; k < 3; k++)
    for (let j = 0; j < 2; j++) {
      const z = RZ0 + (k + 0.5) * (8 / 3);
      const y = (j + 0.5) * (RH / 2);
      addPatch([RX0 + 0.02, y, z], [1, 0, 0], cLeft, 6, 0);
      addPatch([RX1 - 0.02, y, z], [-1, 0, 0], cRight, 6, 0);
    }
  for (let k = 0; k < 4; k++)
    for (let j = 0; j < 2; j++) {
      const relZ = -DIV_LEN / 2 + (k + 0.5) * (DIV_LEN / 4);
      const relY = (j + 0.5) * (RH / 2);
      addPatch([DIV_X - DIV_T / 2 - 0.02, relY, relZ], [-1, 0, 0], cDiv, 3.1, 1, relY, relZ);
      addPatch([DIV_X + DIV_T / 2 + 0.02, relY, relZ], [1, 0, 0], cDiv, 3.1, 1, relY, relZ);
    }
  const STRIP_PTS = 6;
  const stripStart = patches.length;
  for (let j = 0; j < STRIP_PTS; j++) addPatch([-3, 0.06, -3 + j * (6 / (STRIP_PTS - 1))], [0, 1, 0], cWhite, 0.55, 2);

  /* probe grid */
  let nx = 4, ny = 3, nz = 4;
  let nProbes = nx * ny * nz;
  const probePos = Array.from({ length: DDGI_MAX_PROBES }, () => new THREE.Vector3());
  const irrNow = new Float32Array(DDGI_MAX_PROBES * 18);
  const irrTgt = new Float32Array(DDGI_MAX_PROBES * 18);
  const momNow = new Float32Array(DDGI_MAX_PROBES * 12);
  const momTgt = new Float32Array(DDGI_MAX_PROBES * 12);
  const rayLen = new Float32Array(DDGI_MAX_PROBES * 6);
  const rayHitsDivider = new Uint8Array(DDGI_MAX_PROBES * 6);

  const AXES: [number, number, number][] = [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
  ];
  // five rays per axis lobe: the axis + four tilted by ~35°
  const lobes: THREE.Vector3[][] = AXES.map((a) => {
    const axis = v3(a[0], a[1], a[2]);
    const t1 = Math.abs(axis.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(axis, t1).normalize();
    const w = new THREE.Vector3().crossVectors(axis, u).normalize();
    const c = Math.cos(0.61);
    const s = Math.sin(0.61);
    const dirs = [axis.clone()];
    for (const [su, sw] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      dirs.push(axis.clone().multiplyScalar(c).addScaledVector(u, s * su).addScaledVector(w, s * sw));
    }
    return dirs;
  });

  const layoutProbes = (dx: number, dy: number, dz: number) => {
    nx = dx;
    ny = dy;
    nz = dz;
    nProbes = nx * ny * nz;
    const step = v3(8 / (nx - 1), 2.7 / (ny - 1), 6 / (nz - 1));
    uniforms.uGridDim.value = v3(nx, ny, nz);
    uniforms.uGridMin.value = v3(-4, 0.9, -3);
    uniforms.uGridStep.value = step;
    for (let z = 0; z < nz; z++)
      for (let y = 0; y < ny; y++)
        for (let x = 0; x < nx; x++)
          probePos[x + nx * (y + ny * z)].set(-4 + x * step.x, 0.9 + y * step.y, -3 + z * step.z);
  };

  const stripColor = new THREE.Color();
  const EMIT = 6;
  const GS = 0.3;
  const updateField = (t: number, dt: number, snap: boolean) => {
    // animated actors
    const zc = 1.25 * Math.sin(t * 0.4);
    divMin.z = zc - DIV_LEN / 2;
    divMax.z = zc + DIV_LEN / 2;
    divider.position.z = zc;
    const xs = -3.0 + 1.0 * Math.sin(t * 0.31);
    const hue = 0.76 + 0.2 * Math.sin(t * 0.23); // blue-violet ↔ magenta-red
    stripColor.setHSL(hue, 1.0, 0.55);
    strip.position.set(xs, 0.03, 0);
    stripMat.color.copy(stripColor).multiplyScalar(1.6);
    lamp.color.copy(stripColor);
    lamp.position.set(xs, 0.55, 0);

    for (const P of patches) {
      if (P.kind === 1) P.pz = zc + P.relZ;
      if (P.kind === 2) {
        P.px = xs;
        P.lr = stripColor.r * EMIT;
        P.lg = stripColor.g * EMIT;
        P.lb = stripColor.b * EMIT;
      }
    }
    // radiance of every lit patch (direct light from the strip, visibility-tested against the divider)
    for (const P of patches) {
      if (P.kind === 2) continue;
      const ox = P.px + P.nx * 0.03, oy = P.py + P.ny * 0.03, oz = P.pz + P.nz * 0.03;
      let e = 0;
      for (let j = 0; j < STRIP_PTS; j++) {
        const S = patches[stripStart + j];
        const dx = S.px - ox, dy = S.py - oy, dz = S.pz - oz;
        const r2 = dx * dx + dy * dy + dz * dz + 1e-4;
        const r = Math.sqrt(r2);
        const c1 = (P.nx * dx + P.ny * dy + P.nz * dz) / r;
        const c2 = -dy / r;
        if (c1 <= 0 || c2 <= 0) continue;
        if (segHitsBox(ox, oy, oz, S.px, S.py, S.pz, divMin, divMax)) continue;
        e += (c1 * c2 * 0.55 * EMIT) / (r2 + 0.6);
      }
      P.lr = P.ar * stripColor.r * e;
      P.lg = P.ag * stripColor.g * e;
      P.lb = P.ab * stripColor.b * e;
    }
    // probes: six-axis irradiance + Chebyshev depth moments
    for (let i = 0; i < nProbes; i++) {
      const p = probePos[i];
      const inside =
        p.x > divMin.x && p.x < divMax.x && p.y > divMin.y && p.y < divMax.y && p.z > divMin.z && p.z < divMax.z;
      for (let a = 0; a < 6; a++) {
        const ax = AXES[a];
        let er = 0, eg = 0, eb = 0;
        if (!inside) {
          for (const P of patches) {
            if (P.lr + P.lg + P.lb <= 1e-5) continue;
            const dx = P.px - p.x, dy = P.py - p.y, dz = P.pz - p.z;
            const r2 = dx * dx + dy * dy + dz * dz + 1e-4;
            const r = Math.sqrt(r2);
            const cA = (ax[0] * dx + ax[1] * dy + ax[2] * dz) / r;
            const cP = -(P.nx * dx + P.ny * dy + P.nz * dz) / r;
            if (cA <= 0 || cP <= 0) continue;
            if (segHitsBox(p.x, p.y, p.z, P.px + P.nx * 0.03, P.py + P.ny * 0.03, P.pz + P.nz * 0.03, divMin, divMax))
              continue;
            const w = (P.area * cA * cP * GS) / (r2 + 0.6);
            er += P.lr * w;
            eg += P.lg * w;
            eb += P.lb * w;
          }
        }
        irrTgt[i * 18 + a * 3] = er;
        irrTgt[i * 18 + a * 3 + 1] = eg;
        irrTgt[i * 18 + a * 3 + 2] = eb;

        let m1 = 0, m2 = 0;
        let centerT = 0;
        let centerDiv = 0;
        for (let k = 0; k < 5; k++) {
          const d = lobes[a][k];
          let tx = Infinity;
          if (d.x > 1e-6) tx = Math.min(tx, (RX1 - p.x) / d.x);
          else if (d.x < -1e-6) tx = Math.min(tx, (RX0 - p.x) / d.x);
          if (d.y > 1e-6) tx = Math.min(tx, (RH - p.y) / d.y);
          else if (d.y < -1e-6) tx = Math.min(tx, (0 - p.y) / d.y);
          if (d.z > 1e-6) tx = Math.min(tx, (RZ1 - p.z) / d.z);
          else if (d.z < -1e-6) tx = Math.min(tx, (RZ0 - p.z) / d.z);
          const td = rayBoxEnter(p.x, p.y, p.z, d.x, d.y, d.z, divMin, divMax);
          const hitDiv = td < tx;
          const tt = Math.min(Math.min(tx, td), 12);
          m1 += tt;
          m2 += tt * tt;
          if (k === 0) {
            centerT = tt;
            centerDiv = hitDiv ? 1 : 0;
          }
        }
        momTgt[i * 12 + a * 2] = m1 / 5;
        momTgt[i * 12 + a * 2 + 1] = m2 / 5;
        rayLen[i * 6 + a] = centerT;
        rayHitsDivider[i * 6 + a] = centerDiv;
      }
    }
    // hysteresis blend + upload
    const k = snap ? 1 : 1 - Math.exp(-dt * 7);
    for (let i = 0; i < nProbes; i++) {
      for (let c = 0; c < 18; c++) irrNow[i * 18 + c] += (irrTgt[i * 18 + c] - irrNow[i * 18 + c]) * k;
      for (let c = 0; c < 12; c++) momNow[i * 12 + c] += (momTgt[i * 12 + c] - momNow[i * 12 + c]) * k;
      for (let a = 0; a < 6; a++) {
        const o = (i * DDGI_COLS + a) * 4;
        probeData[o] = irrNow[i * 18 + a * 3];
        probeData[o + 1] = irrNow[i * 18 + a * 3 + 1];
        probeData[o + 2] = irrNow[i * 18 + a * 3 + 2];
        probeData[o + 3] = 1;
        const o2 = (i * DDGI_COLS + 6 + a) * 4;
        probeData[o2] = momNow[i * 12 + a * 2];
        probeData[o2 + 1] = momNow[i * 12 + a * 2 + 1];
        probeData[o2 + 2] = 0;
        probeData[o2 + 3] = 1;
      }
    }
    probeTex.needsUpdate = true;
  };

  /* X-Ray: probe spheres shaded by live irradiance + visibility rays */
  const probeGeo = kit.track(new THREE.SphereGeometry(0.2, 20, 14));
  probeGeo.setAttribute(
    'aProbe',
    new THREE.InstancedBufferAttribute(Float32Array.from({ length: DDGI_MAX_PROBES }, (_, i) => i), 1)
  );
  const probeMat = kit.track(
    new THREE.ShaderMaterial({
      uniforms: { uProbe: { value: probeTex }, uGain: uniforms.uBounce },
      vertexShader: /* glsl */ `
        attribute float aProbe;
        varying float vP;
        varying vec3 vN;
        void main() {
          vP = aProbe;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uProbe; uniform float uGain;
        varying float vP; varying vec3 vN;
        void main() {
          int pi = int(vP + 0.5);
          vec3 n = normalize(vN);
          vec3 n2 = n * n;
          vec3 c = n2.x * texelFetch(uProbe, ivec2(n.x < 0.0 ? 1 : 0, pi), 0).rgb
                 + n2.y * texelFetch(uProbe, ivec2(n.y < 0.0 ? 3 : 2, pi), 0).rgb
                 + n2.z * texelFetch(uProbe, ivec2(n.z < 0.0 ? 5 : 4, pi), 0).rgb;
          c *= max(uGain, 0.2) * 1.4;
          c = pow(c / (1.0 + c), vec3(0.55));
          gl_FragColor = vec4(c + vec3(0.04), 1.0);
        }
      `,
      toneMapped: false,
    })
  );
  const probeMesh = kit.track(new THREE.InstancedMesh(probeGeo, probeMat, DDGI_MAX_PROBES));
  probeMesh.frustumCulled = false;
  probeMesh.visible = false;
  scene.add(probeMesh);
  const rayPos = new Float32Array(DDGI_MAX_PROBES * 6 * 2 * 3);
  const rayCol = new Float32Array(DDGI_MAX_PROBES * 6 * 2 * 3);
  const rayGeo = kit.track(new THREE.BufferGeometry());
  const rayPosAttr = new THREE.BufferAttribute(rayPos, 3).setUsage(THREE.DynamicDrawUsage);
  const rayColAttr = new THREE.BufferAttribute(rayCol, 3).setUsage(THREE.DynamicDrawUsage);
  rayGeo.setAttribute('position', rayPosAttr);
  rayGeo.setAttribute('color', rayColAttr);
  const rayMat = kit.track(
    new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, toneMapped: false, depthTest: false })
  );
  const rays = new THREE.LineSegments(rayGeo, rayMat);
  rays.frustumCulled = false;
  rays.renderOrder = 5;
  rays.visible = false;
  scene.add(rays);

  const setProbeInstances = () => {
    const m = new THREE.Matrix4();
    for (let i = 0; i < nProbes; i++) {
      m.makeTranslation(probePos[i].x, probePos[i].y, probePos[i].z);
      probeMesh.setMatrixAt(i, m);
    }
    probeMesh.count = nProbes;
    probeMesh.instanceMatrix.needsUpdate = true;
  };

  layoutProbes(4, 3, 4);
  updateField(0, 0.016, true);
  setProbeInstances();

  let densityIdx = 1;
  let k = 1;
  let acc = 0;
  return {
    autoOrbit: false,
    placeCamera: frontCamera(ctx, 0.85),
    update: (t, dt) => {
      const s = ctx.getState();
      const on = s.enabled;
      const bounce = s.params.bounce ?? 1.2;
      const d = Math.round(s.params.density ?? 1) === 0 ? 0 : 1;
      let snap = false;
      if (d !== densityIdx) {
        densityIdx = d;
        if (d === 0) layoutProbes(3, 2, 3);
        else layoutProbes(4, 3, 4);
        snap = true;
        setProbeInstances();
      }
      k = damp(k, on ? 1 : 0, 6, dt);
      uniforms.uK.value = k;
      uniforms.uBounce.value = bounce;
      uniforms.uDim.value = s.xray ? 0.3 : 1;

      // actors always move; only the probe field freezes when OFF
      if (on || snap) {
        acc += dt;
        updateField(t, dt, snap);
      } else {
        const zc = 1.25 * Math.sin(t * 0.4);
        divMin.z = zc - DIV_LEN / 2;
        divMax.z = zc + DIV_LEN / 2;
        divider.position.z = zc;
        const xs = -3.0 + 1.0 * Math.sin(t * 0.31);
        stripColor.setHSL(0.76 + 0.2 * Math.sin(t * 0.23), 1.0, 0.55);
        strip.position.set(xs, 0.03, 0);
        stripMat.color.copy(stripColor).multiplyScalar(1.6);
        lamp.color.copy(stripColor);
        lamp.position.set(xs, 0.55, 0);
      }

      probeMesh.visible = s.xray;
      rays.visible = s.xray;
      if (s.xray) {
        let n = 0;
        for (let i = 0; i < nProbes; i++) {
          const p = probePos[i];
          for (let a = 0; a < 6; a++) {
            const L = Math.min(rayLen[i * 6 + a], 2.4);
            const hit = rayHitsDivider[i * 6 + a] === 1;
            const o = n * 6;
            rayPos[o] = p.x;
            rayPos[o + 1] = p.y;
            rayPos[o + 2] = p.z;
            rayPos[o + 3] = p.x + AXES[a][0] * L;
            rayPos[o + 4] = p.y + AXES[a][1] * L;
            rayPos[o + 5] = p.z + AXES[a][2] * L;
            const cr = hit ? 1.0 : 0.15;
            const cg = hit ? 0.2 : 0.85;
            const cb = hit ? 0.2 : 0.75;
            rayCol[o] = cr;
            rayCol[o + 1] = cg;
            rayCol[o + 2] = cb;
            rayCol[o + 3] = cr * 0.4;
            rayCol[o + 4] = cg * 0.4;
            rayCol[o + 5] = cb * 0.4;
            n += 1;
          }
        }
        rayGeo.setDrawRange(0, n * 2);
        rayPosAttr.needsUpdate = true;
        rayColAttr.needsUpdate = true;
      }
      return `Active Probes ${nProbes} (${nx}×${ny}×${nz}) · Dynamic Update ${on ? 'LIVE' : 'FROZEN'} · Leak Guard ${on ? 'CHEBYSHEV' : 'NONE'}`;
    },
    dispose: () => {
      lamp.shadow.dispose();
      kit.disposeAll();
    },
  };
}

/* ═══════════════════════ 3. SURFELS (surface-cached diffuse GI) ═══════════════════════ */

const SF_MAX = 1400;
const SF_HASH = 8192;

interface SfSurface {
  mesh: THREE.Mesh;
  attr: THREE.BufferAttribute;
  gi: Float32Array;
  wp: Float32Array;
  wn: Float32Array;
  n: number;
}

function setupSurfels(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, renderer } = ctx;
  const kit = createKit();
  ownLighting(ctx, 0x0b0d12);
  renderer.toneMappingExposure = 1.05;

  const HALF = 6;
  const WALL_H = 5;
  const uniforms: Record<string, THREE.IUniform> = {
    uMode: { value: 1 },
    uGain: { value: 1.2 },
    uFlat: { value: 0.2 },
    uBase: { value: 0.05 },
    uDim: { value: 1 },
  };
  const patch: PatchOpts = {
    key: 'w17-surfels',
    uniforms,
    vertDecl: 'attribute vec3 aGi; varying vec3 vGi;',
    vertMain: 'vGi = aGi;',
    fragDecl: 'varying vec3 vGi; uniform float uMode; uniform float uGain; uniform float uFlat; uniform float uBase; uniform float uDim;',
    fragIndirect: /* glsl */ `
      {
        vec3 giT = mix(vec3(uFlat), vGi * uGain + vec3(uBase), uMode);
        reflectedLight.indirectDiffuse += giT * diffuseColor.rgb;
      }
    `,
    fragFinal: 'gl_FragColor.rgb *= uDim;',
  };
  const mkMat = (color: number) => {
    const m = kit.track(new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 }));
    patchStd(m, patch);
    return m;
  };
  const floorMat = mkMat(0xcbc6bb);
  const terraMat = mkMat(0xc4572f);
  const cyanMat = mkMat(0x1fb8cc);
  const sandMat = mkMat(0xd9c9a0);
  const colMat = mkMat(0xe8e2d6);
  const plinthMat = mkMat(0xd6d0c4);

  const meshes: THREE.Mesh[] = [];
  const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0) => {
    kit.track(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    meshes.push(m);
    return m;
  };
  const floor = addMesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2, 40, 40), floorMat, 0, 0, 0);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  const wallSeg = () => new THREE.PlaneGeometry(HALF * 2, WALL_H, 40, 17);
  addMesh(wallSeg(), terraMat, 0, WALL_H / 2, -HALF).castShadow = false;
  addMesh(wallSeg(), cyanMat, -HALF, WALL_H / 2, 0, Math.PI / 2).castShadow = false;
  addMesh(wallSeg(), sandMat, HALF, WALL_H / 2, 0, -Math.PI / 2).castShadow = false;
  for (const x of [-2.6, 2.6])
    for (const z of [-3.6, -0.4, 2.8])
      addMesh(new THREE.CylinderGeometry(0.36, 0.4, 4.2, 20, 12), colMat, x, 2.1, z);
  addMesh(new THREE.BoxGeometry(2.2, 0.55, 2.2, 8, 2, 8), plinthMat, 0, 0.275, -0.4);

  /* GI vertex attributes + surfel allocation */
  const surfaces: SfSurface[] = [];
  const worlds = meshes.map((m) => meshWorld(m));
  meshes.forEach((m, i) => {
    const w = worlds[i];
    const n = w.wp.length;
    const wp = new Float32Array(n * 3);
    const wn = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      wp[v * 3] = w.wp[v].x;
      wp[v * 3 + 1] = w.wp[v].y;
      wp[v * 3 + 2] = w.wp[v].z;
      wn[v * 3] = w.wn[v].x;
      wn[v * 3 + 1] = w.wn[v].y;
      wn[v * 3 + 2] = w.wn[v].z;
    }
    const gi = new Float32Array(n * 3);
    const attr = new THREE.BufferAttribute(gi, 3).setUsage(THREE.DynamicDrawUsage);
    m.geometry.setAttribute('aGi', attr);
    surfaces.push({ mesh: m, attr, gi, wp, wn, n });
  });
  const areas = worlds.map(worldArea);
  const totalArea = areas.reduce((a, b) => a + b, 0);
  const perMesh = worlds.map((w, i) => sampleWorld(w, Math.ceil((SF_MAX * areas[i]) / totalArea) + 2, i));
  const albedoOf = meshes.map((m) => (m.material as THREE.MeshStandardMaterial).color);

  const sPos = new Float32Array(SF_MAX * 3);
  const sNor = new Float32Array(SF_MAX * 3);
  const sAlb = new Float32Array(SF_MAX * 3);
  const sIrr = new Float32Array(SF_MAX * 3);
  {
    const used = new Array(meshes.length).fill(0);
    for (let n = 0; n < SF_MAX; n++) {
      let best = 0;
      let bestDef = -Infinity;
      for (let i = 0; i < meshes.length; i++) {
        if (used[i] >= perMesh[i].length) continue;
        const def = (areas[i] / totalArea) * (n + 1) - used[i];
        if (def > bestDef) {
          bestDef = def;
          best = i;
        }
      }
      const pt = perMesh[best][used[best]++];
      sPos.set([pt.p.x, pt.p.y, pt.p.z], n * 3);
      sNor.set([pt.n.x, pt.n.y, pt.n.z], n * 3);
      sAlb.set([albedoOf[best].r, albedoOf[best].g, albedoOf[best].b], n * 3);
    }
  }

  /* sun + bounce emitters (CPU irradiance for each surfel) */
  const sun = new THREE.DirectionalLight(0xffe9c8, 3.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  const sc = sun.shadow.camera;
  sc.left = -10;
  sc.right = 10;
  sc.top = 10;
  sc.bottom = -10;
  sc.near = 1;
  sc.far = 55;
  scene.add(sun, sun.target);
  const ambient = new THREE.AmbientLight(0x8d97b3, 0.2);
  scene.add(ambient);

  const albTerra = new THREE.Color(0xc4572f);
  const albCyan = new THREE.Color(0x1fb8cc);
  const albSand = new THREE.Color(0xd9c9a0);
  const albFloor = new THREE.Color(0xcbc6bb);
  const srcPos: THREE.Vector3[] = [];
  const srcNor: THREE.Vector3[] = [];
  const srcCol: THREE.Vector3[] = [];
  const addSrc = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    srcPos.push(v3(x, y, z));
    srcNor.push(v3(nx, ny, nz));
    srcCol.push(v3(0, 0, 0));
  };
  for (const [x, y] of [[-4, 1.4], [-1.3, 3.0], [1.3, 1.4], [4, 3.0]]) addSrc(x, y, -HALF + 0.05, 0, 0, 1); // terracotta 0..3
  for (const [z, y] of [[-4, 1.4], [-1.3, 3.0], [1.3, 1.4], [4, 3.0]]) addSrc(-HALF + 0.05, y, z, 1, 0, 0); // cyan 4..7
  for (const [z, y] of [[-3, 1.8], [0, 3.2], [3, 1.8]]) addSrc(HALF - 0.05, y, z, -1, 0, 0); // sand 8..10
  for (const [x, z] of [[-2, 3], [2, 3], [0, -3]]) addSrc(x, 0.05, z, 0, 1, 0); // floor 11..13
  const K_SRC = 7;
  const sunL = new THREE.Vector3();
  const updateSources = (t: number) => {
    const a = t * 0.18;
    sunL.set(Math.sin(a) * 0.85, 1.0, 0.45 + 0.2 * Math.cos(a * 1.3)).normalize();
    sun.position.copy(sunL).multiplyScalar(24);
    sun.target.position.set(0, 0, 0);
    const lt = 0.25 + 1.2 * Math.max(sunL.z, 0);
    const lc = 0.25 + 1.2 * Math.max(sunL.x, 0);
    const ls = 0.25 + 1.2 * Math.max(-sunL.x, 0);
    const lf = 0.3 + sunL.y;
    for (let i = 0; i < 4; i++) srcCol[i].set(albTerra.r, albTerra.g, albTerra.b).multiplyScalar(lt * K_SRC);
    for (let i = 4; i < 8; i++) srcCol[i].set(albCyan.r, albCyan.g, albCyan.b).multiplyScalar(lc * K_SRC);
    for (let i = 8; i < 11; i++) srcCol[i].set(albSand.r, albSand.g, albSand.b).multiplyScalar(ls * K_SRC);
    for (let i = 11; i < 14; i++) srcCol[i].set(albFloor.r, albFloor.g, albFloor.b).multiplyScalar(lf * K_SRC);
  };
  updateSources(0);

  /* surfel discs (X-Ray) */
  const discGeo = kit.track(new THREE.CircleGeometry(1, 24));
  const discMat = kit.track(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }));
  const discs = kit.track(new THREE.InstancedMesh(discGeo, discMat, SF_MAX));
  discs.frustumCulled = false;
  discs.visible = false;
  discs.count = 0;
  discs.setColorAt(0, new THREE.Color(0, 0, 0));
  scene.add(discs);

  /* spatial hash over active surfels */
  const head = new Int32Array(SF_HASH);
  const next = new Int32Array(SF_MAX);
  const hashCell = (ix: number, iy: number, iz: number) =>
    (Math.imul(ix, 73856093) ^ Math.imul(iy, 19349663) ^ Math.imul(iz, 83492791)) & (SF_HASH - 1);
  let active = 0;
  let gatherR = 0.6;
  let builtRadius = -1;
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const tmpE = new THREE.Vector3();
  const tmpC = new THREE.Color();
  const Z_AXIS = v3(0, 0, 1);

  const rebuild = (radius: number) => {
    const disc = Math.PI * radius * radius;
    active = Math.min(SF_MAX, Math.max(60, Math.round((0.8 * totalArea) / disc)));
    gatherR = 1.5 * radius + 0.15;
    head.fill(-1);
    for (let j = 0; j < active; j++) {
      const h = hashCell(
        Math.floor(sPos[j * 3] / gatherR),
        Math.floor(sPos[j * 3 + 1] / gatherR),
        Math.floor(sPos[j * 3 + 2] / gatherR)
      );
      next[j] = head[h];
      head[h] = j;
    }
    for (let j = 0; j < active; j++) {
      tmpP.set(sPos[j * 3], sPos[j * 3 + 1], sPos[j * 3 + 2]);
      tmpN.set(sNor[j * 3], sNor[j * 3 + 1], sNor[j * 3 + 2]);
      tmpQ.setFromUnitVectors(Z_AXIS, tmpN);
      tmpP.addScaledVector(tmpN, 0.025);
      tmpS.setScalar(radius * 0.96);
      tmpM.compose(tmpP, tmpQ, tmpS);
      discs.setMatrixAt(j, tmpM);
    }
    discs.count = active;
    discs.instanceMatrix.needsUpdate = true;
    builtRadius = radius;
  };

  const updateSurfels = (dt: number, snap: boolean) => {
    const k = snap ? 1 : 1 - Math.exp(-dt * 6);
    for (let j = 0; j < active; j++) {
      tmpN.set(sNor[j * 3], sNor[j * 3 + 1], sNor[j * 3 + 2]);
      srcIrradiance(sPos[j * 3], sPos[j * 3 + 1], sPos[j * 3 + 2], tmpN, srcPos, srcNor, srcCol, tmpE);
      sIrr[j * 3] += (tmpE.x * 0.4 - sIrr[j * 3]) * k;
      sIrr[j * 3 + 1] += (tmpE.y * 0.4 - sIrr[j * 3 + 1]) * k;
      sIrr[j * 3 + 2] += (tmpE.z * 0.4 - sIrr[j * 3 + 2]) * k;
    }
  };

  const gather = () => {
    const R = gatherR;
    const R2 = R * R;
    for (const s of surfaces) {
      for (let v = 0; v < s.n; v++) {
        const px = s.wp[v * 3], py = s.wp[v * 3 + 1], pz = s.wp[v * 3 + 2];
        const nx = s.wn[v * 3], ny = s.wn[v * 3 + 1], nz = s.wn[v * 3 + 2];
        const ix = Math.floor(px / R), iy = Math.floor(py / R), iz = Math.floor(pz / R);
        let ar = 0, ag = 0, ab = 0, ws = 0;
        for (let dz = -1; dz <= 1; dz++)
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              for (let j = head[hashCell(ix + dx, iy + dy, iz + dz)]; j >= 0; j = next[j]) {
                const ex = sPos[j * 3] - px, ey = sPos[j * 3 + 1] - py, ez = sPos[j * 3 + 2] - pz;
                const d2 = ex * ex + ey * ey + ez * ez;
                if (d2 >= R2) continue;
                const nd = nx * sNor[j * 3] + ny * sNor[j * 3 + 1] + nz * sNor[j * 3 + 2];
                if (nd < 0.55) continue;
                const q = 1 - d2 / R2;
                const w = q * q * nd;
                ar += sIrr[j * 3] * w;
                ag += sIrr[j * 3 + 1] * w;
                ab += sIrr[j * 3 + 2] * w;
                ws += w;
              }
            }
        const inv = 1 / Math.max(ws, 1);
        s.gi[v * 3] = ar * inv;
        s.gi[v * 3 + 1] = ag * inv;
        s.gi[v * 3 + 2] = ab * inv;
      }
      s.attr.needsUpdate = true;
    }
  };

  rebuild(0.35);
  updateSurfels(0.016, true);
  gather();

  let frame = 0;
  let kMode = 1;
  return {
    autoOrbit: false,
    placeCamera: frontCamera(ctx, 0.9),
    update: (t, dt) => {
      const s = ctx.getState();
      const on = s.enabled;
      const radius = clamp(s.params.radius ?? 0.35, 0.15, 0.8);
      const gain = s.params.gain ?? 1.2;
      let snap = false;
      if (Math.abs(radius - builtRadius) > 1e-4) {
        rebuild(radius);
        snap = true;
      }
      updateSources(t);
      kMode = damp(kMode, on ? 1 : 0, 6, dt);
      uniforms.uMode.value = kMode;
      uniforms.uGain.value = gain;
      uniforms.uDim.value = s.xray ? 0.18 : 1;
      ambient.intensity = s.xray ? 0.05 : 0.2;
      frame += 1;
      if (on || snap) {
        updateSurfels(dt, snap);
        if (snap || frame % 2 === 0) gather();
      }
      discs.visible = s.xray;
      if (s.xray && frame % 2 === 0 && discs.instanceColor) {
        for (let j = 0; j < active; j++) {
          const r = sAlb[j * 3] * 0.55 + sIrr[j * 3] * 1.0;
          const g = sAlb[j * 3 + 1] * 0.55 + sIrr[j * 3 + 1] * 1.0;
          const b = sAlb[j * 3 + 2] * 0.55 + sIrr[j * 3 + 2] * 1.0;
          tmpC.setRGB(clamp(r * gain * 0.8 + 0.08, 0, 1), clamp(g * gain * 0.8 + 0.08, 0, 1), clamp(b * gain * 0.8 + 0.08, 0, 1));
          discs.setColorAt(j, tmpC);
        }
        discs.instanceColor.needsUpdate = true;
      }
      const coverage = Math.min(100, (active * Math.PI * radius * radius * 100) / totalArea);
      return `Active Surfels ${on ? active : 0} · Surfel Radius ${radius.toFixed(2)} m · Coverage ${on ? coverage.toFixed(0) : '0'}%`;
    },
    dispose: () => {
      sun.shadow.dispose();
      kit.disposeAll();
    },
  };
}

/* ═══════════════════════ 4. VOXEL GI (voxel cone tracing) ═══════════════════════ */

const VX_DOM = 8;
const VX_SCALE = 4;
const VX_MAX_CUBES = 100000;
const VX_LEVELS = 4;

interface VoxBlock {
  c: THREE.Vector3;
  h: THREE.Vector3;
  col: THREE.Color;
}

const VX_MAGENTA = new THREE.Color(0xff2bd6);
const VX_CYAN = new THREE.Color(0x22e8ff);
const VX_BLOCKS: VoxBlock[] = [
  { c: v3(-3.0, 0.8, -1.2), h: v3(0.6, 0.8, 0.7), col: VX_MAGENTA },
  { c: v3(3.0, 0.7, -1.4), h: v3(0.6, 0.7, 0.7), col: VX_CYAN },
  { c: v3(1.0, 0.35, 1.8), h: v3(0.45, 0.35, 0.45), col: VX_MAGENTA },
  { c: v3(-1.0, 0.35, 1.9), h: v3(0.45, 0.35, 0.45), col: VX_CYAN },
  { c: v3(-1.1, 1.4, -3.5), h: v3(0.8, 1.4, 0.18), col: VX_MAGENTA },
  { c: v3(1.1, 1.4, -3.5), h: v3(0.8, 1.4, 0.18), col: VX_CYAN },
];
const VX_ARCH_Z = [-3.0, -1.2, 0.6];
const VX_ARCH_R = 1.9;
const VX_ARCH_T = 0.4;
const VX_ARCH_YC = 2.0;
const VX_ARCH_HD = 0.3;
const VX_EMIT = 3.0;
const VX_WHITE = 0.55;

function voxSolid(x: number, y: number, z: number, out: [number, number, number]): boolean {
  for (const b of VX_BLOCKS) {
    if (Math.abs(x - b.c.x) <= b.h.x && Math.abs(y - b.c.y) <= b.h.y && Math.abs(z - b.c.z) <= b.h.z) {
      out[0] = b.col.r * VX_EMIT;
      out[1] = b.col.g * VX_EMIT;
      out[2] = b.col.b * VX_EMIT;
      return true;
    }
  }
  for (const z0 of VX_ARCH_Z) {
    if (Math.abs(z - z0) > VX_ARCH_HD) continue;
    const ax = Math.abs(x);
    let solid = false;
    if (y <= VX_ARCH_YC) solid = ax >= VX_ARCH_R - VX_ARCH_T && ax <= VX_ARCH_R;
    else {
      const r = Math.hypot(x, y - VX_ARCH_YC);
      solid = r >= VX_ARCH_R - VX_ARCH_T && r <= VX_ARCH_R;
    }
    if (solid) {
      out[0] = out[1] = out[2] = VX_WHITE;
      return true;
    }
  }
  return false;
}

function voxelize(N: number): Uint8Array[] {
  const vs = VX_DOM / N;
  const ss = N <= 32 ? 2 : 1;
  const inv = 1 / (ss * ss * ss);
  const l0 = new Uint8Array(N * N * N * 4);
  const rgb: [number, number, number] = [0, 0, 0];
  for (let z = 0; z < N; z++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let ar = 0, ag = 0, ab = 0, cnt = 0;
        for (let k = 0; k < ss; k++)
          for (let j = 0; j < ss; j++)
            for (let i = 0; i < ss; i++) {
              const px = -4 + (x + (i + 0.5) / ss) * vs;
              const py = (y + (j + 0.5) / ss) * vs;
              const pz = -4 + (z + (k + 0.5) / ss) * vs;
              if (voxSolid(px, py, pz, rgb)) {
                cnt++;
                ar += rgb[0];
                ag += rgb[1];
                ab += rgb[2];
              }
            }
        if (cnt === 0) continue;
        const o = (x + N * (y + N * z)) * 4;
        l0[o] = Math.min(255, Math.round(((ar * inv) / VX_SCALE) * 255));
        l0[o + 1] = Math.min(255, Math.round(((ag * inv) / VX_SCALE) * 255));
        l0[o + 2] = Math.min(255, Math.round(((ab * inv) / VX_SCALE) * 255));
        l0[o + 3] = Math.round(cnt * inv * 255);
      }
  const levels = [l0];
  let n = N;
  for (let l = 1; l < VX_LEVELS; l++) {
    const src = levels[l - 1];
    const m = Math.max(1, n >> 1);
    const dst = new Uint8Array(m * m * m * 4);
    for (let z = 0; z < m; z++)
      for (let y = 0; y < m; y++)
        for (let x = 0; x < m; x++) {
          const sum = [0, 0, 0, 0];
          for (let k = 0; k < 8; k++) {
            const sx = Math.min(n - 1, x * 2 + (k & 1));
            const sy = Math.min(n - 1, y * 2 + ((k >> 1) & 1));
            const sz = Math.min(n - 1, z * 2 + ((k >> 2) & 1));
            const so = (sx + n * (sy + n * sz)) * 4;
            sum[0] += src[so];
            sum[1] += src[so + 1];
            sum[2] += src[so + 2];
            sum[3] += src[so + 3];
          }
          const o = (x + m * (y + m * z)) * 4;
          dst[o] = Math.round(sum[0] / 8);
          dst[o + 1] = Math.round(sum[1] / 8);
          dst[o + 2] = Math.round(sum[2] / 8);
          dst[o + 3] = Math.round(sum[3] / 8);
        }
    levels.push(dst);
    n = m;
  }
  return levels;
}

function setupVoxelGI(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, renderer } = ctx;
  const kit = createKit();
  ownLighting(ctx, 0x0a0a12);
  renderer.toneMappingExposure = 1.0;

  let textures: THREE.Data3DTexture[] = [];
  const mkTex = (d: Uint8Array, n: number) => {
    const t = new THREE.Data3DTexture(d, n, n, n);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  };

  const shared: Record<string, THREE.IUniform> = {
    uVox0: { value: null },
    uVox1: { value: null },
    uVox2: { value: null },
    uVox3: { value: null },
    uVoxMin: { value: v3(-4, 0, -4) },
    uDomain: { value: VX_DOM },
    uVoxSize: { value: VX_DOM / 32 },
    uK: { value: 1 },
    uTanHalf: { value: Math.tan(THREE.MathUtils.degToRad(20)) },
    uGiGain: { value: 1.0 },
    uDim: { value: 1 },
  };
  const FRAG_DECL = /* glsl */ `
    uniform sampler3D uVox0; uniform sampler3D uVox1; uniform sampler3D uVox2; uniform sampler3D uVox3;
    uniform vec3 uVoxMin; uniform float uDomain; uniform float uVoxSize;
    uniform float uK; uniform float uTanHalf; uniform float uGiGain; uniform float uDim;
    uniform float uSpecAmt; uniform float uRough;
    ${HASH_GLSL}
    vec4 sampleVox(vec3 p, float lod) {
      vec3 uvw = (p - uVoxMin) / uDomain;
      if (any(lessThan(uvw, vec3(0.0))) || any(greaterThan(uvw, vec3(1.0)))) return vec4(0.0);
      lod = clamp(lod, 0.0, 2.999);
      float l0 = floor(lod);
      float f = lod - l0;
      vec4 a = l0 < 0.5 ? textureLod(uVox0, uvw, 0.0) : (l0 < 1.5 ? textureLod(uVox1, uvw, 0.0) : textureLod(uVox2, uvw, 0.0));
      vec4 b = l0 < 0.5 ? textureLod(uVox1, uvw, 0.0) : (l0 < 1.5 ? textureLod(uVox2, uvw, 0.0) : textureLod(uVox3, uvw, 0.0));
      return mix(a, b, f);
    }
    vec4 traceCone(vec3 o, vec3 d, float tanHalf, int steps, float maxD) {
      vec4 acc = vec4(0.0);
      float dist = uVoxSize * 1.5;
      for (int i = 0; i < 48; i++) {
        if (i >= steps) break;
        float diam = max(uVoxSize, 2.0 * tanHalf * dist);
        float lod = log2(diam / uVoxSize);
        vec4 s = sampleVox(o + d * dist, lod);
        acc += (1.0 - acc.a) * s;
        dist += max(diam * 0.5, uVoxSize * 0.5);
        if (acc.a > 0.98 || dist > maxD) break;
      }
      return acc;
    }
  `;
  const FRAG_INDIRECT = /* glsl */ `
    if (uK > 0.001) {
      vec3 gn = normalize(vGiNormal);
      vec3 V = normalize(cameraPosition - vGiWorld);
      vec3 o = vGiWorld + gn * uVoxSize;
      vec3 tt = normalize(abs(gn.y) < 0.99 ? cross(gn, vec3(0.0, 1.0, 0.0)) : cross(gn, vec3(1.0, 0.0, 0.0)));
      vec3 bb = cross(gn, tt);
      float rot = hash12(gl_FragCoord.xy) * 6.2831853;
      vec3 acc = traceCone(o, gn, uTanHalf, 18, 12.0).rgb * 0.28;
      for (int i = 0; i < 4; i++) {
        float a = rot + float(i) * 1.5707963;
        vec3 dir = normalize(gn * 0.5 + (tt * cos(a) + bb * sin(a)) * 0.866);
        acc += traceCone(o, dir, uTanHalf, 18, 12.0).rgb * 0.18;
      }
      reflectedLight.indirectDiffuse += acc * ${VX_SCALE.toFixed(1)} * uGiGain * uK * diffuseColor.rgb;
      if (uSpecAmt > 0.001) {
        vec3 R = reflect(-V, gn);
        float fres = 0.15 + 0.85 * pow(1.0 - max(dot(gn, V), 0.0), 5.0);
        vec3 sp = traceCone(o, R, tan(0.09 + uRough * 0.35), 44, 14.0).rgb;
        reflectedLight.indirectSpecular += sp * ${VX_SCALE.toFixed(1)} * fres * uSpecAmt * uK;
      }
    }
  `;
  const mkMat = (color: number, rough: number, specAmt: number) => {
    const m = kit.track(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));
    patchStd(m, {
      key: 'w17-voxel-gi',
      uniforms: { ...shared, uSpecAmt: { value: specAmt }, uRough: { value: rough } },
      fragDecl: FRAG_DECL,
      fragIndirect: FRAG_INDIRECT,
      fragFinal: 'gl_FragColor.rgb *= uDim;',
    });
    return m;
  };
  const floorMat = mkMat(0xe2e2ea, 0.26, 1.0);
  const wallMat = mkMat(0xe6e6ee, 0.9, 0.0);
  const archMat = mkMat(0xf4f4f6, 0.7, 0.2);
  const blockMats = [VX_MAGENTA, VX_CYAN].map((c) => {
    const m = kit.track(
      new THREE.MeshStandardMaterial({ color: 0x14141a, emissive: c, emissiveIntensity: 2.0, roughness: 0.5, metalness: 0 })
    );
    return m;
  });

  const HALF = 4;
  const WALL_H = 5;
  const floorG = kit.track(new THREE.PlaneGeometry(HALF * 2, HALF * 2));
  const floor = new THREE.Mesh(floorG, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const wallG = kit.track(new THREE.PlaneGeometry(HALF * 2, WALL_H));
  const back = new THREE.Mesh(wallG, wallMat);
  back.position.set(0, WALL_H / 2, -HALF);
  const left = new THREE.Mesh(wallG, wallMat);
  left.rotation.y = Math.PI / 2;
  left.position.set(-HALF, WALL_H / 2, 0);
  const right = new THREE.Mesh(wallG, wallMat);
  right.rotation.y = -Math.PI / 2;
  right.position.set(HALF, WALL_H / 2, 0);
  for (const m of [floor, back, left, right]) {
    m.receiveShadow = true;
    scene.add(m);
  }

  // Arches: extruded half-annulus + two pillar boxes
  const shape = new THREE.Shape();
  shape.moveTo(VX_ARCH_R, 0);
  shape.absarc(0, 0, VX_ARCH_R, 0, Math.PI, false);
  shape.lineTo(-(VX_ARCH_R - VX_ARCH_T), 0);
  shape.absarc(0, 0, VX_ARCH_R - VX_ARCH_T, Math.PI, 0, true);
  shape.closePath();
  const archG = kit.track(
    new THREE.ExtrudeGeometry(shape, { depth: VX_ARCH_HD * 2, bevelEnabled: false, curveSegments: 40 })
  );
  archG.translate(0, VX_ARCH_YC, -VX_ARCH_HD);
  const pillarG = kit.track(new THREE.BoxGeometry(VX_ARCH_T, VX_ARCH_YC, VX_ARCH_HD * 2));
  for (const z0 of VX_ARCH_Z) {
    const arch = new THREE.Mesh(archG, archMat);
    arch.position.z = z0;
    arch.castShadow = true;
    arch.receiveShadow = true;
    scene.add(arch);
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(pillarG, archMat);
      p.position.set(sx * (VX_ARCH_R - VX_ARCH_T / 2), VX_ARCH_YC / 2, z0);
      p.castShadow = true;
      p.receiveShadow = true;
      scene.add(p);
    }
  }
  // Emissive blocks
  for (const b of VX_BLOCKS) {
    const g = kit.track(new THREE.BoxGeometry(b.h.x * 2, b.h.y * 2, b.h.z * 2));
    const m = new THREE.Mesh(g, b.col === VX_MAGENTA ? blockMats[0] : blockMats[1]);
    m.position.copy(b.c);
    m.castShadow = true;
    scene.add(m);
  }

  const key = new THREE.DirectionalLight(0xfff1e0, 2.2);
  key.position.set(3.5, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  const sc = key.shadow.camera;
  sc.left = -8;
  sc.right = 8;
  sc.top = 8;
  sc.bottom = -8;
  sc.near = 1;
  sc.far = 30;
  scene.add(key);
  const ambient = new THREE.AmbientLight(0xaab0d0, 0.22);
  scene.add(ambient);

  /* X-Ray voxel radiance cubes */
  const cubeGeo = kit.track(new THREE.BoxGeometry(1, 1, 1));
  const cubeMat = kit.track(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const cubes = kit.track(new THREE.InstancedMesh(cubeGeo, cubeMat, VX_MAX_CUBES));
  cubes.frustumCulled = false;
  cubes.visible = false;
  cubes.count = 0;
  cubes.setColorAt(0, new THREE.Color(0, 0, 0));
  scene.add(cubes);

  let builtRes = -1;
  const tm = new THREE.Matrix4();
  const tq = new THREE.Quaternion();
  const ts = new THREE.Vector3();
  const tp = new THREE.Vector3();
  const tc = new THREE.Color();
  const build = (N: number) => {
    for (const t of textures) t.dispose();
    const levels = voxelize(N);
    textures = levels.map((d, i) => mkTex(d, Math.max(1, N >> i)));
    shared.uVox0.value = textures[0];
    shared.uVox1.value = textures[1];
    shared.uVox2.value = textures[2];
    shared.uVox3.value = textures[3];
    shared.uVoxSize.value = VX_DOM / N;

    // shell voxels → translucent cubes
    const l0 = levels[0];
    const vs = VX_DOM / N;
    ts.setScalar(vs * 0.94);
    let count = 0;
    const solid = (x: number, y: number, z: number) =>
      x >= 0 && y >= 0 && z >= 0 && x < N && y < N && z < N && l0[(x + N * (y + N * z)) * 4 + 3] > 0;
    for (let z = 0; z < N && count < VX_MAX_CUBES; z++)
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const o = (x + N * (y + N * z)) * 4;
          if (l0[o + 3] === 0) continue;
          if (
            solid(x + 1, y, z) && solid(x - 1, y, z) && solid(x, y + 1, z) &&
            solid(x, y - 1, z) && solid(x, y, z + 1) && solid(x, y, z - 1)
          )
            continue;
          if (count >= VX_MAX_CUBES) break;
          tp.set(-4 + (x + 0.5) * vs, (y + 0.5) * vs, -4 + (z + 0.5) * vs);
          tm.compose(tp, tq.identity(), ts);
          cubes.setMatrixAt(count, tm);
          const a = l0[o + 3] / 255;
          const rr = ((l0[o] / 255) * VX_SCALE) / a;
          const gg = ((l0[o + 1] / 255) * VX_SCALE) / a;
          const bb = ((l0[o + 2] / 255) * VX_SCALE) / a;
          tc.setRGB(clamp(rr / (1 + rr) * 1.7, 0, 1), clamp(gg / (1 + gg) * 1.7, 0, 1), clamp(bb / (1 + bb) * 1.7, 0, 1));
          cubes.setColorAt(count, tc);
          count++;
        }
    cubes.count = count;
    cubes.instanceMatrix.needsUpdate = true;
    if (cubes.instanceColor) cubes.instanceColor.needsUpdate = true;
    builtRes = N;
  };
  build(32);

  const RES = [16, 32, 64];
  let k = 1;
  return {
    autoOrbit: false,
    placeCamera: frontCamera(ctx, 0.75),
    update: (_t, dt) => {
      const s = ctx.getState();
      const on = s.enabled;
      const ap = clamp(s.params.aperture ?? 40, 15, 65);
      const N = RES[clamp(Math.round(s.params.res ?? 1), 0, 2)];
      if (N !== builtRes) build(N);
      k = damp(k, on ? 1 : 0, 7, dt);
      shared.uK.value = k;
      shared.uTanHalf.value = Math.tan(THREE.MathUtils.degToRad(ap * 0.5));
      shared.uDim.value = s.xray ? 0.4 : 1;
      ambient.intensity = s.xray ? 0.08 : 0.22;
      cubes.visible = s.xray;
      return `Voxel Grid ${N}³ · Cone Aperture ${ap.toFixed(0)}° · Trace ${on ? 'VXGI CONES' : 'OFF'}`;
    },
    dispose: () => {
      for (const t of textures) t.dispose();
      textures = [];
      key.shadow.dispose();
      kit.disposeAll();
    },
  };
}

/* ═══════════════════════ 5. SCREEN-SPACE GI (SSGI) ═══════════════════════ */

const FSQ_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;
const TONE_OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

function makeRT(w: number, h: number, o: { samples?: number; depthTex?: boolean; depth?: boolean } = {}) {
  const W = Math.max(1, Math.floor(w));
  const H = Math.max(1, Math.floor(h));
  return new THREE.WebGLRenderTarget(W, H, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: !!(o.depth || o.depthTex),
    samples: o.samples ?? 0,
    ...(o.depthTex ? { depthTexture: new THREE.DepthTexture(W, H) } : {}),
  });
}
function disposeRT(rt: THREE.WebGLRenderTarget | null | undefined) {
  if (!rt) return;
  rt.depthTexture?.dispose();
  rt.dispose();
}
function postMat(uniforms: Record<string, THREE.IUniform>, frag: string, toneMapped = false) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: FSQ_VERT,
    fragmentShader: frag,
    depthTest: false,
    depthWrite: false,
    toneMapped,
  });
}

function setupSSGI(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, camera, renderer } = ctx;
  const kit = createKit();
  ownLighting(ctx, 0x030305);
  renderer.toneMappingExposure = 1.1;

  /* corridor */
  const obsidian = kit.track(new THREE.MeshStandardMaterial({ color: 0x0d0d14, roughness: 0.25, metalness: 0.2 }));
  const whiteMat = kit.track(new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.95, metalness: 0 }));
  const emerald = kit.track(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.16, 2.6, 0.9) }));
  const orange = kit.track(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.6, 0.9, 0.08) }));

  const tracked: { mesh: THREE.Mesh; orig: THREE.Material; alb: THREE.MeshBasicMaterial }[] = [];
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, albedo: THREE.Color | null) => {
    kit.track(geo);
    const mesh = new THREE.Mesh(geo, mat);
    scene.add(mesh);
    const alb = kit.track(new THREE.MeshBasicMaterial({ color: albedo ?? new THREE.Color(0, 0, 0), toneMapped: false }));
    tracked.push({ mesh, orig: mat, alb });
    return mesh;
  };
  const W = 4;
  const L = 8;
  const H = 4.6;
  const obsAlb = new THREE.Color(0x0d0d14);
  const floor = add(new THREE.PlaneGeometry(W * 2, L * 2), obsidian, obsAlb);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const ceil = add(new THREE.PlaneGeometry(W * 2, L * 2), obsidian, obsAlb);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = H;
  const lw = add(new THREE.PlaneGeometry(L * 2, H), obsidian, obsAlb);
  lw.rotation.y = Math.PI / 2;
  lw.position.set(-W, H / 2, 0);
  const rw = add(new THREE.PlaneGeometry(L * 2, H), obsidian, obsAlb);
  rw.rotation.y = -Math.PI / 2;
  rw.position.set(W, H / 2, 0);
  const far = add(new THREE.PlaneGeometry(W * 2, H), obsidian, obsAlb);
  far.position.set(0, H / 2, -L);
  const near = add(new THREE.PlaneGeometry(W * 2, H), obsidian, obsAlb);
  near.rotation.y = Math.PI;
  near.position.set(0, H / 2, L);

  const panel = add(new THREE.PlaneGeometry(6, 3), emerald, null);
  panel.rotation.y = Math.PI / 2;
  panel.position.set(-W + 0.03, 2.1, 0);
  const strip = add(new THREE.BoxGeometry(0.6, 0.05, 8.5), orange, null);
  strip.position.set(0, 0.03, -0.5);

  const pillarGeo = kit.track(new THREE.CylinderGeometry(0.38, 0.38, H - 0.1, 32));
  const whiteAlb = new THREE.Color(0xf0f0f0);
  for (const x of [-1.9, 1.9])
    for (const z of [-6, -3, 0, 3]) {
      const p = add(pillarGeo, whiteMat, whiteAlb);
      p.position.set(x, (H - 0.1) / 2, z);
      p.castShadow = true;
      p.receiveShadow = true;
    }
  scene.add(new THREE.AmbientLight(0x8fa0c8, 0.5));
  const dir = new THREE.DirectionalLight(0xbfd0ff, 0.9);
  dir.position.set(3, 7, 5);
  dir.target.position.set(0, 0, 0);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  dir.shadow.camera.left = -10;
  dir.shadow.camera.right = 10;
  dir.shadow.camera.top = 10;
  dir.shadow.camera.bottom = -10;
  dir.shadow.camera.near = 1;
  dir.shadow.camera.far = 30;
  dir.shadow.bias = -0.0005;
  scene.add(dir, dir.target);

  /* post pipeline */
  const passScene = new THREE.Scene();
  const passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  passScene.add(quad);
  const runPass = (material: THREE.Material, target: THREE.WebGLRenderTarget | null) => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(passScene, passCam);
    renderer.setRenderTarget(null);
  };

  let sceneRT = makeRT(2, 2, { samples: 4, depthTex: true });
  let albRT = makeRT(2, 2, { depth: true });
  let giRT = makeRT(2, 2);
  let giRT2 = makeRT(2, 2);

  const DEPTH_GLSL = /* glsl */ `
    uniform mat4 uProjInv;
    vec3 viewPos(vec2 uv, float d) {
      vec4 c = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
      vec4 v = uProjInv * c;
      return v.xyz / v.w;
    }
  `;
  const ssgiMat = postMat(
    {
      tColor: { value: sceneRT.texture },
      tDepth: { value: sceneRT.depthTexture },
      uProjInv: { value: camera.projectionMatrixInverse },
      uP11: { value: 1.7 },
      uRes: { value: new THREE.Vector2(2, 2) },
      uRadius: { value: 0.12 },
    },
    /* glsl */ `
      uniform sampler2D tColor; uniform sampler2D tDepth;
      uniform float uP11; uniform vec2 uRes; uniform float uRadius;
      varying vec2 vUv;
      ${DEPTH_GLSL}
      float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main() {
        float d = texture2D(tDepth, vUv).r;
        vec3 vp = viewPos(vUv, d);
        vec3 n = normalize(cross(dFdx(vp), dFdy(vp)));
        if (dot(n, vp) > 0.0) n = -n;
        vec3 acc = vec3(0.0);
        if (d < 0.99999) {
          float depthDist = max(-vp.z, 0.1);
          float rUv = uRadius * 3.0 * clamp(5.0 / depthDist, 0.4, 2.0);
          float rWorld = rUv * 2.0 * depthDist / uP11;
          float a0 = ign(gl_FragCoord.xy) * 6.2831853;
          float aspect = uRes.x / uRes.y;
          for (int i = 0; i < 12; i++) {
            float fi = float(i);
            float rr = sqrt((fi + 0.5) / 12.0) * rUv;
            float aa = fi * 2.39996323 + a0;
            vec2 uv = vUv + vec2(cos(aa) / aspect, sin(aa)) * rr;
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
            float sd = texture2D(tDepth, uv).r;
            if (sd >= 0.99999) continue;
            vec3 sp = viewPos(uv, sd);
            vec3 dv = sp - vp;
            float dist = length(dv);
            if (dist < 0.03) continue;
            float cosT = max(dot(n, dv / dist), 0.0);
            float fall = clamp(1.0 - dist / (rWorld * 1.6), 0.0, 1.0);
            vec3 c = texture2D(tColor, uv).rgb;
            vec3 emit = max(c - 0.85, 0.0);
            acc += emit * cosT * fall * fall;
          }
          acc *= 2.0 / 12.0;
        }
        gl_FragColor = vec4(acc, 1.0);
      }
    `
  );
  const blurUniforms = () => ({
    tGi: { value: giRT.texture },
    tDepth: { value: sceneRT.depthTexture },
    uProjInv: { value: camera.projectionMatrixInverse },
    uDir: { value: new THREE.Vector2(1, 0) },
  });
  const blurFrag = /* glsl */ `
    uniform sampler2D tGi; uniform sampler2D tDepth; uniform vec2 uDir;
    varying vec2 vUv;
    ${DEPTH_GLSL}
    void main() {
      float d0 = texture2D(tDepth, vUv).r;
      float z0 = -viewPos(vUv, d0).z;
      vec3 acc = vec3(0.0);
      float ws = 0.0;
      for (int i = -3; i <= 3; i++) {
        vec2 uv = vUv + uDir * float(i) * 2.5;
        float d = texture2D(tDepth, uv).r;
        float z = -viewPos(uv, d).z;
        float w = exp(-abs(z - z0) * 6.0 / max(z0, 0.5)) * (1.0 - abs(float(i)) / 4.5);
        acc += texture2D(tGi, uv).rgb * w;
        ws += w;
      }
      gl_FragColor = vec4(acc / max(ws, 1.0e-4), 1.0);
    }
  `;
  const blurH = postMat(blurUniforms(), blurFrag);
  const blurV = postMat(blurUniforms(), blurFrag);
  const compMat = postMat(
    {
      tColor: { value: sceneRT.texture },
      tGi: { value: giRT.texture },
      tAlb: { value: albRT.texture },
      uStrength: { value: 1.4 },
      uXray: { value: 0 },
    },
    /* glsl */ `
      uniform sampler2D tColor; uniform sampler2D tGi; uniform sampler2D tAlb;
      uniform float uStrength; uniform float uXray;
      varying vec2 vUv;
      void main() {
        vec3 col = texture2D(tColor, vUv).rgb;
        vec3 gi = texture2D(tGi, vUv).rgb;
        vec3 alb = texture2D(tAlb, vUv).rgb;
        if (uXray > 0.5) col = gi * uStrength * 1.6;
        else col += gi * alb * uStrength * 1.2;
        gl_FragColor = vec4(col, 1.0);
        ${TONE_OUT}
      }
    `,
    true
  );

  const bindTargets = () => {
    ssgiMat.uniforms.tColor.value = sceneRT.texture;
    ssgiMat.uniforms.tDepth.value = sceneRT.depthTexture;
    blurH.uniforms.tGi.value = giRT.texture;
    blurH.uniforms.tDepth.value = sceneRT.depthTexture;
    blurV.uniforms.tGi.value = giRT2.texture;
    blurV.uniforms.tDepth.value = sceneRT.depthTexture;
    compMat.uniforms.tColor.value = sceneRT.texture;
    compMat.uniforms.tGi.value = giRT.texture;
    compMat.uniforms.tAlb.value = albRT.texture;
  };
  bindTargets();

  const clearCol = new THREE.Color();
  let clock = 0;
  return {
    autoOrbit: false,
    placeCamera: () => {
      const o = ctx.orbit;
      const yaw = clamp(o.theta - Math.PI / 2, -0.9, 0.9) + 0.85 * Math.sin(clock * 0.28);
      camera.position.set(0, 1.8, 6.8);
      camera.lookAt(Math.sin(yaw) * 6, 1.5, 6.8 - Math.cos(yaw) * 6);
    },
    resizePost: (pw, ph) => {
      disposeRT(sceneRT);
      disposeRT(albRT);
      disposeRT(giRT);
      disposeRT(giRT2);
      sceneRT = makeRT(pw, ph, { samples: 4, depthTex: true });
      albRT = makeRT(pw, ph, { depth: true });
      giRT = makeRT(pw, ph);
      giRT2 = makeRT(pw, ph);
      bindTargets();
      ssgiMat.uniforms.uRes.value.set(pw, ph);
      blurH.uniforms.uDir.value.set(1 / pw, 0);
      blurV.uniforms.uDir.value.set(0, 1 / ph);
    },
    renderFrame: () => {
      const st = ctx.getState();
      if (!st.enabled && !st.xray) {
        renderer.clear();
        renderer.render(scene, camera);
        return;
      }
      renderer.setRenderTarget(sceneRT);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);

      // albedo buffer (emissive surfaces contribute zero albedo)
      const bg = scene.background;
      const shadowAuto = renderer.shadowMap.autoUpdate;
      renderer.getClearColor(clearCol);
      const clearAlpha = renderer.getClearAlpha();
      scene.background = null;
      renderer.shadowMap.autoUpdate = false;
      renderer.setClearColor(0x000000, 0);
      for (const t of tracked) t.mesh.material = t.alb;
      renderer.setRenderTarget(albRT);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      for (const t of tracked) t.mesh.material = t.orig;
      renderer.setClearColor(clearCol, clearAlpha);
      renderer.shadowMap.autoUpdate = shadowAuto;
      scene.background = bg;

      ssgiMat.uniforms.uP11.value = camera.projectionMatrix.elements[5];
      ssgiMat.uniforms.uRadius.value = st.params.radius ?? 0.12;
      runPass(ssgiMat, giRT);
      runPass(blurH, giRT2);
      runPass(blurV, giRT);
      compMat.uniforms.uStrength.value = st.params.strength ?? 1.4;
      compMat.uniforms.uXray.value = st.xray ? 1 : 0;
      runPass(compMat, null);
    },
    update: (t) => {
      clock = t;
      const s = ctx.getState();
      const r = s.params.radius ?? 0.12;
      return `SSGI Samples 12 taps · Radius ${r.toFixed(2)} · Bounce ${s.enabled ? 'SCREEN-SPACE' : 'OFF'}`;
    },
    dispose: () => {
      for (const tr of tracked) tr.mesh.material = tr.orig;
      disposeRT(sceneRT);
      disposeRT(albRT);
      disposeRT(giRT);
      disposeRT(giRT2);
      quad.geometry.dispose();
      ssgiMat.dispose();
      blurH.dispose();
      blurV.dispose();
      compMat.dispose();
      dir.shadow.dispose();
      kit.disposeAll();
    },
  };
}

/* ───────────────────────────── registration ───────────────────────────── */

registerDiorama3DScene('radiance-cache-irradiance-cache', {
  meta: {
    code: 'SCENE · RADIANCE CACHE',
    title: 'SUNLIT STONE GALLERY',
    hint: 'Drag to orbit — OFF is grainy 1-sample bounce; ON reuses a sparse world-space cache for clean GI',
    accent: ACCENT,
  },
  orbit: { radius: 14, targetY: 1.6, theta: Math.PI / 2, phi: 1.22 },
  setup: setupRadianceCache,
});

registerDiorama3DScene('ddgi-dynamic-diffuse-gi-probes', {
  meta: {
    code: 'SCENE · DDGI PROBES',
    title: 'DYNAMIC STUDIO ROOM',
    hint: 'Drag to orbit — slide the divider and glowing strip; X-Ray shows the 3D probe grid & visibility rays',
    accent: ACCENT,
  },
  orbit: { radius: 13, targetY: 1.8, theta: Math.PI / 2, phi: 1.2 },
  setup: setupDDGI,
});

registerDiorama3DScene('surfels', {
  meta: {
    code: 'SCENE · GI SURFELS',
    title: 'TERRACOTTA COURTYARD',
    hint: 'Drag to orbit — surfel discs cache light on the surfaces; X-Ray reveals every disc & its normal',
    accent: ACCENT,
  },
  orbit: { radius: 17, targetY: 1.6, theta: Math.PI / 2, phi: 1.15 },
  setup: setupSurfels,
});

registerDiorama3DScene('voxel-gi', {
  meta: {
    code: 'SCENE · VOXEL GI',
    title: 'NEON VOXEL ARCADE',
    hint: 'Drag to orbit — VXGI cones sample the voxel radiance grid; X-Ray shows the glowing voxel cubes',
    accent: ACCENT,
  },
  orbit: { radius: 13, targetY: 2.2, theta: Math.PI / 2, phi: 1.25 },
  setup: setupVoxelGI,
});

registerDiorama3DScene('screen-space-gi-ssgi', {
  meta: {
    code: 'SCENE · SCREEN-SPACE GI',
    title: 'OBSIDIAN NEON CORRIDOR',
    hint: 'The camera pans on its own — pillars soak green & orange only while the neon is on screen; drag to nudge',
    accent: ACCENT,
  },
  orbit: { radius: 7, targetY: 1.6, theta: Math.PI / 2, phi: 1.3 },
  setup: setupSSGI,
});
