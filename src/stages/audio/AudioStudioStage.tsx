import React, { useEffect, useRef, useState } from 'react';
import { Play, Radio, Square } from 'lucide-react';

export interface AudioStudioStageProps {
  conceptId: string;
  enabled: boolean;
  params: Record<string, number>;
  xray: boolean;
  muted: boolean;
  resetSignal: number;
  onReadout: (text: string) => void;
}

function createAudioCtx(): AudioContext {
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  return new AC();
}

// Procedurally synthesize a stereo exponential-decay Impulse Response for Convolution Reverb
function createImpulseResponse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return buffer;
}

// Segment vs horizontal/vertical box intersection for wall occlusion raycast
function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    if (x >= rx && x <= rx + rw && y >= ry && y <= ry + rh) return true;
  }
  return false;
}

/* ============================================================================
   LAB 1: SPATIAL AUDIO (HRTF)
   ============================================================================ */
const SpatialHrtfLab: React.FC<Omit<AudioStudioStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  muted,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const propsRef = useRef({ enabled, rolloff: params.rolloff ?? 1.5, xray, muted, running, onReadout });
  propsRef.current = { enabled, rolloff: params.rolloff ?? 1.5, xray, muted, running, onReadout };

  const audioRef = useRef<{
    ctx: AudioContext;
    panner: PannerNode;
    master: GainNode;
    timer: number;
  } | null>(null);

  const stopAudio = () => {
    if (audioRef.current) {
      window.clearInterval(audioRef.current.timer);
      audioRef.current.ctx.close().catch(() => {});
      audioRef.current = null;
    }
    setRunning(false);
  };

  const startAudio = () => {
    if (audioRef.current) return;
    const ctx = createAudioCtx();
    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 1.4;
    panner.maxDistance = 30;
    panner.rolloffFactor = propsRef.current.rolloff;

    const master = ctx.createGain();
    master.gain.value = propsRef.current.muted ? 0 : 0.65;
    panner.connect(master);
    master.connect(ctx.destination);

    // Warm rhythmic synth beacon every 380ms
    const notes = [330, 392, 494, 392];
    let step = 0;
    const triggerPing = () => {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[step % notes.length], now);
      step += 1;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(panner);
      osc.start(now);
      osc.stop(now + 0.3);
    };

    triggerPing();
    const timer = window.setInterval(triggerPing, 380);
    audioRef.current = { ctx, panner, master, timer };
    setRunning(true);
  };

  useEffect(() => {
    return () => stopAudio();
  }, [resetSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const emitter = { x: 0.72, y: 0.52, dragging: false }; // normalized 0..1
    let rafId = 0;
    let time = 0;
    let last = performance.now();
    let frame = 0;

    const onPointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      emitter.x = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
      emitter.y = Math.max(0.22, Math.min(0.88, (e.clientY - rect.top) / rect.height));
      emitter.dragging = true;
      canvas.setPointerCapture(e.pointerId);
      if (!audioRef.current) startAudio();
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!emitter.dragging) return;
      const rect = canvas.getBoundingClientRect();
      emitter.x = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
      emitter.y = Math.max(0.22, Math.min(0.88, (e.clientY - rect.top) / rect.height));
    };
    const onPointerUp = (e: PointerEvent) => {
      emitter.dragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;

      const { enabled: hrtfOn, rolloff, xray: xOn, muted: isMuted, running: isRun, onReadout: report } =
        propsRef.current;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const cx = w / 2;
      const cy = h * 0.56;
      const ex = emitter.x * w;
      const ey = emitter.y * h;

      // Map screen coords to 3D audio space (meters)
      const dx = (ex - cx) / 42;
      const dz = (ey - cy) / 42;
      const dist = Math.hypot(dx, dz);

      if (audioRef.current) {
        const { ctx: aCtx, panner, master } = audioRef.current;
        const t = aCtx.currentTime;
        master.gain.setTargetAtTime(isMuted ? 0 : 0.65, t, 0.02);
        panner.rolloffFactor = hrtfOn ? rolloff : 0;
        if (hrtfOn) {
          panner.positionX.setTargetAtTime(dx, t, 0.02);
          panner.positionY.setTargetAtTime(0, t, 0.02);
          panner.positionZ.setTargetAtTime(dz, t, 0.02);
        } else {
          panner.positionX.setTargetAtTime(0, t, 0.02);
          panner.positionY.setTargetAtTime(0, t, 0.02);
          panner.positionZ.setTargetAtTime(-1.4, t, 0.02);
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // Subtle grid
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

      // Distance rings
      for (const r of [70, 140, 210]) {
        ctx.strokeStyle = xOn ? 'rgba(249, 115, 22, 0.25)' : 'rgba(255, 255, 255, 0.07)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // X-Ray line & coordinates
      if (xOn) {
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Listener head (facing up)
      ctx.fillStyle = '#1c1c24';
      ctx.strokeStyle = '#f4f2ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Left & Right ear markers
      ctx.fillStyle = '#34d399';
      ctx.fillRect(cx - 25, cy - 6, 5, 12);
      ctx.fillRect(cx + 20, cy - 6, 5, 12);
      // Nose indicator (facing up)
      ctx.fillStyle = '#f4f2ee';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 27);
      ctx.lineTo(cx - 6, cy - 19);
      ctx.lineTo(cx + 6, cy - 19);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#9896a0';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText('L', cx - 38, cy + 4);
      ctx.fillText('R', cx + 31, cy + 4);

      // Pulsing sound waves around emitter when running
      if (isRun) {
        const pulse = (time * 2.4) % 1;
        ctx.strokeStyle = `rgba(249, 115, 22, ${1 - pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, ey, 14 + pulse * 36, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draggable orange sound emitter
      ctx.fillStyle = hrtfOn ? '#f97316' : '#9896a0';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.fillRect(ex - 14, ey - 14, 28, 28);
      ctx.strokeRect(ex - 14, ey - 14, 28, 28);
      ctx.fillStyle = '#050507';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.fillText('SFX', ex - 11, ey + 3);

      // Header
      ctx.fillStyle = '#f97316';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('SCENE · SPATIAL AUDIO (HRTF)', 18, 26);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.fillText('3D LISTENER STAGE', 18, 52);
      ctx.fillStyle = 'rgba(220,218,226,0.78)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText('Click & drag the orange SFX beacon around the listener (headphones recommended!)', 18, 72);

      frame += 1;
      if (frame % 8 === 0) {
        if (!isRun) {
          report('CLICK START AUDIO');
        } else if (!hrtfOn) {
          report('CENTER MONO (FLAT)');
        } else {
          const panLabel = dx < -0.4 ? 'LEFT' : dx > 0.4 ? 'RIGHT' : 'CENTER';
          report(`${panLabel} · ${dist.toFixed(1)}m`);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  return (
    <div className="audio-stage-wrap">
      <canvas ref={canvasRef} className="stage-canvas" />
      <button
        className={`audio-transport-btn ${running ? 'audio-transport-btn--stop' : ''}`}
        onClick={() => (running ? stopAudio() : startAudio())}
      >
        {running ? <Square size={13} /> : <Play size={13} />}
        <span>{running ? 'Stop Audio' : 'Start Audio'}</span>
      </button>
    </div>
  );
};

/* ============================================================================
   LAB 2: AUDIO OCCLUSION / OBSTRUCTION (Wall Raycast + Low-Pass Filter)
   ============================================================================ */
const OcclusionLab: React.FC<Omit<AudioStudioStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  muted,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const propsRef = useRef({ enabled, cutoff: params.cutoff ?? 520, xray, muted, running, onReadout });
  propsRef.current = { enabled, cutoff: params.cutoff ?? 520, xray, muted, running, onReadout };

  const audioRef = useRef<{
    ctx: AudioContext;
    filter: BiquadFilterNode;
    gain: GainNode;
    timer: number;
  } | null>(null);

  const stopAudio = () => {
    if (audioRef.current) {
      window.clearInterval(audioRef.current.timer);
      audioRef.current.ctx.close().catch(() => {});
      audioRef.current = null;
    }
    setRunning(false);
  };

  const startAudio = () => {
    if (audioRef.current) return;
    const ctx = createAudioCtx();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 16000;
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.value = propsRef.current.muted ? 0 : 0.45;
    filter.connect(gain);
    gain.connect(ctx.destination);

    // Rich bright sawtooth chord pulse so low-pass muffling is unmistakable!
    const triggerChord = () => {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      [220, 330, 440, 660].forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.08, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + 0.36);
      });
    };

    triggerChord();
    const timer = window.setInterval(triggerChord, 420);
    audioRef.current = { ctx, filter, gain, timer };
    setRunning(true);
  };

  useEffect(() => () => stopAudio(), [resetSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const emitter = { x: 0.74, y: 0.56, dragging: false };
    let rafId = 0;
    let frame = 0;

    const onPointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      emitter.x = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
      emitter.y = Math.max(0.24, Math.min(0.88, (e.clientY - rect.top) / rect.height));
      emitter.dragging = true;
      canvas.setPointerCapture(e.pointerId);
      if (!audioRef.current) startAudio();
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!emitter.dragging) return;
      const rect = canvas.getBoundingClientRect();
      emitter.x = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / rect.width));
      emitter.y = Math.max(0.24, Math.min(0.88, (e.clientY - rect.top) / rect.height));
    };
    const onPointerUp = (e: PointerEvent) => {
      emitter.dragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);

    const loop = () => {
      const { enabled: occOn, cutoff, xray: xOn, muted: isMuted, running: isRun, onReadout: report } =
        propsRef.current;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const lx = w * 0.24;
      const ly = h * 0.56;
      const ex = emitter.x * w;
      const ey = emitter.y * h;

      // Thick concrete wall in the middle
      const wallX = w * 0.48;
      const wallY = h * 0.34;
      const wallW = 28;
      const wallH = h * 0.44;

      const blocked = segmentIntersectsRect(lx, ly, ex, ey, wallX, wallY, wallW, wallH);

      if (audioRef.current) {
        const { ctx: aCtx, filter, gain } = audioRef.current;
        const targetFreq = occOn && blocked ? cutoff : 16000;
        const targetGain = isMuted ? 0 : occOn && blocked ? 0.25 : 0.48;
        filter.frequency.setTargetAtTime(targetFreq, aCtx.currentTime, 0.05);
        gain.gain.setTargetAtTime(targetGain, aCtx.currentTime, 0.05);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // Concrete wall
      ctx.fillStyle = '#262632';
      ctx.strokeStyle = blocked && occOn ? '#f45b7a' : '#4a4a5e';
      ctx.lineWidth = 2.5;
      ctx.fillRect(wallX, wallY, wallW, wallH);
      ctx.strokeRect(wallX, wallY, wallW, wallH);

      ctx.save();
      ctx.translate(wallX + wallW / 2, wallY + wallH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#9896a0';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('CONCRETE WALL', -52, 4);
      ctx.restore();

      // Raycast line
      if (xOn) {
        ctx.strokeStyle = blocked ? '#f45b7a' : '#34d399';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Listener
      ctx.fillStyle = '#1c1c24';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lx, ly, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.fillText('YOU', lx - 12, ly + 3);

      // Emitter
      ctx.fillStyle = blocked && occOn ? '#f45b7a' : '#f97316';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.fillRect(ex - 15, ey - 15, 30, 30);
      ctx.strokeRect(ex - 15, ey - 15, 30, 30);
      ctx.fillStyle = '#050507';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.fillText('SFX', ex - 11, ey + 3);

      // Header
      ctx.fillStyle = '#f97316';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('SCENE · AUDIO OCCLUSION', 18, 26);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.fillText('WALL OBSTRUCTION ROOM', 18, 52);
      ctx.fillStyle = 'rgba(220,218,226,0.78)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText('Drag the SFX box behind the wall vs. above/below it to hear real-time low-pass muffling', 18, 72);

      frame += 1;
      if (frame % 8 === 0) {
        if (!isRun) report('CLICK START AUDIO');
        else if (!occOn) report('BYPASSED · 16kHz');
        else report(blocked ? `OCCLUDED · ${cutoff}Hz` : 'CLEAR · 16kHz');
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  return (
    <div className="audio-stage-wrap">
      <canvas ref={canvasRef} className="stage-canvas" />
      <button
        className={`audio-transport-btn ${running ? 'audio-transport-btn--stop' : ''}`}
        onClick={() => (running ? stopAudio() : startAudio())}
      >
        {running ? <Square size={13} /> : <Play size={13} />}
        <span>{running ? 'Stop Audio' : 'Start Audio'}</span>
      </button>
    </div>
  );
};

/* ============================================================================
   LAB 3: REVERB ZONES (Real Procedural Convolution Reverb)
   ============================================================================ */
interface RoomZone {
  id: string;
  name: string;
  subtitle: string;
  duration: number;
  decay: number;
}

const ROOMS: RoomZone[] = [
  { id: 'dry', name: '01 · Dry Booth', subtitle: '0.18s absorption · Studio foam', duration: 0.18, decay: 4.0 },
  { id: 'hall', name: '02 · Stone Hall', subtitle: '1.3s reflections · Tile & brick', duration: 1.3, decay: 2.6 },
  { id: 'cavern', name: '03 · Cathedral', subtitle: '3.4s lush tail · Huge stone dome', duration: 3.4, decay: 1.8 },
];

const ReverbZonesLab: React.FC<Omit<AudioStudioStageProps, 'conceptId'>> = ({
  enabled,
  params,
  muted,
  resetSignal,
  onReadout,
}) => {
  const [activeRoom, setActiveRoom] = useState<string>('cavern');
  const ctxRef = useRef<AudioContext | null>(null);
  const convolverCache = useRef<Record<string, { convolver: ConvolverNode; wetGain: GainNode }>>({});
  const wetMix = params.wetMix ?? 0.55;

  useEffect(() => {
    const rm = ROOMS.find((r) => r.id === activeRoom)!;
    onReadout(enabled ? `${rm.name.split('·')[1]?.trim()} · ${Math.round(wetMix * 100)}% WET` : 'DRY (0% REVERB)');
  }, [activeRoom, enabled, wetMix, onReadout]);

  useEffect(() => {
    return () => {
      ctxRef.current?.close().catch(() => {});
      ctxRef.current = null;
      convolverCache.current = {};
    };
  }, [resetSignal]);

  const triggerPing = (roomId: string) => {
    setActiveRoom(roomId);
    if (muted) return;
    if (!ctxRef.current) ctxRef.current = createAudioCtx();
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const room = ROOMS.find((r) => r.id === roomId)!;
    if (!convolverCache.current[room.id]) {
      const convolver = ctx.createConvolver();
      convolver.buffer = createImpulseResponse(ctx, room.duration, room.decay);
      const wetGain = ctx.createGain();
      convolver.connect(wetGain);
      wetGain.connect(ctx.destination);
      convolverCache.current[room.id] = { convolver, wetGain };
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const srcGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.08);
    srcGain.gain.setValueAtTime(0.45, now);
    srcGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(srcGain);

    // Dry path
    const dryGain = ctx.createGain();
    dryGain.gain.value = enabled ? 1 - wetMix * 0.5 : 1;
    srcGain.connect(dryGain);
    dryGain.connect(ctx.destination);

    // Persistent wet convolution bus (reused across pings — zero node leak!)
    if (enabled) {
      const { convolver, wetGain } = convolverCache.current[room.id];
      wetGain.gain.setTargetAtTime(wetMix, now, 0.01);
      srcGain.connect(convolver);
    }

    osc.start(now);
    osc.stop(now + 0.12);
  };

  return (
    <div className="uinet-lab-panel">
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: '#f97316' }}>SCENE · REVERB ZONES</div>
          <h2 className="uinet-lab-title">ACOUSTIC ROOM CONVOLVER</h2>
          <p className="uinet-lab-hint">
            Click any room below to fire a sound ping and hear real procedural convolution reverb tails
          </p>
        </div>
      </div>

      <div className="reverb-rooms-grid">
        {ROOMS.map((rm) => (
          <button
            key={rm.id}
            className={`reverb-room-card ${activeRoom === rm.id ? 'reverb-room-card--active' : ''}`}
            onClick={() => triggerPing(rm.id)}
          >
            <div className="reverb-room-name">{rm.name}</div>
            <div className="reverb-room-sub">{rm.subtitle}</div>
            <div className="reverb-ping-cta">
              <Radio size={13} /> CLICK TO PING
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

/* ============================================================================
   LAB 4: DOPPLER EFFECT (High-Speed Hover-Racer Flyby)
   ============================================================================ */
const DopplerLab: React.FC<Omit<AudioStudioStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  muted,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const propsRef = useRef({
    enabled,
    speed: params.speed ?? 1.25,
    intensity: params.intensity ?? 1.0,
    xray,
    muted,
    running,
    onReadout,
  });
  propsRef.current = {
    enabled,
    speed: params.speed ?? 1.25,
    intensity: params.intensity ?? 1.0,
    xray,
    muted,
    running,
    onReadout,
  };

  const audioRef = useRef<{
    ctx: AudioContext;
    osc1: OscillatorNode;
    osc2: OscillatorNode;
    gain: GainNode;
    pan: StereoPannerNode;
  } | null>(null);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.ctx.close().catch(() => {});
      audioRef.current = null;
    }
    setRunning(false);
  };

  const startAudio = () => {
    if (audioRef.current) return;
    const ctx = createAudioCtx();
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const pan = ctx.createStereoPanner();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.value = 180;
    osc2.frequency.value = 360;

    filter.type = 'lowpass';
    filter.frequency.value = 950;
    gain.gain.value = 0.001;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(ctx.destination);

    osc1.start();
    osc2.start();
    audioRef.current = { ctx, osc1, osc2, gain, pan };
    setRunning(true);
  };

  useEffect(() => () => stopAudio(), [resetSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let last = performance.now();
    let shipNormX = -0.15;
    let frame = 0;
    const waves: Array<{ x: number; y: number; r: number }> = [];
    let waveTimer = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const { enabled: dopOn, speed, intensity, xray: xOn, muted: isMuted, running: isRun, onReadout: report } =
        propsRef.current;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const vx = speed * 0.42; // normalized screens/sec
      shipNormX += vx * dt;
      if (shipNormX > 1.18) {
        shipNormX = -0.18;
        waves.length = 0;
      }

      const sx = shipNormX * w;
      const sy = h * 0.48;
      const lx = w * 0.5;
      const ly = h * 0.68;

      // Radial velocity relative to listener (negative = approaching, positive = receding)
      const dx = sx - lx;
      const dy = sy - ly;
      const dist = Math.max(24, Math.hypot(dx, dy));
      const vPx = vx * w;
      const vRadial = (dx / dist) * vPx; // >0 moving away, <0 moving toward
      const speedOfSound = 950;
      const pitchRatio = dopOn
        ? Math.max(0.55, Math.min(1.85, speedOfSound / (speedOfSound + vRadial * intensity)))
        : 1.0;

      if (audioRef.current) {
        const { ctx: aCtx, osc1, osc2, gain, pan } = audioRef.current;
        const baseFreq = 165;
        osc1.frequency.setTargetAtTime(baseFreq * pitchRatio, aCtx.currentTime, 0.02);
        osc2.frequency.setTargetAtTime(baseFreq * 2 * pitchRatio, aCtx.currentTime, 0.02);
        const distGain = Math.max(0.01, Math.min(0.28, 36 / dist));
        gain.gain.setTargetAtTime(isMuted ? 0 : distGain, aCtx.currentTime, 0.03);
        pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, dx / (w * 0.45))), aCtx.currentTime, 0.02);
      }

      // Emit X-Ray wavefront rings
      waveTimer += dt;
      if (waveTimer > 0.09) {
        waveTimer = 0;
        waves.push({ x: sx, y: sy, r: 8 });
      }
      for (let i = waves.length - 1; i >= 0; i--) {
        waves[i].r += 260 * dt;
        if (waves[i].r > 260) waves.splice(i, 1);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // Highway track
      ctx.fillStyle = '#15151c';
      ctx.fillRect(0, sy - 24, w, 48);
      ctx.strokeStyle = '#2d2d3a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, sy - 24);
      ctx.lineTo(w, sy - 24);
      ctx.moveTo(0, sy + 24);
      ctx.lineTo(w, sy + 24);
      ctx.stroke();

      // X-Ray Doppler wavefront rings
      if (xOn) {
        for (const wv of waves) {
          const alpha = Math.max(0, 1 - wv.r / 260) * 0.45;
          ctx.strokeStyle = `rgba(249, 115, 22, ${alpha})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(wv.x, wv.y, wv.r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Hover-racer vehicle
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + 26, sy);
      ctx.lineTo(sx - 18, sy - 12);
      ctx.lineTo(sx - 12, sy);
      ctx.lineTo(sx - 18, sy + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Listener on roadside
      ctx.fillStyle = '#1c1c24';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lx, ly, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.font = '700 8px "Silkscreen", monospace';
      ctx.fillText('YOU', lx - 11, ly + 3);

      // Header
      ctx.fillStyle = '#f97316';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('SCENE · DOPPLER EFFECT', 18, 26);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.fillText('HIGH-SPEED FLYBY TRACK', 18, 52);
      ctx.fillStyle = 'rgba(220,218,226,0.78)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText('Listen to the engine pitch compress as it approaches and drop as it rockets past', 18, 72);

      frame += 1;
      if (frame % 6 === 0) {
        if (!isRun) report('CLICK START AUDIO');
        else report(`PITCH ${pitchRatio.toFixed(2)}×`);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="audio-stage-wrap">
      <canvas ref={canvasRef} className="stage-canvas" />
      <button
        className={`audio-transport-btn ${running ? 'audio-transport-btn--stop' : ''}`}
        onClick={() => (running ? stopAudio() : startAudio())}
      >
        {running ? <Square size={13} /> : <Play size={13} />}
        <span>{running ? 'Stop Engine' : 'Start Audio'}</span>
      </button>
    </div>
  );
};

/* ============================================================================
   LAB 5: ADAPTIVE / DYNAMIC MUSIC (4-Stem Vertical Remix Sequencer)
   ============================================================================ */
const STEMS = [
  { id: 'pad', label: '01 · Exploration Pad', threshold: 0, color: '#34d399' },
  { id: 'bass', label: '02 · Tension Bass', threshold: 25, color: '#38bdf8' },
  { id: 'drums', label: '03 · Combat Percussion', threshold: 55, color: '#f5b82e' },
  { id: 'lead', label: '04 · Boss Lead Arp', threshold: 80, color: '#f97316' },
];

const AdaptiveMusicLab: React.FC<Omit<AudioStudioStageProps, 'conceptId'>> = ({
  enabled,
  params,
  muted,
  resetSignal,
  onReadout,
}) => {
  const [running, setRunning] = useState(false);
  const [beatStep, setBeatStep] = useState(0);
  const threat = params.threat ?? 45;
  const effectiveThreat = enabled ? threat : 0;

  const propsRef = useRef({ effectiveThreat, muted });
  propsRef.current = { effectiveThreat, muted };

  const seqRef = useRef<{ ctx: AudioContext; timer: number } | null>(null);

  const stopMusic = () => {
    if (seqRef.current) {
      window.clearInterval(seqRef.current.timer);
      seqRef.current.ctx.close().catch(() => {});
      seqRef.current = null;
    }
    setRunning(false);
  };

  const startMusic = () => {
    if (seqRef.current) return;
    const ctx = createAudioCtx();
    let step = 0;

    const bassNotes = [110, 110, 130.8, 110, 146.8, 110, 130.8, 98];
    const arpNotes = [440, 523.25, 659.25, 587.33, 659.25, 783.99, 659.25, 523.25];

    const tick = () => {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const { effectiveThreat: thr, muted: isMuted } = propsRef.current;
      const s = step % 8;
      setBeatStep(s);
      step += 1;
      if (isMuted) return;

      const now = ctx.currentTime;

      // Stem 1: Exploration Pad (always on, plays on beat 0 & 4)
      if (s === 0 || s === 4) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(s === 0 ? 220 : 261.63, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.75);
      }

      // Stem 2: Tension Bass (fades in above 25% threat)
      if (thr >= 25) {
        const vol = Math.min(1, (thr - 20) / 30) * 0.14;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bassNotes[s], now);
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.2);
      }

      // Stem 3: Combat Percussion (fades in above 55% threat)
      if (thr >= 55 && (s % 2 === 0 || s === 7)) {
        const vol = Math.min(1, (thr - 50) / 25) * 0.24;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(s % 4 === 0 ? 150 : 220, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.09);
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
      }

      // Stem 4: Boss Lead Arp (fades in above 80% threat)
      if (thr >= 80) {
        const vol = Math.min(1, (thr - 75) / 20) * 0.09;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(arpNotes[s], now);
        const filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 1800;
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(filt);
        filt.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      }
    };

    tick();
    const timer = window.setInterval(tick, 220);
    seqRef.current = { ctx, timer };
    setRunning(true);
  };

  useEffect(() => () => stopMusic(), [resetSignal]);

  const activeStems = STEMS.filter((st) => effectiveThreat >= st.threshold).length;
  useEffect(() => {
    onReadout(
      !running
        ? 'CLICK START MUSIC'
        : enabled
          ? `${activeStems}/4 STEMS · THREAT ${threat}%`
          : 'STATIC 1/4 STEM'
    );
  }, [running, enabled, activeStems, threat, onReadout]);

  return (
    <div className="uinet-lab-panel">
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: '#f97316' }}>SCENE · ADAPTIVE MUSIC</div>
          <h2 className="uinet-lab-title">VERTICAL REMIX SEQUENCER</h2>
          <p className="uinet-lab-hint">
            Start the music and sweep the Combat Threat slider below to crossfade synchronized layers on the beat
          </p>
        </div>
        <button
          className={`audio-inline-btn ${running ? 'audio-transport-btn--stop' : ''}`}
          onClick={() => (running ? stopMusic() : startMusic())}
        >
          {running ? <Square size={13} /> : <Play size={13} />}
          <span>{running ? 'Stop Music' : 'Start Music'}</span>
        </button>
      </div>

      {/* 8-step beat clock */}
      <div className="beat-clock">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className={`beat-cell ${running && beatStep === i ? 'beat-cell--lit' : ''}`}
          />
        ))}
      </div>

      {/* 4 Synchronized Stems */}
      <div className="stems-list">
        {STEMS.map((st) => {
          const active = effectiveThreat >= st.threshold;
          return (
            <div key={st.id} className={`stem-row ${active ? 'stem-row--active' : ''}`}>
              <div className="stem-info">
                <span className="stem-name">{st.label}</span>
                <span className="stem-thresh">
                  {st.threshold === 0 ? 'ALWAYS ON' : `UNLOCKS AT ${st.threshold}%`}
                </span>
              </div>
              <div className="stem-meter-track">
                <div
                  className="stem-meter-fill"
                  style={{
                    width: active ? (running ? '88%' : '55%') : '0%',
                    background: st.color,
                  }}
                />
              </div>
              <span className="stem-state">{active ? 'LIVE' : 'MUTED'}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const AudioStudioStage: React.FC<AudioStudioStageProps> = (props) => {
  switch (props.conceptId) {
    case 'spatial-audio-hrtf':
      return <SpatialHrtfLab {...props} />;
    case 'occlusion-obstruction':
      return <OcclusionLab {...props} />;
    case 'reverb-zones-convolution-reverb':
      return <ReverbZonesLab {...props} />;
    case 'doppler-effect':
      return <DopplerLab {...props} />;
    case 'adaptive-dynamic-music':
      return <AdaptiveMusicLab {...props} />;
    default:
      return <SpatialHrtfLab {...props} />;
  }
};
