import React, { useEffect, useRef } from 'react';

export interface ProfilerStageProps {
  conceptId: string;
  enabled: boolean;
  params: Record<string, number>;
  xray: boolean;
  resetSignal: number;
  onReadout: (text: string) => void;
}

/* ============================================================================
   LAB 1: FRUSTUM & OCCLUSION CULLING
   ============================================================================ */
const CullingLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, fov: params.fov ?? 65, range: params.range ?? 280, xray, onReadout });
  propsRef.current = { enabled, fov: params.fov ?? 65, range: params.range ?? 280, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Generate 140 deterministic world props
    const props: Array<{ nx: number; ny: number; r: number }> = [];
    for (let i = 0; i < 140; i++) {
      const a = i * 2.39996;
      const dist = 0.08 + Math.sqrt(i / 140) * 0.42;
      props.push({
        nx: 0.5 + Math.cos(a) * dist * 1.15,
        ny: 0.55 + Math.sin(a) * dist * 0.85,
        r: 4 + (i % 4),
      });
    }

    let aimAngle = -0.2;
    let pointerActive = false;
    let rafId = 0;
    let frame = 0;

    const updateAim = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      aimAngle = Math.atan2(my - rect.height * 0.56, mx - rect.width * 0.5);
    };

    const onMove = (e: PointerEvent) => {
      pointerActive = true;
      updateAim(e);
    };
    const onLeave = () => {
      pointerActive = false;
    };

    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);

    // Exact analytical Slab ray-vs-AABB intersection (never misses thin walls at long range!)
    const hitsWall = (
      x1: number, y1: number, x2: number, y2: number,
      rx: number, ry: number, rw: number, rh: number
    ) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      let tmin = 0;
      let tmax = 1;
      if (Math.abs(dx) < 1e-6) {
        if (x1 < rx || x1 > rx + rw) return false;
      } else {
        let tx1 = (rx - x1) / dx;
        let tx2 = (rx + rw - x1) / dx;
        if (tx1 > tx2) [tx1, tx2] = [tx2, tx1];
        tmin = Math.max(tmin, tx1);
        tmax = Math.min(tmax, tx2);
        if (tmin > tmax) return false;
      }
      if (Math.abs(dy) < 1e-6) {
        if (y1 < ry || y1 > ry + rh) return false;
      } else {
        let ty1 = (ry - y1) / dy;
        let ty2 = (ry + rh - y1) / dy;
        if (ty1 > ty2) [ty1, ty2] = [ty2, ty1];
        tmin = Math.max(tmin, ty1);
        tmax = Math.min(tmax, ty2);
        if (tmin > tmax) return false;
      }
      return tmax >= 0 && tmin <= 1;
    };

    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!pointerActive) aimAngle += dt * 0.45;

      const { enabled: cullOn, fov, range, xray: xOn, onReadout: report } = propsRef.current;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const cx = w * 0.5;
      const cy = h * 0.56;
      const halfFov = ((fov * Math.PI) / 180) / 2;

      // Occluder wall to the right-upper quadrant
      const wallX = cx + 95;
      const wallY = cy - 75;
      const wallW = 16;
      const wallH = 110;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // Grid
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Draw frustum cone
      ctx.fillStyle = cullOn ? 'rgba(59, 130, 246, 0.14)' : 'rgba(244, 91, 122, 0.08)';
      ctx.strokeStyle = cullOn ? '#3b82f6' : '#f45b7a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, range, aimAngle - halfFov, aimAngle + halfFov);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Occluder wall
      ctx.fillStyle = '#2d2d3a';
      ctx.strokeStyle = '#f5b82e';
      ctx.lineWidth = 2;
      ctx.fillRect(wallX, wallY, wallW, wallH);
      ctx.strokeRect(wallX, wallY, wallW, wallH);
      if (xOn) {
        ctx.fillStyle = '#f5b82e';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('OCCLUDER', wallX - 20, wallY - 8);
      }

      // Test & draw all 140 world objects
      let drawn = 0;
      let occluded = 0;
      for (const p of props) {
        const px = p.nx * w;
        const py = p.ny * h;
        const dx = px - cx;
        const dy = py - cy;
        const dist = Math.hypot(dx, dy);
        let diff = Math.atan2(dy, dx) - aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        const inFrustum = dist <= range && Math.abs(diff) <= halfFov;
        const isOccluded = inFrustum && hitsWall(cx, cy, px, py, wallX, wallY, wallW, wallH);
        const shouldDraw = !cullOn || (inFrustum && !isOccluded);

        if (shouldDraw) drawn += 1;
        if (isOccluded && cullOn) occluded += 1;

        ctx.fillStyle = shouldDraw
          ? '#34d399'
          : isOccluded && xOn
            ? 'rgba(245, 184, 46, 0.45)'
            : 'rgba(152, 150, 160, 0.16)';
        ctx.fillRect(px - p.r, py - p.r, p.r * 2, p.r * 2);
      }

      // Camera origin
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 7, cy - 7, 14, 14);

      // Header
      ctx.fillStyle = '#3b82f6';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('SCENE · FRUSTUM & OCCLUSION CULLING', 18, 26);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.fillText('VISIBILITY CONE', 18, 52);
      ctx.fillStyle = 'rgba(220,218,226,0.78)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText('Move mouse to sweep the camera — green objects are drawn, dimmed objects are culled', 18, 72);

      // Simulated GPU draw time bar in top-right
      const simMs = (drawn * 0.14).toFixed(1);
      const overBudget = parseFloat(simMs) > 16.6;
      ctx.fillStyle = '#131318';
      ctx.strokeStyle = overBudget ? '#f45b7a' : '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.fillRect(w - 190, 16, 174, 58);
      ctx.strokeRect(w - 190, 16, 174, 58);
      ctx.fillStyle = '#9896a0';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText(`DRAWN: ${drawn} / ${props.length}`, w - 178, 36);
      ctx.fillStyle = overBudget ? '#f45b7a' : '#34d399';
      ctx.fillText(`GPU EST: ${simMs}ms`, w - 178, 54);
      if (occluded > 0 && xOn) {
        ctx.fillStyle = '#f5b82e';
        ctx.fillText(`OCCLUDED: ${occluded}`, w - 178, 68);
      }

      frame += 1;
      if (frame % 6 === 0) {
        report(`${drawn}/${props.length} DRAWN · ${simMs}ms`);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 2: LEVEL OF DETAIL (LOD0 -> LOD1 -> LOD2 Mesh Inspector)
   ============================================================================ */
const LodLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, cameraDist: params.cameraDist ?? 54, xray, onReadout });
  propsRef.current = { enabled, cameraDist: params.cameraDist ?? 54, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let time = 0;
    let last = performance.now();
    let frame = 0;

    const drawPolyMesh = (
      cx: number,
      cy: number,
      radius: number,
      segments: number,
      rot: number,
      color: string,
      wire: boolean
    ) => {
      ctx.beginPath();
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI * 2 + rot;
        const r = radius * (1 + Math.sin(a * 3) * 0.12);
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = `${color}22`;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Inner triangulation spokes
      if (wire) {
        ctx.strokeStyle = `${color}66`;
        ctx.lineWidth = 1;
        for (let i = 0; i < segments; i++) {
          const a = (i / segments) * Math.PI * 2 + rot;
          const r = radius * (1 + Math.sin(a * 3) * 0.12);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          ctx.stroke();
        }
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;

      const { enabled: lodOn, cameraDist, xray: xOn, onReadout: report } = propsRef.current;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      // Determine LOD tier
      let tier = 0;
      let segs = 48;
      let tris = 4800;
      let tierColor = '#34d399';
      if (lodOn) {
        if (cameraDist >= 70) {
          tier = 2;
          segs = 7;
          tris = 320;
          tierColor = '#f45b7a';
        } else if (cameraDist >= 38) {
          tier = 1;
          segs = 18;
          tris = 1400;
          tierColor = '#f5b82e';
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // Left side: magnified wireframe inspector showing actual vertex density
      const leftX = w * 0.34;
      const centerY = h * 0.56;
      drawPolyMesh(leftX, centerY, 96, segs, time * 0.4, tierColor, true);

      ctx.fillStyle = tierColor;
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillText(`LOD${tier} · ${tris} TRIS`, leftX - 66, centerY + 132);

      // Right side: actual projected on-screen size at cameraDist!
      const rightX = w * 0.74;
      const screenRadius = Math.max(10, 1200 / (cameraDist + 6));
      drawPolyMesh(rightX, centerY, screenRadius, segs, time * 0.4, '#f4f2ee', xOn);

      ctx.fillStyle = '#9896a0';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(`SCREEN SIZE AT ${cameraDist}m`, rightX - 72, centerY + 132);

      // Header
      ctx.fillStyle = '#3b82f6';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('SCENE · LEVEL OF DETAIL (LOD)', 18, 26);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.fillText('GEOMETRY INSPECTOR', 18, 52);
      ctx.fillStyle = 'rgba(220,218,226,0.78)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText('Left: zoomed mesh density · Right: actual on-screen size as you sweep Camera Distance', 18, 72);

      frame += 1;
      if (frame % 8 === 0) {
        const saved = Math.round((1 - tris / 4800) * 100);
        report(lodOn ? `LOD${tier} · -${saved}% TRIS` : `LOD0 · 4800 TRIS`);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 3: FRAME BUDGET (16.6ms Live Profiler & Hitch Visualizer)
   ============================================================================ */
const FrameBudgetLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, load: params.load ?? 60, xray, onReadout });
  propsRef.current = { enabled, load: params.load ?? 60, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    type FrameSample = { physics: number; ai: number; render: number; spike: number; total: number };
    const history: FrameSample[] = [];
    let rafId = 0;
    let tick = 0;
    let puckX = 0;
    let hitchHold = 0;

    const loop = () => {
      const { enabled: budgetOn, load, xray: xOn, onReadout: report } = propsRef.current;
      tick += 1;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      // Generate realistic subsystem timings
      const factor = load / 60;
      const physics = (2.1 + Math.sin(tick * 0.12) * 0.3) * factor;
      const ai = (budgetOn ? 2.4 : 4.2 + Math.cos(tick * 0.08) * 1.2) * factor;
      const render = (budgetOn ? 6.2 : 9.4) * factor;
      const isSpike = !budgetOn && tick % 48 === 0;
      const spike = isSpike ? 14.5 : 0;
      const total = physics + ai + render + spike;

      if (isSpike) hitchHold = 8;
      if (hitchHold > 0) {
        hitchHold -= 1;
      } else {
        const stepSpeed = total > 16.6 ? 1.8 : 3.6;
        puckX = (puckX + stepSpeed) % 180;
      }

      history.push({ physics, ai, render, spike, total });
      if (history.length > 90) history.shift();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // Chart area
      const gx = 32;
      const gy = 110;
      const gw = w - 64;
      const gh = h - 160;
      const maxMs = 36;
      const msToY = (ms: number) => gy + gh - Math.min(1, ms / maxMs) * gh;

      // Chart background
      ctx.fillStyle = '#111116';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = '#282834';
      ctx.strokeRect(gx, gy, gw, gh);

      // Stacked bars
      const barW = gw / 90;
      history.forEach((s, i) => {
        const bx = gx + i * barW;
        const drawSeg = (startMs: number, durMs: number, col: string) => {
          const yTop = msToY(startMs + durMs);
          const yBot = msToY(startMs);
          ctx.fillStyle = col;
          ctx.fillRect(bx + 1, yTop, Math.max(1, barW - 2), Math.max(1, yBot - yTop));
        };
        drawSeg(0, s.physics, '#34d399');
        drawSeg(s.physics, s.ai, '#f5b82e');
        drawSeg(s.physics + s.ai, s.render, '#3b82f6');
        if (s.spike > 0) drawSeg(s.physics + s.ai + s.render, s.spike, '#f45b7a');
      });

      // 16.6ms (60 FPS) budget line
      const y60 = msToY(16.67);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(gx, y60);
      ctx.lineTo(gx + gw, y60);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#34d399';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText('16.6ms (60 FPS BUDGET)', gx + 8, y60 - 6);

      // 33.3ms (30 FPS) line
      const y30 = msToY(33.3);
      ctx.strokeStyle = 'rgba(244, 91, 122, 0.5)';
      ctx.beginPath();
      ctx.moveTo(gx, y30);
      ctx.lineTo(gx + gw, y30);
      ctx.stroke();
      ctx.fillStyle = '#f45b7a';
      ctx.fillText('33.3ms (30 FPS)', gx + 8, y30 - 5);

      // Motion smoothness tester puck (top right)
      const px0 = w - 216;
      const py0 = 26;
      ctx.fillStyle = '#131318';
      ctx.strokeStyle = hitchHold > 0 ? '#f45b7a' : '#3a3a4a';
      ctx.fillRect(px0, py0, 184, 48);
      ctx.strokeRect(px0, py0, 184, 48);
      ctx.fillStyle = '#9896a0';
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillText('MOTION SMOOTHNESS TEST', px0 + 8, py0 + 15);
      ctx.fillStyle = hitchHold > 0 ? '#f45b7a' : '#34d399';
      ctx.fillRect(px0 + 4 + puckX * 0.9, py0 + 24, 16, 16);

      // Legend
      if (xOn) {
        const legY = h - 22;
        const items = [
          { l: 'PHYSICS', c: '#34d399' },
          { l: 'AI', c: '#f5b82e' },
          { l: 'RENDER', c: '#3b82f6' },
          { l: 'HITCH SPIKE', c: '#f45b7a' },
        ];
        items.forEach((it, idx) => {
          const lx = gx + idx * 105;
          ctx.fillStyle = it.c;
          ctx.fillRect(lx, legY - 8, 9, 9);
          ctx.fillStyle = '#d2d0d8';
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.fillText(it.l, lx + 14, legY);
        });
      }

      // Header
      ctx.fillStyle = '#3b82f6';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('SCENE · FRAME BUDGET (16.6ms)', 18, 26);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.fillText('LIVE FRAME-TIME PROFILER', 18, 52);
      ctx.fillStyle = 'rgba(220,218,226,0.78)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText('Every frame must finish below 16.6ms for locked 60 FPS — watch the puck hitch on spikes', 18, 72);

      if (tick % 8 === 0) {
        const sorted = [...history].map((s) => s.total).sort((a, b) => a - b);
        const p99 = sorted[Math.floor(sorted.length * 0.98)] ?? total;
        report(`${total.toFixed(1)}ms · p99 ${p99.toFixed(1)}ms`);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 4: OVERDRAW THERMAL HEATMAP
   ============================================================================ */
const OverdrawLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, layers: params.layers ?? 24, xray, onReadout });
  propsRef.current = { enabled, layers: params.layers ?? 24, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let time = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;

      const { enabled: optOn, layers, xray: xOn, onReadout: report } = propsRef.current;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.56;
      const activeLayers = optOn ? Math.min(8, Math.ceil(layers * 0.35)) : layers;
      const quadSize = optOn ? 88 : 165;

      // Additive thermal accumulation when X-Ray is ON, soft smoke quads otherwise
      let centerOverlap = 0;
      ctx.save();
      ctx.globalCompositeOperation = xOn ? 'lighter' : 'source-over';
      for (let i = 0; i < activeLayers; i++) {
        const a = i * 1.9 + time * 0.5;
        const spread = optOn ? 38 : 26;
        const qx = cx + Math.cos(a) * (spread + (i % 5) * 14);
        const qy = cy + Math.sin(a * 0.8) * (spread * 0.7 + (i % 4) * 10);
        if (Math.abs(qx - cx) <= quadSize / 2 && Math.abs(qy - cy) <= quadSize / 2) {
          centerOverlap += 1;
        }

        if (xOn) {
          ctx.fillStyle = 'rgba(42, 18, 10, 0.42)';
          ctx.fillRect(qx - quadSize / 2, qy - quadSize / 2, quadSize, quadSize);
          ctx.strokeStyle = 'rgba(255, 107, 74, 0.25)';
          ctx.lineWidth = 1;
          ctx.strokeRect(qx - quadSize / 2, qy - quadSize / 2, quadSize, quadSize);
        } else {
          ctx.fillStyle = 'rgba(180, 195, 225, 0.08)';
          ctx.fillRect(qx - quadSize / 2, qy - quadSize / 2, quadSize, quadSize);
        }
      }
      ctx.restore();

      // Header
      ctx.fillStyle = '#3b82f6';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('SCENE · TRANSLUCENT OVERDRAW', 18, 26);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.fillText(xOn ? 'GPU THERMAL OVERDRAW VIEW' : 'SMOKE VFX STACK', 18, 52);
      ctx.fillStyle = 'rgba(220,218,226,0.78)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText('Brighter red/white hotspots = same pixel shaded over and over (fill-rate bottleneck)', 18, 72);

      frame += 1;
      if (frame % 8 === 0) {
        report(`PEAK ${centerOverlap}× / ${activeLayers} QUADS`);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 5: TELEMETRY & PLAYTEST HEATMAPS
   ============================================================================ */
const TelemetryHeatmapLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const customDeathsRef = useRef<Array<{ nx: number; ny: number }>>([]);
  const propsRef = useRef({ enabled, samples: params.samples ?? 160, xray, onReadout });
  propsRef.current = { enabled, samples: params.samples ?? 160, xray, onReadout };

  useEffect(() => {
    customDeathsRef.current = [];
  }, [resetSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Deterministic seeded playtest death clusters (unfair spike choke-point + boss room)
    const simDeaths: Array<{ nx: number; ny: number }> = [];
    for (let i = 0; i < 300; i++) {
      const r1 = Math.sin(i * 12.9898) * 43758.5453;
      const u = r1 - Math.floor(r1);
      const r2 = Math.sin(i * 78.233) * 43758.5453;
      const v = r2 - Math.floor(r2);

      if (i % 5 !== 0) {
        // Unfair choke-point spike trap in center corridor!
        simDeaths.push({ nx: 0.48 + (u - 0.5) * 0.08, ny: 0.56 + (v - 0.5) * 0.12 });
      } else {
        // Boss arena right room
        simDeaths.push({ nx: 0.78 + (u - 0.5) * 0.12, ny: 0.56 + (v - 0.5) * 0.22 });
      }
    }

    const onClick = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      customDeathsRef.current.push({
        nx: (e.clientX - rect.left) / rect.width,
        ny: (e.clientY - rect.top) / rect.height,
      });
    };
    canvas.addEventListener('pointerdown', onClick);

    let rafId = 0;
    let frame = 0;

    const loop = () => {
      const { enabled: heatOn, samples, xray: xOn, onReadout: report } = propsRef.current;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // Draw miniature dungeon level blueprint
      const rooms = [
        { x: w * 0.1, y: h * 0.42, rw: w * 0.22, rh: h * 0.28, label: 'SPAWN' },
        { x: w * 0.32, y: h * 0.5, rw: w * 0.32, rh: h * 0.12, label: 'CHOKE CORRIDOR' },
        { x: w * 0.42, y: h * 0.25, rw: w * 0.14, rh: h * 0.25, label: 'SECRET (0% VISITS)' },
        { x: w * 0.64, y: h * 0.36, rw: w * 0.26, rh: h * 0.4, label: 'BOSS ROOM' },
      ];

      for (const rm of rooms) {
        ctx.fillStyle = '#15151d';
        ctx.strokeStyle = '#3a3a4a';
        ctx.lineWidth = 2;
        ctx.fillRect(rm.x, rm.y, rm.rw, rm.rh);
        ctx.strokeRect(rm.x, rm.y, rm.rw, rm.rh);
        ctx.fillStyle = '#7c7a88';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText(rm.label, rm.x + 8, rm.y + 18);
      }

      // Draw Heatmap overlay when enabled
      const allPoints = [...simDeaths.slice(0, samples), ...customDeathsRef.current];
      if (heatOn) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const pt of allPoints) {
          const px = pt.nx * w;
          const py = pt.ny * h;
          const grad = ctx.createRadialGradient(px, py, 1, px, py, 26);
          grad.addColorStop(0, 'rgba(244, 63, 94, 0.24)');
          grad.addColorStop(0.5, 'rgba(245, 184, 46, 0.10)');
          grad.addColorStop(1, 'rgba(245, 184, 46, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(px, py, 26, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (xOn && allPoints.length > 0) {
          const chokeCount = allPoints.filter(
            (pt) => pt.nx >= 0.32 && pt.nx <= 0.64 && pt.ny >= 0.46 && pt.ny <= 0.66
          ).length;
          const chokePct = Math.round((chokeCount / allPoints.length) * 100);
          ctx.fillStyle = '#f43f5e';
          ctx.font = '700 10px "Silkscreen", monospace';
          ctx.fillText(`! ${chokePct}% DEATH SPIKE`, w * 0.41, h * 0.69);
        }
      }

      // Header
      ctx.fillStyle = '#f43f5e';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('SCENE · TELEMETRY & HEATMAPS', 18, 26);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.fillText('PLAYTEST DEATH MAP', 18, 52);
      ctx.fillStyle = 'rgba(220,218,226,0.78)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText('Click anywhere on the map to log extra deaths — toggle OFF to see blind level design', 18, 72);

      frame += 1;
      if (frame % 10 === 0) {
        report(heatOn ? `${allPoints.length} EVENTS LOGGED` : 'HEATMAP HIDDEN');
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onClick);
    };
  }, []);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

export const ProfilerStage: React.FC<ProfilerStageProps> = (props) => {
  switch (props.conceptId) {
    case 'culling-frustum-occlusion-distance-small-object':
      return <CullingLab {...props} />;
    case 'lod-level-of-detail':
      return <LodLab {...props} />;
    case 'frame-budget':
      return <FrameBudgetLab {...props} />;
    case 'overdraw':
      return <OverdrawLab {...props} />;
    case 'telemetry-heatmaps':
      return <TelemetryHeatmapLab {...props} />;
    default:
      return <CullingLab {...props} />;
  }
};
