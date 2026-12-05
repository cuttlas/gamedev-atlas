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
    case 'instancing-batching':
      return <InstancingLab {...props} />;
    case 'frame-pacing':
      return <FramePacingLab {...props} />;
    case 'cpu-bound-vs-gpu-bound':
      return <BoundLab {...props} />;
    default:
      return <CullingLab {...props} />;
  }
};
