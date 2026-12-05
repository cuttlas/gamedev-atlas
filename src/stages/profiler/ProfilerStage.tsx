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

/* ============================================================================
   SHARED HELPERS (labs 6-8)
   ============================================================================ */
const fitCanvas = (canvas: HTMLCanvasElement) => {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  return { w, h, dpr };
};

const drawLabHeader = (
  ctx: CanvasRenderingContext2D,
  scene: string,
  title: string,
  sub: string
) => {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3b82f6';
  ctx.font = '700 10px "Silkscreen", monospace';
  ctx.fillText(scene, 18, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px "Chakra Petch", sans-serif';
  ctx.fillText(title, 18, 52);
  ctx.fillStyle = 'rgba(220,218,226,0.78)';
  ctx.font = '500 13px "Space Grotesk", sans-serif';
  ctx.fillText(sub, 18, 72);
};

const FRAME_BUDGET_MS = 1000 / 60;

/* ============================================================================
   LAB 6: INSTANCING & BATCHING (CPU Draw-Call Timeline)
   ============================================================================ */
// Real-world-ish driver cost model: each individual draw call costs the CPU
// state validation + command encoding (~0.06ms). An instanced batch is one call
// plus a bulk upload of per-instance matrices.
const DRAW_CALL_MS = 0.06;
const BATCH_SETUP_MS = 1.15;
const INSTANCE_UPLOAD_MS = 0.0006;

const InstancingLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, count: params.count ?? 400, xray, onReadout });
  propsRef.current = { enabled, count: params.count ?? 400, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const HIST = 90;
    const history: number[] = [];
    let animTime = 0;
    let acc = 0;
    let last = performance.now();
    let frame = 0;
    let rafId = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const { enabled: instanced, count: n, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);

      // --- Real cost model ---------------------------------------------------
      const wobble = 1 + Math.sin(frame * 0.21) * 0.04 + Math.sin(frame * 0.07) * 0.03;
      const calls = instanced ? 1 : n;
      const cpuMs = (instanced ? BATCH_SETUP_MS + n * INSTANCE_UPLOAD_MS : 1.2 + n * DRAW_CALL_MS) * wobble;
      const frameMs = Math.max(FRAME_BUDGET_MS, cpuMs);
      const fps = 1000 / frameMs;
      const over = cpuMs > FRAME_BUDGET_MS;

      // The animation only advances when a frame actually completes: when the
      // CPU is overloaded the whole scene visibly chops along at `fps`.
      acc += dt;
      const step = frameMs / 1000;
      if (acc >= step) {
        animTime += step * Math.floor(acc / step);
        acc %= step;
      }

      history.push(cpuMs);
      if (history.length > HIST) history.shift();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- Isometric prop field ---------------------------------------------
      const panelH = 176;
      const panelTop = h - panelH;
      const fieldX = 18;
      const fieldY = 92;
      const fieldW = w - 36;
      const fieldH = Math.max(60, panelTop - fieldY - 10);
      const side = Math.ceil(Math.sqrt(n));
      const tw = Math.max(4, Math.min(fieldW / side, (fieldH * 2) / side));
      const th = tw / 2;
      const originX = fieldX + fieldW / 2;
      const originY = fieldY + (fieldH - side * th) / 2 + th * 0.5;
      const cube = tw * 0.34;

      ctx.save();
      ctx.beginPath();
      ctx.rect(fieldX, fieldY, fieldW, fieldH);
      ctx.clip();
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(fieldX, fieldY, fieldW, fieldH);

      for (let i = 0; i < n; i++) {
        const gx = i % side;
        const gy = Math.floor(i / side);
        const sx = originX + (gx - gy) * (tw / 2);
        const sy = originY + (gx + gy) * (th / 2);
        const bob = Math.sin(animTime * 3.2 + gx * 0.55 + gy * 0.38) * tw * 0.22;
        const cy = sy - bob;
        const hh = cube * 0.9;

        let top: string;
        let left: string;
        let right: string;
        if (xOn) {
          if (instanced) {
            top = '#60a5fa';
            left = '#2563eb';
            right = '#1d4ed8';
          } else {
            const hue = (i * 137.508) % 360;
            top = `hsl(${hue},85%,66%)`;
            left = `hsl(${hue},80%,48%)`;
            right = `hsl(${hue},80%,36%)`;
          }
        } else {
          const t = 0.5 + 0.5 * Math.sin(animTime * 3.2 + gx * 0.55 + gy * 0.38);
          top = `rgb(${Math.round(52 + t * 40)},${Math.round(211 - t * 30)},${Math.round(153 + t * 20)})`;
          left = '#1f9e74';
          right = '#15705a';
        }

        ctx.fillStyle = left;
        ctx.beginPath();
        ctx.moveTo(sx - cube, cy);
        ctx.lineTo(sx, cy + cube * 0.5);
        ctx.lineTo(sx, cy + cube * 0.5 + hh);
        ctx.lineTo(sx - cube, cy + hh);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = right;
        ctx.beginPath();
        ctx.moveTo(sx + cube, cy);
        ctx.lineTo(sx, cy + cube * 0.5);
        ctx.lineTo(sx, cy + cube * 0.5 + hh);
        ctx.lineTo(sx + cube, cy + hh);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = top;
        ctx.beginPath();
        ctx.moveTo(sx, cy - cube * 0.5);
        ctx.lineTo(sx + cube, cy);
        ctx.lineTo(sx, cy + cube * 0.5);
        ctx.lineTo(sx - cube, cy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = over ? '#f45b7a' : '#282834';
      ctx.lineWidth = over ? 2 : 1;
      ctx.strokeRect(fieldX, fieldY, fieldW, fieldH);

      if (over) {
        ctx.fillStyle = '#f45b7a';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`DRIVER STALL · ${fps.toFixed(0)} FPS · FIELD CHOPPING`, fieldX + 10, fieldY + 18);
      }

      // --- CPU draw-call timeline -------------------------------------------
      const gx0 = 18;
      const gw = w - 36;
      const maxMs = 40;
      const msToX = (ms: number) => gx0 + (Math.min(maxMs, ms) / maxMs) * gw;

      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        instanced ? 'CPU DRAW-CALL TIMELINE · 1 INSTANCED BATCH' : `CPU DRAW-CALL TIMELINE · ${n} INDIVIDUAL CALLS`,
        gx0,
        panelTop + 14
      );

      const stripY = panelTop + 22;
      const stripH = 34;
      ctx.fillStyle = '#111116';
      ctx.fillRect(gx0, stripY, gw, stripH);
      ctx.strokeStyle = '#282834';
      ctx.lineWidth = 1;
      ctx.strokeRect(gx0, stripY, gw, stripH);

      if (instanced) {
        const bw = Math.max(3, msToX(cpuMs) - gx0);
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(gx0, stripY + 1, bw, stripH - 2);
        if (xOn) {
          const setupW = (BATCH_SETUP_MS / cpuMs) * bw;
          ctx.fillStyle = '#93c5fd';
          ctx.fillRect(gx0, stripY + 1, Math.min(bw, setupW), stripH - 2);
        }
      } else {
        const segW = (cpuMs / n / maxMs) * gw;
        for (let i = 0; i < n; i++) {
          const x0 = gx0 + i * segW;
          if (x0 >= gx0 + gw) break;
          ctx.fillStyle = xOn ? `hsl(${(i * 137.508) % 360},85%,60%)` : i % 2 === 0 ? '#f45b7a' : '#d6405f';
          ctx.fillRect(x0, stripY + 1, Math.max(0.6, segW - (segW > 2 ? 0.6 : 0)), stripH - 2);
        }
      }

      const yb = msToX(FRAME_BUDGET_MS);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(yb, stripY - 4);
      ctx.lineTo(yb, stripY + stripH + 4);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#34d399';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('16.6ms BUDGET', yb + 6, stripY + stripH + 14);

      const labelX = Math.min(gx0 + gw - 4, msToX(cpuMs) + 8);
      ctx.fillStyle = over ? '#f45b7a' : '#34d399';
      ctx.textAlign = cpuMs > maxMs * 0.8 ? 'right' : 'left';
      const labelPos = cpuMs > maxMs * 0.8 ? gx0 + gw - 8 : labelX;
      if (cpuMs > maxMs * 0.8) ctx.fillStyle = '#ffffff';
      ctx.fillText(`${cpuMs.toFixed(1)}ms${cpuMs > maxMs ? ' ▶' : ''}`, labelPos, stripY + stripH / 2 + 4);
      ctx.textAlign = 'left';

      // History bars
      const histY = stripY + stripH + 24;
      const histH = Math.max(24, h - histY - 12);
      ctx.fillStyle = '#111116';
      ctx.fillRect(gx0, histY, gw, histH);
      ctx.strokeStyle = '#282834';
      ctx.strokeRect(gx0, histY, gw, histH);
      const barW = gw / HIST;
      history.forEach((ms, i) => {
        const bh = (Math.min(maxMs, ms) / maxMs) * histH;
        ctx.fillStyle = ms > FRAME_BUDGET_MS ? '#f45b7a' : '#34d399';
        ctx.fillRect(gx0 + i * barW + 0.5, histY + histH - bh, Math.max(1, barW - 1), bh);
      });
      const yHist = histY + histH - (FRAME_BUDGET_MS / maxMs) * histH;
      ctx.strokeStyle = 'rgba(52,211,153,0.8)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(gx0, yHist);
      ctx.lineTo(gx0 + gw, yHist);
      ctx.stroke();
      ctx.setLineDash([]);

      // Header + badge
      drawLabHeader(
        ctx,
        'SCENE · INSTANCING & BATCHING',
        instanced ? 'ONE INSTANCED DRAW CALL' : 'ONE DRAW CALL PER PROP',
        'Each prop OFF = its own CPU-submitted draw call. ON = every prop drawn in a single instanced batch.'
      );
      ctx.fillStyle = '#131318';
      ctx.strokeStyle = over ? '#f45b7a' : '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.fillRect(w - 190, 16, 174, 58);
      ctx.strokeRect(w - 190, 16, 174, 58);
      ctx.fillStyle = '#9896a0';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText(`DRAW CALLS: ${calls}`, w - 178, 36);
      ctx.fillStyle = over ? '#f45b7a' : '#34d399';
      ctx.fillText(`${fps.toFixed(0)} FPS · CPU ${cpuMs.toFixed(1)}ms`, w - 178, 54);

      frame += 1;
      if (frame % 6 === 0) {
        report(`${calls} CALL${calls === 1 ? '' : 'S'} · ${cpuMs.toFixed(1)}ms CPU · ${fps.toFixed(0)} FPS`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 7: FRAME PACING (average FPS lies — present-interval jitter judders)
   ============================================================================ */
const FramePacingLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, jitter: params.jitter ?? 8, xray, onReadout });
  propsRef.current = { enabled, jitter: params.jitter ?? 8, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SPEED = 720; // world scroll speed, px/s
    const STEP = (SPEED * FRAME_BUDGET_MS) / 1000; // game advances a fixed 12px per presented frame
    const BARS = 48;
    const STRIPE = 24;

    const t0 = performance.now();
    let lastPresentT = t0;
    let nextPresent = t0 + FRAME_BUDGET_MS;
    let frameIdx = 0;
    let parity = 0;
    let dispX = 0;
    let frame = 0;
    let rafId = 0;
    const intervals: number[] = [];

    const loop = (now: number) => {
      const { enabled: steady, jitter, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);

      // Resync after a hidden tab / long stall
      if (now - nextPresent > 250) {
        lastPresentT = now;
        nextPresent = now + FRAME_BUDGET_MS;
      }

      // Process every present event that came due. Intervals alternate
      // short/long around 16.67ms so the AVERAGE stays exactly 60 FPS.
      let guard = 0;
      while (nextPresent <= now && guard++ < 12) {
        frameIdx += 1;
        dispX = frameIdx * STEP;
        intervals.push(nextPresent - lastPresentT);
        if (intervals.length > BARS) intervals.shift();
        lastPresentT = nextPresent;
        const delta = steady ? 0 : parity % 2 === 0 ? -jitter : jitter;
        parity += 1;
        nextPresent += FRAME_BUDGET_MS + delta;
      }

      const idealX = ((now - t0) / 1000) * SPEED;

      // --- Stats ---
      const n = intervals.length;
      const mean = n ? intervals.reduce((a, b) => a + b, 0) / n : FRAME_BUDGET_MS;
      const sd = n ? Math.sqrt(intervals.reduce((a, b) => a + (b - mean) ** 2, 0) / n) : 0;
      const worst = n ? Math.max(...intervals) : FRAME_BUDGET_MS;
      const avgFps = 1000 / mean;
      const judder = !steady && jitter >= 3;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- Scrolling motion lane ---
      const laneX = 18;
      const laneW = w - 36;
      const laneY = 96;
      const laneH = 112;
      ctx.save();
      ctx.beginPath();
      ctx.rect(laneX, laneY, laneW, laneH);
      ctx.clip();
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(laneX, laneY, laneW, laneH);
      const off = dispX % (STRIPE * 2);
      for (let x = -STRIPE * 2; x < laneW + STRIPE * 2; x += STRIPE * 2) {
        ctx.fillStyle = judder ? 'rgba(244,91,122,0.55)' : 'rgba(59,130,246,0.6)';
        ctx.fillRect(laneX + x - off, laneY, STRIPE, laneH);
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.fillRect(laneX + x - off + STRIPE, laneY, STRIPE, laneH);
      }
      // Fixed "player" reticle the world scrolls past
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(laneX + laneW * 0.5 - 22, laneY + laneH / 2 - 22, 44, 44);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(laneX + laneW * 0.5 - 14, laneY + laneH / 2 - 14, 28, 28);
      ctx.restore();
      ctx.strokeStyle = judder ? '#f45b7a' : '#3a3a4a';
      ctx.lineWidth = judder ? 2 : 1;
      ctx.strokeRect(laneX, laneY, laneW, laneH);

      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillStyle = judder ? '#f45b7a' : '#34d399';
      ctx.textAlign = 'left';
      ctx.fillText(
        steady
          ? 'STEADY PACING · 16.67ms EVERY FRAME'
          : jitter === 0
            ? 'JITTER 0ms · INTERVALS HAPPEN TO BE EVEN'
            : `BAD PACING · ${Math.max(1, FRAME_BUDGET_MS - jitter).toFixed(0)} / ${(FRAME_BUDGET_MS + jitter).toFixed(0)}ms ALTERNATING`,
        laneX,
        laneY + laneH + 16
      );

      // X-Ray: ghost lane with ideal (evenly timed) position and error readout
      const ghostY = laneY + laneH + 24;
      const ghostH = 14;
      if (xOn) {
        const offI = idealX % (STRIPE * 2);
        ctx.save();
        ctx.beginPath();
        ctx.rect(laneX, ghostY, laneW, ghostH);
        ctx.clip();
        ctx.fillStyle = '#0d0d12';
        ctx.fillRect(laneX, ghostY, laneW, ghostH);
        for (let x = -STRIPE * 2; x < laneW + STRIPE * 2; x += STRIPE * 2) {
          ctx.fillStyle = 'rgba(52,211,153,0.55)';
          ctx.fillRect(laneX + x - offI, ghostY, STRIPE, ghostH);
        }
        ctx.restore();
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1;
        ctx.strokeRect(laneX, ghostY, laneW, ghostH);
        const err = idealX - dispX;
        ctx.fillStyle = '#d2d0d8';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`IDEAL (WALL-CLOCK) VS SHOWN: ${err >= 0 ? '+' : ''}${err.toFixed(1)}px`, laneX + laneW, laneY + laneH + 16);
        ctx.textAlign = 'left';
      }

      // --- Frame-interval graph ---
      const gX = 18;
      const gW = w - 36;
      const gY = ghostY + ghostH + 30;
      const gH = Math.max(50, h - gY - 34);
      const maxMs = 40;
      const msToY = (ms: number) => gY + gH - Math.min(1, ms / maxMs) * gH;

      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME-INTERVAL GRAPH · TIME BETWEEN PRESENTS', gX, gY - 8);

      ctx.fillStyle = '#111116';
      ctx.fillRect(gX, gY, gW, gH);
      ctx.strokeStyle = '#282834';
      ctx.lineWidth = 1;
      ctx.strokeRect(gX, gY, gW, gH);

      const bw = gW / BARS;
      intervals.forEach((iv, i) => {
        const x = gX + (BARS - intervals.length + i) * bw;
        const dev = Math.abs(iv - FRAME_BUDGET_MS);
        ctx.fillStyle = dev < 1.5 ? '#34d399' : iv > FRAME_BUDGET_MS ? '#f45b7a' : '#f5b82e';
        const y = msToY(iv);
        ctx.fillRect(x + 1, y, Math.max(1, bw - 2), gY + gH - y);
        if (xOn && i >= intervals.length - 14 && bw > 14) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '600 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(iv.toFixed(0), x + bw / 2, Math.max(gY + 10, y - 3));
          ctx.textAlign = 'left';
        }
      });

      const yb = msToY(FRAME_BUDGET_MS);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(gX, yb);
      ctx.lineTo(gX + gW, yb);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#34d399';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText('16.67ms = 60 FPS', gX + 8, yb - 6);

      ctx.fillStyle = judder ? '#f45b7a' : '#d2d0d8';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(
        `AVG ${avgFps.toFixed(1)} FPS   ·   σ ${sd.toFixed(1)}ms   ·   WORST ${worst.toFixed(1)}ms`,
        gX,
        gY + gH + 20
      );

      // Header + badge
      drawLabHeader(
        ctx,
        'SCENE · FRAME PACING',
        'AVERAGE FPS LIES',
        '60 FPS on average — but is it even? Watch the stripes and the interval graph.'
      );
      ctx.fillStyle = '#131318';
      ctx.strokeStyle = judder ? '#f45b7a' : '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.fillRect(w - 190, 16, 174, 58);
      ctx.strokeRect(w - 190, 16, 174, 58);
      ctx.fillStyle = '#9896a0';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText(`FPS COUNTER: ${avgFps.toFixed(0)}`, w - 178, 36);
      ctx.fillStyle = judder ? '#f45b7a' : '#34d399';
      ctx.fillText(judder ? 'FEELS: JUDDER' : 'FEELS: SMOOTH', w - 178, 54);

      frame += 1;
      if (frame % 6 === 0) {
        report(`${avgFps.toFixed(0)} FPS AVG · σ ${sd.toFixed(1)}ms · ${worst.toFixed(1)}ms WORST`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 8: CPU-BOUND vs GPU-BOUND (dual-pipeline profiler)
   ============================================================================ */
// CPU: AI + physics scale with unit count, plus fixed draw submission.
// GPU: vertex work scales a little with units, pixel shading scales with res².
const cpuParts = (units: number) => ({ ai: units * 0.028, phys: units * 0.017, submit: 3.0 });
const gpuParts = (res: number, units: number) => ({ vert: 3.0 + units * 0.006, pixel: 14 * (res / 100) * (res / 100) });
const pipelineFrameMs = (cpu: number, gpu: number, overlap: boolean) => (overlap ? Math.max(cpu, gpu) : cpu + gpu);
const totalCpu = (units: number) => {
  const p = cpuParts(units);
  return p.ai + p.phys + p.submit;
};
const totalGpu = (res: number, units: number) => {
  const p = gpuParts(res, units);
  return p.vert + p.pixel;
};

const BoundLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, res: params.res ?? 140, units: params.units ?? 150, xray, onReadout });
  propsRef.current = { enabled, res: params.res ?? 140, units: params.units ?? 150, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const off = document.createElement('canvas');
    const offCtx = off.getContext('2d');

    let rafId = 0;
    let time = 0;
    let last = performance.now();
    let frame = 0;

    const hatch = (x: number, y: number, bw: number, bh: number, color: string) => {
      if (bh <= 1) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, bw, bh);
      ctx.clip();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      for (let k = -bh; k < bw + bh; k += 7) {
        ctx.beginPath();
        ctx.moveTo(x + k, y + bh);
        ctx.lineTo(x + k + bh, y);
        ctx.stroke();
      }
      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: overlap, res, units, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);

      const wob = 1 + Math.sin(time * 2.3) * 0.02;
      const cp = cpuParts(units);
      const gp = gpuParts(res, units);
      const cpuMs = (cp.ai + cp.phys + cp.submit) * wob;
      const gpuMs = (gp.vert + gp.pixel) * wob;
      const frameMs = pipelineFrameMs(cpuMs, gpuMs, overlap);
      const fps = 1000 / frameMs;
      const gpuBound = gpuMs > cpuMs;

      // What-if counterfactuals (same real model, one knob changed)
      const resLow = Math.max(50, res - 30);
      const unitsLow = Math.max(50, units - 150);
      const fpsResLow = 1000 / pipelineFrameMs(totalCpu(units), totalGpu(resLow, units), overlap);
      const fpsUnitsLow = 1000 / pipelineFrameMs(totalCpu(unitsLow), totalGpu(res, unitsLow), overlap);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'left';

      const top = 100;
      const bottom = h - 26;

      // --- Column A: pixelated viewport preview (resolution scale made visible) ---
      const pw = Math.max(150, Math.min(250, w * 0.27));
      const ph = (pw * 9) / 16;
      const colAx = 18;
      if (offCtx) {
        const ow = Math.max(40, Math.round(160 * (res / 100)));
        const oh = Math.max(24, Math.round((ow * 9) / 16));
        if (off.width !== ow || off.height !== oh) {
          off.width = ow;
          off.height = oh;
        }
        offCtx.fillStyle = '#10121a';
        offCtx.fillRect(0, 0, ow, oh);
        offCtx.fillStyle = '#1b2236';
        offCtx.fillRect(0, oh * 0.62, ow, oh * 0.38);
        const dots = Math.min(units, 500);
        for (let i = 0; i < dots; i++) {
          const a = i * 2.39996 + time * (0.3 + (i % 5) * 0.06);
          const rr = 0.12 + ((i * 0.618) % 1) * 0.36;
          const px = ow * (0.5 + Math.cos(a) * rr * 1.5);
          const py = oh * (0.55 + Math.sin(a * 1.3) * rr * 0.85);
          offCtx.fillStyle = i % 3 === 0 ? '#f5b82e' : i % 3 === 1 ? '#34d399' : '#f45b7a';
          offCtx.fillRect(Math.round(px), Math.round(py), 2, 2);
        }
        // Thin diagonal line shows aliasing at low resolution
        offCtx.strokeStyle = '#ffffff';
        offCtx.lineWidth = 1;
        offCtx.beginPath();
        offCtx.moveTo(ow * 0.08, oh * 0.9);
        offCtx.lineTo(ow * 0.4, oh * 0.15);
        offCtx.stroke();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(off, colAx, top, pw, ph);
        ctx.imageSmoothingEnabled = true;
      }
      ctx.strokeStyle = '#3a3a4a';
      ctx.lineWidth = 1;
      ctx.strokeRect(colAx, top, pw, ph);
      ctx.fillStyle = '#9896a0';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText(
        `${Math.round(1280 * (res / 100))}×${Math.round(720 * (res / 100))} · ${((res / 100) ** 2 * 0.92).toFixed(2)} MPX`,
        colAx,
        top + ph + 14
      );

      const frameColor = frameMs <= FRAME_BUDGET_MS + 0.2 ? '#34d399' : frameMs <= 33.4 ? '#f5b82e' : '#f45b7a';
      ctx.fillStyle = frameColor;
      ctx.font = '700 38px "Chakra Petch", sans-serif';
      ctx.fillText(`${fps.toFixed(0)} FPS`, colAx, top + ph + 56);
      ctx.fillStyle = '#d2d0d8';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(`FRAME ${frameMs.toFixed(1)}ms · ${overlap ? 'OVERLAPPED' : 'SERIALIZED'}`, colAx, top + ph + 74);

      const verdictColor = gpuBound ? '#3b82f6' : '#f5b82e';
      ctx.fillStyle = verdictColor;
      ctx.font = '700 12px "Silkscreen", monospace';
      ctx.fillText(gpuBound ? 'GPU-BOUND' : 'CPU-BOUND', colAx, top + ph + 98);
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.font = '500 12px "Space Grotesk", sans-serif';
      ctx.fillText(
        gpuBound ? 'Lowering resolution WILL help.' : 'Lowering resolution WON’T help.',
        colAx,
        top + ph + 116
      );
      if (top + ph + 150 < bottom) {
        ctx.fillStyle = '#9896a0';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText(`−30% RES   → ${fps.toFixed(0)} → ${fpsResLow.toFixed(0)} FPS`, colAx, top + ph + 138);
        ctx.fillText(`−150 UNITS → ${fps.toFixed(0)} → ${fpsUnitsLow.toFixed(0)} FPS`, colAx, top + ph + 154);
      }

      // --- Column B: CPU vs GPU bars (taller bar = bottleneck) ---
      const bx0 = colAx + pw + 36;
      const barW = Math.max(54, Math.min(84, w * 0.08));
      const barGap = Math.max(26, w * 0.03);
      const bt = top + 26;
      const bb = bottom - 40;
      const maxMs = 50;
      const msToY = (ms: number) => bb - (Math.min(maxMs, ms) / maxMs) * (bb - bt);

      ctx.fillStyle = '#111116';
      ctx.fillRect(bx0 - 10, bt - 6, barW * 2 + barGap + 20, bb - bt + 12);
      ctx.strokeStyle = '#282834';
      ctx.strokeRect(bx0 - 10, bt - 6, barW * 2 + barGap + 20, bb - bt + 12);

      const bars = [
        { x: bx0, label: 'CPU', sub: 'GAME / DRAW', ms: cpuMs, color: '#f5b82e', isBottleneck: !gpuBound },
        { x: bx0 + barW + barGap, label: 'GPU', sub: 'RASTER / SHADE', ms: gpuMs, color: '#3b82f6', isBottleneck: gpuBound },
      ];
      for (const b of bars) {
        // idle/stall time ghost: frame length minus busy time
        const yFrame = msToY(frameMs);
        const yBusy = msToY(b.ms);
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(b.x, yFrame, barW, bb - yFrame);
        ctx.setLineDash([]);
        if (xOn && yBusy > yFrame) hatch(b.x, yFrame, barW, yBusy - yFrame, 'rgba(244,91,122,0.55)');

        if (xOn) {
          const parts =
            b.label === 'CPU'
              ? [
                  { ms: cp.ai * wob, c: '#fbbf24' },
                  { ms: cp.phys * wob, c: '#f59e0b' },
                  { ms: cp.submit * wob, c: '#b45309' },
                ]
              : [
                  { ms: gp.vert * wob, c: '#60a5fa' },
                  { ms: gp.pixel * wob, c: '#2563eb' },
                ];
          let acc = 0;
          for (const p of parts) {
            const y0 = msToY(acc);
            const y1 = msToY(acc + p.ms);
            ctx.fillStyle = p.c;
            ctx.fillRect(b.x, y1, barW, Math.max(1, y0 - y1 - 1));
            acc += p.ms;
          }
        } else {
          ctx.fillStyle = b.color;
          ctx.fillRect(b.x, yBusy, barW, bb - yBusy);
        }
        if (b.isBottleneck) {
          ctx.strokeStyle = '#f45b7a';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(b.x - 2, yBusy - 2, barW + 4, bb - yBusy + 4);
          ctx.lineWidth = 1;
          ctx.fillStyle = '#f45b7a';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('BOTTLENECK', b.x + barW / 2, Math.max(bt - 10, yBusy - 12) );
        }
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillText(`${b.ms.toFixed(1)}ms`, b.x + barW / 2, Math.min(bb - 6, Math.max(bt + 12, yBusy + 16)));
        ctx.fillStyle = b.color;
        ctx.font = '700 11px "Silkscreen", monospace';
        ctx.fillText(b.label, b.x + barW / 2, bb + 18);
        ctx.fillStyle = '#7c7a88';
        ctx.font = '600 8px "JetBrains Mono", monospace';
        ctx.fillText(b.sub, b.x + barW / 2, bb + 31);
        ctx.textAlign = 'left';
      }

      const y60 = msToY(FRAME_BUDGET_MS);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(bx0 - 10, y60);
      ctx.lineTo(bx0 + barW * 2 + barGap + 10, y60);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#34d399';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillText('16.6ms', bx0 - 6, y60 - 4);

      // --- Column C: pipeline Gantt ---
      const cx0 = bx0 + barW * 2 + barGap + 44;
      const cw = w - 18 - cx0;
      if (cw > 120) {
        const laneH = 44;
        const gy = top + 40;
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillText(overlap ? 'PIPELINE · OVERLAPPED' : 'PIPELINE · SERIALIZED (STALLS)', cx0, top + 12);

        const period = pipelineFrameMs(cpuMs, gpuMs, overlap);
        const totalT = 3 * period + cpuMs + gpuMs;
        const tx = (t: number) => cx0 + (t / totalT) * cw;
        const lanes = [
          { y: gy, label: 'CPU', color: '#f5b82e' },
          { y: gy + laneH + 14, label: 'GPU', color: '#3b82f6' },
        ];
        for (const l of lanes) {
          ctx.fillStyle = '#111116';
          ctx.fillRect(cx0, l.y, cw, laneH);
          ctx.strokeStyle = '#282834';
          ctx.strokeRect(cx0, l.y, cw, laneH);
          ctx.fillStyle = l.color;
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(l.label, cx0 + 4, l.y - 4);
        }
        // 16.67ms vsync slots
        ctx.strokeStyle = 'rgba(52,211,153,0.22)';
        ctx.lineWidth = 1;
        for (let t = FRAME_BUDGET_MS; t < totalT; t += FRAME_BUDGET_MS) {
          ctx.beginPath();
          ctx.moveTo(tx(t), gy - 2);
          ctx.lineTo(tx(t), gy + laneH * 2 + 16);
          ctx.stroke();
        }
        const playT = ((time * 0.35) % 1) * totalT;
        for (let k = 0; k < 4; k++) {
          const cStart = k * period;
          const gStart = k * period + cpuMs;
          const blocks = [
            { y: lanes[0].y, s: cStart, d: cpuMs, c: '#f5b82e', t: `CPU ${k + 1}` },
            { y: lanes[1].y, s: gStart, d: gpuMs, c: '#3b82f6', t: `GPU ${k + 1}` },
          ];
          for (const b of blocks) {
            if (b.s > totalT) continue;
            const bw = Math.max(1, tx(Math.min(totalT, b.s + b.d)) - tx(b.s));
            const active = playT >= b.s && playT <= b.s + b.d;
            ctx.globalAlpha = active ? 1 : 0.62;
            ctx.fillStyle = b.c;
            ctx.fillRect(tx(b.s), b.y + 3, bw, laneH - 6);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = '#09090c';
            ctx.strokeRect(tx(b.s), b.y + 3, bw, laneH - 6);
            if (bw > 34) {
              ctx.fillStyle = '#09090c';
              ctx.font = '700 10px "JetBrains Mono", monospace';
              ctx.fillText(b.t, tx(b.s) + 5, b.y + laneH / 2 + 4);
            }
          }
          // X-Ray: bubbles = a processor sitting idle waiting for the other
          if (xOn) {
            const cpuIdleStart = cStart + cpuMs;
            const cpuIdleEnd = (k + 1) * period;
            if (cpuIdleEnd - cpuIdleStart > 0.4 && cpuIdleEnd <= totalT + 0.01) {
              hatch(tx(cpuIdleStart), lanes[0].y + 3, tx(cpuIdleEnd) - tx(cpuIdleStart), laneH - 6, 'rgba(244,91,122,0.7)');
            }
            const gpuIdleStart = gStart + gpuMs;
            const gpuIdleEnd = (k + 1) * period + cpuMs;
            if (gpuIdleEnd - gpuIdleStart > 0.4 && gpuIdleEnd <= totalT + 0.01) {
              hatch(tx(gpuIdleStart), lanes[1].y + 3, tx(gpuIdleEnd) - tx(gpuIdleStart), laneH - 6, 'rgba(244,91,122,0.7)');
            }
          }
        }
        // Playhead
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(tx(playT), gy - 6);
        ctx.lineTo(tx(playT), gy + laneH * 2 + 20);
        ctx.stroke();

        ctx.fillStyle = '#7c7a88';
        ctx.font = '500 11px "Space Grotesk", sans-serif';
        const note = xOn
          ? 'Red hatching = processor idle, waiting on the other one.'
          : overlap
            ? 'GPU renders frame N while the CPU simulates frame N+1.'
            : 'CPU hands off, then waits — frame time = CPU + GPU.';
        ctx.fillText(note, cx0, gy + laneH * 2 + 40);
        ctx.fillText('Faint green lines mark 16.67ms (60 FPS) slots.', cx0, gy + laneH * 2 + 58);
      }

      // Header
      drawLabHeader(
        ctx,
        'SCENE · CPU-BOUND VS GPU-BOUND',
        'DUAL-PIPELINE PROFILER',
        'The taller bar is your bottleneck. Resolution only moves the GPU bar; units only move the CPU bar.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(`${gpuBound ? 'GPU' : 'CPU'}-BOUND · CPU ${cpuMs.toFixed(1)}ms · GPU ${gpuMs.toFixed(1)}ms · ${fps.toFixed(0)} FPS`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 9: PERCENTILE FRAME TIMES (p50 / p95 / p99 / 1% lows vs "Average FPS")
   ============================================================================ */
const PCT_WINDOW = 600; // frames used for statistics (~10s at 60fps)
const PCT_VIEW = 240; // frames shown in the scrolling strip
const HIST_MAX_MS = 60;
const HIST_BINS = 30;

const gauss = () => {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

const pctAt = (sorted: number[], p: number) =>
  sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : 0;

const PercentileLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, spike: params.spike ?? 2, xray, onReadout });
  propsRef.current = { enabled, spike: params.spike ?? 2, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // A real frame: ~16.67ms with small noise, or (with probability = Spike
    // Frequency) a 41–50ms stutter.
    const sampleFrame = (spikePct: number) =>
      Math.random() * 100 < spikePct
        ? 41 + Math.random() * 9
        : Math.max(14.5, 16.67 + gauss() * 0.55);

    const frames: number[] = [];
    for (let i = 0; i < PCT_WINDOW; i++) frames.push(sampleFrame(propsRef.current.spike));

    const t0 = performance.now();
    let tPresent = t0;
    let nextDur = sampleFrame(propsRef.current.spike);
    let rafId = 0;
    let frame = 0;
    let stats = { avgFps: 60, p50: 16.7, p95: 16.7, p99: 16.7, lowFps: 60, worstCut: 0, bins: new Array<number>(HIST_BINS).fill(0), meanMs: 16.7 };

    const recompute = () => {
      const n = frames.length;
      const sorted = frames.slice().sort((a, b) => a - b);
      let sum = 0;
      for (const f of frames) sum += f;
      const k = Math.max(1, Math.ceil(n * 0.01));
      let worstSum = 0;
      for (let i = n - k; i < n; i++) worstSum += sorted[i];
      const bins = new Array<number>(HIST_BINS).fill(0);
      for (const f of frames) {
        const b = Math.min(HIST_BINS - 1, Math.floor((f / HIST_MAX_MS) * HIST_BINS));
        bins[b] += 1;
      }
      stats = {
        avgFps: (n / sum) * 1000,
        meanMs: sum / n,
        p50: pctAt(sorted, 0.5),
        p95: pctAt(sorted, 0.95),
        p99: pctAt(sorted, 0.99),
        lowFps: 1000 / (worstSum / k),
        worstCut: sorted[n - k],
        bins,
      };
    };
    recompute();

    const loop = (now: number) => {
      const { enabled: pctOn, spike, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);

      if (now - tPresent > 500) tPresent = now; // hidden tab resync
      while (tPresent + nextDur <= now) {
        tPresent += nextDur;
        frames.push(nextDur);
        if (frames.length > PCT_WINDOW) frames.shift();
        nextDur = sampleFrame(spike);
      }
      if (frame % 4 === 0) recompute();

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      const lowColor = stats.lowFps < 40 ? '#f45b7a' : stats.lowFps < 54 ? '#f5b82e' : '#34d399';

      // ---- Strip: scrolling frame-time bars ----
      const sx = 18;
      const sw = w - 36;
      const sy = 112;
      const sh = Math.max(80, Math.min(170, h * 0.27));
      const maxMs = 60;
      const yMs = (ms: number) => sy + sh - (Math.min(ms, maxMs) / maxMs) * sh;
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME · LAST 4 SECONDS', sx, sy - 8);
      ctx.fillStyle = '#0f0f14';
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = '#282834';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx, sy, sw, sh);

      const view = frames.slice(-PCT_VIEW);
      const barW = sw / PCT_VIEW;
      const alpha = pctOn ? 1 : 0.12;
      ctx.globalAlpha = alpha;
      for (let i = 0; i < view.length; i++) {
        const ms = view[i];
        const x = sx + (PCT_VIEW - view.length + i) * barW;
        const isTail = xOn && pctOn && ms >= stats.worstCut && ms > 30;
        ctx.fillStyle = ms <= 19 ? '#2f9e76' : ms < 33 ? '#f5b82e' : '#f45b7a';
        ctx.fillRect(x, yMs(ms), Math.max(1, barW - 0.6), sy + sh - yMs(ms));
        if (isTail) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x - 1, yMs(ms) - 1, Math.max(2, barW + 1), sy + sh - yMs(ms) + 1);
        }
      }
      ctx.globalAlpha = 1;
      // budget lines
      for (const [ms, label, col] of [[16.67, '16.7ms · 60 FPS', '#34d399'], [33.3, '33.3ms · 30 FPS', '#f5b82e']] as const) {
        ctx.strokeStyle = col;
        ctx.globalAlpha = pctOn ? 0.7 : 0.25;
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(sx, yMs(ms));
        ctx.lineTo(sx + sw, yMs(ms));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText(label, sx + 6, yMs(ms) - 3);
        ctx.globalAlpha = 1;
      }
      if (!pctOn) {
        ctx.fillStyle = 'rgba(9,9,12,0.55)';
        ctx.fillRect(sx, sy, sw, sh);
        ctx.fillStyle = '#7c7a88';
        ctx.font = '700 12px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('FRAME TIMES NOT RECORDED — THE FPS COUNTER ONLY KEEPS AN AVERAGE', sx + sw / 2, sy + sh / 2 + 4);
        ctx.textAlign = 'left';
      }

      // ---- Histogram ----
      const hx = 18;
      const hy = sy + sh + 40;
      const hh = Math.max(60, Math.min(130, h * 0.2));
      const hw = Math.min(sw * 0.52, 560);
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('DISTRIBUTION · LOG COUNT PER 2ms BIN', hx, hy - 8);
      ctx.fillStyle = '#0f0f14';
      ctx.fillRect(hx, hy, hw, hh);
      ctx.strokeStyle = '#282834';
      ctx.strokeRect(hx, hy, hw, hh);
      const maxBin = Math.max(1, ...stats.bins);
      const msToX = (ms: number) => hx + (Math.min(ms, HIST_MAX_MS) / HIST_MAX_MS) * hw;
      const binW = hw / HIST_BINS;
      ctx.globalAlpha = pctOn ? 1 : 0.14;
      for (let b = 0; b < HIST_BINS; b++) {
        const c = stats.bins[b];
        if (!c) continue;
        const bh = (Math.log(1 + c) / Math.log(1 + maxBin)) * (hh - 6);
        const ms = (b + 0.5) * (HIST_MAX_MS / HIST_BINS);
        ctx.fillStyle = ms <= 19 ? '#2f9e76' : ms < 33 ? '#f5b82e' : '#f45b7a';
        ctx.fillRect(hx + b * binW + 1, hy + hh - bh, binW - 2, bh);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#7c7a88';
      ctx.font = '600 9px "JetBrains Mono", monospace';
      for (const ms of [0, 20, 40, 60]) ctx.fillText(`${ms}ms`, msToX(ms) + (ms === 60 ? -26 : 2), hy + hh + 12);

      const marker = (ms: number, label: string, col: string, row: number) => {
        const mx = msToX(ms);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(mx, hy);
        ctx.lineTo(mx, hy + hh);
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.font = '700 9px "JetBrains Mono", monospace';
        const tx = mx > hx + hw - 80 ? mx - 76 : mx + 4;
        ctx.fillText(label, tx, hy + 12 + row * 11);
      };
      if (pctOn) {
        marker(stats.p50, `p50 ${stats.p50.toFixed(1)}`, '#ffffff', 0);
        marker(stats.p95, `p95 ${stats.p95.toFixed(1)}`, '#f5b82e', 1);
        marker(stats.p99, `p99 ${stats.p99.toFixed(1)}`, '#f45b7a', 2);
        if (xOn) {
          // worst-1% tail region
          ctx.fillStyle = 'rgba(244,91,122,0.16)';
          ctx.fillRect(msToX(stats.worstCut), hy, hx + hw - msToX(stats.worstCut), hh);
          marker(stats.meanMs, `MEAN ${stats.meanMs.toFixed(1)}`, '#60a5fa', 3);
          ctx.fillStyle = '#f45b7a';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText('WORST 1% TAIL', hx + hw - 104, hy + hh - 6);
        }
      }

      // ---- Right panel: metrics ----
      const px = hx + hw + 24;
      const pw = w - 18 - px;
      if (pw > 150) {
        ctx.fillStyle = '#0f0f14';
        ctx.fillRect(px, hy - 28, pw, hh + 28 + 24);
        ctx.strokeStyle = pctOn ? '#3b82f6' : '#34d399';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px, hy - 28, pw, hh + 28 + 24);
        const panelY = hy - 28;
        if (pctOn) {
          const rows: Array<[string, string, string]> = [
            ['AVG FPS', stats.avgFps.toFixed(0), '#7c7a88'],
            ['p50', `${stats.p50.toFixed(1)}ms`, '#ffffff'],
            ['p95', `${stats.p95.toFixed(1)}ms`, '#f5b82e'],
            ['p99', `${stats.p99.toFixed(1)}ms`, '#f45b7a'],
            ['1% LOW', `${stats.lowFps.toFixed(0)} FPS`, lowColor],
          ];
          const rh = (hh + 52) / rows.length;
          rows.forEach(([lab, val, col], i) => {
            const ry = panelY + i * rh;
            ctx.fillStyle = col;
            ctx.font = '700 10px "Silkscreen", monospace';
            ctx.fillText(lab, px + 12, ry + rh * 0.62);
            ctx.font = lab === '1% LOW' ? '700 22px "Chakra Petch", sans-serif' : '700 15px "JetBrains Mono", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(val, px + pw - 12, ry + rh * 0.66);
            ctx.textAlign = 'left';
          });
        } else {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#34d399';
          ctx.font = '700 44px "Chakra Petch", sans-serif';
          ctx.fillText(`${stats.avgFps.toFixed(0)} FPS`, px + pw / 2, panelY + 50);
          ctx.font = '700 12px "Silkscreen", monospace';
          ctx.fillText('✔ SMOOTH', px + pw / 2, panelY + 74);
          ctx.fillStyle = '#5a5866';
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.fillText('p99 / 1% LOW: ???', px + pw / 2, panelY + 98);
          ctx.textAlign = 'left';
        }
      }

      // ---- Puck track: frame-locked motion — visible hitching ----
      const ty = h - 34;
      const trackW = w - 60;
      ctx.strokeStyle = '#282834';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(30, ty);
      ctx.lineTo(30 + trackW, ty);
      ctx.stroke();
      const SPEED = 0.28; // px per ms
      const puckX = 30 + ((tPresent - t0) * SPEED) % trackW;
      const idealX = 30 + ((now - t0) * SPEED) % trackW;
      if (xOn) {
        ctx.strokeStyle = '#f45b7a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(puckX, ty - 12);
        ctx.lineTo(idealX, ty - 12);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(idealX - 9, ty - 9, 18, 18);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(puckX - 9, ty - 9, 18, 18);
      ctx.fillStyle = '#7c7a88';
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillText(xOn ? 'PUCK · white outline = where it SHOULD be (red = lag from hitch)' : 'PUCK · watch it hitch', 30, ty - 20);

      drawLabHeader(
        ctx,
        'SCENE · PERCENTILE FRAME TIMES',
        pctOn ? 'p50 · p95 · p99 · 1% LOW' : 'AVERAGE FPS COUNTER',
        pctOn
          ? 'Sort the frame times: the tail exposes the stutter the average hides.'
          : 'One naive number: “58 FPS” — yet the puck keeps hitching. Toggle Percentiles ON.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          pctOn
            ? `AVG ${stats.avgFps.toFixed(0)} FPS · p99 ${stats.p99.toFixed(1)}ms · 1% LOW ${stats.lowFps.toFixed(0)} FPS`
            : `AVG ${stats.avgFps.toFixed(0)} FPS · tail hidden (1% low ${stats.lowFps.toFixed(0)})`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 10: HITCHES & STUTTER (synchronous shader compile vs prewarmed cache)
   ============================================================================ */
const EFFECT_NAMES = ['FIRE BURST', 'ICE NOVA', 'ARC LIGHTNING', 'TOXIC CLOUD', 'SOLAR FLARE'];
const EFFECT_COLORS = ['#ff7a3d', '#7dd3fc', '#c4b5fd', '#86efac', '#fde047'];
const HITCH_STRIP = 180;
const HITCH_STRIP_MAX_MS = 270;

const HitchLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, compile: params.compile ?? 160, xray, onReadout });
  propsRef.current = { enabled, compile: params.compile ?? 160, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const btn = { x: 0, y: 0, w: 0, h: 0 };
    const start = performance.now();
    let freezeUntil = 0;
    let frozenT = 0;
    let lastPresent = start;
    let nextAuto = start + 1600;
    let flash = 0;
    let spawnCount = 0;
    let hitches = 0;
    let worst = 0;
    let frame = 0;
    let rafId = 0;
    const intervals: number[] = [];
    const effects: Array<{ name: string; color: string; born: number; seed: number }> = [];
    const events: Array<{ t0: number; t1: number; kind: 'block' | 'async' }> = [];

    const spawn = (now: number) => {
      if (now < freezeUntil) return;
      const { enabled: prewarm, compile } = propsRef.current;
      const ms = compile * (0.92 + Math.random() * 0.16);
      const i = spawnCount % EFFECT_NAMES.length;
      spawnCount += 1;
      flash = now;
      if (prewarm) {
        events.push({ t0: now, t1: now + ms, kind: 'async' });
        effects.push({ name: EFFECT_NAMES[i], color: EFFECT_COLORS[i], born: now, seed: spawnCount * 7.31 });
      } else {
        freezeUntil = now + ms;
        frozenT = lastPresent;
        events.push({ t0: now, t1: now + ms, kind: 'block' });
        effects.push({ name: EFFECT_NAMES[i], color: EFFECT_COLORS[i], born: now + ms, seed: spawnCount * 7.31 });
      }
      nextAuto = now + ms + 2400;
    };

    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx >= btn.x && mx <= btn.x + btn.w && my >= btn.y && my <= btn.y + btn.h) spawn(performance.now());
    };
    canvas.addEventListener('pointerdown', onDown);

    const loop = (now: number) => {
      const { enabled: prewarm, compile, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);

      if (now >= nextAuto && now >= freezeUntil) spawn(now);

      const frozen = now < freezeUntil;
      if (!frozen) {
        const dtMs = now - lastPresent;
        if (dtMs < 1000) {
          intervals.push(dtMs);
          if (intervals.length > HITCH_STRIP) intervals.shift();
          if (dtMs > 40) {
            hitches += 1;
            worst = Math.max(worst, dtMs);
          }
        }
        lastPresent = now;
      }
      const sceneT = frozen ? frozenT : now;
      const t = sceneT - start;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // ---- layout ----
      const stripH = 70;
      const stripY = h - stripH - 18;
      const lanesH = xOn ? 64 : 0;
      const lanesY = stripY - 28 - lanesH;
      const sceneTop = 92;
      const sceneBot = xOn ? lanesY - 12 : stripY - 30;
      const sceneH = Math.max(80, sceneBot - sceneTop);
      const groundY = sceneTop + sceneH * 0.78;

      // ---- scene (everything keyed to sceneT, so a frozen frame is truly frozen) ----
      ctx.save();
      ctx.beginPath();
      ctx.rect(18, sceneTop, w - 36, sceneH);
      ctx.clip();
      const sky = ctx.createLinearGradient(0, sceneTop, 0, groundY);
      sky.addColorStop(0, '#0b1020');
      sky.addColorStop(1, '#16203a');
      ctx.fillStyle = sky;
      ctx.fillRect(18, sceneTop, w - 36, sceneH);
      // far mountains (slow parallax)
      ctx.fillStyle = '#121a30';
      ctx.beginPath();
      ctx.moveTo(18, groundY);
      for (let x = 18; x <= w - 18; x += 8) {
        const wx = x + t * 0.04;
        ctx.lineTo(x, groundY - 28 - Math.sin(wx * 0.011) * 22 - Math.sin(wx * 0.027) * 10);
      }
      ctx.lineTo(w - 18, groundY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#10131c';
      ctx.fillRect(18, groundY, w - 36, sceneBot - groundY);
      // fast ground ticks + poles
      const SPAN = 150;
      const off = (t * 0.48) % SPAN;
      ctx.strokeStyle = '#2a2f45';
      ctx.lineWidth = 2;
      for (let x = w - 18 + SPAN - off; x > 0; x -= SPAN) {
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.lineTo(x, groundY - 46);
        ctx.stroke();
        ctx.fillStyle = '#3a4160';
        ctx.fillRect(x - 5, groundY - 52, 10, 8);
      }
      ctx.fillStyle = '#1f2436';
      for (let x = w - 18 + 70 - ((t * 0.48) % 70); x > 0; x -= 70) ctx.fillRect(x, groundY + 12, 34, 3);
      // runner bouncing at constant speed
      const rx = w * 0.3;
      const bounce = Math.abs(Math.sin(t * 0.0075)) * 46;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 11, groundY - 22 - bounce, 22, 22);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(rx - 13, groundY + 2, 26, 4);

      // effects (visible only once their pipeline exists)
      for (let i = effects.length - 1; i >= 0; i--) {
        const e = effects[i];
        const age = (sceneT - e.born) / 1000;
        if (age > 1.8) {
          effects.splice(i, 1);
          continue;
        }
        if (age < 0) continue;
        const ex = w * 0.62;
        const ey = groundY - 60;
        ctx.fillStyle = e.color;
        for (let p = 0; p < 46; p++) {
          const a = ((Math.sin(e.seed + p * 12.9898) * 43758.5453) % 1 + 1) % 1;
          const b = ((Math.sin(e.seed + p * 78.233) * 12345.6789) % 1 + 1) % 1;
          const ang = a * Math.PI * 2;
          const r = age * (60 + b * 190);
          ctx.globalAlpha = Math.max(0, 1 - age / 1.8);
          ctx.fillRect(ex + Math.cos(ang) * r - 2, ey + Math.sin(ang) * r * 0.8 - 2 + age * age * 40, 4, 4);
        }
        ctx.globalAlpha = 1;
        ctx.font = '700 11px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.globalAlpha = Math.max(0, 1 - age / 1.8);
        ctx.fillText(e.name, ex, ey - 36 - age * 20);
        ctx.globalAlpha = 1;
        ctx.textAlign = 'left';
      }
      if (xOn) {
        // ghost: where the runner/poles would be if the main thread never stalled
        const gb = Math.abs(Math.sin((now - start) * 0.0075)) * 46;
        ctx.strokeStyle = 'rgba(96,165,250,0.9)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(rx - 11, groundY - 22 - gb, 22, 22);
      }
      if (frozen) {
        ctx.fillStyle = 'rgba(244,91,122,0.14)';
        ctx.fillRect(18, sceneTop, w - 36, sceneH);
        ctx.fillStyle = '#f45b7a';
        ctx.textAlign = 'center';
        ctx.font = '700 22px "Chakra Petch", sans-serif';
        ctx.fillText('⚠ COMPILING SHADER ON MAIN THREAD…', w / 2, sceneTop + sceneH / 2 - 6);
        ctx.font = '700 16px "JetBrains Mono", monospace';
        ctx.fillText(`${(now - (events[events.length - 1]?.t0 ?? now)).toFixed(0)}ms FROZEN`, w / 2, sceneTop + sceneH / 2 + 20);
        ctx.textAlign = 'left';
      }
      ctx.restore();
      ctx.strokeStyle = frozen ? '#f45b7a' : '#282834';
      ctx.lineWidth = frozen ? 2 : 1;
      ctx.strokeRect(18, sceneTop, w - 36, sceneH);

      // spawn button
      btn.w = 190;
      btn.h = 32;
      btn.x = w - 18 - btn.w - 8;
      btn.y = sceneTop + 8;
      const pulse = now - flash < 160;
      ctx.fillStyle = pulse ? '#3b82f6' : '#131318';
      ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SPAWN NEW EFFECT', btn.x + btn.w / 2, btn.y + 20);
      ctx.textAlign = 'left';

      // ---- X-Ray: thread timeline (last 6s) ----
      if (xOn) {
        const winMs = 6000;
        const tl = (tt: number) => 18 + ((tt - (now - winMs)) / winMs) * (w - 36);
        const laneNames = ['MAIN / RENDER THREAD', 'WORKER · PSO CACHE'];
        for (let l = 0; l < 2; l++) {
          const ly = lanesY + l * (lanesH / 2);
          ctx.fillStyle = '#0f0f14';
          ctx.fillRect(18, ly, w - 36, lanesH / 2 - 3);
          ctx.fillStyle = '#7c7a88';
          ctx.font = '700 8px "Silkscreen", monospace';
          ctx.fillText(laneNames[l], 24, ly + 9);
        }
        // main thread is working every frame, except where it is blocked
        ctx.fillStyle = '#2f9e76';
        ctx.fillRect(18, lanesY + 12, w - 36, lanesH / 2 - 17);
        for (const ev of events) {
          const x0 = Math.max(18, tl(ev.t0));
          const x1 = Math.min(w - 18, tl(Math.min(ev.t1, now)));
          if (x1 <= 18 || x0 >= w - 18) continue;
          if (ev.kind === 'block') {
            ctx.fillStyle = '#f45b7a';
            ctx.fillRect(x0, lanesY + 12, Math.max(2, x1 - x0), lanesH / 2 - 17);
            ctx.fillStyle = '#09090c';
            ctx.font = '700 9px "JetBrains Mono", monospace';
            if (x1 - x0 > 60) ctx.fillText(`BLOCKED ${(ev.t1 - ev.t0).toFixed(0)}ms`, x0 + 4, lanesY + 26);
          } else {
            ctx.fillStyle = '#3b82f6';
            ctx.fillRect(x0, lanesY + lanesH / 2 + 12, Math.max(2, x1 - x0), lanesH / 2 - 17);
            ctx.fillStyle = '#09090c';
            ctx.font = '700 9px "JetBrains Mono", monospace';
            if (x1 - x0 > 70) ctx.fillText('ASYNC / PREWARMED', x0 + 4, lanesY + lanesH / 2 + 26);
          }
        }
      }

      // ---- frame-time strip ----
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('PRESENTED FRAME INTERVALS (ms)', 18, stripY - 8);
      ctx.fillStyle = '#0f0f14';
      ctx.fillRect(18, stripY, w - 36, stripH);
      ctx.strokeStyle = '#282834';
      ctx.lineWidth = 1;
      ctx.strokeRect(18, stripY, w - 36, stripH);
      const bw = (w - 36) / HITCH_STRIP;
      for (let i = 0; i < intervals.length; i++) {
        const ms = intervals[i];
        const bh = Math.max(1, (Math.min(ms, HITCH_STRIP_MAX_MS) / HITCH_STRIP_MAX_MS) * stripH);
        ctx.fillStyle = ms > 40 ? '#f45b7a' : ms > 20 ? '#f5b82e' : '#2f9e76';
        ctx.fillRect(18 + (HITCH_STRIP - intervals.length + i) * bw, stripY + stripH - bh, Math.max(1, bw - 0.5), bh);
      }
      const y60 = stripY + stripH - (FRAME_BUDGET_MS / HITCH_STRIP_MAX_MS) * stripH;
      ctx.strokeStyle = '#34d399';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(18, y60);
      ctx.lineTo(w - 18, y60);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = 'right';
      ctx.fillStyle = hitches > 0 ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`HITCHES: ${hitches} · WORST: ${worst.toFixed(0)}ms`, w - 18, stripY - 8);
      ctx.textAlign = 'left';

      drawLabHeader(
        ctx,
        'SCENE · HITCHES & STUTTER',
        prewarm ? 'PREWARMED PIPELINE CACHE' : 'SYNCHRONOUS SHADER COMPILE',
        prewarm
          ? 'New effects use a precompiled pipeline: nothing blocks the frame.'
          : `Each new effect stalls the whole game for ~${compile.toFixed(0)}ms. Click Spawn or wait.`
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          prewarm
            ? `PREWARMED · ${hitches} HITCHES · WORST ${worst.toFixed(0)}ms`
            : `SYNC COMPILE · ${hitches} HITCHES · WORST ${worst.toFixed(0)}ms`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 11: IMPOSTORS (full 3D pines vs baked camera-facing billboards)
   ============================================================================ */
const PINE_TRIS = 1200; // full LOD0 pine mesh
const BILLBOARD_TRIS = 2; // one quad
const IMPOSTOR_SWITCH_M = 70;
const TREE_H_M = 11;
const TREE_NEAR_M = 14;
const IMPOSTOR_TRIS_PER_MS = 32000;
const IMPOSTOR_BASE_MS = 2.5;

const PINE_TIERS = [
  { top: 0.0, bot: 0.46, half: 0.17 },
  { top: 0.2, bot: 0.7, half: 0.22 },
  { top: 0.4, bot: 0.92, half: 0.25 },
];

// One pine, drawn as lit/shaded triangle halves. Used both for the live full
// mesh and to bake the impostor sprite, so the two silhouettes match.
const drawPine = (
  c: CanvasRenderingContext2D,
  cx: number,
  base: number,
  H: number,
  wire: boolean
) => {
  const top = base - H;
  c.fillStyle = '#4a3322';
  c.fillRect(cx - 0.03 * H, top + 0.9 * H, 0.06 * H, 0.1 * H);
  for (const t of PINE_TIERS) {
    const ax = cx;
    const ay = top + t.top * H;
    const by = top + t.bot * H;
    const lx = cx - t.half * H;
    const rx = cx + t.half * H;
    c.fillStyle = '#2f8f5b';
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(lx, by);
    c.lineTo(ax, by);
    c.closePath();
    c.fill();
    c.fillStyle = '#1f6b43';
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(ax, by);
    c.lineTo(rx, by);
    c.closePath();
    c.fill();
    if (wire) {
      c.strokeStyle = 'rgba(255,255,255,0.55)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(lx, by);
      c.lineTo(rx, by);
      c.closePath();
      c.moveTo(ax, ay);
      c.lineTo(ax, by);
      c.stroke();
    }
  }
};

const ImpostorLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    enabled,
    trees: params.trees ?? 300,
    viewDist: params.viewDist ?? 300,
    xray,
    onReadout,
  });
  propsRef.current = {
    enabled,
    trees: params.trees ?? 300,
    viewDist: params.viewDist ?? 300,
    xray,
    onReadout,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Deterministic forest: u -> depth, v -> lateral offset. Depth is sampled so
    // tree density is uniform in WORLD area across the view wedge (more trees far away).
    let seed = 1337;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const forest = Array.from({ length: 600 }, () => ({ u: rnd(), v: rnd() * 2 - 1, s: 0.85 + rnd() * 0.3 }));

    // Bake the impostor sprite once (offscreen), exactly like an impostor baker.
    const SPR_W = 128;
    const SPR_H = 256;
    const sprite = document.createElement('canvas');
    sprite.width = SPR_W;
    sprite.height = SPR_H;
    const sctx = sprite.getContext('2d');
    if (sctx) drawPine(sctx, SPR_W / 2, SPR_H, SPR_H, false);

    let rafId = 0;
    let frame = 0;
    const t0 = performance.now();

    const loop = (now: number) => {
      const { enabled: impOn, trees, viewDist, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);
      const t = (now - t0) / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      const horizon = h * 0.4;
      const f = h * 0.9;
      const halfView = (w * 0.5) / f;
      const camX = Math.sin(t * 0.35) * 7;

      // sky + ground
      const sky = ctx.createLinearGradient(0, 0, 0, horizon);
      sky.addColorStop(0, '#0a0f1e');
      sky.addColorStop(1, '#1b2742');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, horizon);
      const gr = ctx.createLinearGradient(0, horizon, 0, h);
      gr.addColorStop(0, '#16261f');
      gr.addColorStop(1, '#0c120f');
      ctx.fillStyle = gr;
      ctx.fillRect(0, horizon, w, h - horizon);

      // place + depth-sort the active trees
      const z0 = TREE_NEAR_M;
      const list = [];
      for (let i = 0; i < trees; i++) {
        const tr = forest[i];
        const z = Math.sqrt(z0 * z0 + tr.u * (viewDist * viewDist - z0 * z0));
        const x = tr.v * z * halfView * 1.08;
        list.push({ x, z, s: tr.s });
      }
      list.sort((a, b) => b.z - a.z);

      let near = 0;
      let far = 0;
      for (const tr of list) {
        const isFar = tr.z >= IMPOSTOR_SWITCH_M;
        if (isFar) far += 1;
        else near += 1;
        const Hpx = (TREE_H_M * tr.s * f) / tr.z;
        const sxp = w * 0.5 + ((tr.x - camX) / tr.z) * f;
        const base = horizon + (2 * f) / tr.z; // camera 2m above ground
        if (sxp < -Hpx || sxp > w + Hpx || base - Hpx > h) continue;
        if (impOn && isFar) {
          const bwid = Hpx * 0.5;
          ctx.drawImage(sprite, sxp - bwid / 2, base - Hpx, bwid, Hpx);
          if (xOn) {
            ctx.strokeStyle = '#f5b82e';
            ctx.lineWidth = 1;
            ctx.strokeRect(sxp - bwid / 2, base - Hpx, bwid, Hpx);
            ctx.beginPath();
            ctx.moveTo(sxp - bwid / 2, base);
            ctx.lineTo(sxp + bwid / 2, base - Hpx);
            ctx.stroke();
          }
        } else {
          drawPine(ctx, sxp, base, Hpx, xOn && Hpx > 8);
        }
      }

      // distance haze (same in both modes)
      const haze = ctx.createLinearGradient(0, horizon - 30, 0, horizon + (h - horizon) * 0.35);
      haze.addColorStop(0, 'rgba(27,39,66,0.0)');
      haze.addColorStop(0.35, 'rgba(27,39,66,0.55)');
      haze.addColorStop(1, 'rgba(27,39,66,0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, horizon - 30, w, (h - horizon) * 0.35 + 30);

      // swap-radius line on the ground
      if (xOn) {
        const ySwap = horizon + (2 * f) / IMPOSTOR_SWITCH_M;
        ctx.strokeStyle = 'rgba(245,184,46,0.8)';
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, ySwap);
        ctx.lineTo(w, ySwap);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#f5b82e';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText(`IMPOSTOR SWAP · ${IMPOSTOR_SWITCH_M}m`, 18, ySwap - 4);
      }

      // triangle accounting (both modes computed, so the contrast is always visible)
      const trisOff = (near + far) * PINE_TRIS;
      const trisOn = near * PINE_TRIS + far * BILLBOARD_TRIS;
      const tris = impOn ? trisOn : trisOff;
      const gpuMs = IMPOSTOR_BASE_MS + tris / IMPOSTOR_TRIS_PER_MS;
      const gpuOffMs = IMPOSTOR_BASE_MS + trisOff / IMPOSTOR_TRIS_PER_MS;
      const reduction = trisOff > 0 ? (1 - trisOn / trisOff) * 100 : 0;
      const over = gpuMs > FRAME_BUDGET_MS;

      // ---- HUD panel ----
      const pw = 246;
      const pxp = w - 18 - pw;
      const pyp = 16;
      ctx.fillStyle = 'rgba(15,15,20,0.92)';
      ctx.fillRect(pxp, pyp, pw, 132);
      ctx.strokeStyle = over ? '#f45b7a' : impOn ? '#3b82f6' : '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pxp, pyp, pw, 132);
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillStyle = '#9896a0';
      ctx.fillText('TRIANGLES SUBMITTED', pxp + 12, pyp + 18);
      const bars: Array<[string, number, string]> = [
        ['FULL MESHES', trisOff, '#f45b7a'],
        ['IMPOSTORS', trisOn, '#34d399'],
      ];
      const maxT = Math.max(1, trisOff);
      bars.forEach(([lab, val, col], i) => {
        const by = pyp + 30 + i * 30;
        const active = (i === 0 && !impOn) || (i === 1 && impOn);
        ctx.globalAlpha = active ? 1 : 0.4;
        ctx.fillStyle = col;
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText(`${lab}  ${val.toLocaleString()}`, pxp + 12, by + 8);
        ctx.fillRect(pxp + 12, by + 13, Math.max(2, ((pw - 24) * val) / maxT), 6);
        ctx.globalAlpha = 1;
      });
      ctx.fillStyle = over ? '#f45b7a' : '#34d399';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(`GPU EST ${gpuMs.toFixed(1)}ms${over ? ' · OVER 16.6!' : ''}`, pxp + 12, pyp + 106);
      ctx.fillStyle = '#7c7a88';
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillText(`${near} NEAR MESH · ${far} FAR · −${reduction.toFixed(0)}% TRIS`, pxp + 12, pyp + 122);

      // ---- X-Ray: top-down minimap ----
      if (xOn) {
        const mw = 150;
        const mh = 170;
        const mx = pxp;
        const my = pyp + 142;
        ctx.fillStyle = 'rgba(15,15,20,0.92)';
        ctx.fillRect(mx, my, mw, mh);
        ctx.strokeStyle = '#282834';
        ctx.lineWidth = 1;
        ctx.strokeRect(mx, my, mw, mh);
        const mcx = mx + mw / 2;
        const mcy = my + mh - 8;
        const sc = (mh - 18) / viewDist;
        ctx.strokeStyle = 'rgba(59,130,246,0.6)';
        ctx.beginPath();
        ctx.moveTo(mcx, mcy);
        ctx.lineTo(mcx - viewDist * halfView * sc, mcy - viewDist * sc);
        ctx.moveTo(mcx, mcy);
        ctx.lineTo(mcx + viewDist * halfView * sc, mcy - viewDist * sc);
        ctx.stroke();
        ctx.strokeStyle = '#f5b82e';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(mcx, mcy, IMPOSTOR_SWITCH_M * sc, -Math.PI * 0.95, -Math.PI * 0.05);
        ctx.stroke();
        ctx.setLineDash([]);
        for (const tr of list) {
          const isFar = tr.z >= IMPOSTOR_SWITCH_M;
          ctx.fillStyle = impOn && isFar ? '#f5b82e' : '#34d399';
          const tx = mcx + tr.x * sc;
          ctx.fillRect(Math.max(mx + 1, Math.min(mx + mw - 3, tx)), mcy - tr.z * sc, 2, 2);
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(mcx - 3, mcy - 3, 6, 6);
        ctx.fillStyle = '#7c7a88';
        ctx.font = '700 8px "Silkscreen", monospace';
        ctx.fillText('TOP VIEW · green=mesh amber=quad', mx + 6, my + 11);
      }

      drawLabHeader(
        ctx,
        'SCENE · IMPOSTORS (BILLBOARDS)',
        impOn ? 'BAKED SPRITE QUADS' : 'FULL 3D MESH FOREST',
        impOn
          ? `Beyond ${IMPOSTOR_SWITCH_M}m every pine is a 2-triangle camera-facing sprite — same silhouette.`
          : `Every distant tree still submits ${PINE_TRIS.toLocaleString()} triangles for a few pixels.`
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(`${tris.toLocaleString()} TRIS · ${gpuMs.toFixed(1)}ms${gpuOffMs > gpuMs ? ` (vs ${gpuOffMs.toFixed(1)}ms)` : ''} · −${impOn ? reduction.toFixed(0) : 0}%`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   SHARED HELPERS (labs 12-14)
   ============================================================================ */
const hash01 = (i: number) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const shadeHex = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
};

const drawFrameStrip = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  intervals: number[],
  work: number[],
  maxMs: number,
  cap: number,
  xray: boolean
) => {
  ctx.fillStyle = '#0f0f14';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#282834';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  const bw = w / cap;
  for (let i = 0; i < intervals.length; i++) {
    const ms = intervals[i];
    const bh = Math.max(1, (Math.min(ms, maxMs) / maxMs) * h);
    const px = x + (cap - intervals.length + i) * bw;
    ctx.fillStyle = ms > 33 ? '#f45b7a' : ms > FRAME_BUDGET_MS + 1 ? '#f5b82e' : '#2f9e76';
    ctx.fillRect(px, y + h - bh, Math.max(1, bw - 0.5), bh);
    if (xray && work[i] !== undefined) {
      const wh = (Math.min(work[i], maxMs) / maxMs) * h;
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(px, y + h - wh - 1, Math.max(1, bw - 0.5), 2);
    }
  }
  const yb = y + h - (FRAME_BUDGET_MS / maxMs) * h;
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x, yb);
  ctx.lineTo(x + w, yb);
  ctx.stroke();
  ctx.setLineDash([]);
};

const drawIsoBox = (
  ctx: CanvasRenderingContext2D,
  sx: number,
  cy: number,
  c: number,
  hh: number,
  top: string,
  left: string,
  right: string
) => {
  ctx.fillStyle = left;
  ctx.beginPath();
  ctx.moveTo(sx - c, cy);
  ctx.lineTo(sx, cy + c * 0.5);
  ctx.lineTo(sx, cy + c * 0.5 + hh);
  ctx.lineTo(sx - c, cy + hh);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = right;
  ctx.beginPath();
  ctx.moveTo(sx + c, cy);
  ctx.lineTo(sx, cy + c * 0.5);
  ctx.lineTo(sx, cy + c * 0.5 + hh);
  ctx.lineTo(sx + c, cy + hh);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.moveTo(sx, cy - c * 0.5);
  ctx.lineTo(sx + c, cy);
  ctx.lineTo(sx, cy + c * 0.5);
  ctx.lineTo(sx - c, cy);
  ctx.closePath();
  ctx.fill();
};

const drawLabButton = (
  ctx: CanvasRenderingContext2D,
  btn: { x: number; y: number; w: number; h: number },
  label: string,
  hot: boolean
) => {
  ctx.fillStyle = hot ? '#3b82f6' : '#131318';
  ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 11px "Silkscreen", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 4);
  ctx.textAlign = 'left';
};

/* ============================================================================
   LAB 12: DRAW CALLS (static / dynamic batching by shared material)
   ============================================================================ */
// Un-batched: every object is its own API call (driver validation + state setup).
// Batched: objects sharing a material/atlas are merged into a few big calls,
// paying a small per-batch cost plus a per-object vertex/transform bake.
const DC_CALL_MS = 0.055;
const DC_FIXED_MS = 1.2;
const DC_BATCH_MS = 0.2;
const DC_BATCH_FIXED = 0.3;
const DC_BAKE_MS = 0.0004;
const DC_BATCH_COLORS = ['#3b82f6', '#34d399', '#f59e0b', '#e879f9', '#22d3ee', '#fb7185'];
const DC_BATCH_SHADES = DC_BATCH_COLORS.map((c) => [c, shadeHex(c, 0.72), shadeHex(c, 0.5)]);
const DC_TYPE_NAMES = ['STATIC TILES', 'STATIC PROPS', 'DYNAMIC UNITS', 'DYNAMIC FX'];
const DC_TYPE_PAL = [
  ['#3f6f5a', '#2b4f40', '#1f3a2f'],
  ['#c08a54', '#8f6238', '#6b4627'],
  ['#8ab4ff', '#4f7de0', '#3a5fb8'],
  ['#fde68a', '#f5b82e', '#d98f10'],
];

const DrawCallsLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, count: params.objects ?? 450, xray, onReadout });
  propsRef.current = { enabled, count: params.objects ?? 450, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const HIST = 90;
    const history: number[] = [];
    const work: number[] = [];
    let animTime = 0;
    let acc = 0;
    let last = performance.now();
    let frame = 0;
    let rafId = 0;

    // Per-object material class, batch id and rainbow colours (rebuilt when N changes).
    let cacheN = -1;
    let types = new Uint8Array(0);
    let batchOf = new Uint8Array(0);
    let rainbow: string[][] = [];
    let batchSizes: number[] = [];
    let batchCount = 4;
    const rebuild = (n: number) => {
      cacheN = n;
      batchCount = 4 + Math.floor(n / 700);
      const extra = batchCount - 4;
      types = new Uint8Array(n);
      batchOf = new Uint8Array(n);
      rainbow = [];
      batchSizes = new Array(batchCount).fill(0);
      for (let i = 0; i < n; i++) {
        const r = hash01(i * 3.17);
        const t = r < 0.46 ? 0 : r < 0.76 ? 1 : r < 0.9 ? 2 : 3;
        types[i] = t;
        const b = t === 0 && extra > 0 ? ((i % (extra + 1)) === 0 ? 0 : 3 + (i % (extra + 1))) : t;
        batchOf[i] = b;
        batchSizes[b] += 1;
        const hue = (i * 137.508) % 360;
        rainbow.push([`hsl(${hue},85%,66%)`, `hsl(${hue},80%,48%)`, `hsl(${hue},80%,36%)`]);
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      const { enabled: batched, count: n, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);
      if (n !== cacheN) rebuild(n);

      // --- cost model ---------------------------------------------------------
      const wobble = 1 + Math.sin(frame * 0.21) * 0.04 + Math.sin(frame * 0.07) * 0.03;
      const calls = batched ? batchCount : n;
      const cpuMs = (batched ? DC_BATCH_FIXED + batchCount * DC_BATCH_MS + n * DC_BAKE_MS : DC_FIXED_MS + n * DC_CALL_MS) * wobble;
      const frameMs = Math.max(FRAME_BUDGET_MS, cpuMs);
      const fps = 1000 / frameMs;
      const over = cpuMs > FRAME_BUDGET_MS;

      // The world only advances when a frame completes: CPU-bound = chopping.
      acc += dt;
      const step = frameMs / 1000;
      if (acc >= step) {
        animTime += step * Math.floor(acc / step);
        acc %= step;
      }
      history.push(frameMs);
      work.push(cpuMs);
      if (history.length > HIST) {
        history.shift();
        work.shift();
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- isometric courtyard -------------------------------------------------
      const panelH = 190;
      const panelTop = h - panelH;
      const fieldX = 18;
      const fieldY = 92;
      const fieldW = w - 36;
      const fieldH = Math.max(60, panelTop - fieldY - 10);
      const side = Math.ceil(Math.sqrt(n));
      const tw = Math.max(4, Math.min(fieldW / side, (fieldH * 2) / side));
      const th = tw / 2;
      const originX = fieldX + fieldW / 2;
      const originY = fieldY + (fieldH - side * th) / 2 + th * 0.5;
      const cube = tw * 0.34;

      ctx.save();
      ctx.beginPath();
      ctx.rect(fieldX, fieldY, fieldW, fieldH);
      ctx.clip();
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(fieldX, fieldY, fieldW, fieldH);

      for (let i = 0; i < n; i++) {
        const t = types[i];
        const gx = i % side;
        const gy = Math.floor(i / side);
        let sx = originX + (gx - gy) * (tw / 2);
        const sy = originY + (gx + gy) * (th / 2);
        let c = cube;
        let hh = c * 0.9;
        let lift = 0;
        if (t === 0) {
          hh = c * 0.28;
        } else if (t === 2) {
          c = cube * 0.7;
          hh = c * 1.5;
          lift = Math.abs(Math.sin(animTime * 5 + i)) * tw * 0.12;
          sx += Math.sin(animTime * 1.5 + i) * tw * 0.18;
        } else if (t === 3) {
          c = cube * 0.5;
          hh = c * 0.7;
          lift = tw * 0.3 + Math.sin(animTime * 4 + i) * tw * 0.15;
        }
        let cols: string[];
        if (xOn) cols = batched ? DC_BATCH_SHADES[batchOf[i]] : rainbow[i];
        else cols = DC_TYPE_PAL[t];
        drawIsoBox(ctx, sx, sy - lift, c, hh, cols[0], cols[1], cols[2]);
      }
      ctx.restore();
      ctx.strokeStyle = over ? '#f45b7a' : '#282834';
      ctx.lineWidth = over ? 2 : 1;
      ctx.strokeRect(fieldX, fieldY, fieldW, fieldH);

      if (over) {
        ctx.fillStyle = '#f45b7a';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`CPU SUBMIT STALL · ${fps.toFixed(0)} FPS · COURTYARD CHOPPING`, fieldX + 10, fieldY + 18);
      }

      // X-Ray: live draw-call ID badges
      if (xOn) {
        ctx.font = '700 9px "JetBrains Mono", monospace';
        if (batched) {
          for (let b = 0; b < batchCount; b++) {
            const bx = fieldX + 10 + b * 168;
            const by = fieldY + fieldH - 26;
            if (bx + 160 > fieldX + fieldW) break;
            ctx.fillStyle = 'rgba(9,9,12,0.88)';
            ctx.fillRect(bx, by, 160, 18);
            ctx.fillStyle = DC_BATCH_COLORS[b];
            ctx.fillRect(bx, by, 5, 18);
            const nm = b < 4 ? DC_TYPE_NAMES[b] : `${DC_TYPE_NAMES[0]} #${b - 2}`;
            ctx.fillText(`CALL ${b} · ${nm} ×${batchSizes[b]}`, bx + 10, by + 12);
          }
        } else {
          ctx.fillStyle = 'rgba(9,9,12,0.88)';
          ctx.fillRect(fieldX + 10, fieldY + fieldH - 26, 250, 18);
          ctx.fillStyle = '#f45b7a';
          ctx.fillText(`CALL IDs 0…${n - 1} · 1 UNIQUE COLOUR PER CALL`, fieldX + 16, fieldY + fieldH - 14);
        }
      }

      // --- CPU command-buffer submission timeline ---------------------------------
      const gx0 = 18;
      const gw = w - 36;
      const maxMs = 40;
      const msToX = (ms: number) => gx0 + (Math.min(maxMs, ms) / maxMs) * gw;
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        batched ? `CPU COMMAND BUFFER · ${batchCount} BATCHED CALLS` : `CPU COMMAND BUFFER · ${n} INDIVIDUAL CALLS`,
        gx0,
        panelTop + 14
      );
      const stripY = panelTop + 22;
      const stripH = 30;
      ctx.fillStyle = '#111116';
      ctx.fillRect(gx0, stripY, gw, stripH);
      ctx.strokeStyle = '#282834';
      ctx.lineWidth = 1;
      ctx.strokeRect(gx0, stripY, gw, stripH);
      if (batched) {
        const bw = Math.max(3, msToX(cpuMs) - gx0);
        const segW = bw / batchCount;
        for (let b = 0; b < batchCount; b++) {
          ctx.fillStyle = xOn ? DC_BATCH_COLORS[b] : b % 2 === 0 ? '#3b82f6' : '#2563eb';
          ctx.fillRect(gx0 + b * segW, stripY + 1, Math.max(1, segW - 1), stripH - 2);
        }
      } else {
        const segW = (cpuMs / n / maxMs) * gw;
        for (let i = 0; i < n; i++) {
          const x0 = gx0 + i * segW;
          if (x0 >= gx0 + gw) break;
          ctx.fillStyle = xOn ? rainbow[i][0] : i % 2 === 0 ? '#f45b7a' : '#d6405f';
          ctx.fillRect(x0, stripY + 1, Math.max(0.6, segW - (segW > 2 ? 0.6 : 0)), stripH - 2);
        }
      }
      const yb = msToX(FRAME_BUDGET_MS);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(yb, stripY - 4);
      ctx.lineTo(yb, stripY + stripH + 4);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#34d399';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText('16.6ms BUDGET', yb + 6, stripY + stripH + 14);
      const big = cpuMs > maxMs * 0.8;
      ctx.fillStyle = big ? '#ffffff' : over ? '#f45b7a' : '#34d399';
      ctx.textAlign = big ? 'right' : 'left';
      ctx.fillText(
        `CPU ${cpuMs.toFixed(1)}ms${cpuMs > maxMs ? ' ▶' : ''}`,
        big ? gx0 + gw - 8 : Math.min(gx0 + gw - 70, msToX(cpuMs) + 8),
        stripY + stripH / 2 + 4
      );
      ctx.textAlign = 'left';

      // Frame-time graph
      const gY = stripY + stripH + 34;
      const gH = Math.max(24, h - gY - 12);
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME (ms) · DASHED = 60 FPS', gx0, gY - 6);
      drawFrameStrip(ctx, gx0, gY, gw, gH, history, work, 60, HIST, false);

      drawLabHeader(
        ctx,
        'SCENE · DRAW CALLS',
        batched ? 'BATCHED BY SHARED MATERIAL' : 'ONE DRAW CALL PER OBJECT',
        'OFF = every tile, prop and particle is its own API call. ON = same-material meshes merge into a handful of batches.'
      );
      ctx.fillStyle = '#131318';
      ctx.strokeStyle = over ? '#f45b7a' : '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.fillRect(w - 200, 16, 184, 58);
      ctx.strokeRect(w - 200, 16, 184, 58);
      ctx.fillStyle = '#9896a0';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText(`DRAW CALLS: ${calls}`, w - 188, 36);
      ctx.fillStyle = over ? '#f45b7a' : '#34d399';
      ctx.fillText(`${fps.toFixed(0)} FPS · CPU ${cpuMs.toFixed(1)}ms`, w - 188, 54);

      frame += 1;
      if (frame % 6 === 0) {
        report(`${calls} CALLS · CPU ${cpuMs.toFixed(1)}ms · FRAME ${frameMs.toFixed(1)}ms · ${fps.toFixed(0)} FPS`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 13: TIME SLICING / AMORTIZATION (spend a per-frame ms budget on a queue)
   ============================================================================ */
const TS_COLS = 20;
const TS_ROWS = 15; // 300 cells = max workload
const TS_BASE_MS = 5.5; // everything else the game does each frame
const TS_UNIT_MS = 0.26; // mean cost of one pathfind / visibility node
const TS_HIST = 240;
const TS_MAX_MS = 100;
const TS_FIXED = 1 / 60;
// cell states
const TS_IDLE = 0;
const TS_PENDING = 1;
const TS_DONE = 2;
const TS_CURRENT = 3;

const unitCost = (i: number) => TS_UNIT_MS * (0.6 + 0.8 * hash01(i * 1.7 + 9)) * (hash01(i * 5.3 + 2) < 0.08 ? 2.5 : 1);

const TimeSlicingLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cur = { enabled, budget: params.budget ?? 3, units: params.units ?? 160, xray, onReadout };
  const propsRef = useRef(cur);
  propsRef.current = cur;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const btn = { x: 0, y: 0, w: 0, h: 0 };
    const cells = new Uint8Array(TS_COLS * TS_ROWS);
    const costs = Array.from({ length: TS_COLS * TS_ROWS }, (_, i) => unitCost(i));
    const intervals: number[] = [];
    const work: number[] = [];
    let job: { order: number[]; next: number; frames: number } | null = null;
    let lastFrames = 0;
    let lastJobMs = 0;
    let usedNow = 0;
    let sceneT = 0;
    let acc = 0;
    let last = performance.now();
    let nextAuto = last + 1200;
    let freezeUntil = 0;
    let freezeMs = 0;
    let flash = 0;
    let frame = 0;
    let rafId = 0;
    const ENTITIES = 14;

    const buildOrder = (n: number) => {
      const ox = Math.floor(Math.random() * TS_COLS);
      const oy = Math.floor(Math.random() * TS_ROWS);
      const idx = Array.from({ length: TS_COLS * TS_ROWS }, (_, i) => i);
      const d = (i: number) => Math.hypot((i % TS_COLS) - ox, Math.floor(i / TS_COLS) - oy);
      idx.sort((a, b) => d(a) - d(b));
      return idx.slice(0, n);
    };

    // Whole remaining queue in ONE frame: the main thread is blocked until it is done.
    const runSync = (now: number, order: number[], from: number) => {
      let total = 0;
      for (let k = from; k < order.length; k++) {
        total += costs[order[k]];
        cells[order[k]] = TS_DONE;
      }
      const ms = total;
      freezeMs = ms;
      freezeUntil = now + ms;
      lastFrames = 1;
      lastJobMs = ms;
      usedNow = ms;
      intervals.push(ms + TS_BASE_MS);
      work.push(ms + TS_BASE_MS);
      if (intervals.length > TS_HIST) {
        intervals.shift();
        work.shift();
      }
      job = null;
      nextAuto = now + ms + 2500;
    };

    const trigger = (now: number) => {
      if (job || now < freezeUntil) return;
      const { enabled: slicing, units } = propsRef.current;
      const order = buildOrder(units);
      cells.fill(TS_IDLE);
      for (const c of order) cells[c] = TS_PENDING;
      flash = now;
      if (slicing) job = { order, next: 0, frames: 0 };
      else runSync(now, order, 0);
    };

    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx >= btn.x && mx <= btn.x + btn.w && my >= btn.y && my <= btn.y + btn.h) trigger(performance.now());
    };
    canvas.addEventListener('pointerdown', onDown);

    const simStep = (now: number) => {
      const { enabled: slicing, budget } = propsRef.current;
      sceneT += TS_FIXED;
      for (let i = 0; i < cells.length; i++) if (cells[i] === TS_CURRENT) cells[i] = TS_DONE;
      let used = 0;
      if (job) {
        if (!slicing) {
          // Slicing switched off mid-queue: the rest must now be flushed synchronously.
          runSync(now, job.order, job.next);
          return;
        }
        let processed = 0;
        while (job.next < job.order.length) {
          const c = costs[job.order[job.next]];
          if (processed > 0 && used + c > budget) break;
          used += c;
          cells[job.order[job.next]] = TS_CURRENT;
          job.next += 1;
          processed += 1;
        }
        job.frames += 1;
        if (job.next >= job.order.length) {
          lastFrames = job.frames;
          lastJobMs = 0;
          nextAuto = now + 2500;
          job = null;
        }
      }
      usedNow = used;
      const w2 = TS_BASE_MS + used + Math.sin(frame * 0.3) * 0.25;
      intervals.push(Math.max(FRAME_BUDGET_MS, w2));
      work.push(w2);
      if (intervals.length > TS_HIST) {
        intervals.shift();
        work.shift();
      }
      frame += 1;
    };

    const loop = (now: number) => {
      const { enabled: slicing, budget, units, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);

      if (now >= nextAuto && !job && now >= freezeUntil) trigger(now);
      const frozen = now < freezeUntil;
      if (frozen) {
        acc = 0;
        last = now;
      } else {
        acc += Math.min(0.1, (now - last) / 1000);
        last = now;
        let guard = 0;
        while (acc >= TS_FIXED && guard < 4) {
          simStep(now);
          acc -= TS_FIXED;
          guard += 1;
        }
        if (guard === 4) acc = 0;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- layout ---
      const stripH = 66;
      const stripY = h - stripH - 18;
      const sceneTop = 92;
      const sceneBot = stripY - 30;
      const sceneH = Math.max(100, sceneBot - sceneTop);
      const cs = Math.min((w - 36) / TS_COLS, sceneH / TS_ROWS);
      const gridW = cs * TS_COLS;
      const gridH = cs * TS_ROWS;
      const gridX = 18 + (w - 36 - gridW) / 2;
      const gridY = sceneTop + (sceneH - gridH) / 2;

      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(18, sceneTop, w - 36, sceneH);
      ctx.save();
      ctx.beginPath();
      ctx.rect(18, sceneTop, w - 36, sceneH);
      ctx.clip();
      for (let i = 0; i < cells.length; i++) {
        const cx = gridX + (i % TS_COLS) * cs;
        const cy = gridY + Math.floor(i / TS_COLS) * cs;
        let s = cells[i];
        if (frozen && s === TS_DONE) s = TS_CURRENT; // whole workload ran inside this one frame
        let fill = '#111116';
        if (xOn) {
          if (s === TS_PENDING) fill = '#3a2f12';
          else if (s === TS_DONE) fill = '#173a63';
          else if (s === TS_CURRENT) fill = '#22d3ee';
        } else if (s === TS_PENDING) fill = '#15151c';
        else if (s !== TS_IDLE) fill = '#1a2e3a';
        ctx.fillStyle = fill;
        ctx.fillRect(cx + 1, cy + 1, cs - 2, cs - 2);
        if (xOn && s === TS_PENDING) {
          ctx.strokeStyle = '#a16207';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx + 1.5, cy + 1.5, cs - 3, cs - 3);
        }
      }
      // moving entities (frozen with the scene when the main thread is blocked)
      for (let e = 0; e < ENTITIES; e++) {
        const ph = e * 1.7;
        const ex = gridX + gridW * (0.5 + 0.44 * Math.sin(sceneT * (0.5 + (e % 5) * 0.11) + ph));
        const ey = gridY + gridH * (0.5 + 0.42 * Math.sin(sceneT * (0.37 + (e % 4) * 0.13) + ph * 1.3));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ex - 4, ey - 4, 8, 8);
        if (xOn && frozen) {
          const t2 = sceneT + (freezeUntil - now > 0 ? freezeMs / 1000 - (freezeUntil - now) / 1000 : 0);
          const gx = gridX + gridW * (0.5 + 0.44 * Math.sin(t2 * (0.5 + (e % 5) * 0.11) + ph));
          const gy = gridY + gridH * (0.5 + 0.42 * Math.sin(t2 * (0.37 + (e % 4) * 0.13) + ph * 1.3));
          ctx.strokeStyle = 'rgba(96,165,250,0.9)';
          ctx.lineWidth = 1;
          ctx.strokeRect(gx - 5, gy - 5, 10, 10);
        }
      }
      if (frozen) {
        ctx.fillStyle = 'rgba(244,91,122,0.16)';
        ctx.fillRect(18, sceneTop, w - 36, sceneH);
        ctx.fillStyle = '#f45b7a';
        ctx.textAlign = 'center';
        ctx.font = '700 22px "Chakra Petch", sans-serif';
        ctx.fillText('⚠ ENTIRE WORKLOAD IN ONE FRAME', w / 2, sceneTop + sceneH / 2 - 6);
        ctx.font = '700 16px "JetBrains Mono", monospace';
        ctx.fillText(`${freezeMs.toFixed(0)}ms HITCH · WORLD FROZEN`, w / 2, sceneTop + sceneH / 2 + 20);
        ctx.textAlign = 'left';
      }
      ctx.restore();
      ctx.strokeStyle = frozen ? '#f45b7a' : '#282834';
      ctx.lineWidth = frozen ? 2 : 1;
      ctx.strokeRect(18, sceneTop, w - 36, sceneH);

      // button
      btn.w = 220;
      btn.h = 32;
      btn.x = w - 18 - btn.w - 8;
      btn.y = sceneTop + 8;
      drawLabButton(ctx, btn, 'TRIGGER PATHFIND / REBUILD', now - flash < 160);

      // X-Ray: queue depth gauge
      const remaining = job ? job.order.length - job.next : 0;
      if (xOn) {
        const qx = 28;
        const qy = sceneTop + 10;
        ctx.fillStyle = 'rgba(9,9,12,0.9)';
        ctx.fillRect(qx - 6, qy - 4, 230, 44);
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('QUEUE DEPTH', qx, qy + 8);
        ctx.fillStyle = '#1a1a22';
        ctx.fillRect(qx, qy + 14, 210, 10);
        ctx.fillStyle = '#f5b82e';
        ctx.fillRect(qx, qy + 14, 210 * (remaining / Math.max(1, units)), 10);
        ctx.fillStyle = '#22d3ee';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(`${remaining} PENDING · ■ CYAN = THIS FRAME`, qx, qy + 36);
      }

      // frame strip
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME (ms) · DASHED = 60 FPS' + (xOn ? ' · CYAN = CPU WORK' : ''), 18, stripY - 8);
      drawFrameStrip(ctx, 18, stripY, w - 36, stripH, intervals, work, TS_MAX_MS, TS_HIST, xOn);
      const peak = intervals.reduce((m, v) => Math.max(m, v), 0);
      ctx.textAlign = 'right';
      ctx.fillStyle = peak > 33 ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`PEAK ${peak.toFixed(1)}ms`, w - 18, stripY - 8);
      ctx.textAlign = 'left';

      drawLabHeader(
        ctx,
        'SCENE · TIME SLICING',
        slicing ? `AMORTIZED · ${budget.toFixed(1)}ms SLICE PER FRAME` : 'SYNCHRONOUS · ALL IN ONE FRAME',
        slicing
          ? `${units} nodes drain from a queue until each frame's slice budget is spent.`
          : `${units} nodes run back-to-back in a single frame. Click Trigger or wait for auto.`
      );

      const budgetPct = slicing ? Math.min(100, (usedNow / Math.max(0.1, budget)) * 100) : 0;
      if (frame % 6 === 0) {
        const frames = slicing ? (job ? `${job.frames}…` : `${lastFrames}`) : '1';
        report(
          slicing
            ? `PEAK ${peak.toFixed(1)}ms · QUEUE ${remaining} · ${frames} FRAMES · BUDGET ${budgetPct.toFixed(0)}%`
            : `PEAK ${peak.toFixed(1)}ms · QUEUE 0 · ${frames} FRAME (${lastJobMs.toFixed(0)}ms) · BUDGET —`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 14: MEMORY POOLS (allocation-free frames vs GC stop-the-world pauses)
   ============================================================================ */
const MP_CAP = 640;
const MP_COLS = 128;
const MP_ROWS = 5;
const MP_LIFE = 1.8;
const MP_BYTES = 48; // per heap object (vec / projectile / trail node)
const MP_HEAP_LIMIT = 8 * 1024 * 1024; // GC trigger (nursery full)
const MP_LIVE_BASE = 640 * 1024;
const MP_HIST = 240;
const MP_FIXED = 1 / 60;

interface MPBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  active: boolean;
}

const MemoryPoolLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cur = { enabled, rate: params.rate ?? 140, xray, onReadout };
  const propsRef = useRef(cur);
  propsRef.current = cur;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const btn = { x: 0, y: 0, w: 0, h: 0 };
    // OFF: fresh objects pushed into a growing array. ON: fixed pool + circular free-list.
    let heapList: MPBullet[] = [];
    const pool: MPBullet[] = Array.from({ length: MP_CAP }, () => ({ x: 0, y: 0, vx: 0, vy: 0, age: 0, active: false }));
    const freeRing = new Int32Array(MP_CAP);
    for (let i = 0; i < MP_CAP; i++) freeRing[i] = i;
    let ringHead = 0;
    let ringTail = 0;
    let freeCount = MP_CAP;
    const recycledAt = new Float32Array(MP_CAP).fill(-10);
    const perm = Array.from({ length: MP_CAP }, (_, i) => i).sort((a, b) => hash01(a * 2.3 + 1) - hash01(b * 2.3 + 1));

    let mode = propsRef.current.enabled;
    const intervals: number[] = [];
    const work: number[] = [];
    const allocHist: number[] = [];
    let heapBytes = MP_HEAP_LIMIT * 0.4;
    let gcCount = 0;
    let gcMs = 0;
    let gcBannerUntil = 0;
    let freezeUntil = 0;
    let drops = 0;
    let sceneT = 0;
    let spinAngle = 0;
    let spawnAcc = 0;
    let acc = 0;
    let last = performance.now();
    let flash = 0;
    let frame = 0;
    let rafId = 0;
    let allocsNow = 0;
    let activeCount = 0;

    const arena = { cx: 0, cy: 0 };
    const init = (b: MPBullet, ang: number, speed: number) => {
      b.x = arena.cx;
      b.y = arena.cy;
      b.vx = Math.cos(ang) * speed;
      b.vy = Math.sin(ang) * speed;
      b.age = 0;
      b.active = true;
    };
    const spawn = (ang: number, speed: number) => {
      if (propsRef.current.enabled) {
        if (freeCount === 0) {
          drops += 1;
          return 0;
        }
        const slot = freeRing[ringHead];
        ringHead = (ringHead + 1) % MP_CAP;
        freeCount -= 1;
        init(pool[slot], ang, speed);
        return 0;
      }
      const b: MPBullet = { x: 0, y: 0, vx: 0, vy: 0, age: 0, active: true }; // real heap allocation
      init(b, ang, speed);
      heapList.push(b);
      return 3; // projectile + trail buffer + colour/vec temporaries
    };

    const switchMode = (toPool: boolean) => {
      if (toPool) {
        for (const b of heapList) {
          if (freeCount === 0) break;
          const slot = freeRing[ringHead];
          ringHead = (ringHead + 1) % MP_CAP;
          freeCount -= 1;
          Object.assign(pool[slot], b);
        }
        heapList = [];
      } else {
        for (let s = 0; s < MP_CAP; s++) {
          if (!pool[s].active) continue;
          heapList.push({ ...pool[s] });
          pool[s].active = false;
          freeRing[ringTail] = s;
          ringTail = (ringTail + 1) % MP_CAP;
          freeCount += 1;
        }
      }
    };

    const volley = () => {
      const t = performance.now();
      flash = t;
      const ring = 90;
      const base = Math.random() * Math.PI * 2;
      let a = 0;
      for (let k = 0; k < ring; k++) a += spawn(base + (k / ring) * Math.PI * 2, 120 + (k % 3) * 22);
      allocsNow += a;
      if (!propsRef.current.enabled) heapBytes += a * MP_BYTES;
    };

    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx >= btn.x && mx <= btn.x + btn.w && my >= btn.y && my <= btn.y + btn.h) volley();
    };
    canvas.addEventListener('pointerdown', onDown);

    const simStep = (now: number) => {
      const { enabled: pooled, rate } = propsRef.current;
      if (pooled !== mode) {
        mode = pooled;
        switchMode(pooled);
      }
      sceneT += MP_FIXED;
      spinAngle += MP_FIXED * 2.3;
      spawnAcc += rate * MP_FIXED;
      const n = Math.floor(spawnAcc);
      spawnAcc -= n;
      let allocs = 0;
      for (let k = 0; k < n; k++) {
        allocs += spawn(spinAngle + k * 0.9 + sceneT * 6.1, 110 + (k % 3) * 30);
      }
      activeCount = 0;
      if (pooled) {
        for (let s = 0; s < MP_CAP; s++) {
          const b = pool[s];
          if (!b.active) continue;
          b.x += b.vx * MP_FIXED;
          b.y += b.vy * MP_FIXED;
          b.age += MP_FIXED;
          if (b.age >= MP_LIFE) {
            b.active = false; // O(1) return to the free list
            freeRing[ringTail] = s;
            ringTail = (ringTail + 1) % MP_CAP;
            freeCount += 1;
            recycledAt[s] = sceneT;
          } else activeCount += 1;
        }
      } else {
        for (let i = heapList.length - 1; i >= 0; i--) {
          const b = heapList[i];
          b.x += b.vx * MP_FIXED;
          b.y += b.vy * MP_FIXED;
          b.age += MP_FIXED;
          if (b.age >= MP_LIFE) {
            heapList[i] = heapList[heapList.length - 1];
            heapList.pop(); // becomes garbage, not freed yet
          }
        }
        activeCount = heapList.length;
        allocs += activeCount * 2; // naive per-frame `new Vec2` temporaries
        heapBytes += allocs * MP_BYTES;
      }
      allocsNow += allocs;

      let interval: number;
      let wk: number;
      if (!pooled && heapBytes >= MP_HEAP_LIMIT) {
        gcMs = 25 + 20 * Math.min(1, activeCount / 400) * (0.85 + 0.3 * hash01(gcCount * 3.3 + 1));
        gcCount += 1;
        freezeUntil = now + gcMs;
        gcBannerUntil = now + 900;
        heapBytes = MP_LIVE_BASE + activeCount * 96;
        interval = gcMs + 3;
        wk = interval;
      } else {
        wk = pooled ? 2.4 : 3.0 + allocsNow * 0.0022;
        interval = Math.max(FRAME_BUDGET_MS, wk);
      }
      intervals.push(interval);
      work.push(wk);
      allocHist.push(allocsNow);
      allocsNow = 0;
      if (intervals.length > MP_HIST) {
        intervals.shift();
        work.shift();
      }
      if (allocHist.length > 20) allocHist.shift();
      frame += 1;
    };

    const loop = (now: number) => {
      const { enabled: pooled, rate, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);

      const frozen = now < freezeUntil;
      if (frozen) {
        acc = 0;
        last = now;
      } else {
        acc += Math.min(0.1, (now - last) / 1000);
        last = now;
        let guard = 0;
        while (acc >= MP_FIXED && guard < 4 && now >= freezeUntil) {
          simStep(now);
          acc -= MP_FIXED;
          guard += 1;
        }
        if (guard === 4 || now < freezeUntil) acc = 0;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- layout ---
      const stripH = 56;
      const stripY = h - stripH - 18;
      const pH = xOn ? 82 : 0;
      const pY = stripY - 30 - pH;
      const sceneTop = 92;
      const sceneBot = xOn ? pY - 12 : stripY - 30;
      const sceneH = Math.max(100, sceneBot - sceneTop);
      arena.cx = 18 + (w - 36) / 2;
      arena.cy = sceneTop + sceneH / 2;

      const gcActive = now < gcBannerUntil;
      const heapNow = pooled ? MP_LIVE_BASE + MP_CAP * 96 : heapBytes;
      const heapFrac = Math.min(1, heapNow / MP_HEAP_LIMIT);

      ctx.save();
      ctx.beginPath();
      ctx.rect(18, sceneTop, w - 36, sceneH);
      ctx.clip();
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(18, sceneTop, w - 36, sceneH);
      // emitter
      ctx.save();
      ctx.translate(arena.cx, arena.cy);
      ctx.rotate(spinAngle);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-7, -7, 14, 14);
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(7, -2, 12, 4);
      ctx.fillRect(-19, -2, 12, 4);
      ctx.restore();
      // bullets
      ctx.fillStyle = pooled ? '#60a5fa' : '#fb923c';
      if (pooled) {
        for (let s = 0; s < MP_CAP; s++) {
          const b = pool[s];
          if (b.active) ctx.fillRect(b.x - 2, b.y - 2, 4, 4);
        }
      } else {
        for (let i = 0; i < heapList.length; i++) {
          const b = heapList[i];
          ctx.fillRect(b.x - 2, b.y - 2, 4, 4);
        }
      }
      if (gcActive) {
        const a = Math.max(0, (gcBannerUntil - now) / 900);
        ctx.fillStyle = `rgba(244,91,122,${(0.05 + 0.15 * a).toFixed(3)})`;
        ctx.fillRect(18, sceneTop, w - 36, sceneH);
        ctx.fillStyle = '#f45b7a';
        ctx.textAlign = 'center';
        ctx.font = '700 22px "Chakra Petch", sans-serif';
        ctx.fillText('⚠ STOP-THE-WORLD GC', w / 2, sceneTop + sceneH / 2 - 40);
        ctx.font = '700 16px "JetBrains Mono", monospace';
        ctx.fillText(`${gcMs.toFixed(0)}ms PAUSE · PROJECTILES FROZEN`, w / 2, sceneTop + sceneH / 2 - 16);
        ctx.textAlign = 'left';
      }
      ctx.restore();
      ctx.strokeStyle = frozen ? '#f45b7a' : '#282834';
      ctx.lineWidth = frozen ? 2 : 1;
      ctx.strokeRect(18, sceneTop, w - 36, sceneH);

      // heap meter (always visible)
      const hmX = 28;
      const hmY = sceneTop + 12;
      ctx.fillStyle = 'rgba(9,9,12,0.9)';
      ctx.fillRect(hmX - 6, hmY - 4, 236, 44);
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.fillText(pooled ? 'HEAP · FLAT (0 B/FRAME)' : 'HEAP · CLIMBING TO GC', hmX, hmY + 8);
      ctx.fillStyle = '#1a1a22';
      ctx.fillRect(hmX, hmY + 14, 224, 10);
      ctx.fillStyle = pooled ? '#3b82f6' : heapFrac > 0.85 ? '#f45b7a' : '#fb923c';
      ctx.fillRect(hmX, hmY + 14, 224 * heapFrac, 10);
      ctx.strokeStyle = '#f45b7a';
      ctx.beginPath();
      ctx.moveTo(hmX + 224, hmY + 11);
      ctx.lineTo(hmX + 224, hmY + 27);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(`${(heapNow / 1048576).toFixed(2)} / ${(MP_HEAP_LIMIT / 1048576).toFixed(0)} MB`, hmX, hmY + 38);

      // burst button
      btn.w = 150;
      btn.h = 32;
      btn.x = w - 18 - btn.w - 8;
      btn.y = sceneTop + 8;
      drawLabButton(ctx, btn, 'BURST VOLLEY', now - flash < 160);

      // X-Ray: pool slot grid vs fragmenting heap bar
      if (xOn) {
        const gx0 = 18;
        const gw = w - 36;
        const cw = gw / MP_COLS;
        const ch = (pH - 18) / MP_ROWS;
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillText(
          pooled ? `OBJECT POOL · ${MP_CAP} FIXED SLOTS · BRIGHT = ACTIVE` : 'HEAP · LIVE (BLUE) / GARBAGE (RED) / FREE · FRAGMENTING',
          gx0,
          pY - 6
        );
        ctx.fillStyle = '#0f0f14';
        ctx.fillRect(gx0, pY, gw, pH - 12);
        if (pooled) {
          for (let s = 0; s < MP_CAP; s++) {
            const x = gx0 + (s % MP_COLS) * cw;
            const y = pY + 3 + Math.floor(s / MP_COLS) * ch;
            const b = pool[s];
            const recent = sceneT - recycledAt[s] < 0.25;
            ctx.fillStyle = b.active ? '#3b9bff' : recent ? '#2b4f8a' : '#171b26';
            ctx.fillRect(x + 0.5, y + 0.5, Math.max(1, cw - 1), Math.max(1, ch - 1));
          }
        } else {
          const filled = Math.round(heapFrac * MP_CAP);
          const live = Math.min(filled, Math.round(activeCount * 0.8));
          for (let k = 0; k < MP_CAP; k++) {
            const s = perm[k];
            const x = gx0 + (s % MP_COLS) * cw;
            const y = pY + 3 + Math.floor(s / MP_COLS) * ch;
            ctx.fillStyle = k < live ? '#3b9bff' : k < filled ? '#f45b7a' : '#171b26';
            ctx.fillRect(x + 0.5, y + 0.5, Math.max(1, cw - 1), Math.max(1, ch - 1));
          }
        }
        ctx.strokeStyle = '#282834';
        ctx.lineWidth = 1;
        ctx.strokeRect(gx0, pY, gw, pH - 12);
      }

      // frame strip
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME (ms) · DASHED = 60 FPS' + (xOn ? ' · CYAN = CPU WORK' : ''), 18, stripY - 8);
      drawFrameStrip(ctx, 18, stripY, w - 36, stripH, intervals, work, 60, MP_HIST, xOn);
      ctx.textAlign = 'right';
      ctx.fillStyle = gcCount > 0 ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`GC PAUSES: ${gcCount}`, w - 18, stripY - 8);
      ctx.textAlign = 'left';

      drawLabHeader(
        ctx,
        'SCENE · MEMORY POOLS',
        pooled ? 'FIXED OBJECT POOL · ZERO GARBAGE' : 'NEW OBJECT EVERY SHOT · GARBAGE PILES UP',
        pooled
          ? `${rate.toFixed(0)}/s recycled from ${MP_CAP} preallocated slots through an O(1) free-list.`
          : `${rate.toFixed(0)}/s heap allocations. When the nursery fills, the GC halts the whole game.`
      );

      if (frame % 6 === 0) {
        const aAvg = allocHist.length ? allocHist.reduce((a, b) => a + b, 0) / allocHist.length : 0;
        const lastMs = intervals.length ? intervals[intervals.length - 1] : FRAME_BUDGET_MS;
        const poolUtil = ((MP_CAP - freeCount) / MP_CAP) * 100;
        report(
          pooled
            ? `ALLOCS 0/f (0 B) · GC ${gcCount} · POOL ${poolUtil.toFixed(0)}%${drops ? ` (${drops} DROPPED)` : ''} · ${lastMs.toFixed(1)}ms`
            : `ALLOCS ${aAvg.toFixed(0)}/f (${((aAvg * MP_BYTES) / 1024).toFixed(1)} KB) · GC ${gcCount} · POOL — · ${lastMs.toFixed(1)}ms`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 15: STATE CHANGES (sorting the draw queue by Shader → Texture → Blend)
   ============================================================================ */
// Every time consecutive draw calls use a different shader program / texture set /
// blend state, the driver must validate + flush that piece of pipeline state.
const SC_MATS = [
  { name: 'METAL', shader: 0, tex: 0, blend: 0, color: '#9aa4b2', blendName: 'OPAQUE' },
  { name: 'FOLIAGE', shader: 1, tex: 1, blend: 1, color: '#34d399', blendName: 'ALPHA-TEST' },
  { name: 'GLASS', shader: 2, tex: 2, blend: 2, color: '#22d3ee', blendName: 'ALPHA-BLEND' },
  { name: 'EMISSIVE', shader: 3, tex: 0, blend: 3, color: '#f59e0b', blendName: 'ADDITIVE' },
];
const SC_SHADER_MS = 0.1; // program switch + uniform rebind
const SC_TEX_MS = 0.04; // texture / sampler rebind
const SC_BLEND_MS = 0.02; // blend + depth state change
const SC_BASE_MS = 3.0;
const SC_DRAW_MS = 0.015;
const SC_SORT_MS = 0.00018; // per n·log2(n) comparisons
const SC_MAX = 400;
const SC_HIST = 240;
const SC_FIXED = 1 / 60;

interface SCStats {
  switches: number;
  shaderSw: number;
  texSw: number;
  blendSw: number;
  flushMs: number;
  passes: { mat: number; start: number; count: number }[];
}

const StateChangesLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cur = { enabled, n: Math.round(params.objects ?? 180), xray, onReadout };
  const propsRef = useRef(cur);
  propsRef.current = cur;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const matOf = new Uint8Array(SC_MAX);
    const nx = new Float32Array(SC_MAX);
    const ny = new Float32Array(SC_MAX);
    for (let i = 0; i < SC_MAX; i++) {
      matOf[i] = Math.min(3, Math.floor(hash01(i * 3.7 + 0.5) * 4));
      nx[i] = 0.03 + 0.94 * hash01(i * 5.1 + 2.0);
      ny[i] = 0.06 + 0.88 * hash01(i * 9.3 + 4.0);
    }

    // Scene-graph order = object id order. Sorted order = stable sort by (shader, tex, blend).
    const keyOf = (m: number) => SC_MATS[m].shader * 100 + SC_MATS[m].tex * 10 + SC_MATS[m].blend;
    let cacheN = -1;
    let unsortedOrder: number[] = [];
    let sortedOrder: number[] = [];
    const ensureOrders = (n: number) => {
      if (n === cacheN) return;
      cacheN = n;
      unsortedOrder = Array.from({ length: n }, (_, i) => i);
      sortedOrder = unsortedOrder
        .slice()
        .sort((a, b) => keyOf(matOf[a]) - keyOf(matOf[b]) || a - b);
    };

    const analyse = (order: number[]): SCStats => {
      const st: SCStats = { switches: 0, shaderSw: 0, texSw: 0, blendSw: 0, flushMs: 0, passes: [] };
      let prev = -1;
      for (let k = 0; k < order.length; k++) {
        const m = matOf[order[k]];
        if (m === prev) {
          st.passes[st.passes.length - 1].count += 1;
          continue;
        }
        const a = SC_MATS[m];
        const p = prev < 0 ? null : SC_MATS[prev];
        const dS = !p || p.shader !== a.shader;
        const dT = !p || p.tex !== a.tex;
        const dB = !p || p.blend !== a.blend;
        st.switches += 1;
        if (dS) st.shaderSw += 1;
        if (dT) st.texSw += 1;
        if (dB) st.blendSw += 1;
        st.flushMs += (dS ? SC_SHADER_MS : 0) + (dT ? SC_TEX_MS : 0) + (dB ? SC_BLEND_MS : 0);
        st.passes.push({ mat: m, start: k, count: 1 });
        prev = m;
      }
      return st;
    };

    const intervals: number[] = [];
    const work: number[] = [];
    let acc = 0;
    let last = performance.now();
    let frame = 0;
    let rafId = 0;
    let frameMs = 8;

    const drawObj = (m: number, x: number, y: number) => {
      if (m === 0) {
        ctx.fillStyle = '#7d8798';
        ctx.fillRect(x - 5, y - 5, 10, 10);
        ctx.fillStyle = '#d5dbe5';
        ctx.fillRect(x - 5, y - 5, 10, 3);
      } else if (m === 1) {
        ctx.fillStyle = '#1fa876';
        ctx.beginPath();
        ctx.moveTo(x, y - 7);
        ctx.lineTo(x + 6, y + 5);
        ctx.lineTo(x - 6, y + 5);
        ctx.closePath();
        ctx.fill();
      } else if (m === 2) {
        ctx.fillStyle = 'rgba(34,211,238,0.22)';
        ctx.strokeStyle = 'rgba(103,232,249,0.95)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(245,158,11,0.22)';
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x + 5, y);
        ctx.lineTo(x, y + 6);
        ctx.lineTo(x - 5, y);
        ctx.closePath();
        ctx.fill();
      }
    };

    const loop = (now: number) => {
      const { enabled: sorted, n, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);
      ensureOrders(n);
      const order = sorted ? sortedOrder : unsortedOrder;
      const st = analyse(order);
      const sortMs = sorted ? n * Math.log2(Math.max(2, n)) * SC_SORT_MS : 0;

      acc += Math.min(0.1, (now - last) / 1000);
      last = now;
      let guard = 0;
      while (acc >= SC_FIXED && guard < 4) {
        const jitter = 1 + (hash01(frame * 1.7 + 3.1) - 0.5) * 0.06;
        const wk = (SC_BASE_MS + n * SC_DRAW_MS + st.flushMs + sortMs) * jitter;
        frameMs = wk;
        work.push(wk);
        intervals.push(Math.max(FRAME_BUDGET_MS, wk));
        if (intervals.length > SC_HIST) {
          intervals.shift();
          work.shift();
        }
        acc -= SC_FIXED;
        guard += 1;
        frame += 1;
      }
      if (guard === 4) acc = 0;

      const t = now / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- layout ---
      const stripH = 56;
      const stripY = h - stripH - 16;
      const tlBottom = stripY - 26;
      const tlY = tlBottom - 36;
      const sceneTop = 92;
      const sceneBot = tlY - 22;
      const sceneH = Math.max(120, sceneBot - sceneTop);
      const sx0 = 18;
      const sw = w - 36;

      // --- courtyard ---
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx0, sceneTop, sw, sceneH);
      ctx.clip();
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(sx0, sceneTop, sw, sceneH);
      ctx.strokeStyle = '#17171f';
      ctx.lineWidth = 1;
      for (let gx = sx0; gx < sx0 + sw; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, sceneTop);
        ctx.lineTo(gx, sceneTop + sceneH);
        ctx.stroke();
      }
      for (let gy = sceneTop; gy < sceneTop + sceneH; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(sx0, gy);
        ctx.lineTo(sx0 + sw, gy);
        ctx.stroke();
      }
      const posX = new Float32Array(n);
      const posY = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        posX[i] = sx0 + nx[i] * sw + Math.sin(t * 0.9 + i) * 3;
        posY[i] = sceneTop + ny[i] * sceneH + Math.cos(t * 1.3 + i * 1.7) * 3;
      }
      // painter's order == submission order
      for (let k = 0; k < n; k++) {
        const i = order[k];
        drawObj(matOf[i], posX[i], posY[i]);
      }

      if (xOn) {
        // submission-order path: red = state switch, dim = same-state continuation
        const segMax = sorted ? n : Math.min(n, 110);
        ctx.lineWidth = 1;
        if (sorted) {
          for (let k = 1; k < segMax; k++) {
            const a = order[k - 1];
            const b = order[k];
            ctx.strokeStyle = SC_MATS[matOf[b]].color + '55';
            ctx.beginPath();
            ctx.moveTo(posX[a], posY[a]);
            ctx.lineTo(posX[b], posY[b]);
            ctx.stroke();
          }
        } else {
          ctx.strokeStyle = 'rgba(244,91,122,0.5)';
          ctx.beginPath();
          for (let k = 1; k < segMax; k++) {
            const a = order[k - 1];
            const b = order[k];
            if (matOf[a] === matOf[b]) continue;
            ctx.moveTo(posX[a], posY[a]);
            ctx.lineTo(posX[b], posY[b]);
          }
          ctx.stroke();
          ctx.strokeStyle = 'rgba(150,152,165,0.35)';
          ctx.beginPath();
          for (let k = 1; k < segMax; k++) {
            const a = order[k - 1];
            const b = order[k];
            if (matOf[a] !== matOf[b]) continue;
            ctx.moveTo(posX[a], posY[a]);
            ctx.lineTo(posX[b], posY[b]);
          }
          ctx.stroke();
        }
        ctx.font = '700 9px "JetBrains Mono", monospace';
        for (let k = 0; k < Math.min(n, 16); k++) {
          const i = order[k];
          ctx.fillStyle = 'rgba(9,9,12,0.85)';
          ctx.fillRect(posX[i] + 5, posY[i] - 14, 15, 11);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(String(k + 1), posX[i] + 7, posY[i] - 5);
        }
        // pass / switch badges
        const bx = sx0 + sw - 232;
        const rows = sorted ? st.passes.length : 4;
        const bh = 26 + rows * 16;
        ctx.fillStyle = 'rgba(9,9,12,0.92)';
        ctx.fillRect(bx, sceneTop + 8, 224, bh);
        ctx.strokeStyle = '#282834';
        ctx.strokeRect(bx, sceneTop + 8, 224, bh);
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillStyle = '#9896a0';
        ctx.fillText(sorted ? 'MATERIAL PASSES (SORTED)' : 'STATE CHANGES / FRAME', bx + 8, sceneTop + 22);
        ctx.font = '700 10px "JetBrains Mono", monospace';
        if (sorted) {
          st.passes.forEach((p, idx) => {
            const yy = sceneTop + 40 + idx * 16;
            ctx.fillStyle = SC_MATS[p.mat].color;
            ctx.fillRect(bx + 8, yy - 8, 8, 8);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(`PASS ${idx + 1} · ${SC_MATS[p.mat].name} ×${p.count}`, bx + 22, yy);
            ctx.fillStyle = '#34d399';
            ctx.textAlign = 'right';
            ctx.fillText('1 SWITCH', bx + 216, yy);
            ctx.textAlign = 'left';
          });
        } else {
          const lines: [string, number, string][] = [
            ['SHADER PROGRAM', st.shaderSw, '#f45b7a'],
            ['TEXTURE BIND', st.texSw, '#f5b82e'],
            ['BLEND STATE', st.blendSw, '#fb923c'],
            ['TOTAL SWITCHES', st.switches, '#ffffff'],
          ];
          lines.forEach(([label, val, col], idx) => {
            const yy = sceneTop + 40 + idx * 16;
            ctx.fillStyle = '#c9c7d0';
            ctx.fillText(label, bx + 8, yy);
            ctx.fillStyle = col;
            ctx.textAlign = 'right';
            ctx.fillText(`${val} / ${n}`, bx + 216, yy);
            ctx.textAlign = 'left';
          });
        }
      }
      ctx.restore();
      ctx.strokeStyle = !sorted && frameMs > 33 ? '#f45b7a' : '#282834';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx0, sceneTop, sw, sceneH);

      // material legend (always visible)
      ctx.font = '700 10px "Silkscreen", monospace';
      SC_MATS.forEach((m, idx) => {
        const lx = sx0 + 10 + idx * 104;
        ctx.fillStyle = 'rgba(9,9,12,0.88)';
        ctx.fillRect(lx - 4, sceneTop + sceneH - 24, 98, 18);
        ctx.fillStyle = m.color;
        ctx.fillRect(lx, sceneTop + sceneH - 19, 8, 8);
        ctx.fillStyle = '#e6e4ec';
        ctx.fillText(m.name, lx + 14, sceneTop + sceneH - 11);
      });

      // --- GPU pipeline state-switch timeline ---
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText(`GPU PIPELINE TIMELINE · ${n} DRAWS IN SUBMISSION ORDER · RED = STATE FLUSH`, 18, tlY - 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = sorted ? '#34d399' : '#f45b7a';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`${st.switches} STATE SWITCHES`, w - 18, tlY - 8);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f0f14';
      ctx.fillRect(sx0, tlY, sw, 22);
      const cw = sw / Math.max(1, n);
      let prevM = -1;
      for (let k = 0; k < n; k++) {
        const m = matOf[order[k]];
        ctx.fillStyle = shadeHex(SC_MATS[m].color, 0.62);
        ctx.fillRect(sx0 + k * cw, tlY, Math.max(1, cw - 0.3), 22);
        if (m !== prevM) {
          ctx.fillStyle = '#f45b7a';
          ctx.fillRect(sx0 + k * cw, tlY - 3, Math.max(1.5, cw * 0.55), 28);
          prevM = m;
        }
      }
      const head = ((t * 0.7) % 1) * sw;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(sx0 + head, tlY - 3, 2, 28);
      ctx.strokeStyle = '#282834';
      ctx.strokeRect(sx0, tlY, sw, 22);
      // flush overhead bar (share of a 16.6ms budget)
      ctx.fillStyle = '#1a1a22';
      ctx.fillRect(sx0, tlY + 28, sw, 8);
      const flushFrac = Math.min(1, st.flushMs / FRAME_BUDGET_MS);
      ctx.fillStyle = st.flushMs > FRAME_BUDGET_MS ? '#f45b7a' : st.flushMs > 3 ? '#f5b82e' : '#34d399';
      ctx.fillRect(sx0, tlY + 28, sw * flushFrac, 8);

      // --- frame strip ---
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME (ms) · DASHED = 60 FPS' + (xOn ? ' · CYAN = CPU+DRIVER WORK' : ''), 18, stripY - 8);
      drawFrameStrip(ctx, 18, stripY, w - 36, stripH, intervals, work, 60, SC_HIST, xOn);
      const fps = Math.min(60, 1000 / Math.max(1, frameMs));
      ctx.textAlign = 'right';
      ctx.fillStyle = frameMs > FRAME_BUDGET_MS ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`${frameMs.toFixed(1)}ms · ${fps.toFixed(0)} FPS`, w - 18, stripY - 8);
      ctx.textAlign = 'left';

      drawLabHeader(
        ctx,
        'SCENE · STATE CHANGES',
        sorted ? 'SORTED BY SHADER → TEXTURE → BLEND' : 'SCENE-GRAPH ORDER · PIPELINE THRASH',
        sorted
          ? `${n} draws regrouped into ${st.switches} material passes; the GPU rebinds state once per pass.`
          : `${n} draws submitted in scene order: ~75% of calls change shader, texture or blend state.`
      );

      if (frame % 6 === 0) {
        const recent = work.slice(-20);
        const avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : frameMs;
        report(
          `SWITCHES ${st.switches} · FLUSH ${st.flushMs.toFixed(1)}ms · FRAME ${avg.toFixed(1)}ms · ${Math.min(60, 1000 / avg).toFixed(0)} FPS`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 16: DATA-ORIENTED DESIGN · CACHE LOCALITY (AoS vs SoA)
   ============================================================================ */
// A real 32KB / 8-way / 64B-line LRU cache is simulated against the *addresses*
// each layout touches. AoS: pointer array → scattered 208B heap objects (hot fields
// buried between cold metadata). SoA: four contiguous float arrays.
const CL_SETS = 64;
const CL_WAYS = 8;
const CL_OBJ = 208;
const CL_MAX = 8000;
const CL_PASSES = 80; // physics + steering + collision sub-steps per frame
const CL_BASE_MS = 5.0;
const CL_HIT_NS = 1;
const CL_AOS_MISS_NS = 22;
const CL_SOA_MISS_NS = 14;
const CL_AOS_ALU_NS = 14;
const CL_SOA_ALU_NS = 5; // contiguous floats vectorize 4-wide
const CL_HIST = 240;
const CL_FIXED = 1 / 60;
const CL_PTR_BASE = 0;
const CL_HEAP_BASE = 1 << 20;
const CL_SOA_BASE = [1 << 25, (1 << 25) + (1 << 20) + 4096, (1 << 25) + (2 << 20) + 8192, (1 << 25) + (3 << 20) + 12288];

const CacheLocalityLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cur = { enabled, n: Math.round(params.entities ?? 3000), xray, onReadout };
  const propsRef = useRef(cur);
  propsRef.current = cur;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // physics state (hot data, shared so both layouts show the same motion)
    const px = new Float32Array(CL_MAX);
    const py = new Float32Array(CL_MAX);
    const vx = new Float32Array(CL_MAX);
    const vy = new Float32Array(CL_MAX);
    const kk = new Float32Array(CL_MAX);
    for (let i = 0; i < CL_MAX; i++) {
      px[i] = 0.05 + 0.9 * hash01(i * 1.3 + 0.2);
      py[i] = 0.05 + 0.9 * hash01(i * 2.9 + 1.1);
      vx[i] = (hash01(i * 4.1 + 2.2) - 0.5) * 0.5;
      vy[i] = (hash01(i * 6.7 + 3.3) - 0.5) * 0.5;
      kk[i] = 4 + hash01(i * 8.3 + 5.5) * 18;
    }
    // scattered heap slots: shuffled so neighbours in the loop are far apart in memory
    const slot = Array.from({ length: CL_MAX }, (_, i) => i);
    for (let i = CL_MAX - 1; i > 0; i--) {
      const j = Math.floor(hash01(i * 7.77 + 0.5) * (i + 1));
      const tmp = slot[i];
      slot[i] = slot[j];
      slot[j] = tmp;
    }

    // --- 32KB 8-way LRU L1 ---
    const tags = new Int32Array(CL_SETS * CL_WAYS).fill(-1);
    const stamp = new Float64Array(CL_SETS * CL_WAYS);
    let tick = 0;
    const lookup = (line: number): boolean => {
      const base = (line % CL_SETS) * CL_WAYS;
      tick += 1;
      let lru = base;
      for (let w = 0; w < CL_WAYS; w++) {
        const k = base + w;
        if (tags[k] === line) {
          stamp[k] = tick;
          return true;
        }
        if (stamp[k] < stamp[lru]) lru = k;
      }
      tags[lru] = line;
      stamp[lru] = tick;
      return false;
    };
    let lastLine = -1;
    let reqs = 0;
    let misses = 0;
    const touch = (addr: number) => {
      const line = Math.floor(addr / 64);
      if (line === lastLine) return; // same-line accesses coalesce into one request
      lastLine = line;
      reqs += 1;
      if (!lookup(line)) misses += 1;
    };

    let mode = propsRef.current.enabled;
    let hitSm = mode ? 0.94 : 0.32;
    let reqPerEnt = mode ? 4 : 2.5;
    let missPerEnt = mode ? 0.25 : 1.6;
    const intervals: number[] = [];
    const work: number[] = [];
    let acc = 0;
    let last = performance.now();
    let frame = 0;
    let rafId = 0;
    let frameMs = 10;
    let updateMs = 4;
    let stallMs = 1;

    const simulateCache = (n: number, soa: boolean) => {
      reqs = 0;
      misses = 0;
      for (let i = 0; i < n; i++) {
        lastLine = -1;
        if (soa) {
          for (let a = 0; a < 4; a++) touch(CL_SOA_BASE[a] + i * 4);
        } else {
          touch(CL_PTR_BASE + i * 8); // pointer array (contiguous)
          const base = CL_HEAP_BASE + slot[i] * CL_OBJ;
          touch(base); // flags
          touch(base + 8); // x
          touch(base + 12); // y
          touch(base + 24); // hp
          touch(base + 40); // vx (can straddle into the next line)
          touch(base + 44); // vy
        }
      }
      return { reqs, misses };
    };

    const loop = (now: number) => {
      const { enabled: soa, n, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);

      if (soa !== mode) {
        mode = soa;
        tags.fill(-1);
        stamp.fill(0);
      }

      acc += Math.min(0.1, (now - last) / 1000);
      last = now;
      let guard = 0;
      while (acc >= CL_FIXED && guard < 3) {
        // real physics integration (symplectic Euler, spring toward the arena centre)
        for (let i = 0; i < n; i++) {
          vx[i] += -(px[i] - 0.5) * kk[i] * CL_FIXED;
          vy[i] += -(py[i] - 0.5) * kk[i] * 0.8 * CL_FIXED;
          px[i] += vx[i] * CL_FIXED;
          py[i] += vy[i] * CL_FIXED;
        }
        // cache simulation of the layout's memory traffic for this update pass
        const r = simulateCache(n, soa);
        const rpe = r.reqs / n;
        const mpe = r.misses / n;
        reqPerEnt += (rpe - reqPerEnt) * 0.25;
        missPerEnt += (mpe - missPerEnt) * 0.25;
        hitSm += (1 - r.misses / Math.max(1, r.reqs) - hitSm) * 0.25;
        const alu = soa ? CL_SOA_ALU_NS : CL_AOS_ALU_NS;
        const missNs = soa ? CL_SOA_MISS_NS : CL_AOS_MISS_NS;
        const hitsPerEnt = Math.max(0, reqPerEnt - missPerEnt);
        const perEntNs = alu + hitsPerEnt * CL_HIT_NS + missPerEnt * missNs;
        updateMs = (CL_PASSES * n * perEntNs) / 1e6;
        stallMs = (CL_PASSES * n * missPerEnt * missNs) / 1e6;
        const jitter = 1 + (hash01(frame * 1.9 + 7.1) - 0.5) * 0.05;
        const wk = (CL_BASE_MS + updateMs) * jitter;
        frameMs = wk;
        work.push(wk);
        intervals.push(Math.max(FRAME_BUDGET_MS, wk));
        if (intervals.length > CL_HIST) {
          intervals.shift();
          work.shift();
        }
        acc -= CL_FIXED;
        guard += 1;
        frame += 1;
      }
      if (guard === 3) acc = 0;

      const hitPct = hitSm * 100;
      const wasted = Math.max(0, 64 - (soa ? 16 : 32) / Math.max(0.05, missPerEnt));
      const fps = Math.min(60, 1000 / Math.max(1, frameMs));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- layout ---
      const stripH = 52;
      const stripY = h - stripH - 14;
      const meterY = stripY - 46;
      const panelH = xOn ? 150 : 0;
      const panelY = meterY - 26 - panelH;
      const sceneTop = 92;
      const sceneBot = xOn ? panelY - 22 : meterY - 22;
      const sceneH = Math.max(100, sceneBot - sceneTop);
      const ax0 = 18;
      const aw = w - 36;

      // --- particle arena ---
      ctx.save();
      ctx.beginPath();
      ctx.rect(ax0, sceneTop, aw, sceneH);
      ctx.clip();
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(ax0, sceneTop, aw, sceneH);
      ctx.fillStyle = soa ? '#60a5fa' : '#fb923c';
      for (let i = 0; i < n; i++) {
        ctx.fillRect(ax0 + px[i] * aw - 1, sceneTop + py[i] * sceneH - 1, 2.2, 2.2);
      }
      ctx.restore();
      ctx.strokeStyle = !soa && frameMs > 33 ? '#f45b7a' : '#282834';
      ctx.lineWidth = 1;
      ctx.strokeRect(ax0, sceneTop, aw, sceneH);
      ctx.fillStyle = 'rgba(9,9,12,0.9)';
      ctx.fillRect(ax0 + 8, sceneTop + sceneH - 24, 238, 18);
      ctx.fillStyle = '#e6e4ec';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(`${n} ENTITIES × ${CL_PASSES} UPDATE SUB-STEPS`, ax0 + 14, sceneTop + sceneH - 11);

      // --- X-Ray: 64-byte L1 cache line visualizer ---
      if (xOn) {
        const lx0 = 18;
        const lw = w - 36;
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillText(
          soa
            ? 'L1 CACHE LINES · SoA · EVERY BYTE FETCHED IS HOT (BLUE)'
            : 'L1 CACHE LINES · AoS · HOT (BLUE) VS COLD METADATA (GREY) · RED = MISS',
          lx0,
          panelY - 6
        );
        ctx.fillStyle = '#0f0f14';
        ctx.fillRect(lx0, panelY, lw, panelH);
        ctx.strokeStyle = '#282834';
        ctx.strokeRect(lx0, panelY, lw, panelH);
        const labelW = 170;
        const cellW = Math.max(3, (lw - labelW - 150) / 64);
        const rowH = 20;
        const beat = now / 170;
        const focus = Math.floor(beat) % Math.max(1, n);
        const phase = beat - Math.floor(beat);
        type LineRow = { label: string; hot: number[]; flash: boolean; used: number };
        const rows: LineRow[] = [];
        const range = (a: number, b: number) => {
          const r: number[] = [];
          for (let k = a; k < b; k++) r.push(k);
          return r;
        };
        if (soa) {
          const idx = focus % 16;
          ['X[ ] ARRAY', 'Y[ ] ARRAY', 'VX[ ] ARRAY', 'VY[ ] ARRAY'].forEach((label) => {
            rows.push({ label, hot: range(0, 64), flash: idx === 0, used: 64 });
          });
        } else {
          rows.push({ label: 'PTR ARRAY LINE', hot: range(0, 8), flash: true, used: 8 });
          rows.push({
            label: 'OBJECT LINE A',
            hot: [...range(32, 36), ...range(40, 48), ...range(56, 60)],
            flash: true,
            used: 16,
          });
          rows.push({ label: 'OBJECT LINE B (STRADDLE)', hot: range(8, 16), flash: true, used: 8 });
        }
        rows.forEach((row, ri) => {
          const ry = panelY + 14 + ri * (rowH + 6);
          ctx.fillStyle = '#c9c7d0';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(row.label, lx0 + 8, ry + 13);
          const hotSet = new Set(row.hot);
          for (let b = 0; b < 64; b++) {
            const hot = hotSet.has(b);
            ctx.fillStyle = hot ? (soa ? '#3b82f6' : '#2f6fd6') : '#2a2a33';
            ctx.fillRect(lx0 + labelW + b * cellW, ry, Math.max(1, cellW - 1), rowH);
          }
          if (soa) {
            // 4-byte float cells: highlight the one the current entity is reading
            const idx = focus % 16;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(lx0 + labelW + idx * 4 * cellW - 0.5, ry - 1, 4 * cellW, rowH + 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.18)';
            ctx.lineWidth = 1;
            for (let g = 1; g < 16; g++) {
              ctx.beginPath();
              ctx.moveTo(lx0 + labelW + g * 4 * cellW - 0.5, ry);
              ctx.lineTo(lx0 + labelW + g * 4 * cellW - 0.5, ry + rowH);
              ctx.stroke();
            }
          }
          if (row.flash && phase < 0.6) {
            ctx.fillStyle = `rgba(244,91,122,${(0.5 * (1 - phase / 0.6)).toFixed(3)})`;
            ctx.fillRect(lx0 + labelW, ry, 64 * cellW, rowH);
          }
          ctx.strokeStyle = row.flash && phase < 0.6 ? '#f45b7a' : '#3a3a46';
          ctx.lineWidth = 1;
          ctx.strokeRect(lx0 + labelW - 0.5, ry - 0.5, 64 * cellW + 1, rowH + 1);
          ctx.fillStyle = soa ? '#34d399' : '#f5b82e';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillText(`${row.used}/64B used`, lx0 + labelW + 64 * cellW + 10, ry + 14);
        });
        ctx.fillStyle = soa ? '#34d399' : '#f45b7a';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillText(
          soa
            ? '1 line fill serves 16 entities · prefetcher streams the next line'
            : `${reqPerEnt.toFixed(1)} line requests / entity · ${missPerEnt.toFixed(1)} fills of mostly-cold bytes`,
          lx0 + 8,
          panelY + panelH - 8
        );
      }

      // --- L1 hit-rate + stall meter ---
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('L1 HIT RATE · 32KB 8-WAY · 64B LINES', 18, meterY - 6);
      ctx.fillStyle = '#1a1a22';
      ctx.fillRect(18, meterY, aw, 12);
      ctx.fillStyle = hitPct > 85 ? '#3b82f6' : hitPct > 55 ? '#f5b82e' : '#f45b7a';
      ctx.fillRect(18, meterY, aw * (hitPct / 100), 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(`${hitPct.toFixed(0)}% HIT · ${(100 - hitPct).toFixed(0)}% MISS`, 24, meterY + 10);
      // compute vs memory-stall split of the update loop
      const stallFrac = Math.min(1, stallMs / Math.max(0.01, updateMs));
      ctx.fillStyle = '#1a1a22';
      ctx.fillRect(18, meterY + 18, aw, 8);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(18, meterY + 18, aw * (1 - stallFrac), 8);
      ctx.fillStyle = '#f45b7a';
      ctx.fillRect(18 + aw * (1 - stallFrac), meterY + 18, aw * stallFrac, 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#c9c7d0';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(`UPDATE ${updateMs.toFixed(1)}ms · MEMORY STALL ${stallMs.toFixed(1)}ms (RED)`, w - 18, meterY - 6);
      ctx.textAlign = 'left';

      // --- frame strip ---
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME (ms) · DASHED = 60 FPS' + (xOn ? ' · CYAN = UPDATE+RENDER WORK' : ''), 18, stripY - 8);
      drawFrameStrip(ctx, 18, stripY, w - 36, stripH, intervals, work, 60, CL_HIST, xOn);
      ctx.textAlign = 'right';
      ctx.fillStyle = frameMs > FRAME_BUDGET_MS ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`${frameMs.toFixed(1)}ms · ${fps.toFixed(0)} FPS`, w - 18, stripY - 8);
      ctx.textAlign = 'left';

      drawLabHeader(
        ctx,
        'SCENE · CACHE LOCALITY',
        soa ? 'STRUCTURE OF ARRAYS · CONTIGUOUS HOT DATA' : 'ARRAY OF STRUCTS · POINTER CHASING',
        soa
          ? 'x, y, vx, vy live in four tight buffers: every 64-byte line feeds 16 entities.'
          : 'Each entity is a scattered 208B heap object; hot floats are buried between cold metadata.'
      );

      if (frame % 6 === 0) {
        report(
          `L1 HIT ${hitPct.toFixed(0)}% · UPDATE ${updateMs.toFixed(1)}ms · WASTE ${wasted.toFixed(0)}B/LINE · ${fps.toFixed(0)} FPS`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 17: KILL SWITCHES & FEATURE FLAGS (live-ops incident response)
   ============================================================================ */
const KS_SUBS = [
  { name: 'PARTICLES', ms: 1.6, color: '#fb923c' },
  { name: 'VOLUMETRIC FOG', ms: 2.4, color: '#22d3ee' },
  { name: 'AI CROWD', ms: 1.8, color: '#34d399' },
  { name: 'POST-FX', ms: 1.2, color: '#e879f9' },
];
const KS_BASE_MS = 3.0;
const KS_HIST = 240;
const KS_FIXED = 1 / 60;
const KS_AUTO_MS = 4500;
const KS_DETECT_S = 1.2;
const KS_HOTFIX_S = 12;
const KS_PEAK_CRASH = 46;
const KS_COHORT_U = 0.37; // this device's fixed rollout bucket

const KillSwitchLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cur = { enabled, canary: Math.round(params.canary ?? 100), xray, onReadout };
  const propsRef = useRef(cur);
  propsRef.current = cur;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const flagLive = [true, true, true, true];
    const flagPendAt = [0, 0, 0, 0];
    const flagPendVal = [true, true, true, true];
    let canaryLive = propsRef.current.canary;
    let canaryPendAt = 0;
    let canaryPendVal = canaryLive;
    let lastParamCanary = canaryLive;
    let actionAt = 0;
    let incident = false;
    let incStart = 0;
    let incCanary = 100;
    let patched = false;
    let wasBad = false;
    let recoveryMs: number | null = null;
    let recoveryUnit: 'ms' | 's' = 'ms';
    let crash = 0.2;
    let leakMs = 0;
    let autoAt = -1;
    let autoDone = false;
    let mode = propsRef.current.enabled;
    let btnFlash = 0;
    const btn = { x: 0, y: 0, w: 0, h: 0 };
    const rowRects = KS_SUBS.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
    const intervals: number[] = [];
    const work: number[] = [];
    let acc = 0;
    let last = performance.now();
    let frame = 0;
    let rafId = 0;
    let frameMs = 10;

    const trigger = (now: number) => {
      if (incident) return;
      incident = true;
      incStart = now;
      patched = false;
      recoveryMs = null;
      incCanary = canaryLive;
      btnFlash = now;
    };

    const inRect = (r: { x: number; y: number; w: number; h: number }, mx: number, my: number) =>
      mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;

    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const now = performance.now();
      if (inRect(btn, mx, my)) {
        trigger(now);
        return;
      }
      if (!propsRef.current.enabled) return;
      rowRects.forEach((r, i) => {
        if (!inRect(r, mx, my)) return;
        flagPendVal[i] = !(flagPendAt[i] > 0 ? flagPendVal[i] : flagLive[i]);
        flagPendAt[i] = now + 62 + Math.random() * 30;
        if (i === 1) actionAt = now;
      });
    };
    canvas.addEventListener('pointerdown', onDown);

    const loop = (now: number) => {
      const { enabled: flagsOn, canary: canaryParam, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);
      if (autoAt < 0) autoAt = now + KS_AUTO_MS;
      if (!autoDone && now >= autoAt) {
        autoDone = true;
        trigger(now);
      }

      // --- mode switch: leaving the compiled-in world cancels the pending hotfix ---
      if (flagsOn !== mode) {
        mode = flagsOn;
        if (!flagsOn) {
          for (let i = 0; i < 4; i++) {
            flagLive[i] = true;
            flagPendAt[i] = 0;
          }
        }
      }

      // --- remote config propagation (Config CDN → client, ~60–95ms) ---
      if (canaryParam !== lastParamCanary) {
        lastParamCanary = canaryParam;
        canaryPendVal = canaryParam;
        canaryPendAt = now + (flagsOn ? 70 : 0);
        actionAt = now;
      }
      if (canaryPendAt > 0 && now >= canaryPendAt) {
        canaryLive = canaryPendVal;
        canaryPendAt = 0;
      }
      for (let i = 0; i < 4; i++) {
        if (flagPendAt[i] > 0 && now >= flagPendAt[i]) {
          flagLive[i] = flagPendVal[i];
          flagPendAt[i] = 0;
        }
      }
      const isLive = (i: number) => (flagsOn ? flagLive[i] : true);

      // --- hotfix pipeline (OFF) ---
      const hotElapsed = incident && !patched && !flagsOn ? (now - incStart) / 1000 : 0;
      const hotProg = Math.max(0, Math.min(1, (hotElapsed - KS_DETECT_S) / KS_HOTFIX_S));
      if (incident && !patched && !flagsOn && hotElapsed - KS_DETECT_S >= KS_HOTFIX_S) {
        patched = true;
      }

      const f = (flagsOn ? canaryLive : incCanary) / 100;
      const bad = incident && !patched && isLive(1) && f > 0;
      const inCohort = KS_COHORT_U < f;
      if (wasBad && !bad && recoveryMs === null) {
        if (flagsOn) {
          recoveryMs = Math.max(1, now - (actionAt || now));
          recoveryUnit = 'ms';
        } else {
          recoveryMs = (now - incStart) / 1000;
          recoveryUnit = 's';
        }
      }
      wasBad = bad;
      const mitigated = incident && !bad;

      // --- fixed-step health model ---
      acc += Math.min(0.1, (now - last) / 1000);
      last = now;
      let guard = 0;
      while (acc >= KS_FIXED && guard < 4) {
        const target = bad ? KS_PEAK_CRASH * f * (0.94 + 0.06 * Math.sin(now / 90)) : 0.2;
        if (bad) crash += (target - crash) * (1 - Math.exp(-KS_FIXED * 2.4));
        else crash += (target - crash) * (1 - Math.exp(-KS_FIXED * (flagsOn ? 80 : 2.2)));
        if (bad && inCohort) leakMs = Math.min(42, leakMs + KS_FIXED * 9);
        else leakMs = Math.max(0, leakMs - KS_FIXED * (flagsOn ? 600 : 40));
        let ms = KS_BASE_MS;
        for (let i = 0; i < 4; i++) if (isLive(i)) ms += KS_SUBS[i].ms;
        ms = (ms + leakMs) * (1 + (hash01(frame * 1.3 + 9.1) - 0.5) * 0.05);
        frameMs = ms;
        work.push(ms);
        intervals.push(Math.max(FRAME_BUDGET_MS, ms));
        if (intervals.length > KS_HIST) {
          intervals.shift();
          work.shift();
        }
        acc -= KS_FIXED;
        guard += 1;
        frame += 1;
      }
      if (guard === 4) acc = 0;
      const crashOn = crash > 5;
      const t = now / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- layout ---
      const stripH = 50;
      const stripY = h - stripH - 14;
      const rightW = Math.max(250, Math.min(380, w * 0.38));
      const vTop = 92;
      const vx0 = 18;
      const vw = Math.max(200, w - 36 - rightW - 14);
      const vh = Math.max(150, stripY - 28 - vTop);
      const rx = vx0 + vw + 14;

      // --- viewport: running mini-game with 4 subsystems ---
      ctx.save();
      ctx.beginPath();
      ctx.rect(vx0, vTop, vw, vh);
      ctx.clip();
      const shake = bad && inCohort ? (hash01(frame * 2.1) - 0.5) * 5 : 0;
      ctx.translate(shake, shake * 0.6);
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(vx0 - 6, vTop - 6, vw + 12, vh + 12);
      ctx.strokeStyle = '#17171f';
      ctx.lineWidth = 1;
      for (let gx = vx0; gx < vx0 + vw; gx += 36) {
        ctx.beginPath();
        ctx.moveTo(gx, vTop);
        ctx.lineTo(gx, vTop + vh);
        ctx.stroke();
      }
      for (let gy = vTop; gy < vTop + vh; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(vx0, gy);
        ctx.lineTo(vx0 + vw, gy);
        ctx.stroke();
      }
      const cx = vx0 + vw / 2;
      const cy = vTop + vh / 2;
      // core game: player cube
      const pxp = cx + Math.cos(t * 0.8) * vw * 0.22;
      const pyp = cy + Math.sin(t * 1.1) * vh * 0.2;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pxp - 7, pyp - 7, 14, 14);
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(pxp - 7, pyp - 7, 14, 4);
      // AI crowd
      if (isLive(2)) {
        ctx.fillStyle = '#34d399';
        for (let k = 0; k < 22; k++) {
          const ax = cx + Math.sin(t * (0.3 + hash01(k) * 0.5) + k) * vw * 0.42;
          const ay = cy + Math.cos(t * (0.25 + hash01(k + 40) * 0.5) + k * 2) * vh * 0.4;
          ctx.fillRect(ax - 3, ay - 3, 6, 6);
        }
      }
      // particles
      if (isLive(0)) {
        for (let e = 0; e < 3; e++) {
          const ex = vx0 + vw * (0.2 + e * 0.3);
          const ey = vTop + vh * 0.86;
          for (let k = 0; k < 28; k++) {
            const ph = (t * 0.9 + k / 28 + e * 0.33) % 1;
            const spread = (hash01(k * 3.3 + e) - 0.5) * 120;
            ctx.fillStyle = `rgba(251,146,60,${(1 - ph).toFixed(2)})`;
            ctx.fillRect(ex + spread * ph, ey - ph * vh * 0.5 + 90 * ph * ph, 2.5, 2.5);
          }
        }
      }
      // volumetric fog (the leaky one)
      if (isLive(1)) {
        const inflate = bad && inCohort ? 1 + leakMs / 9 : 1;
        for (let k = 0; k < 7; k++) {
          const fx = cx + Math.sin(t * 0.25 + k * 1.9) * vw * 0.35;
          const fy = cy + Math.cos(t * 0.21 + k * 2.3) * vh * 0.3;
          const r = (46 + hash01(k * 5.5) * 30) * inflate;
          ctx.fillStyle = bad && inCohort ? 'rgba(232,121,249,0.16)' : 'rgba(150,200,230,0.09)';
          ctx.beginPath();
          ctx.arc(fx, fy, r, 0, Math.PI * 2);
          ctx.fill();
        }
        if (bad && inCohort) {
          for (let k = 0; k < 16; k++) {
            const gx = vx0 + hash01(frame * 0.7 + k * 3.1) * vw;
            const gy = vTop + hash01(frame * 1.3 + k * 5.7) * vh;
            ctx.fillStyle = hash01(frame + k) > 0.5 ? '#e879f9' : '#000000';
            ctx.fillRect(gx, gy, 20 + hash01(k + frame) * 60, 4 + hash01(k * 2 + frame) * 14);
          }
        }
      }
      // post-fx: vignette + scanlines
      if (isLive(3)) {
        const vg = ctx.createRadialGradient(cx, cy, Math.min(vw, vh) * 0.25, cx, cy, Math.max(vw, vh) * 0.65);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,0.6)');
        ctx.fillStyle = vg;
        ctx.fillRect(vx0, vTop, vw, vh);
        ctx.fillStyle = 'rgba(255,255,255,0.025)';
        for (let sy = vTop; sy < vTop + vh; sy += 4) ctx.fillRect(vx0, sy, vw, 1);
      }
      if (crashOn && inCohort) {
        ctx.fillStyle = `rgba(244,91,122,${Math.min(0.2, crash / 200).toFixed(3)})`;
        ctx.fillRect(vx0, vTop, vw, vh);
        ctx.fillStyle = '#f45b7a';
        ctx.textAlign = 'center';
        ctx.font = '700 20px "Chakra Petch", sans-serif';
        ctx.fillText('⚠ DRIVER CRASH · LEAK IN VOLUMETRIC FOG', cx, cy - 6);
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillText(`FLEET CRASH RATE ${crash.toFixed(1)}% · GPU MEM +${(leakMs * 38).toFixed(0)}MB`, cx, cy + 16);
        ctx.textAlign = 'left';
      } else if (crashOn) {
        ctx.fillStyle = '#f5b82e';
        ctx.textAlign = 'center';
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.fillText(`YOUR DEVICE IS SAFE (BUCKET ${(KS_COHORT_U * 100).toFixed(0)}%) · FLEET CRASHING ${crash.toFixed(0)}%`, cx, cy + vh * 0.38);
        ctx.textAlign = 'left';
      } else if (mitigated) {
        ctx.fillStyle = '#34d399';
        ctx.textAlign = 'center';
        ctx.font = '700 15px "Chakra Petch", sans-serif';
        ctx.fillText(flagsOn ? '✔ ISOLATED · ZERO DOWNTIME' : '✔ HOTFIX ROLLED OUT', cx, vTop + vh - 18);
        ctx.textAlign = 'left';
      }
      ctx.restore();
      ctx.strokeStyle = crashOn && inCohort ? '#f45b7a' : '#282834';
      ctx.lineWidth = crashOn && inCohort ? 2 : 1;
      ctx.strokeRect(vx0, vTop, vw, vh);

      // subsystem status chips (top-left of viewport)
      ctx.font = '700 9px "Silkscreen", monospace';
      KS_SUBS.forEach((s, i) => {
        const chipX = vx0 + 8 + i * 0;
        const chipY = vTop + 8 + i * 16;
        ctx.fillStyle = 'rgba(9,9,12,0.88)';
        ctx.fillRect(chipX, chipY, 128, 14);
        ctx.fillStyle = isLive(i) ? s.color : '#4a4a55';
        ctx.fillRect(chipX + 4, chipY + 3, 8, 8);
        ctx.fillStyle = isLive(i) ? '#e6e4ec' : '#6b6b76';
        ctx.fillText(`${s.name}${isLive(i) ? '' : ' · OFF'}`, chipX + 18, chipY + 11);
      });

      // incident button
      btn.w = 196;
      btn.h = 30;
      btn.x = vx0 + vw - btn.w - 8;
      btn.y = vTop + 8;
      ctx.globalAlpha = incident && !patched && bad ? 0.45 : 1;
      drawLabButton(ctx, btn, 'SIMULATE LIVE INCIDENT', now - btnFlash < 160);
      ctx.globalAlpha = 1;

      // --- control plane panel ---
      const panH = 236;
      ctx.fillStyle = '#0f0f14';
      ctx.fillRect(rx, vTop, rightW, panH);
      ctx.strokeStyle = '#282834';
      ctx.lineWidth = 1;
      ctx.strokeRect(rx, vTop, rightW, panH);
      ctx.fillStyle = flagsOn ? '#3b82f6' : '#f45b7a';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText(flagsOn ? 'REMOTE FEATURE FLAGS · LIVE CONFIG' : 'NO KILL SWITCHES · FLAGS COMPILED IN', rx + 10, vTop + 18);
      KS_SUBS.forEach((s, i) => {
        const ry = vTop + 28 + i * 32;
        rowRects[i] = { x: rx + 8, y: ry, w: rightW - 16, h: 26 };
        ctx.fillStyle = '#14141b';
        ctx.fillRect(rx + 8, ry, rightW - 16, 26);
        ctx.fillStyle = s.color;
        ctx.fillRect(rx + 8, ry, 3, 26);
        ctx.fillStyle = flagsOn ? '#ffffff' : '#7d7d88';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillText(s.name, rx + 18, ry + 17);
        const tx = rx + rightW - 62;
        const on = isLive(i);
        const pending = flagsOn && flagPendAt[i] > 0;
        ctx.fillStyle = !flagsOn ? '#2a2a33' : on ? '#2563eb' : '#3a3a46';
        ctx.fillRect(tx, ry + 5, 44, 16);
        ctx.fillStyle = flagsOn ? '#ffffff' : '#55555f';
        ctx.fillRect(on ? tx + 26 : tx + 2, ry + 7, 16, 12);
        if (pending) {
          ctx.fillStyle = '#f5b82e';
          ctx.font = '700 8px "Silkscreen", monospace';
          ctx.textAlign = 'right';
          ctx.fillText('SYNC…', tx - 6, ry + 16);
          ctx.textAlign = 'left';
        } else if (!flagsOn) {
          ctx.fillStyle = '#55555f';
          ctx.font = '700 8px "Silkscreen", monospace';
          ctx.textAlign = 'right';
          ctx.fillText('LOCKED', tx - 6, ry + 16);
          ctx.textAlign = 'left';
        }
      });
      // status / hotfix area
      const sy = vTop + 28 + 4 * 32 + 6;
      if (!flagsOn) {
        const showHot = incident && !patched;
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText(
          showHot ? 'BUILD & DEPLOY HOTFIX ROLLBACK' : patched ? 'HOTFIX LIVE · INCIDENT CLOSED' : 'STANDBY · NO INCIDENT',
          rx + 10,
          sy + 8
        );
        ctx.fillStyle = '#1a1a22';
        ctx.fillRect(rx + 10, sy + 16, rightW - 20, 12);
        const prog = patched ? 1 : hotProg;
        ctx.fillStyle = patched ? '#34d399' : '#f45b7a';
        ctx.fillRect(rx + 10, sy + 16, (rightW - 20) * prog, 12);
        ctx.fillStyle = '#c9c7d0';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        const stage = prog < 0.25 ? 'BUILD' : prog < 0.5 ? 'SIGN + CERTIFY' : prog < 0.8 ? 'STORE REVIEW' : 'STAGED ROLLOUT';
        ctx.fillText(
          showHot
            ? hotElapsed < KS_DETECT_S
              ? 'PAGING ON-CALL…'
              : `${stage} · T-${Math.max(0, KS_HOTFIX_S * (1 - hotProg)).toFixed(1)}s (≈45 min compressed)`
            : '—',
          rx + 10,
          sy + 44
        );
      } else {
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('CANARY ROLLOUT', rx + 10, sy + 8);
        ctx.fillStyle = '#1a1a22';
        ctx.fillRect(rx + 10, sy + 16, rightW - 20, 12);
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(rx + 10, sy + 16, (rightW - 20) * (canaryLive / 100), 12);
        ctx.fillStyle = '#c9c7d0';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(
          bad
            ? 'INCIDENT LIVE → FLIP FOG FLAG OFF, OR DIAL CANARY DOWN'
            : mitigated
              ? `ISOLATED · ${recoveryMs !== null ? recoveryMs.toFixed(0) : '—'}ms · NO REDEPLOY`
              : `${canaryLive}% OF PLAYERS ON THE NEW BUILD`,
          rx + 10,
          sy + 44
        );
      }

      // cohort line
      ctx.fillStyle = inCohort ? '#f5b82e' : '#34d399';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(
        `CANARY ${(flagsOn ? canaryLive : incCanary)}% · YOUR DEVICE: ${inCohort ? 'IN COHORT' : 'NOT IN COHORT'}`,
        rx,
        vTop + panH + 18
      );

      // --- X-Ray: runtime flag-evaluation gate graph ---
      const gTop = vTop + panH + 32;
      const gH = vTop + vh - gTop;
      if (xOn && gH > 110) {
        ctx.fillStyle = '#0f0f14';
        ctx.fillRect(rx, gTop, rightW, gH);
        ctx.strokeStyle = '#282834';
        ctx.strokeRect(rx, gTop, rightW, gH);
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('FLAG EVALUATION · CONFIG CDN → FLAG GATE → SUBSYSTEM', rx + 8, gTop + 14);
        const laneTop = gTop + 26;
        const laneH = Math.min(26, (gH - 70) / 4);
        const cdnX = rx + 8;
        const cdnW = 52;
        const gateX = rx + rightW * 0.42;
        const subX = rx + rightW * 0.64;
        ctx.fillStyle = '#1d2a44';
        ctx.fillRect(cdnX, laneTop, cdnW, laneH * 4 - 6);
        ctx.fillStyle = '#93c5fd';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('CDN', cdnX + 14, laneTop + (laneH * 4 - 6) / 2 + 3);
        KS_SUBS.forEach((s, i) => {
          const ly = laneTop + i * laneH + (laneH - 6) / 2;
          const live = isLive(i);
          const pend = flagsOn && flagPendAt[i] > 0;
          const lineCol = !live ? '#f45b7a' : bad && i === 1 ? '#f5b82e' : '#3b82f6';
          ctx.strokeStyle = lineCol;
          ctx.lineWidth = 1.5;
          ctx.setLineDash(live ? [] : [4, 4]);
          ctx.beginPath();
          ctx.moveTo(cdnX + cdnW, laneTop + (laneH * 4 - 6) / 2);
          ctx.lineTo(gateX, ly);
          ctx.stroke();
          // gate → subsystem branch is cut when bypassed
          ctx.beginPath();
          ctx.moveTo(gateX + 14, ly);
          ctx.lineTo(live ? subX : gateX + 30, ly);
          ctx.stroke();
          ctx.setLineDash([]);
          if (live) {
            const dp = (t * 0.9 + i * 0.23) % 1;
            ctx.fillStyle = lineCol;
            ctx.fillRect(gateX + 14 + dp * (subX - gateX - 14) - 2, ly - 2, 4, 4);
          }
          // gate diamond
          ctx.fillStyle = pend ? '#f5b82e' : live ? '#2563eb' : '#7f1d2d';
          ctx.beginPath();
          ctx.moveTo(gateX + 7, ly - 8);
          ctx.lineTo(gateX + 15, ly);
          ctx.lineTo(gateX + 7, ly + 8);
          ctx.lineTo(gateX - 1, ly);
          ctx.closePath();
          ctx.fill();
          // subsystem box
          ctx.fillStyle = live ? s.color : '#2a2a33';
          ctx.fillRect(subX, ly - 8, 6, 16);
          ctx.fillStyle = live ? '#e6e4ec' : '#6b6b76';
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.fillText(`${s.name.replace('VOLUMETRIC ', '')}${live ? '' : ' ✕'}`, subX + 11, ly + 3);
        });
        // affected cohort grid (100 players)
        const gridY = laneTop + laneH * 4 + 4;
        const cells = 50;
        const cellW = (rightW - 16) / cells;
        const affected = bad ? Math.round(f * 100) : 0;
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText(`AFFECTED PLAYER COHORT · ${affected}%`, rx + 8, gridY + 8);
        for (let c = 0; c < cells; c++) {
          const inFrac = ((c + 0.5) / cells) * 100 <= f * 100;
          ctx.fillStyle = inFrac ? (bad ? '#f45b7a' : flagsOn ? '#3b82f6' : '#2f9e76') : '#1a1a22';
          ctx.fillRect(rx + 8 + c * cellW, gridY + 14, Math.max(1, cellW - 1), 10);
        }
      }

      // --- frame strip ---
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME (ms) · DASHED = 60 FPS' + (xOn ? ' · CYAN = CPU+GPU WORK' : ''), 18, stripY - 8);
      drawFrameStrip(ctx, 18, stripY, w - 36, stripH, intervals, work, 60, KS_HIST, xOn);
      ctx.textAlign = 'right';
      ctx.fillStyle = crash > 5 ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`CRASH RATE ${crash.toFixed(1)}% · ${frameMs.toFixed(1)}ms`, w - 18, stripY - 8);
      ctx.textAlign = 'left';

      drawLabHeader(
        ctx,
        'SCENE · KILL SWITCHES',
        flagsOn ? 'REMOTE FLAGS · INSTANT ISOLATION' : 'COMPILED-IN FEATURES · HOTFIX OR BUST',
        flagsOn
          ? 'Flip the broken subsystem off over the wire (<100ms), or dial the canary down. No redeploy.'
          : 'The leak ships inside the build: the only fix is a rebuild, store review and staged rollout.'
      );

      if (frame % 6 === 0) {
        const liveCount = flagLive.filter(Boolean).length;
        report(
          `CRASH ${crash.toFixed(1)}% · FLAGS ${flagsOn ? `${liveCount}/4` : 'STATIC'} · RECOVERY ${
            recoveryMs === null ? '—' : recoveryUnit === 'ms' ? `${recoveryMs.toFixed(0)}ms` : `${recoveryMs.toFixed(1)}s`
          } · ${frameMs.toFixed(1)}ms`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 18: HLOD (Hierarchical LOD — merged cluster proxies)
   ============================================================================ */
const HLOD_COLS = 3;
const HLOD_ROWS = 2;
const HLOD_B = 10;
const HLOD_GAP = 3;
const HLOD_COLORS = ['#3b82f6', '#34d399', '#f59e0b', '#e879f9', '#22d3ee', '#fb7185'];
const HLOD_KIND_TRIS: Record<string, number> = { wall: 900, roof: 700, window: 120, fence: 260, lamp: 540, crate: 300 };
const HLOD_PROXY_RATIO = 0.15;
const HLOD_CALL_MS = 0.05;
const HLOD_TRI_MS = 0.00008;
const HLOD_BASE_MS = 2.0;

interface HlodProp {
  kind: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  z: number;
  h: number;
  depth: number;
  top: string;
  right: string;
  left: string;
}

const buildHlodBlock = (seed: number): HlodProp[] => {
  const out: HlodProp[] = [];
  const add = (kind: string, x: number, y: number, dx: number, dy: number, z: number, h: number, color: string) => {
    out.push({
      kind, x, y, dx, dy, z, h,
      depth: x + dx + y + dy + z * 0.01,
      top: shadeHex(color, 1.0),
      right: shadeHex(color, 0.74),
      left: shadeHex(color, 0.52),
    });
  };
  const wallPal = ['#c9b79c', '#b8a58a', '#d6c7ae', '#a9b4c4'];
  const roofPal = ['#a8473a', '#8d3b32', '#6f4e8a', '#2f6f8f'];
  const spots = [[1, 1], [5.8, 1], [1, 5.8], [5.8, 5.8]];
  spots.forEach(([hx, hy], i) => {
    const sz = 3.2;
    const wh = 2.2 + hash01(seed * 10 + i) * 1.6;
    add('wall', hx, hy, sz, sz, 0, wh, wallPal[(seed + i) % 4]);
    add('roof', hx - 0.2, hy - 0.2, sz + 0.4, sz + 0.4, wh, 0.9, roofPal[(seed + i * 3) % 4]);
    for (let k = 0; k < 2; k++) {
      const lit = hash01(seed * 31 + i * 7 + k) > 0.3;
      const wc = lit ? '#fde68a' : '#475569';
      add('window', hx + sz - 0.04, hy + 0.55 + k * 1.5, 0.08, 0.7, 1.0, 0.9, wc);
      add('window', hx + 0.55 + k * 1.5, hy + sz - 0.04, 0.7, 0.08, 1.0, 0.9, wc);
    }
  });
  for (let k = 0; k < 4; k++) {
    add('fence', 0.4 + k * 2.4, 9.5, 2.0, 0.12, 0, 0.55, '#8b6b4a');
    add('fence', 0.4 + k * 2.4, 0.2, 2.0, 0.12, 0, 0.55, '#8b6b4a');
    add('fence', 0.2, 0.4 + k * 2.4, 0.12, 2.0, 0, 0.55, '#8b6b4a');
    add('fence', 9.5, 0.4 + k * 2.4, 0.12, 2.0, 0, 0.55, '#8b6b4a');
  }
  const lamps = [[4.85, 1.2], [4.85, 8.5], [1.2, 4.85], [8.5, 4.85], [4.85, 3.2], [4.85, 6.6]];
  lamps.forEach(([lx, ly]) => add('lamp', lx, ly, 0.18, 0.18, 0, 2.2, '#9ca3af'));
  [[4.4, 4.4], [5.1, 4.4], [4.4, 5.1], [5.1, 5.1]].forEach(([cx, cy]) =>
    add('crate', cx, cy, 0.5, 0.5, 0, 0.5, '#a07a4f')
  );
  out.sort((a, b) => a.depth - b.depth);
  return out;
};

const HlodLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, camDist: params.camDist ?? 175, mergeDist: params.mergeDist ?? 110, xray, onReadout });
  propsRef.current = { enabled, camDist: params.camDist ?? 175, mergeDist: params.mergeDist ?? 110, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const nBlocks = HLOD_COLS * HLOD_ROWS;
    const blocks = Array.from({ length: nBlocks }, (_, b) => {
      const col = b % HLOD_COLS;
      const row = Math.floor(b / HLOD_COLS);
      const props = buildHlodBlock(b + 1);
      let tris = 0;
      props.forEach((p) => {
        tris += HLOD_KIND_TRIS[p.kind] ?? 0;
      });
      return {
        col,
        row,
        gx: col * (HLOD_B + HLOD_GAP),
        gy: row * (HLOD_B + HLOD_GAP),
        props,
        tris,
        distOffset: (row === 0 ? 12 : -12) + (col - 1) * 5,
      };
    });
    // painter order: far (small gx+gy) first
    const order = blocks.map((_, i) => i).sort((a, b) => blocks[a].gx + blocks[a].gy - (blocks[b].gx + blocks[b].gy));

    const merged = new Array(nBlocks).fill(false);
    const mix = new Array(nBlocks).fill(0);
    const intervals: number[] = [];
    const work: number[] = [];
    const HIST = 120;
    let acc = 0;
    let frame = 0;
    let rafId = 0;
    let time = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, camDist, mergeDist, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- HLOD swap state (with 8m hysteresis so blocks never flicker) ---
      const dists = blocks.map((bl) => Math.max(8, camDist + bl.distOffset));
      for (let b = 0; b < nBlocks; b++) {
        if (!on) merged[b] = false;
        else if (!merged[b] && dists[b] > mergeDist) merged[b] = true;
        else if (merged[b] && dists[b] < mergeDist - 8) merged[b] = false;
        const target = merged[b] ? 1 : 0;
        mix[b] += Math.sign(target - mix[b]) * Math.min(Math.abs(target - mix[b]), dt * 6);
      }

      // --- projection ---
      const panelW = xOn ? 330 : 0;
      const availW = w - panelW;
      const stripH = 44;
      const stripY = h - stripH - 24;
      const worldX = HLOD_COLS * HLOD_B + (HLOD_COLS - 1) * HLOD_GAP;
      const worldY = HLOD_ROWS * HLOD_B + (HLOD_ROWS - 1) * HLOD_GAP;
      const sceneTop = 96;
      const sceneBottom = stripY - 34;
      const fs = Math.min((availW * 0.8) / (worldX + worldY), ((sceneBottom - sceneTop) * 0.9) / ((worldX + worldY) * 0.5 + 5));
      const zoom = 1.12 * Math.pow(0.22, (camDist - 20) / 280);
      const s = fs * zoom;
      const sway = Math.sin(time * 0.5) * 4;
      const ox = availW * 0.5 + sway - ((worldX - worldY) * 0.5) * s;
      const oy = (sceneTop + sceneBottom) * 0.5 - ((worldX + worldY) * 0.25) * s + 10;
      const P = (gx: number, gy: number, z: number): [number, number] => [ox + (gx - gy) * s, oy + (gx + gy) * 0.5 * s - z * s];

      const poly = (pts: Array<[number, number]>, fill: string) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        ctx.fill();
      };
      const box = (x: number, y: number, dx: number, dy: number, z: number, hh: number, top: string, right: string, left: string) => {
        const z1 = z + hh;
        poly([P(x + dx, y, z), P(x + dx, y + dy, z), P(x + dx, y + dy, z1), P(x + dx, y, z1)], right);
        poly([P(x, y + dy, z), P(x + dx, y + dy, z), P(x + dx, y + dy, z1), P(x, y + dy, z1)], left);
        poly([P(x, y, z1), P(x + dx, y, z1), P(x + dx, y + dy, z1), P(x, y + dy, z1)], top);
      };

      let calls = 0;
      let tris = 0;
      let mergedCount = 0;

      for (const b of order) {
        const bl = blocks[b];
        const gx = bl.gx;
        const gy = bl.gy;
        // terrain (baked, not a prop draw)
        poly([P(gx, gy, 0), P(gx + HLOD_B, gy, 0), P(gx + HLOD_B, gy + HLOD_B, 0), P(gx, gy + HLOD_B, 0)], '#17171f');
        poly([P(gx + 4.2, gy, 0), P(gx + 5.8, gy, 0), P(gx + 5.8, gy + HLOD_B, 0), P(gx + 4.2, gy + HLOD_B, 0)], '#21212b');
        poly([P(gx, gy + 4.2, 0), P(gx + HLOD_B, gy + 4.2, 0), P(gx + HLOD_B, gy + 5.8, 0), P(gx, gy + 5.8, 0)], '#21212b');

        const m = mix[b];
        if (m < 0.999) {
          ctx.globalAlpha = 1 - m;
          for (const p of bl.props) {
            box(gx + p.x, gy + p.y, p.dx, p.dy, p.z, p.h, p.top, p.right, p.left);
            if (p.kind === 'lamp') {
              const [lx, ly] = P(gx + p.x + 0.09, gy + p.y + 0.09, p.z + p.h + 0.2);
              const pulse = 0.55 + 0.45 * Math.sin(time * 3 + b + p.x);
              ctx.fillStyle = `rgba(253,230,138,${(0.5 * pulse).toFixed(2)})`;
              ctx.fillRect(lx - 2.5, ly - 2.5, 5, 5);
            }
          }
          ctx.globalAlpha = 1;
          calls += bl.props.length;
          tris += bl.tris;
        }
        if (m > 0.001) {
          ctx.globalAlpha = m;
          // baked proxy: merged masses + atlas colour, no windows / fences / lamps
          box(gx, gy, HLOD_B, HLOD_B, 0, 0.12, '#2b2b36', '#22222b', '#1b1b22');
          [[1, 1], [5.8, 1], [1, 5.8], [5.8, 5.8]].forEach(([hx, hy], i) => {
            const hh = 3.2 + hash01((b + 1) * 10 + i) * 1.6;
            box(hx + gx - 0.1, hy + gy - 0.1, 3.4, 3.4, 0, hh, '#b4a28c', '#8d7f6e', '#695f52');
          });
          ctx.globalAlpha = 1;
          calls += 1;
          tris += Math.round(bl.tris * HLOD_PROXY_RATIO);
        }
        if (merged[b]) mergedCount += 1;

        // X-Ray hull
        if (xOn) {
          const col = HLOD_COLORS[b];
          const zt = 5.2;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.5;
          ctx.setLineDash(merged[b] ? [] : [5, 4]);
          const base = [P(gx, gy, 0), P(gx + HLOD_B, gy, 0), P(gx + HLOD_B, gy + HLOD_B, 0), P(gx, gy + HLOD_B, 0)];
          const topP = [P(gx, gy, zt), P(gx + HLOD_B, gy, zt), P(gx + HLOD_B, gy + HLOD_B, zt), P(gx, gy + HLOD_B, zt)];
          ctx.fillStyle = `${col}${merged[b] ? '26' : '12'}`;
          ctx.beginPath();
          topP.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          base.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.closePath();
          ctx.stroke();
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            ctx.moveTo(base[i][0], base[i][1]);
            ctx.lineTo(topP[i][0], topP[i][1]);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          const [tx, ty] = P(gx + HLOD_B * 0.5, gy + HLOD_B * 0.5, zt);
          ctx.fillStyle = col;
          ctx.font = '700 11px "Silkscreen", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`B${b + 1}`, tx, ty - 4);
          ctx.textAlign = 'left';
        }
      }

      // --- cost model ---
      const jitter = (hash01(Math.floor(time * 30)) - 0.5) * 0.5;
      const ms = HLOD_BASE_MS + calls * HLOD_CALL_MS + tris * HLOD_TRI_MS + jitter;
      const state = mergedCount === nBlocks ? 'MERGED' : mergedCount === 0 ? 'INDIVIDUAL' : `MIXED ${mergedCount}/${nBlocks}`;

      acc += dt;
      let pushes = 0;
      while (acc >= 1 / 60 && pushes < 4) {
        acc -= 1 / 60;
        pushes += 1;
        intervals.push(Math.max(FRAME_BUDGET_MS, ms));
        work.push(ms);
        if (intervals.length > HIST) {
          intervals.shift();
          work.shift();
        }
      }

      // --- X-Ray legend ---
      if (xOn) {
        const lx = w - 318;
        const ly = 96;
        ctx.fillStyle = '#0f0f14';
        ctx.fillRect(lx, ly, 300, 26 + nBlocks * 22);
        ctx.strokeStyle = '#282834';
        ctx.lineWidth = 1;
        ctx.strokeRect(lx, ly, 300, 26 + nBlocks * 22);
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('HLOD CLUSTERS · PER-BLOCK DRAW STATE', lx + 10, ly + 16);
        for (let b = 0; b < nBlocks; b++) {
          const ry = ly + 26 + b * 22;
          ctx.fillStyle = HLOD_COLORS[b];
          ctx.fillRect(lx + 10, ry + 2, 10, 12);
          ctx.fillStyle = '#c9c7d0';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillText(`B${b + 1} ${dists[b].toFixed(0)}m`, lx + 28, ry + 12);
          const isM = merged[b];
          ctx.fillStyle = isM ? '#34d399' : '#f45b7a';
          ctx.fillText(isM ? 'HLOD PROXY (1 call)' : 'INDIVIDUAL (50 calls)', lx + 100, ry + 12);
        }
      }

      drawLabHeader(
        ctx,
        'SCENE · HLOD (HIERARCHICAL LOD)',
        on ? 'MERGED CLUSTER PROXIES' : 'EVERY PROP DRAWN SEPARATELY',
        on
          ? `Blocks past ${mergeDist}m swap to ONE baked proxy each — walk closer and full detail returns.`
          : `${blocks.length * 50} props = ${blocks.length * 50} draw calls even when the town is a few pixels wide.`
      );

      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME (ms) · DASHED = 60 FPS', 18, stripY - 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = ms > FRAME_BUDGET_MS ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`${calls} CALLS · ${tris.toLocaleString()} TRIS · ${state} · ${ms.toFixed(1)}ms`, w - 18, stripY - 8);
      ctx.textAlign = 'left';
      drawFrameStrip(ctx, 18, stripY, w - 36, stripH, intervals, work, 33, HIST, xOn);

      frame += 1;
      if (frame % 6 === 0) {
        report(`${calls} CALLS · ${tris.toLocaleString()} TRIS · ${state} · ${ms.toFixed(1)}ms`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 19: SHADER PRECOMPILATION / PSO CACHE
   ============================================================================ */
const PSO_FX = [
  { name: 'FIRE', color: '#fb923c', file: 'fx_fire_add.pso' },
  { name: 'ICE', color: '#67e8f9', file: 'fx_ice_refract.pso' },
  { name: 'LIGHTNING', color: '#fde047', file: 'fx_arc_beam.pso' },
  { name: 'PORTAL', color: '#c084fc', file: 'fx_portal_warp.pso' },
  { name: 'ACID', color: '#a3e635', file: 'fx_acid_bubble.pso' },
  { name: 'SHOCKWAVE', color: '#f472b6', file: 'fx_shock_distort.pso' },
];
// order in which shaders get precompiled as Cache Warmth rises
const PSO_WARM_RANK = [0, 3, 1, 4, 2, 5];
const PSO_LIFE = 2.2;
const PSO_AUTO_S = 1.8;
const PSO_SLOTS: Array<[number, number]> = [
  [0.22, 0.5], [0.5, 0.3], [0.78, 0.5], [0.68, 0.76], [0.32, 0.76], [0.5, 0.55],
];

const PsoLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, warmth: params.warmth ?? 100, compileMs: params.compileMs ?? 120, xray, onReadout });
  propsRef.current = { enabled, warmth: params.warmth ?? 100, compileMs: params.compileMs ?? 120, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const compiled = new Set<number>();
    const savedSet = new Set<number>();
    const effects: Array<{ type: number; nx: number; ny: number; born: number }> = [];
    const intervals: number[] = [];
    const work: number[] = [];
    const HIST = 120;
    let spawnCount = 0;
    let hits = 0;
    let stalls = 0;
    let peak = FRAME_BUDGET_MS;
    let saved = 0;
    let paid = 0;
    let simT = 0;
    let nextAuto = 0.9;
    let frozenUntil = 0;
    let frozenMs = 0;
    let frozenFx = 0;
    let acc = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();
    let flashSpawn = 0;
    let flashReset = 0;
    let areaFlash = 0;
    const spawnBtn = { x: 18, y: 84, w: 200, h: 28 };
    const resetBtn = { x: 228, y: 84, w: 140, h: 28 };

    const isWarm = (i: number) => {
      const { enabled: on, warmth } = propsRef.current;
      return on && PSO_WARM_RANK[i] < Math.round((6 * warmth) / 100);
    };
    const pushFrame = (interval: number, wk: number) => {
      intervals.push(interval);
      work.push(wk);
      if (intervals.length > HIST) {
        intervals.shift();
        work.shift();
      }
      if (interval > peak) peak = interval;
    };

    const spawn = (now: number) => {
      const idx = spawnCount % 6;
      const slot = PSO_SLOTS[idx];
      spawnCount += 1;
      effects.push({ type: idx, nx: slot[0], ny: slot[1], born: simT });
      if (effects.length > 8) effects.shift();
      const { compileMs } = propsRef.current;
      if (isWarm(idx) || compiled.has(idx)) {
        hits += 1;
        if (isWarm(idx) && !compiled.has(idx) && !savedSet.has(idx)) {
          saved += compileMs;
          savedSet.add(idx);
        }
        pushFrame(FRAME_BUDGET_MS, FRAME_BUDGET_MS);
      } else {
        stalls += 1;
        paid += compileMs;
        compiled.add(idx);
        frozenUntil = now + compileMs;
        frozenMs = compileMs;
        frozenFx = idx;
        pushFrame(FRAME_BUDGET_MS + compileMs, FRAME_BUDGET_MS + compileMs);
      }
      // a full cycle of 6 = a new area streamed in with new shader permutations
      if (spawnCount % 6 === 0) {
        compiled.clear();
        areaFlash = now;
      }
    };

    const resetCache = (now: number) => {
      compiled.clear();
      savedSet.clear();
      hits = 0;
      stalls = 0;
      paid = 0;
      saved = 0;
      peak = FRAME_BUDGET_MS;
      intervals.length = 0;
      work.length = 0;
      spawnCount = 0;
      effects.length = 0;
      nextAuto = simT + 0.9;
      flashReset = now;
    };

    const inRect = (r: { x: number; y: number; w: number; h: number }, mx: number, my: number) =>
      mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const now = performance.now();
      if (inRect(spawnBtn, mx, my)) {
        if (now < frozenUntil) return;
        flashSpawn = now;
        nextAuto = simT + PSO_AUTO_S;
        spawn(now);
      } else if (inRect(resetBtn, mx, my)) {
        resetCache(now);
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    const drawFx = (type: number, x: number, y: number, age: number) => {
      const u = age / PSO_LIFE;
      const fade = Math.min(1, (PSO_LIFE - age) / 0.4);
      const col = PSO_FX[type].color;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      if (type === 0) {
        for (let k = 0; k < 14; k++) {
          const v = (age * 1.4 + k / 14) % 1;
          ctx.fillStyle = `rgba(251,${Math.round(146 - v * 90)},60,${(1 - v) * 0.9})`;
          ctx.beginPath();
          ctx.arc(x + Math.sin(k * 2.1 + age * 7) * 14 * v, y - v * 54, 9 * (1 - v) + 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (type === 1) {
        ctx.strokeStyle = col;
        ctx.fillStyle = 'rgba(103,232,249,0.25)';
        ctx.lineWidth = 2;
        const grow = Math.min(1, age * 3);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + age * 0.4;
          const cx = x + Math.cos(a) * 26 * grow;
          const cy = y + Math.sin(a) * 26 * grow;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 16 * grow, cy + Math.sin(a) * 16 * grow);
          ctx.lineTo(cx - Math.sin(a) * 6, cy + Math.cos(a) * 6);
          ctx.lineTo(cx - Math.cos(a) * 8, cy - Math.sin(a) * 8);
          ctx.lineTo(cx + Math.sin(a) * 6, cy - Math.cos(a) * 6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (type === 2) {
        const seed = Math.floor(age * 22);
        for (let pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = pass === 0 ? 'rgba(253,224,71,0.35)' : '#fff7c2';
          ctx.lineWidth = pass === 0 ? 7 : 2;
          ctx.beginPath();
          ctx.moveTo(x, y - 74);
          for (let k = 1; k <= 7; k++) {
            ctx.lineTo(x + (hash01(seed * 13 + k) - 0.5) * 30, y - 74 + k * 13);
          }
          ctx.stroke();
        }
      } else if (type === 3) {
        for (let k = 0; k < 4; k++) {
          ctx.strokeStyle = k % 2 ? '#e9d5ff' : col;
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 5]);
          ctx.beginPath();
          ctx.ellipse(x, y - 10, 42 - k * 9, 20 - k * 4, age * (k % 2 ? -2.2 : 2.2), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(192,132,252,0.25)';
        ctx.beginPath();
        ctx.ellipse(x, y - 10, 14, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 4) {
        ctx.fillStyle = 'rgba(163,230,53,0.2)';
        ctx.beginPath();
        ctx.ellipse(x, y + 8, 40 * Math.min(1, age * 2), 14 * Math.min(1, age * 2), 0, 0, Math.PI * 2);
        ctx.fill();
        for (let k = 0; k < 9; k++) {
          const v = (age * 0.9 + k / 9) % 1;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x + (k - 4) * 8, y + 4 - v * 46, 3 + hash01(k) * 5 * (1 - v * 0.4), 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        for (let k = 0; k < 2; k++) {
          const v = Math.max(0, u - k * 0.15);
          ctx.strokeStyle = col;
          ctx.lineWidth = 7 * (1 - v) + 1;
          ctx.globalAlpha = Math.max(0, (1 - v) * fade);
          ctx.beginPath();
          ctx.ellipse(x, y, v * 110, v * 52, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    const loop = (now: number) => {
      const dtReal = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: on, warmth, compileMs, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const frozen = now < frozenUntil;
      if (!frozen) {
        simT += dtReal;
        acc += dtReal;
        let pushes = 0;
        while (acc >= 1 / 60 && pushes < 4) {
          acc -= 1 / 60;
          pushes += 1;
          const j = (hash01(Math.floor(simT * 60)) - 0.5) * 0.5;
          pushFrame(FRAME_BUDGET_MS + j, FRAME_BUDGET_MS + j - 2);
        }
        if (simT >= nextAuto) {
          nextAuto = simT + PSO_AUTO_S;
          spawn(now);
        }
      }
      const nowFrozen = now < frozenUntil;

      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- arena ---
      const tableW = xOn ? 300 : 0;
      const ax = 18;
      const ay = 126;
      const stripH = 56;
      const stripY = h - stripH - 22;
      const aw = w - 36 - tableW - (xOn ? 14 : 0);
      const ah = Math.max(80, stripY - 30 - ay);
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(ax, ay, aw, ah);
      ctx.strokeStyle = nowFrozen ? '#f45b7a' : '#282834';
      ctx.lineWidth = nowFrozen ? 2 : 1;
      ctx.strokeRect(ax, ay, aw, ah);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let gx = ax + 40; gx < ax + aw; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, ay);
        ctx.lineTo(gx, ay + ah);
        ctx.stroke();
      }
      for (let gy = ay + 40; gy < ay + ah; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(ax, gy);
        ctx.lineTo(ax + aw, gy);
        ctx.stroke();
      }
      // player traversing the arena
      const px = ax + aw * (0.5 + Math.cos(simT * 0.7) * 0.36);
      const py = ay + ah * (0.55 + Math.sin(simT * 1.4) * 0.22);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 6, py - 6, 12, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let k = 1; k <= 6; k++) {
        const tt = simT - k * 0.06;
        ctx.fillRect(ax + aw * (0.5 + Math.cos(tt * 0.7) * 0.36) - 3, ay + ah * (0.55 + Math.sin(tt * 1.4) * 0.22) - 3, 6, 6);
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(ax, ay, aw, ah);
      ctx.clip();
      for (let i = effects.length - 1; i >= 0; i--) {
        const fx = effects[i];
        const age = simT - fx.born;
        if (age > PSO_LIFE) {
          effects.splice(i, 1);
          continue;
        }
        drawFx(fx.type, ax + fx.nx * aw, ay + fx.ny * ah, age);
        ctx.fillStyle = PSO_FX[fx.type].color;
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(PSO_FX[fx.type].name, ax + fx.nx * aw, ay + fx.ny * ah + 34);
        ctx.textAlign = 'left';
      }
      ctx.restore();

      if (nowFrozen) {
        ctx.fillStyle = 'rgba(244,91,122,0.16)';
        ctx.fillRect(ax, ay, aw, ah);
        ctx.fillStyle = '#f45b7a';
        ctx.font = '700 12px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`DRIVER COMPILING ${PSO_FX[frozenFx].name} PSO — FRAME FROZEN`, ax + aw / 2, ay + ah / 2 - 8);
        ctx.font = '700 22px "Chakra Petch", sans-serif';
        ctx.fillText(`${frozenMs.toFixed(0)}ms HITCH`, ax + aw / 2, ay + ah / 2 + 22);
        const prog = 1 - (frozenUntil - now) / frozenMs;
        ctx.fillStyle = '#2a1118';
        ctx.fillRect(ax + aw / 2 - 90, ay + ah / 2 + 34, 180, 8);
        ctx.fillStyle = '#f45b7a';
        ctx.fillRect(ax + aw / 2 - 90, ay + ah / 2 + 34, 180 * Math.max(0, Math.min(1, prog)), 8);
        ctx.textAlign = 'left';
      }
      if (now - areaFlash < 1600) {
        ctx.fillStyle = `rgba(245,184,46,${(1 - (now - areaFlash) / 1600).toFixed(2)})`;
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillText('NEW AREA STREAMED IN · NEW SHADER PERMUTATIONS', ax + 10, ay + 18);
      }

      // --- X-Ray: PSO cache table ---
      if (xOn) {
        const tx = w - 18 - tableW;
        const rowH = 34;
        const th = 52 + rowH * 6 + 54;
        ctx.fillStyle = '#0f0f14';
        ctx.fillRect(tx, ay, tableW, Math.min(th, ah));
        ctx.strokeStyle = '#282834';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, ay, tableW, Math.min(th, ah));
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('PSO CACHE · PIPELINE STATE OBJECTS', tx + 10, ay + 16);
        ctx.fillText(on ? `PRECOMPILED ${Math.round((6 * warmth) / 100)}/6 AT LOAD` : 'NO PRECOMPILE · COLD CACHE', tx + 10, ay + 32);
        for (let i = 0; i < 6; i++) {
          const ry = ay + 42 + i * rowH;
          const warm = isWarm(i) || compiled.has(i);
          ctx.fillStyle = '#14141b';
          ctx.fillRect(tx + 8, ry, tableW - 16, rowH - 4);
          ctx.fillStyle = PSO_FX[i].color;
          ctx.fillRect(tx + 8, ry, 3, rowH - 4);
          ctx.fillStyle = '#e6e4ec';
          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.fillText(PSO_FX[i].name, tx + 18, ry + 14);
          ctx.fillStyle = '#6b6b76';
          ctx.font = '500 9px "JetBrains Mono", monospace';
          ctx.fillText(PSO_FX[i].file, tx + 18, ry + 25);
          ctx.textAlign = 'right';
          ctx.fillStyle = warm ? '#34d399' : '#f45b7a';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(warm ? 'WARM / HIT' : 'COLD / COMPILE STALL', tx + tableW - 14, ry + 19);
          ctx.textAlign = 'left';
        }
        const sy = ay + 42 + 6 * rowH + 8;
        if (sy + 30 < ay + ah) {
          ctx.fillStyle = '#34d399';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillText(`STALL TIME SAVED  ${saved.toFixed(0)}ms`, tx + 10, sy + 10);
          ctx.fillStyle = '#f45b7a';
          ctx.fillText(`STALL TIME PAID   ${paid.toFixed(0)}ms`, tx + 10, sy + 26);
        }
      }

      // --- buttons ---
      drawLabButton(ctx, spawnBtn, 'SPAWN NEXT EFFECT', now - flashSpawn < 150);
      drawLabButton(ctx, resetBtn, 'RESET CACHE', now - flashReset < 150);
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.fillText(`NEXT: ${PSO_FX[spawnCount % 6].name}`, resetBtn.x + resetBtn.w + 14, spawnBtn.y + 18);

      drawLabHeader(
        ctx,
        'SCENE · SHADER PRECOMPILATION (PSO CACHE)',
        on ? 'WARM PIPELINE CACHE' : 'COLD PSO CACHE',
        on
          ? `${warmth}% of VFX pipelines precompiled at load — first-use effects stay at a flat 16.6ms.`
          : `Every first-seen VFX shader stalls the GPU driver for ${compileMs}ms mid-frame.`
      );

      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME (ms) · DASHED = 60 FPS · CLIPPED AT 80ms', 18, stripY - 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = paid > 0 ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`HITS ${hits} · STALLS ${stalls} · PEAK ${peak.toFixed(1)}ms · SAVED ${saved.toFixed(0)}ms`, w - 18, stripY - 8);
      ctx.textAlign = 'left';
      drawFrameStrip(ctx, 18, stripY, w - 36, stripH, intervals, work, 80, HIST, xOn);

      frame += 1;
      if (frame % 6 === 0) {
        report(`HITS ${hits} · STALLS ${stalls} · PEAK ${peak.toFixed(1)}ms · SAVED ${saved.toFixed(0)}ms`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 20: BANDWIDTH-BOUND / FILL-RATE-BOUND (GPU stage bottlenecks)
   ============================================================================ */
// Demand model at a 60fps target on a mid-range GPU:
//   fragments = pixels × layers × measured coverage
//   fill  ms = fragments / ROP rate;   bw ms = fragments × bytes/frag / VRAM bandwidth
const FB_BASE_PIX = 1920 * 1080;
const FB_FILL_CAP = 1.05e9; // fragments / s
const FB_BW_CAP = 16e9; // bytes / s
const FB_ALU_S_PER_FRAG = 0.165e-9;
const FB_BYTES_OFF = 18; // dst read 4 + dst write 4 + uncompressed RGBA8 texture fetch ~10
const FB_BYTES_ON = 9.4; // dst RMW 8 + BC7 (4:1) texture with +1 mip bias ~1.4
const FB_ON_RES_FACTOR = 0.67; // dynamic resolution scaling for the transparent pass

const fbHeat = (f: number): [number, number, number] => {
  const stops: Array<[number, number, number]> = [
    [14, 14, 24], [30, 64, 175], [34, 180, 110], [245, 184, 46], [244, 63, 94], [255, 245, 245],
  ];
  const t = Math.max(0, Math.min(1, f)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(t));
  const k = t - i;
  return [
    stops[i][0] + (stops[i + 1][0] - stops[i][0]) * k,
    stops[i][1] + (stops[i + 1][1] - stops[i][1]) * k,
    stops[i][2] + (stops[i + 1][2] - stops[i][2]) * k,
  ];
};

const FillBandwidthLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, res: params.res ?? 150, layers: params.layers ?? 6, xray, onReadout });
  propsRef.current = { enabled, res: params.res ?? 150, layers: params.layers ?? 6, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const off = document.createElement('canvas');
    const offCtx = off.getContext('2d');
    if (!offCtx) return;
    let gw = 0;
    let gh = 0;
    let img: ImageData | null = null;

    const sm = { fill: 0, bw: 0, alu: 0, frame: 16.7 };
    const intervals: number[] = [];
    const work: number[] = [];
    const HIST = 120;
    let acc = 0;
    let time = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, res, layers, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      const scale = on ? res * FB_ON_RES_FACTOR : res;
      const nw = Math.max(32, Math.round((80 * scale) / 100));
      const nh = Math.max(18, Math.round((nw * 9) / 16));
      if (nw !== gw || nh !== gh || !img) {
        gw = nw;
        gh = nh;
        off.width = gw;
        off.height = gh;
        img = offCtx.createImageData(gw, gh);
      }
      const data = img.data;

      // layer ellipses (smoke sheets, bloom quads, hi-res decal sheets)
      const L = Math.max(1, Math.min(8, Math.round(layers)));
      const lay: Array<{ cx: number; cy: number; ax: number; ay: number; bloom: boolean; r: number; g: number; b: number; a: number }> = [];
      for (let l = 0; l < L; l++) {
        const bloom = l % 3 === 0;
        lay.push({
          cx: 0.5 + 0.16 * Math.sin(time * 0.35 + l * 1.9),
          cy: 0.5 + 0.12 * Math.cos(time * 0.3 + l * 2.4),
          ax: 0.34 + 0.03 * (l % 3),
          ay: 0.4 + 0.02 * (l % 2),
          bloom,
          r: bloom ? 255 : l % 3 === 1 ? 150 : 180,
          g: bloom ? 150 : l % 3 === 1 ? 170 : 175,
          b: bloom ? 70 : l % 3 === 1 ? 200 : 185,
          a: bloom ? 0.5 : 0.42,
        });
      }

      let covered = 0;
      let heatMax = 0;
      for (let j = 0; j < gh; j++) {
        const ny = (j + 0.5) / gh;
        for (let i = 0; i < gw; i++) {
          const nx = (i + 0.5) / gw;
          // dark skyline backdrop with a few lights
          let r = 14 + 26 * ny;
          let g = 16 + 22 * ny;
          let b = 30 + 34 * ny;
          const sky = Math.sin(nx * 40) * Math.sin(nx * 9.3 + 1) > 0.2 && ny > 0.62 + 0.1 * Math.sin(nx * 7);
          if (sky) {
            r *= 0.4;
            g *= 0.4;
            b *= 0.5;
          }
          let n = 0;
          for (let l = 0; l < L; l++) {
            const q = lay[l];
            const dx = (nx - q.cx) / q.ax;
            const dy = (ny - q.cy) / q.ay;
            const d2 = dx * dx + dy * dy;
            const inside = d2 < 1;
            if (!on || inside) n += 1; // tight cutout mesh only rasterizes inside the ellipse
            if (inside) {
              const tex = 0.72 + 0.28 * Math.sin(nx * 23 + l * 1.3 + time * 0.6) * Math.sin(ny * 19 - l * 0.9 + time * 0.4);
              const a = Math.pow(1 - d2, 1.3) * q.a * tex;
              if (q.bloom) {
                r += q.r * a;
                g += q.g * a;
                b += q.b * a;
              } else {
                r = r * (1 - a) + q.r * a;
                g = g * (1 - a) + q.g * a;
                b = b * (1 - a) + q.b * a;
              }
            }
          }
          covered += n;
          if (n > heatMax) heatMax = n;
          const o = (j * gw + i) * 4;
          if (xOn) {
            const [hr, hg, hb] = fbHeat(n / 6);
            data[o] = hr;
            data[o + 1] = hg;
            data[o + 2] = hb;
          } else {
            data[o] = r;
            data[o + 1] = g;
            data[o + 2] = b;
          }
          data[o + 3] = 255;
        }
      }
      offCtx.putImageData(img, 0, 0);
      const coverage = covered / (gw * gh * L);
      const avgOverdraw = covered / (gw * gh);

      // --- stage model ---
      const pixels = FB_BASE_PIX * Math.pow(scale / 100, 2);
      const frags = pixels * L * coverage;
      const bytes = frags * (on ? FB_BYTES_ON : FB_BYTES_OFF);
      const fillMs = (frags / FB_FILL_CAP) * 1000;
      const bwMs = (bytes / FB_BW_CAP) * 1000;
      const aluMs = frags * FB_ALU_S_PER_FRAG * 1000;
      const budget = FRAME_BUDGET_MS;
      const k = 1 - Math.exp(-8 * dt);
      sm.fill += ((fillMs / budget) * 100 - sm.fill) * k;
      sm.bw += ((bwMs / budget) * 100 - sm.bw) * k;
      sm.alu += ((aluMs / budget) * 100 - sm.alu) * k;
      const frameMs = Math.max(budget, fillMs, bwMs, aluMs);
      sm.frame += (frameMs - sm.frame) * k;
      const gpix = (frags * 60) / 1e9;
      const gbs = (bytes * 60) / 1e9;
      const bound = Math.max(sm.fill, sm.bw) > 100;

      acc += dt;
      let pushes = 0;
      while (acc >= 1 / 60 && pushes < 4) {
        acc -= 1 / 60;
        pushes += 1;
        const jit = (hash01(Math.floor(time * 60)) - 0.5) * (frameMs > budget + 0.5 ? 2.4 : 0.4);
        intervals.push(frameMs + jit);
        work.push(Math.max(fillMs, bwMs, aluMs));
        if (intervals.length > HIST) {
          intervals.shift();
          work.shift();
        }
      }

      // --- viewport ---
      const panelW = Math.max(230, Math.min(340, w * 0.34));
      const vx = 18;
      const vy = 96;
      const stripH = 44;
      const stripY = h - stripH - 24;
      const vw = Math.max(120, w - 36 - panelW - 16);
      const vh = Math.max(80, Math.min(stripY - 34 - vy, (vw * 9) / 16));
      ctx.imageSmoothingEnabled = !xOn;
      ctx.drawImage(off, vx, vy, vw, vh);
      ctx.strokeStyle = bound ? '#f45b7a' : '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(vx, vy, vw, vh);
      ctx.fillStyle = 'rgba(9,9,12,0.7)';
      ctx.fillRect(vx + 8, vy + 8, 230, 20);
      ctx.fillStyle = '#c9c7d0';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(`${Math.round(scale)}% RES · ${L} LAYERS · ${(avgOverdraw).toFixed(1)}× OVERDRAW`, vx + 14, vy + 22);
      if (xOn) {
        const lgY = vy + vh + 8;
        if (lgY + 10 < stripY - 30) {
          for (let i = 0; i < 40; i++) {
            const [hr, hg, hb] = fbHeat(i / 39);
            ctx.fillStyle = `rgb(${hr | 0},${hg | 0},${hb | 0})`;
            ctx.fillRect(vx + i * 4, lgY, 4, 8);
          }
          ctx.fillStyle = '#9896a0';
          ctx.font = '700 8px "Silkscreen", monospace';
          ctx.fillText('0×', vx + 170, lgY + 8);
          ctx.fillText('6×+ OVERDRAW / BYTES PER PIXEL', vx + 190, lgY + 8);
        }
      }

      // --- gauges ---
      const gx = vx + vw + 16;
      const gwid = panelW;
      const gauges: Array<{ label: string; v: number; ms: number }> = [
        { label: 'SHADER ALU', v: sm.alu, ms: aluMs },
        { label: 'ROPs / FILL-RATE', v: sm.fill, ms: fillMs },
        { label: 'VRAM BANDWIDTH', v: sm.bw, ms: bwMs },
      ];
      gauges.forEach((g, i) => {
        const gy = vy + i * 58;
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText(g.label, gx, gy + 10);
        ctx.textAlign = 'right';
        const over = g.v > 100;
        ctx.fillStyle = over ? '#f45b7a' : g.v > 80 ? '#f5b82e' : '#34d399';
        ctx.font = '700 14px "JetBrains Mono", monospace';
        ctx.fillText(`${g.v.toFixed(0)}%`, gx + gwid, gy + 12);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#14141b';
        ctx.fillRect(gx, gy + 20, gwid, 16);
        ctx.fillStyle = over ? '#f45b7a' : g.v > 80 ? '#f5b82e' : '#2f9e76';
        ctx.fillRect(gx, gy + 20, gwid * Math.min(1, g.v / 200), 16);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(gx + gwid / 2, gy + 17);
        ctx.lineTo(gx + gwid / 2, gy + 39);
        ctx.stroke();
        ctx.fillStyle = '#6b6b76';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillText(`${g.ms.toFixed(1)}ms of 16.7ms budget`, gx, gy + 50);
      });
      const by = vy + 3 * 58 + 6;
      ctx.fillStyle = bound ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillText(`BOTTLENECK: ${bound ? 'VRAM BW / FILL' : 'BALANCED'}`, gx, by + 8);
      if (xOn) {
        ctx.fillStyle = '#0f0f14';
        ctx.fillRect(gx, by + 18, gwid, 76);
        ctx.strokeStyle = '#282834';
        ctx.lineWidth = 1;
        ctx.strokeRect(gx, by + 18, gwid, 76);
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillStyle = gpix > FB_FILL_CAP / 1e9 ? '#f45b7a' : '#34d399';
        ctx.fillText(`FILL  ${gpix.toFixed(2)} GPix/s  (cap ${(FB_FILL_CAP / 1e9).toFixed(2)})`, gx + 8, by + 36);
        ctx.fillStyle = gbs > FB_BW_CAP / 1e9 ? '#f45b7a' : '#34d399';
        ctx.fillText(`VRAM  ${gbs.toFixed(1)} GB/s  (cap ${(FB_BW_CAP / 1e9).toFixed(1)})`, gx + 8, by + 52);
        ctx.fillStyle = '#9896a0';
        ctx.fillText(`FRAGS ${(frags / 1e6).toFixed(1)}M · ${(on ? FB_BYTES_ON : FB_BYTES_OFF).toFixed(1)} B/frag`, gx + 8, by + 68);
        ctx.fillText(`COVERAGE ${(coverage * 100).toFixed(0)}% · PEAK ${heatMax}×`, gx + 8, by + 84);
      }

      drawLabHeader(
        ctx,
        'SCENE · FILL-RATE & BANDWIDTH BOUND',
        on ? 'CUTOUTS + COMPRESSED TEXTURES + RES SCALE' : 'FULL-SCREEN ALPHA QUADS · UNCOMPRESSED',
        on
          ? 'Tight cutout meshes, BC7 + mip bias and scaled resolution pull ROPs and VRAM back under budget.'
          : 'ALU is nearly idle — the ROPs and VRAM bus are drowning in overlapping translucent pixels.'
      );

      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME (ms) · DASHED = 60 FPS', 18, stripY - 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = bound ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`${bound ? 'VRAM BW / FILL' : 'BALANCED'} · BW ${gbs.toFixed(1)}GB/s · FILL ${sm.fill.toFixed(0)}% · ${sm.frame.toFixed(1)}ms`, w - 18, stripY - 8);
      ctx.textAlign = 'left';
      drawFrameStrip(ctx, 18, stripY, w - 36, stripH, intervals, work, 40, HIST, xOn);

      frame += 1;
      if (frame % 6 === 0) {
        report(`${bound ? 'VRAM BW / FILL' : 'BALANCED'} · BW ${gbs.toFixed(1)}GB/s · FILL ${sm.fill.toFixed(0)}% · ${sm.frame.toFixed(1)}ms`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 21: A/B CAPTURES (deterministic split-screen + pixel diff)
   ============================================================================ */
const AB_W = 320;
const AB_H = 180;
const AB_FRAME_A = 14.2;
const AB_MS_PER_DRIFT = 4.4 / 0.45; // +4.4ms at the default 45% drift
const AB_SPHERES: Array<[number, number, number, number, number, number, number]> = [
  // x, y, z, r, cr, cg, cb
  [-1.7, 1.0, 0.0, 1.0, 0.9, 0.35, 0.3],
  [0.3, 0.7, 1.2, 0.7, 0.3, 0.7, 0.9],
  [1.8, 0.55, -0.4, 0.55, 0.95, 0.8, 0.3],
];

// Deterministic software render: identical camera, scene and seed for both builds.
// Build B differs only by the "drift": exposure, light elevation and shadow bias.
const abRender = (drift: number, out: Uint8ClampedArray) => {
  const exposure = 1 + 0.22 * drift;
  const bias = 0.003 + 0.35 * drift;
  let lx = -0.55;
  let ly = 0.75 + 0.35 * drift;
  let lz = -0.35;
  const ll = Math.hypot(lx, ly, lz);
  lx /= ll;
  ly /= ll;
  lz /= ll;
  const specK = 1 + 0.5 * drift;
  const fl = Math.hypot(0.12, 1);
  const fy = -0.12 / fl;
  const fz = 1 / fl;
  const uy = fz;
  const uz = -fy;
  const tanH = 0.4877;
  const aspect = AB_W / AB_H;
  const oy = 1.6;
  const oz = -6.5;

  const shadowed = (px: number, py: number, pz: number) => {
    for (let s = 0; s < 3; s++) {
      const sp = AB_SPHERES[s];
      const ex = px - sp[0];
      const ey = py - sp[1];
      const ez = pz - sp[2];
      const bq = ex * lx + ey * ly + ez * lz;
      const cq = ex * ex + ey * ey + ez * ez - sp[3] * sp[3];
      const disc = bq * bq - cq;
      if (disc > 0 && -bq + Math.sqrt(disc) > 0.001) return true;
    }
    return false;
  };

  for (let j = 0; j < AB_H; j++) {
    for (let i = 0; i < AB_W; i++) {
      const u = (2 * (i + 0.5) / AB_W - 1) * aspect * tanH;
      const v = (1 - 2 * (j + 0.5) / AB_H) * tanH;
      let dx = u;
      let dy = uy * v + fy;
      let dz = uz * v + fz;
      const dl = Math.hypot(dx, dy, dz);
      dx /= dl;
      dy /= dl;
      dz /= dl;

      let tBest = 1e9;
      let hit = -1; // 0..2 spheres, 3 floor
      for (let s = 0; s < 3; s++) {
        const sp = AB_SPHERES[s];
        const ex = -sp[0];
        const ey = oy - sp[1];
        const ez = oz - sp[2];
        const bq = ex * dx + ey * dy + ez * dz;
        const cq = ex * ex + ey * ey + ez * ez - sp[3] * sp[3];
        const disc = bq * bq - cq;
        if (disc > 0) {
          const t = -bq - Math.sqrt(disc);
          if (t > 0.001 && t < tBest) {
            tBest = t;
            hit = s;
          }
        }
      }
      if (dy < -0.0001) {
        const t = -oy / dy;
        if (t > 0 && t < tBest) {
          tBest = t;
          hit = 3;
        }
      }

      let r: number;
      let g: number;
      let b: number;
      const skyT = Math.max(0, Math.min(1, dy * 2.2 + 0.25));
      const skyR = 0.7 - 0.45 * skyT;
      const skyG = 0.8 - 0.45 * skyT;
      const skyB = 0.95 - 0.35 * skyT;
      if (hit < 0) {
        r = skyR;
        g = skyG;
        b = skyB;
      } else {
        const px = dx * tBest;
        const py = oy + dy * tBest;
        const pz = oz + dz * tBest;
        let nx = 0;
        let ny = 1;
        let nz = 0;
        let ar: number;
        let ag: number;
        let ab: number;
        if (hit === 3) {
          const chk = (Math.floor(px * 0.8) + Math.floor(pz * 0.8)) & 1;
          ar = chk ? 0.55 : 0.34;
          ag = chk ? 0.55 : 0.36;
          ab = chk ? 0.6 : 0.42;
        } else {
          const sp = AB_SPHERES[hit];
          nx = (px - sp[0]) / sp[3];
          ny = (py - sp[1]) / sp[3];
          nz = (pz - sp[2]) / sp[3];
          ar = sp[4];
          ag = sp[5];
          ab = sp[6];
        }
        const nl = nx * lx + ny * ly + nz * lz;
        const diff = Math.max(0, nl);
        const sh = diff > 0 && !shadowed(px + nx * bias, py + ny * bias, pz + nz * bias) ? 1 : 0;
        const hx = lx - dx;
        const hy = ly - dy;
        const hz = lz - dz;
        const hl = Math.hypot(hx, hy, hz) || 1;
        const nh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hl);
        const spec = hit === 3 ? 0.05 * specK : 0.45 * specK * Math.pow(nh, 40);
        const amb = 0.16 + 0.1 * ny;
        r = ar * (amb + 0.95 * diff * sh) + spec * sh;
        g = ag * (amb + 0.95 * diff * sh) + spec * sh;
        b = ab * (amb + 0.95 * diff * sh) + spec * sh;
        const fog = 1 - Math.exp(-tBest * 0.045);
        r = r * (1 - fog) + skyR * fog;
        g = g * (1 - fog) + skyG * fog;
        b = b * (1 - fog) + skyB * fog;
      }
      const o = (j * AB_W + i) * 4;
      out[o] = Math.min(255, Math.pow(Math.max(0, r * exposure), 1 / 2.2) * 255);
      out[o + 1] = Math.min(255, Math.pow(Math.max(0, g * exposure), 1 / 2.2) * 255);
      out[o + 2] = Math.min(255, Math.pow(Math.max(0, b * exposure), 1 / 2.2) * 255);
      out[o + 3] = 255;
    }
  }
};

const ABCapturesLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, drift: params.drift ?? 45, split: params.split ?? 50, xray, onReadout });
  propsRef.current = { enabled, drift: params.drift ?? 45, split: params.split ?? 50, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mk = () => {
      const c = document.createElement('canvas');
      c.width = AB_W;
      c.height = AB_H;
      const cx = c.getContext('2d');
      return { c, cx };
    };
    const A = mk();
    const B = mk();
    const H = mk();
    if (!A.cx || !B.cx || !H.cx) return;
    const imgA = A.cx.createImageData(AB_W, AB_H);
    const imgB = B.cx.createImageData(AB_W, AB_H);
    const imgH = H.cx.createImageData(AB_W, AB_H);
    abRender(0, imgA.data);
    A.cx.putImageData(imgA, 0, 0);

    let renderedDrift = -1;
    let mse = 0;
    let pixPct = 0;
    let psnr = Infinity;
    let splitLocal = (propsRef.current.split ?? 50) / 100;
    let lastParamSplit = propsRef.current.split;
    let dragging = false;
    let vp = { x: 0, y: 0, w: 1, h: 1 };
    let time = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const rebuild = (drift: number) => {
      abRender(drift, imgB.data);
      B.cx!.putImageData(imgB, 0, 0);
      let sq = 0;
      let cnt = 0;
      const a = imgA.data;
      const b = imgB.data;
      const hd = imgH.data;
      for (let p = 0; p < AB_W * AB_H; p++) {
        const o = p * 4;
        const dr = Math.abs(a[o] - b[o]);
        const dg = Math.abs(a[o + 1] - b[o + 1]);
        const db = Math.abs(a[o + 2] - b[o + 2]);
        sq += dr * dr + dg * dg + db * db;
        if (Math.max(dr, dg, db) > 2) cnt += 1;
        const v = Math.min(1, ((dr + dg + db) / 3) * 8 / 255);
        hd[o] = Math.min(255, v * 400);
        hd[o + 1] = Math.max(0, (v - 0.75) * 4 * 255);
        hd[o + 2] = Math.min(255, v * 340);
        hd[o + 3] = 255;
      }
      mse = sq / (AB_W * AB_H * 3);
      pixPct = (cnt / (AB_W * AB_H)) * 100;
      psnr = mse < 1e-9 ? Infinity : 10 * Math.log10((255 * 255) / mse);
      H.cx!.putImageData(imgH, 0, 0);
    };

    const setSplitFromEvent = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      splitLocal = Math.max(0.1, Math.min(0.9, (mx - vp.x) / vp.w));
    };
    const inVp = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      return mx >= vp.x - 10 && mx <= vp.x + vp.w + 10 && my >= vp.y && my <= vp.y + vp.h;
    };
    const onDown = (e: PointerEvent) => {
      if (!propsRef.current.enabled || propsRef.current.xray || !inVp(e)) return;
      dragging = true;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* pointer capture unavailable */
      }
      setSplitFromEvent(e);
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) setSplitFromEvent(e);
      else canvas.style.cursor = propsRef.current.enabled && !propsRef.current.xray && inVp(e) ? 'col-resize' : 'default';
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        /* not captured */
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, drift, split, xray: xOn, onReadout: report } = propsRef.current;
      const d = drift / 100;
      if (Math.abs(d - renderedDrift) > 1e-6) {
        renderedDrift = d;
        rebuild(d);
      }
      if (split !== lastParamSplit) {
        lastParamSplit = split;
        splitLocal = split / 100;
      }

      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      const frameB = AB_FRAME_A + d * AB_MS_PER_DRIFT;
      const dFrame = frameB - AB_FRAME_A;
      const regress = pixPct > 1 || dFrame > 1;

      const vy = 96;
      const bottom = 112;
      const maxH = Math.max(80, h - vy - bottom - 12);
      const vw = Math.min(w - 36, (maxH * 16) / 9);
      const vh = (vw * 9) / 16;
      const vx = (w - vw) / 2;
      vp = { x: vx, y: vy, w: vw, h: vh };

      ctx.imageSmoothingEnabled = true;
      ctx.save();
      ctx.beginPath();
      ctx.rect(vx, vy, vw, vh);
      ctx.clip();
      if (xOn) {
        ctx.drawImage(H.c, vx, vy, vw, vh);
        ctx.fillStyle = 'rgba(9,9,12,0.75)';
        ctx.fillRect(vx + 8, vy + 8, 250, 20);
        ctx.fillStyle = '#f0abfc';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText('ABSOLUTE DIFF HEATMAP  |A − B| × 8', vx + 14, vy + 22);
      } else if (on) {
        const sx = vx + vw * splitLocal;
        ctx.drawImage(A.c, vx, vy, vw, vh);
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx, vy, vx + vw - sx, vh);
        ctx.clip();
        ctx.drawImage(B.c, vx, vy, vw, vh);
        ctx.restore();
        // labels
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillStyle = 'rgba(9,9,12,0.7)';
        ctx.fillRect(vx + 8, vy + 8, 168, 20);
        ctx.fillRect(vx + vw - 176, vy + 8, 168, 20);
        ctx.fillStyle = '#93c5fd';
        ctx.fillText('BUILD A · BASELINE', vx + 14, vy + 22);
        ctx.fillStyle = regress ? '#fda4af' : '#86efac';
        ctx.fillText('BUILD B · CANDIDATE', vx + vw - 170, vy + 22);
      } else {
        // manual eyeballing: flip between two UNALIGNED captures
        const showB = Math.floor(time / 1.2) % 2 === 1;
        const sd = Math.floor(time / 1.2);
        const jx = (hash01(sd * 7 + 1) - 0.5) * 22;
        const jy = (hash01(sd * 7 + 2) - 0.5) * 14;
        const zs = 1 + (hash01(sd * 7 + 3) - 0.5) * 0.06;
        ctx.save();
        ctx.translate(vx + vw / 2 + (showB ? jx : 0), vy + vh / 2 + (showB ? jy : 0));
        ctx.scale(showB ? zs : 1, showB ? zs : 1);
        ctx.drawImage(showB ? B.c : A.c, -vw / 2, -vh / 2, vw, vh);
        ctx.restore();
        ctx.fillStyle = 'rgba(9,9,12,0.7)';
        ctx.fillRect(vx + 8, vy + 8, 190, 20);
        ctx.fillStyle = '#f5b82e';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillText(`CAPTURE ${showB ? '②' : '①'} · NOT ALIGNED`, vx + 14, vy + 22);
      }
      ctx.restore();

      ctx.strokeStyle = on && !xOn && regress ? '#f45b7a' : '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(vx, vy, vw, vh);

      // wipe handle
      if (on && !xOn) {
        const sx = vx + vw * splitLocal;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, vy);
        ctx.lineTo(sx, vy + vh);
        ctx.stroke();
        const gy = vy + vh / 2;
        ctx.fillStyle = dragging ? '#3b82f6' : '#ffffff';
        ctx.fillRect(sx - 12, gy - 18, 24, 36);
        ctx.fillStyle = '#09090c';
        ctx.beginPath();
        ctx.moveTo(sx - 8, gy);
        ctx.lineTo(sx - 3, gy - 5);
        ctx.lineTo(sx - 3, gy + 5);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(sx + 8, gy);
        ctx.lineTo(sx + 3, gy - 5);
        ctx.lineTo(sx + 3, gy + 5);
        ctx.closePath();
        ctx.fill();
      }

      // --- metrics + frame-time bars ---
      const my = vy + vh + 16;
      const psnrTxt = Number.isFinite(psnr) ? `${psnr.toFixed(1)} dB` : '∞ dB';
      if (on) {
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillStyle = regress ? '#f45b7a' : '#34d399';
        ctx.fillText(`PIXEL DIFF ${pixPct.toFixed(1)}%   MSE ${mse.toFixed(1)}   PSNR ${psnrTxt}`, vx, my + 6);
        const barX = vx + 70;
        const barW = vw - 70 - 200;
        const rows: Array<{ label: string; ms: number; col: string }> = [
          { label: 'BUILD A', ms: AB_FRAME_A, col: '#3b82f6' },
          { label: 'BUILD B', ms: frameB, col: dFrame > 1 ? '#f45b7a' : '#34d399' },
        ];
        rows.forEach((r, i) => {
          const ry = my + 18 + i * 26;
          ctx.fillStyle = '#9896a0';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(r.label, vx, ry + 12);
          ctx.fillStyle = '#14141b';
          ctx.fillRect(barX, ry, Math.max(40, barW), 16);
          ctx.fillStyle = r.col;
          ctx.fillRect(barX, ry, Math.max(40, barW) * Math.min(1, r.ms / 30), 16);
          ctx.fillStyle = '#e6e4ec';
          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.fillText(`${r.ms.toFixed(1)}ms`, barX + Math.max(40, barW) + 10, ry + 13);
        });
        ctx.strokeStyle = '#34d399';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(barX + Math.max(40, barW) * (FRAME_BUDGET_MS / 30), my + 14);
        ctx.lineTo(barX + Math.max(40, barW) * (FRAME_BUDGET_MS / 30), my + 18 + 26 + 18);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = regress ? '#f45b7a' : '#34d399';
        ctx.font = '700 11px "Silkscreen", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(
          `${dFrame >= 0 ? '+' : ''}${dFrame.toFixed(1)}ms ${regress ? 'REGRESSION' : 'PASS'}`,
          vx + vw,
          my + 18 + 26 + 13
        );
        ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = '#f5b82e';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillText('NO DIFF METRICS · NO ALIGNED CAMERA · NO FRAME-TIME PAIRING', vx, my + 6);
        ctx.fillStyle = '#9896a0';
        ctx.font = '500 12px "Space Grotesk", sans-serif';
        ctx.fillText('Can you tell what changed between capture ① and ②? The camera nudges every time — a shadow or exposure drift hides in the noise.', vx, my + 30);
      }

      drawLabHeader(
        ctx,
        'SCENE · A/B CAPTURES',
        on ? 'LOCKED DETERMINISTIC SPLIT-SCREEN' : 'MANUAL EYEBALL COMPARISON',
        on
          ? 'Same camera, same seed: drag the wipe handle, watch PSNR and frame time, or X-Ray the |A − B| × 8 heatmap.'
          : 'Flipping between unaligned screenshots — subtle lighting, shadow and perf regressions go unnoticed.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          on
            ? `DIFF ${pixPct.toFixed(1)}% · PSNR ${psnrTxt} · Δ${dFrame >= 0 ? '+' : ''}${dFrame.toFixed(1)}ms · ${regress ? 'REGRESSION' : 'PASS'}`
            : 'EYEBALL · NO METRICS · QA STATUS UNKNOWN'
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.style.cursor = 'default';
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   SHARED HELPERS (labs 22-25)
   ============================================================================ */
const clampN = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

const statRow = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  wid: number,
  label: string,
  value: string,
  color: string,
  frac?: number
) => {
  ctx.fillStyle = '#9896a0';
  ctx.font = '700 9px "Silkscreen", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = color;
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText(value, x + wid, y + 12);
  ctx.textAlign = 'left';
  if (frac !== undefined) {
    ctx.fillStyle = '#14141b';
    ctx.fillRect(x, y + 20, wid, 6);
    ctx.fillStyle = color;
    ctx.fillRect(x, y + 20, wid * clampN(frac, 0, 1), 6);
  }
};

/* ============================================================================
   LAB 22: HIERARCHICAL Z-BUFFER (Hi-Z / HZB occlusion culling)
   ============================================================================ */
// Foreground walls are rasterized into a 64x36 depth buffer (mip 0). A real
// max-depth pyramid (each texel = MAX of its 2x2 children) is built every frame
// and every background prop's projected bounding box is tested against the one
// mip level where it spans <= 2x2 texels — at most 4 fetches per prop.
const HZ_DIMS: Array<[number, number]> = [
  [64, 36],
  [32, 18],
  [16, 9],
  [8, 5],
  [4, 3],
];
const HZ_COUNT = 120;
const HZ_BASE_MS = 2.5;
const HZ_BUILD_MS = 0.18;
const HZ_TEST_MS = 0.0009;
const HZ_WALLS = 6;
const HZ_WALL_H = [0.95, 0.85, 1.0, 0.9, 0.8, 0.95];
const HZ_WALL_Z = [0.18, 0.22, 0.2, 0.25, 0.19, 0.23];
const HZ_WALL_JIT = [0.96, 0.9, 1.0, 0.92, 0.98, 0.94];

interface HzProp {
  bx: number;
  by: number;
  hw: number;
  hh: number;
  z: number;
  cost: number;
}

const HZ_PROPS: HzProp[] = Array.from({ length: HZ_COUNT }, (_, i) => {
  const z = 0.42 + 0.53 * hash01(i * 3.7 + 1);
  const hw = 0.012 + 0.03 * (1 - z) * (0.6 + 0.8 * hash01(i * 5.1 + 3));
  return {
    bx: 0.04 + 0.92 * hash01(i * 7.3 + 5),
    by: 0.3 + 0.6 * hash01(i * 11.1 + 9),
    hw,
    hh: hw * 1.78 * (0.8 + 0.6 * hash01(i * 2.9 + 8)),
    z,
    cost: 0.09 + 3.0 * hw,
  };
});
const HZ_DRAW_ORDER = HZ_PROPS.map((_, i) => i).sort((a, b) => HZ_PROPS[b].z - HZ_PROPS[a].z);

const HierarchicalZLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, coverage: params.coverage ?? 60, mip: params.mip ?? 2, xray, onReadout });
  propsRef.current = { enabled, coverage: params.coverage ?? 60, mip: params.mip ?? 2, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mips = HZ_DIMS.map(([mw, mh]) => new Float32Array(mw * mh));
    const occ = new Uint8Array(HZ_COUNT);
    const lvl = new Uint8Array(HZ_COUNT);
    const px = new Float32Array(HZ_COUNT);
    const sm = { frame: 16.7 };
    const intervals: number[] = [];
    const work: number[] = [];
    const HIST = 120;
    let acc = 0;
    let time = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, coverage, mip, xray: xOn, onReadout: report } = propsRef.current;
      const mipSel = clampN(Math.round(mip), 0, 4);
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- walls sized so their union covers `coverage`% of the screen ---
      const slot = 1 / HZ_WALLS;
      const target = clampN(coverage, 5, 90) / 100;
      let sLo = 0;
      let sHi = 1.3;
      for (let it = 0; it < 18; it++) {
        const s = (sLo + sHi) / 2;
        let area = 0;
        for (let k = 0; k < HZ_WALLS; k++) area += Math.min(0.985 * slot, s * slot * HZ_WALL_JIT[k]) * HZ_WALL_H[k];
        if (area < target) sLo = s;
        else sHi = s;
      }
      const walls: Array<{ x0: number; x1: number; y0: number; z: number }> = [];
      for (let k = 0; k < HZ_WALLS; k++) {
        const ww = Math.min(0.985 * slot, sHi * slot * HZ_WALL_JIT[k]);
        const cx = (k + 0.5) * slot + 0.006 * Math.sin(time * 0.4 + k * 1.7);
        walls.push({ x0: cx - ww / 2, x1: cx + ww / 2, y0: 1 - HZ_WALL_H[k], z: HZ_WALL_Z[k] });
      }

      // --- mip 0: rasterize occluder depth ---
      const m0 = mips[0];
      let covered = 0;
      for (let ty = 0; ty < HZ_DIMS[0][1]; ty++) {
        const cy = (ty + 0.5) / HZ_DIMS[0][1];
        for (let tx = 0; tx < HZ_DIMS[0][0]; tx++) {
          const cx = (tx + 0.5) / HZ_DIMS[0][0];
          let d = 1;
          for (let k = 0; k < HZ_WALLS; k++) {
            const wl = walls[k];
            if (cx >= wl.x0 && cx <= wl.x1 && cy >= wl.y0 && wl.z < d) d = wl.z;
          }
          if (d < 1) covered += 1;
          m0[ty * HZ_DIMS[0][0] + tx] = d;
        }
      }
      // --- mips 1..4: texel = MAX depth of its 2x2 children (conservative) ---
      for (let L = 1; L < HZ_DIMS.length; L++) {
        const [pw, ph] = HZ_DIMS[L - 1];
        const [cw, ch] = HZ_DIMS[L];
        const src = mips[L - 1];
        const dst = mips[L];
        for (let y = 0; y < ch; y++) {
          const y0 = y * 2;
          const y1 = Math.min(ph - 1, y0 + 1);
          for (let x = 0; x < cw; x++) {
            const x0 = x * 2;
            const x1 = Math.min(pw - 1, x0 + 1);
            dst[y * cw + x] = Math.max(
              src[y0 * pw + x0],
              src[y0 * pw + x1],
              src[y1 * pw + x0],
              src[y1 * pw + x1]
            );
          }
        }
      }
      const realCoverage = covered / (HZ_DIMS[0][0] * HZ_DIMS[0][1]);

      // --- Hi-Z test per prop (O(1): pick mip so the box spans <= 2x2 texels) ---
      let occCount = 0;
      let shadeMs = 0;
      for (let i = 0; i < HZ_COUNT; i++) {
        const p = HZ_PROPS[i];
        const bx = p.bx + 0.012 * Math.sin(time * 0.6 + i * 0.37);
        px[i] = bx;
        const t0x = clampN(Math.floor((bx - p.hw) * HZ_DIMS[0][0]), 0, HZ_DIMS[0][0] - 1);
        const t1x = clampN(Math.floor((bx + p.hw) * HZ_DIMS[0][0]), 0, HZ_DIMS[0][0] - 1);
        const t0y = clampN(Math.floor((p.by - p.hh) * HZ_DIMS[0][1]), 0, HZ_DIMS[0][1] - 1);
        const t1y = clampN(Math.floor((p.by + p.hh) * HZ_DIMS[0][1]), 0, HZ_DIMS[0][1] - 1);
        const extent = Math.max(t1x - t0x + 1, t1y - t0y + 1);
        const L = clampN(Math.ceil(Math.log2(extent)), 0, 4);
        const [mw, mh] = HZ_DIMS[L];
        const ax = Math.min(mw - 1, t0x >> L);
        const bxm = Math.min(mw - 1, t1x >> L);
        const ay = Math.min(mh - 1, t0y >> L);
        const by = Math.min(mh - 1, t1y >> L);
        let maxD = 0;
        for (let yy = ay; yy <= by; yy++) for (let xx = ax; xx <= bxm; xx++) maxD = Math.max(maxD, mips[L][yy * mw + xx]);
        const hidden = p.z - 0.02 > maxD;
        occ[i] = hidden ? 1 : 0;
        lvl[i] = L;
        if (hidden) occCount += 1;
        if (!(on && hidden)) shadeMs += p.cost;
      }
      const shaded = on ? HZ_COUNT - occCount : HZ_COUNT;
      const wastedMs = on ? 0 : HZ_PROPS.reduce((a, p, i) => a + (occ[i] ? p.cost : 0), 0);
      const frameMs = HZ_BASE_MS + shadeMs + (on ? HZ_BUILD_MS + HZ_TEST_MS * HZ_COUNT : 0);
      const k = 1 - Math.exp(-8 * dt);
      sm.frame += (frameMs - sm.frame) * k;
      const culledPct = on ? (occCount / HZ_COUNT) * 100 : 0;

      acc += dt;
      let pushes = 0;
      while (acc >= 1 / 60 && pushes < 4) {
        acc -= 1 / 60;
        pushes += 1;
        const jit = (hash01(Math.floor(time * 60) + 5) - 0.5) * (frameMs > FRAME_BUDGET_MS + 0.5 ? 2.0 : 0.4);
        intervals.push(frameMs + jit);
        work.push(shadeMs);
        if (intervals.length > HIST) {
          intervals.shift();
          work.shift();
        }
      }

      // --- layout ---
      const panelW = clampN(w * 0.32, 210, 320);
      const vx = 18;
      const vy = 96;
      const stripH = 44;
      const stripY = h - stripH - 24;
      const mipH = xOn ? 74 : 0;
      const availH = stripY - 34 - vy - (xOn ? mipH + 12 : 0);
      let vw = Math.max(160, w - 36 - panelW - 16);
      let vh = (vw * 9) / 16;
      if (vh > availH) {
        vh = Math.max(90, availH);
        vw = (vh * 16) / 9;
      }
      const sx = (nx: number) => vx + nx * vw;
      const sy = (ny: number) => vy + ny * vh;

      // --- viewport: sky + ground ---
      const sky = ctx.createLinearGradient(0, vy, 0, vy + vh);
      sky.addColorStop(0, '#0c1220');
      sky.addColorStop(0.55, '#161a2a');
      sky.addColorStop(0.56, '#10131d');
      sky.addColorStop(1, '#0b0d14');
      ctx.fillStyle = sky;
      ctx.fillRect(vx, vy, vw, vh);

      ctx.save();
      ctx.beginPath();
      ctx.rect(vx, vy, vw, vh);
      ctx.clip();

      // props (far -> near); HZB-culled props are never submitted
      for (let n = 0; n < HZ_COUNT; n++) {
        const i = HZ_DRAW_ORDER[n];
        const p = HZ_PROPS[i];
        const culled = on && occ[i] === 1;
        if (culled) continue;
        const x = sx(px[i] - p.hw);
        const y = sy(p.by - p.hh);
        const pwid = p.hw * 2 * vw;
        const phei = p.hh * 2 * vh;
        const fade = 0.55 + 0.45 * (1 - p.z);
        ctx.fillStyle = `rgba(59,130,246,${fade.toFixed(2)})`;
        ctx.fillRect(x, y, pwid, phei);
        ctx.fillStyle = `rgba(147,197,253,${(fade * 0.8).toFixed(2)})`;
        ctx.fillRect(x, y, pwid, Math.max(1, phei * 0.18));
      }

      // foreground occluder walls
      for (let k = 0; k < HZ_WALLS; k++) {
        const wl = walls[k];
        const wx = sx(wl.x0);
        const wy = sy(wl.y0);
        const ww = (wl.x1 - wl.x0) * vw;
        const wh = vy + vh - wy;
        ctx.fillStyle = '#1b2433';
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = '#243049';
        ctx.fillRect(wx, wy, ww, 3);
        ctx.fillStyle = 'rgba(148,163,184,0.16)';
        for (let ry = wy + 12; ry < wy + wh - 6; ry += 18) {
          for (let rx = wx + 7; rx < wx + ww - 9; rx += 16) ctx.fillRect(rx, ry, 8, 9);
        }
        ctx.strokeStyle = '#33415a';
        ctx.lineWidth = 1;
        ctx.strokeRect(wx + 0.5, wy + 0.5, ww - 1, wh - 1);
      }

      if (xOn) {
        // selected Hi-Z mip overlay: tinted texels hold occluder max-depth
        const [mw, mh] = HZ_DIMS[mipSel];
        const md = mips[mipSel];
        for (let y = 0; y < mh; y++) {
          for (let x = 0; x < mw; x++) {
            const d = md[y * mw + x];
            if (d < 0.999) {
              ctx.fillStyle = `rgba(34,211,238,${(0.14 + 0.2 * (1 - d)).toFixed(2)})`;
              ctx.fillRect(sx(x / mw), sy(y / mh), vw / mw, vh / mh);
            } else if (d >= 0.999) {
              ctx.fillStyle = 'rgba(245,184,46,0.05)';
              ctx.fillRect(sx(x / mw), sy(y / mh), vw / mw, vh / mh);
            }
          }
        }
        ctx.strokeStyle = 'rgba(34,211,238,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 1; x < mw; x++) {
          ctx.moveTo(sx(x / mw), vy);
          ctx.lineTo(sx(x / mw), vy + vh);
        }
        for (let y = 1; y < mh; y++) {
          ctx.moveTo(vx, sy(y / mh));
          ctx.lineTo(vx + vw, sy(y / mh));
        }
        ctx.stroke();

        // prop verdicts drawn on top of the walls
        for (let i = 0; i < HZ_COUNT; i++) {
          const p = HZ_PROPS[i];
          const x = sx(px[i] - p.hw);
          const y = sy(p.by - p.hh);
          const pwid = p.hw * 2 * vw;
          const phei = p.hh * 2 * vh;
          if (occ[i]) {
            ctx.strokeStyle = on ? 'rgba(244,91,122,0.7)' : 'rgba(245,184,46,0.85)';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.strokeRect(x, y, pwid, phei);
            ctx.setLineDash([]);
          } else {
            ctx.strokeStyle = '#60a5fa';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x, y, pwid, phei);
          }
        }
      }
      ctx.restore();

      ctx.strokeStyle = '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(vx, vy, vw, vh);
      ctx.fillStyle = 'rgba(9,9,12,0.75)';
      ctx.fillRect(vx + 8, vy + 8, 262, 20);
      ctx.fillStyle = '#c9c7d0';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(
        `${Math.round(realCoverage * 100)}% OCCLUDED · ${HZ_COUNT} PROPS · ${xOn ? `OVERLAY MIP ${mipSel}` : 'SCREEN VIEW'}`,
        vx + 14,
        vy + 22
      );

      // --- Hi-Z pyramid strip (X-Ray) ---
      if (xOn) {
        const my = vy + vh + 12;
        const gap = 10;
        const cellW = (vw - gap * 4) / 5;
        for (let L = 0; L < 5; L++) {
          const [mw, mh] = HZ_DIMS[L];
          const tx = vx + L * (cellW + gap);
          const thH = mipH - 16;
          const tw = Math.min(cellW, (thH * mw) / mh);
          const th = (tw * mh) / mw;
          const ox = tx + (cellW - tw) / 2;
          ctx.fillStyle = '#0f0f14';
          ctx.fillRect(tx, my + 14, cellW, thH);
          for (let y = 0; y < mh; y++) {
            for (let x = 0; x < mw; x++) {
              const d = mips[L][y * mw + x];
              const v = Math.round(30 + 190 * d);
              ctx.fillStyle = `rgb(${Math.round(v * 0.45)},${Math.round(v * 0.7)},${v})`;
              ctx.fillRect(ox + (x * tw) / mw, my + 14 + (y * th) / mh, tw / mw + 0.6, th / mh + 0.6);
            }
          }
          ctx.strokeStyle = L === mipSel ? '#22d3ee' : '#2a2a36';
          ctx.lineWidth = L === mipSel ? 2 : 1;
          ctx.strokeRect(tx + 0.5, my + 14.5, cellW - 1, thH - 1);
          ctx.fillStyle = L === mipSel ? '#22d3ee' : '#9896a0';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(`M${L}`, tx, my + 9);
          ctx.textAlign = 'right';
          ctx.font = '500 9px "JetBrains Mono", monospace';
          ctx.fillText(`${mw}×${mh} · MAX`, tx + cellW, my + 9);
          ctx.textAlign = 'left';
        }
      }

      // --- right panel: top-down view + telemetry ---
      const rx = vx + vw + 16;
      const rw = w - 18 - rx;
      if (rw > 120) {
        const tdH = clampN(vh * 0.5, 96, 170);
        ctx.fillStyle = '#0f0f14';
        ctx.fillRect(rx, vy, rw, tdH);
        ctx.strokeStyle = '#282834';
        ctx.lineWidth = 1;
        ctx.strokeRect(rx, vy, rw, tdH);
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('TOP-DOWN · DEPTH ↑', rx + 8, vy + 14);
        const tdx = (nx: number) => rx + 8 + nx * (rw - 16);
        const tdy = (z: number) => vy + tdH - 12 - z * (tdH - 34);
        // camera + frustum
        ctx.strokeStyle = 'rgba(148,163,184,0.25)';
        ctx.beginPath();
        ctx.moveTo(tdx(0.5), tdy(0));
        ctx.lineTo(tdx(0), tdy(1));
        ctx.moveTo(tdx(0.5), tdy(0));
        ctx.lineTo(tdx(1), tdy(1));
        ctx.stroke();
        ctx.fillStyle = '#e4e4ea';
        ctx.beginPath();
        ctx.moveTo(tdx(0.5), tdy(0) + 6);
        ctx.lineTo(tdx(0.5) - 5, tdy(0) + 12);
        ctx.lineTo(tdx(0.5) + 5, tdy(0) + 12);
        ctx.closePath();
        ctx.fill();
        for (let i = 0; i < HZ_COUNT; i++) {
          const p = HZ_PROPS[i];
          const hiddenNow = occ[i] === 1;
          ctx.fillStyle = hiddenNow ? (on ? 'rgba(244,91,122,0.55)' : 'rgba(245,184,46,0.8)') : '#60a5fa';
          ctx.fillRect(tdx(px[i]) - 1.5, tdy(p.z) - 1.5, 3, 3);
        }
        for (let kx = 0; kx < HZ_WALLS; kx++) {
          const wl = walls[kx];
          ctx.fillStyle = '#64748b';
          ctx.fillRect(tdx(wl.x0), tdy(wl.z) - 2, Math.max(1, (wl.x1 - wl.x0) * (rw - 16)), 4);
        }

        const sy0 = vy + tdH + 18;
        statRow(ctx, rx, sy0, rw, 'CULLED BY HZB', `${culledPct.toFixed(0)}%`, on ? '#34d399' : '#6b6b76', culledPct / 100);
        statRow(ctx, rx, sy0 + 38, rw, 'HI-Z MIPS', '5', '#22d3ee');
        statRow(
          ctx,
          rx,
          sy0 + 76,
          rw,
          on ? 'SHADED PROPS' : 'SHADED (INCL. WASTED)',
          `${shaded} / ${HZ_COUNT}`,
          on ? '#60a5fa' : '#f5b82e',
          shaded / HZ_COUNT
        );
        const over = sm.frame > FRAME_BUDGET_MS + 0.3;
        statRow(ctx, rx, sy0 + 114, rw, 'FRAME TIME', `${sm.frame.toFixed(1)} ms`, over ? '#f45b7a' : '#34d399', sm.frame / 33.3);
        if (!on && xOn) {
          ctx.fillStyle = '#f5b82e';
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.fillText(`WASTED ${wastedMs.toFixed(1)}ms ON HIDDEN PROPS`, rx, sy0 + 152);
        }
      }

      drawLabHeader(
        ctx,
        'SCENE · HIERARCHICAL Z-BUFFER (HI-Z)',
        on ? 'MAX-DEPTH PYRAMID CULLS HIDDEN PROPS' : 'ALL 120 PROPS SUBMITTED TO THE RASTERIZER',
        on
          ? 'Each prop tests ≤4 texels of the coarsest mip covering it — occluded draws never get shaded.'
          : 'No Hi-Z: vertex and fragment shading is wasted on geometry hiding behind the walls.'
      );

      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME (ms) · DASHED = 60 FPS', 18, stripY - 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = on ? '#34d399' : '#f5b82e';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(
        `${on ? `HZB CULLED ${culledPct.toFixed(0)}%` : 'HZB OFF'} · SHADED ${shaded}/${HZ_COUNT} · ${sm.frame.toFixed(1)}ms`,
        w - 18,
        stripY - 8
      );
      ctx.textAlign = 'left';
      drawFrameStrip(ctx, 18, stripY, w - 36, stripH, intervals, work, 40, HIST, xOn);

      frame += 1;
      if (frame % 6 === 0) {
        report(`${on ? `HZB culled ${culledPct.toFixed(0)}%` : 'HZB off'} · shaded ${shaded}/${HZ_COUNT} · ${sm.frame.toFixed(1)}ms`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 23: GPU-DRIVEN RENDERING (compute cull + indirect draw)
   ============================================================================ */
// CPU-driven: the main thread loops N instances (frustum test + LOD pick) and
// issues one draw call per visible instance. GPU-driven: one DispatchCompute
// culls + compacts into an IndirectArgs buffer, then one DrawIndexedIndirect.
const GD_MAX = 4000;
const GD_GAME_MS = 1.2; // game logic on the main thread either way
const GD_CULL_MS = 0.0032; // CPU frustum + LOD per instance
const GD_DRAW_MS = 0.028; // CPU encode + validate one draw call
const GD_INDIRECT_MS = 0.4; // 1 dispatch + 1 indirect draw recording
const GD_RASTER_BASE = 1.5;
const GD_RASTER_TRI = 0.01;
const GD_LOD_W = [1, 0.4, 0.15];
const GD_FOV_HALF = (38 * Math.PI) / 180;
const GD_FAR = 0.75;
const GD_LOD_R = [0.25, 0.5];

const GD_IX = new Float32Array(GD_MAX);
const GD_IY = new Float32Array(GD_MAX);
const GD_IPH = new Float32Array(GD_MAX);
for (let i = 0; i < GD_MAX; i++) {
  GD_IX[i] = 0.02 + 0.96 * hash01(i * 1.3 + 2);
  GD_IY[i] = 0.02 + 0.96 * hash01(i * 2.7 + 11);
  GD_IPH[i] = hash01(i * 4.1 + 6) * Math.PI * 2;
}

const GpuDrivenLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, instances: params.instances ?? 1800, xray, onReadout });
  propsRef.current = { enabled, instances: params.instances ?? 1800, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cat = new Uint8Array(GD_MAX); // 0..2 = visible at LOD, 3 = culled
    const wx = new Float32Array(GD_MAX);
    const wy = new Float32Array(GD_MAX);
    const sm = { cpu: 20, gpu: 5, frame: 20, vis: 600 };
    const intervals: number[] = [];
    const work: number[] = [];
    const HIST = 120;
    const LOD_FILL = ['#93c5fd', '#3b82f6', '#1d4ed8'];
    let acc = 0;
    let time = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, instances, xray: xOn, onReadout: report } = propsRef.current;
      const N = clampN(Math.round(instances), 200, GD_MAX);
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- camera sweeping over the world (top-down cone) ---
      const camX = 0.5 + 0.18 * Math.cos(time * 0.31);
      const camY = 0.5 + 0.18 * Math.sin(time * 0.43);
      const ang = time * 0.35;
      const dirX = Math.cos(ang);
      const dirY = Math.sin(ang);
      const cosHalf = Math.cos(GD_FOV_HALF);

      // --- real frustum cull + LOD selection over N animated instances ---
      let vis = 0;
      const lodCount = [0, 0, 0];
      let triW = 0;
      for (let i = 0; i < N; i++) {
        const ph = GD_IPH[i] + time * 0.9;
        const x = GD_IX[i] + 0.008 * Math.cos(ph);
        const y = GD_IY[i] + 0.008 * Math.sin(ph * 1.3);
        wx[i] = x;
        wy[i] = y;
        const dx = x - camX;
        const dy = y - camY;
        const d = Math.hypot(dx, dy);
        const fwd = dx * dirX + dy * dirY;
        if (d <= GD_FAR && d > 0.0001 && fwd / d >= cosHalf && fwd > 0.02) {
          const lod = d < GD_LOD_R[0] ? 0 : d < GD_LOD_R[1] ? 1 : 2;
          cat[i] = lod;
          lodCount[lod] += 1;
          triW += GD_LOD_W[lod];
          vis += 1;
        } else {
          cat[i] = 3;
        }
      }

      // --- timing model ---
      const cullMs = on ? 0 : N * GD_CULL_MS;
      const drawMs = on ? 0 : vis * GD_DRAW_MS;
      const indirectMs = on ? GD_INDIRECT_MS : 0;
      const submitMs = cullMs + drawMs + indirectMs;
      const cpuMs = GD_GAME_MS + submitMs;
      const computeMs = on ? 0.04 + N * 0.00005 : 0;
      const rasterMs = GD_RASTER_BASE + triW * GD_RASTER_TRI;
      const gpuBusy = computeMs + rasterMs;
      const frameMs = Math.max(cpuMs, gpuBusy);
      const k = 1 - Math.exp(-8 * dt);
      sm.cpu += (cpuMs - sm.cpu) * k;
      sm.gpu += (gpuBusy - sm.gpu) * k;
      sm.frame += (frameMs - sm.frame) * k;
      sm.vis += (vis - sm.vis) * k;
      const fps = Math.min(60, 1000 / Math.max(1, sm.frame));

      acc += dt;
      let pushes = 0;
      while (acc >= 1 / 60 && pushes < 4) {
        acc -= 1 / 60;
        pushes += 1;
        const jit = (hash01(Math.floor(time * 60) + 9) - 0.5) * (frameMs > FRAME_BUDGET_MS + 0.5 ? 2.2 : 0.3);
        intervals.push(frameMs + jit);
        work.push(gpuBusy);
        if (intervals.length > HIST) {
          intervals.shift();
          work.shift();
        }
      }

      // --- layout ---
      const stripH = 44;
      const stripY = h - stripH - 24;
      const vy = 96;
      const diagH = xOn ? 78 : 0;
      const bottom = stripY - 34 - (xOn ? diagH + 12 : 0);
      const availH = Math.max(120, bottom - vy);
      const sw = clampN(Math.min(availH, w * 0.45), 160, 520);
      const sh = availH;
      const vx = 18;

      // --- instance world ---
      ctx.fillStyle = '#0b0d14';
      ctx.fillRect(vx, vy, sw, sh);
      ctx.save();
      ctx.beginPath();
      ctx.rect(vx, vy, sw, sh);
      ctx.clip();
      ctx.strokeStyle = 'rgba(148,163,184,0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let g = 1; g < 10; g++) {
        ctx.moveTo(vx + (g / 10) * sw, vy);
        ctx.lineTo(vx + (g / 10) * sw, vy + sh);
        ctx.moveTo(vx, vy + (g / 10) * sh);
        ctx.lineTo(vx + sw, vy + (g / 10) * sh);
      }
      ctx.stroke();
      // culled instances (dim) then visible by LOD
      const dot = N > 2500 ? 2 : 3;
      ctx.fillStyle = 'rgba(100,100,120,0.42)';
      for (let i = 0; i < N; i++) {
        if (cat[i] === 3) ctx.fillRect(vx + wx[i] * sw - 1, vy + wy[i] * sh - 1, 2, 2);
      }
      for (let l = 0; l < 3; l++) {
        ctx.fillStyle = LOD_FILL[l];
        for (let i = 0; i < N; i++) {
          if (cat[i] === l) ctx.fillRect(vx + wx[i] * sw - dot / 2, vy + wy[i] * sh - dot / 2, dot, dot);
        }
      }
      // camera frustum
      const cpx = vx + camX * sw;
      const cpy = vy + camY * sh;
      const farPx = GD_FAR * Math.min(sw, sh);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cpx, cpy);
      ctx.arc(cpx, cpy, farPx, ang - GD_FOV_HALF, ang + GD_FOV_HALF);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = 'rgba(34,211,238,0.06)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cpx, cpy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (xOn) {
        ctx.strokeStyle = 'rgba(147,197,253,0.55)';
        ctx.setLineDash([4, 4]);
        for (let r = 0; r < 2; r++) {
          ctx.beginPath();
          ctx.arc(cpx, cpy, GD_LOD_R[r] * Math.min(sw, sh), ang - GD_FOV_HALF, ang + GD_FOV_HALF);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      ctx.restore();
      ctx.strokeStyle = '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(vx, vy, sw, sh);
      ctx.fillStyle = 'rgba(9,9,12,0.75)';
      ctx.fillRect(vx + 8, vy + 8, 222, 20);
      ctx.fillStyle = '#c9c7d0';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(`${N} INSTANCES · ${vis} IN FRUSTUM`, vx + 14, vy + 22);

      // --- right panel: CPU vs GPU timeline ---
      const rx = vx + sw + 18;
      const rw = w - 18 - rx;
      const axisMax = 40;
      if (rw > 140) {
        const bar = (
          by: number,
          title: string,
          totalLabel: string,
          segs: Array<{ ms: number; color: string; label: string; hatch?: boolean }>
        ) => {
          ctx.fillStyle = '#9896a0';
          ctx.font = '700 10px "Silkscreen", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(title, rx, by + 10);
          ctx.textAlign = 'right';
          ctx.fillStyle = '#e4e4ea';
          ctx.font = '700 12px "JetBrains Mono", monospace';
          ctx.fillText(totalLabel, rx + rw, by + 11);
          ctx.textAlign = 'left';
          const y = by + 20;
          ctx.fillStyle = '#14141b';
          ctx.fillRect(rx, y, rw, 26);
          let cx = rx;
          for (const s of segs) {
            const sw2 = Math.min(rx + rw - cx, (s.ms / axisMax) * rw);
            if (sw2 <= 0) continue;
            ctx.fillStyle = s.color;
            ctx.fillRect(cx, y, sw2, 26);
            if (s.hatch) {
              ctx.strokeStyle = 'rgba(255,255,255,0.12)';
              ctx.lineWidth = 1;
              ctx.save();
              ctx.beginPath();
              ctx.rect(cx, y, sw2, 26);
              ctx.clip();
              ctx.beginPath();
              for (let hx = cx - 26; hx < cx + sw2; hx += 8) {
                ctx.moveTo(hx, y + 26);
                ctx.lineTo(hx + 26, y);
              }
              ctx.stroke();
              ctx.restore();
            }
            if (sw2 > 54) {
              ctx.fillStyle = s.hatch ? '#6b6b76' : '#0b0b10';
              ctx.font = '700 8px "Silkscreen", monospace';
              ctx.fillText(s.label, cx + 5, y + 16);
            }
            cx += sw2;
          }
          ctx.strokeStyle = '#282834';
          ctx.lineWidth = 1;
          ctx.strokeRect(rx, y, rw, 26);
          const bx = rx + (FRAME_BUDGET_MS / axisMax) * rw;
          ctx.strokeStyle = '#ffffff';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(bx, y - 3);
          ctx.lineTo(bx, y + 29);
          ctx.stroke();
          ctx.setLineDash([]);
        };
        const tlY = vy;
        bar(tlY, 'CPU MAIN THREAD', `${sm.cpu.toFixed(1)} ms`, [
          { ms: GD_GAME_MS, color: '#6b6b76', label: 'GAME' },
          ...(on
            ? [{ ms: indirectMs, color: '#3b82f6', label: 'DISPATCH+INDIRECT' }]
            : [
                { ms: cullMs, color: '#f5b82e', label: 'CULL + LOD LOOP' },
                { ms: drawMs, color: '#f45b7a', label: `${vis} DRAW CALLS` },
              ]),
        ]);
        const idleMs = Math.max(0, Math.max(frameMs, FRAME_BUDGET_MS) - gpuBusy);
        const util = (gpuBusy / Math.max(frameMs, 0.01)) * 100;
        bar(tlY + 70, 'GPU COMPUTE / INDIRECT', `${Math.min(100, util).toFixed(0)}% BUSY`, [
          ...(on ? [{ ms: computeMs, color: '#22d3ee', label: 'COMPUTE' }] : []),
          { ms: rasterMs, color: '#3b82f6', label: 'RASTER' },
          { ms: idleMs, color: '#14141b', label: on ? 'VSYNC SLACK' : 'STARVED · WAITING ON CPU', hatch: true },
        ]);
        ctx.fillStyle = '#6b6b76';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillText('0ms', rx, tlY + 128);
        ctx.textAlign = 'center';
        ctx.fillText('16.6ms', rx + (FRAME_BUDGET_MS / axisMax) * rw, tlY + 128);
        ctx.textAlign = 'right';
        ctx.fillText(`${axisMax}ms`, rx + rw, tlY + 128);
        ctx.textAlign = 'left';

        const sY = tlY + 142;
        const colW = (rw - 14) / 2;
        statRow(ctx, rx, sY, colW, 'CPU SUBMIT', `${submitMs.toFixed(1)} ms`, on ? '#34d399' : '#f45b7a', submitMs / 30);
        statRow(ctx, rx + colW + 14, sY, colW, 'INDIRECT DRAWS', on ? '1' : `${vis}`, on ? '#34d399' : '#f5b82e');
        statRow(ctx, rx, sY + 40, colW, 'VISIBLE INSTANCES', `${vis}`, '#60a5fa', vis / N);
        statRow(ctx, rx + colW + 14, sY + 40, colW, 'FPS', `${fps.toFixed(0)}`, fps >= 59 ? '#34d399' : fps >= 40 ? '#f5b82e' : '#f45b7a', fps / 60);
      }

      // --- X-Ray: pipeline flow diagram ---
      if (xOn) {
        const dy = vy + sh + 12;
        const aw = 22;
        const bw2 = (w - 36 - aw * 3) / 4;
        const boxes = on
          ? [
              { t: 'SCENE BUFFER', c: `${N} instances`, s: 'GPU-resident', col: '#6b6b76' },
              { t: 'COMPUTE CULL', c: `${N} → ${vis}`, s: 'DispatchCompute ×1', col: '#22d3ee' },
              { t: 'INDIRECT ARGS', c: `instanceCount ${vis}`, s: 'compacted + atomics', col: '#3b82f6' },
              { t: 'MULTI-DRAW', c: '1 call', s: 'DrawIndexedIndirect', col: '#34d399' },
            ]
          : [
              { t: 'SCENE LIST', c: `${N} instances`, s: 'CPU memory', col: '#6b6b76' },
              { t: 'CPU CULL + LOD', c: `${N} tests`, s: 'for (i < N) loop', col: '#f5b82e' },
              { t: 'VISIBLE LIST', c: `${vis} survive`, s: 'rebuilt every frame', col: '#f45b7a' },
              { t: 'DRAW CALLS', c: `${vis} calls`, s: 'DrawIndexed × N', col: '#f45b7a' },
            ];
        boxes.forEach((b, i) => {
          const bx = 18 + i * (bw2 + aw);
          ctx.fillStyle = '#0f0f14';
          ctx.fillRect(bx, dy, bw2, diagH);
          ctx.strokeStyle = b.col;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bx + 0.5, dy + 0.5, bw2 - 1, diagH - 1);
          ctx.fillStyle = b.col;
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(b.t, bx + 8, dy + 16);
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 15px "JetBrains Mono", monospace';
          ctx.fillText(b.c, bx + 8, dy + 40);
          ctx.fillStyle = '#6b6b76';
          ctx.font = '500 9px "JetBrains Mono", monospace';
          ctx.fillText(b.s, bx + 8, dy + 62);
          if (i < 3) {
            ctx.strokeStyle = '#9896a0';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(bx + bw2 + 4, dy + diagH / 2);
            ctx.lineTo(bx + bw2 + aw - 4, dy + diagH / 2);
            ctx.lineTo(bx + bw2 + aw - 9, dy + diagH / 2 - 4);
            ctx.moveTo(bx + bw2 + aw - 4, dy + diagH / 2);
            ctx.lineTo(bx + bw2 + aw - 9, dy + diagH / 2 + 4);
            ctx.stroke();
          }
        });
      }

      drawLabHeader(
        ctx,
        'SCENE · GPU-DRIVEN RENDERING',
        on ? 'ONE DISPATCH + ONE INDIRECT DRAW' : 'CPU LOOPS EVERY INSTANCE · ONE DRAW CALL EACH',
        on
          ? 'A compute pass culls and compacts instances on the GPU — the CPU barely lifts a finger.'
          : 'Culling, LOD and draw submission pin the main thread while the GPU waits for work.'
      );

      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME (ms) · DASHED = 60 FPS', 18, stripY - 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = sm.frame > FRAME_BUDGET_MS + 0.3 ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`CPU ${sm.cpu.toFixed(1)}ms · GPU ${sm.gpu.toFixed(1)}ms · ${fps.toFixed(0)} FPS`, w - 18, stripY - 8);
      ctx.textAlign = 'left';
      drawFrameStrip(ctx, 18, stripY, w - 36, stripH, intervals, work, 60, HIST, xOn);

      frame += 1;
      if (frame % 6 === 0) {
        report(`${on ? 'GPU-driven' : 'CPU-driven'} · submit ${submitMs.toFixed(1)}ms · ${on ? 1 : vis} draws · ${fps.toFixed(0)}fps`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 24: WORLD STREAMING (load radius + eviction hysteresis under a VRAM cap)
   ============================================================================ */
// 10x10 sectors of ~12MB each (1,200MB total) against a 512MB budget. Streaming
// loads sectors within the Load Radius nearest-first at the I/O bandwidth and
// evicts only beyond Load Radius + 1 (hysteresis) so boundaries never thrash.
const ST_N = 10;
const ST_CELLS = ST_N * ST_N;
const ST_CAP_MB = 512;
const ST_SCALE_MB = 1300;
const ST_MAX_ACTIVE = 4;
const ST_EVICT_S = 0.45;
const ST_UNL = 0;
const ST_STREAM = 1;
const ST_RES = 2;
const ST_EVICT = 3;
const ST_SIZE: number[] = Array.from({ length: ST_CELLS }, (_, i) => 10 + 4 * hash01(i * 3.1 + 7));
const ST_BIOME: number[] = Array.from({ length: ST_CELLS }, (_, i) => Math.floor(hash01(i * 1.9 + 4) * 3));
const ST_BIOME_COL = ['#1f3a2a', '#3a3524', '#2a2f3a'];

const StreamingLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, radius: params.radius ?? 2, bw: params.bandwidth ?? 180, xray, onReadout });
  propsRef.current = { enabled, radius: params.radius ?? 2, bw: params.bandwidth ?? 180, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const state = new Uint8Array(ST_CELLS);
    const prog = new Float32Array(ST_CELLS);
    const evT = new Float32Array(ST_CELLS);
    const player = { x: 5, y: 5 };
    let auto = true;
    let autoT = 0;
    let dragging = false;
    const keys = new Set<string>();
    const sm = { frame: 12, vram: 0 };
    const intervals: number[] = [];
    const work: number[] = [];
    const HIST = 120;
    let acc = 0;
    let time = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();
    let hitchLeft = 0;
    let nextHitch = 0.3;
    let hitchMs = 0;
    let gx = 0;
    let gy = 0;
    let gs = 100;
    const autoBtn = { x: 0, y: 0, w: 190, h: 28 };
    let flashAuto = 0;

    const dist = (i: number) => {
      const cx = (i % ST_N) + 0.5;
      const cy = Math.floor(i / ST_N) + 0.5;
      return Math.hypot(cx - player.x, cy - player.y);
    };

    // start resident set matches the active policy
    {
      const r0 = propsRef.current;
      if (r0.enabled) {
        for (let i = 0; i < ST_CELLS; i++) if (dist(i) <= r0.radius) state[i] = ST_RES;
      }
    }

    const setPlayerFromPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      player.x = clampN((mx - gx) / (gs / ST_N), 0.05, ST_N - 0.05);
      player.y = clampN((my - gy) / (gs / ST_N), 0.05, ST_N - 0.05);
    };
    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx >= autoBtn.x && mx <= autoBtn.x + autoBtn.w && my >= autoBtn.y && my <= autoBtn.y + autoBtn.h) {
        auto = !auto;
        flashAuto = performance.now();
        return;
      }
      if (mx >= gx && mx <= gx + gs && my >= gy && my <= gy + gs) {
        dragging = true;
        auto = false;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
        setPlayerFromPointer(e);
      }
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) setPlayerFromPointer(e);
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    };
    const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (MOVE_KEYS.includes(e.code)) {
        e.preventDefault();
        keys.add(e.code);
        auto = false;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };
    const onBlur = () => keys.clear();
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, radius, bw, xray: xOn, onReadout: report } = propsRef.current;
      const R = clampN(Math.round(radius), 1, 4);
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- player movement ---
      let mvx = 0;
      let mvy = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mvx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mvx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) mvy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) mvy += 1;
      if (mvx || mvy) {
        const m = Math.hypot(mvx, mvy);
        player.x = clampN(player.x + (mvx / m) * 2.6 * dt, 0.05, ST_N - 0.05);
        player.y = clampN(player.y + (mvy / m) * 2.6 * dt, 0.05, ST_N - 0.05);
      } else if (auto) {
        autoT += dt;
        const tx = 5 + 3.9 * Math.sin(autoT * 0.19);
        const ty = 5 + 3.9 * Math.sin(autoT * 0.29 + 1);
        const ddx = tx - player.x;
        const ddy = ty - player.y;
        const dd = Math.hypot(ddx, ddy);
        const step = Math.min(dd, 2.4 * dt);
        if (dd > 0.0001) {
          player.x += (ddx / dd) * step;
          player.y += (ddy / dd) * step;
        }
      }

      // --- streaming policy ---
      for (let i = 0; i < ST_CELLS; i++) {
        const d = dist(i);
        if (on && d > R + 1) {
          if (state[i] === ST_RES) {
            state[i] = ST_EVICT;
            evT[i] = 0;
          } else if (state[i] === ST_STREAM) {
            state[i] = ST_UNL;
            prog[i] = 0;
          }
        }
      }
      let active = 0;
      let used = 0;
      for (let i = 0; i < ST_CELLS; i++) {
        if (state[i] === ST_STREAM) active += 1;
        if (state[i] !== ST_UNL) used += ST_SIZE[i];
      }
      const queue: number[] = [];
      for (let i = 0; i < ST_CELLS; i++) {
        if (state[i] === ST_UNL && (!on || dist(i) <= R)) queue.push(i);
      }
      queue.sort((a, b) => dist(a) - dist(b));
      let blocked = 0;
      for (const i of queue) {
        if (active >= ST_MAX_ACTIVE) break;
        if (on && used + ST_SIZE[i] > ST_CAP_MB) {
          blocked += 1;
          continue;
        }
        state[i] = ST_STREAM;
        prog[i] = 0;
        used += ST_SIZE[i];
        active += 1;
      }
      // advance streams / evictions
      if (active > 0) {
        const share = bw / active;
        for (let i = 0; i < ST_CELLS; i++) {
          if (state[i] === ST_STREAM) {
            prog[i] += (share * dt) / ST_SIZE[i];
            if (prog[i] >= 1) {
              prog[i] = 1;
              state[i] = ST_RES;
            }
          }
        }
      }
      let resident = 0;
      let streaming = 0;
      let evicting = 0;
      let mbRes = 0;
      let mbStream = 0;
      let mbEvict = 0;
      for (let i = 0; i < ST_CELLS; i++) {
        if (state[i] === ST_EVICT) {
          evT[i] += dt / ST_EVICT_S;
          if (evT[i] >= 1) state[i] = ST_UNL;
        }
        if (state[i] === ST_RES) {
          resident += 1;
          mbRes += ST_SIZE[i];
        } else if (state[i] === ST_STREAM) {
          streaming += 1;
          mbStream += ST_SIZE[i];
        } else if (state[i] === ST_EVICT) {
          evicting += 1;
          mbEvict += ST_SIZE[i];
        }
      }
      const vram = mbRes + mbStream + mbEvict;
      sm.vram += (vram - sm.vram) * (1 - Math.exp(-10 * dt));
      const over = Math.max(0, vram / ST_CAP_MB - 1);
      const pCell = Math.floor(player.y) * ST_N + Math.floor(player.x);
      const notReady = state[pCell] !== ST_RES && state[pCell] !== ST_EVICT;

      // --- frame time ---
      let frameMs = 11.5 + Math.min(1, vram / ST_CAP_MB) * 3;
      if (over > 0) {
        frameMs += over * 34;
        nextHitch -= dt;
        if (nextHitch <= 0) {
          hitchLeft = 0.05 + 0.1 * hash01(Math.floor(time * 31));
          hitchMs = (30 + 60 * hash01(Math.floor(time * 17) + 3)) * Math.min(1, 0.4 + over);
          nextHitch = 0.15 + 0.3 * hash01(Math.floor(time * 13) + 8);
        }
      }
      if (notReady) frameMs += 14;
      if (hitchLeft > 0) {
        hitchLeft -= dt;
        frameMs += hitchMs;
      }
      sm.frame += (frameMs - sm.frame) * (1 - Math.exp(-8 * dt));

      acc += dt;
      let pushes = 0;
      while (acc >= 1 / 60 && pushes < 4) {
        acc -= 1 / 60;
        pushes += 1;
        intervals.push(Math.max(FRAME_BUDGET_MS * 0.7, frameMs));
        work.push(vram / 30);
        if (intervals.length > HIST) {
          intervals.shift();
          work.shift();
        }
      }

      // --- layout ---
      const stripH = 44;
      const stripY = h - stripH - 24;
      const availH = Math.max(120, stripY - 34 - 96);
      gs = clampN(Math.min(availH, w * 0.5), 120, 560);
      gx = 18;
      gy = 96;
      const ts = gs / ST_N;
      const pulse = 0.5 + 0.5 * Math.sin(time * 9);

      // --- tiles ---
      for (let i = 0; i < ST_CELLS; i++) {
        const tx = gx + (i % ST_N) * ts;
        const ty = gy + Math.floor(i / ST_N) * ts;
        const st = state[i];
        ctx.fillStyle = '#0d0d12';
        ctx.fillRect(tx, ty, ts, ts);
        if (xOn) {
          if (st === ST_RES) {
            ctx.fillStyle = '#1d4ed8';
            ctx.fillRect(tx + 1, ty + 1, ts - 2, ts - 2);
            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            ctx.font = '700 9px "Silkscreen", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('RES', tx + ts / 2, ty + ts / 2 + 3);
            ctx.textAlign = 'left';
          } else if (st === ST_STREAM) {
            ctx.fillStyle = '#16161d';
            ctx.fillRect(tx + 1, ty + 1, ts - 2, ts - 2);
            ctx.fillStyle = '#f5b82e';
            ctx.fillRect(tx + 1, ty + ts - 1 - (ts - 2) * prog[i], ts - 2, (ts - 2) * prog[i]);
            ctx.fillStyle = '#0b0b10';
            ctx.font = '700 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`${Math.round(prog[i] * 100)}%`, tx + ts / 2, ty + ts / 2 + 3);
            ctx.textAlign = 'left';
          } else if (st === ST_EVICT) {
            ctx.fillStyle = `rgba(139,92,246,${(0.95 - 0.8 * evT[i]).toFixed(2)})`;
            ctx.fillRect(tx + 1, ty + 1, ts - 2, ts - 2);
          } else {
            ctx.fillStyle = '#14141b';
            ctx.fillRect(tx + 1, ty + 1, ts - 2, ts - 2);
          }
        } else {
          if (st === ST_RES || st === ST_EVICT) {
            ctx.globalAlpha = st === ST_EVICT ? 1 - evT[i] : 1;
            ctx.fillStyle = ST_BIOME_COL[ST_BIOME[i]];
            ctx.fillRect(tx + 1, ty + 1, ts - 2, ts - 2);
            ctx.fillStyle = 'rgba(255,255,255,0.07)';
            for (let t = 0; t < 4; t++) {
              ctx.fillRect(
                tx + 4 + hash01(i * 9 + t) * (ts - 12),
                ty + 4 + hash01(i * 7 + t * 3) * (ts - 12),
                4,
                4
              );
            }
            ctx.globalAlpha = 1;
          } else if (st === ST_STREAM) {
            ctx.fillStyle = '#101016';
            ctx.fillRect(tx + 1, ty + 1, ts - 2, ts - 2);
            ctx.fillStyle = `rgba(245,184,46,${(0.15 + 0.3 * prog[i]).toFixed(2)})`;
            ctx.fillRect(tx + 1, ty + ts - 1 - (ts - 2) * prog[i], ts - 2, (ts - 2) * prog[i]);
          } else {
            ctx.fillStyle = '#0a0a0e';
            ctx.fillRect(tx + 1, ty + 1, ts - 2, ts - 2);
          }
        }
        if (over > 0 && (st === ST_RES || st === ST_STREAM)) {
          ctx.fillStyle = `rgba(244,91,122,${(0.1 + 0.2 * pulse * Math.min(1, over)).toFixed(2)})`;
          ctx.fillRect(tx + 1, ty + 1, ts - 2, ts - 2);
        }
      }
      ctx.strokeStyle = over > 0 ? '#f45b7a' : '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(gx, gy, gs, gs);

      // rings
      const ppx = gx + player.x * ts;
      const ppy = gy + player.y * ts;
      if (xOn) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(gx, gy, gs, gs);
        ctx.clip();
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(ppx, ppy, R * ts, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#a78bfa';
        ctx.beginPath();
        ctx.arc(ppx, ppy, (R + 1) * ts, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ppx, ppy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ppx, ppy, 9, 0, Math.PI * 2);
      ctx.stroke();

      // --- right panel ---
      const rx = gx + gs + 18;
      const rw = w - 18 - rx;
      if (rw > 150) {
        const ry = 96;
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillText('VRAM MEMORY BUDGET', rx, ry + 10);
        ctx.textAlign = 'right';
        ctx.fillStyle = over > 0 ? '#f45b7a' : '#34d399';
        ctx.font = '700 14px "JetBrains Mono", monospace';
        ctx.fillText(`${Math.round(sm.vram)} / ${ST_CAP_MB} MB`, rx + rw, ry + 12);
        ctx.textAlign = 'left';
        const by = ry + 22;
        const bh = 30;
        ctx.fillStyle = '#14141b';
        ctx.fillRect(rx, by, rw, bh);
        let cx = rx;
        const seg = (mb: number, col: string) => {
          const sw2 = (mb / ST_SCALE_MB) * rw;
          ctx.fillStyle = col;
          ctx.fillRect(cx, by, sw2, bh);
          cx += sw2;
        };
        seg(mbRes, '#2563eb');
        seg(mbStream, '#f5b82e');
        seg(mbEvict, '#8b5cf6');
        const capX = rx + (ST_CAP_MB / ST_SCALE_MB) * rw;
        if (vram > ST_CAP_MB) {
          ctx.fillStyle = `rgba(244,91,122,${(0.35 + 0.3 * pulse).toFixed(2)})`;
          ctx.fillRect(capX, by, Math.min(rx + rw, cx) - capX, bh);
        }
        ctx.strokeStyle = '#282834';
        ctx.lineWidth = 1;
        ctx.strokeRect(rx, by, rw, bh);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(capX, by - 4);
        ctx.lineTo(capX, by + bh + 4);
        ctx.stroke();
        ctx.fillStyle = '#9896a0';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('512 MB CAP', capX, by + bh + 16);
        ctx.textAlign = 'right';
        ctx.fillText(`${ST_SCALE_MB} MB`, rx + rw, by + bh + 16);
        ctx.textAlign = 'left';
        ctx.fillText('0', rx, by + bh + 16);

        // legend
        const legend: Array<[string, string]> = [
          ['#2563eb', 'RESIDENT'],
          ['#f5b82e', 'STREAMING %'],
          ['#8b5cf6', 'EVICTING'],
          ['#14141b', 'UNLOADED'],
        ];
        let lx = rx;
        const ly = by + bh + 30;
        ctx.font = '700 8px "Silkscreen", monospace';
        legend.forEach(([c, t]) => {
          ctx.fillStyle = c;
          ctx.fillRect(lx, ly, 9, 9);
          ctx.strokeStyle = '#3a3a4a';
          ctx.strokeRect(lx + 0.5, ly + 0.5, 8, 8);
          ctx.fillStyle = '#9896a0';
          ctx.fillText(t, lx + 13, ly + 8);
          lx += 13 + ctx.measureText(t).width + 12;
        });

        const sY = ly + 22;
        const colW = (rw - 14) / 2;
        statRow(ctx, rx, sY, colW, 'VRAM USED', `${Math.round(vram)} MB`, over > 0 ? '#f45b7a' : '#34d399', vram / ST_CAP_MB);
        statRow(ctx, rx + colW + 14, sY, colW, 'RESIDENT SECTORS', `${resident} / ${ST_CELLS}`, '#60a5fa', resident / ST_CELLS);
        statRow(ctx, rx, sY + 40, colW, 'ACTIVE STREAMS', `${active}`, active > 0 ? '#f5b82e' : '#6b6b76', active / ST_MAX_ACTIVE);
        statRow(
          ctx,
          rx + colW + 14,
          sY + 40,
          colW,
          'FRAME TIME',
          `${sm.frame.toFixed(1)} ms`,
          sm.frame > FRAME_BUDGET_MS + 0.5 ? '#f45b7a' : '#34d399',
          sm.frame / 50
        );

        autoBtn.x = rx;
        autoBtn.y = sY + 86;
        drawLabButton(ctx, autoBtn, auto ? 'AUTO-ROAM: ON' : 'AUTO-ROAM: OFF', auto || now - flashAuto < 160);
        ctx.fillStyle = '#6b6b76';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('WASD / ARROWS · DRAG THE MARKER', rx, autoBtn.y + autoBtn.h + 16);
        let msgY = autoBtn.y + autoBtn.h + 36;
        ctx.font = '700 10px "JetBrains Mono", monospace';
        if (over > 0) {
          ctx.fillStyle = '#f45b7a';
          ctx.fillText(`OOM THRASH: ${Math.round(vram)}MB vs ${ST_CAP_MB}MB CAP — PAGING + HITCHES`, rx, msgY);
          msgY += 16;
        }
        if (notReady) {
          ctx.fillStyle = '#f5b82e';
          ctx.fillText('PLAYER SECTOR NOT RESIDENT — POP-IN HITCH', rx, msgY);
          msgY += 16;
        }
        if (on && blocked > 0) {
          ctx.fillStyle = '#f5b82e';
          ctx.fillText('VRAM BUDGET FULL — RADIUS TOO LARGE, LOADS BLOCKED', rx, msgY);
        }
      }

      drawLabHeader(
        ctx,
        'SCENE · OPEN-WORLD SECTOR STREAMING',
        on ? `LOAD RADIUS ${R} · EVICT BEYOND ${R + 1} (HYSTERESIS)` : 'ALL 100 SECTORS KEPT RESIDENT',
        on
          ? `Sectors stream in at ${Math.round(bw)} MB/s and are evicted only past the outer ring — memory stays bounded.`
          : 'No streaming: 1,200 MB of sectors fight for a 512 MB budget — the driver thrashes.'
      );

      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('FRAME TIME (ms) · DASHED = 60 FPS', 18, stripY - 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = over > 0 ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`VRAM ${Math.round(sm.vram)}/${ST_CAP_MB}MB · ${resident} RES · ${active} STREAMS · ${sm.frame.toFixed(1)}ms`, w - 18, stripY - 8);
      ctx.textAlign = 'left';
      drawFrameStrip(ctx, 18, stripY, w - 36, stripH, intervals, work, 100, HIST, xOn);

      frame += 1;
      if (frame % 6 === 0) {
        report(`VRAM ${Math.round(sm.vram)}/${ST_CAP_MB}MB · ${resident} resident · ${active} streams · ${sm.frame.toFixed(1)}ms`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 25: BISECTING REGRESSIONS (git bisect vs linear scan)
   ============================================================================ */
// 64 commits; commits >= culprit cost 21.0ms, earlier ones 14.2ms (+6.8ms).
// #00 is known GOOD and #63 known BAD. Both strategies maintain a candidate
// window [lo, hi] for the first bad commit:  BAD -> hi = idx,  GOOD -> lo = idx+1.
//   bisect: idx = floor((lo + hi) / 2)       linear: idx = hi - 1 (newest first)
const BS_N = 64;
const BS_GOOD_MS = 14.2;
const BS_BAD_MS = 21.0;
const BS_COLS = 16;
const BS_ANIM_MS = 520;
const BS_AUTO_MS = 480;

interface BisectRun {
  lo: number;
  hi: number;
  results: Uint8Array; // 0 untested, 1 good, 2 bad
  tested: number[];
  pending: { idx: number; t0: number } | null;
  done: boolean;
}

const bsNew = (): BisectRun => {
  const results = new Uint8Array(BS_N);
  results[0] = 1;
  results[BS_N - 1] = 2;
  return { lo: 1, hi: BS_N - 1, results, tested: [], pending: null, done: false };
};
const bsNext = (r: BisectRun, bisect: boolean) => (bisect ? Math.floor((r.lo + r.hi) / 2) : r.hi - 1);
const bsApply = (r: BisectRun, idx: number, bad: boolean) => {
  r.results[idx] = bad ? 2 : 1;
  r.tested.push(idx);
  if (bad) r.hi = idx;
  else r.lo = idx + 1;
  if (r.lo >= r.hi) r.done = true;
};
const bsCount = (culprit: number, bisect: boolean) => {
  const r = bsNew();
  let guard = 0;
  while (!r.done && guard++ < 100) {
    const idx = bsNext(r, bisect);
    bsApply(r, idx, idx >= culprit);
  }
  return r.tested.length;
};
const bsPickCulprit = () => 4 + Math.floor(Math.random() * 47);
const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${Math.round(m % 60)}m` : `${Math.round(m)} min`);

const BisectLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, cost: params.cost ?? 4, xray, onReadout });
  propsRef.current = { enabled, cost: params.cost ?? 4, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let culprit = bsPickCulprit();
    let bis = bsNew();
    let lin = bsNew();
    let auto = false;
    let nextAuto = 0;
    let frame = 0;
    let rafId = 0;
    let flashStep = 0;
    let flashAuto = 0;
    let flashNew = 0;
    let lastMsg = '';
    const stepBtn = { x: 18, y: 0, w: 178, h: 28 };
    const autoBtn = { x: 0, y: 0, w: 150, h: 28 };
    const newBtn = { x: 0, y: 0, w: 214, h: 28 };

    const startStep = (now: number) => {
      const run = propsRef.current.enabled ? bis : lin;
      if (run.done || run.pending) return;
      run.pending = { idx: bsNext(run, propsRef.current.enabled), t0: now };
    };
    const inRect = (r: { x: number; y: number; w: number; h: number }, mx: number, my: number) =>
      mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const now = performance.now();
      if (inRect(stepBtn, mx, my)) {
        flashStep = now;
        startStep(now);
      } else if (inRect(autoBtn, mx, my)) {
        flashAuto = now;
        auto = !auto;
        nextAuto = now;
      } else if (inRect(newBtn, mx, my)) {
        flashNew = now;
        culprit = bsPickCulprit();
        bis = bsNew();
        lin = bsNew();
        auto = false;
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    const loop = (now: number) => {
      const { enabled: on, cost, xray: xOn, onReadout: report } = propsRef.current;
      const run = on ? bis : lin;
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // resolve a pending build, then maybe auto-start the next
      for (const r of [bis, lin]) {
        if (r.pending && now - r.pending.t0 >= BS_ANIM_MS) {
          const idx = r.pending.idx;
          r.pending = null;
          const bad = idx >= culprit;
          bsApply(r, idx, bad);
          lastMsg = `BUILD ${r.tested.length} · #${String(idx).padStart(2, '0')} · ${bad ? BS_BAD_MS.toFixed(1) : BS_GOOD_MS.toFixed(1)}ms ${bad ? 'BAD' : 'GOOD'}`;
          nextAuto = now + BS_AUTO_MS;
        }
      }
      if (run.done) auto = false;
      if (auto && !run.pending && !run.done && now >= nextAuto) startStep(now);

      // --- timeline grid ---
      const gx = 18;
      const gy = 100;
      const cw = (w - 36) / BS_COLS;
      const cellH = 34;
      const rowH = cellH + 18;
      const mid = !run.done && on ? Math.floor((run.lo + run.hi) / 2) : -1;
      const nextLin = !run.done && !on ? run.hi - 1 : -1;
      const pulse = 0.5 + 0.5 * Math.sin(now / 90);
      for (let i = 0; i < BS_N; i++) {
        const row = Math.floor(i / BS_COLS);
        const col = i % BS_COLS;
        const x = gx + col * cw;
        const y = gy + row * rowH + 16;
        const res = run.results[i];
        const known = i === 0 || i === BS_N - 1;
        const inWindow = i >= run.lo && i <= run.hi;
        let fill = '#131318';
        let stroke = '#2a2a36';
        if (res === 1) {
          fill = '#0f3a2c';
          stroke = '#34d399';
        } else if (res === 2) {
          fill = '#4a1424';
          stroke = '#f45b7a';
        }
        if (run.done && i === run.lo) {
          fill = '#4a3a10';
          stroke = '#fbbf24';
        }
        ctx.fillStyle = fill;
        ctx.fillRect(x + 1.5, y, cw - 3, cellH);
        if (res === 0 && xOn && !inWindow && !run.done) {
          ctx.fillStyle = 'rgba(0,0,0,0.5)';
          ctx.fillRect(x + 1.5, y, cw - 3, cellH);
          ctx.strokeStyle = 'rgba(255,255,255,0.1)';
          ctx.lineWidth = 1;
          ctx.save();
          ctx.beginPath();
          ctx.rect(x + 1.5, y, cw - 3, cellH);
          ctx.clip();
          ctx.beginPath();
          for (let hx = x - cellH; hx < x + cw; hx += 7) {
            ctx.moveTo(hx, y + cellH);
            ctx.lineTo(hx + cellH, y);
          }
          ctx.stroke();
          ctx.restore();
        }
        ctx.strokeStyle = stroke;
        ctx.lineWidth = known ? 1 : 1.2;
        if (known) ctx.setLineDash([3, 2]);
        ctx.strokeRect(x + 2, y + 0.5, cw - 4, cellH - 1);
        ctx.setLineDash([]);
        if (run.pending && run.pending.idx === i) {
          ctx.strokeStyle = `rgba(245,184,46,${(0.5 + 0.5 * pulse).toFixed(2)})`;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x + 2, y + 1, cw - 4, cellH - 2);
        }
        if (xOn && inWindow && res === 0 && !run.done) {
          ctx.strokeStyle = 'rgba(34,211,238,0.55)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 3.5, y + 2.5, cw - 7, cellH - 5);
        }
        ctx.textAlign = 'center';
        ctx.fillStyle = res ? '#ffffff' : '#9896a0';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(`#${String(i).padStart(2, '0')}`, x + cw / 2, y + 14);
        ctx.font = '500 9px "JetBrains Mono", monospace';
        if (res === 1) {
          ctx.fillStyle = '#34d399';
          ctx.fillText(BS_GOOD_MS.toFixed(1), x + cw / 2, y + 27);
        } else if (res === 2) {
          ctx.fillStyle = '#f45b7a';
          ctx.fillText(BS_BAD_MS.toFixed(1), x + cw / 2, y + 27);
        } else if (run.pending && run.pending.idx === i) {
          ctx.fillStyle = '#f5b82e';
          ctx.fillText('BUILD…', x + cw / 2, y + 27);
        }
        // markers
        let tag = '';
        let tagCol = '#22d3ee';
        if (run.done && i === run.lo) {
          tag = 'CULPRIT';
          tagCol = '#fbbf24';
        } else if (xOn && !run.done) {
          if (on) {
            if (i === mid) {
              tag = run.lo === run.hi ? '' : 'MID';
              tagCol = '#f5b82e';
            } else if (i === run.lo) tag = 'LO';
            else if (i === run.hi) tag = 'HI';
          } else if (i === nextLin) {
            tag = 'NEXT';
            tagCol = '#f5b82e';
          } else if (i === run.hi) tag = 'HI';
        }
        if (tag) {
          ctx.fillStyle = tagCol;
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(tag, x + cw / 2, y - 4);
        }
        ctx.textAlign = 'left';
      }

      // --- buttons ---
      const by = gy + 4 * rowH + 22;
      stepBtn.y = by;
      autoBtn.x = stepBtn.x + stepBtn.w + 10;
      autoBtn.y = by;
      newBtn.x = autoBtn.x + autoBtn.w + 10;
      newBtn.y = by;
      drawLabButton(ctx, stepBtn, run.done ? 'SEARCH COMPLETE' : 'STEP NEXT BUILD', now - flashStep < 160);
      drawLabButton(ctx, autoBtn, auto ? 'AUTO-RUN: ON' : 'AUTO-RUN', auto || now - flashAuto < 160);
      drawLabButton(ctx, newBtn, 'NEW RANDOM CULPRIT', now - flashNew < 160);
      ctx.fillStyle = '#6b6b76';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.fillText('#00 KNOWN GOOD · #63 KNOWN BAD · HIDDEN CULPRIT = FIRST BAD COMMIT', 18, by + 46);

      // --- telemetry (left) ---
      const py = by + 62;
      const colW = clampN((w - 36 - 28) / 2, 160, 420);
      const remaining = run.hi - run.lo + 1;
      const builds = run.tested.length;
      const known = bis.done || lin.done;
      const linBuilds = known ? bsCount(culprit, false) : 63;
      const bisBuilds = known ? bsCount(culprit, true) : 6;
      const saved = (linBuilds - bisBuilds) * cost;
      const status = run.done ? `#${String(run.lo).padStart(2, '0')} FOUND` : run.pending ? 'BUILDING…' : 'HUNTING';
      statRow(ctx, 18, py, colW / 2 - 7, 'BUILDS TESTED', `${builds}`, '#60a5fa', builds / 64);
      statRow(ctx, 18 + colW / 2 + 7, py, colW / 2 - 7, 'REMAINING CANDIDATES', `${run.done ? 1 : remaining}`, '#f5b82e', (run.done ? 1 : remaining) / 63);
      statRow(ctx, 18, py + 40, colW / 2 - 7, 'CULPRIT STATUS', status, run.done ? '#fbbf24' : '#9896a0');
      const savedLabel = known ? (on ? fmtMin(saved) : `0 min · BISECT SAVES ${fmtMin(saved)}`) : '—';
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.fillText('CI TIME SAVED', 18 + colW / 2 + 7, py + 50);
      ctx.textAlign = 'right';
      ctx.fillStyle = known && on ? '#34d399' : '#9896a0';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(savedLabel.length > 24 ? fmtMin(saved) : savedLabel, 18 + colW, py + 52);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6b6b76';
      ctx.font = '500 9px "JetBrains Mono", monospace';
      ctx.fillText(`CI SPENT SO FAR ${fmtMin(builds * cost)} @ ${cost} min/build`, 18, py + 88);
      if (lastMsg) {
        ctx.fillStyle = lastMsg.endsWith('BAD') ? '#f45b7a' : '#34d399';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(lastMsg, 18, py + 106);
      }

      // --- right: complexity comparison (X-Ray) or build log ---
      const rx = 18 + colW + 28;
      const rw = w - 18 - rx;
      if (rw > 180) {
        if (xOn) {
          ctx.fillStyle = '#9896a0';
          ctx.font = '700 10px "Silkscreen", monospace';
          ctx.fillText('COMPLEXITY · BUILDS TO FIND THE CULPRIT', rx, py + 10);
          const cmp = (cy: number, label: string, n: number, text: string, col: string) => {
            ctx.fillStyle = col;
            ctx.font = '700 11px "JetBrains Mono", monospace';
            ctx.fillText(label, rx, cy + 10);
            ctx.fillStyle = '#14141b';
            ctx.fillRect(rx, cy + 16, rw, 14);
            ctx.fillStyle = col;
            ctx.fillRect(rx, cy + 16, (rw * Math.max(1, n)) / 64, 14);
            ctx.fillStyle = '#e4e4ea';
            ctx.font = '500 10px "JetBrains Mono", monospace';
            ctx.fillText(text, rx, cy + 44);
          };
          cmp(
            py + 20,
            'LINEAR SCAN  O(N)',
            linBuilds,
            `${known ? linBuilds : '≤63'} builds · ${fmtMin((known ? linBuilds : 63) * cost)} of CI`,
            '#f45b7a'
          );
          cmp(
            py + 72,
            'BISECT  O(log N)',
            bisBuilds,
            `${known ? bisBuilds : '≤6'} builds · ${fmtMin((known ? bisBuilds : 6) * cost)} of CI  (log₂ 64 = 6)`,
            '#34d399'
          );
        } else {
          ctx.fillStyle = '#9896a0';
          ctx.font = '700 10px "Silkscreen", monospace';
          ctx.fillText('BUILD LOG', rx, py + 10);
          const rows = run.tested.slice(-6);
          rows.forEach((idx, n) => {
            const bad = idx >= culprit;
            ctx.fillStyle = bad ? '#f45b7a' : '#34d399';
            ctx.font = '500 10px "JetBrains Mono", monospace';
            ctx.fillText(
              `${String(run.tested.length - rows.length + n + 1).padStart(2, '0')}  #${String(idx).padStart(2, '0')}  ${bad ? BS_BAD_MS.toFixed(1) : BS_GOOD_MS.toFixed(1)}ms  ${bad ? 'BAD' : 'GOOD'}`,
              rx,
              py + 30 + n * 16
            );
          });
          if (rows.length === 0) {
            ctx.fillStyle = '#6b6b76';
            ctx.font = '500 10px "JetBrains Mono", monospace';
            ctx.fillText('No builds yet — press STEP NEXT BUILD.', rx, py + 30);
          }
        }
      }

      drawLabHeader(
        ctx,
        'SCENE · REGRESSION HUNT (GIT BISECT)',
        on ? 'BINARY SEARCH · mid = floor((lo + hi) / 2)' : 'LINEAR SCAN · NEWEST COMMIT FIRST',
        on
          ? 'Every build eliminates half of the remaining history — 64 commits need at most 6 builds.'
          : 'Testing commits one by one from the regression end can burn dozens of CI builds.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(`${builds} builds · ${run.done ? 1 : remaining} candidates · ${run.done ? `culprit #${String(run.lo).padStart(2, '0')}` : 'hunting'}`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};


/* ============================================================================
   LAB 26: JOB SYSTEM / MULTITHREADING (8-core thread timeline)
   ============================================================================ */
// A real frame is a DAG of job phases. Single-threaded, Core 0 runs every job in
// topological order. The job system releases a phase onto the queue of the core
// that finished its last dependency, and idle cores STEAL work from other
// cores' queues (list scheduling with work stealing). Render Submit is pinned
// to the main thread, as in real engines. Timings below sum to 22.4ms at 100%.
const JS_CORES = 8;
const JS_SWEEP_S = 2.6;
const JS_CYCLE_S = 3.4;
const JS_PHASES: Array<{
  name: string;
  code: string;
  n: number;
  ms: number;
  deps: number[];
  color: string;
  pin?: boolean;
}> = [
  { name: 'INPUT', code: 'IN', n: 1, ms: 0.4, deps: [], color: '#94a3b8' },
  { name: 'AI', code: 'AI', n: 6, ms: 0.88, deps: [0], color: '#a78bfa' },
  { name: 'PHYSICS', code: 'PH', n: 8, ms: 0.9, deps: [0], color: '#3b82f6' },
  { name: 'ANIMATION', code: 'AN', n: 6, ms: 0.55, deps: [2], color: '#22d3ee' },
  { name: 'CULLING', code: 'CU', n: 4, ms: 0.6, deps: [3], color: '#34d399' },
  { name: 'PARTICLES', code: 'PA', n: 4, ms: 0.45, deps: [2], color: '#f59e0b' },
  { name: 'AUDIO', code: 'AU', n: 2, ms: 0.5, deps: [1], color: '#f472b6' },
  { name: 'RENDER SUBMIT', code: 'RS', n: 1, ms: 1.0, deps: [4, 5, 6], color: '#f45b7a', pin: true },
];

interface JsJob {
  id: number;
  ph: number;
  ms: number;
  core: number;
  start: number;
  end: number;
  owner: number;
  stolen: boolean;
}

interface JsSchedule {
  jobs: JsJob[];
  makespan: number;
  busy: number[];
  steals: number;
}

const jsBuildJobs = (scale: number, seed: number): JsJob[] => {
  const jobs: JsJob[] = [];
  JS_PHASES.forEach((p, pi) => {
    const raw: number[] = [];
    for (let k = 0; k < p.n; k++) {
      raw.push(p.n > 1 ? 1 + 0.3 * (hash01(seed * 31.7 + pi * 11.3 + k * 2.9) - 0.5) : 1);
    }
    const mean = raw.reduce((a, b) => a + b, 0) / p.n;
    for (let k = 0; k < p.n; k++) {
      jobs.push({
        id: jobs.length,
        ph: pi,
        ms: (p.ms * scale * raw[k]) / mean,
        core: -1,
        start: 0,
        end: 0,
        owner: 0,
        stolen: false,
      });
    }
  });
  return jobs;
};

const jsSchedule = (base: JsJob[], cores: number, parallel: boolean): JsSchedule => {
  const jobs = base.map((j) => ({ ...j }));
  const busy = new Array<number>(JS_CORES).fill(0);
  if (!parallel) {
    let t = 0;
    for (const j of jobs) {
      j.core = 0;
      j.owner = 0;
      j.start = t;
      t += j.ms;
      j.end = t;
      busy[0] += j.ms;
    }
    return { jobs, makespan: t, busy, steals: 0 };
  }
  const nC = Math.max(1, Math.min(JS_CORES, cores));
  const phaseLeft = JS_PHASES.map((p) => p.n);
  const released = JS_PHASES.map(() => false);
  const queues: number[][] = Array.from({ length: nC }, () => []);
  const running: Array<number | null> = new Array(nC).fill(null);
  const release = (p: number, owner: number) => {
    released[p] = true;
    const o = JS_PHASES[p].pin ? 0 : owner;
    for (const j of jobs) {
      if (j.ph === p) {
        j.owner = o;
        queues[o].push(j.id);
      }
    }
  };
  release(0, 0);
  let t = 0;
  let finished = 0;
  let steals = 0;
  while (finished < jobs.length) {
    for (let c = 0; c < nC; c++) {
      if (running[c] !== null) continue;
      let id = -1;
      if (queues[c].length) {
        id = queues[c].shift()!;
      } else {
        for (let k = 1; k < nC && id < 0; k++) {
          const v = (c + k) % nC;
          const idx = queues[v].findIndex((x) => !JS_PHASES[jobs[x].ph].pin);
          if (idx >= 0) id = queues[v].splice(idx, 1)[0];
        }
      }
      if (id >= 0) {
        const j = jobs[id];
        j.core = c;
        j.start = t;
        j.end = t + j.ms;
        j.stolen = c !== j.owner;
        if (j.stolen) steals += 1;
        busy[c] += j.ms;
        running[c] = id;
      }
    }
    let bc = -1;
    for (let c = 0; c < nC; c++) {
      const id = running[c];
      if (id !== null && (bc < 0 || jobs[id].end < jobs[running[bc]!].end)) bc = c;
    }
    if (bc < 0) break;
    const done = jobs[running[bc]!];
    t = done.end;
    running[bc] = null;
    finished += 1;
    phaseLeft[done.ph] -= 1;
    if (phaseLeft[done.ph] === 0) {
      for (let q = 0; q < JS_PHASES.length; q++) {
        if (!released[q] && JS_PHASES[q].deps.every((d) => phaseLeft[d] === 0)) release(q, bc);
      }
    }
  }
  let makespan = 0;
  for (const j of jobs) makespan = Math.max(makespan, j.end);
  return { jobs, makespan, busy, steals };
};

const JS_DAG_POS: Array<[number, number]> = [
  [0, 1], // input
  [1, 0], // ai
  [1, 1], // physics
  [2, 1], // animation
  [3, 1], // culling
  [2, 2], // particles
  [2, 0], // audio
  [4, 1], // render
];

const JobSystemLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, cores: params.cores ?? 6, scale: params.scale ?? 125, xray, onReadout });
  propsRef.current = { enabled, cores: params.cores ?? 6, scale: params.scale ?? 125, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let seed = 1;
    let cycleT0 = performance.now();
    let paramKey = '';
    let fullKey = '';
    let sched: JsSchedule | null = null;
    let single: JsSchedule | null = null;
    let frame = 0;
    let rafId = 0;

    const loop = (now: number) => {
      const { enabled: on, cores: coresP, scale: scaleP, xray: xOn, onReadout: report } = propsRef.current;
      const cores = clampN(Math.round(coresP), 1, JS_CORES);
      const sc = scaleP / 100;
      const pk = `${on}|${cores}|${scaleP}`;
      if (pk !== paramKey) {
        paramKey = pk;
        cycleT0 = now;
      }
      if ((now - cycleT0) / 1000 > JS_CYCLE_S) {
        seed += 1;
        cycleT0 = now;
      }
      const elapsed = (now - cycleT0) / 1000;
      const fk = `${pk}|${seed}`;
      if (fk !== fullKey || !sched || !single) {
        fullKey = fk;
        const base = jsBuildJobs(sc, seed);
        single = jsSchedule(base, 1, false);
        sched = on ? jsSchedule(base, cores, true) : single;
      }
      const S = sched;
      const SS = single;

      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      const axisMax = Math.max(34, Math.ceil((SS.makespan * 1.04) / 2) * 2);
      const frameMs = S.makespan;
      const speedup = SS.makespan / frameMs;
      const totalBusy = S.busy.reduce((a, b) => a + b, 0);
      const util = (totalBusy / (cores * frameMs)) * 100;
      const activeCores = on ? cores : 1;
      const over = frameMs > FRAME_BUDGET_MS;
      const tPlay = (Math.min(elapsed, JS_SWEEP_S) / JS_SWEEP_S) * axisMax;

      // --- layout ---
      const labelW = 92;
      const gx = 18 + labelW;
      const tw = Math.max(120, w - gx - 56);
      const diagH = xOn ? 84 : 0;
      const y0 = 134;
      const reserve = 40 + 28 + (xOn ? diagH + 14 : 22);
      const rowH = clampN((h - y0 - reserve) / JS_CORES, 16, 30);
      const rowsBottom = y0 + JS_CORES * rowH;
      const xAt = (ms: number) => gx + (ms / axisMax) * tw;
      const rowY = (c: number) => y0 + c * rowH;

      // --- frame bar ---
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('FRAME', 18, 101);
      ctx.fillStyle = '#14141b';
      ctx.fillRect(gx, 88, tw, 18);
      const barEnd = Math.min(tPlay, frameMs);
      ctx.fillStyle = over ? '#f45b7a' : '#34d399';
      ctx.fillRect(gx, 88, Math.max(0, xAt(barEnd) - gx), 18);
      ctx.strokeStyle = '#282834';
      ctx.lineWidth = 1;
      ctx.strokeRect(gx + 0.5, 88.5, tw - 1, 17);
      ctx.fillStyle = '#0b0b10';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      if (xAt(barEnd) - gx > 70) ctx.fillText(`${barEnd.toFixed(1)} ms`, gx + 6, 101);
      ctx.textAlign = 'right';
      ctx.fillStyle = over ? '#f45b7a' : '#34d399';
      ctx.fillText(`${frameMs.toFixed(1)} ms`, w - 18, 101);
      ctx.textAlign = 'left';

      // --- axis ---
      ctx.font = '500 9px "JetBrains Mono", monospace';
      const tick = axisMax > 40 ? 10 : 5;
      for (let m = 0; m <= axisMax; m += tick) {
        ctx.fillStyle = '#6b6b76';
        ctx.textAlign = 'center';
        ctx.fillText(`${m}`, xAt(m), 122);
      }
      ctx.textAlign = 'left';

      // --- rows ---
      for (let c = 0; c < JS_CORES; c++) {
        const y = rowY(c);
        const parked = c >= cores;
        ctx.fillStyle = c % 2 ? '#0d0d12' : '#101016';
        ctx.fillRect(18, y, w - 36, rowH);
        ctx.fillStyle = parked ? '#4b4b56' : c === 0 ? '#e4e4ea' : '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText(c === 0 ? 'CORE 0 MAIN' : `WORKER ${c}`, 24, y + rowH / 2 + 3);
        const busyPct = parked ? 0 : (S.busy[c] / frameMs) * 100;
        ctx.textAlign = 'right';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillStyle = parked ? '#4b4b56' : busyPct > 60 ? '#34d399' : busyPct > 0 ? '#f5b82e' : '#6b6b76';
        ctx.fillText(parked ? 'OFF' : `${busyPct.toFixed(0)}%`, w - 22, y + rowH / 2 + 4);
        ctx.textAlign = 'left';
        if (parked) {
          ctx.strokeStyle = 'rgba(255,255,255,0.05)';
          ctx.beginPath();
          for (let hx = gx - 20; hx < gx + tw; hx += 9) {
            ctx.moveTo(hx, y + rowH);
            ctx.lineTo(hx + rowH, y);
          }
          ctx.stroke();
        } else if (c > 0 && !on) {
          ctx.fillStyle = '#3a3a46';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText('IDLE · NOTHING SCHEDULED HERE', gx + 8, y + rowH / 2 + 3);
        }
      }
      // over-budget zone
      if (over) {
        ctx.fillStyle = 'rgba(244,91,122,0.08)';
        ctx.fillRect(xAt(FRAME_BUDGET_MS), y0, gx + tw - xAt(FRAME_BUDGET_MS), JS_CORES * rowH);
      }

      // --- job bars ---
      for (const j of S.jobs) {
        if (j.start >= tPlay) continue;
        const ph = JS_PHASES[j.ph];
        const x1 = xAt(j.start);
        const x2 = xAt(Math.min(j.end, tPlay));
        const y = rowY(j.core);
        ctx.fillStyle = ph.color;
        ctx.fillRect(x1, y + 2, Math.max(1, x2 - x1 - 0.6), rowH - 4);
        if (over && j.end > FRAME_BUDGET_MS) {
          ctx.strokeStyle = '#f45b7a';
          ctx.lineWidth = 1;
          ctx.strokeRect(x1 + 0.5, y + 2.5, Math.max(1, x2 - x1 - 1.6), rowH - 5);
        }
        if (xOn && j.stolen) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x1 + 0.5, y + 2.5, Math.max(1, x2 - x1 - 1.6), rowH - 5);
        }
        if (x2 - x1 > 16) {
          ctx.fillStyle = '#0b0b10';
          ctx.font = '700 8px "Silkscreen", monospace';
          ctx.fillText(ph.code, x1 + 3, y + rowH / 2 + 3);
        }
      }

      // --- X-Ray: work-stealing handoffs + dependency arrows ---
      if (xOn) {
        for (const j of S.jobs) {
          if (!j.stolen || j.start >= tPlay) continue;
          const x = xAt(j.start);
          const ya = rowY(j.owner) + rowH / 2;
          const yb = rowY(j.core) + rowH / 2;
          ctx.strokeStyle = 'rgba(255,255,255,0.7)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(x, ya);
          ctx.lineTo(x, yb);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          const dir = yb > ya ? 1 : -1;
          ctx.moveTo(x, yb - dir * 1);
          ctx.lineTo(x - 3, yb - dir * 7);
          ctx.lineTo(x + 3, yb - dir * 7);
          ctx.closePath();
          ctx.fill();
        }
        const crit = new Set(['2>3', '3>4', '4>7']);
        JS_PHASES.forEach((p, q) => {
          for (const d of p.deps) {
            let gate: JsJob | null = null;
            let first: JsJob | null = null;
            for (const j of S.jobs) {
              if (j.ph === d && (!gate || j.end > gate.end)) gate = j;
              if (j.ph === q && (!first || j.start < first.start)) first = j;
            }
            if (!gate || !first || first.start >= tPlay) continue;
            const ax = xAt(gate.end);
            const ay = rowY(gate.core) + rowH / 2;
            const bx = xAt(first.start);
            const by = rowY(first.core) + rowH / 2;
            const isCrit = crit.has(`${d}>${q}`);
            ctx.strokeStyle = isCrit ? '#ffffff' : JS_PHASES[d].color;
            ctx.globalAlpha = isCrit ? 0.95 : 0.55;
            ctx.lineWidth = isCrit ? 1.8 : 1;
            const mx = (ax + bx) / 2;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.bezierCurveTo(mx, ay, mx, by, bx, by);
            ctx.stroke();
            ctx.fillStyle = ctx.strokeStyle;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx - 6, by - 3);
            ctx.lineTo(bx - 6, by + 3);
            ctx.closePath();
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        });
      }

      // --- budget line + playhead ---
      const bx = xAt(FRAME_BUDGET_MS);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(bx, 84);
      ctx.lineTo(bx, rowsBottom);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#34d399';
      ctx.font = '700 8px "Silkscreen", monospace';
      ctx.fillText('16.6ms BUDGET', bx + 4, rowsBottom + 10);
      if (elapsed < JS_SWEEP_S) {
        const px = xAt(tPlay);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, y0 - 4);
        ctx.lineTo(px, rowsBottom);
        ctx.stroke();
      }

      // --- legend (X-Ray off) or DAG (X-Ray on) ---
      const belowY = rowsBottom + 18;
      if (!xOn) {
        let lx = 18;
        JS_PHASES.forEach((p) => {
          ctx.fillStyle = p.color;
          ctx.fillRect(lx, belowY + 2, 9, 9);
          ctx.fillStyle = '#c9c7d0';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(`${p.name} ×${p.n}`, lx + 14, belowY + 10);
          lx += 14 + ctx.measureText(`${p.name} ×${p.n}`).width + 14;
        });
      } else {
        const colsN = 5;
        const gap = 26;
        const bw = Math.max(80, (w - 36 - gap * (colsN - 1)) / colsN);
        const bh = 22;
        const boxPos = JS_PHASES.map((_, i) => {
          const [cx, cy] = JS_DAG_POS[i];
          return { x: 18 + cx * (bw + gap), y: belowY + cy * (bh + 8) };
        });
        const crit = new Set(['2>3', '3>4', '4>7']);
        JS_PHASES.forEach((p, q) => {
          for (const d of p.deps) {
            const a = boxPos[d];
            const b = boxPos[q];
            const isCrit = crit.has(`${d}>${q}`);
            ctx.strokeStyle = isCrit ? '#ffffff' : '#6b6b76';
            ctx.lineWidth = isCrit ? 1.8 : 1;
            ctx.beginPath();
            ctx.moveTo(a.x + bw, a.y + bh / 2);
            ctx.lineTo(b.x - 5, b.y + bh / 2);
            ctx.stroke();
            ctx.fillStyle = ctx.strokeStyle;
            ctx.beginPath();
            ctx.moveTo(b.x - 1, b.y + bh / 2);
            ctx.lineTo(b.x - 7, b.y + bh / 2 - 3);
            ctx.lineTo(b.x - 7, b.y + bh / 2 + 3);
            ctx.closePath();
            ctx.fill();
          }
        });
        JS_PHASES.forEach((p, i) => {
          const b = boxPos[i];
          const sumMs = S.jobs.filter((j) => j.ph === i).reduce((a, j) => a + j.ms, 0);
          ctx.fillStyle = '#0f0f14';
          ctx.fillRect(b.x, b.y, bw, bh);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(b.x + 0.5, b.y + 0.5, bw - 1, bh - 1);
          ctx.fillStyle = p.color;
          ctx.fillRect(b.x, b.y, 4, bh);
          ctx.fillStyle = '#e4e4ea';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(`${p.name} ×${p.n}`, b.x + 9, b.y + 10);
          ctx.fillStyle = '#9896a0';
          ctx.font = '500 9px "JetBrains Mono", monospace';
          ctx.fillText(`${sumMs.toFixed(1)}ms${p.pin ? ' · MAIN' : ''}`, b.x + 9, b.y + 19);
        });
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 9px "Silkscreen", monospace';
        const note = on
          ? `WHITE = CRITICAL PATH · OUTLINED BARS = STOLEN JOBS (${S.steals})`
          : 'WHITE = CRITICAL PATH · SINGLE THREAD CANNOT OVERLAP ANY PHASE';
        ctx.fillText(note, 18, belowY + 3 * (bh + 8) + 8);
      }

      // --- telemetry row ---
      const sY = h - 40;
      const colW = (w - 36 - 3 * 14) / 4;
      statRow(ctx, 18, sY, colW, 'FRAME TIME', `${frameMs.toFixed(1)} ms`, over ? '#f45b7a' : '#34d399', frameMs / axisMax);
      statRow(ctx, 18 + (colW + 14), sY, colW, 'SPEEDUP', `${speedup.toFixed(1)}×`, speedup > 1.2 ? '#34d399' : '#9896a0', speedup / 8);
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'CORE UTILIZATION', `${util.toFixed(0)}%`, util > 45 ? '#34d399' : '#f5b82e', util / 100);
      statRow(ctx, 18 + 3 * (colW + 14), sY, colW, 'ACTIVE CORES', `${activeCores} / ${JS_CORES}`, '#60a5fa', activeCores / JS_CORES);

      drawLabHeader(
        ctx,
        'SCENE · 8-CORE THREAD TIMELINE',
        on ? `JOB SYSTEM · ${activeCores} CORES · WORK STEALING` : 'SINGLE-THREADED · EVERYTHING ON CORE 0',
        on
          ? 'Dependency-respecting batches fan out across worker cores — the same frame in a fraction of the time.'
          : 'Every job runs back-to-back on the main thread while the workers sit empty and the budget is blown.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${on ? 'Job system' : 'Single thread'} · ${frameMs.toFixed(1)}ms · ${speedup.toFixed(1)}× · util ${util.toFixed(0)}% · ${activeCores} core${activeCores === 1 ? '' : 's'}`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 27: DYNAMIC RESOLUTION SCALING (GPU frame-time feedback controller)
   ============================================================================ */
// GPU time = fixed geometry/setup + pixel work. Pixel work scales with the number
// of shaded pixels, i.e. renderScale². VFX waves add heavy overdraw (extra pixel
// work). The controller measures last frame's GPU time and solves for the scale
// that lands on the target: s' = s * sqrt((target - fixed) / (frame - fixed)),
// dropping fast under pressure and recovering slowly once there is headroom.
const DR_FIXED_MS = 3.5;
const DR_BASE_PIX_MS = 5.5;
const DR_VFX_PIX_MS = 17;
const DR_TARGET_MS = 14.4;
const DR_PERIOD_S = 6;
const DR_HIST = 240;
const DR_MAXP = 1000;
const DR_OW = 384;
const DR_OH = 216;
const DR_FIXED_DT = 1 / 60;

const DynamicResLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, minScale: params.minScale ?? 65, vfx: params.vfx ?? 130, xray, onReadout });
  propsRef.current = { enabled, minScale: params.minScale ?? 65, vfx: params.vfx ?? 130, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const off = document.createElement('canvas');
    off.width = DR_OW;
    off.height = DR_OH;
    const octx = off.getContext('2d');
    if (!octx) return;

    const px = new Float32Array(DR_MAXP);
    const py = new Float32Array(DR_MAXP);
    const pvx = new Float32Array(DR_MAXP);
    const pvy = new Float32Array(DR_MAXP);
    const plife = new Float32Array(DR_MAXP);
    const pmax = new Float32Array(DR_MAXP);
    const psize = new Float32Array(DR_MAXP);
    let pHead = 0;
    let spawnAcc = 0;

    const msHist: number[] = [];
    const scaleHist: number[] = [];
    let scale = 1;
    let acc = 0;
    let time = 0;
    let spikeLeft = 0;
    let flashSpike = 0;
    let frameMs = 9;
    let smMs = 9;
    let smScale = 1;
    let wave = 0;
    let tick = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();
    const spikeBtn = { x: 18, y: 0, w: 196, h: 28 };

    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx >= spikeBtn.x && mx <= spikeBtn.x + spikeBtn.w && my >= spikeBtn.y && my <= spikeBtn.y + spikeBtn.h) {
        spikeLeft = 2.4;
        flashSpike = performance.now();
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    const spawn = (n: number, ex: number, ey: number, power: number) => {
      for (let k = 0; k < n; k++) {
        const i = pHead;
        pHead = (pHead + 1) % DR_MAXP;
        const a = Math.random() * Math.PI * 2;
        const sp = (30 + Math.random() * 120) * power;
        px[i] = ex + (Math.random() - 0.5) * 16;
        py[i] = ey + (Math.random() - 0.5) * 10;
        pvx[i] = Math.cos(a) * sp;
        pvy[i] = Math.sin(a) * sp * 0.7 - 22;
        pmax[i] = 0.5 + Math.random() * 0.9;
        plife[i] = pmax[i];
        psize[i] = 2.5 + Math.random() * 5;
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      spikeLeft = Math.max(0, spikeLeft - dt);
      const { enabled: on, minScale: minP, vfx, xray: xOn, onReadout: report } = propsRef.current;
      const minS = clampN(minP / 100, 0.5, 1);
      const vfxI = vfx / 100;

      // --- VFX wave envelope: periodic bursts + manual spike ---
      const phase = (time % DR_PERIOD_S) / DR_PERIOD_S;
      const periodic = Math.exp(-Math.pow((phase - 0.4) / 0.13, 2));
      const manual = spikeLeft > 0 ? clampN(Math.min((2.4 - spikeLeft) / 0.25, spikeLeft / 0.6), 0, 1) : 0;
      wave = Math.max(periodic, manual);

      // --- fixed-step GPU timing model + DRS controller ---
      acc += dt;
      let steps = 0;
      while (acc >= DR_FIXED_DT && steps < 4) {
        acc -= DR_FIXED_DT;
        steps += 1;
        tick += 1;
        const pix = (DR_BASE_PIX_MS + DR_VFX_PIX_MS * vfxI * wave) * scale * scale;
        const jit = (hash01(tick * 0.37 + 5) - 0.5) * 0.7;
        frameMs = DR_FIXED_MS + pix + jit;
        if (on) {
          const need = Math.sqrt(clampN((DR_TARGET_MS - DR_FIXED_MS) / Math.max(0.1, frameMs - DR_FIXED_MS), 0, 4));
          const target = clampN(scale * need, minS, 1);
          if (frameMs > 15.4 || scale < minS) {
            scale += (target - scale) * (1 - Math.exp(-14 * DR_FIXED_DT));
          } else if (frameMs < 13.6 && target > scale) {
            scale = Math.min(target, scale + 0.38 * DR_FIXED_DT);
          }
          scale = clampN(scale, minS, 1);
        } else {
          scale += (1 - scale) * (1 - Math.exp(-14 * DR_FIXED_DT));
        }
        msHist.push(frameMs);
        scaleHist.push(scale);
        if (msHist.length > DR_HIST) {
          msHist.shift();
          scaleHist.shift();
        }
      }
      const ks = 1 - Math.exp(-12 * dt);
      smMs += (frameMs - smMs) * ks;
      smScale += (scale - smScale) * ks;
      const fps = Math.min(120, 1000 / Math.max(1, smMs));
      const headroom = FRAME_BUDGET_MS - smMs;
      const iw = Math.round(1920 * smScale);
      const ih = Math.round(1080 * smScale);

      // --- particle sim ---
      spawnAcc += (30 + 1100 * wave * vfxI) * dt;
      const ex = DR_OW * (0.28 + 0.44 * hash01(Math.floor(time * 2.6)));
      const ey = DR_OH * (0.58 + 0.14 * hash01(Math.floor(time * 2.6) + 7));
      const n = Math.floor(spawnAcc);
      spawnAcc -= n;
      if (n > 0) spawn(n, ex, ey, 0.6 + 0.7 * wave);
      for (let i = 0; i < DR_MAXP; i++) {
        if (plife[i] <= 0) continue;
        plife[i] -= dt;
        pvy[i] += 60 * dt;
        pvx[i] *= 1 - 0.9 * dt;
        px[i] += pvx[i] * dt;
        py[i] += pvy[i] * dt;
      }

      // --- render scene at the INTERNAL resolution (scaled region of the offscreen) ---
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.clearRect(0, 0, DR_OW, DR_OH);
      octx.setTransform(smScale, 0, 0, smScale, 0, 0);
      const sky = octx.createLinearGradient(0, 0, 0, DR_OH * 0.62);
      sky.addColorStop(0, '#0a0c1c');
      sky.addColorStop(1, `rgb(${60 + Math.round(120 * wave)},${34 + Math.round(40 * wave)},${50})`);
      octx.fillStyle = sky;
      octx.fillRect(0, 0, DR_OW, DR_OH);
      octx.fillStyle = '#10131f';
      octx.beginPath();
      octx.moveTo(0, DR_OH * 0.62);
      for (let x = 0; x <= DR_OW; x += 16) {
        octx.lineTo(x, DR_OH * 0.55 - 14 * Math.abs(Math.sin(x * 0.03 + 1)) - 6 * Math.sin(x * 0.11));
      }
      octx.lineTo(DR_OW, DR_OH * 0.62);
      octx.closePath();
      octx.fill();
      octx.fillStyle = '#171a26';
      octx.fillRect(0, DR_OH * 0.62, DR_OW, DR_OH * 0.38);
      octx.strokeStyle = 'rgba(120,130,170,0.22)';
      octx.lineWidth = 1;
      for (let g = 0; g < 8; g++) {
        const gy = DR_OH * 0.62 + (g * g) * 1.3 + g * 3;
        octx.beginPath();
        octx.moveTo(0, gy);
        octx.lineTo(DR_OW, gy);
        octx.stroke();
      }
      for (let g = -6; g <= 6; g++) {
        octx.beginPath();
        octx.moveTo(DR_OW / 2 + g * 8, DR_OH * 0.62);
        octx.lineTo(DR_OW / 2 + g * 70, DR_OH);
        octx.stroke();
      }
      // hero silhouette + sharp detail (shows resolution loss)
      octx.fillStyle = '#e4e4ea';
      octx.fillRect(DR_OW / 2 - 6, DR_OH * 0.62 - 26, 12, 26);
      octx.fillStyle = '#f45b7a';
      octx.fillRect(DR_OW / 2 - 6, DR_OH * 0.62 - 26, 12, 3);
      octx.strokeStyle = '#ffffff';
      octx.lineWidth = 1;
      for (let k = 0; k < 6; k++) {
        octx.beginPath();
        octx.moveTo(DR_OW / 2 - 6, DR_OH * 0.62 - 22 + k * 4);
        octx.lineTo(DR_OW / 2 + 6, DR_OH * 0.62 - 22 + k * 4);
        octx.stroke();
      }
      // particles: additive blend = real overdraw
      octx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < DR_MAXP; i++) {
        if (plife[i] <= 0) continue;
        const t = 1 - plife[i] / pmax[i];
        const r = 255;
        const g = Math.round(220 - 170 * t);
        const b = Math.round(150 - 140 * t);
        octx.fillStyle = `rgba(${r},${g},${b},${(1 - t) * 0.5})`;
        const sz = psize[i] * (1 + t * 1.2);
        octx.fillRect(px[i] - sz / 2, py[i] - sz / 2, sz, sz);
      }
      octx.globalCompositeOperation = 'source-over';
      octx.setTransform(1, 0, 0, 1, 0, 0);

      // --- main canvas ---
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      const chartH = 92;
      const chartY = h - chartH - 18;
      const vy = 92;
      const vx = 18;
      const availH = chartY - 42 - vy - 38;
      const vw = clampN(Math.min(w * 0.56, availH * (16 / 9)), 240, 680);
      const vh = vw * (9 / 16);
      ctx.fillStyle = '#000000';
      ctx.fillRect(vx, vy, vw, vh);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'low';
      const srcW = Math.max(2, Math.floor(DR_OW * smScale));
      const srcH = Math.max(2, Math.floor(DR_OH * smScale));
      ctx.drawImage(off, 0, 0, srcW, srcH, vx, vy, vw, vh);
      ctx.strokeStyle = '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(vx, vy, vw, vh);
      ctx.fillStyle = 'rgba(9,9,12,0.78)';
      ctx.fillRect(vx + 8, vy + 8, 196, 20);
      ctx.fillStyle = wave > 0.35 ? '#fbbf24' : '#c9c7d0';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(`VFX LOAD ${(wave * vfxI * 100).toFixed(0)}% · ${iw}×${ih}`, vx + 14, vy + 22);

      // spike button
      spikeBtn.y = vy + vh + 10;
      drawLabButton(ctx, spikeBtn, 'TRIGGER VFX SPIKE', performance.now() - flashSpike < 180);
      ctx.fillStyle = '#9896a0';
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillText(
        `next wave in ${((1 - phase + 0.4) % 1 * DR_PERIOD_S).toFixed(1)}s`,
        spikeBtn.x + spikeBtn.w + 12,
        spikeBtn.y + 18
      );

      // --- right panel ---
      const rx = vx + vw + 18;
      const rw = w - 18 - rx;
      if (rw > 150) {
        const colW = (rw - 14) / 2;
        const bad = smMs > FRAME_BUDGET_MS + 0.3;
        statRow(ctx, rx, vy, colW, 'RENDER SCALE', `${(smScale * 100).toFixed(0)}%`, smScale > 0.97 ? '#60a5fa' : '#22d3ee', smScale);
        statRow(ctx, rx + colW + 14, vy, colW, 'FRAME TIME', `${smMs.toFixed(1)} ms`, bad ? '#f45b7a' : '#34d399', smMs / 40);
        statRow(ctx, rx, vy + 42, colW, 'FPS', `${fps.toFixed(0)}`, fps >= 58 ? '#34d399' : fps >= 40 ? '#f5b82e' : '#f45b7a', fps / 60);
        statRow(
          ctx,
          rx + colW + 14,
          vy + 42,
          colW,
          'GPU HEADROOM',
          `${headroom >= 0 ? '+' : ''}${headroom.toFixed(1)} ms`,
          headroom >= 0 ? '#34d399' : '#f45b7a',
          clampN(headroom / FRAME_BUDGET_MS, 0, 1)
        );
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('INTERNAL RESOLUTION', rx, vy + 100);
        ctx.fillStyle = '#e4e4ea';
        ctx.font = '700 15px "JetBrains Mono", monospace';
        ctx.fillText(`${iw}×${ih} → 1080p`, rx, vy + 120);
        if (xOn) {
          const gw = Math.min(rw, 210);
          const gh = gw * (9 / 16);
          const gy = vy + 134;
          ctx.fillStyle = '#0f0f14';
          ctx.fillRect(rx, gy, gw, gh);
          ctx.strokeStyle = '#3a3a4a';
          ctx.lineWidth = 1;
          ctx.strokeRect(rx + 0.5, gy + 0.5, gw - 1, gh - 1);
          const iwp = gw * smScale;
          const ihp = gh * smScale;
          ctx.fillStyle = 'rgba(34,211,238,0.22)';
          ctx.fillRect(rx, gy, iwp, ihp);
          ctx.strokeStyle = 'rgba(34,211,238,0.35)';
          ctx.beginPath();
          const cell = gw / 48;
          for (let gx2 = cell; gx2 < iwp; gx2 += cell) {
            ctx.moveTo(rx + gx2, gy);
            ctx.lineTo(rx + gx2, gy + ihp);
          }
          for (let gy2 = cell; gy2 < ihp; gy2 += cell) {
            ctx.moveTo(rx, gy + gy2);
            ctx.lineTo(rx + iwp, gy + gy2);
          }
          ctx.stroke();
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(rx + 0.5, gy + 0.5, iwp, ihp);
          ctx.fillStyle = '#6b6b76';
          ctx.font = '500 9px "JetBrains Mono", monospace';
          ctx.fillText('1920×1080 OUTPUT', rx + 4, gy + gh - 5);
          ctx.fillStyle = '#9896a0';
          ctx.fillText(`${(smScale * smScale * 100).toFixed(0)}% OF PIXELS SHADED`, rx, gy + gh + 14);
        }
      }

      // --- history chart ---
      const cw = w - 36;
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText(xOn ? 'FRAME TIME (ms)  vs  RENDER SCALE (%)' : 'GPU FRAME TIME (ms) · DASHED = 60 FPS', 18, chartY - 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = smMs > FRAME_BUDGET_MS + 0.3 ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`${smMs.toFixed(1)}ms · ${fps.toFixed(0)} FPS · ${(smScale * 100).toFixed(0)}%`, w - 18, chartY - 8);
      ctx.textAlign = 'left';
      if (!xOn) {
        drawFrameStrip(ctx, 18, chartY, cw, chartH, msHist, [], 40, DR_HIST, false);
      } else {
        ctx.fillStyle = '#0f0f14';
        ctx.fillRect(18, chartY, cw, chartH);
        ctx.strokeStyle = '#282834';
        ctx.lineWidth = 1;
        ctx.strokeRect(18.5, chartY + 0.5, cw - 1, chartH - 1);
        const yMs = (ms: number) => chartY + chartH - (Math.min(ms, 40) / 40) * chartH;
        const yBudget = yMs(FRAME_BUDGET_MS);
        ctx.strokeStyle = '#34d399';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(18, yBudget);
        ctx.lineTo(18 + cw, yBudget);
        ctx.stroke();
        ctx.setLineDash([]);
        const stepX = cw / (DR_HIST - 1);
        const x0 = 18 + (DR_HIST - msHist.length) * stepX;
        ctx.strokeStyle = '#f5b82e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        msHist.forEach((v, i) => {
          const x = x0 + i * stepX;
          if (i === 0) ctx.moveTo(x, yMs(v));
          else ctx.lineTo(x, yMs(v));
        });
        ctx.stroke();
        // render scale trace: 40%..100% mapped over the chart height
        const yScale = (s: number) => chartY + chartH - ((clampN(s, 0.4, 1) - 0.4) / 0.6) * chartH;
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        scaleHist.forEach((v, i) => {
          const x = x0 + i * stepX;
          if (i === 0) ctx.moveTo(x, yScale(v));
          else ctx.lineTo(x, yScale(v));
        });
        ctx.stroke();
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillStyle = '#f5b82e';
        ctx.fillText('— FRAME TIME (0–40ms)', 26, chartY + 12);
        ctx.fillStyle = '#22d3ee';
        ctx.fillText('— RENDER SCALE (40–100%)', 26, chartY + 24);
        ctx.fillStyle = '#34d399';
        ctx.fillText('16.6ms', 18 + cw - 46, yBudget - 4);
      }

      drawLabHeader(
        ctx,
        'SCENE · VFX STORM',
        on ? `DYNAMIC RESOLUTION · ${(smScale * 100).toFixed(0)}% INTERNAL` : 'LOCKED 100% NATIVE RESOLUTION',
        on
          ? 'GPU time is measured every frame; resolution drops during bursts and recovers when headroom returns.'
          : 'Every VFX wave piles on overdraw at full resolution — frame time blows past the 16.6ms budget.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${on ? 'DRS' : 'Native'} · ${(smScale * 100).toFixed(0)}% (${iw}×${ih}) · ${smMs.toFixed(1)}ms · ${fps.toFixed(0)}fps · headroom ${headroom.toFixed(1)}ms`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 28: VARIABLE RATE SHADING (per-tile shading-rate image)
   ============================================================================ */
// A 320x200 scene is rendered at full rate, then split into a 16x10 grid of 20px
// tiles. Each tile's REAL luminance gradient magnitude (mean |dL/dx|+|dL/dy|) is
// measured from the pixels, blended with a gaze/focal weight, and mapped to a
// shading rate: 1x1 (every pixel), 2x2 (1 shade per 4 pixels) or 4x4 (1 per 16).
// The displayed image reuses one shaded sample per rate block, exactly like
// hardware VRS — and fragment invocations are counted from the real tile rates.
const VR_COLS = 16;
const VR_ROWS = 10;
const VR_TP = 20;
const VR_W = VR_COLS * VR_TP;
const VR_H = VR_ROWS * VR_TP;
const VR_VERT_MS = 1.2;
const VR_FRAG_MS = 19.8;
const VR_VRS_MS = 0.5; // shading-rate image pass
const VR_FRAC = [1, 0.25, 0.0625];
const VR_RATE_COL = ['#f43f5e', '#f59e0b', '#22d3ee'];
const VR_RATE_LABEL = ['1×1', '2×2', '4×4'];

const vrDrawScene = (c: CanvasRenderingContext2D, t: number) => {
  // sky + soft haze (smooth)
  const sky = c.createLinearGradient(0, 0, 0, VR_H * 0.6);
  sky.addColorStop(0, '#080b18');
  sky.addColorStop(0.7, '#1a2442');
  sky.addColorStop(1, '#2a3558');
  c.fillStyle = sky;
  c.fillRect(0, 0, VR_W, VR_H);
  // distant hills (soft, low contrast)
  c.fillStyle = '#121a30';
  c.beginPath();
  c.moveTo(0, 124);
  for (let x = 0; x <= VR_W; x += 10) c.lineTo(x, 104 - 12 * Math.sin(x * 0.021 + 0.8) - 8 * Math.sin(x * 0.05));
  c.lineTo(VR_W, 124);
  c.closePath();
  c.fill();
  // ground
  const gr = c.createLinearGradient(0, 118, 0, VR_H);
  gr.addColorStop(0, '#16202e');
  gr.addColorStop(1, '#0a0e16');
  c.fillStyle = gr;
  c.fillRect(0, 118, VR_W, VR_H - 118);
  // mid-ring buildings with window grids (medium gradients)
  const blds = [
    [58, 78, 30, 46],
    [92, 90, 24, 34],
    [214, 86, 26, 38],
    [244, 72, 32, 52],
  ];
  blds.forEach((b, bi) => {
    c.fillStyle = '#222b44';
    c.fillRect(b[0], b[1], b[2], b[3]);
    for (let wy = b[1] + 4; wy < b[1] + b[3] - 4; wy += 7) {
      for (let wx = b[0] + 4; wx < b[0] + b[2] - 4; wx += 7) {
        const lit = hash01(bi * 40 + wx * 0.7 + wy * 1.3 + Math.floor(t * 0.4)) > 0.45;
        c.fillStyle = lit ? '#e9c46a' : '#2f3a58';
        c.fillRect(wx, wy, 3, 4);
      }
    }
  });
  // vignette / dark fog over the periphery
  const vg = c.createRadialGradient(VR_W / 2, VR_H * 0.55, 30, VR_W / 2, VR_H * 0.55, VR_W * 0.62);
  vg.addColorStop(0, 'rgba(3,4,10,0)');
  vg.addColorStop(0.55, 'rgba(3,4,10,0.55)');
  vg.addColorStop(1, 'rgba(3,4,10,0.96)');
  c.fillStyle = vg;
  c.fillRect(0, 0, VR_W, VR_H);
  // focal hero (sharp, high contrast)
  const bob = Math.sin(t * 2.2) * 2;
  const hx = VR_W / 2;
  const hy = 118 + bob;
  c.fillStyle = '#ffffff';
  c.fillRect(hx - 12, hy - 30, 24, 40);
  for (let k = 0; k < 8; k++) {
    c.fillStyle = k % 2 ? '#0a0a12' : '#f4f4fb';
    c.fillRect(hx - 12, hy - 30 + k * 5, 24, 2.5);
  }
  c.fillStyle = '#f43f5e';
  c.beginPath();
  c.arc(hx, hy - 38, 9, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffffff';
  c.fillRect(hx - 5, hy - 40, 10, 3);
  c.strokeStyle = '#ffffff';
  c.lineWidth = 1;
  c.strokeRect(hx - 30 + Math.sin(t * 1.4) * 2, hy - 52, 60, 70);
  // HUD (crisp UI at the edges)
  c.fillStyle = '#ffffff';
  c.fillRect(12, 180, 72, 8);
  c.fillStyle = '#0a0a12';
  c.fillRect(13, 181, 70, 6);
  c.fillStyle = '#34d399';
  c.fillRect(13, 181, 44 + Math.sin(t) * 6, 6);
  c.fillStyle = '#ffffff';
  c.font = '700 8px monospace';
  c.fillText('HP', 12, 176);
  c.fillText('AMMO 24/90', 248, 188);
  c.strokeStyle = '#ffffff';
  c.strokeRect(266, 8, 44, 30);
  c.beginPath();
  for (let g = 1; g < 4; g++) {
    c.moveTo(266 + g * 11, 8);
    c.lineTo(266 + g * 11, 38);
  }
  for (let g = 1; g < 3; g++) {
    c.moveTo(266, 8 + g * 10);
    c.lineTo(310, 8 + g * 10);
  }
  c.stroke();
  // center crosshair
  c.beginPath();
  c.moveTo(hx - 8, 100);
  c.lineTo(hx + 8, 100);
  c.moveTo(hx, 92);
  c.lineTo(hx, 108);
  c.stroke();
};

const VariableRateLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, aggr: params.aggr ?? 75, xray, onReadout });
  propsRef.current = { enabled, aggr: params.aggr ?? 75, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const src = document.createElement('canvas');
    src.width = VR_W;
    src.height = VR_H;
    const sctx = src.getContext('2d', { willReadFrequently: true });
    const outC = document.createElement('canvas');
    outC.width = VR_W;
    outC.height = VR_H;
    const octx = outC.getContext('2d');
    if (!sctx || !octx) return;
    const outImg = octx.createImageData(VR_W, VR_H);
    const lum = new Float32Array(VR_W * VR_H);
    const tileC = new Float32Array(VR_COLS * VR_ROWS);
    const tileRate = new Uint8Array(VR_COLS * VR_ROWS);
    const smooth = { frag: 1, gpu: 21, sav: 0 };
    let time = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, aggr, xray: xOn, onReadout: report } = propsRef.current;
      const a = clampN(aggr / 100, 0, 1);

      // --- render the scene at full rate, read back the pixels ---
      vrDrawScene(sctx, time);
      const img = sctx.getImageData(0, 0, VR_W, VR_H);
      const d = img.data;
      for (let i = 0, p = 0; i < lum.length; i++, p += 4) lum[i] = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];

      // --- per-tile gradient magnitude (real image contrast) ---
      const kc = 1 - Math.exp(-10 * dt);
      for (let ty = 0; ty < VR_ROWS; ty++) {
        for (let tx = 0; tx < VR_COLS; tx++) {
          let sum = 0;
          for (let y = ty * VR_TP; y < (ty + 1) * VR_TP - 1; y++) {
            let o = y * VR_W + tx * VR_TP;
            for (let x = 0; x < VR_TP - 1; x++, o++) {
              sum += Math.abs(lum[o + 1] - lum[o]) + Math.abs(lum[o + VR_W] - lum[o]);
            }
          }
          const mean = sum / ((VR_TP - 1) * (VR_TP - 1));
          const ti = ty * VR_COLS + tx;
          tileC[ti] += (mean - tileC[ti]) * kc;
        }
      }

      // --- shading-rate image: contrast + focal weight vs aggressiveness ---
      const tFull = 0.58 * a;
      const tMed = 0.3 * a;
      let n1 = 0;
      let n2 = 0;
      let n4 = 0;
      for (let ty = 0; ty < VR_ROWS; ty++) {
        for (let tx = 0; tx < VR_COLS; tx++) {
          const ti = ty * VR_COLS + tx;
          const cN = clampN(tileC[ti] / 28, 0, 1);
          const dn = Math.hypot((tx + 0.5 - VR_COLS / 2) / (VR_COLS / 2), (ty + 0.5 - VR_ROWS * 0.58) / (VR_ROWS / 2));
          const sm = clampN((dn - 0.2) / 0.8, 0, 1);
          const focal = 1 - sm * sm * (3 - 2 * sm);
          const p = Math.max(cN, focal * 0.95);
          let r = 2;
          if (!on || p >= tFull) r = 0;
          else if (p >= tMed) r = 1;
          tileRate[ti] = r;
          if (r === 0) n1++;
          else if (r === 1) n2++;
          else n4++;
        }
      }
      const tiles = VR_COLS * VR_ROWS;
      const fragFrac = (n1 * VR_FRAC[0] + n2 * VR_FRAC[1] + n4 * VR_FRAC[2]) / tiles;
      const savings = (1 - fragFrac) * 100;
      const gpuMs = VR_VERT_MS + VR_FRAG_MS * fragFrac + (on ? VR_VRS_MS : 0);
      const ks = 1 - Math.exp(-10 * dt);
      smooth.frag += (fragFrac - smooth.frag) * ks;
      smooth.gpu += (gpuMs - smooth.gpu) * ks;
      smooth.sav += (savings - smooth.sav) * ks;

      // --- apply the rate: one shaded sample reused across each rate block ---
      const od = outImg.data;
      for (let ty = 0; ty < VR_ROWS; ty++) {
        for (let tx = 0; tx < VR_COLS; tx++) {
          const rate = 1 << tileRate[ty * VR_COLS + tx];
          for (let y = ty * VR_TP; y < (ty + 1) * VR_TP; y++) {
            const sy = ty * VR_TP + Math.floor((y - ty * VR_TP) / rate) * rate + (rate >> 1);
            for (let x = tx * VR_TP; x < (tx + 1) * VR_TP; x++) {
              const sx = tx * VR_TP + Math.floor((x - tx * VR_TP) / rate) * rate + (rate >> 1);
              const o = (y * VR_W + x) * 4;
              const so = (Math.min(VR_H - 1, sy) * VR_W + Math.min(VR_W - 1, sx)) * 4;
              od[o] = d[so];
              od[o + 1] = d[so + 1];
              od[o + 2] = d[so + 2];
              od[o + 3] = 255;
            }
          }
        }
      }
      octx.putImageData(outImg, 0, 0);

      // --- draw ---
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);
      const vx = 18;
      const vy = 92;
      const availH = h - vy - 56;
      const vw = clampN(Math.min(w * 0.58, availH * (VR_W / VR_H)), 260, 720);
      const vh = vw * (VR_H / VR_W);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(outC, vx, vy, vw, vh);
      const tw = vw / VR_COLS;
      const th = vh / VR_ROWS;
      if (xOn) {
        for (let ty = 0; ty < VR_ROWS; ty++) {
          for (let tx = 0; tx < VR_COLS; tx++) {
            const r = tileRate[ty * VR_COLS + tx];
            ctx.fillStyle = VR_RATE_COL[r];
            ctx.globalAlpha = 0.36;
            ctx.fillRect(vx + tx * tw, vy + ty * th, tw, th);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = VR_RATE_COL[r];
            ctx.lineWidth = 1;
            ctx.strokeRect(vx + tx * tw + 0.5, vy + ty * th + 0.5, tw - 1, th - 1);
            if (r > 0) {
              // visualize the coarse sample blocks inside the tile
              const cells = r === 1 ? 10 : 5; // rate blocks across one 20px tile
              ctx.strokeStyle = 'rgba(255,255,255,0.14)';
              ctx.beginPath();
              for (let g = 1; g < cells; g++) {
                ctx.moveTo(vx + tx * tw + (g / cells) * tw, vy + ty * th);
                ctx.lineTo(vx + tx * tw + (g / cells) * tw, vy + (ty + 1) * th);
                ctx.moveTo(vx + tx * tw, vy + ty * th + (g / cells) * th);
                ctx.lineTo(vx + (tx + 1) * tw, vy + ty * th + (g / cells) * th);
              }
              ctx.stroke();
            }
            if (tw >= 26) {
              ctx.fillStyle = '#ffffff';
              ctx.font = '700 9px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.fillText(VR_RATE_LABEL[r], vx + tx * tw + tw / 2, vy + ty * th + th / 2 + 3);
              ctx.textAlign = 'left';
            }
          }
        }
      }
      ctx.strokeStyle = '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(vx, vy, vw, vh);
      ctx.fillStyle = 'rgba(9,9,12,0.78)';
      ctx.fillRect(vx + 8, vy + 8, 206, 20);
      ctx.fillStyle = '#c9c7d0';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(on ? `VRS ON · ${VR_COLS}×${VR_ROWS} RATE TILES` : `VRS OFF · ALL ${tiles} TILES 1×1`, vx + 14, vy + 22);

      // legend under the viewport
      let lx = vx;
      const ly = vy + vh + 14;
      VR_RATE_LABEL.forEach((lab, r) => {
        ctx.fillStyle = VR_RATE_COL[r];
        ctx.fillRect(lx, ly, 10, 10);
        ctx.fillStyle = '#c9c7d0';
        ctx.font = '700 9px "Silkscreen", monospace';
        const txt = `${lab} · ${r === 0 ? 'FULL RATE' : r === 1 ? '¼ INVOCATIONS' : '1/16 INVOCATIONS'}`;
        ctx.fillText(txt, lx + 15, ly + 9);
        lx += 15 + ctx.measureText(txt).width + 18;
      });

      // --- right panel ---
      const rx = vx + vw + 18;
      const rw = w - 18 - rx;
      if (rw > 150) {
        const colW = (rw - 14) / 2;
        const gpuCol = smooth.gpu > FRAME_BUDGET_MS ? '#f45b7a' : '#34d399';
        statRow(ctx, rx, vy, colW, 'FRAGMENT SAVINGS', `${smooth.sav.toFixed(0)}%`, smooth.sav > 30 ? '#34d399' : '#9896a0', smooth.sav / 100);
        statRow(ctx, rx + colW + 14, vy, colW, 'GPU TIME', `${smooth.gpu.toFixed(1)} ms`, gpuCol, smooth.gpu / 30);
        const bar = (y: number, label: string, count: number, col: string) => {
          ctx.fillStyle = col;
          ctx.fillRect(rx, y + 2, 10, 10);
          ctx.fillStyle = '#9896a0';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(label, rx + 16, y + 11);
          ctx.textAlign = 'right';
          ctx.fillStyle = '#e4e4ea';
          ctx.font = '700 13px "JetBrains Mono", monospace';
          ctx.fillText(`${count}`, rx + rw, y + 12);
          ctx.textAlign = 'left';
          ctx.fillStyle = '#14141b';
          ctx.fillRect(rx, y + 18, rw, 6);
          ctx.fillStyle = col;
          ctx.fillRect(rx, y + 18, (rw * count) / tiles, 6);
        };
        bar(vy + 52, '1×1 TILES', n1, VR_RATE_COL[0]);
        bar(vy + 86, '2×2 TILES', n2, VR_RATE_COL[1]);
        bar(vy + 120, '4×4 TILES', n4, VR_RATE_COL[2]);
        // GPU time bar vs budget
        const by = vy + 168;
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('GPU FRAME TIME', rx, by + 10);
        const axis = 30;
        ctx.fillStyle = '#14141b';
        ctx.fillRect(rx, by + 16, rw, 22);
        const segV = (VR_VERT_MS / axis) * rw;
        const segF = ((VR_FRAG_MS * smooth.frag) / axis) * rw;
        ctx.fillStyle = '#6b6b76';
        ctx.fillRect(rx, by + 16, segV, 22);
        ctx.fillStyle = on ? '#3b82f6' : '#f45b7a';
        ctx.fillRect(rx + segV, by + 16, segF, 22);
        if (on) {
          ctx.fillStyle = '#22d3ee';
          ctx.fillRect(rx + segV + segF, by + 16, (VR_VRS_MS / axis) * rw, 22);
        }
        ctx.strokeStyle = '#282834';
        ctx.strokeRect(rx + 0.5, by + 16.5, rw - 1, 21);
        const bx = rx + (FRAME_BUDGET_MS / axis) * rw;
        ctx.strokeStyle = '#ffffff';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(bx, by + 12);
        ctx.lineTo(bx, by + 42);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#6b6b76';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillText(`FRAGMENT ${(VR_FRAG_MS * smooth.frag).toFixed(1)}ms · ${(smooth.frag * 100).toFixed(0)}% INVOCATIONS`, rx, by + 54);
      }

      drawLabHeader(
        ctx,
        'SCENE · SHADING-RATE IMAGE',
        on ? 'VARIABLE RATE SHADING · SHADE LESS WHERE YOU CAN’T SEE' : 'EVERY TILE SHADED AT FULL 1×1 RATE',
        on
          ? 'Sharp hero + HUD keep 1×1; smooth fog and sky at the edges drop to 2×2 and 4×4 shading.'
          : 'Smooth dark fog gets exactly the same per-pixel shading cost as the focal hero.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${on ? 'VRS' : 'Full rate'} · saves ${smooth.sav.toFixed(0)}% · 1×1 ${n1} / 2×2 ${n2} / 4×4 ${n4} · GPU ${smooth.gpu.toFixed(1)}ms`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 29: VISUAL REGRESSION TESTING (golden master pixel diff in CI)
   ============================================================================ */
// Six deterministic software-rendered test shots. Golden masters are rendered
// from the clean build; Candidates are re-rendered by "the new build" (with
// tiny driver noise, plus optional injected regressions). The CI check is a
// real per-pixel comparison: a pixel is "changed" if any channel differs by
// more than 6/255, and a shot fails when % changed exceeds the Diff Tolerance.
const VQ_W = 160;
const VQ_H = 100;
const VQ_PX = VQ_W * VQ_H;
const VQ_NAMES = ['LIGHTING', 'SHADOWS', 'HUD FONT', 'WATER', 'POST-FX', 'UI LAYOUT'];
const VQ_NOISE = [0.002, 0, 0, 0.0034, 0.0022, 0];
const VQ_REG_NAME = ['', 'SHADOW BIAS SHIFTED', 'FONT KERNING BROKEN', 'BLOOM TINT WRONG'];
const VQ_REG_SHOT = [-1, 1, 2, 4];
const VQ_PX_THRESH = 6;
const VQ_STEP_MS = 340;

const VQ_FONT: Record<string, string[]> = {
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
};
const VQ_TEXT = 'SCORE 004820';
const VQ_KERN_BAD = [0, 0, 2, -1, 0, 2, 0, 0, 2, -1, 0, 2];

const vqSmooth = (a: number, b: number, x: number) => {
  const t = clampN((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Pure per-pixel "shaders" so every capture is bit-exact and repeatable.
const vqShade = (shot: number, x: number, y: number, reg: boolean): [number, number, number] => {
  switch (shot) {
    case 0: {
      // LIGHTING: warm point light on a wall + floor + crate
      const d = Math.hypot(x - 52, y - 34);
      const I = 1 / (1 + Math.pow(d / 34, 2));
      let r = 18 + 215 * I;
      let g = 22 + 175 * I;
      let b = 38 + 105 * I;
      if (y > 72) {
        const I2 = 1 / (1 + Math.pow(Math.hypot(x - 52, (y - 72) * 2.4 + 38) / 34, 2));
        r = 14 + 120 * I2;
        g = 16 + 96 * I2;
        b = 24 + 60 * I2;
      }
      if (x >= 100 && x < 132 && y >= 50 && y < 80) {
        const top = y < 58;
        const k = top ? 1.1 : 0.7 + 0.5 * I;
        r = 128 * k;
        g = 84 * k;
        b = 44 * k;
      }
      return [r, g, b];
    }
    case 1: {
      // SHADOWS: pillar casting an elliptical shadow; "bias" shifts + detaches it
      const chk = ((Math.floor(x / 16) + Math.floor(y / 16)) & 1) * 10;
      let r = 168 + chk;
      let g = 164 + chk;
      let b = 146 + chk;
      const cx = 96 + (reg ? 5 : 0);
      const cy = 76 + (reg ? 2 : 0);
      const e = Math.hypot((x - cx) / 32, (y - cy) / 12);
      const sh = 1 - vqSmooth(0.86, 1.0, e);
      const k = 1 - 0.5 * sh * (y > 54 ? 1 : 0);
      r *= k;
      g *= k;
      b *= k;
      if (x >= 54 && x < 70 && y >= 18 && y < 72) {
        const hi = x < 58 ? 1.25 : 1;
        r = 92 * hi;
        g = 98 * hi;
        b = 112 * hi;
      }
      return [r, g, b];
    }
    case 2: {
      // HUD FONT: 5x7 bitmap text at 2x; "kerning bug" jitters glyph x offsets
      const bgk = y / VQ_H;
      let r = 14 + 10 * bgk;
      let g = 18 + 14 * bgk;
      let b = 28 + 20 * bgk;
      const adv = 12;
      const gy = Math.floor((y - 18) / 2);
      if (gy >= 0 && gy < 7) {
        for (let i = 0; i < VQ_TEXT.length; i++) {
          const ch = VQ_TEXT[i];
          const glyph = VQ_FONT[ch];
          if (!glyph) continue;
          const gx = Math.floor((x - (8 + i * adv + (reg ? VQ_KERN_BAD[i] : 0))) / 2);
          if (gx >= 0 && gx < 5 && glyph[gy][gx] === '#') {
            r = 255;
            g = 226;
            b = 120;
          }
        }
      }
      if (x >= 8 && x < 100 && y >= 62 && y < 70) {
        const edge = x === 8 || x === 99 || y === 62 || y === 69;
        const fill = x < 8 + 0.62 * 92;
        r = edge ? 230 : fill ? 52 : 20;
        g = edge ? 230 : fill ? 200 : 26;
        b = edge ? 240 : fill ? 110 : 36;
      }
      return [r, g, b];
    }
    case 3: {
      // WATER: sky, sea ripples, sun glitter
      if (y < 40) {
        const t = y / 40;
        const dSun = Math.hypot(x - 112, y - 26);
        const s = dSun < 7 ? 1 : 0.35 * Math.exp(-dSun / 14);
        return [110 + 90 * t + 120 * s, 170 + 55 * t + 90 * s, 230 + 15 * t + 20 * s];
      }
      const v = Math.sin(x * 0.33 + Math.sin(y * 0.55) * 2.2 + y * 0.8);
      const depth = (y - 40) / 60;
      let r = 18 + 14 * v + 10 * depth;
      let g = 86 + 24 * v - 30 * depth;
      let b = 140 + 26 * v - 30 * depth;
      const gl = Math.exp(-Math.pow((x - 112) / (10 + (y - 40) * 0.5), 2)) * (v > 0.78 ? 1 : 0);
      r += 180 * gl;
      g += 170 * gl;
      b += 120 * gl;
      return [r, g, b];
    }
    case 4: {
      // POST-FX: HDR lamps + bloom tint
      const vg = 1 - 0.55 * Math.hypot((x - 80) / 110, (y - 50) / 70);
      let r = 10 + 8 * vg;
      let g = 12 + 9 * vg;
      let b = 22 + 14 * vg;
      const lamps = [
        [46, 46],
        [112, 58],
      ];
      const tint = reg ? [0.3, 0.92, 1.0] : [1.0, 0.78, 0.46];
      for (const [lx, ly] of lamps) {
        const dd = Math.hypot(x - lx, y - ly);
        const bloom = Math.exp(-Math.pow(dd / 10, 2)) * 110;
        r += bloom * tint[0];
        g += bloom * tint[1];
        b += bloom * tint[2];
        if (dd < 4.5) {
          r = 255;
          g = 252;
          b = 240;
        }
      }
      return [r, g, b];
    }
    default: {
      // UI LAYOUT: top bar, three buttons, list rows
      let r = 18;
      let g = 18;
      let b = 26;
      if (y < 14) {
        r = 40;
        g = 44;
        b = 64;
      }
      const btn = [
        [14, 40, 50, 18, 59, 130, 246],
        [72, 40, 50, 18, 52, 211, 153],
        [130, 40, 20, 18, 245, 158, 11],
      ];
      for (const bb of btn) {
        if (x >= bb[0] && x < bb[0] + bb[2] && y >= bb[1] && y < bb[1] + bb[3]) {
          r = bb[4];
          g = bb[5];
          b = bb[6];
        }
      }
      for (let row = 0; row < 3; row++) {
        const ry = 66 + row * 10;
        if (y >= ry && y < ry + 7 && x >= 14 && x < 146) {
          const alt = row % 2 ? 34 : 44;
          r = alt;
          g = alt + 4;
          b = alt + 18;
          if (x >= 18 && x < 18 + 30 + row * 14 && y >= ry + 2 && y < ry + 5) {
            r = 200;
            g = 204;
            b = 220;
          }
        }
      }
      return [r, g, b];
    }
  }
};

const vqRender = (shot: number, reg: boolean, candidate: boolean): Uint8ClampedArray => {
  const out = new Uint8ClampedArray(VQ_PX * 4);
  for (let y = 0; y < VQ_H; y++) {
    for (let x = 0; x < VQ_W; x++) {
      const i = y * VQ_W + x;
      let [r, g, b] = vqShade(shot, x, y, candidate && reg);
      if (candidate && hash01(i * 1.37 + shot * 911.7) < VQ_NOISE[shot]) {
        r += 16;
        g += 16;
        b += 16;
      }
      const o = i * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = 255;
    }
  }
  return out;
};

interface VqShot {
  golden: HTMLCanvasElement;
  cand: HTMLCanvasElement;
  diff: HTMLCanvasElement;
  pct: number; // % of pixels changed
  maxDelta: number; // max channel delta, 0..255
}

const vqCanvas = (data: Uint8ClampedArray): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = VQ_W;
  c.height = VQ_H;
  const cx = c.getContext('2d');
  if (cx) {
    const img = cx.createImageData(VQ_W, VQ_H);
    img.data.set(data);
    cx.putImageData(img, 0, 0);
  }
  return c;
};

const vqCompare = (shot: number, reg: boolean, goldenData: Uint8ClampedArray): VqShot => {
  const cand = vqRender(shot, reg, true);
  const diff = new Uint8ClampedArray(VQ_PX * 4);
  let changed = 0;
  let maxDelta = 0;
  for (let i = 0; i < VQ_PX; i++) {
    const o = i * 4;
    const m = Math.max(
      Math.abs(goldenData[o] - cand[o]),
      Math.abs(goldenData[o + 1] - cand[o + 1]),
      Math.abs(goldenData[o + 2] - cand[o + 2])
    );
    if (m > VQ_PX_THRESH) changed += 1;
    if (m > maxDelta) maxDelta = m;
    const v = Math.min(255, m * 10); // amplified |G − C| × 10
    diff[o] = v;
    diff[o + 1] = 0;
    diff[o + 2] = v * 0.9;
    diff[o + 3] = 255;
  }
  return {
    golden: vqCanvas(goldenData),
    cand: vqCanvas(cand),
    diff: vqCanvas(diff),
    pct: (changed / VQ_PX) * 100,
    maxDelta,
  };
};

const VisualQaLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, tol: params.tol ?? 0.5, xray, onReadout });
  propsRef.current = { enabled, tol: params.tol ?? 0.5, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const goldenData = VQ_NAMES.map((_, i) => vqRender(i, false, false));
    let regStage = 0;
    let shots: VqShot[] = VQ_NAMES.map((_, i) => vqCompare(i, false, goldenData[i]));
    let selected = 1;
    let runStart = performance.now();
    let flashRun = 0;
    let flashInject = 0;
    let frame = 0;
    let rafId = 0;
    const runBtn = { x: 18, y: 88, w: 150, h: 28 };
    const injBtn = { x: 178, y: 88, w: 214, h: 28 };
    let hits: Array<{ x: number; y: number; w: number; h: number }> = [];

    const regressedShots = () => {
      const s = new Set<number>();
      for (let k = 1; k <= regStage; k++) s.add(VQ_REG_SHOT[k]);
      return s;
    };
    const rebuild = () => {
      const regs = regressedShots();
      shots = VQ_NAMES.map((_, i) => vqCompare(i, regs.has(i), goldenData[i]));
    };
    const inRect = (r: { x: number; y: number; w: number; h: number }, mx: number, my: number) =>
      mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const now = performance.now();
      if (inRect(runBtn, mx, my)) {
        flashRun = now;
        runStart = now;
      } else if (inRect(injBtn, mx, my)) {
        flashInject = now;
        regStage = (regStage + 1) % 4;
        rebuild();
        if (regStage > 0) selected = VQ_REG_SHOT[regStage];
        runStart = now; // a new commit triggers a fresh CI run
      } else {
        for (let i = 0; i < hits.length; i++) {
          if (inRect(hits[i], mx, my)) selected = i;
        }
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    const loop = (now: number) => {
      const { enabled: on, tol, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- CI run progress + verdicts (derived live from the pixel diff) ---
      const revealed = Math.floor((now - runStart) / VQ_STEP_MS);
      const running = revealed < shots.length;
      const status = shots.map((s, i) => {
        if (i >= revealed) return i === revealed ? 'RUN' : 'WAIT';
        if (!on) return 'SKIP';
        return s.pct > tol ? 'FAIL' : 'PASS';
      });
      const checked = status.filter((s) => s === 'PASS' || s === 'FAIL').length;
      const fails = status.filter((s) => s === 'FAIL').length;
      const passes = status.filter((s) => s === 'PASS').length;
      const maxPct = Math.max(...shots.map((s) => s.pct));
      const shipped = on ? 0 : shots.filter((s) => s.pct > tol).length;
      const suiteFail = on && fails > 0;

      // --- buttons ---
      drawLabButton(ctx, runBtn, 'RUN CI SUITE', now - flashRun < 180);
      drawLabButton(ctx, injBtn, regStage === 0 ? 'INJECT REGRESSION' : `INJECT REGRESSION (${regStage}/3)`, now - flashInject < 180);
      ctx.font = '700 11px "JetBrains Mono", monospace';
      const chipX = injBtn.x + injBtn.w + 16;
      const chip = !on
        ? 'CI: VISUAL CHECKS DISABLED'
        : running
          ? `CI RUNNING… ${Math.min(shots.length, revealed)}/${shots.length}`
          : suiteFail
            ? `${passes} PASS · ${fails} FAIL`
            : `${passes} PASS · 0 FAIL`;
      ctx.fillStyle = !on ? '#f5b82e' : running ? '#9896a0' : suiteFail ? '#f45b7a' : '#34d399';
      ctx.fillText(chip, chipX, injBtn.y + 18);

      // --- layout ---
      const bannerH = 24;
      const topY = 128;
      const bannerY = topY;
      const gridY = topY + bannerH + 10;
      const leftW = Math.max(300, Math.min(w * 0.56, 640));
      const gap = 10;
      const tileW = (leftW - gap * 2) / 3;
      const imgH = tileW * (VQ_H / VQ_W);
      const tileH = imgH + 34;

      // banner
      ctx.fillStyle = '#14141b';
      ctx.fillRect(18, bannerY, w - 36, bannerH);
      if (!on && regStage > 0) {
        ctx.fillStyle = 'rgba(244,91,122,0.18)';
        ctx.fillRect(18, bannerY, w - 36, bannerH);
        ctx.fillStyle = '#f45b7a';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillText(
          running ? 'CI RUNNING WITHOUT VISUAL CHECKS…' : `⚠ SHIPPED TO PLAYERS: ${shipped} VISUAL REGRESSION${shipped === 1 ? '' : 'S'} PASSED CI UNDETECTED`,
          26,
          bannerY + 16
        );
      } else if (on && !running && suiteFail) {
        ctx.fillStyle = 'rgba(244,91,122,0.14)';
        ctx.fillRect(18, bannerY, w - 36, bannerH);
        ctx.fillStyle = '#f45b7a';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillText(`MERGE BLOCKED · ${fails} SHOT${fails === 1 ? '' : 'S'} EXCEED ${tol.toFixed(1)}% DIFF TOLERANCE`, 26, bannerY + 16);
      } else {
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillText(
          !on
            ? 'VISUAL CHECKS OFF · CI ONLY RUNS UNIT TESTS'
            : running
              ? 'COMPARING CANDIDATE SHOTS AGAINST GOLDEN MASTERS…'
              : `ALL SHOTS WITHIN ${tol.toFixed(1)}% DIFF TOLERANCE · SAFE TO MERGE`,
          26,
          bannerY + 16
        );
      }

      // --- tiles ---
      hits = [];
      shots.forEach((s, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const tx = 18 + col * (tileW + gap);
        const ty = gridY + row * (tileH + gap);
        hits.push({ x: tx, y: ty, w: tileW, h: tileH });
        const st = status[i];
        const edge =
          st === 'FAIL' ? '#f45b7a' : st === 'PASS' ? '#34d399' : st === 'RUN' ? '#3b82f6' : st === 'SKIP' ? '#f5b82e' : '#2a2a36';
        ctx.fillStyle = '#0f0f14';
        ctx.fillRect(tx, ty, tileW, tileH);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(xOn ? s.diff : s.cand, tx, ty + 18, tileW, imgH);
        ctx.strokeStyle = i === selected ? '#ffffff' : edge;
        ctx.lineWidth = i === selected ? 2 : 1.5;
        ctx.strokeRect(tx + 0.5, ty + 0.5, tileW - 1, tileH - 1);
        ctx.fillStyle = '#c9c7d0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText(VQ_NAMES[i], tx + 6, ty + 12);
        ctx.textAlign = 'right';
        ctx.fillStyle = edge;
        ctx.fillText(st === 'SKIP' ? 'UNCHECKED' : st === 'WAIT' ? 'QUEUED' : st === 'RUN' ? 'DIFFING…' : st, tx + tileW - 6, ty + 12);
        ctx.textAlign = 'left';
        const pctCol = st === 'FAIL' ? '#f45b7a' : s.pct > 0.05 ? '#f5b82e' : '#34d399';
        ctx.fillStyle = 'rgba(9,9,12,0.82)';
        ctx.fillRect(tx + 4, ty + 18 + imgH - 18, xOn ? 112 : 92, 14);
        ctx.fillStyle = pctCol;
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(
          st === 'WAIT' || st === 'RUN' ? '— % changed' : `${s.pct.toFixed(2)}% changed`,
          tx + 8,
          ty + 18 + imgH - 7
        );
        ctx.fillStyle = '#6b6b76';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillText(
          `max Δ ${((s.maxDelta / 255) * 100).toFixed(0)}% · tol ${tol.toFixed(1)}%`,
          tx + 6,
          ty + tileH - 5
        );
        if (st === 'RUN') {
          const prog = ((now - runStart) % VQ_STEP_MS) / VQ_STEP_MS;
          ctx.fillStyle = 'rgba(96,165,250,0.85)';
          ctx.fillRect(tx, ty + 18 + prog * imgH, tileW, 2);
        }
      });

      // --- zoom panel: Golden vs Candidate vs Diff ---
      const zx = 18 + leftW + 18;
      const zw = w - 18 - zx;
      if (zw > 150) {
        const sel = shots[selected];
        const stSel = status[selected];
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillText(`ZOOM · ${VQ_NAMES[selected]}`, zx, gridY + 8);
        const cause = regressedShots().has(selected)
          ? VQ_REG_NAME[VQ_REG_SHOT.indexOf(selected)]
          : VQ_NOISE[selected] > 0
            ? 'DRIVER NOISE ONLY'
            : 'IDENTICAL';
        ctx.textAlign = 'right';
        ctx.fillStyle = regressedShots().has(selected) ? '#f45b7a' : '#6b6b76';
        ctx.fillText(cause, zx + zw, gridY + 8);
        ctx.textAlign = 'left';
        const availZ = Math.max(120, h - gridY - 16 - 40 - 16);
        const ih = Math.min((availZ - 3 * 16 - 2 * 8) / 3, zw * (VQ_H / VQ_W));
        const iw = ih * (VQ_W / VQ_H);
        const labels = ['GOLDEN MASTER', 'CANDIDATE', '|GOLDEN − CANDIDATE| × 10'];
        const imgs = [sel.golden, sel.cand, sel.diff];
        imgs.forEach((im, k) => {
          const iy = gridY + 18 + k * (ih + 24);
          ctx.fillStyle = k === 2 ? '#e879f9' : '#9896a0';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(labels[k], zx, iy + 8);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(im, zx, iy + 12, iw, ih);
          ctx.strokeStyle = '#3a3a4a';
          ctx.lineWidth = 1;
          ctx.strokeRect(zx + 0.5, iy + 12.5, iw - 1, ih - 1);
          if (k === 2) {
            ctx.fillStyle = stSel === 'FAIL' ? '#f45b7a' : '#34d399';
            ctx.font = '700 12px "JetBrains Mono", monospace';
            ctx.fillText(`${sel.pct.toFixed(2)}% pixels changed`, zx + iw + 12, iy + 12 + ih / 2 - 2);
            ctx.fillStyle = '#9896a0';
            ctx.font = '500 10px "JetBrains Mono", monospace';
            ctx.fillText(`tolerance ${tol.toFixed(1)}%`, zx + iw + 12, iy + 12 + ih / 2 + 14);
          }
        });
      }

      // --- telemetry row ---
      const sY = h - 40;
      const colW = (w - 36 - 2 * 14) / 3;
      const suiteTxt = !on ? 'PASS*' : running ? 'RUNNING' : suiteFail ? 'FAIL' : 'PASS';
      statRow(ctx, 18, sY, colW, 'SUITE STATUS', suiteTxt, !on ? '#f5b82e' : suiteFail ? '#f45b7a' : running ? '#9896a0' : '#34d399');
      statRow(ctx, 18 + colW + 14, sY, colW, 'FAILING SHOTS', on ? `${fails} / ${shots.length}` : `0 / ${shots.length}`, on && fails > 0 ? '#f45b7a' : '#34d399', on ? fails / shots.length : 0);
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'MAX PIXEL Δ', `${maxPct.toFixed(2)}%`, maxPct > tol ? '#f45b7a' : '#34d399', maxPct / 10);

      drawLabHeader(
        ctx,
        'SCENE · CI VISUAL REGRESSION DASHBOARD',
        on ? 'PIXEL DIFF AGAINST GOLDEN MASTERS' : 'VISUAL CHECKS DISABLED · REGRESSIONS SHIP SILENTLY',
        on
          ? 'Every candidate shot is compared pixel by pixel; anything past the tolerance fails the build.'
          : 'CI is green, so injected shadow, font and bloom regressions sail straight through to players.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${on ? (running ? 'CI running' : suiteFail ? `FAIL · ${passes} pass / ${fails} fail` : `PASS · ${passes} pass`) : `Checks off · PASS* (${shipped} shipped)`} · max Δ ${maxPct.toFixed(2)}% · checked ${checked}/${shots.length}`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 30: INDIRECT DRAWS (MultiDrawIndexedIndirect vs N CPU DrawIndexed calls)
   ============================================================================ */
// Direct: the CPU validates + records one DrawIndexed packet per mesh bucket
// every frame (cost grows linearly with N). Indirect: draw arguments live in a
// contiguous GPU buffer (DrawIndexedIndirectCommand, 5 x u32 = 20 bytes) and the
// CPU records ONE MultiDrawIndexedIndirect(count = N). Culled buckets simply have
// instanceCount = 0, so the GPU skips them without any CPU involvement.
const ID_MAX = 200;
const ID_COLORS = ['#3b82f6', '#34d399', '#f59e0b', '#e879f9', '#22d3ee'];
const ID_TYPE_NAMES = ['CRATE', 'ROCK', 'TREE', 'HOUSE', 'TOWER'];
const ID_INDEX_COUNT = [36, 96, 240, 576, 1200];
const ID_FIRST_INDEX = [0, 36, 132, 372, 948];
const ID_BASE_VERTEX = [0, 24, 88, 248, 632];
const ID_PACKET_BYTES = 64; // DrawIndexed packet + pipeline/descriptor state in the CPU command buffer
const ID_ARGS_BYTES = 20; // DrawIndexedIndirectCommand
const ID_TYPE = Array.from({ length: ID_MAX }, (_, i) => Math.min(4, Math.floor(hash01(i * 3.7 + 1) * 5)));
const ID_INST = Array.from({ length: ID_MAX }, (_, i) => 6 + Math.floor(hash01(i * 1.3 + 5) * 58));
const idHex = (v: number) => v.toString(16).toUpperCase().padStart(4, '0');

const IndirectDrawsLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, n: params.buckets ?? 90, xray, onReadout });
  propsRef.current = { enabled, n: params.buckets ?? 90, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const instCount = new Uint16Array(ID_MAX);
    const firstInst = new Uint32Array(ID_MAX);
    const smooth = { cpu: 19, gpu: 4, fps: 52, kb: 5.6 };
    let time = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, n: nRaw, xray: xOn, onReadout: report } = propsRef.current;
      const n = clampN(Math.round(nRaw), 1, ID_MAX);
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- camera footprint + GPU-style culling -> the real args buffer ---
      const cols = Math.ceil(Math.sqrt(n * 1.5));
      const rows = Math.ceil(n / cols);
      const cx = (cols - 1) / 2 + Math.sin(time * 0.55) * cols * 0.28;
      const cy = (rows - 1) / 2 + Math.cos(time * 0.37) * rows * 0.2;
      const hw = Math.max(1.2, cols * 0.34);
      const hh = Math.max(1.2, rows * 0.5);
      let running = 0;
      let visN = 0;
      let visInst = 0;
      for (let i = 0; i < n; i++) {
        const gx = i % cols;
        const gy = Math.floor(i / cols);
        const inside = ((gx - cx) / hw) ** 2 + ((gy - cy) / hh) ** 2 <= 1;
        instCount[i] = inside ? ID_INST[i] : 0;
        firstInst[i] = running;
        running += instCount[i];
        if (inside) {
          visN++;
          visInst += ID_INST[i];
        }
      }

      // --- cost model ---
      const cpuMs = on ? 0.5 + n * 0.0033 : 0.9 + n * 0.2;
      const gpuMs = 1.5 + 0.045 * n * (0.4 + 0.6 * (visN / n));
      const jitter = 1 + (hash01(frame * 0.37) - 0.5) * 0.04;
      const ks = 1 - Math.exp(-8 * dt);
      smooth.cpu += (cpuMs * jitter - smooth.cpu) * ks;
      smooth.gpu += (gpuMs - smooth.gpu) * ks;
      const fpsT = Math.min(240, 1000 / Math.max(cpuMs, gpuMs));
      smooth.fps += (fpsT - smooth.fps) * ks;
      const kbT = on ? ID_PACKET_BYTES / 1024 : (n * ID_PACKET_BYTES) / 1024;
      smooth.kb += (kbT - smooth.kb) * ks;

      // CPU recording cursor (slowed 14x so the eye can follow it)
      const cycleMs = Math.max(120, cpuMs * 14);
      const cursorFrac = ((time * 1000) / cycleMs) % 1;
      const cursor = on ? n : Math.floor(cursorFrac * n);

      // --- scene panel ---
      const sx0 = 18;
      const sy0 = 92;
      const sw = clampN(Math.min(w * 0.5, 640), 200, w - 36);
      const sh = Math.max(120, h - sy0 - 56);
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(sx0, sy0, sw, sh);
      ctx.strokeStyle = '#282834';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx0 + 0.5, sy0 + 0.5, sw - 1, sh - 1);
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx0, sy0, sw, sh);
      ctx.clip();
      const c = Math.max(6, Math.min(34, (sw - 24) / (cols + rows), (sh - 64) / ((cols + rows) * 0.5 + 1.4)));
      const ox = sx0 + sw / 2 - ((cols - rows) * c) / 2;
      const spanH = (cols + rows - 2) * c * 0.5;
      const oy = sy0 + 30 + (sh - 60 - spanH) / 2 + c;
      const proj = (gx: number, gy: number): [number, number] => [ox + (gx - gy) * c, oy + (gx + gy) * c * 0.5];
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const i = gy * cols + gx;
          if (i >= n) break;
          const [px, py] = proj(gx, gy);
          const t = ID_TYPE[i];
          const H = c * (0.35 + 0.22 * t);
          const live = instCount[i] > 0;
          if (live) {
            const col = ID_COLORS[t];
            drawIsoBox(ctx, px, py - H, c * 0.82, H, col, shadeHex(col, 0.72), shadeHex(col, 0.5));
          } else {
            drawIsoBox(ctx, px, py - H * 0.5, c * 0.82, H * 0.5, '#1a1a22', '#14141b', '#101016');
          }
          const recorded = !on && i < cursor;
          const current = !on && i === cursor;
          if (recorded || current) {
            ctx.strokeStyle = current ? '#ffffff' : 'rgba(34,211,238,0.55)';
            ctx.lineWidth = current ? 2 : 1;
            ctx.beginPath();
            ctx.moveTo(px, py - H - c * 0.41);
            ctx.lineTo(px + c * 0.82, py - H);
            ctx.lineTo(px, py - H + c * 0.41);
            ctx.lineTo(px - c * 0.82, py - H);
            ctx.closePath();
            ctx.stroke();
          } else if (on && live) {
            ctx.strokeStyle = `rgba(34,211,238,${0.18 + 0.35 * Math.max(0, Math.sin(time * 5 - gx * 0.3))})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(px, py - H - c * 0.41);
            ctx.lineTo(px + c * 0.82, py - H);
            ctx.lineTo(px, py - H + c * 0.41);
            ctx.lineTo(px - c * 0.82, py - H);
            ctx.closePath();
            ctx.stroke();
          }
          if (xOn && c >= 13) {
            ctx.fillStyle = live ? '#ffffff' : '#f45b7a';
            ctx.font = '700 8px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(live ? `${instCount[i]}` : '×', px, py - H + 3);
            ctx.textAlign = 'left';
          }
        }
      }
      // camera footprint (the GPU culling volume)
      ctx.strokeStyle = 'rgba(52,211,153,0.8)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (let k = 0; k <= 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        const [qx, qy] = proj(cx + hw * Math.cos(a), cy + hh * Math.sin(a));
        if (k === 0) ctx.moveTo(qx, qy);
        else ctx.lineTo(qx, qy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.fillStyle = 'rgba(9,9,12,0.82)';
      ctx.fillRect(sx0 + 8, sy0 + 8, 262, 20);
      ctx.fillStyle = '#c9c7d0';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(`${n} BUCKETS · ${visN} VISIBLE · ${n - visN} CULLED (0 INSTANCES)`, sx0 + 14, sy0 + 22);

      // --- right panel ---
      const rx = sx0 + sw + 16;
      const rw = w - 18 - rx;
      if (rw > 180) {
        // command buffer visualizer
        ctx.fillStyle = on ? '#22d3ee' : '#f5b82e';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText(
          on ? `GPU INDIRECT-ARGS BUFFER · ${n} × ${ID_ARGS_BYTES} B (VRAM, ${((n * ID_ARGS_BYTES) / 1024).toFixed(1)} KB)` : `CPU COMMAND BUFFER · ${n} × DrawIndexed PACKETS`,
          rx,
          sy0 + 9
        );
        const gridY = sy0 + 16;
        const cellCols = Math.max(10, Math.floor(rw / 9));
        const cs = rw / cellCols;
        const cellRows = Math.ceil(n / cellCols);
        for (let i = 0; i < n; i++) {
          const cxp = rx + (i % cellCols) * cs;
          const cyp = gridY + Math.floor(i / cellCols) * cs;
          let col = '#1a1a22';
          if (on) col = instCount[i] > 0 ? '#34d399' : '#5a2430';
          else if (i < cursor) col = '#3b82f6';
          else if (i === cursor) col = '#ffffff';
          ctx.fillStyle = col;
          ctx.fillRect(cxp + 0.5, cyp + 0.5, cs - 1, cs - 1);
        }
        const gridBottom = gridY + cellRows * cs;
        ctx.fillStyle = '#9896a0';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillText(
          on ? `CPU RECORDS 1 CALL: MultiDrawIndexedIndirect(count=${n}) → GPU walks the buffer` : `CPU LOOP: validate + record draw ${Math.min(n, cursor + 1)} / ${n} (slowed 14×)`,
          rx,
          gridBottom + 12
        );

        // CPU time bar vs budget
        const by = gridBottom + 24;
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('CPU DRAW-SUBMISSION TIME', rx, by + 8);
        const axis = 44;
        ctx.fillStyle = '#14141b';
        ctx.fillRect(rx, by + 14, rw, 18);
        ctx.fillStyle = on ? '#34d399' : smooth.cpu > FRAME_BUDGET_MS ? '#f45b7a' : '#f5b82e';
        ctx.fillRect(rx, by + 14, Math.min(rw, (smooth.cpu / axis) * rw), 18);
        ctx.strokeStyle = '#282834';
        ctx.strokeRect(rx + 0.5, by + 14.5, rw - 1, 17);
        const bx = rx + (FRAME_BUDGET_MS / axis) * rw;
        ctx.strokeStyle = '#ffffff';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(bx, by + 11);
        ctx.lineTo(bx, by + 36);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#c9c7d0';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(`${smooth.cpu.toFixed(1)} ms · 16.6 ms budget`, rx + 6, by + 27);

        // X-Ray: hex inspection of DrawIndexedIndirectCommand
        if (xOn) {
          const ty = by + 50;
          ctx.fillStyle = '#22d3ee';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(on ? 'DrawIndexedIndirectCommand[] · u32 HEX' : 'RECORDED DrawIndexed ARGS · u32 HEX', rx, ty + 8);
          ctx.fillStyle = '#6b6b76';
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.fillText('SLOT  indexCnt instCnt  firstIdx baseVtx firstIns', rx, ty + 22);
          const rowH = 13;
          const maxRows = Math.max(0, Math.floor((sy0 + sh - (ty + 30)) / rowH));
          const shown = Math.min(maxRows, n);
          const startSlot = on
            ? Math.floor(time * 3) % Math.max(1, n - shown + 1)
            : clampN(cursor - Math.floor(shown / 2), 0, Math.max(0, n - shown));
          for (let r = 0; r < shown; r++) {
            const k = startSlot + r;
            const t = ID_TYPE[k];
            const live = instCount[k] > 0;
            const ry = ty + 30 + r * rowH;
            const isCur = !on && k === cursor;
            if (isCur) {
              ctx.fillStyle = 'rgba(255,255,255,0.12)';
              ctx.fillRect(rx - 2, ry - 1, rw + 2, rowH);
            }
            ctx.fillStyle = live ? '#34d399' : '#c4455e';
            ctx.font = '500 10px "JetBrains Mono", monospace';
            const txt = `#${String(k).padStart(3, '0')}  0x${idHex(ID_INDEX_COUNT[t])}   0x${idHex(instCount[k])}   0x${idHex(ID_FIRST_INDEX[t])}   0x${idHex(ID_BASE_VERTEX[t])}   0x${idHex(firstInst[k])}`;
            ctx.fillText(txt, rx, ry + 9);
            if (rw > 400) {
              ctx.fillStyle = live ? '#6b6b76' : '#c4455e';
              ctx.fillText(live ? ID_TYPE_NAMES[t] : 'CULLED', rx + rw - 54, ry + 9);
            }
          }
        }
      }

      // --- telemetry row ---
      const sY = h - 40;
      const colW = (w - 36 - 3 * 14) / 4;
      statRow(ctx, 18, sY, colW, 'CPU API CALLS', on ? '1' : `${n}`, on ? '#34d399' : '#f5b82e', on ? 1 / n : 1);
      statRow(ctx, 18 + (colW + 14), sY, colW, 'COMMAND BUFFER', `${smooth.kb.toFixed(2)} KB`, on ? '#34d399' : '#f5b82e', smooth.kb / 13);
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'CPU TIME', `${smooth.cpu.toFixed(1)} ms`, smooth.cpu > FRAME_BUDGET_MS ? '#f45b7a' : '#34d399', smooth.cpu / 44);
      statRow(ctx, 18 + 3 * (colW + 14), sY, colW, 'FPS', `${smooth.fps.toFixed(0)}`, smooth.fps < 60 ? '#f45b7a' : '#34d399', smooth.fps / 240);

      drawLabHeader(
        ctx,
        'SCENE · MESH BUCKETS + COMMAND BUFFER',
        on ? 'MULTIDRAWINDEXEDINDIRECT · ONE CALL, GPU-WRITTEN ARGS' : 'DIRECT DRAWS · THE CPU RECORDS EVERY BUCKET, EVERY FRAME',
        on
          ? 'All draw arguments sit in one contiguous GPU buffer; culled buckets just carry instanceCount = 0.'
          : 'Each bucket costs a validated DrawIndexed packet — CPU time grows linearly with the bucket count.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${on ? 'MultiDrawIndirect' : 'Direct draws'} · ${on ? 1 : n} CPU call${on || n === 1 ? '' : 's'} · cmd ${smooth.kb.toFixed(2)}KB · CPU ${smooth.cpu.toFixed(1)}ms · ${visN}/${n} live (${visInst} inst) · ${smooth.fps.toFixed(0)} FPS`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 31: ASYNC COMPUTE (graphics + compute queues overlapping on one GPU)
   ============================================================================ */
// Eight real frame passes with a dependency graph. Serial mode runs everything
// on the graphics queue. Async mode puts Particle Sim / Volumetric Fog / SSAO on
// the compute queue; each starts as soon as its dependency's fence signals
// (Fog waits Shadow Map, SSAO waits Depth Prepass) and Lighting waits for the
// last compute pass. Occupancy = sum of the concurrently running passes' ALU
// demand, clamped to 100%.
const AC_PASSES = [
  { name: 'Shadow Map', q: 0, ms: 3.2, cu: 0.35, col: '#a78bfa' },
  { name: 'Depth Prepass', q: 0, ms: 1.6, cu: 0.3, col: '#818cf8' },
  { name: 'G-Buffer', q: 0, ms: 4.2, cu: 0.72, col: '#3b82f6' },
  { name: 'SSAO', q: 1, ms: 1.7, cu: 0.6, col: '#22d3ee' },
  { name: 'Particle Sim', q: 1, ms: 1.8, cu: 0.55, col: '#34d399' },
  { name: 'Volumetric Fog', q: 1, ms: 1.9, cu: 0.7, col: '#f59e0b' },
  { name: 'Lighting', q: 0, ms: 3.0, cu: 0.88, col: '#f43f5e' },
  { name: 'Post-FX', q: 0, ms: 1.9, cu: 0.6, col: '#e879f9' },
];
const AC_SERIAL_ORDER = [0, 1, 2, 4, 3, 5, 6, 7];
const AC_AXIS_MS = 25;

interface AcSched {
  s: number[];
  e: number[];
  total: number;
}

const acSchedule = (work: number, async: boolean): AcSched => {
  const d = AC_PASSES.map((p) => p.ms * (p.q === 1 ? work : 1));
  const s = new Array<number>(8).fill(0);
  const e = new Array<number>(8).fill(0);
  if (!async) {
    let t = 0;
    for (const i of AC_SERIAL_ORDER) {
      s[i] = t;
      t += d[i];
      e[i] = t;
    }
    return { s, e, total: t };
  }
  e[0] = d[0];
  s[1] = e[0];
  e[1] = s[1] + d[1];
  s[2] = e[1];
  e[2] = s[2] + d[2];
  e[4] = d[4]; // Particle Sim: no dependency on this frame
  s[5] = Math.max(e[4], e[0]); // Volumetric Fog waits Shadow Map
  e[5] = s[5] + d[5];
  s[3] = Math.max(e[5], e[1]); // SSAO waits Depth Prepass
  e[3] = s[3] + d[3];
  s[6] = Math.max(e[2], e[3]); // Lighting waits G-Buffer + all compute
  e[6] = s[6] + d[6];
  s[7] = e[6];
  e[7] = s[7] + d[7];
  return { s, e, total: e[7] };
};

const acOccAt = (t: number, s: number[], e: number[]) => {
  let sum = 0;
  for (let i = 0; i < AC_PASSES.length; i++) if (t >= s[i] && t < e[i]) sum += AC_PASSES[i].cu;
  return Math.min(1, sum);
};

const acStats = (work: number, async: boolean) => {
  const sc = acSchedule(work, async);
  let occ = 0;
  let both = 0;
  const steps = Math.max(1, Math.round(sc.total / 0.05));
  for (let k = 0; k < steps; k++) {
    const t = (k + 0.5) * (sc.total / steps);
    occ += acOccAt(t, sc.s, sc.e);
    let g = false;
    let q = false;
    for (let i = 0; i < AC_PASSES.length; i++) {
      if (t >= sc.s[i] && t < sc.e[i]) {
        if (async && AC_PASSES[i].q === 1) q = true;
        else g = true;
      }
    }
    if (g && q) both++;
  }
  return { total: sc.total, occ: occ / steps, overlap: both / steps };
};

const AsyncComputeLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, work: params.compute ?? 110, xray, onReadout });
  propsRef.current = { enabled, work: params.compute ?? 110, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const init = acSchedule(1.1, false);
    const cur = { s: init.s.slice(), e: init.e.slice(), total: init.total };
    const smooth = { gpu: 19.8, saved: 0, occ: 0.5, overlap: 0 };
    let play = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: on, work: wRaw, xray: xOn, onReadout: report } = propsRef.current;
      const work = wRaw / 100;
      const target = acSchedule(work, on);
      const serial = acStats(work, false);
      const asyncS = acStats(work, true);
      const mine = on ? asyncS : serial;
      const k = 1 - Math.exp(-9 * dt);
      for (let i = 0; i < AC_PASSES.length; i++) {
        cur.s[i] += (target.s[i] - cur.s[i]) * k;
        cur.e[i] += (target.e[i] - cur.e[i]) * k;
      }
      cur.total += (target.total - cur.total) * k;
      const saved = on ? serial.total - asyncS.total : 0;
      smooth.gpu += (mine.total - smooth.gpu) * k;
      smooth.saved += (saved - smooth.saved) * k;
      smooth.occ += (mine.occ - smooth.occ) * k;
      smooth.overlap += (mine.overlap - smooth.overlap) * k;
      play += dt * 1000;
      const cycle = target.total * 70 + 700;
      const tp = (play % cycle) / 70;

      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      const labelW = 112;
      const lx = 18 + labelW;
      const lw = Math.max(120, w - 18 - lx);
      const tx = (t: number) => lx + (t / AC_AXIS_MS) * lw;
      const laneH = 52;
      const axisY = 98;
      const gY = axisY + 14;
      const cY = gY + laneH + 12;
      const uY = cY + laneH + 40;
      const uH = Math.max(50, Math.min(110, h - uY - 100));

      // time axis
      ctx.fillStyle = '#6b6b76';
      ctx.font = '500 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (let t = 0; t <= AC_AXIS_MS; t += 2.5) {
        ctx.fillText(`${t % 5 === 0 ? t : ''}`, tx(t), axisY + 4);
        ctx.fillStyle = '#1a1a22';
        ctx.fillRect(tx(t), axisY + 8, 1, uY + uH - axisY - 8);
        ctx.fillStyle = '#6b6b76';
      }
      ctx.textAlign = 'left';
      ctx.fillText('ms', 18, axisY + 4);

      // lanes
      const laneNames = ['GRAPHICS QUEUE', 'ASYNC COMPUTE QUEUE'];
      [gY, cY].forEach((y, q) => {
        ctx.fillStyle = '#101016';
        ctx.fillRect(lx, y, lw, laneH);
        ctx.strokeStyle = '#282834';
        ctx.strokeRect(lx + 0.5, y + 0.5, lw - 1, laneH - 1);
        ctx.fillStyle = q === 0 ? '#3b82f6' : '#22d3ee';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText(laneNames[q].split(' ')[0] + (q === 1 ? ' COMPUTE' : ''), 18, y + 22);
        ctx.fillStyle = '#6b6b76';
        ctx.fillText('QUEUE', 18, y + 36);
      });
      const frameEnd = tx(cur.total);
      // budget line
      ctx.strokeStyle = '#34d399';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(tx(FRAME_BUDGET_MS), axisY + 8);
      ctx.lineTo(tx(FRAME_BUDGET_MS), uY + uH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#34d399';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillText('16.6ms', tx(FRAME_BUDGET_MS) + 4, uY + uH - 4);

      const blockY = (i: number) => (AC_PASSES[i].q === 1 && on ? cY : gY);
      for (let i = 0; i < AC_PASSES.length; i++) {
        const p = AC_PASSES[i];
        const y = blockY(i);
        const x0 = tx(cur.s[i]);
        const x1 = tx(cur.e[i]);
        const bw = Math.max(1, x1 - x0);
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = p.col;
        ctx.fillRect(x0, y + 4, bw, laneH - 8);
        ctx.globalAlpha = 1;
        const prog = clampN((tp - cur.s[i]) / Math.max(0.01, cur.e[i] - cur.s[i]), 0, 1);
        ctx.fillStyle = p.col;
        ctx.fillRect(x0, y + 4, bw * prog, laneH - 8);
        ctx.strokeStyle = shadeHex(p.col, 1);
        ctx.lineWidth = 1;
        ctx.strokeRect(x0 + 0.5, y + 4.5, bw - 1, laneH - 9);
        if (bw > 44) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 10px "Chakra Petch", sans-serif';
          ctx.fillText(p.name, x0 + 6, y + 22);
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.font = '500 9px "JetBrains Mono", monospace';
          ctx.fillText(`${(cur.e[i] - cur.s[i]).toFixed(1)}ms`, x0 + 6, y + 36);
        } else if (bw > 18) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 8px "JetBrains Mono", monospace';
          ctx.fillText(p.name.slice(0, 3).toUpperCase(), x0 + 3, y + 30);
        }
      }
      if (!on) {
        ctx.fillStyle = '#6b6b76';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillText('IDLE · NO ASYNC SUBMISSIONS · COMPUTE PASSES RUN ON THE GRAPHICS QUEUE', lx + 12, cY + laneH / 2 + 4);
      }
      // frame end marker
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(frameEnd, gY - 4);
      ctx.lineTo(frameEnd, uY + uH);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`FRAME END ${cur.total.toFixed(1)}ms`, frameEnd - 6, cY + laneH + 14);
      ctx.textAlign = 'left';

      // fences
      if (xOn && on) {
        const fences: Array<[number, number, string]> = [
          [0, 5, 'f1'],
          [1, 3, 'f2'],
          [3, 6, 'f3'],
        ];
        fences.forEach(([a, b, name]) => {
          const ax = tx(cur.e[a]);
          const bx = tx(cur.s[b]);
          const fromTop = blockY(b) > blockY(a);
          const y1 = blockY(a) + (fromTop ? laneH - 4 : 4);
          const y2 = blockY(b) + (fromTop ? 4 : laneH - 4);
          ctx.strokeStyle = '#fde047';
          ctx.fillStyle = '#fde047';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(ax, y1);
          ctx.lineTo(bx, y2);
          ctx.stroke();
          const ang = Math.atan2(y2 - y1, bx - ax);
          ctx.beginPath();
          ctx.moveTo(bx, y2);
          ctx.lineTo(bx - 8 * Math.cos(ang - 0.4), y2 - 8 * Math.sin(ang - 0.4));
          ctx.lineTo(bx - 8 * Math.cos(ang + 0.4), y2 - 8 * Math.sin(ang + 0.4));
          ctx.closePath();
          ctx.fill();
          ctx.font = '700 8px "JetBrains Mono", monospace';
          ctx.fillText(`SIGNAL ${name}`, ax + 3, fromTop ? y1 - 6 : y1 + 12);
          ctx.fillText(`WAIT ${name}`, bx + 4, fromTop ? y2 + 12 : y2 - 5);
        });
      }

      // playhead
      const px = tx(clampN(tp, 0, AC_AXIS_MS));
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, axisY + 8);
      ctx.lineTo(px, uY + uH);
      ctx.stroke();

      // ALU utilization chart
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.fillText('SHADER ALU / CU UTILIZATION', 18, uY + 12);
      ctx.fillStyle = '#6b6b76';
      ctx.font = '500 9px "JetBrains Mono", monospace';
      ctx.fillText('100%', 18, uY + 28);
      ctx.fillText('0%', 18, uY + uH);
      ctx.fillStyle = '#101016';
      ctx.fillRect(lx, uY, lw, uH);
      ctx.strokeStyle = '#282834';
      ctx.strokeRect(lx + 0.5, uY + 0.5, lw - 1, uH - 1);
      let bubbleMs = 0;
      const stepPx = 2;
      for (let pxx = 0; pxx < lw; pxx += stepPx) {
        const t = ((pxx + 1) / lw) * AC_AXIS_MS;
        if (t >= cur.total) break;
        const occ = acOccAt(t, cur.s, cur.e);
        const bh = occ * (uH - 2);
        const bubble = occ < 0.5;
        if (bubble) bubbleMs += (stepPx / lw) * AC_AXIS_MS;
        ctx.fillStyle = bubble && xOn ? 'rgba(244,91,122,0.55)' : occ > 0.85 ? '#34d399' : '#3b82f6';
        ctx.fillRect(lx + pxx, uY + uH - 1 - bh, stepPx, bh);
      }
      ctx.strokeStyle = '#ffffff';
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(lx, uY + uH * 0.5);
      ctx.lineTo(lx + lw, uY + uH * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
      if (xOn) {
        const gain = (asyncS.occ - serial.occ) * 100;
        ctx.fillStyle = '#fde047';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillText(
          `ALU: ${(serial.occ * 100).toFixed(0)}% serial → ${(asyncS.occ * 100).toFixed(0)}% async · ${gain >= 0 ? '+' : ''}${gain.toFixed(1)} pts overlapped gain`,
          lx + 8,
          uY + 16
        );
        ctx.fillStyle = '#f45b7a';
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillText(`RED = ALU BUBBLES (<50%): ${bubbleMs.toFixed(1)}ms of the frame`, lx + 8, uY + uH - 6);
      }

      // pass legend
      let gx = 18;
      const gyy = uY + uH + 18;
      AC_PASSES.forEach((p) => {
        ctx.fillStyle = p.col;
        ctx.fillRect(gx, gyy, 9, 9);
        ctx.fillStyle = '#c9c7d0';
        ctx.font = '700 9px "Silkscreen", monospace';
        const txt = `${p.name.toUpperCase()}${p.q === 1 ? ' ⟂' : ''}`;
        ctx.fillText(txt, gx + 13, gyy + 8);
        gx += 13 + ctx.measureText(txt).width + 14;
        if (gx > w - 160) gx = 18;
      });

      // telemetry
      const sY = h - 40;
      const colW = (w - 36 - 3 * 14) / 4;
      statRow(ctx, 18, sY, colW, 'GPU FRAME TIME', `${smooth.gpu.toFixed(1)} ms`, smooth.gpu > FRAME_BUDGET_MS ? '#f45b7a' : '#34d399', smooth.gpu / 25);
      statRow(ctx, 18 + (colW + 14), sY, colW, 'TIME SAVED', `${smooth.saved.toFixed(1)} ms`, smooth.saved > 0.2 ? '#34d399' : '#9896a0', smooth.saved / 8);
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'CU OCCUPANCY', `${(smooth.occ * 100).toFixed(0)}%`, smooth.occ > 0.7 ? '#34d399' : '#f5b82e', smooth.occ);
      statRow(ctx, 18 + 3 * (colW + 14), sY, colW, 'OVERLAP', `${(smooth.overlap * 100).toFixed(0)}%`, smooth.overlap > 0.2 ? '#22d3ee' : '#9896a0', smooth.overlap);

      drawLabHeader(
        ctx,
        'SCENE · GPU HARDWARE QUEUE TIMELINE',
        on ? 'ASYNC COMPUTE · PARTICLES, FOG AND SSAO FILL THE IDLE ALU BUBBLES' : 'SERIAL GRAPHICS QUEUE · EVERY PASS WAITS FOR THE PREVIOUS ONE',
        on
          ? 'Compute passes overlap Shadow Map and G-Buffer; fences gate each hand-off between queues.'
          : 'Depth-only and shadow passes leave most shader cores idle while compute work sits in line.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${on ? 'Async compute' : 'Serial queue'} · GPU ${smooth.gpu.toFixed(1)}ms · saved ${smooth.saved.toFixed(1)}ms · CU ${(smooth.occ * 100).toFixed(0)}% · overlap ${(smooth.overlap * 100).toFixed(0)}%`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 32: GPU TIMERS (hardware timestamp queries vs CPU wall-clock)
   ============================================================================ */
// The GPU executes frame N-depth while the CPU is already recording frame N.
// CPU wall-clock around submit() only measures how long the CPU spent *encoding*
// each pass (~0.3ms) — until the command queue is full, when the CPU blocks at
// the pass that presents / flushes. That pass absorbs the whole GPU backlog.
// Timestamp queries are written by the GPU itself, so they measure real GPU work
// and are read back `depth` frames later.
const GT_NAMES = ['Shadows', 'Opaque', 'Volumetrics', 'Bloom', 'UI'];
const GT_COLORS = ['#a78bfa', '#3b82f6', '#f59e0b', '#e879f9', '#34d399'];
const GT_BASE_MS = [2.1, 4.8, 2.4, 1.6, 0.7];
const GT_CPU_MS = [0.35, 0.9, 0.4, 0.3, 0.25];
const GT_SPIKE_MS = 8;
const GT_PRESENT_PASS = 4; // the pass that ends in present()

const GpuTimersLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, depth: params.depth ?? 2, xray, onReadout });
  propsRef.current = { enabled, depth: params.depth ?? 2, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let spike = 2;
    let flash = -1;
    let flashT = 0;
    const chips = GT_NAMES.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
    const randBtn = { x: 0, y: 0, w: 0, h: 0 };
    const clearBtn = { x: 0, y: 0, w: 0, h: 0 };
    const hist: number[][] = [];
    const cpuBar = [0, 0, 0, 0, 0];
    const gpuBar = [0, 0, 0, 0, 0];
    const smooth = { gpuTotal: 11.6, depth: 2 };
    let time = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const inBox = (b: { x: number; y: number; w: number; h: number }, mx: number, my: number) =>
      mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h;
    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      for (let i = 0; i < chips.length; i++) {
        if (inBox(chips[i], mx, my)) {
          spike = spike === i ? -1 : i;
          flash = i;
          flashT = performance.now();
          return;
        }
      }
      if (inBox(randBtn, mx, my)) {
        let r = Math.floor(Math.random() * GT_NAMES.length);
        if (r === spike) r = (r + 1) % GT_NAMES.length;
        spike = r;
        flash = -2;
        flashT = performance.now();
      } else if (inBox(clearBtn, mx, my)) {
        spike = -1;
        flash = -3;
        flashT = performance.now();
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, depth: dRaw, xray: xOn, onReadout: report } = propsRef.current;
      const depth = clampN(Math.round(dRaw), 1, 3);
      const k = 1 - Math.exp(-10 * dt);

      // ground-truth GPU durations (what the hardware really spent)
      const gpu = GT_BASE_MS.map((b, i) => b * (1 + (hash01(frame * 0.13 + i * 7.1) - 0.5) * 0.06) + (i === spike ? GT_SPIKE_MS : 0));
      const gpuTotal = gpu.reduce((a, b) => a + b, 0);
      hist.push(gpu);
      if (hist.length > 16) hist.shift();
      const lagTicks = Math.max(1, Math.round((depth * Math.max(gpuTotal, 8)) / 16.7));
      const readback = hist[Math.max(0, hist.length - 1 - lagTicks)];

      // naive CPU wall-clock: tiny encode cost, then the backlog lands on present()
      const cpuWork = GT_CPU_MS.reduce((a, b) => a + b, 0);
      const stall = Math.max(0, gpuTotal - cpuWork);
      const cpu = GT_CPU_MS.map((c, i) => c * (1 + (hash01(frame * 0.29 + i * 3.3) - 0.5) * 0.1) + (i === GT_PRESENT_PASS ? stall : 0));
      let blamedCpu = 0;
      cpu.forEach((v, i) => {
        if (v > cpu[blamedCpu]) blamedCpu = i;
      });
      let trueIdx = 0;
      readback.forEach((v, i) => {
        if (v > readback[trueIdx]) trueIdx = i;
      });
      let actualIdx = 0;
      gpu.forEach((v, i) => {
        if (v > gpu[actualIdx]) actualIdx = i;
      });
      const maxBar = 20;
      for (let i = 0; i < 5; i++) {
        cpuBar[i] += (cpu[i] - cpuBar[i]) * k;
        gpuBar[i] += ((on ? readback[i] : 0) - gpuBar[i]) * k;
      }
      smooth.gpuTotal += (readback.reduce((a, b) => a + b, 0) - smooth.gpuTotal) * k;
      smooth.depth += (depth - smooth.depth) * k;

      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- spike selector toolbar ---
      const tbY = 92;
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.fillText('INJECT GPU SPIKE (+8 ms) · CLICK A PASS', 18, tbY + 13);
      randBtn.w = 130;
      randBtn.h = 24;
      randBtn.x = w - 18 - randBtn.w;
      randBtn.y = tbY;
      clearBtn.w = 80;
      clearBtn.h = 24;
      clearBtn.x = randBtn.x - 8 - clearBtn.w;
      clearBtn.y = tbY;
      drawLabButton(ctx, randBtn, 'RANDOM SPIKE', flash === -2 && now - flashT < 160);
      drawLabButton(ctx, clearBtn, 'CLEAR', flash === -3 && now - flashT < 160);

      // --- pass rows ---
      const rowsTop = tbY + 34;
      const rowH = xOn ? 36 : 46;
      const nameW = 150;
      const colGap = 16;
      const barsX = 18 + nameW + 30;
      const barW = Math.max(100, (w - 18 - barsX - colGap) / 2);
      ctx.fillStyle = '#f5b82e';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.fillText('CPU submit() WALL-CLOCK', barsX, rowsTop - 6);
      ctx.fillStyle = on ? '#22d3ee' : '#4a4a56';
      ctx.fillText(on ? 'GPU TIMESTAMP QUERIES (READBACK)' : 'GPU TIMESTAMPS · NOT ENABLED', barsX + barW + colGap, rowsTop - 6);
      for (let i = 0; i < 5; i++) {
        const y = rowsTop + i * rowH;
        const chip = chips[i];
        chip.x = 18;
        chip.y = y + 4;
        chip.w = nameW + 20;
        chip.h = rowH - 8;
        const sel = spike === i;
        ctx.fillStyle = sel ? 'rgba(244,91,122,0.22)' : '#101016';
        ctx.fillRect(chip.x, chip.y, chip.w, chip.h);
        ctx.strokeStyle = sel ? '#f45b7a' : flash === i && now - flashT < 160 ? '#ffffff' : '#282834';
        ctx.lineWidth = sel ? 1.5 : 1;
        ctx.strokeRect(chip.x + 0.5, chip.y + 0.5, chip.w - 1, chip.h - 1);
        ctx.fillStyle = GT_COLORS[i];
        ctx.fillRect(chip.x + 6, chip.y + 6, 4, chip.h - 12);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 12px "Chakra Petch", sans-serif';
        ctx.fillText(GT_NAMES[i], chip.x + 18, chip.y + chip.h / 2 + 4);
        if (sel) {
          ctx.fillStyle = '#f45b7a';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.textAlign = 'right';
          ctx.fillText('+8ms', chip.x + chip.w - 6, chip.y + chip.h / 2 + 3);
          ctx.textAlign = 'left';
        }
        // CPU bar
        const by = y + 10;
        const bh = rowH - 20;
        ctx.fillStyle = '#14141b';
        ctx.fillRect(barsX, by, barW, bh);
        const cw = Math.min(barW, (cpuBar[i] / maxBar) * barW);
        const cpuHot = i === blamedCpu && cpu[i] > 3;
        ctx.fillStyle = cpuHot ? '#f45b7a' : '#f5b82e';
        ctx.fillRect(barsX, by, cw, bh);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillText(`${cpuBar[i].toFixed(1)}ms${cpuHot ? ' ⚠' : ''}`, barsX + 6, by + bh / 2 + 4);
        // GPU bar
        const gx = barsX + barW + colGap;
        ctx.fillStyle = '#14141b';
        ctx.fillRect(gx, by, barW, bh);
        if (on) {
          const gw = Math.min(barW, (gpuBar[i] / maxBar) * barW);
          const hot = i === trueIdx && readback[i] > 5;
          ctx.fillStyle = hot ? '#f45b7a' : '#22d3ee';
          ctx.fillRect(gx, by, gw, bh);
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.fillText(`${GT_NAMES[i]}: ${gpuBar[i].toFixed(1)}ms${hot ? ' ⚠' : ''}`, gx + 6, by + bh / 2 + 4);
        } else {
          ctx.fillStyle = '#4a4a56';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillText('? unknown — CPU cannot see GPU work', gx + 6, by + bh / 2 + 4);
        }
      }
      const rowsBottom = rowsTop + 5 * rowH;

      // --- verdict banner ---
      const vY = rowsBottom + 6;
      const vH = 28;
      const blameWrong = blamedCpu !== actualIdx;
      ctx.fillStyle = on ? 'rgba(52,211,153,0.12)' : 'rgba(244,91,122,0.12)';
      ctx.fillRect(18, vY, w - 36, vH);
      ctx.strokeStyle = on ? '#34d399' : '#f45b7a';
      ctx.strokeRect(18.5, vY + 0.5, w - 37, vH - 1);
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillStyle = on ? '#34d399' : '#f45b7a';
      const verdict = on
        ? `GPU TIMERS: ${GT_NAMES[trueIdx].toUpperCase()} = ${readback[trueIdx].toFixed(1)}ms IS THE BOTTLENECK${spike >= 0 && trueIdx === spike ? ' ✓ MATCHES INJECTED SPIKE' : ''}`
        : `CPU TIMER BLAMES: ${GT_NAMES[blamedCpu].toUpperCase()} (${cpu[blamedCpu].toFixed(1)}ms)${blameWrong ? ` ✗ — REAL GPU COST OF ${GT_NAMES[blamedCpu].toUpperCase()} IS ONLY ${gpu[blamedCpu].toFixed(1)}ms` : ''}`;
      ctx.fillText(verdict, 28, vY + 18);

      // --- X-Ray: staggered CPU vs GPU timeline ---
      if (xOn) {
        const tlY = vY + vH + 18;
        const tlH = Math.min(120, h - tlY - 56);
        if (tlH > 70) {
          const lx = 18 + 74;
          const lw = w - 18 - lx;
          const P = Math.max(gpuTotal, cpuWork + 0.5);
          const win = (depth + 2) * P;
          const tx = (t: number) => lx + (t / win) * lw;
          const laneH = 34;
          const cY2 = tlY + 14;
          const gY2 = cY2 + laneH + 14;
          ctx.fillStyle = '#9896a0';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText('STAGGERED TIMELINE · CPU RUNS AHEAD OF THE GPU', 18, tlY + 4);
          ctx.fillStyle = '#6b6b76';
          ctx.fillText('CPU', 18, cY2 + 20);
          ctx.fillText('GPU', 18, gY2 + 20);
          [cY2, gY2].forEach((y) => {
            ctx.fillStyle = '#101016';
            ctx.fillRect(lx, y, lw, laneH);
            ctx.strokeStyle = '#282834';
            ctx.strokeRect(lx + 0.5, y + 0.5, lw - 1, laneH - 1);
          });
          const nF = depth + 2;
          for (let f = 0; f < nF; f++) {
            // CPU lane: tiny submits then the stall (hatched)
            let t = f * P;
            for (let i = 0; i < 5; i++) {
              const d = GT_CPU_MS[i];
              ctx.fillStyle = GT_COLORS[i];
              ctx.fillRect(tx(t), cY2 + 4, Math.max(2, tx(t + d) - tx(t)), laneH - 8);
              t += d;
            }
            ctx.fillStyle = 'rgba(245,184,46,0.16)';
            ctx.fillRect(tx(t), cY2 + 4, tx((f + 1) * P) - tx(t), laneH - 8);
            ctx.strokeStyle = 'rgba(245,184,46,0.5)';
            ctx.strokeRect(tx(t) + 0.5, cY2 + 4.5, tx((f + 1) * P) - tx(t) - 1, laneH - 9);
            ctx.fillStyle = '#f5b82e';
            ctx.font = '700 9px "JetBrains Mono", monospace';
            ctx.fillText(f === 0 ? 'CPU Frame N' : `N+${f}`, tx(f * P) + 3, cY2 + laneH + 10);
            // GPU lane: frame (N - depth + f) executes during [f*P, (f+1)*P]
            let g = f * P;
            for (let i = 0; i < 5; i++) {
              ctx.fillStyle = GT_COLORS[i];
              ctx.globalAlpha = i === spike ? 1 : 0.8;
              ctx.fillRect(tx(g), gY2 + 4, Math.max(1, tx(g + gpu[i]) - tx(g)), laneH - 8);
              ctx.globalAlpha = 1;
              g += gpu[i];
            }
            const lbl = f === 0 ? `GPU Frame N−${depth}` : f === depth ? 'GPU Frame N' : `N−${depth - f}`;
            ctx.fillStyle = '#22d3ee';
            ctx.fillText(lbl, tx(f * P) + 3, gY2 + laneH + 10);
          }
          // arrow: CPU Frame N is executed by the GPU `depth` frames later
          const ax = tx(0.4);
          const bx = tx(depth * P + 0.4);
          ctx.strokeStyle = '#fde047';
          ctx.fillStyle = '#fde047';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(ax, cY2 + laneH - 4);
          ctx.lineTo(bx, gY2 + 4);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(bx, gY2 + 4);
          ctx.lineTo(bx - 7, gY2 - 4);
          ctx.lineTo(bx + 1, gY2 - 6);
          ctx.closePath();
          ctx.fill();
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.fillText(`Date.now() at CPU Frame N says nothing: its GPU work runs ${depth} frame${depth > 1 ? 's' : ''} (${(depth * P).toFixed(0)}ms) later`, lx + 8, tlY + 4 + 0);
          // sweeping "now"
          const nowX = tx((time * 6) % win);
          ctx.strokeStyle = 'rgba(255,255,255,0.4)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(nowX, cY2 - 2);
          ctx.lineTo(nowX, gY2 + laneH + 2);
          ctx.stroke();
        }
      }

      // --- telemetry ---
      const sY = h - 40;
      const colW = (w - 36 - 2 * 14) / 3;
      statRow(
        ctx,
        18,
        sY,
        colW,
        'TRUE GPU BOTTLENECK',
        on ? `${GT_NAMES[trueIdx]} ${readback[trueIdx].toFixed(1)}ms` : `? (CPU says ${GT_NAMES[blamedCpu]})`,
        on ? '#34d399' : '#f45b7a'
      );
      statRow(ctx, 18 + colW + 14, sY, colW, 'GPU TOTAL', `${(on ? smooth.gpuTotal : gpuTotal).toFixed(1)} ms`, gpuTotal > FRAME_BUDGET_MS ? '#f45b7a' : '#34d399', gpuTotal / 24);
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'CPU-GPU SKEW', `${smooth.depth.toFixed(1)} frames`, '#22d3ee', smooth.depth / 3);

      drawLabHeader(
        ctx,
        'SCENE · 5-PASS RENDER PIPELINE DEBUGGER',
        on ? 'GPU TIMESTAMP QUERIES · BEGIN / END AROUND EVERY PASS' : 'NAIVE CPU WALL-CLOCK · THE CPU TIMER POINTS AT THE WRONG PASS',
        on
          ? 'The GPU writes its own timestamps; results are read back a few frames later but are exact.'
          : 'The GPU lags the CPU, so the pass that blocks on present() inherits the entire GPU backlog.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          on
            ? `GPU timers · bottleneck ${GT_NAMES[trueIdx]} ${readback[trueIdx].toFixed(1)}ms · GPU ${smooth.gpuTotal.toFixed(1)}ms · skew ${depth}f`
            : `CPU wall-clock · blames ${GT_NAMES[blamedCpu]} (${cpu[blamedCpu].toFixed(1)}ms) · true culprit ${GT_NAMES[actualIdx]} · skew ${depth}f`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 33: THERMAL THROTTLING (SoC lumped RC thermal model + DVFS governor)
   ============================================================================ */
// Lumped thermal model: C·dT/dt = P − (T − T_amb)/R, with P = dynamic + leakage,
// dynamic ∝ work·f^2.3 (voltage scales with frequency) and leakage rising with T.
// Uncapped: full clocks overheat the die; at 80°C the hardware governor slashes
// the GPU clock 45–55% and holds it until the die cools to 66°C. FPS falls
// super-linearly (CPU, memory and GPU clocks all drop). Paced: a 60 FPS cap plus
// a render-scale guard keep power inside the sustainable envelope. Time is
// compressed 20x (1 real second = 20 play seconds).
const TH_DYN_W = 10;
const TH_R = 10.5; // °C per watt, junction to ambient (incl. chassis)
const TH_C = 0.667; // J/°C -> tau = R·C ≈ 7s of real time
const TH_TRIP = 80;
const TH_RELEASE = 66;
const TH_FPS_MAX = 90;
const TH_MHZ_MAX = 900;
const TH_HIST = 360;
const TH_SAMPLE_S = 0.1;
const TH_SIM_SPEED = 20;

const ThermalLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, amb: params.ambient ?? 26, power: params.power ?? 100, xray, onReadout });
  propsRef.current = { enabled, amb: params.ambient ?? 26, power: params.power ?? 100, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sim = {
      T: (propsRef.current.amb ?? 26) + 6,
      throttled: false,
      thrClk: 0.5,
      clk: 1,
      scale: 0.72,
      fps: TH_FPS_MAX,
      P: 0,
      diss: 0,
    };
    const histT: number[] = [];
    const histClk: number[] = [];
    const histFps: number[] = [];
    const resetBtn = { x: 0, y: 0, w: 0, h: 0 };
    let flash = 0;
    let sampleAcc = 0;
    let dispTime = 0;
    let frameAcc = 0;
    let time = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const coolDown = () => {
      sim.T = propsRef.current.amb + 4;
      sim.throttled = false;
      sim.clk = 1;
      sim.scale = 0.72;
      histT.length = 0;
      histClk.length = 0;
      histFps.length = 0;
    };
    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx >= resetBtn.x && mx <= resetBtn.x + resetBtn.w && my >= resetBtn.y && my <= resetBtn.y + resetBtn.h) {
        coolDown();
        flash = performance.now();
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, amb, power, xray: xOn, onReadout: report } = propsRef.current;
      const pt = clampN(power / 100, 0.3, 1);

      // --- governor ---
      const clkCap = Math.pow(pt, 1 / 2.3);
      let clkTarget: number;
      let work = 1;
      if (!on) {
        if (!sim.throttled && sim.T >= TH_TRIP) {
          sim.throttled = true;
          sim.thrClk = 0.45 + Math.random() * 0.1;
        } else if (sim.throttled && sim.T <= TH_RELEASE) {
          sim.throttled = false;
        }
        clkTarget = Math.min(clkCap, sim.throttled ? sim.thrClk : 1);
        sim.scale += (1 - sim.scale) * (1 - Math.exp(-4 * dt));
        work = 1;
      } else {
        sim.throttled = false;
        const scaleT = clampN(0.72 - (sim.T - 70) * 0.035, 0.4, 0.72);
        sim.scale += (scaleT - sim.scale) * (1 - Math.exp(-3 * dt));
        work = sim.scale;
        const clk60 = Math.pow((60 * work) / TH_FPS_MAX, 1 / 1.9);
        clkTarget = Math.min(clkCap, clk60);
      }
      sim.clk += (clkTarget - sim.clk) * (1 - Math.exp(-6 * dt));

      // --- thermal RC step ---
      const leak = Math.max(0.2, 0.3 + 0.012 * (sim.T - 25));
      sim.P = TH_DYN_W * work * Math.pow(sim.clk, 2.3) + leak;
      sim.diss = (sim.T - amb) / TH_R;
      sim.T += ((sim.P - sim.diss) / TH_C) * dt;
      sim.T = clampN(sim.T, amb, 120);
      const fpsRaw = on ? Math.min(60, (TH_FPS_MAX * Math.pow(sim.clk, 1.9)) / work) : TH_FPS_MAX * Math.pow(sim.clk, 1.9);
      const wobble = on ? 0 : (hash01(Math.floor(time * 9)) - 0.5) * (sim.throttled ? 4 : 2);
      sim.fps += (fpsRaw + wobble - sim.fps) * (1 - Math.exp(-10 * dt));

      sampleAcc += dt;
      while (sampleAcc >= TH_SAMPLE_S) {
        sampleAcc -= TH_SAMPLE_S;
        histT.push(sim.T);
        histClk.push(sim.clk * TH_MHZ_MAX);
        histFps.push(sim.fps);
        if (histT.length > TH_HIST) {
          histT.shift();
          histClk.shift();
          histFps.shift();
        }
      }

      const state = sim.throttled ? 'THROTTLED' : sim.T >= 70 ? 'WARM' : 'NOMINAL';
      const stateCol = state === 'THROTTLED' ? '#f45b7a' : state === 'WARM' ? '#f5b82e' : '#34d399';

      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- left column: handheld viewport ---
      const lcW = clampN(w * 0.32, 230, 380);
      const vx = 18;
      const vy = 92;
      const vw = lcW;
      const vh = Math.round(lcW * 0.56);
      frameAcc += dt;
      if (frameAcc >= 1 / Math.max(1, sim.fps)) {
        dispTime += frameAcc;
        frameAcc = 0;
      }
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(vx, vy, vw, vh);
      ctx.save();
      ctx.beginPath();
      ctx.rect(vx, vy, vw, vh);
      ctx.clip();
      const sky = ctx.createLinearGradient(0, vy, 0, vy + vh * 0.55);
      sky.addColorStop(0, '#0b1230');
      sky.addColorStop(1, '#1b2a5e');
      ctx.fillStyle = sky;
      ctx.fillRect(vx, vy, vw, vh * 0.55);
      ctx.fillStyle = '#12141c';
      ctx.fillRect(vx, vy + vh * 0.55, vw, vh * 0.45);
      // scrolling road stripes (perspective)
      for (let i = 0; i < 9; i++) {
        const z = (i + ((dispTime * 1.6) % 1)) / 9;
        const yy = vy + vh * 0.55 + z * z * vh * 0.45;
        ctx.fillStyle = `rgba(200,210,255,${0.12 + z * 0.5})`;
        ctx.fillRect(vx + vw / 2 - 2 - z * 4, yy, 4 + z * 8, 2 + z * 5);
      }
      // distant skyline
      for (let i = 0; i < 14; i++) {
        const bx = vx + ((i * 31 - dispTime * 28) % (vw + 40) + (vw + 40)) % (vw + 40) - 20;
        const bh = 14 + hash01(i * 4.1) * 30;
        ctx.fillStyle = '#10163a';
        ctx.fillRect(bx, vy + vh * 0.55 - bh, 18, bh);
      }
      // player ship
      const shipX = vx + vw / 2 + Math.sin(dispTime * 2.2) * vw * 0.22;
      const shipY = vy + vh * 0.72 + Math.sin(dispTime * 4.4) * 3;
      ctx.fillStyle = '#e4e4ea';
      ctx.beginPath();
      ctx.moveTo(shipX, shipY - 12);
      ctx.lineTo(shipX + 11, shipY + 8);
      ctx.lineTo(shipX, shipY + 3);
      ctx.lineTo(shipX - 11, shipY + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(shipX - 2, shipY + 4, 4, 6 + Math.abs(Math.sin(dispTime * 18)) * 4);
      // orbiting enemies
      for (let i = 0; i < 4; i++) {
        const a = dispTime * (1.4 + i * 0.3) + i * 1.7;
        ctx.fillStyle = ['#f45b7a', '#f5b82e', '#e879f9', '#22d3ee'][i];
        ctx.fillRect(vx + vw / 2 + Math.cos(a) * vw * 0.38 - 4, vy + vh * 0.28 + Math.sin(a * 1.3) * vh * 0.16 - 4, 8, 8);
      }
      // heat vignette
      const heat = clampN((sim.T - 55) / 35, 0, 1);
      if (heat > 0) {
        const g = ctx.createRadialGradient(vx + vw / 2, vy + vh / 2, vh * 0.25, vx + vw / 2, vy + vh / 2, vw * 0.62);
        g.addColorStop(0, 'rgba(244,91,122,0)');
        g.addColorStop(1, `rgba(244,91,60,${0.55 * heat})`);
        ctx.fillStyle = g;
        ctx.fillRect(vx, vy, vw, vh);
      }
      ctx.restore();
      ctx.strokeStyle = state === 'THROTTLED' ? '#f45b7a' : '#3a3a4a';
      ctx.lineWidth = state === 'THROTTLED' ? 2 : 1.5;
      ctx.strokeRect(vx, vy, vw, vh);
      ctx.fillStyle = 'rgba(9,9,12,0.8)';
      ctx.fillRect(vx + 6, vy + 6, 112, 18);
      ctx.fillStyle = sim.fps < 45 ? '#f45b7a' : '#34d399';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`${sim.fps.toFixed(0)} FPS · ${(sim.clk * TH_MHZ_MAX).toFixed(0)}MHz`, vx + 10, vy + 19);

      // reset button
      resetBtn.x = vx;
      resetBtn.y = vy + vh + 10;
      resetBtn.w = vw;
      resetBtn.h = 28;
      drawLabButton(ctx, resetBtn, 'RESET COOL', now - flash < 160);

      // X-Ray: balance bar + badge
      let infoY = resetBtn.y + resetBtn.h + 14;
      if (xOn) {
        ctx.fillStyle = stateCol;
        ctx.fillRect(vx, infoY, vw, 24);
        ctx.fillStyle = '#09090c';
        ctx.font = '700 12px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`● ${state}`, vx + vw / 2, infoY + 16);
        ctx.textAlign = 'left';
        infoY += 38;
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('HEAT BALANCE · W', vx, infoY);
        const axisW = 14;
        const bw = vw;
        const rowBar = (y: number, label: string, val: number, col: string) => {
          ctx.fillStyle = '#14141b';
          ctx.fillRect(vx, y, bw, 14);
          ctx.fillStyle = col;
          ctx.fillRect(vx, y, Math.min(bw, (val / axisW) * bw), 14);
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillText(`${label} ${val.toFixed(1)}W`, vx + 6, y + 11);
        };
        rowBar(infoY + 8, 'POWER DRAW  ', sim.P, '#f5b82e');
        rowBar(infoY + 28, 'DISSIPATION ', sim.diss, '#22d3ee');
        const net = sim.P - sim.diss;
        ctx.fillStyle = net > 0.15 ? '#f45b7a' : net < -0.15 ? '#34d399' : '#9896a0';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(net > 0.15 ? `NET +${net.toFixed(1)}W · HEATING` : net < -0.15 ? `NET ${net.toFixed(1)}W · COOLING` : 'BALANCED · STEADY STATE', vx, infoY + 56);
      }

      // --- right: dual-axis scrolling chart ---
      const cx0 = vx + vw + 24;
      const cw = w - 18 - cx0;
      if (cw > 220) {
        const pxL = cx0 + 36;
        const pxW = cw - 36 - 40;
        const pyT = 112;
        const pyH = Math.max(120, h - pyT - 78);
        ctx.fillStyle = '#9896a0';
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillText('SoC DIE TEMP °C', cx0, 100);
        ctx.textAlign = 'right';
        ctx.fillText('GPU CLOCK MHz', cx0 + cw, 100);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#101016';
        ctx.fillRect(pxL, pyT, pxW, pyH);
        for (let g = 0; g <= 4; g++) {
          const yy = pyT + pyH - (g / 4) * pyH;
          ctx.fillStyle = '#1c1c25';
          ctx.fillRect(pxL, yy, pxW, 1);
          ctx.fillStyle = '#fb923c';
          ctx.font = '500 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'right';
          ctx.fillText(`${20 + g * 20}`, pxL - 5, yy + 3);
          ctx.fillStyle = '#3b82f6';
          ctx.textAlign = 'left';
          ctx.fillText(`${g * 250}`, pxL + pxW + 5, yy + 3);
        }
        ctx.textAlign = 'left';
        ctx.strokeStyle = '#282834';
        ctx.strokeRect(pxL + 0.5, pyT + 0.5, pxW - 1, pyH - 1);
        const nS = histT.length;
        const sx = (i: number) => pxL + pxW - (nS - 1 - i) * (pxW / TH_HIST);
        const yT = (t: number) => pyT + pyH - clampN((t - 20) / 80, 0, 1) * pyH;
        if (xOn) {
          const y80 = yT(TH_TRIP);
          ctx.strokeStyle = '#f45b7a';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(pxL, y80);
          ctx.lineTo(pxL + pxW, y80);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#f45b7a';
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.fillText(`THROTTLE ${TH_TRIP}°C`, pxL + 6, y80 - 5);
          if (!on) {
            const y66 = yT(TH_RELEASE);
            ctx.strokeStyle = 'rgba(52,211,153,0.6)';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 4]);
            ctx.beginPath();
            ctx.moveTo(pxL, y66);
            ctx.lineTo(pxL + pxW, y66);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = '#34d399';
            ctx.fillText(`RELEASE ${TH_RELEASE}°C`, pxL + 6, y66 + 12);
          }
        }
        const line = (arr: number[], map: (v: number) => number, col: string, lw: number) => {
          if (arr.length < 2) return;
          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          ctx.beginPath();
          arr.forEach((v, i) => {
            if (i === 0) ctx.moveTo(sx(i), map(v));
            else ctx.lineTo(sx(i), map(v));
          });
          ctx.stroke();
        };
        line(histFps, (v) => pyT + pyH - clampN(v / 100, 0, 1) * pyH, '#34d399', 1.5);
        line(histClk, (v) => pyT + pyH - clampN(v / 1000, 0, 1) * pyH, '#3b82f6', 1.8);
        // temperature: hot segments in red
        for (let i = 1; i < nS; i++) {
          ctx.strokeStyle = histT[i] >= TH_TRIP ? '#f45b7a' : '#fb923c';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(sx(i - 1), yT(histT[i - 1]));
          ctx.lineTo(sx(i), yT(histT[i]));
          ctx.stroke();
        }
        // legend
        let lgx = pxL;
        const lgy = pyT + pyH + 16;
        [
          ['DIE TEMP °C', '#fb923c'],
          ['GPU CLOCK MHz', '#3b82f6'],
          ['FPS (0–100)', '#34d399'],
        ].forEach(([lab, col]) => {
          ctx.fillStyle = col;
          ctx.fillRect(lgx, lgy - 8, 12, 3);
          ctx.fillStyle = '#c9c7d0';
          ctx.font = '700 9px "Silkscreen", monospace';
          ctx.fillText(lab, lgx + 17, lgy - 3);
          lgx += 17 + ctx.measureText(lab).width + 18;
        });
        ctx.fillStyle = '#6b6b76';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillText(`window ≈ ${((TH_HIST * TH_SAMPLE_S * TH_SIM_SPEED) / 60).toFixed(0)} play-min · time compressed ${TH_SIM_SPEED}× · ambient ${amb}°C`, pxL, lgy + 14);
      }

      // --- telemetry ---
      const sY = h - 40;
      const colW = (w - 36 - 3 * 14) / 4;
      statRow(ctx, 18, sY, colW, 'DIE TEMP', `${sim.T.toFixed(1)} °C`, sim.T >= TH_TRIP ? '#f45b7a' : sim.T >= 70 ? '#f5b82e' : '#34d399', (sim.T - 20) / 80);
      statRow(ctx, 18 + (colW + 14), sY, colW, 'GPU CLOCK', `${(sim.clk * 100).toFixed(0)}%`, sim.clk < 0.6 ? '#f45b7a' : '#34d399', sim.clk);
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'FPS', `${sim.fps.toFixed(0)}`, sim.fps < 45 ? '#f45b7a' : '#34d399', sim.fps / 100);
      statRow(ctx, 18 + 3 * (colW + 14), sY, colW, 'THERMAL STATE', state, stateCol);

      drawLabHeader(
        ctx,
        'SCENE · HANDHELD THERMAL SESSION (TIME COMPRESSED 20×)',
        on ? 'THERMAL-AWARE FRAME PACING · 60 FPS INSIDE THE ENVELOPE' : 'UNCAPPED BURN · FULL POWER UNTIL THE SoC HITS 80°C',
        on
          ? 'A 60 FPS cap and render-scale guard keep power below what the chassis can shed.'
          : 'Watch the die surge past 80°C, the governor halve the clock, and FPS collapse.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${on ? 'Paced' : 'Uncapped'} · ${sim.T.toFixed(1)}°C · clock ${(sim.clk * 100).toFixed(0)}% · ${sim.fps.toFixed(0)} FPS · ${state} · ${sim.P.toFixed(1)}W in / ${sim.diss.toFixed(1)}W out`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   SHARED HELPERS (labs 34-37)
   ============================================================================ */
const labPanel = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
  ctx.fillStyle = '#0d0d12';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#282834';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
};

const labText = (
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  color: string,
  font: string,
  align: CanvasTextAlign = 'left'
) => {
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
  ctx.textAlign = 'left';
};

const labFit = (ctx: CanvasRenderingContext2D, s: string, maxW: number) => {
  if (ctx.measureText(s).width <= maxW) return s;
  let t = s;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
};

const labBar = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  frac: number,
  color: string
) => {
  ctx.fillStyle = '#14141b';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clampN(frac, 0, 1), h);
  ctx.strokeStyle = '#282834';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
};

const labInt = (n: number) => Math.round(n).toLocaleString('en-US');
const L_LABEL = '700 9px "Silkscreen", monospace';
const L_MONO = '700 14px "JetBrains Mono", monospace';
const L_SMALL = '500 10px "JetBrains Mono", monospace';
const L_BODY = '500 11px "Space Grotesk", sans-serif';

/* ============================================================================
   LAB 34: ASSET COMPRESSION (BC7 / ASTC block textures + quantized meshes)
   ============================================================================ */
// A real mini block codec runs on a 72x72 procedural texture: each block keeps
// two quantized endpoint colors plus a per-texel index into the gradient between
// them (the core of BC1/BC7/ASTC). PSNR is measured against the original.
const AC_TEX = 72;
const AC_TEX_MB = 24.5; // per asset: 2048^2 RGBA8 albedo w/ mips + small data maps
const AC_MESH_MB = 1.75; // per asset: ~36k verts x 48 B (Float32 pos/normal/uv/tangent) + indices
const AC_BUDGET_MB = 1024;
const AC_DISK_MBPS = 150;
const AC_DECODE_MBPS = 420;
const AC_DISK_PACK = 0.7;
const AC_LON = 28;
const AC_LAT = 18;
const AC_LEVELS = [
  { name: 'Balanced', fmt: 'BC7 + 16-bit mesh', bpp: 8, blk: 4, idxBits: 4, epBits: 7, meshX: 2.0, posBits: 16 },
  { name: 'High', fmt: 'BC7 + 12-bit packed mesh', bpp: 8, blk: 4, idxBits: 4, epBits: 7, meshX: 3.2, posBits: 12 },
  { name: 'Ultra', fmt: 'ASTC 6×6 + 9-bit mesh', bpp: 3.56, blk: 6, idxBits: 2, epBits: 6, meshX: 4.8, posBits: 9 },
];

interface AcTex {
  data: Uint8ClampedArray;
  psnr: number;
  ep0: Uint8ClampedArray;
  ep1: Uint8ClampedArray;
}
interface AcMesh {
  pos: Float32Array;
  rms: number;
  psnr: number;
}

const acVnoise = (x: number, y: number) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const sm = (a: number) => a * a * (3 - 2 * a);
  const u = sm(x - xi);
  const v = sm(y - yi);
  const hh = (i: number, j: number) => hash01(i * 57.3 + j * 113.9);
  const a = hh(xi, yi);
  const b = hh(xi + 1, yi);
  const c = hh(xi, yi + 1);
  const d = hh(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

const acGenTexture = () => {
  const d = new Uint8ClampedArray(AC_TEX * AC_TEX * 3);
  for (let y = 0; y < AC_TEX; y++) {
    for (let x = 0; x < AC_TEX; x++) {
      const u = x / AC_TEX;
      const v = y / AC_TEX;
      const warp = acVnoise(u * 6, v * 6) * 2.4 + acVnoise(u * 14, v * 14) * 0.8;
      const vein = 0.5 + 0.5 * Math.sin(u * 16 + v * 5 + warp * 3.1);
      const grain = (hash01(x * 7.7 + y * 131.3) - 0.5) * 5;
      let r = 28 + vein * vein * 170 + grain;
      let g = 60 + vein * 150 + grain;
      let b = 110 + vein * 130 + grain;
      if (x % 24 === 0 || y % 24 === 0) {
        r *= 0.82;
        g *= 0.82;
        b *= 0.82;
      }
      const dx = u - 0.5;
      const dy = v - 0.5;
      const glow = Math.exp(-(dx * dx + dy * dy) / 0.006);
      r += (235 - r) * glow;
      g += (140 - g) * glow;
      b += (40 - b) * glow;
      const i = (y * AC_TEX + x) * 3;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }
  }
  return d;
};

const acCompress = (src: Uint8ClampedArray, lv: (typeof AC_LEVELS)[number]): AcTex => {
  const dst = new Uint8ClampedArray(src.length);
  const nb = AC_TEX / lv.blk;
  const ep0 = new Uint8ClampedArray(nb * nb * 3);
  const ep1 = new Uint8ClampedArray(nb * nb * 3);
  const levels = 1 << lv.idxBits;
  const eMax = (1 << lv.epBits) - 1;
  const qe = (c: number) => (Math.round((c / 255) * eMax) / eMax) * 255;
  let se = 0;
  for (let by = 0; by < nb; by++) {
    for (let bx = 0; bx < nb; bx++) {
      // principal-axis endpoint fit (what real BC7/ASTC encoders approximate)
      const mean = [0, 0, 0];
      const cnt = lv.blk * lv.blk;
      for (let py = 0; py < lv.blk; py++) {
        for (let px = 0; px < lv.blk; px++) {
          const i = ((by * lv.blk + py) * AC_TEX + bx * lv.blk + px) * 3;
          mean[0] += src[i] / cnt;
          mean[1] += src[i + 1] / cnt;
          mean[2] += src[i + 2] / cnt;
        }
      }
      const cov = [0, 0, 0, 0, 0, 0];
      for (let py = 0; py < lv.blk; py++) {
        for (let px = 0; px < lv.blk; px++) {
          const i = ((by * lv.blk + py) * AC_TEX + bx * lv.blk + px) * 3;
          const a = src[i] - mean[0];
          const b = src[i + 1] - mean[1];
          const c = src[i + 2] - mean[2];
          cov[0] += a * a;
          cov[1] += a * b;
          cov[2] += a * c;
          cov[3] += b * b;
          cov[4] += b * c;
          cov[5] += c * c;
        }
      }
      let ax = [0.58, 0.58, 0.58];
      for (let it = 0; it < 6; it++) {
        const nx = cov[0] * ax[0] + cov[1] * ax[1] + cov[2] * ax[2];
        const ny = cov[1] * ax[0] + cov[3] * ax[1] + cov[4] * ax[2];
        const nz = cov[2] * ax[0] + cov[4] * ax[1] + cov[5] * ax[2];
        const len = Math.hypot(nx, ny, nz) || 1;
        ax = [nx / len, ny / len, nz / len];
      }
      let tMin = 1e9;
      let tMax = -1e9;
      for (let py = 0; py < lv.blk; py++) {
        for (let px = 0; px < lv.blk; px++) {
          const i = ((by * lv.blk + py) * AC_TEX + bx * lv.blk + px) * 3;
          const t = (src[i] - mean[0]) * ax[0] + (src[i + 1] - mean[1]) * ax[1] + (src[i + 2] - mean[2]) * ax[2];
          if (t < tMin) tMin = t;
          if (t > tMax) tMax = t;
        }
      }
      const cl255 = (v: number) => clampN(v, 0, 255);
      const e0 = [0, 1, 2].map((k) => qe(cl255(mean[k] + ax[k] * tMin)));
      const e1 = [0, 1, 2].map((k) => qe(cl255(mean[k] + ax[k] * tMax)));
      const dr = [e1[0] - e0[0], e1[1] - e0[1], e1[2] - e0[2]];
      const den = dr[0] * dr[0] + dr[1] * dr[1] + dr[2] * dr[2] || 1;
      const bi = (by * nb + bx) * 3;
      for (let k = 0; k < 3; k++) {
        ep0[bi + k] = e0[k];
        ep1[bi + k] = e1[k];
      }
      for (let py = 0; py < lv.blk; py++) {
        for (let px = 0; px < lv.blk; px++) {
          const i = ((by * lv.blk + py) * AC_TEX + bx * lv.blk + px) * 3;
          const t = clampN(
            ((src[i] - e0[0]) * dr[0] + (src[i + 1] - e0[1]) * dr[1] + (src[i + 2] - e0[2]) * dr[2]) / den,
            0,
            1
          );
          const f = Math.round(t * (levels - 1)) / (levels - 1);
          for (let k = 0; k < 3; k++) {
            const val = e0[k] + dr[k] * f;
            dst[i + k] = val;
            se += (Math.round(val) - src[i + k]) ** 2;
          }
        }
      }
    }
  }
  const mse = se / src.length;
  return { data: dst, psnr: mse < 1e-6 ? 99 : 10 * Math.log10((255 * 255) / mse), ep0, ep1 };
};

const acBuildMesh = () => {
  const out: Float32Array = new Float32Array((AC_LON + 1) * (AC_LAT + 1) * 3);
  for (let t = 0; t <= AC_LAT; t++) {
    const phi = (t / AC_LAT) * Math.PI;
    for (let i = 0; i <= AC_LON; i++) {
      const th = (i / AC_LON) * Math.PI * 2;
      const k = (t * (AC_LON + 1) + i) * 3;
      out[k] = Math.sin(phi) * Math.cos(th);
      out[k + 1] = Math.cos(phi);
      out[k + 2] = Math.sin(phi) * Math.sin(th);
    }
  }
  return out;
};

const acQuantMesh = (orig: Float32Array, bits: number): AcMesh => {
  const m = (1 << bits) - 1;
  const pos = new Float32Array(orig.length);
  let se = 0;
  for (let i = 0; i < orig.length; i++) {
    pos[i] = (Math.round(((orig[i] + 1) / 2) * m) / m) * 2 - 1;
    se += (pos[i] - orig[i]) ** 2;
  }
  const rms = Math.sqrt(se / orig.length);
  return { pos, rms, psnr: rms < 1e-9 ? 99 : 20 * Math.log10(2 / rms) };
};

const AssetCompressLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, n: params.assets ?? 80, lv: params.level ?? 2, xray, onReadout });
  propsRef.current = { enabled, n: params.assets ?? 80, lv: params.level ?? 2, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const swCanvas = document.createElement('canvas');
    swCanvas.width = AC_TEX;
    swCanvas.height = AC_TEX;
    const swCtx = swCanvas.getContext('2d');
    if (!swCtx) return;

    const src = acGenTexture();
    const orig = acBuildMesh();
    const cache = AC_LEVELS.map((lv) => ({ tex: acCompress(src, lv), mesh: acQuantMesh(orig, lv.posBits) }));
    const nVerts = orig.length / 3;
    const rx = new Float32Array(nVerts);
    const ry = new Float32Array(nVerts);
    const rz = new Float32Array(nVerts);
    let shownKey = -1;
    let shown: Uint8ClampedArray = src;
    const smooth = { vram: 2098, disk: 2098, load: 14 };
    let time = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, n: nRaw, lv: lvRaw, xray: xOn, onReadout: report } = propsRef.current;
      const n = clampN(Math.round(nRaw), 10, 160);
      const li = clampN(Math.round(lvRaw), 1, 3) - 1;
      const lv = AC_LEVELS[li];
      const cl = cache[li];
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- cost model ---
      const rawTex = n * AC_TEX_MB;
      const rawMesh = n * AC_MESH_MB;
      const rawVram = rawTex + rawMesh;
      const onVram = (rawTex * lv.bpp) / 32 + rawMesh / lv.meshX;
      const vramT = on ? onVram : rawVram;
      const diskT = on ? onVram * AC_DISK_PACK : rawVram;
      const loadOf = (disk: number, comp: boolean) => disk / AC_DISK_MBPS + (comp ? disk / AC_DECODE_MBPS : 0);
      const loadT = loadOf(diskT, on);
      const rawLoad = loadOf(rawVram, false);
      const ks = 1 - Math.exp(-8 * dt);
      smooth.vram += (vramT - smooth.vram) * ks;
      smooth.disk += (diskT - smooth.disk) * ks;
      smooth.load += (loadT - smooth.load) * ks;
      const ratio = rawVram / Math.max(1, smooth.vram);
      const psnrTex = on ? cl.tex.psnr : Infinity;

      // swatch texture (decoded when compression is ON)
      const key = on ? li + 1 : 0;
      if (key !== shownKey) {
        shownKey = key;
        shown = on ? cl.tex.data : src;
        const id = swCtx.createImageData(AC_TEX, AC_TEX);
        for (let i = 0, j = 0; i < shown.length; i += 3, j += 4) {
          id.data[j] = shown[i];
          id.data[j + 1] = shown[i + 1];
          id.data[j + 2] = shown[i + 2];
          id.data[j + 3] = 255;
        }
        swCtx.putImageData(id, 0, 0);
      }

      // --- layout ---
      const pad = 18;
      const top = 92;
      const ph = Math.max(170, h - 52 - top);
      const pw = clampN(w * 0.5, 260, 540);
      labPanel(ctx, pad, top, pw, ph);
      labText(ctx, 'ASSET INSPECTOR · HERO PROP PREVIEW', pad + 10, top + 16, '#3b82f6', L_LABEL);

      // --- textured mesh preview (real quantized vertices when ON) ---
      const D = clampN(Math.min(pw * 0.58, ph - 26 - 52), 80, 600);
      const R = D * 0.46;
      const cx = pad + 10 + D / 2;
      const cy = top + 28 + D / 2;
      const ang = time * 0.55;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const ct = Math.cos(0.38);
      const st = Math.sin(0.38);
      const meshPos = on ? cl.mesh.pos : orig;
      const rot = (x: number, y: number, z: number): [number, number, number] => {
        const x1 = x * ca + z * sa;
        const z1 = -x * sa + z * ca;
        return [x1, y * ct - z1 * st, y * st + z1 * ct];
      };
      for (let i = 0; i < nVerts; i++) {
        const r = rot(meshPos[i * 3], meshPos[i * 3 + 1], meshPos[i * 3 + 2]);
        rx[i] = r[0];
        ry[i] = r[1];
        rz[i] = r[2];
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad + 1, top + 1, pw - 2, ph - 2);
      ctx.clip();
      for (let t = 0; t < AC_LAT; t++) {
        for (let i = 0; i < AC_LON; i++) {
          const a = t * (AC_LON + 1) + i;
          const b = a + 1;
          const c = a + AC_LON + 1;
          const d = c + 1;
          const zc = (rz[a] + rz[b] + rz[c] + rz[d]) / 4;
          if (zc <= 0) continue;
          const nx = (rx[a] + rx[b] + rx[c] + rx[d]) / 4;
          const ny = (ry[a] + ry[b] + ry[c] + ry[d]) / 4;
          const nl = Math.hypot(nx, ny, zc) || 1;
          const lam = Math.max(0, (-0.45 * nx + 0.55 * ny + 0.7 * zc) / nl);
          const tx = Math.min(AC_TEX - 1, Math.floor(((i + 0.5) / AC_LON) * AC_TEX));
          const ty = Math.min(AC_TEX - 1, Math.floor(((t + 0.5) / AC_LAT) * AC_TEX));
          const ti = (ty * AC_TEX + tx) * 3;
          const f = 0.22 + 0.95 * lam;
          const col = `rgb(${Math.min(255, shown[ti] * f) | 0},${Math.min(255, shown[ti + 1] * f) | 0},${Math.min(255, shown[ti + 2] * f) | 0})`;
          ctx.fillStyle = col;
          ctx.strokeStyle = col;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(cx + rx[a] * R, cy - ry[a] * R);
          ctx.lineTo(cx + rx[b] * R, cy - ry[b] * R);
          ctx.lineTo(cx + rx[d] * R, cy - ry[d] * R);
          ctx.lineTo(cx + rx[c] * R, cy - ry[c] * R);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (xOn) {
            ctx.strokeStyle = 'rgba(255,255,255,0.22)';
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }
      if (xOn && on) {
        // vertex quantization error vectors, exaggerated x150
        ctx.strokeStyle = '#f45b7a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let i = 0; i < nVerts; i += 2) {
          if (rz[i] <= 0) continue;
          const ox = orig[i * 3];
          const oy = orig[i * 3 + 1];
          const oz = orig[i * 3 + 2];
          const e = rot(
            ox + (cl.mesh.pos[i * 3] - ox) * 150,
            oy + (cl.mesh.pos[i * 3 + 1] - oy) * 150,
            oz + (cl.mesh.pos[i * 3 + 2] - oz) * 150
          );
          const o = rot(ox, oy, oz);
          ctx.moveTo(cx + o[0] * R, cy - o[1] * R);
          ctx.lineTo(cx + e[0] * R, cy - e[1] * R);
        }
        ctx.stroke();
      }
      ctx.restore();

      // --- texture swatch ---
      const swS = clampN(pw - D - 34, 64, ph - 96);
      const swX = pad + pw - 10 - swS;
      const swY = top + 28;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(swCanvas, swX, swY, swS, swS);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1;
      ctx.strokeRect(swX + 0.5, swY + 0.5, swS - 1, swS - 1);
      labText(ctx, 'ALBEDO · 72×72 SWATCH', swX, swY - 6, '#9896a0', L_LABEL);
      const cell = (swS / AC_TEX) * lv.blk;
      const nb = AC_TEX / lv.blk;
      if (xOn) {
        ctx.strokeStyle = on ? 'rgba(34,211,238,0.55)' : 'rgba(150,150,160,0.25)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 1; k < nb; k++) {
          ctx.moveTo(swX + k * cell, swY);
          ctx.lineTo(swX + k * cell, swY + swS);
          ctx.moveTo(swX, swY + k * cell);
          ctx.lineTo(swX + swS, swY + k * cell);
        }
        ctx.stroke();
        if (on) {
          const bi = Math.floor(time * 3) % (nb * nb);
          const bx = bi % nb;
          const by = Math.floor(bi / nb);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(swX + bx * cell, swY + by * cell, cell, cell);
          const e0 = cl.tex.ep0;
          const e1 = cl.tex.ep1;
          const o = bi * 3;
          const sy = swY + swS + 8;
          ctx.fillStyle = `rgb(${e0[o]},${e0[o + 1]},${e0[o + 2]})`;
          ctx.fillRect(swX, sy, 22, 12);
          ctx.fillStyle = `rgb(${e1[o]},${e1[o + 1]},${e1[o + 2]})`;
          ctx.fillRect(swX + swS - 22, sy, 22, 12);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.strokeRect(swX + 0.5, sy + 0.5, 21, 11);
          ctx.strokeRect(swX + swS - 21.5, sy + 0.5, 21, 11);
          const grad = ctx.createLinearGradient(swX + 26, 0, swX + swS - 26, 0);
          grad.addColorStop(0, `rgb(${e0[o]},${e0[o + 1]},${e0[o + 2]})`);
          grad.addColorStop(1, `rgb(${e1[o]},${e1[o + 1]},${e1[o + 2]})`);
          ctx.fillStyle = grad;
          ctx.fillRect(swX + 26, sy + 3, Math.max(4, swS - 52), 6);
          labText(ctx, `BLOCK ${bi}: 2 ENDPOINTS + ${lv.blk * lv.blk}×${lv.idxBits}-BIT INDICES`, swX, sy + 26, '#22d3ee', L_LABEL);
        }
      }

      // --- inspector footer ---
      const fy = top + ph - 36;
      ctx.fillStyle = '#282834';
      ctx.fillRect(pad + 10, fy - 8, pw - 20, 1);
      ctx.font = L_SMALL;
      if (xOn) {
        const blockTxt = on
          ? `${lv.blk}×${lv.blk} px × 32 bpp = ${lv.blk * lv.blk * 4} B → 16 B (${lv.bpp} bpp)`
          : `RAW RGBA8: ${lv.blk}×${lv.blk} block = ${lv.blk * lv.blk * 4} B stored verbatim`;
        const meshTxt = on
          ? `MESH ${Math.round(48 / lv.meshX)} B/vtx = ${Math.round(384 / lv.meshX)} bpv · ${lv.posBits}-bit pos · err ${(cl.mesh.rms * 50).toFixed(4)}% bbox · ${cl.mesh.psnr.toFixed(1)} dB`
          : 'MESH 48 B/vtx = 384 bpv · Float32 · err 0 (lossless, ×150 error vectors hidden)';
        labText(ctx, labFit(ctx, blockTxt + (on ? ` · TEX ${cl.tex.psnr.toFixed(1)} dB` : ''), pw - 24), pad + 12, fy + 8, '#22d3ee', L_SMALL);
        labText(ctx, labFit(ctx, meshTxt, pw - 24), pad + 12, fy + 24, on ? '#f45b7a' : '#9896a0', L_SMALL);
      } else {
        labText(
          ctx,
          labFit(ctx, on ? `${lv.fmt} · ${lv.bpp} bpp textures · visually identical` : 'UNCOMPRESSED · RGBA8 32 bpp textures + Float32 vertex buffers', pw - 24),
          pad + 12,
          fy + 8,
          on ? '#34d399' : '#f45b7a',
          L_SMALL
        );
        labText(ctx, 'Enable X-RAY for the block grid + vertex error vectors', pad + 12, fy + 24, '#6b6b76', L_SMALL);
      }

      // --- right panel: bars ---
      const rxp = pad + pw + 16;
      const rw = Math.max(160, w - pad - rxp);
      const gH = clampN((ph - 70) / 3, 54, 74);
      const groups = [
        {
          label: 'VRAM FOOTPRINT (MB)',
          val: smooth.vram,
          raw: rawVram,
          scale: Math.max(rawVram * 1.12, AC_BUDGET_MB * 1.1),
          col: smooth.vram > AC_BUDGET_MB ? '#f45b7a' : '#34d399',
          text: `${labInt(smooth.vram)} MB`,
          sub:
            smooth.vram > AC_BUDGET_MB
              ? `OVER 1 GB BUDGET BY ${labInt(smooth.vram - AC_BUDGET_MB)} MB`
              : `${((smooth.vram / AC_BUDGET_MB) * 100).toFixed(0)}% OF 1 GB BUDGET`,
          budget: true,
        },
        {
          label: 'DISK PACKAGE SIZE (MB)',
          val: smooth.disk,
          raw: rawVram,
          scale: Math.max(rawVram * 1.12, 1),
          col: on ? '#3b82f6' : '#f5b82e',
          text: `${labInt(smooth.disk)} MB`,
          sub: on ? `BLOCK-COMPRESSED + ENTROPY PACKED (×${(rawVram / Math.max(1, smooth.disk)).toFixed(1)})` : 'RAW PIXELS & FLOATS ON DISK',
          budget: false,
        },
        {
          label: 'LOAD TIME (s)',
          val: smooth.load,
          raw: rawLoad,
          scale: Math.max(rawLoad * 1.12, 1),
          col: smooth.load > 8 ? '#f45b7a' : smooth.load > 5 ? '#f5b82e' : '#34d399',
          text: `${smooth.load.toFixed(1)} s`,
          sub: on ? `READ ${(diskT / AC_DISK_MBPS).toFixed(1)}s + DECODE ${(diskT / AC_DECODE_MBPS).toFixed(1)}s @ ${AC_DISK_MBPS} MB/s` : `STREAMING ${labInt(rawVram)} MB @ ${AC_DISK_MBPS} MB/s`,
          budget: false,
        },
      ];
      groups.forEach((g, k) => {
        const gy = top + k * (gH + 6);
        labPanel(ctx, rxp, gy, rw, gH);
        labText(ctx, g.label, rxp + 10, gy + 16, '#9896a0', L_LABEL);
        labText(ctx, g.text, rxp + rw - 10, gy + 18, g.col, L_MONO, 'right');
        const bx = rxp + 10;
        const bw = rw - 20;
        const by = gy + 26;
        labBar(ctx, bx, by, bw, 14, g.val / g.scale, g.col);
        if (on) {
          ctx.strokeStyle = 'rgba(244,91,122,0.8)';
          ctx.lineWidth = 1;
          const gx = bx + bw * clampN(g.raw / g.scale, 0, 1);
          ctx.beginPath();
          ctx.moveTo(gx, by - 3);
          ctx.lineTo(gx, by + 17);
          ctx.stroke();
        }
        if (g.budget) {
          const gx = bx + bw * clampN(AC_BUDGET_MB / g.scale, 0, 1);
          ctx.strokeStyle = '#f45b7a';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(gx, by - 4);
          ctx.lineTo(gx, by + 18);
          ctx.stroke();
          ctx.setLineDash([]);
          labText(ctx, '1 GB', gx, by + 29, '#f45b7a', L_LABEL, 'center');
        }
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, g.sub, rw - 20), bx, gy + gH - 6, g.col === '#34d399' || g.col === '#3b82f6' ? '#9896a0' : g.col, L_SMALL);
      });
      // stream-in strip
      const sy = top + 3 * (gH + 6);
      const sh = Math.max(40, top + ph - sy);
      labPanel(ctx, rxp, sy, rw, sh);
      labText(ctx, 'STREAM-IN (0.35× REAL TIME)', rxp + 10, sy + 16, '#9896a0', L_LABEL);
      const dur = Math.max(0.5, smooth.load * 0.35);
      const prog = clampN((time % (dur + 0.6)) / dur, 0, 1);
      labBar(ctx, rxp + 10, sy + 24, rw - 20, 12, prog, on ? '#3b82f6' : '#f5b82e');
      labText(ctx, `${labInt(prog * smooth.disk)} / ${labInt(smooth.disk)} MB`, rxp + rw - 10, sy + 16, '#c9c7d0', L_SMALL, 'right');

      // --- telemetry ---
      const sY = h - 40;
      const colW = (w - 36 - 3 * 14) / 4;
      statRow(ctx, 18, sY, colW, 'VRAM', `${labInt(smooth.vram)} MB`, smooth.vram > AC_BUDGET_MB ? '#f45b7a' : '#34d399', smooth.vram / (rawVram * 1.1));
      statRow(ctx, 18 + (colW + 14), sY, colW, 'COMPRESSION RATIO', `${ratio.toFixed(1)}×`, ratio > 2 ? '#34d399' : '#f5b82e', ratio / 12);
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'LOAD TIME', `${smooth.load.toFixed(1)} s`, smooth.load > 8 ? '#f45b7a' : '#34d399', smooth.load / (rawLoad * 1.1));
      statRow(ctx, 18 + 3 * (colW + 14), sY, colW, 'PSNR', psnrTex === Infinity ? '∞ dB' : `${psnrTex.toFixed(1)} dB`, psnrTex === Infinity || psnrTex > 38 ? '#34d399' : '#f5b82e', psnrTex === Infinity ? 1 : psnrTex / 60);

      drawLabHeader(
        ctx,
        `SCENE · ${n} ASSETS · 2048² ALBEDO + 36k-VERT MESH EACH`,
        on ? `${lv.fmt.toUpperCase()} · ${ratio.toFixed(1)}× SMALLER` : 'UNCOMPRESSED RAW · RGBA8 + FLOAT32 VERTICES',
        on ? 'Block-compressed textures and quantized meshes look the same but slash VRAM and load time.' : 'Raw 32 bpp texels and 48 B vertices bloat VRAM past the budget and crawl off the disk.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${on ? lv.name + ' ' + lv.fmt : 'Uncompressed RGBA8'} · VRAM ${labInt(smooth.vram)} MB · disk ${labInt(smooth.disk)} MB · load ${smooth.load.toFixed(1)}s · ${ratio.toFixed(1)}× · PSNR ${psnrTex === Infinity ? '∞' : psnrTex.toFixed(1) + ' dB'}`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 35: SHADER PERMUTATIONS (uber-shader feature matrix, pruning & runtime branches)
   ============================================================================ */
const SP_FEATS = ['NormalMap', 'Shadows', 'Fog', 'Skinning', 'IBL', 'Clearcoat', 'AlphaClip', 'Detail'];
// Structural features change vertex layout / pipeline state and must stay compile-time variants.
const SP_STRUCT = [true, false, false, true, false, false, true, false];
const SP_LIGHTS = 4;
// Real material table: bit i = uses SP_FEATS[i]
const SP_MATS = [
  { name: 'Hero (skinned PBR)', mask: 1 | 2 | 4 | 8 | 16 },
  { name: 'Hair cards', mask: 1 | 2 | 4 | 8 | 64 },
  { name: 'Cloth (no normals)', mask: 2 | 4 | 8 },
  { name: 'Static props', mask: 1 | 2 | 4 | 16 },
  { name: 'Terrain', mask: 1 | 2 | 4 | 128 },
  { name: 'Car paint', mask: 1 | 2 | 16 | 32 },
  { name: 'Foliage', mask: 2 | 4 | 64 },
  { name: 'Glass', mask: 2 | 16 },
  { name: 'Decals', mask: 1 | 4 },
];

const spCompiled = (n: number, used: boolean[]) => {
  const full = (1 << n) - 1;
  let usedMask = 0;
  let structMask = 0;
  for (let i = 0; i < n; i++) {
    if (used[i]) usedMask |= 1 << i;
    if (SP_STRUCT[i]) structMask |= 1 << i;
  }
  const keys = new Set<number>();
  SP_MATS.forEach((m) => keys.add(m.mask & full & usedMask & structMask));
  const passes = used[1] ? 2 : 1;
  return { keys, passes, count: keys.size * passes };
};

const ShaderPermLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, n: params.features ?? 6, xray, onReadout });
  propsRef.current = { enabled, n: params.features ?? 6, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const used = SP_FEATS.map(() => true);
    const chips = SP_FEATS.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
    const smooth = { build: 19.6, cache: 69, count: 256 };
    let flash = -1;
    let flashT = 0;
    let time = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const n = clampN(Math.round(propsRef.current.n), 2, 8);
      for (let i = 0; i < n; i++) {
        const c = chips[i];
        if (mx >= c.x && mx <= c.x + c.w && my >= c.y && my <= c.y + c.h) {
          used[i] = !used[i];
          flash = i;
          flashT = performance.now();
          return;
        }
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, n: nRaw, xray: xOn, onReadout: report } = propsRef.current;
      const n = clampN(Math.round(nRaw), 2, 8);
      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- model ---
      const comp = spCompiled(n, used);
      const naive = (1 << n) * SP_LIGHTS;
      const count = on ? comp.count : naive;
      const secPer = 2.2 + 0.4 * n;
      const mbPer = 0.12 + 0.025 * n;
      const buildMin = (count * secPer) / 60;
      const cacheMB = count * mbPer;
      const rawBuild = (naive * secPer) / 60;
      const rawCache = naive * mbPer;
      const ks = 1 - Math.exp(-8 * dt);
      smooth.build += (buildMin - smooth.build) * ks;
      smooth.cache += (cacheMB - smooth.cache) * ks;
      smooth.count += (count - smooth.count) * ks;
      const reduction = (1 - count / naive) * 100;
      const nStruct = SP_STRUCT.slice(0, n).filter(Boolean).length;

      // --- feature chips ---
      const pad = 18;
      const top = 92;
      labText(ctx, 'UBER-SHADER FEATURE MATRIX · CLICK A FEATURE TO MARK IT USED / UNUSED BY YOUR CONTENT', pad, top + 8, '#9896a0', L_LABEL);
      const gap = 8;
      const chipW = clampN((w - 2 * pad - (n - 1) * gap) / n, 64, 150);
      const chipY = top + 16;
      for (let i = 0; i < SP_FEATS.length; i++) {
        const c = chips[i];
        if (i >= n) {
          c.w = 0;
          c.h = 0;
          continue;
        }
        c.x = pad + i * (chipW + gap);
        c.y = chipY;
        c.w = chipW;
        c.h = 38;
        const hot = flash === i && now - flashT < 160;
        ctx.fillStyle = hot ? '#3b82f6' : used[i] ? '#13203a' : '#101015';
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.strokeStyle = used[i] ? '#3b82f6' : '#34343f';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(c.x, c.y, c.w, c.h);
        ctx.font = '700 10px "Silkscreen", monospace';
        labText(ctx, labFit(ctx, SP_FEATS[i], c.w - 12), c.x + 7, c.y + 16, used[i] ? '#ffffff' : '#6b6b76', '700 10px "Silkscreen", monospace');
        const tag = !used[i] ? 'UNUSED · STRIPPED' : on ? (SP_STRUCT[i] ? 'VARIANT' : 'UNIFORM BRANCH') : '#ifdef ×2';
        const tagCol = !used[i] ? '#6b6b76' : on ? (SP_STRUCT[i] ? '#f5b82e' : '#22d3ee') : '#f45b7a';
        ctx.font = '700 8px "Silkscreen", monospace';
        labText(ctx, labFit(ctx, tag, c.w - 12), c.x + 7, c.y + 31, tagCol, '700 8px "Silkscreen", monospace');
      }

      // --- formula strip ---
      const fy = chipY + 46;
      labPanel(ctx, pad, fy, w - 2 * pad, 40);
      if (on) {
        labText(ctx, `PRUNED: ${comp.keys.size} STRUCTURAL × ${comp.passes} PASS${comp.passes > 1 ? 'ES' : ''} = ${comp.count} SHADERS`, pad + 12, fy + 17, '#3b82f6', '700 15px "JetBrains Mono", monospace');
        labText(ctx, `${n - nStruct} cheap toggles → runtime uniforms / specialization constants · ${SP_MATS.length} materials`, pad + 12, fy + 33, '#9896a0', L_SMALL);
      } else {
        labText(ctx, `2^${n} = ${1 << n} COMBOS × ${SP_LIGHTS} LIGHT COUNTS = ${naive} PSOs`, pad + 12, fy + 17, '#f45b7a', '700 15px "JetBrains Mono", monospace');
        labText(ctx, 'every #ifdef permutation compiled eagerly — most are never used by any material', pad + 12, fy + 33, '#9896a0', L_SMALL);
      }

      // --- main area ---
      const my0 = fy + 48;
      const mh = Math.max(120, h - 52 - my0);
      const lw = clampN(w * 0.56, 240, 640);
      labPanel(ctx, pad, my0, lw, mh);
      if (xOn) {
        labText(ctx, `VARIANT MATRIX · 2^${n} = ${1 << n} FEATURE MASKS`, pad + 10, my0 + 16, '#22d3ee', L_LABEL);
        const cols = 1 << Math.ceil(n / 2);
        const rows = 1 << Math.floor(n / 2);
        const aw = lw - 20;
        const ah = mh - 56;
        const cs = Math.max(3, Math.floor(Math.min(aw / cols, ah / rows)));
        const ox = pad + 10 + (aw - cs * cols) / 2;
        const oy = my0 + 26;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const mask = r * cols + c;
            const x = ox + c * cs;
            const y = oy + r * cs;
            const live = on ? comp.keys.has(mask) : true;
            if (on && live) {
              ctx.fillStyle = '#3b82f6';
              ctx.fillRect(x, y, cs - 1, cs - 1);
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1;
              ctx.strokeRect(x + 0.5, y + 0.5, cs - 2, cs - 2);
            } else if (!on) {
              ctx.fillStyle = `rgba(245,184,46,${0.5 + 0.4 * hash01(mask * 3.1)})`;
              ctx.fillRect(x, y, cs - 1, cs - 1);
            } else {
              ctx.fillStyle = '#16161d';
              ctx.fillRect(x, y, cs - 1, cs - 1);
              if (cs >= 7) {
                ctx.strokeStyle = '#34343f';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(x + 1.5, y + 1.5);
                ctx.lineTo(x + cs - 2.5, y + cs - 2.5);
                ctx.moveTo(x + cs - 2.5, y + 1.5);
                ctx.lineTo(x + 1.5, y + cs - 2.5);
                ctx.stroke();
              }
            }
          }
        }
        ctx.font = L_SMALL;
        labText(
          ctx,
          on ? `■ ${comp.keys.size} compiled (×${comp.passes} passes)   ☒ ${(1 << n) - comp.keys.size} pruned / folded into runtime branches` : `■ all ${1 << n} masks compiled × ${SP_LIGHTS} lights — nothing pruned`,
          pad + 10,
          my0 + mh - 10,
          on ? '#3b82f6' : '#f5b82e',
          L_SMALL
        );
      } else {
        labText(ctx, on ? 'COMPILE FARM · ONLY WHAT SHIPS' : 'COMPILE FARM · EVERY PERMUTATION', pad + 10, my0 + 16, on ? '#3b82f6' : '#f5b82e', L_LABEL);
        const aw = lw - 20;
        const ah = mh - 56;
        const side = Math.floor(clampN(Math.sqrt((aw * ah) / Math.max(1, count)), 3, 26));
        const cols = Math.max(1, Math.floor(aw / side));
        const dur = clampN(buildMin * 0.45, 0.9, 10);
        const prog = clampN((time % (dur + 0.9)) / dur, 0, 1);
        const done = Math.floor(prog * count);
        for (let i = 0; i < count; i++) {
          const x = pad + 10 + (i % cols) * side;
          const y = my0 + 26 + Math.floor(i / cols) * side;
          if (y + side > my0 + mh - 24) break;
          ctx.fillStyle = i < done ? (on ? '#3b82f6' : '#f5b82e') : i === done ? '#ffffff' : '#1a1a22';
          ctx.fillRect(x, y, side - 1, side - 1);
        }
        labText(ctx, `${labInt(done)} / ${count} COMPILED`, pad + 10, my0 + mh - 10, '#c9c7d0', L_SMALL);
      }

      // --- right: bars ---
      const rxp = pad + lw + 16;
      const rw = Math.max(160, w - pad - rxp);
      const gH = clampN((mh - 62) / 2, 56, 80);
      const groups = [
        {
          label: 'BUILD TIME (min)',
          val: smooth.build,
          raw: rawBuild,
          col: smooth.build > 5 ? '#f45b7a' : '#34d399',
          text: `${smooth.build.toFixed(1)} min`,
          sub: `${labInt(smooth.count)} shaders × ${secPer.toFixed(1)} s`,
        },
        {
          label: 'SHADER CACHE / INSTALL (MB)',
          val: smooth.cache,
          raw: rawCache,
          col: smooth.cache > 30 ? '#f45b7a' : '#34d399',
          text: `${smooth.cache.toFixed(1)} MB`,
          sub: `${mbPer.toFixed(2)} MB per compiled PSO`,
        },
      ];
      groups.forEach((g, k) => {
        const gy = my0 + k * (gH + 6);
        labPanel(ctx, rxp, gy, rw, gH);
        labText(ctx, g.label, rxp + 10, gy + 16, '#9896a0', L_LABEL);
        labText(ctx, g.text, rxp + rw - 10, gy + 18, g.col, L_MONO, 'right');
        const scale = Math.max(g.raw * 1.1, 0.1);
        labBar(ctx, rxp + 10, gy + 26, rw - 20, 14, g.val / scale, g.col);
        if (on) {
          const gx = rxp + 10 + (rw - 20) * clampN(g.raw / scale, 0, 1);
          ctx.strokeStyle = 'rgba(244,91,122,0.8)';
          ctx.beginPath();
          ctx.moveTo(gx, gy + 23);
          ctx.lineTo(gx, gy + 43);
          ctx.stroke();
        }
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, g.sub, rw - 20), rxp + 10, gy + gH - 6, '#9896a0', L_SMALL);
      });
      const ry = my0 + 2 * (gH + 6);
      const rh = Math.max(40, my0 + mh - ry);
      labPanel(ctx, rxp, ry, rw, rh);
      labText(ctx, 'REDUCTION VS NAIVE', rxp + 10, ry + 16, '#9896a0', L_LABEL);
      labText(ctx, on ? `-${reduction.toFixed(1)}%` : '0%', rxp + rw - 10, ry + 20, on ? '#34d399' : '#f45b7a', '700 18px "JetBrains Mono", monospace', 'right');
      labText(ctx, labFit(ctx, `${naive} → ${count} compiled PSOs`, rw - 20), rxp + 10, ry + rh - 8, '#9896a0', L_SMALL);

      // --- telemetry ---
      const sY = h - 40;
      const colW = (w - 36 - 3 * 14) / 4;
      statRow(ctx, 18, sY, colW, 'COMPILED VARIANTS', `${labInt(count)}`, count > 40 ? '#f45b7a' : '#34d399', count / naive);
      statRow(ctx, 18 + (colW + 14), sY, colW, 'BUILD TIME', `${smooth.build.toFixed(1)} min`, smooth.build > 5 ? '#f45b7a' : '#34d399', smooth.build / (rawBuild * 1.1));
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'CACHE SIZE', `${smooth.cache.toFixed(1)} MB`, smooth.cache > 30 ? '#f45b7a' : '#34d399', smooth.cache / (rawCache * 1.1));
      statRow(ctx, 18 + 3 * (colW + 14), sY, colW, 'REDUCTION', `${reduction.toFixed(1)}%`, reduction > 50 ? '#34d399' : '#f5b82e', reduction / 100);

      drawLabHeader(
        ctx,
        `SCENE · ${n}-FEATURE UBER-SHADER · ${SP_MATS.length} MATERIALS`,
        on ? 'PRUNED + DYNAMIC BRANCHING · ONLY STRUCTURAL VARIANTS COMPILE' : 'NAIVE STATIC #ifdef EXPLOSION · 2^N × LIGHTS',
        on ? 'Dead combinations are stripped and cheap toggles become runtime uniforms.' : 'Every permutation is compiled eagerly — build time and install size explode.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${on ? 'Pruned' : 'Naive'} · ${n} features · ${count} variants · build ${buildMin.toFixed(1)} min · cache ${cacheMB.toFixed(1)} MB · ${on ? '-' + reduction.toFixed(1) + '%' : 'no reduction'}`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 36: REGISTER PRESSURE / OCCUPANCY (SM register file + latency hiding)
   ============================================================================ */
// A real cycle-stepped wave scheduler: each resident wave issues RP_A ALU ticks,
// then waits RP_L ticks on a texture fetch. The SIMD issues from any ready wave;
// when none is ready the tick is a stall. Resident waves = floor(regfile / footprint).
const RP_COLORS = ['#3b82f6', '#34d399', '#f59e0b', '#e879f9', '#22d3ee', '#fb7185', '#a78bfa', '#84cc16'];
const RP_REGFILE = 16384; // 64 KB of 32-bit registers
const RP_WAVE = 64; // lanes per wave (wave64)
const RP_MAXW = 8;
const RP_A = 10;
const RP_L = 34;
const RP_TPS = 120;
const RP_HIST = 240;
const RP_BASE_MS = 4.1;
const RP_FIXED_MS = 1.0;
const rpAlloc = (r: number) => Math.ceil(r / 4) * 4;
const rpWaves = (r: number) => Math.max(1, Math.min(RP_MAXW, Math.floor(RP_REGFILE / (rpAlloc(r) * RP_WAVE))));

const RegisterPressureLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, regs: params.regs ?? 96, xray, onReadout });
  propsRef.current = { enabled, regs: params.regs ?? 96, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let waves: Array<{ rem: number; wait: number }> = [];
    let cur = -1;
    let tickAcc = 0;
    let wCount = -1;
    const issue = new Int8Array(RP_HIST).fill(-2);
    const lanes = Array.from({ length: RP_MAXW }, () => new Int8Array(RP_HIST).fill(-1));
    const smooth = { stall: 0.55, regs: 96 };
    let time = 0;
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const initWaves = (W: number) => {
      wCount = W;
      cur = -1;
      waves = Array.from({ length: W }, (_, k) => ({ rem: RP_A, wait: k === 0 ? 0 : (k * 13) % RP_L }));
    };
    const tick = () => {
      const W = waves.length;
      for (const wv of waves) if (wv.wait > 0) wv.wait--;
      let pick = -1;
      if (cur >= 0 && cur < W && waves[cur].wait === 0) pick = cur;
      else {
        for (let k = 1; k <= W; k++) {
          const j = (Math.max(cur, 0) + k) % W;
          if (waves[j].wait === 0) {
            pick = j;
            break;
          }
        }
      }
      issue.copyWithin(0, 1);
      issue[RP_HIST - 1] = pick;
      for (let j = 0; j < RP_MAXW; j++) {
        lanes[j].copyWithin(0, 1);
        lanes[j][RP_HIST - 1] = j >= W ? -1 : j === pick ? 1 : waves[j].wait > 0 ? 0 : 2;
      }
      if (pick >= 0) {
        const wv = waves[pick];
        wv.rem--;
        if (wv.rem === 0) {
          wv.wait = RP_L;
          wv.rem = RP_A;
        }
        cur = pick;
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { enabled: on, regs: rRaw, xray: xOn, onReadout: report } = propsRef.current;
      const regsBase = clampN(Math.round(rRaw), 16, 128);
      const regs = on ? Math.max(16, Math.round(regsBase * 0.34)) : regsBase;
      const alloc = rpAlloc(regs);
      const W = rpWaves(regs);
      if (W !== wCount) initWaves(W);
      tickAcc += dt * RP_TPS;
      while (tickAcc >= 1) {
        tick();
        tickAcc -= 1;
      }
      let stalls = 0;
      let seen = 0;
      for (let t = 0; t < RP_HIST; t++) {
        if (issue[t] === -2) continue;
        seen++;
        if (issue[t] === -1) stalls++;
      }
      const stallT = seen ? stalls / seen : 0.5;
      const ks = 1 - Math.exp(-6 * dt);
      smooth.stall += (stallT - smooth.stall) * ks;
      smooth.regs += (regs - smooth.regs) * ks;
      const util = clampN(1 - smooth.stall, 0.15, 1);
      const gpuMs = RP_FIXED_MS + RP_BASE_MS / util;
      const occ = W / RP_MAXW;
      const strandedCells = 256 - W * alloc;

      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- wave slots row ---
      const pad = 18;
      const top = 92;
      labText(ctx, `SM · 64 KB REGISTER FILE · ${RP_MAXW} WAVE SLOTS (wave${RP_WAVE})`, pad, top + 8, '#9896a0', L_LABEL);
      const gap = 8;
      const sw = (w - 2 * pad - (RP_MAXW - 1) * gap) / RP_MAXW;
      const sy = top + 16;
      const sh = 48;
      for (let j = 0; j < RP_MAXW; j++) {
        const x = pad + j * (sw + gap);
        if (j < W) {
          const st = lanes[j][RP_HIST - 1];
          ctx.globalAlpha = st === 1 ? 1 : st === 2 ? 0.6 : 0.3;
          ctx.fillStyle = RP_COLORS[j];
          ctx.fillRect(x, sy, sw, sh);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = RP_COLORS[j];
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 0.5, sy + 0.5, sw - 1, sh - 1);
          labText(ctx, `WAVE ${j}`, x + 8, sy + 18, '#ffffff', '700 10px "Silkscreen", monospace');
          labText(ctx, st === 1 ? 'ISSUING ALU' : st === 2 ? 'READY' : 'WAIT · TEXTURE', x + 8, sy + 36, st === 0 ? '#c9c7d0' : '#ffffff', '700 8px "Silkscreen", monospace');
        } else {
          ctx.fillStyle = '#101015';
          ctx.fillRect(x, sy, sw, sh);
          ctx.strokeStyle = '#34343f';
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, sy + 0.5, sw - 1, sh - 1);
          ctx.setLineDash([]);
          labText(ctx, `SLOT ${j}`, x + 8, sy + 18, '#4a4a56', '700 10px "Silkscreen", monospace');
          labText(ctx, 'NO REGISTERS', x + 8, sy + 36, '#7a3a48', '700 8px "Silkscreen", monospace');
        }
      }

      // --- lower area: register map (xray) + timeline ---
      const ay = sy + sh + 14;
      const ah = Math.max(120, h - 52 - ay);
      let tlx = pad;
      let tlw = w - 2 * pad;
      if (xOn) {
        const mw = clampN(Math.min(w * 0.34, ah - 20 + 20), 200, 360);
        labPanel(ctx, pad, ay, mw, ah);
        labText(ctx, 'REGISTER FILE MAP · 64 KB', pad + 10, ay + 16, '#22d3ee', L_LABEL);
        const cs = Math.max(4, Math.floor(Math.min((mw - 20) / 16, (ah - 66) / 16)));
        const mx = pad + 10 + (mw - 20 - cs * 16) / 2;
        const my = ay + 26;
        for (let c = 0; c < 256; c++) {
          const x = mx + (c % 16) * cs;
          const y = my + Math.floor(c / 16) * cs;
          const wi = Math.floor(c / alloc);
          if (wi < W && c < W * alloc) {
            const st = lanes[wi][RP_HIST - 1];
            ctx.globalAlpha = st === 1 ? 1 : st === 2 ? 0.6 : 0.3;
            ctx.fillStyle = RP_COLORS[wi];
            ctx.fillRect(x, y, cs - 1, cs - 1);
            ctx.globalAlpha = 1;
          } else {
            ctx.fillStyle = '#2a1219';
            ctx.fillRect(x, y, cs - 1, cs - 1);
            ctx.strokeStyle = '#7a3a48';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, y + cs - 1);
            ctx.lineTo(x + cs - 1, y);
            ctx.stroke();
          }
        }
        const fy = my + cs * 16 + 14;
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, `${alloc} regs × ${RP_WAVE} × 4 B = ${((alloc * RP_WAVE * 4) / 1024).toFixed(0)} KB / wave`, mw - 20), pad + 10, fy, '#c9c7d0', L_SMALL);
        labText(ctx, labFit(ctx, `${W} × ${((alloc * RP_WAVE * 4) / 1024).toFixed(0)} KB + ${((strandedCells * 256) / 1024).toFixed(0)} KB stranded`, mw - 20), pad + 10, fy + 14, strandedCells > 0 ? '#f45b7a' : '#34d399', L_SMALL);
        tlx = pad + mw + 16;
        tlw = w - pad - tlx;
      }
      labPanel(ctx, tlx, ay, tlw, ah);
      labText(ctx, xOn ? 'WARP-SWITCHING LATENCY-HIDING TIMELINE' : 'SIMD ISSUE TIMELINE', tlx + 10, ay + 16, xOn ? '#22d3ee' : '#9896a0', L_LABEL);
      labText(ctx, `${(smooth.stall * 100).toFixed(0)}% IDLE`, tlx + tlw - 10, ay + 18, smooth.stall > 0.2 ? '#f45b7a' : '#34d399', L_MONO, 'right');
      const tx0 = tlx + 10;
      const tw = (tlw - 20) / RP_HIST;
      const issueH = xOn ? 24 : clampN(ah - 120, 36, 70);
      const iy = ay + 28;
      for (let t = 0; t < RP_HIST; t++) {
        const v = issue[t];
        if (v === -2) continue;
        ctx.fillStyle = v === -1 ? '#f45b7a' : RP_COLORS[v];
        ctx.globalAlpha = v === -1 ? 0.85 : 1;
        ctx.fillRect(tx0 + t * tw, iy, tw + 0.6, issueH);
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#282834';
      ctx.strokeRect(tx0 + 0.5, iy + 0.5, tlw - 21, issueH);
      labText(ctx, 'ISSUE', tx0, iy - 3, '#6b6b76', '700 8px "Silkscreen", monospace');
      let ly = iy + issueH + 14;
      if (xOn) {
        const lh = clampN((ah - 28 - issueH - 70) / Math.max(1, W), 6, 14);
        for (let j = 0; j < W; j++) {
          const y = ly + j * (lh + 2);
          ctx.fillStyle = '#101015';
          ctx.fillRect(tx0, y, tlw - 20, lh);
          for (let t = 0; t < RP_HIST; t++) {
            const v = lanes[j][t];
            if (v < 0 || issue[t] === -2) continue;
            ctx.globalAlpha = v === 1 ? 1 : v === 2 ? 0.45 : 0.14;
            ctx.fillStyle = RP_COLORS[j];
            ctx.fillRect(tx0 + t * tw, y, tw + 0.6, lh);
          }
          ctx.globalAlpha = 1;
        }
        ly += W * (lh + 2) + 12;
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, 'bright = issuing ALU · faint = waiting on texture fetch · red = no wave ready (GPU idle)', tlw - 20), tx0, ly, '#9896a0', L_SMALL);
      } else {
        ctx.font = L_BODY;
        const lines = on
          ? [
              `${W} resident waves cover the ~${RP_L * 10}-cycle texture fetch — while one waits, another issues.`,
              'fp16 temporaries + shorter live ranges shrank the register footprint, so more waves fit.',
            ]
          : [
              `Only ${W} wave${W > 1 ? 's' : ''} fit in the register file. Each issues ${RP_A * 10} cycles of ALU then waits ~${RP_L * 10} cycles for its texture.`,
              'With nothing else resident to run, the red gaps are the GPU sitting completely idle.',
            ];
        lines.forEach((l, i) => labText(ctx, labFit(ctx, l, tlw - 20), tx0, ly + i * 16, '#c9c7d0', L_BODY));
        labText(ctx, 'ENABLE X-RAY FOR THE REGISTER MAP + PER-WAVE LANES', tx0, ly + 46, '#6b6b76', L_LABEL);
      }

      // --- telemetry ---
      const sY = h - 40;
      const colW = (w - 36 - 3 * 14) / 4;
      statRow(ctx, 18, sY, colW, 'OCCUPANCY', `${(occ * 100).toFixed(0)}%`, occ < 0.5 ? '#f45b7a' : '#34d399', occ);
      statRow(ctx, 18 + (colW + 14), sY, colW, 'RESIDENT WARPS', `${W} / ${RP_MAXW}`, W < 4 ? '#f45b7a' : '#34d399', W / RP_MAXW);
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'LATENCY STALLS', `${(smooth.stall * 100).toFixed(0)}%`, smooth.stall > 0.2 ? '#f45b7a' : '#34d399', smooth.stall);
      statRow(ctx, 18 + 3 * (colW + 14), sY, colW, 'GPU TIME', `${gpuMs.toFixed(1)} ms`, gpuMs > 8 ? '#f45b7a' : '#34d399', gpuMs / 16.7);

      drawLabHeader(
        ctx,
        `SCENE · PIXEL SHADER · ${Math.round(smooth.regs)} VGPRs / THREAD`,
        on ? 'LOW REGISTER PRESSURE · fp16 + SHORT LIVE RANGES' : 'HIGH REGISTER PRESSURE · FEW WAVES, TEXTURE-LATENCY STALLS',
        on ? `${regsBase} → ${regs} VGPRs lets ${W} waves hide the texture latency.` : `${regs} VGPRs per thread leaves room for only ${W} wave${W > 1 ? 's' : ''} in the register file.`
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${on ? 'Low pressure' : 'High pressure'} · ${regs} VGPRs · ${W}/${RP_MAXW} waves (${(occ * 100).toFixed(0)}%) · ${(smooth.stall * 100).toFixed(0)}% stalled · ${gpuMs.toFixed(1)} ms`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 37: CRASH REPORTING (raw hex dumps vs symbolicated, grouped crash pipeline)
   ============================================================================ */
const CR_CRASHES = [
  {
    name: 'Physics Null Deref',
    sig: 'SIGSEGV',
    off: 0x20e0,
    weight: 0.52,
    raw: ['0x00007ff6a41b20e0', '0x00007ff6a41b1a58', '0x00007ff6a41a90c4', '0x00007ff6a41a0f12'],
    sym: ['resolveCollision  sim.ts:412', 'stepRigidBodies  physics.ts:188', 'Game::tick  loop.ts:77', 'main  main.ts:12'],
    top: 'sim.ts:412 in resolveCollision',
    meta: 'Win 11 23H2 · RTX 4060 · drv 551.23 · build 1.8.2 (4417)',
  },
  {
    name: 'Vulkan Device Lost',
    sig: 'SIGABRT',
    off: 0xd4f0,
    weight: 0.31,
    raw: ['0x00007ffa11c3d4f0', '0x00007ff6a4204b36', '0x00007ff6a41a9188', '0x00007ff6a41a0f12'],
    sym: ['vkQueueSubmit → VK_ERROR_DEVICE_LOST  renderer.ts:640', 'submitFrame  renderer.ts:221', 'Game::render  loop.ts:93', 'main  main.ts:12'],
    top: 'renderer.ts:640 in vkQueueSubmit',
    meta: 'Win 10 22H2 · RX 6600 · drv 24.1.1 · build 1.8.2 (4417)',
  },
  {
    name: 'Audio Buffer OOM',
    sig: 'SIGABRT',
    off: 0x9b12,
    weight: 0.17,
    raw: ['0x00007ff6a3f09b12', '0x00007ff6a3f0c7a0', '0x00007ff6a41a9201', '0x00007ff6a41a0f12'],
    sym: ['AudioMixer::mixVoices (bad_alloc)  audio.ts:231', 'allocVoiceBuffer  audio.ts:96', 'Game::tick  loop.ts:81', 'main  main.ts:12'],
    top: 'audio.ts:231 in AudioMixer::mixVoices',
    meta: 'Linux 6.5 · GTX 1650 · drv 535.54 · build 1.8.2 (4417)',
  },
];
const CR_RATE = 0.006; // 0.6% of sessions crash → 99.4% crash-free
const CR_PRIME_SESSIONS = 60000;

interface CrCrumb {
  t: number;
  s: string;
}
interface CrRecord {
  idx: number;
  at: number;
  crumbs: CrCrumb[];
  clock: number;
}

const crHex = (off: number) =>
  '0x00007ff6' + ((Math.floor(Math.random() * 0x10000) << 16) | off).toString(16).padStart(8, '0').slice(-8);

const CrashReportLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, fleet: params.fleet ?? 25000, xray, onReadout });
  propsRef.current = { enabled, fleet: params.fleet ?? 25000, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // mini game
    let gameT = 0;
    let fireT = 0.6;
    let ammoT = 4;
    let player = { x: 0.5, y: 0.5 };
    let enemies: Array<{ x: number; y: number }> = [];
    let bullets: Array<{ x: number; y: number; vx: number; vy: number }> = [];
    let ragdolls: Array<{ x: number; y: number; vx: number; vy: number; life: number }> = [];
    let crumbs: CrCrumb[] = [];
    let crashed: CrRecord | null = null;
    let lastReport: CrRecord | null = null;
    let nextCrash = 0;
    let flash = 0;
    let flashT = 0;
    const spawnEnemy = () => {
      const edge = Math.floor(Math.random() * 4);
      const r = Math.random();
      enemies.push(edge === 0 ? { x: r, y: 0 } : edge === 1 ? { x: r, y: 1 } : edge === 2 ? { x: 0, y: r } : { x: 1, y: r });
    };
    const launch = () => {
      gameT = 0;
      fireT = 0.6;
      ammoT = 4;
      enemies = [];
      bullets = [];
      ragdolls = [];
      for (let i = 0; i < 4; i++) spawnEnemy();
      crumbs = [{ t: 0, s: 'Loaded Level 4' }];
      crashed = null;
    };
    launch();
    const addCrumb = (s: string) => {
      crumbs.push({ t: gameT, s });
      if (crumbs.length > 14) crumbs.shift();
    };

    // fleet
    const counts = CR_CRASHES.map((c) => Math.round(c.weight * 360));
    const feed: string[] = [];
    for (let i = 0; i < 9; i++) {
      const c = CR_CRASHES[i % 3];
      feed.push(`${crHex(c.off)} ${c.sig}`);
    }
    let rawUnique = counts.reduce((a, b) => a + b, 0);
    let sessions = CR_PRIME_SESSIONS;
    let crashTotal = Math.round(CR_PRIME_SESSIONS * CR_RATE);
    let arrAcc = 0;
    let bucketFlash = [0, 0, 0];

    const btn = { x: 0, y: 0, w: 0, h: 0 };
    const trigger = () => {
      if (crashed) return;
      const idx = nextCrash;
      nextCrash = (nextCrash + 1) % CR_CRASHES.length;
      crashed = { idx, at: performance.now(), crumbs: crumbs.slice(-4).map((c) => ({ ...c })), clock: gameT };
      lastReport = crashed;
      counts[idx] += 1;
      rawUnique += 1;
      crashTotal += 1;
      bucketFlash[idx] = 1;
      feed.unshift(`${crHex(CR_CRASHES[idx].off)} ${CR_CRASHES[idx].sig}`);
      feed.length = Math.min(feed.length, 9);
      flash = 1;
      flashT = performance.now();
    };
    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx >= btn.x && mx <= btn.x + btn.w && my >= btn.y && my <= btn.y + btn.h) trigger();
    };
    canvas.addEventListener('pointerdown', onDown);

    const smooth = { cf: 99.4 };
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: on, fleet: fRaw, xray: xOn, onReadout: report } = propsRef.current;
      const fleet = clampN(Math.round(fRaw), 1000, 100000);

      // --- sim step ---
      if (crashed && now - crashed.at > 2600) launch();
      if (!crashed) {
        gameT += dt;
        player = { x: 0.5 + 0.32 * Math.sin(gameT * 0.9), y: 0.5 + 0.28 * Math.sin(gameT * 1.3 + 1) };
        enemies.forEach((en) => {
          const dx = player.x - en.x;
          const dy = player.y - en.y;
          const d = Math.hypot(dx, dy) || 1;
          en.x += (dx / d) * 0.1 * dt;
          en.y += (dy / d) * 0.1 * dt;
        });
        fireT -= dt;
        if (fireT <= 0 && enemies.length) {
          fireT = 1.1;
          let bi = 0;
          let bd = 9;
          enemies.forEach((en, i) => {
            const d = Math.hypot(en.x - player.x, en.y - player.y);
            if (d < bd) {
              bd = d;
              bi = i;
            }
          });
          const en = enemies[bi];
          const dx = en.x - player.x;
          const dy = en.y - player.y;
          const d = Math.hypot(dx, dy) || 1;
          bullets.push({ x: player.x, y: player.y, vx: (dx / d) * 0.95, vy: (dy / d) * 0.95 });
          addCrumb('Fired Weapon');
        }
        ammoT -= dt;
        if (ammoT <= 0) {
          ammoT = 5;
          addCrumb('Picked Up Ammo');
        }
        bullets.forEach((b) => {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
        });
        bullets = bullets.filter((b) => b.x > -0.05 && b.x < 1.05 && b.y > -0.05 && b.y < 1.05);
        for (let i = enemies.length - 1; i >= 0; i--) {
          const en = enemies[i];
          const hit = bullets.findIndex((b) => Math.hypot(b.x - en.x, b.y - en.y) < 0.045);
          if (hit >= 0) {
            bullets.splice(hit, 1);
            enemies.splice(i, 1);
            for (let k = 0; k < 6; k++) {
              const a = Math.random() * Math.PI * 2;
              ragdolls.push({ x: en.x, y: en.y, vx: Math.cos(a) * 0.25, vy: Math.sin(a) * 0.25 - 0.15, life: 1 });
            }
            addCrumb('Spawned Ragdoll');
            spawnEnemy();
          } else if (Math.hypot(player.x - en.x, player.y - en.y) < 0.04) {
            enemies.splice(i, 1);
            spawnEnemy();
          }
        }
        ragdolls.forEach((r) => {
          r.vy += 0.6 * dt;
          r.x += r.vx * dt;
          r.y += r.vy * dt;
          r.life -= dt * 0.9;
        });
        ragdolls = ragdolls.filter((r) => r.life > 0);
      }

      // --- fleet step ---
      const rate = (fleet * CR_RATE) / 30; // crashes / second (time compressed)
      arrAcc += rate * dt;
      while (arrAcc >= 1) {
        arrAcc -= 1;
        let r = Math.random();
        let idx = 0;
        for (let i = 0; i < CR_CRASHES.length; i++) {
          r -= CR_CRASHES[i].weight;
          if (r <= 0) {
            idx = i;
            break;
          }
        }
        counts[idx] += 1;
        rawUnique += 1;
        crashTotal += 1;
        bucketFlash[idx] = 0.6;
        feed.unshift(`${crHex(CR_CRASHES[idx].off)} ${CR_CRASHES[idx].sig}`);
        if (feed.length > 9) feed.pop();
      }
      sessions += (rate / CR_RATE) * dt;
      const cfT = 100 * (1 - crashTotal / sessions);
      smooth.cf += (cfT - smooth.cf) * (1 - Math.exp(-6 * dt));
      bucketFlash = bucketFlash.map((v) => Math.max(0, v - dt * 2));
      flash = Math.max(0, flash - dt * 2);

      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- layout ---
      const pad = 18;
      const top = 92;
      const ph = Math.max(220, h - 52 - top);
      const lw = clampN(w * 0.38, 250, 420);
      const gh = clampN(ph * 0.5, 130, lw * 0.62);

      // --- game viewport ---
      labPanel(ctx, pad, top, lw, gh);
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad + 1, top + 1, lw - 2, gh - 2);
      ctx.clip();
      ctx.strokeStyle = '#1a1a22';
      ctx.lineWidth = 1;
      for (let k = 1; k < 10; k++) {
        ctx.beginPath();
        ctx.moveTo(pad + (lw / 10) * k, top);
        ctx.lineTo(pad + (lw / 10) * k, top + gh);
        ctx.moveTo(pad, top + (gh / 10) * k);
        ctx.lineTo(pad + lw, top + (gh / 10) * k);
        ctx.stroke();
      }
      const gx = (x: number) => pad + 8 + x * (lw - 16);
      const gy = (y: number) => top + 22 + y * (gh - 30);
      enemies.forEach((en) => {
        ctx.fillStyle = '#f45b7a';
        ctx.fillRect(gx(en.x) - 4, gy(en.y) - 4, 8, 8);
      });
      ragdolls.forEach((r) => {
        ctx.globalAlpha = Math.max(0, r.life);
        ctx.fillStyle = '#f5b82e';
        ctx.fillRect(gx(r.x) - 1.5, gy(r.y) - 1.5, 3, 3);
      });
      ctx.globalAlpha = 1;
      bullets.forEach((b) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx(b.x) - 2, gy(b.y) - 2, 4, 4);
      });
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(gx(player.x), gy(player.y), 6, 0, Math.PI * 2);
      ctx.fill();
      labText(ctx, 'LEVEL 4 · BUILD 1.8.2', pad + 10, top + 15, '#9896a0', L_LABEL);
      if (crashed) {
        const cr = CR_CRASHES[crashed.idx];
        ctx.fillStyle = 'rgba(40,0,10,0.72)';
        ctx.fillRect(pad, top, lw, gh);
        for (let k = 0; k < 7; k++) {
          const yy = top + Math.random() * gh;
          ctx.fillStyle = `rgba(244,91,122,${0.15 + Math.random() * 0.3})`;
          ctx.fillRect(pad + (Math.random() - 0.5) * 12, yy, lw, 2 + Math.random() * 6);
        }
        labText(ctx, 'PROCESS TERMINATED', pad + lw / 2, top + gh / 2 - 4, '#ff4d6d', '700 18px "Chakra Petch", sans-serif', 'center');
        labText(ctx, cr.sig, pad + lw / 2, top + gh / 2 + 16, '#ffd1d9', L_MONO, 'center');
      }
      ctx.restore();

      // --- trigger button + next crash chips ---
      btn.x = pad;
      btn.y = top + gh + 10;
      btn.w = lw;
      btn.h = 30;
      const hot = flash > 0.3 && now - flashT < 200;
      ctx.fillStyle = crashed ? '#2a1219' : hot ? '#f43f5e' : '#131318';
      ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
      labText(ctx, crashed ? 'RELAUNCHING…' : 'TRIGGER CRASH', btn.x + btn.w / 2, btn.y + 19, '#ffffff', '700 11px "Silkscreen", monospace', 'center');
      const cy2 = btn.y + btn.h + 8;
      const chipW = (lw - 2 * 6) / 3;
      CR_CRASHES.forEach((c, i) => {
        const x = pad + i * (chipW + 6);
        const isNext = nextCrash === i && !crashed;
        ctx.fillStyle = isNext ? '#2a1219' : '#101015';
        ctx.fillRect(x, cy2, chipW, 22);
        ctx.strokeStyle = isNext ? '#f43f5e' : '#282834';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, cy2 + 0.5, chipW - 1, 22 - 1);
        ctx.font = '700 8px "Silkscreen", monospace';
        labText(ctx, labFit(ctx, (isNext ? 'NEXT · ' : '') + c.name, chipW - 8), x + 5, cy2 + 14, isNext ? '#ffffff' : '#6b6b76', '700 8px "Silkscreen", monospace');
      });

      // --- breadcrumb strip (client side) ---
      const by = cy2 + 30;
      const bh = Math.max(50, top + ph - by);
      labPanel(ctx, pad, by, lw, bh);
      labText(ctx, 'PLAYER BREADCRUMBS', pad + 10, by + 15, '#9896a0', L_LABEL);
      ctx.font = L_SMALL;
      if (on) {
        const shown = crumbs.slice(-Math.max(1, Math.floor((bh - 26) / 14)));
        shown.forEach((c, i) => {
          const age = (gameT - c.t).toFixed(1);
          labText(ctx, labFit(ctx, `T-${age}s  ${c.s}`, lw - 20), pad + 10, by + 31 + i * 14, i === shown.length - 1 ? '#34d399' : '#9896a0', L_SMALL);
        });
      } else {
        labText(ctx, 'NONE CAPTURED — raw build ships no breadcrumb buffer', pad + 10, by + 33, '#7a3a48', L_SMALL);
      }

      // --- report card ---
      const rx = pad + lw + 16;
      const rw = Math.max(200, w - pad - rx);
      const rph = clampN(ph * 0.6, 150, 330);
      labPanel(ctx, rx, top, rw, rph);
      const rec = lastReport;
      const cr = rec ? CR_CRASHES[rec.idx] : null;
      ctx.font = L_SMALL;
      if (!rec || !cr) {
        labText(ctx, 'CRASH REPORT', rx + 10, top + 16, '#9896a0', L_LABEL);
        labText(ctx, 'Press TRIGGER CRASH to simulate a fleet crash,', rx + 10, top + 44, '#c9c7d0', L_BODY);
        labText(ctx, on ? 'and see it symbolicated, bucketed and triaged.' : 'and see what an unsymbolicated dump gives you.', rx + 10, top + 62, '#c9c7d0', L_BODY);
      } else if (xOn) {
        labText(ctx, `X-RAY · RAW ADDRESSES  vs  ${on ? 'RESOLVED SYMBOLS (DWARF / PDB)' : 'SYMBOLS (NOT UPLOADED)'}`, rx + 10, top + 16, '#22d3ee', L_LABEL);
        const half = (rw - 30) / 2;
        const rowH = 22;
        labText(ctx, 'RAW (WHAT THE DEVICE SENDS)', rx + 10, top + 34, '#f45b7a', '700 8px "Silkscreen", monospace');
        labText(ctx, 'RESOLVED (WHAT YOU READ)', rx + 20 + half, top + 34, on ? '#34d399' : '#6b6b76', '700 8px "Silkscreen", monospace');
        cr.raw.forEach((a, i) => {
          const y = top + 42 + i * rowH;
          ctx.fillStyle = '#14141b';
          ctx.fillRect(rx + 10, y, half, rowH - 3);
          ctx.fillRect(rx + 20 + half, y, half, rowH - 3);
          labText(ctx, `#${i} ${labFit(ctx, a, half - 28)}`, rx + 14, y + 14, '#f45b7a', L_SMALL);
          if (on) labText(ctx, labFit(ctx, `#${i} ${cr.sym[i]}`, half - 8), rx + 24 + half, y + 14, '#34d399', L_SMALL);
          else labText(ctx, `#${i} ?? (no .pdb for build)`, rx + 24 + half, y + 14, '#4a4a56', L_SMALL);
        });
        // breadcrumb timeline
        const ty = top + 42 + cr.raw.length * rowH + 14;
        labText(ctx, 'BREADCRUMB TIMELINE → CRASH', rx + 10, ty, on ? '#22d3ee' : '#6b6b76', '700 8px "Silkscreen", monospace');
        const tl = rec.crumbs;
        const span = rw - 40;
        ctx.strokeStyle = on ? '#22d3ee' : '#34343f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rx + 20, ty + 20);
        ctx.lineTo(rx + 20 + span, ty + 20);
        ctx.stroke();
        if (on) {
          tl.forEach((c, i) => {
            const x = rx + 20 + (span * (i + 0.5)) / (tl.length + 0.5);
            ctx.fillStyle = '#22d3ee';
            ctx.fillRect(x - 3, ty + 17, 6, 6);
            labText(ctx, labFit(ctx, c.s, span / (tl.length + 0.5) - 6), x - 3, ty + 36 + (i % 2) * 12, '#c9c7d0', L_SMALL);
          });
          ctx.fillStyle = '#f45b7a';
          ctx.fillRect(rx + 20 + span - 4, ty + 15, 8, 10);
        } else {
          labText(ctx, 'no breadcrumbs attached', rx + 20, ty + 40, '#4a4a56', L_SMALL);
          ctx.fillStyle = '#f45b7a';
          ctx.fillRect(rx + 20 + span - 4, ty + 15, 8, 10);
        }
      } else if (!on) {
        labText(ctx, 'RAW CRASH DUMP · UNSYMBOLICATED', rx + 10, top + 16, '#f45b7a', L_LABEL);
        labText(ctx, `${cr.raw[0]} ${cr.sig}`, rx + 10, top + 42, '#ffffff', '700 13px "JetBrains Mono", monospace');
        cr.raw.forEach((a, i) => labText(ctx, `#${i}  ${a}  ?? (unknown)`, rx + 10, top + 66 + i * 15, '#9896a0', L_SMALL));
        labText(ctx, 'breadcrumbs: none · metadata: none · group: ??? (unique address)', rx + 10, top + 66 + cr.raw.length * 15 + 12, '#7a3a48', L_SMALL);
        labText(ctx, 'TRIAGE: impossible — which file? which line? which level?', rx + 10, top + 66 + cr.raw.length * 15 + 30, '#f45b7a', L_LABEL);
      } else {
        labText(ctx, 'SYMBOLICATED CRASH REPORT', rx + 10, top + 16, '#34d399', L_LABEL);
        labText(ctx, cr.name.toUpperCase(), rx + rw - 10, top + 16, '#ffffff', L_LABEL, 'right');
        ctx.font = '700 14px "JetBrains Mono", monospace';
        labText(ctx, labFit(ctx, cr.top, rw - 20), rx + 10, top + 42, '#ffffff', '700 14px "JetBrains Mono", monospace');
        cr.sym.forEach((s, i) => labText(ctx, labFit(ctx, `#${i}  ${s}`, rw - 20), rx + 10, top + 64 + i * 15, i === 0 ? '#34d399' : '#9896a0', L_SMALL));
        const cy3 = top + 64 + cr.sym.length * 15 + 12;
        labText(ctx, 'BREADCRUMBS', rx + 10, cy3, '#22d3ee', '700 8px "Silkscreen", monospace');
        const chain = rec.crumbs.slice(-3).map((c) => c.s).join(' → ');
        labText(ctx, labFit(ctx, chain, rw - 20), rx + 10, cy3 + 15, '#c9c7d0', L_SMALL);
        labText(ctx, labFit(ctx, cr.meta, rw - 20), rx + 10, cy3 + 31, '#9896a0', L_SMALL);
        labText(ctx, `BUCKET #${CR_CRASHES.indexOf(cr) + 1} · ${labInt(counts[rec.idx])} EVENTS · TRIAGE 2 min`, rx + 10, cy3 + 49, '#34d399', L_LABEL);
      }

      // --- fleet panel ---
      const fy = top + rph + 10;
      const fh = Math.max(80, top + ph - fy);
      labPanel(ctx, rx, fy, rw, fh);
      labText(ctx, on ? 'FLEET · DEDUPLICATED ISSUE BUCKETS' : `FLEET · ${labInt(rawUnique)} RAW DUMPS · NO GROUPING`, rx + 10, fy + 16, on ? '#34d399' : '#f45b7a', L_LABEL);
      labText(ctx, `${labInt(fleet)} players · ${rate.toFixed(1)} crashes/s`, rx + rw - 10, fy + 16, '#9896a0', L_SMALL, 'right');
      if (on) {
        const total = counts.reduce((a, b) => a + b, 0);
        const rowH = clampN((fh - 30) / 3, 22, 40);
        CR_CRASHES.forEach((c, i) => {
          const y = fy + 26 + i * rowH;
          const frac = counts[i] / Math.max(1, total);
          const bw = rw - 20;
          ctx.fillStyle = '#14141b';
          ctx.fillRect(rx + 10, y, bw, rowH - 6);
          ctx.fillStyle = i === 0 ? '#f43f5e' : i === 1 ? '#f59e0b' : '#a78bfa';
          ctx.globalAlpha = 0.55 + 0.45 * bucketFlash[i];
          ctx.fillRect(rx + 10, y, bw * frac, rowH - 6);
          ctx.globalAlpha = 1;
          labText(ctx, labFit(ctx, `${c.name} · ${c.top}`, bw - 80), rx + 16, y + (rowH - 6) / 2 + 4, '#ffffff', L_SMALL);
          labText(ctx, labInt(counts[i]), rx + 10 + bw - 6, y + (rowH - 6) / 2 + 4, '#ffffff', '700 11px "JetBrains Mono", monospace', 'right');
        });
      } else {
        const lh = clampN((fh - 30) / 9, 11, 15);
        feed.forEach((l, i) => {
          if (fy + 28 + i * lh > fy + fh - 6) return;
          ctx.globalAlpha = 1 - i * 0.07;
          labText(ctx, `${l}   ?? unknown · unique`, rx + 10, fy + 32 + i * lh, '#9896a0', L_SMALL);
        });
        ctx.globalAlpha = 1;
      }

      // --- telemetry ---
      const sY = h - 40;
      const colW = (w - 36 - 3 * 14) / 4;
      statRow(ctx, 18, sY, colW, 'CRASH-FREE RATE', on ? `${smooth.cf.toFixed(1)}%` : 'UNKNOWN', on ? '#34d399' : '#7a7a86', on ? 1 : undefined);
      statRow(ctx, 18 + (colW + 14), sY, colW, 'OPEN BUCKETS', on ? `${CR_CRASHES.length}` : `${labInt(rawUnique)}`, on ? '#34d399' : '#f45b7a', on ? 0.05 : 1);
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'TRIAGE TIME', on ? '2 min' : 'Unknown', on ? '#34d399' : '#f45b7a');
      statRow(ctx, 18 + 3 * (colW + 14), sY, colW, 'FLEET SIZE', `${labInt(fleet / 1000)}k`, '#c9c7d0');

      drawLabHeader(
        ctx,
        `SCENE · LIVE FLEET · ${labInt(fleet / 1000)}k PLAYERS`,
        on ? 'SYMBOLICATED CRASH PIPELINE · SOURCE LINES + BREADCRUMBS' : 'RAW UNSYMBOLICATED DUMPS · HEX OFFSETS ONLY',
        on ? 'Every crash resolves to a source line, carries breadcrumbs, and groups into a bucket.' : 'Each crash is a unique hex address — impossible to group or triage.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${on ? 'Symbolicated' : 'Raw'} · ${on ? `crash-free ${smooth.cf.toFixed(1)}% · ${CR_CRASHES.length} buckets · triage 2 min` : `${labInt(rawUnique)} unique dumps · triage unknown`} · fleet ${labInt(fleet / 1000)}k`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 39: BLIND REVIEW (double-blind A/B vs labeled, biased review)
   ============================================================================ */
// Two real software-rendered builds of the same 96x64 scene: the OLD legacy
// build is clean (q = 1: smooth 1.2px edge coverage, 64 shading levels, full
// floor detail, zero noise) and the NEW rewrite is degraded by Quality Delta
// (hard aliased edges, banded shading, flat detail, dither noise). A panel of
// reviewers is modeled with a logistic choice rule; a visible "YOUR PR" label
// adds a fixed expectation-bias offset in log-odds toward the rewrite.
const BR_W = 96;
const BR_H = 64;
const BR_ROUNDS = 5;
const BR_BIAS = 2.2;
const BR_SENS = 4.5;
const brSig = (z: number) => 1 / (1 + Math.exp(-z));
const brBinomP = (k: number, n: number) => {
  let tot = 0;
  let c = 1;
  for (let i = 0; i <= n; i++) {
    if (i > 0) c = (c * (n - i + 1)) / i;
    if (i >= k) tot += c;
  }
  return tot / Math.pow(2, n);
};

const brRender = (q: number, round: number): HTMLCanvasElement => {
  const cv = document.createElement('canvas');
  cv.width = BR_W;
  cv.height = BR_H;
  const c = cv.getContext('2d');
  if (!c) return cv;
  const img = c.createImageData(BR_W, BR_H);
  const d = img.data;
  const lx = -0.7 + 1.4 * hash01(round * 3.1 + 1);
  const ln = Math.hypot(lx, -0.6, 0.75);
  const L = [lx / ln, -0.6 / ln, 0.75 / ln];
  const hl = Math.hypot(L[0], L[1], L[2] + 1);
  const Hv = [L[0] / hl, L[1] / hl, (L[2] + 1) / hl];
  const base = [
    0.25 + 0.65 * hash01(round * 5.3 + 2),
    0.25 + 0.65 * hash01(round * 6.7 + 4),
    0.25 + 0.65 * hash01(round * 8.1 + 6),
  ];
  const cx = BR_W * (0.34 + 0.32 * hash01(round * 7.7 + 3));
  const cy = BR_H * 0.46;
  const R = BR_H * 0.3;
  const aa = 0.12 + 1.08 * q;
  const levels = Math.round(4 + 60 * q * q);
  const detail = 0.35 + 0.65 * q;
  const noise = (1 - q) * 0.07;
  const hor = BR_H * 0.66;
  const ax = 3;
  const ay = BR_H - 5;
  const bx = BR_W * 0.28;
  const by = 7;
  const lvx = bx - ax;
  const lvy = by - ay;
  const lv2 = lvx * lvx + lvy * lvy;
  for (let y = 0; y < BR_H; y++) {
    for (let x = 0; x < BR_W; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let r: number;
      let g: number;
      let b: number;
      if (py < hor) {
        const k = py / hor;
        r = 0.07 + 0.05 * k;
        g = 0.08 + 0.06 * k;
        b = 0.12 + 0.09 * k;
      } else {
        const v = (py - hor) / (BR_H - hor);
        const zz = 1 / (v + 0.14);
        const xx = ((px - BR_W / 2) / BR_W) * zz * 5;
        const ck = (Math.floor(xx) + Math.floor(zz * 2.2)) & 1 ? 1 : -1;
        const f = 0.17 + 0.1 * v + detail * 0.08 * ck;
        r = f;
        g = f;
        b = f * 1.05;
      }
      // contact shadow
      const sdx = (px - (cx + 4)) / (R * 1.25);
      const sdy = (py - (hor + 6)) / (R * 0.32);
      const sh0 = Math.max(0, 1 - (sdx * sdx + sdy * sdy));
      r *= 1 - 0.55 * sh0;
      g *= 1 - 0.55 * sh0;
      b *= 1 - 0.55 * sh0;
      // thin diagonal line (aliasing probe)
      const tt = clampN(((px - ax) * lvx + (py - ay) * lvy) / lv2, 0, 1);
      const dd = Math.hypot(px - (ax + tt * lvx), py - (ay + tt * lvy));
      const lc = clampN(0.5 + (0.75 - dd) / aa, 0, 1);
      if (lc > 0) {
        r += (0.92 - r) * lc;
        g += (0.92 - g) * lc;
        b += (0.8 - b) * lc;
      }
      // sphere
      const dx = (px - cx) / R;
      const dy = (py - cy) / R;
      const rr = dx * dx + dy * dy;
      const cov = clampN(0.5 + (R - Math.sqrt(rr) * R) / aa, 0, 1);
      if (cov > 0) {
        const nz = Math.sqrt(Math.max(0, 1 - Math.min(rr, 1)));
        const ndl = Math.max(0, dx * L[0] + dy * L[1] + nz * L[2]);
        let sh = 0.1 + 0.9 * ndl;
        sh = Math.round(sh * levels) / levels;
        const sp = Math.pow(Math.max(0, dx * Hv[0] + dy * Hv[1] + nz * Hv[2]), 40) * 0.55 * (0.5 + 0.5 * q);
        r += (base[0] * sh + sp - r) * cov;
        g += (base[1] * sh + sp - g) * cov;
        b += (base[2] * sh + sp - b) * cov;
      }
      if (noise > 0) {
        const n = (hash01(x * 12.9 + y * 78.2 + round * 3.7) - 0.5) * 2 * noise;
        r += n;
        g += n;
        b += n;
      }
      const o = (y * BR_W + x) * 4;
      d[o] = Math.pow(clampN(r, 0, 1), 1 / 2.2) * 255;
      d[o + 1] = Math.pow(clampN(g, 0, 1), 1 / 2.2) * 255;
      d[o + 2] = Math.pow(clampN(b, 0, 1), 1 / 2.2) * 255;
      d[o + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  return cv;
};

const BlindReviewLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, delta: params.delta ?? 55, xray, onReadout });
  propsRef.current = { enabled, delta: params.delta ?? 55, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let seed = 1 + Math.floor(Math.random() * 90000);
    let round = 0;
    let votes: boolean[] = []; // true = picked the OLD (objectively cleaner) build
    let lastOn = propsRef.current.enabled;
    const cache = new Map<string, HTMLCanvasElement>();
    const getImg = (q: number, r: number) => {
      const key = `${q.toFixed(3)}|${r}`;
      let im = cache.get(key);
      if (!im) {
        im = brRender(q, r);
        cache.set(key, im);
        if (cache.size > 40) cache.delete(cache.keys().next().value as string);
      }
      return im;
    };
    const oldLeftFor = (on: boolean, r: number) => (on ? hash01(seed * 0.37 + r * 9.13 + 0.5) < 0.5 : false);
    const newSession = () => {
      seed = 1 + Math.floor(Math.random() * 90000);
      round = 0;
      votes = [];
    };
    const vote = (left: boolean) => {
      if (round >= BR_ROUNDS) return;
      const oldLeft = oldLeftFor(propsRef.current.enabled, round);
      votes.push(left === oldLeft);
      round++;
    };

    const bVoteL = { x: 0, y: 0, w: 0, h: 0 };
    const bVoteR = { x: 0, y: 0, w: 0, h: 0 };
    const bNew = { x: 0, y: 0, w: 0, h: 0 };
    const inB = (b: typeof bNew, mx: number, my: number) => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h;
    let flashT = 0;
    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (inB(bVoteL, mx, my)) vote(true);
      else if (inB(bVoteR, mx, my)) vote(false);
      else if (inB(bNew, mx, my)) newSession();
      else return;
      flashT = performance.now();
    };
    canvas.addEventListener('pointerdown', onDown);

    const roseBtn = (b: typeof bNew, label: string, dim: boolean, hot: boolean) => {
      ctx.fillStyle = dim ? '#0d0d11' : hot ? '#f43f5e' : '#131318';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = dim ? '#34343f' : '#f43f5e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      labText(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 4, dim ? '#4a4a56' : '#ffffff', '700 11px "Silkscreen", monospace', 'center');
    };

    let frame = 0;
    let rafId = 0;
    const loop = (now: number) => {
      const { enabled: on, delta: dRaw, xray: xOn, onReadout: report } = propsRef.current;
      if (on !== lastOn) {
        lastOn = on;
        newSession();
      }
      const delta = clampN(dRaw / 100, 0.1, 1);
      const qNew = 1 - 0.9 * delta;
      const done = round >= BR_ROUNDS;
      const showRound = Math.min(round, BR_ROUNDS - 1);

      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      const pad = 18;
      const top = 92;
      const gap = 14;
      const pw = (w - pad * 2 - gap) / 2;
      const availH = h - top - 52 - 150;
      const imgH = Math.min((pw - 2) / 1.5, Math.max(80, availH - 23));
      const imgW = imgH * 1.5;
      const ph = 23 + imgH;

      // --- panels ---
      const oldLeft = oldLeftFor(on, showRound);
      const sides: Array<{ x: number; isOld: boolean }> = [
        { x: pad, isOld: oldLeft },
        { x: pad + pw + gap, isOld: !oldLeft },
      ];
      sides.forEach((s, i) => {
        labPanel(ctx, s.x, top, pw, ph);
        const label = on
          ? i === 0
            ? 'BUILD A'
            : 'BUILD B'
          : s.isOld
            ? 'OLD LEGACY'
            : 'NEW REWRITE (YOUR PR)';
        const lc = on ? '#c9c7d0' : s.isOld ? '#9896a0' : '#f43f5e';
        labText(ctx, `${i === 0 ? 'LEFT' : 'RIGHT'} · ${label}`, s.x + 10, top + 15, lc, L_LABEL);
        if (!on && !s.isOld) {
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(s.x + pw - 70, top + 6, 60, 12);
          labText(ctx, 'NEW ★', s.x + pw - 40, top + 15, '#09090c', '700 8px "Silkscreen", monospace', 'center');
        }
        const im = getImg(s.isOld ? 1 : qNew, showRound);
        const ix = s.x + (pw - imgW) / 2;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(im, ix, top + 22, imgW, imgH);
        ctx.strokeStyle = '#282834';
        ctx.strokeRect(ix + 0.5, top + 22.5, imgW - 1, imgH - 1);
        if (xOn) {
          ctx.fillStyle = 'rgba(9,9,12,0.8)';
          ctx.fillRect(ix, top + 22 + imgH - 34, imgW, 34);
          labText(ctx, `GROUND TRUTH: ${s.isOld ? 'OLD LEGACY' : 'NEW REWRITE'}`, ix + 8, top + 22 + imgH - 20, s.isOld ? '#34d399' : '#f45b7a', L_SMALL);
          labText(ctx, `quality q = ${(s.isOld ? 1 : qNew).toFixed(2)} · ${s.isOld ? 'cleaner build' : 'degraded build'}`, ix + 8, top + 22 + imgH - 7, '#c9c7d0', L_SMALL);
        }
      });

      // --- buttons ---
      const by = top + ph + 10;
      const bw = (w - pad * 2 - 2 * 10) / 3;
      Object.assign(bVoteL, { x: pad, y: by, w: bw, h: 30 });
      Object.assign(bVoteR, { x: pad + bw + 10, y: by, w: bw, h: 30 });
      Object.assign(bNew, { x: pad + 2 * (bw + 10), y: by, w: bw, h: 30 });
      const hot = now - flashT < 160;
      roseBtn(bVoteL, 'VOTE LEFT', done, hot && !done);
      roseBtn(bVoteR, 'VOTE RIGHT', done, false);
      roseBtn(bNew, 'NEW SESSION', false, hot && done);

      // --- results / scorecard ---
      const ry = by + 40;
      const rh = Math.max(60, h - 52 - ry);
      labPanel(ctx, pad, ry, w - pad * 2, rh);
      // round pips
      for (let i = 0; i < BR_ROUNDS; i++) {
        const x = pad + 10 + i * 20;
        const voted = i < votes.length;
        ctx.fillStyle = done ? (votes[i] ? '#34d399' : '#f45b7a') : voted ? '#4a4a56' : i === round ? '#f43f5e' : '#14141b';
        ctx.fillRect(x, ry + 10, 14, 14);
        ctx.strokeStyle = '#282834';
        ctx.strokeRect(x + 0.5, ry + 10.5, 13, 13);
      }
      const tx = pad + 10 + BR_ROUNDS * 20 + 8;
      const tw = w - pad * 2 - (tx - pad) - 10;
      const correct = votes.filter(Boolean).length;
      ctx.font = L_SMALL;
      const pBlind = brSig(BR_SENS * delta);
      const pLab = brSig(BR_SENS * delta - BR_BIAS);
      if (!done) {
        labText(ctx, labFit(ctx, `ROUND ${round + 1}/${BR_ROUNDS} — which render has cleaner edges, smoother shading and crisper floor detail?`, tw), tx, ry + 21, '#ffffff', L_SMALL);
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, on ? 'Labels hidden · left/right reshuffled each round · judge the pixels only' : "Labels visible · 'YOUR PR' primes you to favor the rewrite", tw), pad + 10, ry + 44, on ? '#34d399' : '#f59e0b', L_SMALL);
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, 'Quality Δ ' + Math.round(delta * 100) + '% · the OLD build is objectively cleaner by exactly that margin', w - pad * 2 - 20), pad + 10, ry + 62, '#6b6b76', L_SMALL);
      } else {
        const pv = brBinomP(correct, BR_ROUNDS);
        labText(ctx, labFit(ctx, `${on ? 'UNBLINDED' : 'LABELED'} SCORECARD · picked OLD ${correct}/${BR_ROUNDS} = ${Math.round((correct / BR_ROUNDS) * 100)}% · binomial p = ${pv.toFixed(3)}`, tw), tx, ry + 21, correct >= 4 ? '#34d399' : '#f59e0b', L_SMALL);
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, pv <= 0.05 ? 'Significant: your preference is real, not luck.' : 'Not significant: 5 rounds cannot rule out guessing (p > 0.05) — run more rounds.', w - pad * 2 - 20), pad + 10, ry + 42, '#9896a0', L_SMALL);
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, `Panel of 200 simulated reviewers → picks OLD (better): blind ${Math.round(pBlind * 100)}% vs labeled ${Math.round(pLab * 100)}%`, w - pad * 2 - 20), pad + 10, ry + 60, '#c9c7d0', L_SMALL);
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, `Expectation bias cost: ${Math.round((pBlind - pLab) * 100)} points of correct judgments`, w - pad * 2 - 20), pad + 10, ry + 78, '#f45b7a', L_SMALL);
      }
      if (xOn) {
        // x-ray: seed + hidden per-round assignment + bias comparison bars
        const bx0 = pad + 10;
        const by0 = ry + (done ? 92 : 78);
        if (by0 + 30 < ry + rh) {
          ctx.font = L_SMALL;
          labText(ctx, labFit(ctx, `X-RAY · shuffle seed #${seed} · OLD side per round: ` + Array.from({ length: BR_ROUNDS }, (_, i) => (oldLeftFor(on, i) ? 'L' : 'R')).join(' '), w - pad * 2 - 20), bx0, by0, '#22d3ee', L_SMALL);
          const barW = Math.min(220, (w - pad * 2 - 40) / 2);
          labText(ctx, `BLIND ${Math.round(pBlind * 100)}%`, bx0, by0 + 16, '#34d399', '700 8px "Silkscreen", monospace');
          labBar(ctx, bx0 + 74, by0 + 8, barW, 9, pBlind, '#34d399');
          labText(ctx, `LABELED ${Math.round(pLab * 100)}%`, bx0, by0 + 30, '#f59e0b', '700 8px "Silkscreen", monospace');
          labBar(ctx, bx0 + 74, by0 + 22, barW, 9, pLab, '#f59e0b');
        }
      }

      // --- telemetry ---
      const sY = h - 40;
      const colW = (w - 36 - 3 * 14) / 4;
      const acc = votes.length ? (correct / votes.length) * 100 : -1;
      statRow(ctx, 18, sY, colW, 'ROUND', `${Math.min(round + 1, BR_ROUNDS)}/${BR_ROUNDS}`, '#c9c7d0');
      statRow(ctx, 18 + (colW + 14), sY, colW, 'UNBIASED ACCURACY', acc < 0 ? '—' : `${Math.round(acc)}%`, acc < 0 ? '#7a7a86' : acc >= 80 ? '#34d399' : '#f59e0b', acc < 0 ? undefined : acc / 100);
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'BLINDING', on ? 'ACTIVE' : 'BIASED', on ? '#34d399' : '#f45b7a');
      statRow(ctx, 18 + 3 * (colW + 14), sY, colW, 'QUALITY Δ', `${Math.round(delta * 100)}%`, '#c9c7d0');

      drawLabHeader(
        ctx,
        'SCENE · 5-ROUND SIDE-BY-SIDE REVIEW',
        on ? 'DOUBLE-BLIND RANDOMIZED REVIEW' : 'LABELED REVIEW · EXPECTATION BIAS',
        on ? 'Neutral BUILD A / BUILD B, placement reshuffled — only the pixels can sway you.' : "The label 'NEW REWRITE (YOUR PR)' tells you what to expect — and you will see it."
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${on ? 'Double-blind' : 'Labeled'} · round ${Math.min(round + 1, BR_ROUNDS)}/${BR_ROUNDS} · accuracy ${acc < 0 ? '—' : Math.round(acc) + '%'} · blinding ${on ? 'ACTIVE' : 'BIASED'}`
        );
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      cache.clear();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 40: REFERENCE MATCHING (photo targets: grey ball, chrome ball, color chart)
   ============================================================================ */
// A real photographed reference (18% grey card ball = sRGB 118, chrome ball with
// a softbox highlight, 6 ColorChecker patches) is compared against a CG render
// of the same set. CG linear radiance = albedo x lighting x 2^EV x lightColor,
// where lightColor comes from the Planckian-locus fit for Key Light Color Temp
// (normalized to the 5600K the reference was shot at, luminance preserved), and
// everything is sRGB-encoded exactly like the photo.
const PR_W = 300;
const PR_H = 200;
const PR_REF_K = 5600;
const PR_GREY_REF = 118;
const PR_CHROME_REF = 249;
const prEnc = (l: number) => {
  const v = clampN(l, 0, 1);
  return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
};
const prDec = (s: number) => (s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4));
const prKelvin = (T: number): [number, number, number] => {
  const t = T / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [prDec(clampN(r, 0, 255) / 255), prDec(clampN(g, 0, 255) / 255), prDec(clampN(b, 0, 255) / 255)];
};
const prGain = (T: number): [number, number, number] => {
  const a = prKelvin(T);
  const r = prKelvin(PR_REF_K);
  const g = [a[0] / r[0], a[1] / r[1], a[2] / r[2]];
  const y = 0.2126 * g[0] + 0.7152 * g[1] + 0.0722 * g[2];
  return [g[0] / y, g[1] / y, g[2] / y];
};
const PR_LV = (() => {
  const l = Math.hypot(-0.5, -0.6, 0.62);
  return [-0.5 / l, -0.6 / l, 0.62 / l];
})();
const PR_CHART = [
  [115, 82, 68],
  [194, 150, 130],
  [98, 122, 157],
  [87, 108, 67],
  [224, 124, 47],
  [243, 243, 242],
].map((c) => c.map((v) => prDec(v / 255)));
const PR_GREY = { cx: 62, cy: 96, R: 44 };
const PR_CHR = { cx: 160, cy: 96, R: 44 };
const PR_CH0 = { x: 214, y: 56, pw: 24, ph: 36, gap: 4 };
const prSmooth = (a: number, b: number, x: number) => {
  const t = clampN((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const prEnv = (rx: number, ry: number, rz: number): [number, number, number] => {
  let c: [number, number, number];
  if (ry < -0.05) {
    const k = 0.6 + 0.8 * Math.min(1, -ry);
    c = [0.2 * k, 0.28 * k, 0.45 * k];
  } else if (ry < 0.05) {
    c = [0.5, 0.5, 0.46];
  } else {
    c = [0.07, 0.06, 0.05];
  }
  const kd = rx * PR_LV[0] + ry * PR_LV[1] + rz * PR_LV[2];
  const s = prSmooth(0.955, 0.985, kd);
  return [c[0] + (1 - c[0]) * s, c[1] + (1 - c[1]) * s, c[2] + (1 - c[2]) * s];
};

const prRender = (ev: number, gain: [number, number, number], hero: boolean, falseColor: boolean) => {
  const out = new Uint8ClampedArray(PR_W * PR_H * 4);
  const ex = Math.pow(2, ev);
  const spheres = [PR_GREY, PR_CHR];
  const heroAlb = [
    [0.45, 0.17, 0.09],
    [0.06, 0.28, 0.3],
  ];
  for (let y = 0; y < PR_H; y++) {
    for (let x = 0; x < PR_W; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      // backdrop: neutral wall + table, key-lit
      const table = py > PR_H * 0.74;
      let alb = table ? 0.22 : 0.12;
      let e = 0.9 - 0.25 * (px / PR_W) * 0.6 - (table ? 0.1 : 0) * 0;
      let rgb: [number, number, number] = [alb * e * ex * gain[0], alb * e * ex * gain[1], alb * e * ex * gain[2]];
      // chart / hero block
      const frame = { x: PR_CH0.x - 4, y: PR_CH0.y - 4, w: 3 * PR_CH0.pw + 2 * PR_CH0.gap + 8, h: 2 * PR_CH0.ph + PR_CH0.gap + 8 };
      if (px >= frame.x && px <= frame.x + frame.w && py >= frame.y && py <= frame.y + frame.h) {
        if (hero) {
          const k = 0.55 + 0.45 * ((frame.y + frame.h - py) / frame.h);
          const a = [0.35, 0.38, 0.5];
          rgb = [a[0] * k * ex * gain[0], a[1] * k * ex * gain[1], a[2] * k * ex * gain[2]];
        } else {
          rgb = [0.03 * ex * gain[0], 0.03 * ex * gain[1], 0.03 * ex * gain[2]];
          const ci = Math.floor((px - PR_CH0.x) / (PR_CH0.pw + PR_CH0.gap));
          const cj = Math.floor((py - PR_CH0.y) / (PR_CH0.ph + PR_CH0.gap));
          if (ci >= 0 && ci < 3 && cj >= 0 && cj < 2) {
            const lx = px - PR_CH0.x - ci * (PR_CH0.pw + PR_CH0.gap);
            const ly = py - PR_CH0.y - cj * (PR_CH0.ph + PR_CH0.gap);
            if (lx >= 0 && lx < PR_CH0.pw && ly >= 0 && ly < PR_CH0.ph) {
              const p = PR_CHART[cj * 3 + ci];
              rgb = [p[0] * ex * gain[0], p[1] * ex * gain[1], p[2] * ex * gain[2]];
            }
          }
        }
      }
      // spheres
      for (let si = 0; si < 2; si++) {
        const s = spheres[si];
        const dx = (px - s.cx) / s.R;
        const dy = (py - s.cy) / s.R;
        const rr = dx * dx + dy * dy;
        const cov = clampN(0.5 + (s.R - Math.sqrt(rr) * s.R) / 1.1, 0, 1);
        if (cov <= 0) continue;
        const nz = Math.sqrt(Math.max(0, 1 - Math.min(rr, 1)));
        let c: [number, number, number];
        if (!hero && si === 1) {
          const rx = 2 * nz * dx;
          const ry = 2 * nz * dy;
          const rz = 2 * nz * nz - 1;
          const env = prEnv(rx, ry, rz);
          c = [env[0] * 0.95 * ex * gain[0], env[1] * 0.95 * ex * gain[1], env[2] * 0.95 * ex * gain[2]];
        } else {
          const ndl = Math.max(0, dx * PR_LV[0] + dy * PR_LV[1] + nz * PR_LV[2]);
          const E = 0.22 + 0.78 * ndl;
          const a = hero ? heroAlb[si] : [0.18, 0.18, 0.18];
          c = [a[0] * E * ex * gain[0], a[1] * E * ex * gain[1], a[2] * E * ex * gain[2]];
        }
        rgb = [rgb[0] + (c[0] - rgb[0]) * cov, rgb[1] + (c[1] - rgb[1]) * cov, rgb[2] + (c[2] - rgb[2]) * cov];
      }
      const o = (y * PR_W + x) * 4;
      let r8 = Math.round(prEnc(rgb[0]) * 255);
      let g8 = Math.round(prEnc(rgb[1]) * 255);
      let b8 = Math.round(prEnc(rgb[2]) * 255);
      if (falseColor) {
        const Y = 0.2126 * r8 + 0.7152 * g8 + 0.0722 * b8;
        let fc: [number, number, number];
        if (Y < 10) fc = [91, 33, 182];
        else if (Y < 40) fc = [29, 78, 216];
        else if (Y < 100) fc = [14, 116, 144];
        else if (Y < 136) fc = [34, 197, 94];
        else if (Y < 190) fc = [150, 150, 158];
        else if (Y < 235) fc = [250, 204, 21];
        else if (Y < 250) fc = [249, 115, 22];
        else fc = [239, 68, 68];
        if (Y >= 111 && Y <= 125 && ((x + y) >> 2) & 1) fc = [255, 255, 255];
        r8 = fc[0];
        g8 = fc[1];
        b8 = fc[2];
      }
      out[o] = r8;
      out[o + 1] = g8;
      out[o + 2] = b8;
      out[o + 3] = 255;
    }
  }
  return out;
};

const PhotoReferenceLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, ev: params.ev ?? -0.8, temp: params.temp ?? 4400, xray, onReadout });
  propsRef.current = { enabled, ev: params.ev ?? -0.8, temp: params.temp ?? 4400, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mk = () => {
      const c = document.createElement('canvas');
      c.width = PR_W;
      c.height = PR_H;
      return c;
    };
    const refCv = mk();
    const cgCv = mk();
    const refCtx = refCv.getContext('2d');
    const cgCtx = cgCv.getContext('2d');
    let sig = '';
    let frame = 0;
    let rafId = 0;

    const loop = () => {
      const { enabled: on, ev: evRaw, temp: tRaw, xray: xOn, onReadout: report } = propsRef.current;
      const ev = clampN(evRaw, -2, 2);
      const temp = clampN(tRaw, 3200, 8500);
      const gain = prGain(temp);
      const s2 = `${ev.toFixed(3)}|${temp}|${on}|${xOn}`;
      if (s2 !== sig && refCtx && cgCtx) {
        sig = s2;
        refCtx.putImageData(new ImageData(prRender(0, [1, 1, 1], !on, xOn), PR_W, PR_H), 0, 0);
        cgCtx.putImageData(new ImageData(prRender(ev, gain, !on, xOn), PR_W, PR_H), 0, 0);
      }

      // --- calibration measurements (same math the render uses) ---
      const ex = Math.pow(2, ev);
      const greyLin = [0.18 * ex * gain[0], 0.18 * ex * gain[1], 0.18 * ex * gain[2]];
      const greyY = prEnc(0.18 * ex) * 255;
      const greyRGB = greyLin.map((l) => prEnc(l) * 255);
      const chromeY = prEnc(0.95 * ex) * 255;
      const lumErr = Math.abs(greyY - 117.7) / 117.7;
      const chromaErr = Math.max(...greyRGB.map((v) => Math.abs(v / Math.max(1, greyY) - 1)));
      const chromeErr = Math.abs(chromeY - 249.3) / 249.3;
      const worst = Math.max(lumErr, chromaErr, chromeErr);
      const matched = lumErr <= 0.02 && chromaErr <= 0.02 && chromeErr <= 0.02;
      const matchPct = 100 * clampN(1 - worst / 0.35, 0, 1);

      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      const pad = 18;
      const top = 92;
      const gap = 14;
      const pw = (w - pad * 2 - gap) / 2;
      const availH = h - top - 52 - 118;
      const imgH = Math.min((pw - 2) / 1.5, Math.max(80, availH - 20));
      const imgW = imgH * 1.5;
      const ph = 20 + imgH;
      const accent = matched ? '#34d399' : '#f59e0b';

      const panels = [
        { x: pad, cv: refCv, title: `REFERENCE PHOTO · ${PR_REF_K}K · 0.0 EV${on ? '' : ' · NO GREY CARD SHOT'}`, ref: true },
        { x: pad + pw + gap, cv: cgCv, title: `CG RENDER · ${Math.round(temp)}K · ${ev >= 0 ? '+' : ''}${ev.toFixed(2)} EV`, ref: false },
      ];
      panels.forEach((p) => {
        labPanel(ctx, p.x, top, pw, ph);
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, p.title, pw - 20), p.x + 10, top + 14, p.ref ? '#c9c7d0' : on ? accent : '#f43f5e', L_LABEL);
        const ix = p.x + (pw - imgW) / 2;
        const iy = top + 20;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(p.cv, ix, iy, imgW, imgH);
        ctx.strokeStyle = '#282834';
        ctx.strokeRect(ix + 0.5, iy + 0.5, imgW - 1, imgH - 1);
        if (on) {
          const k = imgW / PR_W;
          const ring = (cx: number, cy: number) => {
            ctx.strokeStyle = p.ref ? '#22d3ee' : accent;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(ix + cx * k - 6, iy + cy * k - 6, 12, 12);
          };
          ring(PR_GREY.cx + PR_GREY.R * PR_LV[0], PR_GREY.cy + PR_GREY.R * PR_LV[1]);
          const hl = Math.hypot(PR_LV[0], PR_LV[1], PR_LV[2] + 1);
          ring(PR_CHR.cx + (PR_CHR.R * PR_LV[0]) / hl, PR_CHR.cy + (PR_CHR.R * PR_LV[1]) / hl);
          labText(ctx, '18% GREY', ix + PR_GREY.cx * k, iy + (PR_GREY.cy + PR_GREY.R + 11) * k, '#9896a0', '700 8px "Silkscreen", monospace', 'center');
          labText(ctx, 'CHROME', ix + PR_CHR.cx * k, iy + (PR_CHR.cy + PR_CHR.R + 11) * k, '#9896a0', '700 8px "Silkscreen", monospace', 'center');
          labText(ctx, 'COLOR CHART', ix + (PR_CH0.x + 40) * k, iy + (PR_CH0.y + 2 * PR_CH0.ph + PR_CH0.gap + 15) * k, '#9896a0', '700 8px "Silkscreen", monospace', 'center');
        }
        if (xOn) {
          ctx.fillStyle = 'rgba(9,9,12,0.78)';
          ctx.fillRect(ix, iy + imgH - 16, imgW, 16);
          labText(ctx, 'FALSE COLOR · GREEN = 18% MID-GREY · WHITE ZEBRA = 118 ±6', ix + 6, iy + imgH - 5, '#22d3ee', '700 8px "Silkscreen", monospace');
        }
      });

      // --- readout table ---
      const ty = top + ph + 10;
      const th = Math.max(86, h - 52 - ty);
      labPanel(ctx, pad, ty, w - pad * 2, th);
      if (on) {
        const c1 = pad + 12;
        const cols = [c1, c1 + 190, c1 + 280, c1 + 370];
        labText(ctx, 'CALIBRATION TARGET', cols[0], ty + 16, '#9896a0', '700 8px "Silkscreen", monospace');
        labText(ctx, 'REF', cols[1], ty + 16, '#22d3ee', '700 8px "Silkscreen", monospace');
        labText(ctx, 'CG', cols[2], ty + 16, '#9896a0', '700 8px "Silkscreen", monospace');
        labText(ctx, 'Δ', cols[3], ty + 16, '#9896a0', '700 8px "Silkscreen", monospace');
        const rows: Array<[string, string, string, string, boolean]> = [
          ['18% MID-GREY (sRGB)', `${PR_GREY_REF}`, `${Math.round(greyY)}`, `${(((greyY - 117.7) / 117.7) * 100).toFixed(1)}%`, lumErr <= 0.02],
          ['CHROME SPECULAR PEAK', `${PR_CHROME_REF}`, `${Math.round(chromeY)}`, `${(((chromeY - 249.3) / 249.3) * 100).toFixed(1)}%`, chromeErr <= 0.02],
          ['GREY BALANCE R·G·B', '118·118·118', greyRGB.map((v) => Math.round(v)).join('·'), `${(chromaErr * 100).toFixed(1)}%`, chromaErr <= 0.02],
        ];
        rows.forEach((r, i) => {
          const y = ty + 36 + i * 17;
          const col = r[4] ? '#34d399' : '#f59e0b';
          labText(ctx, r[0], cols[0], y, '#c9c7d0', L_SMALL);
          labText(ctx, r[1], cols[1], y, '#22d3ee', L_SMALL);
          labText(ctx, r[2], cols[2], y, col, L_SMALL);
          labText(ctx, r[3], cols[3], y, col, L_SMALL);
        });
        const bx = Math.max(cols[3] + 80, w - pad - 190);
        ctx.fillStyle = matched ? '#0f2a1f' : '#2a1d0a';
        ctx.fillRect(bx, ty + 10, w - pad - bx - 10, 36);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx + 0.5, ty + 10.5, w - pad - bx - 11, 35);
        labText(ctx, matched ? 'MATCHED ±2%' : 'DRIFT', bx + (w - pad - bx - 10) / 2, ty + 33, accent, '700 14px "Chakra Petch", sans-serif', 'center');
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, matched ? 'CG now reproduces the photographed grey, chrome and white balance.' : 'Dial CG Exposure and Key Light Color Temp until every Δ turns green.', w - pad * 2 - 24), cols[0], ty + th - 10, '#9896a0', L_SMALL);
      } else {
        labText(ctx, 'READOUTS HIDDEN · EYEBALLED LIGHTING', pad + 12, ty + 18, '#f43f5e', L_LABEL);
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, 'No grey ball, chrome ball or color chart was shot — there is nothing to measure against.', w - pad * 2 - 24), pad + 12, ty + 40, '#c9c7d0', L_SMALL);
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, 'Is the CG matched? Your eye adapts to the CG panel alone, so a wrong exposure and tint feel "fine".', w - pad * 2 - 24), pad + 12, ty + 58, '#9896a0', L_SMALL);
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, 'Switch Calibrated Reference Match ON to see the numbers.', w - pad * 2 - 24), pad + 12, ty + 76, '#6b6b76', L_SMALL);
      }

      // --- telemetry ---
      const sY = h - 40;
      const colW = (w - 36 - 2 * 14) / 3;
      statRow(ctx, 18, sY, colW, 'EXPOSURE Δ', `${ev >= 0 ? '+' : ''}${ev.toFixed(2)} EV`, on ? (lumErr <= 0.02 ? '#34d399' : '#f59e0b') : '#7a7a86');
      statRow(ctx, 18 + (colW + 14), sY, colW, 'GREY BALL MATCH', on ? `${matchPct.toFixed(0)}%` : 'UNKNOWN', on ? (matched ? '#34d399' : '#f59e0b') : '#7a7a86', on ? matchPct / 100 : undefined);
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'CALIBRATION', on ? (matched ? 'MATCHED' : 'DRIFT') : 'UNVERIFIED', on ? (matched ? '#34d399' : '#f45b7a') : '#f45b7a');

      drawLabHeader(
        ctx,
        'SCENE · PHOTO REFERENCE VS CG RENDER',
        on ? 'CALIBRATED REFERENCE MATCH · MEASURE, DON’T GUESS' : 'EYEBALLED LIGHTING · NO REFERENCE TARGETS',
        on ? 'Match 18% grey to sRGB 118 and chrome to 249, then white balance falls into place.' : 'The CG looks plausible on its own — but it is mis-exposed and tinted warm.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          on
            ? `Calibrated · exposure ${ev >= 0 ? '+' : ''}${ev.toFixed(2)} EV · grey ${Math.round(greyY)}/118 · match ${matchPct.toFixed(0)}% · ${matched ? 'MATCHED' : 'DRIFT'}`
            : `Eyeballed · exposure ${ev >= 0 ? '+' : ''}${ev.toFixed(2)} EV · ${Math.round(temp)}K · no readouts · UNVERIFIED`
        );
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 41: LOOK DEVELOPMENT (turntable asset under multiple PBR lighting rigs)
   ============================================================================ */
// A real per-pixel ray-traced armored crate (analytic ray/box slabs, hard
// shadow rays onto the floor) spins under four validation rigs. Shading is
// albedo x (ambient + sum of light color x intensity x N.L) + Blinn-Phong
// specular, then exposure and a hard clip, sRGB-encoded. PBR validation checks
// the base albedo against the physically measured range: charcoal ~30 sRGB up
// to fresh snow ~240 sRGB (no real surface reflects <3% or >87% diffusely).
const LD_N = 150;
const LD_MIN = 30;
const LD_MAX = 240;
const LD_RIGS = [
  {
    id: 'STUDIO',
    note: '3-POINT NEUTRAL',
    color: '#e2e8f0',
    lights: [
      { d: [-0.5, 0.8, 0.6], c: [1, 0.98, 0.94], i: 1.0 },
      { d: [0.7, 0.3, 0.7], c: [0.85, 0.92, 1], i: 0.3 },
    ],
    amb: [0.12, 0.12, 0.13],
    exp: 1.0,
    bg: [0.16, 0.16, 0.18],
  },
  {
    id: 'HARSH NOON',
    note: 'HARD SUN · 2.4× KEY',
    color: '#fbbf24',
    lights: [{ d: [0.3, 0.95, 0.15], c: [1, 0.95, 0.85], i: 2.4 }],
    amb: [0.14, 0.18, 0.28],
    exp: 1.0,
    bg: [0.25, 0.4, 0.75],
  },
  {
    id: 'MOONLIGHT',
    note: 'NIGHT · AUTO-EXPOSED +3.4×',
    color: '#818cf8',
    lights: [{ d: [-0.45, 0.55, 0.7], c: [0.55, 0.65, 1], i: 0.2 }],
    amb: [0.012, 0.018, 0.04],
    exp: 3.4,
    bg: [0.004, 0.007, 0.02],
  },
  {
    id: 'NEON ALLEY',
    note: 'MAGENTA + CYAN SIGNS',
    color: '#e879f9',
    lights: [
      { d: [-0.85, 0.2, 0.5], c: [1, 0.1, 0.65], i: 1.1 },
      { d: [0.85, 0.25, 0.45], c: [0.1, 0.8, 1], i: 1.0 },
    ],
    amb: [0.02, 0.01, 0.03],
    exp: 1.3,
    bg: [0.03, 0.01, 0.05],
  },
].map((r) => ({
  ...r,
  lights: r.lights.map((l) => {
    const n = Math.hypot(l.d[0], l.d[1], l.d[2]);
    return { ...l, d: [l.d[0] / n, l.d[1] / n, l.d[2] / n] };
  }),
}));
const LD_BO = new Float64Array(3);
const LD_BD = new Float64Array(3);
let ldAxis = 0;
let ldSign = 1;
// ray vs unit AABB (half 0.5) in box-local space; returns t or Infinity
const ldBoxT = (): number => {
  let tmin = -Infinity;
  let tmax = Infinity;
  let ax = 0;
  let sg = 1;
  for (let i = 0; i < 3; i++) {
    const o = LD_BO[i];
    const dd = LD_BD[i];
    if (Math.abs(dd) < 1e-9) {
      if (o < -0.5 || o > 0.5) return Infinity;
      continue;
    }
    let t0 = (-0.5 - o) / dd;
    let t1 = (0.5 - o) / dd;
    let s = -1;
    if (t0 > t1) {
      const tmp = t0;
      t0 = t1;
      t1 = tmp;
      s = 1;
    }
    if (t0 > tmin) {
      tmin = t0;
      ax = i;
      sg = s;
    }
    if (t1 < tmax) tmax = t1;
    if (tmin > tmax) return Infinity;
  }
  if (tmax < 0) return Infinity;
  ldAxis = ax;
  ldSign = sg;
  return tmin > 0 ? tmin : Infinity;
};
const ldByte = (l: number) => Math.round(prEnc(l) * 255);

const LookDevLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, albedo: params.albedo ?? 235, xray, onReadout });
  propsRef.current = { enabled, albedo: params.albedo ?? 235, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const off = document.createElement('canvas');
    off.width = LD_N;
    off.height = LD_N;
    const offCtx = off.getContext('2d');
    if (!offCtx) return;
    const img = offCtx.createImageData(LD_N, LD_N);
    const px = img.data;

    let rig = 0;
    let theta = 0.6;
    const rigBtns = LD_RIGS.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
    const onDown = (e: PointerEvent) => {
      if (!propsRef.current.enabled) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      rigBtns.forEach((b, i) => {
        if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) rig = i;
      });
    };
    canvas.addEventListener('pointerdown', onDown);

    // camera
    const eye = [0, 1.25, 3.3];
    const tgt = [0, 0.42, 0];
    const fw = [tgt[0] - eye[0], tgt[1] - eye[1], tgt[2] - eye[2]];
    const fl = Math.hypot(fw[0], fw[1], fw[2]);
    fw[0] /= fl;
    fw[1] /= fl;
    fw[2] /= fl;
    const rt = [1, 0, 0];
    const up = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]];
    const TAN = 0.4;
    const SRGB_TRIM = prDec(90 / 255);
    const SRGB_RIVET = prDec(150 / 255);

    let frame = 0;
    let rafId = 0;
    let last = performance.now();
    const hist = new Array(32).fill(0);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: on, albedo: aRaw, xray: xOn, onReadout: report } = propsRef.current;
      const albedo = clampN(Math.round(aRaw), 10, 255);
      const R = on ? LD_RIGS[rig] : LD_RIGS[0];
      theta += dt * 0.7;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      const valid = albedo >= LD_MIN && albedo <= LD_MAX;
      hist.fill(0);
      let boxPx = 0;
      let clipPx = 0;
      let badPx = 0;

      for (let j = 0; j < LD_N; j++) {
        for (let i = 0; i < LD_N; i++) {
          const u = ((i + 0.5) / LD_N) * 2 - 1;
          const v = 1 - ((j + 0.5) / LD_N) * 2;
          let dx = fw[0] + rt[0] * u * TAN + up[0] * v * TAN;
          let dy = fw[1] + rt[1] * u * TAN + up[1] * v * TAN;
          let dz = fw[2] + rt[2] * u * TAN + up[2] * v * TAN;
          const dl = Math.hypot(dx, dy, dz);
          dx /= dl;
          dy /= dl;
          dz /= dl;
          // world -> box local (rotate by -theta about Y, box center (0,.5,0))
          const wx = eye[0];
          const wy = eye[1] - 0.5;
          const wz = eye[2];
          LD_BO[0] = ct * wx - st * wz;
          LD_BO[1] = wy;
          LD_BO[2] = st * wx + ct * wz;
          LD_BD[0] = ct * dx - st * dz;
          LD_BD[1] = dy;
          LD_BD[2] = st * dx + ct * dz;
          const t = ldBoxT();
          let r = 0;
          let g = 0;
          let b = 0;
          let overlay = 0; // 1 = too dark (blue), 2 = too bright (red)
          if (t < Infinity) {
            const ax = ldAxis;
            const sg = ldSign;
            const lp = [LD_BO[0] + LD_BD[0] * t, LD_BO[1] + LD_BD[1] * t, LD_BO[2] + LD_BD[2] * t];
            const fu = ax === 0 ? lp[2] + 0.5 : lp[0] + 0.5;
            const fv = ax === 1 ? lp[2] + 0.5 : lp[1] + 0.5;
            // local normal -> world
            const nl = [0, 0, 0];
            nl[ax] = sg;
            const nx = ct * nl[0] + st * nl[2];
            const ny = nl[1];
            const nz = -st * nl[0] + ct * nl[2];
            // procedural armored-crate texture
            const border = Math.min(fu, fv, 1 - fu, 1 - fv);
            const diag = Math.abs(fu - fv) < 0.035 || Math.abs(fu + fv - 1) < 0.035;
            const rivet = Math.hypot(fu - 0.17, fv - 0.17) < 0.04 || Math.hypot(fu - 0.83, fv - 0.17) < 0.04 || Math.hypot(fu - 0.17, fv - 0.83) < 0.04 || Math.hypot(fu - 0.83, fv - 0.83) < 0.04;
            let alb: number;
            let metal = false;
            let ao = 1;
            if (rivet) {
              alb = SRGB_RIVET;
              metal = true;
            } else if (border < 0.1 || diag) {
              alb = SRGB_TRIM;
              metal = true;
              ao = 0.9;
            } else {
              const tex = albedo + (hash01(Math.floor(fu * 48) * 37.1 + Math.floor(fv * 48) * 91.7 + (ax * 2 + (sg > 0 ? 1 : 0)) * 13.3) - 0.5) * 3;
              alb = prDec(clampN(tex, 0, 255) / 255);
              ao = 0.78 + 0.22 * prSmooth(0.1, 0.24, border);
              if (tex < LD_MIN) overlay = 1;
              else if (tex > LD_MAX) overlay = 2;
            }
            const hx = eye[0] - (eye[0] + dx * t);
            const hy = eye[1] - (eye[1] + dy * t);
            const hz = eye[2] - (eye[2] + dz * t);
            const hn = Math.hypot(hx, hy, hz);
            const vx = hx / hn;
            const vy = hy / hn;
            const vz = hz / hn;
            let cr = R.amb[0] * (metal ? 0.5 * alb : alb);
            let cg = R.amb[1] * (metal ? 0.5 * alb : alb);
            let cb = R.amb[2] * (metal ? 0.5 * alb : alb);
            for (const lt of R.lights) {
              const ndl = Math.max(0, nx * lt.d[0] + ny * lt.d[1] + nz * lt.d[2]);
              const diff = metal ? 0.08 * alb : alb;
              cr += diff * lt.c[0] * lt.i * ndl;
              cg += diff * lt.c[1] * lt.i * ndl;
              cb += diff * lt.c[2] * lt.i * ndl;
              const hvx = lt.d[0] + vx;
              const hvy = lt.d[1] + vy;
              const hvz = lt.d[2] + vz;
              const hl2 = Math.hypot(hvx, hvy, hvz) || 1;
              const ndh = Math.max(0, (nx * hvx + ny * hvy + nz * hvz) / hl2);
              const spec = Math.pow(ndh, metal ? 30 : 18) * (metal ? 0.9 * alb : 0.04) * lt.i * (ndl > 0 ? 1 : 0);
              cr += spec * lt.c[0];
              cg += spec * lt.c[1];
              cb += spec * lt.c[2];
            }
            r = cr * ao * R.exp;
            g = cg * ao * R.exp;
            b = cb * ao * R.exp;
            boxPx++;
            const rb = ldByte(r);
            const gb = ldByte(g);
            const bb = ldByte(b);
            hist[Math.min(31, Math.floor((0.2126 * rb + 0.7152 * gb + 0.0722 * bb) / 8))]++;
            if (r >= 0.985 || g >= 0.985 || b >= 0.985) clipPx++;
            if (overlay) badPx++;
          } else if (dy < -1e-4) {
            const tf = -eye[1] / dy;
            const fx = eye[0] + dx * tf;
            const fz = eye[2] + dz * tf;
            let lit = [R.amb[0], R.amb[1], R.amb[2]];
            for (const lt of R.lights) {
              // hard shadow ray from the floor point toward the light
              const sx = fx;
              const sy = 0.002 - 0.5;
              const sz = fz;
              LD_BO[0] = ct * sx - st * sz;
              LD_BO[1] = sy;
              LD_BO[2] = st * sx + ct * sz;
              LD_BD[0] = ct * lt.d[0] - st * lt.d[2];
              LD_BD[1] = lt.d[1];
              LD_BD[2] = st * lt.d[0] + ct * lt.d[2];
              const shadow = ldBoxT() < Infinity ? 0 : 1;
              const k = lt.d[1] * lt.i * shadow;
              lit = [lit[0] + lt.c[0] * k, lit[1] + lt.c[1] * k, lit[2] + lt.c[2] * k];
            }
            const fa = 0.16;
            const fog = Math.exp(-0.09 * tf);
            r = (fa * lit[0] * fog + R.bg[0] * (1 - fog)) * R.exp;
            g = (fa * lit[1] * fog + R.bg[1] * (1 - fog)) * R.exp;
            b = (fa * lit[2] * fog + R.bg[2] * (1 - fog)) * R.exp;
          } else {
            r = R.bg[0] * R.exp;
            g = R.bg[1] * R.exp;
            b = R.bg[2] * R.exp;
          }
          const o = (j * LD_N + i) * 4;
          let rb = ldByte(r);
          let gb = ldByte(g);
          let bb = ldByte(b);
          if (xOn && overlay) {
            const oc = overlay === 1 ? [40, 90, 255] : [255, 50, 60];
            rb = Math.round(rb * 0.35 + oc[0] * 0.65);
            gb = Math.round(gb * 0.35 + oc[1] * 0.65);
            bb = Math.round(bb * 0.35 + oc[2] * 0.65);
          }
          px[o] = rb;
          px[o + 1] = gb;
          px[o + 2] = bb;
          px[o + 3] = 255;
        }
      }
      offCtx.putImageData(img, 0, 0);

      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      const pad = 18;
      const top = 92;
      const S = Math.max(160, Math.min(h - top - 56, w * 0.56));
      labPanel(ctx, pad, top, S, S);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, pad + 1, top + 1, S - 2, S - 2);
      labText(ctx, `HERO ASSET · ARMORED CRATE · ${R.id}`, pad + 10, top + 16, '#ffffff', L_LABEL);
      if (!on) labText(ctx, 'LOCKED · SINGLE STUDIO LIGHT · NO PBR CHECK', pad + 10, top + S - 10, '#f43f5e', L_LABEL);
      else if (xOn) labText(ctx, 'X-RAY · BLUE <30 TOO DARK · RED >240 TOO BRIGHT', pad + 10, top + S - 10, '#22d3ee', L_LABEL);

      // --- right column ---
      const rx = pad + S + 16;
      const rw = Math.max(150, w - pad - rx);
      let y = top;
      labText(ctx, on ? 'LIGHTING VALIDATION RIGS' : 'LIGHTING RIG (LOCKED)', rx, y + 9, '#9896a0', L_LABEL);
      y += 16;
      LD_RIGS.forEach((rg, i) => {
        const b = rigBtns[i];
        b.x = rx;
        b.y = y;
        b.w = rw;
        b.h = 34;
        const active = on ? rig === i : i === 0;
        const locked = !on && i !== 0;
        ctx.fillStyle = active ? '#2a1219' : '#101015';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = locked ? '#1e1e26' : active ? '#f43f5e' : '#34343f';
        ctx.lineWidth = active ? 1.5 : 1;
        ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
        ctx.fillStyle = locked ? '#2a2a33' : rg.color;
        ctx.fillRect(b.x + 8, b.y + 9, 6, 16);
        ctx.font = L_SMALL;
        labText(ctx, rg.id + (locked ? ' · LOCKED' : ''), b.x + 22, b.y + 15, locked ? '#4a4a56' : '#ffffff', '700 10px "Silkscreen", monospace');
        labText(ctx, labFit(ctx, rg.note, b.w - 30), b.x + 22, b.y + 28, locked ? '#34343f' : '#9896a0', '500 9px "JetBrains Mono", monospace');
        y += 40;
      });

      // albedo gauge
      y += 4;
      labText(ctx, 'BASE ALBEDO (sRGB)', rx, y + 9, '#9896a0', L_LABEL);
      labText(ctx, `${albedo}`, rx + rw, y + 11, on ? (valid ? '#34d399' : '#f45b7a') : '#c9c7d0', '700 14px "JetBrains Mono", monospace', 'right');
      y += 18;
      const gx = (a: number) => rx + (clampN(a, 10, 255) - 10) / 245 * rw;
      ctx.fillStyle = '#14141b';
      ctx.fillRect(rx, y, rw, 12);
      if (on) {
        ctx.fillStyle = 'rgba(52,211,153,0.35)';
        ctx.fillRect(gx(LD_MIN), y, gx(LD_MAX) - gx(LD_MIN), 12);
        ctx.fillStyle = 'rgba(40,90,255,0.45)';
        ctx.fillRect(rx, y, gx(LD_MIN) - rx, 12);
        ctx.fillStyle = 'rgba(255,50,60,0.45)';
        ctx.fillRect(gx(LD_MAX), y, rx + rw - gx(LD_MAX), 12);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx(albedo) - 1.5, y - 3, 3, 18);
      ctx.strokeStyle = '#282834';
      ctx.strokeRect(rx + 0.5, y + 0.5, rw - 1, 11);
      y += 26;
      ctx.font = L_SMALL;
      labText(ctx, labFit(ctx, on ? `VALID RANGE ${LD_MIN}–${LD_MAX} · CHARCOAL → SNOW` : 'NOT VALIDATED — any value accepted', rw), rx, y, on ? '#9896a0' : '#7a3a48', L_SMALL);
      y += 16;

      // x-ray histogram
      if (xOn && y + 60 < h - 52) {
        const hh = Math.min(64, h - 52 - y - 16);
        labText(ctx, `${R.id} OUTPUT LUMA HISTOGRAM`, rx, y + 8, '#22d3ee', '700 8px "Silkscreen", monospace');
        labPanel(ctx, rx, y + 14, rw, hh);
        const mx = Math.max(1, ...hist);
        const bwid = (rw - 6) / 32;
        for (let k = 0; k < 32; k++) {
          const bh = (hist[k] / mx) * (hh - 8);
          ctx.fillStyle = k >= 31 ? '#f45b7a' : '#22d3ee';
          ctx.fillRect(rx + 3 + k * bwid, y + 14 + hh - 3 - bh, Math.max(1, bwid - 1), bh);
        }
        const clipPct = boxPx ? (clipPx / boxPx) * 100 : 0;
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, `CLIPPED ${clipPct.toFixed(0)}% · OUT-OF-RANGE TEXELS ${boxPx ? ((badPx / boxPx) * 100).toFixed(0) : 0}%`, rw), rx, y + 14 + hh + 12, clipPct > 5 ? '#f45b7a' : '#9896a0', L_SMALL);
      }

      // --- telemetry ---
      const sY = h - 40;
      const colW = (w - 36 - 2 * 14) / 3;
      const status = !on ? 'UNCHECKED' : valid ? 'VALID' : albedo < LD_MIN ? 'OUT OF RANGE · TOO DARK' : 'OUT OF RANGE · TOO BRIGHT';
      const stCol = !on ? '#7a7a86' : valid ? '#34d399' : '#f45b7a';
      statRow(ctx, 18, sY, colW, 'ACTIVE RIG', R.id, '#c9c7d0');
      statRow(ctx, 18 + (colW + 14), sY, colW, 'ALBEDO sRGB', `${albedo}`, on ? (valid ? '#34d399' : '#f45b7a') : '#c9c7d0');
      statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'PBR CHECK', status, stCol);

      drawLabHeader(
        ctx,
        'SCENE · LOOK-DEV TURNTABLE',
        on ? 'MULTI-RIG PBR LOOK-DEV · VALIDATE BEFORE IT SHIPS' : 'SINGLE-LIGHT GUESS · LOOKS FINE IN STUDIO',
        on ? 'Cycle all four rigs and let the albedo range check catch broken materials.' : 'One flattering studio light hides what noon, moonlight and neon will expose.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(`${on ? 'Multi-rig' : 'Single light'} · rig ${R.id} · albedo ${albedo} sRGB · PBR ${on ? (valid ? 'VALID' : 'OUT OF RANGE') : 'UNCHECKED'}`);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 42: PLAYTESTING (observed cohort, path traces, completion funnel)
   ============================================================================ */
// A seeded cohort of 24 playtesters (8 Novice / 10 Casual / 6 Veteran) walks a
// 5-room level. Every random draw is pre-rolled per player so dragging the
// Onboarding Clarity slider changes outcomes monotonically on the SAME cohort.
// Room 2 hides its switch: each 5s search attempt succeeds with
// p = 0.01 + clarity x 0.5 x (0.4 + 0.8 x insight); players quit past their
// patience. Without observation the developer's own sense of clarity is a
// curse of knowledge — real perceived clarity is only ~16% of what they think.
const PT_ROOMS = ['R1 TUTORIAL', 'R2 VAULT DOOR', 'R3 HALLWAY', 'R4 ARENA', 'R5 BOSS'];
const PT_BASE = [20, 26, 30, 32, 44];
const PT_QUIT = [0.03, 0, 0.02, 0.035, 0.06];
const PT_STEP = 5;
const PT_SPEED = 10; // game seconds per real second
const PT_TYPES = [
  { name: 'Novice', color: '#fbbf24', speed: 0.72, insight: 0.3, patience: 35, quit: 2.0, n: 8 },
  { name: 'Casual', color: '#38bdf8', speed: 1.0, insight: 0.6, patience: 45, quit: 1.0, n: 10 },
  { name: 'Veteran', color: '#a78bfa', speed: 1.3, insight: 0.9, patience: 60, quit: 0.3, n: 6 },
];
const PT_N = 24;
const PT_BLIND = 0.16;

interface PtRun {
  idx: number;
  type: number;
  reached: number; // rooms entered
  enter: number[];
  exit: number[];
  quitRoom: number; // -1 = cleared the boss
  quitFrac: number;
  dwell: number; // R2 search time before moving on
  tEnd: number;
}

const ptRng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const ptSim = (seed: number, clarity: number): PtRun[] => {
  const rnd = ptRng(seed);
  const runs: PtRun[] = [];
  let idx = 0;
  PT_TYPES.forEach((ty, ti) => {
    for (let n = 0; n < ty.n; n++, idx++) {
      const uMove = [rnd(), rnd(), rnd(), rnd(), rnd()];
      const uQuit = [rnd(), rnd(), rnd(), rnd(), rnd()];
      const uFind = Array.from({ length: 16 }, () => rnd());
      const pFind = clampN(0.01 + clarity * 0.5 * (0.4 + 0.8 * ty.insight), 0, 0.95);
      const run: PtRun = { idx, type: ti, reached: 0, enter: [], exit: [], quitRoom: -1, quitFrac: 0.6, dwell: 0, tEnd: 0 };
      let t = idx * 0.45;
      for (let r = 0; r < 5; r++) {
        run.enter[r] = t;
        run.reached = r + 1;
        const move = (PT_BASE[r] / ty.speed) * (0.85 + 0.3 * uMove[r]);
        if (r === 1) {
          let found = -1;
          for (let k = 1; k * PT_STEP <= ty.patience; k++) {
            if (uFind[k - 1] < pFind) {
              found = k;
              break;
            }
          }
          if (found < 0) {
            run.exit[r] = t + ty.patience;
            run.dwell = ty.patience;
            run.quitRoom = r;
            t = run.exit[r];
            break;
          }
          run.dwell = found * PT_STEP;
          t += run.dwell + move;
        } else {
          const qc = PT_QUIT[r] * ty.quit * (1 - 0.5 * clarity);
          if (uQuit[r] < qc) {
            run.exit[r] = t + move * run.quitFrac;
            run.quitRoom = r;
            t = run.exit[r];
            break;
          }
          t += move;
        }
        run.exit[r] = t;
      }
      run.tEnd = t;
      runs.push(run);
    }
  });
  return runs;
};

const ptDevRun = (): PtRun => {
  const enter: number[] = [];
  const exit: number[] = [];
  let t = 0;
  for (let r = 0; r < 5; r++) {
    enter[r] = t;
    t += PT_BASE[r] / 1.8;
    exit[r] = t;
  }
  return { idx: 30, type: 2, reached: 5, enter, exit, quitRoom: -1, quitFrac: 1, dwell: 0, tEnd: t };
};

type PtMode = 'wait' | 'move' | 'search' | 'stuck' | 'done';
const ptPos = (r: PtRun, t: number): { x: number; y: number; mode: PtMode; room: number } => {
  const lane = 0.14 + 0.72 * ((r.idx * 0.6180339) % 1);
  if (t < r.enter[0]) return { x: 0.05, y: lane, mode: 'wait', room: 0 };
  let i = 0;
  while (i < r.reached - 1 && t >= r.exit[i]) i++;
  const e = r.enter[i];
  const x1 = r.exit[i];
  const last = i === r.reached - 1;
  const quitHere = last && r.quitRoom === i;
  const wander = (tt: number) => ({
    x: i + 0.5 + 0.3 * Math.sin(tt * 0.9 + r.idx * 1.7) * Math.cos(tt * 0.31 + r.idx),
    y: 0.5 + 0.38 * Math.sin(tt * 0.7 + r.idx * 2.3),
  });
  if (i === 1 && (t - e < r.dwell || quitHere)) {
    const p = wander(Math.min(t, x1));
    const stuck = quitHere && t >= x1;
    return { x: p.x, y: p.y, mode: stuck ? 'stuck' : 'search', room: i };
  }
  if (i === 1) {
    const q = clampN((t - e - r.dwell) / Math.max(0.001, x1 - e - r.dwell), 0, 1);
    const p0 = wander(e + r.dwell);
    const x = p0.x + (i + 0.94 - p0.x) * q;
    const y = p0.y + (lane - p0.y) * q;
    if (last && t >= x1) return { x: i + 0.94, y: lane, mode: 'done', room: i };
    return { x, y, mode: 'move', room: i };
  }
  const span = Math.max(0.001, x1 - e);
  const q = clampN((t - e) / span, 0, 1);
  const frac = quitHere ? r.quitFrac * q : q;
  const x = i + 0.06 + 0.88 * frac;
  const y = lane + 0.05 * Math.sin(t * 1.3 + r.idx);
  if (last && t >= x1) return { x, y, mode: quitHere ? 'stuck' : 'done', room: i };
  return { x, y, mode: 'move', room: i };
};

const PlaytestingLab: React.FC<Omit<ProfilerStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, clarity: params.clarity ?? 85, xray, onReadout });
  propsRef.current = { enabled, clarity: params.clarity ?? 85, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dev = ptDevRun();
    let seed = 10;
    let runs: PtRun[] = [];
    let sigKey = '';
    let simEnd = 0;
    let runT = 0;
    let running = true;
    const resim = (key: string, clarityEff: number) => {
      sigKey = key;
      runs = ptSim(seed, clarityEff);
      simEnd = Math.max(...runs.map((r) => r.tEnd), dev.tEnd) + 2;
    };

    const btn = { x: 0, y: 0, w: 0, h: 0 };
    const onDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx >= btn.x && mx <= btn.x + btn.w && my >= btn.y && my <= btn.y + btn.h) {
        seed += 1;
        sigKey = '';
        runT = 0;
        running = true;
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    const heat = new Float32Array(100 * 14);
    let frame = 0;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: on, clarity: cRaw, xray: xOn, onReadout: report } = propsRef.current;
      const clarity = clampN(cRaw, 0, 100) / 100;
      const clarityEff = on ? clarity : clarity * PT_BLIND;
      const key = `${seed}|${clarity.toFixed(3)}|${on}`;
      if (key !== sigKey) {
        const wasDone = !running;
        resim(key, clarityEff);
        if (wasDone) runT = simEnd; // finished cohort: re-show final outcome instantly
      }
      if (running) {
        runT += dt * PT_SPEED;
        if (runT >= simEnd) {
          runT = simEnd;
          running = false;
        }
      }

      // --- derived stats at runT ---
      const entered = [0, 0, 0, 0, 0];
      const cleared = [0, 0, 0, 0, 0];
      const dwellSum = [0, 0, 0, 0, 0];
      const dwellN = [0, 0, 0, 0, 0];
      let completed = 0;
      let clearTimeSum = 0;
      runs.forEach((r) => {
        for (let k = 0; k < r.reached; k++) {
          if (r.enter[k] <= runT) {
            entered[k]++;
            dwellSum[k] += Math.min(runT, r.exit[k]) - r.enter[k];
            dwellN[k]++;
            const ok = k < r.reached - 1 || r.quitRoom < 0;
            if (ok && r.exit[k] <= runT) cleared[k]++;
          }
        }
        if (r.quitRoom < 0 && r.tEnd <= runT) {
          completed++;
          clearTimeSum += r.tEnd - r.enter[0];
        }
      });
      const finalDrop = [0, 0, 0, 0, 0];
      runs.forEach((r) => {
        if (r.quitRoom >= 0 && r.exit[r.quitRoom] <= runT) finalDrop[r.quitRoom]++;
      });
      let choke = 0;
      for (let k = 1; k < 5; k++) if (finalDrop[k] > finalDrop[choke]) choke = k;
      const anyDrop = finalDrop.some((v) => v > 0);
      const stalledPct = (finalDrop[1] / PT_N) * 100;
      const compPct = (completed / PT_N) * 100;
      const avgClear = completed ? clearTimeSum / completed : 0;
      const devDone = runT >= dev.tEnd;

      const { w, h, dpr } = fitCanvas(canvas);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // --- layout ---
      const pad = 18;
      const top = 96;
      const gap = 14;
      const rw = (w - pad * 2 - gap * 4) / 5;
      const rh = clampN(h * 0.32, 140, 220);
      const sx = (x: number) => pad + Math.floor(x) * (rw + gap) + (x - Math.floor(x)) * rw;
      const sy = (y: number) => top + 24 + clampN(y, 0.02, 0.98) * (rh - 32);
      const showCohort = on || xOn;

      // --- rooms ---
      for (let i = 0; i < 5; i++) {
        const rx = pad + i * (rw + gap);
        labPanel(ctx, rx, top, rw, rh);
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, PT_ROOMS[i], rw - 16), rx + 8, top + 14, i === 1 && (xOn || on) && anyDrop ? '#f45b7a' : '#9896a0', L_LABEL);
        if (i < 4) {
          ctx.fillStyle = '#282834';
          ctx.fillRect(rx + rw, top + rh / 2 - 6, gap, 12);
        }
        // room furniture
        ctx.strokeStyle = '#1e1e26';
        ctx.lineWidth = 1;
        if (i === 1) {
          ctx.fillStyle = '#181820';
          ctx.fillRect(rx + rw * 0.72, top + 24, rw * 0.22, rh - 40);
          ctx.strokeStyle = '#34343f';
          ctx.strokeRect(rx + rw * 0.72 + 0.5, top + 24.5, rw * 0.22, rh - 40);
          if (xOn || !on) {
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(rx + rw * 0.12, top + rh - 26, 8, 8);
            if (xOn) labText(ctx, 'HIDDEN SWITCH', rx + rw * 0.12 + 12, top + rh - 19, '#f59e0b', '700 8px "Silkscreen", monospace');
          }
        } else if (i === 4) {
          ctx.strokeStyle = '#4a1a25';
          ctx.beginPath();
          ctx.arc(rx + rw * 0.55, top + rh / 2 + 6, Math.min(rw, rh) * 0.28, 0, Math.PI * 2);
          ctx.stroke();
        }
        // signpost indicator driven by clarity
        const cl = on ? clarity : clarity * PT_BLIND;
        if (i === 1) {
          ctx.fillStyle = `rgba(52,211,153,${0.15 + 0.7 * cl})`;
          ctx.fillRect(rx + rw - 20, top + 6, 12, 8);
        }
      }

      // --- heat clusters (x-ray) ---
      if (xOn) {
        heat.fill(0);
        runs.forEach((r) => {
          for (let tt = r.enter[0]; tt <= Math.min(runT, r.tEnd); tt += 1) {
            const p = ptPos(r, tt);
            const gx = Math.floor((p.x / 5) * 100);
            const gy = Math.floor(clampN(p.y, 0, 0.999) * 14);
            for (let ddx = -2; ddx <= 2; ddx++) {
              for (let ddy = -1; ddy <= 1; ddy++) {
                const cx = gx + ddx;
                const cy = gy + ddy;
                if (cx < 0 || cx >= 100 || cy < 0 || cy >= 14) continue;
                heat[cy * 100 + cx] += 1 / (1 + Math.abs(ddx) + Math.abs(ddy) * 1.5);
              }
            }
          }
        });
        let hmax = 1;
        for (let k = 0; k < heat.length; k++) if (heat[k] > hmax) hmax = heat[k];
        for (let cy = 0; cy < 14; cy++) {
          for (let cx = 0; cx < 100; cx++) {
            const v = heat[cy * 100 + cx] / hmax;
            if (v < 0.06) continue;
            const wx = (cx / 100) * 5;
            const x0 = sx(wx);
            const cw = Math.max(2, (rw + gap) / 20 + 0.5);
            ctx.fillStyle = `rgba(${v > 0.6 ? 255 : 245},${Math.round(190 - 150 * v)},${v > 0.6 ? 40 : 60},${Math.min(0.75, v * 0.9)})`;
            ctx.fillRect(x0, sy(cy / 14), cw, (rh - 32) / 14 + 0.5);
          }
        }
      }

      // --- path traces + players ---
      const drawDots = (list: PtRun[], ghost: boolean) => {
        list.forEach((r) => {
          const ty = PT_TYPES[r.type];
          if (on && !ghost) {
            ctx.strokeStyle = ty.color;
            ctx.globalAlpha = 0.22;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let k = 8; k >= 0; k--) {
              const p = ptPos(r, runT - k * 0.9);
              if (k === 8) ctx.moveTo(sx(p.x), sy(p.y));
              else ctx.lineTo(sx(p.x), sy(p.y));
            }
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
          const p = ptPos(r, runT);
          const px2 = sx(p.x);
          const py2 = sy(p.y);
          ctx.globalAlpha = ghost ? 0.5 : 1;
          if (p.mode === 'stuck' || p.mode === 'search') {
            const pulse = 3 + 2 * Math.sin(runT * 2 + r.idx);
            ctx.strokeStyle = '#f45b7a';
            ctx.lineWidth = 1;
            if (on || ghost) ctx.strokeRect(px2 - pulse - 1, py2 - pulse - 1, pulse * 2 + 2, pulse * 2 + 2);
          }
          ctx.fillStyle = ty.color;
          ctx.fillRect(px2 - 3, py2 - 3, 6, 6);
          ctx.globalAlpha = 1;
        });
      };
      if (on) {
        drawDots(runs, false);
      } else {
        if (xOn) drawDots(runs, true);
        drawDots([dev], false);
        // dev dot is white
        const dp = ptPos(dev, runT);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx(dp.x) - 4, sy(dp.y) - 4, 8, 8);
      }

      // --- skulls + frustration spikes + per-room completion bars ---
      if (on || xOn) {
        runs.forEach((r) => {
          if (r.quitRoom < 0 || r.exit[r.quitRoom] > runT) return;
          if (!xOn) return;
          const p = ptPos(r, runT);
          const x = sx(p.x);
          const y = sy(p.y) - 11;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x - 4, y, 8, 6);
          ctx.fillRect(x - 3, y + 6, 6, 3);
          ctx.fillStyle = '#09090c';
          ctx.fillRect(x - 3, y + 2, 2, 2);
          ctx.fillRect(x + 1, y + 2, 2, 2);
        });
        for (let i = 0; i < 5; i++) {
          const rx = pad + i * (rw + gap);
          const avg = dwellN[i] ? dwellSum[i] / dwellN[i] : 0;
          const expect = PT_BASE[i] / 1.0;
          const spike = clampN((avg / expect - 1) / 2.5, 0, 1);
          ctx.fillStyle = '#14141b';
          ctx.fillRect(rx + 8, top + rh - 8, rw - 16, 4);
          ctx.fillStyle = spike > 0.4 ? '#f45b7a' : '#34d399';
          ctx.fillRect(rx + 8, top + rh - 8, (rw - 16) * Math.max(0.04, spike), 4);
          if (xOn) {
            const pct = (cleared[i] / PT_N) * 100;
            labBar(ctx, rx + 8, top + rh + 6, rw - 16, 8, pct / 100, pct < 75 ? '#f45b7a' : '#34d399');
            labText(ctx, `${Math.round(pct)}% CLEARED`, rx + rw / 2, top + rh + 24, '#9896a0', '700 8px "Silkscreen", monospace', 'center');
          }
        }
      }

      // --- run button + legend ---
      const by = top + rh + (xOn ? 32 : 10);
      Object.assign(btn, { x: pad, y: by, w: 150, h: 28 });
      ctx.fillStyle = running ? '#2a1219' : '#131318';
      ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);
      labText(ctx, running ? 'RUNNING…' : 'RUN COHORT', btn.x + btn.w / 2, btn.y + 18, '#ffffff', '700 11px "Silkscreen", monospace', 'center');
      let lx = pad + 170;
      PT_TYPES.forEach((ty) => {
        ctx.fillStyle = ty.color;
        ctx.fillRect(lx, by + 11, 7, 7);
        labText(ctx, `${ty.name.toUpperCase()} ×${ty.n}`, lx + 12, by + 18, '#c9c7d0', '700 8px "Silkscreen", monospace');
        lx += 96;
      });
      if (!on) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(lx, by + 10, 8, 8);
        labText(ctx, 'DEV (KNOWS THE SECRET)', lx + 13, by + 18, '#c9c7d0', '700 8px "Silkscreen", monospace');
      }

      // --- funnel / dev verdict panel ---
      const fy = by + 38;
      const fh = Math.max(70, h - 52 - fy);
      labPanel(ctx, pad, fy, w - pad * 2, fh);
      if (on) {
        labText(ctx, 'COMPLETION FUNNEL · PLAYERS ENTERING EACH ROOM', pad + 10, fy + 15, '#34d399', L_LABEL);
        const bw2 = (w - pad * 2 - 20 - 4 * 8) / 5;
        const barMax = Math.max(14, fh - 44);
        for (let i = 0; i < 5; i++) {
          const x = pad + 10 + i * (bw2 + 8);
          const pct = (entered[i] / PT_N) * 100;
          const bh = (pct / 100) * barMax;
          ctx.fillStyle = '#14141b';
          ctx.fillRect(x, fy + 24, bw2, barMax);
          ctx.fillStyle = i === choke && anyDrop && finalDrop[choke] > 2 ? '#f45b7a' : '#34d399';
          ctx.fillRect(x, fy + 24 + barMax - bh, bw2, bh);
          labText(ctx, `R${i + 1}: ${Math.round(pct)}%`, x + bw2 / 2, fy + 24 + barMax + 12, '#ffffff', '700 10px "JetBrains Mono", monospace', 'center');
        }
      } else {
        labText(ctx, 'DEVELOPER BLINDSPOT · NO PLAYTEST TELEMETRY', pad + 10, fy + 15, '#f43f5e', L_LABEL);
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, devDone ? `DEV VERDICT: EASY — cleared in ${Math.round(dev.tEnd)}s, I know where the switch is. Ship it.` : 'Dev is walking the level…', w - pad * 2 - 20), pad + 10, fy + 38, devDone ? '#34d399' : '#9896a0', L_SMALL);
        ctx.font = L_SMALL;
        labText(ctx, labFit(ctx, 'Real players: unobserved. Nobody is watching the other 24 people who will hit Room 2.', w - pad * 2 - 20), pad + 10, fy + 56, '#7a3a48', L_SMALL);
        if (xOn && runT >= simEnd - 0.5) {
          ctx.font = L_SMALL;
          labText(ctx, labFit(ctx, `X-RAY TRUTH: ${stalledPct.toFixed(0)}% of real players stall in Room 2 (clarity players perceive: ${Math.round(clarityEff * 100)}%).`, w - pad * 2 - 20), pad + 10, fy + 74, '#f45b7a', L_SMALL);
        }
      }

      // --- telemetry ---
      const sY = h - 40;
      const colW = (w - 36 - 2 * 14) / 3;
      if (on) {
        statRow(ctx, 18, sY, colW, 'COMPLETION RATE', `${compPct.toFixed(0)}%`, compPct >= 85 ? '#34d399' : '#f59e0b', compPct / 100);
        statRow(ctx, 18 + (colW + 14), sY, colW, 'BIGGEST CHOKE POINT', anyDrop ? PT_ROOMS[choke] : 'NONE YET', anyDrop && finalDrop[choke] > 2 ? '#f45b7a' : '#c9c7d0');
        statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'AVG CLEAR TIME', completed ? `${avgClear.toFixed(0)}s` : '—', '#c9c7d0');
      } else {
        statRow(ctx, 18, sY, colW, 'COMPLETION RATE', 'UNKNOWN', '#7a7a86');
        statRow(ctx, 18 + (colW + 14), sY, colW, 'BIGGEST CHOKE POINT', 'UNKNOWN', '#7a7a86');
        statRow(ctx, 18 + 2 * (colW + 14), sY, colW, 'AVG CLEAR TIME', devDone ? `${Math.round(dev.tEnd)}s (DEV ONLY)` : '—', '#c9c7d0');
      }

      drawLabHeader(
        ctx,
        'SCENE · 5-ROOM LEVEL · 24 PLAYTESTERS',
        on ? 'OBSERVED PLAYTEST COHORT · WATCH WHERE PEOPLE STALL' : 'DEVELOPER BLINDSPOT · IT’S EASY FOR ME',
        on ? 'Path traces, dwell spikes and a live funnel expose the Room 2 choke point.' : 'The one person who knows the secret is the worst possible tester.'
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(
          on
            ? `Observed · completion ${compPct.toFixed(0)}% · choke ${anyDrop ? PT_ROOMS[choke].split(' ')[0] : 'none yet'} · avg clear ${completed ? avgClear.toFixed(0) + 's' : '—'}`
            : `Unobserved · completion unknown · choke unknown · dev clear ${devDone ? Math.round(dev.tEnd) + 's' : '—'}`
        );
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

export const ProfilerStage: React.FC<ProfilerStageProps> = (props) => {
  switch (props.conceptId) {
    case 'percentile-frame-times-p99-1-lows':
      return <PercentileLab {...props} />;
    case 'hitches-stutter':
      return <HitchLab {...props} />;
    case 'impostors':
      return <ImpostorLab {...props} />;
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
    case 'instancing-batching':
      return <InstancingLab {...props} />;
    case 'frame-pacing':
      return <FramePacingLab {...props} />;
    case 'cpu-bound-vs-gpu-bound':
      return <BoundLab {...props} />;
    case 'draw-calls':
      return <DrawCallsLab {...props} />;
    case 'time-slicing-amortization':
      return <TimeSlicingLab {...props} />;
    case 'memory-pools-allocation-free-frames':
      return <MemoryPoolLab {...props} />;
    case 'state-changes':
      return <StateChangesLab {...props} />;
    case 'data-oriented-design-cache-locality':
      return <CacheLocalityLab {...props} />;
    case 'kill-switches-feature-flags':
      return <KillSwitchLab {...props} />;
    case 'hlod':
      return <HlodLab {...props} />;
    case 'shader-precompilation-pipeline-cache':
      return <PsoLab {...props} />;
    case 'bandwidth-bound-fill-rate-bound':
      return <FillBandwidthLab {...props} />;
    case 'a-b-captures':
      return <ABCapturesLab {...props} />;
    case 'hierarchical-z-buffer-hzb':
      return <HierarchicalZLab {...props} />;
    case 'gpu-driven-rendering':
      return <GpuDrivenLab {...props} />;
    case 'streaming':
      return <StreamingLab {...props} />;
    case 'bisecting-regressions':
      return <BisectLab {...props} />;
    case 'job-system-multithreading':
      return <JobSystemLab {...props} />;
    case 'dynamic-resolution-upscaling':
      return <DynamicResLab {...props} />;
    case 'variable-rate-shading-vrs':
      return <VariableRateLab {...props} />;
    case 'visual-regression-testing':
      return <VisualQaLab {...props} />;
    case 'indirect-draws':
      return <IndirectDrawsLab {...props} />;
    case 'async-compute':
      return <AsyncComputeLab {...props} />;
    case 'profiling-gpu-timers':
      return <GpuTimersLab {...props} />;
    case 'thermal-throttling':
      return <ThermalLab {...props} />;
    case 'asset-compression-texture-mesh':
      return <AssetCompressLab {...props} />;
    case 'shader-permutations':
      return <ShaderPermLab {...props} />;
    case 'register-pressure-occupancy':
      return <RegisterPressureLab {...props} />;
    case 'crash-reporting':
      return <CrashReportLab {...props} />;
    case 'blind-review':
      return <BlindReviewLab {...props} />;
    case 'reference-matching-photo-targets':
      return <PhotoReferenceLab {...props} />;
    case 'look-development':
      return <LookDevLab {...props} />;
    case 'playtesting':
      return <PlaytestingLab {...props} />;
    default:
      return <CullingLab {...props} />;
  }
};
