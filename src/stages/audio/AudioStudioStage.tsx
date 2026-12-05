import React, { useEffect, useRef, useState } from 'react';
import { Flame, Footprints, Play, Radio, Square, Zap } from 'lucide-react';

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

/* ============================================================================
   SHARED HELPERS FOR LABS 6-8
   ============================================================================ */
function fitCanvas(canvas: HTMLCanvasElement): { w: number; h: number; dpr: number } {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  return { w, h, dpr };
}

// Noise buffer (white, or Paul Kellet pink with a seamless loop crossfade)
function createNoiseBuffer(ctx: AudioContext, seconds: number, pink: boolean): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const fade = pink ? Math.floor(ctx.sampleRate * 0.25) : 0;
  const total = length + fade;
  const gen = new Float32Array(total);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < total; i++) {
    const white = Math.random() * 2 - 1;
    if (!pink) {
      gen[i] = white;
      continue;
    }
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    gen[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    if (i < fade) {
      const t = i / fade;
      data[i] = gen[i] * t + gen[length + i] * (1 - t); // blend tail into head → click-free loop
    } else {
      data[i] = gen[i];
    }
  }
  return buffer;
}

function drawScope(
  c: CanvasRenderingContext2D,
  data: Float32Array,
  x0: number,
  x1: number,
  yMid: number,
  halfH: number,
  gain: number,
  color: string,
  clipColor?: string
) {
  const n = data.length;
  const step = Math.max(1, Math.floor(n / Math.max(1, x1 - x0)));
  c.lineWidth = 1.5;
  c.strokeStyle = color;
  c.beginPath();
  let first = true;
  for (let i = 0; i < n; i += step) {
    const x = x0 + (i / (n - 1)) * (x1 - x0);
    const raw = data[i] * gain;
    const y = yMid - Math.max(-halfH, Math.min(halfH, raw * halfH));
    if (first) {
      c.moveTo(x, y);
      first = false;
    } else {
      c.lineTo(x, y);
    }
  }
  c.stroke();
  if (clipColor) {
    c.fillStyle = clipColor;
    for (let i = 0; i < n; i += step) {
      if (Math.abs(data[i] * gain) >= 1) {
        const x = x0 + (i / (n - 1)) * (x1 - x0);
        const y = yMid - Math.sign(data[i]) * halfH;
        c.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
    }
  }
}

const rmsOf = (data: Float32Array): number => {
  let s = 0;
  for (let i = 0; i < data.length; i++) s += data[i] * data[i];
  return Math.sqrt(s / Math.max(1, data.length));
};
const toDb = (v: number): number => 20 * Math.log10(Math.max(1e-5, v));

const bottomBarStyle: React.CSSProperties = {
  position: 'absolute',
  left: 18,
  right: 18,
  bottom: 18,
  display: 'flex',
  gap: 10,
  flexWrap: 'wrap',
  zIndex: 4,
};

/* ============================================================================
   LAB 6: AMBIENCE BEDS (3 procedural biome beds + dry footstep)
   ============================================================================ */
const AMBIENCE_LANES = [
  { label: '01 · PINK-NOISE WIND', color: '#38bdf8', sub: 'Pink noise → band-pass, LFO sweeps cutoff', vis: 5 },
  { label: '02 · SUB-ROOM DRONE', color: '#a78bfa', sub: '55 Hz + 82 Hz sub oscillators, slow tremolo', vis: 6 },
  { label: '03 · SHIMMER CRICKETS / CHIMES', color: '#f5b82e', sub: 'Random 4 kHz chirps & chime pings', vis: 12 },
  { label: 'MIX OUT · BEDS + DRY STEP', color: '#f97316', sub: 'What the player actually hears', vis: 1.6 },
];

const AmbienceBedsLab: React.FC<Omit<AudioStudioStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  muted,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const [autoWalk, setAutoWalk] = useState(false);
  const bedLevel = (params.bedLevel ?? 60) / 100;
  const propsRef = useRef({ enabled, bedLevel, xray, muted, running, onReadout });
  propsRef.current = { enabled, bedLevel, xray, muted, running, onReadout };

  const audioRef = useRef<{
    ctx: AudioContext;
    master: GainNode;
    bus: GainNode;
    busAnalyser: AnalyserNode;
    mixAnalyser: AnalyserNode;
    bedAnalysers: AnalyserNode[];
    whiteBuf: AudioBuffer;
    timer: number;
    startT: number;
    chirps: number;
  } | null>(null);
  const walkTimerRef = useRef<number>(0);
  const stepsRef = useRef(0);

  const stopAudio = () => {
    window.clearInterval(walkTimerRef.current);
    walkTimerRef.current = 0;
    if (audioRef.current) {
      window.clearInterval(audioRef.current.timer);
      audioRef.current.ctx.close().catch(() => {});
      audioRef.current = null;
    }
    setAutoWalk(false);
    setRunning(false);
  };

  const startAudio = () => {
    if (audioRef.current) return;
    const ctx = createAudioCtx();
    const master = ctx.createGain();
    master.gain.value = propsRef.current.muted ? 0 : 0.9;
    master.connect(ctx.destination);
    const mixAnalyser = ctx.createAnalyser();
    mixAnalyser.fftSize = 1024;
    master.connect(mixAnalyser);

    const bus = ctx.createGain();
    bus.gain.value = propsRef.current.enabled ? propsRef.current.bedLevel : 0;
    bus.connect(master);
    const busAnalyser = ctx.createAnalyser();
    busAnalyser.fftSize = 1024;
    bus.connect(busAnalyser);

    const mkBed = (baseGain: number) => {
      const gain = ctx.createGain();
      gain.gain.value = baseGain;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      gain.connect(analyser);
      analyser.connect(bus);
      return { gain, analyser };
    };

    // BED 1: Filtered pink-noise wind (band-pass swept by a slow LFO, gusts via gain LFO)
    const wind = mkBed(1.2);
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 4, true);
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520;
    bp.Q.value = 0.7;
    noise.connect(bp);
    bp.connect(wind.gain);
    const sweep = ctx.createOscillator();
    sweep.frequency.value = 0.14;
    const sweepDepth = ctx.createGain();
    sweepDepth.gain.value = 340;
    sweep.connect(sweepDepth);
    sweepDepth.connect(bp.frequency);
    const gust = ctx.createOscillator();
    gust.frequency.value = 0.07;
    const gustDepth = ctx.createGain();
    gustDepth.gain.value = 0.4;
    gust.connect(gustDepth);
    gustDepth.connect(wind.gain.gain);

    // BED 2: Low sub-room drone
    const drone = mkBed(1);
    const droneLp = ctx.createBiquadFilter();
    droneLp.type = 'lowpass';
    droneLp.frequency.value = 240;
    droneLp.connect(drone.gain);
    const droneSpec: Array<[OscillatorType, number, number, number]> = [
      ['sine', 55, 0.16, 0],
      ['triangle', 82.41, 0.07, 6],
      ['sine', 110.5, 0.05, 0],
    ];
    const droneOscs = droneSpec.map(([type, freq, g, detune]) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = detune;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og);
      og.connect(droneLp);
      return o;
    });
    const trem = ctx.createOscillator();
    trem.frequency.value = 0.08;
    const tremDepth = ctx.createGain();
    tremDepth.gain.value = 0.25;
    trem.connect(tremDepth);
    tremDepth.connect(drone.gain.gain);

    // BED 3: Subtle shimmer (crickets + chimes), randomly scheduled
    const shimmer = mkBed(1);
    const startT = ctx.currentTime;
    const timer = window.setInterval(() => {
      const a = audioRef.current;
      if (!a || ctx.state === 'closed') return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (Math.random() > 0.6) return;
      const now = ctx.currentTime + 0.02;
      a.chirps += 1;
      if (Math.random() < 0.55) {
        const f = 3600 + Math.random() * 1000;
        const pulses = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < pulses; i++) {
          const t = now + i * 0.072;
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(f, t);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.05, t + 0.008);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
          o.connect(g);
          g.connect(shimmer.gain);
          o.start(t);
          o.stop(t + 0.045);
        }
      } else {
        const notes = [1318.5, 1568, 1760, 2093];
        const f = notes[Math.floor(Math.random() * notes.length)];
        [1, 2.01].forEach((mult, k) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(f * mult, now);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(k === 0 ? 0.045 : 0.014, now + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
          o.connect(g);
          g.connect(shimmer.gain);
          o.start(now);
          o.stop(now + 1.45);
        });
      }
    }, 520);

    noise.start();
    sweep.start();
    gust.start();
    trem.start();
    droneOscs.forEach((o) => o.start());

    audioRef.current = {
      ctx,
      master,
      bus,
      busAnalyser,
      mixAnalyser,
      bedAnalysers: [wind.analyser, drone.analyser, shimmer.analyser],
      whiteBuf: createNoiseBuffer(ctx, 0.3, false),
      timer,
      startT,
      chirps: 0,
    };
    setRunning(true);
  };

  // Dry one-shot footstep → straight to master (NOT through the ambience bus)
  const triggerFootstep = () => {
    if (!audioRef.current) startAudio();
    const a = audioRef.current;
    if (!a) return;
    const { ctx, master, whiteBuf } = a;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const rate = 0.85 + Math.random() * 0.3;
    stepsRef.current += 1;

    const src = ctx.createBufferSource();
    src.buffer = whiteBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 260 * rate;
    bp.Q.value = 0.8;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.4, now + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(master);
    src.start(now);
    src.stop(now + 0.15);

    const thump = ctx.createOscillator();
    const tg = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(120 * rate, now);
    thump.frequency.exponentialRampToValueAtTime(48, now + 0.1);
    tg.gain.setValueAtTime(0.45, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    thump.connect(tg);
    tg.connect(master);
    thump.start(now);
    thump.stop(now + 0.16);
  };

  const toggleWalk = () => {
    if (autoWalk) {
      window.clearInterval(walkTimerRef.current);
      walkTimerRef.current = 0;
      setAutoWalk(false);
      return;
    }
    triggerFootstep();
    walkTimerRef.current = window.setInterval(triggerFootstep, 620);
    setAutoWalk(true);
  };

  useEffect(() => () => stopAudio(), [resetSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const c = canvas.getContext('2d');
    if (!c) return;
    let rafId = 0;
    let frame = 0;
    const buf = new Float32Array(1024);
    const rmsDb = [-100, -100, -100, -100];

    const loop = () => {
      const { enabled: bedsOn, bedLevel: level, xray: xOn, muted: isMuted, running: isRun, onReadout: report } =
        propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);
      const a = audioRef.current;

      if (a) {
        const t = a.ctx.currentTime;
        a.bus.gain.setTargetAtTime(bedsOn ? level : 0, t, 0.12);
        a.master.gain.setTargetAtTime(isMuted ? 0 : 0.9, t, 0.02);
      }

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#09090c';
      c.fillRect(0, 0, w, h);

      const top = 104;
      const bottom = h - 84;
      const laneH = Math.max(40, (bottom - top) / 4);
      const x0 = Math.min(300, w * 0.4);
      const x1 = w - 20;
      const busGain = a ? a.bus.gain.value : 0;
      let floorDb = -100;
      if (a) {
        a.busAnalyser.getFloatTimeDomainData(buf);
        floorDb = toDb(rmsOf(buf));
      }

      AMBIENCE_LANES.forEach((lane, i) => {
        const y = top + i * laneH;
        const yMid = y + laneH / 2;
        const isMix = i === 3;
        const live = isMix || bedsOn;
        c.fillStyle = isMix ? 'rgba(249,115,22,0.07)' : 'rgba(255,255,255,0.025)';
        c.fillRect(18, y + 3, w - 36, laneH - 6);
        c.strokeStyle = 'rgba(255,255,255,0.07)';
        c.lineWidth = 1;
        c.strokeRect(18.5, y + 3.5, w - 37, laneH - 7);
        c.beginPath();
        c.moveTo(x0, yMid);
        c.lineTo(x1, yMid);
        c.stroke();

        c.fillStyle = live ? lane.color : '#6c6a74';
        c.font = '700 10px "Silkscreen", monospace';
        c.fillText(lane.label, 30, y + 22);
        c.fillStyle = 'rgba(220,218,226,0.6)';
        c.font = '500 11px "Space Grotesk", sans-serif';
        if (laneH > 52) c.fillText(lane.sub, 30, y + 38);

        if (a) {
          const an = isMix ? a.mixAnalyser : a.bedAnalysers[i];
          an.getFloatTimeDomainData(buf);
          const lvl = isMix ? 1 : busGain;
          rmsDb[i] = toDb(rmsOf(buf) * lvl);
          drawScope(
            c,
            buf,
            x0 + 8,
            x1 - 8,
            yMid,
            laneH / 2 - 6,
            lane.vis * lvl,
            isMix ? '#f97316' : lane.color
          );
        } else {
          rmsDb[i] = -100;
        }

        if (!isMix && !bedsOn) {
          c.fillStyle = 'rgba(244,91,122,0.85)';
          c.font = '700 10px "Silkscreen", monospace';
          c.fillText('BED MUTED', x0 + 14, yMid - 6);
        }
        if (xOn && a && !isMix) {
          let extra = `${rmsDb[i] > -90 ? rmsDb[i].toFixed(0) : '−∞'} dBFS`;
          if (i === 0) {
            const cut = 520 + 340 * Math.sin(2 * Math.PI * 0.14 * (a.ctx.currentTime - a.startT));
            extra += ` · BP ${Math.round(cut)}Hz`;
          } else if (i === 2) {
            extra += ` · ${a.chirps} EVENTS`;
          }
          c.fillStyle = '#f97316';
          c.font = '700 10px "JetBrains Mono", monospace';
          c.fillText(extra, 30, y + laneH - 10);
        }
      });

      if (xOn && a) {
        c.fillStyle = '#f97316';
        c.font = '700 10px "JetBrains Mono", monospace';
        c.fillText(
          bedsOn ? `BUS ${(level * 100).toFixed(0)}% · FLOOR ${floorDb.toFixed(0)} dBFS` : 'BUS 0% · NOISE FLOOR −∞',
          30,
          top + 3 * laneH + laneH - 10
        );
      }

      // Header
      c.fillStyle = '#f97316';
      c.font = '700 10px "Silkscreen", monospace';
      c.fillText('SCENE · AMBIENCE BEDS', 18, 26);
      c.fillStyle = '#ffffff';
      c.font = '700 24px "Chakra Petch", sans-serif';
      c.fillText('BIOME SOUNDSCAPE MIXER', 18, 52);
      c.fillStyle = 'rgba(220,218,226,0.78)';
      c.font = '500 13px "Space Grotesk", sans-serif';
      c.fillText('Fire Trigger Footstep with the beds ON, then OFF — hear the world vanish into dead silence', 18, 72);

      frame += 1;
      if (frame % 8 === 0) {
        if (!isRun) report('CLICK START AUDIO');
        else if (!bedsOn) report('OFF · DEAD SILENCE −∞ dB');
        else report(`3 BEDS · FLOOR ${floorDb > -90 ? floorDb.toFixed(0) : '−∞'} dBFS`);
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
        <span>{running ? 'Stop Audio' : 'Start Audio'}</span>
      </button>
      <div style={bottomBarStyle}>
        <button className="audio-inline-btn" onClick={triggerFootstep}>
          <Footprints size={13} />
          <span>Trigger Footstep</span>
        </button>
        <button
          className={`audio-inline-btn ${autoWalk ? 'audio-transport-btn--stop' : ''}`}
          onClick={toggleWalk}
        >
          {autoWalk ? <Square size={13} /> : <Play size={13} />}
          <span>{autoWalk ? 'Stop Walking' : 'Auto Walk'}</span>
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
   LAB 7: AUDIO LOD (Distance-based voice complexity switching)
   ============================================================================ */
const LOD_COST = [6, 2, 1] as const; // oscillators per note: Near / Mid / Far
const LOD_NAMES = ['NEAR', 'MID', 'FAR'] as const;
const LOD_COLORS = ['#34d399', '#f5b82e', '#f45b7a'] as const;

const AudioLodLab: React.FC<Omit<AudioStudioStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  muted,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const lodScale = params.lodScale ?? 1;
  const propsRef = useRef({ enabled, lodScale, xray, muted, running, onReadout });
  propsRef.current = { enabled, lodScale, xray, muted, running, onReadout };

  const audioRef = useRef<{
    ctx: AudioContext;
    panner: PannerNode;
    master: GainNode;
    timer: number;
    live: { count: number };
  } | null>(null);
  const distRef = useRef(4.5); // meters, written by render loop, read by note scheduler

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
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = 1.5;
    panner.maxDistance = 40;
    panner.rolloffFactor = 1;
    const master = ctx.createGain();
    master.gain.value = propsRef.current.muted ? 0 : 0.8;
    panner.connect(master);
    master.connect(ctx.destination);
    const live = { count: 0 };

    const notes = [196, 246.94, 293.66, 246.94];
    let step = 0;

    const addOsc = (
      type: OscillatorType,
      freq: number,
      gainVal: number,
      dur: number,
      dest: AudioNode,
      detune = 0,
      attack = 0.012
    ) => {
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, now);
      o.detune.value = detune;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + attack);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      o.connect(g);
      g.connect(dest);
      live.count += 1;
      o.onended = () => {
        live.count -= 1;
        g.disconnect();
      };
      o.start(now);
      o.stop(now + dur + 0.02);
    };

    const triggerNote = () => {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const { enabled: lodOn, lodScale: sc } = propsRef.current;
      const d = distRef.current;
      const tier = !lodOn ? 0 : d < 3 * sc ? 0 : d < 6 * sc ? 1 : 2;
      const f = notes[step % notes.length];
      step += 1;

      if (tier === 0) {
        // NEAR: 4 oscillators + sub + crisp harmonic layer (6 voices)
        addOsc('sawtooth', f, 0.07, 0.34, panner, -9);
        addOsc('sawtooth', f, 0.07, 0.34, panner, 9);
        addOsc('square', f, 0.035, 0.34, panner);
        addOsc('triangle', f * 2, 0.06, 0.3, panner);
        addOsc('sine', f / 2, 0.14, 0.38, panner);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2200;
        hp.connect(panner);
        addOsc('sawtooth', f * 3, 0.1, 0.12, hp, 0, 0.002);
        window.setTimeout(() => hp.disconnect(), 400);
      } else if (tier === 1) {
        // MID: 2 simplified oscillators through a gentle low-pass
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2400;
        lp.connect(panner);
        addOsc('sawtooth', f, 0.14, 0.32, lp);
        addOsc('triangle', f / 2, 0.14, 0.34, lp);
        window.setTimeout(() => lp.disconnect(), 450);
      } else {
        // FAR: one low-pass filtered voice
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 620;
        lp.connect(panner);
        addOsc('triangle', f, 0.3, 0.3, lp);
        window.setTimeout(() => lp.disconnect(), 450);
      }
    };

    triggerNote();
    const timer = window.setInterval(triggerNote, 340);
    audioRef.current = { ctx, panner, master, timer, live };
    setRunning(true);
  };

  useEffect(() => () => stopAudio(), [resetSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const c = canvas.getContext('2d');
    if (!c) return;

    const emitter = { x: 0.7, y: 0.5, dragging: false };
    let rafId = 0;
    let time = 0;
    let last = performance.now();
    let frame = 0;

    const setFromEvent = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      emitter.x = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / rect.width));
      emitter.y = Math.max(0.24, Math.min(0.9, (e.clientY - rect.top) / rect.height));
    };
    const onPointerDown = (e: PointerEvent) => {
      setFromEvent(e);
      emitter.dragging = true;
      canvas.setPointerCapture(e.pointerId);
      if (!audioRef.current) startAudio();
    };
    const onPointerMove = (e: PointerEvent) => {
      if (emitter.dragging) setFromEvent(e);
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
      const { enabled: lodOn, lodScale: sc, xray: xOn, muted: isMuted, running: isRun, onReadout: report } =
        propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);

      const lx = w * 0.5;
      const ly = h * 0.6;
      const ppm = Math.min(w, h * 1.3) * 0.07;
      const ex = emitter.x * w;
      const ey = emitter.y * h;
      const dxm = (ex - lx) / ppm;
      const dzm = (ey - ly) / ppm;
      const dist = Math.hypot(dxm, dzm);
      distRef.current = dist;
      const nearR = 3 * sc;
      const midR = 6 * sc;
      const zone = dist < nearR ? 0 : dist < midR ? 1 : 2;
      const effTier = lodOn ? zone : 0;
      const cost = LOD_COST[effTier];

      const a = audioRef.current;
      if (a) {
        const t = a.ctx.currentTime;
        a.master.gain.setTargetAtTime(isMuted ? 0 : 0.8, t, 0.02);
        a.panner.positionX.setTargetAtTime(dxm, t, 0.02);
        a.panner.positionY.setTargetAtTime(0, t, 0.02);
        a.panner.positionZ.setTargetAtTime(dzm, t, 0.02);
      }

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#09090c';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(255,255,255,0.04)';
      c.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 48) {
        c.beginPath();
        c.moveTo(gx, 0);
        c.lineTo(gx, h);
        c.stroke();
      }
      for (let gy = 0; gy < h; gy += 48) {
        c.beginPath();
        c.moveTo(0, gy);
        c.lineTo(w, gy);
        c.stroke();
      }

      // X-Ray: filled LOD zones (far = whole stage, then mid disc, then near disc)
      if (xOn) {
        c.fillStyle = 'rgba(244,91,122,0.07)';
        c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(245,184,46,0.10)';
        c.beginPath();
        c.arc(lx, ly, midR * ppm, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = 'rgba(52,211,153,0.14)';
        c.beginPath();
        c.arc(lx, ly, nearR * ppm, 0, Math.PI * 2);
        c.fill();
      }
      [nearR, midR].forEach((r, i) => {
        c.strokeStyle = xOn ? LOD_COLORS[i] : 'rgba(255,255,255,0.10)';
        c.lineWidth = xOn ? 1.8 : 1;
        c.setLineDash([6, 5]);
        c.beginPath();
        c.arc(lx, ly, r * ppm, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
        if (xOn) {
          c.fillStyle = LOD_COLORS[i];
          c.font = '700 10px "Silkscreen", monospace';
          c.fillText(`${r.toFixed(1)}m`, lx + r * ppm * 0.707 + 6, ly - r * ppm * 0.707);
        }
      });
      if (xOn) {
        c.font = '700 10px "Silkscreen", monospace';
        c.fillStyle = LOD_COLORS[0];
        c.fillText(`NEAR · ${LOD_COST[0]} OSC`, lx - 44, ly + 38);
        c.fillStyle = LOD_COLORS[1];
        c.fillText(`MID · ${LOD_COST[1]} OSC`, lx - 36, ly + nearR * ppm + 22);
        c.fillStyle = LOD_COLORS[2];
        c.fillText(`FAR · ${LOD_COST[2]} OSC`, lx - 36, ly + midR * ppm + 22);
        c.strokeStyle = '#f97316';
        c.lineWidth = 1.6;
        c.setLineDash([4, 5]);
        c.beginPath();
        c.moveTo(lx, ly);
        c.lineTo(ex, ey);
        c.stroke();
        c.setLineDash([]);
      }

      // Listener
      c.fillStyle = '#1c1c24';
      c.strokeStyle = '#34d399';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(lx, ly, 17, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = '#34d399';
      c.font = '700 9px "Silkscreen", monospace';
      c.fillText('YOU', lx - 12, ly + 3);

      // Pulse rings when running
      const tierColor = lodOn ? LOD_COLORS[zone] : '#9896a0';
      if (isRun) {
        const pulse = (time * 2.6) % 1;
        c.strokeStyle = tierColor;
        c.globalAlpha = 1 - pulse;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(ex, ey, 14 + pulse * (14 + cost * 6), 0, Math.PI * 2);
        c.stroke();
        c.globalAlpha = 1;
      }

      // Emitter + one square per live oscillator layer in the current voice stack
      c.fillStyle = lodOn ? '#f97316' : '#c4c2cc';
      c.strokeStyle = '#050507';
      c.lineWidth = 2.5;
      c.fillRect(ex - 15, ey - 15, 30, 30);
      c.strokeRect(ex - 15, ey - 15, 30, 30);
      c.fillStyle = '#050507';
      c.font = '700 9px "Silkscreen", monospace';
      c.fillText('SFX', ex - 11, ey + 3);
      for (let i = 0; i < cost; i++) {
        c.fillStyle = lodOn ? tierColor : '#f45b7a';
        c.fillRect(ex - (cost * 7) / 2 + i * 7 + 0.5, ey - 29, 5, 8);
      }
      c.fillStyle = tierColor;
      c.font = '700 10px "JetBrains Mono", monospace';
      c.fillText(`${dist.toFixed(1)}m`, ex - 14, ey + 30);

      // Voice-budget bar
      const live = a ? a.live.count : 0;
      const barW = Math.min(240, w - 40);
      const barY = h - 34;
      c.fillStyle = '#9896a0';
      c.font = '700 10px "Silkscreen", monospace';
      c.fillText(`LIVE OSCILLATORS · ${live}`, 18, barY - 8);
      c.fillStyle = '#1c1c24';
      c.fillRect(18, barY, barW, 12);
      c.fillStyle = live > 14 ? '#f45b7a' : live > 6 ? '#f5b82e' : '#34d399';
      c.fillRect(18, barY, Math.min(barW, (live / 24) * barW), 12);
      c.strokeStyle = 'rgba(255,255,255,0.18)';
      c.lineWidth = 1;
      c.strokeRect(18.5, barY + 0.5, barW - 1, 11);
      if (lodOn) {
        c.fillStyle = zone === 0 ? '#9896a0' : '#34d399';
        c.font = '700 10px "JetBrains Mono", monospace';
        c.fillText(
          zone === 0
            ? 'FULL DETAIL · 0% SAVED'
            : `LOD SAVING ${Math.round(((LOD_COST[0] - cost) / LOD_COST[0]) * 100)}% OF VOICES`,
          barW + 30,
          barY + 10
        );
      } else if (zone > 0) {
        c.fillStyle = '#f45b7a';
        c.font = '700 10px "JetBrains Mono", monospace';
        c.fillText('LOD OFF · FULL COST WASTED ON INAUDIBLE DETAIL', barW + 30, barY + 10);
      }

      // Header
      c.fillStyle = '#f97316';
      c.font = '700 10px "Silkscreen", monospace';
      c.fillText('SCENE · AUDIO LOD', 18, 26);
      c.fillStyle = '#ffffff';
      c.font = '700 24px "Chakra Petch", sans-serif';
      c.fillText('DISTANCE VOICE SWITCHER', 18, 52);
      c.fillStyle = 'rgba(220,218,226,0.78)';
      c.font = '500 13px "Space Grotesk", sans-serif';
      c.fillText('Drag the SFX emitter across the rings — listen to the timbre step down as the voice count drops', 18, 72);

      frame += 1;
      if (frame % 8 === 0) {
        if (!isRun) report('CLICK START AUDIO');
        else if (!lodOn) report(`LOD OFF · ${cost} VOICES · ${dist.toFixed(1)}m${zone > 0 ? ' (WASTED)' : ''}`);
        else report(`${LOD_NAMES[zone]} · ${cost} VOICE${cost > 1 ? 'S' : ''} · ${dist.toFixed(1)}m`);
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
   LAB 8: SOUND PRIORITY & VOICE LIMITING (priority voice-stealing allocator)
   ============================================================================ */
type SfxKind = 'step' | 'laser' | 'boss';
const SFX_DEFS: Record<
  SfxKind,
  { label: string; short: string; prio: number; color: string; amp: number; dur: number }
> = {
  step: { label: 'Footstep', short: 'FS', prio: 1, color: '#34d399', amp: 0.22, dur: 0.16 },
  laser: { label: 'Laser Shot', short: 'LZ', prio: 2, color: '#f5b82e', amp: 0.2, dur: 0.22 },
  boss: { label: 'Boss Explosion', short: 'BX', prio: 3, color: '#ff5a36', amp: 0.7, dur: 1.3 },
};
const MAX_SLOTS = 10;
// Per-voice headroom budget: worst legit mix = 1 boss + (N-1) lasers must stay under 0.95 full scale
const voiceHeadroom = (n: number) => Math.min(1, 0.95 / (0.7 + 0.2 * (n - 1)));

interface SfxVoice {
  kind: SfxKind;
  prio: number;
  start: number;
  end: number;
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
}

const VoiceLimitingLab: React.FC<Omit<AudioStudioStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  muted,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [running, setRunning] = useState(false);
  const [stress, setStress] = useState(false);
  const maxVoices = Math.round(params.maxVoices ?? 4);
  const propsRef = useRef({ enabled, maxVoices, xray, muted, running, onReadout });
  propsRef.current = { enabled, maxVoices, xray, muted, running, onReadout };

  const audioRef = useRef<{
    ctx: AudioContext;
    bus: GainNode;
    master: GainNode;
    analyser: AnalyserNode;
    whiteBuf: AudioBuffer;
  } | null>(null);
  const voicesRef = useRef<SfxVoice[]>([]);
  const statsRef = useRef({ stolen: 0, dropped: 0, peak: 0, events: [] as string[] });
  const stressTimersRef = useRef<number[]>([]);

  const clearStress = () => {
    stressTimersRef.current.forEach((id) => window.clearInterval(id));
    stressTimersRef.current = [];
  };

  const stopAudio = () => {
    clearStress();
    if (audioRef.current) {
      audioRef.current.ctx.close().catch(() => {});
      audioRef.current = null;
    }
    voicesRef.current = [];
    statsRef.current = { stolen: 0, dropped: 0, peak: 0, events: [] };
    setStress(false);
    setRunning(false);
  };

  const startAudio = () => {
    if (audioRef.current) return;
    const ctx = createAudioCtx();
    const master = ctx.createGain();
    master.gain.value = propsRef.current.muted ? 0 : 1;
    master.connect(ctx.destination);
    // Un-limited summing bus: the destination hard-clips anything past ±1.0, exactly like real output
    const bus = ctx.createGain();
    bus.gain.value = 1;
    bus.connect(master);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    bus.connect(analyser);
    audioRef.current = { ctx, bus, master, analyser, whiteBuf: createNoiseBuffer(ctx, 2, false) };
    setRunning(true);
  };

  const logEvent = (msg: string) => {
    const ev = statsRef.current.events;
    ev.unshift(msg);
    if (ev.length > 4) ev.length = 4;
  };

  const killVoice = (v: SfxVoice) => {
    const a = audioRef.current;
    if (!a) return;
    const t = a.ctx.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    v.gain.gain.linearRampToValueAtTime(0, t + 0.012); // 12ms de-click fade
    v.sources.forEach((s) => {
      try {
        s.stop(t + 0.02);
      } catch {
        // already stopped
      }
    });
    voicesRef.current = voicesRef.current.filter((x) => x !== v);
  };

  // Lowest priority first, then oldest first
  const pickVictim = (): SfxVoice | null => {
    let victim: SfxVoice | null = null;
    for (const v of voicesRef.current) {
      if (!victim || v.prio < victim.prio || (v.prio === victim.prio && v.start < victim.start)) victim = v;
    }
    return victim;
  };

  const spawn = (kind: SfxKind) => {
    if (!audioRef.current) startAudio();
    const a = audioRef.current;
    if (!a) return;
    const { ctx, bus, whiteBuf } = a;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const def = SFX_DEFS[kind];
    const { enabled: limitOn, maxVoices: cap } = propsRef.current;
    voicesRef.current = voicesRef.current.filter((v) => v.end > now);

    let scale = 1;
    if (limitOn) {
      scale = voiceHeadroom(cap);
      while (voicesRef.current.length >= cap) {
        const victim = pickVictim();
        if (!victim) break;
        if (victim.prio > def.prio) {
          statsRef.current.dropped += 1;
          logEvent(`DROPPED ${def.label.toUpperCase()} (P${def.prio}) · pool full of higher`);
          return;
        }
        killVoice(victim);
        statsRef.current.stolen += 1;
        logEvent(`${def.label.toUpperCase()} (P${def.prio}) STOLE ${SFX_DEFS[victim.kind].label.toUpperCase()} (P${victim.prio})`);
      }
    }

    const vg = ctx.createGain();
    vg.gain.value = def.amp * scale;
    vg.connect(bus);
    const sources: AudioScheduledSourceNode[] = [];
    const dur = def.dur;

    if (kind === 'step') {
      const src = ctx.createBufferSource();
      src.buffer = whiteBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 300 * (0.85 + Math.random() * 0.3);
      bp.Q.value = 0.9;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(1, now + 0.004);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur - 0.02);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(vg);
      const th = ctx.createOscillator();
      const tg = ctx.createGain();
      th.type = 'sine';
      th.frequency.setValueAtTime(115, now);
      th.frequency.exponentialRampToValueAtTime(48, now + 0.1);
      tg.gain.setValueAtTime(1, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + dur - 0.02);
      th.connect(tg);
      tg.connect(vg);
      src.start(now, Math.random() * 1.2, dur);
      th.start(now);
      th.stop(now + dur);
      sources.push(src, th);
    } else if (kind === 'laser') {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(1500, now);
      o.frequency.exponentialRampToValueAtTime(190, now + dur - 0.02);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 5200;
      const eg = ctx.createGain();
      eg.gain.setValueAtTime(1, now);
      eg.gain.exponentialRampToValueAtTime(0.001, now + dur - 0.01);
      o.connect(lp);
      lp.connect(eg);
      eg.connect(vg);
      o.start(now);
      o.stop(now + dur);
      sources.push(o);
    } else {
      const src = ctx.createBufferSource();
      src.buffer = whiteBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 0.8;
      lp.frequency.setValueAtTime(2600, now);
      lp.frequency.exponentialRampToValueAtTime(90, now + dur - 0.05);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(1, now + 0.005);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur - 0.03);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(vg);
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(85, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.9);
      sg.gain.setValueAtTime(0.9, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + dur - 0.03);
      sub.connect(sg);
      sg.connect(vg);
      const rumble = ctx.createOscillator();
      const rg = ctx.createGain();
      rumble.type = 'sawtooth';
      rumble.frequency.setValueAtTime(58, now);
      rumble.frequency.exponentialRampToValueAtTime(34, now + dur - 0.05);
      rg.gain.setValueAtTime(0.35, now);
      rg.gain.exponentialRampToValueAtTime(0.001, now + dur - 0.03);
      rumble.connect(rg);
      rg.connect(vg);
      src.start(now, 0, dur);
      sub.start(now);
      sub.stop(now + dur);
      rumble.start(now);
      rumble.stop(now + dur);
      sources.push(src, sub, rumble);
    }

    const voice: SfxVoice = { kind, prio: def.prio, start: now, end: now + dur, gain: vg, sources };
    voicesRef.current.push(voice);
    sources[0].onended = () => {
      vg.disconnect();
      voicesRef.current = voicesRef.current.filter((x) => x !== voice);
    };
  };
  const spawnRef = useRef(spawn);
  spawnRef.current = spawn;

  const toggleStress = () => {
    if (stress) {
      clearStress();
      setStress(false);
      return;
    }
    if (!audioRef.current) startAudio();
    const fire = (kind: SfxKind, ms: number) =>
      window.setInterval(() => spawnRef.current(kind), ms);
    stressTimersRef.current = [fire('step', 85), fire('laser', 140), fire('boss', 720)];
    setStress(true);
  };

  useEffect(() => () => stopAudio(), [resetSignal]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && (t as HTMLInputElement).type === 'text'))) return;
      if (e.key === '1') spawnRef.current('step');
      else if (e.key === '2') spawnRef.current('laser');
      else if (e.key === '3') spawnRef.current('boss');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const c = canvas.getContext('2d');
    if (!c) return;
    let rafId = 0;
    let frame = 0;
    const buf = new Float32Array(1024);

    const loop = () => {
      const { enabled: limitOn, maxVoices: cap, xray: xOn, muted: isMuted, running: isRun, onReadout: report } =
        propsRef.current;
      const { w, h, dpr } = fitCanvas(canvas);
      const a = audioRef.current;
      const stats = statsRef.current;

      let peak = 0;
      if (a) {
        const t = a.ctx.currentTime;
        a.master.gain.setTargetAtTime(isMuted ? 0 : 1, t, 0.02);
        voicesRef.current = voicesRef.current.filter((v) => v.end > t);
        // Strict cap: lowering the slider immediately steals the surplus
        if (limitOn) {
          while (voicesRef.current.length > cap) {
            const victim = pickVictim();
            if (!victim) break;
            killVoice(victim);
            stats.stolen += 1;
          }
        }
        a.analyser.getFloatTimeDomainData(buf);
        for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
        stats.peak = Math.max(peak, stats.peak * 0.965);
      } else {
        buf.fill(0);
        stats.peak *= 0.9;
      }
      const clipping = stats.peak > 1;
      const voices = voicesRef.current;
      const now = a ? a.ctx.currentTime : 0;

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#09090c';
      c.fillRect(0, 0, w, h);

      // Voice slots
      const slotGap = 8;
      const slotW = Math.max(26, Math.min(64, (w - 36 - slotGap * (MAX_SLOTS - 1)) / MAX_SLOTS));
      const slotH = 52;
      const slotY = 100;
      for (let i = 0; i < MAX_SLOTS; i++) {
        const sx = 18 + i * (slotW + slotGap);
        const locked = limitOn && i >= cap;
        c.fillStyle = locked ? '#0d0d11' : '#15151c';
        c.fillRect(sx, slotY, slotW, slotH);
        c.strokeStyle = locked ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.28)';
        c.lineWidth = 1.5;
        c.strokeRect(sx + 0.5, slotY + 0.5, slotW - 1, slotH - 1);
        if (locked) {
          c.strokeStyle = 'rgba(255,255,255,0.12)';
          c.beginPath();
          c.moveTo(sx + 4, slotY + 4);
          c.lineTo(sx + slotW - 4, slotY + slotH - 4);
          c.moveTo(sx + slotW - 4, slotY + 4);
          c.lineTo(sx + 4, slotY + slotH - 4);
          c.stroke();
        }
        const v = voices[i];
        if (v) {
          const def = SFX_DEFS[v.kind];
          const remain = Math.max(0, Math.min(1, (v.end - now) / (v.end - v.start)));
          c.fillStyle = def.color;
          c.globalAlpha = 0.35 + 0.65 * remain;
          c.fillRect(sx + 3, slotY + 3, slotW - 6, slotH - 6);
          c.globalAlpha = 1;
          c.fillStyle = '#050507';
          c.font = '700 10px "Silkscreen", monospace';
          c.fillText(def.short, sx + 7, slotY + slotH / 2 + 4);
        }
      }
      c.fillStyle = limitOn ? '#9896a0' : '#f45b7a';
      c.font = '700 10px "Silkscreen", monospace';
      const overflow = voices.length > MAX_SLOTS ? ` (+${voices.length - MAX_SLOTS} MORE)` : '';
      c.fillText(
        limitOn
          ? `VOICE POOL · ${voices.length}/${cap} ACTIVE · HEADROOM ×${voiceHeadroom(cap).toFixed(2)}`
          : `UNCAPPED · ${voices.length} VOICES SUMMING${overflow}`,
        18,
        slotY + slotH + 20
      );

      // Peak meter
      const meterY = slotY + slotH + 42;
      const meterW = w - 36;
      const scaleMax = 1.6;
      c.fillStyle = '#1c1c24';
      c.fillRect(18, meterY, meterW, 14);
      const fillW = Math.min(1, stats.peak / scaleMax) * meterW;
      c.fillStyle = clipping ? '#f45b7a' : stats.peak > 0.8 ? '#f5b82e' : '#34d399';
      c.fillRect(18, meterY, fillW, 14);
      const clipX = 18 + (1 / scaleMax) * meterW;
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(clipX, meterY - 4);
      c.lineTo(clipX, meterY + 18);
      c.stroke();
      c.fillStyle = clipping ? '#f45b7a' : '#9896a0';
      c.font = '700 10px "Silkscreen", monospace';
      c.fillText(clipping ? 'CLIPPING!' : 'PEAK', 18, meterY - 8);
      c.fillText('0 dBFS', clipX - 20, meterY + 32);

      // Scope
      const scopeTop = meterY + 44;
      const scopeBottom = h - 82;
      if (scopeBottom - scopeTop > 40) {
        const mid = (scopeTop + scopeBottom) / 2;
        const half = (scopeBottom - scopeTop) / 2 - 2;
        c.fillStyle = 'rgba(255,255,255,0.025)';
        c.fillRect(18, scopeTop, w - 36, scopeBottom - scopeTop);
        c.strokeStyle = 'rgba(255,255,255,0.18)';
        c.lineWidth = 1;
        c.setLineDash([4, 4]);
        c.beginPath();
        c.moveTo(18, mid - half);
        c.lineTo(w - 18, mid - half);
        c.moveTo(18, mid + half);
        c.lineTo(w - 18, mid + half);
        c.stroke();
        c.setLineDash([]);
        drawScope(c, buf, 22, w - 22, mid, half, 1, clipping ? '#f45b7a' : '#34d399', '#ffffff');
        c.fillStyle = '#9896a0';
        c.font = '700 9px "Silkscreen", monospace';
        c.fillText('OUTPUT SCOPE · FLAT TOPS = HARD CLIP', 26, scopeTop + 14);
      }

      // X-Ray: priority legend + allocator event log
      if (xOn) {
        c.font = '700 10px "Silkscreen", monospace';
        (Object.keys(SFX_DEFS) as SfxKind[]).forEach((k, i) => {
          const d = SFX_DEFS[k];
          c.fillStyle = d.color;
          c.fillRect(w - 250, 26 + i * 16, 10, 10);
          c.fillText(`P${d.prio} ${d.label.toUpperCase()} · ${d.amp.toFixed(2)}`, w - 234, 35 + i * 16);
        });
        c.font = '700 10px "JetBrains Mono", monospace';
        c.fillStyle = '#f97316';
        stats.events.forEach((ev, i) => c.fillText(ev, 26, scopeBottom - 8 - i * 14));
      }

      // Header
      c.fillStyle = '#f97316';
      c.font = '700 10px "Silkscreen", monospace';
      c.fillText('SCENE · VOICE LIMITING', 18, 26);
      c.fillStyle = '#ffffff';
      c.font = '700 24px "Chakra Petch", sans-serif';
      c.fillText('SFX STRESS PAD', 18, 52);
      c.fillStyle = 'rgba(220,218,226,0.78)';
      c.font = '500 13px "Space Grotesk", sans-serif';
      c.fillText('Spam the pads (or keys 1·2·3) — can the boss explosion still punch through?', 18, 72);

      frame += 1;
      if (frame % 8 === 0) {
        if (!isRun) report('CLICK A PAD OR START AUDIO');
        else if (limitOn)
          report(`${voices.length}/${cap} VOICES · STOLE ${stats.stolen} · DROP ${stats.dropped} · PK ${stats.peak.toFixed(2)}`);
        else report(`UNCAPPED ${voices.length} VOICES · PK ${stats.peak.toFixed(2)}${clipping ? ' CLIP' : ''}`);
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
        <span>{running ? 'Stop Audio' : 'Start Audio'}</span>
      </button>
      <div style={bottomBarStyle}>
        {(Object.keys(SFX_DEFS) as SfxKind[]).map((k, i) => {
          const d = SFX_DEFS[k];
          return (
            <button
              key={k}
              className="audio-inline-btn"
              style={{ background: d.color }}
              onPointerDown={(e) => {
                e.preventDefault();
                spawn(k);
              }}
              onClick={(e) => {
                if (e.detail === 0) spawn(k); // keyboard activation (pointer is handled on pointerdown)
              }}
            >
              <Zap size={13} />
              <span>
                {i + 1} · {d.label} · P{d.prio}
              </span>
            </button>
          );
        })}
        <button className={`audio-inline-btn ${stress ? 'audio-transport-btn--stop' : ''}`} onClick={toggleStress}>
          {stress ? <Square size={13} /> : <Flame size={13} />}
          <span>{stress ? 'Stop Stress Test' : 'Stress Test'}</span>
        </button>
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
    case 'ambience-beds':
      return <AmbienceBedsLab {...props} />;
    case 'audio-lod':
      return <AudioLodLab {...props} />;
    case 'sound-priority-voice-limiting':
      return <VoiceLimitingLab {...props} />;
    default:
      return <SpatialHrtfLab {...props} />;
  }
};
