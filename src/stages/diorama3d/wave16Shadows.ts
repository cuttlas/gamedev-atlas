import * as THREE from 'three';
import { registerDiorama3DScene } from './registry';
import type { Diorama3DSceneContext, Diorama3DSceneHooks } from './registry';

/* ────────────────────────────────────────────────────────────────────────────
 * Wave 16 · Shadows category finale (World 03)
 *   virtual-shadow-maps · ray-traced-shadows · specular-occlusion
 *   bent-normals · capsule-shadows-characters
 * Every scene owns its GPU resources and releases them in hooks.dispose().
 * ──────────────────────────────────────────────────────────────────────────── */

const ACCENT = '#8B5CF6';
const DEG = 180 / Math.PI;

type Disposable = { dispose(): void };

function createBin() {
  const items: Disposable[] = [];
  return {
    track<T extends Disposable>(item: T): T {
      items.push(item);
      return item;
    },
    mesh<G extends THREE.BufferGeometry, M extends THREE.Material>(geo: G, mat: M): THREE.Mesh<G, M> {
      items.push(geo, mat);
      return new THREE.Mesh(geo, mat);
    },
    disposeAll(): void {
      for (const it of items) {
        try {
          it.dispose();
        } catch {
          // ignore double-dispose
        }
      }
      items.length = 0;
    },
  };
}
type Bin = ReturnType<typeof createBin>;

/* ── Shared: light-aligned grid / virtual page-table overlay ──────────────── */

function createShadowGridOverlay(bin: Bin, size: number, pageTex: THREE.DataTexture) {
  const uniforms = {
    uRight: { value: new THREE.Vector3(1, 0, 0) },
    uUp: { value: new THREE.Vector3(0, 0, 1) },
    uCell: { value: 1 },
    uMode: { value: 0 },
    uPages: { value: pageTex },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vW;
      uniform vec3 uRight;
      uniform vec3 uUp;
      uniform float uCell;
      uniform float uMode;
      uniform sampler2D uPages;
      void main() {
        vec2 q = vec2(dot(vW, uRight), dot(vW, uUp)) / uCell;
        vec2 fw = max(fwidth(q), vec2(1e-5));
        vec2 g = abs(fract(q - 0.5) - 0.5) / fw;
        float line = 1.0 - min(min(g.x, g.y), 1.0);
        float fade = 1.0 - smoothstep(0.25, 0.6, max(fw.x, fw.y));
        if (uMode < 0.5) {
          float a = line * fade * 0.7;
          if (a < 0.01) discard;
          gl_FragColor = vec4(1.0, 0.45, 0.2, a);
        } else {
          vec2 cell = floor(q) + 64.0;
          if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= 128.0 || cell.y >= 128.0) discard;
          float v = texture2D(uPages, (cell + 0.5) / 128.0).r * 255.0;
          vec3 col;
          float a;
          if (v < 0.5) {
            col = vec3(0.03, 0.04, 0.09);
            a = 0.6;
          } else if (v > 254.0) {
            col = vec3(0.75, 0.12, 0.14);
            a = 0.55;
          } else {
            float m = clamp((v - 1.0) / 3.0, 0.0, 1.0);
            col = mix(vec3(0.0, 0.9, 1.0), vec3(0.2, 1.0, 0.35), m);
            a = 0.5;
          }
          float l = line * fade;
          col = mix(col, vec3(1.0), l * 0.55);
          gl_FragColor = vec4(col, max(a, l * 0.75));
        }
      }
    `,
  });
  const geo = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2);
  const mesh = bin.mesh(geo, mat);
  mesh.position.y = 0.02;
  mesh.renderOrder = 3;
  mesh.visible = false;
  return { mesh, uniforms };
}

/* ── Shared: CPU ambient-occlusion / bent-normal baking against solid boxes ── */

type BoxSpec = [number, number, number, number, number, number]; // cx,cy,cz,sx,sy,sz

function packBoxes(list: BoxSpec[]): Float64Array {
  const out = new Float64Array(list.length * 6);
  list.forEach(([cx, cy, cz, sx, sy, sz], i) => {
    out[i * 6] = cx - sx / 2;
    out[i * 6 + 1] = cy - sy / 2;
    out[i * 6 + 2] = cz - sz / 2;
    out[i * 6 + 3] = cx + sx / 2;
    out[i * 6 + 4] = cy + sy / 2;
    out[i * 6 + 5] = cz + sz / 2;
  });
  return out;
}

const _O = new Float64Array(3);
const _D = new Float64Array(3);

function rayHitsBoxes(boxes: Float64Array, maxD: number): boolean {
  for (let i = 0; i < boxes.length; i += 6) {
    let tmin = 0;
    let tmax = maxD;
    let miss = false;
    for (let k = 0; k < 3; k++) {
      const d = _D[k];
      const lo = boxes[i + k];
      const hi = boxes[i + 3 + k];
      if (Math.abs(d) < 1e-9) {
        if (_O[k] < lo || _O[k] > hi) {
          miss = true;
          break;
        }
        continue;
      }
      let t0 = (lo - _O[k]) / d;
      let t1 = (hi - _O[k]) / d;
      if (t0 > t1) {
        const s = t0;
        t0 = t1;
        t1 = s;
      }
      if (t0 > tmin) tmin = t0;
      if (t1 < tmax) tmax = t1;
      if (tmin > tmax) {
        miss = true;
        break;
      }
    }
    if (!miss) return true;
  }
  return false;
}

/** Per-vertex ambient occlusion + bent normal (average unoccluded direction). */
function bakeOcclusion(geo: THREE.BufferGeometry, boxes: Float64Array, rays: number, maxD: number) {
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const count = pos.count;
  const ao = new Float32Array(count);
  const bent = new Float32Array(count * 3);
  const local: number[] = [];
  for (let i = 0; i < rays; i++) {
    const u = (i + 0.5) / rays;
    const r = Math.sqrt(u);
    const ph = i * 2.39996323;
    local.push(r * Math.cos(ph), r * Math.sin(ph), Math.sqrt(1 - u));
  }
  for (let v = 0; v < count; v++) {
    const nx = nor.getX(v);
    const ny = nor.getY(v);
    const nz = nor.getZ(v);
    // tangent frame
    const hx = Math.abs(ny) < 0.9 ? 0 : 1;
    const hy = Math.abs(ny) < 0.9 ? 1 : 0;
    let tx = hy * nz;
    let ty = -hx * nz;
    let tz = hx * ny - hy * nx;
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    const bx0 = ny * tz - nz * ty;
    const by0 = nz * tx - nx * tz;
    const bz0 = nx * ty - ny * tx;
    const px = pos.getX(v) + nx * 0.004;
    const py = pos.getY(v) + ny * 0.004;
    const pz = pos.getZ(v) + nz * 0.004;
    let hits = 0;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let r = 0; r < rays; r++) {
      const lx = local[r * 3];
      const ly = local[r * 3 + 1];
      const lz = local[r * 3 + 2];
      const dx = tx * lx + bx0 * ly + nx * lz;
      const dy = ty * lx + by0 * ly + ny * lz;
      const dz = tz * lx + bz0 * ly + nz * lz;
      _O[0] = px;
      _O[1] = py;
      _O[2] = pz;
      _D[0] = dx;
      _D[1] = dy;
      _D[2] = dz;
      if (rayHitsBoxes(boxes, maxD)) {
        hits++;
      } else {
        sx += dx;
        sy += dy;
        sz += dz;
      }
    }
    ao[v] = 1 - hits / rays;
    const bl = Math.hypot(sx, sy, sz);
    if (bl < 1e-4) {
      bent[v * 3] = nx;
      bent[v * 3 + 1] = ny;
      bent[v * 3 + 2] = nz;
    } else {
      bent[v * 3] = sx / bl;
      bent[v * 3 + 1] = sy / bl;
      bent[v * 3 + 2] = sz / bl;
    }
  }
  return { ao, bent };
}

function makeBoxGeo(spec: BoxSpec, spacing: number): THREE.BoxGeometry {
  const [cx, cy, cz, sx, sy, sz] = spec;
  const seg = (s: number) => Math.min(48, Math.max(1, Math.ceil(s / spacing)));
  const g = new THREE.BoxGeometry(sx, sy, sz, seg(sx), seg(sy), seg(sz));
  g.translate(cx, cy, cz);
  return g;
}

function attachBake(geo: THREE.BufferGeometry, boxes: Float64Array, rays: number, maxD: number) {
  const { ao, bent } = bakeOcclusion(geo, boxes, rays, maxD);
  geo.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  geo.setAttribute('aBent', new THREE.BufferAttribute(bent, 3));
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 1 · VIRTUAL SHADOW MAPS
 * ═══════════════════════════════════════════════════════════════════════════ */

function setupVirtualShadows(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, camera, keyLight, hemi, floorGrid, renderer } = ctx;
  const bin = createBin();

  const SKY = 0xaec2dd;
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 45, 120);
  floorGrid.visible = false;
  hemi.color.set(0xdbe7ff);
  hemi.groundColor.set(0x8a8478);
  hemi.intensity = 0.85;

  const SUN_DIR = new THREE.Vector3(-10, 9, -7).normalize();
  keyLight.color.set(0xfff0d6);
  keyLight.intensity = 3.2;
  keyLight.castShadow = true;
  scene.add(keyLight.target);
  const sunCam = keyLight.shadow.camera as THREE.OrthographicCamera;

  // Light-space basis (matches three's lookAt for the shadow camera)
  const up = new THREE.Vector3(0, 1, 0);
  const lRight = new THREE.Vector3().crossVectors(up, SUN_DIR).normalize();
  const lUp = new THREE.Vector3().crossVectors(SUN_DIR, lRight).normalize();

  /* Paving floor */
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g2 = cv.getContext('2d');
  if (g2) {
    g2.fillStyle = '#d6cfc0';
    g2.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = 190 + Math.floor(Math.random() * 40);
      g2.fillStyle = `rgba(${v},${v - 6},${v - 18},0.35)`;
      g2.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 4, 2 + Math.random() * 4);
    }
    g2.strokeStyle = 'rgba(70,62,52,0.85)';
    g2.lineWidth = 5;
    g2.strokeRect(0, 0, 256, 256);
  }
  const pave = bin.track(new THREE.CanvasTexture(cv));
  pave.wrapS = pave.wrapT = THREE.RepeatWrapping;
  pave.repeat.set(70, 70);
  pave.colorSpace = THREE.SRGBColorSpace;
  pave.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const floor = bin.mesh(
    new THREE.PlaneGeometry(140, 140).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: pave, roughness: 0.9, metalness: 0 })
  );
  floor.receiveShadow = true;
  scene.add(floor);

  const stone = bin.track(new THREE.MeshStandardMaterial({ color: 0xcfc8ba, roughness: 0.85 }));
  const iron = bin.track(new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.5, metalness: 0.4 }));

  const addMesh = <G extends THREE.BufferGeometry>(
    geo: G,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number
  ): THREE.Mesh<G, THREE.Material> => {
    bin.track(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };

  /* Foreground railing: posts, rails, thin balusters (the aliasing victims) */
  const RAIL_Z = 3.2;
  const RAIL_HALF = 8;
  const postGeo = bin.track(new THREE.BoxGeometry(0.06, 1.1, 0.06));
  const balGeo = bin.track(new THREE.BoxGeometry(0.02, 0.85, 0.02));
  const postCount = Math.round((RAIL_HALF * 2) / 0.5) + 1;
  const balCount = Math.round((RAIL_HALF * 2) / 0.1);
  const posts = new THREE.InstancedMesh(postGeo, iron, postCount);
  const bals = new THREE.InstancedMesh(balGeo, iron, balCount);
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < postCount; i++) {
    mtx.makeTranslation(-RAIL_HALF + i * 0.5, 0.55, RAIL_Z);
    posts.setMatrixAt(i, mtx);
  }
  for (let i = 0; i < balCount; i++) {
    mtx.makeTranslation(-RAIL_HALF + 0.05 + i * 0.1, 0.52, RAIL_Z);
    bals.setMatrixAt(i, mtx);
  }
  for (const im of [posts, bals]) {
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    scene.add(im);
  }
  addMesh(new THREE.BoxGeometry(RAIL_HALF * 2 + 0.1, 0.05, 0.08), iron, 0, 1.08, RAIL_Z);
  addMesh(new THREE.BoxGeometry(RAIL_HALF * 2 + 0.1, 0.04, 0.05), iron, 0, 0.12, RAIL_Z);

  /* Statues */
  const addStatue = (x: number, z: number, s: number) => {
    const grp = new THREE.Group();
    const ped = bin.mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), stone);
    ped.position.y = 0.45;
    const body = bin.mesh(new THREE.CapsuleGeometry(0.28, 0.9, 6, 16), stone);
    body.position.y = 1.9;
    const head = bin.mesh(new THREE.SphereGeometry(0.22, 20, 14), stone);
    head.position.y = 2.75;
    const arm = bin.mesh(new THREE.CapsuleGeometry(0.07, 0.8, 4, 10), stone);
    arm.position.set(0.5, 2.35, 0);
    arm.rotation.z = -0.7;
    const spear = bin.mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.6, 8), iron);
    spear.position.set(0.9, 2.2, 0);
    for (const m of [ped, body, head, arm, spear]) {
      m.castShadow = true;
      m.receiveShadow = true;
      grp.add(m);
    }
    grp.position.set(x, 0, z);
    grp.scale.setScalar(s);
    scene.add(grp);
  };
  for (const x of [-5.5, -1.8, 1.8, 5.5]) addStatue(x, -2.6, 1);
  for (const x of [-9, 0, 9]) addStatue(x, -9.5, 1.6);

  /* Distant towers */
  const TOWER_X = [-34, -22, -10, 2, 14, 26, 38];
  TOWER_X.forEach((x, i) => {
    const h = 7.5 + ((i * 37) % 5) * 0.8;
    addMesh(new THREE.BoxGeometry(5, h, 5), stone, x, h / 2, -38 - (i % 2) * 6);
    addMesh(new THREE.ConeGeometry(3.2, 3.2, 4).rotateY(Math.PI / 4), iron, x, h + 1.6, -38 - (i % 2) * 6);
  });

  /* Virtual page table (128×128) + overlay */
  const PAGES = 128;
  const pageData = new Uint8Array(PAGES * PAGES);
  const pageTex = bin.track(new THREE.DataTexture(pageData, PAGES, PAGES, THREE.RedFormat, THREE.UnsignedByteType));
  pageTex.minFilter = pageTex.magFilter = THREE.NearestFilter;
  pageTex.needsUpdate = true;
  const overlay = createShadowGridOverlay(bin, 130, pageTex);
  overlay.uniforms.uRight.value.copy(lRight);
  overlay.uniforms.uUp.value.copy(lUp);
  scene.add(overlay.mesh);

  /* State */
  let lastOn: boolean | null = null;
  let frame = 0;
  let needed = 0;
  let resident = 0;
  let effTexelCm = 1;
  let realizedCm = 17.6;
  const focus = new THREE.Vector3();
  const hitP = new THREE.Vector3();
  const hitD = new THREE.Vector3();

  const groundHit = (nx: number, ny: number, out: THREE.Vector3): number => {
    hitD.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
    if (hitD.y > -1e-3) return -1;
    const t = -camera.position.y / hitD.y;
    out.copy(camera.position).addScaledVector(hitD, t);
    return t;
  };

  const setShadowRes = (size: number) => {
    if (keyLight.shadow.mapSize.x === size) return;
    keyLight.shadow.mapSize.set(size, size);
    keyLight.shadow.map?.dispose();
    keyLight.shadow.map = null;
  };

  const SX = 48;
  const SY = 27;
  const keys = new Map<number, { mip: number; ix: number; iy: number }>();

  const rebuildPages = (texelWorld: number, budget: number) => {
    keys.clear();
    const pageW0 = texelWorld * 128;
    const pxAngle = (2 * Math.tan((camera.fov * Math.PI) / 360)) / 720;
    for (let j = 0; j < SY; j++) {
      for (let i = 0; i < SX; i++) {
        const nx = (i + 0.5) / SX * 2 - 1;
        const ny = (j + 0.5) / SY * 2 - 1;
        const t = groundHit(nx, ny, hitP);
        if (t < 0 || t > 150) continue;
        const ratio = (t * pxAngle) / texelWorld;
        const mip = Math.min(7, Math.max(0, Math.floor(Math.log2(Math.max(ratio, 1)) + 0.5)));
        const s = pageW0 * (1 << mip);
        const a = hitP.dot(lRight);
        const b = hitP.dot(lUp);
        const ix = Math.floor(a / s);
        const iy = Math.floor(b / s);
        const key = mip * 1e8 + (ix + 5000) * 10000 + (iy + 5000);
        if (!keys.has(key)) keys.set(key, { mip, ix, iy });
      }
    }
    const list = [...keys.values()].sort((p, q) => p.mip - q.mip);
    needed = list.length;
    resident = Math.min(needed, budget);
    pageData.fill(0);
    // write coarse first so fine pages overwrite; evicted pages (beyond budget) painted red
    for (let k = list.length - 1; k >= 0; k--) {
      const pg = list[k];
      const val = k < budget ? pg.mip + 1 : 255;
      const span = 1 << pg.mip;
      const x0 = pg.ix * span + 64;
      const y0 = pg.iy * span + 64;
      for (let y = Math.max(0, y0); y < Math.min(PAGES, y0 + span); y++) {
        for (let x = Math.max(0, x0); x < Math.min(PAGES, x0 + span); x++) {
          pageData[y * PAGES + x] = val;
        }
      }
    }
    pageTex.needsUpdate = true;
  };

  const update = (_time: number, dt: number): string => {
    const { enabled: on, params: p, xray } = ctx.getState();
    const budget = Math.round(p.pageBudget ?? 64);
    const texelCm = p.texelCm ?? 1;
    camera.updateMatrixWorld(true);
    frame++;

    let half: number;
    let size: number;
    if (on) {
      size = 2048;
      if (frame % 4 === 1 || lastOn !== true) rebuildPages(texelCm / 100, budget);
      const over = needed > budget ? Math.sqrt(needed / budget) : 1;
      const target = texelCm * over;
      effTexelCm += (target - effTexelCm) * (lastOn === true ? 1 - Math.exp(-dt * 6) : 1);
      half = THREE.MathUtils.clamp((effTexelCm * 1024) / 100, 6, 60);
      if (groundHit(0, -0.3, hitP) > 0 && hitP.length() < 80) focus.copy(hitP);
      else focus.set(0, 0, 0);
      focus.y = 0;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.012;
    } else {
      size = 512;
      half = 45;
      focus.set(0, 0, 0);
      keyLight.shadow.bias = -0.0008;
      keyLight.shadow.normalBias = 0.05;
    }
    setShadowRes(size);
    const texelW = (half * 2) / size;
    realizedCm = texelW * 100;
    // snap light-space origin to whole texels (no shimmering)
    const a = focus.dot(lRight);
    const b = focus.dot(lUp);
    focus.addScaledVector(lRight, Math.round(a / texelW) * texelW - a);
    focus.addScaledVector(lUp, Math.round(b / texelW) * texelW - b);

    sunCam.left = -half;
    sunCam.right = half;
    sunCam.top = half;
    sunCam.bottom = -half;
    sunCam.near = 1;
    sunCam.far = 170;
    sunCam.updateProjectionMatrix();
    keyLight.position.copy(focus).addScaledVector(SUN_DIR, 80);
    keyLight.target.position.copy(focus);
    keyLight.target.updateMatrixWorld();

    overlay.mesh.visible = xray;
    overlay.uniforms.uMode.value = on ? 1 : 0;
    overlay.uniforms.uCell.value = on ? texelCm * 0.01 * 128 : realizedCm * 0.01 * 4;
    lastOn = on;

    return on
      ? `Virtual Res 16K Virtual (16384²) · Active Pages ${resident}/${budget} · Near Texel ${realizedCm.toFixed(2)} cm`
      : `Virtual Res 512px (static) · Active Pages 0 · Near Texel ${realizedCm.toFixed(1)} cm`;
  };

  return {
    update,
    autoOrbit: false,
    dispose: () => {
      bin.disposeAll();
      keyLight.shadow.map?.dispose();
      keyLight.shadow.map = null;
      keyLight.shadow.mapSize.set(1024, 1024);
      scene.fog = null;
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 2 · RAY-TRACED AREA-LIGHT SHADOWS
 * ═══════════════════════════════════════════════════════════════════════════ */

const RT_COMMON = /* glsl */ `
  uniform vec3 uSun;
  uniform float uSunR;
  uniform float uRays;
  uniform vec4 uSphere;
  uniform vec3 uRodBase;
  uniform vec2 uRodRH;
  uniform vec3 uRingC;
  uniform vec3 uRingN;
  uniform vec2 uRingR;

  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

  float hitSphere(vec3 o, vec3 d) {
    vec3 oc = o - uSphere.xyz;
    float b = dot(oc, d);
    float c = dot(oc, oc) - uSphere.w * uSphere.w;
    float h = b * b - c;
    if (h < 0.0) return 0.0;
    float s = sqrt(h);
    if (-b - s > 1e-3) return 1.0;
    if (-b + s > 1e-3) return 1.0;
    return 0.0;
  }

  float hitRod(vec3 o, vec3 d) {
    vec2 oc = o.xz - uRodBase.xz;
    float r = uRodRH.x;
    float y0 = uRodBase.y;
    float y1 = y0 + uRodRH.y;
    float a = dot(d.xz, d.xz);
    if (a > 1e-6) {
      float b = dot(oc, d.xz);
      float c = dot(oc, oc) - r * r;
      float h = b * b - a * c;
      if (h > 0.0) {
        float s = sqrt(h);
        float t = (-b - s) / a;
        float y = o.y + t * d.y;
        if (t > 1e-3 && y > y0 && y < y1) return 1.0;
        t = (-b + s) / a;
        y = o.y + t * d.y;
        if (t > 1e-3 && y > y0 && y < y1) return 1.0;
      }
    }
    if (abs(d.y) > 1e-5) {
      float t0 = (y0 - o.y) / d.y;
      if (t0 > 1e-3) { vec2 q = oc + d.xz * t0; if (dot(q, q) < r * r) return 1.0; }
      float t1 = (y1 - o.y) / d.y;
      if (t1 > 1e-3) { vec2 q = oc + d.xz * t1; if (dot(q, q) < r * r) return 1.0; }
    }
    return 0.0;
  }

  float hitRing(vec3 o, vec3 d) {
    float dn = dot(d, uRingN);
    if (abs(dn) < 1e-5) return 0.0;
    float t = dot(uRingC - o, uRingN) / dn;
    if (t < 1e-3) return 0.0;
    float r = length(o + d * t - uRingC);
    return (r > uRingR.x && r < uRingR.y) ? 1.0 : 0.0;
  }

  // x = fraction of the sun disc that is visible, y = cosine-weighted irradiance factor
  vec2 rtSun(vec3 p, vec3 n) {
    vec3 o = p + n * 0.004;
    vec3 T = normalize(cross(abs(uSun.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), uSun));
    vec3 B = cross(uSun, T);
    float rot = 6.2831853 * ign(gl_FragCoord.xy);
    float vis = 0.0;
    float irr = 0.0;
    for (int i = 0; i < 16; i++) {
      if (float(i) >= uRays) break;
      float fi = float(i) + 0.5;
      float rr = sqrt(fi / uRays);
      float ph = fi * 2.39996323 + rot;
      vec3 d = normalize(uSun + (T * cos(ph) + B * sin(ph)) * rr * uSunR);
      float occ = max(max(hitSphere(o, d), hitRod(o, d)), hitRing(o, d));
      vis += 1.0 - occ;
      irr += (1.0 - occ) * max(dot(n, d), 0.0);
    }
    return vec2(vis, irr) / uRays;
  }

  vec3 falseCol(float v) {
    if (v < 0.004) return vec3(0.0);
    if (v > 0.996) return vec3(1.0);
    return mix(vec3(0.0, 0.9, 1.0), vec3(1.0, 0.72, 0.1), v);
  }
`;

function setupRayTracedShadows(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, keyLight, hemi, floorGrid } = ctx;
  const bin = createBin();

  scene.background = new THREE.Color(0x0d0e13);
  scene.environmentIntensity = 0;
  floorGrid.visible = false;

  const LS = new THREE.Vector3(-0.6, 0.62, -0.5).normalize();
  const SUN_I = 7;
  const HEMI_I = 2;
  hemi.color.set(0xcfe0ff);
  hemi.groundColor.set(0x30303a);
  hemi.intensity = HEMI_I;
  keyLight.color.set(0xfff0d8);
  keyLight.intensity = SUN_I;
  keyLight.position.copy(LS).multiplyScalar(20);
  keyLight.target.position.set(0, 0, 0);
  scene.add(keyLight.target);
  keyLight.target.updateMatrixWorld();
  keyLight.castShadow = true;
  // Coarse, over-biased shadow map for the OFF path
  keyLight.shadow.mapSize.set(256, 256);
  keyLight.shadow.map?.dispose();
  keyLight.shadow.map = null;
  const sc = keyLight.shadow.camera as THREE.OrthographicCamera;
  sc.left = -6;
  sc.right = 6;
  sc.top = 6;
  sc.bottom = -6;
  sc.near = 1;
  sc.far = 40;
  sc.updateProjectionMatrix();
  keyLight.shadow.bias = 0;
  keyLight.shadow.normalBias = 0.16;

  const SPHERE = new THREE.Vector4(1.5, 0.7, 0.6, 0.7);
  const ROD_BASE = new THREE.Vector3(-1.7, 0, -0.3);
  const ROD_R = 0.07;
  const ROD_H = 3.4;
  const RING_C = new THREE.Vector3(0, 2.3, 0);
  const RING_N = new THREE.Vector3(0.3, 0.92, 0.25).normalize();
  const RING_RI = 0.8;
  const RING_RO = 1.25;

  const U = {
    uSun: { value: LS.clone() },
    uSunR: { value: 0.14 },
    uRays: { value: 8 },
    uSphere: { value: SPHERE },
    uRodBase: { value: ROD_BASE },
    uRodRH: { value: new THREE.Vector2(ROD_R, ROD_H) },
    uRingC: { value: RING_C },
    uRingN: { value: RING_N },
    uRingR: { value: new THREE.Vector2(RING_RI, RING_RO) },
    uSunCol: { value: new THREE.Vector3(1, 0.94, 0.82).multiplyScalar(SUN_I / Math.PI) },
    uSkyCol: { value: new THREE.Vector3(0.81, 0.88, 1).multiplyScalar(HEMI_I / Math.PI) },
    uGroundCol: { value: new THREE.Vector3(0.19, 0.19, 0.23).multiplyScalar(HEMI_I / Math.PI) },
    uXray: { value: 0 },
  };

  const makeRtMat = (albedo: number, spec: number, flat: boolean): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({
      uniforms: {
        ...U,
        uAlbedo: { value: new THREE.Color(albedo) },
        uSpec: { value: spec },
        uFlat: { value: flat ? 1 : 0 },
      },
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vW;
        varying vec3 vN;
        uniform vec3 uAlbedo;
        uniform float uSpec;
        uniform float uFlat;
        uniform float uXray;
        uniform vec3 uSunCol;
        uniform vec3 uSkyCol;
        uniform vec3 uGroundCol;
        ${RT_COMMON}
        void main() {
          vec3 V = normalize(cameraPosition - vW);
          vec3 N = normalize(vN);
          if (uFlat > 0.5) N = normalize(cross(dFdx(vW), dFdy(vW)));
          N = faceforward(N, -V, N);
          vec2 r = rtSun(vW, N);
          if (uXray > 0.5) {
            gl_FragColor = vec4(falseCol(r.x), 1.0);
            return;
          }
          vec3 H = normalize(uSun + V);
          float spec = pow(max(dot(N, H), 0.0), 80.0) * r.x * uSpec;
          vec3 amb = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5);
          vec3 col = uAlbedo * (uSunCol * r.y + amb) + uSunCol * spec;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

  interface Swap {
    mesh: THREE.Mesh;
    rt: THREE.ShaderMaterial;
    std: THREE.MeshStandardMaterial;
  }
  const swaps: Swap[] = [];
  const addHero = (
    geo: THREE.BufferGeometry,
    albedo: number,
    spec: number,
    flat: boolean,
    receiveOnly = false
  ): THREE.Mesh => {
    bin.track(geo);
    const rt = bin.track(makeRtMat(albedo, spec, flat));
    const std = bin.track(
      new THREE.MeshStandardMaterial({
        color: albedo,
        roughness: 0.6,
        metalness: 0,
        flatShading: flat,
        side: THREE.DoubleSide,
        envMapIntensity: 0,
      })
    );
    const mesh = new THREE.Mesh(geo, rt);
    mesh.castShadow = !receiveOnly;
    mesh.receiveShadow = true;
    scene.add(mesh);
    swaps.push({ mesh, rt, std });
    return mesh;
  };

  const floor = addHero(new THREE.CircleGeometry(9, 96).rotateX(-Math.PI / 2), 0x8c8c98, 0, false, true);
  const sphere = addHero(new THREE.SphereGeometry(SPHERE.w, 56, 36), 0xe9b86a, 0.55, false);
  sphere.position.set(SPHERE.x, SPHERE.y, SPHERE.z);
  const rod = addHero(new THREE.CylinderGeometry(ROD_R, ROD_R, ROD_H, 28), 0x7cc4e8, 0.5, false);
  rod.position.set(ROD_BASE.x, ROD_BASE.y + ROD_H / 2, ROD_BASE.z);
  const ringProfile = [
    new THREE.Vector2(RING_RI, -0.03),
    new THREE.Vector2(RING_RO, -0.03),
    new THREE.Vector2(RING_RO, 0.03),
    new THREE.Vector2(RING_RI, 0.03),
    new THREE.Vector2(RING_RI, -0.03),
  ];
  const ring = addHero(new THREE.LatheGeometry(ringProfile, 72), 0xd8d8e6, 0.6, true);
  ring.position.copy(RING_C);
  ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), RING_N);
  void floor;

  // Visible area-light sun disc (angular radius ≈ uSunR)
  const SUN_DIST = 14;
  const sunDisc = bin.mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false })
  );
  sunDisc.position.copy(LS).multiplyScalar(SUN_DIST);
  scene.add(sunDisc);

  // X-Ray (OFF path): the coarse shadow-map texel grid
  const dummyPages = bin.track(new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat, THREE.UnsignedByteType));
  dummyPages.needsUpdate = true;
  const grid = createShadowGridOverlay(bin, 18, dummyPages);
  const lRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), LS).normalize();
  const lUp = new THREE.Vector3().crossVectors(LS, lRight).normalize();
  grid.uniforms.uRight.value.copy(lRight);
  grid.uniforms.uUp.value.copy(lUp);
  grid.uniforms.uCell.value = (12 / 256) * 4;
  scene.add(grid.mesh);

  let lastOn: boolean | null = null;
  const setMode = (on: boolean) => {
    for (const s of swaps) s.mesh.material = on ? s.rt : s.std;
    keyLight.castShadow = !on;
  };

  const update = (): string => {
    const { enabled: on, params: p, xray } = ctx.getState();
    const R = p.sunRadius ?? 0.14;
    const rays = Math.round(p.rays ?? 8);
    U.uSunR.value = R;
    U.uRays.value = rays;
    U.uXray.value = xray && on ? 1 : 0;
    sunDisc.scale.setScalar(Math.max(SUN_DIST * R, 0.05));
    if (on !== lastOn) {
      setMode(on);
      lastOn = on;
    }
    grid.mesh.visible = xray && !on;
    const deg = (Math.atan(R) * DEG).toFixed(1);
    return on
      ? `Rays/Pixel ${rays} · Sun Radius ${R.toFixed(2)} (${deg}°) · Artifacts ZERO ACNE`
      : `Rays/Pixel 0 (256² shadow map) · Sun Radius ${R.toFixed(2)} (${deg}°) · Artifacts TEXEL ALIAS`;
  };

  return {
    update,
    autoOrbit: true,
    dispose: () => {
      bin.disposeAll();
      keyLight.shadow.map?.dispose();
      keyLight.shadow.map = null;
      keyLight.shadow.mapSize.set(1024, 1024);
      scene.environmentIntensity = 1;
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 3 · SPECULAR OCCLUSION
 * ═══════════════════════════════════════════════════════════════════════════ */

function setupSpecularOcclusion(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, keyLight, hemi, floorGrid } = ctx;
  const bin = createBin();

  scene.background = new THREE.Color(0x050508);
  scene.environmentIntensity = 1.7;
  floorGrid.visible = false;
  keyLight.visible = false;
  keyLight.castShadow = false;
  hemi.visible = false;

  const shared = {
    uPower: { value: 1.4 },
    uSO: { value: 1 },
    uXray: { value: 0 },
  };

  const makeVaultMat = (color: number, metalness: number): THREE.MeshStandardMaterial => {
    const mat = new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.2 });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uPower = shared.uPower;
      shader.uniforms.uSO = shared.uSO;
      shader.uniforms.uXray = shared.uXray;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aAO;\nvarying float vAO;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = aAO;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uPower;\nuniform float uSO;\nuniform float uXray;\nvarying float vAO;'
        )
        .replace(
          '#include <aomap_fragment>',
          /* glsl */ `
          float aoVal = pow(clamp(vAO, 0.02, 1.0), uPower);
          reflectedLight.indirectDiffuse *= aoVal;
          // Lagarde & de Rousiers: computeSpecularOcclusion(NdotV, AO, roughness)
          float dotNV_so = saturate(dot(geometryNormal, geometryViewDir));
          float soMask = clamp(pow(dotNV_so + aoVal, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + aoVal, 0.0, 1.0);
          if (uSO > 0.5) reflectedLight.indirectSpecular *= soMask;
        `
        )
        .replace(
          '#include <opaque_fragment>',
          '#include <opaque_fragment>\nif (uXray > 0.5) gl_FragColor = vec4(mix(vec3(0.03, 0.0, 0.1), vec3(1.0), soMask), 1.0);'
        )
        .replace(
          '#include <tonemapping_fragment>',
          'if (uXray < 0.5) {\n#include <tonemapping_fragment>\n}'
        );
    };
    return mat;
  };

  const wallMat = bin.track(makeVaultMat(0x30343e, 0.55));
  const chromeMat = bin.track(makeVaultMat(0xdde2ea, 1.0));

  const boxes: BoxSpec[] = [
    [0, -0.25, -1.5, 7.4, 0.5, 6.4], // floor
    [0, 3.85, -1.5, 7.4, 0.5, 6.4], // ceiling
    [-3.45, 1.8, -1.5, 0.5, 3.6, 6.4], // left wall
    [3.45, 1.8, -1.5, 0.5, 3.6, 6.4], // right wall
    [0, 1.8, -4.45, 6.4, 3.6, 0.5], // back slab
    [0, 3.4, -0.2, 6.4, 0.4, 0.35], // ceiling beams
    [0, 3.4, -1.6, 6.4, 0.4, 0.35],
    [0, 3.4, -3.0, 6.4, 0.4, 0.35],
    [0, 0.15, -1.2, 2.2, 0.3, 2.2], // dais
    [0, 0.4, -1.2, 1.2, 0.2, 1.2],
    [-2.3, 0.2, -1.0, 0.9, 0.4, 1.6], // side blocks
    [2.3, 0.2, -1.0, 0.9, 0.4, 1.6],
  ];
  for (let i = 0; i < 9; i++) boxes.push([-2.8 + i * 0.7, 1.8, -3.8, 0.5, 3.6, 0.8]); // slotted pilasters
  const packed = packBoxes(boxes);

  for (const spec of boxes) {
    const geo = makeBoxGeo(spec, 0.16);
    attachBake(geo, packed, 16, 1.8);
    const m = bin.mesh(geo, wallMat);
    scene.add(m);
  }
  const addBall = (x: number, y: number, z: number, r: number) => {
    const geo = new THREE.SphereGeometry(r, 48, 32);
    geo.translate(x, y, z);
    attachBake(geo, packed, 16, 1.8);
    scene.add(bin.mesh(geo, chromeMat));
  };
  addBall(0, 1.05, -1.2, 0.55);
  addBall(-2.3, 0.7, -1.0, 0.3);
  addBall(2.3, 0.7, -1.0, 0.3);

  const update = (): string => {
    const { enabled: on, params: p, xray } = ctx.getState();
    const power = p.occlusionPower ?? 1.4;
    const rough = p.roughness ?? 0.2;
    shared.uPower.value = power;
    shared.uSO.value = on ? 1 : 0;
    shared.uXray.value = xray ? 1 : 0;
    wallMat.roughness = rough;
    chromeMat.roughness = rough;
    const blocked = on && power > 0.05;
    return `Crevice Spec Leak ${blocked ? 'BLOCKED' : 'LEAKING'} · Formula Lagarde SO · Roughness ${rough.toFixed(2)}`;
  };

  return {
    update,
    autoOrbit: false,
    dispose: () => {
      bin.disposeAll();
      scene.environmentIntensity = 1;
      keyLight.visible = true;
      hemi.visible = true;
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 4 · BENT NORMALS
 * ═══════════════════════════════════════════════════════════════════════════ */

function setupBentNormals(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, keyLight, hemi, floorGrid, orbit } = ctx;
  const bin = createBin();

  scene.background = new THREE.Color(0x0b0c11);
  scene.environmentIntensity = 0;
  floorGrid.visible = false;
  keyLight.visible = false;
  keyLight.castShadow = false;
  hemi.visible = false;

  const LW = new THREE.Vector3(-0.62, 0.42, 0.66).normalize(); // warm golden window (left)
  const LC = new THREE.Vector3(0.62, 0.5, 0.6).normalize(); // cool cyan sky (right)

  const U = {
    uBent: { value: 1 },
    uXray: { value: 0 },
    uLw: { value: LW },
    uLc: { value: LC },
  };

  const makeMat = (albedo: number) =>
    bin.track(
      new THREE.ShaderMaterial({
        uniforms: { ...U, uAlbedo: { value: new THREE.Color(albedo) } },
        vertexShader: /* glsl */ `
          attribute float aAO;
          attribute vec3 aBent;
          varying vec3 vN;
          varying vec3 vBent;
          varying float vAO;
          void main() {
            vN = normal;
            vBent = aBent;
            vAO = aAO;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vN;
          varying vec3 vBent;
          varying float vAO;
          uniform float uBent;
          uniform float uXray;
          uniform vec3 uLw;
          uniform vec3 uLc;
          uniform vec3 uAlbedo;
          // Environment irradiance: warm window lobe + cool sky lobe + dim ambient
          vec3 envIrr(vec3 n) {
            vec3 warm = vec3(1.0, 0.68, 0.22) * 3.2 * pow(clamp(dot(n, uLw) * 0.5 + 0.5, 0.0, 1.0), 4.0);
            vec3 cool = vec3(0.25, 0.75, 1.0) * 2.8 * pow(clamp(dot(n, uLc) * 0.5 + 0.5, 0.0, 1.0), 4.0);
            vec3 amb = mix(vec3(0.015), vec3(0.04, 0.06, 0.09), n.y * 0.5 + 0.5);
            return warm + cool + amb;
          }
          void main() {
            vec3 N = normalize(vN);
            vec3 Nb = normalize(vBent);
            vec3 Nu = normalize(mix(N, Nb, uBent));
            vec3 col = uAlbedo * envIrr(Nu) * vAO;
            if (uXray > 0.5) col = mix(col, Nu * 0.5 + 0.5, 0.45);
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      })
    );
  const stoneMat = makeMat(0xb9b2a6);
  const floorMat = makeMat(0x8a857c);
  const orbMat = makeMat(0xe6d8c4);

  // Sculpted wall with three deep niches (solid boxes → bake data)
  const boxes: BoxSpec[] = [];
  const wall: BoxSpec[] = [
    [0, 2.1, -1.35, 10.8, 4.2, 0.5], // back slab
    [-4.525, 2.1, -0.55, 1.75, 4.2, 1.1], // outer piers
    [4.525, 2.1, -0.55, 1.75, 4.2, 1.1],
    [-1.35, 2.1, -0.55, 0.8, 4.2, 1.1], // inner piers
    [1.35, 2.1, -0.55, 0.8, 4.2, 1.1],
  ];
  for (const x of [-2.7, 0, 2.7]) {
    wall.push([x, 3.6, -0.55, 1.9, 1.2, 1.1]); // header
    wall.push([x, 0.15, -0.55, 1.9, 0.3, 1.1]); // sill
  }
  const column: BoxSpec = [0, 1.4, -0.5, 0.42, 2.2, 0.42];
  const occluders: BoxSpec[] = [...wall, column, [-2.7, 0.75, -0.6, 0.6, 0.9, 0.6], [2.7, 0.75, -0.6, 0.6, 0.9, 0.6]];
  const floorSpec: BoxSpec = [0, -0.25, 1.0, 14, 0.5, 6];
  occluders.push(floorSpec);
  boxes.push(...occluders);
  const packed = packBoxes(boxes);

  const bakeAndAdd = (geo: THREE.BufferGeometry, mat: THREE.ShaderMaterial) => {
    attachBake(geo, packed, 32, 4);
    const m = bin.mesh(geo, mat);
    scene.add(m);
    return geo;
  };
  const wallGeos: THREE.BufferGeometry[] = [];
  for (const spec of wall) wallGeos.push(bakeAndAdd(makeBoxGeo(spec, 0.2), stoneMat));
  bakeAndAdd(makeBoxGeo(floorSpec, 0.3), floorMat);
  // recessed column + spheres
  const colGeo = new THREE.CylinderGeometry(0.21, 0.21, 2.2, 28, 14);
  colGeo.translate(0, 1.4, -0.5);
  bakeAndAdd(colGeo, orbMat);
  for (const x of [-2.7, 2.7]) {
    const g = new THREE.SphereGeometry(0.45, 40, 28);
    g.translate(x, 0.75, -0.6);
    bakeAndAdd(g, orbMat);
  }

  // Light cards (visible windows)
  const addCard = (dir: THREE.Vector3, color: number) => {
    const m = bin.mesh(
      new THREE.PlaneGeometry(3.2, 4.2),
      new THREE.MeshBasicMaterial({ color, toneMapped: false, side: THREE.DoubleSide })
    );
    m.position.copy(dir).multiplyScalar(11).add(new THREE.Vector3(0, 1.0, 0));
    m.lookAt(0, 1.8, 0);
    scene.add(m);
  };
  addCard(LW, 0xffc864);
  addCard(LC, 0x59d8ff);

  // X-Ray arrows: candidate vertices on the niche back walls with significant tilt
  const backGeo = wallGeos[0];
  const bPos = backGeo.getAttribute('position');
  const bNor = backGeo.getAttribute('normal');
  const bBent = backGeo.getAttribute('aBent');
  const cand: number[] = [];
  for (let v = 0; v < bPos.count; v++) {
    const z = bPos.getZ(v);
    const x = bPos.getX(v);
    const y = bPos.getY(v);
    const inNiche = Math.abs(x + 2.7) < 0.95 || Math.abs(x) < 0.95 || Math.abs(x - 2.7) < 0.95;
    if (bNor.getZ(v) > 0.9 && z > -1.2 && y > 0.35 && y < 2.95 && inNiche) {
      const dot = bNor.getX(v) * bBent.getX(v) + bNor.getY(v) * bBent.getY(v) + bNor.getZ(v) * bBent.getZ(v);
      if (Math.acos(Math.min(1, dot)) > 0.1) cand.push(v);
    }
  }
  const K = Math.min(110, cand.length);
  const picks: number[] = [];
  for (let i = 0; i < K; i++) picks.push(cand[Math.floor((i * cand.length) / K)]);
  const ARROW = 0.38;
  const nLines = new Float32Array(K * 6);
  const bLines = new Float32Array(K * 6);
  const nTips = new Float32Array(K * 3);
  const bTips = new Float32Array(K * 3);
  picks.forEach((v, i) => {
    const px = bPos.getX(v);
    const py = bPos.getY(v);
    const pz = bPos.getZ(v) + 0.01;
    nLines.set([px, py, pz, px + bNor.getX(v) * ARROW, py + bNor.getY(v) * ARROW, pz + bNor.getZ(v) * ARROW], i * 6);
    nTips.set([px + bNor.getX(v) * ARROW, py + bNor.getY(v) * ARROW, pz + bNor.getZ(v) * ARROW], i * 3);
  });
  const arrows = new THREE.Group();
  const mkTips = (arr: Float32Array, color: number) => {
    const g = bin.track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return new THREE.Points(
      g,
      bin.track(new THREE.PointsMaterial({ color, size: 5, sizeAttenuation: false, depthTest: false }))
    );
  };
  const nLineGeo = bin.track(new THREE.BufferGeometry());
  nLineGeo.setAttribute('position', new THREE.BufferAttribute(nLines, 3));
  const nLineObj = new THREE.LineSegments(nLineGeo, bin.track(new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false })));
  const bLineGeo = bin.track(new THREE.BufferGeometry());
  bLineGeo.setAttribute('position', new THREE.BufferAttribute(bLines, 3));
  const bLineObj = new THREE.LineSegments(bLineGeo, bin.track(new THREE.LineBasicMaterial({ color: 0x22d3ee, depthTest: false })));
  const nTipObj = mkTips(nTips, 0xffffff);
  const bTipObj = mkTips(bTips, 0x22d3ee);
  for (const o of [nLineObj, bLineObj, nTipObj, bTipObj]) {
    o.renderOrder = 20;
    o.frustumCulled = false;
    arrows.add(o);
  }
  arrows.visible = false;
  scene.add(arrows);

  // statistics sample (every 7th vertex across all wall geometry)
  const sampleN: number[] = [];
  const sampleB: number[] = [];
  for (const g of wallGeos) {
    const n = g.getAttribute('normal');
    const b = g.getAttribute('aBent');
    for (let v = 0; v < n.count; v += 7) {
      sampleN.push(n.getX(v), n.getY(v), n.getZ(v));
      sampleB.push(b.getX(v), b.getY(v), b.getZ(v));
    }
  }

  let lastS = -1;
  let avgTilt = 0;
  let swayDir = 1;
  const refresh = (s: number) => {
    // arrows
    picks.forEach((v, i) => {
      const nx = bNor.getX(v);
      const ny = bNor.getY(v);
      const nz = bNor.getZ(v);
      let ux = nx + (bBent.getX(v) - nx) * s;
      let uy = ny + (bBent.getY(v) - ny) * s;
      let uz = nz + (bBent.getZ(v) - nz) * s;
      const l = Math.hypot(ux, uy, uz) || 1;
      ux /= l;
      uy /= l;
      uz /= l;
      const px = bPos.getX(v);
      const py = bPos.getY(v);
      const pz = bPos.getZ(v) + 0.01;
      bLines.set([px, py, pz, px + ux * ARROW, py + uy * ARROW, pz + uz * ARROW], i * 6);
      bTips.set([px + ux * ARROW, py + uy * ARROW, pz + uz * ARROW], i * 3);
    });
    (bLineGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (bTipObj.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    // average tilt
    let sum = 0;
    const cnt = sampleN.length / 3;
    for (let i = 0; i < cnt; i++) {
      const nx = sampleN[i * 3];
      const ny = sampleN[i * 3 + 1];
      const nz = sampleN[i * 3 + 2];
      let ux = nx + (sampleB[i * 3] - nx) * s;
      let uy = ny + (sampleB[i * 3 + 1] - ny) * s;
      let uz = nz + (sampleB[i * 3 + 2] - nz) * s;
      const l = Math.hypot(ux, uy, uz) || 1;
      ux /= l;
      uy /= l;
      uz /= l;
      sum += Math.acos(Math.max(-1, Math.min(1, nx * ux + ny * uy + nz * uz)));
    }
    avgTilt = cnt > 0 ? (sum / cnt) * DEG : 0;
  };

  const update = (_t: number, dt: number): string => {
    const { enabled: on, params: p, xray } = ctx.getState();
    const pct = THREE.MathUtils.clamp(p.bentStrength ?? 100, 0, 100);
    const s = on ? pct / 100 : 0;
    U.uBent.value = s;
    U.uXray.value = xray ? 1 : 0;
    arrows.visible = xray;
    // arrows always show the full-strength comparison driven by the slider (even OFF shows 100%)
    const arrowS = on ? s : pct / 100;
    if (Math.abs(arrowS - lastS) > 1e-4) {
      refresh(arrowS);
      lastS = arrowS;
    }
    // gentle camera sway so the niche depth reads in 3D
    if (!orbit.dragging) {
      const off = orbit.theta - Math.PI / 2;
      if (off > 0.55) swayDir = -1;
      else if (off < -0.55) swayDir = 1;
      orbit.theta += swayDir * dt * 0.12;
    }
    const suppressed = on && s >= 0.5;
    return `Bent Influence ${Math.round(s * 100)}% · Avg Tilt ${(on ? avgTilt : 0).toFixed(1)}° · Light Leak ${suppressed ? 'SUPPRESSED' : 'PRESENT'}`;
  };

  return {
    update,
    autoOrbit: false,
    dispose: () => {
      bin.disposeAll();
      scene.environmentIntensity = 1;
      keyLight.visible = true;
      hemi.visible = true;
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 5 · CAPSULE SHADOWS (CHARACTERS)
 * ═══════════════════════════════════════════════════════════════════════════ */

function setupCapsuleShadows(ctx: Diorama3DSceneContext): Diorama3DSceneHooks {
  const { scene, keyLight, hemi, floorGrid } = ctx;
  const bin = createBin();

  const BG = new THREE.Color(0x16181f);
  scene.background = BG;
  floorGrid.visible = false;
  keyLight.castShadow = false;
  keyLight.intensity = 1.4;
  hemi.intensity = 1.1;

  const NCAP = 6;
  const capA = Array.from({ length: NCAP }, () => new THREE.Vector3());
  const capB = Array.from({ length: NCAP }, () => new THREE.Vector3());
  const capR = [0.17, 0.12, 0.06, 0.06, 0.09, 0.09];

  const U = {
    uCapA: { value: capA },
    uCapB: { value: capB },
    uCapR: { value: capR },
    uSoft: { value: 0.5 },
    uInt: { value: 1 },
    uOn: { value: 1 },
    uXray: { value: 0 },
    uBg: { value: BG },
  };

  const floor = bin.mesh(
    new THREE.CircleGeometry(12, 96).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: /* glsl */ `
        varying vec3 vW;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vW;
        uniform vec3 uCapA[6];
        uniform vec3 uCapB[6];
        uniform float uCapR[6];
        uniform float uSoft;
        uniform float uInt;
        uniform float uOn;
        uniform float uXray;
        uniform vec3 uBg;

        // Exact solid-angle (cosine-weighted) occlusion of a sphere — Lagarde & de Rousiers / Quilez
        float sphOcc(vec3 p, vec3 n, vec3 c, float r) {
          vec3 di = c - p;
          float l = length(di);
          float nl = dot(n, di / l);
          float h = l / r;
          float h2 = h * h;
          float k2 = 1.0 - h2 * nl * nl;
          float res = max(0.0, nl) / h2;
          if (k2 > 0.0) {
            float a = clamp(-nl * sqrt((h2 - 1.0) / max(1.0 - nl * nl, 1e-4)), -1.0, 1.0);
            res = nl * acos(a) - sqrt(k2 * (h2 - 1.0));
            res = res / h2 + atan(sqrt(k2 / (h2 - 1.0)));
            res /= 3.141593;
          }
          return clamp(res, 0.0, 1.0);
        }

        float capOcc(vec3 p, vec3 n, vec3 a, vec3 b, float r) {
          vec3 ab = b - a;
          float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
          vec3 q = a + ab * t;
          float d = max(length(q - p), r * 1.001);
          float re = min(r + uSoft * 0.3 * d, d * 0.92);
          re = max(re, r * 0.5);
          return sphOcc(p, n, q, re) * (r / re);
        }

        void main() {
          vec3 n = vec3(0.0, 1.0, 0.0);
          float vis = 1.0;
          for (int i = 0; i < 6; i++) vis *= 1.0 - capOcc(vW, n, uCapA[i], uCapB[i], uCapR[i]);
          float occ = 1.0 - vis;
          vec3 albedo = vec3(0.62, 0.6, 0.58);
          vec3 amb = vec3(0.55, 0.62, 0.78) * 1.1;
          vec3 sun = vec3(0.6, 0.5, 0.4) * 0.45;
          vec3 col = albedo * (amb * (1.0 - clamp(occ * uInt * uOn, 0.0, 1.0)) + sun);
          vec2 g = vW.xz * 0.5;
          vec2 fw = max(fwidth(g), vec2(1e-5));
          vec2 gl = abs(fract(g - 0.5) - 0.5) / fw;
          col *= 1.0 - 0.14 * (1.0 - min(min(gl.x, gl.y), 1.0));
          if (uXray > 0.5) {
            float lv = occ * 8.0;
            float c = 1.0 - smoothstep(0.0, max(fwidth(lv) * 1.5, 1e-4), abs(fract(lv + 0.5) - 0.5));
            col = mix(col, vec3(0.4, 0.2, 1.0) * (0.3 + occ), clamp(occ * 1.5, 0.0, 0.7));
            col = mix(col, vec3(0.2, 0.95, 1.0), c * step(0.02, occ));
          }
          col = mix(col, uBg, smoothstep(6.0, 11.0, length(vW.xz)));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
  );
  scene.add(floor);

  const skin = bin.track(new THREE.MeshStandardMaterial({ color: 0xe9d5b8, roughness: 0.55, metalness: 0 }));
  const wire = bin.track(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
      depthTest: false,
    })
  );
  const lengths = capR.map((_r, i) => (i === 0 ? 0.45 : i === 1 ? 0.04 : i < 4 ? 0.55 : 0.78));
  const bodyMeshes: THREE.Mesh[] = [];
  const proxyMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < NCAP; i++) {
    const body = bin.mesh(new THREE.CapsuleGeometry(capR[i], lengths[i], 6, 20), skin);
    scene.add(body);
    bodyMeshes.push(body);
    const proxy = new THREE.Mesh(bin.track(new THREE.CapsuleGeometry(capR[i] * 1.04, lengths[i], 6, 12)), wire);
    proxy.renderOrder = 30;
    proxy.visible = false;
    scene.add(proxy);
    proxyMeshes.push(proxy);
  }

  const L = 0.78;
  const FWD = new THREE.Vector3();
  const SIDE = new THREE.Vector3();
  const UPV = new THREE.Vector3(0, 1, 0);
  const P = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const dirV = new THREE.Vector3();

  const toWorld = (out: THREE.Vector3, lx: number, ly: number, lz: number) =>
    out.copy(P).addScaledVector(SIDE, lx).addScaledVector(UPV, ly).addScaledVector(FWD, lz);

  const animate = (t: number) => {
    const phi = t * 4.2;
    const psi = t * 0.59;
    const R = 1.7;
    P.set(Math.cos(psi) * R, 0, Math.sin(psi) * R);
    FWD.set(-Math.sin(psi), 0, Math.cos(psi));
    SIDE.set(FWD.z, 0, -FWD.x);
    const swing = 0.5 * Math.sin(phi);
    const hipY = capR[4] + L * Math.cos(0.5 * Math.abs(Math.sin(phi)));
    // torso
    toWorld(capA[0], 0, hipY + 0.05, 0);
    toWorld(capB[0], 0, hipY + 0.5, 0);
    // head
    toWorld(capA[1], 0, hipY + 0.81, 0.02);
    toWorld(capB[1], 0, hipY + 0.85, 0.02);
    // arms swing opposite to the same-side leg
    const shY = hipY + 0.46;
    toWorld(capA[2], 0.27, shY, 0);
    toWorld(capB[2], 0.27, shY - 0.55 * Math.cos(-swing * 1.1), 0.55 * Math.sin(-swing * 1.1));
    toWorld(capA[3], -0.27, shY, 0);
    toWorld(capB[3], -0.27, shY - 0.55 * Math.cos(swing * 1.1), 0.55 * Math.sin(swing * 1.1));
    // legs
    toWorld(capA[4], 0.1, hipY, 0);
    toWorld(capB[4], 0.1, hipY - L * Math.cos(swing), L * Math.sin(swing));
    toWorld(capA[5], -0.1, hipY, 0);
    toWorld(capB[5], -0.1, hipY - L * Math.cos(-swing), L * Math.sin(-swing));

    for (let i = 0; i < NCAP; i++) {
      tmp.copy(capA[i]).add(capB[i]).multiplyScalar(0.5);
      dirV.copy(capB[i]).sub(capA[i]);
      const len = dirV.length();
      if (len > 1e-5) dirV.multiplyScalar(1 / len);
      else dirV.set(0, 1, 0);
      for (const m of [bodyMeshes[i], proxyMeshes[i]]) {
        m.position.copy(tmp);
        m.quaternion.setFromUnitVectors(yAxis, dirV);
      }
    }
  };

  const update = (t: number): string => {
    const { enabled: on, params: p, xray } = ctx.getState();
    const soft = p.softness ?? 0.5;
    const inten = p.intensity ?? 1;
    animate(t);
    U.uSoft.value = soft;
    U.uInt.value = inten;
    U.uOn.value = on ? 1 : 0;
    U.uXray.value = xray ? 1 : 0;
    for (const m of proxyMeshes) m.visible = xray;
    return on
      ? `Shadow Capsules 6 · Cone Softness ${soft.toFixed(2)} · Cost 0.08 ms Analytic`
      : `Shadow Capsules 0 (disabled) · Cone Softness ${soft.toFixed(2)} · Cost 0.00 ms`;
  };

  return {
    update,
    autoOrbit: false,
    dispose: () => {
      bin.disposeAll();
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Registration
 * ═══════════════════════════════════════════════════════════════════════════ */

registerDiorama3DScene('virtual-shadow-maps', {
  meta: {
    code: 'SCENE · VIRTUAL SHADOWS',
    title: 'THE SUNLIT PLAZA',
    hint: 'Toggle OFF to see railing shadows break into blocks — X-Ray reveals the 128×128 virtual page grid',
    accent: ACCENT,
  },
  orbit: { radius: 12, targetY: 2.4, theta: Math.PI / 2 + 0.35, phi: 1.35 },
  setup: setupVirtualShadows,
});

registerDiorama3DScene('ray-traced-shadows', {
  meta: {
    code: 'SCENE · RAY-TRACED SHADOWS',
    title: 'AREA-LIGHT STUDIO',
    hint: 'Slide the sun radius to widen penumbrae — contact points stay razor sharp with zero acne',
    accent: ACCENT,
  },
  orbit: { radius: 8.5, targetY: 1.4, theta: 1.1, phi: 1.05 },
  setup: setupRayTracedShadows,
});

registerDiorama3DScene('specular-occlusion', {
  meta: {
    code: 'SCENE · SPECULAR OCCLUSION',
    title: 'THE MECHANICAL VAULT',
    hint: 'Toggle OFF to spot glowing reflections leaking inside the dark slots — drag to look inside',
    accent: ACCENT,
  },
  orbit: { radius: 9.5, targetY: 1.8, theta: Math.PI / 2 + 0.12, phi: 1.4 },
  setup: setupSpecularOcclusion,
});

registerDiorama3DScene('bent-normals', {
  meta: {
    code: 'SCENE · BENT NORMALS',
    title: 'THE TWO-LIGHT ALCOVE',
    hint: 'Toggle OFF to see window light leak through walls — X-Ray compares N (white) with N_bent (cyan)',
    accent: ACCENT,
  },
  orbit: { radius: 11, targetY: 1.9, theta: Math.PI / 2, phi: 1.3 },
  setup: setupBentNormals,
});

registerDiorama3DScene('capsule-shadows-characters', {
  meta: {
    code: 'SCENE · CAPSULE SHADOWS',
    title: 'THE GROUNDED WALKER',
    hint: 'Toggle OFF to watch the figure float — X-Ray shows the 6-capsule proxy rig and occlusion contours',
    accent: ACCENT,
  },
  orbit: { radius: 7.5, targetY: 0.9, theta: 0.9, phi: 1.15 },
  setup: setupCapsuleShadows,
});
