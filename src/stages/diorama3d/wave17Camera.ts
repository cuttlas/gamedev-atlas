import * as THREE from 'three';
import { registerDiorama3DScene } from './registry';
import type { Diorama3DSceneContext, Diorama3DSceneHooks } from './registry';

/**
 * Wave 17 — World 03 · 3D Camera & Temporal (final five).
 * Self-contained scenes (registered via the modular registry) that each own their render targets /
 * materials / textures and release them in `hooks.dispose()`.
 */

const ACCENT = '#6366F1';

// ───────────────────────────── shared helpers ─────────────────────────────

const FSQ_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Appended to the last pass: renderer tone mapping + output colour space (same as a direct render). */
const TONE_OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Karis-style reversible range compression so HDR highlights can't dominate temporal history. */
const COMPRESS_GLSL = /* glsl */ `
  vec3 compressHDR(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
  vec3 expandHDR(vec3 c) { return c / (1.0 - min(max(c.r, max(c.g, c.b)), 0.995)); }
`;

/** Black → red → yellow "heat" ramp used by the flicker / variance X-Ray views. */
const HEAT_GLSL = /* glsl */ `
  vec3 heatRY(float t) {
    t = clamp(t, 0.0, 1.0);
    vec3 r = vec3(1.0, 0.05, 0.0);
    return t < 0.5 ? mix(vec3(0.0), r, t * 2.0) : mix(r, vec3(1.0, 0.95, 0.15), t * 2.0 - 1.0);
  }
`;

/** Catmull-Rom history fetch (5 bilinear taps); needs `tHist` and `uTexel` in the host shader. */
const HIST_CR_GLSL = /* glsl */ `
  vec3 histCR(vec2 uv) {
    vec2 pos = uv / uTexel;
    vec2 c = floor(pos - 0.5) + 0.5;
    vec2 f = pos - c;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
    vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
    vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
    vec2 w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2;
    vec2 t12 = w2 / w12;
    vec2 p0 = (c - 1.0) * uTexel;
    vec2 p3 = (c + 2.0) * uTexel;
    vec2 p12 = (c + t12) * uTexel;
    vec3 r = vec3(0.0);
    r += texture2D(tHist, vec2(p12.x, p0.y)).rgb * (w12.x * w0.y);
    r += texture2D(tHist, vec2(p0.x, p12.y)).rgb * (w0.x * w12.y);
    r += texture2D(tHist, vec2(p12.x, p12.y)).rgb * (w12.x * w12.y);
    r += texture2D(tHist, vec2(p3.x, p12.y)).rgb * (w3.x * w12.y);
    r += texture2D(tHist, vec2(p12.x, p3.y)).rgb * (w12.x * w3.y);
    return max(r, 0.0);
  }
`;

function createPass(renderer: THREE.WebGLRenderer) {
  const passScene = new THREE.Scene();
  const passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  passScene.add(quad);
  return {
    run(material: THREE.Material, target: THREE.WebGLRenderTarget | null) {
      quad.material = material;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(passScene, passCam);
      renderer.setRenderTarget(null);
    },
    dispose() {
      quad.geometry.dispose();
    },
  };
}

type Pass = ReturnType<typeof createPass>;

interface RTOpts {
  depth?: boolean;
  depthTex?: boolean;
  type?: THREE.TextureDataType;
  nearest?: boolean;
}

function makeRT(w: number, h: number, o: RTOpts = {}) {
  const W = Math.max(1, Math.floor(w));
  const H = Math.max(1, Math.floor(h));
  const f = o.nearest ? THREE.NearestFilter : THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(W, H, {
    type: o.type ?? THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: f,
    magFilter: f,
    depthBuffer: !!(o.depth || o.depthTex),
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

interface Hud {
  mesh: THREE.Mesh;
  g: CanvasRenderingContext2D | null;
  W: number;
  H: number;
  commit: () => void;
  dispose: () => void;
}

/** Canvas-backed screen-space panel for the overlay pass. */
function createHud(w: number, h: number, px = 640): Hud {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = Math.round((px * h) / w);
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(w, h);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.renderOrder = 10;
  return {
    mesh,
    g,
    W: canvas.width,
    H: canvas.height,
    commit: () => {
      tex.needsUpdate = true;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

function hudFrame(hud: Hud, title: string, color = ACCENT) {
  const g = hud.g;
  if (!g) return;
  g.clearRect(0, 0, hud.W, hud.H);
  g.fillStyle = 'rgba(5,5,9,0.86)';
  g.fillRect(0, 0, hud.W, hud.H);
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, hud.W - 3, hud.H - 3);
  g.fillStyle = color;
  g.textBaseline = 'middle';
  g.font = 'bold 26px ui-monospace, Menlo, Consolas, monospace';
  g.fillText(title, 18, 30);
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

/** Small gradient legend panel (title + colour ramp + two end labels). */
function drawRampLegend(hud: Hud, title: string, stops: string[], left: string, right: string) {
  const g = hud.g;
  hudFrame(hud, title);
  if (g) {
    const grad = g.createLinearGradient(20, 0, hud.W - 20, 0);
    stops.forEach((s, i) => grad.addColorStop(i / (stops.length - 1), s));
    g.fillStyle = grad;
    g.fillRect(20, 62, hud.W - 40, 34);
    g.fillStyle = '#c9c9d6';
    g.font = `20px ${MONO}`;
    g.fillText(left, 20, 122);
    const tw = g.measureText(right).width;
    g.fillText(right, hud.W - 20 - tw, 122);
  }
  hud.commit();
}

function prepLights(c: Diorama3DSceneContext, opts: { key?: number; hemi?: number; shadowSize?: number; shadowRange?: number } = {}) {
  c.hemi.intensity = opts.hemi ?? 0.55;
  c.keyLight.intensity = opts.key ?? 2.2;
  const r = opts.shadowRange ?? 9;
  const cam = c.keyLight.shadow.camera;
  cam.left = -r;
  cam.right = r;
  cam.top = r;
  cam.bottom = -r;
  cam.far = 40;
  cam.updateProjectionMatrix();
  c.keyLight.shadow.mapSize.set(opts.shadowSize ?? 1024, opts.shadowSize ?? 1024);
}

/** Collects disposables so every scene releases geometry / materials / textures in `dispose()`. */
function createBin() {
  const items: Array<{ dispose: () => void }> = [];
  return {
    add<T extends { dispose: () => void }>(x: T): T {
      items.push(x);
      return x;
    },
    disposeAll() {
      items.forEach((i) => i.dispose());
      items.length = 0;
    },
  };
}

function std(color: number, rough = 0.5, metal = 0, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
}

const halton = (index: number, base: number) => {
  let f = 1;
  let r = 0;
  let i = index;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
};
const HALTON_N = 8;

/**
 * GPU → CPU telemetry probe: a tiny 8×8 byte target that averages `probeFn(uv)` over the screen
 * (8×8 taps per cell). Read back every few frames and smoothed — cheap enough for live readouts.
 */
function createProbe(
  renderer: THREE.WebGLRenderer,
  pass: Pass,
  o: { uniforms: Record<string, THREE.IUniform>; decl: string; fn: string; gain: number }
) {
  const rt = new THREE.WebGLRenderTarget(8, 8, {
    type: THREE.UnsignedByteType,
    format: THREE.RGBAFormat,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: false,
  });
  const mat = postMat(
    o.uniforms,
    /* glsl */ `
      varying vec2 vUv;
      ${o.decl}
      float probeFn(vec2 uv) { ${o.fn} }
      void main() {
        float acc = 0.0;
        for (int j = 0; j < 8; j++) for (int i = 0; i < 8; i++) {
          vec2 uv = (floor(vUv * 8.0) + (vec2(float(i), float(j)) + 0.5) / 8.0) / 8.0;
          acc += probeFn(uv);
        }
        gl_FragColor = vec4(clamp(acc / 64.0 * ${o.gain.toFixed(3)}, 0.0, 1.0), 0.0, 0.0, 1.0);
      }
    `
  );
  const buf = new Uint8Array(8 * 8 * 4);
  let tick = 0;
  let primed = false;
  const probe = {
    value: 0,
    update(every = 8) {
      tick += 1;
      if (tick % every !== 0) return;
      pass.run(mat, rt);
      renderer.readRenderTargetPixels(rt, 0, 0, 8, 8, buf);
      let s = 0;
      for (let i = 0; i < 64; i++) s += buf[i * 4];
      const m = s / 64 / 255 / o.gain;
      probe.value = primed ? probe.value * 0.7 + m * 0.3 : m;
      primed = true;
    },
    reset() {
      primed = false;
      tick = 0;
    },
    dispose() {
      rt.dispose();
      mat.dispose();
    },
  };
  return probe;
}

function makeCanvasTex(
  bin: ReturnType<typeof createBin>,
  size: number,
  draw: (g: CanvasRenderingContext2D, s: number) => void,
  opts: { repeat?: [number, number]; mip?: boolean; aniso?: number; srgb?: boolean } = {}
) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  if (g) draw(g, size);
  const tex = bin.add(new THREE.CanvasTexture(cv));
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  if (opts.mip === false) {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
  }
  tex.anisotropy = opts.aniso ?? 4;
  return tex;
}

// ───────────────────────────── 1 · Image stability ─────────────────────────────

registerDiorama3DScene('image-stability', {
  meta: {
    code: 'SCENE · IMAGE STABILITY',
    title: 'BLINDS & FENCE COURTYARD',
    hint: 'The camera glides past hair-fine blinds, fence posts and chrome trims — OFF: crawl & moiré buzz; ON: calm. X-Ray paints |curr − prev| × 6 flicker',
    accent: ACCENT,
  },
  orbit: { radius: 11, targetY: 2.4, theta: Math.PI / 2, phi: 1.42 },
  setup(c): Diorama3DSceneHooks {
    const { scene, camera, renderer, orbit, floorGrid } = c;
    const bin = createBin();
    prepLights(c, { key: 2.4, hemi: 0.85, shadowRange: 12 });
    floorGrid.visible = false;
    camera.fov = 38;
    camera.updateProjectionMatrix();

    const wallMat = bin.add(std(0xd8c9ad, 0.9));
    const glowMat = bin.add(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 1.4) }));
    const slatMat = bin.add(std(0xe9e6df, 0.45, 0.2));
    const trimMat = bin.add(std(0xdfe6ee, 0.12, 1.0));
    const fenceMat = bin.add(std(0x23262e, 0.5, 0.8));

    // Un-mipmapped pavers: deliberately aliasing-prone ground detail
    const paverTex = makeCanvasTex(
      bin,
      128,
      (g, s) => {
        g.fillStyle = '#7b7f8a';
        g.fillRect(0, 0, s, s);
        g.fillStyle = '#2a2d36';
        g.fillRect(0, 0, s, 2);
        g.fillRect(0, 0, 2, s);
        g.fillRect(0, s / 2, s, 1);
      },
      { repeat: [60, 36], mip: false, aniso: 1 }
    );
    const floor = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(40, 24)), bin.add(new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.8 })));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -4);
    scene.add(floor);

    const wall = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(40, 9)), wallMat);
    wall.position.set(0, 4.5, -6);
    scene.add(wall);

    // Windows with hair-fine tilted blinds, glowing backing and thin specular trims
    const winX = [-7.2, -3.6, 0, 3.6, 7.2];
    const WIN_W = 1.9;
    const WIN_H = 2.8;
    const WIN_Y = 2.9;
    const PITCH = 0.021;
    const slatsPer = Math.floor(WIN_H / PITCH);
    const boxGeo = bin.add(new THREE.BoxGeometry(1, 1, 1));
    const slats = bin.add(new THREE.InstancedMesh(boxGeo, slatMat, winX.length * slatsPer));
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.5);
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    let n = 0;
    const glowGeo = bin.add(new THREE.PlaneGeometry(WIN_W, WIN_H));
    const qI = new THREE.Quaternion();
    const addBox = (x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(boxGeo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      scene.add(m);
    };
    winX.forEach((wx) => {
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.position.set(wx, WIN_Y, -5.97);
      scene.add(glow);
      for (let k = 0; k < slatsPer; k++) {
        pos.set(wx, WIN_Y - WIN_H / 2 + 0.01 + k * PITCH, -5.9);
        scl.set(WIN_W - 0.02, 0.0065, 0.04);
        m4.compose(pos, q, scl);
        slats.setMatrixAt(n++, m4);
      }
      // frame + thin mullions
      addBox(wx, WIN_Y + WIN_H / 2 + 0.03, -5.88, WIN_W + 0.16, 0.06, 0.1, trimMat);
      addBox(wx, WIN_Y - WIN_H / 2 - 0.03, -5.88, WIN_W + 0.16, 0.06, 0.1, trimMat);
      addBox(wx - WIN_W / 2 - 0.03, WIN_Y, -5.88, 0.06, WIN_H + 0.12, 0.1, trimMat);
      addBox(wx + WIN_W / 2 + 0.03, WIN_Y, -5.88, 0.06, WIN_H + 0.12, 0.1, trimMat);
      for (let k = 1; k < 4; k++) addBox(wx, WIN_Y - WIN_H / 2 + (k * WIN_H) / 4, -5.86, WIN_W, 0.012, 0.05, trimMat);
      addBox(wx, WIN_Y, -5.86, 0.012, WIN_H, 0.05, trimMat);
    });
    slats.instanceMatrix.needsUpdate = true;
    slats.frustumCulled = false;
    scene.add(slats);

    // Fence posts (two depth layers) + rails
    const buildFence = (z: number, pitch: number, thick: number, h: number, x0: number, x1: number) => {
      const count = Math.floor((x1 - x0) / pitch) + 1;
      const posts = bin.add(new THREE.InstancedMesh(boxGeo, fenceMat, count));
      for (let i = 0; i < count; i++) {
        pos.set(x0 + i * pitch, h / 2, z);
        scl.set(thick, h, thick);
        m4.compose(pos, qI, scl);
        posts.setMatrixAt(i, m4);
      }
      posts.instanceMatrix.needsUpdate = true;
      posts.frustumCulled = false;
      scene.add(posts);
      addBox((x0 + x1) / 2, h * 0.82, z, x1 - x0, 0.018, 0.018, fenceMat);
      addBox((x0 + x1) / 2, h * 0.3, z, x1 - x0, 0.018, 0.018, fenceMat);
    };
    buildFence(-1.8, 0.26, 0.035, 1.5, -10, 10);
    buildFence(-3.7, 0.17, 0.022, 1.2, -11, 11);

    const hud = createHud(1.0, 0.24, 560);
    drawRampLegend(hud, 'FLICKER  |curr − prev| × 6', ['#000000', '#f20d00', '#f2f226'], 'calm', 'strobing');
    const overlay = new THREE.Scene();
    overlay.add(hud.mesh);

    // ── temporal state ──
    const pass = createPass(renderer);
    let sceneRT = makeRT(2, 2, { depthTex: true });
    let hist: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [makeRT(2, 2), makeRT(2, 2)];
    let readIdx = 0;
    let histValid = false;
    let frameCount = 0;
    let lastOn = true;
    const prevVP = new THREE.Matrix4();
    const currVP = new THREE.Matrix4();
    const invCurrVP = new THREE.Matrix4();
    const viewInv = new THREE.Matrix4();

    const resolveMat = postMat(
      {
        tCurr: { value: sceneRT.texture },
        tHist: { value: hist[0].texture },
        tDepth: { value: sceneRT.depthTexture },
        uInvCurrVP: { value: invCurrVP },
        uPrevVP: { value: prevVP },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uBlend: { value: 0.85 },
        uValid: { value: 0 },
        uOn: { value: 1 },
      },
      /* glsl */ `
        uniform sampler2D tCurr; uniform sampler2D tHist; uniform sampler2D tDepth;
        uniform mat4 uInvCurrVP; uniform mat4 uPrevVP; uniform vec2 uTexel;
        uniform float uBlend; uniform float uValid; uniform float uOn;
        varying vec2 vUv;
        ${COMPRESS_GLSL}
        ${HIST_CR_GLSL}
        void main() {
          float d = 1.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) d = min(d, texture2D(tDepth, vUv + vec2(float(x), float(y)) * uTexel).r);
          vec4 w = uInvCurrVP * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
          w /= w.w;
          vec4 pc = uPrevVP * w;
          vec2 puv = pc.xy / pc.w * 0.5 + 0.5;

          vec3 raw = compressHDR(texture2D(tCurr, vUv).rgb);
          vec3 mn = vec3(1e5); vec3 mx = vec3(-1e5); vec3 acc = vec3(0.0); float ws = 0.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec3 s = compressHDR(texture2D(tCurr, vUv + vec2(float(x), float(y)) * uTexel).rgb);
            mn = min(mn, s); mx = max(mx, s);
            float wt = (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0);   // tent pre-filter
            acc += s * wt; ws += wt;
          }
          vec3 cur = mix(raw, acc / ws, uOn * 0.8);
          vec3 h = histCR(puv);
          float inside = step(0.0, puv.x) * step(puv.x, 1.0) * step(0.0, puv.y) * step(puv.y, 1.0);
          vec3 hc = clamp(h, mn, mx);
          vec3 res = mix(cur, hc, uBlend * uValid * inside * uOn);
          float f = length(res - h) * uValid * inside;
          gl_FragColor = vec4(res, f);
        }
      `
    );
    const showMat = postMat(
      { tTex: { value: hist[0].texture }, uXray: { value: 0 } },
      /* glsl */ `
        uniform sampler2D tTex; uniform float uXray;
        varying vec2 vUv;
        ${COMPRESS_GLSL}
        ${HEAT_GLSL}
        void main() {
          vec4 s = texture2D(tTex, vUv);
          vec3 col = expandHDR(s.rgb);
          if (uXray > 0.5) {
            float f = clamp(s.a * 6.0, 0.0, 1.0);
            col = mix(col * 0.32, heatRY(f) * 1.7, smoothstep(0.02, 0.5, f));
          }
          gl_FragColor = vec4(col, 1.0);
          ${TONE_OUT}
        }
      `,
      true
    );
    const flickU = { tFlick: { value: hist[0].texture as THREE.Texture } };
    const flick = createProbe(renderer, pass, { uniforms: flickU, decl: 'uniform sampler2D tFlick;', fn: 'return texture2D(tFlick, uv).a;', gain: 6 });

    const th0 = orbit.theta;
    const ph0 = orbit.phi;
    let phase = 0;
    return {
      autoOrbit: false,
      overlayScene: overlay,
      layoutOverlay: (aspect) => hud.mesh.position.set(aspect - 0.56, -0.8, 0),
      placeCamera: () => {
        orbit.theta = clamp(orbit.theta, th0 - 0.25, th0 + 0.25);
        orbit.phi = clamp(orbit.phi, ph0 - 0.2, ph0 + 0.2);
        const dx = Math.sin(phase) * 3.2; // slow lateral glide past the courtyard
        camera.position.set(
          Math.sin(orbit.phi) * Math.cos(orbit.theta) * orbit.radius + dx,
          Math.cos(orbit.phi) * orbit.radius + orbit.targetY,
          Math.sin(orbit.phi) * Math.sin(orbit.theta) * orbit.radius
        );
        camera.lookAt(dx * 0.45, orbit.targetY, -2);
      },
      resizePost: (pw, ph) => {
        disposeRT(sceneRT);
        disposeRT(hist[0]);
        disposeRT(hist[1]);
        sceneRT = makeRT(pw, ph, { depthTex: true });
        hist = [makeRT(pw, ph), makeRT(pw, ph)];
        resolveMat.uniforms.tCurr.value = sceneRT.texture;
        resolveMat.uniforms.tDepth.value = sceneRT.depthTexture;
        resolveMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
        histValid = false;
        flick.reset();
      },
      renderFrame: () => {
        const st = c.getState();
        const on = st.enabled;
        if (on !== lastOn) {
          histValid = false;
          lastOn = on;
          flick.reset();
        }
        camera.updateMatrixWorld(true);
        viewInv.copy(camera.matrixWorld).invert();
        currVP.multiplyMatrices(camera.projectionMatrix, viewInv);
        invCurrVP.copy(currVP).invert();

        const W = sceneRT.width;
        const H = sceneRT.height;
        const idx = frameCount % HALTON_N;
        if (on) camera.setViewOffset(W, H, halton(idx + 1, 2) - 0.5, halton(idx + 1, 3) - 0.5, W, H);
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        camera.clearViewOffset();

        const writeIdx = 1 - readIdx;
        resolveMat.uniforms.tHist.value = hist[readIdx].texture;
        resolveMat.uniforms.uBlend.value = st.params.stabilityBlend ?? 0.85;
        resolveMat.uniforms.uValid.value = histValid ? 1 : 0;
        resolveMat.uniforms.uOn.value = on ? 1 : 0;
        pass.run(resolveMat, hist[writeIdx]);
        showMat.uniforms.tTex.value = hist[writeIdx].texture;
        showMat.uniforms.uXray.value = st.xray ? 1 : 0;
        pass.run(showMat, null);

        flickU.tFlick.value = hist[writeIdx].texture;
        flick.update(8);

        prevVP.copy(currVP);
        histValid = true;
        readIdx = writeIdx;
        frameCount += 1;
        hud.mesh.visible = st.xray;
      },
      update: (_t, dt) => {
        const st = c.getState();
        phase += dt * 0.55 * (st.params.panSpeed ?? 1);
        const mean = flick.value;
        const calm = clamp(1 - mean / 0.1, 0, 1);
        return `Temporal Variance ${(mean * mean).toExponential(1)} · Calmness ${Math.round(calm * 100)}% · Mode ${st.enabled ? 'STABILIZED' : 'CRAWLING'}`;
      },
      dispose: () => {
        camera.clearViewOffset();
        pass.dispose();
        disposeRT(sceneRT);
        disposeRT(hist[0]);
        disposeRT(hist[1]);
        resolveMat.dispose();
        showMat.dispose();
        flick.dispose();
        hud.dispose();
        bin.disposeAll();
      },
    };
  },
});

// ───────────────────────────── 2 · TAAU temporal upscaling ─────────────────────────────

registerDiorama3DScene('taau-temporal-upscaling', {
  meta: {
    code: 'SCENE · TAAU',
    title: 'ENGRAVED SCI-FI MONUMENT',
    hint: 'Scene renders at a low internal scale. OFF: bilinear stretch (blurry, blocky); ON: jittered samples accumulate into a full-res history. X-Ray splits RAW vs TAAU',
    accent: ACCENT,
  },
  orbit: { radius: 12.5, targetY: 3.1, theta: 1.0, phi: 1.3 },
  setup(c): Diorama3DSceneHooks {
    const { scene, camera, renderer, orbit, floorGrid } = c;
    const bin = createBin();
    prepLights(c, { key: 2.6, hemi: 0.7, shadowRange: 12 });
    floorGrid.visible = false;
    camera.fov = 38;
    camera.updateProjectionMatrix();

    const checkTex = makeCanvasTex(
      bin,
      256,
      (g, s) => {
        g.fillStyle = '#d9dde6';
        g.fillRect(0, 0, s, s);
        g.fillStyle = '#1b1e29';
        g.fillRect(0, 0, s / 2, s / 2);
        g.fillRect(s / 2, s / 2, s / 2, s / 2);
      },
      { repeat: [60, 60], aniso: 8 }
    );
    const floor = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(30, 30)), bin.add(new THREE.MeshStandardMaterial({ map: checkTex, roughness: 0.55, metalness: 0.15 })));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // Fine geometric engraving (diamonds, radial ticks, micro grid) + glowing cyan lines
    const engrave = (glow: boolean) => (g: CanvasRenderingContext2D, s: number) => {
      g.fillStyle = glow ? '#000000' : '#3a3f4f';
      g.fillRect(0, 0, s, s);
      g.strokeStyle = glow ? '#31e6ff' : '#14161f';
      g.lineWidth = glow ? 2 : 3;
      for (let i = 1; i <= 14; i++) {
        const r = (i / 14) * (s / 2);
        g.beginPath();
        g.moveTo(s / 2, s / 2 - r);
        g.lineTo(s / 2 + r, s / 2);
        g.lineTo(s / 2, s / 2 + r);
        g.lineTo(s / 2 - r, s / 2);
        g.closePath();
        g.stroke();
      }
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        g.beginPath();
        g.moveTo(s / 2 + Math.cos(a) * s * 0.06, s / 2 + Math.sin(a) * s * 0.06);
        g.lineTo(s / 2 + Math.cos(a) * s * 0.5, s / 2 + Math.sin(a) * s * 0.5);
        g.stroke();
      }
      g.lineWidth = 1;
      for (let i = 0; i <= s; i += 16) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, s);
        g.moveTo(0, i);
        g.lineTo(s, i);
        g.stroke();
      }
    };
    const engTex = makeCanvasTex(bin, 1024, engrave(false), { aniso: 8 });
    const engGlow = makeCanvasTex(bin, 1024, engrave(true), { aniso: 8 });
    const monoMat = bin.add(
      new THREE.MeshStandardMaterial({ map: engTex, emissiveMap: engGlow, emissive: new THREE.Color(0.6, 1.4, 1.8), roughness: 0.35, metalness: 0.7 })
    );
    const steel = bin.add(std(0x80889a, 0.3, 0.95));

    const monument = new THREE.Group();
    const tiers = [
      [5.2, 0.35],
      [4.0, 0.35],
      [2.9, 0.35],
    ];
    let y = 0;
    tiers.forEach(([w, h]) => {
      const t = new THREE.Mesh(bin.add(new THREE.BoxGeometry(w, h, w)), monoMat);
      t.position.y = y + h / 2;
      monument.add(t);
      y += h;
    });
    const obelisk = new THREE.Mesh(bin.add(new THREE.CylinderGeometry(0.55, 1.15, 5.6, 4, 1)), monoMat);
    obelisk.rotation.y = Math.PI / 4;
    obelisk.position.y = y + 2.8;
    monument.add(obelisk);
    const capY = y + 5.6;
    const cap = new THREE.Mesh(bin.add(new THREE.ConeGeometry(0.55, 0.8, 4)), steel);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = capY + 0.4;
    monument.add(cap);
    // glowing thin rings
    const ringMat = bin.add(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.0, 2.8) }));
    [1.7, 2.9, 4.2].forEach((hh, i) => {
      const r = new THREE.Mesh(bin.add(new THREE.TorusGeometry(1.3 + i * 0.12 - hh * 0.05, 0.018, 8, 128)), ringMat);
      r.rotation.x = Math.PI / 2;
      r.position.y = y + hh;
      monument.add(r);
    });
    // hair-thin antennas
    const antGeo = bin.add(new THREE.CylinderGeometry(0.011, 0.011, 1, 6));
    const tipGeo = bin.add(new THREE.SphereGeometry(0.035, 10, 8));
    const tipMat = bin.add(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 0.6, 0.5) }));
    const ants: Array<[number, number, number, number]> = [
      [0, capY + 0.8, 0, 3.2],
      [0.4, capY + 0.2, 0.1, 2.0],
      [-0.35, capY + 0.1, -0.2, 2.4],
      [2.0, y, 2.0, 2.6],
      [-2.0, y, 2.0, 3.0],
      [2.0, y, -2.0, 3.4],
      [-2.0, y, -2.0, 2.2],
    ];
    ants.forEach(([ax, ay, az, len]) => {
      const a = new THREE.Mesh(antGeo, steel);
      a.scale.y = len;
      a.position.set(ax, ay + len / 2, az);
      monument.add(a);
      const tip = new THREE.Mesh(tipGeo, tipMat);
      tip.position.set(ax, ay + len, az);
      monument.add(tip);
    });
    scene.add(monument);

    // ── TAAU state ──
    const pass = createPass(renderer);
    let outW = 2;
    let outH = 2;
    let lowPct = -1;
    let lowRT = makeRT(2, 2, { depthTex: true });
    let hist: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [makeRT(2, 2), makeRT(2, 2)];
    let readIdx = 0;
    let histValid = false;
    let frameCount = 0;
    let lastRecon = true;
    const prevVP = new THREE.Matrix4();
    const currVP = new THREE.Matrix4();
    const invCurrVP = new THREE.Matrix4();
    const viewInv = new THREE.Matrix4();

    const resolveMat = postMat(
      {
        tLow: { value: lowRT.texture },
        tDepth: { value: lowRT.depthTexture },
        tHist: { value: hist[0].texture },
        uInvCurrVP: { value: invCurrVP },
        uPrevVP: { value: prevVP },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uLowTexel: { value: new THREE.Vector2(1, 1) },
        uJit: { value: new THREE.Vector2(0, 0) },
        uValid: { value: 0 },
      },
      /* glsl */ `
        uniform sampler2D tLow; uniform sampler2D tDepth; uniform sampler2D tHist;
        uniform mat4 uInvCurrVP; uniform mat4 uPrevVP;
        uniform vec2 uTexel; uniform vec2 uLowTexel; uniform vec2 uJit; uniform float uValid;
        varying vec2 vUv;
        ${COMPRESS_GLSL}
        ${HIST_CR_GLSL}
        void main() {
          // 1. gather the jittered low-res samples around this output pixel
          vec2 lowPos = vUv / uLowTexel;
          vec2 ni = floor(lowPos - uJit + 0.5);
          vec3 acc = vec3(0.0); float ws = 0.0;
          vec3 mn = vec3(1e5); vec3 mx = vec3(-1e5);
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 idx = ni + vec2(float(x), float(y));
            vec2 center = idx + 0.5 + uJit;          // where this sample really sits on screen
            vec2 dd = lowPos - center;
            float w = exp(-3.1 * dot(dd, dd));
            vec3 s = compressHDR(texture2D(tLow, (idx + 0.5) * uLowTexel).rgb);
            acc += s * w; ws += w;
            mn = min(mn, s); mx = max(mx, s);
          }
          vec3 cur = acc / max(ws, 1e-4);

          // 2. reproject full-res history (nearest low-res depth in 3x3)
          float d = 1.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) d = min(d, texture2D(tDepth, vUv + vec2(float(x), float(y)) * uLowTexel).r);
          vec4 wp = uInvCurrVP * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
          wp /= wp.w;
          vec4 pc = uPrevVP * wp;
          vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
          float inside = step(0.0, puv.x) * step(puv.x, 1.0) * step(0.0, puv.y) * step(puv.y, 1.0);
          float valid = uValid * inside;
          vec3 h = histCR(puv);
          float n = texture2D(tHist, puv).a;

          // 3. neighbourhood clamp + history-length weighted accumulation
          vec3 hc = clamp(h, mn, mx);
          float rej = clamp(length(h - hc) * 8.0, 0.0, 1.0);
          float nPrev = n * (1.0 - rej) * valid;
          float fb = nPrev / (nPrev + 1.0);
          vec3 res = mix(cur, hc, fb);
          gl_FragColor = vec4(res, min(nPrev + 1.0, 16.0));
        }
      `
    );
    const showMat = postMat(
      {
        tLow: { value: lowRT.texture },
        tHist: { value: hist[0].texture },
        uLowTexel: { value: new THREE.Vector2(1, 1) },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uOn: { value: 1 },
        uXray: { value: 0 },
        uSharp: { value: 0.45 },
      },
      /* glsl */ `
        uniform sampler2D tLow; uniform sampler2D tHist;
        uniform vec2 uLowTexel; uniform vec2 uTexel;
        uniform float uOn; uniform float uXray; uniform float uSharp;
        varying vec2 vUv;
        ${COMPRESS_GLSL}
        void main() {
          vec3 low = texture2D(tLow, vUv).rgb;                                          // bilinear stretch
          vec3 raw = texture2D(tLow, (floor(vUv / uLowTexel) + 0.5) * uLowTexel).rgb;  // nearest (blocky)
          vec3 c = texture2D(tHist, vUv).rgb;
          vec3 nn = texture2D(tHist, vUv + vec2(0.0, uTexel.y)).rgb;
          vec3 ss = texture2D(tHist, vUv - vec2(0.0, uTexel.y)).rgb;
          vec3 ee = texture2D(tHist, vUv + vec2(uTexel.x, 0.0)).rgb;
          vec3 ww = texture2D(tHist, vUv - vec2(uTexel.x, 0.0)).rgb;
          vec3 mn = min(c, min(min(nn, ss), min(ee, ww)));
          vec3 mx = max(c, max(max(nn, ss), max(ee, ww)));
          vec3 sh = clamp(c + uSharp * 1.6 * (c - 0.25 * (nn + ss + ee + ww)), mn - 0.04, mx + 0.04);
          vec3 recon = expandHDR(max(sh, 0.0));
          vec3 col = uOn > 0.5 ? recon : low;
          if (uXray > 0.5) {
            col = vUv.x < 0.5 ? raw : recon;
            col = mix(col, vec3(0.45, 0.5, 1.0) * 2.0, smoothstep(0.0025, 0.0, abs(vUv.x - 0.5)));
          }
          gl_FragColor = vec4(col, 1.0);
          ${TONE_OUT}
        }
      `,
      true
    );

    const rebuildLow = (pct: number) => {
      lowPct = pct;
      disposeRT(lowRT);
      const lw = Math.max(2, Math.round((outW * pct) / 100));
      const lh = Math.max(2, Math.round((outH * pct) / 100));
      lowRT = makeRT(lw, lh, { depthTex: true });
      resolveMat.uniforms.tLow.value = lowRT.texture;
      resolveMat.uniforms.tDepth.value = lowRT.depthTexture;
      resolveMat.uniforms.uLowTexel.value.set(1 / lw, 1 / lh);
      showMat.uniforms.tLow.value = lowRT.texture;
      showMat.uniforms.uLowTexel.value.set(1 / lw, 1 / lh);
      histValid = false;
    };

    const hud = createHud(1.7, 0.2, 960);
    let hudKey = '';
    const drawHud = () => {
      const g = hud.g;
      if (!g) return;
      const lw = lowRT.width;
      const lh = lowRT.height;
      const key = `${lw}x${lh}/${outW}x${outH}`;
      if (key === hudKey) return;
      hudKey = key;
      hudFrame(hud, 'TAAU PIXEL BUDGET');
      const fmt = (w: number, h: number) => `${w}×${h} = ${((w * h) / 1e6).toFixed(2)} MPx`;
      g.font = `bold 22px ${MONO}`;
      g.fillStyle = '#fbbf24';
      g.fillText(`RAW LOW-RES  ${fmt(lw, lh)}`, 18, 80);
      g.fillStyle = '#34d399';
      g.fillText(`TAAU RECONSTRUCTED  ${fmt(outW, outH)}`, 18, 118);
      g.fillStyle = '#9ca3af';
      g.font = `18px ${MONO}`;
      g.fillText(`shaded pixels: ${Math.round(((lw * lh) / (outW * outH)) * 100)}% of output`, 18, 154);
      hud.commit();
    };
    const overlay = new THREE.Scene();
    overlay.add(hud.mesh);

    let tNow = 0;
    return {
      autoOrbit: false,
      overlayScene: overlay,
      layoutOverlay: (aspect) => {
        const s = Math.min(1, (aspect * 1.9) / 1.8);
        hud.mesh.scale.setScalar(s);
        hud.mesh.position.set(0, -0.82, 0);
      },
      placeCamera: () => {
        const th = orbit.theta + Math.sin(tNow * 0.45) * 0.05;
        const ph = orbit.phi + Math.sin(tNow * 0.31 + 1.0) * 0.012;
        camera.position.set(
          Math.sin(ph) * Math.cos(th) * orbit.radius,
          Math.cos(ph) * orbit.radius + orbit.targetY,
          Math.sin(ph) * Math.sin(th) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, 0);
      },
      resizePost: (pw, ph) => {
        outW = Math.max(2, Math.floor(pw));
        outH = Math.max(2, Math.floor(ph));
        disposeRT(hist[0]);
        disposeRT(hist[1]);
        hist = [makeRT(outW, outH), makeRT(outW, outH)];
        resolveMat.uniforms.uTexel.value.set(1 / outW, 1 / outH);
        showMat.uniforms.uTexel.value.set(1 / outW, 1 / outH);
        hudKey = '';
        rebuildLow(lowPct > 0 ? lowPct : 55);
      },
      renderFrame: () => {
        const st = c.getState();
        const on = st.enabled;
        const recon = on || st.xray; // X-Ray always shows the reconstruction next to the raw buffer
        const pct = Math.round(clamp(st.params.renderScale ?? 55, 35, 85));
        if (pct !== lowPct) rebuildLow(pct);
        if (recon !== lastRecon) {
          histValid = false;
          lastRecon = recon;
        }

        camera.updateMatrixWorld(true);
        viewInv.copy(camera.matrixWorld).invert();
        currVP.multiplyMatrices(camera.projectionMatrix, viewInv);
        invCurrVP.copy(currVP).invert();

        const lw = lowRT.width;
        const lh = lowRT.height;
        let jx = 0;
        let jy = 0;
        if (recon) {
          const idx = frameCount % HALTON_N;
          jx = halton(idx + 1, 2) - 0.5;
          jy = halton(idx + 1, 3) - 0.5;
          camera.setViewOffset(lw, lh, jx, jy, lw, lh);
        }
        renderer.setRenderTarget(lowRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        camera.clearViewOffset();

        const writeIdx = 1 - readIdx;
        if (recon) {
          resolveMat.uniforms.tHist.value = hist[readIdx].texture;
          resolveMat.uniforms.uJit.value.set(jx, -jy);
          resolveMat.uniforms.uValid.value = histValid ? 1 : 0;
          pass.run(resolveMat, hist[writeIdx]);
          showMat.uniforms.tHist.value = hist[writeIdx].texture;
          readIdx = writeIdx;
          histValid = true;
        }
        showMat.uniforms.uOn.value = on ? 1 : 0;
        showMat.uniforms.uXray.value = st.xray ? 1 : 0;
        showMat.uniforms.uSharp.value = st.params.sharpening ?? 0.45;
        pass.run(showMat, null);

        prevVP.copy(currVP);
        frameCount += 1;
        hud.mesh.visible = st.xray;
        if (st.xray) drawHud();
      },
      update: (t) => {
        tNow = t;
        const st = c.getState();
        const pct = Math.round(clamp(st.params.renderScale ?? 55, 35, 85));
        const area = pct / 100;
        const saved = Math.round((1 - area * area) * 100);
        return `Internal Scale ${pct}% · Pixel Savings ${saved}% · Reconstruction ${st.enabled ? 'TAAU' : 'BILINEAR'}`;
      },
      dispose: () => {
        camera.clearViewOffset();
        pass.dispose();
        disposeRT(lowRT);
        disposeRT(hist[0]);
        disposeRT(hist[1]);
        resolveMat.dispose();
        showMat.dispose();
        hud.dispose();
        bin.disposeAll();
      },
    };
  },
});

// ───────────────────────────── 3 · Disocclusion ─────────────────────────────

registerDiorama3DScene('disocclusion', {
  meta: {
    code: 'SCENE · DISOCCLUSION',
    title: 'PILLAR SWEEPING A PATTERNED WALL',
    hint: 'OFF: blind history reuse leaves a dark smeared halo behind the pillar. ON: depth rejection resets stale pixels. X-Ray paints disoccluded pixels cyan',
    accent: ACCENT,
  },
  orbit: { radius: 11.5, targetY: 3.2, theta: Math.PI / 2, phi: 1.45 },
  setup(c): Diorama3DSceneHooks {
    const { scene, camera, renderer, orbit, floorGrid } = c;
    const bin = createBin();
    prepLights(c, { key: 1.8, hemi: 0.8 });
    floorGrid.visible = false;
    camera.fov = 38;
    camera.updateProjectionMatrix();

    // Bright, high-frequency patterned wall (stale dark history is glaring on it)
    const wallTex = makeCanvasTex(
      bin,
      512,
      (g, s) => {
        g.fillStyle = '#f4efe2';
        g.fillRect(0, 0, s, s);
        const cols = ['#ff9f43', '#2ec4b6', '#ff6b9d', '#6c8bff'];
        for (let y = 0; y < 8; y++) {
          for (let x = 0; x < 8; x++) {
            const cx = x * 64 + 32;
            const cy = y * 64 + 32;
            g.fillStyle = cols[(x + y) % 4];
            g.beginPath();
            g.moveTo(cx, cy - 26);
            g.lineTo(cx + 26, cy);
            g.lineTo(cx, cy + 26);
            g.lineTo(cx - 26, cy);
            g.closePath();
            g.fill();
            g.fillStyle = '#f4efe2';
            g.beginPath();
            g.arc(cx, cy, 8, 0, Math.PI * 2);
            g.fill();
          }
        }
      },
      { repeat: [3, 1.3], aniso: 8 }
    );
    const wall = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(26, 10)), bin.add(new THREE.MeshBasicMaterial({ map: wallTex })));
    wall.position.set(0, 4.4, -4);
    scene.add(wall);
    const floor = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(26, 16)), bin.add(std(0x2b2f3a, 0.8, 0.1)));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 2);
    scene.add(floor);

    const PILLAR_Y = 3.8;
    const pillar = new THREE.Mesh(bin.add(new THREE.CylinderGeometry(0.85, 0.85, 7.6, 48)), bin.add(std(0x07080c, 0.55, 0.25)));
    pillar.position.set(0, PILLAR_Y, 0);
    scene.add(pillar);

    const hud = createHud(1.0, 0.24, 560);
    {
      hudFrame(hud, 'DISOCCLUSION (HISTORY INVALID)');
      const g = hud.g;
      if (g) {
        g.fillStyle = '#00ffff';
        g.fillRect(20, 62, 54, 34);
        g.fillStyle = '#c9c9d6';
        g.font = `20px ${MONO}`;
        g.fillText('newly uncovered: zCurr − zPrev > thr', 88, 80);
        g.fillText('wall pixels last frame = pillar', 20, 122);
      }
      hud.commit();
    }
    const overlay = new THREE.Scene();
    overlay.add(hud.mesh);

    // ── temporal state ──
    const Z_SCALE = 20;
    const pass = createPass(renderer);
    let sceneRT = makeRT(2, 2, { depthTex: true });
    let maskRT = makeRT(2, 2, { nearest: true });
    let hist: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [
      makeRT(2, 2, { nearest: true, type: THREE.FloatType }),
      makeRT(2, 2, { nearest: true, type: THREE.FloatType }),
    ];
    let readIdx = 0;
    let histValid = false;
    let lastOn = true;
    let prevX = 0;
    const motion = new THREE.Vector2();
    const ndcA = new THREE.Vector3();
    const ndcB = new THREE.Vector3();

    const common = /* glsl */ `
      uniform float uNear; uniform float uFar; uniform float uZScale; uniform float uSplitZ;
      uniform vec2 uMotion;
      float linZ(float d) { return uNear * uFar / (uFar - d * (uFar - uNear)); }
    `;
    const maskMat = postMat(
      {
        tDepth: { value: sceneRT.depthTexture },
        tHist: { value: hist[0].texture },
        uNear: { value: 0.1 },
        uFar: { value: 100 },
        uZScale: { value: Z_SCALE },
        uSplitZ: { value: 12 },
        uMotion: { value: motion },
        uThr: { value: 0.04 },
        uValid: { value: 0 },
      },
      /* glsl */ `
        uniform sampler2D tDepth; uniform sampler2D tHist; uniform float uThr; uniform float uValid;
        varying vec2 vUv;
        ${common}
        void main() {
          float zc = linZ(texture2D(tDepth, vUv).r);
          vec2 puv = vUv - (zc < uSplitZ ? uMotion : vec2(0.0));
          float inside = step(0.0, puv.x) * step(puv.x, 1.0) * step(0.0, puv.y) * step(puv.y, 1.0);
          float zp = texture2D(tHist, puv).a * uZScale;
          float dz = zc - zp;
          float v = uValid * inside;
          float uncovered = step(uThr, dz) * v;       // newly revealed background
          float reject = step(uThr, abs(dz)) * v;      // |zCurr - zPrev| > threshold
          gl_FragColor = vec4(uncovered, reject, zc / uZScale, 1.0);
        }
      `
    );
    const resolveMat = postMat(
      {
        tCurr: { value: sceneRT.texture },
        tHist: { value: hist[0].texture },
        tMask: { value: maskRT.texture },
        uNear: { value: 0.1 },
        uFar: { value: 100 },
        uZScale: { value: Z_SCALE },
        uSplitZ: { value: 12 },
        uMotion: { value: motion },
        uWeight: { value: 0.94 },
        uGuard: { value: 1 },
        uValid: { value: 0 },
      },
      /* glsl */ `
        uniform sampler2D tCurr; uniform sampler2D tHist; uniform sampler2D tMask;
        uniform float uWeight; uniform float uGuard; uniform float uValid;
        varying vec2 vUv;
        ${common}
        void main() {
          vec3 cur = texture2D(tCurr, vUv).rgb;
          vec4 m = texture2D(tMask, vUv);
          vec2 puv = vUv - (m.b * uZScale < uSplitZ ? uMotion : vec2(0.0));
          float inside = step(0.0, puv.x) * step(puv.x, 1.0) * step(0.0, puv.y) * step(puv.y, 1.0);
          vec3 h = texture2D(tHist, puv).rgb;
          float w = uWeight * uValid * inside;
          w *= mix(1.0, 1.0 - m.g, uGuard);     // depth-rejection guard: reset weight to 0 on invalid history
          gl_FragColor = vec4(mix(cur, h, w), m.b);
        }
      `
    );
    const showMat = postMat(
      { tHist: { value: hist[0].texture }, tMask: { value: maskRT.texture }, uTexel: { value: new THREE.Vector2(1, 1) }, uXray: { value: 0 } },
      /* glsl */ `
        uniform sampler2D tHist; uniform sampler2D tMask; uniform vec2 uTexel; uniform float uXray;
        varying vec2 vUv;
        void main() {
          vec3 col = texture2D(tHist, vUv).rgb;
          if (uXray > 0.5) {
            float g = 0.0;
            for (int i = -6; i <= 6; i++) {
              float m = texture2D(tMask, vUv + vec2(float(i) * 2.0 * uTexel.x, 0.0)).r;
              g = max(g, m * (1.0 - abs(float(i)) / 7.0));
            }
            float core = texture2D(tMask, vUv).r;
            col *= 0.55;
            col = mix(col, vec3(0.0, 1.0, 1.0) * 2.2, clamp(g * 1.2, 0.0, 1.0) * 0.85);
            col += vec3(0.0, 1.0, 1.0) * 1.5 * core;
          }
          gl_FragColor = vec4(col, 1.0);
          ${TONE_OUT}
        }
      `,
      true
    );
    const maskU = { tMask: { value: maskRT.texture as THREE.Texture } };
    const disProbe = createProbe(renderer, pass, { uniforms: maskU, decl: 'uniform sampler2D tMask;', fn: 'return texture2D(tMask, uv).r;', gain: 30 });

    const th0 = orbit.theta;
    const ph0 = orbit.phi;
    let phase = 0;
    return {
      autoOrbit: false,
      overlayScene: overlay,
      layoutOverlay: (aspect) => hud.mesh.position.set(aspect - 0.56, -0.8, 0),
      placeCamera: () => {
        orbit.theta = clamp(orbit.theta, th0 - 0.12, th0 + 0.12);
        orbit.phi = clamp(orbit.phi, ph0 - 0.1, ph0 + 0.1);
        camera.position.set(
          Math.sin(orbit.phi) * Math.cos(orbit.theta) * orbit.radius,
          Math.cos(orbit.phi) * orbit.radius + orbit.targetY,
          Math.sin(orbit.phi) * Math.sin(orbit.theta) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, 0);
      },
      resizePost: (pw, ph) => {
        disposeRT(sceneRT);
        disposeRT(maskRT);
        disposeRT(hist[0]);
        disposeRT(hist[1]);
        sceneRT = makeRT(pw, ph, { depthTex: true });
        maskRT = makeRT(pw, ph, { nearest: true });
        hist = [makeRT(pw, ph, { nearest: true, type: THREE.FloatType }), makeRT(pw, ph, { nearest: true, type: THREE.FloatType })];
        maskMat.uniforms.tDepth.value = sceneRT.depthTexture;
        resolveMat.uniforms.tCurr.value = sceneRT.texture;
        resolveMat.uniforms.tMask.value = maskRT.texture;
        showMat.uniforms.tMask.value = maskRT.texture;
        showMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
        maskU.tMask.value = maskRT.texture;
        histValid = false;
        disProbe.reset();
      },
      renderFrame: () => {
        const st = c.getState();
        const on = st.enabled;
        if (on !== lastOn) {
          lastOn = on;
          disProbe.reset();
        }
        camera.updateMatrixWorld(true);
        // Screen-space motion of the pillar since the last rendered frame (uv units)
        const curX = pillar.position.x;
        if (!histValid) prevX = curX;
        ndcA.set(curX, PILLAR_Y, 0).project(camera);
        ndcB.set(prevX, PILLAR_Y, 0).project(camera);
        motion.set((ndcA.x - ndcB.x) * 0.5, (ndcA.y - ndcB.y) * 0.5);
        prevX = curX;
        const camDist = camera.position.distanceTo(pillar.position);
        const splitZ = camDist + 2.0; // pillar surface ≈ camDist ± 0.85, wall ≈ camDist + 4

        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);

        for (const m of [maskMat, resolveMat]) {
          m.uniforms.uNear.value = camera.near;
          m.uniforms.uFar.value = camera.far;
          m.uniforms.uSplitZ.value = splitZ;
        }
        const w = hist[1 - readIdx];
        maskMat.uniforms.tHist.value = hist[readIdx].texture;
        maskMat.uniforms.uThr.value = st.params.depthThreshold ?? 0.04;
        maskMat.uniforms.uValid.value = histValid ? 1 : 0;
        pass.run(maskMat, maskRT);

        resolveMat.uniforms.tHist.value = hist[readIdx].texture;
        resolveMat.uniforms.uGuard.value = on ? 1 : 0;
        resolveMat.uniforms.uValid.value = histValid ? 1 : 0;
        pass.run(resolveMat, w);

        showMat.uniforms.tHist.value = w.texture;
        showMat.uniforms.uXray.value = st.xray ? 1 : 0;
        pass.run(showMat, null);

        disProbe.update(8);
        readIdx = 1 - readIdx;
        histValid = true;
        hud.mesh.visible = st.xray;
      },
      update: (_t, dt) => {
        const st = c.getState();
        phase += dt * 0.7 * (st.params.pillarSpeed ?? 1.2);
        pillar.position.x = Math.sin(phase) * 3.6;
        pillar.rotation.y += dt * 0.4;
        const pct = disProbe.value * 100;
        return `Disoccluded Pixels ${pct.toFixed(2)}% · Depth Guard ${st.enabled ? 'ACTIVE' : 'OFF'} · Halo ${st.enabled ? 'CLEAN' : 'SMEARED'}`;
      },
      dispose: () => {
        pass.dispose();
        disposeRT(sceneRT);
        disposeRT(maskRT);
        disposeRT(hist[0]);
        disposeRT(hist[1]);
        maskMat.dispose();
        resolveMat.dispose();
        showMat.dispose();
        disProbe.dispose();
        hud.dispose();
        bin.disposeAll();
      },
    };
  },
});

// ───────────────────────────── 4 · SVGF à-trous denoiser ─────────────────────────────

registerDiorama3DScene('denoising-svgf-a-trous', {
  meta: {
    code: 'SCENE · SVGF À-TROUS',
    title: 'MONTE CARLO STUDIO (1 SPP)',
    hint: 'Soft light is one random ray per pixel. OFF: raw speckle; ON: edge-stopping à-trous wavelets (stride 1,2,4) keep silhouettes crisp. X-Ray: weight mask | variance',
    accent: ACCENT,
  },
  orbit: { radius: 10, targetY: 1.6, theta: 0.9, phi: 1.2 },
  setup(c): Diorama3DSceneHooks {
    const { scene, camera, renderer, orbit, floorGrid } = c;
    const bin = createBin();
    prepLights(c, { key: 0.1, hemi: 0.1 });
    floorGrid.visible = false;
    camera.fov = 40;
    camera.updateProjectionMatrix();

    // Analytic occluders so a single stochastic ray gives a true 1-spp Monte Carlo estimate
    const spheres = [
      new THREE.Vector4(1.6, 1.0, 0.2, 0.8),
      new THREE.Vector4(-1.9, 0.75, 0.9, 0.75),
      new THREE.Vector4(0.1, 0.45, 2.1, 0.45),
    ];
    const boxMin = [new THREE.Vector3(-0.9, 0, -2.4), new THREE.Vector3(2.3, 0, -2.8)];
    const boxMax = [new THREE.Vector3(0.7, 1.7, -0.9), new THREE.Vector3(3.5, 2.5, -1.5)];
    const shared = {
      uFrame: { value: 0 },
      uSpheres: { value: spheres },
      uBoxMin: { value: boxMin },
      uBoxMax: { value: boxMax },
      uLightC: { value: new THREE.Vector3(0.4, 5.4, 0.2) },
      uLightHalf: { value: new THREE.Vector2(1.5, 1.5) },
    };
    const noisyVert = /* glsl */ `
      varying vec3 vPos; varying vec3 vN;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPos = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `;
    const noisyFrag = /* glsl */ `
      uniform float uFrame; uniform vec4 uSpheres[3]; uniform vec3 uBoxMin[2]; uniform vec3 uBoxMax[2];
      uniform vec3 uLightC; uniform vec2 uLightHalf; uniform vec3 uAlbedo;
      varying vec3 vPos; varying vec3 vN;
      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      vec2 rnd2(vec2 px, float f) {
        return vec2(hash12(px + f * vec2(17.13, 31.71)), hash12(px.yx * 1.37 + f * vec2(9.7, 23.3) + 7.1));
      }
      bool sphereHit(vec3 ro, vec3 rd, vec4 s, float tmax) {
        vec3 oc = ro - s.xyz;
        float b = dot(oc, rd);
        float cc = dot(oc, oc) - s.w * s.w;
        float h = b * b - cc;
        if (h < 0.0) return false;
        h = sqrt(h);
        float t = -b - h;
        if (t > 0.001 && t < tmax) return true;
        t = -b + h;
        return t > 0.001 && t < tmax;
      }
      bool boxHit(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, float tmax) {
        vec3 inv = 1.0 / (rd + vec3(1e-6));
        vec3 t0 = (bmin - ro) * inv; vec3 t1 = (bmax - ro) * inv;
        vec3 tmn = min(t0, t1); vec3 tmx = max(t0, t1);
        float tn = max(max(tmn.x, tmn.y), tmn.z);
        float tf = min(min(tmx.x, tmx.y), tmx.z);
        return tf >= max(tn, 0.001) && tn < tmax;
      }
      bool occluded(vec3 ro, vec3 rd, float tmax) {
        for (int i = 0; i < 3; i++) if (sphereHit(ro, rd, uSpheres[i], tmax)) return true;
        for (int i = 0; i < 2; i++) if (boxHit(ro, rd, uBoxMin[i], uBoxMax[i], tmax)) return true;
        return false;
      }
      void main() {
        vec3 N = normalize(vN);
        if (!gl_FrontFacing) N = -N;
        vec3 P = vPos + N * 0.02;
        vec2 px = gl_FragCoord.xy;
        vec2 r1 = rnd2(px, uFrame);
        vec2 r2 = rnd2(px + vec2(3.1, 7.7), uFrame + 11.0);

        // 1 shadow ray toward a random point on the rectangular area light
        vec3 lp = uLightC + vec3((r1.x * 2.0 - 1.0) * uLightHalf.x, 0.0, (r1.y * 2.0 - 1.0) * uLightHalf.y);
        vec3 L = lp - P;
        float d2 = dot(L, L); float d = sqrt(d2); L /= d;
        float NoL = max(dot(N, L), 0.0);
        float cosL = max(-L.y, 0.0);
        float vis = (NoL > 0.0 && occluded(P, L, d - 0.05)) ? 0.0 : 1.0;
        float area = 4.0 * uLightHalf.x * uLightHalf.y;
        vec3 direct = vec3(1.0, 0.95, 0.88) * 16.0 * NoL * cosL / d2 * area * vis / 3.14159265;

        // 1 cosine-weighted ambient-occlusion ray
        float phi = 6.2831853 * r2.x;
        float sinT = sqrt(r2.y); float cosT = sqrt(1.0 - r2.y);
        vec3 T = normalize(abs(N.y) < 0.99 ? cross(N, vec3(0.0, 1.0, 0.0)) : cross(N, vec3(1.0, 0.0, 0.0)));
        vec3 B = cross(N, T);
        vec3 H = T * cos(phi) * sinT + B * sin(phi) * sinT + N * cosT;
        float ao = occluded(P, H, 3.5) ? 0.0 : 1.0;
        vec3 sky = mix(vec3(0.16, 0.18, 0.26), vec3(0.6, 0.7, 0.95), H.y * 0.5 + 0.5);
        vec3 amb = sky * ao * 0.6;
        gl_FragColor = vec4(uAlbedo * (direct + amb), 1.0);
      }
    `;
    const makeNoisyMat = (r: number, g: number, b: number) =>
      bin.add(
        new THREE.ShaderMaterial({
          uniforms: { ...shared, uAlbedo: { value: new THREE.Vector3(r, g, b) } },
          vertexShader: noisyVert,
          fragmentShader: noisyFrag,
          side: THREE.DoubleSide,
        })
      );

    const floor = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(14, 14)), makeNoisyMat(0.62, 0.64, 0.7));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const backWall = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(14, 7)), makeNoisyMat(0.78, 0.72, 0.62));
    backWall.position.set(0, 3.5, -5);
    scene.add(backWall);
    const leftWall = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(14, 7)), makeNoisyMat(0.66, 0.74, 0.8));
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-6, 3.5, 0);
    scene.add(leftWall);

    const sphereMeshes = [makeNoisyMat(0.9, 0.45, 0.2), makeNoisyMat(0.25, 0.5, 0.95), makeNoisyMat(0.5, 0.85, 0.5)].map((mat, i) => {
      const s = new THREE.Mesh(bin.add(new THREE.SphereGeometry(spheres[i].w, 48, 32)), mat);
      s.position.set(spheres[i].x, spheres[i].y, spheres[i].z);
      scene.add(s);
      return s;
    });
    [makeNoisyMat(0.3, 0.72, 0.55), makeNoisyMat(0.85, 0.78, 0.3)].forEach((mat, i) => {
      const sz = new THREE.Vector3().subVectors(boxMax[i], boxMin[i]);
      const b = new THREE.Mesh(bin.add(new THREE.BoxGeometry(sz.x, sz.y, sz.z)), mat);
      b.position.copy(boxMin[i]).addScaledVector(sz, 0.5);
      scene.add(b);
    });
    const panel = new THREE.Mesh(
      bin.add(new THREE.PlaneGeometry(3.0, 3.0)),
      bin.add(new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.8, 2.5), side: THREE.DoubleSide }))
    );
    panel.rotation.x = Math.PI / 2;
    panel.position.copy(shared.uLightC.value).add(new THREE.Vector3(0, 0.03, 0));
    scene.add(panel);

    // ── G-buffer / denoise targets ──
    const pass = createPass(renderer);
    let noisyRT = makeRT(2, 2, { depthTex: true });
    let nRT = makeRT(2, 2, { depth: true });
    let ping: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [makeRT(2, 2), makeRT(2, 2)];
    let finalRT: THREE.WebGLRenderTarget = noisyRT;

    const normalMat = bin.add(
      new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `
          varying vec3 vN;
          void main() {
            vN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vN;
          void main() {
            vec3 n = normalize(vN);
            if (!gl_FrontFacing) n = -n;
            gl_FragColor = vec4(n * 0.5 + 0.5, 1.0);
          }
        `,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );

    const atrousMat = postMat(
      {
        tColor: { value: noisyRT.texture },
        tNormal: { value: nRT.texture },
        tDepth: { value: noisyRT.depthTexture },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uStride: { value: 1 },
        uSigma: { value: 1 },
        uNear: { value: 0.1 },
        uFar: { value: 100 },
      },
      /* glsl */ `
        uniform sampler2D tColor; uniform sampler2D tNormal; uniform sampler2D tDepth;
        uniform vec2 uTexel; uniform float uStride; uniform float uSigma; uniform float uNear; uniform float uFar;
        varying vec2 vUv;
        float linZ(vec2 uv) { float d = texture2D(tDepth, uv).r; return uNear * uFar / (uFar - d * (uFar - uNear)); }
        float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
        float kw(int i) { int a = i < 0 ? -i : i; return a == 0 ? 0.375 : (a == 1 ? 0.25 : 0.0625); }
        void main() {
          vec4 c0 = texture2D(tColor, vUv);
          vec3 n0 = texture2D(tNormal, vUv).xyz * 2.0 - 1.0;
          float z0 = linZ(vUv);
          vec2 gz = vec2(linZ(vUv + vec2(uTexel.x, 0.0)) - linZ(vUv - vec2(uTexel.x, 0.0)),
                         linZ(vUv + vec2(0.0, uTexel.y)) - linZ(vUv - vec2(0.0, uTexel.y))) * 0.5;
          float l0 = lum(c0.rgb);
          // local luminance variance (3x3) drives the luminance edge-stopping width
          float s1 = 0.0; float s2 = 0.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            float l = lum(texture2D(tColor, vUv + vec2(float(x), float(y)) * uTexel).rgb);
            s1 += l; s2 += l * l;
          }
          float mu = s1 / 9.0;
          float phiL = uSigma * sqrt(max(s2 / 9.0 - mu * mu, 0.0)) * 2.0 + 0.02;

          vec3 acc = vec3(0.0); float wsum = 0.0;
          for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
            vec2 off = vec2(float(i), float(j)) * uStride;
            vec2 uv = vUv + off * uTexel;
            vec3 cq = texture2D(tColor, uv).rgb;
            vec3 nq = texture2D(tNormal, uv).xyz * 2.0 - 1.0;
            float zq = linZ(uv);
            float h = kw(i) * kw(j);
            float wn = pow(max(dot(n0, nq), 0.0), 64.0);
            float wz = exp(-abs(z0 - zq) / (abs(dot(gz, off)) + 0.03));
            float wl = exp(-abs(l0 - lum(cq)) / phiL);
            float w = h * wn * wz * wl;
            acc += cq * w; wsum += w;
          }
          float mask = clamp((wsum - 0.140625) / (1.0 - 0.140625), 0.0, 1.0);
          gl_FragColor = vec4(acc / max(wsum, 1e-5), mask);
        }
      `
    );
    const showMat = postMat(
      { tNoisy: { value: noisyRT.texture }, tDen: { value: noisyRT.texture }, uTexel: { value: new THREE.Vector2(1, 1) }, uOn: { value: 1 }, uXray: { value: 0 } },
      /* glsl */ `
        uniform sampler2D tNoisy; uniform sampler2D tDen; uniform vec2 uTexel; uniform float uOn; uniform float uXray;
        varying vec2 vUv;
        ${HEAT_GLSL}
        float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
        void main() {
          vec4 den = texture2D(tDen, vUv);
          vec3 col = uOn > 0.5 ? den.rgb : texture2D(tNoisy, vUv).rgb;
          if (uXray > 0.5) {
            if (vUv.x < 0.5) {
              float m = uOn > 0.5 ? den.a : 1.0;       // 1 = filter free to blur, 0 = edge (stopped)
              col = vec3(m) * vec3(0.55, 0.65, 1.0) * 1.2;
            } else {
              float s1 = 0.0; float s2 = 0.0;
              for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
                vec2 uv = vUv + vec2(float(x), float(y)) * uTexel;
                float l = lum(uOn > 0.5 ? texture2D(tDen, uv).rgb : texture2D(tNoisy, uv).rgb);
                s1 += l; s2 += l * l;
              }
              float mu = s1 / 9.0;
              col = heatRY(sqrt(max(s2 / 9.0 - mu * mu, 0.0)) * 2.5) * 1.3;
            }
            col = mix(col, vec3(1.0), smoothstep(0.002, 0.0, abs(vUv.x - 0.5)));
          }
          gl_FragColor = vec4(col, 1.0);
          ${TONE_OUT}
        }
      `,
      true
    );

    const probeDecl = 'uniform sampler2D tSrc; uniform vec2 uTexel;';
    const probeFn = /* glsl */ `
      float s1 = 0.0; float s2 = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        float l = dot(texture2D(tSrc, uv + vec2(float(x), float(y)) * uTexel).rgb, vec3(0.2126, 0.7152, 0.0722));
        s1 += l; s2 += l * l;
      }
      float mu = s1 / 9.0;
      return sqrt(max(s2 / 9.0 - mu * mu, 0.0));
    `;
    const rawU = { tSrc: { value: noisyRT.texture as THREE.Texture }, uTexel: { value: new THREE.Vector2(1, 1) } };
    const denU = { tSrc: { value: noisyRT.texture as THREE.Texture }, uTexel: { value: new THREE.Vector2(1, 1) } };
    const rawProbe = createProbe(renderer, pass, { uniforms: rawU, decl: probeDecl, fn: probeFn, gain: 2 });
    const denProbe = createProbe(renderer, pass, { uniforms: denU, decl: probeDecl, fn: probeFn, gain: 2 });

    const hud = createHud(1.7, 0.1, 960);
    {
      const g = hud.g;
      hudFrame(hud, '');
      if (g) {
        g.font = `bold 24px ${MONO}`;
        g.fillStyle = '#93a2ff';
        g.fillText('EDGE-STOP WEIGHT  (dark = stopped)', 24, hud.H / 2);
        g.fillStyle = '#ffb04a';
        g.fillText('NOISE VARIANCE  (heat)', hud.W / 2 + 24, hud.H / 2);
      }
      hud.commit();
    }
    const overlay = new THREE.Scene();
    overlay.add(hud.mesh);

    const th0 = orbit.theta;
    const ph0 = orbit.phi;
    let tNow = 0;
    let frame = 0;
    let lastPasses = 3;
    return {
      autoOrbit: false,
      overlayScene: overlay,
      layoutOverlay: (aspect) => {
        hud.mesh.scale.setScalar(Math.min(1, (aspect * 1.9) / 1.8));
        hud.mesh.position.set(0, 0.9, 0);
      },
      placeCamera: () => {
        orbit.theta = clamp(orbit.theta, th0 - 0.45, th0 + 0.45);
        orbit.phi = clamp(orbit.phi, ph0 - 0.25, ph0 + 0.25);
        const th = orbit.theta + Math.sin(tNow * 0.3) * 0.15;
        camera.position.set(
          Math.sin(orbit.phi) * Math.cos(th) * orbit.radius,
          Math.cos(orbit.phi) * orbit.radius + orbit.targetY,
          Math.sin(orbit.phi) * Math.sin(th) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, 0);
      },
      resizePost: (pw, ph) => {
        disposeRT(noisyRT);
        disposeRT(nRT);
        disposeRT(ping[0]);
        disposeRT(ping[1]);
        noisyRT = makeRT(pw, ph, { depthTex: true });
        nRT = makeRT(pw, ph, { depth: true });
        ping = [makeRT(pw, ph), makeRT(pw, ph)];
        finalRT = noisyRT;
        atrousMat.uniforms.tNormal.value = nRT.texture;
        atrousMat.uniforms.tDepth.value = noisyRT.depthTexture;
        atrousMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
        showMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
        rawU.uTexel.value.set(1 / pw, 1 / ph);
        denU.uTexel.value.set(1 / pw, 1 / ph);
        rawProbe.reset();
        denProbe.reset();
      },
      renderFrame: () => {
        const st = c.getState();
        const on = st.enabled;
        frame += 1;
        shared.uFrame.value = frame % 4096;
        camera.updateMatrixWorld(true);

        // G-buffer: world normals (depth comes from the noisy target's DepthTexture)
        scene.overrideMaterial = normalMat;
        renderer.setRenderTarget(nRT);
        renderer.clear();
        renderer.render(scene, camera);
        scene.overrideMaterial = null;

        // 1-spp Monte Carlo shading
        renderer.setRenderTarget(noisyRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);

        // À-trous wavelet passes, stride 1, 2, 4 (ping-pong)
        const passes = Math.round(clamp(st.params.passes ?? 3, 1, 3));
        lastPasses = passes;
        atrousMat.uniforms.uSigma.value = st.params.edgeSigma ?? 1;
        atrousMat.uniforms.uNear.value = camera.near;
        atrousMat.uniforms.uFar.value = camera.far;
        let src: THREE.WebGLRenderTarget = noisyRT;
        for (let i = 0; i < passes; i++) {
          const dst = ping[i % 2];
          atrousMat.uniforms.tColor.value = src.texture;
          atrousMat.uniforms.uStride.value = 1 << i;
          pass.run(atrousMat, dst);
          src = dst;
        }
        finalRT = src;

        showMat.uniforms.tNoisy.value = noisyRT.texture;
        showMat.uniforms.tDen.value = finalRT.texture;
        showMat.uniforms.uOn.value = on ? 1 : 0;
        showMat.uniforms.uXray.value = st.xray ? 1 : 0;
        pass.run(showMat, null);

        rawU.tSrc.value = noisyRT.texture;
        denU.tSrc.value = finalRT.texture;
        rawProbe.update(10);
        denProbe.update(10);
        hud.mesh.visible = st.xray;
      },
      update: (t, dt) => {
        tNow = t;
        const st = c.getState();
        // One occluder drifts so the soft shadows keep moving
        const a = t * 0.5;
        spheres[0].set(1.6 + Math.cos(a) * 0.9, 1.0 + Math.sin(a * 1.7) * 0.25, 0.2 + Math.sin(a) * 0.9, 0.8);
        sphereMeshes[0].position.set(spheres[0].x, spheres[0].y, spheres[0].z);
        void dt;
        const passes = Math.round(clamp(st.params.passes ?? lastPasses, 1, 3));
        const kernel = 4 * (1 << (passes - 1)) + 1;
        const nr = st.enabled && rawProbe.value > 1e-4 ? clamp(1 - denProbe.value / rawProbe.value, 0, 1) : 0;
        return `À-Trous Passes ${st.enabled ? passes : 0} · Effective Kernel ${st.enabled ? `${kernel}×${kernel}` : '1×1'} · Noise Reduction ${Math.round(nr * 100)}%`;
      },
      dispose: () => {
        scene.overrideMaterial = null;
        pass.dispose();
        disposeRT(noisyRT);
        disposeRT(nRT);
        disposeRT(ping[0]);
        disposeRT(ping[1]);
        atrousMat.dispose();
        showMat.dispose();
        rawProbe.dispose();
        denProbe.dispose();
        hud.dispose();
        bin.disposeAll();
      },
    };
  },
});

// ───────────────────────────── 5 · Temporal stability / flicker ─────────────────────────────

registerDiorama3DScene('temporal-stability-flicker', {
  meta: {
    code: 'SCENE · TEMPORAL FLICKER',
    title: 'NEON LOUVERS & STUDDED GRATES',
    hint: 'OFF: sub-pixel speculars strobe every frame. ON: Karis tone-weighted blend + variance clamp calms them. X-Ray: flicker-energy heatmap',
    accent: ACCENT,
  },
  orbit: { radius: 11, targetY: 3.2, theta: Math.PI / 2, phi: 1.45 },
  setup(c): Diorama3DSceneHooks {
    const { scene, camera, renderer, orbit, floorGrid } = c;
    const bin = createBin();
    prepLights(c, { key: 0.35, hemi: 0.12 });
    floorGrid.visible = false;
    camera.fov = 38;
    camera.updateProjectionMatrix();

    const boxGeo = bin.add(new THREE.BoxGeometry(1, 1, 1));
    const darkMetal = bin.add(std(0x15171c, 0.35, 0.9));
    const chrome = bin.add(std(0xdfe4ee, 0.18, 1.0));

    const backdrop = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(26, 9)), darkMetal);
    backdrop.position.set(0, 3.6, -3.2);
    scene.add(backdrop);
    const floor = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(26, 16)), bin.add(std(0x0b0c10, 0.4, 0.6)));
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = 1;
    scene.add(floor);

    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const qI = new THREE.Quaternion();
    const qR = new THREE.Quaternion();
    const axisX = new THREE.Vector3(1, 0, 0);

    // Tiny specular studs on the backdrop
    const SX = 54;
    const SY = 28;
    const studs = bin.add(new THREE.InstancedMesh(bin.add(new THREE.SphereGeometry(0.02, 10, 8)), chrome, SX * SY));
    for (let j = 0; j < SY; j++) {
      for (let i = 0; i < SX; i++) {
        pos.set(-6.6 + i * 0.25 + (j % 2) * 0.125, 0.3 + j * 0.25, -3.15);
        scl.set(1, 1, 1);
        m4.compose(pos, qI, scl);
        studs.setMatrixAt(j * SX + i, m4);
      }
    }
    studs.instanceMatrix.needsUpdate = true;
    studs.frustumCulled = false;
    scene.add(studs);

    // Metallic grate (right half): fine vertical + horizontal bars
    const grateGeoV = boxGeo;
    const nV = 110;
    const bars = bin.add(new THREE.InstancedMesh(grateGeoV, chrome, nV + 26));
    let bi = 0;
    for (let i = 0; i < nV; i++) {
      pos.set(0.6 + i * 0.055, 3.3, -2.3);
      scl.set(0.012, 5.6, 0.03);
      m4.compose(pos, qI, scl);
      bars.setMatrixAt(bi++, m4);
    }
    for (let j = 0; j < 26; j++) {
      pos.set(0.6 + (nV * 0.055) / 2, 0.55 + j * 0.21, -2.35);
      scl.set(nV * 0.055, 0.014, 0.025);
      m4.compose(pos, qI, scl);
      bars.setMatrixAt(bi++, m4);
    }
    bars.instanceMatrix.needsUpdate = true;
    bars.frustumCulled = false;
    scene.add(bars);

    // Neon louvers (left half): ultra-thin glowing blades that slowly rotate
    const LC = 8;
    const LR = 34;
    const neonMat = bin.add(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.2, 3.2) }));
    const louvers = bin.add(new THREE.InstancedMesh(boxGeo, neonMat, LC * LR));
    const palette = [new THREE.Color(0.1, 0.9, 1.0), new THREE.Color(1.0, 0.1, 0.8), new THREE.Color(1.0, 0.7, 0.1)];
    for (let k = 0; k < LC * LR; k++) louvers.setColorAt(k, palette[Math.floor(k / LC) % 3]);
    if (louvers.instanceColor) louvers.instanceColor.needsUpdate = true;
    louvers.frustumCulled = false;
    scene.add(louvers);
    const updateLouvers = (t: number) => {
      for (let r = 0; r < LR; r++) {
        for (let col = 0; col < LC; col++) {
          const k = r * LC + col;
          qR.setFromAxisAngle(axisX, t * 0.6 + r * 0.19 + col * 0.31);
          pos.set(-6.4 + col * 0.78, 0.45 + r * 0.16, -1.6);
          scl.set(0.7, 0.008, 0.06);
          m4.compose(pos, qR, scl);
          louvers.setMatrixAt(k, m4);
        }
      }
      louvers.instanceMatrix.needsUpdate = true;
    };
    updateLouvers(0);

    // Orbiting hot point lights provoke the specular hopping
    const lightA = new THREE.PointLight(0xffffff, 40, 18, 2);
    const lightB = new THREE.PointLight(0x66ccff, 30, 18, 2);
    scene.add(lightA, lightB);

    const hud = createHud(1.0, 0.24, 560);
    drawRampLegend(hud, 'FLICKER ENERGY  |Δ luma|', ['#000000', '#f20d00', '#f2f226'], 'stable', 'oscillating');
    const overlay = new THREE.Scene();
    overlay.add(hud.mesh);

    // ── temporal state ──
    const pass = createPass(renderer);
    let sceneRT: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [makeRT(2, 2), makeRT(2, 2)];
    let hist: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [makeRT(2, 2), makeRT(2, 2)];
    let curIdx = 0;
    let readIdx = 0;
    let histValid = false;
    let lastOn = true;

    const resolveMat = postMat(
      {
        tCurr: { value: sceneRT[0].texture },
        tHist: { value: hist[0].texture },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uSmooth: { value: 0.86 },
        uKaris: { value: 1 },
        uOn: { value: 1 },
        uValid: { value: 0 },
      },
      /* glsl */ `
        uniform sampler2D tCurr; uniform sampler2D tHist; uniform vec2 uTexel;
        uniform float uSmooth; uniform float uKaris; uniform float uOn; uniform float uValid;
        varying vec2 vUv;
        float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
        float cmpL(float l) { return l / (1.0 + l); }
        void main() {
          vec3 cur = min(texture2D(tCurr, vUv).rgb, vec3(4000.0));
          vec3 hPrev = texture2D(tHist, vUv).rgb;
          vec3 res = cur;
          if (uOn > 0.5) {
            vec3 m1 = vec3(0.0); vec3 m2 = vec3(0.0);
            for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
              vec3 s = min(texture2D(tCurr, vUv + vec2(float(x), float(y)) * uTexel).rgb, vec3(4000.0));
              m1 += s; m2 += s * s;
            }
            vec3 mu = m1 / 9.0;
            vec3 sig = sqrt(max(m2 / 9.0 - mu * mu, 0.0));
            vec3 hc = clamp(hPrev, mu - 1.25 * sig, mu + 1.25 * sig);   // variance clamp
            // Karis tone-weighted average: weight each sample by 1 / (1 + luma)
            float wc = mix(1.0, 1.0 / (1.0 + luma(cur)), uKaris);
            float wh = mix(1.0, 1.0 / (1.0 + luma(hc)), uKaris);
            float a = uSmooth * uValid;
            res = (cur * wc * (1.0 - a) + hc * wh * a) / max(wc * (1.0 - a) + wh * a, 1e-5);
          }
          float f = abs(cmpL(luma(res)) - cmpL(luma(hPrev))) * uValid;
          gl_FragColor = vec4(res, f);
        }
      `
    );
    const showMat = postMat(
      { tTex: { value: hist[0].texture }, uXray: { value: 0 } },
      /* glsl */ `
        uniform sampler2D tTex; uniform float uXray;
        varying vec2 vUv;
        ${HEAT_GLSL}
        void main() {
          vec4 s = texture2D(tTex, vUv);
          vec3 col = s.rgb;
          if (uXray > 0.5) {
            float f = clamp(s.a * 6.0, 0.0, 1.0);
            col = mix(col * 0.25, heatRY(f) * 1.8, smoothstep(0.02, 0.45, f));
          }
          gl_FragColor = vec4(col, 1.0);
          ${TONE_OUT}
        }
      `,
      true
    );
    const lumDecl = 'float cmpL(vec3 c) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return l / (1.0 + l); }';
    const outU = { tTex: { value: hist[0].texture as THREE.Texture } };
    const rawU = { tA: { value: sceneRT[0].texture as THREE.Texture }, tB: { value: sceneRT[1].texture as THREE.Texture } };
    const outProbe = createProbe(renderer, pass, { uniforms: outU, decl: 'uniform sampler2D tTex;', fn: 'return texture2D(tTex, uv).a;', gain: 6 });
    // Reference: how much the raw (un-resolved) frames flicker on their own
    const rawProbe = createProbe(renderer, pass, {
      uniforms: rawU,
      decl: `uniform sampler2D tA; uniform sampler2D tB; ${lumDecl}`,
      fn: 'return abs(cmpL(min(texture2D(tA, uv).rgb, vec3(4000.0))) - cmpL(min(texture2D(tB, uv).rgb, vec3(4000.0))));',
      gain: 6,
    });

    const th0 = orbit.theta;
    const ph0 = orbit.phi;
    let tNow = 0;
    return {
      autoOrbit: false,
      overlayScene: overlay,
      layoutOverlay: (aspect) => hud.mesh.position.set(aspect - 0.56, -0.8, 0),
      placeCamera: () => {
        orbit.theta = clamp(orbit.theta, th0 - 0.2, th0 + 0.2);
        orbit.phi = clamp(orbit.phi, ph0 - 0.15, ph0 + 0.15);
        // sub-pixel handheld tremor
        const th = orbit.theta + Math.sin(tNow * 1.7) * 0.0012 + Math.sin(tNow * 2.9 + 1) * 0.0008;
        const ph = orbit.phi + Math.sin(tNow * 2.3) * 0.0006;
        camera.position.set(
          Math.sin(ph) * Math.cos(th) * orbit.radius,
          Math.cos(ph) * orbit.radius + orbit.targetY,
          Math.sin(ph) * Math.sin(th) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, -1);
      },
      resizePost: (pw, ph) => {
        sceneRT.forEach(disposeRT);
        hist.forEach(disposeRT);
        sceneRT = [makeRT(pw, ph), makeRT(pw, ph)];
        hist = [makeRT(pw, ph), makeRT(pw, ph)];
        resolveMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
        histValid = false;
        outProbe.reset();
        rawProbe.reset();
      },
      renderFrame: () => {
        const st = c.getState();
        const on = st.enabled;
        if (on !== lastOn) {
          histValid = false;
          lastOn = on;
          outProbe.reset();
          rawProbe.reset();
        }
        curIdx = 1 - curIdx;
        const cur = sceneRT[curIdx];
        renderer.setRenderTarget(cur);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);

        const w = hist[1 - readIdx];
        resolveMat.uniforms.tCurr.value = cur.texture;
        resolveMat.uniforms.tHist.value = hist[readIdx].texture;
        resolveMat.uniforms.uSmooth.value = st.params.smoothing ?? 0.86;
        resolveMat.uniforms.uKaris.value = clamp((st.params.karis ?? 100) / 100, 0, 1);
        resolveMat.uniforms.uOn.value = on ? 1 : 0;
        resolveMat.uniforms.uValid.value = histValid ? 1 : 0;
        pass.run(resolveMat, w);
        showMat.uniforms.tTex.value = w.texture;
        showMat.uniforms.uXray.value = st.xray ? 1 : 0;
        pass.run(showMat, null);

        outU.tTex.value = w.texture;
        rawU.tA.value = cur.texture;
        rawU.tB.value = sceneRT[1 - curIdx].texture;
        outProbe.update(8);
        if (histValid) rawProbe.update(8);
        readIdx = 1 - readIdx;
        histValid = true;
        hud.mesh.visible = st.xray;
      },
      update: (t) => {
        tNow = t;
        const st = c.getState();
        updateLouvers(t);
        lightA.position.set(Math.cos(t * 0.7) * 6, 4 + Math.sin(t * 0.9) * 1.5, 3 + Math.sin(t * 0.7) * 1.5);
        lightB.position.set(Math.cos(t * 0.5 + 2) * 6, 3 + Math.sin(t * 0.6) * 2, 2.5 + Math.cos(t * 0.5) * 1.5);
        const energy = outProbe.value;
        const calm = rawProbe.value > 1e-4 ? energy < rawProbe.value * 0.5 : st.enabled;
        const karisOn = st.enabled && (st.params.karis ?? 100) > 0;
        return `Flicker Energy ${(energy * 100).toFixed(2)} · Karis Weight ${karisOn ? 'ON' : 'OFF'} · Stability ${calm ? 'CALM' : 'STROBING'}`;
      },
      dispose: () => {
        pass.dispose();
        sceneRT.forEach(disposeRT);
        hist.forEach(disposeRT);
        resolveMat.dispose();
        showMat.dispose();
        outProbe.dispose();
        rawProbe.dispose();
        hud.dispose();
        bin.disposeAll();
      },
    };
  },
});
