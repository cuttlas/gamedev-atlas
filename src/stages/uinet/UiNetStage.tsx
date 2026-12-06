import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../engine/audio';

export interface UiNetStageProps {
  conceptId: string;
  enabled: boolean;
  params: Record<string, number>;
  xray: boolean;
  resetSignal: number;
  onReadout: (text: string) => void;
}

/* ============================================================================
   LAB 1: CLIENT-SIDE PREDICTION (Real packet-delay Client vs Authoritative Server)
   ============================================================================ */
const ClientPredictionLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, latency: params.latency ?? 180, xray, onReadout });
  propsRef.current = { enabled, latency: params.latency ?? 180, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    const onBlur = () => keys.clear();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let initialized = false;
    const localPos = { x: 260, y: 200, angle: 0 };
    const serverPos = { x: 260, y: 200, angle: 0 };
    const confirmedDisplayPos = { x: 260, y: 200, angle: 0 };

    type DelayedInput = { deliverAt: number; dx: number; dy: number; dt: number };
    type DelayedSnap = { deliverAt: number; x: number; y: number; angle: number };
    const toServer: DelayedInput[] = [];
    const toClient: DelayedSnap[] = [];

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const { enabled: predOn, latency, xray: xOn, onReadout: report } = propsRef.current;
      const halfRtt = latency / 2;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        if (!initialized) {
          initialized = true;
          localPos.x = w / 2;
          localPos.y = h / 2 + 20;
          serverPos.x = w / 2;
          serverPos.y = h / 2 + 20;
          confirmedDisplayPos.x = w / 2;
          confirmedDisplayPos.y = h / 2 + 20;
        } else {
          localPos.x = Math.max(36, Math.min(w - 36, localPos.x));
          localPos.y = Math.max(95, Math.min(h - 40, localPos.y));
          serverPos.x = Math.max(36, Math.min(w - 36, serverPos.x));
          serverPos.y = Math.max(95, Math.min(h - 40, serverPos.y));
        }
      }

      const dx =
        (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const dy =
        (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) -
        (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);

      const speed = 260;
      const len = Math.hypot(dx, dy) || 1;
      const ndx = dx !== 0 || dy !== 0 ? dx / len : 0;
      const ndy = dx !== 0 || dy !== 0 ? dy / len : 0;

      // 1. Apply immediately to local predicted ship (only when prediction is ON; otherwise stay synced to confirmed)
      if (predOn) {
        if (ndx !== 0 || ndy !== 0) {
          localPos.x = Math.max(36, Math.min(w - 36, localPos.x + ndx * speed * dt));
          localPos.y = Math.max(95, Math.min(h - 40, localPos.y + ndy * speed * dt));
          localPos.angle = Math.atan2(ndy, ndx);
        }
      } else {
        localPos.x = confirmedDisplayPos.x;
        localPos.y = confirmedDisplayPos.y;
        localPos.angle = confirmedDisplayPos.angle;
      }

      // 2. Queue input packet to server (arrives after RTT / 2)
      toServer.push({ deliverAt: now + halfRtt, dx: ndx, dy: ndy, dt });

      // 3. Server processes arrived inputs & sends back snapshot (arrives after another RTT / 2)
      while (toServer.length > 0 && toServer[0].deliverAt <= now) {
        const pkt = toServer.shift()!;
        if (pkt.dx !== 0 || pkt.dy !== 0) {
          serverPos.x = Math.max(36, Math.min(w - 36, serverPos.x + pkt.dx * speed * pkt.dt));
          serverPos.y = Math.max(95, Math.min(h - 40, serverPos.y + pkt.dy * speed * pkt.dt));
          serverPos.angle = Math.atan2(pkt.dy, pkt.dx);
        }
        toClient.push({
          deliverAt: now + halfRtt,
          x: serverPos.x,
          y: serverPos.y,
          angle: serverPos.angle,
        });
      }

      // 4. Client receives confirmed server snapshot
      while (toClient.length > 0 && toClient[0].deliverAt <= now) {
        const snap = toClient.shift()!;
        confirmedDisplayPos.x = snap.x;
        confirmedDisplayPos.y = snap.y;
        confirmedDisplayPos.angle = snap.angle;
      }

      const activeShip = predOn ? localPos : confirmedDisplayPos;

      // Render arena
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.045)';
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

      ctx.fillStyle = '#06B6D4';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('SCENE · CLIENT-SIDE PREDICTION', 18, 26);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.fillText('LATENCY ARENA', 18, 52);
      ctx.fillStyle = 'rgba(220,218,226,0.78)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText(
        'Steer with WASD / Arrows — feel 0ms local prediction vs. full round-trip server lag',
        18,
        72
      );

      // X-Ray: show server ghost + lag tether line
      if (xOn) {
        ctx.strokeStyle = 'rgba(245, 184, 46, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(activeShip.x, activeShip.y);
        ctx.lineTo(confirmedDisplayPos.x, confirmedDisplayPos.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.save();
        ctx.translate(confirmedDisplayPos.x, confirmedDisplayPos.y);
        ctx.rotate(confirmedDisplayPos.angle);
        ctx.strokeStyle = '#f5b82e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-12, -11);
        ctx.lineTo(-8, 0);
        ctx.lineTo(-12, 11);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#f5b82e';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText('SERVER CONFIRMED', confirmedDisplayPos.x - 46, confirmedDisplayPos.y + 26);
      }

      // Draw active player ship
      ctx.save();
      ctx.translate(activeShip.x, activeShip.y);
      ctx.rotate(activeShip.angle);
      ctx.fillStyle = predOn ? '#06B6D4' : '#9896a0';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-13, -12);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-13, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const driftPx = Math.round(
        Math.hypot(localPos.x - confirmedDisplayPos.x, localPos.y - confirmedDisplayPos.y)
      );
      frame += 1;
      if (frame % 6 === 0) {
        report(predOn ? `INPUT 0ms · DRIFT ${driftPx}px` : `DELAY ${latency}ms`);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 2: ENTITY INTERPOLATION (Discrete Server Snapshots vs Smooth 1.5-Tick Lerp)
   ============================================================================ */
const EntityInterpolationLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, tickRate: params.tickRate ?? 6, xray, onReadout });
  propsRef.current = { enabled, tickRate: params.tickRate ?? 6, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    type Snap = { t: number; x: number; y: number };
    const snapshots: Snap[] = [];
    let lastTickTime = 0;
    const startTime = performance.now();
    let rafId = 0;
    let frame = 0;

    const getTruePos = (sec: number, w: number, h: number) => {
      const cx = w / 2;
      const cy = h / 2 + 24;
      const rx = Math.min(240, w * 0.34);
      const ry = Math.min(110, h * 0.28);
      return {
        x: cx + Math.cos(sec * 1.45) * rx,
        y: cy + Math.sin(sec * 2.9) * ry,
      };
    };

    const loop = (now: number) => {
      const { enabled: interpOn, tickRate, xray: xOn, onReadout: report } = propsRef.current;
      const tickMs = 1000 / Math.max(1, tickRate);
      const interpDelayMs = tickMs * 1.5; // 1.5-tick buffer guarantees a valid [a, b] bracket
      const elapsedSec = (now - startTime) / 1000;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      if (now - lastTickTime >= tickMs) {
        lastTickTime = now;
        const pos = getTruePos(elapsedSec, w, h);
        snapshots.push({ t: now, x: pos.x, y: pos.y });
        if (snapshots.length > 16) snapshots.shift();
      }

      let displayX = w / 2;
      let displayY = h / 2 + 24;

      if (snapshots.length > 0) {
        if (!interpOn || snapshots.length < 2) {
          const latest = snapshots[snapshots.length - 1];
          displayX = latest.x;
          displayY = latest.y;
        } else {
          const renderTime = now - interpDelayMs;
          let a = snapshots[0];
          let b = snapshots[1];
          if (renderTime >= snapshots[snapshots.length - 1].t) {
            a = snapshots[snapshots.length - 2];
            b = snapshots[snapshots.length - 1];
          } else {
            for (let i = 0; i < snapshots.length - 1; i++) {
              if (snapshots[i].t <= renderTime && snapshots[i + 1].t >= renderTime) {
                a = snapshots[i];
                b = snapshots[i + 1];
                break;
              }
            }
          }
          const span = Math.max(1, b.t - a.t);
          const alpha = Math.max(0, Math.min(1, (renderTime - a.t) / span));
          displayX = a.x + (b.x - a.x) * alpha;
          displayY = a.y + (b.y - a.y) * alpha;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.045)';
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

      ctx.fillStyle = '#06B6D4';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('SCENE · ENTITY INTERPOLATION', 18, 26);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.fillText('REMOTE SNAPSHOT STREAM', 18, 52);
      ctx.fillStyle = 'rgba(220,218,226,0.78)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText(
        'Watch the remote bot glide at 60fps from sparse server ticks — toggle OFF to see raw teleporting',
        18,
        72
      );

      // X-Ray: draw recent discrete server snapshots + latest server marker
      if (xOn && snapshots.length > 1) {
        ctx.strokeStyle = 'rgba(245, 184, 46, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        snapshots.forEach((s, i) => {
          if (i === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        ctx.stroke();

        snapshots.forEach((s, i) => {
          const isLatest = i === snapshots.length - 1;
          ctx.fillStyle = isLatest ? '#f5b82e' : 'rgba(245, 184, 46, 0.5)';
          ctx.fillRect(s.x - 4, s.y - 4, 8, 8);
          if (isLatest) {
            ctx.font = '600 9.5px "JetBrains Mono", monospace';
            ctx.fillText('LATEST SNAP', s.x + 8, s.y + 3);
          }
        });
      }

      // Draw remote bot
      ctx.fillStyle = interpOn ? '#06B6D4' : '#f45b7a';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.fillRect(displayX - 15, displayY - 15, 30, 30);
      ctx.strokeRect(displayX - 15, displayY - 15, 30, 30);

      ctx.fillStyle = '#09090c';
      ctx.fillRect(displayX - 8, displayY - 6, 16, 7);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(displayX - 4, displayY - 4, 8, 3);

      frame += 1;
      if (frame % 8 === 0) {
        report(
          interpOn
            ? `${tickRate}Hz → 60fps (+${Math.round(interpDelayMs)}ms buf)`
            : `RAW ${tickRate}Hz SNAP`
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
   LAB 3: OPTIMISTIC UI (Instant RPG Shop with Server Delay & Clean Rollback)
   ============================================================================ */
interface ShopItem {
  id: string;
  name: string;
  cost: number;
  owned: number;
}

const INITIAL_SHOP: ShopItem[] = [
  { id: 'potion', name: 'Health Potion', cost: 25, owned: 2 },
  { id: 'shield', name: 'Aegis Buckler', cost: 60, owned: 0 },
  { id: 'blade', name: 'Ember Blade', cost: 120, owned: 0 },
  { id: 'boots', name: 'Dash Boots', cost: 80, owned: 1 },
];

const OptimisticUiLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const [gold, setGold] = useState(500);
  const [items, setItems] = useState<ShopItem[]>(INITIAL_SHOP);
  const [pendingIds, setPendingIds] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [inFlightCount, setInFlightCount] = useState(0);
  const timersRef = useRef<number[]>([]);

  const latency = params.latency ?? 600;
  const failRate = params.failRate ?? 20;

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    setGold(500);
    setItems(INITIAL_SHOP);
    setPendingIds({});
    setToast(null);
    setInFlightCount(0);
    return () => clearTimers();
  }, [resetSignal]);

  useEffect(() => {
    onReadout(
      inFlightCount > 0
        ? `${inFlightCount} IN FLIGHT (${latency}ms)`
        : enabled
          ? `OPTIMISTIC · ${gold}g`
          : `BLOCKING · ${gold}g`
    );
  }, [inFlightCount, enabled, gold, latency, onReadout]);

  const handleBuy = (item: ShopItem) => {
    if (gold < item.cost) {
      setToast({ kind: 'err', text: 'Not enough gold! Click Reset or +200g.' });
      return;
    }
    if (!enabled && (pendingIds[item.id] ?? 0) > 0) return;

    soundEngine.playStomp(true);
    setInFlightCount((c) => c + 1);
    setPendingIds((p) => ({ ...p, [item.id]: (p[item.id] ?? 0) + 1 }));

    const willFail = Math.random() * 100 < failRate;

    if (enabled) {
      setGold((g) => g - item.cost);
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, owned: it.owned + 1 } : it))
      );

      const tid = window.setTimeout(() => {
        setInFlightCount((c) => Math.max(0, c - 1));
        setPendingIds((p) => ({ ...p, [item.id]: Math.max(0, (p[item.id] ?? 1) - 1) }));
        if (willFail) {
          soundEngine.playHit(0.7, 0.8, false);
          setGold((g) => g + item.cost);
          setItems((prev) =>
            prev.map((it) =>
              it.id === item.id ? { ...it, owned: Math.max(0, it.owned - 1) } : it
            )
          );
          setToast({
            kind: 'err',
            text: `Server rejected "${item.name}" — rolled back +${item.cost}g automatically.`,
          });
        } else {
          setToast({ kind: 'ok', text: `Server confirmed "${item.name}" (${latency}ms).` });
        }
      }, latency);
      timersRef.current.push(tid);
    } else {
      const tid = window.setTimeout(() => {
        setInFlightCount((c) => Math.max(0, c - 1));
        setPendingIds((p) => ({ ...p, [item.id]: Math.max(0, (p[item.id] ?? 1) - 1) }));
        if (willFail) {
          soundEngine.playHit(0.7, 0.8, false);
          setToast({ kind: 'err', text: `Server rejected "${item.name}" after ${latency}ms.` });
        } else {
          setGold((g) => g - item.cost);
          setItems((prev) =>
            prev.map((it) => (it.id === item.id ? { ...it, owned: it.owned + 1 } : it))
          );
          setToast({ kind: 'ok', text: `Bought "${item.name}" after waiting ${latency}ms.` });
        }
      }, latency);
      timersRef.current.push(tid);
    }
  };

  return (
    <div className="uinet-lab-panel">
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code">SCENE · OPTIMISTIC UI</div>
          <h2 className="uinet-lab-title">LIVE LOOT SHOP</h2>
          <p className="uinet-lab-hint">
            Buy items rapidly — compare instant optimistic updates (with rollback) vs. blocking spinners
          </p>
        </div>
        <div className="shop-gold-box">
          <span>GOLD</span>
          <strong>{gold}g</strong>
          <button
            className="shop-refill-btn"
            onClick={() => {
              soundEngine.playPresetSnap();
              setGold((g) => g + 200);
            }}
          >
            +200g
          </button>
        </div>
      </div>

      <div className="shop-grid">
        {items.map((item) => {
          const pending = pendingIds[item.id] ?? 0;
          const locked = !enabled && pending > 0;
          return (
            <div key={item.id} className={`shop-card ${pending > 0 ? 'shop-card--sync' : ''}`}>
              <div className="shop-card-top">
                <span className="shop-item-name">{item.name}</span>
                <span className="shop-item-owned">OWNED ×{item.owned}</span>
              </div>
              <div className="shop-card-bottom">
                <span className="shop-item-cost">{item.cost}g</span>
                <button
                  className={`shop-buy-btn ${locked ? 'shop-buy-btn--busy' : ''}`}
                  disabled={locked || gold < item.cost}
                  onClick={() => handleBuy(item)}
                >
                  {locked ? `WAIT ${latency}ms...` : 'BUY'}
                </button>
              </div>
              {xray && pending > 0 && (
                <div className="shop-xray-tag">SYNCING {pending} REQ ({latency}ms)</div>
              )}
            </div>
          );
        })}
      </div>

      {toast && <div className={`shop-toast shop-toast--${toast.kind}`}>{toast.text}</div>}
    </div>
  );
};

/* ============================================================================
   LAB 4: FITTS'S LAW (Target Acquisition Speed Test + Real Index of Difficulty)
   ============================================================================ */
const FittsLawLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const [target, setTarget] = useState({ x: 52, y: 54 });
  const [lastClickPos, setLastClickPos] = useState<{ x: number; y: number } | null>(null);
  const [started, setStarted] = useState(false);
  const [spawnedAt, setSpawnedAt] = useState(() => performance.now());
  const [times, setTimes] = useState<number[]>([]);
  const [lastIdBits, setLastIdBits] = useState<number | null>(null);
  const [misses, setMisses] = useState(0);

  const size = enabled ? (params.targetSize ?? 64) : 20;

  useEffect(() => {
    setTimes([]);
    setMisses(0);
    setStarted(false);
    setLastClickPos(null);
    setLastIdBits(null);
    setSpawnedAt(performance.now());
  }, [resetSignal, enabled]);

  const avgMs =
    times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;

  useEffect(() => {
    const idStr = lastIdBits !== null ? ` · ID ${lastIdBits.toFixed(1)}b` : '';
    onReadout(
      avgMs !== null ? `AVG ${avgMs}ms${idStr}` : `SIZE ${size}px · CLICK TO START`
    );
  }, [avgMs, lastIdBits, size, onReadout]);

  const handleHit = (e: React.MouseEvent) => {
    e.stopPropagation();
    const now = performance.now();
    soundEngine.playJump(1.15, 0.9);

    // First click starts the timer cleanly so reading time doesn't skew average
    if (started && lastClickPos) {
      const elapsed = Math.round(now - spawnedAt);
      setTimes((prev) => [...prev.slice(-7), elapsed]);

      if (arenaRef.current) {
        const rect = arenaRef.current.getBoundingClientRect();
        const distPx = Math.hypot(
          ((target.x - lastClickPos.x) / 100) * rect.width,
          ((target.y - lastClickPos.y) / 100) * rect.height
        );
        const idBits = Math.log2((2 * Math.max(size, distPx)) / size);
        setLastIdBits(idBits);
      }
    } else {
      setStarted(true);
    }

    setLastClickPos({ x: target.x, y: target.y });
    const nextX = target.x > 50 ? 14 + Math.random() * 28 : 58 + Math.random() * 28;
    const nextY = 30 + Math.random() * 52;
    setTarget({ x: nextX, y: nextY });
    setSpawnedAt(now);
  };

  return (
    <div
      ref={arenaRef}
      className="uinet-lab-panel uinet-lab-arena"
      onClick={() => {
        if (!started) return;
        soundEngine.playHit(0.6, 0.5, false);
        setMisses((m) => m + 1);
      }}
    >
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code">SCENE · FITTS’S LAW</div>
          <h2 className="uinet-lab-title">TARGET ACQUISITION TEST</h2>
          <p className="uinet-lab-hint">
            Click the glowing target to start, then hit it as fast as you can — compare {params.targetSize ?? 64}px (ON) vs. tiny 20px (OFF)
          </p>
        </div>
        <div className="fitts-stats">
          <span>AVG: <strong>{avgMs ? `${avgMs}ms` : '—'}</strong></span>
          <span>ID: <strong>{lastIdBits ? `${lastIdBits.toFixed(1)} bits` : '—'}</strong></span>
          <span>MISSES: <strong>{misses}</strong></span>
        </div>
      </div>

      {xray && lastClickPos && (
        <svg className="fitts-xray-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
          <line
            x1={lastClickPos.x}
            y1={lastClickPos.y}
            x2={target.x}
            y2={target.y}
            stroke="#14B8A6"
            strokeWidth="0.4"
            strokeDasharray="1.2 1.2"
          />
        </svg>
      )}

      <button
        className="fitts-target"
        style={{
          left: `${target.x}%`,
          top: `${target.y}%`,
          width: `${size}px`,
          height: `${size}px`,
        }}
        onClick={handleHit}
      >
        {started ? 'HIT' : 'GO'}
      </button>
    </div>
  );
};

/* ============================================================================
   LAB 5: HICK'S LAW (Ability Callout Decision Speed Test + Entropy Bits)
   ============================================================================ */
const ALL_ABILITIES = [
  'FIREBALL', 'SHIELD', 'DASH', 'HEAL',
  'FROST', 'BLINK', 'PARRY', 'SMITE',
  'POISON', 'TURRET', 'CLONE', 'METEOR',
  'GRAPPLE', 'STEALTH', 'SHOCK', 'WARD',
  'CLEAVE', 'NOVA', 'LANCE', 'CURSE',
  'HASTE', 'QUAKE', 'SNARE', 'BEAM',
];

const HicksLawLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const count = enabled ? 4 : (params.choices ?? 16);
  const pool = ALL_ABILITIES.slice(0, count);
  const entropyBits = Math.log2(count + 1);

  const [promptAbility, setPromptAbility] = useState(pool[0]);
  const [started, setStarted] = useState(false);
  const [promptedAt, setPromptedAt] = useState(() => performance.now());
  const [times, setTimes] = useState<number[]>([]);
  const [wrongFlash, setWrongFlash] = useState<string | null>(null);

  const pickNext = (currentPool: string[], exclude?: string) => {
    const candidates = currentPool.filter((a) => a !== exclude);
    return candidates[Math.floor(Math.random() * candidates.length)] ?? currentPool[0];
  };

  useEffect(() => {
    setTimes([]);
    setStarted(false);
    setPromptAbility(pickNext(ALL_ABILITIES.slice(0, count)));
    setPromptedAt(performance.now());
  }, [resetSignal, enabled, count]);

  const avgMs =
    times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;

  useEffect(() => {
    onReadout(
      avgMs !== null
        ? `${count} OPTS · AVG ${avgMs}ms`
        : `${count} OPTS · ${entropyBits.toFixed(1)} BITS`
    );
  }, [avgMs, count, entropyBits, onReadout]);

  const handlePick = (ability: string) => {
    if (ability === promptAbility) {
      const now = performance.now();
      soundEngine.playJump(1.2, 0.9);
      if (started) {
        const elapsed = Math.round(now - promptedAt);
        setTimes((prev) => [...prev.slice(-7), elapsed]);
      } else {
        setStarted(true);
      }
      setPromptAbility(pickNext(pool, ability));
      setPromptedAt(now);
    } else {
      soundEngine.playHit(0.6, 0.7, false);
      setWrongFlash(ability);
      setTimeout(() => setWrongFlash(null), 260);
    }
  };

  return (
    <div className="uinet-lab-panel">
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code">SCENE · HICK’S LAW</div>
          <h2 className="uinet-lab-title">COMBAT HOTBAR TEST</h2>
          <p className="uinet-lab-hint">
            Click the called-out ability as fast as you can — compare 4 focused slots (ON) vs. {params.choices ?? 16} cluttered slots (OFF)
          </p>
        </div>
        <div className="fitts-stats">
          <span>OPTIONS: <strong>{count}</strong></span>
          {xray && <span>LOG₂(N+1): <strong>{entropyBits.toFixed(2)}b</strong></span>}
          <span>AVG: <strong>{avgMs ? `${avgMs}ms` : '—'}</strong></span>
        </div>
      </div>

      <div className="hick-prompt-banner">
        <span>{started ? 'CAST NOW:' : 'CLICK FIRST TARGET TO START:'}</span>
        <strong>{promptAbility}</strong>
      </div>

      <div className={`hick-grid ${enabled ? 'hick-grid--focused' : 'hick-grid--cluttered'}`}>
        {pool.map((ab) => (
          <button
            key={ab}
            className={`hick-btn ${wrongFlash === ab ? 'hick-btn--wrong' : ''}`}
            onClick={() => handlePick(ab)}
          >
            {ab}
          </button>
        ))}
      </div>
    </div>
  );
};

/* ============================================================================
   SHARED LAB STYLES (inline so no index.css edits are required)
   ============================================================================ */
const LAB_BTN: React.CSSProperties = {
  padding: '8px 14px',
  background: 'var(--surface-2)',
  color: 'var(--ink)',
  border: '1.5px solid var(--line-strong)',
  borderRadius: 0,
  fontFamily: 'var(--font-pixel)',
  fontSize: 10,
  cursor: 'pointer',
};

const labBtnAccent = (accent: string, active = true): React.CSSProperties => ({
  ...LAB_BTN,
  background: active ? accent : 'var(--surface-2)',
  color: active ? '#050507' : 'var(--ink-muted)',
  borderColor: active ? '#050507' : 'var(--line-strong)',
});

const LAB_STATS: React.CSSProperties = {
  display: 'inline-flex',
  gap: 14,
  flexWrap: 'wrap',
  padding: '8px 12px',
  background: 'var(--surface-1)',
  border: '1.5px solid var(--line-strong)',
  borderRadius: 0,
  fontFamily: 'var(--font-mono)',
  fontSize: 12,
  color: 'var(--ink-muted)',
};

const WHITE: React.CSSProperties = { color: '#fff' };

/* ============================================================================
   LAB 6: DEBOUNCE & THROTTLE (Event storm vs. guarded handler, live timeline)
   ============================================================================ */
type StormMode = 'debounce' | 'throttle';
type StormKind = 'raw' | StormMode;

const DebounceThrottleLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<StormMode>('debounce');
  const delay = params.delay ?? 300;
  const propsRef = useRef({ enabled, delay, xray, mode, onReadout });
  propsRef.current = { enabled, delay, xray, mode, onReadout };
  const fireRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    interface StormEvent {
      t: number;
      x: number;
      y: number;
      fired: boolean;
    }
    interface StormCall {
      t: number;
      srcT: number;
      kind: StormKind;
      x: number;
      y: number;
    }
    const WINDOW_MS = 6000;
    const CAPACITY = 8; // handler calls / s the "server" can absorb
    const events: StormEvent[] = [];
    const calls: StormCall[] = [];
    let evCount = 0;
    let callCount = 0;
    let lastEvent: StormEvent | null = null;
    let lastCallT = -1e9;
    let pendingDebounce = false;
    let pendingTrailing = false;
    let lastSig = '';
    let lastPointer = { x: 0, y: 0 };
    let padRect = { x: 12, y: 12, w: 100, h: 100 };
    let rafId = 0;
    let frame = 0;

    const doCall = (now: number, ev: StormEvent, kind: StormKind) => {
      ev.fired = true;
      calls.push({ t: now, srcT: ev.t, kind, x: ev.x, y: ev.y });
      callCount += 1;
      lastCallT = now;
    };

    const handleEvent = (now: number, x: number, y: number) => {
      const ev: StormEvent = { t: now, x, y, fired: false };
      events.push(ev);
      evCount += 1;
      lastEvent = ev;
      const { enabled: on, mode: m, delay: d } = propsRef.current;
      if (!on) {
        doCall(now, ev, 'raw');
      } else if (m === 'debounce') {
        pendingDebounce = true; // timer restarts on every event
      } else if (now - lastCallT >= d) {
        doCall(now, ev, 'throttle'); // leading edge
        pendingTrailing = false;
      } else {
        pendingTrailing = true; // trailing edge fires when cooldown ends
      }
    };

    const insidePad = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const inside =
        x >= padRect.x && x <= padRect.x + padRect.w && y >= padRect.y && y <= padRect.y + padRect.h;
      return { x, y, inside };
    };
    const onMove = (e: PointerEvent) => {
      const p = insidePad(e);
      if (!p.inside) return;
      lastPointer = { x: p.x, y: p.y };
      handleEvent(performance.now(), p.x, p.y);
    };
    const onDown = (e: PointerEvent) => {
      const p = insidePad(e);
      if (!p.inside) return;
      lastPointer = { x: p.x, y: p.y };
      handleEvent(performance.now(), p.x, p.y);
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    fireRef.current = () => {
      const x = padRect.x + padRect.w / 2;
      const y = padRect.y + padRect.h / 2;
      lastPointer = { x, y };
      handleEvent(performance.now(), x, y);
    };

    const loop = (now: number) => {
      const { enabled: on, mode: m, delay: d, xray: xOn, onReadout: report } = propsRef.current;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      // Cancel in-flight timers whenever the guard config changes
      const sig = `${on}|${m}`;
      if (sig !== lastSig) {
        lastSig = sig;
        pendingDebounce = false;
        pendingTrailing = false;
      }

      // Guard timers (real debounce / throttle trailing-edge logic)
      if (on && m === 'debounce' && pendingDebounce && lastEvent && now - lastEvent.t >= d) {
        doCall(now, lastEvent, 'debounce');
        pendingDebounce = false;
      }
      if (on && m === 'throttle' && pendingTrailing && lastEvent && now - lastCallT >= d) {
        doCall(now, lastEvent, 'throttle');
        pendingTrailing = false;
      }

      // Cull old history (counters persist)
      while (events.length > 0 && now - events[0].t > WINDOW_MS + 500) events.shift();
      while (calls.length > 0 && now - calls[0].t > WINDOW_MS + 500) calls.shift();

      const padH = Math.floor(h * 0.48);
      padRect = { x: 12, y: 12, w: Math.max(40, w - 24), h: Math.max(40, padH - 12) };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(0, 0, w, h);

      // ---- Pad ----
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(padRect.x, padRect.y, padRect.w, padRect.h);
      ctx.strokeStyle = '#3a3a4a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(padRect.x, padRect.y, padRect.w, padRect.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let gx = padRect.x + 40; gx < padRect.x + padRect.w; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, padRect.y);
        ctx.lineTo(gx, padRect.y + padRect.h);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(152,150,160,0.5)';
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('EVENT PAD — SWEEP THE MOUSE OR MASH FIRE', padRect.x + padRect.w / 2, padRect.y + 20);
      ctx.textAlign = 'left';

      // Raw pointer events: faint grey specks (what the browser actually emitted)
      for (const ev of events) {
        const age = now - ev.t;
        if (age > 700) continue;
        ctx.fillStyle = `rgba(152,150,160,${0.45 * (1 - age / 700)})`;
        ctx.fillRect(ev.x - 1, ev.y - 1, 2, 2);
      }
      // Handler calls: solid squares that fade over 2.5s
      const callColor = on ? '132,204,22' : '244,91,122';
      for (const c of calls) {
        const age = now - c.t;
        if (age > 2500) continue;
        const a = 1 - age / 2500;
        ctx.fillStyle = `rgba(${callColor},${0.25 + 0.75 * a})`;
        ctx.fillRect(c.x - 5, c.y - 5, 10, 10);
        ctx.strokeStyle = `rgba(5,5,7,${a})`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(c.x - 5, c.y - 5, 10, 10);
      }

      // X-Ray: pending-fire countdown bar on the pad
      if (xOn && on) {
        let remain = 0;
        let label = '';
        if (m === 'debounce' && pendingDebounce && lastEvent) {
          remain = Math.max(0, d - (now - lastEvent.t));
          label = `DEBOUNCE TIMER · fires in ${Math.round(remain)}ms (resets on every event)`;
        } else if (m === 'throttle' && now - lastCallT < d) {
          remain = Math.max(0, d - (now - lastCallT));
          label = `THROTTLE COOLDOWN · ${Math.round(remain)}ms until next allowed call${pendingTrailing ? ' · trailing call queued' : ''}`;
        }
        const barY = padRect.y + padRect.h - 16;
        ctx.fillStyle = 'rgba(245,184,46,0.18)';
        ctx.fillRect(padRect.x + 8, barY, padRect.w - 16, 6);
        if (remain > 0) {
          ctx.fillStyle = '#f5b82e';
          ctx.fillRect(padRect.x + 8, barY, (padRect.w - 16) * (remain / d), 6);
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.fillText(label, padRect.x + 8, barY - 6);
        }
      }

      // ---- Timeline ----
      const tlTop = padRect.y + padRect.h + 14;
      const tlLeft = 96;
      const tlW = Math.max(40, w - tlLeft - 14);
      const laneH = Math.max(34, Math.min(70, (h - tlTop - 40) / 2));
      const laneA = tlTop + 24;
      const laneB = laneA + laneH + 12;
      const tx = (t: number) => tlLeft + (1 - (now - t) / WINDOW_MS) * tlW;

      // Load meter + counters
      const cutoff = now - 1000;
      let cps = 0;
      for (const c of calls) if (c.t >= cutoff) cps += 1;
      let eps = 0;
      for (const ev of events) if (ev.t >= cutoff) eps += 1;
      const overload = cps > CAPACITY;
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillStyle = '#84CC16';
      ctx.fillText('EVENT TIMELINE · LAST 6s', 14, tlTop + 10);
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = overload ? '#f45b7a' : '#9896a0';
      const meterLabel = `SERVER LOAD ${cps}/s (cap ${CAPACITY}/s)${overload ? ' · OVERLOAD' : ''}`;
      ctx.textAlign = 'right';
      ctx.fillText(meterLabel, w - 14 - 110, tlTop + 10);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1c1c24';
      ctx.fillRect(w - 14 - 100, tlTop + 2, 100, 9);
      ctx.fillStyle = overload ? '#f45b7a' : '#84CC16';
      ctx.fillRect(w - 14 - 100, tlTop + 2, 100 * Math.min(1, cps / CAPACITY), 9);

      // Lane backgrounds + labels
      const drawLane = (y: number, label: string, sub: string) => {
        ctx.fillStyle = '#0d0d12';
        ctx.fillRect(tlLeft, y, tlW, laneH);
        ctx.strokeStyle = '#282834';
        ctx.lineWidth = 1;
        ctx.strokeRect(tlLeft + 0.5, y + 0.5, tlW - 1, laneH - 1);
        ctx.fillStyle = '#f4f2ee';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.fillText(label, 14, y + 16);
        ctx.fillStyle = '#9896a0';
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.fillText(sub, 14, y + 30);
      };
      drawLane(laneA, 'INPUT', `${eps}/s raw`);
      drawLane(laneB, 'HANDLER', `${cps}/s runs`);

      // X-Ray under-the-hood windows on the handler lane
      if (xOn && on) {
        for (const c of calls) {
          if (c.kind === 'debounce') {
            const x0 = Math.max(tlLeft, tx(c.srcT));
            const x1 = Math.min(tlLeft + tlW, tx(c.t));
            if (x1 > x0) {
              ctx.fillStyle = 'rgba(20,184,166,0.22)';
              ctx.fillRect(x0, laneB, x1 - x0, laneH);
              ctx.strokeStyle = '#14B8A6';
              ctx.setLineDash([3, 3]);
              ctx.strokeRect(x0 + 0.5, laneB + 0.5, x1 - x0, laneH - 1);
              ctx.setLineDash([]);
            }
          } else if (c.kind === 'throttle') {
            const x0 = Math.max(tlLeft, tx(c.t));
            const x1 = Math.min(tlLeft + tlW, tx(Math.min(now, c.t + d)));
            if (x1 > x0) {
              ctx.fillStyle = 'rgba(245,184,46,0.16)';
              ctx.fillRect(x0, laneB, x1 - x0, laneH);
              ctx.strokeStyle = 'rgba(245,184,46,0.7)';
              ctx.strokeRect(x0 + 0.5, laneB + 0.5, x1 - x0, laneH - 1);
            }
          }
        }
        // Delay ruler
        const rulerW = (d / WINDOW_MS) * tlW;
        const rx = tlLeft + tlW - rulerW - 6;
        ctx.strokeStyle = '#f5b82e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rx, laneA - 6);
        ctx.lineTo(rx + rulerW, laneA - 6);
        ctx.stroke();
        ctx.fillStyle = '#f5b82e';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText(`delay = ${d}ms`, rx, laneA - 10);
      }

      // Input ticks (lime if they triggered a call, amber/grey if swallowed)
      for (const ev of events) {
        const x = tx(ev.t);
        if (x < tlLeft || x > tlLeft + tlW) continue;
        const swallowed = on && !ev.fired;
        ctx.fillStyle = swallowed ? (xOn ? '#f5b82e' : '#6b6a74') : on ? '#84CC16' : '#f45b7a';
        ctx.fillRect(x, laneA + laneH * 0.2, 1.5, laneH * 0.6);
      }
      // Handler call bars
      for (const c of calls) {
        const x = tx(c.t);
        if (x < tlLeft || x > tlLeft + tlW) continue;
        ctx.fillStyle = on ? '#84CC16' : '#f45b7a';
        ctx.fillRect(x - 1.5, laneB + 4, 4, laneH - 8);
      }
      // NOW marker
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tlLeft + tlW - 0.5, laneA - 2);
      ctx.lineTo(tlLeft + tlW - 0.5, laneB + laneH + 2);
      ctx.stroke();

      // Footer legend
      ctx.font = '500 11px "Space Grotesk", sans-serif';
      ctx.fillStyle = 'rgba(220,218,226,0.7)';
      const legend = !on
        ? 'RAW — every single event runs the handler. Each pink bar is a wasted server call.'
        : m === 'debounce'
          ? 'DEBOUNCE — waits for a quiet gap, then fires once with the latest value.'
          : 'THROTTLE — fires immediately, then at most once per delay, plus a trailing call.';
      ctx.fillText(legend, 14, h - 12);

      frame += 1;
      if (frame % 8 === 0) {
        const saved = evCount > 0 ? Math.round((1 - callCount / evCount) * 100) : 0;
        report(
          on
            ? `${m.toUpperCase()} ${d}ms · ${evCount} EV → ${callCount} CALLS (${saved}% SAVED)`
            : `RAW · ${evCount} EV → ${callCount} CALLS${overload ? ' · OVERLOAD' : ''}`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      fireRef.current = () => {};
    };
  }, [resetSignal]);

  return (
    <div className="uinet-lab-panel" style={{ gap: 12, padding: '18px 22px' }}>
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: '#84CC16' }}>
            SCENE · DEBOUNCE &amp; THROTTLE
          </div>
          <h2 className="uinet-lab-title">EVENT STORM LAB</h2>
          <p className="uinet-lab-hint">
            Sweep the pad or mash Fire — compare the raw storm (OFF) against a guarded handler (ON)
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            style={labBtnAccent('#84CC16', enabled && mode === 'debounce')}
            onClick={(e) => {
              setMode('debounce');
              e.currentTarget.blur();
            }}
          >
            DEBOUNCE
          </button>
          <button
            style={labBtnAccent('#84CC16', enabled && mode === 'throttle')}
            onClick={(e) => {
              setMode('throttle');
              e.currentTarget.blur();
            }}
          >
            THROTTLE
          </button>
          <button
            style={{ ...LAB_BTN, background: '#f5b82e', color: '#050507', borderColor: '#050507' }}
            onPointerDown={(e) => {
              soundEngine.playStomp(true);
              fireRef.current();
              e.preventDefault();
            }}
            onKeyDown={(e) => {
              if (e.code === 'Enter') {
                soundEngine.playStomp(true);
                fireRef.current();
              }
            }}
          >
            FIRE ▸
          </button>
        </div>
      </div>
      <div style={LAB_STATS}>
        <span>
          GUARD: <strong style={WHITE}>{enabled ? mode.toUpperCase() : 'NONE (RAW)'}</strong>
        </span>
        <span>
          DELAY: <strong style={WHITE}>{delay}ms</strong>
        </span>
      </div>
      <div style={{ position: 'relative', flex: 1, minHeight: 320 }}>
        <canvas
          ref={canvasRef}
          className="stage-canvas"
          style={{ position: 'absolute', inset: 0, touchAction: 'none', cursor: 'crosshair' }}
        />
      </div>
    </div>
  );
};

/* ============================================================================
   LAB 7: PROGRESSIVE DISCLOSURE (Settings wall vs. 3 choices + Advanced drawer)
   ============================================================================ */
type SettingGroup = 'Graphics' | 'Audio' | 'Input' | 'Network';

interface SettingDef {
  id: string;
  label: string;
  group: SettingGroup;
  usage: number; // % of players who ever touch it (X-Ray heat)
  options?: string[]; // cycle control when present, slider otherwise
  init: number;
}

const OPT_TOGGLE = ['OFF', 'ON'];
const cyc = (
  label: string,
  group: SettingGroup,
  options: string[],
  usage: number,
  init = 0
): SettingDef => ({ id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'), label, group, usage, options, init });
const sld = (label: string, group: SettingGroup, usage: number, init = 50): SettingDef => ({
  id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  label,
  group,
  usage,
  init,
});

const PRIMARY_SETTINGS: SettingDef[] = [
  cyc('Difficulty', 'Graphics', ['EASY', 'NORMAL', 'HARD'], 92, 1),
  cyc('Graphics Preset', 'Graphics', ['LOW', 'MEDIUM', 'HIGH'], 81, 1),
  sld('Master Volume', 'Audio', 88, 70),
];
const SHADOW_SETTING = cyc('Shadow Quality', 'Graphics', ['HIGH', 'LOW'], 6, 0);

const DECOY_BY_GROUP: Record<SettingGroup, SettingDef[]> = {
  Graphics: [
    cyc('Shadow Cascade Count', 'Graphics', ['1', '2', '4'], 3, 1),
    cyc('Shadow Map Resolution', 'Graphics', ['512', '1024', '2048', '4096'], 4, 2),
    cyc('Contact Shadows', 'Graphics', OPT_TOGGLE, 3, 1),
    sld('SSAO Radius', 'Graphics', 2),
    cyc('Anisotropic Filtering', 'Graphics', ['2×', '4×', '8×', '16×'], 5, 2),
    sld('TAA Sharpness', 'Graphics', 2),
    sld('Bloom Threshold', 'Graphics', 4),
    cyc('Motion Blur Samples', 'Graphics', ['4', '8', '16'], 3, 1),
    cyc('Volumetric Fog Res', 'Graphics', ['LOW', 'MED', 'HIGH'], 2, 1),
    cyc('Chromatic Aberration', 'Graphics', OPT_TOGGLE, 7, 1),
    sld('Tessellation Factor', 'Graphics', 1),
    sld('LOD Bias', 'Graphics', 2),
  ],
  Audio: [
    sld('Reverb Wet Mix', 'Audio', 3),
    cyc('HRTF Profile', 'Audio', ['GENERIC', 'A', 'B', 'C'], 4),
    cyc('Dynamic Range Comp', 'Audio', OPT_TOGGLE, 5),
    sld('Voice Chat Gain', 'Audio', 9),
    cyc('Occlusion Filtering', 'Audio', OPT_TOGGLE, 2, 1),
    cyc('Output Sample Rate', 'Audio', ['44.1k', '48k', '96k'], 1, 1),
  ],
  Input: [
    cyc('Raw Mouse Input', 'Input', OPT_TOGGLE, 12, 1),
    sld('Deadzone Radius', 'Input', 8, 20),
    sld('Aim Smoothing', 'Input', 4, 10),
    sld('Gyro Sensitivity', 'Input', 2),
    cyc('Input Buffer Frames', 'Input', ['0', '2', '4', '6'], 2),
    cyc('Invert Y Axis', 'Input', OPT_TOGGLE, 14),
  ],
  Network: [
    sld('Interp Ratio', 'Network', 1),
    cyc('Netcode Tick Cap', 'Network', ['30', '60', '128'], 3, 1),
    cyc('Packet Redundancy', 'Network', OPT_TOGGLE, 1),
    cyc('Region Lock', 'Network', OPT_TOGGLE, 5),
    cyc('Rollback Frames', 'Network', ['2', '4', '6', '8'], 2, 1),
  ],
};

// Round-robin so any wall size contains every group
const DECOY_ORDER: SettingDef[] = (() => {
  const groups = Object.values(DECOY_BY_GROUP);
  const out: SettingDef[] = [];
  const longest = Math.max(...groups.map((g) => g.length));
  for (let i = 0; i < longest; i++) for (const g of groups) if (g[i]) out.push(g[i]);
  return out;
})();

const SETTING_GROUPS: SettingGroup[] = ['Graphics', 'Audio', 'Input', 'Network'];

const shuffled = <T,>(arr: T[]): T[] => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const SettingRow: React.FC<{
  def: SettingDef;
  value: number;
  onChange: (v: number) => void;
  onTouch: () => void;
  xray: boolean;
  big?: boolean;
  accent: string;
}> = ({ def, value, onChange, onTouch, xray, big, accent }) => {
  const heat = def.usage >= 50 ? accent : def.usage >= 10 ? '#f5b82e' : '#f45b7a';
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        padding: big ? '14px 16px' : '6px 9px',
        background: 'var(--surface-1)',
        border: `1.5px solid ${xray ? heat : 'var(--line-subtle)'}`,
        borderRadius: 0,
        minHeight: big ? 56 : 34,
      }}
    >
      <span
        style={{
          fontFamily: big ? 'var(--font-display)' : 'var(--font-mono)',
          fontSize: big ? 16 : 10.5,
          fontWeight: big ? 700 : 500,
          color: big ? '#fff' : 'var(--ink-muted)',
          lineHeight: 1.2,
        }}
      >
        {def.label}
        {xray && (
          <span style={{ marginLeft: 6, color: heat, fontSize: 9.5, fontWeight: 700 }}>
            USE {def.usage}%
          </span>
        )}
      </span>
      {def.options ? (
        <button
          style={{
            ...LAB_BTN,
            padding: big ? '8px 16px' : '4px 8px',
            fontSize: big ? 11 : 9,
            minWidth: big ? 96 : 54,
            background: value === 0 && def.options.length === 2 ? 'var(--surface-2)' : accent,
            color: value === 0 && def.options.length === 2 ? 'var(--ink-muted)' : '#050507',
            borderColor: '#050507',
          }}
          onClick={(e) => {
            onTouch();
            onChange((value + 1) % def.options!.length);
            e.currentTarget.blur();
          }}
        >
          {def.options[value]}
        </button>
      ) : (
        <input
          type="range"
          min={0}
          max={100}
          value={value}
          style={{ width: big ? 150 : 76, accentColor: accent }}
          onPointerDown={onTouch}
          onChange={(e) => onChange(Number(e.target.value))}
          onPointerUp={(e) => e.currentTarget.blur()}
        />
      )}
    </div>
  );
};

const ProgressiveDisclosureLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const ACCENT = '#14B8A6';
  const total = Math.max(8, Math.round(params.controls ?? 20));

  const defaultsFor = () => {
    const v: Record<string, number> = {};
    for (const d of [...PRIMARY_SETTINGS, SHADOW_SETTING, ...DECOY_ORDER]) v[d.id] = d.init;
    return v;
  };

  const [values, setValues] = useState<Record<string, number>>(defaultsFor);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [actions, setActions] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tab, setTab] = useState<SettingGroup>('Graphics');
  const [results, setResults] = useState<{ on: number | null; off: number | null }>({
    on: null,
    off: null,
  });
  const startRef = useRef(0);
  const prevResetRef = useRef(resetSignal);

  const decoys = DECOY_ORDER.slice(0, Math.max(0, total - 4));
  const advanced = [SHADOW_SETTING, ...decoys];
  const wall = React.useMemo(
    () => shuffled([...PRIMARY_SETTINGS, SHADOW_SETTING, ...decoys]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [total, round]
  );

  useEffect(() => {
    setValues(defaultsFor());
    setPhase('idle');
    setElapsed(0);
    setActions(0);
    setDrawerOpen(false);
    setTab('Graphics');
    if (prevResetRef.current !== resetSignal) {
      prevResetRef.current = resetSignal;
      setResults({ on: null, off: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal, enabled, total]);

  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => setElapsed(performance.now() - startRef.current), 100);
    return () => window.clearInterval(id);
  }, [phase]);

  const startChallenge = () => {
    soundEngine.playPresetSnap();
    setValues(defaultsFor());
    setRound((r) => r + 1);
    setDrawerOpen(false);
    setTab('Graphics');
    setActions(0);
    setElapsed(0);
    startRef.current = performance.now();
    setPhase('running');
  };

  const touch = () => {
    if (phase === 'running') setActions((a) => a + 1);
  };

  const setValue = (id: string, v: number) => {
    setValues((prev) => ({ ...prev, [id]: v }));
    if (phase === 'running' && id === SHADOW_SETTING.id && v === 1) {
      const ms = performance.now() - startRef.current;
      setElapsed(ms);
      setPhase('done');
      soundEngine.playJump(1.25, 1);
      setResults((r) => (enabled ? { ...r, on: ms } : { ...r, off: ms }));
    }
  };

  const bitsOff = Math.log2(total + 1);
  const bitsOn = Math.log2(PRIMARY_SETTINGS.length + 2);
  const fmt = (ms: number | null) => (ms === null ? '—' : `${(ms / 1000).toFixed(1)}s`);

  useEffect(() => {
    if (phase === 'running') {
      onReadout(`⏱ ${(elapsed / 1000).toFixed(1)}s · ${actions} ACTIONS`);
    } else if (phase === 'done') {
      onReadout(`DONE ${(elapsed / 1000).toFixed(1)}s · ${actions} ACTIONS · ${enabled ? 'ON' : 'OFF'}`);
    } else {
      onReadout(
        enabled
          ? `3 CHOICES + DRAWER · ${bitsOn.toFixed(1)} BITS`
          : `${total} CONTROLS · ${bitsOff.toFixed(1)} BITS`
      );
    }
  }, [phase, elapsed, actions, enabled, total, bitsOn, bitsOff, onReadout]);

  const tabItems = advanced.filter((d) => d.group === tab);

  return (
    <div className="uinet-lab-panel" style={{ gap: 14 }}>
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: ACCENT }}>
            SCENE · PROGRESSIVE DISCLOSURE
          </div>
          <h2 className="uinet-lab-title">LOADOUT &amp; SETTINGS</h2>
          <p className="uinet-lab-hint">
            Race the clock — compare a {total}-control wall (OFF) vs. 3 choices + Advanced drawer (ON)
          </p>
        </div>
        <div style={LAB_STATS}>
          <span>
            OFF: <strong style={WHITE}>{fmt(results.off)}</strong>
          </span>
          <span>
            ON: <strong style={WHITE}>{fmt(results.on)}</strong>
          </span>
        </div>
      </div>

      {/* Challenge bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          flexWrap: 'wrap',
          padding: '10px 14px',
          background: 'var(--surface-1)',
          border: `1.5px solid ${phase === 'running' ? ACCENT : 'var(--line-strong)'}`,
          borderRadius: 0,
        }}
      >
        <button style={labBtnAccent(ACCENT)} onClick={startChallenge}>
          {phase === 'idle' ? 'START CHALLENGE' : 'RESTART'}
        </button>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, color: 'var(--ink-muted)' }}>
          TARGET: set <strong style={{ color: '#fff' }}>Shadow Quality</strong> to{' '}
          <strong style={{ color: ACCENT }}>LOW</strong>
        </span>
        <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-mono)', fontSize: 15, color: '#fff' }}>
          {phase === 'idle' ? 'READY' : `${(elapsed / 1000).toFixed(1)}s`}
          <span style={{ color: 'var(--ink-muted)', fontSize: 11, marginLeft: 10 }}>
            {actions} ACTIONS
          </span>
        </span>
      </div>
      {phase === 'done' && (
        <div
          style={{
            padding: '8px 12px',
            border: `1.5px solid ${ACCENT}`,
            background: 'rgba(20,184,166,0.1)',
            fontFamily: 'var(--font-mono)',
            fontSize: 12,
            color: ACCENT,
            borderRadius: 0,
          }}
        >
          ✓ Shadow Quality → LOW in {(elapsed / 1000).toFixed(1)}s with {actions} actions (
          {enabled ? 'progressive disclosure ON' : `${total}-control wall`}). Flip the toggle and
          race again!
        </div>
      )}

      {enabled ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 560 }}>
          {PRIMARY_SETTINGS.map((d) => (
            <SettingRow
              key={d.id}
              def={d}
              big
              accent={ACCENT}
              xray={xray}
              value={values[d.id]}
              onTouch={touch}
              onChange={(v) => setValue(d.id, v)}
            />
          ))}
          <button
            style={{
              ...LAB_BTN,
              textAlign: 'left',
              padding: '12px 16px',
              borderColor: drawerOpen ? ACCENT : 'var(--line-strong)',
              color: drawerOpen ? ACCENT : 'var(--ink)',
            }}
            onClick={(e) => {
              touch();
              setDrawerOpen((o) => !o);
              e.currentTarget.blur();
            }}
          >
            {drawerOpen ? '▾' : '▸'} ADVANCED · {advanced.length} MORE SETTINGS
          </button>
          {drawerOpen && (
            <div
              style={{
                border: `1.5px dashed ${ACCENT}`,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                borderRadius: 0,
              }}
            >
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {SETTING_GROUPS.map((g) => (
                  <button
                    key={g}
                    style={labBtnAccent(ACCENT, tab === g)}
                    onClick={(e) => {
                      touch();
                      setTab(g);
                      e.currentTarget.blur();
                    }}
                  >
                    {g.toUpperCase()} ({advanced.filter((d) => d.group === g).length})
                  </button>
                ))}
              </div>
              {tabItems.map((d) => (
                <SettingRow
                  key={d.id}
                  def={d}
                  accent={ACCENT}
                  xray={xray}
                  value={values[d.id]}
                  onTouch={touch}
                  onChange={(v) => setValue(d.id, v)}
                />
              ))}
            </div>
          )}
          {xray && !drawerOpen && (
            <div style={{ ...LAB_STATS, color: '#f5b82e', borderColor: '#f5b82e' }}>
              HIDDEN: {advanced.length} controls · avg usage{' '}
              {Math.round(advanced.reduce((s, d) => s + d.usage, 0) / advanced.length)}% · scan cost{' '}
              {bitsOff.toFixed(1)}b → {bitsOn.toFixed(1)}b
            </div>
          )}
        </div>
      ) : (
        <>
          {xray && (
            <div style={{ ...LAB_STATS, color: '#f5b82e', borderColor: '#f5b82e' }}>
              ALL {total} CONTROLS VISIBLE · scan cost log₂(N+1) = {bitsOff.toFixed(2)} bits · avg usage{' '}
              {Math.round(wall.reduce((s, d) => s + d.usage, 0) / wall.length)}%
            </div>
          )}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))',
              gap: 6,
            }}
          >
            {wall.map((d) => (
              <SettingRow
                key={d.id}
                def={d}
                accent={ACCENT}
                xray={xray}
                value={values[d.id]}
                onTouch={touch}
                onChange={(v) => setValue(d.id, v)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

/* ============================================================================
   LAB 8: SKELETON SCREENS (Blank pop-in vs. matched-layout shimmer, real CLS)
   ============================================================================ */
interface LobbyPlayer {
  name: string;
  cls: string;
  level: number;
  atk: number;
  def: number;
  spd: number;
  ping: number;
  bio: string;
  color: string;
}

const LOBBY_PLAYERS: LobbyPlayer[] = [
  { name: 'NovaKnight', cls: 'PALADIN', level: 47, atk: 72, def: 91, spd: 38, ping: 24, bio: 'Frontline anchor. Never skips leg day or the ready check.', color: '#f5b82e' },
  { name: 'EmberWitch', cls: 'PYROMANCER', level: 52, atk: 96, def: 34, spd: 61, ping: 41, bio: 'Glass cannon with a flair for dramatic fireballs and bad aggro.', color: '#f45b7a' },
  { name: 'QuietFang', cls: 'ROGUE', level: 39, atk: 81, def: 45, spd: 94, ping: 18, bio: 'Speedrun enthusiast. Currently somewhere behind you, probably.', color: '#14B8A6' },
  { name: 'MossHealer', cls: 'DRUID', level: 44, atk: 40, def: 66, spd: 57, ping: 63, bio: 'Keeps the squad alive and the lobby chat surprisingly wholesome.', color: '#84CC16' },
];

const SKELETON_CSS = `
.sk-bone{background:linear-gradient(90deg,#1c1c24 0%,#2e2e3c 50%,#1c1c24 100%);background-size:200% 100%;animation:sk-shimmer 1.3s linear infinite;border-radius:0;flex-shrink:0}
@keyframes sk-shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
@keyframes sk-fade{from{opacity:0}to{opacity:1}}
.sk-fade{animation:sk-fade .3s ease-out}
.sk-xray .sk-slot{outline:1px dashed #84CC16;outline-offset:-1px}
@media (prefers-reduced-motion: reduce){.sk-bone{animation:none}.sk-fade{animation:none}}
`;

// Fixed slot heights so skeleton and loaded card are pixel-identical
const SLOT = { avatar: 56, name: 18, cls: 14, level: 12, bars: 40, bio: 30 };

const PlayerCard: React.FC<{
  p: LobbyPlayer;
  skeleton: boolean;
  showText: boolean;
  showAvatar: boolean;
  showBars: boolean;
  fadeIn: boolean;
  xray: boolean;
}> = ({ p, skeleton, showText, showAvatar, showBars, fadeIn, xray }) => {
  const fade = fadeIn ? 'sk-fade' : '';
  const tag = (label: string) =>
    xray ? (
      <span
        style={{
          position: 'absolute',
          right: 2,
          top: 1,
          fontFamily: 'var(--font-mono)',
          fontSize: 8.5,
          color: '#84CC16',
          pointerEvents: 'none',
        }}
      >
        {label}
      </span>
    ) : null;
  const bone = (w: number | string, h: number, label: string) => (
    <div className="sk-bone sk-slot" style={{ width: w, height: h, position: 'relative' }}>
      {tag(label)}
    </div>
  );

  const bars: [string, number][] = [
    ['ATK', p.atk],
    ['DEF', p.def],
    ['SPD', p.spd],
  ];

  return (
    <div
      style={{
        background: 'var(--surface-1)',
        border: '1.5px solid var(--line-strong)',
        borderRadius: 0,
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        alignSelf: 'start',
      }}
    >
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        {skeleton ? (
          bone(SLOT.avatar, SLOT.avatar, `${SLOT.avatar}×${SLOT.avatar}`)
        ) : showAvatar ? (
          <div
            className={`sk-slot ${fade}`}
            style={{
              width: SLOT.avatar,
              height: SLOT.avatar,
              flexShrink: 0,
              background: p.color,
              border: '2px solid #050507',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: 26,
              color: '#050507',
              boxSizing: 'border-box',
              position: 'relative',
            }}
          >
            {p.name[0]}
            {tag(`${SLOT.avatar}×${SLOT.avatar}`)}
          </div>
        ) : null}
        {(skeleton || showText) && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
            {skeleton ? (
              <>
                {bone('70%', SLOT.name, 'name')}
                {bone('45%', SLOT.cls, 'class')}
                {bone('30%', SLOT.level, 'lvl')}
              </>
            ) : (
              <>
                <div
                  className={`sk-slot ${fade}`}
                  style={{
                    height: SLOT.name,
                    lineHeight: `${SLOT.name}px`,
                    fontFamily: 'var(--font-display)',
                    fontWeight: 700,
                    fontSize: 16,
                    color: '#fff',
                    overflow: 'hidden',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {p.name}
                </div>
                <div
                  className={`sk-slot ${fade}`}
                  style={{
                    height: SLOT.cls,
                    lineHeight: `${SLOT.cls}px`,
                    fontFamily: 'var(--font-pixel)',
                    fontSize: 9,
                    color: p.color,
                  }}
                >
                  {p.cls}
                </div>
                <div
                  className={`sk-slot ${fade}`}
                  style={{
                    height: SLOT.level,
                    lineHeight: `${SLOT.level}px`,
                    fontFamily: 'var(--font-mono)',
                    fontSize: 10.5,
                    color: 'var(--ink-muted)',
                  }}
                >
                  LV {p.level} · {p.ping}ms
                </div>
              </>
            )}
          </div>
        )}
      </div>
      {(skeleton || showBars) && (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, height: SLOT.bars }}>
            {skeleton
              ? bars.map(([k]) => <React.Fragment key={k}>{bone('100%', 8, k)}</React.Fragment>)
              : bars.map(([k, v]) => (
                  <div
                    key={k}
                    className={`sk-slot ${fade}`}
                    style={{
                      height: 8,
                      background: 'var(--surface-3)',
                      position: 'relative',
                    }}
                  >
                    <div style={{ width: `${v}%`, height: '100%', background: p.color }} />
                    {tag(k)}
                  </div>
                ))}
          </div>
          {skeleton ? (
            bone('100%', SLOT.bio, 'bio ×2')
          ) : (
            <div
              className={`sk-slot ${fade}`}
              style={{
                height: SLOT.bio,
                fontSize: 11.5,
                lineHeight: '15px',
                color: 'var(--ink-muted)',
                overflow: 'hidden',
              }}
            >
              {p.bio}
            </div>
          )}
        </>
      )}
    </div>
  );
};

const SkeletonScreensLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const ACCENT = '#84CC16';
  const delay = params.latency ?? 1200;
  const panelRef = useRef<HTMLDivElement | null>(null);
  const footerRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({ enabled, delay, onReadout });
  propsRef.current = { enabled, delay, onReadout };

  const [load, setLoad] = useState<{ start: number; delay: number; skeleton: boolean } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [stats, setStats] = useState({ cls: 0, shifts: 0, px: 0 });
  const [ghosts, setGhosts] = useState<{ y: number; dy: number }[]>([]);
  const [loadCount, setLoadCount] = useState(0);

  const startLoad = () => {
    soundEngine.playPresetSnap();
    setStats({ cls: 0, shifts: 0, px: 0 });
    setGhosts([]);
    setElapsed(0);
    setLoadCount((c) => c + 1);
    setLoad({
      start: performance.now(),
      delay: propsRef.current.delay,
      skeleton: propsRef.current.enabled,
    });
  };

  // Auto-reload on mount, Reset, and ON/OFF flip so the contrast is immediate
  useEffect(() => {
    startLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal, enabled]);

  // Frame loop: advance the fake network clock + measure REAL layout shift of the footer
  useEffect(() => {
    if (!load) return;
    let raf = 0;
    let prevTop: number | null = null;
    let cls = 0;
    let shifts = 0;
    let px = 0;
    const found: { y: number; dy: number }[] = [];

    const tick = () => {
      const e = performance.now() - load.start;
      const footer = footerRef.current;
      const panel = panelRef.current;
      if (footer && panel) {
        const fr = footer.getBoundingClientRect();
        const pr = panel.getBoundingClientRect();
        if (prevTop !== null && Math.abs(fr.top - prevTop) > 0.5) {
          const dy = Math.abs(fr.top - prevTop);
          // Layout Instability: impact fraction × distance fraction
          const impact = (fr.width * (fr.height + dy)) / Math.max(1, pr.width * pr.height);
          const dist = dy / Math.max(1, pr.height);
          cls += Math.min(1, impact) * dist;
          shifts += 1;
          px += dy;
          found.push({ y: prevTop - pr.top + panel.scrollTop, dy: fr.top - prevTop });
          setStats({ cls, shifts, px });
          setGhosts(found.slice(-6));
        }
        prevTop = fr.top;
      }
      setElapsed(e);
      if (e < load.delay + 250) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [load]);

  const d = load?.delay ?? delay;
  const skeletonMode = load?.skeleton ?? enabled;
  const loading = load !== null && elapsed < d;
  const pct = Math.min(100, Math.round((elapsed / Math.max(1, d)) * 100));

  // OFF-mode pop-in schedule: blank flash → text → avatar → bars/bio
  const flash = !skeletonMode && load !== null && elapsed < 160;
  const showText = skeletonMode ? elapsed >= d : elapsed >= d * 0.55;
  const showAvatar = skeletonMode ? elapsed >= d : elapsed >= d * 0.8;
  const showBars = elapsed >= d;
  const showSkeleton = skeletonMode && elapsed < d;

  useEffect(() => {
    propsRef.current.onReadout(
      loading
        ? `LOADING ${pct}% · ${skeletonMode ? 'SKELETON' : 'BLANK'}`
        : `CLS ${stats.cls.toFixed(3)} · ${stats.shifts} SHIFTS · ${Math.round(stats.px)}px`
    );
  }, [loading, pct, skeletonMode, stats]);

  const firstContentMs = skeletonMode ? 0 : Math.round(d * 0.55);

  return (
    <div
      ref={panelRef}
      className={`uinet-lab-panel ${xray ? 'sk-xray' : ''}`}
      style={{ gap: 14 }}
    >
      <style>{SKELETON_CSS}</style>
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: ACCENT }}>
            SCENE · SKELETON SCREENS
          </div>
          <h2 className="uinet-lab-title">SQUAD LOBBY LOADER</h2>
          <p className="uinet-lab-hint">
            Hit Reload — watch the Ready button: blank pop-in (OFF) shoves it around, skeletons (ON)
            hold it still
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button style={labBtnAccent(ACCENT)} onClick={startLoad}>
            ↻ RELOAD DATA
          </button>
        </div>
      </div>

      <div style={LAB_STATS}>
        <span>
          FIRST CONTENT: <strong style={WHITE}>{firstContentMs}ms</strong>
        </span>
        <span>
          SERVER: <strong style={WHITE}>{d}ms</strong>
        </span>
        <span>
          CLS:{' '}
          <strong style={{ color: stats.cls > 0.1 ? '#f45b7a' : stats.cls > 0 ? '#f5b82e' : ACCENT }}>
            {stats.cls.toFixed(3)}
          </strong>
        </span>
        <span>
          SHIFTS: <strong style={WHITE}>{stats.shifts}</strong> ({Math.round(stats.px)}px)
        </span>
        <span>
          LOADS: <strong style={WHITE}>{loadCount}</strong>
        </span>
      </div>

      <div style={{ position: 'relative' }}>
        {flash ? (
          <div
            style={{
              height: 72,
              background: '#f2f2f5',
              borderRadius: 0,
            }}
          />
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
              gap: 10,
              alignItems: 'start',
            }}
          >
            {(skeletonMode || showText) &&
              LOBBY_PLAYERS.map((p) => (
                <PlayerCard
                  key={p.name}
                  p={p}
                  skeleton={showSkeleton}
                  showText={showText}
                  showAvatar={showAvatar}
                  showBars={showBars}
                  fadeIn={skeletonMode && !showSkeleton}
                  xray={xray}
                />
              ))}
          </div>
        )}
        {xray && !skeletonMode && load !== null && (
          <div style={{ ...LAB_STATS, marginTop: 8, color: '#f5b82e', borderColor: '#f5b82e' }}>
            OFF TIMELINE · 0–160ms white flash · {Math.round(d * 0.55)}ms text pops in ·{' '}
            {Math.round(d * 0.8)}ms avatars push content · {d}ms bars + bio land
          </div>
        )}
      </div>

      <div
        ref={footerRef}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '12px 14px',
          background: 'var(--surface-1)',
          border: `1.5px solid ${xray ? '#f5b82e' : 'var(--line-strong)'}`,
          borderRadius: 0,
        }}
      >
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-muted)' }}>
          QUEUE 4/4 · EU-WEST
        </span>
        <button
          style={labBtnAccent(ACCENT)}
          onClick={(e) => {
            soundEngine.playJump(1.2, 0.9);
            e.currentTarget.blur();
          }}
        >
          READY CHECK
        </button>
      </div>

      {xray &&
        ghosts.map((g, i) => (
          <div
            key={`${i}-${g.y}`}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: g.y,
              height: 0,
              borderTop: '1.5px dashed #f45b7a',
              pointerEvents: 'none',
            }}
          >
            <span
              style={{
                position: 'absolute',
                right: 8,
                top: -14,
                fontFamily: 'var(--font-mono)',
                fontSize: 10,
                color: '#f45b7a',
                background: '#09090c',
                padding: '0 4px',
              }}
            >
              READY WAS HERE · {g.dy > 0 ? '↓' : '↑'}
              {Math.round(Math.abs(g.dy))}px
            </span>
          </div>
        ))}
    </div>
  );
};

/* ============================================================================
   SHARED NETCODE CANVAS HELPERS (used by the three canvas netcode labs below)
   ============================================================================ */
const netPrep = (canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) => {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
};

const netBackdrop = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  code: string,
  title: string,
  hint: string
) => {
  ctx.fillStyle = '#09090c';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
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
  ctx.textAlign = 'left';
  ctx.fillStyle = '#06B6D4';
  ctx.font = '700 10px "Silkscreen", monospace';
  ctx.fillText(code, 18, 26);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px "Chakra Petch", sans-serif';
  ctx.fillText(title, 18, 52);
  ctx.fillStyle = 'rgba(220,218,226,0.78)';
  ctx.font = '500 13px "Space Grotesk", sans-serif';
  ctx.fillText(hint, 18, 72);
};

/** Deterministic hash → [0, 1). */
const netHash01 = (n: number): number => {
  let x = Math.imul(n ^ 0x9e3779b9, 2654435761) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 0x85ebca6b) >>> 0;
  x ^= x >>> 16;
  return (x >>> 8) / 16777216;
};

/** WASD / arrow key tracker that also remembers when the player last touched the keyboard. */
const attachNetKeys = () => {
  const keys = new Set<string>();
  const state = { lastActivity: -Infinity };
  const onKeyDown = (e: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    state.lastActivity = performance.now();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
    state.lastActivity = performance.now();
  };
  const onBlur = () => keys.clear();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  const axis = () => ({
    dx:
      (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
      (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
    dy:
      (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) -
      (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0),
  });
  const detach = () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
  };
  return { axis, state, detach };
};

/* ============================================================================
   LAB 9: LAG COMPENSATION / REWIND (Hitscan range with a real server history buffer)
   ============================================================================ */
const LagCompensationLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, rtt: params.ping ?? 200, xray, onReadout });
  propsRef.current = { enabled, rtt: params.ping ?? 200, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const HALF = 24; // target hitbox half-extent (px)
    type Sample = { t: number; x: number; y: number };
    const history: Sample[] = []; // the server's per-frame target hitbox history
    interface Shot {
      fireT: number;
      arriveT: number;
      resolveT: number;
      x: number;
      y: number;
      aimed: boolean; // crosshair was on the target as the shooter SAW it
      lc: boolean;
      rtt: number;
      stage: 0 | 1 | 2; // 0 in flight, 1 server tested (verdict in flight back), 2 resolved
      testX: number;
      testY: number;
      hit: boolean;
    }
    let shots: Shot[] = [];
    const clicks: { x: number; y: number }[] = [];
    const stats = { fired: 0, aimed: 0, aimedHits: 0, robbed: 0, phantom: 0, hits: 0 };
    let lastRewind = 0;
    let lastRtt = 0;

    canvas.style.cursor = 'crosshair';
    canvas.style.touchAction = 'none';
    const onPointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      clicks.push({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    };
    canvas.addEventListener('pointerdown', onPointerDown);

    const lookup = (t: number): { x: number; y: number } => {
      const n = history.length;
      if (n === 0) return { x: 0, y: 0 };
      if (t <= history[0].t) return history[0];
      if (t >= history[n - 1].t) return history[n - 1];
      for (let i = n - 1; i > 0; i--) {
        const a = history[i - 1];
        const b = history[i];
        if (t >= a.t) {
          const k = (t - a.t) / Math.max(1e-6, b.t - a.t);
          return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
        }
      }
      return history[0];
    };

    // Unpredictable-ish strafing: two summed sines (peak ≈ 480 px/s)
    const truePos = (sec: number, w: number, h: number) => {
      const amp = Math.min(w * 0.38, 300);
      return {
        x: w / 2 + amp * (0.7 * Math.sin(1.1 * sec) + 0.3 * Math.sin(2.7 * sec + 1)),
        y: h / 2 + 34 + 22 * Math.sin(1.7 * sec),
      };
    };

    const start = performance.now();
    let rafId = 0;
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: lcOn, rtt, xray: xOn, onReadout: report } = propsRef.current;
      const half = rtt / 2;
      const { w, h } = netPrep(canvas, ctx);
      const sec = (now - start) / 1000;

      const tp = truePos(sec, w, h);
      history.push({ t: now, x: tp.x, y: tp.y });
      while (history.length > 2 && history[0].t < now - 4000) history.shift();

      // What the shooter SEES: the world as last received, i.e. RTT/2 old.
      const view = lookup(now - half);

      // Fire queued clicks
      while (clicks.length) {
        const c = clicks.shift()!;
        const aimed = Math.abs(c.x - view.x) <= HALF && Math.abs(c.y - view.y) <= HALF;
        shots.push({
          fireT: now,
          arriveT: now + half,
          resolveT: now + rtt,
          x: c.x,
          y: c.y,
          aimed,
          lc: lcOn,
          rtt,
          stage: 0,
          testX: 0,
          testY: 0,
          hit: false,
        });
        stats.fired += 1;
        if (aimed) stats.aimed += 1;
        soundEngine.playHit(0.5, 0.5, false);
      }

      // Server side: when the shot packet ARRIVES, test it against the hitbox history
      for (const s of shots) {
        if (s.stage === 0 && now >= s.arriveT) {
          const testT = s.lc ? s.arriveT - s.rtt : s.arriveT; // rewind to what the shooter saw
          const p = lookup(testT);
          s.testX = p.x;
          s.testY = p.y;
          s.hit = Math.abs(s.x - p.x) <= HALF && Math.abs(s.y - p.y) <= HALF;
          s.stage = 1;
          lastRewind = s.lc ? s.rtt : 0;
          lastRtt = s.rtt;
        }
        if (s.stage === 1 && now >= s.resolveT) {
          s.stage = 2;
          if (s.hit) {
            stats.hits += 1;
            if (s.aimed) stats.aimedHits += 1;
            else stats.phantom += 1;
            soundEngine.playJump(1.25, 0.8);
          } else if (s.aimed) {
            stats.robbed += 1;
          }
        }
      }
      shots = shots.filter((s) => now - s.resolveT < 1700);

      // ---------------------------------------------------------------- render
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · LAG COMPENSATION',
        'HITSCAN SHOOTING RANGE',
        'Click the drone exactly where you SEE it — the server decides if the shot lands'
      );

      // Range floor
      const floorY = h / 2 + 34 + 70;
      ctx.strokeStyle = 'rgba(255,255,255,0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      ctx.lineTo(w, floorY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.font = '500 9px "JetBrains Mono", monospace';
      for (let gx = 40; gx < w; gx += 80) ctx.fillText('|', gx, floorY + 12);

      // Mode badge
      const accent = lcOn ? '#06B6D4' : '#f45b7a';
      ctx.fillStyle = accent;
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillText(
        lcOn
          ? `LAG COMP ON · SERVER REWINDS ${Math.round(rtt)}ms`
          : 'LAG COMP OFF · SERVER TESTS TARGET "NOW"',
        18,
        100
      );

      // X-Ray: server-now hitbox + the history window the rewind reaches into
      if (xOn) {
        const winStart = now - rtt;
        ctx.strokeStyle = 'rgba(245,184,46,0.4)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        let began = false;
        for (const s of history) {
          if (s.t < winStart) continue;
          if (!began) {
            ctx.moveTo(s.x, s.y);
            began = true;
          } else ctx.lineTo(s.x, s.y);
        }
        ctx.stroke();

        const rewound = lookup(winStart);
        // server-now hitbox
        ctx.strokeStyle = '#f5b82e';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(tp.x - HALF, tp.y - HALF, HALF * 2, HALF * 2);
        ctx.setLineDash([]);
        ctx.fillStyle = '#f5b82e';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText('SERVER NOW', tp.x - 32, tp.y - HALF - 8);
        // gap arrow
        const gap = Math.round(Math.hypot(tp.x - view.x, tp.y - view.y));
        ctx.strokeStyle = 'rgba(245,184,46,0.7)';
        ctx.beginPath();
        ctx.moveTo(view.x, view.y + HALF + 12);
        ctx.lineTo(tp.x, tp.y + HALF + 12);
        ctx.stroke();
        ctx.fillText(`GAP ${gap}px`, (view.x + tp.x) / 2 - 24, Math.max(view.y, tp.y) + HALF + 26);
        // rewind target marker
        if (lcOn) {
          ctx.strokeStyle = '#06B6D4';
          ctx.setLineDash([3, 3]);
          ctx.strokeRect(rewound.x - HALF, rewound.y - HALF, HALF * 2, HALF * 2);
          ctx.setLineDash([]);
          ctx.fillStyle = '#06B6D4';
          ctx.fillText(`REWIND −${Math.round(rtt)}ms`, rewound.x - 36, rewound.y + HALF + 38);
        }
      }

      // The target as the shooter sees it
      ctx.fillStyle = lcOn ? '#06B6D4' : '#9896a0';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.fillRect(view.x - HALF, view.y - HALF, HALF * 2, HALF * 2);
      ctx.strokeRect(view.x - HALF, view.y - HALF, HALF * 2, HALF * 2);
      ctx.fillStyle = '#09090c';
      ctx.fillRect(view.x - 14, view.y - 5, 28, 10);
      ctx.fillStyle = '#f45b7a';
      ctx.fillRect(view.x - 4, view.y - 3, 8, 6);

      // Shots
      for (const s of shots) {
        const age = now - s.fireT;
        // tracer
        if (age < 140) {
          ctx.strokeStyle = `rgba(255,255,255,${1 - age / 140})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(w / 2, h);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }
        // pending marker (client has no verdict yet)
        if (s.stage < 2) {
          ctx.strokeStyle = 'rgba(255,255,255,0.8)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(s.x - 7, s.y);
          ctx.lineTo(s.x + 7, s.y);
          ctx.moveTo(s.x, s.y - 7);
          ctx.lineTo(s.x, s.y + 7);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.font = '500 9px "JetBrains Mono", monospace';
          ctx.fillText('…server', s.x + 10, s.y - 8);
        }
        // X-Ray: where the server actually tested this shot
        if (xOn && s.stage >= 1) {
          const col = s.lc ? '#06B6D4' : '#f45b7a';
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(s.testX - HALF, s.testY - HALF, HALF * 2, HALF * 2);
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.testX, s.testY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = col;
          ctx.font = '600 9.5px "JetBrains Mono", monospace';
          ctx.fillText(
            s.lc ? `HITBOX @ −${Math.round(s.rtt)}ms` : 'HITBOX @ ARRIVAL',
            s.testX - 36,
            s.testY + HALF + 14
          );
        }
        // verdict
        if (s.stage === 2) {
          const vAge = now - s.resolveT;
          const a = Math.max(0, 1 - vAge / 1500);
          if (s.hit) {
            const grow = Math.min(1, vAge / 220);
            ctx.strokeStyle = `rgba(52,211,153,${a})`;
            ctx.lineWidth = 3;
            const r = 8 + grow * 22;
            ctx.strokeRect(s.x - r, s.y - r, r * 2, r * 2);
            ctx.fillStyle = `rgba(52,211,153,${a})`;
            ctx.font = '700 15px "Chakra Petch", sans-serif';
            ctx.fillText('HIT', s.x + 14, s.y - 14 - vAge * 0.012);
          } else {
            ctx.strokeStyle = `rgba(244,91,122,${a})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(s.x - 9, s.y - 9);
            ctx.lineTo(s.x + 9, s.y + 9);
            ctx.moveTo(s.x + 9, s.y - 9);
            ctx.lineTo(s.x - 9, s.y + 9);
            ctx.stroke();
            ctx.fillStyle = `rgba(244,91,122,${a})`;
            ctx.font = '700 15px "Chakra Petch", sans-serif';
            ctx.fillText(s.aimed ? 'SERVER SAYS MISS!' : 'MISS', s.x + 14, s.y - 14 - vAge * 0.012);
            if (s.aimed) {
              ctx.font = '500 11px "Space Grotesk", sans-serif';
              ctx.fillText('…but you were dead on target', s.x + 14, s.y + 2 - vAge * 0.012);
            }
          }
        }
      }

      // Stats strip
      ctx.font = '600 12px "JetBrains Mono", monospace';
      const aimedPct = stats.aimed > 0 ? Math.round((stats.aimedHits / stats.aimed) * 100) : 100;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(
        `RTT ${Math.round(rtt)}ms   FIRED ${stats.fired}   ON-TARGET ${stats.aimed}   HITS ${stats.hits}`,
        18,
        h - 16
      );
      ctx.fillStyle = stats.robbed > 0 ? '#f45b7a' : '#34d399';
      ctx.fillText(
        `ROBBED ${stats.robbed}   FAIR-SHOT RATE ${aimedPct}%`,
        Math.min(w - 240, 18 + 420),
        h - 16
      );

      frame += 1;
      if (frame % 6 === 0) {
        if (stats.fired === 0) {
          report(`CLICK TO SHOOT · RTT ${Math.round(rtt)}ms`);
        } else {
          const mode = lcOn ? `REWIND −${Math.round(lastRewind || rtt)}ms` : `GAP ${Math.round((lastRtt || rtt))}ms`;
          report(`${mode} · FAIR ${stats.aimedHits}/${stats.aimed} · ROBBED ${stats.robbed}`);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 10: ROLLBACK NETCODE (Deterministic 60Hz sim: lockstep delay vs predict + rollback)
   ============================================================================ */
const RollbackNetcodeLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    enabled,
    ping: params.ping ?? 140,
    delay: params.inputDelay ?? 0,
    xray,
    onReadout,
  });
  propsRef.current = {
    enabled,
    ping: params.ping ?? 140,
    delay: params.inputDelay ?? 0,
    xray,
    onReadout,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const nk = attachNetKeys();

    const DT = 1 / 60;
    const TICK_MS = 1000 / 60;
    const SHIP_R = 16;
    const SPEED = 300;
    const ACCEL = 1 - Math.exp(-12 * DT);
    const MAX_PRED = 12; // ggpo-style prediction window (frames)
    const bounds = { x0: 30, y0: 112, x1: 800, y1: 440 };

    interface Ship {
      x: number;
      y: number;
      vx: number;
      vy: number;
    }
    interface Sim {
      a: Ship; // you
      b: Ship; // remote peer
    }

    // Packed input: dx+1 + 3*(dy+1), 4 = neutral
    const decode = (c: number) => ({ dx: (c % 3) - 1, dy: Math.floor(c / 3) - 1 });
    const scripted = (f: number, salt: number): number => {
      const block = Math.floor(f / 22);
      let x = Math.imul(block + salt, 2654435761) >>> 0;
      x ^= x >>> 15;
      x = Math.imul(x, 2246822519) >>> 0;
      x ^= x >>> 13;
      return (x >>> 11) % 9;
    };
    const botInput = (f: number) => scripted(f, 7);

    const adv = (s: Ship, code: number): Ship => {
      const { dx, dy } = decode(code);
      const len = Math.hypot(dx, dy) || 1;
      const vx = s.vx + ((dx / len) * SPEED - s.vx) * ACCEL;
      const vy = s.vy + ((dy / len) * SPEED - s.vy) * ACCEL;
      return {
        x: Math.max(bounds.x0, Math.min(bounds.x1, s.x + vx * DT)),
        y: Math.max(bounds.y0, Math.min(bounds.y1, s.y + vy * DT)),
        vx,
        vy,
      };
    };
    const stepSim = (s: Sim, ia: number, ib: number): Sim => {
      const a = adv(s.a, ia);
      const b = adv(s.b, ib);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < SHIP_R * 2 && d > 0.001) {
        const nx = dx / d;
        const ny = dy / d;
        const push = (SHIP_R * 2 - d) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv < 0) {
          const j = -rv * 0.9;
          a.vx -= j * nx;
          a.vy -= j * ny;
          b.vx += j * nx;
          b.vy += j * ny;
        }
      }
      return { a, b };
    };

    // ---- match state (restarts on any parameter change) -------------------------------------
    let matchKey = '';
    let tickAcc = 0;
    let w = 0; // wall tick
    let cur = 0; // next sim frame to simulate
    let state: Sim = { a: { x: 0, y: 0, vx: 0, vy: 0 }, b: { x: 0, y: 0, vx: 0, vy: 0 } };
    let truth: Sim = state;
    let snaps = new Map<number, Sim>();
    let localIn = new Map<number, number>();
    let remoteConf = new Map<number, number>();
    let used2 = new Map<number, number>();
    let lastConfirmed = -1;
    let queue: { frame: number; input: number; deliverAt: number }[] = [];
    let lastDeliver = 0;
    let prevLi = 4;
    let pressQ: { frame: number; tick: number }[] = [];
    let strip: ('sim' | 'stall' | 'conf' | 'pred' | 'rb')[] = [];
    const st = { rollbacks: 0, resim: 0, maxDepth: 0, stalls: 0, lagMs: 0, lagSamples: 0 };
    let flashes: { t: number; depth: number; ox: number; oy: number; nx: number; ny: number }[] = [];
    let curLocalCode = 4;
    let auto = true;
    let angA = 0;
    let angB = Math.PI;
    let started = false;

    const startMatch = (cw: number, ch: number, key: string) => {
      matchKey = key;
      bounds.x0 = 30;
      bounds.x1 = Math.max(200, cw - 30);
      bounds.y0 = 112;
      bounds.y1 = Math.max(220, ch - 78);
      const cy = (bounds.y0 + bounds.y1) / 2;
      state = {
        a: { x: bounds.x0 + (bounds.x1 - bounds.x0) * 0.28, y: cy, vx: 0, vy: 0 },
        b: { x: bounds.x0 + (bounds.x1 - bounds.x0) * 0.72, y: cy, vx: 0, vy: 0 },
      };
      truth = state;
      snaps = new Map();
      localIn = new Map();
      remoteConf = new Map();
      used2 = new Map();
      queue = [];
      lastDeliver = 0;
      prevLi = 4;
      pressQ = [];
      strip = [];
      flashes = [];
      w = 0;
      cur = 0;
      tickAcc = 0;
      st.rollbacks = 0;
      st.resim = 0;
      st.maxDepth = 0;
      st.stalls = 0;
      st.lagMs = 0;
      st.lagSamples = 0;
      const D = Math.max(0, Math.round(propsRef.current.delay));
      for (let f = 0; f < D; f++) {
        localIn.set(f, 4);
        remoteConf.set(f, 4);
      }
      lastConfirmed = D - 1;
      started = true;
    };

    const remoteAt = (f: number): number => {
      if (f <= lastConfirmed) return remoteConf.get(f) ?? 4;
      return lastConfirmed >= 0 ? (remoteConf.get(lastConfirmed) ?? 4) : 4;
    };
    const localAt = (f: number): number => localIn.get(f) ?? 4;

    const tick = () => {
      const { enabled: rbOn, ping, delay } = propsRef.current;
      const D = Math.max(0, Math.round(delay));
      const oneWay = ping / 2;
      const tMs = w * TICK_MS;

      // 1) sample local input (tagged for frame w + D)
      const ax = nk.axis();
      auto = performance.now() - nk.state.lastActivity > 2500;
      const li = auto
        ? scripted(w, 31)
        : ax.dx + 1 + 3 * (ax.dy + 1);
      curLocalCode = li;
      const tag = w + D;
      localIn.set(tag, li);
      if (li !== prevLi) {
        pressQ.push({ frame: tag, tick: w });
        prevLi = li;
      }

      // 2) the remote peer sends its input for the same frame; it crosses the wire (ordered, with jitter)
      const jitter = netHash01(w) * Math.min(30, oneWay * 0.35);
      const deliverAt = Math.max(lastDeliver, tMs + oneWay + jitter);
      lastDeliver = deliverAt;
      queue.push({ frame: tag, input: botInput(tag), deliverAt });

      // 3) receive
      let earliestMis = Infinity;
      while (queue.length && queue[0].deliverAt <= tMs) {
        const p = queue.shift()!;
        remoteConf.set(p.frame, p.input);
        while (remoteConf.has(lastConfirmed + 1)) lastConfirmed += 1;
        const used = used2.get(p.frame);
        if (rbOn && used !== undefined && used !== p.input) {
          earliestMis = Math.min(earliestMis, p.frame);
        }
      }

      // 4) simulate
      let tickStatus: 'sim' | 'stall' | 'conf' | 'pred' | 'rb' = 'sim';
      if (rbOn) {
        if (earliestMis !== Infinity && snaps.has(earliestMis)) {
          const before = state.b;
          let s = snaps.get(earliestMis)!;
          for (let f = earliestMis; f < cur; f++) {
            const r = remoteAt(f);
            used2.set(f, r);
            s = stepSim(s, localAt(f), r);
            snaps.set(f + 1, s);
          }
          const depth = cur - earliestMis;
          state = s;
          st.rollbacks += 1;
          st.resim += depth;
          st.maxDepth = Math.max(st.maxDepth, depth);
          flashes.push({
            t: performance.now(),
            depth,
            ox: before.x,
            oy: before.y,
            nx: state.b.x,
            ny: state.b.y,
          });
          tickStatus = 'rb';
        }
        if (cur - lastConfirmed <= MAX_PRED) {
          const r = remoteAt(cur);
          used2.set(cur, r);
          snaps.set(cur, state);
          state = stepSim(state, localAt(cur), r);
          cur += 1;
          while (pressQ.length && pressQ[0].frame <= cur - 1) {
            const pr = pressQ.shift()!;
            st.lagMs += (w - pr.tick) * TICK_MS;
            st.lagSamples += 1;
          }
          if (tickStatus !== 'rb') tickStatus = cur - 1 <= lastConfirmed ? 'conf' : 'pred';
        } else {
          st.stalls += 1;
          tickStatus = 'stall';
        }
      } else {
        // delay-based lockstep: only advance when the remote input for this frame is here
        if (remoteConf.has(cur) && localIn.has(cur)) {
          state = stepSim(state, localAt(cur), remoteConf.get(cur)!);
          cur += 1;
          while (pressQ.length && pressQ[0].frame <= cur - 1) {
            const pr = pressQ.shift()!;
            st.lagMs += (w - pr.tick) * TICK_MS;
            st.lagSamples += 1;
          }
          tickStatus = 'sim';
        } else {
          st.stalls += 1;
          tickStatus = 'stall';
        }
      }
      strip.push(tickStatus);
      if (strip.length > 72) strip.shift();

      // ground truth for the X-Ray ghost
      truth = stepSim(truth, localAt(w), botInput(w));

      if (w % 60 === 0 && cur > 80) {
        for (const m of [snaps, localIn, remoteConf, used2]) {
          for (const k of m.keys()) if (k < cur - 64) m.delete(k);
        }
      }
      w += 1;
    };

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const drawShip = (s: Ship, ang: number, fill: string, label: string) => {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(ang);
      ctx.fillStyle = fill;
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-13, -12);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-13, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.fillText(label, s.x - 12, s.y - 22);
    };

    const loop = (now: number) => {
      const rawDt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { enabled: rbOn, ping, delay, xray: xOn, onReadout: report } = propsRef.current;
      const { w: cw, h: ch } = netPrep(canvas, ctx);

      const key = `${rbOn}|${ping}|${Math.round(delay)}`;
      if (!started || key !== matchKey) startMatch(cw, ch, key);
      bounds.x1 = Math.max(200, cw - 30);
      bounds.y1 = Math.max(220, ch - 78);

      tickAcc += rawDt;
      while (tickAcc >= DT) {
        tick();
        tickAcc -= DT;
      }

      const D = Math.max(0, Math.round(delay));
      const lagMs = st.lagSamples > 0 ? st.lagMs / st.lagSamples : 0;

      // ---------------------------------------------------------------- render
      netBackdrop(
        ctx,
        cw,
        ch,
        'SCENE · ROLLBACK NETCODE',
        'SPARRING ARENA',
        'Steer with WASD / Arrows and bump the red peer — lockstep waits for every packet, rollback never does'
      );
      const accent = rbOn ? '#06B6D4' : '#f45b7a';
      ctx.fillStyle = accent;
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillText(
        rbOn
          ? `ROLLBACK ON · PREDICT REMOTE, RE-SIMULATE ON MISS · RTT ${ping}ms`
          : `DELAY-BASED LOCKSTEP · WAIT FOR REMOTE INPUT · RTT ${ping}ms`,
        18,
        100
      );

      // arena frame
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(
        bounds.x0 - SHIP_R,
        bounds.y0 - SHIP_R,
        bounds.x1 - bounds.x0 + SHIP_R * 2,
        bounds.y1 - bounds.y0 + SHIP_R * 2
      );

      // X-Ray: ground-truth ghost + rollback flashes
      if (xOn) {
        const tr = truth;
        ctx.strokeStyle = '#f5b82e';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        for (const g of [tr.a, tr.b]) ctx.strokeRect(g.x - SHIP_R, g.y - SHIP_R, SHIP_R * 2, SHIP_R * 2);
        ctx.setLineDash([]);
        ctx.fillStyle = '#f5b82e';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText('TRUE NOW', tr.a.x - 22, tr.a.y + SHIP_R + 12);
        ctx.fillText('TRUE NOW', tr.b.x - 22, tr.b.y + SHIP_R + 12);

        flashes = flashes.filter((f) => now - f.t < 650);
        for (const f of flashes) {
          const a = 1 - (now - f.t) / 650;
          ctx.strokeStyle = `rgba(244,91,122,${a})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(f.ox - SHIP_R, f.oy - SHIP_R, SHIP_R * 2, SHIP_R * 2);
          ctx.beginPath();
          ctx.moveTo(f.ox, f.oy);
          ctx.lineTo(f.nx, f.ny);
          ctx.stroke();
          ctx.fillStyle = `rgba(244,91,122,${a})`;
          ctx.font = '700 12px "JetBrains Mono", monospace';
          ctx.fillText(`ROLLBACK −${f.depth}f`, f.nx + 22, f.ny - 24 - (1 - a) * 18);
        }
        const newest = flashes[flashes.length - 1];
        if (newest) {
          const a = Math.max(0, 0.5 * (1 - (now - newest.t) / 260));
          if (a > 0) {
            ctx.strokeStyle = `rgba(245,184,46,${a})`;
            ctx.lineWidth = 6;
            ctx.strokeRect(3, 3, cw - 6, ch - 6);
          }
        }
      }

      // ships
      for (const [s, which] of [[state.a, 0], [state.b, 1]] as [Ship, number][]) {
        if (Math.hypot(s.vx, s.vy) > 25) {
          const ang = Math.atan2(s.vy, s.vx);
          if (which === 0) angA = ang;
          else angB = ang;
        }
      }
      drawShip(state.b, angB, '#f45b7a', 'REMOTE');
      drawShip(state.a, angA, rbOn ? '#06B6D4' : '#9896a0', 'YOU');

      // input keypad (so the response delay is visible next to the key press)
      const kd = decode(curLocalCode);
      const kx = cw - 118;
      const ky = 18;
      const pad = (cx: number, cy: number, on: boolean, lbl: string) => {
        ctx.fillStyle = on ? accent : 'rgba(255,255,255,0.08)';
        ctx.fillRect(kx + cx * 24, ky + cy * 24, 22, 22);
        ctx.fillStyle = on ? '#050507' : 'rgba(255,255,255,0.45)';
        ctx.font = '700 11px "Silkscreen", monospace';
        ctx.fillText(lbl, kx + cx * 24 + 7, ky + cy * 24 + 15);
      };
      pad(1, 0, kd.dy < 0, 'W');
      pad(0, 1, kd.dx < 0, 'A');
      pad(1, 1, kd.dy > 0, 'S');
      pad(2, 1, kd.dx > 0, 'D');
      if (auto) {
        ctx.fillStyle = 'rgba(245,184,46,0.85)';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText('AUTOPILOT · PRESS WASD', kx - 40, ky + 70);
      }

      // HUD
      ctx.font = '600 12px "JetBrains Mono", monospace';
      const oneWayFrames = (ping / 2) / TICK_MS;
      ctx.fillStyle = lagMs < 20 ? '#34d399' : '#f45b7a';
      ctx.fillText(`INPUT LAG ${Math.round(lagMs)}ms`, 18, ch - 22);
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      if (rbOn) {
        const avgDepth = st.rollbacks > 0 ? st.resim / st.rollbacks : 0;
        ctx.fillText(
          `ROLLBACKS ${st.rollbacks}   AVG DEPTH ${avgDepth.toFixed(1)}f   MAX ${st.maxDepth}f   PREDICTING ${Math.max(0, cur - 1 - lastConfirmed)}f AHEAD   (ONE-WAY ${oneWayFrames.toFixed(1)}f − DELAY ${D}f)`,
          170,
          ch - 22
        );
      } else {
        ctx.fillText(
          `STALLED TICKS ${st.stalls}   SIM BEHIND WALL CLOCK ${Math.max(0, w - cur)}f   (ONE-WAY ${oneWayFrames.toFixed(1)}f vs DELAY ${D}f)`,
          170,
          ch - 22
        );
      }

      // X-Ray: frame strip
      if (xOn) {
        const cell = Math.max(4, Math.min(12, (cw - 60) / 72));
        const sy = ch - 54;
        const sx = 18;
        for (let i = 0; i < strip.length; i++) {
          const s = strip[i];
          ctx.fillStyle =
            s === 'conf' || s === 'sim'
              ? '#34d399'
              : s === 'pred'
                ? '#f5b82e'
                : s === 'rb'
                  ? '#f45b7a'
                  : '#3f3f4a';
          const hh = s === 'rb' ? 22 : 14;
          ctx.fillRect(sx + i * (cell + 1), sy + 22 - hh, cell, hh);
        }
        ctx.fillStyle = 'rgba(220,218,226,0.7)';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillText(
          rbOn
            ? 'FRAMES ▸  GREEN confirmed · AMBER predicted · RED re-simulated'
            : 'FRAMES ▸  GREEN simulated · GREY stalled waiting for remote input',
          sx,
          sy - 6
        );
      }

      frame += 1;
      if (frame % 6 === 0) {
        report(
          rbOn
            ? `LAG ${Math.round(lagMs)}ms · RB ${st.rollbacks} · MAX ${st.maxDepth}f`
            : `LAG ${Math.round(lagMs)}ms · STALLS ${st.stalls}`
        );
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      nk.detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 11: NETWORK RUBBER-BANDING (Lossy input channel, hard snap vs exponential blend)
   ============================================================================ */
const RubberBandingLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ enabled, loss: params.loss ?? 25, xray, onReadout });
  propsRef.current = { enabled, loss: params.loss ?? 25, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const nk = attachNetKeys();

    const DT = 1 / 60;
    const TICK_MS = 1000 / 60;
    const SPEED = 260;
    const BATCH = 6; // client sends 6 inputs per packet (10Hz)
    const ONE_WAY = 60; // ms
    const BLEND_K = 8; // 1/s exponential decay rate of the visual error offset
    const TELEPORT = 170; // px: above this even smoothing gives up
    const bounds = { x0: 30, y0: 112, x1: 800, y1: 440 };

    interface Vec {
      x: number;
      y: number;
    }
    const stepPos = (p: Vec, ix: number, iy: number): Vec => ({
      x: Math.max(bounds.x0, Math.min(bounds.x1, p.x + ix * SPEED * DT)),
      y: Math.max(bounds.y0, Math.min(bounds.y1, p.y + iy * SPEED * DT)),
    });

    interface Inp {
      tick: number;
      ix: number;
      iy: number;
    }
    interface Pkt {
      kind: 'in' | 'snap';
      sentAt: number; // virtual ms
      arriveAt: number;
      lost: boolean;
      dieFrac: number;
      done: boolean;
      inputs?: Inp[];
      pos?: Vec;
      ack?: number;
    }

    let started = false;
    let tickAcc = 0;
    let tk = 0;
    let pos: Vec = { x: 0, y: 0 }; // client predicted (simulation) position
    let offset: Vec = { x: 0, y: 0 }; // visual error offset (only used when smoothing ON)
    let serverPos: Vec = { x: 0, y: 0 };
    let serverLastTick = -1;
    let snapPos: Vec = { x: 0, y: 0 }; // last authoritative snapshot the client actually got
    let lastAck = -1;
    let unacked: Inp[] = [];
    let batch: Inp[] = [];
    let pkts: Pkt[] = [];
    let trail: { x: number; y: number }[] = [];
    let events: { t: number; x: number; y: number; mag: number; hard: boolean; fx: number; fy: number }[] = [];
    let heading = 0;
    let auto = true;
    let matchEnabled: boolean | null = null;
    const st = { sent: 0, lost: 0, fixes: 0, lastMag: 0, maxMag: 0, jerk: 0 };

    const startMatch = (cw: number, ch: number) => {
      bounds.x0 = 30;
      bounds.x1 = Math.max(200, cw - 30);
      bounds.y0 = 112;
      bounds.y1 = Math.max(220, ch - 78);
      pos = { x: (bounds.x0 + bounds.x1) / 2, y: (bounds.y0 + bounds.y1) / 2 };
      serverPos = { ...pos };
      snapPos = { ...pos };
      offset = { x: 0, y: 0 };
      serverLastTick = -1;
      lastAck = -1;
      unacked = [];
      batch = [];
      pkts = [];
      trail = [];
      events = [];
      tk = 0;
      tickAcc = 0;
      st.sent = 0;
      st.lost = 0;
      st.fixes = 0;
      st.lastMag = 0;
      st.maxMag = 0;
      st.jerk = 0;
      started = true;
    };

    const tick = (loss: number, smooth: boolean) => {
      const tMs = tk * TICK_MS;

      // 1) sample + predict locally (zero-latency response)
      const ax = nk.axis();
      auto = performance.now() - nk.state.lastActivity > 3000;
      let ix: number;
      let iy: number;
      if (auto) {
        const phase = tk % 260;
        if (phase >= 200) {
          ix = 0;
          iy = 0;
        } else {
          const th = tk * 0.03;
          ix = Math.cos(th);
          iy = Math.sin(th);
        }
      } else {
        const len = Math.hypot(ax.dx, ax.dy) || 1;
        ix = ax.dx / len;
        iy = ax.dy / len;
      }
      const inp: Inp = { tick: tk, ix, iy };
      pos = stepPos(pos, ix, iy);
      unacked.push(inp);
      batch.push(inp);
      if (ix !== 0 || iy !== 0) heading = Math.atan2(iy, ix);

      // 2) every BATCH ticks ship the inputs over the lossy uplink
      if (batch.length >= BATCH) {
        const lost = Math.random() * 100 < loss;
        st.sent += 1;
        if (lost) st.lost += 1;
        pkts.push({
          kind: 'in',
          sentAt: tMs,
          arriveAt: tMs + ONE_WAY + Math.random() * 12,
          lost,
          dieFrac: 0.3 + Math.random() * 0.4,
          done: false,
          inputs: batch,
        });
        batch = [];
      }

      // 3) deliver packets whose time has come
      for (const p of pkts) {
        if (p.done || p.arriveAt > tMs) continue;
        p.done = true;
        if (p.lost) continue;
        if (p.kind === 'in') {
          // server integrates only inputs it actually received; a dropped packet is simply never simulated
          let advanced = false;
          for (const i of p.inputs!) {
            if (i.tick <= serverLastTick) continue;
            serverPos = stepPos(serverPos, i.ix, i.iy);
            serverLastTick = i.tick;
            advanced = true;
          }
          if (advanced) {
            const lost = Math.random() * 100 < loss;
            st.sent += 1;
            if (lost) st.lost += 1;
            pkts.push({
              kind: 'snap',
              sentAt: p.arriveAt,
              arriveAt: p.arriveAt + ONE_WAY + Math.random() * 12,
              lost,
              dieFrac: 0.3 + Math.random() * 0.4,
              done: false,
              pos: { ...serverPos },
              ack: serverLastTick,
            });
          }
        } else if (p.ack! > lastAck) {
          // client receives an authoritative snapshot → server reconciliation
          lastAck = p.ack!;
          snapPos = { ...p.pos! };
          unacked = unacked.filter((i) => i.tick > lastAck);
          let rec: Vec = { ...p.pos! };
          for (const i of unacked) rec = stepPos(rec, i.ix, i.iy);
          const ex = rec.x - pos.x;
          const ey = rec.y - pos.y;
          const mag = Math.hypot(ex, ey);
          if (mag > 1.5) {
            const before = { x: pos.x + (smooth ? offset.x : 0), y: pos.y + (smooth ? offset.y : 0) };
            st.fixes += 1;
            st.lastMag = mag;
            st.maxMag = Math.max(st.maxMag, mag);
            const hard = !smooth || mag > TELEPORT;
            if (hard) {
              offset = { x: 0, y: 0 };
            } else {
              // keep what the player SEES unchanged this frame; the error bleeds off over time
              offset = { x: before.x - rec.x, y: before.y - rec.y };
            }
            pos = rec;
            events.push({ t: performance.now(), x: rec.x, y: rec.y, mag, hard, fx: before.x, fy: before.y });
          }
        }
      }
      pkts = pkts.filter((p) => tMs - p.arriveAt < 500);

      // 4) exponential error decay: offset *= exp(-k·dt)
      if (smooth) {
        const d = Math.exp(-BLEND_K * DT);
        offset = { x: offset.x * d, y: offset.y * d };
      } else {
        offset = { x: 0, y: 0 };
      }

      const vis = { x: pos.x + offset.x, y: pos.y + offset.y };
      const prev = trail[trail.length - 1];
      if (prev) st.jerk = Math.hypot(vis.x - prev.x, vis.y - prev.y);
      trail.push(vis);
      if (trail.length > 140) trail.shift();
      tk += 1;
    };

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const rawDt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { enabled: smooth, loss, xray: xOn, onReadout: report } = propsRef.current;
      const { w: cw, h: ch } = netPrep(canvas, ctx);

      if (!started || matchEnabled !== smooth) {
        startMatch(cw, ch);
        matchEnabled = smooth;
      }
      bounds.x1 = Math.max(200, cw - 30);
      bounds.y1 = Math.max(220, ch - 78);

      tickAcc += rawDt;
      while (tickAcc >= DT) {
        tick(loss, smooth);
        tickAcc -= DT;
      }

      const vis = { x: pos.x + offset.x, y: pos.y + offset.y };
      const accent = smooth ? '#06B6D4' : '#f45b7a';

      netBackdrop(
        ctx,
        cw,
        ch,
        'SCENE · NETWORK RUBBER-BANDING',
        'LOSSY UPLINK ARENA',
        'Hold WASD / Arrows and stop-and-go — dropped input packets make the server disagree with you'
      );
      ctx.fillStyle = accent;
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillText(
        smooth
          ? `SMOOTH RECONCILIATION ON · ERROR DECAYS e^(−${BLEND_K}t) · LOSS ${Math.round(loss)}%`
          : `HARD SNAP TO SERVER · LOSS ${Math.round(loss)}%`,
        18,
        100
      );

      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bounds.x0 - 14, bounds.y0 - 14, bounds.x1 - bounds.x0 + 28, bounds.y1 - bounds.y0 + 28);

      // Trail: red segments are visible jumps
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1];
        const b = trail[i];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        const age = i / trail.length;
        if (d > 12) {
          ctx.strokeStyle = `rgba(244,91,122,${0.35 + 0.65 * age})`;
          ctx.lineWidth = 3;
        } else {
          ctx.strokeStyle = `rgba(6,182,212,${0.08 + 0.5 * age})`;
          ctx.lineWidth = 2;
        }
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Correction events (labels always; vectors in X-Ray)
      events = events.filter((e) => now - e.t < 1100);
      for (const e of events) {
        const a = 1 - (now - e.t) / 1100;
        const col = e.hard ? '244,91,122' : '6,182,212';
        if (xOn) {
          ctx.strokeStyle = `rgba(${col},${a})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(e.fx, e.fy);
          ctx.lineTo(e.x, e.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.fillStyle = `rgba(${col},${a})`;
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillText(
          e.hard ? `SNAP ${Math.round(e.mag)}px` : `BLEND ${Math.round(e.mag)}px`,
          e.fx + 16,
          e.fy - 18 - (1 - a) * 16
        );
        if (e.hard) {
          ctx.strokeStyle = `rgba(244,91,122,${a})`;
          ctx.lineWidth = 2;
          const r = 14 + (1 - a) * 22;
          ctx.strokeRect(e.fx - r, e.fy - r, r * 2, r * 2);
        }
      }

      // X-Ray: authoritative server ghost + last snapshot
      if (xOn) {
        ctx.strokeStyle = '#f5b82e';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(serverPos.x - 14, serverPos.y - 14, 28, 28);
        ctx.setLineDash([]);
        ctx.fillStyle = '#f5b82e';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText('SERVER (TRUTH)', serverPos.x - 40, serverPos.y + 28);
        ctx.strokeStyle = 'rgba(245,184,46,0.4)';
        ctx.lineWidth = 1;
        ctx.strokeRect(snapPos.x - 8, snapPos.y - 8, 16, 16);
        ctx.fillStyle = 'rgba(245,184,46,0.65)';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillText('LAST SNAPSHOT', snapPos.x - 36, snapPos.y - 14);
        ctx.strokeStyle = 'rgba(245,184,46,0.35)';
        ctx.beginPath();
        ctx.moveTo(vis.x, vis.y);
        ctx.lineTo(serverPos.x, serverPos.y);
        ctx.stroke();
      }

      // Player ship
      ctx.save();
      ctx.translate(vis.x, vis.y);
      ctx.rotate(heading);
      ctx.fillStyle = smooth ? '#06B6D4' : '#9896a0';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-13, -12);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-13, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Packet lanes (X-Ray): client ─▶ server (cyan), server ─▶ client (amber), lost = red ✕
      if (xOn) {
        const ly = ch - 46;
        const lx0 = 60;
        const lx1 = cw - 60;
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx0, ly);
        ctx.lineTo(lx1, ly);
        ctx.moveTo(lx0, ly + 16);
        ctx.lineTo(lx1, ly + 16);
        ctx.stroke();
        ctx.fillStyle = 'rgba(220,218,226,0.7)';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText('CLIENT', 8, ly + 4);
        ctx.fillText('SERVER', lx1 + 6, ly + 4);
        const tNow = (tk - 1) * TICK_MS;
        for (const p of pkts) {
          const span = p.arriveAt - p.sentAt;
          const frac = Math.min(1, Math.max(0, (tNow - p.sentAt) / Math.max(1, span)));
          const isIn = p.kind === 'in';
          const y = isIn ? ly : ly + 16;
          const f = p.lost ? Math.min(frac, p.dieFrac) : frac;
          const x = isIn ? lx0 + (lx1 - lx0) * f : lx1 - (lx1 - lx0) * f;
          if (p.lost && frac >= p.dieFrac) {
            const fade = Math.max(0, 1 - (frac - p.dieFrac) * 1.5 - Math.max(0, (tNow - p.arriveAt) / 400));
            ctx.strokeStyle = `rgba(244,91,122,${fade})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x - 5, y - 5);
            ctx.lineTo(x + 5, y + 5);
            ctx.moveTo(x + 5, y - 5);
            ctx.lineTo(x - 5, y + 5);
            ctx.stroke();
          } else if (frac < 1) {
            ctx.fillStyle = isIn ? '#06B6D4' : '#f5b82e';
            ctx.fillRect(x - 4, y - 4, 8, 8);
          }
        }
      }

      // HUD
      const actualLoss = st.sent > 0 ? Math.round((st.lost / st.sent) * 100) : 0;
      const drift = Math.round(Math.hypot(pos.x - serverPos.x, pos.y - serverPos.y));
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(
        `PACKETS ${st.sent}   LOST ${st.lost} (${actualLoss}%)   CORRECTIONS ${st.fixes}   LAST ${Math.round(st.lastMag)}px   MAX ${Math.round(st.maxMag)}px   DRIFT ${drift}px`,
        18,
        ch - 16
      );
      if (auto) {
        ctx.fillStyle = 'rgba(245,184,46,0.85)';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText('AUTOPILOT · PRESS WASD TO TAKE OVER', cw - 236, 26);
      }

      frame += 1;
      if (frame % 6 === 0) {
        report(
          st.fixes === 0
            ? `LOSS ${Math.round(loss)}% · SYNCED`
            : smooth
              ? `LOSS ${Math.round(loss)}% · BLEND ${Math.round(st.lastMag)}px · ${st.fixes} FIXES`
              : `LOSS ${Math.round(loss)}% · SNAP ${Math.round(st.lastMag)}px · ${st.fixes} SNAPS`
        );
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      nk.detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};
/* ============================================================================
   SHARED HELPERS FOR LABS 12–15 (color math, panels)
   ============================================================================ */
const LIME = '#84CC16';
const TEAL = '#14B8A6';
const WARN_RED = '#F87171';
const WARN_AMBER = '#F5B82E';

const LAB_CARD: React.CSSProperties = {
  background: '#131318',
  border: '1.5px solid #3a3a4a',
  borderRadius: 0,
  padding: 14,
};

const LAB_TAG: React.CSSProperties = {
  fontFamily: 'var(--font-pixel)',
  fontSize: 9,
  letterSpacing: 0.5,
  color: 'var(--ink-muted)',
};

const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};

const mixHex = (a: string, b: string, t: number): string => {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const k = Math.max(0, Math.min(1, t));
  const ch = (i: number) => Math.round(ca[i] + (cb[i] - ca[i]) * k);
  return `rgb(${ch(0)}, ${ch(1)}, ${ch(2)})`;
};

const rgbStrToTriplet = (s: string): [number, number, number] => {
  if (s.startsWith('#')) return hexToRgb(s);
  const m = s.match(/\d+/g) ?? ['0', '0', '0'];
  return [Number(m[0]), Number(m[1]), Number(m[2])];
};

/** WCAG relative luminance */
const relLuminance = (color: string): number => {
  const [r, g, b] = rgbStrToTriplet(color).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio between two colors (1..21) */
const contrastRatio = (a: string, b: string): number => {
  const la = relLuminance(a);
  const lb = relLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

const lerpN = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));

/* ============================================================================
   LAB 12: PERCEIVED LATENCY (same wall-clock, very different feel)
   ============================================================================ */
interface PlAction {
  id: string;
  label: string;
  verb: string;
  phases: string[];
  result: string;
}

const PL_ACTIONS: PlAction[] = [
  {
    id: 'craft',
    label: 'Craft Gear',
    verb: 'CRAFTING',
    phases: ['Gathering ore…', 'Heating the forge…', 'Hammering steel…', 'Quenching blade…'],
    result: 'Ember Blade +3 forged',
  },
  {
    id: 'claim',
    label: 'Claim Reward',
    verb: 'CLAIMING',
    phases: ['Verifying quest…', 'Rolling loot table…', 'Wrapping chest…', 'Delivering…'],
    result: 'Legendary chest claimed',
  },
  {
    id: 'equip',
    label: 'Equip Loadout',
    verb: 'EQUIPPING',
    phases: ['Checking slots…', 'Swapping gear…', 'Applying set bonus…', 'Syncing stats…'],
    result: 'Loadout “Stormcaller” equipped',
  },
];

interface PlRun {
  action: PlAction;
  t0: number;
  latency: number;
  uid: number;
}

interface PlResult {
  uid: number;
  text: string;
  confirmed: boolean;
}

const PerceivedLatencyLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const latency = params.latency ?? 650;
  const [run, setRun] = useState<PlRun | null>(null);
  const [now, setNow] = useState(0);
  const [ack, setAck] = useState<number | null>(null);
  const [done, setDone] = useState<{ actual: number; ack: number } | null>(null);
  const [completed, setCompleted] = useState(0);
  const [results, setResults] = useState<PlResult[]>([]);
  const [lastActual, setLastActual] = useState<number | null>(null);
  const [lastAck, setLastAck] = useState<number | null>(null);

  const runRef = useRef<PlRun | null>(null);
  const uidRef = useRef(0);
  const timeoutRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const ackRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
    if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    timeoutRef.current = null;
    intervalRef.current = null;
    rafRef.current = null;
  };

  useEffect(() => {
    clearTimers();
    runRef.current = null;
    setRun(null);
    setAck(null);
    setDone(null);
    ackRef.current = null;
    return () => clearTimers();
  }, [resetSignal, enabled]);

  useEffect(() => {
    setCompleted(0);
    setResults([]);
    setLastActual(null);
    setLastAck(null);
    setDone(null);
  }, [resetSignal]);

  useEffect(() => {
    onReadout(
      `${latency}ms SERVER · FIRST FEEDBACK ${lastAck !== null ? `${lastAck}ms` : '—'}`
    );
  }, [latency, lastAck, onReadout]);

  const startAction = (action: PlAction) => {
    if (runRef.current) return; // OFF: dead button. ON: one action in flight at a time.
    const t0 = performance.now();
    const uid = ++uidRef.current;
    const r: PlRun = { action, t0, latency, uid };
    runRef.current = r;
    setRun(r);
    setNow(t0);
    setDone(null);
    setAck(null);
    ackRef.current = null;

    if (enabled) {
      soundEngine.playPresetSnap();
      setResults((prev) => [...prev.slice(-2), { uid, text: action.result, confirmed: false }]);
      // Time to first feedback = time until the frame that paints the pressed state.
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const a = Math.max(1, Math.round(performance.now() - t0));
        ackRef.current = a;
        setAck(a);
      });
    }

    intervalRef.current = window.setInterval(() => setNow(performance.now()), 33);
    timeoutRef.current = window.setTimeout(() => {
      const actual = Math.round(performance.now() - t0);
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
      intervalRef.current = null;
      timeoutRef.current = null;
      runRef.current = null;
      setRun(null);
      const firstFeedback = enabled ? (ackRef.current ?? 1) : actual;
      setDone({ actual, ack: firstFeedback });
      setLastActual(actual);
      setLastAck(firstFeedback);
      setCompleted((c) => c + 1);
      soundEngine.playJump(1.2, 0.9);
      setResults((prev) =>
        enabled
          ? prev.map((x) => (x.uid === uid ? { ...x, confirmed: true } : x))
          : [...prev.slice(-2), { uid, text: action.result, confirmed: true }]
      );
    }, latency);
  };

  const elapsed = run ? Math.max(0, now - run.t0) : done ? done.actual : 0;
  const runLatency = run ? run.latency : done ? done.actual : latency;
  const frac = Math.min(1, elapsed / Math.max(1, runLatency));
  const deadAir = run ? (enabled ? (ack ?? 0) : elapsed) : done ? done.ack : 0;
  const phaseIdx = run ? Math.min(run.action.phases.length - 1, Math.floor(frac * run.action.phases.length)) : 0;

  const timelineMax = Math.max(latency, 450) + 120;
  const pct = (ms: number) => `${Math.min(100, (ms / timelineMax) * 100)}%`;
  const tlAck = lastAck ?? (enabled ? 0 : latency);

  return (
    <div className="uinet-lab-panel">
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: LIME }}>SCENE · PERCEIVED LATENCY</div>
          <h2 className="uinet-lab-title">ACTION CONSOLE</h2>
          <p className="uinet-lab-hint">
            Same {latency}ms server round-trip every time — compare a dead button (OFF) vs. instant ack + anticipation (ON)
          </p>
        </div>
        <div style={LAB_STATS}>
          <span>ACTUAL: <strong style={WHITE}>{lastActual !== null ? `${lastActual}ms` : '—'}</strong></span>
          <span>FIRST FEEDBACK: <strong style={WHITE}>{lastAck !== null ? `${lastAck}ms` : '—'}</strong></span>
          <span>DONE: <strong style={WHITE}>{completed}</strong></span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
        {PL_ACTIONS.map((a) => {
          const active = run?.action.id === a.id;
          const showProgress = enabled && active;
          return (
            <button
              key={a.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => startAction(a)}
              style={{
                position: 'relative',
                overflow: 'hidden',
                height: 84,
                borderRadius: 0,
                cursor: 'pointer',
                textAlign: 'left',
                padding: '12px 14px',
                fontFamily: 'var(--font-display)',
                color: showProgress ? '#050507' : 'var(--ink)',
                background: showProgress ? '#2a3a12' : 'var(--surface-2)',
                border: `1.5px solid ${showProgress ? LIME : 'var(--line-strong)'}`,
                transform: showProgress ? 'translateY(2px) scale(0.985)' : 'none',
                transition: enabled ? 'transform 60ms, border-color 60ms, background 60ms' : 'none',
                opacity: enabled && run && !active ? 0.45 : 1,
              }}
            >
              {showProgress && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: `${(1 - Math.pow(1 - frac, 2)) * 100}%`,
                    background: LIME,
                    opacity: 0.95,
                  }}
                />
              )}
              <div style={{ position: 'relative', fontSize: 18, fontWeight: 700 }}>
                {showProgress ? `${a.verb} ${Math.round(frac * 100)}%` : a.label}
              </div>
              <div style={{ position: 'relative', fontSize: 11, marginTop: 6, fontFamily: 'var(--font-mono)', opacity: 0.85 }}>
                {showProgress ? a.phases[phaseIdx] : 'Server call · ' + latency + 'ms'}
              </div>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
        <div style={LAB_CARD}>
          <div style={LAB_TAG}>WALL-CLOCK TIMER · what the server took</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 34, color: '#fff', margin: '6px 0' }}>
            {Math.round(elapsed)}
            <span style={{ fontSize: 14, color: 'var(--ink-muted)' }}> ms</span>
          </div>
          <div style={{ height: 10, background: '#1c1c24', border: '1px solid #3a3a4a' }}>
            <div style={{ width: `${frac * 100}%`, height: '100%', background: '#9ca3af' }} />
          </div>
        </div>
        <div style={LAB_CARD}>
          <div style={LAB_TAG}>PERCEIVED WAIT · dead air with nothing changing</div>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 34,
              margin: '6px 0',
              color: deadAir > 100 ? WARN_RED : LIME,
            }}
          >
            {Math.round(deadAir)}
            <span style={{ fontSize: 14, color: 'var(--ink-muted)' }}> ms</span>
          </div>
          <div style={{ height: 10, background: '#1c1c24', border: '1px solid #3a3a4a' }}>
            <div
              style={{
                width: `${Math.min(1, deadAir / Math.max(1, runLatency)) * 100}%`,
                height: '100%',
                background: deadAir > 100 ? WARN_RED : LIME,
              }}
            />
          </div>
          <div style={{ marginTop: 6, fontSize: 11, color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
            {run
              ? enabled
                ? 'ALIVE — ack landed, progress animating'
                : 'FROZEN — screen identical to before the click'
              : done
                ? `Both clocks ran ${done.actual}ms ✓ — first feedback at ${done.ack}ms`
                : 'Click an action to start both clocks'}
          </div>
        </div>
      </div>

      <div style={LAB_CARD}>
        <div style={LAB_TAG}>INVENTORY LOG</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8, minHeight: 78 }}>
          {results.length === 0 && (
            <div style={{ color: 'var(--ink-muted)', fontSize: 12 }}>Nothing yet — try an action above.</div>
          )}
          {results.map((r) => (
            <div
              key={r.uid}
              style={{
                padding: '6px 10px',
                fontFamily: 'var(--font-mono)',
                fontSize: 12,
                color: r.confirmed ? '#fff' : LIME,
                background: r.confirmed ? '#1c1c24' : 'transparent',
                border: `1.5px ${r.confirmed ? 'solid' : 'dashed'} ${r.confirmed ? '#3a3a4a' : LIME}`,
              }}
            >
              {r.confirmed ? '✓ ' : '… '}
              {r.text}
              {!r.confirmed && ' (pending)'}
            </div>
          ))}
        </div>
      </div>

      {xray && (
        <div style={LAB_CARD}>
          <div style={LAB_TAG}>X-RAY · TIMELINE (0 → {latency}ms)</div>
          <div style={{ position: 'relative', height: 74, marginTop: 14 }}>
            {/* bar */}
            <div style={{ position: 'absolute', left: 0, right: 0, top: 30, height: 14, background: '#1c1c24', border: '1px solid #3a3a4a' }} />
            {/* dead air segment */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 30,
                height: 14,
                width: pct(tlAck),
                background: tlAck > 100 ? WARN_RED : LIME,
                opacity: 0.85,
              }}
            />
            {/* animated feedback segment (ON) */}
            {enabled && (
              <div
                style={{
                  position: 'absolute',
                  left: pct(tlAck),
                  top: 30,
                  height: 14,
                  width: `calc(${pct(latency)} - ${pct(tlAck)})`,
                  background: `repeating-linear-gradient(90deg, ${LIME} 0 6px, #4d7c0f 6px 12px)`,
                }}
              />
            )}
            {/* 100ms instant line */}
            <div style={{ position: 'absolute', left: pct(100), top: 14, bottom: 8, width: 0, borderLeft: `1.5px dashed ${LIME}` }} />
            <div style={{ position: 'absolute', left: pct(100), top: 0, transform: 'translateX(-50%)', fontFamily: 'var(--font-mono)', fontSize: 10, color: LIME }}>100ms instant</div>
            {/* Doherty line */}
            <div style={{ position: 'absolute', left: pct(400), top: 14, bottom: 8, width: 0, borderLeft: `1.5px dashed ${WARN_AMBER}` }} />
            <div style={{ position: 'absolute', left: pct(400), top: 0, transform: 'translateX(-50%)', fontFamily: 'var(--font-mono)', fontSize: 10, color: WARN_AMBER }}>400ms Doherty</div>
            {/* markers */}
            <div style={{ position: 'absolute', left: 0, top: 50, fontFamily: 'var(--font-mono)', fontSize: 10, color: '#fff' }}>INPUT 0ms</div>
            <div style={{ position: 'absolute', left: pct(Math.max(tlAck, 90)), top: 50, fontFamily: 'var(--font-mono)', fontSize: 10, color: tlAck > 100 ? WARN_RED : LIME }}>
              VISUAL ACK {tlAck}ms
            </div>
            <div style={{ position: 'absolute', right: 0, top: 50, fontFamily: 'var(--font-mono)', fontSize: 10, color: '#fff' }}>SERVER {latency}ms</div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   LAB 13: PREFETCHING (speculative hover fetch into a real timed cache)
   ============================================================================ */
interface PfCard {
  id: string;
  name: string;
  tag: string;
  size: string;
  blurb: string;
}

const PF_CARDS: PfCard[] = [
  { id: 'q1', name: 'Crypt of Ash', tag: 'DUNGEON', size: '3.2 MB', blurb: 'Skeleton legions guard a sunken vault. Recommended level 14.' },
  { id: 'q2', name: 'Stormwatch Pass', tag: 'RAID', size: '5.8 MB', blurb: 'Climb the lightning spire and silence the Tempest Warden.' },
  { id: 'q3', name: 'Glass Canyon', tag: 'EXPLORE', size: '2.4 MB', blurb: 'Chart crystal ridges for the cartographers’ guild.' },
  { id: 'q4', name: 'Hollow Market', tag: 'SOCIAL', size: '1.6 MB', blurb: 'Barter rare reagents with masked merchants after dark.' },
  { id: 'q5', name: 'Iron Coliseum', tag: 'PVP', size: '4.4 MB', blurb: 'Ranked 3v3 duels with seasonal rewards and titles.' },
  { id: 'q6', name: 'Tidal Reliquary', tag: 'STORY', size: '6.1 MB', blurb: 'Finale of the Drowned Crown saga. Cinematic payload.' },
];

interface PfEntry {
  status: 'fetching' | 'cached';
  startedAt: number;
  duration: number;
  speculative: boolean;
  opened: boolean;
}

interface PfOpen {
  id: string;
  loading: boolean;
  startedAt: number;
  wait: number;
}

const PrefetchingLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const delay = params.delay ?? 450;
  const intent = params.intent ?? 80;

  const cacheRef = useRef<Record<string, PfEntry>>({});
  const fetchTimers = useRef<Record<string, number>>({});
  const intentTimers = useRef<Record<string, number>>({});
  const openTimer = useRef<number | null>(null);
  const [cache, setCache] = useState<Record<string, PfEntry>>({});
  const [open, setOpen] = useState<PfOpen | null>(null);
  const [now, setNow] = useState(() => performance.now());
  const [clicks, setClicks] = useState(0);
  const [hits, setHits] = useState(0);
  const [lastOpen, setLastOpen] = useState<number | null>(null);

  const commit = () => setCache({ ...cacheRef.current });

  const clearCacheTimers = () => {
    for (const k of Object.keys(fetchTimers.current)) window.clearTimeout(fetchTimers.current[k]);
    for (const k of Object.keys(intentTimers.current)) window.clearTimeout(intentTimers.current[k]);
    fetchTimers.current = {};
    intentTimers.current = {};
  };

  const clearOpenTimer = () => {
    if (openTimer.current !== null) window.clearTimeout(openTimer.current);
    openTimer.current = null;
  };

  useEffect(() => {
    const id = window.setInterval(() => setNow(performance.now()), 50);
    return () => {
      window.clearInterval(id);
      clearCacheTimers();
      clearOpenTimer();
    };
  }, []);

  // Reset or mode flip: wipe cache + intent state.
  useEffect(() => {
    clearCacheTimers();
    clearOpenTimer();
    cacheRef.current = {};
    commit();
    setOpen(null);
  }, [resetSignal, enabled]);

  useEffect(() => {
    setClicks(0);
    setHits(0);
    setLastOpen(null);
  }, [resetSignal]);

  const hitRate = clicks > 0 ? Math.round((hits / clicks) * 100) : null;

  useEffect(() => {
    onReadout(
      `OPEN ${lastOpen !== null ? `${lastOpen}ms` : '—'} · HIT ${hitRate !== null ? `${hitRate}%` : '—'}`
    );
  }, [lastOpen, hitRate, onReadout]);

  const startFetch = (id: string, speculative: boolean) => {
    if (cacheRef.current[id]) return;
    cacheRef.current[id] = {
      status: 'fetching',
      startedAt: performance.now(),
      duration: delay,
      speculative,
      opened: !speculative,
    };
    commit();
    fetchTimers.current[id] = window.setTimeout(() => {
      delete fetchTimers.current[id];
      const e = cacheRef.current[id];
      if (e) {
        e.status = 'cached';
        commit();
      }
    }, delay);
  };

  const beginIntent = (id: string) => {
    if (!enabled || cacheRef.current[id] || intentTimers.current[id] !== undefined) return;
    if (intent <= 0) {
      startFetch(id, true);
      return;
    }
    intentTimers.current[id] = window.setTimeout(() => {
      delete intentTimers.current[id];
      startFetch(id, true);
    }, intent);
  };

  const cancelIntent = (id: string) => {
    if (intentTimers.current[id] !== undefined) {
      window.clearTimeout(intentTimers.current[id]);
      delete intentTimers.current[id];
    }
  };

  const clickCard = (id: string) => {
    const t0 = performance.now();
    clearOpenTimer();
    cancelIntent(id);
    const e = cacheRef.current[id];
    let wait = delay;
    let hit = false;
    if (enabled && e?.status === 'cached') {
      wait = 0;
      hit = true;
    } else if (enabled && e?.status === 'fetching') {
      wait = Math.max(0, Math.round(e.startedAt + e.duration - t0));
    } else if (enabled) {
      startFetch(id, false);
    }
    if (e) e.opened = true;
    commit();

    setClicks((c) => c + 1);
    if (hit) setHits((h) => h + 1);
    setLastOpen(wait);
    if (wait === 0) {
      soundEngine.playPresetSnap();
      setOpen({ id, loading: false, startedAt: t0, wait: 0 });
    } else {
      soundEngine.playStomp(false);
      setOpen({ id, loading: true, startedAt: t0, wait });
      openTimer.current = window.setTimeout(() => {
        openTimer.current = null;
        soundEngine.playJump(1.1, 0.9);
        setOpen({ id, loading: false, startedAt: t0, wait });
      }, wait);
    }
  };

  const clearCache = () => {
    soundEngine.playHit(0.5, 0.7, false);
    clearCacheTimers();
    cacheRef.current = {};
    commit();
  };

  const entries = Object.values(cache);
  const prefetched = entries.filter((e) => e.speculative).length;
  const wasted = entries.filter((e) => e.speculative && !e.opened).length;
  const wastedPct = prefetched > 0 ? Math.round((wasted / prefetched) * 100) : 0;
  const openCard = open ? PF_CARDS.find((c) => c.id === open.id) : undefined;
  const openFrac = open && open.loading ? Math.min(1, (now - open.startedAt) / Math.max(1, open.wait)) : 1;

  return (
    <div className="uinet-lab-panel">
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: LIME }}>SCENE · PREFETCHING</div>
          <h2 className="uinet-lab-title">QUEST ARMORY</h2>
          <p className="uinet-lab-hint">
            Hover or focus a quest, wait a beat, then click — compare click-time fetch (OFF) vs. speculative prefetch (ON)
          </p>
        </div>
        <div style={LAB_STATS}>
          <span>CLICK→OPEN: <strong style={WHITE}>{lastOpen !== null ? `${lastOpen}ms` : '—'}</strong></span>
          <span>HIT RATE: <strong style={WHITE}>{hitRate !== null ? `${hitRate}%` : '—'}</strong></span>
          <span>PREFETCHED: <strong style={WHITE}>{prefetched}</strong></span>
          {xray && <span>WASTED: <strong style={{ color: wasted > 0 ? WARN_AMBER : '#fff' }}>{wasted}/{prefetched} ({wastedPct}%)</strong></span>}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 12 }}>
        {PF_CARDS.map((c) => {
          const e = cache[c.id];
          const frac = e ? (e.status === 'cached' ? 1 : Math.min(0.99, (now - e.startedAt) / e.duration)) : 0;
          const badge = !e ? 'COLD' : e.status === 'cached' ? 'CACHED (0ms)' : `FETCHING ${Math.round(frac * 100)}%`;
          const badgeColor = !e ? 'var(--ink-muted)' : e.status === 'cached' ? LIME : WARN_AMBER;
          const selected = open?.id === c.id;
          return (
            <button
              key={c.id}
              onPointerEnter={() => beginIntent(c.id)}
              onPointerLeave={() => cancelIntent(c.id)}
              onFocus={() => beginIntent(c.id)}
              onBlur={() => cancelIntent(c.id)}
              onClick={() => clickCard(c.id)}
              style={{
                position: 'relative',
                textAlign: 'left',
                padding: '12px 14px',
                minHeight: 96,
                borderRadius: 0,
                cursor: 'pointer',
                background: selected ? '#1c1c24' : '#131318',
                color: 'var(--ink)',
                border: `1.5px solid ${selected ? LIME : xray && e ? badgeColor : '#3a3a4a'}`,
              }}
            >
              <div style={{ ...LAB_TAG, color: LIME }}>{c.tag}</div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: '#fff', margin: '4px 0' }}>{c.name}</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--ink-muted)' }}>payload {c.size}</div>
              {xray && (
                <>
                  <div style={{ marginTop: 8, fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700, color: badgeColor }}>{badge}</div>
                  <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, background: '#1c1c24' }}>
                    <div style={{ width: `${frac * 100}%`, height: '100%', background: badgeColor }} />
                  </div>
                </>
              )}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button style={labBtnAccent(LIME, false)} onClick={clearCache}>CLEAR CACHE</button>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-muted)' }}>
          network {delay}ms · intent {intent}ms · {enabled ? 'prefetch ON' : 'fetch on click only'}
        </span>
      </div>

      <div style={{ ...LAB_CARD, minHeight: 130 }}>
        <div style={LAB_TAG}>QUEST DETAILS</div>
        {!open || !openCard ? (
          <div style={{ color: 'var(--ink-muted)', fontSize: 13, marginTop: 10 }}>Click a quest card to open it.</div>
        ) : open.loading ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 14 }}>
            <div
              style={{
                width: 28,
                height: 28,
                border: `3px solid ${LIME}`,
                borderTopColor: 'transparent',
                borderRadius: 0,
                transform: `rotate(${(now * 0.5) % 360}deg)`,
              }}
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#fff' }}>
                LOADING “{openCard.name}” · {openCard.size} · {Math.round(openFrac * 100)}%
              </div>
              <div style={{ height: 8, background: '#1c1c24', border: '1px solid #3a3a4a', marginTop: 8 }}>
                <div style={{ width: `${openFrac * 100}%`, height: '100%', background: LIME }} />
              </div>
            </div>
          </div>
        ) : (
          <div style={{ marginTop: 10 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700, color: '#fff' }}>{openCard.name}</div>
            <p style={{ color: 'var(--ink-muted)', fontSize: 13, margin: '6px 0' }}>{openCard.blurb}</p>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: open.wait === 0 ? LIME : WARN_AMBER }}>
              Opened in {open.wait}ms {open.wait === 0 ? '— served from cache' : '— waited on network'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   LAB 14: VISUAL HIERARCHY (3-tier scale vs flat soup + timed CTA scan test)
   ============================================================================ */
interface VhBtn {
  id: string;
  label: string;
  primary: boolean;
}

const VH_BTNS: VhBtn[] = [
  { id: 'claim', label: 'CLAIM BLADE', primary: true },
  { id: 'cancel', label: 'CANCEL', primary: false },
  { id: 'compare', label: 'COMPARE', primary: false },
  { id: 'inspect', label: 'INSPECT', primary: false },
  { id: 'salvage', label: 'SALVAGE', primary: false },
];

const VH_STATS = [
  ['ATTACK', '+142'],
  ['CRIT', '+18%'],
  ['SPEED', '+6%'],
];

const VH_ROUNDS = 5;
const VH_BG = '#131318';
const VH_FLAT_TEXT = '#8a8a98';

const shuffleBtns = (): VhBtn[] => {
  const a = [...VH_BTNS];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const VisualHierarchyLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const c = enabled ? Math.max(0, Math.min(1, (params.contrast ?? 100) / 100)) : 0;
  const [order, setOrder] = useState<VhBtn[]>(() => shuffleBtns());
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [round, setRound] = useState(1);
  const [times, setTimes] = useState<number[]>([]);
  const [lastFind, setLastFind] = useState<number | null>(null);
  const [misses, setMisses] = useState(0);
  const [missFlash, setMissFlash] = useState<string | null>(null);
  const [modeAvg, setModeAvg] = useState<{ flat: number | null; tiered: number | null }>({ flat: null, tiered: null });
  const t0Ref = useRef(0);
  const flashTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    };
  }, []);

  useEffect(() => {
    setPhase('idle');
    setRound(1);
    setTimes([]);
    setMisses(0);
    setOrder(shuffleBtns());
  }, [resetSignal, enabled]);

  useEffect(() => {
    setLastFind(null);
    setModeAvg({ flat: null, tiered: null });
  }, [resetSignal]);

  // Computed styles (real interpolation between flat and tiered)
  const titleSize = lerpN(13, 30, c);
  const titleWeight = Math.round(lerpN(5, 8, c)) * 100;
  const titleColor = mixHex(VH_FLAT_TEXT, '#ffffff', c);
  const loreSize = lerpN(13, 11, c);
  const loreColor = mixHex(VH_FLAT_TEXT, '#5f5f6c', c);
  const statSize = 13;
  const statColor = mixHex(VH_FLAT_TEXT, '#d9d9e2', c);
  const statWeight = Math.round(lerpN(5, 6, c)) * 100;
  const secSize = lerpN(13, 11, c);
  const secColor = mixHex(VH_FLAT_TEXT, '#7d7d8a', c);
  const secBg = mixHex('#1c1c24', VH_BG, c);
  const secBorder = mixHex('#3a3a4a', '#26262f', c);
  const ctaBg = mixHex('#1c1c24', TEAL, c);
  const ctaColor = mixHex(VH_FLAT_TEXT, '#050507', c);
  const ctaSize = lerpN(13, 17, c);
  const ctaWeight = Math.round(lerpN(5, 8, c)) * 100;
  const ctaBorder = mixHex('#3a3a4a', TEAL, c);
  const groupGap = lerpN(6, 24, c);
  const pad = lerpN(8, 14, c);

  const tiers = c < 0.15 ? 1 : c < 0.55 ? 2 : 3;
  const ctaRatio = contrastRatio(ctaBg, VH_BG);

  // Visual weights (size × weight × luminance contrast vs modal background)
  const weigh = (size: number, weight: number, color: string, bg = VH_BG) =>
    Math.pow(size / 13, 1.6) * (weight / 500) * (contrastRatio(color, bg) / contrastRatio(VH_FLAT_TEXT, VH_BG));
  const wCta = Math.pow(ctaSize / 13, 1.6) * (ctaWeight / 500) * (contrastRatio(ctaBg, VH_BG) / 1.1);
  const wTitle = weigh(titleSize, titleWeight, titleColor);
  const wStats = weigh(statSize, statWeight, statColor);
  const wSec = weigh(secSize, 500, secColor) * 0.9;
  const wMax = Math.max(wCta, wTitle, wStats, wSec, 0.0001);
  const heat = (w: number): React.CSSProperties => ({
    outline: `2px solid rgba(245, 184, 46, ${0.15 + 0.85 * (w / wMax)})`,
    outlineOffset: 3,
    boxShadow: `0 0 ${Math.round(4 + 22 * (w / wMax))}px rgba(245, 184, 46, ${0.1 + 0.5 * (w / wMax)})`,
  });
  const badge = (label: string, w: number): React.ReactNode =>
    xray ? (
      <span
        style={{
          position: 'absolute',
          top: -10,
          left: -10,
          zIndex: 3,
          padding: '1px 5px',
          background: WARN_AMBER,
          color: '#050507',
          fontFamily: 'var(--font-mono)',
          fontSize: 10,
          fontWeight: 700,
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
        }}
      >
        {label} ×{w.toFixed(1)}
      </span>
    ) : null;

  const avg = times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;

  useEffect(() => {
    onReadout(
      lastFind !== null
        ? `FIND ${lastFind}ms · ${tiers} TIER${tiers > 1 ? 'S' : ''}`
        : `${tiers} TIER${tiers > 1 ? 'S' : ''} · ${ctaRatio.toFixed(1)}:1`
    );
  }, [lastFind, tiers, ctaRatio, onReadout]);

  const startTest = () => {
    soundEngine.playPresetSnap();
    setTimes([]);
    setMisses(0);
    setRound(1);
    setOrder(shuffleBtns());
    setPhase('running');
    t0Ref.current = performance.now();
  };

  const clickBtn = (b: VhBtn) => {
    if (phase !== 'running') {
      soundEngine.playPresetSnap();
      return;
    }
    if (!b.primary) {
      soundEngine.playHit(0.6, 0.7, false);
      setMisses((m) => m + 1);
      setMissFlash(b.id);
      if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setMissFlash(null), 240);
      return;
    }
    const dt = Math.round(performance.now() - t0Ref.current);
    soundEngine.playJump(1.2, 0.9);
    const next = [...times, dt];
    setTimes(next);
    setLastFind(dt);
    if (round >= VH_ROUNDS) {
      const a = Math.round(next.reduce((x, y) => x + y, 0) / next.length);
      setModeAvg((m) => (enabled ? { ...m, tiered: a } : { ...m, flat: a }));
      setPhase('done');
    } else {
      setRound(round + 1);
      setOrder(shuffleBtns());
      t0Ref.current = performance.now();
    }
  };

  const primary = order.find((b) => b.primary)!;

  const renderBtn = (b: VhBtn) => (
    <div key={b.id} style={{ position: 'relative', flex: b.primary ? '1 1 auto' : '0 0 auto' }}>
      {b.primary && badge('#1 Primary', wCta)}
      {!b.primary && b.id === 'cancel' && badge('#4 Secondary', wSec)}
      <button
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => clickBtn(b)}
        style={{
          width: b.primary ? '100%' : undefined,
          padding: b.primary ? `${pad + 4}px ${pad + 10}px` : `${pad * 0.6}px ${pad}px`,
          borderRadius: 0,
          cursor: 'pointer',
          fontFamily: b.primary ? 'var(--font-display)' : 'var(--font-sans)',
          fontSize: b.primary ? ctaSize : secSize,
          fontWeight: b.primary ? ctaWeight : 500,
          color: b.primary ? ctaColor : secColor,
          background: b.primary ? ctaBg : secBg,
          border: `1.5px solid ${b.primary ? ctaBorder : secBorder}`,
          boxShadow: b.primary && c > 0.3 ? `0 0 ${Math.round(18 * c)}px rgba(20, 184, 166, ${0.45 * c})` : 'none',
          outline: missFlash === b.id ? `2px solid ${WARN_RED}` : 'none',
          ...(xray && b.primary ? heat(wCta) : {}),
          ...(xray && !b.primary && b.id === 'cancel' ? heat(wSec) : {}),
        }}
      >
        {b.label}
      </button>
    </div>
  );

  return (
    <div className="uinet-lab-panel">
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: TEAL }}>SCENE · VISUAL HIERARCHY</div>
          <h2 className="uinet-lab-title">LOOT CHOICE MODAL</h2>
          <p className="uinet-lab-hint">
            Start the scan test and click the primary CTA {VH_ROUNDS} times — buttons reshuffle every round
          </p>
        </div>
        <div style={LAB_STATS}>
          <span>LAST FIND: <strong style={WHITE}>{lastFind !== null ? `${lastFind}ms` : '—'}</strong></span>
          <span>TIERS: <strong style={WHITE}>{tiers}</strong></span>
          <span>CONTRAST: <strong style={WHITE}>{ctaRatio.toFixed(1)}:1</strong></span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button style={labBtnAccent(TEAL, phase !== 'running')} onClick={startTest}>
          {phase === 'running' ? 'RESTART SCAN TEST' : 'START SCAN TEST'}
        </button>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: phase === 'running' ? '#fff' : 'var(--ink-muted)' }}>
          {phase === 'idle' && 'Idle — press Start'}
          {phase === 'running' && `Round ${round}/${VH_ROUNDS} · FIND & CLICK: “${primary.label}” · misses ${misses}`}
          {phase === 'done' && `Done · avg ${avg}ms · ${misses} miss${misses === 1 ? '' : 'es'}`}
        </span>
        <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-muted)' }}>
          FLAT AVG {modeAvg.flat !== null ? `${modeAvg.flat}ms` : '—'} · TIERED AVG {modeAvg.tiered !== null ? `${modeAvg.tiered}ms` : '—'}
        </span>
      </div>

      <div
        style={{
          alignSelf: 'center',
          width: '100%',
          maxWidth: 520,
          background: VH_BG,
          border: `1.5px solid ${mixHex('#3a3a4a', '#2a2a35', c)}`,
          borderRadius: 0,
          padding: lerpN(14, 28, c),
          display: 'flex',
          flexDirection: 'column',
          gap: groupGap,
        }}
      >
        <div style={{ position: 'relative' }}>
          {badge('#2 Heading', wTitle)}
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: titleSize,
              fontWeight: titleWeight,
              color: titleColor,
              lineHeight: 1.15,
              ...(xray ? heat(wTitle) : {}),
            }}
          >
            LEVEL UP — CHOOSE YOUR LOOT
          </div>
        </div>

        <div
          style={{
            fontFamily: 'var(--font-sans)',
            fontSize: loreSize,
            fontStyle: c > 0.3 ? 'italic' : 'normal',
            color: loreColor,
            lineHeight: 1.45,
          }}
        >
          Forged in the heart of a dying star, the Ember Blade hums with the memory of every warrior who wielded it before you.
        </div>

        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: lerpN(4, 8, c) }}>
          {badge('#3 Stats', wStats)}
          {VH_STATS.map(([k, v]) => (
            <div
              key={k}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontFamily: 'var(--font-mono)',
                fontSize: statSize,
                fontWeight: statWeight,
                color: statColor,
                ...(xray ? heat(wStats) : {}),
              }}
            >
              <span>{k}</span>
              <span>{v}</span>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: lerpN(6, 12, c), alignItems: 'stretch' }}>
          {order.map((b) => renderBtn(b))}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   LAB 15: FOCUS STATES & CONTROLLER NAVIGATION (2D spatial vs broken 1D)
   ============================================================================ */
interface FnCell {
  id: string;
  label: string;
  code: string;
  col: number;
  row: number;
  w: number;
  h: number;
}

type FnDir = 'up' | 'down' | 'left' | 'right';

const FN_CELLS: FnCell[] = [
  { id: 'sword', label: 'Sword', code: 'SW', col: 0, row: 0, w: 1, h: 2 },
  { id: 'shield', label: 'Shield', code: 'SH', col: 1, row: 0, w: 1, h: 1 },
  { id: 'potion', label: 'Potion', code: 'PO', col: 2, row: 0, w: 1, h: 1 },
  { id: 'bow', label: 'Bow', code: 'BW', col: 3, row: 0, w: 2, h: 1 },
  { id: 'helm', label: 'Helm', code: 'HE', col: 1, row: 1, w: 1, h: 1 },
  { id: 'boots', label: 'Boots', code: 'BO', col: 2, row: 1, w: 1, h: 1 },
  { id: 'ring', label: 'Ring', code: 'RI', col: 3, row: 1, w: 1, h: 1 },
  { id: 'gem', label: 'Gem', code: 'GE', col: 4, row: 1, w: 1, h: 1 },
  { id: 'map', label: 'Map', code: 'MA', col: 0, row: 2, w: 1, h: 1 },
  { id: 'key', label: 'Key', code: 'KE', col: 1, row: 2, w: 2, h: 1 },
  { id: 'scroll', label: 'Scroll', code: 'SC', col: 3, row: 2, w: 1, h: 1 },
  { id: 'bomb', label: 'Bomb', code: 'BM', col: 4, row: 2, w: 1, h: 1 },
  { id: 'torch', label: 'Torch', code: 'TO', col: 0, row: 3, w: 1, h: 1 },
  { id: 'rope', label: 'Rope', code: 'RP', col: 1, row: 3, w: 1, h: 1 },
  { id: 'food', label: 'Food', code: 'FO', col: 2, row: 3, w: 1, h: 1 },
  { id: 'orb', label: 'Orb', code: 'OR', col: 3, row: 3, w: 1, h: 1 },
  { id: 'cloak', label: 'Cloak', code: 'CL', col: 4, row: 3, w: 1, h: 1 },
];

/** Deliberately scrambled DOM/tab order (7 is coprime with 17 → a valid permutation). */
const FN_TAB: number[] = FN_CELLS.map((_, i) => i).sort((a, b) => ((a * 7) % 17) - ((b * 7) % 17));

const FN_S = 76;
const FN_G = 8;
const FN_COLS = 5;
const FN_ROWS = 4;
const FN_W = FN_COLS * FN_S + (FN_COLS - 1) * FN_G;
const FN_H = FN_ROWS * FN_S + (FN_ROWS - 1) * FN_G;
const fnLeft = (c: FnCell) => c.col * (FN_S + FN_G);
const fnTop = (c: FnCell) => c.row * (FN_S + FN_G);
const fnWidth = (c: FnCell) => c.w * FN_S + (c.w - 1) * FN_G;
const fnHeight = (c: FnCell) => c.h * FN_S + (c.h - 1) * FN_G;
const fnCx = (c: FnCell) => fnLeft(c) + fnWidth(c) / 2;
const fnCy = (c: FnCell) => fnTop(c) + fnHeight(c) / 2;
const gcx = (c: FnCell) => c.col + c.w / 2;
const gcy = (c: FnCell) => c.row + c.h / 2;

const FN_VEC: Record<FnDir, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};
const FN_DIRS: FnDir[] = ['up', 'right', 'down', 'left'];
const FN_ARROW: Record<FnDir, string> = { up: '↑', down: '↓', left: '←', right: '→' };

interface FnEdge {
  to: number;
  primary: number;
  perp: number;
  score: number;
  wrapped: boolean;
}

/** Nearest neighbour in the pressed direction: score = primary + 2 × perpendicular offset (grid units). */
const spatialNeighbor = (from: number, dir: FnDir, wrap: boolean): FnEdge | null => {
  const a = FN_CELLS[from];
  const [dx, dy] = FN_VEC[dir];
  let best: FnEdge | null = null;
  let bestWrap: FnEdge | null = null;
  const span = dx !== 0 ? FN_COLS : FN_ROWS;
  FN_CELLS.forEach((b, i) => {
    if (i === from) return;
    const ddx = gcx(b) - gcx(a);
    const ddy = gcy(b) - gcy(a);
    const primary = ddx * dx + ddy * dy;
    const perp = Math.abs(dx !== 0 ? ddy : ddx);
    if (primary > 0.01) {
      const score = primary + 2 * perp;
      if (!best || score < best.score) best = { to: i, primary, perp, score, wrapped: false };
    } else if (primary < -0.01) {
      const score = 2 * perp + (span - Math.abs(primary));
      if (!bestWrap || score < bestWrap.score) {
        bestWrap = { to: i, primary: Math.abs(primary), perp, score, wrapped: true };
      }
    }
  });
  return best ?? (wrap ? bestWrap : null);
};

const FocusNavLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const ring = Math.max(1, Math.min(4, Math.round(params.ring ?? 2)));
  const [focus, setFocus] = useState(0);
  const [inputs, setInputs] = useState(0);
  const [deadEnds, setDeadEnds] = useState(0);
  const [wrap, setWrap] = useState(true);
  const [pressed, setPressed] = useState(false);
  const [equipped, setEquipped] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState('Use Arrow keys / WASD + Enter / Space, or the D-Pad');
  const pressTimer = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const handlersRef = useRef<{ move: (d: FnDir) => void; activate: () => void }>({
    move: () => {},
    activate: () => {},
  });

  useEffect(() => {
    return () => {
      if (pressTimer.current !== null) window.clearTimeout(pressTimer.current);
    };
  }, []);

  useEffect(() => {
    setFocus(0);
    setInputs(0);
    setDeadEnds(0);
    setPressed(false);
    setEquipped({});
    setStatus('Use Arrow keys / WASD + Enter / Space, or the D-Pad');
  }, [resetSignal]);

  const cell = FN_CELLS[focus];
  useEffect(() => {
    onReadout(`(${cell.col},${cell.row}) ${cell.label.toUpperCase()} · ${enabled ? 'SPATIAL 2D' : 'BROKEN 1D'}`);
  }, [cell, enabled, onReadout]);

  handlersRef.current.move = (dir: FnDir) => {
    setInputs((n) => n + 1);
    if (enabled) {
      const e = spatialNeighbor(focus, dir, wrap);
      if (!e) {
        setDeadEnds((n) => n + 1);
        soundEngine.playHit(0.4, 0.6, false);
        return;
      }
      soundEngine.playPresetSnap();
      setFocus(e.to);
    } else {
      const pos = FN_TAB.indexOf(focus);
      const delta = dir === 'right' || dir === 'down' ? 1 : -1;
      const np = pos + delta;
      if (np < 0 || np >= FN_TAB.length) {
        setDeadEnds((n) => n + 1);
        soundEngine.playHit(0.4, 0.6, false);
        return;
      }
      setFocus(FN_TAB[np]);
    }
  };

  handlersRef.current.activate = () => {
    setInputs((n) => n + 1);
    const c = FN_CELLS[focus];
    setEquipped((prev) => ({ ...prev, [c.id]: !prev[c.id] }));
    setStatus(`${equipped[c.id] ? 'Unequipped' : 'Equipped'} ${c.label}`);
    soundEngine.playStomp(!equipped[c.id]);
    if (enabled) {
      setPressed(true);
      if (pressTimer.current !== null) window.clearTimeout(pressTimer.current);
      pressTimer.current = window.setTimeout(() => {
        pressTimer.current = null;
        setPressed(false);
      }, 150);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      const tag = t?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      let dir: FnDir | null = null;
      if (k === 'arrowup' || k === 'w') dir = 'up';
      else if (k === 'arrowdown' || k === 's') dir = 'down';
      else if (k === 'arrowleft' || k === 'a') dir = 'left';
      else if (k === 'arrowright' || k === 'd') dir = 'right';
      if (dir) {
        e.preventDefault();
        handlersRef.current.move(dir);
      } else if (k === 'enter' || k === ' ') {
        if (tag === 'BUTTON' && !rootRef.current?.contains(t)) return;
        e.preventDefault();
        handlersRef.current.activate();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const tabPos = FN_TAB.indexOf(focus);
  const dpad = (label: string, dir: FnDir | 'a', gridArea: string) => (
    <button
      key={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => (dir === 'a' ? handlersRef.current.activate() : handlersRef.current.move(dir))}
      style={{ ...(dir === 'a' ? labBtnAccent(TEAL) : LAB_BTN), gridArea, width: 46, height: 46, padding: 0, fontSize: 14 }}
    >
      {label}
    </button>
  );

  const arrowEdges: React.ReactNode[] = [];
  if (xray) {
    if (enabled) {
      FN_CELLS.forEach((a, i) => {
        FN_DIRS.forEach((d) => {
          const e = spatialNeighbor(i, d, false);
          if (!e || i === focus) return;
          const b = FN_CELLS[e.to];
          const [dx, dy] = FN_VEC[d];
          const ox = dy !== 0 ? 4 : 0;
          const oy = dx !== 0 ? 4 : 0;
          const x1 = fnCx(a) + ox;
          const y1 = fnCy(a) + oy;
          const x2 = x1 + (fnCx(b) + ox - x1) * 0.65;
          const y2 = y1 + (fnCy(b) + oy - y1) * 0.65;
          arrowEdges.push(
            <line key={`f-${i}-${d}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#5eead4" strokeOpacity={0.28} strokeWidth={1} markerEnd="url(#fn-arrow-faint)" />
          );
        });
      });
      FN_DIRS.forEach((d) => {
        const e = spatialNeighbor(focus, d, wrap);
        if (!e) return;
        const a = FN_CELLS[focus];
        const b = FN_CELLS[e.to];
        arrowEdges.push(
          <g key={`h-${d}`}>
            <line
              x1={fnCx(a)}
              y1={fnCy(a)}
              x2={fnCx(b)}
              y2={fnCy(b)}
              stroke={e.wrapped ? WARN_AMBER : TEAL}
              strokeWidth={2}
              strokeDasharray={e.wrapped ? '5 4' : undefined}
              markerEnd={e.wrapped ? 'url(#fn-arrow-wrap)' : 'url(#fn-arrow-hot)'}
            />
            <text x={(fnCx(a) + fnCx(b)) / 2 + 4} y={(fnCy(a) + fnCy(b)) / 2 - 4} fill="#fff" fontSize={10} fontFamily="var(--font-mono)">
              {e.score.toFixed(1)}
            </text>
          </g>
        );
      });
    } else {
      for (let p = 0; p < FN_TAB.length - 1; p++) {
        const a = FN_CELLS[FN_TAB[p]];
        const b = FN_CELLS[FN_TAB[p + 1]];
        const hot = FN_TAB[p] === focus || FN_TAB[p + 1] === focus;
        arrowEdges.push(
          <line
            key={`t-${p}`}
            x1={fnCx(a)}
            y1={fnCy(a)}
            x2={fnCx(b)}
            y2={fnCy(b)}
            stroke={WARN_RED}
            strokeOpacity={hot ? 1 : 0.35}
            strokeWidth={hot ? 2 : 1}
            markerEnd="url(#fn-arrow-bad)"
          />
        );
      }
    }
  }

  return (
    <div className="uinet-lab-panel" ref={rootRef} tabIndex={-1} style={{ outline: 'none' }} onMouseDown={() => rootRef.current?.focus()}>
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: TEAL }}>SCENE · FOCUS &amp; NAV</div>
          <h2 className="uinet-lab-title">PAUSE MENU INVENTORY</h2>
          <p className="uinet-lab-hint">
            Arrow keys / WASD to move, Enter / Space to equip — compare broken 1D tab order (OFF) vs. spatial 2D focus (ON)
          </p>
        </div>
        <div style={LAB_STATS}>
          <span>FOCUS: <strong style={WHITE}>({cell.col},{cell.row}) {cell.label}</strong></span>
          <span>NAV: <strong style={{ color: enabled ? TEAL : WARN_RED }}>{enabled ? 'Spatial 2D' : 'Broken 1D'}</strong></span>
          <span>INPUTS: <strong style={WHITE}>{inputs}</strong></span>
          {!enabled && <span>DEAD ENDS: <strong style={WHITE}>{deadEnds}</strong></span>}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ ...LAB_CARD, padding: 20 }}>
          <div style={{ position: 'relative', width: FN_W, height: FN_H }}>
            {FN_CELLS.map((c, i) => (
              <div
                key={c.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setFocus(i);
                  setInputs((n) => n + 1);
                }}
                style={{
                  position: 'absolute',
                  left: fnLeft(c),
                  top: fnTop(c),
                  width: fnWidth(c),
                  height: fnHeight(c),
                  background: equipped[c.id] ? '#1d2a12' : '#1c1c24',
                  border: `1.5px solid ${equipped[c.id] ? LIME : '#3a3a4a'}`,
                  borderRadius: 0,
                  padding: 6,
                  cursor: 'pointer',
                  fontFamily: 'var(--font-mono)',
                  color: '#d9d9e2',
                  userSelect: 'none',
                }}
              >
                <div style={{ fontSize: 18, fontWeight: 700, color: equipped[c.id] ? LIME : '#9896a0' }}>{c.code}</div>
                <div style={{ fontSize: 10, color: 'var(--ink-muted)' }}>{c.label}</div>
                {equipped[c.id] && (
                  <div style={{ position: 'absolute', right: 5, top: 5, width: 8, height: 8, background: LIME }} />
                )}
                {xray && !enabled && (
                  <div style={{ position: 'absolute', right: 4, bottom: 3, fontSize: 9, color: WARN_RED }}>tab {FN_TAB.indexOf(i)}</div>
                )}
              </div>
            ))}

            {enabled && (
              <div
                style={{
                  position: 'absolute',
                  left: fnLeft(cell) - ring - 1,
                  top: fnTop(cell) - ring - 1,
                  width: fnWidth(cell) + (ring + 1) * 2,
                  height: fnHeight(cell) + (ring + 1) * 2,
                  boxSizing: 'border-box',
                  border: `${ring}px solid ${pressed ? '#ffffff' : TEAL}`,
                  borderRadius: 0,
                  background: pressed ? 'rgba(20, 184, 166, 0.28)' : 'transparent',
                  boxShadow: `0 0 ${ring * 5}px ${TEAL}, inset 0 0 ${ring * 3}px rgba(20, 184, 166, 0.35)`,
                  transform: pressed ? 'scale(0.96)' : 'scale(1)',
                  transition: 'left 110ms ease-out, top 110ms ease-out, width 110ms ease-out, height 110ms ease-out, transform 80ms',
                  pointerEvents: 'none',
                }}
              />
            )}

            {xray && (
              <svg width={FN_W} height={FN_H} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', overflow: 'visible' }}>
                <defs>
                  {(
                    [
                      ['faint', '#5eead4'],
                      ['hot', TEAL],
                      ['wrap', WARN_AMBER],
                      ['bad', WARN_RED],
                    ] as const
                  ).map(([id, color]) => (
                    <marker key={id} id={`fn-arrow-${id}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                      <path d="M0,0 L8,4 L0,8 z" fill={color} />
                    </marker>
                  ))}
                </defs>
                {arrowEdges}
              </svg>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 220 }}>
          <div style={LAB_TAG}>D-PAD</div>
          <div
            style={{
              display: 'grid',
              gridTemplateAreas: '". up ." "left a right" ". down ."',
              gridTemplateColumns: 'repeat(3, 46px)',
              gridTemplateRows: 'repeat(3, 46px)',
              gap: 4,
            }}
          >
            {dpad('↑', 'up', 'up')}
            {dpad('←', 'left', 'left')}
            {dpad('A', 'a', 'a')}
            {dpad('→', 'right', 'right')}
            {dpad('↓', 'down', 'down')}
          </div>
          <button style={labBtnAccent(TEAL, wrap && enabled)} onMouseDown={(e) => e.preventDefault()} onClick={() => setWrap((w) => !w)}>
            EDGE WRAP: {wrap ? 'ON' : 'OFF'}
          </button>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-muted)', maxWidth: 240 }}>{status}</div>

          {xray && (
            <div style={{ ...LAB_CARD, padding: 10, fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--ink-muted)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ color: '#fff' }}>
                ACTIVE ({cell.col},{cell.row}) {enabled ? '' : `· tab idx ${tabPos}/${FN_TAB.length - 1}`}
              </div>
              {enabled
                ? FN_DIRS.map((d) => {
                    const e = spatialNeighbor(focus, d, wrap);
                    if (!e) return <div key={d}>{FN_ARROW[d]} dead end</div>;
                    const b = FN_CELLS[e.to];
                    return (
                      <div key={d} style={{ color: e.wrapped ? WARN_AMBER : TEAL }}>
                        {FN_ARROW[d]} {b.label} ({b.col},{b.row}) d={e.primary.toFixed(1)}+2×{e.perp.toFixed(1)}={e.score.toFixed(1)}
                        {e.wrapped ? ' wrap' : ''}
                      </div>
                    );
                  })
                : (
                  <>
                    <div style={{ color: WARN_RED }}>
                      next → {tabPos < FN_TAB.length - 1 ? `${FN_CELLS[FN_TAB[tabPos + 1]].label} (${FN_CELLS[FN_TAB[tabPos + 1]].col},${FN_CELLS[FN_TAB[tabPos + 1]].row})` : 'dead end'}
                    </div>
                    <div style={{ color: WARN_RED }}>
                      prev ← {tabPos > 0 ? `${FN_CELLS[FN_TAB[tabPos - 1]].label} (${FN_CELLS[FN_TAB[tabPos - 1]].col},${FN_CELLS[FN_TAB[tabPos - 1]].row})` : 'dead end'}
                    </div>
                  </>
                )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


/* ============================================================================
   WAVE 4 SHARED
   ============================================================================ */
const NET_CYAN = '#06B6D4';
const NET_PANEL = '#131318';
const NET_PANEL_2 = '#1C1C24';
const NET_BG = '#09090C';
const NET_LINE = '#3a3a4a';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/* ============================================================================
   LAB 16: TICK RATE (Server only simulates + judges shots on discrete ticks)
   ============================================================================ */
const TickRateLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hz = params.hz ?? 64;
  const propsRef = useRef({ enabled, hz, xray, onReadout });
  propsRef.current = { enabled, hz, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const HALF = 20;
    interface Snap {
      t: number;
      x: number;
      y: number;
    }
    interface TShot {
      t: number;
      x: number;
      y: number;
      done: boolean;
      hit: boolean;
      doneT: number;
      tx: number;
      ty: number;
    }
    const snaps: Snap[] = [];
    const pulses: number[] = [];
    let shots: TShot[] = [];
    const stats = { shots: 0, hits: 0, delaySum: 0, resolved: 0 };
    let nextTick = -1;
    let lastTick = 0;
    let tickNo = 0;
    let server = { x: -999, y: -999 };
    const start = performance.now();

    canvas.style.cursor = 'crosshair';
    canvas.style.touchAction = 'none';
    const onPointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      shots.push({
        t: performance.now(),
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        done: false,
        hit: false,
        doneT: 0,
        tx: 0,
        ty: 0,
      });
      stats.shots += 1;
      soundEngine.playKnobTick(0.9);
    };
    canvas.addEventListener('pointerdown', onPointerDown);

    // Fast strafing target (peak ≈ 900 px/s)
    const truePos = (sec: number, w: number, h: number) => {
      const amp = Math.min(w * 0.4, 340);
      return {
        x: w / 2 + amp * (0.7 * Math.sin(2.3 * sec) + 0.3 * Math.sin(4.1 * sec + 1)),
        y: h / 2 + 10 + 60 * Math.sin(1.7 * sec + 0.5),
      };
    };

    let rafId = 0;
    let frame = 0;
    const loop = (now: number) => {
      const { enabled: on, hz: chosen, xray: xOn, onReadout: report } = propsRef.current;
      const effHz = on ? chosen : 10;
      const interval = 1000 / effHz;
      const { w, h } = netPrep(canvas, ctx);

      if (nextTick < 0) nextTick = now;
      if (now - nextTick > 300) nextTick = now; // tab was hidden: resync
      while (nextTick <= now) {
        const tp = truePos((nextTick - start) / 1000, w, h);
        for (const s of shots) {
          if (!s.done && s.t <= nextTick) {
            s.done = true;
            s.doneT = nextTick;
            s.tx = tp.x;
            s.ty = tp.y;
            s.hit = Math.abs(s.x - tp.x) <= HALF && Math.abs(s.y - tp.y) <= HALF;
            stats.resolved += 1;
            stats.delaySum += nextTick - s.t;
            if (s.hit) {
              stats.hits += 1;
              soundEngine.playJump(1.3, 0.6);
            }
          }
        }
        server = tp;
        snaps.push({ t: nextTick, x: tp.x, y: tp.y });
        pulses.push(nextTick);
        lastTick = nextTick;
        tickNo += 1;
        nextTick += interval;
      }
      while (snaps.length && snaps[0].t < now - 900) snaps.shift();
      while (pulses.length && pulses[0] < now - 700) pulses.shift();
      shots = shots.filter((s) => !s.done || now - s.doneT < 1400);

      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · TICK RATE',
        'STRAFING TARGET RANGE',
        'Click the target where you see it — the server only judges the shot on its next tick'
      );

      const accent = on ? NET_CYAN : '#f45b7a';
      ctx.fillStyle = accent;
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillText(
        on
          ? `SERVER ${effHz}Hz · ${interval.toFixed(1)}ms TICKS`
          : 'SERVER LOCKED 10Hz · 100ms TICKS',
        18,
        100
      );

      if (xOn) {
        // Discrete snapshot ghost trail
        for (const s of snaps) {
          const a = clamp01(1 - (now - s.t) / 700);
          ctx.fillStyle = `rgba(245,184,46,${0.15 + a * 0.7})`;
          ctx.fillRect(s.x - 2.5, s.y - 2.5, 5, 5);
        }
        // Continuous truth the server is sampling
        const tp = truePos((now - start) / 1000, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tp.x - HALF, tp.y - HALF, HALF * 2, HALF * 2);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.fillText('TRUE POSITION (between ticks)', tp.x - 70, tp.y - HALF - 8);
        ctx.fillStyle = '#f5b82e';
        ctx.fillText(`GAP ${Math.round(Math.hypot(tp.x - server.x, tp.y - server.y))}px`, server.x - 22, server.y + HALF + 14);
      }

      // The target as the client sees it: last server snapshot
      ctx.fillStyle = on ? NET_CYAN : '#9896a0';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.fillRect(server.x - HALF, server.y - HALF, HALF * 2, HALF * 2);
      ctx.strokeRect(server.x - HALF, server.y - HALF, HALF * 2, HALF * 2);
      ctx.fillStyle = NET_BG;
      ctx.fillRect(server.x - 12, server.y - 4, 24, 8);
      ctx.fillStyle = '#f45b7a';
      ctx.fillRect(server.x - 4, server.y - 3, 8, 6);

      // Shots
      for (const s of shots) {
        if (!s.done) {
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(s.x - 7, s.y);
          ctx.lineTo(s.x + 7, s.y);
          ctx.moveTo(s.x, s.y - 7);
          ctx.lineTo(s.x, s.y + 7);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.font = '500 9px "JetBrains Mono", monospace';
          ctx.fillText('…awaiting tick', s.x + 10, s.y - 8);
          continue;
        }
        const age = now - s.doneT;
        const a = clamp01(1 - age / 1300);
        if (xOn) {
          ctx.strokeStyle = `rgba(245,184,46,${a})`;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(s.tx - HALF, s.ty - HALF, HALF * 2, HALF * 2);
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.tx, s.ty);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        const col = s.hit ? '52,211,153' : '244,91,122';
        if (s.hit) {
          const r = 8 + Math.min(1, age / 200) * 20;
          ctx.strokeStyle = `rgba(${col},${a})`;
          ctx.lineWidth = 3;
          ctx.strokeRect(s.x - r, s.y - r, r * 2, r * 2);
        } else {
          ctx.strokeStyle = `rgba(${col},${a})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(s.x - 9, s.y - 9);
          ctx.lineTo(s.x + 9, s.y + 9);
          ctx.moveTo(s.x + 9, s.y - 9);
          ctx.lineTo(s.x - 9, s.y + 9);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(${col},${a})`;
        ctx.font = '700 14px "Chakra Petch", sans-serif';
        ctx.fillText(
          `${s.hit ? 'HIT' : 'MISS'} · +${Math.round(s.doneT - s.t)}ms`,
          s.x + 14,
          s.y - 14 - age * 0.01
        );
      }

      // X-Ray: live tick-pulse waveform
      if (xOn) {
        const bx = 18;
        const bw = w - 36;
        const by = h - 64;
        const bh = 26;
        ctx.fillStyle = NET_PANEL;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = NET_LINE;
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, bw, bh);
        const WIN = 600;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (const t of pulses) {
          const px = bx + bw - ((now - t) / WIN) * bw;
          if (px < bx) continue;
          ctx.moveTo(px, by + bh - 3);
          ctx.lineTo(px, by + 3);
        }
        ctx.stroke();
        // phase bar toward next tick
        ctx.fillStyle = 'rgba(245,184,46,0.85)';
        ctx.fillRect(bx, by + bh + 3, bw * clamp01((now - lastTick) / interval), 3);
        ctx.fillStyle = 'rgba(220,218,226,0.7)';
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillText(`TICK #${tickNo} · LAST ${WIN}ms`, bx + 4, by - 5);
      }

      const avgDelay = stats.resolved > 0 ? stats.delaySum / stats.resolved : 0;
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(
        `TICK ${effHz}Hz   INTERVAL ${interval.toFixed(1)}ms   HITS ${stats.hits}/${stats.shots}`,
        18,
        h - 16
      );
      ctx.fillStyle = avgDelay > 30 ? '#f45b7a' : '#34d399';
      ctx.fillText(`AVG SHOT DELAY ${avgDelay.toFixed(1)}ms`, Math.min(w - 220, 18 + 470), h - 16);

      frame += 1;
      if (frame % 6 === 0) {
        report(
          `${effHz}Hz · ${interval.toFixed(1)}ms · HITS ${stats.hits}/${stats.shots}`
        );
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 17: EXTRAPOLATION / DEAD RECKONING (p + v·dt + ½·a·dt² with error blending)
   ============================================================================ */
const DeadReckoningLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dropoutRef = useRef(0);
  const interval = params.interval ?? 220;
  const propsRef = useRef({ enabled, interval, xray, onReadout });
  propsRef.current = { enabled, interval, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    interface KState {
      x: number;
      y: number;
      vx: number;
      vy: number;
      ax: number;
      ay: number;
    }
    interface Pkt {
      seq: number;
      sentT: number;
      arriveT: number;
      lost: boolean;
      s: KState;
    }
    interface Mark {
      x: number;
      y: number;
      t: number;
      lost: boolean;
    }
    const start = performance.now();
    dropoutRef.current = 0;
    let layout = { cx: 400, cy: 300, A: 300, B: 100 };
    const truth = (now: number): KState => {
      const t = (now - start) / 1000;
      const wx = 1.6;
      const wy = 2.5;
      const { cx, cy, A, B } = layout;
      return {
        x: cx + A * Math.sin(wx * t),
        y: cy + B * Math.sin(wy * t + 0.8),
        vx: A * wx * Math.cos(wx * t),
        vy: B * wy * Math.cos(wy * t + 0.8),
        ax: -A * wx * wx * Math.sin(wx * t),
        ay: -B * wy * wy * Math.sin(wy * t + 0.8),
      };
    };
    const MAX_DT = 1.2;
    const extrap = (p: Pkt, now: number) => {
      const dt = Math.min(MAX_DT, Math.max(0, (now - p.sentT) / 1000));
      return {
        x: p.s.x + p.s.vx * dt + 0.5 * p.s.ax * dt * dt,
        y: p.s.y + p.s.vy * dt + 0.5 * p.s.ay * dt * dt,
        vx: p.s.vx + p.s.ax * dt,
        vy: p.s.vy + p.s.ay * dt,
      };
    };

    let seq = 0;
    let nextSend = start;
    const inflight: Pkt[] = [];
    let latest: Pkt | null = null;
    let offX = 0;
    let offY = 0;
    let lostCount = 0;
    let lastJump = 0;
    let jumpFlash = -9999;
    const marks: Mark[] = [];
    const trail: { x: number; y: number; jump: boolean }[] = [];
    let prev = start;
    let rafId = 0;
    let frame = 0;
    let dispX = 0;
    let dispY = 0;
    let errPx = 0;

    const loop = (now: number) => {
      const { enabled: on, interval: ivl, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      layout = {
        cx: w / 2,
        cy: h / 2 + 28,
        A: Math.min(w * 0.38, 330),
        B: Math.min(h * 0.24, 110),
      };
      const dtFrame = Math.min(0.05, Math.max(0, (now - prev) / 1000));
      prev = now;

      const down = dropoutRef.current > now;

      // Sender: a full kinematic state packet every `interval` ms
      if (now - nextSend > 600) nextSend = now;
      while (nextSend <= now) {
        const s = truth(nextSend);
        const lat = 70 + netHash01(seq * 7 + 3) * 50;
        const dropped = dropoutRef.current > nextSend || netHash01(seq * 13 + 5) < 0.05;
        inflight.push({ seq, sentT: nextSend, arriveT: nextSend + lat, lost: dropped, s });
        seq += 1;
        nextSend += ivl;
      }

      // Receiver
      for (let i = inflight.length - 1; i >= 0; i--) {
        const p = inflight[i];
        if (p.arriveT > now) continue;
        inflight.splice(i, 1);
        if (p.lost) {
          lostCount += 1;
          marks.push({ x: p.s.x, y: p.s.y, t: now, lost: true });
          continue;
        }
        if (latest && p.seq < latest.seq) continue; // stale reorder
        if (latest) {
          const oldPred = extrap(latest, now);
          const newPred = extrap(p, now);
          offX += oldPred.x - newPred.x;
          offY += oldPred.y - newPred.y;
          lastJump = Math.hypot(p.s.x - latest.s.x, p.s.y - latest.s.y);
          if (!on) jumpFlash = now;
        }
        latest = p;
        marks.push({ x: p.s.x, y: p.s.y, t: now, lost: false });
      }
      if (!latest) {
        const s0 = truth(start);
        latest = { seq: -1, sentT: start, arriveT: start, lost: false, s: s0 };
      }
      while (marks.length && marks[0].t < now - 1600) marks.shift();

      offX *= Math.exp(-9 * dtFrame);
      offY *= Math.exp(-9 * dtFrame);

      const pred = extrap(latest, now);
      if (on) {
        dispX = pred.x + offX;
        dispY = pred.y + offY;
      } else {
        dispX = latest.s.x;
        dispY = latest.s.y;
      }
      const tr = truth(now);
      errPx = Math.hypot(dispX - tr.x, dispY - tr.y);
      const ageMs = Math.max(0, now - latest.sentT);

      const last = trail[trail.length - 1];
      trail.push({
        x: dispX,
        y: dispY,
        jump: !!last && Math.hypot(dispX - last.x, dispY - last.y) > 45,
      });
      if (trail.length > 50) trail.shift();

      // -------------------------------------------------------------- render
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · DEAD RECKONING',
        'REMOTE RACING CRAFT',
        'The craft only reports its state in periodic packets — what does the gap between them look like?'
      );
      const accent = on ? NET_CYAN : '#f45b7a';
      ctx.fillStyle = accent;
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillText(
        on
          ? 'DEAD RECKONING ON · p + v·dt + ½·a·dt²'
          : 'EXTRAPOLATION OFF · FREEZE UNTIL NEXT PACKET',
        18,
        100
      );
      if (down) {
        ctx.fillStyle = '#f45b7a';
        ctx.font = '700 13px "Chakra Petch", sans-serif';
        ctx.fillText(`LINK DOWN — ${Math.max(0, (dropoutRef.current - now) / 1000).toFixed(1)}s`, 18, 122);
      }

      // Racing line
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const tt = (i / 160) * Math.PI * 2;
        const px = layout.cx + layout.A * Math.sin(tt);
        const py = layout.cy + layout.B * Math.sin((2.5 / 1.6) * tt + 0.8);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Display trail (jump segments flash red)
      ctx.lineWidth = 2.5;
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1];
        const b = trail[i];
        const al = i / trail.length;
        ctx.strokeStyle = b.jump ? `rgba(244,91,122,${0.35 + al * 0.6})` : `rgba(6,182,212,${al * 0.55})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      if (xOn) {
        // Packet markers
        for (const m of marks) {
          const a = clamp01(1 - (now - m.t) / 1600);
          if (m.lost) {
            ctx.strokeStyle = `rgba(244,91,122,${a})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(m.x - 6, m.y - 6);
            ctx.lineTo(m.x + 6, m.y + 6);
            ctx.moveTo(m.x + 6, m.y - 6);
            ctx.lineTo(m.x - 6, m.y + 6);
            ctx.stroke();
          } else {
            ctx.fillStyle = `rgba(52,211,153,${a})`;
            ctx.fillRect(m.x - 3, m.y - 3, 6, 6);
          }
        }
        // Prediction path + growing uncertainty cone from last packet
        const dtAge = Math.min(MAX_DT, ageMs / 1000);
        ctx.strokeStyle = 'rgba(245,184,46,0.75)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        const steps = 24;
        for (let i = 0; i <= steps; i++) {
          const dt = (dtAge * i) / steps;
          const px = latest.s.x + latest.s.vx * dt + 0.5 * latest.s.ax * dt * dt;
          const py = latest.s.y + latest.s.vy * dt + 0.5 * latest.s.ay * dt * dt;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        const cone = 8 + 55 * dtAge * dtAge;
        ctx.fillStyle = 'rgba(245,184,46,0.12)';
        ctx.strokeStyle = 'rgba(245,184,46,0.5)';
        ctx.beginPath();
        ctx.arc(pred.x, pred.y, cone, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // velocity vector at the packet
        ctx.strokeStyle = '#f5b82e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(latest.s.x, latest.s.y);
        ctx.lineTo(latest.s.x + latest.s.vx * 0.25, latest.s.y + latest.s.vy * 0.25);
        ctx.stroke();
        ctx.fillStyle = '#f5b82e';
        ctx.fillRect(latest.s.x - 4, latest.s.y - 4, 8, 8);
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.fillText('LAST PACKET (p, v, a)', latest.s.x + 8, latest.s.y - 8);
        ctx.fillText(`AGE ${Math.round(ageMs)}ms`, pred.x + cone + 6, pred.y);

        // True authoritative ghost
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tr.x - 12, tr.y - 12, 24, 24);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fillText('TRUE', tr.x + 16, tr.y - 14);
        // Error-correction tether
        ctx.strokeStyle = on ? '#34d399' : '#f45b7a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(dispX, dispY);
        ctx.lineTo(tr.x, tr.y);
        ctx.stroke();
        ctx.fillStyle = on ? '#34d399' : '#f45b7a';
        ctx.fillText(`ERR ${Math.round(errPx)}px`, (dispX + tr.x) / 2 + 8, (dispY + tr.y) / 2);
      }

      // The craft as the client renders it
      const hvx = on ? pred.vx : latest.s.vx;
      const hvy = on ? pred.vy : latest.s.vy;
      const ang = Math.atan2(hvy, hvx);
      ctx.save();
      ctx.translate(dispX, dispY);
      ctx.rotate(ang);
      ctx.fillStyle = on ? NET_CYAN : '#9896a0';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-12, 10);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-12, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      if (!on && now - jumpFlash < 400) {
        ctx.strokeStyle = `rgba(244,91,122,${1 - (now - jumpFlash) / 400})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(dispX - 24, dispY - 24, 48, 48);
        ctx.fillStyle = '#f45b7a';
        ctx.font = '700 13px "Chakra Petch", sans-serif';
        ctx.fillText(`TELEPORT ${Math.round(lastJump)}px`, dispX + 28, dispY - 24);
      }

      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(
        `AGE ${Math.round(ageMs)}ms   ERROR ${Math.round(errPx)}px   LOST ${lostCount}   INTERVAL ${Math.round(ivl)}ms`,
        18,
        h - 16
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(`AGE ${Math.round(ageMs)}ms · ERR ${Math.round(errPx)}px · LOST ${lostCount}`);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [resetSignal]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas ref={canvasRef} className="stage-canvas" />
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          dropoutRef.current = performance.now() + 1500;
          soundEngine.playPresetSnap();
        }}
        style={{
          ...labBtnAccent(NET_CYAN),
          position: 'absolute',
          top: 18,
          right: 18,
          zIndex: 2,
        }}
      >
        TRIGGER PACKET DROPOUT
      </button>
    </div>
  );
};

/* ============================================================================
   LAB 18: INSTANT FEEDBACK (<16ms multi-cue micro-feedback vs. silent delayed flip)
   ============================================================================ */
interface IfSkill {
  key: string;
  name: string;
  icon: string;
  cd: number;
  dmg: number;
  color: string;
}

const IF_SKILLS: IfSkill[] = [
  { key: '1', name: 'Slash', icon: '⚔', cd: 900, dmg: 120, color: '#F87171' },
  { key: '2', name: 'Fireball', icon: '✹', cd: 1400, dmg: 210, color: '#F5B82E' },
  { key: '3', name: 'Frost', icon: '❄', cd: 2000, dmg: 160, color: '#38BDF8' },
  { key: '4', name: 'Smite', icon: '⚡', cd: 2800, dmg: 340, color: '#84CC16' },
];

const IF_MAX_HP = 1500;

interface IfFloat {
  id: number;
  t: number;
  x: number;
  dmg: number;
  crit: boolean;
  color: string;
}

const InstantFeedbackLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const delay = params.delay ?? 280;
  const propsRef = useRef({ enabled, delay, xray, onReadout });
  propsRef.current = { enabled, delay, xray, onReadout };

  const [combo, setCombo] = useState(false);
  const comboRef = useRef(false);
  comboRef.current = combo;
  const [hover, setHover] = useState(-1);
  const [now, setNow] = useState(0);
  const [, setVersion] = useState(0);

  const simRef = useRef({
    cdStart: [0, 0, 0, 0],
    cdEnd: [0, 0, 0, 0],
    pressedAt: [-9999, -9999, -9999, -9999],
    denyAt: [-9999, -9999, -9999, -9999],
    pending: [false, false, false, false],
    hp: IF_MAX_HP,
    ghostHp: IF_MAX_HP,
    floats: [] as IfFloat[],
    inputs: 0,
    lastResp: null as number | null,
    resps: [] as number[],
    uid: 0,
  });
  const timersRef = useRef<Set<number>>(new Set());

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current.clear();
  };
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
  };

  const record = (resp: number) => {
    const s = simRef.current;
    s.lastResp = resp;
    s.resps = [...s.resps.slice(-7), resp];
  };

  const applyDamage = (i: number, t: number, showNumber: boolean) => {
    const s = simRef.current;
    const sk = IF_SKILLS[i];
    const crit = Math.random() < 0.2;
    const dmg = Math.round(sk.dmg * (comboRef.current ? 0.45 : 1) * (crit ? 1.6 : 1));
    s.hp = Math.max(0, s.hp - dmg);
    if (showNumber) {
      s.uid += 1;
      s.floats.push({ id: s.uid, t, x: 18 + Math.random() * 64, dmg, crit, color: sk.color });
    }
    if (s.hp <= 0) {
      later(() => {
        s.hp = IF_MAX_HP;
        s.ghostHp = IF_MAX_HP;
        setVersion((v) => v + 1);
      }, 700);
    }
  };

  const fire = (i: number) => {
    const s = simRef.current;
    const on = propsRef.current.enabled;
    const t0 = performance.now();
    if (s.pending[i]) return; // OFF: silently swallowed while the delayed flip is pending
    if (s.cdEnd[i] > t0) {
      if (on) s.denyAt[i] = t0;
      return;
    }
    s.inputs += 1;
    const cd = IF_SKILLS[i].cd * (comboRef.current ? 0.4 : 1);
    if (on) {
      s.cdStart[i] = t0;
      s.cdEnd[i] = t0 + cd;
      s.pressedAt[i] = t0;
      applyDamage(i, t0, true);
      soundEngine.playKnobTick(0.25 + i * 0.2);
      // Measure the real input → next painted frame time
      window.requestAnimationFrame(() => record(Math.max(1, performance.now() - t0)));
    } else {
      s.pending[i] = true;
      later(() => {
        s.pending[i] = false;
        const t = performance.now();
        s.cdStart[i] = t;
        s.cdEnd[i] = t + cd;
        applyDamage(i, t, false);
        record(t - t0);
      }, propsRef.current.delay);
    }
  };
  const fireRef = useRef(fire);
  fireRef.current = fire;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx >= 0) fireRef.current(idx);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    clearTimers();
    const s = simRef.current;
    s.cdStart = [0, 0, 0, 0];
    s.cdEnd = [0, 0, 0, 0];
    s.pressedAt = [-9999, -9999, -9999, -9999];
    s.denyAt = [-9999, -9999, -9999, -9999];
    s.pending = [false, false, false, false];
    s.hp = IF_MAX_HP;
    s.ghostHp = IF_MAX_HP;
    s.floats = [];
    s.inputs = 0;
    s.lastResp = null;
    s.resps = [];
    setVersion((v) => v + 1);
    return () => clearTimers();
  }, [resetSignal]);

  useEffect(() => {
    let rafId = 0;
    let frame = 0;
    let prev = performance.now();
    const loop = (t: number) => {
      const s = simRef.current;
      const dt = Math.min(0.05, Math.max(0, (t - prev) / 1000));
      prev = t;
      s.ghostHp += (s.hp - s.ghostHp) * (1 - Math.exp(-3.5 * dt));
      s.floats = s.floats.filter((f) => t - f.t < 900);
      setNow(t);
      frame += 1;
      if (frame % 6 === 0) {
        const p = propsRef.current;
        let cues = 0;
        if (p.enabled) {
          for (let i = 0; i < 4; i++) {
            if (t - s.pressedAt[i] < 120) cues += 1;
            if (t - s.pressedAt[i] < 420) cues += 1;
            if (s.cdEnd[i] > t) cues += 1;
          }
          cues += s.floats.length;
        }
        p.onReadout(
          `RESPONSE ${s.lastResp !== null ? `${Math.round(s.lastResp)}ms` : '—'} · INPUTS ${s.inputs} · CUES ${cues}`
        );
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const s = simRef.current;
  const t = now || performance.now();
  let cues = 0;
  if (enabled) {
    for (let i = 0; i < 4; i++) {
      if (t - s.pressedAt[i] < 120) cues += 1;
      if (t - s.pressedAt[i] < 420) cues += 1;
      if (s.cdEnd[i] > t) cues += 1;
    }
    cues += s.floats.length;
  }
  const METER_MAX = 650;
  const mpct = (ms: number) => `${Math.min(100, (ms / METER_MAX) * 100)}%`;
  const respColor = s.lastResp === null ? '#fff' : s.lastResp <= 16.7 ? LIME : s.lastResp <= 100 ? WARN_AMBER : WARN_RED;

  return (
    <div className="uinet-lab-panel">
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: LIME }}>SCENE · INSTANT FEEDBACK</div>
          <h2 className="uinet-lab-title">ABILITY HOTBAR</h2>
          <p className="uinet-lab-hint">
            Press 1–4 or click a skill. OFF: nothing happens for {Math.round(delay)}ms. ON: the press answers inside one frame.
          </p>
        </div>
        <div style={LAB_STATS}>
          <span>VISUAL RESPONSE: <strong style={{ color: respColor }}>{s.lastResp !== null ? `${Math.round(s.lastResp)}ms` : '—'}</strong></span>
          <span>INPUTS: <strong style={WHITE}>{s.inputs}</strong></span>
          <span>CUES: <strong style={WHITE}>{cues}</strong></span>
        </div>
      </div>

      {/* Target dummy */}
      <div style={{ ...LAB_CARD, position: 'relative', overflow: 'hidden', minHeight: 132 }}>
        <div style={LAB_TAG}>TRAINING GOLEM · {Math.round(s.hp)} / {IF_MAX_HP} HP</div>
        <div style={{ position: 'relative', height: 22, marginTop: 10, background: NET_BG, border: `1.5px solid ${NET_LINE}` }}>
          {enabled && (
            <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${(s.ghostHp / IF_MAX_HP) * 100}%`, background: 'rgba(255,255,255,0.55)' }} />
          )}
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: `${(s.hp / IF_MAX_HP) * 100}%`,
              background: '#F87171',
            }}
          />
        </div>
        <div style={{ position: 'relative', height: 70 }}>
          <div style={{ position: 'absolute', left: '50%', top: 14, width: 46, height: 46, marginLeft: -23, background: NET_PANEL_2, border: `2px solid ${NET_LINE}` }}>
            <div style={{ position: 'absolute', left: 8, top: 14, width: 8, height: 8, background: '#F87171' }} />
            <div style={{ position: 'absolute', right: 8, top: 14, width: 8, height: 8, background: '#F87171' }} />
          </div>
          {s.floats.map((f) => {
            const age = t - f.t;
            return (
              <div
                key={f.id}
                style={{
                  position: 'absolute',
                  left: `${f.x}%`,
                  top: 30 - age * 0.04,
                  opacity: clamp01(1 - age / 900),
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: f.crit ? 24 : 16,
                  color: f.crit ? '#fff' : f.color,
                  textShadow: `0 0 0 #000, 2px 2px 0 #050507`,
                  pointerEvents: 'none',
                }}
              >
                -{f.dmg}{f.crit ? '!' : ''}
              </div>
            );
          })}
        </div>
      </div>

      {/* Hotbar */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'stretch', flexWrap: 'wrap' }}>
        {IF_SKILLS.map((sk, i) => {
          const sincePress = t - s.pressedAt[i];
          const pressed = enabled && sincePress < 110;
          const ringAge = sincePress;
          const cdLeft = Math.max(0, s.cdEnd[i] - t);
          const cdTotal = Math.max(1, s.cdEnd[i] - s.cdStart[i]);
          const hovered = enabled && hover === i;
          const deny = enabled && t - s.denyAt[i] < 220;
          return (
            <button
              key={sk.key}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(-1)}
              onClick={() => fire(i)}
              style={{
                position: 'relative',
                overflow: 'visible',
                width: 104,
                height: 104,
                borderRadius: 0,
                padding: 0,
                cursor: enabled ? 'pointer' : 'default',
                background: pressed ? sk.color : hovered ? NET_PANEL_2 : NET_PANEL,
                color: pressed ? '#050507' : '#fff',
                border: `2px solid ${pressed || hovered ? sk.color : NET_LINE}`,
                transform: pressed ? 'translateY(4px) scale(0.93)' : hovered ? 'translateY(-2px)' : deny ? `translateX(${Math.sin(t / 18) * 3}px)` : 'none',
                boxShadow: pressed ? 'none' : enabled && hovered ? `0 4px 0 ${sk.color}55` : 'none',
                fontFamily: 'var(--font-display)',
              }}
            >
              <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
                <div style={{ position: 'absolute', top: 6, left: 8, fontFamily: 'var(--font-pixel)', fontSize: 10, color: pressed ? '#050507' : 'var(--ink-muted)' }}>{sk.key}</div>
                <div style={{ position: 'absolute', left: 0, right: 0, top: 22, textAlign: 'center', fontSize: 34, lineHeight: '40px' }}>{sk.icon}</div>
                <div style={{ position: 'absolute', left: 0, right: 0, bottom: 8, textAlign: 'center', fontSize: 12, fontWeight: 700 }}>{sk.name}</div>
                {cdLeft > 0 && (
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: 0,
                      height: enabled ? `${(cdLeft / cdTotal) * 100}%` : '100%',
                      background: 'rgba(5,5,7,0.78)',
                      borderBottom: enabled ? `2px solid ${sk.color}` : 'none',
                    }}
                  />
                )}
                {cdLeft > 0 && (
                  <div style={{ position: 'absolute', left: 0, right: 0, top: 36, textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: 14, color: '#fff' }}>
                    {enabled ? (cdLeft / 1000).toFixed(1) : 'CD'}
                  </div>
                )}
                {deny && <div style={{ position: 'absolute', inset: 0, background: 'rgba(248,113,113,0.25)' }} />}
              </div>
              {enabled && ringAge < 420 && (
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: 104,
                    height: 104,
                    marginLeft: -52,
                    marginTop: -52,
                    border: `3px solid ${sk.color}`,
                    borderRadius: 0,
                    transform: `scale(${0.7 + (ringAge / 420) * 1.1})`,
                    opacity: clamp01(1 - ringAge / 420),
                    pointerEvents: 'none',
                  }}
                />
              )}
            </button>
          );
        })}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, justifyContent: 'center' }}>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setCombo((c) => !c)}
            style={labBtnAccent(LIME, combo)}
          >
            RAPID-FIRE COMBO {combo ? 'ON' : 'OFF'}
          </button>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-muted)', maxWidth: 190 }}>
            Combo cuts every cooldown to 40% and damage to 45% — mash 1–4.
          </div>
        </div>
      </div>

      {xray && (
        <div style={LAB_CARD}>
          <div style={LAB_TAG}>X-RAY · INPUT → PHOTON REACTION METER (0 → {METER_MAX}ms)</div>
          <div style={{ position: 'relative', height: 78, marginTop: 14 }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 30, height: 14, background: NET_PANEL_2, border: `1px solid ${NET_LINE}` }} />
            <div style={{ position: 'absolute', left: 0, top: 30, height: 14, width: mpct(s.lastResp ?? 0), background: respColor, opacity: 0.9 }} />
            {s.resps.map((r, idx) => (
              <div key={idx} style={{ position: 'absolute', left: mpct(r), top: 46, width: 2, height: 8, background: 'rgba(255,255,255,0.55)' }} />
            ))}
            <div style={{ position: 'absolute', left: mpct(16.7), top: 14, bottom: 8, width: 0, borderLeft: `1.5px dashed ${LIME}` }} />
            <div style={{ position: 'absolute', left: mpct(16.7), top: 0, fontFamily: 'var(--font-mono)', fontSize: 10, color: LIME }}>16ms · 1 frame</div>
            <div style={{ position: 'absolute', left: mpct(100), top: 14, bottom: 8, width: 0, borderLeft: `1.5px dashed ${WARN_AMBER}` }} />
            <div style={{ position: 'absolute', left: mpct(100), top: 0, transform: 'translateX(-8%)', fontFamily: 'var(--font-mono)', fontSize: 10, color: WARN_AMBER }}>100ms · instantaneous</div>
            <div style={{ position: 'absolute', left: 0, top: 60, fontFamily: 'var(--font-mono)', fontSize: 10, color: '#fff' }}>INPUT 0ms</div>
            <div style={{ position: 'absolute', right: 0, top: 60, fontFamily: 'var(--font-mono)', fontSize: 10, color: respColor }}>
              PHOTON {s.lastResp !== null ? `${Math.round(s.lastResp)}ms` : '—'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   LAB 19: LOADING MASKING (airlock elevator hides the same asset stream as a hard cut)
   ============================================================================ */
interface LmChunk {
  id: string;
  mb: number;
  s: number;
  e: number;
}

const LM_CHUNKS: LmChunk[] = [
  { id: 'GEOMETRY', mb: 84, s: 0, e: 0.85 },
  { id: 'TEXTURES', mb: 212, s: 0.1, e: 1 },
  { id: 'NAV_MESH', mb: 6, s: 0.3, e: 0.9 },
  { id: 'AUDIO_BANK', mb: 38, s: 0.05, e: 0.7 },
];
const LM_TOTAL_MB = LM_CHUNKS.reduce((a, c) => a + c.mb, 0);

const lmChunkProgress = (f: number): number[] =>
  LM_CHUNKS.map((c) => clamp01((f - c.s) / (c.e - c.s)));
const lmOverall = (f: number): number => {
  const ps = lmChunkProgress(f);
  return LM_CHUNKS.reduce((a, c, i) => a + ps[i] * c.mb, 0) / LM_TOTAL_MB;
};

const LmChunkBars: React.FC<{ f: number }> = ({ f }) => {
  const ps = lmChunkProgress(f);
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {LM_CHUNKS.map((c, i) => (
        <div key={c.id} style={{ display: 'grid', gridTemplateColumns: '92px 1fr 78px', gap: 8, alignItems: 'center', fontFamily: 'var(--font-mono)', fontSize: 10.5, color: '#fff' }}>
          <span>{c.id}</span>
          <div style={{ height: 10, background: NET_PANEL_2, border: `1px solid ${NET_LINE}` }}>
            <div style={{ height: '100%', width: `${ps[i] * 100}%`, background: ps[i] >= 1 ? '#34d399' : LIME }} />
          </div>
          <span style={{ textAlign: 'right', color: 'var(--ink-muted)' }}>
            {(ps[i] * c.mb).toFixed(0)}/{c.mb}MB
          </span>
        </div>
      ))}
    </div>
  );
};

type LmPhase = 'idle' | 'loading' | 'arrived';

const LoadingMaskLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const stream = params.stream ?? 2.4;
  const propsRef = useRef({ enabled, stream, onReadout });
  propsRef.current = { enabled, stream, onReadout };

  const simRef = useRef({
    phase: 'idle' as LmPhase,
    t0: 0,
    streamMs: 2400,
    masked: true,
    px: 0.15,
    py: 0.5,
    breaks: 0,
    arrivedDone: false,
  });
  const [view, setView] = useState({ phase: 'idle' as LmPhase, f: 0, px: 0.15, py: 0.5, masked: true, breaks: 0, el: 0 });
  const enterRef = useRef<() => void>(() => {});

  enterRef.current = () => {
    const s = simRef.current;
    if (s.phase !== 'idle') return;
    s.phase = 'loading';
    s.t0 = performance.now();
    s.streamMs = propsRef.current.stream * 1000;
    s.masked = propsRef.current.enabled;
    if (!s.masked) s.breaks += 1;
    soundEngine.playPresetSnap();
  };

  const returnToHangar = () => {
    const s = simRef.current;
    if (s.phase === 'loading') return;
    s.phase = 'idle';
    s.px = 0.15;
    s.py = 0.5;
  };

  useEffect(() => {
    const s = simRef.current;
    s.phase = 'idle';
    s.px = 0.15;
    s.py = 0.5;
    s.breaks = 0;
  }, [resetSignal]);

  useEffect(() => {
    const keys = attachNetKeys();
    let rafId = 0;
    let prev = performance.now();
    let frame = 0;
    const loop = (t: number) => {
      const s = simRef.current;
      const dt = Math.min(0.05, Math.max(0, (t - prev) / 1000));
      prev = t;
      let f = s.phase === 'arrived' ? 1 : 0;
      let el = 0;
      if (s.phase === 'loading') {
        el = t - s.t0;
        f = clamp01(el / s.streamMs);
        if (f >= 1) {
          s.phase = 'arrived';
          s.px = 0.12;
          s.py = 0.5;
          soundEngine.playJump(1.2, 0.8);
        }
      } else {
        const a = keys.axis();
        s.px = Math.max(0.04, Math.min(0.96, s.px + a.dx * 0.4 * dt));
        s.py = Math.max(0.1, Math.min(0.9, s.py + a.dy * 0.4 * dt));
        // Walking into the airlock door (right edge, middle) enters the vault
        if (s.phase === 'idle' && s.px >= 0.93 && s.py > 0.36 && s.py < 0.64) enterRef.current();
      }
      setView({ phase: s.phase, f, px: s.px, py: s.py, masked: s.masked, breaks: s.breaks, el });
      frame += 1;
      if (frame % 6 === 0) {
        const pct = s.phase === 'loading' ? lmOverall(f) * 100 : s.phase === 'arrived' ? 100 : 0;
        propsRef.current.onReadout(
          `STREAM ${Math.round(pct)}% · BREAKS ${s.breaks} · ${propsRef.current.enabled ? 'AIRLOCK MASK' : 'HARD CUT'}`
        );
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      keys.detach();
    };
  }, []);

  const { phase, f, px, py, masked, breaks, el } = view;
  const pct = phase === 'loading' ? lmOverall(f) * 100 : phase === 'arrived' ? 100 : 0;
  const mode = phase === 'loading' ? masked : enabled;

  const mapBox: React.CSSProperties = {
    position: 'relative',
    width: '100%',
    height: 300,
    background: NET_BG,
    border: `1.5px solid ${NET_LINE}`,
    overflow: 'hidden',
    borderRadius: 0,
  };

  const renderZone = (zone: 'A' | 'B') => (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />
      <div style={{ position: 'absolute', left: 14, top: 10, fontFamily: 'var(--font-pixel)', fontSize: 10, color: LIME }}>
        {zone === 'A' ? 'ZONE A · HANGAR CORRIDOR' : 'ZONE B · VAULT SECTOR 7'}
      </div>
      {zone === 'A' ? (
        <>
          <div style={{ position: 'absolute', left: '8%', top: '25%', width: '22%', height: '12%', background: NET_PANEL_2, border: `1px solid ${NET_LINE}` }} />
          <div style={{ position: 'absolute', left: '40%', top: '68%', width: '26%', height: '14%', background: NET_PANEL_2, border: `1px solid ${NET_LINE}` }} />
          <div style={{ position: 'absolute', left: '46%', top: '22%', width: '10%', height: '16%', background: NET_PANEL_2, border: `1px solid ${NET_LINE}` }} />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => enterRef.current()}
            style={{
              position: 'absolute',
              right: 0,
              top: '36%',
              width: 26,
              height: '28%',
              borderRadius: 0,
              cursor: 'pointer',
              background: phase === 'idle' ? LIME : NET_PANEL_2,
              border: '2px solid #050507',
              color: '#050507',
              fontFamily: 'var(--font-pixel)',
              fontSize: 8,
              writingMode: 'vertical-rl',
              padding: 0,
            }}
          >
            AIRLOCK
          </button>
        </>
      ) : (
        <>
          {[0.22, 0.45, 0.68].map((x) => (
            <div key={x} style={{ position: 'absolute', left: `${x * 100}%`, top: '30%', width: '14%', height: '40%', background: NET_PANEL_2, border: `1px solid ${LIME}66` }}>
              <div style={{ position: 'absolute', left: 6, top: 6, right: 6, height: 4, background: LIME, opacity: 0.6 }} />
            </div>
          ))}
        </>
      )}
      <div
        style={{
          position: 'absolute',
          left: `${px * 100}%`,
          top: `${py * 100}%`,
          width: 14,
          height: 14,
          marginLeft: -7,
          marginTop: -7,
          background: '#fff',
          border: '2px solid #050507',
        }}
      />
    </div>
  );

  const doorCover = f < 0.1 ? f / 0.1 : f > 0.88 ? 1 - (f - 0.88) / 0.12 : 1;
  const floor = Math.min(7, 1 + Math.floor(clamp01((f - 0.1) / 0.78) * 7));

  const renderScene = () => {
    if (phase === 'loading' && !masked) {
      return (
        <div style={{ position: 'absolute', inset: 0, background: '#000', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
          <div style={{ width: 34, height: 34, border: '4px solid #333', borderTopColor: '#fff', borderRadius: '50%', transform: `rotate(${el * 0.4}deg)` }} />
          <div style={{ fontFamily: 'var(--font-pixel)', fontSize: 14, color: '#fff' }}>LOADING... {Math.round(pct)}%</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#777' }}>world frozen · input ignored</div>
        </div>
      );
    }
    if (phase === 'loading' && masked) {
      const outsideZone = f < 0.5 ? 'A' : 'B';
      const pressure = 101 - 100 * clamp01((f - 0.1) / 0.5) + (f > 0.6 ? 100 * clamp01((f - 0.6) / 0.28) * 0.9 : 0);
      const wave: string[] = [];
      for (let i = 0; i <= 40; i++) {
        const x = (i / 40) * 100;
        const y = 50 + 28 * Math.sin(i * 0.5 + el * 0.008) * Math.sin(i * 0.17 + el * 0.003);
        wave.push(`${x},${y}`);
      }
      return (
        <>
          {renderZone(outsideZone)}
          {/* sliding doors */}
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${doorCover * 50}%`, background: '#23232c', borderRight: '3px solid #050507', zIndex: 2 }} />
          <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: `${doorCover * 50}%`, background: '#23232c', borderLeft: '3px solid #050507', zIndex: 2 }} />
          {doorCover >= 0.999 && (
            <div style={{ position: 'absolute', inset: 0, background: '#17171e', zIndex: 3, transform: `translate(${Math.sin(el * 0.05) * 1.2}px, ${Math.sin(el * 0.083) * 1.2}px)` }}>
              {/* moving light strips = descent */}
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 0,
                  bottom: 0,
                  backgroundImage: `repeating-linear-gradient(180deg, transparent 0 46px, ${LIME}33 46px 50px)`,
                  backgroundPositionY: `${(el * 0.35) % 50}px`,
                }}
              />
              <div style={{ position: 'absolute', left: 14, top: 10, fontFamily: 'var(--font-pixel)', fontSize: 10, color: LIME }}>ELEVATOR · DESCENDING</div>
              <div style={{ position: 'absolute', left: '50%', top: 40, transform: 'translateX(-50%)', textAlign: 'center' }}>
                <div style={{ fontFamily: 'var(--font-pixel)', fontSize: 34, color: '#fff' }}>B{floor}</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-muted)' }}>VAULT SECTOR 7</div>
              </div>
              <div style={{ position: 'absolute', left: 18, bottom: 18, width: 170, fontFamily: 'var(--font-mono)', fontSize: 10.5, color: '#fff' }}>
                <div>PRESSURE {pressure.toFixed(1)} kPa</div>
                <div style={{ marginTop: 4, height: 8, background: NET_PANEL_2, border: `1px solid ${NET_LINE}` }}>
                  <div style={{ height: '100%', width: `${clamp01(pressure / 101) * 100}%`, background: WARN_AMBER }} />
                </div>
                <div style={{ marginTop: 6 }}>SEAL {f > 0.1 ? 'LOCKED' : 'CLOSING'}</div>
              </div>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', right: 18, bottom: 18, width: 170, height: 70, background: NET_BG, border: `1px solid ${NET_LINE}` }}>
                <polyline points={wave.join(' ')} fill="none" stroke={LIME} strokeWidth={2} vectorEffect="non-scaling-stroke" />
              </svg>
              {xray && (
                <div style={{ position: 'absolute', left: '50%', top: 100, transform: 'translateX(-50%)', width: 280, padding: 10, background: 'rgba(9,9,12,0.88)', border: `1px dashed ${LIME}` }}>
                  <div style={{ ...LAB_TAG, color: LIME, marginBottom: 6 }}>▼ STREAMING BEHIND THE WALLS</div>
                  <LmChunkBars f={f} />
                </div>
              )}
            </div>
          )}
        </>
      );
    }
    return renderZone(phase === 'arrived' ? 'B' : 'A');
  };

  return (
    <div className="uinet-lab-panel">
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: LIME }}>SCENE · LOADING MASKING</div>
          <h2 className="uinet-lab-title">VAULT SECTOR TRANSITION</h2>
          <p className="uinet-lab-hint">
            Walk (WASD) into the airlock or press Enter. Both modes stream the same {LM_TOTAL_MB}MB in {stream.toFixed(1)}s — only the cover differs.
          </p>
        </div>
        <div style={LAB_STATS}>
          <span>STREAM: <strong style={WHITE}>{Math.round(pct)}%</strong></span>
          <span>IMMERSION BREAKS: <strong style={{ color: breaks > 0 ? WARN_RED : '#fff' }}>{breaks}</strong></span>
          <span>TECHNIQUE: <strong style={WHITE}>{mode ? 'AIRLOCK ELEVATOR' : 'HARD CUT'}</strong></span>
        </div>
      </div>

      <div style={mapBox}>{renderScene()}</div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          disabled={phase !== 'idle'}
          onClick={() => enterRef.current()}
          style={{ ...labBtnAccent(LIME, phase === 'idle'), opacity: phase === 'idle' ? 1 : 0.5 }}
        >
          ENTER VAULT SECTOR
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          disabled={phase !== 'arrived'}
          onClick={returnToHangar}
          style={{ ...LAB_BTN, opacity: phase === 'arrived' ? 1 : 0.5 }}
        >
          RETURN TO HANGAR
        </button>
      </div>

      {xray && (
        <div style={LAB_CARD}>
          <div style={LAB_TAG}>X-RAY · BACKGROUND STREAM (identical bytes, both modes)</div>
          <div style={{ marginTop: 10 }}>
            <LmChunkBars f={f} />
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   WAVE 5 LABS: Graceful Degradation, Progressive Enhancement, Gestalt, Jitter Buffer
   ============================================================================ */

/* ----------------------------------------------------------------------------
   LAB 20: GRACEFUL DEGRADATION (4 capability tiers keyed to measured bandwidth)
   ---------------------------------------------------------------------------- */
interface GdTier {
  id: number;
  name: string;
  min: number; // Mbps threshold to hold this tier
  cost: string;
}
const GD_TIERS: GdTier[] = [
  { id: 0, name: 'HD Live Feed', min: 8, cost: '≥ 8 Mbps' },
  { id: 1, name: 'Low-Res Canvas Preview', min: 2.5, cost: '≥ 2.5 Mbps' },
  { id: 2, name: 'Static Tactical Card', min: 0.6, cost: '≥ 0.6 Mbps' },
  { id: 3, name: 'Offline Queue / Text Fallback', min: 0, cost: '< 0.6 Mbps' },
];
const GD_CRASH_BELOW = 5; // fragile design: needs the full HD stream + telemetry
const gdTierFor = (bw: number): number => {
  for (const t of GD_TIERS) if (bw >= t.min) return t.id;
  return 3;
};

interface GdFeature {
  id: string;
  name: string;
  need: number;
}
const GD_FEATURES: GdFeature[] = [
  { id: 'hd', name: 'HD live match feed', need: 8 },
  { id: 'tel', name: 'Live telemetry overlay', need: 2.5 },
  { id: 'cvs', name: 'Low-res canvas preview', need: 2.5 },
  { id: 'card', name: 'Static tactical card', need: 0.6 },
  { id: 'txt', name: 'Text roster & queue status', need: 0 },
  { id: 'core', name: 'Ready Up + Loadout controls', need: 0 },
];

/** Pixelated map preview: renders the scene into a tiny buffer and scales up (real low-res). */
const GdPreviewCanvas: React.FC<{ res: number; fps: number; telemetry: boolean }> = ({ res, fps, telemetry }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = res;
    const H = Math.round((res * 9) / 16);
    canvas.width = W;
    canvas.height = H;
    ctx.imageSmoothingEnabled = res > 200;
    let rafId = 0;
    let last = -1e9;
    const loop = (t: number) => {
      if (t - last >= 1000 / fps) {
        last = t;
        const s = t / 1000;
        ctx.fillStyle = '#09090c';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(132,204,22,0.18)';
        ctx.lineWidth = Math.max(1, W / 480);
        const step = W / 12;
        for (let x = 0; x <= W; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H);
          ctx.stroke();
        }
        for (let y = 0; y <= H; y += step) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
        ctx.fillStyle = '#1c1c24';
        ctx.fillRect(W * 0.18, H * 0.2, W * 0.2, H * 0.22);
        ctx.fillRect(W * 0.58, H * 0.55, W * 0.24, H * 0.25);
        for (let i = 0; i < 6; i++) {
          const a = s * (0.5 + i * 0.13) + i * 1.7;
          const px = W * (0.5 + 0.38 * Math.sin(a));
          const py = H * (0.5 + 0.34 * Math.sin(a * 1.31 + i));
          ctx.fillStyle = i < 3 ? '#06B6D4' : '#F87171';
          const r = Math.max(1.5, W / 70);
          ctx.fillRect(px - r, py - r, r * 2, r * 2);
        }
        ctx.strokeStyle = '#84CC16';
        ctx.lineWidth = Math.max(1, W / 240);
        ctx.beginPath();
        const sx = W * 0.5;
        const sy = H * 0.5;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(s * 1.4) * W * 0.5, sy + Math.sin(s * 1.4) * W * 0.5);
        ctx.stroke();
        if (telemetry && res >= 200) {
          ctx.fillStyle = 'rgba(220,218,226,0.9)';
          ctx.font = `600 ${Math.max(9, W / 48)}px "JetBrains Mono", monospace`;
          ctx.fillText(`PING ${(38 + 12 * Math.sin(s * 2)).toFixed(0)}ms  TICK 64Hz  LOSS 0.${Math.floor(3 + 2 * Math.sin(s)).toString()}%`, 8, H - 8);
        }
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [res, fps, telemetry]);
  return (
    <canvas
      ref={ref}
      style={{ width: '100%', height: '100%', display: 'block', imageRendering: res > 200 ? 'auto' : 'pixelated', background: NET_BG }}
    />
  );
};

const GD_ROSTER = [
  { n: 'NOVA', c: 'Vanguard', r: 'READY' },
  { n: 'KITE', c: 'Medic', r: 'READY' },
  { n: 'ORBIT', c: 'Scout', r: 'WAITING' },
  { n: 'SPARK', c: 'Engineer', r: 'WAITING' },
];
const GD_WEAPONS = ['PULSE RIFLE', 'ARC SHOTGUN', 'RAIL SNIPER'];

const GracefulDegradationLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const bandwidth = params.bandwidth ?? 1.5;
  const [outage, setOutage] = useState(false);
  const [ready, setReady] = useState(false);
  const [weapon, setWeapon] = useState(0);
  const [done, setDone] = useState(0);
  const [blocked, setBlocked] = useState(0);
  const [retries, setRetries] = useState(0);
  const [spin, setSpin] = useState(0);

  const bw = outage ? 0 : bandwidth;
  const crashed = !enabled && bw < GD_CRASH_BELOW;
  const tier = enabled ? gdTierFor(bw) : crashed ? -1 : 0;
  const tierName = crashed ? 'CONNECTION ERROR' : GD_TIERS[Math.max(0, tier)].name;

  const propsRef = useRef({ onReadout, crashed, tierName, bw });
  propsRef.current = { onReadout, crashed, tierName, bw };

  useEffect(() => {
    setOutage(false);
    setReady(false);
    setWeapon(0);
    setDone(0);
    setBlocked(0);
    setRetries(0);
  }, [resetSignal]);

  useEffect(() => {
    let rafId = 0;
    let frame = 0;
    const loop = (t: number) => {
      setSpin(t);
      frame += 1;
      if (frame % 8 === 0) {
        const p = propsRef.current;
        p.onReadout(`${p.tierName.toUpperCase()} · USABILITY ${p.crashed ? 'BLOCKED' : '100%'} · ${p.bw.toFixed(1)}Mbps`);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const doReady = () => {
    if (crashed) return;
    setReady((r) => !r);
    setDone((d) => d + 1);
    soundEngine.playPresetSnap();
  };
  const doWeapon = (i: number) => {
    if (crashed) return;
    setWeapon(i);
    setDone((d) => d + 1);
  };

  const preview = () => {
    const box: React.CSSProperties = { width: '100%', aspectRatio: '16 / 9', border: `1.5px solid ${NET_LINE}`, position: 'relative', overflow: 'hidden', background: NET_BG };
    if (tier === 0 || crashed) {
      return (
        <div style={box}>
          <GdPreviewCanvas res={480} fps={60} telemetry />
          <span style={{ position: 'absolute', left: 8, top: 6, ...LAB_TAG, color: LIME }}>● HD LIVE · 1080p60</span>
        </div>
      );
    }
    if (tier === 1) {
      return (
        <div style={box}>
          <GdPreviewCanvas res={56} fps={10} telemetry={false} />
          <span style={{ position: 'absolute', left: 8, top: 6, ...LAB_TAG, color: WARN_AMBER }}>● LOW-RES · 56px · 10fps</span>
        </div>
      );
    }
    if (tier === 2) {
      return (
        <div style={{ ...box, display: 'grid', placeItems: 'center' }}>
          <svg viewBox="0 0 160 90" style={{ width: '100%', height: '100%' }}>
            <rect width="160" height="90" fill={NET_BG} />
            <rect x="26" y="18" width="34" height="20" fill={NET_PANEL_2} stroke={NET_LINE} />
            <rect x="92" y="48" width="38" height="22" fill={NET_PANEL_2} stroke={NET_LINE} />
            <circle cx="46" cy="60" r="3" fill="#06B6D4" />
            <circle cx="112" cy="30" r="3" fill="#F87171" />
            <text x="8" y="12" fill={WARN_AMBER} fontSize="6" fontFamily="monospace">STATIC TACTICAL CARD · SNAPSHOT 14s OLD</text>
            <text x="8" y="84" fill="#aaa" fontSize="6" fontFamily="monospace">MAP: VAULT-7 · 4v4 · SPAWN NORTH</text>
          </svg>
        </div>
      );
    }
    return (
      <div style={{ ...box, padding: 12, fontFamily: 'var(--font-mono)', fontSize: 11, color: '#cfcfd6', aspectRatio: 'auto', minHeight: 90 }}>
        <div style={{ color: '#F87171', marginBottom: 6 }}>OFFLINE · actions queued locally, will sync on reconnect</div>
        <div>MAP: VAULT-7 · MODE: 4v4 · QUEUE: {ready ? 'READY (pending sync)' : 'NOT READY'}</div>
        <div>LOADOUT: {GD_WEAPONS[weapon]}</div>
      </div>
    );
  };

  const lobby = (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)', gap: 14 }}>
      <div style={{ display: 'grid', gap: 8 }}>
        <div style={LAB_TAG}>MATCH PREVIEW · {tierName.toUpperCase()}</div>
        {preview()}
      </div>
      <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
        <div style={LAB_TAG}>ROSTER</div>
        <div style={{ display: 'grid', gap: 4 }}>
          {GD_ROSTER.map((p) => (
            <div key={p.n} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 8px', background: NET_PANEL_2, border: `1px solid ${NET_LINE}`, fontFamily: 'var(--font-mono)', fontSize: 11, color: '#fff' }}>
              <span>{p.n} · {p.c}</span>
              <span style={{ color: p.r === 'READY' ? '#34d399' : 'var(--ink-muted)' }}>{p.r}</span>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 8px', background: NET_PANEL_2, border: `1px solid ${ready ? '#34d399' : NET_LINE}`, fontFamily: 'var(--font-mono)', fontSize: 11, color: '#fff' }}>
            <span>YOU · {GD_WEAPONS[weapon]}</span>
            <span style={{ color: ready ? '#34d399' : 'var(--ink-muted)' }}>{ready ? 'READY' : 'WAITING'}</span>
          </div>
        </div>
        <div style={LAB_TAG}>LOADOUT</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {GD_WEAPONS.map((w, i) => (
            <button key={w} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => doWeapon(i)} style={labBtnAccent(LIME, weapon === i)}>
              {w}
            </button>
          ))}
        </div>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={doReady} style={{ ...labBtnAccent(ready ? '#34d399' : LIME, true), padding: '12px 14px', fontSize: 12 }}>
          {ready ? '✓ READY — CLICK TO CANCEL' : 'READY UP'}
        </button>
      </div>
    </div>
  );

  const ladder = (
    <div style={LAB_CARD}>
      <div style={LAB_TAG}>X-RAY · {enabled ? 'TIER FALLBACK LADDER' : 'SINGLE CLIFF AT 5 Mbps (no fallback)'}</div>
      <div style={{ marginTop: 10, display: 'grid', gap: 5 }}>
        {enabled ? (
          GD_TIERS.map((t) => (
            <div key={t.id} style={{ display: 'grid', gridTemplateColumns: '190px 80px 1fr', gap: 8, alignItems: 'center', padding: '4px 6px', border: `1px solid ${tier === t.id ? LIME : NET_LINE}`, background: tier === t.id ? 'rgba(132,204,22,0.12)' : NET_PANEL_2, fontFamily: 'var(--font-mono)', fontSize: 10.5, color: '#fff' }}>
              <span>{tier === t.id ? '▶ ' : ''}T{t.id} {t.name}</span>
              <span style={{ color: 'var(--ink-muted)' }}>{t.cost}</span>
              <div style={{ height: 8, background: NET_BG, border: `1px solid ${NET_LINE}` }}>
                <div style={{ height: '100%', width: `${clamp01(bw / Math.max(0.01, t.min || 0.6)) * 100}%`, background: bw >= t.min ? LIME : WARN_RED }} />
              </div>
            </div>
          ))
        ) : (
          <div style={{ padding: 8, border: `1px solid ${crashed ? WARN_RED : NET_LINE}`, background: NET_PANEL_2, fontFamily: 'var(--font-mono)', fontSize: 11, color: '#fff' }}>
            {crashed ? '✖ CRASHED' : '✔ FULL FEED'} · bandwidth {bw.toFixed(1)} / {GD_CRASH_BELOW} Mbps required
          </div>
        )}
      </div>
      <div style={{ marginTop: 10, ...LAB_TAG }}>BANDWIDTH METER ({bw.toFixed(1)} Mbps)</div>
      <div style={{ position: 'relative', height: 14, background: NET_BG, border: `1px solid ${NET_LINE}`, marginTop: 4 }}>
        <div style={{ height: '100%', width: `${clamp01(bw / 25) * 100}%`, background: crashed ? WARN_RED : LIME }} />
        {(enabled ? [0.6, 2.5, 8] : [GD_CRASH_BELOW]).map((m) => (
          <div key={m} style={{ position: 'absolute', left: `${(m / 25) * 100}%`, top: -3, bottom: -3, width: 2, background: '#fff' }} title={`${m} Mbps`} />
        ))}
      </div>
      <div style={{ marginTop: 10, ...LAB_TAG }}>FEATURE-SHEDDING CHECKLIST</div>
      <div style={{ marginTop: 6, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 4 }}>
        {GD_FEATURES.map((f) => {
          const need = enabled ? f.need : GD_CRASH_BELOW;
          const on = bw >= need;
          return (
            <div key={f.id} style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: on ? '#fff' : WARN_RED }}>
              {on ? '☑' : '☐ SHED'} {f.name} <span style={{ color: 'var(--ink-muted)' }}>({need > 0 ? `${need}Mbps` : 'free'})</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="uinet-lab-panel">
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: LIME }}>SCENE · GRACEFUL DEGRADATION</div>
          <h2 className="uinet-lab-title">GAME LOBBY &amp; MATCH PREVIEW</h2>
          <p className="uinet-lab-hint">
            Drag Connection Bandwidth down (or Simulate Outage) and try to Ready Up. OFF needs ≥ {GD_CRASH_BELOW} Mbps or the whole panel dies.
          </p>
        </div>
        <div style={LAB_STATS}>
          <span>ACTIVE TIER: <strong style={WHITE}>{crashed ? 'ERROR' : tier === 3 ? 'T3 TEXT' : `T${tier}`}</strong></span>
          <span>CORE USABILITY: <strong style={{ color: crashed ? WARN_RED : '#34d399' }}>{crashed ? 'BLOCKED' : '100%'}</strong></span>
          <span>BANDWIDTH: <strong style={WHITE}>{bw.toFixed(1)} Mbps</strong></span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOutage((o) => !o)}
          style={labBtnAccent(WARN_RED, outage)}
        >
          {outage ? 'OUTAGE ACTIVE — CLICK TO RESTORE' : 'SIMULATE OUTAGE'}
        </button>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-muted)' }}>
          actions completed: <strong style={WHITE}>{done}</strong> · blocked clicks: <strong style={{ color: blocked ? WARN_RED : '#fff' }}>{blocked}</strong>
        </span>
      </div>

      <div style={{ position: 'relative', background: NET_PANEL, border: `1.5px solid ${NET_LINE}`, padding: 14, borderRadius: 0 }}>
        {lobby}
        {crashed && (
          <div
            onClick={() => setBlocked((b) => b + 1)}
            style={{ position: 'absolute', inset: 0, zIndex: 5, background: '#050507', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, cursor: 'not-allowed' }}
          >
            <div style={{ width: 40, height: 40, border: '5px solid #333', borderTopColor: WARN_RED, borderRadius: '50%', transform: `rotate(${spin * 0.4}deg)` }} />
            <div style={{ fontFamily: 'var(--font-pixel)', fontSize: 16, color: WARN_RED }}>CONNECTION ERROR</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#999' }}>
              needs {GD_CRASH_BELOW} Mbps for HD stream + telemetry · all controls disabled
            </div>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                setRetries((r) => r + 1);
                setBlocked((b) => b + 1);
              }}
              style={labBtnAccent(WARN_RED)}
            >
              RETRY ({retries})
            </button>
          </div>
        )}
      </div>

      {xray && ladder}
    </div>
  );
};

/* ----------------------------------------------------------------------------
   LAB 21: PROGRESSIVE ENHANCEMENT (capabilities arrive in layers, state persists)
   ---------------------------------------------------------------------------- */
interface PeServer {
  id: string;
  name: string;
  region: string;
  players: number;
  ping: number;
}
const PE_SERVERS: PeServer[] = [
  { id: 's1', name: 'Vault-7 Ranked', region: 'US-East', players: 58, ping: 32 },
  { id: 's2', name: 'Neon Arena 4v4', region: 'EU-West', players: 31, ping: 74 },
  { id: 's3', name: 'Dust Canyon', region: 'AP-South', players: 64, ping: 148 },
  { id: 's4', name: 'Orbital Brawl', region: 'US-West', players: 12, ping: 51 },
  { id: 's5', name: 'Skyfall Casual', region: 'EU-East', players: 44, ping: 96 },
  { id: 's6', name: 'Glacier Duel', region: 'SA-East', players: 7, ping: 188 },
];
const PE_T1_MS = 1400; // interactive script
const PE_T2_MS = 4200; // heavy charting bundle

const peSpark = (srv: PeServer, tMs: number): number[] => {
  const out: number[] = [];
  for (let i = 0; i < 24; i++) {
    const tt = tMs / 1000 - (23 - i) * 0.25;
    out.push(srv.ping + srv.ping * 0.18 * Math.sin(tt * 1.7 + srv.ping) + srv.ping * 0.08 * Math.sin(tt * 4.1 + i * 0.3));
  }
  return out;
};

const ProgressiveEnhancementLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const speed = params.speed ?? 1;
  const cap = Math.round(params.tierCap ?? 2);
  const t1 = PE_T1_MS / speed;
  const t2 = PE_T2_MS / speed;
  const spaTti = cap >= 2 ? t2 : t1; // an SPA needs its framework even at cap 0

  const t0Ref = useRef(performance.now());
  const [now, setNow] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [joined, setJoined] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'name' | 'ping' | 'players'>('name');
  const [actions, setActions] = useState(0);
  const [ignored, setIgnored] = useState(0);

  const reload = () => {
    t0Ref.current = performance.now();
    setNow(0);
    setSel(null);
    setJoined(null);
    setQuery('');
    setSort('name');
    setActions(0);
    setIgnored(0);
  };

  useEffect(() => {
    reload();
  }, [resetSignal]);

  const live = { enabled, t1, t2, cap, spaTti, onReadout, actions, now };
  const propsRef = useRef(live);
  propsRef.current = live;

  useEffect(() => {
    let rafId = 0;
    let frame = 0;
    const loop = (t: number) => {
      const el = t - t0Ref.current;
      setNow(Math.max(0, el));
      frame += 1;
      if (frame % 8 === 0) {
        const p = propsRef.current;
        const layer = p.enabled ? (el >= p.t2 && p.cap >= 2 ? 2 : el >= p.t1 && p.cap >= 1 ? 1 : 0) : el >= p.spaTti ? p.cap : -1;
        p.onReadout(`TTI ${p.enabled ? 0 : Math.round(p.spaTti)}ms · LAYER ${layer < 0 ? '—' : layer} · ACTIONS ${p.actions}`);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const layerOn = enabled ? (now >= t2 && cap >= 2 ? 2 : now >= t1 && cap >= 1 ? 1 : 0) : now >= spaTti ? Math.max(cap, 1) : -1;
  // OFF: once the SPA lands everything within the cap appears at once
  const spaReady = !enabled && now >= spaTti;
  const showSearch = enabled ? layerOn >= 1 : spaReady && cap >= 1;
  const showCharts = enabled ? layerOn >= 2 : spaReady && cap >= 2;
  const styled = enabled ? layerOn >= 1 : spaReady && cap >= 1;
  const interactive = enabled || spaReady;

  const act = (fn: () => void) => {
    if (!interactive) {
      setIgnored((n) => n + 1);
      return;
    }
    fn();
    setActions((a) => a + 1);
  };

  let rows = PE_SERVERS.filter((s) => s.name.toLowerCase().includes(query.toLowerCase()));
  if (showSearch) {
    rows = [...rows].sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'ping' ? a.ping - b.ping : b.players - a.players));
  }

  const accent = styled ? LIME : '#fff';
  const skeleton = !enabled && !spaReady;

  const table = skeleton ? (
    <div style={{ display: 'grid', gap: 6 }}>
      {PE_SERVERS.map((s, i) => (
        <div key={s.id} style={{ height: 34, background: `linear-gradient(90deg, ${NET_PANEL_2} 0%, #2a2a36 ${((now / 8 + i * 12) % 100)}%, ${NET_PANEL_2} 100%)`, border: `1px solid ${NET_LINE}` }} />
      ))}
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-muted)' }}>
        loading app.bundle.js … {Math.min(99, Math.round((now / spaTti) * 100))}% · nothing is clickable
      </div>
    </div>
  ) : (
    <div style={{ display: 'grid', gap: styled ? 6 : 2 }}>
      {showSearch && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
          <input
            value={query}
            placeholder="search servers…"
            onChange={(e) => {
              setQuery(e.target.value);
              setActions((a) => a + 1);
            }}
            style={{ background: NET_BG, color: '#fff', border: `1.5px solid ${LIME}`, borderRadius: 0, padding: '6px 8px', fontFamily: 'var(--font-mono)', fontSize: 11, minWidth: 160 }}
          />
          {(['name', 'ping', 'players'] as const).map((k) => (
            <button key={k} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => act(() => setSort(k))} style={labBtnAccent(LIME, sort === k)}>
              SORT {k.toUpperCase()}
            </button>
          ))}
        </div>
      )}
      {rows.map((s) => (
        <div
          key={s.id}
          onClick={() => act(() => setSel(s.id))}
          style={{
            display: 'grid',
            gridTemplateColumns: showCharts ? 'minmax(0,1.4fr) 80px 60px 70px 110px 100px' : 'minmax(0,1.4fr) 80px 60px 70px 100px',
            alignItems: 'center',
            gap: 8,
            padding: styled ? '6px 10px' : '2px 4px',
            cursor: 'pointer',
            background: styled ? (sel === s.id ? 'rgba(132,204,22,0.16)' : NET_PANEL_2) : 'transparent',
            border: styled ? `1px solid ${sel === s.id ? LIME : NET_LINE}` : 'none',
            borderLeft: !styled && sel === s.id ? '3px solid #fff' : undefined,
            fontFamily: styled ? 'var(--font-mono)' : 'serif',
            fontSize: styled ? 11 : 13,
            color: '#fff',
            borderRadius: 0,
          }}
        >
          <span style={{ fontWeight: styled ? 700 : 400, textDecoration: styled ? 'none' : 'underline' }}>{s.name}</span>
          <span style={{ color: styled ? '#06B6D4' : '#fff' }}>{s.region}</span>
          <span>{s.players}/64</span>
          <span style={{ color: styled ? (s.ping < 60 ? '#34d399' : s.ping < 120 ? WARN_AMBER : WARN_RED) : '#fff' }}>{s.ping}ms</span>
          {showCharts && (
            <svg viewBox="0 0 96 24" style={{ width: 106, height: 24, background: NET_BG, border: `1px solid ${NET_LINE}` }}>
              <polyline
                fill="none"
                stroke={LIME}
                strokeWidth={1.5}
                points={peSpark(s, now)
                  .map((v, i) => `${(i / 23) * 96},${24 - clamp01(v / 260) * 22 - 1}`)
                  .join(' ')}
              />
            </svg>
          )}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              act(() => {
                setJoined(s.id);
                setSel(s.id);
                soundEngine.playPresetSnap();
              });
            }}
            style={styled ? labBtnAccent(LIME) : { background: '#ddd', color: '#000', border: '2px outset #888', borderRadius: 0, fontFamily: 'serif', fontSize: 12, cursor: 'pointer' }}
          >
            {joined === s.id ? 'JOINED ✓' : 'Join Match'}
          </button>
        </div>
      ))}
      {rows.length === 0 && <div style={{ color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)', fontSize: 11 }}>no servers match “{query}”</div>}
    </div>
  );

  const layerName = ['HTML CORE', 'INTERACTIVE LAYER', 'RICH TELEMETRY'];
  const arrive = [0, t1, t2];
  const ttiOn = 0;

  return (
    <div className="uinet-lab-panel">
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: LIME }}>SCENE · PROGRESSIVE ENHANCEMENT</div>
          <h2 className="uinet-lab-title">MATCH BROWSER</h2>
          <p className="uinet-lab-hint">
            Press Reload App and click Join Match right away. ON: core works at 0 ms and upgrades in place. OFF: blank skeleton until the whole bundle lands.
          </p>
        </div>
        <div style={LAB_STATS}>
          <span>TTI: <strong style={WHITE}>{Math.round(enabled ? ttiOn : spaTti)} ms</strong></span>
          <span>ACTIVE LAYER: <strong style={WHITE}>{layerOn < 0 ? '—' : layerOn}</strong></span>
          <span>ACTIONS TAKEN: <strong style={WHITE}>{actions}</strong></span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={reload} style={labBtnAccent(LIME)}>
          RELOAD APP
        </button>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-muted)' }}>
          elapsed <strong style={WHITE}>{Math.round(now)}ms</strong> · ignored clicks while loading:{' '}
          <strong style={{ color: ignored ? WARN_RED : '#fff' }}>{ignored}</strong>
        </span>
      </div>

      <div style={{ background: NET_PANEL, border: `1.5px solid ${NET_LINE}`, padding: 14, borderRadius: 0, color: accent }}>{table}</div>

      {xray && (
        <div style={LAB_CARD}>
          <div style={LAB_TAG}>X-RAY · ENHANCEMENT LAYERS &amp; TIME TO INTERACTIVE</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 260px) 1fr', gap: 16, marginTop: 10 }}>
            <div style={{ position: 'relative', height: 200, background: NET_BG }}>
              {[2, 1, 0].map((l) => {
                const on = enabled ? layerOn >= l && l <= cap : spaReady && l <= cap;
                const inset = (2 - l) * 30;
                return (
                  <div
                    key={l}
                    style={{ position: 'absolute', inset, border: `2px dashed ${on ? LIME : NET_LINE}`, background: on ? 'rgba(132,204,22,0.07)' : 'transparent', borderRadius: 0 }}
                  >
                    <span style={{ position: 'absolute', left: 6, top: 2, ...LAB_TAG, color: on ? LIME : 'var(--ink-muted)' }}>
                      L{l} {layerName[l]} · {Math.round(arrive[l])}ms{l > cap ? ' (capped)' : ''}
                    </span>
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'grid', gap: 10, alignContent: 'center' }}>
              {[
                { label: 'PROGRESSIVE (ON)', tti: ttiOn, color: LIME },
                { label: 'ALL-OR-NOTHING SPA (OFF)', tti: spaTti, color: WARN_RED },
              ].map((b) => (
                <div key={b.label}>
                  <div style={{ ...LAB_TAG, marginBottom: 4 }}>
                    {b.label} · TTI {Math.round(b.tti)}ms
                  </div>
                  <div style={{ position: 'relative', height: 14, background: NET_BG, border: `1px solid ${NET_LINE}` }}>
                    <div style={{ height: '100%', width: `${Math.max(0.8, (b.tti / Math.max(1, t2)) * 100)}%`, background: b.color }} />
                    <div style={{ position: 'absolute', left: `${clamp01(now / Math.max(1, t2)) * 100}%`, top: -3, bottom: -3, width: 2, background: '#fff' }} />
                  </div>
                </div>
              ))}
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--ink-muted)' }}>
                white marker = now · T1 script @ {Math.round(t1)}ms · T2 charts @ {Math.round(t2)}ms
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ----------------------------------------------------------------------------
   LAB 22: GESTALT PRINCIPLES (proximity, similarity, common region, figure-ground)
   ---------------------------------------------------------------------------- */
interface GsTile {
  id: string;
  fam: 0 | 1 | 2 | 3;
  label: string;
  value: string;
  glyph: string;
}
const GS_FAMILIES = [
  { name: 'VITALS', color: '#F87171', glyph: '♥' },
  { name: 'WEAPON', color: '#F5B82E', glyph: '▶' },
  { name: 'BUFFS', color: '#14B8A6', glyph: '◆' },
  { name: 'QUEST', color: '#A78BFA', glyph: '★' },
];
const GS_TILES: GsTile[] = [
  { id: 'hp', fam: 0, label: 'HEALTH', value: '72/100', glyph: '♥' },
  { id: 'mp', fam: 0, label: 'MANA', value: '38/60', glyph: '♥' },
  { id: 'sta', fam: 0, label: 'STAMINA', value: '90%', glyph: '♥' },
  { id: 'arm', fam: 0, label: 'ARMOR', value: '14', glyph: '♥' },
  { id: 'swd', fam: 1, label: 'SWORD', value: 'LV 4', glyph: '▶' },
  { id: 'bow', fam: 1, label: 'BOW', value: 'LV 2', glyph: '▶' },
  { id: 'ammo', fam: 1, label: 'LOW AMMO', value: '3 / 40', glyph: '▶' },
  { id: 'mag', fam: 1, label: 'MAGAZINE', value: '2 MAGS', glyph: '▶' },
  { id: 'shd', fam: 2, label: 'SHIELD BUFF', value: '12s', glyph: '◆' },
  { id: 'hst', fam: 2, label: 'HASTE', value: '8s', glyph: '◆' },
  { id: 'rgn', fam: 2, label: 'REGEN', value: '20s', glyph: '◆' },
  { id: 'psn', fam: 2, label: 'POISON', value: '4s', glyph: '◆' },
  { id: 'key', fam: 3, label: 'IRON KEY', value: '×1', glyph: '★' },
  { id: 'map', fam: 3, label: 'OLD MAP', value: '×1', glyph: '★' },
  { id: 'gem', fam: 3, label: 'SUN GEM', value: '×2', glyph: '★' },
  { id: 'scr', fam: 3, label: 'SCROLL', value: '×3', glyph: '★' },
];
const GS_TARGETS: { id: string; prompt: string }[] = [
  { id: 'shd', prompt: 'SHIELD BUFF' },
  { id: 'ammo', prompt: 'LOW AMMO' },
];
const GS_T = 62; // tile size px
const GS_PAD = 18;

const GestaltLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const strength = params.grouping ?? 100;
  const s = enabled ? clamp01(strength / 100) : 0;
  const intra = lerpN(10, 3, s);
  const inter = lerpN(10, 30, s);
  const ratio = inter / intra;
  const regionPad = 6 * s;

  const [round, setRound] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [times, setTimes] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const [lastMsg, setLastMsg] = useState('');
  const startRef = useRef(0);

  useEffect(() => {
    setRound(0);
    setScanning(false);
    setTimes([]);
    setMisses(0);
    setLastMsg('');
  }, [resetSignal]);

  // order: ON keeps tiles in family groups; OFF scrambles positions each round (no structure to exploit)
  const order = (() => {
    const idx = GS_TILES.map((_, i) => i);
    if (s > 0.01) return idx;
    return idx
      .map((i) => ({ i, k: netHash01(i * 31 + round * 977 + 7) }))
      .sort((a, b) => a.k - b.k)
      .map((o) => o.i);
  })();

  const target = GS_TARGETS[round % GS_TARGETS.length];

  const slotPos = (slot: number) => {
    const g = Math.floor(slot / 4);
    const k = slot % 4;
    const gx = g % 2;
    const gy = Math.floor(g / 2);
    const ix = k % 2;
    const iy = Math.floor(k / 2);
    const groupW = 2 * GS_T + intra;
    return {
      x: GS_PAD + gx * (groupW + inter) + ix * (GS_T + intra),
      y: GS_PAD + gy * (groupW + inter) + iy * (GS_T + intra),
      gx,
      gy,
    };
  };
  const groupW = 2 * GS_T + intra;
  const W = GS_PAD * 2 + 2 * groupW + inter;
  const H = W;

  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
  const prox = clamp01((ratio - 1) / 3);
  const clarity = Math.round(8 + 92 * (0.4 * prox + 0.2 * s + 0.2 * s + 0.2 * s));
  const groups = ratio >= 1.6 ? 4 : 1;

  const propsRef = useRef({ onReadout, groups, ratio, clarity });
  propsRef.current = { onReadout, groups, ratio, clarity };
  useEffect(() => {
    const id = window.setInterval(() => {
      const p = propsRef.current;
      p.onReadout(`GROUPS ${p.groups} · RATIO ${p.ratio.toFixed(1)}× · CLARITY ${p.clarity}%`);
    }, 150);
    return () => window.clearInterval(id);
  }, []);

  const clickTile = (t: GsTile) => {
    if (!scanning) return;
    if (t.id === target.id) {
      const ms = performance.now() - startRef.current;
      setTimes((a) => [...a.slice(-9), ms]);
      setLastMsg(`✔ ${target.prompt} in ${Math.round(ms)}ms`);
      soundEngine.playPresetSnap();
      setRound((r) => r + 1);
      startRef.current = performance.now();
    } else {
      setMisses((m) => m + 1);
      setLastMsg(`✖ that was ${t.label}`);
    }
  };

  const tileEl = (slot: number) => {
    const t = GS_TILES[order[slot]];
    const fam = GS_FAMILIES[t.fam];
    // when ungrouped, scrambled slots are what the user sees: position from slot, color from strength
    const pos = slotPos(slot);
    const urgent = t.id === 'ammo' && s > 0.01;
    const bg = urgent ? mixHex('#1C1C24', '#7f1d1d', s) : mixHex('#1C1C24', fam.color, 0.14 * s);
    const border = urgent ? mixHex('#3a3a4a', '#F87171', s) : mixHex('#3a3a4a', fam.color, s);
    const ink = mixHex('#7a7a86', '#ffffff', s);
    const glyphC = mixHex('#7a7a86', urgent ? '#F87171' : fam.color, s);
    return (
      <div
        key={t.id}
        onClick={() => clickTile(t)}
        title={scanning ? undefined : t.label}
        style={{
          position: 'absolute',
          left: pos.x,
          top: pos.y,
          width: GS_T,
          height: GS_T,
          boxSizing: 'border-box',
          background: bg,
          border: `${urgent ? 2.5 : 1.5}px solid ${border}`,
          borderRadius: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2,
          cursor: scanning ? 'pointer' : 'default',
          fontFamily: 'var(--font-mono)',
          color: ink,
          boxShadow: urgent && s > 0.5 ? '0 0 0 2px rgba(248,113,113,0.35)' : 'none',
        }}
      >
        <span style={{ fontSize: 16, lineHeight: 1, color: glyphC }}>{t.glyph}</span>
        <span style={{ fontSize: lerpN(7, 8.5, s), fontWeight: 700, textAlign: 'center', lineHeight: 1.1 }}>{t.label}</span>
        <span style={{ fontSize: 8.5, opacity: 0.85 }}>{t.value}</span>
      </div>
    );
  };

  // group rectangles (positions of slot 0..3 etc.)
  const groupRect = (g: number) => {
    const a = slotPos(g * 4);
    return { x: a.x - regionPad, y: a.y - regionPad, w: groupW + regionPad * 2, h: groupW + regionPad * 2 };
  };
  const ammoSlot = order.findIndex((i) => GS_TILES[i].id === 'ammo');
  const ammoPos = slotPos(Math.max(0, ammoSlot));

  const regionFam = (g: number) => (s > 0.01 ? GS_FAMILIES[g] : null);

  return (
    <div className="uinet-lab-panel">
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code" style={{ color: TEAL }}>SCENE · GESTALT PRINCIPLES</div>
          <h2 className="uinet-lab-title">RPG COMBAT HUD</h2>
          <p className="uinet-lab-hint">
            Press Start Scan and click the named tile as fast as you can. OFF scrambles an unstructured gray grid; ON groups it into four families.
          </p>
        </div>
        <div style={LAB_STATS}>
          <span>VISUAL GROUPS: <strong style={WHITE}>{groups}</strong></span>
          <span>SPACING RATIO: <strong style={WHITE}>{ratio.toFixed(1)}×</strong></span>
          <span>SCAN CLARITY: <strong style={{ color: clarity > 60 ? '#34d399' : clarity > 30 ? WARN_AMBER : WARN_RED }}>{clarity}%</strong></span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setScanning((v) => !v);
            startRef.current = performance.now();
            setLastMsg('');
          }}
          style={labBtnAccent(TEAL, !scanning)}
        >
          {scanning ? 'STOP SCAN' : 'START SCAN'}
        </button>
        {scanning && (
          <span style={{ fontFamily: 'var(--font-pixel)', fontSize: 12, color: '#fff' }}>
            FIND: <span style={{ color: TEAL }}>{target.prompt}</span>
          </span>
        )}
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-muted)' }}>
          avg <strong style={WHITE}>{times.length ? `${Math.round(avg)}ms` : '—'}</strong> · found {times.length} · misses{' '}
          <strong style={{ color: misses ? WARN_RED : '#fff' }}>{misses}</strong> {lastMsg && `· ${lastMsg}`}
        </span>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div style={{ position: 'relative', width: W, height: H, background: mixHex('#131318', '#09090C', s), border: `1.5px solid ${NET_LINE}`, borderRadius: 0 }}>
          {[0, 1, 2, 3].map((g) => {
            const r = groupRect(g);
            const f = regionFam(g);
            return (
              <div
                key={g}
                style={{
                  position: 'absolute',
                  left: r.x,
                  top: r.y,
                  width: r.w,
                  height: r.h,
                  boxSizing: 'border-box',
                  background: f ? mixHex('#09090C', '#17171e', s) : 'transparent',
                  border: f ? `2px solid ${mixHex('#3a3a4a', f.color, 0.55)}` : 'none',
                  opacity: s,
                  borderRadius: 0,
                }}
              />
            );
          })}
          {/* regions only hold families when grouped; label chips */}
          {s > 0.4 &&
            [0, 1, 2, 3].map((g) => {
              const r = groupRect(g);
              return (
                <div key={`l${g}`} style={{ position: 'absolute', left: r.x + 4, top: r.y - 6, padding: '0 4px', background: '#09090C', color: GS_FAMILIES[g].color, fontFamily: 'var(--font-pixel)', fontSize: 8, opacity: s }}>
                  {GS_FAMILIES[g].name}
                </div>
              );
            })}
          {GS_TILES.map((_, slot) => tileEl(slot))}

          {xray && s > 0.01 && (
            <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              {/* COMMON REGION hulls */}
              {[0, 1, 2, 3].map((g) => {
                const r = groupRect(g);
                return <rect key={g} x={r.x - 3} y={r.y - 3} width={r.w + 6} height={r.h + 6} fill="none" stroke="#ffffff" strokeDasharray="5 3" strokeWidth={1.2} />;
              })}
              {/* PROXIMITY: intra gap inside group 0, inter gap between group 0 and 1 */}
              {(() => {
                const a = slotPos(0);
                const b = slotPos(1);
                const g1 = slotPos(4);
                const y = a.y + GS_T / 2;
                return (
                  <g>
                    <line x1={a.x + GS_T} y1={y} x2={b.x} y2={y} stroke="#06B6D4" strokeWidth={2} />
                    <text x={a.x + GS_T - 2} y={y - 5} fill="#06B6D4" fontSize={9} fontFamily="monospace">intra {intra.toFixed(0)}px</text>
                    <line x1={b.x + GS_T} y1={y + 18} x2={g1.x} y2={y + 18} stroke="#06B6D4" strokeWidth={2} strokeDasharray="3 2" />
                    <text x={b.x + GS_T - 8} y={y + 32} fill="#06B6D4" fontSize={9} fontFamily="monospace">inter {inter.toFixed(0)}px</text>
                    <text x={GS_PAD} y={H - 4} fill="#06B6D4" fontSize={9} fontFamily="monospace">PROXIMITY ratio {ratio.toFixed(1)}×</text>
                  </g>
                );
              })()}
              {/* SIMILARITY: dashed colored rings on glyph column of each family */}
              {[0, 1, 2, 3].map((g) => {
                const a = slotPos(g * 4);
                const c = slotPos(g * 4 + 3);
                return (
                  <rect key={`s${g}`} x={a.x + GS_T / 2 - 10} y={a.y + 4} width={c.x + GS_T / 2 + 10 - (a.x + GS_T / 2 - 10)} height={c.y + 22 - a.y} fill="none" stroke={GS_FAMILIES[g].color} strokeDasharray="2 3" strokeWidth={1.2} />
                );
              })}
              <text x={GS_PAD} y={12} fill="#ffffff" fontSize={9} fontFamily="monospace">COMMON REGION</text>
              <text x={W - 150} y={12} fill="#F5B82E" fontSize={9} fontFamily="monospace">SIMILARITY (color + glyph)</text>
              {/* FIGURE-GROUND on the urgent tile */}
              <rect x={ammoPos.x - 5} y={ammoPos.y - 5} width={GS_T + 10} height={GS_T + 10} fill="none" stroke="#F87171" strokeDasharray="4 2" strokeWidth={1.5} />
              <text x={ammoPos.x - 4} y={ammoPos.y + GS_T + 16} fill="#F87171" fontSize={9} fontFamily="monospace">FIGURE-GROUND</text>
            </svg>
          )}
        </div>
      </div>

      {xray && (
        <div style={LAB_CARD}>
          <div style={LAB_TAG}>X-RAY · GESTALT LAWS AT {Math.round(s * 100)}% STRENGTH</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8, marginTop: 8, fontFamily: 'var(--font-mono)', fontSize: 10.5, color: '#fff' }}>
            <div><span style={{ color: '#06B6D4' }}>PROXIMITY</span> · intra {intra.toFixed(1)}px vs inter {inter.toFixed(1)}px = {ratio.toFixed(1)}×</div>
            <div><span style={{ color: '#F5B82E' }}>SIMILARITY</span> · 4 families, 1 color + glyph each</div>
            <div><span style={{ color: '#fff' }}>COMMON REGION</span> · {s > 0.01 ? `4 bordered containers (${(s * 100).toFixed(0)}% opacity)` : 'none'}</div>
            <div><span style={{ color: '#F87171' }}>FIGURE-GROUND</span> · Low Ammo accent vs dark ground {s > 0.01 ? 'ON' : 'OFF'}</div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ----------------------------------------------------------------------------
   LAB 23: JITTER BUFFER (uneven arrivals vs fixed-cadence playout)
   ---------------------------------------------------------------------------- */
const JB_TICK = 1000 / 30;
const JB_BASE = 60; // minimum one-way latency (ms)

const JitterBufferLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const jitter = params.jitter ?? 55;
  const depth = params.depth ?? 80;
  const propsRef = useRef({ enabled, jitter, depth, xray, onReadout });
  propsRef.current = { enabled, jitter, depth, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    interface Pkt {
      seq: number;
      sentT: number;
      arriveT: number;
      x: number;
      y: number;
      late: boolean;
    }
    let layout = { cx: 400, cy: 260, A: 280, B: 90 };
    const truth = (t: number, T0: number) => {
      const s = (t - T0) / 1000;
      return {
        x: layout.cx + layout.A * Math.sin(1.3 * s),
        y: layout.cy + layout.B * Math.sin(2.1 * s + 0.6),
      };
    };

    let T0 = 0;
    let seq = 0;
    let nextSend = 0;
    let inflight: Pkt[] = [];
    const store = new Map<number, Pkt>();
    let nextResolve = 0;
    const played = new Map<number, { x: number; y: number }>();
    let lateDrops = 0;
    let arrivals: { t: number; late: boolean; seq: number }[] = [];
    let ticks: { t: number; miss: boolean }[] = [];
    let latestSeq = -1;
    let tween = { fx: 0, fy: 0, tx: 0, ty: 0, t0: 0 };
    let disp = { x: 0, y: 0 };
    let prevDisp = { x: 0, y: 0 };
    let lastMode = true;
    let relWin: number[] = [];
    let prevSpeed = -1;
    let smooth = 100;
    const trail: { x: number; y: number; hot: boolean }[] = [];
    let prev = 0;
    let started = false;
    let frame = 0;
    let rafId = 0;
    let lastFrameT = 0;

    const init = (now: number) => {
      T0 = now;
      seq = 0;
      nextSend = now;
      inflight = [];
      store.clear();
      played.clear();
      nextResolve = 0;
      lateDrops = 0;
      arrivals = [];
      ticks = [];
      latestSeq = -1;
      const p0 = truth(now, T0);
      tween = { fx: p0.x, fy: p0.y, tx: p0.x, ty: p0.y, t0: now };
      disp = { ...p0 };
      prevDisp = { ...p0 };
      relWin = [];
      prevSpeed = -1;
      trail.length = 0;
      prev = now;
      started = true;
    };

    const loop = (now: number) => {
      const { enabled: on, jitter: jit, depth: dep, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      layout = { cx: w / 2, cy: h * 0.42, A: Math.min(w * 0.36, 320), B: Math.min(h * 0.17, 90) };
      if (!started || now - lastFrameT > 500) init(now);
      lastFrameT = now;
      const dt = Math.max(0.004, Math.min(0.05, (now - prev) / 1000));
      prev = now;
      if (on !== lastMode) {
        lastMode = on;
        relWin = [];
        prevSpeed = -1;
        lateDrops = 0;
      }
      const D = JB_BASE + dep; // playout delay relative to sender clock

      // ---- sender: 30Hz state packets over a jittery link
      while (nextSend <= now) {
        const st = truth(nextSend, T0);
        const h1 = netHash01(seq * 7 + 3);
        const h2 = netHash01(seq * 13 + 11);
        const j = jit * (h1 < 0.25 ? 0.75 + 0.25 * h2 : 0.55 * h2);
        const pkt: Pkt = { seq, sentT: nextSend, arriveT: nextSend + JB_BASE + j, x: st.x, y: st.y, late: false };
        inflight.push(pkt);
        store.set(seq, pkt);
        seq += 1;
        nextSend += JB_TICK;
      }

      // ---- receiver: raw arrivals
      for (let i = inflight.length - 1; i >= 0; i--) {
        const p = inflight[i];
        if (p.arriveT > now) continue;
        inflight.splice(i, 1);
        arrivals.push({ t: p.arriveT, late: p.arriveT > p.sentT + D, seq: p.seq });
        if (p.seq > latestSeq) {
          latestSeq = p.seq;
          // raw mode: start a fixed-length tween toward this packet the instant it lands
          tween = { fx: disp.x, fy: disp.y, tx: p.x, ty: p.y, t0: now };
        }
      }

      // ---- jitter buffer: resolve each playout deadline on an even clock
      while (true) {
        const deadline = T0 + nextResolve * JB_TICK + D;
        if (deadline > now) break;
        const p = store.get(nextResolve);
        const ok = !!p && p.arriveT <= deadline;
        if (ok && p) {
          played.set(nextResolve, { x: p.x, y: p.y });
        } else {
          if (propsRef.current.enabled) lateDrops += 1;
          if (p) p.late = true;
          const a = played.get(nextResolve - 1);
          const b = played.get(nextResolve - 2);
          played.set(nextResolve, a && b ? { x: a.x + (a.x - b.x), y: a.y + (a.y - b.y) } : a ?? { x: layout.cx, y: layout.cy });
        }
        ticks.push({ t: deadline, miss: !ok });
        played.delete(nextResolve - 6);
        store.delete(nextResolve - 10);
        nextResolve += 1;
      }
      arrivals = arrivals.filter((a) => a.t > now - 650);
      ticks = ticks.filter((t) => t.t > now - 650);

      // ---- display position
      if (on) {
        const r = now - D - JB_TICK - T0;
        const k = Math.floor(r / JB_TICK);
        const f = (r - k * JB_TICK) / JB_TICK;
        const a = played.get(k);
        const b = played.get(k + 1);
        if (a && b) {
          disp = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
        }
      } else {
        const f = clamp01((now - tween.t0) / JB_TICK);
        disp = { x: tween.fx + (tween.tx - tween.fx) * f, y: tween.fy + (tween.ty - tween.fy) * f };
      }

      // ---- smoothness: relative frame-to-frame change of displayed speed
      const speed = Math.hypot(disp.x - prevDisp.x, disp.y - prevDisp.y) / dt;
      prevDisp = { ...disp };
      if (prevSpeed >= 0) {
        relWin.push(Math.abs(speed - prevSpeed) / Math.max(60, (speed + prevSpeed) / 2));
        if (relWin.length > 90) relWin.shift();
      }
      const hot = prevSpeed >= 0 && Math.abs(speed - prevSpeed) > 140;
      prevSpeed = speed;
      if (relWin.length > 10) {
        const m = relWin.reduce((x, y) => x + y, 0) / relWin.length;
        const target = 100 * Math.exp(-3.2 * m);
        smooth += (target - smooth) * 0.08;
      }
      trail.push({ x: disp.x, y: disp.y, hot });
      if (trail.length > 60) trail.shift();

      // buffer fill: packets arrived but not yet played out
      let fillCount = 0;
      store.forEach((p) => {
        if (p.seq >= nextResolve && p.arriveT <= now) fillCount += 1;
      });
      const cap = Math.max(1, Math.round(dep / JB_TICK));
      const fillPct = on ? clamp01(fillCount / cap) : 0;
      const addedDelay = on ? dep : 0;

      // ---------------------------------------------------------------- render
      netBackdrop(ctx, w, h, 'SCENE · JITTER BUFFER', 'STREAMED DRONE', '30 Hz state packets over a jittery link — arrival times are anything but even.');
      const accent = on ? NET_CYAN : '#f45b7a';
      ctx.fillStyle = accent;
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillText(on ? `JITTER BUFFER ON · PLAYOUT DELAY ${Math.round(D)}ms` : 'RAW ARRIVAL RENDER · NO BUFFER', 18, 100);

      // true path
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const tt = (i / 160) * Math.PI * 2;
        const px = layout.cx + layout.A * Math.sin(tt);
        const py = layout.cy + layout.B * Math.sin((2.1 / 1.3) * tt + 0.6);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.lineWidth = 2.5;
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1];
        const b = trail[i];
        const al = i / trail.length;
        ctx.strokeStyle = b.hot ? `rgba(244,91,122,${0.3 + al * 0.7})` : `rgba(6,182,212,${al * 0.55})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      if (xOn) {
        const tr = truth(now, T0);
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(tr.x - 11, tr.y - 11, 22, 22);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.fillText('TRUE (now)', tr.x + 14, tr.y - 12);
      }

      // drone
      const ang = Math.atan2(disp.y - (trail[Math.max(0, trail.length - 4)]?.y ?? disp.y), disp.x - (trail[Math.max(0, trail.length - 4)]?.x ?? disp.x));
      ctx.save();
      ctx.translate(disp.x, disp.y);
      ctx.rotate(ang);
      ctx.fillStyle = on ? NET_CYAN : '#9896a0';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, 9);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10, -9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // X-ray: arrival vs playout timeline
      const tlY = h - 120;
      if (xOn) {
        const x0 = 18;
        const x1 = w - 18;
        const span = 600;
        const tx = (t: number) => x1 - ((now - t) / span) * (x1 - x0);
        ctx.fillStyle = 'rgba(19,19,24,0.92)';
        ctx.fillRect(x0 - 8, tlY - 26, x1 - x0 + 16, 112);
        ctx.strokeStyle = NET_LINE;
        ctx.lineWidth = 1;
        ctx.strokeRect(x0 - 8, tlY - 26, x1 - x0 + 16, 112);
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillStyle = '#f5b82e';
        ctx.fillText('ARRIVAL (erratic)', x0, tlY - 12);
        ctx.fillStyle = on ? NET_CYAN : 'rgba(150,150,160,0.8)';
        ctx.fillText(on ? 'PLAYOUT (even 33.3ms)' : 'PLAYOUT (buffer off)', x0, tlY + 52);
        for (const a of arrivals) {
          const px = tx(a.t);
          ctx.fillStyle = a.late ? '#f45b7a' : '#f5b82e';
          ctx.fillRect(px - 2, tlY - 2, 4, 20);
        }
        if (on) {
          for (const t of ticks) {
            const px = tx(t.t);
            ctx.fillStyle = t.miss ? '#f45b7a' : NET_CYAN;
            ctx.fillRect(px - 1.5, tlY + 56, 3, 18);
          }
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          for (const a of arrivals) {
            const t = ticks.find((q) => Math.abs(q.t - (T0 + a.seq * JB_TICK + D)) < 1);
            if (!t) continue;
            ctx.beginPath();
            ctx.moveTo(tx(a.t), tlY + 18);
            ctx.lineTo(tx(t.t), tlY + 56);
            ctx.stroke();
          }
        }
        // buffer fill gauge
        ctx.fillStyle = '#050507';
        ctx.fillRect(w - 230, tlY + 38, 150, 8);
        ctx.fillStyle = fillPct < 0.25 ? '#f45b7a' : '#34d399';
        ctx.fillRect(w - 230, tlY + 38, 150 * fillPct, 8);
        ctx.fillStyle = '#e8e8ee';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText(`FILL ${fillCount}/${cap} pkts`, w - 230, tlY + 30);
        ctx.fillStyle = lateDrops ? '#f45b7a' : '#e8e8ee';
        ctx.fillText(`LATE DROPS ${on ? lateDrops : '—'}`, w - 230, tlY + 62);
      }

      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(
        `SMOOTH ${Math.round(smooth)}%   ADDED DELAY ${Math.round(addedDelay)}ms   LATE DROPS ${on ? lateDrops : '—'}   FILL ${on ? Math.round(fillPct * 100) : 0}%   JITTER ${Math.round(jit)}ms`,
        18,
        h - 16
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(`SMOOTH ${Math.round(smooth)}% · +${Math.round(addedDelay)}ms · DROPS ${on ? lateDrops : '—'} · FILL ${Math.round(fillPct * 100)}%`);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   WAVE 6 LABS: Server Reconciliation, Delta Encoding, Interest Management, Minimap & Compass
   ============================================================================ */

interface NetBtn {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const netDrawBtn = (
  ctx: CanvasRenderingContext2D,
  b: NetBtn,
  label: string,
  on: boolean,
  accent: string
) => {
  ctx.fillStyle = NET_PANEL_2;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  if (on) {
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = accent;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = on ? accent : NET_LINE;
  ctx.lineWidth = 1;
  ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
  ctx.fillStyle = on ? '#ffffff' : 'rgba(220,218,226,0.85)';
  ctx.font = '700 10px "Silkscreen", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
};

const netPointerLocal = (canvas: HTMLCanvasElement, e: PointerEvent) => {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};

const netBtnAt = (btns: NetBtn[], x: number, y: number): NetBtn | null => {
  for (const b of btns) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
};

/* ----------------------------------------------------------------------------
   LAB 22: SERVER RECONCILIATION (rewind to authoritative state, replay unacked inputs)
   ---------------------------------------------------------------------------- */
const RC_DT = 1 / 60;
const RC_SPEED = 230; // px/s
const RC_HALF = 11;
const RC_SNAP_EVERY = 3; // server sends a snapshot every 3rd processed input (20 Hz)

const ServerReconciliationLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rtt = params.rtt ?? 180;
  const propsRef = useRef({ enabled, rtt, xray, onReadout });
  propsRef.current = { enabled, rtt, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const keys = attachNetKeys();
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'default';

    interface Inp {
      seq: number;
      dx: number;
      dy: number;
    }
    interface ToServer {
      at: number;
      inp: Inp;
    }
    interface ToClient {
      at: number;
      x: number;
      y: number;
      ack: number;
    }
    type P = { x: number; y: number };

    let arena = { x0: 20, y0: 98, x1: 700, y1: 380 };
    const applyInput = (p: P, dx: number, dy: number) => {
      p.x = Math.max(arena.x0 + RC_HALF, Math.min(arena.x1 - RC_HALF, p.x + dx * RC_SPEED * RC_DT));
      p.y = Math.max(arena.y0 + RC_HALF, Math.min(arena.y1 - RC_HALF, p.y + dy * RC_SPEED * RC_DT));
    };

    let inited = false;
    const client: P = { x: 0, y: 0 };
    const server: P = { x: 0, y: 0 };
    const ghost: P = { x: 0, y: 0 }; // last snapshot that actually reached the client
    let ghostAck = 0;
    let seq = 0;
    let unacked: Inp[] = [];
    let toServer: ToServer[] = [];
    let toClient: ToClient[] = [];
    let serverProcessed = 0;
    let lastAckSeen = 0;
    let serverDir: P = { x: 0, y: 0 };
    let patrol = true;
    let patrolA = 0;
    let pushQueued = false;
    let pushFlash = -9999;
    let pushAt: P = { x: 0, y: 0 };
    let replayPath: { pts: P[]; t: number } | null = null;
    let scar: { from: P; to: P; t: number; lost: number } | null = null;
    let replayStamps: number[] = [];
    let deltaHold = 0;
    let totalLostPx = 0;
    const trail: P[] = [];
    let btns: NetBtn[] = [];

    const onDown = (e: PointerEvent) => {
      const pt = netPointerLocal(canvas, e);
      const b = netBtnAt(btns, pt.x, pt.y);
      if (!b) return;
      if (b.id === 'push') {
        pushQueued = true;
        soundEngine.playKnobTick(0.9);
      } else if (b.id === 'patrol') {
        patrol = !patrol;
        soundEngine.playKnobTick(0.6);
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    let rafId = 0;
    let last = performance.now();
    let acc = 0;
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: on, rtt: R, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      arena = { x0: 20, y0: 98, x1: w - 20, y1: h - 112 };
      if (!inited) {
        inited = true;
        const cx = (arena.x0 + arena.x1) / 2;
        const cy = (arena.y0 + arena.y1) / 2;
        client.x = server.x = ghost.x = cx;
        client.y = server.y = ghost.y = cy;
      }
      acc += Math.min(0.1, (now - last) / 1000);
      last = now;

      // ---- server: external pushback (knockback / collision) lands on the authority only
      if (pushQueued) {
        pushQueued = false;
        const m = Math.hypot(serverDir.x, serverDir.y);
        const ux = m > 0.01 ? -serverDir.x / m : 0;
        const uy = m > 0.01 ? -serverDir.y / m : -1;
        server.x = Math.max(arena.x0 + RC_HALF, Math.min(arena.x1 - RC_HALF, server.x + ux * 120));
        server.y = Math.max(arena.y0 + RC_HALF, Math.min(arena.y1 - RC_HALF, server.y + uy * 120));
        pushFlash = now;
        pushAt = { x: server.x, y: server.y };
      }

      // ---- fixed 60 Hz client step: sample input, predict, buffer, ship to server
      while (acc >= RC_DT) {
        acc -= RC_DT;
        let { dx, dy } = keys.axis();
        const manual = dx !== 0 || dy !== 0;
        if (!manual && patrol && now - keys.state.lastActivity > 500) {
          patrolA += 1.5 * RC_DT;
          dx = Math.cos(patrolA);
          dy = Math.sin(patrolA);
        } else {
          const m = Math.hypot(dx, dy);
          if (m > 0) {
            dx /= m;
            dy /= m;
          }
        }
        seq += 1;
        const inp: Inp = { seq, dx, dy };
        applyInput(client, dx, dy);
        unacked.push(inp);
        toServer.push({ at: now + R / 2, inp });
      }

      // ---- server: process inputs that have arrived, emit 20 Hz snapshots
      if (toServer.some((s) => s.at <= now)) {
        const due = toServer.filter((s) => s.at <= now).sort((a, b) => a.inp.seq - b.inp.seq);
        toServer = toServer.filter((s) => s.at > now);
        for (const s of due) {
          applyInput(server, s.inp.dx, s.inp.dy);
          serverProcessed = s.inp.seq;
          if (s.inp.dx !== 0 || s.inp.dy !== 0) serverDir = { x: s.inp.dx, y: s.inp.dy };
          if (s.inp.seq % RC_SNAP_EVERY === 0) {
            toClient.push({ at: now + R / 2, x: server.x, y: server.y, ack: s.inp.seq });
          }
        }
      }

      // ---- client: authoritative snapshots arrive (a full RTT after the inputs they acknowledge)
      if (toClient.some((s) => s.at <= now)) {
        const due = toClient.filter((s) => s.at <= now).sort((a, b) => a.ack - b.ack);
        toClient = toClient.filter((s) => s.at > now);
        for (const snap of due) {
          if (snap.ack < lastAckSeen) continue;
          lastAckSeen = snap.ack;
          ghost.x = snap.x;
          ghost.y = snap.y;
          ghostAck = snap.ack;
          const before = { x: client.x, y: client.y };
          while (unacked.length && unacked[0].seq <= snap.ack) unacked.shift();
          if (on) {
            // rewind to the authoritative state, then replay every unacknowledged input at once
            const p: P = { x: snap.x, y: snap.y };
            const pts: P[] = [{ x: p.x, y: p.y }];
            for (const inp of unacked) {
              applyInput(p, inp.dx, inp.dy);
              pts.push({ x: p.x, y: p.y });
            }
            client.x = p.x;
            client.y = p.y;
            replayPath = { pts, t: now };
            replayStamps.push(now);
          } else {
            // naive: trust the (old) server position, forget what we pressed since
            client.x = snap.x;
            client.y = snap.y;
          }
          const moved = Math.hypot(client.x - before.x, client.y - before.y);
          deltaHold = Math.max(deltaHold, moved);
          if (!on && moved > 0.5) {
            totalLostPx += moved;
            scar = { from: before, to: { x: client.x, y: client.y }, t: now, lost: unacked.length };
          }
        }
      }
      deltaHold *= 0.94;
      replayStamps = replayStamps.filter((t) => t > now - 1000);
      trail.push({ x: client.x, y: client.y });
      if (trail.length > 50) trail.shift();

      // ---------------------------------------------------------------- render
      netBackdrop(ctx, w, h, 'SCENE · SERVER RECONCILIATION', 'ARENA PATROL', 'WASD / Arrows to steer — idle for 0.5s and the auto-patrol takes over.');
      btns = [
        { id: 'push', x: w - 18 - 190 - 8 - 130, y: 14, w: 190, h: 26 },
        { id: 'patrol', x: w - 18 - 130, y: 14, w: 130, h: 26 },
      ];
      netDrawBtn(ctx, btns[0], 'INJECT SERVER PUSHBACK', now - pushFlash < 300, '#f5b82e');
      netDrawBtn(ctx, btns[1], patrol ? 'AUTO-PATROL: ON' : 'AUTO-PATROL: OFF', patrol, NET_CYAN);

      const accent = on ? NET_CYAN : '#f45b7a';
      ctx.fillStyle = accent;
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillText(
        on ? 'RECONCILIATION ON · REWIND + REPLAY' : 'RECONCILIATION OFF · NAIVE SNAP TO OLD SERVER STATE',
        18,
        92
      );

      ctx.fillStyle = 'rgba(19,19,24,0.9)';
      ctx.fillRect(arena.x0, arena.y0, arena.x1 - arena.x0, arena.y1 - arena.y0);
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(arena.x0 + 0.5, arena.y0 + 0.5, arena.x1 - arena.x0 - 1, arena.y1 - arena.y0 - 1);

      // trail
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1];
        const b = trail[i];
        const al = i / trail.length;
        ctx.strokeStyle = on ? `rgba(6,182,212,${al * 0.4})` : `rgba(244,91,122,${al * 0.4})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // naive-snap scar: the position jump that just erased your inputs
      if (scar && now - scar.t < 450) {
        const al = 1 - (now - scar.t) / 450;
        ctx.strokeStyle = `rgba(244,91,122,${al})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(scar.from.x, scar.from.y);
        ctx.lineTo(scar.to.x, scar.to.y);
        ctx.stroke();
        ctx.fillStyle = `rgba(244,91,122,${al})`;
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(`-${scar.lost} INPUTS ERASED`, scar.to.x + 16, scar.to.y - 14);
      }

      // green replay arc: authoritative state → reconciled client state
      if (xOn && replayPath && now - replayPath.t < 700) {
        const al = 1 - (now - replayPath.t) / 700;
        ctx.strokeStyle = `rgba(52,211,153,${0.25 + al * 0.75})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        replayPath.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        const a = replayPath.pts[0];
        ctx.fillStyle = `rgba(52,211,153,${al})`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // X-ray: authoritative ghost (RTT ago) + true server position
      if (xOn) {
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(ghost.x - RC_HALF, ghost.y - RC_HALF, RC_HALF * 2, RC_HALF * 2);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.fillText(`SERVER GHOST · ack #${ghostAck}`, ghost.x + 16, ghost.y + 4);
        ctx.strokeStyle = 'rgba(245,184,46,0.8)';
        ctx.strokeRect(server.x - 5, server.y - 5, 10, 10);
        ctx.fillStyle = 'rgba(245,184,46,0.9)';
        ctx.fillText('SERVER NOW', server.x + 10, server.y - 8);
      }
      if (now - pushFlash < 600) {
        const al = 1 - (now - pushFlash) / 600;
        ctx.strokeStyle = `rgba(245,184,46,${al})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pushAt.x, pushAt.y, 10 + (1 - al) * 40, 0, Math.PI * 2);
        ctx.stroke();
      }

      // client avatar
      ctx.fillStyle = on ? NET_CYAN : '#f45b7a';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.fillRect(client.x - RC_HALF, client.y - RC_HALF, RC_HALF * 2, RC_HALF * 2);
      ctx.strokeRect(client.x - RC_HALF, client.y - RC_HALF, RC_HALF * 2, RC_HALF * 2);
      ctx.fillStyle = '#050507';
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', client.x, client.y + 3);
      ctx.textAlign = 'left';

      // X-ray: unacknowledged input ring buffer
      const stripY = h - 100;
      if (xOn) {
        ctx.fillStyle = 'rgba(19,19,24,0.92)';
        ctx.fillRect(18, stripY, w - 36, 54);
        ctx.strokeStyle = NET_LINE;
        ctx.strokeRect(18.5, stripY + 0.5, w - 37, 53);
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillStyle = on ? NET_CYAN : '#f45b7a';
        ctx.fillText(
          on ? 'UNACKED INPUT BUFFER · REPLAYED ON EVERY SNAPSHOT' : 'UNACKED INPUT BUFFER · DISCARDED BY THE NAIVE SNAP',
          28,
          stripY + 14
        );
        const cellW = 12;
        const cap = Math.max(4, Math.floor((w - 70) / cellW));
        const shown = unacked.slice(-cap);
        shown.forEach((inp, i) => {
          const cx = 28 + i * cellW;
          const moving = inp.dx !== 0 || inp.dy !== 0;
          ctx.fillStyle = on ? (moving ? NET_CYAN : 'rgba(6,182,212,0.4)') : moving ? '#f45b7a' : 'rgba(244,91,122,0.4)';
          ctx.fillRect(cx, stripY + 22, cellW - 2, 20);
        });
        ctx.fillStyle = 'rgba(220,218,226,0.75)';
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        if (shown.length) {
          ctx.fillText(`#${shown[0].seq}`, 28, stripY + 51);
          ctx.textAlign = 'right';
          ctx.fillText(`#${shown[shown.length - 1].seq}${unacked.length > cap ? `  (+${unacked.length - cap} older)` : ''}`, 28 + shown.length * cellW - 2, stripY + 51);
          ctx.textAlign = 'left';
        }
      }

      const unackedN = unacked.length;
      const rps = replayStamps.length;
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(
        `UNACKED ${unackedN}   REPLAYS/s ${rps}   Δ ${deltaHold.toFixed(1)}px   RTT ${Math.round(R)}ms`,
        18,
        h - 16
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(`UNACKED ${unackedN} · REPLAYS/s ${rps} · Δ ${deltaHold.toFixed(1)}px · RTT ${Math.round(R)}ms${on ? '' : ` · LOST ${Math.round(totalLostPx)}px`}`);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      keys.detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 23: SNAPSHOT COMPRESSION / DELTA ENCODING (dirty mask + quantized deltas vs acked baseline)
   ---------------------------------------------------------------------------- */
const SD_TICK = 1000 / 30;
const SD_MAX = 120;
const SD_ACK_LAG = 4; // ticks until the client's ack lets the server advance the baseline
const SD_HIST = 8;
const SD_FULL_BYTES = 32;
const SD_HEADER_BITS = 64; // tick(32) + baselineTick(16) + entityCount(16)
const SD_FIELD_BITS = 27; // x(10) + y(10) + facing(6) + hpChanged(1)
const SD_HP_BITS = 7;
const SD_BUDGET = 64; // KB/s

const SnapshotDeltaLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const count = params.entities ?? 75;
  const propsRef = useRef({ enabled, count, xray, onReadout });
  propsRef.current = { enabled, count, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    interface Ent {
      u: number;
      v: number;
      vx: number;
      vy: number;
      active: boolean;
      until: number;
      hp: number;
      team: number;
      face: number;
    }
    const ents: Ent[] = [];
    // quantized state: [qx, qy, qface, hp] per entity
    const hist: Int16Array[] = [];
    for (let i = 0; i < SD_HIST; i++) hist.push(new Int16Array(SD_MAX * 4));
    const dirtyFlags = new Uint8Array(SD_MAX);

    let rnd = 4242;
    const rand = () => netHash01(rnd++);
    const quant = (e: Ent, out: Int16Array, i: number) => {
      out[i * 4] = Math.round(e.u * 1023);
      out[i * 4 + 1] = Math.round(e.v * 1023);
      out[i * 4 + 2] = e.face;
      out[i * 4 + 3] = e.hp;
    };
    const setActivity = (e: Ent, now: number) => {
      e.active = rand() < 0.25;
      e.until = now + 1500 + rand() * 2500;
      if (e.active) {
        const a = rand() * Math.PI * 2;
        const sp = 0.07 + rand() * 0.07;
        e.vx = Math.cos(a) * sp;
        e.vy = Math.sin(a) * sp;
        e.face = Math.round(((a / (Math.PI * 2) + 1) % 1) * 63);
      } else {
        e.vx = 0;
        e.vy = 0;
      }
    };
    for (let i = 0; i < SD_MAX; i++) {
      const e: Ent = {
        u: 0.03 + rand() * 0.94,
        v: 0.03 + rand() * 0.94,
        vx: 0,
        vy: 0,
        active: false,
        until: 0,
        hp: 100,
        team: i % 2,
        face: Math.floor(rand() * 64),
      };
      ents.push(e);
    }
    const t0 = performance.now();
    ents.forEach((e) => setActivity(e, t0));
    for (let k = 0; k < SD_HIST; k++) ents.forEach((e, i) => quant(e, hist[k], i));

    let tick = 0;
    let nextTick = t0;
    let dirtyN = 0;
    let bytesNow = 0;
    const bwWindow: number[] = [];
    let lastBreak = { header: 0, mask: 0, payload: 0, full: 0 };
    let rafId = 0;
    let frame = 0;
    let lastFrameT = t0;

    const loop = (now: number) => {
      const { enabled: on, count: N0, xray: xOn, onReadout: report } = propsRef.current;
      const N = Math.max(1, Math.min(SD_MAX, Math.round(N0)));
      const { w, h } = netPrep(canvas, ctx);
      const ar = { x0: 18, y0: 98, x1: w - 18, y1: h - 134 };
      const aw = Math.max(40, ar.x1 - ar.x0);
      const ah = Math.max(40, ar.y1 - ar.y0);
      if (now - lastFrameT > 500) nextTick = now;
      lastFrameT = now;

      // ---- fixed 30 Hz server simulation + snapshot encode
      let guard = 0;
      while (nextTick <= now && guard++ < 6) {
        const dt = SD_TICK / 1000;
        for (let i = 0; i < SD_MAX; i++) {
          const e = ents[i];
          if (now >= e.until) setActivity(e, nextTick);
          if (e.active) {
            e.u += e.vx * dt;
            e.v += e.vy * dt;
            if (e.u < 0.02 || e.u > 0.98) {
              e.vx = -e.vx;
              e.u = Math.max(0.02, Math.min(0.98, e.u));
            }
            if (e.v < 0.02 || e.v > 0.98) {
              e.vy = -e.vy;
              e.v = Math.max(0.02, Math.min(0.98, e.v));
            }
            e.face = Math.round((((Math.atan2(e.vy, e.vx) / (Math.PI * 2)) % 1) + 1) % 1 * 63);
            if (rand() < 0.05) {
              e.hp -= 1 + Math.floor(rand() * 6);
              if (e.hp <= 0) e.hp = 100;
            }
          }
        }
        tick += 1;
        const cur = hist[tick % SD_HIST];
        const base = hist[(tick - SD_ACK_LAG + SD_HIST * 4) % SD_HIST];
        let d = 0;
        let hpc = 0;
        for (let i = 0; i < SD_MAX; i++) {
          quant(ents[i], cur, i);
          if (i >= N) {
            dirtyFlags[i] = 0;
            continue;
          }
          const hpDiff = cur[i * 4 + 3] !== base[i * 4 + 3];
          const posDiff =
            cur[i * 4] !== base[i * 4] || cur[i * 4 + 1] !== base[i * 4 + 1] || cur[i * 4 + 2] !== base[i * 4 + 2];
          const dirty = hpDiff || posDiff;
          dirtyFlags[i] = dirty ? 1 : 0;
          if (dirty) d += 1;
          if (hpDiff) hpc += 1;
        }
        dirtyN = d;
        const fullBytes = SD_FULL_BYTES * N;
        const headerBits = SD_HEADER_BITS;
        const maskBits = N;
        const payloadBits = d * SD_FIELD_BITS + hpc * SD_HP_BITS;
        const deltaBytes = Math.ceil((headerBits + maskBits + payloadBits) / 8);
        bytesNow = on ? deltaBytes : fullBytes;
        lastBreak = {
          header: headerBits / 8,
          mask: maskBits / 8,
          payload: payloadBits / 8,
          full: fullBytes,
        };
        bwWindow.push(bytesNow);
        if (bwWindow.length > 30) bwWindow.shift();
        nextTick += SD_TICK;
      }

      const avgBytes = bwWindow.length ? bwWindow.reduce((a, b) => a + b, 0) / bwWindow.length : 0;
      const kbps = (avgBytes * 30) / 1000;
      const fullKbps = (SD_FULL_BYTES * N * 30) / 1000;
      const ratio = fullKbps / Math.max(0.001, kbps);
      const over = kbps > SD_BUDGET;

      // ---------------------------------------------------------------- render
      netBackdrop(ctx, w, h, 'SCENE · SNAPSHOT DELTA ENCODING', 'THE BATTLEGROUND', 'Roughly a quarter of the units fight; the rest stand idle.');
      const accent = on ? NET_CYAN : '#f45b7a';
      ctx.fillStyle = accent;
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillText(
        on ? 'DELTA ENCODING ON · DIRTY MASK + 10-BIT DELTAS' : 'FULL SNAPSHOTS · 32 B × EVERY ENTITY × 30 Hz',
        18,
        92
      );

      ctx.fillStyle = 'rgba(19,19,24,0.9)';
      ctx.fillRect(ar.x0, ar.y0, aw, ah);
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(ar.x0 + 0.5, ar.y0 + 0.5, aw - 1, ah - 1);

      for (let i = 0; i < N; i++) {
        const e = ents[i];
        const x = ar.x0 + e.u * aw;
        const y = ar.y0 + e.v * ah;
        const dirty = dirtyFlags[i] === 1;
        let col: string;
        if (xOn) {
          col = on ? (dirty ? NET_CYAN : 'rgba(110,110,122,0.55)') : '#f45b7a';
        } else {
          col = e.team === 0 ? '#e8e8ee' : '#a78bfa';
          if (!e.active) col = e.team === 0 ? 'rgba(232,232,238,0.55)' : 'rgba(167,139,250,0.55)';
        }
        if (xOn && on && dirty) {
          ctx.strokeStyle = 'rgba(6,182,212,0.45)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x - 7.5, y - 7.5, 15, 15);
        }
        ctx.fillStyle = col;
        ctx.fillRect(x - 3.5, y - 3.5, 7, 7);
        if (e.active && !xOn) {
          ctx.strokeStyle = 'rgba(245,184,46,0.7)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x - 6.5, y - 6.5, 13, 13);
        }
      }

      // bandwidth vs budget
      const barX = 18;
      const barW = w - 36;
      const barY = h - 100;
      const scaleMax = Math.max(SD_BUDGET * 1.5, kbps * 1.05);
      ctx.fillStyle = '#e8e8ee';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText(`BANDWIDTH ${kbps.toFixed(1)} / ${SD_BUDGET} KB/s BUDGET`, barX, barY - 6);
      ctx.fillStyle = '#050507';
      ctx.fillRect(barX, barY, barW, 14);
      ctx.fillStyle = over ? '#f45b7a' : kbps > SD_BUDGET * 0.7 ? '#f5b82e' : '#34d399';
      ctx.fillRect(barX, barY, barW * Math.min(1, kbps / scaleMax), 14);
      const capX = barX + barW * (SD_BUDGET / scaleMax);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(capX, barY - 4);
      ctx.lineTo(capX, barY + 18);
      ctx.stroke();
      if (over) {
        ctx.fillStyle = '#f45b7a';
        ctx.textAlign = 'right';
        ctx.fillText(`OVER CAP +${Math.round(((kbps - SD_BUDGET) / SD_BUDGET) * 100)}%`, barX + barW, barY - 6);
        ctx.textAlign = 'left';
      }

      // packet bit breakdown
      if (xOn) {
        const py = h - 62;
        const tot = Math.max(1, lastBreak.full);
        ctx.font = '700 9px "Silkscreen", monospace';
        ctx.fillStyle = 'rgba(220,218,226,0.8)';
        ctx.fillText(
          on
            ? `PACKET ${bytesNow} B of ${lastBreak.full} B FULL`
            : `PACKET ${lastBreak.full} B · NOTHING SAVED`,
          barX,
          py - 5
        );
        ctx.fillStyle = '#050507';
        ctx.fillRect(barX, py, barW, 12);
        if (on) {
          let cx = barX;
          const seg = (bytes: number, color: string, label: string) => {
            const sw = (bytes / tot) * barW;
            ctx.fillStyle = color;
            ctx.fillRect(cx, py, Math.max(1, sw), 12);
            if (sw > 52) {
              ctx.fillStyle = '#050507';
              ctx.font = '700 8px "Silkscreen", monospace';
              ctx.fillText(label, cx + 3, py + 9);
            }
            cx += sw;
          };
          seg(lastBreak.header, '#60a5fa', 'HEADER');
          seg(lastBreak.mask, '#f5b82e', 'DIRTY MASK');
          seg(lastBreak.payload, NET_CYAN, 'DELTA PAYLOAD');
          const saved = Math.max(0, lastBreak.full - bytesNow);
          const sw = (saved / tot) * barW;
          ctx.fillStyle = 'rgba(52,211,153,0.2)';
          ctx.fillRect(cx, py, sw, 12);
          ctx.fillStyle = '#34d399';
          ctx.font = '700 8px "Silkscreen", monospace';
          ctx.fillText(`SAVED BYTES ${saved}`, cx + 6, py + 9);
        } else {
          ctx.fillStyle = '#f45b7a';
          ctx.fillRect(barX, py, barW, 12);
          ctx.fillStyle = '#050507';
          ctx.font = '700 8px "Silkscreen", monospace';
          ctx.fillText(`FULL SNAPSHOT · ${N} × 32 B`, barX + 4, py + 9);
        }
      }

      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(
        `BANDWIDTH ${kbps.toFixed(1)} KB/s   RATIO ${ratio.toFixed(1)}×   DIRTY ${on ? dirtyN : N}/${N}   PACKET ${bytesNow} B`,
        18,
        h - 16
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(`${kbps.toFixed(1)} KB/s · ${ratio.toFixed(1)}× · DIRTY ${on ? dirtyN : N}/${N} · ${bytesNow} B`);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 24: INTEREST MANAGEMENT / RELEVANCY (spatial-hash grid + hysteresis radius)
   ---------------------------------------------------------------------------- */
const IM_COUNT = 80;
const IM_CELL = 64;
const IM_BYTES = 32; // bytes per replicated entity per tick
const IM_HZ = 20;

const InterestManagementLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const radius = params.radius ?? 125;
  const propsRef = useRef({ enabled, radius, xray, onReadout });
  propsRef.current = { enabled, radius, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const keys = attachNetKeys();
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';

    interface Npc {
      x: number;
      y: number;
      a: number;
      sp: number;
      team: number;
    }
    let rnd = 777;
    const rand = () => netHash01(rnd++);
    let arena = { x0: 18, y0: 98, x1: 760, y1: 460 };
    const npcs: Npc[] = [];
    let inited = false;
    const player = { x: 0, y: 0 };
    const rel = new Uint8Array(IM_COUNT);
    let dragging = false;
    let target = { x: 0, y: 0 };

    const onDown = (e: PointerEvent) => {
      const p = netPointerLocal(canvas, e);
      dragging = true;
      target = p;
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) target = netPointerLocal(canvas, e);
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      canvas.style.cursor = 'grab';
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    let rafId = 0;
    let last = performance.now();
    let frame = 0;
    let savedSmooth = 0;

    const loop = (now: number) => {
      const { enabled: on, radius: R, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      arena = { x0: 18, y0: 98, x1: w - 18, y1: h - 46 };
      const aw = arena.x1 - arena.x0;
      const ah = arena.y1 - arena.y0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!inited) {
        inited = true;
        player.x = arena.x0 + aw / 2;
        player.y = arena.y0 + ah / 2;
        target = { x: player.x, y: player.y };
        for (let i = 0; i < IM_COUNT; i++) {
          npcs.push({
            x: arena.x0 + 10 + rand() * Math.max(10, aw - 20),
            y: arena.y0 + 10 + rand() * Math.max(10, ah - 20),
            a: rand() * Math.PI * 2,
            sp: 22 + rand() * 38,
            team: i % 2,
          });
        }
      }

      // ---- player movement (keys or click-drag)
      const ax = keys.axis();
      if (ax.dx !== 0 || ax.dy !== 0) {
        const m = Math.hypot(ax.dx, ax.dy);
        player.x += (ax.dx / m) * 230 * dt;
        player.y += (ax.dy / m) * 230 * dt;
        target = { x: player.x, y: player.y };
      } else if (dragging) {
        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const d = Math.hypot(dx, dy);
        if (d > 1) {
          const s = Math.min(d, 420 * dt);
          player.x += (dx / d) * s;
          player.y += (dy / d) * s;
        }
      }
      player.x = Math.max(arena.x0 + 8, Math.min(arena.x1 - 8, player.x));
      player.y = Math.max(arena.y0 + 8, Math.min(arena.y1 - 8, player.y));

      // ---- wander
      for (const n of npcs) {
        n.a += (rand() - 0.5) * 3 * dt;
        n.x += Math.cos(n.a) * n.sp * dt;
        n.y += Math.sin(n.a) * n.sp * dt;
        if (n.x < arena.x0 + 4 || n.x > arena.x1 - 4) {
          n.a = Math.PI - n.a;
          n.x = Math.max(arena.x0 + 4, Math.min(arena.x1 - 4, n.x));
        }
        if (n.y < arena.y0 + 4 || n.y > arena.y1 - 4) {
          n.a = -n.a;
          n.y = Math.max(arena.y0 + 4, Math.min(arena.y1 - 4, n.y));
        }
      }

      // ---- server relevancy: spatial hash grid, query only the cells under the interest circle
      const hyst = Math.max(14, R * 0.18);
      const outer = R + hyst;
      const cols = Math.ceil(aw / IM_CELL);
      const rows = Math.ceil(ah / IM_CELL);
      const grid = new Map<number, number[]>();
      npcs.forEach((n, i) => {
        const cx = Math.floor((n.x - arena.x0) / IM_CELL);
        const cy = Math.floor((n.y - arena.y0) / IM_CELL);
        const key = cy * cols + cx;
        const bucket = grid.get(key);
        if (bucket) bucket.push(i);
        else grid.set(key, [i]);
      });
      const activeCells: number[] = [];
      const cMinX = Math.max(0, Math.floor((player.x - outer - arena.x0) / IM_CELL));
      const cMaxX = Math.min(cols - 1, Math.floor((player.x + outer - arena.x0) / IM_CELL));
      const cMinY = Math.max(0, Math.floor((player.y - outer - arena.y0) / IM_CELL));
      const cMaxY = Math.min(rows - 1, Math.floor((player.y + outer - arena.y0) / IM_CELL));
      const nextRel = new Uint8Array(IM_COUNT);
      for (let cy = cMinY; cy <= cMaxY; cy++) {
        for (let cx = cMinX; cx <= cMaxX; cx++) {
          const rx = arena.x0 + cx * IM_CELL;
          const ry = arena.y0 + cy * IM_CELL;
          const nx = Math.max(rx, Math.min(player.x, rx + IM_CELL));
          const ny = Math.max(ry, Math.min(player.y, ry + IM_CELL));
          if (Math.hypot(nx - player.x, ny - player.y) > outer) continue;
          activeCells.push(cy * cols + cx);
          const bucket = grid.get(cy * cols + cx);
          if (!bucket) continue;
          for (const i of bucket) {
            const d = Math.hypot(npcs[i].x - player.x, npcs[i].y - player.y);
            if (rel[i] ? d <= outer : d <= R) nextRel[i] = 1;
          }
        }
      }
      let replicated = 0;
      for (let i = 0; i < IM_COUNT; i++) {
        rel[i] = on ? nextRel[i] : 1;
        replicated += rel[i];
      }
      const savedPct = (1 - replicated / IM_COUNT) * 100;
      savedSmooth += (savedPct - savedSmooth) * 0.2;
      const kbps = (replicated * IM_BYTES * IM_HZ) / 1000;

      // ---------------------------------------------------------------- render
      netBackdrop(ctx, w, h, 'SCENE · INTEREST MANAGEMENT', 'OPEN WORLD', 'WASD / Arrows or click-drag to move your avatar.');
      ctx.fillStyle = 'rgba(19,19,24,0.9)';
      ctx.fillRect(arena.x0, arena.y0, aw, ah);
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(arena.x0 + 0.5, arena.y0 + 0.5, aw - 1, ah - 1);

      if (xOn) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(arena.x0, arena.y0, aw, ah);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        for (let c = 0; c <= cols; c++) {
          ctx.beginPath();
          ctx.moveTo(arena.x0 + c * IM_CELL, arena.y0);
          ctx.lineTo(arena.x0 + c * IM_CELL, arena.y1);
          ctx.stroke();
        }
        for (let r = 0; r <= rows; r++) {
          ctx.beginPath();
          ctx.moveTo(arena.x0, arena.y0 + r * IM_CELL);
          ctx.lineTo(arena.x1, arena.y0 + r * IM_CELL);
          ctx.stroke();
        }
        if (on) {
          for (const key of activeCells) {
            const cx = key % cols;
            const cy = Math.floor(key / cols);
            ctx.fillStyle = 'rgba(6,182,212,0.1)';
            ctx.fillRect(arena.x0 + cx * IM_CELL, arena.y0 + cy * IM_CELL, IM_CELL, IM_CELL);
            ctx.strokeStyle = 'rgba(6,182,212,0.45)';
            ctx.strokeRect(arena.x0 + cx * IM_CELL + 0.5, arena.y0 + cy * IM_CELL + 0.5, IM_CELL - 1, IM_CELL - 1);
          }
        }
        ctx.restore();
      }

      // relevancy rings
      if (on) {
        ctx.strokeStyle = NET_CYAN;
        ctx.lineWidth = xOn ? 2 : 1.5;
        ctx.beginPath();
        ctx.arc(player.x, player.y, R, 0, Math.PI * 2);
        ctx.stroke();
        if (xOn) {
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = 'rgba(6,182,212,0.6)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(player.x, player.y, outer, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(6,182,212,0.9)';
          ctx.font = '600 9.5px "JetBrains Mono", monospace';
          ctx.fillText(`ENTER ${Math.round(R)}px`, player.x + R * 0.72 + 4, player.y - R * 0.72 - 4);
          ctx.fillText(`LEAVE ${Math.round(outer)}px`, player.x + outer * 0.72 + 4, player.y + outer * 0.72 + 12);
        }
      }

      npcs.forEach((n, i) => {
        const live = rel[i] === 1;
        const base = n.team === 0 ? '232,232,238' : '167,139,250';
        let alpha = 1;
        if (on && !live) alpha = xOn ? 0.22 : 0.14;
        ctx.fillStyle = `rgba(${on && !live ? '130,130,140' : base},${alpha})`;
        ctx.fillRect(n.x - 3.5, n.y - 3.5, 7, 7);
        if (live && on) {
          ctx.strokeStyle = 'rgba(6,182,212,0.8)';
          ctx.lineWidth = 1;
          ctx.strokeRect(n.x - 6.5, n.y - 6.5, 13, 13);
        }
        if (xOn && !on) {
          ctx.strokeStyle = 'rgba(244,91,122,0.35)';
          ctx.strokeRect(n.x - 6.5, n.y - 6.5, 13, 13);
        }
      });

      // player avatar
      ctx.fillStyle = NET_CYAN;
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // HUD
      const hot = !on;
      ctx.textAlign = 'right';
      ctx.fillStyle = hot ? '#f45b7a' : NET_CYAN;
      ctx.font = '700 26px "Chakra Petch", sans-serif';
      ctx.fillText(`${replicated}/${IM_COUNT}`, w - 18, 40);
      ctx.fillStyle = 'rgba(220,218,226,0.75)';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText(hot ? 'REPLICATED · ENTIRE MAP' : 'REPLICATED · INTEREST ONLY', w - 18, 58);
      ctx.fillText(`${kbps.toFixed(1)} KB/s`, w - 18, 74);
      ctx.textAlign = 'left';
      ctx.fillStyle = on ? NET_CYAN : '#f45b7a';
      ctx.font = '700 11px "Silkscreen", monospace';
      ctx.fillText(on ? 'RELEVANCY FILTER ON · SPATIAL GRID + HYSTERESIS' : 'RELEVANCY OFF · EVERY ACTOR REPLICATED EVERY TICK', 18, 92);

      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(
        `REPLICATED ${replicated}/${IM_COUNT}   SAVED ${Math.round(savedSmooth)}%   GRID CELLS ${on ? activeCells.length : cols * rows}   RADIUS ${Math.round(R)}px`,
        18,
        h - 16
      );

      frame += 1;
      if (frame % 6 === 0) {
        report(`${replicated}/${IM_COUNT} · SAVED ${Math.round(savedSmooth)}% · CELLS ${on ? activeCells.length : cols * rows}`);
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
      keys.detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 25: MINIMAP & COMPASS (bearing math, fog of war, north-up vs heading-up)
   ---------------------------------------------------------------------------- */
const MM_C = 13;
const MM_R = 8;
const MM_COLS = MM_C * 3 + 1;
const MM_ROWS = MM_R * 3 + 1;
const MM_TS = 40; // main-view tile size (px)
const MM_METERS = 3; // meters per tile
const MM_RAD = 0.3; // player radius (tiles)
const MM_SPEED = 4.2; // tiles/s
const MM_FOV = 90; // degrees

const buildMiniMaze = (seed: number) => {
  const grid = new Uint8Array(MM_COLS * MM_ROWS).fill(1);
  let rnd = seed * 977 + 13;
  const rand = () => netHash01(rnd++);
  const set = (x: number, y: number) => {
    grid[y * MM_COLS + x] = 0;
  };
  const carveCell = (i: number, j: number) => {
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) set(3 * i + 1 + dx, 3 * j + 1 + dy);
  };
  const carveLink = (i: number, j: number, ni: number, nj: number) => {
    if (ni !== i) {
      const x = 3 * Math.min(i, ni) + 3;
      set(x, 3 * j + 1);
      set(x, 3 * j + 2);
    } else {
      const y = 3 * Math.min(j, nj) + 3;
      set(3 * i + 1, y);
      set(3 * i + 2, y);
    }
  };
  const seen = new Uint8Array(MM_C * MM_R);
  const stack: [number, number][] = [[0, 0]];
  seen[0] = 1;
  carveCell(0, 0);
  while (stack.length) {
    const [ci, cj] = stack[stack.length - 1];
    const nb: [number, number][] = [];
    if (ci > 0 && !seen[cj * MM_C + ci - 1]) nb.push([ci - 1, cj]);
    if (ci < MM_C - 1 && !seen[cj * MM_C + ci + 1]) nb.push([ci + 1, cj]);
    if (cj > 0 && !seen[(cj - 1) * MM_C + ci]) nb.push([ci, cj - 1]);
    if (cj < MM_R - 1 && !seen[(cj + 1) * MM_C + ci]) nb.push([ci, cj + 1]);
    if (!nb.length) {
      stack.pop();
      continue;
    }
    const [ni, nj] = nb[Math.floor(rand() * nb.length)];
    seen[nj * MM_C + ni] = 1;
    carveCell(ni, nj);
    carveLink(ci, cj, ni, nj);
    stack.push([ni, nj]);
  }
  for (let j = 0; j < MM_R; j++) {
    for (let i = 0; i < MM_C; i++) {
      if (i < MM_C - 1 && rand() < 0.14) carveLink(i, j, i + 1, j);
      if (j < MM_R - 1 && rand() < 0.14) carveLink(i, j, i, j + 1);
    }
  }
  for (let k = 0; k < 3; k++) {
    const ri = 1 + Math.floor(rand() * (MM_C - 3));
    const rj = Math.floor(rand() * (MM_R - 1));
    for (let y = 3 * rj + 1; y <= 3 * rj + 5; y++) for (let x = 3 * ri + 1; x <= 3 * ri + 5; x++) set(x, y);
  }
  const beacons: { x: number; y: number }[] = [];
  const cells: [number, number][] = [];
  let tries = 0;
  while (beacons.length < 3 && tries++ < 400) {
    const i = Math.floor(rand() * MM_C);
    const j = Math.floor(rand() * MM_R);
    if (i + j < 6) continue;
    if (cells.some(([a, b]) => Math.abs(a - i) + Math.abs(b - j) < 5)) continue;
    cells.push([i, j]);
    beacons.push({ x: 3 * i + 2, y: 3 * j + 2 });
  }
  while (beacons.length < 3) beacons.push({ x: MM_COLS - 3 - beacons.length * 4, y: MM_ROWS - 3 });
  return { grid, beacons };
};


const MinimapCompassLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoom = params.zoom ?? 1;
  const propsRef = useRef({ enabled, zoom, xray, onReadout });
  propsRef.current = { enabled, zoom, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const keys = attachNetKeys();
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'crosshair';

    let round = 0;
    let maze = buildMiniMaze(round);
    let beaconFound: boolean[] = [false, false, false];
    const revealed = new Uint8Array(MM_COLS * MM_ROWS);
    const player = { x: 2, y: 2 };
    let heading = 0; // radians, 0 = north (up), clockwise
    let target: { x: number; y: number } | null = null;
    let rotateMode = false;
    let btns: NetBtn[] = [];
    let view = { x: 0, y: 90, w: 700, h: 380 };
    let flash = { t: -9999, text: '' };
    let allFoundAt = -1;

    const solid = (tx: number, ty: number) =>
      tx < 0 || ty < 0 || tx >= MM_COLS || ty >= MM_ROWS || maze.grid[ty * MM_COLS + tx] === 1;
    const boxHits = (cx: number, cy: number) => {
      for (let ty = Math.floor(cy - MM_RAD); ty <= Math.floor(cy + MM_RAD); ty++) {
        for (let tx = Math.floor(cx - MM_RAD); tx <= Math.floor(cx + MM_RAD); tx++) {
          if (solid(tx, ty)) return true;
        }
      }
      return false;
    };
    const reveal = () => {
      revealed[Math.floor(player.y) * MM_COLS + Math.floor(player.x)] = 1;
      for (let r = 0; r < 72; r++) {
        const a = (r / 72) * Math.PI * 2;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        for (let s = 0; s < 7; s += 0.25) {
          const tx = Math.floor(player.x + dx * s);
          const ty = Math.floor(player.y + dy * s);
          if (tx < 0 || ty < 0 || tx >= MM_COLS || ty >= MM_ROWS) break;
          revealed[ty * MM_COLS + tx] = 1;
          if (solid(tx, ty)) break;
        }
      }
    };
    reveal();

    const onDown = (e: PointerEvent) => {
      const pt = netPointerLocal(canvas, e);
      const b = netBtnAt(btns, pt.x, pt.y);
      if (b) {
        if (b.id === 'orient') {
          rotateMode = !rotateMode;
          soundEngine.playKnobTick(0.6);
        }
        return;
      }
      if (pt.y < view.y || pt.y > view.y + view.h) return;
      target = {
        x: player.x + (pt.x - (view.x + view.w / 2)) / MM_TS,
        y: player.y + (pt.y - (view.y + view.h / 2)) / MM_TS,
      };
    };
    canvas.addEventListener('pointerdown', onDown);

    const bearingOf = (dx: number, dy: number) => (((Math.atan2(dx, -dy) * 180) / Math.PI) + 360) % 360;
    const angDiff = (a: number, b: number) => {
      let d = a - b;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    };
    const CARD = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const cardinal = (deg: number) => CARD[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: on, zoom: Z, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      view = { x: 0, y: 98, w, h: Math.max(120, h - 98 - 34) };
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // ---- movement (keys cancel click-to-move)
      const ax = keys.axis();
      let mx = ax.dx;
      let my = ax.dy;
      if (mx !== 0 || my !== 0) {
        target = null;
      } else if (target) {
        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.12) target = null;
        else {
          mx = dx / d;
          my = dy / d;
        }
      }
      const mm = Math.hypot(mx, my);
      if (mm > 0) {
        mx /= mm;
        my /= mm;
        const step = MM_SPEED * dt;
        const nx = player.x + mx * step;
        if (!boxHits(nx, player.y)) player.x = nx;
        const ny = player.y + my * step;
        if (!boxHits(player.x, ny)) player.y = ny;
        heading += angDiff(Math.atan2(mx, -my), heading) * Math.min(1, dt * 10);
      }
      reveal();

      // ---- beacons
      maze.beacons.forEach((b, i) => {
        if (!beaconFound[i] && Math.hypot(b.x - player.x, b.y - player.y) < 0.7) {
          beaconFound[i] = true;
          flash = { t: now, text: `BEACON ${i + 1} FOUND` };
          soundEngine.playKnobTick(1);
        }
      });
      let foundN = beaconFound.filter(Boolean).length;
      if (foundN === 3 && allFoundAt < 0) allFoundAt = now;
      if (allFoundAt > 0 && now - allFoundAt > 3200) {
        round += 1;
        maze = buildMiniMaze(round);
        beaconFound = [false, false, false];
        revealed.fill(0);
        player.x = 2;
        player.y = 2;
        target = null;
        allFoundAt = -1;
        foundN = 0;
        reveal();
      }
      const headingDeg = (((heading * 180) / Math.PI) % 360 + 360) % 360;
      let nearest = Infinity;
      maze.beacons.forEach((b, i) => {
        if (beaconFound[i]) return;
        nearest = Math.min(nearest, Math.hypot(b.x - player.x, b.y - player.y) * MM_METERS);
      });

      // ---------------------------------------------------------------- render
      netBackdrop(ctx, w, h, 'SCENE · MINIMAP & COMPASS', 'BEACON HUNT', 'WASD / Arrows or click-to-move — find all 3 beacons in the dark maze.');
      const cx = view.x + view.w / 2;
      const cy = view.y + view.h / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(view.x, view.y, view.w, view.h);
      ctx.clip();
      ctx.fillStyle = NET_BG;
      ctx.fillRect(view.x, view.y, view.w, view.h);
      const t0x = Math.floor(player.x - view.w / 2 / MM_TS) - 1;
      const t1x = Math.ceil(player.x + view.w / 2 / MM_TS) + 1;
      const t0y = Math.floor(player.y - view.h / 2 / MM_TS) - 1;
      const t1y = Math.ceil(player.y + view.h / 2 / MM_TS) + 1;
      for (let ty = t0y; ty <= t1y; ty++) {
        for (let tx = t0x; tx <= t1x; tx++) {
          const sx = cx + (tx - player.x) * MM_TS;
          const sy = cy + (ty - player.y) * MM_TS;
          if (solid(tx, ty)) {
            ctx.fillStyle = NET_PANEL_2;
            ctx.fillRect(sx, sy, MM_TS, MM_TS);
            ctx.strokeStyle = NET_LINE;
          } else {
            ctx.fillStyle = NET_PANEL;
            ctx.fillRect(sx, sy, MM_TS, MM_TS);
            ctx.strokeStyle = 'rgba(255,255,255,0.05)';
          }
          ctx.lineWidth = 1;
          ctx.strokeRect(sx + 0.5, sy + 0.5, MM_TS - 1, MM_TS - 1);
        }
      }
      maze.beacons.forEach((b, i) => {
        if (beaconFound[i]) return;
        const sx = cx + (b.x - player.x) * MM_TS;
        const sy = cy + (b.y - player.y) * MM_TS;
        const pulse = 0.5 + 0.5 * Math.sin(now / 260 + i);
        ctx.fillStyle = `rgba(245,184,46,${0.18 + pulse * 0.15})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 16 + pulse * 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5b82e';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 10);
        ctx.lineTo(sx + 8, sy);
        ctx.lineTo(sx, sy + 10);
        ctx.lineTo(sx - 8, sy);
        ctx.closePath();
        ctx.fill();
      });
      if (xOn) {
        const half = (MM_FOV / 2) * (Math.PI / 180);
        const len = 7 * MM_TS;
        const a0 = heading - Math.PI / 2 - half;
        const a1 = heading - Math.PI / 2 + half;
        ctx.fillStyle = 'rgba(6,182,212,0.12)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, len, a0, a1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(6,182,212,0.7)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a0) * len, cy + Math.sin(a0) * len);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a1) * len, cy + Math.sin(a1) * len);
        ctx.stroke();
      }
      // darkness: only a few tiles around you are lit
      const grad = ctx.createRadialGradient(cx, cy, MM_TS * 1.6, cx, cy, MM_TS * 6.4);
      grad.addColorStop(0, 'rgba(9,9,12,0)');
      grad.addColorStop(1, 'rgba(9,9,12,0.97)');
      ctx.fillStyle = grad;
      ctx.fillRect(view.x, view.y, view.w, view.h);

      if (xOn) {
        maze.beacons.forEach((b, i) => {
          if (beaconFound[i]) return;
          const dx = b.x - player.x;
          const dy = b.y - player.y;
          const dist = Math.max(0.001, Math.hypot(dx, dy));
          const reach = Math.min(dist * MM_TS, 170);
          const ex = cx + (dx / dist) * reach;
          const ey = cy + (dy / dist) * reach;
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = 'rgba(245,184,46,0.75)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#f5b82e';
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillText(`B${i + 1} ${Math.round(bearingOf(dx, dy))}°`, ex + 6, ey - 4);
        });
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy - 46);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 10px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('N', cx, cy - 52);
        ctx.textAlign = 'left';
        ctx.strokeStyle = NET_CYAN;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.sin(heading) * 34, cy - Math.cos(heading) * 34);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(heading);
      ctx.fillStyle = NET_CYAN;
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8, 8);
      ctx.lineTo(0, 4);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      if (target) {
        ctx.strokeStyle = 'rgba(6,182,212,0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx + (target.x - player.x) * MM_TS, cy + (target.y - player.y) * MM_TS, 7, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // ---- compass bar + minimap (feature ON)
      btns = [];
      if (on) {
        const ms = Math.min(150, Math.max(90, view.h * 0.5));
        const mmx = w - 14 - ms;
        const mmy = view.y + 8;
        const leftW = Math.max(120, mmx - 12);
        const cw = Math.min(480, leftW - 24);
        const bx = 12 + (leftW - cw) / 2;
        const by = view.y + 8;
        const bh = 32;
        const win = 140; // degrees visible on the bar
        const ppd = cw / win;
        ctx.fillStyle = 'rgba(19,19,24,0.94)';
        ctx.fillRect(bx, by, cw, bh);
        ctx.strokeStyle = NET_LINE;
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 0.5, by + 0.5, cw - 1, bh - 1);
        ctx.save();
        ctx.beginPath();
        ctx.rect(bx, by, cw, bh);
        ctx.clip();
        const startDeg = Math.floor((headingDeg - win / 2) / 5) * 5;
        for (let d = startDeg; d <= headingDeg + win / 2 + 5; d += 5) {
          const sx = bx + cw / 2 + (d - headingDeg) * ppd;
          const deg = ((d % 360) + 360) % 360;
          const major = deg % 45 === 0;
          const mid = deg % 15 === 0;
          ctx.strokeStyle = major ? '#ffffff' : 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(sx, by + bh);
          ctx.lineTo(sx, by + bh - (major ? 12 : mid ? 8 : 4));
          ctx.stroke();
          if (major) {
            ctx.fillStyle = deg === 0 ? '#f45b7a' : deg % 90 === 0 ? '#ffffff' : 'rgba(220,218,226,0.7)';
            ctx.font = deg % 90 === 0 ? '700 13px "Chakra Petch", sans-serif' : '600 10px "Chakra Petch", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(cardinal(deg), sx, by + 15);
          }
        }
        ctx.textAlign = 'left';
        maze.beacons.forEach((b, i) => {
          if (beaconFound[i]) return;
          const dx = b.x - player.x;
          const dy = b.y - player.y;
          const relDeg = ((bearingOf(dx, dy) - headingDeg + 540) % 360) - 180;
          const clamped = Math.max(-win / 2 + 8, Math.min(win / 2 - 8, relDeg));
          const sx = bx + cw / 2 + clamped * ppd;
          ctx.fillStyle = '#f5b82e';
          ctx.beginPath();
          ctx.moveTo(sx, by + 19);
          ctx.lineTo(sx + 5, by + 25);
          ctx.lineTo(sx, by + 31);
          ctx.lineTo(sx - 5, by + 25);
          ctx.closePath();
          ctx.fill();
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${Math.round(Math.hypot(dx, dy) * MM_METERS)}m`, sx, by + 14);
          ctx.textAlign = 'left';
        });
        ctx.restore();
        ctx.fillStyle = NET_CYAN;
        ctx.beginPath();
        ctx.moveTo(bx + cw / 2 - 5, by - 1);
        ctx.lineTo(bx + cw / 2 + 5, by - 1);
        ctx.lineTo(bx + cw / 2, by + 7);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(headingDeg)}° ${cardinal(headingDeg)}`, bx + cw / 2, by + bh + 14);
        ctx.textAlign = 'left';

        // minimap
        const s = 6 * Z; // px per tile
        ctx.fillStyle = '#050507';
        ctx.fillRect(mmx, mmy, ms, ms);
        ctx.save();
        ctx.beginPath();
        ctx.rect(mmx, mmy, ms, ms);
        ctx.clip();
        ctx.save();
        ctx.translate(mmx + ms / 2, mmy + ms / 2);
        if (rotateMode) ctx.rotate(-heading);
        const rngT = Math.ceil((ms * 0.75) / s) + 1;
        const px0 = Math.floor(player.x);
        const py0 = Math.floor(player.y);
        for (let ty = py0 - rngT; ty <= py0 + rngT; ty++) {
          for (let tx = px0 - rngT; tx <= px0 + rngT; tx++) {
            if (tx < 0 || ty < 0 || tx >= MM_COLS || ty >= MM_ROWS) continue;
            if (!revealed[ty * MM_COLS + tx]) continue;
            ctx.fillStyle = maze.grid[ty * MM_COLS + tx] === 1 ? '#4a4a5c' : '#22222c';
            ctx.fillRect((tx - player.x) * s, (ty - player.y) * s, s + 0.6, s + 0.6);
          }
        }
        ctx.restore();
        // screen-aligned overlays
        ctx.translate(mmx + ms / 2, mmy + ms / 2);
        const lim = ms / 2 - 8;
        const sh = Math.sin(heading);
        const ch = Math.cos(heading);
        const toFrame = (dx: number, dy: number) =>
          rotateMode ? { x: dx * ch + dy * sh, y: -dx * sh + dy * ch } : { x: dx, y: dy };
        maze.beacons.forEach((b, i) => {
          const p = toFrame((b.x - player.x) * s, (b.y - player.y) * s);
          const k = Math.max(Math.abs(p.x), Math.abs(p.y)) / lim;
          const inside = k <= 1;
          const px = inside ? p.x : p.x / k;
          const py = inside ? p.y : p.y / k;
          const col = beaconFound[i] ? '#34d399' : '#f5b82e';
          if (!beaconFound[i]) {
            const ph = (now / 900 + i * 0.33) % 1;
            ctx.strokeStyle = `rgba(245,184,46,${1 - ph})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(px, py, 3 + ph * 11, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.fillStyle = col;
          ctx.beginPath();
          if (inside) {
            ctx.arc(px, py, 3.5, 0, Math.PI * 2);
          } else {
            const ang = Math.atan2(py, px);
            ctx.moveTo(px + Math.cos(ang) * 5, py + Math.sin(ang) * 5);
            ctx.lineTo(px + Math.cos(ang + 2.5) * 5, py + Math.sin(ang + 2.5) * 5);
            ctx.lineTo(px + Math.cos(ang - 2.5) * 5, py + Math.sin(ang - 2.5) * 5);
            ctx.closePath();
          }
          ctx.fill();
        });
        // facing cone + player arrow
        const face = rotateMode ? 0 : heading;
        const half = (MM_FOV / 2) * (Math.PI / 180);
        ctx.fillStyle = 'rgba(6,182,212,0.22)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 40, face - Math.PI / 2 - half, face - Math.PI / 2 + half);
        ctx.closePath();
        ctx.fill();
        ctx.save();
        ctx.rotate(face);
        ctx.fillStyle = NET_CYAN;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(4.5, 5);
        ctx.lineTo(0, 2.5);
        ctx.lineTo(-4.5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        // north marker on the rim
        const nx = rotateMode ? -sh : 0;
        const ny = rotateMode ? -ch : -1;
        ctx.fillStyle = '#f45b7a';
        ctx.font = '700 11px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('N', nx * (ms / 2 - 9), ny * (ms / 2 - 9));
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        if (xOn) {
          ctx.strokeStyle = 'rgba(255,255,255,0.7)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(nx * 30, ny * 30);
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = NET_LINE;
        ctx.lineWidth = 1;
        ctx.strokeRect(mmx + 0.5, mmy + 0.5, ms - 1, ms - 1);

        const bw = Math.max(ms, 150);
        btns = [{ id: 'orient', x: w - 14 - bw, y: mmy + ms + 6, w: bw, h: 22 }];
        netDrawBtn(ctx, btns[0], rotateMode ? 'ROTATE-WITH-PLAYER' : 'NORTH-UP', true, NET_CYAN);
      } else {
        ctx.fillStyle = '#f45b7a';
        ctx.font = '700 11px "Silkscreen", monospace';
        ctx.fillText('NO MINIMAP · NO COMPASS · LOCAL VIEW ONLY', 18, 92);
      }

      if (now - flash.t < 1200) {
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(52,211,153,${1 - (now - flash.t) / 1200})`;
        ctx.font = '700 22px "Chakra Petch", sans-serif';
        ctx.fillText(flash.text, cx, view.y + view.h - 24);
        ctx.textAlign = 'left';
      }
      if (allFoundAt > 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#34d399';
        ctx.font = '700 12px "Silkscreen", monospace';
        ctx.fillText('ALL 3 BEACONS FOUND — NEW MAZE INCOMING', cx, view.y + view.h - 52);
        ctx.textAlign = 'left';
      }

      const nearestTxt = Number.isFinite(nearest) ? `${Math.round(nearest)}m` : '—';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(
        `BEACONS ${foundN}/3   HEADING ${Math.round(headingDeg)}° ${cardinal(headingDeg)}   NEAREST ${nearestTxt}   ZOOM ${Z.toFixed(1)}×`,
        18,
        h - 16
      );
      frame += 1;
      if (frame % 6 === 0) {
        report(`BEACONS ${foundN}/3 · HEADING ${Math.round(headingDeg)}° · NEAREST ${nearestTxt}`);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      keys.detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   WAVE 7 LABS: Authoritative Server, Clock Synchronization, Input-to-Photon Latency, Contextual Prompts
   ============================================================================ */
const W7_RED = '#f45b7a';
const W7_GREEN = '#34d399';
const W7_AMBER = '#f5b82e';
const W7_TEAL = '#14B8A6';
const W7_MONO = '"JetBrains Mono", monospace';
const W7_PIX = '"Silkscreen", monospace';
const W7_HEAD = '"Chakra Petch", sans-serif';

const w7Text = (
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'left'
) => {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
  ctx.textAlign = 'left';
};

const w7Clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ----------------------------------------------------------------------------
   LAB 26: AUTHORITATIVE SERVER (client-claimed positions vs server-validated state)
   ---------------------------------------------------------------------------- */
interface AsRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
type AsRuleState = 'idle' | 'pass' | 'fail' | 'off' | 'skipped';

const AS_W = 640;
const AS_H = 340;
const AS_R = 9;
const AS_SPEED = 150; // px/s legal max
const AS_DT = 1 / 60;
const AS_RATE_MAX = 45; // packets / second
const AS_WALLS: AsRect[] = [
  { x: 190, y: 0, w: 18, h: 230 },
  { x: 380, y: 110, w: 18, h: 230 },
];
const AS_SPAWN = { x: 50, y: 170 };
const AS_FLAG = { x: 590, y: 170 };

const asHitsRect = (cx: number, cy: number, r: number, b: AsRect) => {
  const nx = Math.max(b.x, Math.min(cx, b.x + b.w));
  const ny = Math.max(b.y, Math.min(cy, b.y + b.h));
  return (cx - nx) * (cx - nx) + (cy - ny) * (cy - ny) < r * r;
};
const asBlocked = (x: number, y: number, r: number) =>
  x < r || y < r || x > AS_W - r || y > AS_H - r || AS_WALLS.some((b) => asHitsRect(x, y, r, b));

const AuthoritativeServerLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strictness = params.strictness ?? 100;
  const propsRef = useRef({ enabled, strictness, xray, onReadout });
  propsRef.current = { enabled, strictness, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const keys = attachNetKeys();
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'default';

    const client = { x: AS_SPAWN.x, y: AS_SPAWN.y, fx: 1, fy: 0 };
    const server = { x: AS_SPAWN.x, y: AS_SPAWN.y, lastValidT: 0 };
    let speedhack = false;
    let teleportPending = false;
    let simT = 0;
    let acc = 0;
    let stepN = 0;
    let lastOn = propsRef.current.enabled;
    let tainted = false;
    let violations = 0;
    let lastIncidentT = -9;
    let lastCorrectionT = -9;
    let lastBadAcceptT = -9;
    let lastViolationAt = -9999;
    let rbFlash = { t: -9, x: 0, y: 0 };
    let flag = { t: -1, legit: true };
    let btns: NetBtn[] = [];
    const pktTimes: number[] = [];
    const corrections: { at: number; x: number; y: number }[] = [];
    const log: { text: string; detail: string; kind: 'bad' | 'warn' | 'ok' }[] = [];
    const rules: Record<'speed' | 'wall' | 'rate', { state: AsRuleState; val: string }> = {
      speed: { state: 'idle', val: '—' },
      wall: { state: 'idle', val: '—' },
      rate: { state: 'idle', val: '—' },
    };
    const trail: { x: number; y: number; t: number }[] = [];

    const pushLog = (text: string, detail: string, kind: 'bad' | 'warn' | 'ok') => {
      log.unshift({ text, detail, kind });
      if (log.length > 6) log.pop();
    };

    const evaluate = (px: number, py: number, t: number, strict: number) => {
      const tol = 1.15 + (1 - strict) * 3.5;
      const dt = w7Clamp(t - server.lastValidT, 1 / 120, 0.1);
      const dist = Math.hypot(px - server.x, py - server.y);
      const maxSpd = AS_SPEED * tol;
      const speedFail = dist > maxSpd * dt + 0.01;
      let wallFail = false;
      const n = Math.ceil(dist / 2);
      for (let i = 1; i <= n && !wallFail; i++) {
        const k = i / n;
        if (asBlocked(server.x + (px - server.x) * k, server.y + (py - server.y) * k, AS_R - 1.5)) wallFail = true;
      }
      return { speed: dist / dt, maxSpd, speedFail, wallFail };
    };

    const receive = (px: number, py: number, t: number, on: boolean, strict: number) => {
      pktTimes.push(t);
      while (pktTimes.length && t - pktTimes[0] > 1) pktTimes.shift();
      const base = evaluate(px, py, t, 1);
      if (!on) {
        if (base.speedFail || base.wallFail) {
          tainted = true;
          if (t - lastBadAcceptT > 0.5) {
            lastBadAcceptT = t;
            pushLog(
              'ILLEGAL MOVE ACCEPTED',
              base.wallFail ? 'trusted client · passed through wall' : `trusted client · ${Math.round(base.speed)} px/s`,
              'warn'
            );
          }
        }
        server.x = px;
        server.y = py;
        server.lastValidT = t;
        rules.speed = { state: 'skipped', val: 'NOT CHECKED' };
        rules.wall = { state: 'skipped', val: 'NOT CHECKED' };
        rules.rate = { state: 'skipped', val: 'NOT CHECKED' };
        return;
      }
      const cur = strict === 1 ? base : evaluate(px, py, t, strict);
      const speedOn = strict > 0.05;
      const wallOn = strict > 0.25;
      const rateOn = strict > 0.5;
      const speedBad = speedOn && cur.speedFail;
      const wallBad = wallOn && cur.wallFail;
      const rateBad = rateOn && pktTimes.length > AS_RATE_MAX;
      rules.speed = {
        state: !speedOn ? 'off' : speedBad ? 'fail' : 'pass',
        val: speedOn ? `${Math.round(cur.speed)} / ${Math.round(cur.maxSpd)} px/s` : 'DISABLED',
      };
      rules.wall = {
        state: !wallOn ? 'off' : wallBad ? 'fail' : 'pass',
        val: wallOn ? (wallBad ? 'WALL HIT' : 'PATH CLEAR') : 'DISABLED',
      };
      rules.rate = {
        state: !rateOn ? 'off' : rateBad ? 'fail' : 'pass',
        val: rateOn ? `${pktTimes.length} / ${AS_RATE_MAX} pps` : 'DISABLED',
      };
      if (speedBad || wallBad || rateBad) {
        if (t - lastIncidentT > 0.35) {
          lastIncidentT = t;
          violations += 1;
          lastViolationAt = performance.now();
          const why: string[] = [];
          if (speedBad) why.push(`MAX_SPEED ${Math.round(cur.speed)}>${Math.round(cur.maxSpd)}`);
          if (wallBad) why.push('WALL_RAYCAST');
          if (rateBad) why.push(`RATE ${pktTimes.length}>${AS_RATE_MAX}`);
          pushLog('VIOLATION REJECTED', `${why.join(' + ')} → rubber-band`, 'bad');
        }
        if (t - lastCorrectionT > 0.12) {
          lastCorrectionT = t;
          corrections.push({ at: t + 0.1, x: server.x, y: server.y });
        }
        return;
      }
      server.x = px;
      server.y = py;
      server.lastValidT = t;
      if (base.speedFail || base.wallFail) tainted = true; // tolerance let a real cheat through
    };

    const unstick = () => {
      if (!asBlocked(client.x, client.y, AS_R)) return;
      for (let rad = 2; rad < 240; rad += 2) {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const nx = client.x + Math.cos(a) * rad;
          const ny = client.y + Math.sin(a) * rad;
          if (!asBlocked(nx, ny, AS_R)) {
            client.x = nx;
            client.y = ny;
            return;
          }
        }
      }
    };

    const doTeleport = () => {
      let tx = client.x + client.fx * 180;
      let ty = client.y + client.fy * 180;
      tx = w7Clamp(tx, AS_R, AS_W - AS_R);
      ty = w7Clamp(ty, AS_R, AS_H - AS_R);
      for (let i = 0; i < 40 && asBlocked(tx, ty, AS_R); i++) {
        tx = w7Clamp(tx + client.fx * 2, AS_R, AS_W - AS_R);
        ty = w7Clamp(ty + client.fy * 2, AS_R, AS_H - AS_R);
      }
      client.x = tx;
      client.y = ty;
      teleportPending = true;
    };

    const resetRun = () => {
      client.x = server.x = AS_SPAWN.x;
      client.y = server.y = AS_SPAWN.y;
      server.lastValidT = simT;
      tainted = false;
      flag = { t: -1, legit: true };
      corrections.length = 0;
      pktTimes.length = 0;
    };

    const step = (on: boolean, strict: number) => {
      simT += AS_DT;
      stepN += 1;
      if (on !== lastOn) {
        lastOn = on;
        pktTimes.length = 0;
        server.lastValidT = simT;
        corrections.length = 0;
        if (on && asBlocked(server.x, server.y, AS_R)) {
          resetRun();
          pushLog('SERVER RESYNC', 'invalid state · respawned', 'ok');
        }
      }
      while (corrections.length && corrections[0].at <= simT) {
        const c = corrections.shift()!;
        client.x = c.x;
        client.y = c.y;
        rbFlash = { t: simT, x: c.x, y: c.y };
      }
      if (flag.t >= 0) {
        if (simT - flag.t > 2.6) resetRun();
        return;
      }
      const ax = keys.axis();
      let mx = ax.dx;
      let my = ax.dy;
      const m = Math.hypot(mx, my);
      if (!speedhack) unstick();
      if (m > 0) {
        mx /= m;
        my /= m;
        client.fx = mx;
        client.fy = my;
        const sp = AS_SPEED * (speedhack ? 3 : 1) * AS_DT;
        const nx = client.x + mx * sp;
        if (speedhack) client.x = w7Clamp(nx, AS_R, AS_W - AS_R);
        else if (!asBlocked(nx, client.y, AS_R)) client.x = nx;
        const ny = client.y + my * sp;
        if (speedhack) client.y = w7Clamp(ny, AS_R, AS_H - AS_R);
        else if (!asBlocked(client.x, ny, AS_R)) client.y = ny;
        trail.push({ x: client.x, y: client.y, t: simT });
      }
      while (trail.length && simT - trail[0].t > 0.35) trail.shift();
      if (speedhack || teleportPending || stepN % 2 === 0) {
        teleportPending = false;
        receive(client.x, client.y, simT, on, strict);
      }
      if (Math.hypot(server.x - AS_FLAG.x, server.y - AS_FLAG.y) < 22) {
        flag = { t: simT, legit: !tainted };
        pushLog(
          tainted ? 'FLAG CLAIMED ILLEGALLY' : 'FLAG CAPTURED FAIRLY',
          tainted ? 'server trusted the cheater' : 'every move validated',
          tainted ? 'bad' : 'ok'
        );
      }
    };

    const onDown = (e: PointerEvent) => {
      const pt = netPointerLocal(canvas, e);
      const b = netBtnAt(btns, pt.x, pt.y);
      if (!b) return;
      if (b.id === 'speed') {
        speedhack = !speedhack;
        soundEngine.playKnobTick(speedhack ? 1 : 0.5);
      } else if (b.id === 'tele') {
        doTeleport();
        soundEngine.playKnobTick(1);
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: on, strictness: sPct, xray: xOn, onReadout: report } = propsRef.current;
      const strict = w7Clamp(sPct / 100, 0, 1);
      const { w, h } = netPrep(canvas, ctx);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      acc += dt;
      let guard = 0;
      while (acc >= AS_DT && guard++ < 6) {
        acc -= AS_DT;
        step(on, strict);
      }
      if (acc > AS_DT * 6) acc = 0;

      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · AUTHORITATIVE SERVER',
        'ANTI-CHEAT ARENA',
        'WASD / Arrows — reach the flag. Then try the cheats: who decides where you really are?'
      );

      // layout
      const panelW = Math.min(260, Math.max(200, w * 0.3));
      const areaX = 14;
      const areaY = 122;
      const areaW = Math.max(160, w - panelW - 40);
      const areaH = Math.max(120, h - areaY - 36);
      const sc = Math.min(areaW / AS_W, areaH / AS_H);
      const ox = areaX + (areaW - AS_W * sc) / 2;
      const oy = areaY + (areaH - AS_H * sc) / 2;
      const X = (x: number) => ox + x * sc;
      const Y = (y: number) => oy + y * sc;

      // cheat buttons
      const bw1 = 150;
      const bw2 = 214;
      btns = [
        { id: 'speed', x: 14, y: 84, w: bw1, h: 26 },
        { id: 'tele', x: 14 + bw1 + 8, y: 84, w: bw2, h: 26 },
      ];
      netDrawBtn(ctx, btns[0], speedhack ? 'SPEEDHACK (3×) · ON' : 'SPEEDHACK (3×)', speedhack, W7_RED);
      netDrawBtn(ctx, btns[1], 'TELEPORT THROUGH WALL', false, W7_RED);
      w7Text(
        ctx,
        on ? 'SERVER VALIDATES EVERY PACKET' : 'SERVER TRUSTS THE CLIENT',
        14 + bw1 + bw2 + 22,
        101,
        `700 10px ${W7_PIX}`,
        on ? NET_CYAN : W7_RED
      );

      // arena
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(ox, oy, AS_W * sc, AS_H * sc);
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + 0.5, oy + 0.5, AS_W * sc - 1, AS_H * sc - 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      for (let gx = 0; gx <= AS_W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(X(gx), Y(0));
        ctx.lineTo(X(gx), Y(AS_H));
        ctx.stroke();
      }
      for (let gy = 0; gy <= AS_H; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(X(0), Y(gy));
        ctx.lineTo(X(AS_W), Y(gy));
        ctx.stroke();
      }
      AS_WALLS.forEach((b) => {
        ctx.fillStyle = NET_PANEL_2;
        ctx.fillRect(X(b.x), Y(b.y), b.w * sc, b.h * sc);
        ctx.strokeStyle = '#8b8b9c';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(X(b.x) + 0.5, Y(b.y) + 0.5, b.w * sc - 1, b.h * sc - 1);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        for (let yy = b.y; yy < b.y + b.h; yy += 14) {
          ctx.beginPath();
          ctx.moveTo(X(b.x), Y(yy));
          ctx.lineTo(X(b.x + b.w), Y(yy + 10));
          ctx.stroke();
        }
      });
      // spawn + flag
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(X(AS_SPAWN.x), Y(AS_SPAWN.y), 16 * sc, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      w7Text(ctx, 'SPAWN', X(AS_SPAWN.x), Y(AS_SPAWN.y) + 30 * sc, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.5)', 'center');
      const fx = X(AS_FLAG.x);
      const fy = Y(AS_FLAG.y);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx, fy + 14 * sc);
      ctx.lineTo(fx, fy - 18 * sc);
      ctx.stroke();
      ctx.fillStyle = W7_AMBER;
      ctx.beginPath();
      ctx.moveTo(fx, fy - 18 * sc);
      ctx.lineTo(fx + 20 * sc, fy - 11 * sc);
      ctx.lineTo(fx, fy - 4 * sc);
      ctx.closePath();
      ctx.fill();
      w7Text(ctx, 'GOAL', fx, fy + 28 * sc, `700 9px ${W7_PIX}`, W7_AMBER, 'center');

      // speed trail
      if (speedhack) {
        trail.forEach((p) => {
          ctx.fillStyle = `rgba(244,91,122,${Math.max(0, 0.5 - (simT - p.t) * 1.4)})`;
          ctx.beginPath();
          ctx.arc(X(p.x), Y(p.y), AS_R * sc, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      // rubber-band flash
      const rbAge = simT - rbFlash.t;
      if (rbAge >= 0 && rbAge < 0.5) {
        ctx.strokeStyle = `rgba(6,182,212,${1 - rbAge / 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(X(rbFlash.x), Y(rbFlash.y), (AS_R + rbAge * 70) * sc, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (xOn) {
        // server validated position: solid cyan; client claim: red dashed ghost
        ctx.strokeStyle = 'rgba(244,91,122,0.6)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(X(server.x), Y(server.y));
        ctx.lineTo(X(client.x), Y(client.y));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = W7_RED;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(X(client.x), Y(client.y), (AS_R + 3) * sc, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        w7Text(ctx, 'CLIENT CLAIMED', X(client.x), Y(client.y) - 16 * sc, `700 9px ${W7_PIX}`, W7_RED, 'center');
        ctx.fillStyle = 'rgba(6,182,212,0.25)';
        ctx.beginPath();
        ctx.arc(X(server.x), Y(server.y), AS_R * sc, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = NET_CYAN;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(X(server.x), Y(server.y), AS_R * sc, 0, Math.PI * 2);
        ctx.stroke();
        w7Text(ctx, 'SERVER VALIDATED', X(server.x), Y(server.y) + 22 * sc, `700 9px ${W7_PIX}`, NET_CYAN, 'center');
      }
      // the player as the screen shows it (client position)
      ctx.fillStyle = speedhack ? W7_RED : '#ffffff';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(X(client.x), Y(client.y), AS_R * sc, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // flag result banner
      if (flag.t >= 0) {
        const bx = ox + (AS_W * sc) / 2;
        const by = oy + (AS_H * sc) / 2;
        ctx.fillStyle = 'rgba(9,9,12,0.88)';
        ctx.fillRect(bx - 200, by - 30, 400, 60);
        ctx.strokeStyle = flag.legit ? W7_GREEN : W7_RED;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx - 199.5, by - 29.5, 399, 59);
        w7Text(
          ctx,
          flag.legit ? 'FLAG CAPTURED — LEGITIMATELY' : 'FLAG CLAIMED — ILLEGALLY!',
          bx,
          by - 4,
          `700 18px ${W7_HEAD}`,
          flag.legit ? W7_GREEN : W7_RED,
          'center'
        );
        w7Text(
          ctx,
          flag.legit ? 'every packet passed server validation' : 'the server blindly trusted the client position',
          bx,
          by + 16,
          `600 11px ${W7_MONO}`,
          'rgba(220,218,226,0.85)',
          'center'
        );
      }

      // ---- right panel: log + rules
      const px = w - panelW - 14;
      const py = areaY;
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(px, py, panelW, areaH);
      ctx.strokeStyle = NET_LINE;
      ctx.strokeRect(px + 0.5, py + 0.5, panelW - 1, areaH - 1);
      w7Text(ctx, 'SERVER LOG', px + 10, py + 18, `700 10px ${W7_PIX}`, NET_CYAN);
      let ly = py + 36;
      if (!on && log.length === 0) {
        w7Text(ctx, 'NO VALIDATION RUNNING', px + 10, ly, `700 11px ${W7_MONO}`, W7_AMBER);
        w7Text(ctx, 'packets accepted as-is', px + 10, ly + 14, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.6)');
        ly += 34;
      } else if (log.length === 0) {
        w7Text(ctx, 'ALL CLEAR — no violations', px + 10, ly, `700 11px ${W7_MONO}`, W7_GREEN);
        ly += 22;
      }
      const maxLog = xOn ? 3 : 6;
      log.slice(0, maxLog).forEach((e, i) => {
        const col = e.kind === 'bad' ? W7_RED : e.kind === 'warn' ? W7_AMBER : W7_GREEN;
        ctx.fillStyle = col;
        ctx.globalAlpha = i === 0 ? 0.18 : 0.08;
        ctx.fillRect(px + 6, ly - 12, panelW - 12, 32);
        ctx.globalAlpha = 1;
        ctx.fillRect(px + 6, ly - 12, 2, 32);
        w7Text(ctx, e.text, px + 14, ly, `700 11px ${W7_MONO}`, col);
        const detail = e.detail.length > 30 ? e.detail.slice(0, 29) + '…' : e.detail;
        w7Text(ctx, detail, px + 14, ly + 14, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.7)');
        ly += 38;
      });
      if (xOn) {
        const ry = py + areaH - 112;
        ctx.strokeStyle = NET_LINE;
        ctx.beginPath();
        ctx.moveTo(px + 8, ry - 12);
        ctx.lineTo(px + panelW - 8, ry - 12);
        ctx.stroke();
        w7Text(ctx, 'ANTI-CHEAT RULES', px + 10, ry + 2, `700 10px ${W7_PIX}`, NET_CYAN);
        const rows: { name: string; key: 'speed' | 'wall' | 'rate' }[] = [
          { name: 'MAX_SPEED', key: 'speed' },
          { name: 'WALL_RAYCAST', key: 'wall' },
          { name: 'RATE_LIMIT', key: 'rate' },
        ];
        rows.forEach((r, i) => {
          const st = rules[r.key];
          const yy = ry + 24 + i * 28;
          const col =
            st.state === 'fail' ? W7_RED : st.state === 'pass' ? W7_GREEN : st.state === 'skipped' ? W7_AMBER : '#6b6b7a';
          ctx.fillStyle = col;
          ctx.fillRect(px + 10, yy - 9, 10, 10);
          const mark = st.state === 'fail' ? '✗' : st.state === 'pass' ? '✓' : '–';
          w7Text(ctx, `${mark} ${r.name}`, px + 26, yy, `700 11px ${W7_MONO}`, col);
          w7Text(ctx, st.val, px + 26, yy + 12, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.65)');
        });
      }

      // telemetry
      const recent = performance.now() - lastViolationAt < 700;
      const status = !on ? 'TRUSTING CLIENT' : recent ? 'REJECTING' : 'VALIDATING';
      const authority = on ? 'SERVER' : 'CLIENT';
      ctx.font = `600 12px ${W7_MONO}`;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(
        `AUTHORITY ${authority}   VIOLATIONS BLOCKED ${violations}   SERVER ${status}${speedhack ? '   ⚠ SPEEDHACK' : ''}`,
        18,
        h - 14
      );
      frame += 1;
      if (frame % 6 === 0) report(`AUTHORITY ${authority} · BLOCKED ${violations} · ${status}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      keys.detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 27: CLOCK SYNCHRONIZATION (NTP-style 4-timestamp exchange + clock slewing)
   ---------------------------------------------------------------------------- */
const CS_PERIOD = 2400; // ms, gate cycle
const CS_OPEN = 1000; // ms the gate is open per cycle
const CS_DRIFT = 0.0012; // client clock runs 1.2 ms/s fast
const CS_TAU = 250; // ms, slew time constant (accelerated for the demo)

interface CsPing {
  T0: number;
  T1: number;
  T2: number;
  T3: number;
  t0: number;
  t1: number;
  t2: number;
  t3: number;
  off0: number;
  d2: number;
  raw: number;
  rtt: number;
  phase: 0 | 1 | 2 | 3;
}
interface CsSample {
  theta: number;
  off3: number;
  rtt: number;
}

const csGateOpen = (tRel: number) => ((tRel % CS_PERIOD) + CS_PERIOD) % CS_PERIOD < CS_OPEN;
const csSgn = (v: number, d = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}`;

const ClockSyncLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offset = params.offset ?? 260;
  const rtt = params.rtt ?? 90;
  const propsRef = useRef({ enabled, offset, rtt, xray, onReadout });
  propsRef.current = { enabled, offset, rtt, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'default';

    const S0 = performance.now();
    let simT = S0;
    let clientOff = propsRef.current.offset; // C − S (ms)
    let lastOffsetSlider = propsRef.current.offset;
    let lastOn = propsRef.current.enabled;
    let pending = 0;
    let nextAuto = S0 + 400;
    let lastHist = S0;
    let cur: CsPing | null = null;
    let pulseAt = -9999;
    let denyAt = -9999;
    let estRtt = NaN;
    const inflight: { at: number; kind: 'srv' | 'cli'; ping: CsPing }[] = [];
    const samples: CsSample[] = [];
    const hist: { S: number; off: number }[] = [];
    let btns: NetBtn[] = [];

    const sendPing = (T: number, rttMs: number) => {
      const e1 = Math.random() * 0.05 * rttMs;
      const e2 = Math.random() * 0.05 * rttMs;
      const d1 = rttMs / 2 + e1;
      const d2 = rttMs / 2 + e2;
      const ping: CsPing = {
        T0: T,
        T1: T + d1,
        T2: T + d1 + 1,
        T3: T + d1 + 1 + d2,
        t0: T + clientOff,
        t1: 0,
        t2: 0,
        t3: 0,
        off0: clientOff,
        d2,
        raw: NaN,
        rtt: NaN,
        phase: 0,
      };
      cur = ping;
      inflight.push({ at: ping.T1, kind: 'srv', ping });
    };

    const micro = (T: number, on: boolean, rttMs: number) => {
      clientOff += CS_DRIFT;
      if (Math.abs(pending) > 0.0005) {
        const a = pending * (1 - Math.exp(-1 / CS_TAU));
        clientOff += a;
        pending -= a;
      }
      if (on && T >= nextAuto) {
        nextAuto = T + 1000;
        sendPing(T, rttMs);
      }
      for (let i = inflight.length - 1; i >= 0; i--) {
        const ev = inflight[i];
        if (ev.at > T) continue;
        inflight.splice(i, 1);
        const p = ev.ping;
        if (ev.kind === 'srv') {
          p.t1 = p.T1 - S0; // server true clock
          p.t2 = p.T2 - S0;
          p.phase = 1;
          inflight.push({ at: p.T3, kind: 'cli', ping: p });
        } else {
          p.t3 = T + clientOff - S0;
          const off3 = clientOff;
          const t0r = p.t0 - S0;
          const raw = (p.t1 - t0r + (p.t2 - p.t3)) / 2;
          const flight = off3 - p.off0;
          const theta = raw - flight / 2;
          const rttM = p.t3 - t0r - flight - (p.t2 - p.t1);
          p.raw = raw;
          p.rtt = rttM;
          p.phase = 3;
          if (propsRef.current.enabled) {
            samples.push({ theta, off3, rtt: rttM });
            if (samples.length > 8) samples.shift();
            let best = samples[0];
            samples.forEach((s) => {
              if (s.rtt < best.rtt) best = s;
            });
            pending = best.theta - (clientOff - best.off3);
            estRtt = best.rtt;
          }
        }
      }
      if (T - lastHist >= 50) {
        lastHist = T;
        hist.push({ S: T, off: clientOff });
        if (hist.length > 240) hist.shift();
      }
    };

    const onDown = (e: PointerEvent) => {
      const pt = netPointerLocal(canvas, e);
      const b = netBtnAt(btns, pt.x, pt.y);
      if (!b || b.id !== 'pulse') return;
      if (propsRef.current.enabled) {
        sendPing(performance.now(), propsRef.current.rtt);
        pulseAt = performance.now();
        soundEngine.playKnobTick(1);
      } else {
        denyAt = performance.now();
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    let rafId = 0;
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: on, offset: offSlider, rtt: rttMs, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      if (offSlider !== lastOffsetSlider) {
        lastOffsetSlider = offSlider;
        clientOff = offSlider;
        pending = 0;
        samples.length = 0;
        estRtt = NaN;
      }
      if (on !== lastOn) {
        lastOn = on;
        if (on) nextAuto = Math.max(simT, now) + 300;
      }
      if (now - simT > 300) simT = now - 300;
      while (simT + 1 <= now) {
        simT += 1;
        micro(simT, on, rttMs);
      }

      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · CLOCK SYNCHRONIZATION',
        'LASER GATE TIMING',
        'Two clocks, one gate schedule. The gate must open at the same instant for server and client.'
      );

      const err = clientOff;
      const locked = Math.abs(err) < 2;
      btns = [{ id: 'pulse', x: 14, y: 84, w: 190, h: 26 }];
      netDrawBtn(ctx, btns[0], 'TRIGGER SYNC PULSE', on && now - pulseAt < 500, NET_CYAN);
      const denied = now - denyAt < 1600;
      w7Text(
        ctx,
        denied
          ? 'SYNC DISABLED — client trusts its own clock'
          : on
            ? 'NTP-STYLE SYNC · auto-ping every 1.0 s'
            : 'SYNC OFF · client runs on its drifted local clock',
        218,
        101,
        `700 10px ${W7_PIX}`,
        denied ? W7_RED : on ? NET_CYAN : W7_AMBER
      );

      const top = 122;
      const gap = 28;
      const colW = Math.max(140, (w - 28 - gap) / 2);
      const colH = xOn ? Math.min(178, Math.max(136, h * 0.3)) : Math.min(210, Math.max(150, h * 0.36));
      const sRel = now - S0;
      const cRel = sRel + clientOff;

      const drawCol = (x: number, title: string, tRel: number, color: string) => {
        ctx.fillStyle = NET_PANEL;
        ctx.fillRect(x, top, colW, colH);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, top + 0.5, colW - 1, colH - 1);
        w7Text(ctx, title, x + 12, top + 18, `700 10px ${W7_PIX}`, color);
        const secs = tRel / 1000;
        w7Text(ctx, `${secs.toFixed(3)} s`, x + 12, top + 50, `700 28px ${W7_HEAD}`, '#ffffff');
        // loop bar
        const bx = x + 12;
        const bwid = colW - 24;
        const by = top + 64;
        ctx.fillStyle = NET_PANEL_2;
        ctx.fillRect(bx, by, bwid, 14);
        ctx.fillStyle = 'rgba(52,211,153,0.4)';
        ctx.fillRect(bx, by, (CS_OPEN / CS_PERIOD) * bwid, 14);
        ctx.fillStyle = 'rgba(244,91,122,0.28)';
        ctx.fillRect(bx + (CS_OPEN / CS_PERIOD) * bwid, by, bwid - (CS_OPEN / CS_PERIOD) * bwid, 14);
        const ph = ((tRel % CS_PERIOD) + CS_PERIOD) % CS_PERIOD;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx + (ph / CS_PERIOD) * bwid - 1, by - 3, 3, 20);
        const open = ph < CS_OPEN;
        const toNext = open ? CS_OPEN - ph : CS_PERIOD - ph;
        w7Text(
          ctx,
          `${open ? 'CLOSES' : 'OPENS'} IN ${(toNext / 1000).toFixed(2)} s`,
          bx,
          by + 32,
          `600 11px ${W7_MONO}`,
          'rgba(220,218,226,0.8)'
        );
        // laser gate
        const gy = top + 112;
        const gh = Math.max(24, colH - 112 - 14);
        const gx0 = x + 24;
        const gx1 = x + colW - 24;
        ctx.fillStyle = '#8b8b9c';
        ctx.fillRect(gx0 - 6, gy, 8, gh);
        ctx.fillRect(gx1 - 2, gy, 8, gh);
        if (open) {
          ctx.strokeStyle = 'rgba(52,211,153,0.5)';
          ctx.setLineDash([5, 5]);
          ctx.lineWidth = 1;
        } else {
          ctx.strokeStyle = W7_RED;
          ctx.lineWidth = 3;
          ctx.shadowColor = W7_RED;
          ctx.shadowBlur = 10;
        }
        for (let k = 0; k < 3; k++) {
          const yy = gy + 6 + (k * (gh - 12)) / 2;
          ctx.beginPath();
          ctx.moveTo(gx0 + 2, yy);
          ctx.lineTo(gx1 - 2, yy);
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        ctx.setLineDash([]);
        w7Text(
          ctx,
          open ? 'GATE OPEN' : 'GATE CLOSED',
          x + colW / 2,
          gy + gh / 2 + 4,
          `700 12px ${W7_PIX}`,
          open ? W7_GREEN : W7_RED,
          'center'
        );
        return open;
      };
      const sOpen = drawCol(14, 'SERVER · TRUE TIME', sRel, NET_CYAN);
      const cOpen = drawCol(14 + colW + gap, 'CLIENT · LOCAL CLOCK', cRel, locked ? W7_GREEN : W7_AMBER);
      const cxm = 14 + colW + gap / 2;
      const dis = sOpen !== cOpen;
      ctx.fillStyle = dis ? W7_RED : W7_GREEN;
      ctx.beginPath();
      ctx.arc(cxm, top + colH / 2, 6, 0, Math.PI * 2);
      ctx.fill();
      w7Text(ctx, dis ? 'DISAGREE' : 'AGREE', cxm, top + colH / 2 + 22, `700 8px ${W7_PIX}`, dis ? W7_RED : W7_GREEN, 'center');

      // disagreement strip (last 5 s of real time)
      const sy = top + colH + 14;
      const sh = 54;
      const sx = 14;
      const sw = w - 28;
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = NET_LINE;
      ctx.strokeRect(sx + 0.5, sy + 0.5, sw - 1, sh - 1);
      const WIN = 5000;
      const rowH = 12;
      let badPx = 0;
      let totPx = 0;
      for (let px = 0; px < sw - 2; px += 2) {
        const tt = now - WIN + (px / (sw - 2)) * WIN;
        let off = clientOff;
        if (hist.length > 1) {
          const idx = w7Clamp(Math.round((tt - hist[0].S) / 50), 0, hist.length - 1);
          off = hist[idx].off;
        }
        const so = csGateOpen(tt - S0);
        const co = csGateOpen(tt - S0 + off);
        ctx.fillStyle = so ? 'rgba(52,211,153,0.55)' : 'rgba(244,91,122,0.4)';
        ctx.fillRect(sx + 1 + px, sy + 6, 2, rowH);
        ctx.fillStyle = co ? 'rgba(52,211,153,0.55)' : 'rgba(244,91,122,0.4)';
        ctx.fillRect(sx + 1 + px, sy + 6 + rowH + 2, 2, rowH);
        ctx.fillStyle = so !== co ? W7_RED : 'rgba(255,255,255,0.05)';
        ctx.fillRect(sx + 1 + px, sy + 6 + (rowH + 2) * 2, 2, 6);
        totPx += 1;
        if (so !== co) badPx += 1;
      }
      w7Text(ctx, 'SERVER GATE', sx + 6, sy + 15, `700 8px ${W7_PIX}`, '#ffffff');
      w7Text(ctx, 'CLIENT GATE', sx + 6, sy + 29, `700 8px ${W7_PIX}`, '#ffffff');
      w7Text(
        ctx,
        `LAST 5 s · CLOCKS DISAGREE ${Math.round((badPx / Math.max(1, totPx)) * 100)}% OF THE TIME`,
        sx + sw - 8,
        sy + sh - 4,
        `600 9px ${W7_MONO}`,
        'rgba(220,218,226,0.7)',
        'right'
      );

      // X-Ray: timestamp ladder + convergence sparkline
      const xy = sy + sh + 14;
      const xh = h - 34 - xy;
      if (xOn && xh >= 96) {
        const lw = Math.floor((w - 28) * 0.56);
        ctx.fillStyle = NET_PANEL;
        ctx.fillRect(14, xy, lw, xh);
        ctx.strokeStyle = NET_LINE;
        ctx.strokeRect(14.5, xy + 0.5, lw - 1, xh - 1);
        w7Text(ctx, 'NTP 4-TIMESTAMP LADDER', 24, xy + 16, `700 10px ${W7_PIX}`, NET_CYAN);
        const cliX = 24 + 70;
        const srvX = 14 + lw - 150;
        const yTop = xy + 38;
        const yBot = xy + xh - 36;
        w7Text(ctx, 'CLIENT', cliX, xy + 32, `700 9px ${W7_PIX}`, W7_AMBER, 'center');
        w7Text(ctx, 'SERVER', srvX, xy + 32, `700 9px ${W7_PIX}`, NET_CYAN, 'center');
        ctx.strokeStyle = NET_LINE;
        ctx.beginPath();
        ctx.moveTo(cliX, yTop);
        ctx.lineTo(cliX, yBot);
        ctx.moveTo(srvX, yTop);
        ctx.lineTo(srvX, yBot);
        ctx.stroke();
        const p = cur;
        if (!p) {
          w7Text(
            ctx,
            on ? 'waiting for first ping…' : 'sync OFF — no pings are sent',
            (cliX + srvX) / 2,
            (yTop + yBot) / 2,
            `500 11px ${W7_MONO}`,
            'rgba(220,218,226,0.6)',
            'center'
          );
        } else {
          const span = Math.max(30, p.T3 - p.T0);
          const ky = (yBot - yTop - 6) / span;
          const yOf = (T: number) => yTop + 3 + (T - p.T0) * ky;
          const prog = (a: number, b: number) => w7Clamp((now - a) / Math.max(1, b - a), 0, 1);
          const arrow = (x0: number, y0: number, x1: number, y1: number, pr: number, col: string) => {
            ctx.strokeStyle = col;
            ctx.fillStyle = col;
            ctx.lineWidth = 2;
            const ex = x0 + (x1 - x0) * pr;
            const ey = y0 + (y1 - y0) * pr;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            if (pr >= 1) {
              const ang = Math.atan2(y1 - y0, x1 - x0);
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.lineTo(x1 - Math.cos(ang - 0.4) * 8, y1 - Math.sin(ang - 0.4) * 8);
              ctx.lineTo(x1 - Math.cos(ang + 0.4) * 8, y1 - Math.sin(ang + 0.4) * 8);
              ctx.closePath();
              ctx.fill();
            } else {
              ctx.beginPath();
              ctx.arc(ex, ey, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          };
          const f3 = (v: number) => `${(v / 1000).toFixed(3)}`;
          const p1 = prog(p.T0, p.T1);
          arrow(cliX, yOf(p.T0), srvX, yOf(p.T1), p1, W7_AMBER);
          w7Text(ctx, `t0 ${f3(p.t0 - S0)} send`, cliX - 8, yOf(p.T0) + 3, `600 10px ${W7_MONO}`, W7_AMBER, 'right');
          if (now >= p.T1) {
            ctx.strokeStyle = NET_CYAN;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(srvX, yOf(p.T1));
            ctx.lineTo(srvX, yOf(p.T2));
            ctx.stroke();
            w7Text(ctx, `recv t1 ${f3(p.t1)}`, srvX + 8, yOf(p.T1) + 3, `600 10px ${W7_MONO}`, NET_CYAN);
            w7Text(ctx, `send t2 ${f3(p.t2)}`, srvX + 8, yOf(p.T2) + 13, `600 10px ${W7_MONO}`, NET_CYAN);
          }
          if (now >= p.T2) {
            const p2 = prog(p.T2, p.T3);
            arrow(srvX, yOf(p.T2), cliX, yOf(p.T3), p2, W7_GREEN);
            if (p.phase === 3) {
              w7Text(ctx, `t3 ${f3(p.t3)} recv`, cliX - 8, yOf(p.T3) + 3, `600 10px ${W7_MONO}`, W7_GREEN, 'right');
            }
          }
          const fl = xy + xh - 18;
          if (p.phase === 3) {
            w7Text(
              ctx,
              `offset = ((t1−t0)+(t2−t3))/2 = ${csSgn(p.raw)} ms     RTT = (t3−t0)−(t2−t1) = ${p.rtt.toFixed(0)} ms`,
              24,
              fl,
              `600 10px ${W7_MONO}`,
              '#ffffff'
            );
          } else {
            w7Text(ctx, 'offset = ((t1−t0)+(t2−t3))/2   …in flight', 24, fl, `600 10px ${W7_MONO}`, 'rgba(220,218,226,0.7)');
          }
        }
        // sparkline
        const spx = 14 + lw + 10;
        const spw = w - 14 - spx;
        ctx.fillStyle = NET_PANEL;
        ctx.fillRect(spx, xy, spw, xh);
        ctx.strokeStyle = NET_LINE;
        ctx.strokeRect(spx + 0.5, xy + 0.5, spw - 1, xh - 1);
        w7Text(ctx, 'OFFSET CONVERGENCE', spx + 10, xy + 16, `700 10px ${W7_PIX}`, NET_CYAN);
        const gx = spx + 10;
        const gw = spw - 20;
        const gTop = xy + 28;
        const gH = xh - 46;
        const scaleY = (v: number) => {
          const m = Math.asinh(450 / 2);
          return gTop + gH / 2 - (Math.asinh(v / 2) / m) * (gH / 2);
        };
        ctx.fillStyle = 'rgba(52,211,153,0.14)';
        ctx.fillRect(gx, scaleY(2), gw, scaleY(-2) - scaleY(2));
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gx, scaleY(0));
        ctx.lineTo(gx + gw, scaleY(0));
        ctx.stroke();
        ctx.strokeStyle = locked ? W7_GREEN : W7_AMBER;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const N = 200;
        const arr = hist.slice(-N);
        arr.forEach((pt, i) => {
          const xx = gx + (i / (N - 1)) * gw;
          const yy = scaleY(w7Clamp(pt.off, -450, 450));
          if (i === 0) ctx.moveTo(xx, yy);
          else ctx.lineTo(xx, yy);
        });
        ctx.stroke();
        w7Text(ctx, '+400', gx + gw - 2, scaleY(400) + 3, `500 8px ${W7_MONO}`, 'rgba(220,218,226,0.5)', 'right');
        w7Text(ctx, '−400', gx + gw - 2, scaleY(-400) - 1, `500 8px ${W7_MONO}`, 'rgba(220,218,226,0.5)', 'right');
        w7Text(ctx, '±2 ms lock band', gx + 2, scaleY(2) - 3, `500 8px ${W7_MONO}`, W7_GREEN);
        w7Text(
          ctx,
          `now ${csSgn(err)} ms`,
          spx + spw - 10,
          xy + 16,
          `700 10px ${W7_MONO}`,
          locked ? W7_GREEN : W7_AMBER,
          'right'
        );
      }

      const rttTxt = on && Number.isFinite(estRtt) ? `${estRtt.toFixed(0)} ms` : '—';
      const syncTxt = locked ? 'LOCKED' : 'DRIFTING';
      ctx.font = `600 12px ${W7_MONO}`;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(`CLOCK ERROR ${csSgn(err)} ms   ESTIMATED RTT ${rttTxt}   SYNC ${syncTxt}`, 18, h - 14);
      frame += 1;
      if (frame % 6 === 0) report(`CLOCK ERROR ${csSgn(err)} ms · RTT ${rttTxt} · ${syncTxt}`);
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

/* ----------------------------------------------------------------------------
   LAB 28: INPUT-TO-PHOTON LATENCY (poll → sim → render queue → GPU → scanout pipeline)
   ---------------------------------------------------------------------------- */
const I2P_NAMES = ['INPUT POLL', 'SIM', 'RENDER QUEUE', 'GPU', 'SCANOUT'];
const I2P_COLORS = ['#06B6D4', '#a78bfa', '#f5b82e', '#f472b6', '#34d399'];
const I2P_SCALE_MS = 120;

interface I2pPress {
  t: number;
  x: number;
  y: number;
  st: number[];
  total: number;
  photon: number;
}

/** Stage durations (ms) for one input event through the pipeline. */
const i2pModel = (on: boolean, depth: number, hz: number): number[] => {
  const f = 1000 / hz;
  const r = Math.random();
  if (!on) {
    // buffered: 125 Hz poll, N-frame CPU/GPU queue, VSync wait + raster scanout
    return [8 * (0.6 + 0.4 * r), 0.3 * f, depth * f * (0.85 + 0.2 * Math.random()), 0.6 * f, f * (0.5 + 0.5 * Math.random()) + 0.72 * f];
  }
  // Reflex-style: 1000 Hz poll, late-latched 1-frame submit, VRR immediate scanout
  return [1 * (0.5 + 0.5 * r), 0.3 * f, 0.15 * f, f * (0.4 + 0.1 * Math.random()), 0.25 * f];
};

const InputToPhotonLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const depth = params.queueDepth ?? 3;
  const refresh = params.refresh ?? 60;
  const propsRef = useRef({ enabled, depth, refresh, xray, onReadout });
  propsRef.current = { enabled, depth, refresh, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'crosshair';

    const presses: I2pPress[] = [];
    let last: I2pPress | null = null;
    let count = 0;
    let sum = 0;
    let pointer: { x: number; y: number } | null = null;
    let arena = { x: 14, y: 98, w: 400, h: 200 };
    const played = new WeakSet<I2pPress>();

    const fire = (x: number, y: number) => {
      const { enabled: on, depth: d, refresh: hz } = propsRef.current;
      const eff = on ? 1 : d;
      const st = i2pModel(on, eff, hz);
      const total = st.reduce((a, b) => a + b, 0);
      const t = performance.now();
      const p: I2pPress = { t, x, y, st, total, photon: t + total };
      presses.push(p);
      if (presses.length > 24) presses.shift();
      last = p;
      count += 1;
      sum += total;
    };

    const inArena = (x: number, y: number) =>
      x >= arena.x && x <= arena.x + arena.w && y >= arena.y && y <= arena.y + arena.h;

    const onDown = (e: PointerEvent) => {
      const pt = netPointerLocal(canvas, e);
      if (inArena(pt.x, pt.y)) {
        pointer = pt;
        fire(pt.x, pt.y);
      }
    };
    const onMove = (e: PointerEvent) => {
      pointer = netPointerLocal(canvas, e);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const tg = e.target as HTMLElement | null;
      if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA')) return;
      e.preventDefault();
      if (pointer && inArena(pointer.x, pointer.y)) fire(pointer.x, pointer.y);
      else fire(arena.x + arena.w / 2, arena.y + arena.h / 2);
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('keydown', onKey);

    let rafId = 0;
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: on, depth: d, refresh: hz, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      const effDepth = on ? 1 : d;
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · INPUT-TO-PHOTON LATENCY',
        'TRIGGER DISCIPLINE',
        'Click the range (or press SPACE) — the flash should appear the instant you fire.'
      );

      const bottomH = xOn ? 150 : 62;
      arena = { x: 14, y: 98, w: w - 28, h: Math.max(110, h - 98 - bottomH - 40) };
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(arena.x, arena.y, arena.w, arena.h);
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(arena.x + 0.5, arena.y + 0.5, arena.w - 1, arena.h - 1);
      const cx = arena.x + arena.w / 2;
      const cy = arena.y + arena.h / 2;
      // target
      const tr = Math.min(34, arena.h * 0.22);
      [1, 0.66, 0.33].forEach((k, i) => {
        ctx.strokeStyle = i === 2 ? W7_RED : 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, tr * k, 0, Math.PI * 2);
        ctx.stroke();
      });
      w7Text(
        ctx,
        on ? 'LOW-LATENCY · REFLEX PIPELINE' : 'BUFFERED PIPELINE',
        arena.x + 12,
        arena.y + 20,
        `700 10px ${W7_PIX}`,
        on ? W7_GREEN : W7_AMBER
      );
      w7Text(
        ctx,
        on
          ? '1000 Hz poll → 1-frame JIT submit → VRR immediate scanout'
          : `125 Hz poll → ${effDepth}-frame render queue → VSync → scanout @ ${hz} Hz`,
        arena.x + 12,
        arena.y + 36,
        `500 11px ${W7_MONO}`,
        'rgba(220,218,226,0.7)'
      );

      // presses
      for (let i = presses.length - 1; i >= 0; i--) {
        const p = presses[i];
        const age = now - p.photon;
        if (age > 400) {
          presses.splice(i, 1);
          continue;
        }
        if (now < p.photon) {
          // input registered, photon not yet on screen
          const el = now - p.t;
          ctx.strokeStyle = 'rgba(220,218,226,0.55)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8 + Math.min(10, el / 8), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          w7Text(ctx, `${Math.round(el)} / ${Math.round(p.total)} ms…`, p.x + 16, p.y - 12, `600 10px ${W7_MONO}`, 'rgba(220,218,226,0.75)');
        } else {
          if (!played.has(p)) {
            played.add(p);
            soundEngine.playKnobTick(1);
          }
          if (age < 110) {
            const k = 1 - age / 110;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.fillStyle = `rgba(255,236,170,${0.9 * k})`;
            ctx.beginPath();
            ctx.arc(0, 0, 16 * (0.6 + 0.4 * k), 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = `rgba(255,255,255,${k})`;
            ctx.lineWidth = 2;
            for (let a = 0; a < 8; a++) {
              const ang = (a / 8) * Math.PI * 2;
              ctx.beginPath();
              ctx.moveTo(Math.cos(ang) * 14, Math.sin(ang) * 14);
              ctx.lineTo(Math.cos(ang) * (26 + 12 * k), Math.sin(ang) * (26 + 12 * k));
              ctx.stroke();
            }
            ctx.restore();
            if (Math.hypot(p.x - cx, p.y - cy) < tr) {
              w7Text(ctx, 'HIT', cx, cy - tr - 8, `700 12px ${W7_PIX}`, `rgba(52,211,153,${k})`, 'center');
            }
          }
        }
      }
      if (pointer && inArena(pointer.x, pointer.y)) {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pointer.x - 10, pointer.y);
        ctx.lineTo(pointer.x + 10, pointer.y);
        ctx.moveTo(pointer.x, pointer.y - 10);
        ctx.lineTo(pointer.x, pointer.y + 10);
        ctx.stroke();
      }

      // pipeline bar (always) + legend (X-Ray)
      const gy = arena.y + arena.h + 14;
      const gx = 14;
      const gw = w - 28;
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(gx, gy, gw, bottomH);
      ctx.strokeStyle = NET_LINE;
      ctx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, bottomH - 1);
      w7Text(ctx, xOn ? 'PIPELINE GANTT · LAST PRESS' : 'LAST PRESS', gx + 10, gy + 16, `700 10px ${W7_PIX}`, NET_CYAN);
      const barX = gx + 10;
      const barW = gw - 20;
      const barY = gy + 24;
      const barH = xOn ? 30 : 18;
      ctx.fillStyle = NET_PANEL_2;
      ctx.fillRect(barX, barY, barW, barH);
      if (last) {
        let cxp = barX;
        last.st.forEach((ms, i) => {
          const sw = (ms / I2P_SCALE_MS) * barW;
          ctx.fillStyle = I2P_COLORS[i];
          ctx.globalAlpha = 0.85;
          ctx.fillRect(cxp, barY, Math.max(1, sw - 1), barH);
          ctx.globalAlpha = 1;
          if (xOn && sw > 46) {
            w7Text(ctx, `${ms.toFixed(1)}`, cxp + sw / 2, barY + barH / 2 + 4, `700 11px ${W7_MONO}`, '#050507', 'center');
          }
          cxp += sw;
        });
        w7Text(ctx, `${last.total.toFixed(1)} ms`, Math.min(barX + barW - 4, cxp + 8 + 60), barY + barH + 14, `700 12px ${W7_MONO}`, '#ffffff', 'right');
      } else {
        w7Text(ctx, 'no press yet — click the range or hit SPACE', barX + 8, barY + barH / 2 + 4, `500 11px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
      }
      if (xOn) {
        for (let ms = 0; ms <= I2P_SCALE_MS; ms += 20) {
          const xx = barX + (ms / I2P_SCALE_MS) * barW;
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.beginPath();
          ctx.moveTo(xx + 0.5, barY + barH);
          ctx.lineTo(xx + 0.5, barY + barH + 5);
          ctx.stroke();
          w7Text(ctx, `${ms}`, xx, barY + barH + 16, `500 8px ${W7_MONO}`, 'rgba(220,218,226,0.5)', ms === I2P_SCALE_MS ? 'right' : ms === 0 ? 'left' : 'center');
        }
        const colW = (barW - 8) / 5;
        I2P_NAMES.forEach((nm, i) => {
          const lx = barX + i * colW;
          const ly = gy + bottomH - 22;
          ctx.fillStyle = I2P_COLORS[i];
          ctx.fillRect(lx, ly - 9, 9, 9);
          w7Text(ctx, nm, lx + 14, ly, `700 9px ${W7_PIX}`, '#ffffff');
          w7Text(ctx, last ? `${last.st[i].toFixed(1)} ms` : '—', lx + 14, ly + 13, `600 10px ${W7_MONO}`, 'rgba(220,218,226,0.75)');
        });
      }

      let bn = '—';
      if (last) {
        let bi = 0;
        last.st.forEach((v, i) => {
          if (v > last!.st[bi]) bi = i;
        });
        bn = I2P_NAMES[bi];
      }
      const totTxt = last ? `${last.total.toFixed(0)} ms` : '—';
      const avgTxt = count ? `${(sum / count).toFixed(0)} ms` : '—';
      ctx.font = `600 12px ${W7_MONO}`;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(`TOTAL LATENCY ${totTxt}   AVG ${avgTxt}   BOTTLENECK ${bn}   PRESSES MEASURED ${count}`, 18, h - 14);
      frame += 1;
      if (frame % 6 === 0) report(`TOTAL ${totTxt} · BOTTLENECK ${bn} · PRESSES ${count}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      window.removeEventListener('keydown', onKey);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 29: CONTEXTUAL PROMPTS (proximity-triggered, world-anchored interaction prompts)
   ---------------------------------------------------------------------------- */
const CP_W = 640;
const CP_H = 360;
const CP_SPEED = 140;
const CP_PR = 9;
const CP_CHIPS = [
  '[E] Hack',
  '[F] Open',
  '[R] Loot',
  '[C] Rest',
  '[T] Trade',
  '[G] Grenade',
  '[Q] Quick-Heal',
  '[X] Inspect',
  '[V] Vault',
  '[B] Build',
  '[Z] Emote',
  '[H] Holster',
  '[TAB] Objectives',
];
interface CpStation {
  id: 'terminal' | 'airlock' | 'crate' | 'camp';
  name: string;
  verb: string;
  key: string;
  code: string;
  x: number;
  y: number;
}
const CP_STATIONS: CpStation[] = [
  { id: 'terminal', name: 'TERMINAL', verb: 'HACK TERMINAL', key: 'E', code: 'KeyE', x: 110, y: 95 },
  { id: 'airlock', name: 'AIRLOCK DOOR', verb: 'OPEN AIRLOCK', key: 'F', code: 'KeyF', x: 530, y: 95 },
  { id: 'crate', name: 'LOOT CRATE', verb: 'LOOT CRATE', key: 'R', code: 'KeyR', x: 530, y: 275 },
  { id: 'camp', name: 'CAMPFIRE', verb: 'REST AT CAMPFIRE', key: 'C', code: 'KeyC', x: 110, y: 275 },
];

const ContextualPromptsLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const radius = params.radius ?? 75;
  const propsRef = useRef({ enabled, radius, xray, onReadout });
  propsRef.current = { enabled, radius, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const keys = attachNetKeys();
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'crosshair';

    const player = { x: CP_W / 2, y: CP_H / 2 + 10 };
    let target: { x: number; y: number } | null = null;
    let btns: NetBtn[] = [];
    let view = { ox: 0, oy: 0, sc: 1, x: 14, y: 98, w: 400, h: 220 };
    let toast = { text: '', t: -9999, color: '#ffffff' };
    const alpha = [0, 0, 0, 0];
    let hackT = -9999;
    let airlockOpen = false;
    let airlockAmt = 0;
    let crateOpenT = -9999;
    let campT = -9999;
    let lootN = 0;
    let nearestIdx = 0;
    let inRangeIdx = -1;
    let promptRect: { x: number; y: number; w: number; h: number } | null = null;

    const dist = (i: number) => Math.hypot(CP_STATIONS[i].x - player.x, CP_STATIONS[i].y - player.y);

    const interact = (i: number, now: number) => {
      const s = CP_STATIONS[i];
      if (s.id === 'terminal') {
        hackT = now;
        toast = { text: 'ACCESS GRANTED — door codes downloaded', t: now, color: W7_GREEN };
      } else if (s.id === 'airlock') {
        airlockOpen = !airlockOpen;
        toast = { text: airlockOpen ? 'AIRLOCK CYCLING — DOOR OPEN' : 'AIRLOCK SEALED', t: now, color: NET_CYAN };
      } else if (s.id === 'crate') {
        crateOpenT = now;
        lootN += 3;
        toast = { text: '+3 SCRAP', t: now, color: W7_AMBER };
      } else {
        campT = now;
        toast = { text: 'RESTED  +25 HP', t: now, color: '#ff9a4a' };
      }
      soundEngine.playKnobTick(1);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tg = e.target as HTMLElement | null;
      if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA')) return;
      const { enabled: on, radius: R } = propsRef.current;
      const now = performance.now();
      if (on) {
        if (e.code === 'KeyE' && inRangeIdx >= 0) interact(inRangeIdx, now);
        return;
      }
      const i = CP_STATIONS.findIndex((s) => s.code === e.code);
      if (i < 0) return;
      if (dist(i) <= R) interact(i, now);
      else toast = { text: `[${CP_STATIONS[i].key}] — nothing in range`, t: now, color: W7_RED };
    };
    window.addEventListener('keydown', onKey);

    const onDown = (e: PointerEvent) => {
      const pt = netPointerLocal(canvas, e);
      const now = performance.now();
      const { enabled: on, radius: R } = propsRef.current;
      if (on && promptRect && inRangeIdx >= 0) {
        const r = promptRect;
        if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) {
          interact(inRangeIdx, now);
          return;
        }
      }
      const b = netBtnAt(btns, pt.x, pt.y);
      if (b) {
        const i = Number(b.id.slice(4));
        if (dist(i) <= R) interact(i, now);
        else toast = { text: `${CP_STATIONS[i].name} OUT OF RANGE`, t: now, color: W7_RED };
        return;
      }
      if (pt.x < view.x || pt.x > view.x + view.w || pt.y < view.y || pt.y > view.y + view.h) return;
      target = {
        x: w7Clamp((pt.x - view.ox) / view.sc, CP_PR, CP_W - CP_PR),
        y: w7Clamp((pt.y - view.oy) / view.sc, CP_PR, CP_H - CP_PR),
      };
    };
    canvas.addEventListener('pointerdown', onDown);

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: on, radius: R, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // movement
      const ax = keys.axis();
      let mx = ax.dx;
      let my = ax.dy;
      if (mx !== 0 || my !== 0) target = null;
      else if (target) {
        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const d = Math.hypot(dx, dy);
        if (d < 3) target = null;
        else {
          mx = dx / d;
          my = dy / d;
        }
      }
      const mm = Math.hypot(mx, my);
      if (mm > 0) {
        player.x = w7Clamp(player.x + (mx / mm) * CP_SPEED * dt, CP_PR, CP_W - CP_PR);
        player.y = w7Clamp(player.y + (my / mm) * CP_SPEED * dt, CP_PR, CP_H - CP_PR);
      }
      CP_STATIONS.forEach((s) => {
        const dx = player.x - s.x;
        const dy = player.y - s.y;
        const d = Math.hypot(dx, dy);
        const minD = 18 + CP_PR;
        if (d < minD && d > 0.001) {
          player.x = s.x + (dx / d) * minD;
          player.y = s.y + (dy / d) * minD;
        }
      });

      // nearest + in-range
      nearestIdx = 0;
      let nd = Infinity;
      CP_STATIONS.forEach((_, i) => {
        const d = dist(i);
        if (d < nd) {
          nd = d;
          nearestIdx = i;
        }
      });
      inRangeIdx = nd <= R ? nearestIdx : -1;

      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · CONTEXTUAL PROMPTS',
        'BASE CAMP',
        'WASD / Arrows or click-to-move — press E (or click the prompt) to interact.'
      );
      // world viewport
      const vx = 14;
      const vy = 98;
      const vw = w - 28;
      const vh = Math.max(120, h - vy - 36);
      const sc = Math.min(vw / CP_W, vh / CP_H);
      const ox = vx + (vw - CP_W * sc) / 2;
      const oy = vy + (vh - CP_H * sc) / 2;
      view = { ox, oy, sc, x: vx, y: vy, w: vw, h: vh };
      const X = (x: number) => ox + x * sc;
      const Y = (y: number) => oy + y * sc;

      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(X(0), Y(0), CP_W * sc, CP_H * sc);
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(X(0) + 0.5, Y(0) + 0.5, CP_W * sc - 1, CP_H * sc - 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      for (let gx = 0; gx <= CP_W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(X(gx), Y(0));
        ctx.lineTo(X(gx), Y(CP_H));
        ctx.stroke();
      }
      for (let gy = 0; gy <= CP_H; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(X(0), Y(gy));
        ctx.lineTo(X(CP_W), Y(gy));
        ctx.stroke();
      }
      // central landing pad
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(X(CP_W / 2), Y(CP_H / 2 + 10), 46 * sc, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // stations
      airlockAmt += ((airlockOpen ? 1 : 0) - airlockAmt) * Math.min(1, dt * 6);
      const hackK = Math.max(0, 1 - (now - hackT) / 1500);
      const crateOpen = now - crateOpenT < 3500;
      const campBoost = Math.max(0, 1 - (now - campT) / 2200);
      CP_STATIONS.forEach((s) => {
        const sx = X(s.x);
        const sy = Y(s.y);
        const u = sc;
        if (s.id === 'terminal') {
          ctx.fillStyle = NET_PANEL_2;
          ctx.fillRect(sx - 20 * u, sy - 16 * u, 40 * u, 30 * u);
          ctx.strokeStyle = hackK > 0 ? W7_GREEN : '#8b8b9c';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(sx - 20 * u, sy - 16 * u, 40 * u, 30 * u);
          ctx.fillStyle = hackK > 0 ? `rgba(52,211,153,${0.35 + hackK * 0.4})` : 'rgba(52,211,153,0.15)';
          ctx.fillRect(sx - 16 * u, sy - 12 * u, 32 * u, 18 * u);
          for (let k = 0; k < 3; k++) {
            ctx.fillStyle = 'rgba(52,211,153,0.7)';
            ctx.fillRect(sx - 13 * u, sy - 9 * u + k * 5 * u, (14 + ((k * 7 + Math.floor(now / 120)) % 10)) * u, 2 * u);
          }
        } else if (s.id === 'airlock') {
          ctx.fillStyle = '#0d0d12';
          ctx.fillRect(sx - 24 * u, sy - 22 * u, 48 * u, 44 * u);
          const pw = 22 * u * (1 - airlockAmt * 0.92);
          ctx.fillStyle = NET_PANEL_2;
          ctx.fillRect(sx - 24 * u, sy - 22 * u, pw, 44 * u);
          ctx.fillRect(sx + 24 * u - pw, sy - 22 * u, pw, 44 * u);
          ctx.strokeStyle = airlockOpen ? NET_CYAN : '#8b8b9c';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(sx - 24 * u, sy - 22 * u, 48 * u, 44 * u);
          ctx.fillStyle = airlockOpen ? W7_GREEN : W7_RED;
          ctx.fillRect(sx - 3 * u, sy - 28 * u, 6 * u, 3 * u);
        } else if (s.id === 'crate') {
          ctx.fillStyle = '#3b2f1d';
          ctx.fillRect(sx - 18 * u, sy - 8 * u, 36 * u, 22 * u);
          ctx.strokeStyle = W7_AMBER;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(sx - 18 * u, sy - 8 * u, 36 * u, 22 * u);
          if (crateOpen) {
            ctx.fillStyle = 'rgba(245,184,46,0.35)';
            ctx.fillRect(sx - 14 * u, sy - 6 * u, 28 * u, 8 * u);
            ctx.fillStyle = '#5a4528';
            ctx.fillRect(sx - 18 * u, sy - 24 * u, 36 * u, 10 * u);
          } else {
            ctx.fillStyle = '#5a4528';
            ctx.fillRect(sx - 18 * u, sy - 16 * u, 36 * u, 9 * u);
            ctx.strokeRect(sx - 18 * u + 0.5, sy - 16 * u + 0.5, 36 * u - 1, 9 * u - 1);
          }
        } else {
          ctx.fillStyle = '#4a3a2a';
          ctx.fillRect(sx - 16 * u, sy + 6 * u, 32 * u, 5 * u);
          const fl = 14 + campBoost * 12 + Math.sin(now / 90) * 3;
          const grad = ctx.createRadialGradient(sx, sy, 2 * u, sx, sy, (30 + campBoost * 24) * u);
          grad.addColorStop(0, `rgba(255,154,74,${0.35 + campBoost * 0.3})`);
          grad.addColorStop(1, 'rgba(255,154,74,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(sx - 60 * u, sy - 60 * u, 120 * u, 120 * u);
          ctx.fillStyle = '#ff9a4a';
          ctx.beginPath();
          ctx.moveTo(sx - 9 * u, sy + 6 * u);
          ctx.quadraticCurveTo(sx - 4 * u, sy - fl * u, sx + Math.sin(now / 130) * 3 * u, sy - (fl + 6) * u);
          ctx.quadraticCurveTo(sx + 5 * u, sy - fl * 0.5 * u, sx + 9 * u, sy + 6 * u);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffd66b';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 2 * u, 4 * u, (fl * 0.5) * u, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        w7Text(ctx, s.name, sx, sy + 38 * u, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.5)', 'center');
      });

      // X-Ray: trigger circles, distances
      if (xOn) {
        CP_STATIONS.forEach((s, i) => {
          const d = dist(i);
          const inside = d <= R;
          ctx.strokeStyle = inside ? NET_CYAN : 'rgba(6,182,212,0.4)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(X(s.x), Y(s.y), R * sc, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          if (inside) {
            ctx.fillStyle = 'rgba(6,182,212,0.1)';
            ctx.beginPath();
            ctx.arc(X(s.x), Y(s.y), R * sc, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = i === nearestIdx ? NET_CYAN : 'rgba(255,255,255,0.18)';
          ctx.lineWidth = i === nearestIdx ? 1.5 : 1;
          ctx.beginPath();
          ctx.moveTo(X(player.x), Y(player.y));
          ctx.lineTo(X(s.x), Y(s.y));
          ctx.stroke();
          w7Text(
            ctx,
            `${Math.round(d)} px`,
            (X(player.x) + X(s.x)) / 2,
            (Y(player.y) + Y(s.y)) / 2 - 4,
            `700 10px ${W7_MONO}`,
            inside ? NET_CYAN : 'rgba(220,218,226,0.6)',
            'center'
          );
        });
      }

      // player
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(X(player.x), Y(player.y), CP_PR * sc, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (target) {
        ctx.strokeStyle = 'rgba(6,182,212,0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(X(target.x), Y(target.y), 6, 0, Math.PI * 2);
        ctx.stroke();
      }

      // ---- HUD prompts
      btns = [];
      promptRect = null;
      let activePrompts = 0;
      if (!on) {
        const chipW = 128;
        const chipH = 22;
        const place = (idx: number) => {
          const left = idx % 2 === 0;
          const row = Math.floor(idx / 2);
          return { x: left ? vx + 8 : vx + vw - chipW - 8, y: vy + 8 + row * (chipH + 4) };
        };
        CP_CHIPS.forEach((label, idx) => {
          const p = place(idx);
          const si = idx < 4 ? idx : -1;
          const live = si >= 0 && dist(si) <= R;
          ctx.fillStyle = 'rgba(19,19,24,0.92)';
          ctx.fillRect(p.x, p.y, chipW, chipH);
          ctx.strokeStyle = live ? W7_AMBER : NET_LINE;
          ctx.lineWidth = 1;
          ctx.strokeRect(p.x + 0.5, p.y + 0.5, chipW - 1, chipH - 1);
          w7Text(ctx, label, p.x + 8, p.y + 15, `700 11px ${W7_MONO}`, live ? W7_AMBER : 'rgba(220,218,226,0.85)');
          if (si >= 0) btns.push({ id: `stn-${si}`, x: p.x, y: p.y, w: chipW, h: chipH });
        });
        activePrompts = CP_CHIPS.length;
        w7Text(ctx, 'HUD CLUTTER — 13 ALWAYS-ON PROMPTS', w / 2, vy + 18, `700 10px ${W7_PIX}`, W7_RED, 'center');
      } else {
        CP_STATIONS.forEach((s, i) => {
          alpha[i] += ((i === inRangeIdx ? 1 : 0) - alpha[i]) * Math.min(1, dt * 14);
          if (alpha[i] < 0.03) return;
          const label = `[E] ${s.id === 'airlock' && airlockOpen ? 'CLOSE AIRLOCK' : s.verb}`;
          ctx.font = `700 12px ${W7_MONO}`;
          const tw = ctx.measureText(label).width + 22;
          const bx = X(s.x) - tw / 2;
          const by = Y(s.y) - 62 * sc - (1 - alpha[i]) * -6;
          ctx.globalAlpha = alpha[i];
          ctx.fillStyle = 'rgba(19,19,24,0.96)';
          ctx.fillRect(bx, by, tw, 26);
          ctx.strokeStyle = W7_TEAL;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bx + 0.5, by + 0.5, tw - 1, 25);
          ctx.fillStyle = W7_TEAL;
          ctx.beginPath();
          ctx.moveTo(X(s.x) - 6, by + 26);
          ctx.lineTo(X(s.x) + 6, by + 26);
          ctx.lineTo(X(s.x), by + 33);
          ctx.closePath();
          ctx.fill();
          w7Text(ctx, label, X(s.x), by + 17, `700 12px ${W7_MONO}`, '#ffffff', 'center');
          ctx.globalAlpha = 1;
          if (i === inRangeIdx) promptRect = { x: bx, y: by, w: tw, h: 26 };
        });
        activePrompts = inRangeIdx >= 0 ? 1 : 0;
        w7Text(ctx, 'CLEAN HUD — PROMPT ONLY WHEN IN RANGE', w / 2, vy + 18, `700 10px ${W7_PIX}`, W7_TEAL, 'center');
      }
      if (xOn) {
        const label = `HUD ELEMENTS ${activePrompts} / ${CP_CHIPS.length}`;
        ctx.font = `700 11px ${W7_MONO}`;
        const tw = ctx.measureText(label).width + 20;
        ctx.fillStyle = 'rgba(9,9,12,0.9)';
        ctx.fillRect(w / 2 - tw / 2, vy + vh - 30, tw, 22);
        ctx.strokeStyle = activePrompts > 3 ? W7_RED : NET_CYAN;
        ctx.strokeRect(w / 2 - tw / 2 + 0.5, vy + vh - 29.5, tw - 1, 21);
        w7Text(ctx, label, w / 2, vy + vh - 14, `700 11px ${W7_MONO}`, activePrompts > 3 ? W7_RED : NET_CYAN, 'center');
      }

      if (now - toast.t < 1500) {
        const k = 1 - (now - toast.t) / 1500;
        ctx.globalAlpha = Math.min(1, k * 2);
        w7Text(ctx, toast.text, X(CP_W / 2), Y(CP_H / 2) - 40 * sc - (1 - k) * 14, `700 18px ${W7_HEAD}`, toast.color, 'center');
        ctx.globalAlpha = 1;
      }

      const clutter = on ? Math.round((1 - activePrompts / CP_CHIPS.length) * 100) : 0;
      const nearTxt = `${CP_STATIONS[nearestIdx].name} (${Math.round(nd)} px)`;
      ctx.font = `600 12px ${W7_MONO}`;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(`ACTIVE PROMPTS ${activePrompts}   NEAREST ${nearTxt}   CLUTTER REDUCED ${clutter}%   SCRAP ${lootN}`, 18, h - 14);
      frame += 1;
      if (frame % 6 === 0) report(`PROMPTS ${activePrompts} · NEAREST ${CP_STATIONS[nearestIdx].name} · CLUTTER −${clutter}%`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
      keys.detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   WAVE 8 LABS: Waypoints & Markers, Safe Area / Overscan, Deadlock Freedom, Race Conditions
   ============================================================================ */

/* ----------------------------------------------------------------------------
   LAB 30: WAYPOINTS & MARKERS (screen-edge clamped chevrons for off-screen objectives)
   ---------------------------------------------------------------------------- */
const WP_W = 3200;
const WP_H = 2000;
const WP_PR = 12;
const WP_SPEED = 300;
const WP_M_PER_PX = 0.1; // 10 px = 1 m
const WP_CHEV = 26; // badge + chevron half-extent that must stay inside the margin
const WP_PRIO = [
  { name: 'MAIN', color: '#F5B82E' },
  { name: 'SIDE', color: '#14B8A6' },
  { name: 'URGENT', color: '#F45B7A' },
];

interface WpObj {
  x: number;
  y: number;
  prio: number;
  seed: number;
}

const wpDrawIcon = (ctx: CanvasRenderingContext2D, prio: number, x: number, y: number, s: number, color: string) => {
  ctx.fillStyle = color;
  if (prio === 0) {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? s : s * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (prio === 1) {
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s * 0.8, y);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x - s * 0.8, y);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(x - s * 0.18, y - s * 0.9, s * 0.36, s * 1.1);
    ctx.fillRect(x - s * 0.18, y + s * 0.42, s * 0.36, s * 0.36);
  }
};

const WaypointsLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const margin = params.margin ?? 28;
  const propsRef = useRef({ enabled, margin, xray, onReadout });
  propsRef.current = { enabled, margin, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const keys = attachNetKeys();
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'crosshair';

    const player = { x: WP_W / 2, y: WP_H / 2 };
    let target: { x: number; y: number } | null = null;
    let view = { x: 14, y: 98, w: 400, h: 300 };
    const cam = { x: 0, y: 0 };
    let objs: WpObj[] = [];
    let spawnN = 0;
    let collected = 0;
    let toast = { text: '', t: -9999, color: '#ffffff' };
    const pops: { x: number; y: number; t: number; color: string }[] = [];

    const offscreen = (x: number, y: number) => {
      const sx = x - cam.x;
      const sy = y - cam.y;
      return sx < -40 || sx > view.w + 40 || sy < -40 || sy > view.h + 40;
    };
    const spawn = (prio: number): WpObj => {
      const minR = Math.hypot(view.w, view.h) / 2 + 40;
      for (let i = 0; i < 60; i += 1) {
        spawnN += 1;
        const a = netHash01(spawnN * 7919 + 13) * Math.PI * 2;
        const r = minR + netHash01(spawnN * 104729 + 5) * 700;
        const x = player.x + Math.cos(a) * r;
        const y = player.y + Math.sin(a) * r;
        if (x < 80 || x > WP_W - 80 || y < 80 || y > WP_H - 80) continue;
        if (!offscreen(x, y)) continue;
        return { x, y, prio, seed: spawnN };
      }
      spawnN += 1;
      return {
        x: player.x < WP_W / 2 ? WP_W - 120 : 120,
        y: player.y < WP_H / 2 ? WP_H - 120 : 120,
        prio,
        seed: spawnN,
      };
    };

    const onDown = (e: PointerEvent) => {
      const pt = netPointerLocal(canvas, e);
      if (pt.x < view.x || pt.x > view.x + view.w || pt.y < view.y || pt.y > view.y + view.h) return;
      target = {
        x: w7Clamp(pt.x - view.x + cam.x, WP_PR, WP_W - WP_PR),
        y: w7Clamp(pt.y - view.y + cam.y, WP_PR, WP_H - WP_PR),
      };
    };
    canvas.addEventListener('pointerdown', onDown);

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: on, margin: mg, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const vx = 14;
      const vy = 98;
      const vw = Math.max(200, w - 28);
      const vh = Math.max(160, h - vy - 36);
      view = { x: vx, y: vy, w: vw, h: vh };

      // movement
      const ax = keys.axis();
      let mx = ax.dx;
      let my = ax.dy;
      if (mx !== 0 || my !== 0) target = null;
      else if (target) {
        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const d = Math.hypot(dx, dy);
        if (d < 4) target = null;
        else {
          mx = dx / d;
          my = dy / d;
        }
      }
      const mm = Math.hypot(mx, my);
      if (mm > 0) {
        player.x = w7Clamp(player.x + (mx / mm) * WP_SPEED * dt, WP_PR, WP_W - WP_PR);
        player.y = w7Clamp(player.y + (my / mm) * WP_SPEED * dt, WP_PR, WP_H - WP_PR);
      }
      cam.x = w7Clamp(player.x - vw / 2, 0, Math.max(0, WP_W - vw));
      cam.y = w7Clamp(player.y - vh / 2, 0, Math.max(0, WP_H - vh));
      if (objs.length === 0) objs = [spawn(0), spawn(1), spawn(2)];

      // collect
      for (let i = 0; i < objs.length; i += 1) {
        const o = objs[i];
        if (Math.hypot(o.x - player.x, o.y - player.y) < 22 + WP_PR) {
          collected += 1;
          pops.push({ x: o.x, y: o.y, t: now, color: WP_PRIO[o.prio].color });
          toast = { text: `+1 ${WP_PRIO[o.prio].name} OBJECTIVE`, t: now, color: WP_PRIO[o.prio].color };
          soundEngine.playKnobTick(1);
          const np = Math.floor(netHash01(spawnN * 31 + collected * 17) * 3) % 3;
          objs[i] = spawn(np);
        }
      }

      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · WAYPOINTS & MARKERS',
        'OPEN FIELD',
        'WASD / Arrows or click-to-move — 3 objectives are hidden off-screen. Collect them to spawn more!'
      );

      // ---- world (clipped to viewport)
      ctx.save();
      ctx.beginPath();
      ctx.rect(vx, vy, vw, vh);
      ctx.clip();
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(vx, vy, vw, vh);
      ctx.translate(vx - cam.x, vy - cam.y);
      const gx0 = Math.floor(cam.x / 100) * 100;
      const gy0 = Math.floor(cam.y / 100) * 100;
      for (let gx = gx0; gx <= cam.x + vw; gx += 100) {
        ctx.strokeStyle = gx % 500 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gx, cam.y);
        ctx.lineTo(gx, cam.y + vh);
        ctx.stroke();
        if (gx % 500 === 0) w7Text(ctx, `${Math.round(gx * WP_M_PER_PX)}m`, gx + 4, cam.y + vh - 6, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.35)');
      }
      for (let gy = gy0; gy <= cam.y + vh; gy += 100) {
        ctx.strokeStyle = gy % 500 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)';
        ctx.beginPath();
        ctx.moveTo(cam.x, gy);
        ctx.lineTo(cam.x + vw, gy);
        ctx.stroke();
        if (gy % 500 === 0) w7Text(ctx, `${Math.round(gy * WP_M_PER_PX)}m`, cam.x + 4, gy - 4, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.35)');
      }
      // ruins / landmarks
      const ci0 = Math.floor(cam.x / 180) - 1;
      const cj0 = Math.floor(cam.y / 180) - 1;
      for (let ci = ci0; ci <= ci0 + Math.ceil(vw / 180) + 2; ci += 1) {
        for (let cj = cj0; cj <= cj0 + Math.ceil(vh / 180) + 2; cj += 1) {
          if (ci < 0 || cj < 0 || ci * 180 > WP_W || cj * 180 > WP_H) continue;
          const n = ci * 1000 + cj + 7;
          const hv = netHash01(n);
          if (hv < 0.55) continue;
          const px = ci * 180 + 90 + (netHash01(n + 1) - 0.5) * 100;
          const py = cj * 180 + 90 + (netHash01(n + 2) - 0.5) * 100;
          ctx.strokeStyle = 'rgba(160,158,175,0.28)';
          ctx.lineWidth = 2;
          if (hv > 0.8) {
            ctx.beginPath();
            ctx.moveTo(px, py - 14);
            ctx.lineTo(px + 14, py + 10);
            ctx.lineTo(px - 14, py + 10);
            ctx.closePath();
            ctx.stroke();
          } else {
            ctx.strokeRect(px - 10, py - 10, 20, 20);
            ctx.beginPath();
            ctx.moveTo(px - 10, py - 10);
            ctx.lineTo(px + 10, py + 10);
            ctx.stroke();
          }
        }
      }
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, WP_W, WP_H);
      // collect pops
      for (let i = pops.length - 1; i >= 0; i -= 1) {
        const k = (now - pops[i].t) / 600;
        if (k >= 1) {
          pops.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = pops[i].color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pops[i].x, pops[i].y, 12 + k * 50, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (target) {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(target.x - 6, target.y - 6);
        ctx.lineTo(target.x + 6, target.y + 6);
        ctx.moveTo(target.x + 6, target.y - 6);
        ctx.lineTo(target.x - 6, target.y + 6);
        ctx.stroke();
      }
      // player
      ctx.fillStyle = '#E8E8F0';
      ctx.strokeStyle = NET_CYAN;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, WP_PR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // ---- markers (screen space, viewport-local)
      const inset = Math.min(mg + WP_CHEV, Math.min(vw, vh) / 2 - 12);
      const minX = inset;
      const maxX = vw - inset;
      const minY = inset;
      const maxY = vh - inset;
      const psx = player.x - cam.x;
      const psy = player.y - cam.y;
      const sx0 = w7Clamp(psx, minX, maxX);
      const sy0 = w7Clamp(psy, minY, maxY);

      ctx.save();
      ctx.beginPath();
      ctx.rect(vx, vy, vw, vh);
      ctx.clip();
      ctx.translate(vx, vy);

      if (on && xOn) {
        ctx.strokeStyle = 'rgba(245,184,46,0.5)';
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(minX + 0.5, minY + 0.5, maxX - minX, maxY - minY);
        ctx.setLineDash([]);
        w7Text(ctx, `CLAMP RECT · margin ${Math.round(mg)}px + ${WP_CHEV}px marker`, minX + 6, minY + 14, `600 10px ${W7_MONO}`, 'rgba(245,184,46,0.85)');
      }

      let offCount = 0;
      let nearestM = Infinity;
      let visibleCount = 0;
      const t = now / 1000;
      objs.forEach((o) => {
        const col = WP_PRIO[o.prio].color;
        const osx = o.x - cam.x;
        const osy = o.y - cam.y;
        const dpx = Math.hypot(o.x - player.x, o.y - player.y);
        const distM = dpx * WP_M_PER_PX;
        nearestM = Math.min(nearestM, distM);
        const inView = osx >= 0 && osx <= vw && osy >= 0 && osy <= vh;
        if (inView) visibleCount += 1;
        else offCount += 1;

        const ddx = osx - sx0;
        const ddy = osy - sy0;
        const tx = ddx > 0 ? (maxX - sx0) / ddx : ddx < 0 ? (minX - sx0) / ddx : Infinity;
        const ty = ddy > 0 ? (maxY - sy0) / ddy : ddy < 0 ? (minY - sy0) / ddy : Infinity;
        const tEdge = Math.min(tx, ty);
        const tc = Math.min(1, tEdge);
        const mxp = sx0 + ddx * tc;
        const myp = sy0 + ddy * tc;
        const ang = Math.atan2(ddy, ddx);

        if (!on) {
          if (inView) {
            ctx.fillStyle = '#d4d0dc';
            ctx.beginPath();
            ctx.moveTo(osx, osy - 8);
            ctx.lineTo(osx + 7, osy);
            ctx.lineTo(osx, osy + 8);
            ctx.lineTo(osx - 7, osy);
            ctx.closePath();
            ctx.fill();
          }
          return;
        }

        // X-Ray ray + intersections
        if (xOn && (!inView || tEdge < 1)) {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.moveTo(psx, psy);
          ctx.lineTo(mxp, myp);
          ctx.stroke();
          ctx.globalAlpha = 0.35;
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.moveTo(mxp, myp);
          ctx.lineTo(osx, osy);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
          // true viewport-edge intersection
          const vtx = ddx > 0 ? (vw - sx0) / ddx : ddx < 0 ? (0 - sx0) / ddx : Infinity;
          const vty = ddy > 0 ? (vh - sy0) / ddy : ddy < 0 ? (0 - sy0) / ddy : Infinity;
          const vt = Math.min(vtx, vty);
          if (isFinite(vt) && vt < 1) {
            const ex = sx0 + ddx * vt;
            const ey = sy0 + ddy * vt;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(ex - 5, ey - 5);
            ctx.lineTo(ex + 5, ey + 5);
            ctx.moveTo(ex + 5, ey - 5);
            ctx.lineTo(ex - 5, ey + 5);
            ctx.stroke();
          }
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(mxp, myp, 4, 0, Math.PI * 2);
          ctx.fill();
          const deg = Math.round(((ang * 180) / Math.PI + 360) % 360);
          w7Text(
            ctx,
            `t=${tEdge.toFixed(2)} θ=${deg}°`,
            w7Clamp(mxp - Math.cos(ang) * 74, 6, vw - 100),
            w7Clamp(myp - Math.sin(ang) * 46 + 4, 14, vh - 6),
            `600 10px ${W7_MONO}`,
            col
          );
        }

        // chevron (off-screen / near-edge)
        const chevA = tEdge < 1 ? w7Clamp(1 - (tEdge - 0.85) / 0.15, 0, 1) : 0;
        if (chevA > 0.02) {
          ctx.save();
          ctx.globalAlpha = chevA;
          ctx.translate(mxp, myp);
          ctx.fillStyle = 'rgba(19,19,24,0.95)';
          ctx.fillRect(-14, -14, 28, 28);
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.strokeRect(-13, -13, 26, 26);
          wpDrawIcon(ctx, o.prio, 0, 0, 8, col);
          ctx.rotate(ang);
          ctx.strokeStyle = col;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(18, -8);
          ctx.lineTo(26, 0);
          ctx.lineTo(18, 8);
          ctx.stroke();
          ctx.restore();
          ctx.globalAlpha = chevA;
          const lbl = `${Math.round(distM)}m`;
          ctx.font = `700 12px ${W7_MONO}`;
          const tw = ctx.measureText(lbl).width + 12;
          const lx = mxp - Math.cos(ang) * 34;
          const ly = myp - Math.sin(ang) * 34;
          ctx.fillStyle = 'rgba(9,9,12,0.9)';
          ctx.fillRect(lx - tw / 2, ly - 10, tw, 20);
          ctx.strokeStyle = col;
          ctx.lineWidth = 1;
          ctx.strokeRect(lx - tw / 2 + 0.5, ly - 9.5, tw - 1, 19);
          w7Text(ctx, lbl, lx, ly + 4, `700 12px ${W7_MONO}`, '#ffffff', 'center');
          ctx.globalAlpha = 1;
        }

        // in-world diamond marker
        if (inView) {
          const bob = Math.sin(t * 3 + o.seed) * 3;
          const pulse = 0.5 + 0.5 * Math.sin(t * 4 + o.seed);
          ctx.strokeStyle = col;
          ctx.globalAlpha = 0.35 + 0.35 * pulse;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(osx, osy, 14 + pulse * 6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.fillStyle = col;
          ctx.strokeStyle = '#050507';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(osx, osy - 11);
          ctx.lineTo(osx + 9, osy);
          ctx.lineTo(osx, osy + 11);
          ctx.lineTo(osx - 9, osy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          const lbl = `${Math.round(distM)}m`;
          ctx.font = `700 12px ${W7_MONO}`;
          const tw = ctx.measureText(lbl).width + 30;
          const by = osy - 40 + bob;
          ctx.fillStyle = 'rgba(9,9,12,0.92)';
          ctx.fillRect(osx - tw / 2, by, tw, 22);
          ctx.strokeStyle = col;
          ctx.lineWidth = 1;
          ctx.strokeRect(osx - tw / 2 + 0.5, by + 0.5, tw - 1, 21);
          wpDrawIcon(ctx, o.prio, osx - tw / 2 + 11, by + 11, 5, col);
          w7Text(ctx, lbl, osx + 8, by + 15, `700 12px ${W7_MONO}`, '#ffffff', 'center');
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(osx - 5, by + 22);
          ctx.lineTo(osx + 5, by + 22);
          ctx.lineTo(osx, by + 29);
          ctx.closePath();
          ctx.fill();
        }
      });

      if (!on && visibleCount === 0) {
        w7Text(ctx, 'NO SIGNAL — 0 DIRECTIONAL CUES, WANDERING BLIND', vw / 2, 24, `700 11px ${W7_PIX}`, W7_RED, 'center');
      } else if (on) {
        w7Text(ctx, 'EDGE WAYPOINTS ACTIVE', vw / 2, 24, `700 11px ${W7_PIX}`, W7_TEAL, 'center');
      }
      if (xOn && on) {
        w7Text(ctx, 'P = S + d · min(tx, ty)   ·   tx=(Xedge−Sx)/dx   ty=(Yedge−Sy)/dy', 10, vh - 12, `600 10px ${W7_MONO}`, 'rgba(220,218,226,0.7)');
      }
      ctx.restore();
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(vx + 0.5, vy + 0.5, vw - 1, vh - 1);

      if (now - toast.t < 1200) {
        const k = 1 - (now - toast.t) / 1200;
        ctx.globalAlpha = Math.min(1, k * 2);
        w7Text(ctx, toast.text, vx + vw / 2, vy + vh / 2 - 40 - (1 - k) * 16, `700 18px ${W7_HEAD}`, toast.color, 'center');
        ctx.globalAlpha = 1;
      }

      const nearTxt = isFinite(nearestM) ? `${Math.round(nearestM)}m` : '—';
      ctx.font = `600 12px ${W7_MONO}`;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(`ACTIVE WAYPOINTS ${objs.length}   OFF-SCREEN ${offCount}   NEAREST ${nearTxt}   COLLECTED ${collected}`, 18, h - 14);
      frame += 1;
      if (frame % 6 === 0) report(`WAYPOINTS ${objs.length} · OFF-SCREEN ${offCount} · NEAREST ${nearTxt}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      keys.detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 31: SAFE AREA / OVERSCAN (HUD anchors vs. bezel, notch and rounded corners)
   ---------------------------------------------------------------------------- */
type SaProfileId = 'tv' | 'phone' | 'desktop';
const SA_PROFILES: { id: SaProfileId; label: string; short: string; aspect: number }[] = [
  { id: 'tv', label: 'TV OVERSCAN 90%', short: 'TV OVERSCAN 90%', aspect: 16 / 9 },
  { id: 'phone', label: 'PHONE NOTCH + BAR', short: 'PHONE NOTCH + BAR', aspect: 9 / 19.5 },
  { id: 'desktop', label: 'DESKTOP 100%', short: 'DESKTOP 100%', aspect: 16 / 9 },
];

/** True when the pixel (x, y) inside a fw × fh frame is physically hidden by the display. */
const saMasked = (profile: SaProfileId, x: number, y: number, fw: number, fh: number): boolean => {
  if (profile === 'desktop') return false;
  if (profile === 'tv') return x < 0.05 * fw || x > 0.95 * fw || y < 0.05 * fh || y > 0.95 * fh;
  const r = 0.13 * fw;
  if (x < r && y < r) {
    if (Math.hypot(x - r, y - r) > r) return true;
  } else if (x > fw - r && y < r) {
    if (Math.hypot(x - (fw - r), y - r) > r) return true;
  } else if (x < r && y > fh - r) {
    if (Math.hypot(x - r, y - (fh - r)) > r) return true;
  } else if (x > fw - r && y > fh - r) {
    if (Math.hypot(x - (fw - r), y - (fh - r)) > r) return true;
  }
  if (y < 0.042 * fh && Math.abs(x - fw / 2) < 0.19 * fw) return true; // notch
  if (y > 0.958 * fh) return true; // home-indicator bar
  return false;
};

interface SaWidget {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const saLayout = (fw: number, fh: number, insetPct: number): SaWidget[] => {
  const portrait = fh > fw;
  const u = portrait ? fw / 10 : fh / 10;
  const ix = (fw * insetPct) / 100;
  const iy = (fh * insetPct) / 100;
  const hp = portrait ? { w: 3.4 * u, h: 0.9 * u } : { w: 4.4 * u, h: 1.0 * u };
  const mm = portrait ? 2.4 * u : 2.6 * u;
  const ob = portrait ? { w: 3.0 * u, h: 0.95 * u } : { w: 5.2 * u, h: 0.95 * u };
  const hb = portrait ? { w: 4.02 * u, h: 0.74 * u } : { w: 5.6 * u, h: 1.0 * u };
  const am = portrait ? { w: 1.8 * u, h: 0.9 * u } : { w: 2.6 * u, h: 1.1 * u };
  return [
    { id: 'health', name: 'HEALTH BAR', x: ix, y: iy, w: hp.w, h: hp.h },
    { id: 'minimap', name: 'MINIMAP', x: fw - ix - mm, y: iy, w: mm, h: mm },
    { id: 'objective', name: 'OBJECTIVE', x: (fw - ob.w) / 2, y: iy, w: ob.w, h: ob.h },
    { id: 'hotbar', name: 'ABILITY HOTBAR', x: (fw - hb.w) / 2, y: fh - iy - hb.h, w: hb.w, h: hb.h },
    { id: 'ammo', name: 'AMMO', x: fw - ix - am.w, y: fh - iy - am.h, w: am.w, h: am.h },
  ];
};

const saRoundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
};

const SafeAreaLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const safeInset = params.safeInset ?? 6;
  const propsRef = useRef({ enabled, safeInset, xray, onReadout });
  propsRef.current = { enabled, safeInset, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'default';

    let profile: SaProfileId = 'tv';
    let btns: NetBtn[] = [];
    let cacheKey = '';
    let clipInfo: Record<string, { cells: number[]; pct: number; step: number }> = {};

    const onDown = (e: PointerEvent) => {
      const pt = netPointerLocal(canvas, e);
      const b = netBtnAt(btns, pt.x, pt.y);
      if (b && b.id.startsWith('prof-')) {
        profile = b.id.slice(5) as SaProfileId;
        soundEngine.playKnobTick(1);
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    const onKey = (e: KeyboardEvent) => {
      const tg = e.target as HTMLElement | null;
      if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA')) return;
      if (e.code === 'Digit1') profile = 'tv';
      else if (e.code === 'Digit2') profile = 'phone';
      else if (e.code === 'Digit3') profile = 'desktop';
    };
    window.addEventListener('keydown', onKey);

    let rafId = 0;
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: on, safeInset: si, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      const inset = on ? si : 0;
      const prof = SA_PROFILES.find((p) => p.id === profile) ?? SA_PROFILES[0];

      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · SAFE AREA / OVERSCAN',
        'DISPLAY LAB',
        'Pick a display — then watch the bezel, notch and rounded corners slice off HUD widgets pinned to the edge.'
      );

      // preset buttons
      btns = [];
      let bx = 14;
      SA_PROFILES.forEach((p) => {
        ctx.font = '700 10px "Silkscreen", monospace';
        const bw = Math.ceil(ctx.measureText(p.label).width) + 26;
        const b: NetBtn = { id: `prof-${p.id}`, x: bx, y: 82, w: bw, h: 26 };
        btns.push(b);
        netDrawBtn(ctx, b, p.label, p.id === profile, W7_TEAL);
        bx += bw + 8;
      });

      const panelW = w > 760 ? 236 : 0;
      const ax = 14;
      const ay = 120;
      const aw = w - 28 - (panelW ? panelW + 14 : 0);
      const ah = Math.max(120, h - ay - 36);
      let fw = Math.min(aw - 24, (ah - 24) * prof.aspect);
      fw = Math.max(80, fw);
      const fh = fw / prof.aspect;
      const fx = ax + (aw - fw) / 2;
      const fy = ay + (ah - fh) / 2;

      // cached clip analysis
      const key = `${profile}|${inset}|${Math.round(fw)}|${Math.round(fh)}`;
      const widgets = saLayout(fw, fh, inset);
      if (key !== cacheKey) {
        cacheKey = key;
        clipInfo = {};
        widgets.forEach((wd) => {
          const step = 3;
          const cells: number[] = [];
          let total = 0;
          for (let yy = wd.y + step / 2; yy < wd.y + wd.h; yy += step) {
            for (let xx = wd.x + step / 2; xx < wd.x + wd.w; xx += step) {
              total += 1;
              if (saMasked(profile, xx, yy, fw, fh)) cells.push(xx - step / 2, yy - step / 2);
            }
          }
          clipInfo[wd.id] = { cells, pct: total ? (cells.length / 2 / total) * 100 : 0, step };
        });
      }
      const clippedCount = widgets.filter((wd) => clipInfo[wd.id].cells.length > 0).length;

      // device chrome
      ctx.fillStyle = NET_PANEL_2;
      ctx.fillRect(fx - 8, fy - 8, fw + 16, fh + 16);
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(fx - 7.5, fy - 7.5, fw + 15, fh + 15);

      // ---- frame content
      ctx.save();
      ctx.translate(fx, fy);
      ctx.beginPath();
      ctx.rect(0, 0, fw, fh);
      ctx.clip();
      const grad = ctx.createLinearGradient(0, 0, 0, fh);
      grad.addColorStop(0, '#16202c');
      grad.addColorStop(0.62, '#1f3a46');
      grad.addColorStop(0.621, '#14181e');
      grad.addColorStop(1, '#0c0e12');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, fw, fh);
      ctx.fillStyle = 'rgba(8,12,16,0.85)';
      ctx.beginPath();
      ctx.moveTo(0, fh * 0.62);
      ctx.lineTo(fw * 0.18, fh * 0.46);
      ctx.lineTo(fw * 0.34, fh * 0.58);
      ctx.lineTo(fw * 0.55, fh * 0.4);
      ctx.lineTo(fw * 0.78, fh * 0.57);
      ctx.lineTo(fw, fh * 0.44);
      ctx.lineTo(fw, fh * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(fw / 2 - 8, fh / 2);
      ctx.lineTo(fw / 2 + 8, fh / 2);
      ctx.moveTo(fw / 2, fh / 2 - 8);
      ctx.lineTo(fw / 2, fh / 2 + 8);
      ctx.stroke();

      // HUD widgets
      const u = fh > fw ? fw / 10 : fh / 10;
      const fs = Math.max(7, u * 0.36);
      widgets.forEach((wd) => {
        ctx.fillStyle = 'rgba(9,9,12,0.82)';
        ctx.fillRect(wd.x, wd.y, wd.w, wd.h);
        ctx.strokeStyle = W7_TEAL;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(wd.x + 0.75, wd.y + 0.75, wd.w - 1.5, wd.h - 1.5);
        if (wd.id === 'health') {
          ctx.fillStyle = '#2a1018';
          ctx.fillRect(wd.x + 4, wd.y + wd.h * 0.52, wd.w - 8, wd.h * 0.3);
          ctx.fillStyle = W7_RED;
          ctx.fillRect(wd.x + 4, wd.y + wd.h * 0.52, (wd.w - 8) * 0.78, wd.h * 0.3);
          w7Text(ctx, 'HP 78 / 100', wd.x + 5, wd.y + wd.h * 0.4, `700 ${fs}px ${W7_MONO}`, '#ffffff');
        } else if (wd.id === 'minimap') {
          ctx.strokeStyle = 'rgba(20,184,166,0.5)';
          ctx.beginPath();
          ctx.arc(wd.x + wd.w / 2, wd.y + wd.h / 2, wd.w * 0.36, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(wd.x + wd.w / 2 - 2, wd.y + wd.h / 2 - 2, 4, 4);
          ctx.fillStyle = W7_AMBER;
          ctx.fillRect(wd.x + wd.w * 0.68, wd.y + wd.h * 0.3, 3, 3);
          ctx.fillStyle = W7_RED;
          ctx.fillRect(wd.x + wd.w * 0.3, wd.y + wd.h * 0.66, 3, 3);
        } else if (wd.id === 'objective') {
          w7Text(ctx, 'REACH EXTRACTION', wd.x + wd.w / 2, wd.y + wd.h * 0.62, `700 ${fs}px ${W7_MONO}`, W7_AMBER, 'center');
        } else if (wd.id === 'hotbar') {
          const gap = wd.w * 0.02;
          const sw = (wd.w - gap * 6) / 5;
          for (let i = 0; i < 5; i += 1) {
            const sx = wd.x + gap + i * (sw + gap);
            ctx.fillStyle = NET_PANEL_2;
            ctx.fillRect(sx, wd.y + wd.h * 0.12, sw, wd.h * 0.76);
            ctx.strokeStyle = i === 1 ? W7_AMBER : NET_LINE;
            ctx.strokeRect(sx + 0.5, wd.y + wd.h * 0.12 + 0.5, sw - 1, wd.h * 0.76 - 1);
            w7Text(ctx, String(i + 1), sx + sw / 2, wd.y + wd.h * 0.62, `700 ${fs}px ${W7_MONO}`, 'rgba(220,218,226,0.85)', 'center');
          }
        } else {
          w7Text(ctx, '24 / 90', wd.x + wd.w / 2, wd.y + wd.h * 0.66, `700 ${Math.max(8, fs * 1.25)}px ${W7_MONO}`, '#ffffff', 'center');
        }
      });

      // display masks (drawn on top of the HUD — what the bezel hides)
      ctx.fillStyle = '#000000';
      if (profile === 'tv') {
        ctx.fillRect(0, 0, fw, 0.05 * fh);
        ctx.fillRect(0, fh - 0.05 * fh, fw, 0.05 * fh);
        ctx.fillRect(0, 0, 0.05 * fw, fh);
        ctx.fillRect(fw - 0.05 * fw, 0, 0.05 * fw, fh);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        for (let k = -fh; k < fw; k += 10) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, fw, fh);
          ctx.rect(0.05 * fw, 0.05 * fh, 0.9 * fw, 0.9 * fh);
          ctx.clip('evenodd');
          ctx.beginPath();
          ctx.moveTo(k, fh);
          ctx.lineTo(k + fh, 0);
          ctx.stroke();
          ctx.restore();
        }
      } else if (profile === 'phone') {
        ctx.beginPath();
        ctx.rect(0, 0, fw, fh);
        saRoundRect(ctx, 0, 0, fw, fh, 0.13 * fw);
        ctx.fill('evenodd');
        ctx.fillRect(fw / 2 - 0.19 * fw, 0, 0.38 * fw, 0.042 * fh);
        ctx.fillRect(0, 0.958 * fh, fw, 0.042 * fh);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fillRect(fw / 2 - 0.17 * fw, 0.979 * fh - 1.5, 0.34 * fw, 3);
      }

      // X-Ray: safe-frame guides + red clipped pixels
      if (xOn) {
        widgets.forEach((wd) => {
          const ci = clipInfo[wd.id];
          if (ci.cells.length === 0) return;
          ctx.fillStyle = 'rgba(244,91,122,0.8)';
          for (let i = 0; i < ci.cells.length; i += 2) ctx.fillRect(ci.cells[i], ci.cells[i + 1], ci.step, ci.step);
          ctx.strokeStyle = W7_RED;
          ctx.lineWidth = 2;
          ctx.strokeRect(wd.x - 1, wd.y - 1, wd.w + 2, wd.h + 2);
          w7Text(ctx, `CLIPPED ${Math.round(ci.pct)}%`, w7Clamp(wd.x + wd.w / 2, 40, fw - 40), wd.y + wd.h + (wd.y > fh / 2 ? -wd.h - 6 : 14), `700 ${Math.max(8, fs)}px ${W7_MONO}`, W7_RED, 'center');
        });
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = W7_AMBER;
        ctx.strokeRect(0.025 * fw, 0.025 * fh, 0.95 * fw, 0.95 * fh);
        ctx.strokeStyle = NET_CYAN;
        ctx.strokeRect(0.05 * fw, 0.05 * fh, 0.9 * fw, 0.9 * fh);
        ctx.setLineDash([]);
        const gfs = Math.max(8, Math.min(10, fw * 0.03));
        w7Text(ctx, 'ACTION-SAFE 95%', 0.025 * fw + 6, 0.025 * fh + gfs + 8, `700 ${gfs}px ${W7_MONO}`, W7_AMBER);
        w7Text(ctx, 'TITLE-SAFE 90%', 0.05 * fw + 6, 0.05 * fh + gfs * 2 + 14, `700 ${gfs}px ${W7_MONO}`, NET_CYAN);
      }
      ctx.restore();
      ctx.strokeStyle = on ? W7_TEAL : NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(fx - 0.5, fy - 0.5, fw + 1, fh + 1);

      // right panel — HUD audit
      if (panelW) {
        const px = w - 14 - panelW;
        const py = ay;
        ctx.fillStyle = NET_PANEL;
        ctx.fillRect(px, py, panelW, 218);
        ctx.strokeStyle = NET_LINE;
        ctx.strokeRect(px + 0.5, py + 0.5, panelW - 1, 217);
        w7Text(ctx, 'HUD AUDIT', px + 12, py + 22, `700 10px ${W7_PIX}`, W7_TEAL);
        w7Text(ctx, `${on ? 'INSET ' + si + '% — SAFE' : 'PINNED AT 0% EDGE'}`, px + 12, py + 40, `600 11px ${W7_MONO}`, on ? W7_GREEN : W7_AMBER);
        widgets.forEach((wd, i) => {
          const ci = clipInfo[wd.id];
          const bad = ci.cells.length > 0;
          const yy = py + 66 + i * 28;
          ctx.fillStyle = bad ? W7_RED : W7_GREEN;
          ctx.fillRect(px + 12, yy - 9, 10, 10);
          w7Text(ctx, wd.name, px + 30, yy, `600 11px ${W7_MONO}`, 'rgba(220,218,226,0.9)');
          w7Text(ctx, bad ? `✗ ${Math.round(ci.pct)}%` : '✓ SAFE', px + panelW - 12, yy, `700 11px ${W7_MONO}`, bad ? W7_RED : W7_GREEN, 'right');
        });
        w7Text(ctx, 'Keys 1 / 2 / 3 switch display', px + 12, py + 206, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
      }

      ctx.font = `600 12px ${W7_MONO}`;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(`DISPLAY ${prof.short}   CLIPPED HUD ELEMENTS ${clippedCount} / ${widgets.length}   SAFE INSET ${inset}%`, 18, h - 14);
      frame += 1;
      if (frame % 6 === 0) report(`${prof.short} · CLIPPED ${clippedCount}/${widgets.length} · INSET ${inset}%`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 32: DEADLOCK FREEDOM (circular wait vs. canonical lock ordering)
   ---------------------------------------------------------------------------- */
const DL_NAMES = ['α', 'β'];
const DL_THREAD_COL = ['#06B6D4', '#F5B82E'];

type DlPhase = 'idle' | 'acq1' | 'hold' | 'acq2' | 'crit';
interface DlThread {
  phase: DlPhase;
  timer: number;
  order: [number, number];
  waitingFor: number;
  ops: number;
  forceNext: boolean;
}

const dlRectEdge = (r: { x: number; y: number; w: number; h: number }, tx: number, ty: number) => {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const s = Math.min(dx !== 0 ? r.w / 2 / Math.abs(dx) : Infinity, dy !== 0 ? r.h / 2 / Math.abs(dy) : Infinity);
  return { x: cx + dx * s, y: cy + dy * s };
};

const DeadlockLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const contention = params.contention ?? 70;
  const propsRef = useRef({ enabled, contention, xray, onReadout });
  propsRef.current = { enabled, contention, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'default';

    const mk = (): DlThread => ({ phase: 'idle', timer: 0.2, order: [0, 1], waitingFor: -1, ops: 0, forceNext: false });
    const threads: DlThread[] = [mk(), mk()];
    threads[1].timer = 0.35;
    const owner = [-1, -1];
    let deadlocked = false;
    let deadlocks = 0;
    let simT = 0;
    let lastPolicyOn = propsRef.current.enabled;
    const opTimes: number[] = [];
    const spark: number[] = [];
    let sparkAcc = 0;
    let parity = 0;
    let btns: NetBtn[] = [];
    let toast = { text: '', t: -9999, color: '#ffffff' };

    const gap = (c: number) => 0.04 + (1 - c / 100) * 1.1 * (0.3 + Math.random() * 0.7);

    const forceReset = (now: number, text: string) => {
      owner[0] = -1;
      owner[1] = -1;
      threads.forEach((th, i) => {
        th.phase = 'idle';
        th.waitingFor = -1;
        th.forceNext = false;
        th.timer = 0.15 + i * 0.12;
      });
      deadlocked = false;
      toast = { text, t: now, color: W7_GREEN };
    };

    const onDown = (e: PointerEvent) => {
      const pt = netPointerLocal(canvas, e);
      const b = netBtnAt(btns, pt.x, pt.y);
      if (!b) return;
      const now = performance.now();
      if (b.id === 'trigger') {
        threads.forEach((th) => {
          if (th.phase === 'idle') th.timer = 0;
          else th.forceNext = true;
        });
        toast = { text: 'CONTENTION BURST — both threads fire now', t: now, color: W7_AMBER };
        soundEngine.playKnobTick(1);
      } else if (b.id === 'reset' && deadlocked) {
        forceReset(now, 'FORCE RESET — locks released');
        soundEngine.playKnobTick(1);
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    const stepSim = (dt: number, ordered: boolean, c: number) => {
      simT += dt;
      parity ^= 1;
      for (let k = 0; k < 2; k += 1) {
        const i = k ^ parity;
        const th = threads[i];
        switch (th.phase) {
          case 'idle':
            th.timer -= dt;
            if (th.timer <= 0) {
              th.order = ordered || i === 0 ? [0, 1] : [1, 0];
              th.phase = 'acq1';
            }
            break;
          case 'acq1':
            if (owner[th.order[0]] === -1) {
              owner[th.order[0]] = i;
              th.waitingFor = -1;
              th.phase = 'hold';
              th.timer = 0.05 + Math.random() * 0.07;
            } else th.waitingFor = th.order[0];
            break;
          case 'hold':
            th.timer -= dt;
            if (th.timer <= 0) th.phase = 'acq2';
            break;
          case 'acq2':
            if (owner[th.order[1]] === -1) {
              owner[th.order[1]] = i;
              th.waitingFor = -1;
              th.phase = 'crit';
              th.timer = 0.05;
            } else th.waitingFor = th.order[1];
            break;
          case 'crit':
            th.timer -= dt;
            if (th.timer <= 0) {
              owner[0] = owner[0] === i ? -1 : owner[0];
              owner[1] = owner[1] === i ? -1 : owner[1];
              th.ops += 1;
              opTimes.push(simT);
              th.phase = 'idle';
              th.timer = th.forceNext ? 0 : gap(c);
              th.forceNext = false;
            }
            break;
        }
      }
      if (!deadlocked) {
        for (let i = 0; i < 2; i += 1) {
          const j = 1 - i;
          const wi = threads[i].waitingFor;
          const wj = threads[j].waitingFor;
          if (wi >= 0 && wj >= 0 && owner[wi] === j && owner[wj] === i) {
            deadlocked = true;
            deadlocks += 1;
            break;
          }
        }
      }
    };

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: ordered, contention: c, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (ordered && !lastPolicyOn && deadlocked) forceReset(now, 'RESTARTED WITH CANONICAL LOCK ORDER');
      lastPolicyOn = ordered;

      const n = Math.max(1, Math.ceil(dt * 120));
      for (let s = 0; s < n; s += 1) stepSim(dt / n, ordered, c);
      while (opTimes.length > 0 && opTimes[0] < simT - 1) opTimes.shift();
      const ops = opTimes.length;
      sparkAcc += dt;
      while (sparkAcc >= 0.2) {
        sparkAcc -= 0.2;
        spark.push(ops);
        if (spark.length > 60) spark.shift();
      }

      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · DEADLOCK FREEDOM',
        'GAME SERVER THREADS',
        'Two workers each need BOTH locks to commit. Hit TRIGGER CONTENTION and watch the lock order decide their fate.'
      );

      const vx = 14;
      const vw = w - 28;
      const btnY = h - 46;
      const sparkH = 46;
      const sparkY = btnY - sparkH - 10;
      const dTop = 92;
      const dH = Math.max(150, sparkY - dTop - 8);
      const cardW = Math.min(250, vw * 0.3);
      const cardH = Math.min(150, dH - 10);
      const cardY = dTop + (dH - cardH) / 2;
      const rA = { x: vx, y: cardY, w: cardW, h: cardH };
      const rB = { x: vx + vw - cardW, y: cardY, w: cardW, h: cardH };
      const lockW = 110;
      const lockH = Math.min(62, dH / 3);
      const lcx = vx + vw / 2;
      const rL = [
        { x: lcx - lockW / 2, y: dTop + 4, w: lockW, h: lockH },
        { x: lcx - lockW / 2, y: dTop + dH - lockH - 4, w: lockW, h: lockH },
      ];
      const tRects = [rA, rB];

      // graph edges
      const flash = 0.5 + 0.5 * Math.sin(now / 130);
      const cyc = new Set<string>();
      if (deadlocked) {
        threads.forEach((th, i) => {
          if (th.waitingFor >= 0) {
            cyc.add(`w${i}-${th.waitingFor}`);
            cyc.add(`h${th.waitingFor}-${owner[th.waitingFor]}`);
          }
        });
      }
      const drawArrow = (x1: number, y1: number, x2: number, y2: number, col: string, dashed: boolean, lw: number, glow: boolean) => {
        ctx.save();
        if (glow) {
          ctx.shadowColor = '#F45B7A';
          ctx.shadowBlur = 12 + flash * 10;
        }
        ctx.strokeStyle = col;
        ctx.fillStyle = col;
        ctx.lineWidth = lw;
        if (dashed) {
          ctx.setLineDash([7, 5]);
          ctx.lineDashOffset = -now / 40;
        }
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);
        const a = Math.atan2(y2 - y1, x2 - x1);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - Math.cos(a - 0.4) * 11, y2 - Math.sin(a - 0.4) * 11);
        ctx.lineTo(x2 - Math.cos(a + 0.4) * 11, y2 - Math.sin(a + 0.4) * 11);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      if (xOn) {
        for (let ti = 0; ti < 2; ti += 1) {
          for (let li = 0; li < 2; li += 1) {
            const tc = { x: tRects[ti].x + tRects[ti].w / 2, y: tRects[ti].y + tRects[ti].h / 2 };
            const lc = { x: rL[li].x + rL[li].w / 2, y: rL[li].y + rL[li].h / 2 };
            const p1 = dlRectEdge(tRects[ti], lc.x, lc.y);
            const p2 = dlRectEdge(rL[li], tc.x, tc.y);
            ctx.strokeStyle = 'rgba(255,255,255,0.07)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
            if (owner[li] === ti) {
              const red = cyc.has(`h${li}-${ti}`);
              drawArrow(p2.x, p2.y, p1.x, p1.y, red ? W7_RED : DL_THREAD_COL[ti], false, red ? 3 : 2, red);
              w7Text(ctx, 'HELD', (p1.x + p2.x) / 2, (p1.y + p2.y) / 2 - 6, `700 10px ${W7_MONO}`, red ? W7_RED : 'rgba(220,218,226,0.8)', 'center');
            } else if (threads[ti].waitingFor === li) {
              const red = cyc.has(`w${ti}-${li}`);
              drawArrow(p1.x, p1.y, p2.x, p2.y, red ? W7_RED : W7_AMBER, true, red ? 3 : 2, red);
              w7Text(ctx, 'WAIT', (p1.x + p2.x) / 2, (p1.y + p2.y) / 2 - 6, `700 10px ${W7_MONO}`, red ? W7_RED : W7_AMBER, 'center');
            }
          }
        }
        if (deadlocked) {
          w7Text(ctx, 'CYCLE:  A → β → B → α → A', lcx, dTop + dH / 2 + 4, `700 11px ${W7_MONO}`, W7_RED, 'center');
        }
      }

      // lock tiles
      rL.forEach((r, li) => {
        const o = owner[li];
        const inCyc = deadlocked && o >= 0;
        ctx.fillStyle = NET_PANEL;
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = inCyc ? W7_RED : o >= 0 ? DL_THREAD_COL[o] : NET_LINE;
        ctx.lineWidth = inCyc ? 2 + flash : 2;
        ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
        w7Text(ctx, `LOCK ${DL_NAMES[li]}`, r.x + r.w / 2, r.y + r.h * 0.42, `700 15px ${W7_HEAD}`, '#ffffff', 'center');
        w7Text(ctx, o >= 0 ? `HELD BY ${o === 0 ? 'A' : 'B'}` : 'FREE', r.x + r.w / 2, r.y + r.h * 0.78, `700 10px ${W7_MONO}`, o >= 0 ? (inCyc ? W7_RED : DL_THREAD_COL[o]) : W7_GREEN, 'center');
      });

      // thread cards
      const names = ['THREAD A · COMBAT', 'THREAD B · TRADE'];
      threads.forEach((th, i) => {
        const r = tRects[i];
        const col = DL_THREAD_COL[i];
        const blocked = deadlocked && th.waitingFor >= 0;
        ctx.fillStyle = NET_PANEL;
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = blocked ? W7_RED : col;
        ctx.lineWidth = blocked ? 2 + flash : 1.5;
        ctx.strokeRect(r.x + 0.75, r.y + 0.75, r.w - 1.5, r.h - 1.5);
        ctx.fillStyle = blocked ? 'rgba(244,91,122,0.25)' : 'rgba(255,255,255,0.05)';
        ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, 24);
        w7Text(ctx, names[i], r.x + 10, r.y + 17, `700 10px ${W7_PIX}`, blocked ? W7_RED : col);
        const ord: [number, number] = th.phase === 'idle' ? (ordered || i === 0 ? [0, 1] : [1, 0]) : th.order;
        w7Text(ctx, `ACQUIRE  ${DL_NAMES[ord[0]]} → ${DL_NAMES[ord[1]]}`, r.x + 10, r.y + 46, `700 13px ${W7_MONO}`, '#ffffff');
        const state =
          th.phase === 'idle'
            ? 'IDLE'
            : th.phase === 'hold'
              ? `HOLDING ${DL_NAMES[ord[0]]}`
              : th.phase === 'crit'
                ? 'COMMITTING'
                : th.waitingFor >= 0
                  ? deadlocked
                    ? `BLOCKED ON ${DL_NAMES[th.waitingFor]} ∞`
                    : `WAITING ${DL_NAMES[th.waitingFor]}`
                  : 'ACQUIRING';
        w7Text(ctx, state, r.x + 10, r.y + 68, `700 12px ${W7_MONO}`, blocked ? W7_RED : th.waitingFor >= 0 ? W7_AMBER : th.phase === 'idle' ? 'rgba(220,218,226,0.6)' : W7_GREEN);
        const stage = th.phase === 'idle' ? 0 : th.phase === 'acq1' ? 1 : th.phase === 'hold' ? 2 : th.phase === 'acq2' ? 3 : 4;
        for (let p = 0; p < 4; p += 1) {
          ctx.fillStyle = p < stage ? (blocked ? W7_RED : col) : NET_PANEL_2;
          ctx.fillRect(r.x + 10 + p * 28, r.y + 82, 24, 6);
        }
        w7Text(ctx, `OPS COMMITTED ${th.ops}`, r.x + 10, r.y + 112, `600 11px ${W7_MONO}`, 'rgba(220,218,226,0.85)');
        if (r.h > 130) w7Text(ctx, blocked ? 'frozen — cannot progress' : ordered ? 'canonical order' : 'unordered', r.x + 10, r.y + 132, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
      });

      // throughput panel / banner
      w7Text(ctx, `${ops}`, vx + vw / 2, dTop + dH / 2 - (xOn && deadlocked ? 14 : 2), `700 30px ${W7_HEAD}`, deadlocked ? W7_RED : ordered ? W7_GREEN : '#ffffff', 'center');
      w7Text(ctx, 'ops / sec', vx + vw / 2, dTop + dH / 2 + (xOn && deadlocked ? 2 : 14), `600 10px ${W7_MONO}`, 'rgba(220,218,226,0.6)', 'center');
      if (deadlocked) {
        const bw = Math.min(340, vw - 2 * cardW - 24);
        if (bw > 160) {
          ctx.fillStyle = `rgba(244,91,122,${0.15 + flash * 0.3})`;
          ctx.fillRect(vx + vw / 2 - bw / 2, dTop + dH / 2 + 24, bw, 28);
          ctx.strokeStyle = W7_RED;
          ctx.lineWidth = 2;
          ctx.strokeRect(vx + vw / 2 - bw / 2 + 1, dTop + dH / 2 + 25, bw - 2, 26);
          w7Text(ctx, 'DEADLOCKED — CIRCULAR WAIT', vx + vw / 2, dTop + dH / 2 + 43, `700 12px ${W7_PIX}`, W7_RED, 'center');
        }
      }

      // throughput sparkline
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(vx, sparkY, vw, sparkH);
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(vx + 0.5, sparkY + 0.5, vw - 1, sparkH - 1);
      w7Text(ctx, 'THROUGHPUT · LAST 12 s', vx + 8, sparkY + 13, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
      const smax = Math.max(12, ...spark);
      ctx.strokeStyle = deadlocked ? W7_RED : ordered ? W7_GREEN : NET_CYAN;
      ctx.lineWidth = 2;
      ctx.beginPath();
      spark.forEach((v, k) => {
        const px = vx + 6 + (k / 59) * (vw - 12);
        const py = sparkY + sparkH - 5 - (v / smax) * (sparkH - 22);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      // buttons
      btns = [];
      const trig: NetBtn = { id: 'trigger', x: vx, y: btnY, w: 200, h: 30 };
      btns.push(trig);
      netDrawBtn(ctx, trig, 'TRIGGER CONTENTION', false, W7_AMBER);
      if (deadlocked) {
        const rb: NetBtn = { id: 'reset', x: vx + 210, y: btnY, w: 150, h: 30 };
        btns.push(rb);
        ctx.fillStyle = `rgba(244,91,122,${0.25 + flash * 0.4})`;
        ctx.fillRect(rb.x, rb.y, rb.w, rb.h);
        netDrawBtn(ctx, rb, 'FORCE RESET', true, W7_RED);
      }

      if (now - toast.t < 1500) {
        const k = 1 - (now - toast.t) / 1500;
        ctx.globalAlpha = Math.min(1, k * 2);
        w7Text(ctx, toast.text, vx + vw / 2, dTop + dH + 2 - (1 - k) * 8, `700 13px ${W7_HEAD}`, toast.color, 'center');
        ctx.globalAlpha = 1;
      }

      const policy = ordered ? 'ORDERED' : 'UNORDERED';
      ctx.font = `600 12px ${W7_MONO}`;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(`THROUGHPUT ${ops} ops/s   DEADLOCKS HIT ${deadlocks}   LOCK POLICY ${policy}`, 18, h - 14);
      frame += 1;
      if (frame % 6 === 0) report(`${ops} ops/s · DEADLOCKS ${deadlocks} · ${policy}`);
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

/* ----------------------------------------------------------------------------
   LAB 33: RACE CONDITIONS (unsynchronized read-modify-write vs. atomic CAS)
   ---------------------------------------------------------------------------- */
type RcKind = 'read' | 'compute' | 'write';
const RC_COL: Record<RcKind, string> = { read: '#06B6D4', compute: '#F5B82E', write: '#A78BFA' };
const RC_P_COL = ['#06B6D4', '#F5B82E'];

interface RcOp {
  thread: number;
  relic: boolean;
  readyAt: number;
  phase: RcKind | 'wait';
  phaseEnd: number;
  readVal: number;
  newVal: number;
  attempt: number;
  secStart: number;
  secIdx: number;
}
interface RcSeg {
  thread: number;
  kind: RcKind;
  t0: number;
  t1: number | null;
  attempt: number;
  relic: boolean;
}
interface RcSec {
  thread: number;
  t0: number;
  t1: number | null;
  result: string;
}

const RaceLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const jitter = params.jitter ?? 75;
  const propsRef = useRef({ enabled, jitter, xray, onReadout });
  propsRef.current = { enabled, jitter, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'default';

    let bank = 1000;
    let expected = 1000;
    const wallets = [0, 0];
    let corruptions = 0;
    let dupedBanked = 0;
    let retries = 0;
    let relicOwner = -1; // -1 = in vault (actual shared variable)
    let relicClaims: number[] = [];
    let relicRestockAt = 0;
    let relicDuped = false;
    let stress = false;
    let stressTimer = 0.4;
    let btns: NetBtn[] = [];
    const queues: RcOp[][] = [[], []];
    const current: (RcOp | null)[] = [null, null];
    const segs: RcSeg[] = [];
    const secs: RcSec[] = [];
    const log: { text: string; color: string }[] = [];
    const pushLog = (text: string, color: string) => {
      log.unshift({ text, color });
      if (log.length > 7) log.pop();
    };

    const jv = (j: number) => 1 + (j / 100) * (Math.random() * 1.6 - 0.8);

    const burst = (now: number, relic: boolean) => {
      const { jitter: j } = propsRef.current;
      const skew = 0.02 + (j / 100) * Math.random() * 0.5;
      for (let t = 0; t < 2; t += 1) {
        queues[t].push({
          thread: t,
          relic,
          readyAt: now / 1000 + (t === 0 ? 0 : skew),
          phase: 'wait',
          phaseEnd: 0,
          readVal: 0,
          newVal: 0,
          attempt: 0,
          secStart: 0,
          secIdx: -1,
        });
      }
    };

    const onDown = (e: PointerEvent) => {
      const pt = netPointerLocal(canvas, e);
      const b = netBtnAt(btns, pt.x, pt.y);
      if (!b) return;
      const now = performance.now();
      if (b.id === 'withdraw') burst(now, false);
      else if (b.id === 'relic') {
        if (relicOwner === -1 && relicClaims.length === 0) burst(now, true);
      } else if (b.id === 'stress') stress = !stress;
      soundEngine.playKnobTick(1);
    };
    canvas.addEventListener('pointerdown', onDown);

    const beginAttempt = (op: RcOp, tNow: number, j: number) => {
      op.phase = 'read';
      op.phaseEnd = tNow + 0.22 * jv(j);
      segs.push({ thread: op.thread, kind: 'read', t0: tNow, t1: null, attempt: op.attempt, relic: op.relic });
      secs.push({ thread: op.thread, t0: tNow, t1: null, result: '' });
      op.secIdx = secs.length - 1;
    };

    const closeSeg = (op: RcOp, tNow: number) => {
      for (let i = segs.length - 1; i >= 0; i -= 1) {
        if (segs[i].thread === op.thread && segs[i].t1 === null) {
          segs[i].t1 = tNow;
          return;
        }
      }
    };

    const stepOp = (op: RcOp, tNow: number, atomic: boolean, j: number): boolean => {
      if (tNow < op.phaseEnd) return false;
      if (op.phase === 'read') {
        closeSeg(op, tNow);
        op.readVal = op.relic ? relicOwner : bank;
        if (!op.relic && op.readVal < 100) {
          secs[op.secIdx].t1 = tNow;
          secs[op.secIdx].result = 'denied';
          pushLog(`P${op.thread + 1}: DENIED — vault has only ${op.readVal}g`, W7_AMBER);
          return true;
        }
        if (op.relic && op.readVal !== -1) {
          secs[op.secIdx].t1 = tNow;
          secs[op.secIdx].result = 'denied';
          pushLog(`P${op.thread + 1}: relic already taken`, W7_AMBER);
          return true;
        }
        op.phase = 'compute';
        op.phaseEnd = tNow + 0.16 * jv(j);
        segs.push({ thread: op.thread, kind: 'compute', t0: tNow, t1: null, attempt: op.attempt, relic: op.relic });
      } else if (op.phase === 'compute') {
        closeSeg(op, tNow);
        op.newVal = op.relic ? op.thread : op.readVal - 100;
        op.phase = 'write';
        op.phaseEnd = tNow + 0.22 * jv(j);
        segs.push({ thread: op.thread, kind: 'write', t0: tNow, t1: null, attempt: op.attempt, relic: op.relic });
      } else if (op.phase === 'write') {
        closeSeg(op, tNow);
        const cur = op.relic ? relicOwner : bank;
        if (atomic && cur !== op.readVal) {
          // CAS failed — retry from a fresh read
          op.attempt += 1;
          retries += 1;
          secs[op.secIdx].t1 = tNow;
          secs[op.secIdx].result = 'retry';
          if (op.relic) {
            pushLog(`P${op.thread + 1}: CAS failed — relic ALREADY CLAIMED`, W7_AMBER);
            return true;
          }
          pushLog(`P${op.thread + 1}: CAS failed (saw ${op.readVal}, now ${cur}) → retry`, W7_AMBER);
          beginAttempt(op, tNow, j);
          return false;
        }
        const lost = cur !== op.readVal;
        if (op.relic) {
          relicOwner = op.thread;
          relicClaims.push(op.thread);
          pushLog(`P${op.thread + 1}: relic claim committed`, lost ? W7_RED : W7_GREEN);
        } else {
          bank = op.newVal;
          wallets[op.thread] += 100;
          expected -= 100;
          if (lost) {
            corruptions += 1;
            pushLog(`P${op.thread + 1}: wrote ${op.newVal} over ${cur} — LOST UPDATE`, W7_RED);
          } else pushLog(`P${op.thread + 1}: withdrew 100g → ${op.newVal}g`, W7_GREEN);
        }
        secs[op.secIdx].t1 = tNow;
        secs[op.secIdx].result = lost ? 'lost' : 'ok';
        return true;
      }
      return false;
    };

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: atomic, jitter: j, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const tNow = now / 1000;

      // schedule queued ops
      for (let t = 0; t < 2; t += 1) {
        if (!current[t] && queues[t].length > 0 && tNow >= queues[t][0].readyAt) {
          const op = queues[t].shift()!;
          current[t] = op;
          beginAttempt(op, tNow, j);
        }
        const op = current[t];
        if (op && stepOp(op, tNow, atomic, j)) current[t] = null;
      }
      const busy = current[0] || current[1] || queues[0].length > 0 || queues[1].length > 0;

      // relic resolution + restock
      if (relicClaims.length > 0 && !busy) {
        if (relicClaims.length > 1) {
          corruptions += 1;
          relicDuped = true;
          pushLog(`RELIC DUPED ×${relicClaims.length} — unique item cloned!`, W7_RED);
        }
        relicRestockAt = tNow + 2.4;
        relicClaims = [];
      }
      if (relicRestockAt > 0 && tNow >= relicRestockAt && !busy) {
        relicOwner = -1;
        relicRestockAt = 0;
        relicDuped = false;
      }

      // vault restock when drained (idle only)
      if (!busy && (expected < 100 || bank < 100)) {
        dupedBanked += Math.max(0, bank - expected);
        bank = 1000;
        expected = 1000;
        pushLog('VAULT RESTOCKED to 1000g (audit window reset)', 'rgba(220,218,226,0.7)');
      }

      // auto stress
      if (stress) {
        stressTimer -= dt;
        if (stressTimer <= 0 && !busy) {
          burst(now, false);
          stressTimer = 0.9;
        }
      }

      const dupedNow = Math.max(0, bank - expected);

      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · RACE CONDITIONS',
        'GUILD BANK',
        'Two players hit the shared vault at the same instant. Is every withdrawal accounted for?'
      );

      const vx = 14;
      const vw = w - 28;
      const cardY = 90;
      const cardH = 150;
      const sideW = Math.min(230, vw * 0.27);
      const midX = vx + sideW + 12;
      const midW = vw - 2 * sideW - 24;
      const stateTxt = (t: number) => {
        const op = current[t];
        if (!op) return queues[t].length > 0 ? 'QUEUED' : 'IDLE';
        if (op.phase === 'wait') return 'QUEUED';
        const base = op.phase === 'read' ? 'READING' : op.phase === 'compute' ? 'COMPUTING' : 'WRITING';
        return op.attempt > 0 ? `${base} ↻${op.attempt}` : base;
      };
      for (let t = 0; t < 2; t += 1) {
        const x = t === 0 ? vx : vx + vw - sideW;
        ctx.fillStyle = NET_PANEL;
        ctx.fillRect(x, cardY, sideW, cardH);
        ctx.strokeStyle = RC_P_COL[t];
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 0.75, cardY + 0.75, sideW - 1.5, cardH - 1.5);
        w7Text(ctx, `PLAYER ${t + 1}`, x + 12, cardY + 22, `700 11px ${W7_PIX}`, RC_P_COL[t]);
        w7Text(ctx, `${wallets[t]}g`, x + 12, cardY + 62, `700 28px ${W7_HEAD}`, '#ffffff');
        w7Text(ctx, 'WALLET PAYOUTS', x + 12, cardY + 80, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
        const st = stateTxt(t);
        w7Text(ctx, st, x + 12, cardY + 108, `700 13px ${W7_MONO}`, st === 'IDLE' ? 'rgba(220,218,226,0.55)' : st.includes('↻') ? W7_AMBER : W7_GREEN);
        const op = current[t];
        const ph = op ? (op.phase === 'read' ? 1 : op.phase === 'compute' ? 2 : op.phase === 'write' ? 3 : 0) : 0;
        ['R', 'C', 'W'].forEach((lbl, k) => {
          ctx.fillStyle = k < ph ? RC_COL[(['read', 'compute', 'write'] as RcKind[])[k]] : NET_PANEL_2;
          ctx.fillRect(x + 12 + k * 40, cardY + 120, 34, 18);
          w7Text(ctx, lbl, x + 29 + k * 40, cardY + 133, `700 10px ${W7_MONO}`, k < ph ? '#050507' : 'rgba(220,218,226,0.5)', 'center');
        });
      }

      // vault
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(midX, cardY, midW, cardH);
      const bad = dupedNow > 0;
      ctx.strokeStyle = bad ? W7_RED : atomic ? W7_GREEN : NET_LINE;
      ctx.lineWidth = 2;
      ctx.strokeRect(midX + 1, cardY + 1, midW - 2, cardH - 2);
      w7Text(ctx, 'SHARED GUILD BANK', midX + 12, cardY + 20, `700 10px ${W7_PIX}`, W7_AMBER);
      w7Text(ctx, `${bank}g`, midX + 12, cardY + 62, `700 36px ${W7_HEAD}`, '#ffffff');
      w7Text(ctx, `EXPECTED ${expected}g`, midX + 12, cardY + 86, `700 12px ${W7_MONO}`, W7_GREEN);
      w7Text(
        ctx,
        bad ? `ACTUAL ${bank}g — +${dupedNow}g DUPED!` : `ACTUAL ${bank}g — OK`,
        midX + 12,
        cardY + 106,
        `700 12px ${W7_MONO}`,
        bad ? W7_RED : W7_GREEN
      );
      // relic slot
      const rx = midX + midW - 128;
      const ry = cardY + 34;
      ctx.fillStyle = NET_PANEL_2;
      ctx.fillRect(rx, ry, 112, 84);
      ctx.strokeStyle = relicDuped ? W7_RED : relicOwner >= 0 ? RC_P_COL[relicOwner] : W7_AMBER;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rx + 0.75, ry + 0.75, 110.5, 82.5);
      w7Text(ctx, 'UNIQUE RELIC', rx + 56, ry + 14, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.7)', 'center');
      if (relicOwner === -1) {
        ctx.fillStyle = W7_AMBER;
        ctx.beginPath();
        ctx.moveTo(rx + 56, ry + 24);
        ctx.lineTo(rx + 70, ry + 42);
        ctx.lineTo(rx + 56, ry + 60);
        ctx.lineTo(rx + 42, ry + 42);
        ctx.closePath();
        ctx.fill();
        w7Text(ctx, 'IN VAULT', rx + 56, ry + 76, `700 10px ${W7_MONO}`, W7_AMBER, 'center');
      } else {
        const holders = relicClaims.length > 0 ? relicClaims : [relicOwner];
        const dup = relicDuped || holders.length > 1;
        w7Text(ctx, dup ? `OWNED ×${holders.length}` : `P${relicOwner + 1} OWNS`, rx + 56, ry + 48, `700 12px ${W7_MONO}`, dup ? W7_RED : RC_P_COL[relicOwner], 'center');
        w7Text(ctx, dup ? 'DUPED!' : 'UNIQUE ✓', rx + 56, ry + 70, `700 11px ${W7_MONO}`, dup ? W7_RED : W7_GREEN, 'center');
      }

      // buttons
      btns = [];
      const by = cardY + cardH + 10;
      const bw1 = Math.min(250, vw * 0.4);
      const b1: NetBtn = { id: 'withdraw', x: vx, y: by, w: bw1, h: 30 };
      const b2: NetBtn = { id: 'relic', x: vx + bw1 + 8, y: by, w: 190, h: 30 };
      const b3: NetBtn = { id: 'stress', x: vx + bw1 + 206, y: by, w: 170, h: 30 };
      btns.push(b1, b2, b3);
      netDrawBtn(ctx, b1, 'CONCURRENT WITHDRAW (−100g)', false, W7_AMBER);
      netDrawBtn(ctx, b2, 'CLAIM RELIC (×2)', false, W7_AMBER);
      netDrawBtn(ctx, b3, stress ? 'AUTO-STRESS: ON' : 'AUTO-STRESS: OFF', stress, W7_RED);

      // lower panel: X-Ray timeline or event log
      const py = by + 40;
      const ph2 = Math.max(80, h - py - 34);
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(vx, py, vw, ph2);
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(vx + 0.5, py + 0.5, vw - 1, ph2 - 1);
      if (xOn) {
        const tlX = vx + 92;
        const tlW = vw - 92 - 14;
        const span = 4;
        const tx = (t: number) => tlX + ((t - (tNow - span)) / span) * tlW;
        w7Text(ctx, 'READ → COMPUTE → WRITE TIMELINE', vx + 10, py + 16, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.75)');
        const laneH = Math.min(30, (ph2 - 52) / 2);
        const laneY = [py + 28, py + 28 + laneH + 10];
        // legend
        (['read', 'compute', 'write'] as RcKind[]).forEach((k, i) => {
          ctx.fillStyle = RC_COL[k];
          ctx.fillRect(vx + vw - 250 + i * 82, py + 8, 10, 10);
          w7Text(ctx, k.toUpperCase(), vx + vw - 236 + i * 82, py + 17, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.8)');
        });
        for (let t = 0; t < 2; t += 1) {
          ctx.fillStyle = NET_PANEL_2;
          ctx.fillRect(tlX, laneY[t], tlW, laneH);
          w7Text(ctx, `THREAD ${t + 1}`, vx + 10, laneY[t] + laneH / 2 + 4, `700 10px ${W7_MONO}`, RC_P_COL[t]);
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(tlX, py + 22, tlW, ph2 - 26);
        ctx.clip();
        // collisions
        secs.forEach((a, ia) => {
          for (let ib = ia + 1; ib < secs.length; ib += 1) {
            const b = secs[ib];
            if (a.thread === b.thread) continue;
            const s0 = Math.max(a.t0, b.t0);
            const s1 = Math.min(a.t1 ?? tNow, b.t1 ?? tNow);
            if (s1 > s0) {
              const x0 = tx(s0);
              const x1 = tx(s1);
              ctx.fillStyle = 'rgba(244,91,122,0.28)';
              ctx.fillRect(x0, laneY[0] - 4, x1 - x0, laneY[1] + laneH - laneY[0] + 8);
              ctx.strokeStyle = W7_RED;
              ctx.lineWidth = 1;
              ctx.setLineDash([4, 3]);
              ctx.strokeRect(x0 + 0.5, laneY[0] - 3.5, x1 - x0, laneY[1] + laneH - laneY[0] + 7);
              ctx.setLineDash([]);
            }
          }
        });
        segs.forEach((s) => {
          const x0 = tx(s.t0);
          const x1 = tx(s.t1 ?? tNow);
          if (x1 < tlX - 4) return;
          const yy = laneY[s.thread];
          ctx.fillStyle = RC_COL[s.kind];
          ctx.fillRect(x0, yy + 2, Math.max(1, x1 - x0 - 1), laneH - 4);
          if (x1 - x0 > 34) w7Text(ctx, `${s.relic ? 'R·' : ''}${s.kind.toUpperCase().slice(0, 1)}${s.attempt > 0 ? '↻' + s.attempt : ''}`, x0 + 4, yy + laneH / 2 + 4, `700 10px ${W7_MONO}`, '#050507');
        });
        secs.forEach((s) => {
          if (s.t1 === null || !s.result || s.result === 'ok') return;
          const col = s.result === 'lost' ? W7_RED : W7_AMBER;
          w7Text(ctx, s.result === 'lost' ? 'LOST UPDATE' : s.result === 'retry' ? 'CAS RETRY ↻' : 'DENIED', tx(s.t1) - 4, laneY[s.thread] - 5, `700 9px ${W7_MONO}`, col, 'right');
        });
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tx(tNow) - 0.5, py + 22);
        ctx.lineTo(tx(tNow) - 0.5, py + ph2 - 4);
        ctx.stroke();
        ctx.restore();
        w7Text(ctx, 'red band = overlapping critical sections', vx + 10, py + ph2 - 8, `500 9px ${W7_MONO}`, W7_RED);
        while (segs.length > 0 && (segs[0].t1 ?? tNow) < tNow - span - 1) segs.shift();
        while (secs.length > 0 && (secs[0].t1 ?? tNow) < tNow - span - 1) secs.shift();
      } else {
        w7Text(ctx, 'EVENT LOG', vx + 10, py + 16, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.75)');
        log.slice(0, Math.max(1, Math.floor((ph2 - 30) / 18))).forEach((l, i) => {
          w7Text(ctx, l.text, vx + 10, py + 38 + i * 18, `600 11px ${W7_MONO}`, l.color);
        });
        // keep timeline buffers bounded when X-Ray is off
        while (segs.length > 0 && (segs[0].t1 ?? tNow) < tNow - 5) segs.shift();
        while (secs.length > 0 && (secs[0].t1 ?? tNow) < tNow - 5) secs.shift();
      }

      const mode = atomic ? 'ATOMIC' : 'UNSAFE';
      const dupTotal = dupedBanked + dupedNow;
      ctx.font = `600 12px ${W7_MONO}`;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(`EXPECTED ${expected}g   ACTUAL ${bank}g   CORRUPTIONS ${corruptions} / DUPED ${dupTotal}g   SYNC ${mode}${atomic ? `   CAS RETRIES ${retries}` : ''}`, 18, h - 14);
      frame += 1;
      if (frame % 6 === 0) report(`${expected}g vs ${bank}g · ERRORS ${corruptions} · ${mode}`);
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
   WAVE 9 LABS: Accessibility, 10-Foot UI Text, Bandwidth Budget, Starvation
   ============================================================================ */

/** WCAG relative luminance helpers (sRGB channel 0–255). */
const wcagLin = (v: number): number => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const wcagFromLin = (c: number): number => {
  const x = Math.max(0, Math.min(1, c));
  return Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055));
};
const wcagLum = (rgb: number[]): number => 0.2126 * wcagLin(rgb[0]) + 0.7152 * wcagLin(rgb[1]) + 0.0722 * wcagLin(rgb[2]);
const wcagContrast = (a: number[], b: number[]): number => {
  const la = wcagLum(a);
  const lb = wcagLum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
const hexRgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/* ----------------------------------------------------------------------------
   LAB 34: ACCESSIBILITY (colour-blind simulation, captions, motion comfort, remapping)
   ---------------------------------------------------------------------------- */
type AcVision = 'normal' | 'deut' | 'prot';
const AC_VISION: { id: AcVision; label: string }[] = [
  { id: 'normal', label: 'NORMAL' },
  { id: 'deut', label: 'DEUTERANOPIA' },
  { id: 'prot', label: 'PROTANOPIA' },
];
// Machado et al. (2009) severity-1.0 colour-vision-deficiency matrices, applied in linear RGB.
const AC_MAT: Record<'deut' | 'prot', number[][]> = {
  deut: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  prot: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
};
const acSimRgb = (rgb: number[], mode: AcVision): number[] => {
  if (mode === 'normal') return rgb;
  const l = rgb.map(wcagLin);
  return AC_MAT[mode].map((r) => wcagFromLin(r[0] * l[0] + r[1] * l[1] + r[2] * l[2]));
};
const acSim = (hex: string, mode: AcVision): string => {
  if (mode === 'normal') return hex;
  const [r, g, b] = acSimRgb(hexRgb(hex), mode);
  return `rgb(${r},${g},${b})`;
};

// OFF palette: red vs green only. These two collapse to the same muddy yellow under deuteranopia.
const AC_BAD_ENEMY = '#D8502A';
const AC_BAD_ALLY = '#7FA52C';
// ON palette: blue circle vs orange triangle, strong outline.
const AC_GOOD_ALLY = '#56B4E9';
const AC_GOOD_ENEMY = '#FF9F1C';

const AC_EVENTS = [
  { text: '◄ EXPLOSION LEFT', side: -1 },
  { text: 'ENEMY RELOADING', side: 0 },
  { text: 'FOOTSTEPS RIGHT ►', side: 1 },
  { text: 'ALLY: "COVER ME!"', side: 0 },
  { text: 'GRENADE BEHIND YOU', side: 0 },
];

const acKeyLabel = (code: string): string => {
  if (code === 'Space') return 'SPACE';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  return code.replace('Left', ' L').replace('Right', ' R').toUpperCase();
};

const AccessibilityLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const subScale = params.subScale ?? 125;
  const propsRef = useRef({ enabled, subScale, xray, onReadout });
  propsRef.current = { enabled, subScale, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'default';

    let vision: AcVision = 'normal';
    let boundCode = 'Space';
    let listening = false;
    let btns: NetBtn[] = [];
    let toast = { text: '', t: -9999, color: '#ffffff' };
    let simT = 0;
    let fireT = -9999;
    let shots = 0;
    let hitT = -9999;
    let nextHit = 2.2;
    let nextEv = 0.8;
    let evIdx = 0;
    let ev = { text: '', t: -9999, side: 0 };
    let shake = { x: 0, y: 0 };

    const markers = [
      { kind: 'ally', rx: 0.58, ry: 0.55, ang: 0.4, w: 0.45 },
      { kind: 'enemy', rx: 0.7, ry: 0.42, ang: 2.1, w: -0.38 },
      { kind: 'ally', rx: 0.32, ry: 0.36, ang: 4.0, w: -0.62 },
      { kind: 'enemy', rx: 0.44, ry: 0.68, ang: 5.3, w: 0.5 },
    ];

    const doFire = () => {
      shots += 1;
      fireT = simT;
      soundEngine.playKnobTick(1);
    };

    const onKey = (e: KeyboardEvent) => {
      const tgt = e.target as HTMLElement | null;
      if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA')) return;
      const on = propsRef.current.enabled;
      if (listening && on) {
        e.preventDefault();
        if (e.code === 'Escape') {
          listening = false;
          toast = { text: 'REMAP CANCELLED', t: performance.now(), color: W7_AMBER };
        } else {
          boundCode = e.code;
          listening = false;
          toast = { text: `FIRE REBOUND → [${acKeyLabel(e.code)}]`, t: performance.now(), color: W7_GREEN };
          soundEngine.playKnobTick(1);
        }
        return;
      }
      const active = on ? boundCode : 'Space';
      if (e.code === active && !e.repeat) {
        e.preventDefault();
        doFire();
      }
    };

    const onDown = (e: PointerEvent) => {
      const pt = netPointerLocal(canvas, e);
      const b = netBtnAt(btns, pt.x, pt.y);
      if (!b) return;
      const now = performance.now();
      if (b.id.startsWith('cvd-')) {
        vision = b.id.slice(4) as AcVision;
        soundEngine.playKnobTick(1);
      } else if (b.id === 'fire') {
        doFire();
      } else if (b.id === 'key') {
        if (propsRef.current.enabled) {
          listening = !listening;
          soundEngine.playKnobTick(1);
        } else {
          toast = { text: 'HARDCODED — THIS KEY CANNOT BE REMAPPED', t: now, color: W7_RED };
        }
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const drawMarker = (kind: string, x: number, y: number, good: boolean, sim: AcVision) => {
      const C = (hex: string) => acSim(hex, sim);
      if (kind === 'ally') {
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fillStyle = C(good ? AC_GOOD_ALLY : AC_BAD_ALLY);
        ctx.fill();
        if (good) {
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
          ctx.lineWidth = 1;
          ctx.strokeStyle = '#000000';
          ctx.beginPath();
          ctx.arc(x, y, 12.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (good) {
        ctx.beginPath();
        ctx.moveTo(x, y - 13);
        ctx.lineTo(x + 12, y + 9);
        ctx.lineTo(x - 12, y + 9);
        ctx.closePath();
        ctx.fillStyle = C(AC_GOOD_ENEMY);
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#000000';
        ctx.stroke();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fillStyle = C(AC_BAD_ENEMY);
        ctx.fill();
      }
    };

    const loop = (now: number) => {
      const { enabled: on, subScale: sub, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      simT += dt;
      if (!on && listening) listening = false;

      // scripted audio events + damage hits
      if (simT >= nextEv) {
        const e = AC_EVENTS[evIdx % AC_EVENTS.length];
        evIdx += 1;
        ev = { text: e.text, t: simT, side: e.side };
        nextEv = simT + 3.2;
      }
      if (simT >= nextHit) {
        hitT = simT;
        nextHit = simT + 5.5;
      }
      const hitAge = simT - hitT;
      shake = { x: 0, y: 0 };
      if (!on && hitAge < 0.45) shake = { x: (Math.random() - 0.5) * 14, y: (Math.random() - 0.5) * 14 };

      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · ACCESSIBILITY',
        'LIVE ACTION HUD',
        'Switch Simulate Color Vision, wait for an audio cue and a hit, then press FIRE or your bound key.'
      );

      const vx = 14;
      const vw = w - 28;
      btns = [];

      // ---- simulate colour vision toggle row
      const rowY = 88;
      w7Text(ctx, 'SIMULATE COLOR VISION', vx, rowY + 18, `700 10px ${W7_PIX}`, 'rgba(220,218,226,0.7)');
      const cbw = Math.max(96, Math.min(128, (vw - 196) / 3 - 6));
      AC_VISION.forEach((v, i) => {
        const b: NetBtn = { id: `cvd-${v.id}`, x: vx + 196 + i * (cbw + 6), y: rowY, w: cbw, h: 26 };
        btns.push(b);
        netDrawBtn(ctx, b, v.label, vision === v.id, W7_TEAL);
      });

      // ---- layout
      const arenaTop = 124;
      const bottomRowY = h - 58;
      const arenaH = Math.max(150, bottomRowY - arenaTop - 10);
      const showPanel = xOn && vw > 560;
      const arenaW = showPanel ? Math.floor(vw * 0.6) : vw;
      const ax = vx;
      const ay = arenaTop;
      const acx = ax + arenaW / 2;
      const acy = ay + arenaH / 2;
      const C = (hex: string) => acSim(hex, vision);

      // ---- arena (everything inside is passed through the colour-vision simulation)
      ctx.save();
      ctx.beginPath();
      ctx.rect(ax, ay, arenaW, arenaH);
      ctx.clip();
      ctx.translate(shake.x, shake.y);
      ctx.fillStyle = '#10131a';
      ctx.fillRect(ax - 20, ay - 20, arenaW + 40, arenaH + 40);
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 1;
      for (let k = 1; k <= 3; k += 1) {
        ctx.beginPath();
        ctx.ellipse(acx, acy, (arenaW / 2) * 0.28 * k, (arenaH / 2) * 0.28 * k, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(ax, acy);
      ctx.lineTo(ax + arenaW, acy);
      ctx.moveTo(acx, ay);
      ctx.lineTo(acx, ay + arenaH);
      ctx.stroke();

      // markers
      const mpos: { kind: string; x: number; y: number }[] = [];
      markers.forEach((m) => {
        m.ang += m.w * dt;
        mpos.push({ kind: m.kind, x: acx + Math.cos(m.ang) * m.rx * (arenaW / 2) * 0.92, y: acy + Math.sin(m.ang) * m.ry * (arenaH / 2) * 0.92 });
      });
      // fire pulse + beam to nearest enemy
      const fireAge = simT - fireT;
      if (fireAge < 0.25) {
        let best: { x: number; y: number } | null = null;
        let bd = Infinity;
        mpos.forEach((m) => {
          if (m.kind !== 'enemy') return;
          const d = Math.hypot(m.x - acx, m.y - acy);
          if (d < bd) {
            bd = d;
            best = m;
          }
        });
        ctx.globalAlpha = 1 - fireAge / 0.25;
        ctx.strokeStyle = C('#FFFFFF');
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(acx, acy, 14 + fireAge * 120, 0, Math.PI * 2);
        ctx.stroke();
        if (best) {
          const bp = best as { x: number; y: number };
          ctx.beginPath();
          ctx.moveTo(acx, acy);
          ctx.lineTo(bp.x, bp.y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      mpos.forEach((m) => drawMarker(m.kind, m.x, m.y, on, vision));
      // player
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(acx, acy - 9);
      ctx.lineTo(acx + 8, acy);
      ctx.lineTo(acx, acy + 9);
      ctx.lineTo(acx - 8, acy);
      ctx.closePath();
      ctx.fill();
      w7Text(ctx, 'YOU', acx, acy + 24, `700 9px ${W7_MONO}`, 'rgba(255,255,255,0.7)', 'center');

      // HUD: health + legend
      w7Text(ctx, 'HP', ax + 12, ay + 20, `700 10px ${W7_PIX}`, '#ffffff');
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(ax + 34, ay + 11, 110, 10);
      ctx.fillStyle = C(on ? AC_GOOD_ENEMY : AC_BAD_ENEMY);
      ctx.fillRect(ax + 34, ay + 11, 110 * (0.55 + 0.1 * Math.sin(simT)), 10);
      const lgx = ax + arenaW - 12;
      if (on) {
        w7Text(ctx, '● ALLY   ▲ HOSTILE', lgx, ay + 20, `700 10px ${W7_MONO}`, '#ffffff', 'right');
      } else {
        const t1 = 'GREEN = ALLY   RED = HOSTILE';
        w7Text(ctx, t1, lgx, ay + 20, `700 10px ${W7_MONO}`, '#ffffff', 'right');
      }

      // speaker / audio indicator
      const spx = acx;
      const spy = ay + 22;
      const amp = Math.max(0, 1 - (simT - ev.t) / 0.9);
      ctx.fillStyle = amp > 0 ? '#ffffff' : 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.moveTo(spx - 9, spy - 3);
      ctx.lineTo(spx - 4, spy - 3);
      ctx.lineTo(spx + 1, spy - 8);
      ctx.lineTo(spx + 1, spy + 8);
      ctx.lineTo(spx - 4, spy + 3);
      ctx.lineTo(spx - 9, spy + 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.25 + amp * 0.75})`;
      ctx.lineWidth = 1.5;
      for (let k = 1; k <= 2; k += 1) {
        ctx.beginPath();
        ctx.arc(spx + 2, spy, 5 + k * 4 * (0.6 + amp * 0.4), -0.8, 0.8);
        ctx.stroke();
      }

      // damage feedback
      const diag = Math.hypot(arenaW, arenaH);
      if (on) {
        if (hitAge < 1.4) {
          const a = 0.55 * Math.sin((Math.PI * hitAge) / 1.4);
          const vg = ctx.createRadialGradient(acx, acy, diag * 0.2, acx, acy, diag * 0.55);
          const [vr, vgc, vb] = acSimRgb(hexRgb('#FF4D4D'), vision);
          vg.addColorStop(0, `rgba(${vr},${vgc},${vb},0)`);
          vg.addColorStop(1, `rgba(${vr},${vgc},${vb},${a.toFixed(3)})`);
          ctx.fillStyle = vg;
          ctx.fillRect(ax - 20, ay - 20, arenaW + 40, arenaH + 40);
          w7Text(ctx, '▲ HIT  (soft fade)', acx, ay + arenaH * 0.3, `700 11px ${W7_MONO}`, `rgba(255,255,255,${(a * 1.6).toFixed(3)})`, 'center');
        }
      } else if (hitAge < 0.45 && Math.floor(hitAge * 16) % 2 === 0) {
        const [vr, vgc, vb] = acSimRgb(hexRgb(AC_BAD_ENEMY), vision);
        ctx.fillStyle = `rgba(${vr},${vgc},${vb},0.5)`;
        ctx.fillRect(ax - 20, ay - 20, arenaW + 40, arenaH + 40);
      }

      // closed captions (ON only)
      const evAge = simT - ev.t;
      if (on && evAge < 2.6) {
        const fs = Math.round((14 * sub) / 100);
        const text = `[${ev.text}]`;
        ctx.font = `700 ${fs}px "Space Grotesk", sans-serif`;
        const tw = Math.min(arenaW - 24, ctx.measureText(text).width + 24);
        const fade = Math.min(1, (2.6 - evAge) / 0.4);
        ctx.globalAlpha = fade;
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillRect(acx - tw / 2, ay + arenaH - fs - 26, tw, fs + 16);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1;
        ctx.strokeRect(acx - tw / 2 + 0.5, ay + arenaH - fs - 25.5, tw - 1, fs + 15);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, acx, ay + arenaH - fs / 2 - 18, tw - 16);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        if (ev.side !== 0) {
          const ex = ev.side < 0 ? ax + 6 : ax + arenaW - 6;
          ctx.fillStyle = C('#FF9F1C');
          ctx.fillRect(ev.side < 0 ? ax : ax + arenaW - 5, ay + arenaH * 0.25, 5, arenaH * 0.5);
          w7Text(ctx, ev.side < 0 ? '◄' : '►', ex + (ev.side < 0 ? 6 : -6), acy + 5, `700 16px ${W7_MONO}`, C('#FF9F1C'), ev.side < 0 ? 'left' : 'right');
        }
        ctx.globalAlpha = 1;
      } else if (!on && evAge < 1.6) {
        w7Text(ctx, '♪ sound… ?', acx, ay + arenaH - 18, `600 11px ${W7_MONO}`, 'rgba(255,255,255,0.35)', 'center');
      }
      ctx.restore();
      ctx.strokeStyle = vision === 'normal' ? NET_LINE : W7_TEAL;
      ctx.lineWidth = 1;
      ctx.strokeRect(ax + 0.5, ay + 0.5, arenaW - 1, arenaH - 1);
      if (vision !== 'normal') {
        w7Text(ctx, `SIMULATING ${vision === 'deut' ? 'DEUTERANOPIA' : 'PROTANOPIA'}`, ax + 8, ay + arenaH - 8, `700 9px ${W7_PIX}`, W7_TEAL);
      }

      // ---- WCAG checklist (X-Ray)
      const allyRgb = acSimRgb(hexRgb(on ? AC_GOOD_ALLY : AC_BAD_ALLY), vision);
      const enemyRgb = acSimRgb(hexRgb(on ? AC_GOOD_ENEMY : AC_BAD_ENEMY), vision);
      const cr = wcagContrast(allyRgb, enemyRgb);
      const score = on ? 4 : 0;
      if (showPanel) {
        const px = ax + arenaW + 10;
        const pw = vw - arenaW - 10;
        ctx.fillStyle = NET_PANEL;
        ctx.fillRect(px, ay, pw, arenaH);
        ctx.strokeStyle = NET_LINE;
        ctx.strokeRect(px + 0.5, ay + 0.5, pw - 1, arenaH - 1);
        w7Text(ctx, 'WCAG ACCESSIBILITY CHECKLIST', px + 10, ay + 18, `700 10px ${W7_PIX}`, W7_TEAL);
        const rows = [
          { k: 'COLOR+SHAPE', s: 'WCAG 1.4.1 · not color alone' },
          { k: 'CAPTIONS', s: 'WCAG 1.2.2 · audio as text' },
          { k: 'MOTION SAFE', s: 'WCAG 2.3.1 · ≤3 flashes/s' },
          { k: 'REMAPPABLE', s: 'WCAG 2.1.4 · rebindable keys' },
        ];
        const rh = Math.min(48, (arenaH - 96) / 4);
        rows.forEach((r, i) => {
          const ry = ay + 30 + i * rh;
          ctx.fillStyle = NET_PANEL_2;
          ctx.fillRect(px + 8, ry, pw - 16, rh - 6);
          w7Text(ctx, r.k, px + 16, ry + rh * 0.42, `700 12px ${W7_MONO}`, '#ffffff');
          w7Text(ctx, r.s, px + 16, ry + rh * 0.42 + 13, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
          const bw = 46;
          ctx.fillStyle = on ? 'rgba(52,211,153,0.22)' : 'rgba(244,91,122,0.22)';
          ctx.fillRect(px + pw - 16 - bw, ry + 6, bw, 20);
          ctx.strokeStyle = on ? W7_GREEN : W7_RED;
          ctx.strokeRect(px + pw - 16 - bw + 0.5, ry + 6.5, bw - 1, 19);
          w7Text(ctx, on ? 'PASS' : 'FAIL', px + pw - 16 - bw / 2, ry + 20, `700 10px ${W7_MONO}`, on ? W7_GREEN : W7_RED, 'center');
        });
        const sy = ay + 30 + 4 * rh + 6;
        w7Text(ctx, `SCORE ${score}/4`, px + 10, sy + 14, `700 16px ${W7_HEAD}`, on ? W7_GREEN : W7_RED);
        w7Text(ctx, `ALLY vs HOSTILE (${vision === 'normal' ? 'normal' : vision === 'deut' ? 'deut.' : 'prot.'}): ${cr.toFixed(1)}:1`, px + 10, sy + 32, `600 10px ${W7_MONO}`, cr < 3 ? W7_RED : W7_GREEN);
        if (arenaH > 250) w7Text(ctx, cr < 3 ? 'colors alone are indistinguishable' : 'distinct + shape-coded', px + 10, sy + 46, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
      }

      // ---- bottom control row
      const keyLabel = on ? acKeyLabel(boundCode) : 'SPACE';
      const fireBtn: NetBtn = { id: 'fire', x: vx, y: bottomRowY, w: 150, h: 30 };
      btns.push(fireBtn);
      netDrawBtn(ctx, fireBtn, `FIRE  [${keyLabel}]`, simT - fireT < 0.15, W7_AMBER);
      const keyBtn: NetBtn = { id: 'key', x: vx + 160, y: bottomRowY, w: 250, h: 30 };
      btns.push(keyBtn);
      const keyText = !on ? `KEY [SPACE]  LOCKED` : listening ? 'PRESS ANY KEY…  (ESC CANCELS)' : `CLICK TO REMAP  [${keyLabel}]`;
      netDrawBtn(ctx, keyBtn, keyText, listening, W7_TEAL);

      if (now - toast.t < 1800) {
        const k = 1 - (now - toast.t) / 1800;
        ctx.globalAlpha = Math.min(1, k * 2);
        w7Text(ctx, toast.text, vx + 424, bottomRowY + 20, `700 12px ${W7_HEAD}`, toast.color);
        ctx.globalAlpha = 1;
      }

      const visLabel = vision === 'normal' ? 'NORMAL' : vision === 'deut' ? 'DEUTERANOPIA' : 'PROTANOPIA';
      ctx.font = `600 12px ${W7_MONO}`;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(`VISION ${visLabel}   WCAG ${score}/4   BOUND KEY ${keyLabel}   SHOTS ${shots}`, 18, h - 14);
      frame += 1;
      if (frame % 6 === 0) report(`${visLabel} · WCAG ${score}/4 · KEY ${keyLabel}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 35: 10-FOOT UI TEXT (angular size + WCAG contrast over a busy backdrop)
   ---------------------------------------------------------------------------- */
const LD_BACK_WORST = [225, 230, 214]; // brightest patch of the backdrop (worst case for light text)
const LD_SCRIM = [22, 22, 30];
const LD_TEXT_OFF = [145, 150, 162];
const LD_TEXT_ON = [245, 246, 250];
const LD_PITCH_FT = 2.25 / 1080; // 55" 1080p TV: 27 in screen height / 1080 px, in feet
const LD_BODY = 'Fight through the flooded foundry, avoid the patrolling sentries and sabotage the coolant valves before the reactor overheats.';

interface LdOp {
  text: string;
  x: number;
  y: number;
  font: string;
  color: string;
}

const ldWrap = (ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] => {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  words.forEach((wd) => {
    const test = cur ? `${cur} ${wd}` : wd;
    if (cur && ctx.measureText(test).width > maxW) {
      lines.push(cur);
      cur = wd;
    } else cur = test;
  });
  if (cur) lines.push(cur);
  return lines;
};

const ldBuild = (ctx: CanvasRenderingContext2D, on: boolean) => {
  const ops: LdOp[] = [];
  const F = '"Space Grotesk", sans-serif';
  if (!on) {
    const pad = 4;
    const W = 520;
    let y = 14;
    const col = `rgb(${LD_TEXT_OFF.join(',')})`;
    ops.push({ text: 'ACTIVE QUEST', x: pad, y, font: `300 9px ${F}`, color: col });
    y += 18;
    ops.push({ text: 'Retrieve the Ember Core', x: pad, y, font: `300 14px ${F}`, color: col });
    y += 16;
    ctx.font = `300 11px ${F}`;
    ldWrap(ctx, LD_BODY, W - pad * 2).forEach((ln) => {
      ops.push({ text: ln, x: pad, y, font: `300 11px ${F}`, color: col });
      y += 13;
    });
    y += 4;
    ops.push({ text: '▸ Sabotage coolant valves 2/3   ▸ Reach the core vault', x: pad, y, font: `300 11px ${F}`, color: col });
    y += 18;
    ops.push({ text: 'EMBER RIFLE   DMG 42   RPM 650   RNG 85m   MAG 30', x: pad, y, font: `300 11px ${F}`, color: col });
    return { ops, w: W, h: y + 8 };
  }
  const pad = 28;
  const W = 600;
  let y = 28 + 18;
  const col = `rgb(${LD_TEXT_ON.join(',')})`;
  ops.push({ text: 'ACTIVE QUEST', x: pad, y, font: `800 26px ${F}`, color: '#7DE3D6' });
  y += 56;
  ops.push({ text: 'Retrieve the Ember Core', x: pad, y, font: `800 48px ${F}`, color: col });
  y += 24;
  ctx.font = `700 36px ${F}`;
  ldWrap(ctx, LD_BODY, W - pad * 2).forEach((ln) => {
    y += 54;
    ops.push({ text: ln, x: pad, y, font: `700 36px ${F}`, color: col });
  });
  y += 20;
  ops.push({ text: '▸ Sabotage valves  2/3', x: pad, y: y + 36, font: `700 36px ${F}`, color: col });
  y += 54;
  ops.push({ text: '▸ Reach the core vault', x: pad, y: y + 36, font: `700 36px ${F}`, color: col });
  y += 66;
  ops.push({ text: 'EMBER RIFLE   DMG 42   RPM 650', x: pad, y: y + 28, font: `800 32px ${F}`, color: '#FFD479' });
  y += 28;
  return { ops, w: W, h: y + 32 };
};

const ReadableTextLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const distance = params.distance ?? 8;
  const scrim = params.scrim ?? 85;
  const propsRef = useRef({ enabled, distance, scrim, xray, onReadout });
  propsRef.current = { enabled, distance, scrim, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // busy, noisy "game world" texture rendered once into an offscreen tile
    const TILE = 256;
    const tile = document.createElement('canvas');
    tile.width = TILE;
    tile.height = TILE;
    const tctx = tile.getContext('2d');
    if (tctx) {
      tctx.fillStyle = '#4a5648';
      tctx.fillRect(0, 0, TILE, TILE);
      for (let gy = 0; gy < TILE / 8; gy += 1) {
        for (let gx = 0; gx < TILE / 8; gx += 1) {
          const n = netHash01(gy * 64 + gx + 17);
          const v = 55 + n * 170;
          tctx.fillStyle = `rgb(${Math.round(v * 0.96)},${Math.round(v)},${Math.round(v * 0.92)})`;
          tctx.fillRect(gx * 8, gy * 8, 8, 8);
        }
      }
      tctx.fillStyle = `rgb(${LD_BACK_WORST.join(',')})`;
      for (let k = 0; k < 24; k += 1) {
        const x = netHash01(k * 7 + 3) * TILE;
        const y = netHash01(k * 13 + 5) * TILE;
        tctx.fillRect(x, y, 22 + netHash01(k) * 40, 4);
      }
      tctx.strokeStyle = 'rgba(20,24,20,0.7)';
      tctx.lineWidth = 3;
      for (let k = -TILE; k < TILE * 2; k += 22) {
        tctx.beginPath();
        tctx.moveTo(k, 0);
        tctx.lineTo(k + TILE, TILE);
        tctx.stroke();
      }
    }
    const pattern = ctx.createPattern(tile, 'repeat');

    let rafId = 0;
    let frame = 0;
    const loop = () => {
      const { enabled: on, distance: d, scrim: sc, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);

      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · 10-FOOT UI TEXT',
        'GAME TOOLTIP ON A COUCH TV',
        'Drag Viewing Distance out to 10–12 ft and try to read the quest card.'
      );

      const vx = 14;
      const vw = w - 28;
      const panelTop = 90;
      const rulerH = 44;
      const panelH = Math.max(160, h - panelTop - rulerH - 44);

      // --- real maths: angular cap height + WCAG contrast
      const body = on ? 36 : 11;
      const capPx = body * 0.72;
      const arcmin = (Math.atan((capPx * LD_PITCH_FT) / d) * 180 * 60) / Math.PI;
      const alpha = on ? sc / 100 : 0;
      const bg = LD_BACK_WORST.map((v, i) => v * (1 - alpha) + LD_SCRIM[i] * alpha);
      const textRgb = on ? LD_TEXT_ON : LD_TEXT_OFF;
      const ratio = wcagContrast(textRgb, bg);
      const grade = ratio >= 7 && arcmin >= 20 ? 'AAA' : ratio >= 4.5 && arcmin >= 14 ? 'AA' : 'FAIL';
      const gradeCol = grade === 'FAIL' ? W7_RED : grade === 'AAA' ? W7_GREEN : W7_AMBER;

      // --- scene
      ctx.save();
      ctx.beginPath();
      ctx.rect(vx, panelTop, vw, panelH);
      ctx.clip();
      const { ops, w: cw, h: ch } = ldBuild(ctx, on);
      const sDist = 2.4 / d;
      const sFit = Math.min((vw - 24) / cw, (panelH - 24) / ch);
      const s = Math.min(sDist, sFit);
      if (pattern) {
        const m = new DOMMatrix().translate(vx, panelTop).scale(Math.max(0.35, s * 1.4));
        pattern.setTransform(m);
        ctx.fillStyle = pattern;
      } else ctx.fillStyle = '#4a5648';
      ctx.fillRect(vx, panelTop, vw, panelH);
      const ox = vx + vw / 2 - (cw * s) / 2;
      const oy = panelTop + panelH / 2 - (ch * s) / 2;
      ctx.translate(ox, oy);
      ctx.scale(s, s);
      if (on) {
        ctx.fillStyle = `rgba(${LD_SCRIM.join(',')},${alpha.toFixed(3)})`;
        ctx.fillRect(0, 0, cw, ch);
        ctx.strokeStyle = 'rgba(125,227,214,0.55)';
        ctx.lineWidth = 2 / Math.max(s, 0.1);
        ctx.strokeRect(0, 0, cw, ch);
      }
      ctx.textBaseline = 'alphabetic';
      ops.forEach((o) => {
        ctx.font = o.font;
        ctx.fillStyle = o.color;
        ctx.fillText(o.text, o.x, o.y);
      });
      ctx.restore();
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(vx + 0.5, panelTop + 0.5, vw - 1, panelH - 1);

      // --- X-Ray overlays
      if (xOn) {
        const bodyOp = ops.find((o) => o.font.includes(`${body}px`) && o.text.length > 18) ?? ops[ops.length - 1];
        const bx = ox + (bodyOp.x - 10) * s;
        const baseY = oy + bodyOp.y * s;
        const capScr = capPx * s;
        ctx.strokeStyle = W7_TEAL;
        ctx.fillStyle = W7_TEAL;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bx, baseY);
        ctx.lineTo(bx, baseY - capScr);
        ctx.moveTo(bx - 4, baseY);
        ctx.lineTo(bx + 4, baseY);
        ctx.moveTo(bx - 4, baseY - capScr);
        ctx.lineTo(bx + 4, baseY - capScr);
        ctx.stroke();
        // required cap-height for 14' (AA) at this distance
        const needPx = (Math.tan((14 / 60) * (Math.PI / 180)) * d) / LD_PITCH_FT;
        const needScr = needPx * s;
        ctx.strokeStyle = needScr > capScr ? W7_RED : W7_GREEN;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(bx - 10, baseY);
        ctx.lineTo(bx - 10, baseY - needScr);
        ctx.stroke();
        ctx.setLineDash([]);

        const bw2 = 236;
        const bh2 = 92;
        const bxp = Math.min(vx + vw - bw2 - 8, Math.max(vx + 8, vx + vw - bw2 - 8));
        const byp = panelTop + 8;
        ctx.fillStyle = 'rgba(9,9,12,0.92)';
        ctx.fillRect(bxp, byp, bw2, bh2);
        ctx.strokeStyle = W7_TEAL;
        ctx.strokeRect(bxp + 0.5, byp + 0.5, bw2 - 1, bh2 - 1);
        w7Text(ctx, 'X-RAY · LEGIBILITY', bxp + 10, byp + 16, `700 10px ${W7_PIX}`, W7_TEAL);
        w7Text(ctx, `CAP HEIGHT  ${arcmin.toFixed(1)}′  (AA ≥14′ · AAA ≥20′)`, bxp + 10, byp + 34, `600 10px ${W7_MONO}`, '#ffffff');
        w7Text(ctx, `CONTRAST    ${ratio.toFixed(1)}:1  (AA 4.5 · AAA 7)`, bxp + 10, byp + 50, `600 10px ${W7_MONO}`, '#ffffff');
        ctx.fillStyle = gradeCol;
        ctx.globalAlpha = 0.22;
        ctx.fillRect(bxp + 10, byp + 60, 76, 24);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = gradeCol;
        ctx.strokeRect(bxp + 10.5, byp + 60.5, 75, 23);
        w7Text(ctx, grade, bxp + 48, byp + 77, `700 13px ${W7_HEAD}`, gradeCol, 'center');
        ctx.fillStyle = `rgb(${textRgb.map(Math.round).join(',')})`;
        ctx.fillRect(bxp + 100, byp + 64, 16, 16);
        w7Text(ctx, 'vs', bxp + 124, byp + 76, `600 10px ${W7_MONO}`, 'rgba(220,218,226,0.7)');
        ctx.fillStyle = `rgb(${bg.map(Math.round).join(',')})`;
        ctx.fillRect(bxp + 140, byp + 64, 16, 16);
        ctx.strokeStyle = NET_LINE;
        ctx.strokeRect(bxp + 140.5, byp + 64.5, 15, 15);
        w7Text(ctx, 'worst bg', bxp + 162, byp + 76, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
      }

      // --- distance ruler
      const ry = panelTop + panelH + 22;
      const rx0 = vx + 40;
      const rx1 = vx + vw - 40;
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx0, ry);
      ctx.lineTo(rx1, ry);
      ctx.stroke();
      for (let ft = 2; ft <= 12; ft += 1) {
        const px = rx0 + ((ft - 2) / 10) * (rx1 - rx0);
        ctx.beginPath();
        ctx.moveTo(px, ry - 4);
        ctx.lineTo(px, ry + 4);
        ctx.stroke();
        if (ft % 2 === 0) w7Text(ctx, `${ft}ft`, px, ry + 17, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)', 'center');
      }
      const vpx = rx0 + ((d - 2) / 10) * (rx1 - rx0);
      ctx.fillStyle = W7_TEAL;
      ctx.beginPath();
      ctx.moveTo(vpx, ry - 2);
      ctx.lineTo(vpx - 6, ry - 12);
      ctx.lineTo(vpx + 6, ry - 12);
      ctx.closePath();
      ctx.fill();
      w7Text(ctx, 'TV', rx0 - 14, ry + 4, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.6)', 'center');
      w7Text(ctx, 'YOU', rx1 + 18, ry + 4, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.6)', 'center');

      const legible = grade === 'FAIL' ? 'FAIL' : `${grade} PASS`;
      ctx.font = `600 12px ${W7_MONO}`;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(`DISTANCE ${d} ft   CONTRAST ${ratio.toFixed(1)}:1   LEGIBILITY ${legible}`, 18, h - 14);
      frame += 1;
      if (frame % 6 === 0) report(`${d} ft · ${ratio.toFixed(1)}:1 · ${legible}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 36: BANDWIDTH BUDGET (unbudgeted blast vs. tiered per-tick byte allocation)
   ---------------------------------------------------------------------------- */
interface BbStream {
  id: string;
  name: string;
  tier: number;
  kbps: number; // full-rate demand in KB/s at BB_BASE_HZ
  color: string;
}
const BB_BASE_HZ = 30;
const BB_STREAMS: BbStream[] = [
  { id: 'input', name: 'PLAYER INPUT', tier: 1, kbps: 6, color: '#34d399' },
  { id: 'combat', name: 'COMBAT HITS', tier: 1, kbps: 10, color: '#f45b7a' },
  { id: 'near', name: 'NEARBY ACTORS', tier: 2, kbps: 28, color: '#06B6D4' },
  { id: 'far', name: 'DISTANT ACTORS', tier: 3, kbps: 30, color: '#a78bfa' },
  { id: 'cosm', name: 'COSMETICS / CHAT', tier: 3, kbps: 14, color: '#f5b82e' },
];
const BB_SPIKE_MULT = [1, 2.4, 1.7, 1.2, 1.3];
const BB_QMAX = 16; // KB send buffer
const BB_RTT = 38; // ms base latency
const BB_SCALE = 140; // KB/s full width of the stacked bar

interface BbPkt {
  lane: number;
  x: number;
  dropped: boolean;
  y: number;
}

const BandwidthLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cap = params.cap ?? 48;
  const propsRef = useRef({ enabled, cap, xray, onReadout });
  propsRef.current = { enabled, cap, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'default';

    let btns: NetBtn[] = [];
    let toast = { text: '', t: -9999, color: '#ffffff' };
    let simT = 0;
    let spike = 0; // seconds remaining
    let queue = 0; // KB
    const sentAvg = BB_STREAMS.map((s) => s.kbps);
    const demandAvg = BB_STREAMS.map((s) => s.kbps);
    let critLoss = 0; // %
    let latency = BB_RTT;
    const hist: number[] = [];
    let histAcc = 0;
    const pkts: BbPkt[] = [];
    const spawnAcc = [0, 0, 0, 0, 0];

    const onDown = (e: PointerEvent) => {
      const pt = netPointerLocal(canvas, e);
      const b = netBtnAt(btns, pt.x, pt.y);
      if (!b) return;
      if (b.id === 'spike') {
        spike = 5;
        toast = { text: 'BOSS FIGHT — traffic spike for 5 s', t: performance.now(), color: W7_AMBER };
        soundEngine.playKnobTick(1);
      }
    };
    canvas.addEventListener('pointerdown', onDown);

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: shaped, cap: capKB, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      simT += dt;
      if (spike > 0) spike = Math.max(0, spike - dt);

      // ---- demand with live jitter (+ battle spike)
      const env = Math.min(1, spike / 0.4);
      const demand = BB_STREAMS.map((s, i) => {
        const m = 1 + (BB_SPIKE_MULT[i] - 1) * env;
        return s.kbps * m * (1 + 0.07 * Math.sin(simT * (1.7 + i * 0.9) + i * 2));
      });

      // ---- shaper (per tick): strict tier order, then proportional share for tier 3
      let sent: number[];
      let shortfall = 0;
      if (shaped) {
        const budget = capKB * 0.94;
        let rem = budget;
        sent = [0, 0, 0, 0, 0];
        sent[0] = Math.min(demand[0], rem);
        rem -= sent[0];
        sent[1] = Math.min(demand[1], rem);
        rem -= sent[1];
        sent[2] = Math.min(demand[2], rem);
        rem -= sent[2];
        const t3 = demand[3] + demand[4];
        if (t3 <= rem) {
          sent[3] = demand[3];
          sent[4] = demand[4];
        } else {
          sent[3] = (rem * demand[3]) / t3;
          sent[4] = (rem * demand[4]) / t3;
        }
        const t1 = demand[0] + demand[1];
        shortfall = t1 > 0 ? (t1 - sent[0] - sent[1]) / t1 : 0;
      } else {
        sent = demand.slice();
      }

      // ---- link: fixed drain rate, finite send buffer, tail drop
      const offered = sent.reduce((a, b) => a + b, 0) * dt;
      queue = Math.max(0, queue + offered - capKB * dt);
      let dropFrac = 0;
      if (queue > BB_QMAX) {
        dropFrac = offered > 0 ? (queue - BB_QMAX) / offered : 0;
        queue = BB_QMAX;
      }
      dropFrac = Math.min(1, dropFrac);
      const critNow = (shaped ? shortfall : dropFrac) * 100;
      const kE = 1 - Math.exp(-dt / 0.5);
      critLoss += (critNow - critLoss) * kE;
      const latNow = BB_RTT + (queue / Math.max(1, capKB)) * 1000;
      latency += (latNow - latency) * (1 - Math.exp(-dt / 0.12));
      const kS = 1 - Math.exp(-dt / 0.15);
      for (let i = 0; i < 5; i += 1) {
        sentAvg[i] += (sent[i] - sentAvg[i]) * kS;
        demandAvg[i] += (demand[i] - demandAvg[i]) * kS;
      }
      const used = sentAvg.reduce((a, b) => a + b, 0);
      histAcc += dt;
      while (histAcc >= 0.2) {
        histAcc -= 0.2;
        hist.push(latency);
        if (hist.length > 60) hist.shift();
      }

      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · BANDWIDTH BUDGET',
        'MULTIPLAYER SEND PIPE',
        'Five streams share one capped uplink. Press SPIKE BATTLE and watch what survives.'
      );

      const vx = 14;
      const vw = w - 28;
      const rightW = Math.min(210, Math.max(160, vw * 0.26));
      const lw = vw - rightW - 12;
      const top = 92;
      const btnY = h - 46;
      const stackH = 44;
      const rowsAvail = btnY - top - stackH - 40;
      const rowH = Math.max(30, Math.min(54, rowsAvail / 5));
      const trackX = vx + 156;
      const trackW = Math.max(80, lw - 156 - 84);
      const trackScale = trackW / 50;

      // ---- stream rows
      BB_STREAMS.forEach((s, i) => {
        const y = top + i * rowH;
        const hz = demandAvg[i] > 0.01 ? (BB_BASE_HZ * sentAvg[i]) / demandAvg[i] : 0;
        ctx.fillStyle = NET_PANEL;
        ctx.fillRect(vx, y, lw, rowH - 4);
        ctx.fillStyle = s.color;
        ctx.fillRect(vx, y, 3, rowH - 4);
        w7Text(ctx, s.name, vx + 10, y + rowH * 0.36, `700 11px ${W7_MONO}`, '#ffffff');
        const tierTxt = `TIER ${s.tier}`;
        w7Text(ctx, tierTxt, vx + 10, y + rowH * 0.36 + 13, `600 9px ${W7_MONO}`, s.tier === 1 ? W7_GREEN : s.tier === 2 ? NET_CYAN : 'rgba(220,218,226,0.55)');
        const hzTxt = xOn ? `${BB_BASE_HZ}Hz → ${hz.toFixed(hz < 10 ? 1 : 0)}Hz` : `${hz.toFixed(0)} Hz`;
        w7Text(ctx, hzTxt, vx + 70, y + rowH * 0.36 + 13, `700 9px ${W7_MONO}`, hz < BB_BASE_HZ * 0.95 ? W7_AMBER : 'rgba(220,218,226,0.7)');
        // demand ghost + sent fill
        const by = y + rowH * 0.22;
        const bh = rowH * 0.42;
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1;
        ctx.strokeRect(trackX + 0.5, by + 0.5, Math.max(1, demandAvg[i] * trackScale), bh);
        ctx.fillStyle = s.color;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(trackX + 1, by + 1, Math.max(0, sentAvg[i] * trackScale - 1), bh - 1);
        ctx.globalAlpha = 1;
        w7Text(ctx, `${sentAvg[i].toFixed(1)}`, vx + lw - 8, y + rowH * 0.42, `700 12px ${W7_MONO}`, '#ffffff', 'right');
        w7Text(ctx, 'KB/s', vx + lw - 8, y + rowH * 0.42 + 12, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)', 'right');

        // packets flowing along the lane
        spawnAcc[i] += hz * dt * 0.18;
        while (spawnAcc[i] >= 1 && pkts.length < 260) {
          spawnAcc[i] -= 1;
          pkts.push({ lane: i, x: 0, dropped: Math.random() < dropFrac * 1.6, y: 0 });
        }
        if (spawnAcc[i] > 3) spawnAcc[i] = 0;
      });
      const laneY = (lane: number) => top + lane * rowH + rowH * 0.88 - 4;
      ctx.save();
      ctx.beginPath();
      ctx.rect(trackX, top, trackW + 70, rowH * 5);
      ctx.clip();
      for (let k = pkts.length - 1; k >= 0; k -= 1) {
        const p = pkts[k];
        p.x += dt * (trackW + 40) * 0.8;
        if (p.dropped && p.x > trackW * 0.7) p.y += dt * 40;
        const px = trackX + p.x;
        const py = laneY(p.lane) + p.y;
        if (p.x > trackW + 40 || p.y > 20) {
          pkts.splice(k, 1);
          continue;
        }
        ctx.fillStyle = p.dropped && p.x > trackW * 0.7 ? W7_RED : BB_STREAMS[p.lane].color;
        ctx.fillRect(px, py - 2, 5, 4);
      }
      ctx.restore();

      // ---- stacked allocation bar vs budget line
      const sy = top + rowH * 5 + 14;
      const sx = vx;
      const sw = lw;
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(sx, sy, sw, stackH);
      const sc = sw / BB_SCALE;
      const barY = sy + 14;
      const barH = stackH - 20;
      if (xOn) {
        let accX = 0;
        BB_STREAMS.forEach((s, i) => {
          const segW = sentAvg[i] * sc;
          ctx.fillStyle = s.color;
          ctx.globalAlpha = 0.9;
          ctx.fillRect(sx + accX, barY, Math.max(0, segW - 1), barH);
          ctx.globalAlpha = 1;
          if (segW > 34) w7Text(ctx, s.id === 'input' ? 'IN' : s.id === 'combat' ? 'HIT' : s.id === 'near' ? 'NEAR' : s.id === 'far' ? 'FAR' : 'COS', sx + accX + segW / 2, barY + barH / 2 + 3, `700 9px ${W7_MONO}`, '#09090C', 'center');
          accX += segW;
        });
      } else {
        ctx.fillStyle = used > capKB * 1.02 ? W7_RED : NET_CYAN;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(sx, barY, Math.min(sw, used * sc), barH);
        ctx.globalAlpha = 1;
      }
      if (used > capKB) {
        ctx.fillStyle = 'rgba(244,91,122,0.45)';
        ctx.fillRect(sx + capKB * sc, barY, Math.min(sw - capKB * sc, (used - capKB) * sc), barH);
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(sx + capKB * sc, sy + 4);
      ctx.lineTo(sx + capKB * sc, sy + stackH - 2);
      ctx.stroke();
      ctx.setLineDash([]);
      w7Text(ctx, `BUDGET ${capKB} KB/s`, Math.min(sx + sw - 6, sx + capKB * sc + 6), sy + 11, `700 9px ${W7_MONO}`, '#ffffff', capKB * sc > sw - 110 ? 'right' : 'left');
      w7Text(ctx, `USED ${used.toFixed(1)} KB/s`, sx + 6, sy + 11, `600 9px ${W7_MONO}`, used > capKB * 1.02 ? W7_RED : 'rgba(220,218,226,0.75)');
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 0.5, sy + 0.5, sw - 1, stackH - 1);

      // ---- right panel: send queue + latency
      const rx = vx + lw + 12;
      const rTop = top;
      const rH = btnY - top - 8;
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(rx, rTop, rightW, rH);
      ctx.strokeStyle = NET_LINE;
      ctx.strokeRect(rx + 0.5, rTop + 0.5, rightW - 1, rH - 1);
      w7Text(ctx, 'SEND QUEUE', rx + 10, rTop + 16, `700 10px ${W7_PIX}`, NET_CYAN);
      const gH = Math.max(50, rH * 0.38);
      const gx = rx + 12;
      const gy = rTop + 26;
      ctx.fillStyle = NET_BG;
      ctx.fillRect(gx, gy, 26, gH);
      const qf = queue / BB_QMAX;
      ctx.fillStyle = qf > 0.9 ? W7_RED : qf > 0.35 ? W7_AMBER : W7_GREEN;
      ctx.fillRect(gx, gy + gH * (1 - qf), 26, gH * qf);
      ctx.strokeStyle = NET_LINE;
      ctx.strokeRect(gx + 0.5, gy + 0.5, 25, gH - 1);
      w7Text(ctx, `${queue.toFixed(1)} / ${BB_QMAX} KB`, gx + 36, gy + 12, `600 10px ${W7_MONO}`, '#ffffff');
      if (qf > 0.95) w7Text(ctx, 'OVERFLOW', gx + 36, gy + 26, `700 10px ${W7_MONO}`, W7_RED);
      const latCol = latency < 90 ? W7_GREEN : latency < 200 ? W7_AMBER : W7_RED;
      w7Text(ctx, `${Math.round(latency)}`, gx + 36, gy + gH - 14, `700 26px ${W7_HEAD}`, latCol);
      w7Text(ctx, 'ms queue delay', gx + 36, gy + gH, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
      const ly = gy + gH + 16;
      w7Text(ctx, 'CRITICAL LOSS', rx + 10, ly, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.6)');
      w7Text(ctx, `${critLoss.toFixed(critLoss < 10 ? 1 : 0)}%`, rx + 10, ly + 24, `700 24px ${W7_HEAD}`, critLoss < 0.5 ? W7_GREEN : W7_RED);
      w7Text(ctx, 'input + hit packets', rx + 10, ly + 38, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.45)');
      // latency sparkline
      const spY = ly + 50;
      const spH = rTop + rH - spY - 10;
      if (spH > 24) {
        w7Text(ctx, 'LATENCY · 12 s', rx + 10, spY + 2, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
        const smax = 420;
        ctx.strokeStyle = latCol;
        ctx.lineWidth = 2;
        ctx.beginPath();
        hist.forEach((v, k) => {
          const px = rx + 8 + (k / 59) * (rightW - 16);
          const py = spY + spH - (Math.min(v, smax) / smax) * (spH - 10);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;
        const y300 = spY + spH - (300 / smax) * (spH - 10);
        ctx.beginPath();
        ctx.moveTo(rx + 8, y300);
        ctx.lineTo(rx + rightW - 8, y300);
        ctx.stroke();
        w7Text(ctx, '300', rx + rightW - 8, y300 - 2, `500 8px ${W7_MONO}`, 'rgba(220,218,226,0.4)', 'right');
      }

      // ---- buttons + toast
      btns = [];
      const sb: NetBtn = { id: 'spike', x: vx, y: btnY, w: 170, h: 30 };
      btns.push(sb);
      netDrawBtn(ctx, sb, spike > 0 ? `SPIKE ${spike.toFixed(1)}s` : 'SPIKE BATTLE', spike > 0, W7_AMBER);
      if (now - toast.t < 1800) {
        const k = 1 - (now - toast.t) / 1800;
        ctx.globalAlpha = Math.min(1, k * 2);
        w7Text(ctx, toast.text, vx + 184, btnY + 20, `700 12px ${W7_HEAD}`, toast.color);
        ctx.globalAlpha = 1;
      }

      ctx.font = `600 12px ${W7_MONO}`;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      const lossTxt = `${critLoss.toFixed(critLoss < 10 ? 1 : 0)}%`;
      ctx.fillText(`USED ${used.toFixed(0)} / CAP ${capKB} KB/s   CRITICAL LOSS ${lossTxt}   QUEUE DELAY ${Math.round(latency)} ms`, 18, h - 14);
      frame += 1;
      if (frame % 6 === 0) report(`${used.toFixed(0)}/${capKB} KB/s · LOSS ${lossTxt} · ${Math.round(latency)} ms`);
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

/* ----------------------------------------------------------------------------
   LAB 37: STARVATION (strict static priority vs. priority aging)
   ---------------------------------------------------------------------------- */
type StKind = 'input' | 'combat' | 'save' | 'telemetry' | 'gc';
interface StTask {
  id: number;
  kind: StKind;
  high: boolean;
  base: number;
  arrive: number; // sim seconds
  work: number; // slots remaining
  total: number;
}
const ST_SLOT = 0.01; // 10 ms scheduler slot
const ST_SPEED = 3; // simulation seconds per real second
const ST_AGING = 4; // priority points per second of waiting
const ST_STARVED_S = 10;
const ST_HIGH_EXPIRE = 0.4; // stale high-priority jobs are dropped after 400 ms
const ST_LOW_KINDS: { kind: StKind; name: string; base: number }[] = [
  { kind: 'save', name: 'SAVE WORLD', base: 3 },
  { kind: 'telemetry', name: 'TELEMETRY FLUSH', base: 2 },
  { kind: 'gc', name: 'ASSET GC', base: 1 },
];
const ST_STRIP = 150;

const StarvationLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const load = params.load ?? 85;
  const propsRef = useRef({ enabled, load, xray, onReadout });
  propsRef.current = { enabled, load, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let nextId = 1;
    let slotT = 0;
    let acc = 0;
    const highQ: StTask[] = [];
    const lowQ: StTask[] = [];
    let running: StTask | null = null;
    let runClass: 'H' | 'L' | 'P' | 'I' = 'I';
    let lowDone = 0;
    let highDropped = 0;
    let highWait = 0; // ms EMA
    let peakWait = 0;
    const strip: ('H' | 'L' | 'P' | 'I')[] = [];
    let stripAcc = 0;
    const rb = { H: 0, L: 0, P: 0, I: 0 };

    const eff = (t: StTask, aging: boolean) => (aging ? t.base + (slotT - t.arrive) * ST_AGING : t.base);

    const stepSlot = (aging: boolean, loadPct: number) => {
      // arrivals: high-priority flood (load 80% ≈ exactly saturates one worker)
      const m = (loadPct / 100) * 1.25;
      const k = Math.floor(m) + (Math.random() < m - Math.floor(m) ? 1 : 0);
      for (let i = 0; i < k; i += 1) {
        const isInput = Math.random() < 0.6;
        highQ.push({ id: nextId++, kind: isInput ? 'input' : 'combat', high: true, base: isInput ? 10 : 9, arrive: slotT, work: 1, total: 1 });
      }
      ST_LOW_KINDS.forEach((lk) => {
        if (Math.random() < ST_SLOT / 5) {
          const pending = lowQ.filter((t) => t.kind === lk.kind).length;
          if (pending < 2) {
            const work = 15 + Math.floor(Math.random() * 21);
            lowQ.push({ id: nextId++, kind: lk.kind, high: false, base: lk.base, arrive: slotT, work, total: work });
          }
        }
      });
      while (highQ.length > 0 && slotT - highQ[0].arrive > ST_HIGH_EXPIRE) {
        highQ.shift();
        highDropped += 1;
      }
      // pick highest effective priority (ties go to the high-priority queue)
      const hi = highQ.length > 0 ? highQ[0] : null;
      let lo: StTask | null = null;
      let loE = -Infinity;
      for (const t of lowQ) {
        const e = eff(t, aging);
        if (e > loE) {
          loE = e;
          lo = t;
        }
      }
      let pick: StTask | null = null;
      if (hi && lo) pick = eff(hi, aging) >= loE ? hi : lo;
      else pick = hi ?? lo;
      if (!pick) {
        running = null;
        runClass = 'I';
      } else {
        running = pick;
        pick.work -= 1;
        if (pick.high) {
          runClass = 'H';
          if (pick.work <= 0) {
            highQ.shift();
            highWait += ((slotT - pick.arrive) * 1000 - highWait) * 0.05;
          }
        } else {
          runClass = loE > pick.base + 0.5 && aging ? 'P' : 'L';
          if (pick.work <= 0) {
            lowQ.splice(lowQ.indexOf(pick), 1);
            lowDone += 1;
          }
        }
      }
      rb[runClass] += 1;
      slotT += ST_SLOT;
    };

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: aging, load: loadPct, xray: xOn, onReadout: report } = propsRef.current;
      const { w, h } = netPrep(canvas, ctx);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      acc += dt * ST_SPEED;
      let guard = 0;
      while (acc >= ST_SLOT && guard < 600) {
        acc -= ST_SLOT;
        guard += 1;
        stepSlot(aging, loadPct);
        stripAcc += 1;
        if (stripAcc >= 6) {
          stripAcc = 0;
          const tot = rb.H + rb.L + rb.P + rb.I;
          const cls: 'H' | 'L' | 'P' | 'I' = rb.P > 0 ? 'P' : rb.L > 0 ? 'L' : rb.H >= tot / 2 ? 'H' : 'I';
          strip.push(cls);
          if (strip.length > ST_STRIP) strip.shift();
          rb.H = 0;
          rb.L = 0;
          rb.P = 0;
          rb.I = 0;
        }
      }
      if (acc > ST_SLOT * 10) acc = 0;

      const waits = lowQ.map((t) => slotT - t.arrive);
      const maxWait = waits.length ? Math.max(...waits) : 0;
      if (maxWait > peakWait) peakWait = maxWait;
      const starved = waits.filter((x) => x >= ST_STARVED_S).length;

      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · STARVATION',
        'ENGINE TASK SCHEDULER',
        'One worker, a flood of Input + Combat jobs, and three housekeeping jobs waiting their turn.'
      );

      const vx = 14;
      const vw = w - 28;
      const flash = 0.5 + 0.5 * Math.sin(now / 140);
      const top = 92;
      const footY = h - 14;
      const stripH = 34;
      const stripY = footY - 22 - stripH;

      // ---- worker + high queue header (left) and CPU strip
      const hdrH = 70;
      const half = (vw - 10) / 2;
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(vx, top, half, hdrH);
      ctx.strokeStyle = NET_LINE;
      ctx.lineWidth = 1;
      ctx.strokeRect(vx + 0.5, top + 0.5, half - 1, hdrH - 1);
      w7Text(ctx, 'WORKER THREAD · RUNNING', vx + 10, top + 16, `700 10px ${W7_PIX}`, NET_CYAN);
      const rk = running as StTask | null;
      const runName = rk ? (rk.high ? (rk.kind === 'input' ? 'INPUT' : 'COMBAT') : (ST_LOW_KINDS.find((x) => x.kind === rk.kind)?.name ?? '')) : 'IDLE';
      const runCol = !rk ? 'rgba(220,218,226,0.5)' : rk.high ? W7_AMBER : runClass === 'P' ? NET_CYAN : W7_GREEN;
      w7Text(ctx, runName, vx + 10, top + 44, `700 18px ${W7_HEAD}`, runCol);
      w7Text(ctx, rk && !rk.high ? `${Math.round(((rk.total - rk.work) / rk.total) * 100)}% done` : rk ? 'slice' : '—', vx + 10, top + 60, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.55)');

      const hx = vx + half + 10;
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(hx, top, half, hdrH);
      ctx.strokeStyle = NET_LINE;
      ctx.strokeRect(hx + 0.5, top + 0.5, half - 1, hdrH - 1);
      w7Text(ctx, `HIGH-PRI QUEUE · ${highQ.length}`, hx + 10, top + 16, `700 10px ${W7_PIX}`, W7_AMBER);
      const cells = Math.min(40, highQ.length);
      const cw = Math.max(3, Math.min(8, (half - 20) / 40 - 1));
      for (let i = 0; i < 40; i += 1) {
        ctx.fillStyle = i < cells ? W7_AMBER : NET_PANEL_2;
        ctx.fillRect(hx + 10 + i * (cw + 1), top + 26, cw, 14);
      }
      w7Text(ctx, `AVG WAIT ${highWait.toFixed(0)} ms   STALE DROPPED ${highDropped}`, hx + 10, top + 58, `600 10px ${W7_MONO}`, 'rgba(220,218,226,0.75)');

      // ---- low-priority task rows (3 kinds x up to 2 pending)
      const listTop = top + hdrH + 10;
      const listH = stripY - listTop - 10;
      const nRows = 6;
      const rowH = Math.max(24, Math.min(40, listH / nRows));
      const sorted = lowQ.slice().sort((a, b) => a.arrive - b.arrive);
      const topEff = Math.max(10, highQ.length ? eff(highQ[0], aging) : 10);
      for (let i = 0; i < nRows; i += 1) {
        const y = listTop + i * rowH;
        const t = sorted[i];
        ctx.fillStyle = NET_PANEL;
        ctx.fillRect(vx, y, vw, rowH - 4);
        if (!t) {
          w7Text(ctx, '— free slot —', vx + 10, y + rowH * 0.58, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.28)');
          continue;
        }
        const name = ST_LOW_KINDS.find((x) => x.kind === t.kind)?.name ?? '';
        const wait = slotT - t.arrive;
        const isStarved = wait >= ST_STARVED_S;
        const e = eff(t, aging);
        const promoted = aging && e > t.base + 0.5 && e >= topEff - 0.5;
        const isRun = running === t;
        ctx.strokeStyle = isStarved ? W7_RED : promoted ? NET_CYAN : NET_LINE;
        ctx.lineWidth = isStarved ? 1 + flash : 1;
        ctx.strokeRect(vx + 0.5, y + 0.5, vw - 1, rowH - 5);
        w7Text(ctx, name, vx + 10, y + rowH * 0.45, `700 11px ${W7_MONO}`, isRun ? W7_GREEN : '#ffffff');
        w7Text(ctx, isRun ? 'RUNNING' : isStarved ? 'STARVED!' : promoted ? 'PROMOTED' : 'WAITING', vx + 10, y + rowH * 0.45 + 11, `700 8px ${W7_MONO}`, isRun ? W7_GREEN : isStarved ? W7_RED : promoted ? NET_CYAN : 'rgba(220,218,226,0.5)');
        const tx = vx + 140;
        const tw = Math.max(60, (vw - 140 - 230) / (xOn ? 2 : 1));
        // wait bar (0..30 s)
        ctx.fillStyle = NET_BG;
        ctx.fillRect(tx, y + 6, tw, rowH - 16);
        ctx.fillStyle = isStarved ? W7_RED : wait > 5 ? W7_AMBER : W7_GREEN;
        ctx.fillRect(tx, y + 6, Math.min(tw, (wait / 30) * tw), rowH - 16);
        w7Text(ctx, `wait ${wait.toFixed(1)}s`, tx + 6, y + rowH * 0.62, `700 10px ${W7_MONO}`, '#ffffff');
        if (xOn) {
          const ex = tx + tw + 12;
          const escale = tw / 16;
          ctx.fillStyle = NET_BG;
          ctx.fillRect(ex, y + 6, tw, rowH - 16);
          ctx.fillStyle = 'rgba(220,218,226,0.45)';
          ctx.fillRect(ex, y + 6, t.base * escale, rowH - 16);
          if (aging && e > t.base) {
            ctx.fillStyle = promoted ? NET_CYAN : 'rgba(6,182,212,0.55)';
            ctx.fillRect(ex + t.base * escale, y + 6, Math.min(tw - t.base * escale, (e - t.base) * escale), rowH - 16);
          }
          const hiX = ex + Math.min(tw, 10 * escale);
          ctx.strokeStyle = W7_AMBER;
          ctx.setLineDash([3, 2]);
          ctx.beginPath();
          ctx.moveTo(hiX, y + 3);
          ctx.lineTo(hiX, y + rowH - 7);
          ctx.stroke();
          ctx.setLineDash([]);
          w7Text(ctx, `${t.base} → ${e.toFixed(1)}`, ex + 6, y + rowH * 0.62, `700 10px ${W7_MONO}`, '#ffffff');
        }
        // remaining work
        const px = vx + vw - 90;
        ctx.fillStyle = NET_BG;
        ctx.fillRect(px, y + 6, 78, rowH - 16);
        ctx.fillStyle = 'rgba(52,211,153,0.7)';
        ctx.fillRect(px, y + 6, 78 * ((t.total - t.work) / t.total), rowH - 16);
        w7Text(ctx, 'progress', px + 4, y + rowH * 0.62, `500 8px ${W7_MONO}`, '#ffffff');
      }
      if (xOn) {
        w7Text(ctx, 'BASE → EFFECTIVE PRI  (dashed = input/combat 10)', vx + 140 + Math.max(60, (vw - 140 - 230) / 2) + 12, listTop - 2, `600 8px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
      }

      // ---- CPU timeline strip
      ctx.fillStyle = NET_PANEL;
      ctx.fillRect(vx, stripY, vw, stripH);
      ctx.strokeStyle = NET_LINE;
      ctx.strokeRect(vx + 0.5, stripY + 0.5, vw - 1, stripH - 1);
      const cwid = (vw - 100) / ST_STRIP;
      w7Text(ctx, 'CPU', vx + 8, stripY + 21, `700 10px ${W7_PIX}`, 'rgba(220,218,226,0.6)');
      strip.forEach((c, i) => {
        ctx.fillStyle = c === 'H' ? W7_AMBER : c === 'L' ? W7_GREEN : c === 'P' ? NET_CYAN : NET_PANEL_2;
        ctx.fillRect(vx + 44 + i * cwid, stripY + 6, Math.max(1, cwid - 0.5), stripH - 12);
      });
      w7Text(ctx, '■ high  ■ low  ■ promoted', vx + vw - 8, stripY + 21, `600 8px ${W7_MONO}`, 'rgba(220,218,226,0.5)', 'right');

      const mw = maxWait;
      ctx.font = `600 12px ${W7_MONO}`;
      ctx.fillStyle = 'rgba(220,218,226,0.85)';
      ctx.fillText(`MAX LOW-PRI WAIT ${mw.toFixed(1)} s   LOW-PRI DONE ${lowDone}   STARVED ${starved}   AGING ${aging ? 'ON' : 'OFF'}`, 18, footY);
      frame += 1;
      if (frame % 6 === 0) report(`MAX WAIT ${mw.toFixed(1)}s · DONE ${lowDone} · STARVED ${starved}`);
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
   WAVE 10 SHARED (Information Scent, Recognition, Wayfinding, Idempotency)
   ============================================================================ */
interface W10Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  id: string;
  n: number;
}
const w10In = (h: W10Hit, px: number, py: number) => px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h;
const w10Fit = (ctx: CanvasRenderingContext2D, s: string, maxW: number): string => {
  if (maxW <= 0) return '';
  if (ctx.measureText(s).width <= maxW) return s;
  let t = s;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t}…`;
};
const w10Box = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke: string,
  lw = 1
) => {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  if (lw > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw);
  }
};
const w10Shuffle = (n: number): number[] => {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const w10Rand = (seed: number) => {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
/** Attach hover + click handling over a hit list that is rebuilt every frame. */
const w10Pointer = (
  canvas: HTMLCanvasElement,
  getHits: () => W10Hit[],
  onHover: (id: string, n: number) => void,
  onClick: (id: string, n: number, x: number, y: number) => void
) => {
  const find = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const hs = getHits();
    for (let i = hs.length - 1; i >= 0; i -= 1) if (w10In(hs[i], x, y)) return { hit: hs[i], x, y };
    return { hit: null as W10Hit | null, x, y };
  };
  const onMove = (e: PointerEvent) => {
    const { hit } = find(e);
    canvas.style.cursor = hit ? 'pointer' : 'default';
    onHover(hit ? hit.id : '', hit ? hit.n : -1);
  };
  const onDown = (e: PointerEvent) => {
    const { hit, x, y } = find(e);
    if (hit) onClick(hit.id, hit.n, x, y);
  };
  const onLeave = () => onHover('', -1);
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerleave', onLeave);
  return () => {
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.style.cursor = 'default';
  };
};

/* ============================================================================
   LAB 40: INFORMATION SCENT (cryptic menu labels vs semantic labels + previews)
   ============================================================================ */
const ISC_CATS: { name: string; glyph: string; items: string[] }[] = [
  { name: 'Controls', glyph: 'C', items: ['Invert Y-Axis', 'Mouse Sensitivity', 'Deadzone', 'Key Bindings', 'Aim Assist', 'Toggle Sprint'] },
  { name: 'Accessibility', glyph: 'A', items: ['Color-Blind Mode', 'Subtitle Size', 'High Contrast HUD', 'Screen Reader', 'Motion Reduction', 'Hold-to-Tap'] },
  { name: 'Audio', glyph: 'S', items: ['Voice Push-to-Talk', 'Master Volume', 'Music Mix', 'Mic Gain', 'Dialogue Boost', 'Spatial Audio'] },
  { name: 'Video', glyph: 'V', items: ['Field of View', 'Resolution Scale', 'V-Sync', 'Frame Cap', 'Motion Blur', 'Brightness'] },
  { name: 'Gameplay', glyph: 'G', items: ['Auto-Loot', 'Difficulty', 'Crosshair Style', 'Damage Numbers', 'Tutorial Hints', 'Camera Shake'] },
  { name: 'Network', glyph: 'N', items: ['Region Select', 'Crossplay', 'Show Ping', 'NAT Type', 'Data Saver', 'Packet Loss Meter'] },
];
const ISC_CRYPTIC = ['System A', 'Group 2', 'Misc', 'Advanced', 'Set 5', 'Other'];
const ISC_KEYWORDS = 4; // the first N items of each category are surfaced as preview keywords (and used as targets)

const InformationScentLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const clarity = params.clarity ?? 100;
  const propsRef = useRef({ enabled, clarity, xray, onReadout });
  propsRef.current = { enabled, clarity, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    interface Task {
      cat: number;
      item: number;
      start: number;
      done: boolean;
      doneAt: number;
      clicks: number;
      path: string[];
      visited: number[];
    }
    const pickTask = (prev: Task | null, now: number): Task => {
      let cat = 0;
      let item = 0;
      do {
        cat = Math.floor(Math.random() * ISC_CATS.length);
        item = Math.floor(Math.random() * ISC_KEYWORDS);
      } while (prev && prev.cat === cat && prev.item === item);
      return { cat, item, start: now, done: false, doneAt: 0, clicks: 0, path: [], visited: [] };
    };
    let task = pickTask(null, performance.now());
    let crypticMap = w10Shuffle(ISC_CATS.length);
    let openCat = -1;
    let backtracks = 0;
    let solved = 0;
    let flash = { text: '', until: 0, col: '#f5b82e' };
    let hits: W10Hit[] = [];
    let hover = '';
    let hoverN = -1;
    let curTier = 2;

    const catLabel = (i: number, tier: number) => (tier === 0 ? ISC_CRYPTIC[crypticMap[i]] : ISC_CATS[i].name);

    const onClick = (id: string, n: number) => {
      const now = performance.now();
      if (id === 'next') {
        task = pickTask(task, now);
        crypticMap = w10Shuffle(ISC_CATS.length);
        openCat = -1;
        soundEngine.playKnobTick(0.5);
        return;
      }
      if (task.done) return;
      if (id === 'cat') {
        task.clicks += 1;
        if (openCat >= 0 && openCat !== n && openCat !== task.cat) {
          backtracks += 1;
          task.path.push('↩');
        }
        openCat = n;
        task.path.push(catLabel(n, curTier));
        task.visited.push(n);
        soundEngine.playKnobTick(0.75);
      } else if (id === 'back') {
        if (openCat < 0) return;
        task.clicks += 1;
        if (openCat !== task.cat) backtracks += 1;
        task.path.push('↩');
        openCat = -1;
        soundEngine.playKnobTick(0.4);
      } else if (id === 'item') {
        task.clicks += 1;
        task.path.push(ISC_CATS[openCat]?.items[n] ?? '?');
        if (openCat === task.cat && n === task.item) {
          task.done = true;
          task.doneAt = now;
          solved += 1;
          flash = { text: 'FOUND IT', until: now + 1400, col: '#34d399' };
          soundEngine.playPresetSnap();
        } else if (openCat === task.cat) {
          backtracks += 1;
          flash = { text: 'NOT THAT ONE', until: now + 700, col: '#f45b7a' };
          soundEngine.playKnobTick(0.3);
        } else {
          flash = { text: 'NOT IN THIS GROUP', until: now + 700, col: '#f45b7a' };
          soundEngine.playKnobTick(0.3);
        }
      }
    };
    const detach = w10Pointer(
      canvas,
      () => hits,
      (id, n) => {
        hover = id;
        hoverN = n;
      },
      onClick
    );

    let rafId = 0;
    let frame = 0;
    const loop = (now: number) => {
      const { enabled: on, clarity: cl, xray: xOn, onReadout: report } = propsRef.current;
      const c = on ? cl / 100 : 0;
      const tier = c < 0.34 ? 0 : c < 0.67 ? 1 : 2;
      curTier = tier;
      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · INFORMATION SCENT',
        'SETTINGS MENU SCAVENGER HUNT',
        'Find the setting. Which category smells like the right one?'
      );
      hits = [];

      const x0 = 14;
      const W = w - 28;
      const elapsed = ((task.done ? task.doneAt : now) - task.start) / 1000;

      // ---- prompt bar
      const pbY = 90;
      const pbH = 40;
      w10Box(ctx, x0, pbY, W, pbH, NET_PANEL, task.done ? '#34d399' : NET_LINE);
      w7Text(ctx, 'FIND', x0 + 12, pbY + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      ctx.font = `700 17px ${W7_HEAD}`;
      w7Text(ctx, `Find: ${ISC_CATS[task.cat].items[task.item]}`, x0 + 12, pbY + 34, `700 17px ${W7_HEAD}`, '#ffffff');
      const btnW = 118;
      const nbX = x0 + W - btnW - 8;
      const pulse = task.done ? 0.55 + 0.45 * Math.sin(now / 160) : 0;
      w10Box(ctx, nbX, pbY + 6, btnW, pbH - 12, hover === 'next' ? NET_PANEL_2 : NET_BG, NET_CYAN, 1 + (task.done ? 1 : 0));
      if (task.done) {
        ctx.fillStyle = `rgba(6,182,212,${0.12 * pulse})`;
        ctx.fillRect(nbX, pbY + 6, btnW, pbH - 12);
      }
      w7Text(ctx, 'NEXT TASK ▶', nbX + btnW / 2, pbY + 25, `700 10px ${W7_PIX}`, NET_CYAN, 'center');
      hits.push({ x: nbX, y: pbY + 6, w: btnW, h: pbH - 12, id: 'next', n: 0 });
      const tCol = task.done ? '#34d399' : elapsed > 12 ? '#f45b7a' : elapsed > 6 ? '#f5b82e' : 'rgba(220,218,226,0.85)';
      w7Text(ctx, `${elapsed.toFixed(1)}s`, nbX - 16, pbY + 26, `700 15px ${W7_MONO}`, tCol, 'right');
      w7Text(ctx, 'TIMER', nbX - 16, pbY + 12, `600 8px ${W7_PIX}`, 'rgba(220,218,226,0.45)', 'right');

      // ---- X-Ray path strip
      let top = pbY + pbH + 10;
      if (xOn) {
        const sh = 40;
        w10Box(ctx, x0, top, W, sh, NET_BG, 'rgba(6,182,212,0.5)');
        ctx.font = `600 10px ${W7_MONO}`;
        const optimal = `OPTIMAL  ${ISC_CATS[task.cat].name} › ${ISC_CATS[task.cat].items[task.item]}   (2 clicks, 0 backtracks)`;
        w7Text(ctx, w10Fit(ctx, optimal, W - 20), x0 + 10, top + 15, `600 10px ${W7_MONO}`, NET_CYAN);
        const actualBody = task.path.length ? task.path.join(' › ').replace(/› ↩ ›/g, '↩') : '— no clicks yet —';
        ctx.font = `600 10px ${W7_MONO}`;
        const wasted = Math.max(0, task.clicks - 2);
        w7Text(
          ctx,
          w10Fit(ctx, `ACTUAL   ${actualBody}   (${task.clicks} clicks, +${wasted} wasted)`, W - 20),
          x0 + 10,
          top + 31,
          `600 10px ${W7_MONO}`,
          wasted > 0 ? '#f45b7a' : '#34d399'
        );
        top += sh + 10;
      }
      const bottom = h - 32;

      // ---- scent weights (probability a forager would pick each card given only what is visible)
      const wt = ISC_CATS.map((_, i) => (i === task.cat ? (tier === 0 ? 1 : tier === 1 ? 6 : 40) : 1));
      const wsum = wt.reduce((a, b) => a + b, 0);

      // ---- category cards (left)
      const lw = Math.floor(W * 0.54);
      const gap = 8;
      const cw = (lw - gap) / 2;
      const rowsN = 3;
      const ch = Math.max(54, Math.min(100, (bottom - top - gap * (rowsN - 1)) / rowsN));
      for (let i = 0; i < ISC_CATS.length; i += 1) {
        const cx = x0 + (i % 2) * (cw + gap);
        const cy = top + Math.floor(i / 2) * (ch + gap);
        const isOpen = openCat === i;
        const hov = hover === 'cat' && hoverN === i;
        w10Box(ctx, cx, cy, cw, ch, hov ? NET_PANEL_2 : NET_PANEL, isOpen ? W7_TEAL : NET_LINE, isOpen ? 2 : 1);
        hits.push({ x: cx, y: cy, w: cw, h: ch, id: 'cat', n: i });
        const label = catLabel(i, tier);
        const labelCol = tier === 0 ? 'rgba(220,218,226,0.7)' : '#ffffff';
        // glyph tile (only with scent)
        const tx = cx + 10;
        if (tier >= 1) {
          w10Box(ctx, tx, cy + 10, 26, 26, NET_BG, W7_TEAL);
          w7Text(ctx, ISC_CATS[i].glyph, tx + 13, cy + 28, `700 14px ${W7_HEAD}`, W7_TEAL, 'center');
        } else {
          w10Box(ctx, tx, cy + 10, 26, 26, NET_BG, NET_LINE);
          w7Text(ctx, '?', tx + 13, cy + 28, `700 14px ${W7_HEAD}`, 'rgba(220,218,226,0.3)', 'center');
        }
        w7Text(ctx, w10Fit(ctx, label, cw - 56), cx + 44, cy + 30, `700 15px ${W7_HEAD}`, labelCol);
        if (tier >= 2) {
          ctx.font = `500 10px ${W7_MONO}`;
          const kws = ISC_CATS[i].items.slice(0, ISC_KEYWORDS).join(' · ');
          w7Text(ctx, w10Fit(ctx, kws, cw - 20), cx + 10, cy + 52, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.72)');
          w7Text(ctx, `${ISC_CATS[i].items.length} items`, cx + 10, cy + ch - 9, `600 9px ${W7_MONO}`, W7_TEAL);
        } else if (tier === 1) {
          w7Text(ctx, '···', cx + 10, cy + 52, `600 12px ${W7_MONO}`, 'rgba(220,218,226,0.35)');
        } else {
          w7Text(ctx, 'no preview', cx + 10, cy + 52, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.28)');
        }
        if (xOn) {
          const sc = wt[i] / wsum;
          const isT = i === task.cat;
          const bw = cw - 20;
          ctx.fillStyle = NET_BG;
          ctx.fillRect(cx + 10, cy + ch - 18, bw - 62, 6);
          ctx.fillStyle = isT ? '#34d399' : 'rgba(6,182,212,0.55)';
          ctx.fillRect(cx + 10, cy + ch - 18, (bw - 62) * sc, 6);
          w7Text(ctx, `SCENT ${Math.round(sc * 100)}%`, cx + cw - 10, cy + ch - 11, `700 9px ${W7_MONO}`, isT ? '#34d399' : NET_CYAN, 'right');
          const vi = task.visited.indexOf(i);
          if (vi >= 0) {
            const order = task.visited.reduce((acc, v, k) => (v === i ? [...acc, k + 1] : acc), [] as number[]);
            w7Text(ctx, `#${order.join(',')}`, cx + cw - 8, cy + 16, `700 10px ${W7_MONO}`, '#f5b82e', 'right');
          }
          if (isT) {
            ctx.setLineDash([4, 3]);
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(cx + 2, cy + 2, cw - 4, ch - 4);
            ctx.setLineDash([]);
            w7Text(ctx, 'OPTIMAL', cx + cw - 8, cy + 30, `700 8px ${W7_PIX}`, '#34d399', 'right');
          }
        }
      }

      // ---- detail panel (right)
      const rx = x0 + lw + 12;
      const rw = W - lw - 12;
      const rh = ch * rowsN + gap * (rowsN - 1);
      w10Box(ctx, rx, top, rw, rh, NET_PANEL, NET_LINE);
      if (openCat < 0) {
        w7Text(ctx, 'MENU', rx + 12, top + 20, `700 9px ${W7_PIX}`, NET_CYAN);
        w7Text(ctx, 'Pick a category on the left.', rx + 12, top + 46, `600 13px ${W7_HEAD}`, 'rgba(220,218,226,0.75)');
        w7Text(
          ctx,
          tier === 0 ? 'Labels give no hint — you must guess.' : 'Follow the scent of the labels and keywords.',
          rx + 12,
          top + 66,
          `500 11px "Space Grotesk", sans-serif`,
          'rgba(220,218,226,0.5)'
        );
      } else {
        const hov = hover === 'back';
        w10Box(ctx, rx + 8, top + 8, 62, 22, hov ? NET_PANEL_2 : NET_BG, NET_LINE);
        w7Text(ctx, '◀ BACK', rx + 39, top + 23, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.85)', 'center');
        hits.push({ x: rx + 8, y: top + 8, w: 62, h: 22, id: 'back', n: 0 });
        const crumb =
          tier >= 2
            ? `Settings › ${ISC_CATS[openCat].name}${task.done ? ` › ${ISC_CATS[task.cat].items[task.item]}` : ''}`
            : tier === 1
              ? `Settings › ${ISC_CATS[openCat].name}`
              : catLabel(openCat, 0);
        ctx.font = `600 11px ${W7_MONO}`;
        w7Text(ctx, w10Fit(ctx, crumb, rw - 90), rx + 80, top + 24, `600 11px ${W7_MONO}`, tier >= 2 ? W7_TEAL : 'rgba(220,218,226,0.7)');
        const ih = Math.max(34, Math.min(54, (rh - 50 - gap * 2) / 3));
        const iw = (rw - 24 - gap) / 2;
        for (let k = 0; k < ISC_CATS[openCat].items.length; k += 1) {
          const ix = rx + 8 + (k % 2) * (iw + gap);
          const iy = top + 40 + Math.floor(k / 2) * (ih + gap);
          const isTarget = openCat === task.cat && k === task.item;
          const ihov = hover === 'item' && hoverN === k;
          w10Box(
            ctx,
            ix,
            iy,
            iw,
            ih,
            ihov ? NET_PANEL_2 : NET_BG,
            task.done && isTarget ? '#34d399' : xOn && isTarget ? 'rgba(52,211,153,0.6)' : NET_LINE,
            task.done && isTarget ? 2 : 1
          );
          ctx.font = `600 12px "Space Grotesk", sans-serif`;
          w7Text(ctx, w10Fit(ctx, ISC_CATS[openCat].items[k], iw - 16), ix + 8, iy + ih / 2 + 4, `600 12px "Space Grotesk", sans-serif`, '#ffffff');
          hits.push({ x: ix, y: iy, w: iw, h: ih, id: 'item', n: k });
        }
      }
      if (task.done) {
        w7Text(
          ctx,
          `✓ FOUND IN ${task.clicks} CLICKS · ${elapsed.toFixed(1)}s · OPTIMAL 2`,
          rx + rw / 2,
          top + rh - 10,
          `700 10px ${W7_MONO}`,
          '#34d399',
          'center'
        );
      } else if (flash.until > now) {
        w7Text(ctx, flash.text, rx + rw / 2, top + rh - 10, `700 11px ${W7_PIX}`, flash.col, 'center');
      }

      // ---- telemetry
      w7Text(
        ctx,
        `CLICKS ${task.clicks} / OPT 2   BACKTRACKS ${backtracks}   TASKS SOLVED ${solved}   SCENT ${tier === 0 ? 'NONE' : tier === 1 ? 'WEAK' : 'STRONG'}`,
        18,
        h - 14,
        `600 12px ${W7_MONO}`,
        'rgba(220,218,226,0.85)'
      );
      frame += 1;
      if (frame % 6 === 0) report(`CLICKS ${task.clicks}/2 · BACKTRACKS ${backtracks} · SOLVED ${solved}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 41: RECOGNITION OVER RECALL (type a memorised code vs click a visible recipe)
   ============================================================================ */
type RorIcon = 'arrow' | 'firearrow' | 'flask' | 'bomb' | 'lantern';
const ROR_ING: Record<string, { name: string; color: string }> = {
  WS: { name: 'Wood Shaft', color: '#b08968' },
  IC: { name: 'Ice Crystal', color: '#67e8f9' },
  FT: { name: 'Feather', color: '#e5e7eb' },
  RH: { name: 'Red Herb', color: '#f45b7a' },
  SW: { name: 'Spring Water', color: '#38bdf8' },
  GP: { name: 'Gunpowder', color: '#9ca3af' },
  AD: { name: 'Ash Dust', color: '#a8a29e' },
  MB: { name: 'Moon Bloom', color: '#c084fc' },
  LO: { name: 'Lamp Oil', color: '#f5b82e' },
};
const ROR_ING_KEYS = Object.keys(ROR_ING);
const ROR_RECIPES: { id: string; name: string; need: Record<string, number>; icon: RorIcon; color: string }[] = [
  { id: 'frost', name: 'Frost Arrow', need: { WS: 1, IC: 2, FT: 1 }, icon: 'arrow', color: '#67e8f9' },
  { id: 'elixir', name: 'Health Elixir', need: { RH: 2, SW: 1, MB: 1 }, icon: 'flask', color: '#f45b7a' },
  { id: 'smoke', name: 'Smoke Bomb', need: { GP: 1, AD: 2, SW: 1 }, icon: 'bomb', color: '#a8a29e' },
  { id: 'fire', name: 'Fire Arrow', need: { WS: 1, FT: 1, LO: 2 }, icon: 'firearrow', color: '#f5b82e' },
  { id: 'mana', name: 'Mana Draught', need: { MB: 2, SW: 2, IC: 1 }, icon: 'flask', color: '#c084fc' },
  { id: 'lantern', name: 'Ember Lantern', need: { LO: 1, AD: 1, GP: 1 }, icon: 'lantern', color: '#fb923c' },
];
const rorCode = (need: Record<string, number>) =>
  Object.entries(need)
    .map(([k, v]) => `${k}${v}`)
    .join('+');

const rorDrawIcon = (ctx: CanvasRenderingContext2D, kind: RorIcon, cx: number, cy: number, s: number, col: string) => {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 2;
  if (kind === 'arrow' || kind === 'firearrow') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, s * 0.5);
    ctx.lineTo(s * 0.4, -s * 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.5, -s * 0.5);
    ctx.lineTo(s * 0.12, -s * 0.38);
    ctx.lineTo(s * 0.38, -s * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, s * 0.5);
    ctx.lineTo(-s * 0.5, s * 0.2);
    ctx.moveTo(-s * 0.5, s * 0.5);
    ctx.lineTo(-s * 0.2, s * 0.5);
    ctx.moveTo(-s * 0.32, s * 0.32);
    ctx.lineTo(-s * 0.32, s * 0.08);
    ctx.moveTo(-s * 0.32, s * 0.32);
    ctx.lineTo(-s * 0.08, s * 0.32);
    ctx.stroke();
    if (kind === 'firearrow') {
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(s * 0.55, -s * 0.55);
      ctx.lineTo(s * 0.3, -s * 0.62);
      ctx.lineTo(s * 0.45, -s * 0.78);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(s * 0.5, -s * 0.2, 3, 3);
      ctx.fillRect(s * 0.2, -s * 0.56, 3, 3);
    }
  } else if (kind === 'flask') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.14, -s * 0.5);
    ctx.lineTo(-s * 0.14, -s * 0.18);
    ctx.lineTo(-s * 0.42, s * 0.42);
    ctx.lineTo(s * 0.42, s * 0.42);
    ctx.lineTo(s * 0.14, -s * 0.18);
    ctx.lineTo(s * 0.14, -s * 0.5);
    ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, s * 0.2);
    ctx.lineTo(-s * 0.42, s * 0.42);
    ctx.lineTo(s * 0.42, s * 0.42);
    ctx.lineTo(s * 0.3, s * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillRect(-s * 0.2, -s * 0.56, s * 0.4, 3);
  } else if (kind === 'bomb') {
    ctx.beginPath();
    ctx.arc(0, s * 0.12, s * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(s * 0.22, -s * 0.2);
    ctx.quadraticCurveTo(s * 0.4, -s * 0.5, s * 0.1, -s * 0.55);
    ctx.stroke();
    ctx.fillStyle = '#f5b82e';
    ctx.fillRect(s * 0.04, -s * 0.62, 6, 6);
  } else {
    ctx.strokeRect(-s * 0.26, -s * 0.2, s * 0.52, s * 0.62);
    ctx.beginPath();
    ctx.arc(0, -s * 0.2, s * 0.26, Math.PI, 0);
    ctx.stroke();
    ctx.fillRect(-s * 0.32, s * 0.42, s * 0.64, 3);
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#f5b82e';
    ctx.fillRect(-s * 0.14, -s * 0.02, s * 0.28, s * 0.32);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
};

const RecognitionLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scaf = params.hints ?? 100;
  const propsRef = useRef({ enabled, scaf, xray, onReadout });
  propsRef.current = { enabled, scaf, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    type Mode = 'recall' | 'recog';
    const stats: Record<Mode, { n: number; t: number; err: number }> = {
      recall: { n: 0, t: 0, err: 0 },
      recog: { n: 0, t: 0, err: 0 },
    };
    let order = 0;
    let orderStart = performance.now();
    let penalty = 0;
    let have: Record<string, number> = {};
    let input = '';
    let flash = { text: '', until: 0, col: '#f45b7a' };
    let nextAt = 0;
    let peekUntil = 0;
    let hits: W10Hit[] = [];
    let hover = '';
    let hoverN = -1;
    let curMode: Mode = 'recog';
    let lastRecipe = -1;

    const newOrder = (now: number) => {
      let r = 0;
      do {
        r = Math.floor(Math.random() * ROR_RECIPES.length);
      } while (r === lastRecipe);
      lastRecipe = r;
      order = r;
      orderStart = now;
      penalty = 0;
      input = '';
      nextAt = 0;
      peekUntil = 0;
      have = {};
      ROR_ING_KEYS.forEach((k) => {
        have[k] = Math.floor(Math.random() * 4);
      });
      Object.entries(ROR_RECIPES[r].need).forEach(([k, v]) => {
        have[k] = Math.max(have[k], v + Math.floor(Math.random() * 2));
      });
    };
    newOrder(performance.now());

    const succeed = (now: number) => {
      const el = (now - orderStart) / 1000 + penalty;
      const s = stats[curMode];
      s.n += 1;
      s.t += el;
      flash = { text: `CRAFTED ✓ ${ROR_RECIPES[order].name} · ${el.toFixed(1)}s`, until: now + 900, col: '#34d399' };
      nextAt = now + 900;
      soundEngine.playPresetSnap();
    };
    const fail = (now: number, text: string) => {
      stats[curMode].err += 1;
      flash = { text, until: now + 1100, col: '#f45b7a' };
      soundEngine.playKnobTick(0.25);
    };
    const consume = (rid: number) => {
      Object.entries(ROR_RECIPES[rid].need).forEach(([k, v]) => {
        have[k] = Math.max(0, have[k] - v);
      });
    };

    const submitCode = (now: number) => {
      const code = input.toUpperCase().replace(/[\s-]/g, '+');
      input = '';
      if (!code) return;
      const hit = ROR_RECIPES.findIndex((r) => rorCode(r.need) === code);
      if (hit === order) succeed(now);
      else if (hit >= 0) {
        consume(hit);
        fail(now, `WRONG ITEM CRAFTED: ${ROR_RECIPES[hit].name}`);
      } else fail(now, `UNKNOWN CODE "${code}"`);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (curMode !== 'recall' || nextAt > 0) return;
      if (e.code === 'Enter') {
        e.preventDefault();
        submitCode(performance.now());
      } else if (e.code === 'Backspace') {
        e.preventDefault();
        input = input.slice(0, -1);
      } else if (e.key.length === 1 && /[A-Za-z0-9+\-]/.test(e.key) && input.length < 24) {
        e.preventDefault();
        input += e.key.toUpperCase();
        soundEngine.playKnobTick(0.55);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const onClick = (id: string, n: number) => {
      const now = performance.now();
      if (nextAt > 0) return;
      if (id === 'peek') {
        peekUntil = now + 2000;
        penalty += 6;
        fail(now, 'MANUAL OPENED · +6s · RECALL FAILED');
        flash.until = now + 2000;
      } else if (id === 'craft') {
        const rec = ROR_RECIPES[n];
        const lacking = Object.entries(rec.need).some(([k, v]) => have[k] < v);
        if (lacking) {
          fail(now, `MISSING INGREDIENTS FOR ${rec.name.toUpperCase()}`);
        } else if (n === order) {
          succeed(now);
        } else {
          consume(n);
          fail(now, `WRONG ITEM CRAFTED: ${rec.name}`);
        }
      }
    };
    const detach = w10Pointer(
      canvas,
      () => hits,
      (id, n) => {
        hover = id;
        hoverN = n;
      },
      onClick
    );

    let rafId = 0;
    let frame = 0;
    const loop = (now: number) => {
      const { enabled: on, scaf: sc, xray: xOn, onReadout: report } = propsRef.current;
      const hint = on ? sc / 100 : 0;
      const mode: Mode = hint >= 0.2 ? 'recog' : 'recall';
      if (mode !== curMode) {
        curMode = mode;
        input = '';
      }
      if (nextAt > 0 && now >= nextAt) newOrder(now);
      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · RECOGNITION OVER RECALL',
        'ABILITY CRAFTING STATION',
        mode === 'recall' ? 'Recall the exact recipe code from memory.' : 'Scan the recipe book and click the match.'
      );
      hits = [];
      const rec = ROR_RECIPES[order];
      const x0 = 14;
      const W = w - 28;
      const elapsed = (now - orderStart) / 1000 + penalty;

      // ---- order bar
      const obY = 90;
      const obH = 40;
      w10Box(ctx, x0, obY, W, obH, NET_PANEL, nextAt > 0 ? '#34d399' : NET_LINE);
      w7Text(ctx, 'ORDER', x0 + 12, obY + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      w7Text(ctx, `Craft: ${rec.name}`, x0 + 12, obY + 34, `700 17px ${W7_HEAD}`, '#ffffff');
      w7Text(ctx, `${elapsed.toFixed(1)}s`, x0 + W - 12, obY + 28, `700 16px ${W7_MONO}`, elapsed > 12 ? '#f45b7a' : elapsed > 5 ? '#f5b82e' : 'rgba(220,218,226,0.85)', 'right');
      const modeCol = mode === 'recall' ? '#f45b7a' : '#34d399';
      w7Text(ctx, mode === 'recall' ? 'PURE RECALL' : 'RECOGNITION', x0 + W - 12, obY + 14, `700 8px ${W7_PIX}`, modeCol, 'right');

      let top = obY + obH + 10;
      // ---- X-Ray cognitive load strip
      if (xOn) {
        const sh = 62;
        w10Box(ctx, x0, top, W, sh, NET_BG, 'rgba(6,182,212,0.5)');
        const colW = (W - 20) / 2;
        const drawLoad = (cx: number, m: Mode) => {
          const act = mode === m;
          const col = m === 'recall' ? '#f45b7a' : '#34d399';
          ctx.globalAlpha = act ? 1 : 0.4;
          w7Text(
            ctx,
            m === 'recall' ? 'RECALL: Memory Retrieval' : 'RECOGNITION: Visual Scan',
            cx,
            top + 16,
            `700 11px ${W7_MONO}`,
            col
          );
          const pips = m === 'recall' ? 7 : 1;
          for (let i = 0; i < 7; i += 1) {
            ctx.fillStyle = i < pips ? col : NET_PANEL_2;
            ctx.fillRect(cx + i * 14, top + 24, 10, 8);
          }
          w7Text(ctx, 'working memory', cx + 7 * 14 + 4, top + 31, `500 8px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
          const s = stats[m];
          const avg = s.n > 0 ? (s.t / s.n).toFixed(1) : '—';
          w7Text(ctx, `AVG ${avg}s · ${s.err} ERR · ${s.n} CRAFTED`, cx, top + 50, `600 10px ${W7_MONO}`, 'rgba(220,218,226,0.85)');
          ctx.globalAlpha = 1;
        };
        drawLoad(x0 + 10, 'recall');
        drawLoad(x0 + 10 + colW, 'recog');
        top += sh + 10;
      }
      const bottom = h - 32;

      // ---- inventory column (right)
      const invW = Math.min(170, Math.floor(W * 0.24));
      const mainW = W - invW - 10;
      const ix = x0 + mainW + 10;
      w10Box(ctx, ix, top, invW, bottom - top, NET_PANEL, NET_LINE);
      w7Text(ctx, 'INVENTORY', ix + 10, top + 18, `700 9px ${W7_PIX}`, NET_CYAN);
      const rowH = Math.min(24, (bottom - top - 34) / ROR_ING_KEYS.length);
      ROR_ING_KEYS.forEach((k, i) => {
        const yy = top + 38 + i * rowH;
        ctx.fillStyle = ROR_ING[k].color;
        ctx.fillRect(ix + 10, yy - 8, 8, 8);
        ctx.font = `500 11px "Space Grotesk", sans-serif`;
        w7Text(ctx, w10Fit(ctx, ROR_ING[k].name, invW - 62), ix + 24, yy, `500 11px "Space Grotesk", sans-serif`, 'rgba(220,218,226,0.85)');
        w7Text(ctx, `×${have[k]}`, ix + invW - 10, yy, `700 11px ${W7_MONO}`, have[k] === 0 ? 'rgba(220,218,226,0.3)' : '#ffffff', 'right');
      });

      if (mode === 'recall') {
        // ---- bare command box
        const bh = 56;
        w10Box(ctx, x0, top, mainW, bh, NET_BG, nextAt > 0 ? '#34d399' : '#f45b7a', 2);
        w7Text(ctx, '> CRAFT', x0 + 12, top + 22, `700 9px ${W7_PIX}`, '#f45b7a');
        const caret = Math.floor(now / 450) % 2 === 0 ? '▌' : ' ';
        ctx.font = `700 18px ${W7_MONO}`;
        if (input.length === 0) {
          w7Text(
            ctx,
            w10Fit(ctx, 'Type exact recipe code, e.g. AB1+CD2+EF1', mainW - 28),
            x0 + 12,
            top + 44,
            `500 13px ${W7_MONO}`,
            'rgba(220,218,226,0.28)'
          );
        } else {
          w7Text(ctx, w10Fit(ctx, input + caret, mainW - 28), x0 + 12, top + 44, `700 18px ${W7_MONO}`, '#ffffff');
        }
        const hy = top + bh + 14;
        w7Text(ctx, 'ENTER to submit · BACKSPACE to edit · no recipe book, no icons, no hints.', x0 + 4, hy, `500 11px "Space Grotesk", sans-serif`, 'rgba(220,218,226,0.55)');
        // peek button
        const pw = 190;
        const pyy = hy + 14;
        w10Box(ctx, x0, pyy, pw, 28, hover === 'peek' ? NET_PANEL_2 : NET_BG, NET_LINE);
        w7Text(ctx, 'PEEK AT MANUAL  (+6s)', x0 + pw / 2, pyy + 18, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.7)', 'center');
        hits.push({ x: x0, y: pyy, w: pw, h: 28, id: 'peek', n: 0 });
        if (peekUntil > now) {
          w10Box(ctx, x0 + pw + 12, pyy, Math.min(300, mainW - pw - 12), 28, NET_PANEL, '#f5b82e');
          w7Text(ctx, `${rec.name}: ${rorCode(rec.need)}`, x0 + pw + 24, pyy + 18, `700 12px ${W7_MONO}`, '#f5b82e');
        }
        if (xOn) {
          w7Text(
            ctx,
            `CODE LENGTH ${rorCode(rec.need).length} chars · ${Object.keys(rec.need).length} ingredient tokens to retrieve · 0 cues on screen`,
            x0 + 4,
            pyy + 50,
            `500 10px ${W7_MONO}`,
            '#f45b7a'
          );
        }
      } else {
        // ---- recipe grid
        const cols = mainW > 560 ? 3 : 2;
        const rowsN = Math.ceil(ROR_RECIPES.length / cols);
        const gap = 8;
        const cw = (mainW - gap * (cols - 1)) / cols;
        const chh = Math.max(64, Math.min(150, (bottom - top - gap * (rowsN - 1)) / rowsN));
        ROR_RECIPES.forEach((r, i) => {
          const cx = x0 + (i % cols) * (cw + gap);
          const cy = top + Math.floor(i / cols) * (chh + gap);
          const hov = hover === 'craft' && hoverN === i;
          const isOrder = i === order;
          const canCraft = Object.entries(r.need).every(([k, v]) => have[k] >= v);
          w10Box(ctx, cx, cy, cw, chh, hov ? NET_PANEL_2 : NET_PANEL, xOn && isOrder ? '#34d399' : NET_LINE, xOn && isOrder ? 2 : 1);
          hits.push({ x: cx, y: cy, w: cw, h: chh, id: 'craft', n: i });
          let textX = cx + 10;
          if (hint >= 0.45) {
            w10Box(ctx, cx + 8, cy + 8, 40, 40, NET_BG, NET_LINE);
            rorDrawIcon(ctx, r.icon, cx + 28, cy + 28, 32, r.color);
            textX = cx + 56;
          }
          ctx.font = `700 13px ${W7_HEAD}`;
          w7Text(ctx, w10Fit(ctx, r.name, cx + cw - textX - 8), textX, cy + 24, `700 13px ${W7_HEAD}`, '#ffffff');
          if (hint >= 0.9) {
            w7Text(ctx, canCraft ? 'READY' : 'MISSING', textX, cy + 40, `700 8px ${W7_PIX}`, canCraft ? '#34d399' : '#f45b7a');
          }
          if (hint >= 0.7) {
            const entries = Object.entries(r.need);
            const lh = Math.min(17, (chh - 62) / entries.length);
            entries.forEach(([k, v], j) => {
              const yy = cy + 66 + j * lh;
              ctx.fillStyle = ROR_ING[k].color;
              ctx.fillRect(cx + 10, yy - 7, 7, 7);
              ctx.font = `500 10px "Space Grotesk", sans-serif`;
              if (hint >= 0.9) {
                const ok = have[k] >= v;
                w7Text(ctx, w10Fit(ctx, ROR_ING[k].name, cw - 100), cx + 22, yy, `500 10px "Space Grotesk", sans-serif`, 'rgba(220,218,226,0.85)');
                w7Text(ctx, `${have[k]} / ${v}`, cx + cw - 10, yy, `700 10px ${W7_MONO}`, ok ? '#34d399' : '#f45b7a', 'right');
              } else {
                w7Text(ctx, w10Fit(ctx, `${ROR_ING[k].name} ×${v}`, cw - 34), cx + 22, yy, `500 10px "Space Grotesk", sans-serif`, 'rgba(220,218,226,0.85)');
              }
            });
          }
          if (hint >= 0.9 && chh >= 100) {
            w7Text(ctx, 'HAVE / NEED', cx + cw - 10, cy + 40, `500 7px ${W7_MONO}`, 'rgba(220,218,226,0.4)', 'right');
          }
          if (xOn && isOrder) w7Text(ctx, 'TARGET', cx + cw - 8, cy + 16, `700 8px ${W7_PIX}`, '#34d399', 'right');
        });
        if (xOn) {
          w7Text(
            ctx,
            `${ROR_RECIPES.length} candidates visible · 0 codes to memorise · ${hint >= 0.9 ? 'full' : hint >= 0.7 ? 'partial' : hint >= 0.45 ? 'icons only' : 'names only'} scaffolding`,
            x0 + 4,
            bottom + 12,
            `500 10px ${W7_MONO}`,
            '#34d399'
          );
        }
      }

      if (flash.until > now) {
        w7Text(ctx, flash.text, x0 + mainW / 2, bottom - 4 - (mode === 'recog' && xOn ? 16 : 0), `700 12px ${W7_PIX}`, flash.col, 'center');
      }

      const cur = stats[mode];
      const avg = cur.n > 0 ? cur.t / cur.n : 0;
      w7Text(
        ctx,
        `AVG CRAFT TIME ${cur.n > 0 ? avg.toFixed(1) : '—'}s   ERRORS ${cur.err}   MODE ${mode === 'recall' ? 'RECALL' : 'RECOGNITION'}`,
        18,
        h - 14,
        `600 12px ${W7_MONO}`,
        mode === 'recall' ? '#f45b7a' : '#34d399'
      );
      frame += 1;
      if (frame % 6 === 0) report(`${cur.n > 0 ? avg.toFixed(1) : '—'}s AVG · ${cur.err} ERR · ${mode === 'recall' ? 'RECALL' : 'RECOGNITION'}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 42: WAYFINDING (identical corridors vs layered environmental cues)
   ============================================================================ */
const WFY_T = 56; // px per tile
const WFY_CW = 11; // maze cells
const WFY_CH = 8;
const WFY_W = WFY_CW * 2 + 1;
const WFY_H = WFY_CH * 2 + 1;
const WFY_M_PER_TILE = 4;
const WFY_VIS = 700; // px radius within which a tall landmark is readable
const WFY_DISTRICTS = [
  { name: 'AZURE', col: '#38bdf8' },
  { name: 'MAGENTA', col: '#e879f9' },
  { name: 'VERDANT', col: '#34d399' },
  { name: 'EMBER', col: '#fb923c' },
];
const WFY_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

interface WfyMaze {
  grid: Uint8Array; // 1 = wall
  dist: Int16Array; // path distance (tiles) to exit, -1 for walls
  start: { tx: number; ty: number };
  exit: { tx: number; ty: number };
  landmarks: { tx: number; ty: number; kind: number }[];
}
const wfyDistrict = (tx: number, ty: number) => (ty < WFY_H / 2 ? 0 : 2) + (tx < WFY_W / 2 ? 0 : 1);
const wfyBfs = (grid: Uint8Array, sx: number, sy: number): Int16Array => {
  const d = new Int16Array(WFY_W * WFY_H).fill(-1);
  const q: number[] = [sy * WFY_W + sx];
  d[sy * WFY_W + sx] = 0;
  for (let qi = 0; qi < q.length; qi += 1) {
    const cur = q[qi];
    const cx = cur % WFY_W;
    const cy = Math.floor(cur / WFY_W);
    for (const [dx, dy] of WFY_DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= WFY_W || ny >= WFY_H) continue;
      const ni = ny * WFY_W + nx;
      if (grid[ni] === 1 || d[ni] >= 0) continue;
      d[ni] = d[cur] + 1;
      q.push(ni);
    }
  }
  return d;
};
const wfyGenerate = (seed: number): WfyMaze => {
  const rnd = w10Rand(seed);
  const grid = new Uint8Array(WFY_W * WFY_H).fill(1);
  const seen = new Uint8Array(WFY_CW * WFY_CH);
  const stack: number[] = [0];
  seen[0] = 1;
  grid[1 * WFY_W + 1] = 0;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const cx = cur % WFY_CW;
    const cy = Math.floor(cur / WFY_CW);
    const opts: number[][] = [];
    for (const [dx, dy] of WFY_DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx >= 0 && ny >= 0 && nx < WFY_CW && ny < WFY_CH && !seen[ny * WFY_CW + nx]) opts.push([nx, ny, dx, dy]);
    }
    if (!opts.length) {
      stack.pop();
      continue;
    }
    const [nx, ny, dx, dy] = opts[Math.floor(rnd() * opts.length)];
    grid[(cy * 2 + 1 + dy) * WFY_W + (cx * 2 + 1 + dx)] = 0;
    grid[(ny * 2 + 1) * WFY_W + (nx * 2 + 1)] = 0;
    seen[ny * WFY_CW + nx] = 1;
    stack.push(ny * WFY_CW + nx);
  }
  // braid: knock out some interior walls so the maze has loops (the "walk in circles" trap)
  for (let ty = 1; ty < WFY_H - 1; ty += 1) {
    for (let tx = 1; tx < WFY_W - 1; tx += 1) {
      const wallBetween = (tx % 2 === 1) !== (ty % 2 === 1);
      if (wallBetween && grid[ty * WFY_W + tx] === 1 && rnd() < 0.13) grid[ty * WFY_W + tx] = 0;
    }
  }
  // start in a random cell, exit = farthest cell by path length
  const sx = 1 + 2 * Math.floor(rnd() * WFY_CW);
  const sy = 1 + 2 * Math.floor(rnd() * WFY_CH);
  const fromStart = wfyBfs(grid, sx, sy);
  let best = -1;
  let ex = sx;
  let ey = sy;
  for (let cy = 0; cy < WFY_CH; cy += 1) {
    for (let cx = 0; cx < WFY_CW; cx += 1) {
      const tx = cx * 2 + 1;
      const ty = cy * 2 + 1;
      const dv = fromStart[ty * WFY_W + tx];
      if (dv > best) {
        best = dv;
        ex = tx;
        ey = ty;
      }
    }
  }
  const dist = wfyBfs(grid, ex, ey);
  // one landmark per district: the junction cell closest to the district centre
  const landmarks: WfyMaze['landmarks'] = [];
  for (let d = 0; d < 4; d += 1) {
    const cxT = (d % 2 === 0 ? 0.25 : 0.75) * WFY_W;
    const cyT = (d < 2 ? 0.25 : 0.75) * WFY_H;
    let bs = Infinity;
    let bx = sx;
    let by = sy;
    for (let cy = 0; cy < WFY_CH; cy += 1) {
      for (let cx = 0; cx < WFY_CW; cx += 1) {
        const tx = cx * 2 + 1;
        const ty = cy * 2 + 1;
        if (wfyDistrict(tx, ty) !== d) continue;
        if ((tx === sx && ty === sy) || (tx === ex && ty === ey)) continue;
        let open = 0;
        for (const [dx, dy] of WFY_DIRS) if (grid[(ty + dy) * WFY_W + tx + dx] === 0) open += 1;
        const sc = Math.hypot(tx - cxT, ty - cyT) + (open >= 3 ? 0 : 3);
        if (sc < bs) {
          bs = sc;
          bx = tx;
          by = ty;
        }
      }
    }
    landmarks.push({ tx: bx, ty: by, kind: d });
  }
  return { grid, dist, start: { tx: sx, ty: sy }, exit: { tx: ex, ty: ey }, landmarks };
};

const WayfindingLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cues = params.cues ?? 100;
  const propsRef = useRef({ enabled, cues, xray, onReadout });
  propsRef.current = { enabled, cues, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const keys = attachNetKeys();
    let seed = 1000 + Math.floor(Math.random() * 9000);
    let maze = wfyGenerate(seed);
    const pos = { x: 0, y: 0 };
    const trail: { x: number; y: number }[] = [];
    let route: { x: number; y: number }[] = [];
    let marker: { x: number; y: number; t: number } | null = null;
    let traveled = 0;
    let pathLen = 0;
    let exits = 0;
    let banner = { text: '', until: 0 };
    let lastDirX = 1;
    let lastDirY = 0;
    let vp = { x: 0, y: 84, w: 100, h: 100 };
    let cam = { x: 0, y: 0 };

    const tileCenter = (tx: number, ty: number) => ({ x: (tx + 0.5) * WFY_T, y: (ty + 0.5) * WFY_T });
    const place = () => {
      const c = tileCenter(maze.start.tx, maze.start.ty);
      pos.x = c.x;
      pos.y = c.y;
      trail.length = 0;
      trail.push({ x: c.x, y: c.y });
      route = [];
      traveled = 0;
      pathLen = maze.dist[maze.start.ty * WFY_W + maze.start.tx] * WFY_T;
    };
    place();

    const wallAt = (tx: number, ty: number) => tx < 0 || ty < 0 || tx >= WFY_W || ty >= WFY_H || maze.grid[ty * WFY_W + tx] === 1;
    const R = 13;
    const blocked = (px: number, py: number) => {
      const x0 = Math.floor((px - R) / WFY_T);
      const x1 = Math.floor((px + R) / WFY_T);
      const y0 = Math.floor((py - R) / WFY_T);
      const y1 = Math.floor((py + R) / WFY_T);
      for (let ty = y0; ty <= y1; ty += 1) for (let tx = x0; tx <= x1; tx += 1) if (wallAt(tx, ty)) return true;
      return false;
    };

    const pathTo = (gx: number, gy: number) => {
      const sx = Math.floor(pos.x / WFY_T);
      const sy = Math.floor(pos.y / WFY_T);
      if (wallAt(gx, gy)) return [] as { x: number; y: number }[];
      const prev = new Int32Array(WFY_W * WFY_H).fill(-2);
      const q = [sy * WFY_W + sx];
      prev[sy * WFY_W + sx] = -1;
      for (let qi = 0; qi < q.length; qi += 1) {
        const cur = q[qi];
        if (cur === gy * WFY_W + gx) break;
        const cx = cur % WFY_W;
        const cy = Math.floor(cur / WFY_W);
        for (const [dx, dy] of WFY_DIRS) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (wallAt(nx, ny)) continue;
          const ni = ny * WFY_W + nx;
          if (prev[ni] !== -2) continue;
          prev[ni] = cur;
          q.push(ni);
        }
      }
      const out: { x: number; y: number }[] = [];
      let cur = gy * WFY_W + gx;
      if (prev[cur] === -2) return out;
      while (cur !== -1 && cur !== sy * WFY_W + sx) {
        out.push(tileCenter(cur % WFY_W, Math.floor(cur / WFY_W)));
        cur = prev[cur];
      }
      return out.reverse();
    };

    const onDown = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const sx = e.clientX - r.left;
      const sy = e.clientY - r.top;
      if (sy < vp.y || sy > vp.y + vp.h) return;
      const wx = sx - vp.x + cam.x;
      const wy = sy - vp.y + cam.y;
      const p = pathTo(Math.floor(wx / WFY_T), Math.floor(wy / WFY_T));
      if (p.length) {
        route = p;
        marker = { x: wx, y: wy, t: performance.now() };
        soundEngine.playKnobTick(0.6);
      }
    };
    canvas.style.cursor = 'crosshair';
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', onDown);

    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    let rafId = 0;
    let frame = 0;
    let last = performance.now();

    const drawStatue = (kind: number, x: number, y: number, col: string, a: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = a;
      // ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(6, 10, 20, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = NET_PANEL_2;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.fillRect(-18, 2, 36, 12);
      ctx.strokeRect(-18, 2, 36, 12);
      ctx.fillStyle = col;
      ctx.beginPath();
      if (kind === 0) {
        // obelisk
        ctx.moveTo(-8, 2);
        ctx.lineTo(-5, -34);
        ctx.lineTo(0, -44);
        ctx.lineTo(5, -34);
        ctx.lineTo(8, 2);
      } else if (kind === 1) {
        // ring
        ctx.arc(0, -18, 16, 0, Math.PI * 2);
        ctx.arc(0, -18, 8, 0, Math.PI * 2, true);
      } else if (kind === 2) {
        // diamond crystal
        ctx.moveTo(0, -46);
        ctx.lineTo(14, -22);
        ctx.lineTo(0, 0);
        ctx.lineTo(-14, -22);
      } else {
        // flame tower
        ctx.moveTo(-10, 2);
        ctx.lineTo(-10, -22);
        ctx.lineTo(-4, -22);
        ctx.lineTo(0, -46);
        ctx.lineTo(4, -22);
        ctx.lineTo(10, -22);
        ctx.lineTo(10, 2);
      }
      ctx.closePath();
      ctx.fill('evenodd');
      ctx.globalAlpha = 1;
      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: on, cues: cv, xray: xOn, onReadout: report } = propsRef.current;
      const c = on ? cv / 100 : 0;
      const aTrim = clamp(c / 0.3, 0, 1);
      const aChev = clamp((c - 0.25) / 0.35, 0, 1);
      const aLm = clamp((c - 0.4) / 0.3, 0, 1);
      const aBeacon = clamp((c - 0.55) / 0.4, 0, 1);

      // ---- movement
      const ax = keys.axis();
      let mx = ax.dx;
      let my = ax.dy;
      if (mx !== 0 || my !== 0) {
        route = [];
        const l = Math.hypot(mx, my);
        mx /= l;
        my /= l;
      } else if (route.length) {
        const tgt = route[0];
        const dxr = tgt.x - pos.x;
        const dyr = tgt.y - pos.y;
        const d = Math.hypot(dxr, dyr);
        if (d < 6) route.shift();
        else {
          mx = dxr / d;
          my = dyr / d;
        }
      }
      const speed = 210;
      if (mx !== 0 || my !== 0) {
        lastDirX = mx;
        lastDirY = my;
        const nx = pos.x + mx * speed * dt;
        const ny = pos.y + my * speed * dt;
        const ox = pos.x;
        const oy = pos.y;
        if (!blocked(nx, pos.y)) pos.x = nx;
        if (!blocked(pos.x, ny)) pos.y = ny;
        traveled += Math.hypot(pos.x - ox, pos.y - oy);
        const lt = trail[trail.length - 1];
        if (Math.hypot(pos.x - lt.x, pos.y - lt.y) > 10) {
          trail.push({ x: pos.x, y: pos.y });
          if (trail.length > 1800) trail.shift();
        }
      }

      // ---- exit check
      const exitC = tileCenter(maze.exit.tx, maze.exit.ty);
      if (Math.hypot(pos.x - exitC.x, pos.y - exitC.y) < WFY_T * 0.5) {
        exits += 1;
        const direct = Math.round((Math.min(1, pathLen / Math.max(traveled, 1)) * 100));
        banner = { text: `EXIT REACHED · ${direct}% DIRECT · NEW CITADEL`, until: now + 1800 };
        soundEngine.playPresetSnap();
        seed += 1;
        maze = wfyGenerate(seed);
        place();
      }

      // ---- canvas + viewport
      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · WAYFINDING',
        'CITADEL PLAZA — NO MINIMAP',
        'Reach the Citadel Exit. WASD / Arrows to walk, or click to auto-walk.'
      );
      vp = { x: 0, y: 84, w, h: Math.max(60, h - 84 - 26) };
      const WW = WFY_W * WFY_T;
      const WH = WFY_H * WFY_T;
      cam.x = WW <= vp.w ? (WW - vp.w) / 2 : clamp(pos.x - vp.w / 2, 0, WW - vp.w);
      cam.y = WH <= vp.h ? (WH - vp.h) / 2 : clamp(pos.y - vp.h / 2, 0, WH - vp.h);
      const sxOf = (x: number) => x - cam.x + vp.x;
      const syOf = (y: number) => y - cam.y + vp.y;

      ctx.save();
      ctx.beginPath();
      ctx.rect(vp.x, vp.y, vp.w, vp.h);
      ctx.clip();
      ctx.fillStyle = '#0d0d11';
      ctx.fillRect(vp.x, vp.y, vp.w, vp.h);

      const tx0 = Math.max(0, Math.floor(cam.x / WFY_T));
      const tx1 = Math.min(WFY_W - 1, Math.floor((cam.x + vp.w) / WFY_T));
      const ty0 = Math.max(0, Math.floor(cam.y / WFY_T));
      const ty1 = Math.min(WFY_H - 1, Math.floor((cam.y + vp.h) / WFY_T));
      for (let ty = ty0; ty <= ty1; ty += 1) {
        for (let tx = tx0; tx <= tx1; tx += 1) {
          const px = sxOf(tx * WFY_T);
          const py = syOf(ty * WFY_T);
          const dcol = WFY_DISTRICTS[wfyDistrict(tx, ty)].col;
          if (maze.grid[ty * WFY_W + tx] === 1) {
            ctx.fillStyle = '#2d2d35';
            ctx.fillRect(px, py, WFY_T, WFY_T);
            ctx.fillStyle = '#3a3a44';
            ctx.fillRect(px, py, WFY_T, 4);
            if (aTrim > 0) {
              ctx.globalAlpha = 0.85 * aTrim;
              ctx.strokeStyle = dcol;
              ctx.lineWidth = 3;
              ctx.strokeRect(px + 4.5, py + 4.5, WFY_T - 9, WFY_T - 9);
              ctx.fillStyle = dcol;
              ctx.fillRect(px, py, WFY_T, 4);
              ctx.globalAlpha = 1;
            }
          } else {
            ctx.fillStyle = '#18181d';
            ctx.fillRect(px, py, WFY_T, WFY_T);
            if (aTrim > 0) {
              ctx.globalAlpha = 0.11 * aTrim;
              ctx.fillStyle = dcol;
              ctx.fillRect(px, py, WFY_T, WFY_T);
              ctx.globalAlpha = 1;
            }
            ctx.strokeStyle = 'rgba(255,255,255,0.03)';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, WFY_T - 1, WFY_T - 1);
          }
        }
      }

      // ---- leading chevrons: follow the true downhill path from the player's tile
      const ptx = Math.floor(pos.x / WFY_T);
      const pty = Math.floor(pos.y / WFY_T);
      const chevrons: { x: number; y: number; dx: number; dy: number }[] = [];
      {
        let cx = ptx;
        let cy = pty;
        for (let i = 0; i < 10; i += 1) {
          const dcur = maze.dist[cy * WFY_W + cx];
          if (dcur <= 0) break;
          let bx = cx;
          let by = cy;
          for (const [dx, dy] of WFY_DIRS) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (wallAt(nx, ny)) continue;
            if (maze.dist[ny * WFY_W + nx] === dcur - 1) {
              bx = nx;
              by = ny;
              break;
            }
          }
          chevrons.push({ x: (cx + 0.5) * WFY_T, y: (cy + 0.5) * WFY_T, dx: bx - cx, dy: by - cy });
          cx = bx;
          cy = by;
        }
      }
      if (aChev > 0) {
        chevrons.forEach((ch, i) => {
          if (i === 0) return;
          const a = aChev * (1 - i / 11) * 0.9;
          ctx.save();
          ctx.translate(sxOf(ch.x), syOf(ch.y));
          ctx.rotate(Math.atan2(ch.dy, ch.dx));
          ctx.strokeStyle = `rgba(245,184,46,${a})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-7, -9);
          ctx.lineTo(5, 0);
          ctx.lineTo(-7, 9);
          ctx.stroke();
          ctx.restore();
        });
      }

      // ---- exit archway
      {
        const ex = sxOf(exitC.x);
        const ey = syOf(exitC.y);
        const dEx = Math.hypot(pos.x - exitC.x, pos.y - exitC.y);
        const nearA = clamp(1 - (dEx - WFY_T * 1.2) / (WFY_T * 2), 0, 1);
        const a = Math.max(aBeacon > 0 ? 1 : 0, nearA);
        if (a > 0) {
          ctx.globalAlpha = a;
          ctx.fillStyle = aBeacon > 0 ? 'rgba(245,184,46,0.35)' : 'rgba(220,218,226,0.14)';
          ctx.fillRect(ex - 20, ey - 20, 40, 40);
          ctx.strokeStyle = aBeacon > 0 ? '#f5b82e' : 'rgba(220,218,226,0.7)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(ex - 18, ey + 20);
          ctx.lineTo(ex - 18, ey - 4);
          ctx.arc(ex, ey - 4, 18, Math.PI, 0);
          ctx.lineTo(ex + 18, ey + 20);
          ctx.stroke();
          w7Text(ctx, 'EXIT', ex, ey + 14, `700 9px ${W7_PIX}`, aBeacon > 0 ? '#f5b82e' : 'rgba(220,218,226,0.8)', 'center');
          ctx.globalAlpha = 1;
        }
      }

      // ---- click marker
      if (marker && now - marker.t < 900) {
        const f = (now - marker.t) / 900;
        ctx.strokeStyle = `rgba(20,184,166,${1 - f})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sxOf(marker.x), syOf(marker.y), 6 + f * 14, 0, Math.PI * 2);
        ctx.stroke();
      }

      // ---- X-Ray: breadcrumb + sightlines (under the player)
      if (xOn) {
        // sightline fan
        const rays = 96;
        const maxR = 420;
        ctx.beginPath();
        for (let i = 0; i <= rays; i += 1) {
          const ang = (i / rays) * Math.PI * 2;
          const dx = Math.cos(ang);
          const dy = Math.sin(ang);
          let d = 0;
          while (d < maxR && !blocked2(pos.x + dx * d, pos.y + dy * d)) d += 7;
          const qx = sxOf(pos.x + dx * d);
          const qy = syOf(pos.y + dy * d);
          if (i === 0) ctx.moveTo(qx, qy);
          else ctx.lineTo(qx, qy);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(6,182,212,0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(6,182,212,0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // breadcrumb
        if (trail.length > 1) {
          ctx.beginPath();
          trail.forEach((p, i) => {
            if (i === 0) ctx.moveTo(sxOf(p.x), syOf(p.y));
            else ctx.lineTo(sxOf(p.x), syOf(p.y));
          });
          ctx.strokeStyle = 'rgba(245,184,46,0.85)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // ---- player
      {
        const px = sxOf(pos.x);
        const py = syOf(pos.y);
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(px - R + 2, py - R + 3, R * 2, R * 2);
        ctx.fillStyle = W7_TEAL;
        ctx.fillRect(px - R + 3, py - R + 3, R * 2 - 6, R * 2 - 6);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(px - R + 3, py - R + 3, R * 2 - 6, R * 2 - 6);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + lastDirX * 14, py + lastDirY * 14);
        ctx.stroke();
      }

      // ---- fog of darkness (only a pool of light around the player)
      {
        const px = sxOf(pos.x);
        const py = syOf(pos.y);
        const g = ctx.createRadialGradient(px, py, 90, px, py, 400);
        g.addColorStop(0, 'rgba(9,9,12,0)');
        g.addColorStop(1, 'rgba(9,9,12,0.93)');
        ctx.fillStyle = g;
        ctx.fillRect(vp.x, vp.y, vp.w, vp.h);
      }

      // ---- golden beacon pooling from the exit archway (punches through the fog)
      if (aBeacon > 0) {
        const ex = sxOf(exitC.x);
        const ey = syOf(exitC.y);
        const flick = 0.92 + 0.08 * Math.sin(now / 260);
        const rad = 620 * aBeacon * flick;
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(ex, ey, 10, ex, ey, rad);
        g.addColorStop(0, `rgba(245,184,46,${0.55 * aBeacon})`);
        g.addColorStop(0.35, `rgba(245,150,40,${0.22 * aBeacon})`);
        g.addColorStop(1, 'rgba(245,150,40,0)');
        ctx.fillStyle = g;
        ctx.fillRect(vp.x, vp.y, vp.w, vp.h);
        ctx.globalCompositeOperation = 'source-over';
      }

      // ---- landmarks (tall statues read over the walls)
      let activeLm = 0;
      if (aLm > 0) {
        maze.landmarks.forEach((lm) => {
          const lc = tileCenter(lm.tx, lm.ty);
          const d = Math.hypot(pos.x - lc.x, pos.y - lc.y);
          if (d > WFY_VIS) return;
          const sx = sxOf(lc.x);
          const sy = syOf(lc.y);
          if (sx < vp.x - 40 || sx > vp.x + vp.w + 40 || sy < vp.y - 60 || sy > vp.y + vp.h + 40) return;
          activeLm += 1;
          drawStatue(lm.kind, sx, sy, WFY_DISTRICTS[lm.kind].col, aLm * (0.6 + 0.4 * (1 - d / WFY_VIS)));
        });
      }

      // ---- X-Ray: landmark visibility cones + exit reach
      if (xOn) {
        maze.landmarks.forEach((lm) => {
          const lc = tileCenter(lm.tx, lm.ty);
          const d = Math.hypot(pos.x - lc.x, pos.y - lc.y);
          const col = WFY_DISTRICTS[lm.kind].col;
          const lx = sxOf(lc.x);
          const ly = syOf(lc.y);
          ctx.strokeStyle = col;
          ctx.globalAlpha = 0.35;
          ctx.setLineDash([5, 5]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(lx, ly, WFY_VIS, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
          if (d <= WFY_VIS) {
            const px = sxOf(pos.x);
            const py = syOf(pos.y);
            const ang = Math.atan2(ly - py, lx - px);
            const spread = 0.12;
            ctx.fillStyle = col;
            ctx.globalAlpha = aLm > 0 ? 0.16 : 0.06;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + Math.cos(ang - spread) * d, py + Math.sin(ang - spread) * d);
            ctx.lineTo(px + Math.cos(ang + spread) * d, py + Math.sin(ang + spread) * d);
            ctx.closePath();
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(lx, ly);
            ctx.stroke();
            w7Text(ctx, `${WFY_DISTRICTS[lm.kind].name} ${Math.round(d / WFY_T * WFY_M_PER_TILE)}m ${aLm > 0 ? 'VISIBLE' : 'NO STATUE'}`, lx, ly - 52, `700 9px ${W7_MONO}`, col, 'center');
          }
        });
        if (aBeacon > 0) {
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = 'rgba(245,184,46,0.6)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(sxOf(exitC.x), syOf(exitC.y), 620 * aBeacon, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.restore();

      // ---- HUD (pinned)
      if (banner.until > now) {
        const bw = Math.min(vp.w - 40, 420);
        w10Box(ctx, w / 2 - bw / 2, vp.y + 14, bw, 32, 'rgba(9,9,12,0.92)', '#f5b82e', 2);
        w7Text(ctx, banner.text, w / 2, vp.y + 35, `700 11px ${W7_PIX}`, '#f5b82e', 'center');
      }
      const distM = Math.max(0, maze.dist[pty * WFY_W + ptx]) * WFY_M_PER_TILE;
      const direct = Math.round(Math.min(1, pathLen / Math.max(traveled, 1)) * 100);
      w7Text(
        ctx,
        `EXITS ${exits}   DISTANCE TO EXIT ${distM} m   LANDMARKS ${activeLm}${xOn ? `   DIRECTNESS ${direct}%` : ''}`,
        18,
        h - 8,
        `600 12px ${W7_MONO}`,
        'rgba(220,218,226,0.85)'
      );
      frame += 1;
      if (frame % 6 === 0) report(`EXITS ${exits} · ${distM}m · LANDMARKS ${activeLm}`);
      rafId = requestAnimationFrame(loop);
    };

    // sightline probe uses the live maze
    const blocked2 = (px: number, py: number) => wallAt(Math.floor(px / WFY_T), Math.floor(py / WFY_T));

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      keys.detach();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.style.cursor = 'default';
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 43: IDEMPOTENCY (retried requests double-charge vs request-key replay)
   ============================================================================ */
const IDM_ONE_WAY = 520; // ms a packet spends on the wire, each direction
const IDM_TIMEOUT = 1350; // client retries if no ACK arrives within this
const IDM_MAX_ATTEMPTS = 5;
const IDM_START_GOLD = 500;

const IdempotencyLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rate = params.rate ?? 50;
  const propsRef = useRef({ enabled, rate, xray, onReadout });
  propsRef.current = { enabled, rate, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    type Action = 'buy' | 'claim';
    interface Receipt {
      ok: boolean;
      delta: number;
      balance: number;
      text: string;
    }
    interface Req {
      id: number;
      action: Action;
      key: string;
      sentAt: number;
      attempts: number;
      state: 'pending' | 'acked' | 'gaveup';
      execs: number;
      firstDelta: number;
    }
    interface Pkt {
      kind: 'req' | 'ack';
      reqId: number;
      t0: number;
      drop: boolean;
      dropAt: number;
      attempt: number;
      handled: boolean;
      receipt?: Receipt;
      replay: boolean;
    }
    interface KeyRow {
      key: string;
      action: Action;
      result: string;
      hits: number;
      lastHit: number;
    }
    interface LedgerRow {
      t: number;
      text: string;
      kind: 'ok' | 'dupe' | 'blocked' | 'reject';
    }
    interface Burst {
      t: number;
      frac: number;
      lane: 0 | 1;
      text: string;
      col: string;
    }

    let serverWallet = IDM_START_GOLD;
    let expected = IDM_START_GOLD;
    let clientWallet = IDM_START_GOLD;
    let swordsServer = 0;
    let swordsClient = 0;
    let nextId = 1;
    const reqs = new Map<number, Req>();
    let pkts: Pkt[] = [];
    const keyTable: KeyRow[] = [];
    const ledger: LedgerRow[] = [];
    let bursts: Burst[] = [];
    let blockedCount = 0;
    let doubleCharges = 0;
    let toast = { text: '', until: 0, col: '#34d399' };
    let hits: W10Hit[] = [];
    let hover = '';
    let modeOn = true;
    let rateNow = 0.5;
    let laneGeom = { x0: 0, x1: 0, y0: 0, y1: 0 };

    const hex4 = () => Math.floor(Math.random() * 0xffff).toString(16).padStart(4, '0');
    const label = (a: Action) => (a === 'buy' ? 'BUY SWORD' : 'CLAIM DAILY');
    const pushLedger = (text: string, kind: LedgerRow['kind'], now: number) => {
      ledger.unshift({ t: now, text, kind });
      if (ledger.length > 40) ledger.pop();
    };

    const sendReq = (rq: Req, now: number) => {
      rq.sentAt = now;
      rq.attempts += 1;
      const dropped = Math.random() < rateNow * 0.3;
      pkts.push({
        kind: 'req',
        reqId: rq.id,
        t0: now,
        drop: dropped,
        dropAt: 0.35 + Math.random() * 0.3,
        attempt: rq.attempts - 1,
        handled: false,
        replay: false,
      });
    };
    const sendAck = (rq: Req, receipt: Receipt, now: number, replay: boolean) => {
      pkts.push({
        kind: 'ack',
        reqId: rq.id,
        t0: now,
        drop: Math.random() < rateNow,
        dropAt: 0.35 + Math.random() * 0.3,
        attempt: rq.attempts - 1,
        handled: false,
        receipt,
        replay,
      });
    };
    const pendingCount = () => {
      let n = 0;
      reqs.forEach((r) => {
        if (r.state === 'pending') n += 1;
      });
      return n;
    };

    const execute = (rq: Req, now: number): Receipt => {
      rq.execs += 1;
      let delta = 0;
      let text = '';
      let ok = true;
      if (rq.action === 'buy') {
        if (serverWallet >= 100) {
          delta = -100;
          swordsServer += 1;
          text = 'Sword granted · -100g';
        } else {
          ok = false;
          text = 'Rejected · not enough gold';
        }
      } else {
        delta = 50;
        text = 'Daily reward · +50g';
      }
      serverWallet += delta;
      if (rq.execs === 1) {
        expected += delta;
        rq.firstDelta = delta;
        pushLedger(`#${rq.id} ${label(rq.action)} ${delta === 0 ? 'rejected' : `${delta > 0 ? '+' : ''}${delta}g`}`, ok ? 'ok' : 'reject', now);
      } else if (delta !== 0) {
        doubleCharges += 1;
        pushLedger(`#${rq.id} ${label(rq.action)} EXECUTED AGAIN ${delta > 0 ? '+' : ''}${delta}g (retry #${rq.execs - 1})`, 'dupe', now);
        bursts.push({ t: now, frac: 0.97, lane: 0, text: `DOUBLE ${delta > 0 ? '+' : ''}${delta}g`, col: '#f45b7a' });
        soundEngine.playHit(0.8, 0.5, false);
      } else {
        pushLedger(`#${rq.id} retry re-executed, rejected (no gold)`, 'reject', now);
      }
      return { ok, delta, balance: serverWallet, text };
    };

    const serverReceive = (pkt: Pkt, now: number) => {
      const rq = reqs.get(pkt.reqId);
      if (!rq) return;
      if (propsRef.current.enabled) {
        const row = keyTable.find((k) => k.key === rq.key);
        if (row) {
          row.hits += 1;
          row.lastHit = now;
          blockedCount += 1;
          pushLedger(`#${rq.id} ${rq.key} duplicate → replayed cached receipt`, 'blocked', now);
          bursts.push({ t: now, frac: 0.97, lane: 0, text: 'BLOCKED · REPLAY', col: NET_CYAN });
          soundEngine.playKnobTick(0.9);
          const cached: Receipt = { ok: true, delta: rq.firstDelta, balance: serverWallet, text: `${row.result} (cached)` };
          sendAck(rq, cached, now, true);
          return;
        }
        const receipt = execute(rq, now);
        keyTable.unshift({ key: rq.key, action: rq.action, result: receipt.text, hits: 0, lastHit: 0 });
        if (keyTable.length > 30) keyTable.pop();
        sendAck(rq, receipt, now, false);
      } else {
        const receipt = execute(rq, now);
        sendAck(rq, receipt, now, false);
      }
    };

    const clientReceive = (pkt: Pkt, now: number) => {
      const rq = reqs.get(pkt.reqId);
      if (!rq || !pkt.receipt) return;
      if (rq.state === 'acked') return;
      rq.state = 'acked';
      clientWallet = pkt.receipt.balance;
      if (rq.action === 'buy' && pkt.receipt.delta < 0) swordsClient += 1;
      toast = {
        text: `${label(rq.action)} → ${pkt.receipt.text}`,
        until: now + 1600,
        col: pkt.receipt.ok ? '#34d399' : '#f5b82e',
      };
    };

    const act = (a: Action, now: number) => {
      if (pendingCount() >= 6) return;
      const rq: Req = {
        id: nextId,
        action: a,
        key: `req_${hex4()}`,
        sentAt: now,
        attempts: 0,
        state: 'pending',
        execs: 0,
        firstDelta: 0,
      };
      nextId += 1;
      reqs.set(rq.id, rq);
      if (reqs.size > 24) {
        const firstKey = reqs.keys().next().value;
        if (firstKey !== undefined && reqs.get(firstKey)?.state !== 'pending') reqs.delete(firstKey);
      }
      sendReq(rq, now);
      soundEngine.playKnobTick(0.7);
    };
    const resetShop = () => {
      serverWallet = IDM_START_GOLD;
      expected = IDM_START_GOLD;
      clientWallet = IDM_START_GOLD;
      swordsServer = 0;
      swordsClient = 0;
      keyTable.length = 0;
      ledger.length = 0;
      pkts = [];
      bursts = [];
      reqs.forEach((r) => {
        if (r.state === 'pending') r.state = 'gaveup';
      });
      soundEngine.playPresetSnap();
    };

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        const now = performance.now();
        if (id === 'buy') act('buy', now);
        else if (id === 'claim') act('claim', now);
        else if (id === 'reset') resetShop();
      }
    );

    let rafId = 0;
    let frame = 0;
    const loop = (now: number) => {
      const { enabled: on, rate: rt, xray: xOn, onReadout: report } = propsRef.current;
      modeOn = on;
      rateNow = rt / 100;

      // ---- simulate
      const survivors: Pkt[] = [];
      pkts.forEach((p) => {
        const f = (now - p.t0) / IDM_ONE_WAY;
        if (p.drop && f >= p.dropAt) {
          bursts.push({ t: now, frac: p.kind === 'req' ? p.dropAt : 1 - p.dropAt, lane: p.kind === 'req' ? 0 : 1, text: '✗ LOST', col: '#6b7280' });
          return;
        }
        if (f >= 1) {
          if (p.kind === 'req') serverReceive(p, now);
          else clientReceive(p, now);
          return;
        }
        survivors.push(p);
      });
      pkts = survivors;
      reqs.forEach((rq) => {
        if (rq.state === 'pending' && now - rq.sentAt > IDM_TIMEOUT) {
          if (rq.attempts >= IDM_MAX_ATTEMPTS) rq.state = 'gaveup';
          else sendReq(rq, now);
        }
      });
      bursts = bursts.filter((b) => now - b.t < 900);

      // ---- draw
      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · IDEMPOTENCY',
        'FLAKY-NETWORK IN-GAME SHOP',
        on ? 'Every request carries an Idempotency-Key — retries are replayed, not re-run.' : 'Dropped ACKs make the client retry — and the server runs it again.'
      );
      hits = [];
      const x0 = 14;
      const W = w - 28;
      const topY = 90;
      const bandH = Math.max(190, Math.min(240, h * 0.4));
      const gap = 10;
      const cW = Math.floor(W * 0.3);
      const lnW = Math.floor(W * 0.3) - gap * 2;
      const sW = W - cW - lnW - gap * 2;
      const cX = x0;
      const lnX = cX + cW + gap;
      const sX = lnX + lnW + gap;

      // CLIENT CARD
      w10Box(ctx, cX, topY, cW, bandH, NET_PANEL, NET_LINE);
      w7Text(ctx, 'PLAYER · SHOP UI', cX + 10, topY + 18, `700 9px ${W7_PIX}`, NET_CYAN);
      const rbw = 78;
      w10Box(ctx, cX + cW - rbw - 8, topY + 7, rbw, 18, hover === 'reset' ? NET_PANEL_2 : NET_BG, NET_LINE);
      w7Text(ctx, 'RESET SHOP', cX + cW - rbw / 2 - 8, topY + 19, `700 7px ${W7_PIX}`, 'rgba(220,218,226,0.65)', 'center');
      hits.push({ x: cX + cW - rbw - 8, y: topY + 7, w: rbw, h: 18, id: 'reset', n: 0 });
      w7Text(ctx, `${clientWallet}g`, cX + 10, topY + 56, `700 30px ${W7_HEAD}`, '#f5b82e');
      w7Text(ctx, `WALLET · SWORDS ×${swordsClient}`, cX + 10, topY + 72, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
      const bw = cW - 20;
      const bh = 32;
      const b1y = topY + 84;
      const b2y = b1y + bh + 8;
      const pend = pendingCount();
      [
        { id: 'buy', y: b1y, text: 'BUY SWORD (-100g)', col: NET_CYAN },
        { id: 'claim', y: b2y, text: 'CLAIM DAILY (+50g)', col: '#34d399' },
      ].forEach((b) => {
        w10Box(ctx, cX + 10, b.y, bw, bh, hover === b.id ? NET_PANEL_2 : NET_BG, b.col, 2);
        w7Text(ctx, b.text, cX + 10 + bw / 2, b.y + 21, `700 10px ${W7_PIX}`, b.col, 'center');
        hits.push({ x: cX + 10, y: b.y, w: bw, h: bh, id: b.id, n: 0 });
      });
      w7Text(ctx, pend > 0 ? `${pend} REQUEST${pend > 1 ? 'S' : ''} IN FLIGHT…` : 'IDLE', cX + 10, b2y + bh + 18, `600 9px ${W7_MONO}`, pend > 0 ? '#f5b82e' : 'rgba(220,218,226,0.4)');
      if (toast.until > now) {
        ctx.font = `600 10px ${W7_MONO}`;
        w7Text(ctx, w10Fit(ctx, toast.text, cW - 20), cX + 10, topY + bandH - 8, `600 10px ${W7_MONO}`, toast.col);
      }

      // NETWORK LANE
      w10Box(ctx, lnX, topY, lnW, bandH, NET_BG, NET_LINE);
      w7Text(ctx, 'FLAKY NETWORK', lnX + lnW / 2, topY + 18, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.6)', 'center');
      const L0 = lnX + 14;
      const L1 = lnX + lnW - 14;
      const laneY0 = topY + bandH * 0.4;
      const laneY1 = topY + bandH * 0.72;
      laneGeom = { x0: L0, x1: L1, y0: laneY0, y1: laneY1 };
      [laneY0, laneY1].forEach((ly, i) => {
        ctx.strokeStyle = NET_LINE;
        ctx.setLineDash([4, 5]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(L0, ly);
        ctx.lineTo(L1, ly);
        ctx.stroke();
        ctx.setLineDash([]);
        w7Text(ctx, i === 0 ? 'REQUEST →' : '← ACK', i === 0 ? L0 : L1, ly + (i === 0 ? -34 : 22), `600 8px ${W7_MONO}`, 'rgba(220,218,226,0.35)', i === 0 ? 'left' : 'right');
      });
      pkts.forEach((p) => {
        const f = clamp01((now - p.t0) / IDM_ONE_WAY);
        const isReq = p.kind === 'req';
        const x = isReq ? L0 + f * (L1 - L0) : L1 - f * (L1 - L0);
        const y = isReq ? laneY0 : laneY1;
        const rq = reqs.get(p.reqId);
        const retry = isReq && p.attempt > 0;
        const col = !isReq ? (p.replay ? NET_CYAN : '#34d399') : retry ? '#f5b82e' : '#e5e7eb';
        ctx.fillStyle = col;
        ctx.fillRect(x - 6, y - 6, 12, 12);
        ctx.font = `600 8px ${W7_MONO}`;
        const tag = isReq
          ? `${retry ? `RETRY ${p.attempt} ` : ''}${modeOn && rq ? rq.key : label(rq?.action ?? 'buy').split(' ')[0]}`
          : p.replay
            ? 'ACK (cached)'
            : 'ACK';
        w7Text(ctx, tag, x, y + (isReq ? 20 : -12), `600 8px ${W7_MONO}`, col, 'center');
      });
      bursts.forEach((b) => {
        const a = 1 - (now - b.t) / 900;
        const x = laneGeom.x0 + b.frac * (laneGeom.x1 - laneGeom.x0);
        const y = (b.lane === 0 ? laneGeom.y0 : laneGeom.y1) - 16 - (1 - a) * 18;
        ctx.globalAlpha = Math.max(0, a);
        w7Text(ctx, b.text, Math.min(Math.max(x, lnX + 40), lnX + lnW - 40), y, `700 9px ${W7_MONO}`, b.col, 'center');
        ctx.globalAlpha = 1;
      });
      w7Text(ctx, `ACK DROP ${Math.round(rateNow * 100)}% · REQ DROP ${Math.round(rateNow * 30)}%`, lnX + lnW / 2, topY + bandH - 10, `600 8px ${W7_MONO}`, 'rgba(220,218,226,0.45)', 'center');

      // SERVER CARD
      const exact = serverWallet === expected;
      w10Box(ctx, sX, topY, sW, bandH, NET_PANEL, exact ? NET_LINE : '#f45b7a', exact ? 1 : 2);
      w7Text(ctx, 'SERVER · AUTHORITATIVE', sX + 10, topY + 18, `700 9px ${W7_PIX}`, NET_CYAN);
      w7Text(ctx, on ? 'IDEMPOTENCY-KEY: ON' : 'IDEMPOTENCY-KEY: OFF', sX + sW - 10, topY + 18, `700 8px ${W7_PIX}`, on ? NET_CYAN : '#f45b7a', 'right');
      w7Text(ctx, `${serverWallet}g`, sX + 10, topY + 56, `700 30px ${W7_HEAD}`, exact ? '#ffffff' : '#f45b7a');
      w7Text(ctx, `WALLET · SWORDS GRANTED ×${swordsServer}`, sX + 10, topY + 72, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
      w10Box(ctx, sX + 10, topY + 84, sW - 20, 32, NET_BG, exact ? '#34d399' : '#f45b7a', 2);
      w7Text(ctx, `INTEGRITY: ${exact ? 'EXACT' : 'CORRUPTED'}`, sX + sW / 2, topY + 105, `700 11px ${W7_PIX}`, exact ? '#34d399' : '#f45b7a', 'center');
      w7Text(
        ctx,
        exact ? 'wallet matches what the player actually asked for' : `should be ${expected}g — off by ${serverWallet - expected > 0 ? '+' : ''}${serverWallet - expected}g`,
        sX + 10,
        topY + 134,
        `500 10px ${W7_MONO}`,
        exact ? 'rgba(220,218,226,0.5)' : '#f45b7a'
      );
      w7Text(ctx, `DUPLICATES BLOCKED ${blockedCount}`, sX + 10, topY + 156, `700 10px ${W7_MONO}`, NET_CYAN);
      w7Text(ctx, `DOUBLE-CHARGES ${doubleCharges}`, sX + 10, topY + 174, `700 10px ${W7_MONO}`, doubleCharges > 0 ? '#f45b7a' : 'rgba(220,218,226,0.5)');
      if (xOn) w7Text(ctx, `expected ${expected}g`, sX + sW - 10, topY + 174, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)', 'right');

      // BOTTOM BAND: ledger (+ key table in X-Ray)
      const by = topY + bandH + gap;
      const bhh = h - 32 - by;
      const ledW = xOn ? Math.floor(W * 0.46) : W;
      w10Box(ctx, x0, by, ledW, bhh, NET_PANEL, NET_LINE);
      w7Text(ctx, 'SERVER LEDGER', x0 + 10, by + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      const rowH = 15;
      const maxRows = Math.max(0, Math.floor((bhh - 28) / rowH));
      ctx.font = `500 10px ${W7_MONO}`;
      for (let i = 0; i < Math.min(maxRows, ledger.length); i += 1) {
        const e = ledger[i];
        const col = e.kind === 'dupe' ? '#f45b7a' : e.kind === 'blocked' ? NET_CYAN : e.kind === 'reject' ? '#f5b82e' : 'rgba(220,218,226,0.8)';
        w7Text(ctx, w10Fit(ctx, e.text, ledW - 20), x0 + 10, by + 34 + i * rowH, `500 10px ${W7_MONO}`, col);
      }
      if (ledger.length === 0) w7Text(ctx, 'Press BUY SWORD or CLAIM DAILY…', x0 + 10, by + 34, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.35)');

      if (xOn) {
        const kx = x0 + ledW + gap;
        const kw = W - ledW - gap;
        w10Box(ctx, kx, by, kw, bhh, NET_BG, 'rgba(6,182,212,0.5)');
        w7Text(ctx, 'IDEMPOTENCY KEY TABLE', kx + 10, by + 16, `700 9px ${W7_PIX}`, NET_CYAN);
        const c1 = kx + 10;
        const c2 = kx + Math.floor(kw * 0.27);
        const c3 = kx + Math.floor(kw * 0.5);
        w7Text(ctx, 'KEY', c1, by + 32, `700 8px ${W7_MONO}`, 'rgba(220,218,226,0.45)');
        w7Text(ctx, 'STATUS', c2, by + 32, `700 8px ${W7_MONO}`, 'rgba(220,218,226,0.45)');
        w7Text(ctx, 'CACHED RESULT', c3, by + 32, `700 8px ${W7_MONO}`, 'rgba(220,218,226,0.45)');
        if (!on) {
          w7Text(ctx, 'NO KEY STORE — server is stateless;', kx + 10, by + 54, `600 10px ${W7_MONO}`, '#f45b7a');
          w7Text(ctx, 'every retry looks like a brand-new request.', kx + 10, by + 70, `600 10px ${W7_MONO}`, '#f45b7a');
        } else {
          const krows = Math.max(0, Math.floor((bhh - 48) / rowH));
          for (let i = 0; i < Math.min(krows, keyTable.length); i += 1) {
            const k = keyTable[i];
            const flashHit = k.lastHit > 0 && now - k.lastHit < 700;
            const yy = by + 48 + i * rowH;
            if (flashHit) {
              ctx.fillStyle = 'rgba(6,182,212,0.18)';
              ctx.fillRect(kx + 4, yy - 11, kw - 8, rowH);
            }
            w7Text(ctx, k.key, c1, yy, `600 10px ${W7_MONO}`, NET_CYAN);
            w7Text(ctx, k.hits > 0 ? `REPLAYED ×${k.hits}` : 'DONE', c2, yy, `700 10px ${W7_MONO}`, k.hits > 0 ? NET_CYAN : '#34d399');
            ctx.font = `500 10px ${W7_MONO}`;
            w7Text(ctx, w10Fit(ctx, k.result, kx + kw - c3 - 8), c3, yy, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.75)');
          }
          if (keyTable.length === 0) w7Text(ctx, 'empty — no requests seen yet', kx + 10, by + 54, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.35)');
        }
      }

      w7Text(
        ctx,
        `DUPLICATES BLOCKED ${blockedCount}   DOUBLE-CHARGES ${doubleCharges}   WALLET INTEGRITY ${exact ? 'EXACT' : 'CORRUPTED'}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        exact ? '#34d399' : '#f45b7a'
      );
      frame += 1;
      if (frame % 6 === 0) report(`BLOCKED ${blockedCount} · DOUBLE-CHARGES ${doubleCharges} · ${exact ? 'EXACT' : 'CORRUPTED'}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   WAVE 11 (Consistency, Mental Model, Localization, Cheat Resistance)
   ============================================================================ */

/* ----------------------------------------------------------------------------
   LAB 44: CONSISTENCY / STANDARDS (same Confirm/Cancel pattern on every screen)
   ---------------------------------------------------------------------------- */
const CS_ACCENT = '#14B8A6';
const CS_GREY = '#6b7280';
interface CsScreen {
  name: string;
  task: string;
  item: string;
  sub: string;
  label: string;
  side: 'L' | 'R';
  color: string;
  icon: string;
  key: string;
  cancelKey: string;
  cancelColor: string;
  cancelIcon: string;
  cancelSolid: boolean;
  gap: number;
  btnH: number;
}
/** The "design system" values every screen converges on as Pattern Consistency rises. */
const CS_CANON = { side: 'R' as const, color: CS_ACCENT, icon: '✓', key: 'Enter', cancelKey: 'Esc', cancelColor: CS_GREY, cancelIcon: '×', gap: 10, btnH: 34 };
/** Each screen drifted on its own: different sides, color roles, icons and shortcut keys. */
const CS_SCREENS: CsScreen[] = [
  { name: 'Inventory', task: 'EQUIP IRON SWORD', item: 'Iron Sword', sub: '+12 ATK · Rare weapon', label: 'EQUIP', side: 'R', color: W7_GREEN, icon: '✓', key: 'Space', cancelKey: 'Esc', cancelColor: CS_GREY, cancelIcon: '×', cancelSolid: false, gap: 8, btnH: 30 },
  { name: 'Shop', task: 'BUY HEALTH POTION', item: 'Health Potion', sub: '50g · Restores 40 HP', label: 'BUY', side: 'L', color: W7_RED, icon: '✓', key: 'Y', cancelKey: 'Space', cancelColor: W7_GREEN, cancelIcon: '×', cancelSolid: true, gap: 22, btnH: 38 },
  { name: 'Settings', task: 'CONFIRM & SAVE', item: 'Apply Changes', sub: 'Graphics · Audio · Controls', label: 'CONFIRM & SAVE', side: 'L', color: CS_GREY, icon: '×', key: 'S', cancelKey: 'Enter', cancelColor: W7_RED, cancelIcon: '✓', cancelSolid: false, gap: 4, btnH: 26 },
];
const CS_CODE: Record<string, string> = { Enter: 'Enter', Esc: 'Escape', Space: 'Space', Y: 'KeyY', S: 'KeyS' };
/** Effective per-screen spec: attributes lock to the design-system value one by one as consistency grows. */
const csEff = (i: number, c: number) => {
  const b = CS_SCREENS[i];
  const icon = c >= 0.2;
  const key = c >= 0.4;
  const color = c >= 0.6;
  const spacing = c >= 0.6;
  const pos = c >= 0.8;
  return {
    side: pos ? CS_CANON.side : b.side,
    color: color ? CS_CANON.color : b.color,
    icon: icon ? CS_CANON.icon : b.icon,
    key: key ? CS_CANON.key : b.key,
    cancelKey: key ? CS_CANON.cancelKey : b.cancelKey,
    cancelColor: color ? CS_CANON.cancelColor : b.cancelColor,
    cancelIcon: icon ? CS_CANON.cancelIcon : b.cancelIcon,
    cancelSolid: color ? false : b.cancelSolid,
    gap: spacing ? CS_CANON.gap : b.gap,
    btnH: spacing ? CS_CANON.btnH : b.btnH,
    label: b.label,
  };
};

const ConsistencyLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const c = enabled ? (params.pattern ?? 100) / 100 : 0;
  const propsRef = useRef({ c, xray, onReadout });
  propsRef.current = { c, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rng = w10Rand(4401);
    let screenIdx = 0;
    let taskStart = performance.now();
    let phase: 'wait' | 'done' = 'wait';
    let doneUntil = 0;
    let misclicks = 0;
    const times: number[] = [];
    let tasksDone = 0;
    let toast = { text: '', until: 0, col: W7_GREEN };
    let flash = { id: '', screen: -1, until: 0, col: W7_RED };
    let auto = true;
    let plan: { at: number; id: 'confirm' | 'cancel' }[] = [];
    let habit = { side: 'R' as 'L' | 'R', color: CS_ACCENT, icon: '✓' };
    let hits: W10Hit[] = [];
    let hover = '';

    const planBot = (now: number) => {
      const { c: cc } = propsRef.current;
      const sp = csEff(screenIdx, cc);
      const posMis = sp.side !== habit.side;
      const colMis = sp.color !== habit.color;
      const icoMis = sp.icon !== habit.icon;
      const base = 360 + rng() * 120;
      const search = (posMis ? 280 : 0) + (colMis ? 150 : 0) + (icoMis ? 90 : 0);
      plan = [];
      if (posMis && rng() < 0.7) {
        plan.push({ at: now + base, id: 'cancel' });
        plan.push({ at: now + base + 520 + rng() * 120, id: 'confirm' });
      } else {
        plan.push({ at: now + base + search, id: 'confirm' });
      }
    };

    const doClick = (id: 'confirm' | 'cancel', now: number) => {
      if (phase !== 'wait') return;
      const { c: cc } = propsRef.current;
      const sp = csEff(screenIdx, cc);
      if (id === 'confirm') {
        const ms = now - taskStart;
        times.push(ms);
        if (times.length > 12) times.shift();
        tasksDone += 1;
        habit = { side: sp.side, color: sp.color, icon: sp.icon };
        phase = 'done';
        doneUntil = now + 480;
        plan = [];
        toast = { text: `${CS_SCREENS[screenIdx].label} ✓  ${Math.round(ms)} ms`, until: now + 900, col: W7_GREEN };
        flash = { id: 'confirm', screen: screenIdx, until: now + 300, col: W7_GREEN };
        soundEngine.playPresetSnap();
      } else {
        misclicks += 1;
        toast = { text: 'MIS-CLICK — that was CANCEL, task not done', until: now + 1100, col: W7_RED };
        flash = { id: 'cancel', screen: screenIdx, until: now + 350, col: W7_RED };
        soundEngine.playHit(0.8, 0.5, false);
      }
    };

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        const now = performance.now();
        if (id === 'auto') {
          auto = !auto;
          if (auto && phase === 'wait') planBot(now);
          else plan = [];
          soundEngine.playKnobTick(0.6);
          return;
        }
        if (id === 'confirm' || id === 'cancel') {
          if (auto) {
            auto = false;
            plan = [];
          }
          doClick(id, now);
        }
      }
    );

    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'wait') return;
      const sp = csEff(screenIdx, propsRef.current.c);
      let id: 'confirm' | 'cancel' | null = null;
      if (e.code === CS_CODE[sp.key]) id = 'confirm';
      else if (e.code === CS_CODE[sp.cancelKey]) id = 'cancel';
      if (!id) return;
      e.preventDefault();
      if (auto) {
        auto = false;
        plan = [];
      }
      doClick(id, performance.now());
    };
    window.addEventListener('keydown', onKey);

    planBot(performance.now());

    let rafId = 0;
    let frame = 0;
    const loop = (now: number) => {
      const { c: cc, xray: xOn, onReadout: report } = propsRef.current;

      // ---- simulate
      if (phase === 'done' && now >= doneUntil) {
        screenIdx = (screenIdx + 1) % 3;
        taskStart = now;
        phase = 'wait';
        if (auto) planBot(now);
      }
      if (phase === 'wait' && auto) {
        while (plan.length > 0 && plan[0].at <= now) doClick(plan.shift()!.id, now);
      }

      // parity score = share of (position, color, icon, key) values that match the design system
      let matches = 0;
      for (let i = 0; i < 3; i += 1) {
        const sp = csEff(i, cc);
        if (sp.side === CS_CANON.side) matches += 1;
        if (sp.color === CS_CANON.color) matches += 1;
        if (sp.icon === CS_CANON.icon) matches += 1;
        if (sp.key === CS_CANON.key) matches += 1;
      }
      const parity = Math.round((matches / 12) * 100);
      const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;

      // ---- draw
      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · CONSISTENCY / STANDARDS',
        'GAME MENU FLOW · INVENTORY → SHOP → SETTINGS',
        cc >= 0.8 ? 'One design system: Confirm is always right, in the accent, with ✓ and Enter.' : 'Every screen invents its own Confirm — find it fast, or mis-click Cancel.'
      );
      hits = [];
      const x0 = 14;
      const W = w - 28;
      const gap = 12;
      const cw = Math.floor((W - gap * 2) / 3);
      const topY = 90;
      const ch = Math.max(150, Math.min(205, h * 0.34));
      const canonBtnW = (cw - 24 - CS_CANON.gap) / 2;
      const canonX = CS_CANON.side === 'R' ? 12 + canonBtnW + CS_CANON.gap + canonBtnW / 2 : 12 + canonBtnW / 2;
      const centers: { x: number; y: number }[] = [];

      for (let i = 0; i < 3; i += 1) {
        const sp = csEff(i, cc);
        const b = CS_SCREENS[i];
        const cx = x0 + i * (cw + gap);
        const cy = topY;
        const active = i === screenIdx;
        ctx.globalAlpha = active ? 1 : 0.5;
        w10Box(ctx, cx, cy, cw, ch, NET_PANEL, active ? CS_ACCENT : NET_LINE, active ? 2 : 1);
        ctx.fillStyle = NET_PANEL_2;
        ctx.fillRect(cx + 1, cy + 1, cw - 2, 22);
        w7Text(ctx, `${i + 1}/3  ${b.name.toUpperCase()}`, cx + 10, cy + 16, `700 9px ${W7_PIX}`, active ? CS_ACCENT : 'rgba(220,218,226,0.6)');
        ctx.font = `700 14px ${W7_HEAD}`;
        w7Text(ctx, w10Fit(ctx, b.task, cw - 24), cx + 12, cy + 48, `700 14px ${W7_HEAD}`, '#ffffff');
        ctx.font = `500 10px ${W7_MONO}`;
        w7Text(ctx, w10Fit(ctx, b.sub, cw - 24), cx + 12, cy + 66, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.6)');
        if (active) {
          const el = phase === 'wait' ? now - taskStart : times.length ? times[times.length - 1] : 0;
          w7Text(ctx, `⏱ ${(el / 1000).toFixed(2)}s`, cx + 12, cy + 86, `700 10px ${W7_MONO}`, phase === 'wait' ? '#f5b82e' : W7_GREEN);
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fillRect(cx + 70, cy + 79, cw - 82, 6);
          ctx.fillStyle = phase === 'wait' ? '#f5b82e' : W7_GREEN;
          ctx.fillRect(cx + 70, cy + 79, Math.min(cw - 82, ((cw - 82) * el) / 3000), 6);
        } else {
          w7Text(ctx, 'next up…', cx + 12, cy + 86, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.4)');
        }

        const btnW = (cw - 24 - sp.gap) / 2;
        const by = cy + ch - 12 - sp.btnH;
        const xL = cx + 12;
        const xR = cx + 12 + btnW + sp.gap;
        const confirmX = sp.side === 'R' ? xR : xL;
        const cancelX = sp.side === 'R' ? xL : xR;
        const drawBtn = (
          bx: number,
          text: string,
          icon: string,
          key: string,
          col: string,
          solid: boolean,
          id: 'confirm' | 'cancel'
        ) => {
          const hot = active && phase === 'wait' && hover === id;
          const fl = flash.screen === i && flash.id === id && flash.until > now;
          w10Box(ctx, bx, by, btnW, sp.btnH, solid ? col : hot ? NET_PANEL_2 : NET_BG, fl ? flash.col : col, 2);
          if (hot && solid) {
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.fillRect(bx + 2, by + 2, btnW - 4, sp.btnH - 4);
          }
          ctx.font = `700 9px ${W7_PIX}`;
          w7Text(ctx, w10Fit(ctx, `${icon} ${text}`, btnW - 10), bx + btnW / 2, by + sp.btnH / 2 + 3, `700 9px ${W7_PIX}`, solid ? '#09090C' : col, 'center');
          w7Text(ctx, `[${key}]`, bx + btnW - 4, by + sp.btnH - 3, `600 7px ${W7_MONO}`, solid ? 'rgba(9,9,12,0.7)' : 'rgba(220,218,226,0.45)', 'right');
          if (active && phase === 'wait') hits.push({ x: bx, y: by, w: btnW, h: sp.btnH, id, n: i });
        };
        drawBtn(cancelX, 'CANCEL', sp.cancelIcon, sp.cancelKey, sp.cancelColor, sp.cancelSolid, 'cancel');
        drawBtn(confirmX, sp.label, sp.icon, sp.key, sp.color, true, 'confirm');
        centers.push({ x: confirmX + btnW / 2, y: by + sp.btnH / 2 });
        ctx.globalAlpha = 1;

        if (xOn) {
          // canonical parity line + this screen's actual confirm marker
          ctx.strokeStyle = 'rgba(20,184,166,0.7)';
          ctx.setLineDash([3, 4]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx + canonX, cy + 24);
          ctx.lineTo(cx + canonX, cy + ch - 2);
          ctx.stroke();
          ctx.setLineDash([]);
          const aligned = Math.abs(centers[i].x - (cx + canonX)) < 2;
          ctx.fillStyle = aligned ? CS_ACCENT : W7_RED;
          ctx.fillRect(centers[i].x - 3, centers[i].y - 3, 6, 6);
        }
      }

      // parity polyline linking the confirm centres across the three screens (X-Ray)
      if (xOn) {
        const dxs = centers.map((p, i) => p.x - (x0 + i * (cw + gap) + canonX));
        const allAligned = dxs.every((d) => Math.abs(d) < 2) && new Set(centers.map((p) => Math.round(p.y))).size === 1;
        ctx.strokeStyle = allAligned ? CS_ACCENT : W7_RED;
        ctx.lineWidth = 2;
        ctx.beginPath();
        centers.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        w7Text(ctx, allAligned ? 'PLACEMENT PARITY: LOCKED' : 'PLACEMENT PARITY: BROKEN (confirm drifts)', x0, topY + ch + 14, `700 9px ${W7_MONO}`, allAligned ? CS_ACCENT : W7_RED);
      }

      // parity matrix under each card (X-Ray) / instructions otherwise
      const my = topY + ch + 22;
      if (xOn) {
        for (let i = 0; i < 3; i += 1) {
          const sp = csEff(i, cc);
          const cx = x0 + i * (cw + gap);
          const cells: [string, boolean, string][] = [
            ['POS', sp.side === CS_CANON.side, sp.side === 'R' ? 'RIGHT' : 'LEFT'],
            ['COLOR', sp.color === CS_CANON.color, sp.color],
            ['ICON', sp.icon === CS_CANON.icon, sp.icon],
            ['KEY', sp.key === CS_CANON.key, sp.key],
          ];
          const cwid = (cw - 3 * 4) / 4;
          cells.forEach(([k, ok, v], j) => {
            const xx = cx + j * (cwid + 4);
            w10Box(ctx, xx, my, cwid, 42, NET_BG, ok ? 'rgba(20,184,166,0.6)' : 'rgba(244,91,122,0.7)');
            w7Text(ctx, k, xx + 5, my + 12, `700 8px ${W7_PIX}`, ok ? CS_ACCENT : W7_RED);
            ctx.font = `600 8px ${W7_MONO}`;
            w7Text(ctx, w10Fit(ctx, v, cwid - 8), xx + 5, my + 26, `600 8px ${W7_MONO}`, 'rgba(220,218,226,0.7)');
            w7Text(ctx, ok ? '✓ token' : '✗ drift', xx + 5, my + 38, `700 8px ${W7_MONO}`, ok ? CS_ACCENT : W7_RED);
          });
        }
      }

      // control strip
      const sy = xOn ? my + 54 : my;
      const abW = 130;
      w10Box(ctx, x0, sy, abW, 26, hover === 'auto' ? NET_PANEL_2 : NET_BG, auto ? CS_ACCENT : NET_LINE, 2);
      w7Text(ctx, auto ? 'AUTO-PLAY: ON' : 'AUTO-PLAY: OFF', x0 + abW / 2, sy + 17, `700 9px ${W7_PIX}`, auto ? CS_ACCENT : 'rgba(220,218,226,0.65)', 'center');
      hits.push({ x: x0, y: sy, w: abW, h: 26, id: 'auto', n: 0 });
      const sp0 = csEff(screenIdx, cc);
      w7Text(
        ctx,
        auto ? 'A habit-driven bot plays the flow · click or press a key to take over' : `You: click CONFIRM, or press ${sp0.key} (confirm) / ${sp0.cancelKey} (cancel)`,
        x0 + abW + 12,
        sy + 17,
        `500 10px ${W7_MONO}`,
        'rgba(220,218,226,0.55)'
      );
      if (toast.until > now) w7Text(ctx, toast.text, x0, sy + 46, `700 11px ${W7_MONO}`, toast.col);

      // mis-click error counter (X-Ray: big chip)
      if (xOn) {
        const bx = x0 + W - 190;
        w10Box(ctx, bx, sy, 190, 34, NET_BG, misclicks > 0 ? W7_RED : 'rgba(20,184,166,0.6)', 2);
        w7Text(ctx, `MIS-CLICK ERRORS  ${misclicks}`, bx + 95, sy + 22, `700 11px ${W7_PIX}`, misclicks > 0 ? W7_RED : CS_ACCENT, 'center');
      }

      w7Text(
        ctx,
        `MIS-CLICKS ${misclicks}   AVG ACTION ${avg ? Math.round(avg) : '—'} ms   PARITY ${parity}%`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        misclicks > 0 && parity < 60 ? W7_RED : parity >= 100 ? CS_ACCENT : '#f5b82e'
      );
      frame += 1;
      if (frame % 6 === 0) report(`MIS-CLICKS ${misclicks} · AVG ${avg ? Math.round(avg) : '—'} ms · PARITY ${parity}%`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 45: MENTAL MODEL (spatial control ↔ system mapping on a spaceship console)
   ---------------------------------------------------------------------------- */
const MM_NAMES = ['TOP SHIELD', 'FORE THRUSTER', 'LEFT THRUSTER', 'RIGHT THRUSTER', 'AFT THRUSTER', 'BOTTOM SHIELD'];
const MM_ORDERS = ['RAISE TOP SHIELD', 'FIRE FORE (TOP) THRUSTER', 'FIRE LEFT THRUSTER', 'FIRE RIGHT THRUSTER', 'FIRE AFT (BOTTOM) THRUSTER', 'RAISE BOTTOM SHIELD'];
/** Control ↔ target pairs that get swapped as fidelity drops: [a, b, swapped-below-fidelity]. */
const MM_PAIRS: [number, number, number][] = [
  [0, 5, 0.95],
  [1, 4, 0.7],
  [2, 3, 0.35],
];
const mmMap = (f: number): number[] => {
  const m = [0, 1, 2, 3, 4, 5];
  MM_PAIRS.forEach(([a, b, thr]) => {
    if (f < thr) {
      m[a] = b;
      m[b] = a;
    }
  });
  return m;
};
const mmSegCross = (a: number[], b: number[], c: number[], d: number[]): number[] | null => {
  const r = [b[0] - a[0], b[1] - a[1]];
  const s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  if (t <= 0.001 || t >= 0.999 || u <= 0.001 || u >= 0.999) return null;
  return [a[0] + t * r[0], a[1] + t * r[1]];
};

const MentalModelLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const f = enabled ? (params.fidelity ?? 100) / 100 : 0;
  const propsRef = useRef({ f, xray, onReadout });
  propsRef.current = { f, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rng = w10Rand(9917);
    let order = 2;
    let orderAt = performance.now();
    let inputs = 0;
    let correct = 0;
    let errors = 0;
    const activeUntil = [0, 0, 0, 0, 0, 0];
    const activeOk = [true, true, true, true, true, true];
    const ctrlFlash = [0, 0, 0, 0, 0, 0];
    let lamp = { kind: 'idle' as 'idle' | 'go' | 'danger', until: 0 };
    let nextOrderAt = 0;
    let auto = true;
    let botAt = performance.now() + 900;
    let hits: W10Hit[] = [];
    let hover = '';
    let hoverN = -1;
    let ctrlPts: number[][] = [];

    const pickOrder = () => {
      let n = order;
      while (n === order) n = Math.floor(rng() * 6);
      order = n;
      orderAt = performance.now();
    };

    const press = (ci: number, now: number) => {
      if (nextOrderAt > now) return;
      const m = mmMap(propsRef.current.f);
      const t = m[ci];
      inputs += 1;
      ctrlFlash[ci] = now + 350;
      const ok = t === order;
      activeUntil[t] = now + 1100;
      activeOk[t] = ok;
      if (ok) {
        correct += 1;
        lamp = { kind: 'go', until: now + 1100 };
        nextOrderAt = now + 800;
        soundEngine.playPresetSnap();
      } else {
        errors += 1;
        lamp = { kind: 'danger', until: now + 1100 };
        soundEngine.playHit(0.8, 0.5, false);
      }
    };

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id, n) => {
        hover = id;
        hoverN = n;
      },
      (id, n) => {
        const now = performance.now();
        if (id === 'auto') {
          auto = !auto;
          botAt = now + 700;
          soundEngine.playKnobTick(0.6);
        } else if (id === 'ctl') {
          if (auto) auto = false;
          press(n, now);
        }
      }
    );

    let rafId = 0;
    let frame = 0;
    const loop = (now: number) => {
      const { f: fid, xray: xOn, onReadout: report } = propsRef.current;
      const map = mmMap(fid);

      // ---- simulate
      if (nextOrderAt > 0 && now >= nextOrderAt) {
        nextOrderAt = 0;
        pickOrder();
        botAt = now + 800 + rng() * 500;
      }
      if (auto && nextOrderAt === 0 && now >= botAt) {
        // naive operator: trusts the spatial label, so clicks the control whose NAME matches the order
        press(order, now);
        botAt = now + 1100 + rng() * 400;
      }

      // ---- layout
      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · MENTAL MODEL',
        'SPACESHIP CONTROL CONSOLE',
        fid >= 0.95 ? 'Every switch sits where its thruster is — your hands already know the mapping.' : 'Left fires Right, Top raises Bottom, red means GO — translate every input.'
      );
      hits = [];
      const x0 = 14;
      const W = w - 28;
      const gap = 12;
      const topY = 92;
      const panelH = Math.max(280, h - topY - 44);
      const cw = Math.floor(W * 0.3);
      const shipW = Math.floor(W * 0.42);
      const stW = W - cw - shipW - gap * 2;
      const shipX = x0 + cw + gap;
      const stX = shipX + shipW + gap;

      // console geometry
      const padX = x0 + cw / 2;
      const padY = topY + panelH * 0.5;
      const off = Math.min(42, panelH * 0.11);
      const offX = Math.min(58, cw * 0.22);
      ctrlPts = [
        [padX, topY + panelH * 0.16],
        [padX, padY - off],
        [padX - offX, padY],
        [padX + offX, padY],
        [padX, padY + off],
        [padX, topY + panelH * 0.86],
      ];
      // ship geometry
      const sx = shipX + shipW / 2;
      const sy = topY + panelH * 0.56;
      const S = Math.min(shipW * 0.22, panelH * 0.2);
      const tgtPts = [
        [sx, sy - S * 2.3],
        [sx, sy - S * 1.6],
        [sx - S * 1.5, sy],
        [sx + S * 1.5, sy],
        [sx, sy + S * 1.6],
        [sx, sy + S * 2.3],
      ];

      // CONSOLE PANEL
      w10Box(ctx, x0, topY, cw, panelH, NET_PANEL, NET_LINE);
      w7Text(ctx, 'CONSOLE', x0 + 10, topY + 16, `700 9px ${W7_PIX}`, CS_ACCENT);
      const abW = 104;
      w10Box(ctx, x0 + cw - abW - 8, topY + 6, abW, 18, hover === 'auto' ? NET_PANEL_2 : NET_BG, auto ? CS_ACCENT : NET_LINE);
      w7Text(ctx, auto ? 'AUTO-PILOT ON' : 'AUTO-PILOT OFF', x0 + cw - abW / 2 - 8, topY + 18, `700 7px ${W7_PIX}`, auto ? CS_ACCENT : 'rgba(220,218,226,0.65)', 'center');
      hits.push({ x: x0 + cw - abW - 8, y: topY + 6, w: abW, h: 18, id: 'auto', n: 0 });

      const drawSwitch = (ci: number, bx: number, by: number, bw: number, bh: number, glyph: string, label: string) => {
        const lit = ctrlFlash[ci] > now;
        const hot = hover === 'ctl' && hoverN === ci;
        w10Box(ctx, bx, by, bw, bh, lit ? CS_ACCENT : hot ? NET_PANEL_2 : NET_BG, lit ? '#ffffff' : CS_ACCENT, 2);
        w7Text(ctx, glyph, bx + bw / 2, by + bh / 2 + 5, `700 14px ${W7_HEAD}`, lit ? '#09090C' : CS_ACCENT, 'center');
        w7Text(ctx, label, bx + bw / 2, by + bh + 10, `600 7px ${W7_MONO}`, 'rgba(220,218,226,0.5)', 'center');
        hits.push({ x: bx, y: by, w: bw, h: bh, id: 'ctl', n: ci });
      };
      const drawSlider = (ci: number, label: string, up: boolean) => {
        const [px, py] = ctrlPts[ci];
        const tw = cw - 70;
        const lit = ctrlFlash[ci] > now;
        w10Box(ctx, px - tw / 2, py - 10, tw, 20, lit ? 'rgba(20,184,166,0.25)' : NET_BG, CS_ACCENT, 2);
        const kx = lit ? px + tw / 2 - 18 : px - tw / 2 + 4;
        ctx.fillStyle = lit ? '#ffffff' : CS_ACCENT;
        ctx.fillRect(kx, py - 7, 14, 14);
        w7Text(ctx, `${up ? '▲' : '▼'} ${label}`, px, py - 17, `700 8px ${W7_PIX}`, 'rgba(220,218,226,0.75)', 'center');
        hits.push({ x: px - tw / 2, y: py - 12, w: tw, h: 24, id: 'ctl', n: ci });
      };
      drawSlider(0, 'TOP SHIELD', true);
      drawSwitch(1, ctrlPts[1][0] - 22, ctrlPts[1][1] - 15, 44, 30, '▲', 'FORE');
      drawSwitch(2, ctrlPts[2][0] - 22, ctrlPts[2][1] - 15, 44, 30, '◀', 'LEFT');
      drawSwitch(3, ctrlPts[3][0] - 22, ctrlPts[3][1] - 15, 44, 30, '▶', 'RIGHT');
      drawSwitch(4, ctrlPts[4][0] - 22, ctrlPts[4][1] - 15, 44, 30, '▼', 'AFT');
      drawSlider(5, 'BOTTOM SHIELD', false);

      // SHIP PANEL
      w10Box(ctx, shipX, topY, shipW, panelH, NET_BG, NET_LINE);
      w7Text(ctx, 'SHIP · TOP-DOWN', shipX + 10, topY + 16, `700 9px ${W7_PIX}`, CS_ACCENT);
      // orders banner
      const ob = MM_ORDERS[order];
      w7Text(ctx, `ORDER: ${ob}`, shipX + shipW - 10, topY + 16, `700 9px ${W7_PIX}`, '#f5b82e', 'right');
      // hull
      ctx.fillStyle = NET_PANEL_2;
      ctx.strokeStyle = 'rgba(220,218,226,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy - S * 1.3);
      ctx.lineTo(sx + S * 0.9, sy + S * 0.9);
      ctx.lineTo(sx + S * 0.4, sy + S * 1.3);
      ctx.lineTo(sx - S * 0.4, sy + S * 1.3);
      ctx.lineTo(sx - S * 0.9, sy + S * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      w7Text(ctx, 'NOSE ▲', sx, sy - S * 0.2, `600 8px ${W7_MONO}`, 'rgba(220,218,226,0.35)', 'center');
      // targets
      for (let t = 0; t < 6; t += 1) {
        const act = activeUntil[t] > now;
        const col = act ? (activeOk[t] ? W7_GREEN : W7_RED) : 'rgba(220,218,226,0.45)';
        const [tx, ty] = tgtPts[t];
        if (t === 0 || t === 5) {
          ctx.strokeStyle = act ? col : 'rgba(6,182,212,0.4)';
          ctx.lineWidth = act ? 5 : 2;
          ctx.beginPath();
          const dir = t === 0 ? -1 : 1;
          ctx.arc(sx, sy, S * 2.3, dir === -1 ? Math.PI * 1.2 : Math.PI * 0.2, dir === -1 ? Math.PI * 1.8 : Math.PI * 0.8);
          ctx.stroke();
          w7Text(ctx, MM_NAMES[t], tx, t === 0 ? ty - 8 : ty + 14, `600 7px ${W7_MONO}`, col, 'center');
        } else {
          const horiz = t === 2 || t === 3;
          const bw2 = horiz ? S * 0.5 : S * 0.7;
          const bh2 = horiz ? S * 0.7 : S * 0.5;
          ctx.fillStyle = act ? col : NET_PANEL_2;
          ctx.fillRect(tx - bw2 / 2, ty - bh2 / 2, bw2, bh2);
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.strokeRect(tx - bw2 / 2, ty - bh2 / 2, bw2, bh2);
          if (act) {
            // exhaust plume away from the hull
            ctx.fillStyle = '#f5b82e';
            const L = S * 0.9;
            ctx.beginPath();
            if (t === 1) ctx.rect(tx - bw2 / 4, ty - bh2 / 2 - L, bw2 / 2, L);
            else if (t === 4) ctx.rect(tx - bw2 / 4, ty + bh2 / 2, bw2 / 2, L);
            else if (t === 2) ctx.rect(tx - bw2 / 2 - L, ty - bh2 / 4, L, bh2 / 2);
            else ctx.rect(tx + bw2 / 2, ty - bh2 / 4, L, bh2 / 2);
            ctx.fill();
          }
          const lblY = t === 1 ? ty - bh2 / 2 - 6 : t === 4 ? ty + bh2 / 2 + 12 : ty + bh2 / 2 + 12;
          w7Text(ctx, MM_NAMES[t], tx, lblY, `600 7px ${W7_MONO}`, col, 'center');
        }
      }

      // X-Ray connectors + crossing count (always computed so telemetry is honest)
      const segs = ctrlPts.map((cp, ci) => [cp, tgtPts[map[ci]]]);
      let crossings = 0;
      const crossPts: number[][] = [];
      const involved = new Set<number>();
      for (let a = 0; a < 6; a += 1) {
        for (let b = a + 1; b < 6; b += 1) {
          const p = mmSegCross(segs[a][0], segs[a][1], segs[b][0], segs[b][1]);
          if (p) {
            crossings += 1;
            crossPts.push(p);
            involved.add(a);
            involved.add(b);
          }
        }
      }
      if (xOn) {
        segs.forEach(([a, b], ci) => {
          const bad = involved.has(ci);
          ctx.strokeStyle = bad ? 'rgba(244,91,122,0.85)' : 'rgba(6,182,212,0.85)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash(bad ? [5, 4] : []);
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.stroke();
          ctx.setLineDash([]);
        });
        crossPts.forEach((p) => {
          ctx.fillStyle = W7_RED;
          ctx.fillRect(p[0] - 3, p[1] - 3, 6, 6);
        });
        w7Text(ctx, `${crossings} MAPPING CROSSING${crossings === 1 ? '' : 'S'}`, shipX + 10, topY + panelH - 10, `700 9px ${W7_MONO}`, crossings > 0 ? W7_RED : '#06B6D4');
      }

      // STATUS PANEL
      w10Box(ctx, stX, topY, stW, panelH, NET_PANEL, NET_LINE);
      w7Text(ctx, 'STATUS LAMPS', stX + 10, topY + 16, `700 9px ${W7_PIX}`, CS_ACCENT);
      const conv = fid >= 0.5; // universal convention: green = go, red = danger
      const goCol = conv ? W7_GREEN : W7_RED;
      const dangerCol = conv ? W7_RED : W7_GREEN;
      const lampOn = lamp.until > now ? lamp.kind : 'idle';
      const lampCol = lampOn === 'go' ? goCol : lampOn === 'danger' ? dangerCol : 'rgba(255,255,255,0.12)';
      ctx.fillStyle = lampCol;
      ctx.fillRect(stX + stW / 2 - 24, topY + 34, 48, 48);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = lampOn === 'idle' ? 1 : 2;
      ctx.strokeRect(stX + stW / 2 - 24, topY + 34, 48, 48);
      w7Text(ctx, lampOn === 'go' ? 'GO' : lampOn === 'danger' ? 'DANGER' : 'STANDBY', stX + stW / 2, topY + 100, `700 10px ${W7_PIX}`, lampOn === 'idle' ? 'rgba(220,218,226,0.5)' : '#ffffff', 'center');
      ctx.font = `600 9px ${W7_MONO}`;
      w7Text(ctx, `● GREEN = ${conv ? 'GO' : 'DANGER'}`, stX + 10, topY + 128, `700 9px ${W7_MONO}`, W7_GREEN);
      w7Text(ctx, `● RED   = ${conv ? 'DANGER' : 'GO'}`, stX + 10, topY + 144, `700 9px ${W7_MONO}`, W7_RED);
      w7Text(ctx, conv ? 'universal convention' : 'INVERTED vs convention', stX + 10, topY + 162, `600 8px ${W7_MONO}`, conv ? 'rgba(220,218,226,0.45)' : '#f5b82e');
      const rate = inputs ? Math.round((errors / inputs) * 100) : 0;
      w7Text(ctx, `INPUTS ${inputs}`, stX + 10, topY + 192, `600 10px ${W7_MONO}`, 'rgba(220,218,226,0.75)');
      w7Text(ctx, `CORRECT ${correct}`, stX + 10, topY + 208, `700 10px ${W7_MONO}`, W7_GREEN);
      w7Text(ctx, `ERRORS ${errors}`, stX + 10, topY + 224, `700 10px ${W7_MONO}`, errors > 0 ? W7_RED : 'rgba(220,218,226,0.5)');
      w7Text(ctx, `ERROR RATE ${rate}%`, stX + 10, topY + 244, `700 11px ${W7_MONO}`, rate > 25 ? W7_RED : W7_GREEN);

      w7Text(
        ctx,
        `MAPPING CROSSINGS ${crossings}   CORRECT INPUTS ${correct}   ERROR RATE ${rate}%`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        crossings === 0 ? CS_ACCENT : W7_RED
      );
      frame += 1;
      if (frame % 6 === 0) report(`CROSSINGS ${crossings} · CORRECT ${correct} · ERROR RATE ${rate}%`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 46: LOCALIZATION (hard-coded English layout vs fluid, RTL-aware, Intl-formatted UI)
   ---------------------------------------------------------------------------- */
type LocId = 'en' | 'de' | 'ja' | 'ar' | 'ps';
interface LocDef {
  id: LocId;
  chip: string;
  intl: string;
  rtl: boolean;
  font: string;
  title: string;
  body: string;
  accept: string;
  later: string;
  stat: string;
}
const LOC_PSEUDO_MAP: Record<string, string> = {
  a: 'ã', b: 'ƀ', c: 'ç', d: 'ď', e: 'é', f: 'ƒ', g: 'ĝ', h: 'ĥ', i: 'í', j: 'ĵ', k: 'ķ', l: 'ĺ', m: 'ḿ',
  n: 'ñ', o: 'ő', p: 'ƥ', q: 'ɋ', r: 'ŕ', s: 'š', t: 'ţ', u: 'ů', v: 'ṽ', w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž',
  A: 'Ã', B: 'Ɓ', C: 'Ç', D: 'Ď', E: 'É', F: 'Ƒ', G: 'Ĝ', H: 'Ĥ', I: 'Í', J: 'Ĵ', K: 'Ķ', L: 'Ḻ', M: 'Ḿ',
  N: 'Ñ', O: 'Ő', P: 'Ƥ', Q: 'Ɋ', R: 'Ŕ', S: 'Š', T: 'Ţ', U: 'Ů', V: 'Ṽ', W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž',
};
/** Real pseudolocalization: accent every letter (keeps {tokens}), pad longer, bracket the ends. */
const locPseudo = (s: string): string => {
  let out = '';
  let inTok = false;
  for (const ch of s) {
    if (ch === '{') inTok = true;
    out += inTok ? ch : (LOC_PSEUDO_MAP[ch] ?? ch);
    if (ch === '}') inTok = false;
  }
  return `[!!${out} ${'~'.repeat(Math.max(1, Math.round(s.length * 0.08)))}!!]`;
};
const LOC_EN = {
  title: 'Quest Reward',
  body: 'Defeat {n} goblins to earn {gold} gold before {date}.',
  accept: 'Accept Quest',
  later: 'Maybe Later',
  stat: 'Level {lvl} · {hp} HP',
};
const LOCALES: LocDef[] = [
  { id: 'en', chip: 'EN English', intl: 'en-US', rtl: false, font: '"Space Grotesk", sans-serif', ...LOC_EN },
  {
    id: 'de',
    chip: 'DE Deutsch +35%',
    intl: 'de-DE',
    rtl: false,
    font: '"Space Grotesk", sans-serif',
    title: 'Questbelohnung',
    body: 'Besiege {n} Kobolde in der Dunklen Höhle von Schattenfels, um bis zum {date} die Belohnung von {gold} Gold zu verdienen.',
    accept: 'Auftrag annehmen',
    later: 'Vielleicht später',
    stat: 'Stufe {lvl} · {hp} Lebenspunkte',
  },
  {
    id: 'ja',
    chip: 'JA 日本語',
    intl: 'ja-JP',
    rtl: false,
    font: '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif',
    title: 'クエスト報酬',
    body: '{date}までにゴブリンを{n}体倒して{gold}ゴールドを獲得しよう。',
    accept: 'クエストを受ける',
    later: 'あとで',
    stat: 'レベル {lvl} · HP {hp}',
  },
  {
    id: 'ar',
    chip: 'AR العربية RTL',
    intl: 'ar-EG',
    rtl: true,
    font: '"Noto Sans Arabic", "Geeza Pro", "Segoe UI", sans-serif',
    title: 'مكافأة المهمة',
    body: 'اهزم {n} من الغيلان لتحصل على {gold} ذهب قبل {date}.',
    accept: 'قبول المهمة',
    later: 'ربما لاحقاً',
    stat: 'المستوى {lvl} · {hp} نقطة صحة',
  },
  {
    id: 'ps',
    chip: 'PSEUDO [!!Ḻőçãĺ!!]',
    intl: 'en-US',
    rtl: false,
    font: '"Space Grotesk", sans-serif',
    title: locPseudo(LOC_EN.title),
    body: locPseudo(LOC_EN.body),
    accept: locPseudo(LOC_EN.accept),
    later: locPseudo(LOC_EN.later),
    stat: locPseudo(LOC_EN.stat),
  },
];
const LOC_DATE = new Date(2026, 2, 5);
const locMeasure = (() => {
  let c: CanvasRenderingContext2D | null = null;
  return (text: string, font: string, ls: number): number => {
    if (!c) c = document.createElement('canvas').getContext('2d');
    if (!c) return text.length * 7;
    c.font = font;
    return c.measureText(text).width + ls * text.length;
  };
})();

interface LocMeas {
  ov: boolean;
  cw: number;
  sw: number;
  ch: number;
  sh: number;
}
type LocMeasMap = Record<string, LocMeas>;
const LOC_IDS = ['title', 'body', 'accept', 'later'] as const;

const LocalizationLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const stress = params.stress ?? 135;
  const [locId, setLocId] = useState<LocId>('de');
  const [meas, setMeas] = useState<LocMeasMap>({});
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const loc = LOCALES.find((l) => l.id === locId) ?? LOCALES[0];
  const on = enabled;
  const accent = '#14B8A6';

  useEffect(() => {
    setLocId('de');
  }, [resetSignal]);

  // text-expansion stress: DE + pseudo strings grow/shrink around their natural ~+35% (letter-spacing ≈ width)
  const stressActive = loc.id === 'de' || loc.id === 'ps';
  const ls = stressActive ? ((stress - 135) / 100) * 0.55 : 0; // em

  const rtlOn = on && loc.rtl;
  const fmtGold = on ? new Intl.NumberFormat(loc.intl, { minimumFractionDigits: 2 }).format(1234.56) : '1,234.56';
  const fmtN = on ? new Intl.NumberFormat(loc.intl).format(12) : '12';
  const fmtLvl = on ? new Intl.NumberFormat(loc.intl).format(27) : '27';
  const fmtHp = on ? new Intl.NumberFormat(loc.intl).format(1340) : '1,340';
  const fmtDate = on
    ? new Intl.DateTimeFormat(loc.intl, { year: 'numeric', month: 'short', day: 'numeric' }).format(LOC_DATE)
    : '03/05/2026';
  const fill = (s: string) =>
    s.replace('{n}', fmtN).replace('{gold}', fmtGold).replace('{date}', fmtDate).replace('{lvl}', fmtLvl).replace('{hp}', fmtHp);
  const T = {
    title: loc.title,
    body: fill(loc.body),
    accept: loc.accept,
    later: loc.later,
    stat: fill(loc.stat),
  };

  // measure real DOM overflow after every render (guarded setState so it settles)
  useEffect(() => {
    const next: LocMeasMap = {};
    LOC_IDS.forEach((id) => {
      const el = refs.current[id];
      if (!el) return;
      const ov = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
      next[id] = { ov, cw: el.clientWidth, sw: el.scrollWidth, ch: el.clientHeight, sh: el.scrollHeight };
    });
    setMeas((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  });

  const overflows = LOC_IDS.filter((id) => meas[id]?.ov).length;
  const expand = (() => {
    const strs = (l: LocDef, lsEm: number) =>
      [l.title, l.accept, l.later].reduce((a, s) => a + locMeasure(s, `600 13px ${l.font}`, lsEm * 13), 0);
    const en = strs(LOCALES[0], 0);
    return Math.round((strs(loc, ls) / en) * 100);
  })();

  useEffect(() => {
    onReadout(`LOCALE ${loc.id.toUpperCase()} · EXPANSION ${expand}% · OVERFLOWS ${overflows}`);
  });

  const lsStyle = ls !== 0 ? { letterSpacing: `${ls.toFixed(3)}em` } : {};
  const textBase: React.CSSProperties = { fontFamily: loc.font, margin: 0, ...lsStyle };
  const offBidi: React.CSSProperties = loc.rtl ? { direction: 'ltr', unicodeBidi: 'bidi-override', textAlign: 'left' } : {};
  const offBreak: React.CSSProperties = loc.id === 'ja' ? { wordBreak: 'break-all' } : {};

  // X-Ray tag + outline per measured element
  const outline = (id: string): React.CSSProperties => {
    if (!xray) return {};
    const bad = meas[id]?.ov;
    return { outline: `1px dashed ${bad ? '#f45b7a' : accent}`, outlineOffset: 1 };
  };
  const tag = (id: string) => {
    if (!xray) return null;
    const m = meas[id];
    const bad = m?.ov;
    const text = bad
      ? `✗ CLIPPED ${Math.max(m ? m.sw - m.cw : 0, m ? m.sh - m.ch : 0)}px`
      : on
        ? `+${Math.max(0, stress - 100)}% headroom`
        : `${m ? m.cw : 0}px fixed`;
    return (
      <span
        style={{
          position: 'absolute',
          top: -13,
          right: 0,
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: 8,
          fontWeight: 700,
          padding: '0 3px',
          background: bad ? '#f45b7a' : '#09090C',
          color: bad ? '#09090C' : accent,
          border: bad ? 'none' : `1px solid ${accent}`,
          pointerEvents: 'none',
          whiteSpace: 'nowrap',
          zIndex: 3,
        }}
      >
        {text}
      </span>
    );
  };
  const setRef = (id: string) => (el: HTMLElement | null) => {
    refs.current[id] = el;
  };

  const btnBase: React.CSSProperties = {
    fontFamily: loc.font,
    fontWeight: 700,
    fontSize: 12,
    borderRadius: 0,
    cursor: 'default',
    boxSizing: 'border-box',
    ...lsStyle,
  };
  const mirror = rtlOn ? { transform: 'scaleX(-1)', display: 'inline-block' } : { display: 'inline-block' };

  // card + element styles per mode
  const cardStyle: React.CSSProperties = on
    ? { width: 'min(100%, 540px)', boxSizing: 'border-box', padding: 16, background: '#131318', border: `2px solid ${accent}`, borderRadius: 0 }
    : { width: 380, boxSizing: 'border-box', padding: 16, background: '#131318', border: '2px solid #3a3a4a', borderRadius: 0 };
  const titleStyle: React.CSSProperties = on
    ? { ...textBase, fontSize: 17, fontWeight: 700, color: '#fff', lineHeight: 1.3, overflowWrap: 'anywhere', ...outline('title') }
    : { ...textBase, ...offBidi, fontSize: 16, fontWeight: 700, color: '#fff', width: 118, height: 22, overflow: 'hidden', whiteSpace: 'nowrap', ...outline('title') };
  const bodyStyle: React.CSSProperties = on
    ? { ...textBase, fontSize: 13, color: 'rgba(220,218,226,0.85)', lineHeight: 1.55, marginTop: 10, overflowWrap: 'anywhere', ...outline('body') }
    : { ...textBase, ...offBidi, ...offBreak, fontSize: 13, color: 'rgba(220,218,226,0.85)', lineHeight: '17px', marginTop: 10, width: 346, height: 38, overflow: 'hidden', ...outline('body') };
  const acceptStyle: React.CSSProperties = on
    ? { ...btnBase, minWidth: 'max-content', padding: '9px 16px', background: accent, color: '#09090C', border: `2px solid ${accent}`, ...outline('accept') }
    : { ...btnBase, ...offBidi, width: 112, height: 34, padding: '0 8px', background: accent, color: '#09090C', border: `2px solid ${accent}`, overflow: 'hidden', whiteSpace: 'nowrap', ...outline('accept') };
  const laterStyle: React.CSSProperties = on
    ? { ...btnBase, minWidth: 'max-content', padding: '9px 16px', background: 'transparent', color: 'rgba(220,218,226,0.75)', border: '2px solid #6b7280', ...outline('later') }
    : { ...btnBase, ...offBidi, width: 100, height: 34, padding: '0 8px', background: 'transparent', color: 'rgba(220,218,226,0.75)', border: '2px solid #6b7280', overflow: 'hidden', whiteSpace: 'nowrap', ...outline('later') };
  const rowStyle: React.CSSProperties = on
    ? { display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }
    : { display: 'flex', flexWrap: 'nowrap', gap: 8, marginTop: 14 };
  const cellWrap = (extra?: React.CSSProperties): React.CSSProperties => ({ position: 'relative', ...extra });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        background: '#09090C',
        color: '#fff',
        padding: '16px 18px',
        overflow: 'auto',
        fontFamily: '"Space Grotesk", sans-serif',
        userSelect: 'none',
      }}
    >
      <div style={{ fontFamily: '"Silkscreen", monospace', fontSize: 10, fontWeight: 700, color: '#06B6D4' }}>SCENE · LOCALIZATION</div>
      <div style={{ fontFamily: '"Chakra Petch", sans-serif', fontSize: 24, fontWeight: 700, marginTop: 4 }}>QUEST REWARD DIALOG · 5 LOCALES</div>
      <div style={{ fontSize: 13, color: 'rgba(220,218,226,0.78)', marginTop: 4 }}>
        {on
          ? 'Fluid flex layout, dir="rtl" mirroring and Intl formatting absorb every language.'
          : 'Pixel-locked English boxes: switch language and watch labels clip, wrap and flip backwards.'}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
        {LOCALES.map((l) => {
          const act = l.id === locId;
          return (
            <button
              key={l.id}
              type="button"
              onClick={(e) => {
                soundEngine.playKnobTick(0.7);
                setLocId(l.id);
                e.currentTarget.blur();
              }}
              style={{
                fontFamily: '"Silkscreen", "Noto Sans Arabic", "Noto Sans JP", monospace',
                fontSize: 10,
                fontWeight: 700,
                padding: '7px 10px',
                borderRadius: 0,
                cursor: 'pointer',
                background: act ? accent : '#131318',
                color: act ? '#09090C' : 'rgba(220,218,226,0.8)',
                border: `2px solid ${act ? accent : '#3a3a4a'}`,
              }}
            >
              {l.chip}
            </button>
          );
        })}
      </div>

      <div style={{ marginTop: 26 }}>
        <div dir={rtlOn ? 'rtl' : 'ltr'} lang={loc.id === 'ps' ? 'en-XA' : loc.id} style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: on ? 'wrap' : 'nowrap' }}>
            <span style={{ ...mirror, color: accent, fontSize: 14, fontFamily: '"Chakra Petch", sans-serif' }}>{rtlOn ? '▶' : '◀'}</span>
            <div style={cellWrap({ minWidth: 0 })}>
              {tag('title')}
              <h3 ref={setRef('title')} style={titleStyle}>
                {T.title}
              </h3>
            </div>
          </div>
          <div style={cellWrap()}>
            {tag('body')}
            <p ref={setRef('body')} style={bodyStyle}>
              {T.body}
            </p>
          </div>
          <div
            style={{
              ...textBase,
              fontSize: 11,
              fontFamily: '"JetBrains Mono", monospace',
              color: '#f5b82e',
              marginTop: 10,
              ...(on ? {} : offBidi),
            }}
          >
            {T.stat}
          </div>
          <div style={rowStyle}>
            <div style={cellWrap(on ? { flex: '1 1 auto' } : undefined)}>
              {tag('accept')}
              <button type="button" ref={setRef('accept')} style={{ ...acceptStyle, width: on ? '100%' : acceptStyle.width }}>
                {T.accept} <span style={mirror}>▶</span>
              </button>
            </div>
            <div style={cellWrap(on ? { flex: '1 1 auto' } : undefined)}>
              {tag('later')}
              <button type="button" ref={setRef('later')} style={{ ...laterStyle, width: on ? '100%' : laterStyle.width }}>
                {T.later}
              </button>
            </div>
          </div>
        </div>
      </div>

      {xray && (
        <div
          style={{
            marginTop: 18,
            padding: '8px 10px',
            border: `1px solid ${accent}`,
            background: '#131318',
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: 10,
            color: 'rgba(220,218,226,0.75)',
            lineHeight: 1.7,
            maxWidth: 560,
          }}
        >
          <div style={{ color: accent, fontWeight: 700, fontFamily: '"Silkscreen", monospace', fontSize: 9 }}>X-RAY · CONTAINER BOUNDS</div>
          {LOC_IDS.map((id) => {
            const m = meas[id];
            if (!m) return null;
            return (
              <div key={id} style={{ color: m.ov ? '#f45b7a' : 'rgba(220,218,226,0.75)' }}>
                {id.padEnd(7, ' ')} box {m.cw}×{m.ch}px · content {m.sw}×{m.sh}px · {m.ov ? 'OVERFLOW / CLIPPED' : 'fits'}
              </div>
            );
          })}
          <div>
            direction: <b style={{ color: rtlOn ? accent : '#fff' }}>{rtlOn ? 'rtl (mirrored)' : loc.rtl ? 'ltr (BROKEN: bidi-override)' : 'ltr'}</b> · numbers: {fmtGold} · date: {fmtDate}
          </div>
        </div>
      )}

      <div
        style={{
          marginTop: 18,
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: 12,
          fontWeight: 600,
          color: overflows > 0 ? '#f45b7a' : accent,
        }}
      >
        LOCALE {loc.id.toUpperCase()}   EXPANSION {expand}%   OVERFLOWS {overflows}
      </div>
    </div>
  );
};

/* ----------------------------------------------------------------------------
   LAB 47: CHEAT RESISTANCE (trusting client vs fog-of-war + heuristics + signed nonces)
   ---------------------------------------------------------------------------- */
const CR_W = 600;
const CR_H = 360;
const CR_WALLS = [
  { x: 200, y: 40, w: 22, h: 200 },
  { x: 330, y: 130, w: 22, h: 200 },
  { x: 450, y: 40, w: 100, h: 20 },
];
const CR_PLAYER = { x: 60, y: 180 };
const CR_ENEMIES = [
  { id: 'E1', cx: 280, cy: 120, rx: 40, ry: 55, w: 0.9, ph: 0.2 },
  { id: 'E2', cx: 410, cy: 235, rx: 40, ry: 60, w: 0.7, ph: 1.7 },
  { id: 'E3', cx: 150, cy: 300, rx: 60, ry: 22, w: 1.1, ph: 3.1 },
  { id: 'E4', cx: 520, cy: 160, rx: 38, ry: 70, w: 0.6, ph: 4.4 },
];
const CR_BASE_LIMIT = 1500; // deg/s a strong human can sustain; score 1.0 == this
/** Liang–Barsky: does the segment p0→p1 touch the rect? */
const crSegHits = (x1: number, y1: number, x2: number, y2: number, r: { x: number; y: number; w: number; h: number }): boolean => {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];
  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return true;
};

const CheatResistanceLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const s = enabled ? (params.strictness ?? 100) / 100 : 0;
  const propsRef = useRef({ s, xray, onReadout });
  propsRef.current = { s, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    interface WireRow {
      id: string;
      x: number;
      y: number;
      visible: boolean;
      sent: boolean;
    }
    let wire: WireRow[] = [];
    let nextTick = 0;
    let wallhack = false;
    let blocked = 0;
    let exploits = 0;
    let anomaly = 0;
    let anomalyAt = 0;
    let anomalyFlag = false;
    let aim = 0;
    let aimGhost = { a: 0, until: 0 };
    let seq = 1040;
    let nextSeq = 0;
    const log: { t: number; text: string; col: string }[] = [];
    let hits: W10Hit[] = [];
    let hover = '';
    let kill = { id: '', until: 0 };
    const enemyPos = (e: (typeof CR_ENEMIES)[number], t: number) => ({
      x: e.cx + Math.cos(t * e.w + e.ph) * e.rx,
      y: e.cy + Math.sin(t * e.w * 1.3 + e.ph) * e.ry,
    });
    const pushLog = (text: string, col: string) => {
      log.unshift({ t: performance.now(), text, col });
      if (log.length > 30) log.pop();
    };
    const leakedNow = () => wire.filter((r) => r.sent && !r.visible).length;
    const hiddenNow = () => wire.filter((r) => !r.visible).length;

    const evalAngVel = (deg: number, ms: number, now: number, label: string): boolean => {
      const sNow = propsRef.current.s;
      const angVel = deg / (ms / 1000);
      anomaly = angVel / CR_BASE_LIMIT;
      anomalyAt = now;
      const tau = 1 / Math.max(sNow, 0.001);
      const heurOn = sNow > 0.05;
      const flagged = heurOn && anomaly > tau;
      anomalyFlag = flagged;
      if (flagged) {
        blocked += 1;
        pushLog(`${label} FLAGGED · ${Math.round(angVel)}°/s > limit ${Math.round(CR_BASE_LIMIT * tau)}°/s`, '#06B6D4');
        soundEngine.playKnobTick(0.9);
      } else if (deg >= 150) {
        exploits += 1;
        pushLog(`${label} ACCEPTED · ${Math.round(angVel)}°/s ${heurOn ? '(under limit)' : '(unchecked)'} → HEADSHOT`, '#f45b7a');
        soundEngine.playHit(0.8, 0.6, false);
      } else {
        pushLog(`${label} OK · ${Math.round(angVel)}°/s · score ${anomaly.toFixed(2)}`, W7_GREEN);
      }
      return flagged;
    };

    const act = (id: string, now: number) => {
      const sNow = propsRef.current.s;
      if (id === 'wall') {
        wallhack = !wallhack;
        if (wallhack) {
          const hid = hiddenNow();
          const leak = leakedNow();
          if (hid > 0 && leak === 0) {
            blocked += 1;
            pushLog('WALLHACK BLOCKED · 0 occluded enemies on the wire', '#06B6D4');
            soundEngine.playKnobTick(0.9);
          } else if (leak > 0) {
            exploits += 1;
            pushLog(`WALLHACK WORKS · ${leak} occluded enemies read from memory`, '#f45b7a');
            soundEngine.playHit(0.8, 0.6, false);
          }
        }
      } else if (id === 'aim') {
        const known = wire.filter((r) => r.sent);
        const tgt = known.length
          ? known.reduce((a, b) => (Math.hypot(a.x - CR_PLAYER.x, a.y - CR_PLAYER.y) < Math.hypot(b.x - CR_PLAYER.x, b.y - CR_PLAYER.y) ? a : b))
          : null;
        const ea = tgt ? Math.atan2(tgt.y - CR_PLAYER.y, tgt.x - CR_PLAYER.x) : aim;
        aimGhost = { a: ea + Math.PI, until: now + 500 };
        aim = ea;
        if (tgt) kill = { id: tgt.id, until: now + 600 };
        evalAngVel(180, 1000 / 60, now, 'AIMBOT SNAP 180°');
      } else if (id === 'legit') {
        aimGhost = { a: aim, until: now + 500 };
        aim += (90 * Math.PI) / 180;
        evalAngVel(90, 150, now, 'HUMAN FLICK 90°');
      } else if (id === 'replay') {
        const old = seq - 4;
        const nonceOn = sNow >= 0.25;
        if (nonceOn) {
          blocked += 1;
          pushLog(`REPLAY seq=${old} REJECTED · stale nonce (last ${seq}), bad signature`, '#06B6D4');
          soundEngine.playKnobTick(0.9);
        } else {
          exploits += 1;
          pushLog(`REPLAY seq=${old} ACCEPTED · duplicate FIRE +25 dmg applied`, '#f45b7a');
          soundEngine.playHit(0.8, 0.6, false);
        }
      }
    };

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => act(id, performance.now())
    );

    let rafId = 0;
    let frame = 0;
    const t00 = performance.now();
    const loop = (now: number) => {
      const { s: st, xray: xOn, onReadout: report } = propsRef.current;
      const tSec = (now - t00) / 1000;

      // ---- server tick @ 20 Hz builds the snapshot sent over the wire
      if (now >= nextTick) {
        nextTick = now + 50;
        const margin = (1 - st) * 260;
        wire = CR_ENEMIES.map((e) => {
          const p = enemyPos(e, tSec);
          const blockedLos = CR_WALLS.some((r) => crSegHits(CR_PLAYER.x, CR_PLAYER.y, p.x, p.y, r));
          const visible = !blockedLos;
          const fogOn = st > 0;
          const sent = !fogOn || visible || Math.hypot(p.x - CR_PLAYER.x, p.y - CR_PLAYER.y) < margin;
          return { id: e.id, x: p.x, y: p.y, visible, sent };
        });
      }
      if (now >= nextSeq) {
        nextSeq = now + 450;
        seq += 1;
      }
      const anomShown = anomaly * Math.max(0, 1 - (now - anomalyAt) / 2500);
      const hid = hiddenNow();
      const leak = leakedNow();
      const leakTxt = leak === 0 ? '0' : leak === hid ? 'ALL' : `${leak}/${hid}`;

      // ---- draw
      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · CHEAT RESISTANCE',
        'LIVE MATCH · ATTACKER VS ANTI-CHEAT',
        st > 0 ? 'Layered defense: fog-of-war culling, angular-velocity heuristics, signed nonces.' : 'Naive trusting client: every enemy on the wire, every packet believed.'
      );
      hits = [];
      const x0 = 14;
      const W = w - 28;
      const gap = 12;
      const topY = 92;
      const btnH = 34;
      const panelH = Math.max(200, h - topY - btnH - 66);
      const arW = Math.floor(W * 0.6);
      const rX = x0 + arW + gap;
      const rW = W - arW - gap;

      // ARENA
      w10Box(ctx, x0, topY, arW, panelH, NET_BG, NET_LINE);
      const sc = Math.min((arW - 12) / CR_W, (panelH - 12) / CR_H);
      const ox = x0 + (arW - CR_W * sc) / 2;
      const oy = topY + (panelH - CR_H * sc) / 2;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(sc, sc);
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(0, 0, CR_W, CR_H);
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= CR_W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, CR_H);
        ctx.stroke();
      }
      for (let gy = 0; gy <= CR_H; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(CR_W, gy);
        ctx.stroke();
      }
      CR_WALLS.forEach((r) => {
        ctx.fillStyle = NET_PANEL_2;
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = 'rgba(220,218,226,0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(r.x, r.y, r.w, r.h);
      });
      // LOS rays + ground truth (X-Ray)
      wire.forEach((r) => {
        if (xOn) {
          ctx.strokeStyle = r.visible ? 'rgba(6,182,212,0.7)' : 'rgba(150,150,160,0.5)';
          ctx.setLineDash(r.visible ? [] : [5, 5]);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(CR_PLAYER.x, CR_PLAYER.y);
          ctx.lineTo(r.x, r.y);
          ctx.stroke();
          ctx.setLineDash([]);
          if (!r.visible) {
            ctx.strokeStyle = 'rgba(244,91,122,0.35)';
            ctx.strokeRect(r.x - 8, r.y - 8, 16, 16);
          }
        }
        const drawn = r.visible || (wallhack && r.sent);
        if (drawn) {
          const esp = !r.visible;
          if (esp) {
            ctx.strokeStyle = '#f45b7a';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(r.x - 12, r.y - 12, 24, 24);
            ctx.setLineDash([]);
            w7Text(ctx, `ESP ${r.id}`, r.x, r.y - 16, `700 9px ${W7_MONO}`, '#f45b7a', 'center');
          }
          const dead = kill.id === r.id && kill.until > now;
          ctx.fillStyle = dead ? '#ffffff' : '#f45b7a';
          ctx.fillRect(r.x - 7, r.y - 7, 14, 14);
          if (r.visible) w7Text(ctx, r.id, r.x, r.y - 11, `700 9px ${W7_MONO}`, 'rgba(255,255,255,0.8)', 'center');
        } else if (wallhack && !r.sent) {
          const pp = CR_ENEMIES.find((e) => e.id === r.id)!;
          w7Text(ctx, '?', pp.cx, pp.cy, `700 14px ${W7_MONO}`, 'rgba(150,150,160,0.5)', 'center');
        }
      });
      // player + aim
      const aimLen = 70;
      if (aimGhost.until > now) {
        ctx.strokeStyle = 'rgba(244,91,122,0.55)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(CR_PLAYER.x, CR_PLAYER.y);
        ctx.lineTo(CR_PLAYER.x + Math.cos(aimGhost.a) * aimLen, CR_PLAYER.y + Math.sin(aimGhost.a) * aimLen);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = '#06B6D4';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(CR_PLAYER.x, CR_PLAYER.y);
      ctx.lineTo(CR_PLAYER.x + Math.cos(aim) * aimLen, CR_PLAYER.y + Math.sin(aim) * aimLen);
      ctx.stroke();
      ctx.fillStyle = '#06B6D4';
      ctx.fillRect(CR_PLAYER.x - 8, CR_PLAYER.y - 8, 16, 16);
      w7Text(ctx, 'YOU', CR_PLAYER.x, CR_PLAYER.y + 22, `700 9px ${W7_MONO}`, '#06B6D4', 'center');
      ctx.restore();
      w7Text(ctx, wallhack ? 'WALLHACK ESP: ON' : 'ARENA (top-down)', x0 + 10, topY + 16, `700 9px ${W7_PIX}`, wallhack ? '#f45b7a' : '#06B6D4');

      // RIGHT COLUMN: wire payload / gauge / log
      const wireH = Math.floor(panelH * 0.4);
      w10Box(ctx, rX, topY, rW, wireH, NET_PANEL, hid > 0 && leak > 0 ? '#f45b7a' : NET_LINE, hid > 0 && leak > 0 ? 2 : 1);
      w7Text(ctx, 'SERVER → CLIENT @ 20 Hz', rX + 10, topY + 16, `700 9px ${W7_PIX}`, '#06B6D4');
      if (xOn) {
        w7Text(ctx, leak > 0 ? 'ENEMIES LEAKED' : 'CULLED BY LOS', rX + rW - 10, topY + 16, `700 9px ${W7_PIX}`, leak > 0 ? '#f45b7a' : '#06B6D4', 'right');
        wire.forEach((r, i) => {
          const yy = topY + 36 + i * 15;
          if (r.sent) {
            const bad = !r.visible;
            ctx.font = `600 10px ${W7_MONO}`;
            w7Text(ctx, w10Fit(ctx, `${r.id} x=${Math.round(r.x)} y=${Math.round(r.y)} ${bad ? '← LEAKED THROUGH WALL' : '[visible]'}`, rW - 20), rX + 10, yy, `600 10px ${W7_MONO}`, bad ? '#f45b7a' : 'rgba(220,218,226,0.8)');
          } else {
            w7Text(ctx, `${r.id} — CULLED BY LOS (not sent)`, rX + 10, yy, `600 10px ${W7_MONO}`, '#06B6D4');
          }
        });
        w7Text(ctx, `client seq=${seq}  sig=${Math.floor(netHash01(seq) * 0xffffff).toString(16).padStart(6, '0')}`, rX + 10, topY + wireH - 8, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
      } else {
        w7Text(ctx, `${wire.filter((r) => r.sent).length}/${wire.length} enemies sent`, rX + 10, topY + 40, `700 12px ${W7_MONO}`, leak > 0 ? '#f45b7a' : '#06B6D4');
        w7Text(ctx, 'Enable X-RAY to inspect the raw payload', rX + 10, topY + 60, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.45)');
      }

      const gY = topY + wireH + 8;
      const gH = 62;
      w10Box(ctx, rX, gY, rW, gH, NET_PANEL, NET_LINE);
      w7Text(ctx, 'ANOMALY SCORE', rX + 10, gY + 16, `700 9px ${W7_PIX}`, '#06B6D4');
      w7Text(ctx, anomShown.toFixed(2), rX + rW - 10, gY + 16, `700 11px ${W7_MONO}`, anomalyFlag && anomShown > 0.05 ? '#f45b7a' : '#ffffff', 'right');
      const bx = rX + 10;
      const bw = rW - 20;
      const gmax = 8;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(bx, gY + 26, bw, 10);
      ctx.fillStyle = anomalyFlag ? '#f45b7a' : '#06B6D4';
      ctx.fillRect(bx, gY + 26, Math.min(bw, (bw * anomShown) / gmax), 10);
      const heurOn = st > 0.05;
      if (heurOn) {
        const tx = bx + Math.min(bw, (bw * (1 / Math.max(st, 0.001))) / gmax);
        ctx.fillStyle = '#f5b82e';
        ctx.fillRect(tx - 1, gY + 22, 3, 18);
        w7Text(ctx, `LIMIT ${(1 / st).toFixed(1)}`, tx, gY + 52, `600 8px ${W7_MONO}`, '#f5b82e', tx > bx + bw - 40 ? 'right' : 'center');
      } else {
        w7Text(ctx, 'NO HEURISTIC CHECKS — every aim is believed', bx, gY + 52, `600 8px ${W7_MONO}`, '#f45b7a');
      }

      const lY = gY + gH + 8;
      const lH = topY + panelH - lY;
      w10Box(ctx, rX, lY, rW, lH, NET_BG, NET_LINE);
      w7Text(ctx, 'SERVER LOG', rX + 10, lY + 14, `700 9px ${W7_PIX}`, '#06B6D4');
      const rows = Math.max(0, Math.floor((lH - 24) / 13));
      for (let i = 0; i < Math.min(rows, log.length); i += 1) {
        ctx.font = `500 9px ${W7_MONO}`;
        w7Text(ctx, w10Fit(ctx, log[i].text, rW - 20), rX + 10, lY + 30 + i * 13, `500 9px ${W7_MONO}`, log[i].col);
      }
      if (log.length === 0) w7Text(ctx, 'Launch an attack…', rX + 10, lY + 30, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.35)');

      // ATTACK BUTTONS
      const by = topY + panelH + 10;
      const bwid = (W - gap * 3) / 4;
      const btns: [string, string, string][] = [
        ['wall', wallhack ? 'WALLHACK: ON' : 'WALLHACK (READ MEMORY)', '#f45b7a'],
        ['aim', 'AIMBOT (SNAP 180°)', '#f45b7a'],
        ['replay', 'PACKET REPLAY', '#f45b7a'],
        ['legit', 'LEGIT FLICK (90°)', '#34d399'],
      ];
      btns.forEach(([id, label, col], i) => {
        const bxx = x0 + i * (bwid + gap);
        w10Box(ctx, bxx, by, bwid, btnH, hover === id ? NET_PANEL_2 : NET_BG, col, 2);
        ctx.font = `700 8px ${W7_PIX}`;
        w7Text(ctx, w10Fit(ctx, label, bwid - 10), bxx + bwid / 2, by + btnH / 2 + 3, `700 8px ${W7_PIX}`, col, 'center');
        hits.push({ x: bxx, y: by, w: bwid, h: btnH, id, n: 0 });
      });
      w7Text(ctx, `EXPLOITS LANDED ${exploits}`, x0, by + btnH + 16, `700 10px ${W7_MONO}`, exploits > 0 ? '#f45b7a' : 'rgba(220,218,226,0.5)');

      w7Text(
        ctx,
        `CHEATS BLOCKED ${blocked}   WIRE LEAKS ${leakTxt}   ANOMALY ${anomShown.toFixed(2)}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        leak === 0 && st > 0 ? '#06B6D4' : exploits > 0 ? '#f45b7a' : '#f5b82e'
      );
      frame += 1;
      if (frame % 6 === 0) report(`BLOCKED ${blocked} · WIRE LEAKS ${leakTxt} · ANOMALY ${anomShown.toFixed(2)}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   WAVE 12 SHARED (Fixed Timestep, Determinism, Eventual Consistency, Livelock, Atomicity)
   ============================================================================ */
const W12_FRAME = '#3a3a4a';
const w12Btn = (
  ctx: CanvasRenderingContext2D,
  hits: W10Hit[],
  hover: string,
  id: string,
  label: string,
  x: number,
  y: number,
  bw: number,
  bh: number,
  col: string,
  active = false
) => {
  w10Box(ctx, x, y, bw, bh, active ? NET_PANEL_2 : hover === id ? NET_PANEL_2 : NET_BG, col, 2);
  ctx.font = `700 9px ${W7_PIX}`;
  w7Text(ctx, w10Fit(ctx, label, bw - 12), x + bw / 2, y + bh / 2 + 3, `700 9px ${W7_PIX}`, col, 'center');
  hits.push({ x, y, w: bw, h: bh, id, n: 0 });
};

/* ----------------------------------------------------------------------------
   LAB 47: FIXED TIMESTEP (variable-dt integration vs fixed-step accumulator)
   ---------------------------------------------------------------------------- */
const FT_FIXED_DT = 1 / 60;
const FT_MAX_FRAME = 0.25;
const FT_G = 2200; // px/s^2
const FT_V0 = 820; // px/s  (apex ~153 px)
const FT_R = 12;
const FT_FLOOR_T = 44;
const FT_PERIOD = 1.1;
const FT_SPIKE = 0.18;

interface FtBody {
  y: number; // ball centre, floor top = 0, up is negative
  prevY: number;
  vy: number;
  grounded: boolean;
  clock: number;
  nextJump: number;
  peak: number;
  lastPeak: number;
  fallen: boolean;
  fallT: number;
}
const ftNew = (): FtBody => ({
  y: -FT_R,
  prevY: -FT_R,
  vy: 0,
  grounded: true,
  clock: 0,
  nextJump: 0.35,
  peak: 0,
  lastPeak: 0,
  fallen: false,
  fallT: 0,
});
/** Returns true when this step made the body tunnel through the floor. */
const ftStep = (s: FtBody, dt: number): boolean => {
  s.prevY = s.y;
  s.clock += dt;
  let tunnelled = false;
  if (s.fallen) {
    s.vy += FT_G * dt;
    s.y += s.vy * dt;
    s.fallT += dt;
    if (s.fallT > 1.0) {
      s.fallen = false;
      s.y = -FT_R;
      s.prevY = -FT_R;
      s.vy = 0;
      s.grounded = true;
      s.nextJump = s.clock + 0.35;
      s.peak = 0;
    }
    return false;
  }
  if (s.grounded && s.clock >= s.nextJump) {
    s.vy = -FT_V0;
    s.grounded = false;
    s.nextJump += FT_PERIOD;
    s.peak = 0;
  }
  if (!s.grounded) {
    s.vy += FT_G * dt;
    s.y += s.vy * dt;
    s.peak = Math.max(s.peak, -FT_R - s.y);
    const bottom = s.y + FT_R;
    if (s.vy > 0 && bottom >= 0 && bottom <= FT_FLOOR_T) {
      s.y = -FT_R;
      s.vy = 0;
      s.grounded = true;
      s.lastPeak = s.peak;
    } else if (bottom > FT_FLOOR_T) {
      s.fallen = true;
      s.fallT = 0;
      tunnelled = true;
    }
  }
  return tunnelled;
};

const FixedTimestepLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fps = params.fps ?? 24;
  const propsRef = useRef({ enabled, fps, xray, onReadout });
  propsRef.current = { enabled, fps, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let ref = ftNew();
    let live = ftNew();
    let refAcc = 0;
    let liveAcc = 0;
    let alpha = 0;
    let subSteps = 0;
    let frameAcc = 0;
    let spikeArmed = false;
    let spikeArmedAt = 0;
    let spikePending = false;
    let spikeFlash = 0;
    let tunnelEvents = 0;
    let clippedUntil = 0;
    let lastEnabled = propsRef.current.enabled;
    const chart: { t: number; r: number; l: number }[] = [];
    let virtT = 0;
    let hits: W10Hit[] = [];
    let hover = '';
    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        if (id === 'spike') {
          spikeArmed = true;
          spikeArmedAt = performance.now();
        }
      }
    );

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: fixedOn, fps: simFps, xray: xOn, onReadout: report } = propsRef.current;
      const realDt = Math.min(0.1, (now - last) / 1000);
      last = now;

      if (fixedOn !== lastEnabled) {
        lastEnabled = fixedOn;
        live = { ...ref };
        liveAcc = refAcc;
        alpha = refAcc / FT_FIXED_DT;
      }

      // ---- virtual frames at the simulated FPS
      frameAcc += realDt;
      const framePeriod = 1 / simFps;
      let guard = 0;
      while (frameAcc >= framePeriod && guard < 6) {
        guard += 1;
        frameAcc -= framePeriod;
        let frameDt = framePeriod;

        // lag spike delivered while the ball is falling toward the floor
        if (spikeArmed) {
          const gap = -(live.y + FT_R);
          const near = !live.grounded && !live.fallen && live.vy > 0 && gap > 0 && gap < 80;
          if (near || now - spikeArmedAt > 2500) {
            spikeArmed = false;
            spikePending = true;
          }
        }
        if (spikePending) {
          frameDt = FT_SPIKE;
          spikePending = false;
          spikeFlash = now;
        }
        virtT += frameDt;

        // 60 Hz reference: always fixed steps
        refAcc += Math.min(frameDt, FT_MAX_FRAME);
        while (refAcc >= FT_FIXED_DT) {
          ftStep(ref, FT_FIXED_DT);
          refAcc -= FT_FIXED_DT;
        }
        const refAlpha = refAcc / FT_FIXED_DT;

        // live sim
        let tun = false;
        if (fixedOn) {
          liveAcc += Math.min(frameDt, FT_MAX_FRAME);
          subSteps = 0;
          while (liveAcc >= FT_FIXED_DT) {
            if (ftStep(live, FT_FIXED_DT)) tun = true;
            liveAcc -= FT_FIXED_DT;
            subSteps += 1;
          }
          alpha = liveAcc / FT_FIXED_DT;
        } else {
          tun = ftStep(live, frameDt);
          subSteps = 1;
          alpha = 1;
        }
        if (tun) {
          tunnelEvents += 1;
          clippedUntil = now + 2800;
        }
        const refY = ref.prevY + (ref.y - ref.prevY) * refAlpha;
        const liveY = live.fallen ? live.y : live.prevY + (live.y - live.prevY) * alpha;
        chart.push({ t: virtT, r: refY, l: liveY });
        while (chart.length > 0 && virtT - chart[0].t > 3.2) chart.shift();
      }

      // ---- draw
      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · FIXED TIMESTEP',
        'TWIN JUMPERS',
        'Same jump, same physics — one steps by raw frame dt, one by an exact 1/60 s accumulator.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 90;
      const footH = 118;
      const arenaH = Math.max(150, h - top - footH - 30);
      const arenaW = Math.min(W * 0.42, 340);
      const k = Math.min(1, (arenaH - 50) / (FT_V0 * FT_V0 / (2 * FT_G) + FT_R + 24));
      const floorY = top + arenaH - 26 - FT_FLOOR_T * k;

      // arena
      w10Box(ctx, x0, top, arenaW, arenaH, NET_PANEL, NET_LINE);
      w7Text(ctx, '60 Hz REFERENCE  vs  LIVE SIM', x0 + 10, top + 16, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.7)');
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, top, arenaW, arenaH);
      ctx.clip();
      ctx.fillStyle = '#26262f';
      ctx.fillRect(x0, floorY, arenaW, FT_FLOOR_T * k);
      ctx.fillStyle = W7_GREEN;
      ctx.fillRect(x0, floorY, arenaW, 2);
      const cx = x0 + arenaW / 2;
      const refAlphaNow = refAcc / FT_FIXED_DT;
      const refY = ref.prevY + (ref.y - ref.prevY) * refAlphaNow;
      const liveY = live.fallen ? live.y : live.prevY + (live.y - live.prevY) * (fixedOn ? alpha : 1);
      const toScreen = (py: number) => floorY + py * k;
      // ghost (reference)
      ctx.strokeStyle = NET_CYAN;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, toScreen(refY), FT_R * k + 1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // live ball
      const drift0 = Math.abs(live.lastPeak - ref.lastPeak);
      const clipped = now < clippedUntil || live.fallen;
      const off = Math.abs(liveY - refY) > 2;
      const ballCol = clipped ? W7_RED : off ? W7_AMBER : W7_GREEN;
      ctx.fillStyle = ballCol;
      ctx.beginPath();
      ctx.arc(cx, toScreen(liveY), FT_R * k, 0, Math.PI * 2);
      ctx.fill();
      if (xOn) {
        // apex markers
        const refApex = ref.lastPeak || ref.peak;
        const liveApex = live.lastPeak || live.peak;
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = NET_CYAN;
        ctx.beginPath();
        ctx.moveTo(x0, toScreen(-FT_R - refApex));
        ctx.lineTo(x0 + arenaW, toScreen(-FT_R - refApex));
        ctx.stroke();
        ctx.strokeStyle = ballCol;
        ctx.beginPath();
        ctx.moveTo(x0, toScreen(-FT_R - liveApex));
        ctx.lineTo(x0 + arenaW, toScreen(-FT_R - liveApex));
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
      if (now - spikeFlash < 500) {
        ctx.fillStyle = `rgba(245,184,46,${0.35 * (1 - (now - spikeFlash) / 500)})`;
        ctx.fillRect(x0, top, arenaW, arenaH);
        w7Text(ctx, 'LAG SPIKE 180 ms', x0 + arenaW / 2, top + 36, `700 11px ${W7_PIX}`, W7_AMBER, 'center');
      }
      if (clipped) w7Text(ctx, 'CLIPPED THROUGH FLOOR!', x0 + arenaW / 2, top + arenaH - 8, `700 10px ${W7_PIX}`, W7_RED, 'center');

      // chart
      const cX = x0 + arenaW + 10;
      const cW = W - arenaW - 10;
      w10Box(ctx, cX, top, cW, arenaH, NET_PANEL, NET_LINE);
      w7Text(ctx, 'HEIGHT vs TIME (last 3 s)', cX + 10, top + 16, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.7)');
      const pad = 12;
      const gx = cX + pad;
      const gw = cW - pad * 2;
      const gy = top + 28;
      const gh = arenaH - 44;
      const apexMax = FT_V0 * FT_V0 / (2 * FT_G) + 60;
      const cy = (py: number) => gy + gh - (-(py + FT_R) / apexMax) * gh * 0.92 - 4;
      ctx.save();
      ctx.beginPath();
      ctx.rect(cX + 1, top + 1, cW - 2, arenaH - 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.moveTo(gx, gy + gh);
      ctx.lineTo(gx + gw, gy + gh);
      ctx.stroke();
      const drawTrace = (key: 'r' | 'l', col: string, lw: number, dash: number[]) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.setLineDash(dash);
        ctx.beginPath();
        let started = false;
        for (const p of chart) {
          const tx = gx + gw - ((virtT - p.t) / 3.2) * gw;
          const val = Math.max(-apexMax - FT_R, Math.min(FT_FLOOR_T, p[key]));
          const ty = cy(val);
          if (!started) {
            ctx.moveTo(tx, ty);
            started = true;
          } else ctx.lineTo(tx, ty);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      };
      drawTrace('r', NET_CYAN, 2, [5, 3]);
      drawTrace('l', ballCol, 2, []);
      ctx.restore();
      w7Text(ctx, '- - 60 Hz ref', gx + gw, gy + 10, `600 9px ${W7_MONO}`, NET_CYAN, 'right');
      w7Text(ctx, '── live sim', gx + gw, gy + 22, `600 9px ${W7_MONO}`, ballCol, 'right');

      // controls + x-ray bench
      const benchY = top + arenaH + 10;
      const bw = Math.min(220, W * 0.4);
      const nextHits: W10Hit[] = [];
      w12Btn(ctx, nextHits, hover, 'spike', spikeArmed ? 'SPIKE ARMED…' : 'TRIGGER 180ms LAG SPIKE', x0, benchY, bw, 32, W7_AMBER, spikeArmed);
      hits = nextHits;
      const modeTxt = fixedOn ? 'FIXED-TIMESTEP ACCUMULATOR · dt = 1/60 s' : 'VARIABLE dt · physics steps by raw frame time';
      w7Text(ctx, modeTxt, x0 + bw + 14, benchY + 20, `700 10px ${W7_MONO}`, fixedOn ? W7_GREEN : W7_RED);
      if (xOn) {
        const gy2 = benchY + 42;
        const gw2 = Math.min(W, 460);
        w10Box(ctx, x0, gy2, gw2, 54, NET_PANEL, NET_LINE);
        w7Text(ctx, 'ACCUMULATOR BUCKET', x0 + 10, gy2 + 14, `700 9px ${W7_PIX}`, NET_CYAN);
        const bx = x0 + 10;
        const bwid = gw2 - 20;
        ctx.fillStyle = NET_BG;
        ctx.fillRect(bx, gy2 + 20, bwid, 12);
        if (fixedOn) {
          const fill = liveAcc / FT_FIXED_DT;
          ctx.fillStyle = NET_CYAN;
          ctx.fillRect(bx, gy2 + 20, bwid * Math.min(1, fill), 12);
          ctx.fillStyle = '#fff';
          ctx.fillRect(bx + bwid * Math.min(1, fill) - 1, gy2 + 17, 2, 18);
        }
        w7Text(
          ctx,
          fixedOn
            ? `acc ${(liveAcc * 1000).toFixed(1)} / ${(FT_FIXED_DT * 1000).toFixed(1)} ms   alpha ${alpha.toFixed(2)}   sub-steps/frame ${subSteps}   peak drift ${drift0.toFixed(1)} px`
            : `no accumulator — 1 step of ${(Math.min(1, 1 / simFps) * 1000).toFixed(0)} ms per frame   peak drift ${drift0.toFixed(1)} px`,
          bx,
          gy2 + 46,
          `600 9px ${W7_MONO}`,
          'rgba(220,218,226,0.8)'
        );
      }
      const driftTxt = drift0.toFixed(1);
      const tunTxt = clipped ? 'CLIPPED!' : 'NONE';
      w7Text(
        ctx,
        `SIM FPS ${simFps}   HEIGHT DRIFT ${driftTxt} px   TUNNELING ${tunTxt}${tunnelEvents > 0 ? ` (${tunnelEvents}×)` : ''}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        clipped ? W7_RED : Number(driftTxt) > 2 ? W7_AMBER : W7_GREEN
      );
      frame += 1;
      if (frame % 6 === 0) report(`${simFps} FPS · DRIFT ${driftTxt} px · ${tunTxt}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 48: DETERMINISM (lockstep peers fed identical inputs)
   ---------------------------------------------------------------------------- */
const DT_W = 320;
const DT_H = 250;
const DT_R = 8;
const DT_DT = 1 / 60;
const DT_SEED = 0xc0ffee;

const dtMulberry = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

interface DtEnt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  flash: number;
}
interface DtPeer {
  ents: DtEnt[];
  rng: () => number;
  tick: number;
}
const dtInit = (n: number, det: boolean): DtPeer => {
  const g = dtMulberry(1234);
  const ents: DtEnt[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = g() * Math.PI * 2;
    const sp = 90 + g() * 90;
    ents.push({
      x: DT_R + 6 + g() * (DT_W - 2 * DT_R - 12),
      y: DT_R + 6 + g() * (DT_H - 2 * DT_R - 12),
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      flash: 0,
    });
  }
  return { ents, rng: det ? dtMulberry(DT_SEED) : Math.random, tick: 0 };
};

/** One lockstep tick. `det` = seeded PRNG + canonical order + integer tick clock. */
const dtStep = (p: DtPeer, det: boolean, peerIdx: number) => {
  const n = p.ents.length;
  // update order: canonical (ID-sorted) when deterministic, perturbed otherwise
  const order: number[] = [];
  const rot = det ? 0 : peerIdx === 0 ? 0 : 1 + Math.floor(Math.random() * (n - 1));
  for (let i = 0; i < n; i += 1) order.push((i + rot) % n);
  if (!det && peerIdx === 1 && Math.random() < 0.5) order.reverse();

  // recorded input stream: pure function of the tick number
  if (p.tick % 18 === 0) {
    const id = Math.floor(netHash01(p.tick * 7 + 3) * n);
    const ang = netHash01(p.tick * 13 + 5) * Math.PI * 2;
    p.ents[id].vx += Math.cos(ang) * 140;
    p.ents[id].vy += Math.sin(ang) * 140;
  }
  // time source: integer tick clock vs wall clock
  const dt = det ? DT_DT : DT_DT * (1 + ((performance.now() * 13) % 1) * 0.004);

  for (const i of order) {
    const e = p.ents[i];
    // AI wander kick
    e.vx += (p.rng() - 0.5) * 0.3;
    e.vy += (p.rng() - 0.5) * 0.3;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.x < DT_R) {
      e.x = DT_R;
      e.vx = Math.abs(e.vx);
    } else if (e.x > DT_W - DT_R) {
      e.x = DT_W - DT_R;
      e.vx = -Math.abs(e.vx);
    }
    if (e.y < DT_R) {
      e.y = DT_R;
      e.vy = Math.abs(e.vy);
    } else if (e.y > DT_H - DT_R) {
      e.y = DT_H - DT_R;
      e.vy = -Math.abs(e.vy);
    }
    if (e.flash > 0) e.flash -= 1;
  }
  // elastic equal-mass collisions in iteration order
  for (let ai = 0; ai < n; ai += 1) {
    for (let bi = ai + 1; bi < n; bi += 1) {
      const a = p.ents[order[ai]];
      const b = p.ents[order[bi]];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const rr = DT_R * 2;
      if (d2 < rr * rr && d2 > 1e-9) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          a.vx += rel * nx;
          a.vy += rel * ny;
          b.vx -= rel * nx;
          b.vy -= rel * ny;
        }
        const push = (rr - d) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        a.flash = 8;
        b.flash = 8;
      }
    }
  }
  p.tick += 1;
};

const dtF64 = new Float64Array(1);
const dtU32 = new Uint32Array(dtF64.buffer);
const dtChecksum = (p: DtPeer): number => {
  let hsh = 0x811c9dc5;
  const mix = (v: number) => {
    dtF64[0] = v;
    hsh = Math.imul(hsh ^ dtU32[0], 16777619) >>> 0;
    hsh = Math.imul(hsh ^ dtU32[1], 16777619) >>> 0;
  };
  for (const e of p.ents) {
    mix(e.x);
    mix(e.y);
    mix(e.vx);
    mix(e.vy);
  }
  return hsh & 0xffff;
};
const dtHex = (v: number) => `0x${v.toString(16).toUpperCase().padStart(4, '0')}`;

const DeterminismLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const entities = Math.round(params.entities ?? 14);
  const propsRef = useRef({ enabled, entities, xray, onReadout });
  propsRef.current = { enabled, entities, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let simDet = propsRef.current.enabled;
    let simN = propsRef.current.entities;
    let A = dtInit(simN, simDet);
    let B = dtInit(simN, simDet);
    let acc = 0;
    let maxDrift = 0;
    let desyncTick = -1;
    let hits: W10Hit[] = [];
    let hover = '';
    const restart = () => {
      simDet = propsRef.current.enabled;
      simN = propsRef.current.entities;
      A = dtInit(simN, simDet);
      B = dtInit(simN, simDet);
      acc = 0;
      maxDrift = 0;
      desyncTick = -1;
    };
    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        if (id === 'reset') restart();
      }
    );

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: detOn, entities: nWanted, xray: xOn, onReadout: report } = propsRef.current;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (detOn !== simDet || nWanted !== simN) restart();

      acc += dt;
      let guard = 0;
      while (acc >= DT_DT && guard < 8) {
        acc -= DT_DT;
        guard += 1;
        dtStep(A, simDet, 0);
        dtStep(B, simDet, 1);
      }
      let drift = 0;
      for (let i = 0; i < A.ents.length; i += 1) {
        drift = Math.max(drift, Math.hypot(A.ents[i].x - B.ents[i].x, A.ents[i].y - B.ents[i].y));
      }
      maxDrift = Math.max(maxDrift, drift);
      const ca = dtChecksum(A);
      const cb = dtChecksum(B);
      const match = ca === cb;
      if (!match && desyncTick < 0) desyncTick = A.tick;

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · DETERMINISM',
        'LOCKSTEP PEERS',
        'Peer A and Peer B replay the exact same recorded input stream. Do they stay together?'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 90;
      const gap = 10;
      const pw = (W - gap) / 2;
      const footH = 92;
      const ph = Math.max(150, h - top - footH - 40);
      const s = Math.min((pw - 4) / DT_W, (ph - 26) / DT_H);
      const arenaW = DT_W * s;
      const arenaH = DT_H * s;
      const drawPeer = (peer: DtPeer, other: DtPeer, px: number, label: string, col: string, hash: number, showLines: boolean) => {
        w10Box(ctx, px, top, pw, ph, NET_PANEL, NET_LINE);
        w7Text(ctx, label, px + 10, top + 16, `700 10px ${W7_PIX}`, col);
        if (xOn) w7Text(ctx, dtHex(hash), px + pw - 10, top + 16, `700 11px ${W7_MONO}`, match ? W7_GREEN : W7_RED, 'right');
        const ox = px + (pw - arenaW) / 2;
        const oy = top + 24;
        ctx.fillStyle = NET_BG;
        ctx.fillRect(ox, oy, arenaW, arenaH);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.strokeRect(ox + 0.5, oy + 0.5, arenaW - 1, arenaH - 1);
        peer.ents.forEach((e, i) => {
          const ex = ox + e.x * s;
          const ey = oy + e.y * s;
          if (showLines && xOn) {
            const o = other.ents[i];
            const dd = Math.hypot(o.x - e.x, o.y - e.y);
            if (dd > 0.5) {
              ctx.strokeStyle = 'rgba(244,91,122,0.7)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(ex, ey);
              ctx.lineTo(ox + o.x * s, oy + o.y * s);
              ctx.stroke();
              ctx.strokeStyle = 'rgba(244,91,122,0.55)';
              ctx.beginPath();
              ctx.arc(ox + o.x * s, oy + o.y * s, DT_R * s, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
          ctx.fillStyle = e.flash > 0 ? '#ffffff' : i % 2 === 0 ? NET_CYAN : '#a78bfa';
          ctx.beginPath();
          ctx.arc(ex, ey, Math.max(2, DT_R * s), 0, Math.PI * 2);
          ctx.fill();
          if (xOn && i < 10) w7Text(ctx, String(i), ex, ey - DT_R * s - 2, `500 8px ${W7_MONO}`, 'rgba(220,218,226,0.5)', 'center');
        });
        return { ox, oy };
      };
      hits = [];
      drawPeer(A, B, x0, 'PEER A', NET_CYAN, ca, false);
      drawPeer(B, A, x0 + pw + gap, 'PEER B', '#a78bfa', cb, true);

      if (xOn && !match) {
        const flash = 0.55 + 0.45 * Math.sin(now / 120);
        ctx.fillStyle = `rgba(244,91,122,${0.18 + 0.12 * flash})`;
        ctx.fillRect(x0, top + ph - 26, W, 24);
        w7Text(ctx, `⚠ DESYNC DETECTED @ TICK ${desyncTick} · divergence ${drift.toFixed(2)} px`, x0 + W / 2, top + ph - 10, `700 11px ${W7_PIX}`, W7_RED, 'center');
      }

      const by = top + ph + 10;
      w12Btn(ctx, hits, hover, 'reset', 'RESET & REPLAY', x0, by, 170, 30, NET_CYAN);
      const kind = detOn
        ? 'seeded Mulberry32 · ID-sorted order · integer tick clock'
        : 'Math.random() · performance.now() · perturbed iteration order';
      w7Text(ctx, kind, x0 + 184, by + 19, `700 10px ${W7_MONO}`, detOn ? W7_GREEN : W7_RED);
      if (xOn) {
        w7Text(
          ctx,
          `STATE HASH  A ${dtHex(ca)}  ${match ? '==' : '!='}  B ${dtHex(cb)}    DIVERGENCE ${drift.toFixed(2)} px`,
          x0,
          by + 48,
          `600 10px ${W7_MONO}`,
          match ? W7_GREEN : W7_RED
        );
      }
      const cs = match ? 'MATCH' : 'DESYNC';
      w7Text(
        ctx,
        `MAX DRIFT ${maxDrift.toFixed(2)} px   CHECKSUMS ${cs}   TICK #${A.tick}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        match ? W7_GREEN : W7_RED
      );
      frame += 1;
      if (frame % 6 === 0) report(`MAX DRIFT ${maxDrift.toFixed(2)} px · ${cs} · TICK ${A.tick}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 49: EVENTUAL CONSISTENCY (naive overwrite replication vs CRDT gossip)
   ---------------------------------------------------------------------------- */
const EC_NAMES = ['US-EAST', 'EU-WEST', 'AP-TOKYO'];
const EC_SHORT = ['US', 'EU', 'AP'];
const EC_COLS = ['#06B6D4', '#a78bfa', '#f5b82e'];
// relative link latency multipliers: US-EU, US-AP, EU-AP
const ecMult = (a: number, b: number) => {
  const s = a + b;
  return s === 1 ? 0.6 : s === 2 ? 1.0 : 1.3;
};

interface EcState {
  p: number[]; // PN-Counter slots (increments per region, x10)
  score: number; // naive replicated value
  owner: number; // -1 none
  ts: number; // lamport clock of the flag
  tsNode: number;
}
interface EcPacket {
  from: number;
  to: number;
  t0: number;
  dur: number;
  dropped: boolean;
  payload: EcState;
}
const ecNew = (): EcState => ({ p: [0, 0, 0], score: 0, owner: -1, ts: 0, tsNode: 0 });
const ecClone = (s: EcState): EcState => ({ ...s, p: s.p.slice() });
const ecScoreOf = (s: EcState, crdt: boolean) => (crdt ? s.p[0] + s.p[1] + s.p[2] : s.score);
const ecKey = (s: EcState, crdt: boolean) => `${ecScoreOf(s, crdt)}|${s.owner}`;

const EventualConsistencyLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gossip = params.gossip ?? 380;
  const propsRef = useRef({ enabled, gossip, xray, onReadout });
  propsRef.current = { enabled, gossip, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let crdt = propsRef.current.enabled;
    let regions: EcState[] = [ecNew(), ecNew(), ecNew()];
    let packets: EcPacket[] = [];
    let partition = false;
    let writes = 0;
    let nextGossip = [0, 0, 0];
    let hits: W10Hit[] = [];
    let hover = '';
    let flashAt = [0, 0, 0];
    let convergedAt = 0;
    const restart = (now: number) => {
      crdt = propsRef.current.enabled;
      regions = [ecNew(), ecNew(), ecNew()];
      packets = [];
      writes = 0;
      partition = false;
      nextGossip = [now + 500, now + 800, now + 1100];
      convergedAt = 0;
    };
    restart(performance.now());

    const crosses = (a: number, b: number) => partition && (a === 2 || b === 2);
    const send = (from: number, to: number, now: number) => {
      const g = propsRef.current.gossip;
      packets.push({
        from,
        to,
        t0: now,
        dur: g * ecMult(from, to),
        dropped: crosses(from, to),
        payload: ecClone(regions[from]),
      });
    };
    const write = (r: number, now: number) => {
      const st = regions[r];
      writes += 1;
      flashAt[r] = now;
      if (crdt) {
        st.p[r] += 10;
        st.ts += 1;
        st.tsNode = r;
        st.owner = r;
      } else {
        st.score += 10;
        st.owner = r;
      }
      for (let o = 0; o < 3; o += 1) if (o !== r) send(r, o, now);
      soundEngine.playKnobTick(0.6);
    };
    const deliver = (pk: EcPacket, now: number) => {
      const st = regions[pk.to];
      const before = ecKey(st, crdt);
      if (crdt) {
        for (let i = 0; i < 3; i += 1) st.p[i] = Math.max(st.p[i], pk.payload.p[i]);
        if (pk.payload.ts > st.ts || (pk.payload.ts === st.ts && pk.payload.tsNode > st.tsNode)) {
          st.ts = pk.payload.ts;
          st.tsNode = pk.payload.tsNode;
          st.owner = pk.payload.owner;
        }
      } else {
        st.score = pk.payload.score;
        st.owner = pk.payload.owner;
      }
      if (ecKey(st, crdt) !== before) flashAt[pk.to] = now;
    };

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        const now = performance.now();
        if (id === 'w0') write(0, now);
        else if (id === 'w1') write(1, now);
        else if (id === 'w2') write(2, now);
        else if (id === 'part') partition = !partition;
      }
    );

    let rafId = 0;
    let frame = 0;
    const loop = (now: number) => {
      const { enabled: crdtOn, gossip: g, xray: xOn, onReadout: report } = propsRef.current;
      if (crdtOn !== crdt) restart(now);

      // periodic anti-entropy gossip (CRDT mode only)
      if (crdt) {
        for (let r = 0; r < 3; r += 1) {
          if (now >= nextGossip[r]) {
            nextGossip[r] = now + g * 2;
            for (let o = 0; o < 3; o += 1) if (o !== r) send(r, o, now);
          }
        }
      }
      // deliveries
      const live: EcPacket[] = [];
      for (const pk of packets) {
        if (now - pk.t0 >= pk.dur) {
          if (!pk.dropped) deliver(pk, now);
        } else live.push(pk);
      }
      packets = live;

      // convergence state
      const keys = regions.map((r) => ecKey(r, crdt));
      const counts = new Map<string, number>();
      keys.forEach((k) => counts.set(k, (counts.get(k) ?? 0) + 1));
      const inSync = Math.max(...counts.values());
      const allEqual = inSync === 3;
      const inflight = packets.filter((pk) => !pk.dropped);
      let stateTxt: 'CONVERGED' | 'CONVERGING' | 'DIVERGED' = 'CONVERGED';
      if (!allEqual) {
        if (crdt) stateTxt = partition ? 'DIVERGED' : 'CONVERGING';
        else stateTxt = inflight.length > 0 ? 'CONVERGING' : 'DIVERGED';
      }
      if (allEqual && convergedAt === 0) convergedAt = now;
      if (!allEqual) convergedAt = 0;
      const expected = writes * 10;
      const shown = ecScoreOf(regions[0], crdt);
      const lost = allEqual ? Math.max(0, expected - shown) : 0;
      let eta = 0;
      if (stateTxt === 'CONVERGING') {
        const rem = inflight.reduce((m, pk) => Math.max(m, pk.dur - (now - pk.t0)), 0);
        const nextG = Math.min(...nextGossip.map((t) => Math.max(0, t - now)));
        eta = inflight.length ? rem : nextG + g;
      }

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · EVENTUAL CONSISTENCY',
        'THREE-REGION GUILD WORLD',
        'Write in any region, cut the network, then watch whether the world agrees on one truth.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const cw = Math.min(210, W * 0.3);
      const ch = 118;
      const mapH = Math.max(210, h - top - 150);
      const pos = [
        { x: x0 + W * 0.17, y: top + mapH * 0.6 },
        { x: x0 + W * 0.5, y: top + mapH * 0.2 },
        { x: x0 + W * 0.83, y: top + mapH * 0.6 },
      ];
      const nodeBox = (r: number) => ({ x: pos[r].x - cw / 2, y: pos[r].y - ch / 2, w: cw, h: ch });

      // links
      const links: [number, number][] = [
        [0, 1],
        [0, 2],
        [1, 2],
      ];
      links.forEach(([a, b]) => {
        const cut = crosses(a, b);
        ctx.strokeStyle = cut ? 'rgba(244,91,122,0.6)' : 'rgba(220,218,226,0.22)';
        ctx.lineWidth = cut ? 2 : 1;
        ctx.setLineDash(cut ? [6, 5] : []);
        ctx.beginPath();
        ctx.moveTo(pos[a].x, pos[a].y);
        ctx.lineTo(pos[b].x, pos[b].y);
        ctx.stroke();
        ctx.setLineDash([]);
        if (xOn) {
          const mx = (pos[a].x + pos[b].x) / 2;
          const my = (pos[a].y + pos[b].y) / 2;
          w7Text(ctx, cut ? 'PARTITION' : `${Math.round(g * ecMult(a, b))} ms`, mx, my - 5, `600 9px ${W7_MONO}`, cut ? W7_RED : 'rgba(220,218,226,0.5)', 'center');
        }
      });
      if (partition) {
        ctx.strokeStyle = W7_RED;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(x0 + W * 0.7, top + 6);
        ctx.lineTo(x0 + W * 0.7, top + mapH - 6);
        ctx.stroke();
        ctx.setLineDash([]);
        w7Text(ctx, 'NETWORK PARTITION', x0 + W * 0.7, top + 14, `700 9px ${W7_PIX}`, W7_RED, 'center');
      }

      // packets
      for (const pk of packets) {
        const f = Math.min(1, (now - pk.t0) / pk.dur);
        const ff = pk.dropped ? Math.min(f, 0.5) : f;
        const px = pos[pk.from].x + (pos[pk.to].x - pos[pk.from].x) * ff;
        const py = pos[pk.from].y + (pos[pk.to].y - pos[pk.from].y) * ff;
        if (pk.dropped && f >= 0.5) {
          w7Text(ctx, '✕', px, py + 4, `700 12px ${W7_MONO}`, W7_RED, 'center');
          continue;
        }
        ctx.fillStyle = pk.dropped ? W7_RED : crdt ? NET_CYAN : W7_AMBER;
        ctx.fillRect(px - 4, py - 4, 8, 8);
        if (xOn) {
          const vv = crdt ? `[${pk.payload.p.map((v) => v / 10).join(',')}]` : `=${pk.payload.score}`;
          w7Text(ctx, vv, px, py - 8, `600 8px ${W7_MONO}`, 'rgba(220,218,226,0.75)', 'center');
        }
      }

      // nodes
      hits = [];
      for (let r = 0; r < 3; r += 1) {
        const b = nodeBox(r);
        const flashK = Math.max(0, 1 - (now - flashAt[r]) / 500);
        const odd = counts.get(keys[r]) === 1 && !allEqual;
        w10Box(ctx, b.x, b.y, b.w, b.h, flashK > 0 ? NET_PANEL_2 : NET_PANEL, odd ? W7_RED : EC_COLS[r], 2);
        w7Text(ctx, EC_NAMES[r], b.x + 10, b.y + 17, `700 10px ${W7_PIX}`, EC_COLS[r]);
        ctx.fillStyle = r === 2 && partition ? W7_RED : W7_GREEN;
        ctx.fillRect(b.x + b.w - 16, b.y + 9, 7, 7);
        w7Text(ctx, `${ecScoreOf(regions[r], crdt)}`, b.x + 10, b.y + 56, `700 32px ${W7_HEAD}`, '#ffffff');
        w7Text(ctx, 'GUILD SCORE', b.x + 10, b.y + 70, `500 8px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
        const own = regions[r].owner;
        w7Text(ctx, `FLAG: ${own < 0 ? '—' : EC_NAMES[own]}`, b.x + 10, b.y + 90, `700 11px ${W7_MONO}`, own < 0 ? 'rgba(220,218,226,0.4)' : EC_COLS[own]);
        if (xOn) {
          const vv = crdt ? `vv [${regions[r].p.map((v) => v / 10).join(', ')}]  ts ${regions[r].ts}` : 'no vector · last write wins';
          w7Text(ctx, w10Fit(ctx, vv, b.w - 16), b.x + 10, b.y + 108, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.7)');
        }
        hits.push({ x: b.x, y: b.y, w: b.w, h: b.h, id: `w${r}`, n: 0 });
      }

      // buttons
      const by = top + mapH + 14;
      const bwid = Math.min(190, (W - 20) / 3);
      w12Btn(ctx, hits, hover, 'w0', 'WRITE US (+10)', x0, by, bwid, 32, EC_COLS[0]);
      w12Btn(ctx, hits, hover, 'w1', 'WRITE EU (+10)', x0 + bwid + 10, by, bwid, 32, EC_COLS[1]);
      w12Btn(ctx, hits, hover, 'part', partition ? 'HEAL PARTITION' : 'TOGGLE NETWORK PARTITION', x0 + (bwid + 10) * 2, by, bwid, 32, W7_RED, partition);
      w7Text(
        ctx,
        crdt ? 'PN-Counter + LWW-Register · anti-entropy gossip' : 'naive overwrite · one-shot broadcast · no repair',
        x0,
        by + 52,
        `700 10px ${W7_MONO}`,
        crdt ? W7_GREEN : W7_RED
      );
      if (xOn) {
        const etaTxt =
          stateTxt === 'CONVERGED'
            ? 'converged'
            : stateTxt === 'DIVERGED'
              ? crdt
                ? 'blocked by partition — heals on reconnect'
                : 'no repair path — permanent'
              : `converges in ~${Math.round(eta)} ms`;
        w7Text(ctx, `TRUTH ${expected}   LOST WRITES ${lost}   ${etaTxt}`, x0, by + 68, `600 10px ${W7_MONO}`, 'rgba(220,218,226,0.8)');
      }

      const stCol = stateTxt === 'CONVERGED' ? (lost > 0 ? W7_AMBER : W7_GREEN) : stateTxt === 'CONVERGING' ? W7_AMBER : W7_RED;
      w7Text(
        ctx,
        `NODES IN SYNC ${inSync}/3   STATE ${stateTxt}   PARTITION ${partition ? 'ON' : 'OFF'}${lost > 0 ? `   LOST ${lost}` : ''}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        stCol
      );
      frame += 1;
      if (frame % 6 === 0) report(`${inSync}/3 IN SYNC · ${stateTxt} · PARTITION ${partition ? 'ON' : 'OFF'}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 50: LIVELOCK (symmetric polite yielding vs randomized exponential backoff)
   ---------------------------------------------------------------------------- */
const LL_SPEED = 190; // px/s
const LL_GAP = 46;
const LL_WIN = 3000; // ms activity window
const LL_PLOT = 14000; // ms history

interface LlAgent {
  x: number;
  lane: number;
  laneY: number;
  dir: number;
  mode: 'move' | 'wait';
  waitTicks: number;
  waitTotal: number;
  k: number;
}

const LivelockLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tempo = params.tempo ?? 6;
  const propsRef = useRef({ enabled, tempo, xray, onReadout });
  propsRef.current = { enabled, tempo, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let backoffOn = propsRef.current.enabled;
    let width = 800;
    const mk = (dir: number): LlAgent => ({
      x: dir > 0 ? 40 : width - 40,
      lane: 0,
      laneY: 0,
      dir,
      mode: 'move',
      waitTicks: 0,
      waitTotal: 0,
      k: 0,
    });
    let A = mk(1);
    let B = mk(-1);
    let passes = 0;
    let wasted = 0;
    let crossed = false;
    let standoffRounds = 0;
    let nextTick = 0;
    let t0 = 0;
    const acts: { t: number; busy: number; total: number }[] = [];
    const pass: number[] = [];
    const hist: { t: number; act: number; thr: number }[] = [];
    let sampleAt = 0;
    let hits: W10Hit[] = [];
    let hover = '';
    const restart = (now: number) => {
      backoffOn = propsRef.current.enabled;
      A = mk(1);
      B = mk(-1);
      passes = 0;
      wasted = 0;
      crossed = false;
      standoffRounds = 0;
      nextTick = now + 400;
      t0 = now;
      acts.length = 0;
      pass.length = 0;
      hist.length = 0;
      sampleAt = now;
    };
    restart(performance.now());
    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        if (id === 'reset') restart(performance.now());
      }
    );
    const blocked = () => A.lane === B.lane && A.x < B.x && B.x - A.x <= LL_GAP + 1;

    let rafId = 0;
    let last = performance.now();
    let frame = 0;

    const loop = (now: number) => {
      const { enabled: bo, tempo: hz, xray: xOn, onReadout: report } = propsRef.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { w, h } = netPrep(canvas, ctx);
      width = w - 28;
      if (bo !== backoffOn) restart(now);

      // ---- movement
      const mv = (a: LlAgent) => {
        a.laneY += (a.lane - a.laneY) * Math.min(1, dt * 14);
        if (a.mode === 'wait') return;
        const nx = a.x + a.dir * LL_SPEED * dt;
        if (A.lane === B.lane && A.x < B.x) {
          // never walk through a same-lane opponent
          if (a === A) a.x = Math.min(nx, B.x - LL_GAP);
          else a.x = Math.max(nx, A.x + LL_GAP);
        } else a.x = nx;
        a.x = a.dir > 0 ? Math.min(a.x, width - 30) : Math.max(a.x, 30);
      };
      mv(A);
      mv(B);
      if (!crossed && A.x > B.x + 2) {
        crossed = true;
        passes += 1;
        pass.push(now);
        standoffRounds = 0;
        A.k = 0;
        B.k = 0;
        soundEngine.playKnobTick(0.8);
      }
      if (A.x >= width - 30 && B.x <= 30) {
        A = { ...mk(1), x: 40 };
        B = { ...mk(-1), x: width - 40 };
        crossed = false;
      }

      // ---- retry ticks (both agents share a tempo and phase)
      const period = 1000 / hz;
      let guard = 0;
      while (now >= nextTick && guard < 4) {
        guard += 1;
        nextTick += period;
        const wasBlocked = blocked();
        let busy = 0;
        let yielded = 0;
        const decide = (a: LlAgent) => {
          if (!wasBlocked && a.mode !== 'wait') return;
          if (!backoffOn) {
            if (wasBlocked) {
              a.lane = 1 - a.lane; // polite symmetric yield
              busy += 1;
              yielded += 1;
            }
            return;
          }
          if (a.mode === 'wait') {
            a.waitTicks -= 1;
            if (a.waitTicks <= 0) {
              a.mode = 'move';
              if (blocked()) {
                a.lane = 1 - a.lane;
                busy += 1;
                yielded += 1;
                a.k = Math.min(a.k + 1, 4);
              }
            }
            return;
          }
          // blocked: pick a random backoff in a doubling window
          const win = 2 ** Math.min(a.k + 1, 3);
          const ticks = Math.floor(Math.random() * win);
          a.waitTotal = ticks;
          if (ticks === 0) {
            a.lane = 1 - a.lane;
            busy += 1;
            yielded += 1;
            a.k = Math.min(a.k + 1, 4);
          } else {
            a.mode = 'wait';
            a.waitTicks = ticks;
          }
        };
        // evaluate against the pre-tick snapshot so both agents act "simultaneously"
        const laneA = A.lane;
        decide(A);
        // restore B's view of A's lane to the pre-decision state (simultaneous decision)
        const aNew = A.lane;
        A.lane = laneA;
        decide(B);
        A.lane = aNew;
        if (yielded > 0) {
          if (blocked()) {
            wasted += yielded;
            standoffRounds += 1;
          } else standoffRounds = 0;
        }
        acts.push({ t: now, busy, total: 2 });
      }
      while (acts.length > 0 && now - acts[0].t > LL_WIN) acts.shift();
      while (pass.length > 0 && now - pass[0] > 20000) pass.shift();

      // ---- metrics
      const totTicks = acts.reduce((s, a) => s + a.total, 0);
      const busyTicks = acts.reduce((s, a) => s + a.busy, 0);
      const activity = totTicks > 0 ? (busyTicks / totTicks) * 100 : 0;
      const winSec = Math.max(5, Math.min(20, (now - t0) / 1000));
      const thr = (pass.length / winSec) * 60;
      const livelocked = standoffRounds >= 5 && blocked();
      if (now >= sampleAt) {
        sampleAt = now + 200;
        hist.push({ t: now, act: activity, thr });
        while (hist.length > 0 && now - hist[0].t > LL_PLOT) hist.shift();
      }

      // ---- draw
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · LIVELOCK',
        'THE POLITE CORRIDOR',
        'Two agents, one narrow corridor. Both are very polite — and neither ever gets through.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const corH = 128;
      w10Box(ctx, x0, top, W, corH, NET_PANEL, NET_LINE);
      const laneYs = [top + corH * 0.32, top + corH * 0.72];
      ctx.fillStyle = NET_BG;
      ctx.fillRect(x0 + 2, laneYs[0] - 22, W - 4, 44);
      ctx.fillRect(x0 + 2, laneYs[1] - 22, W - 4, 44);
      w7Text(ctx, 'LANE 0', x0 + 8, laneYs[0] - 26 + 8, `600 8px ${W7_MONO}`, 'rgba(220,218,226,0.35)');
      w7Text(ctx, 'LANE 1', x0 + 8, laneYs[1] - 26 + 8, `600 8px ${W7_MONO}`, 'rgba(220,218,226,0.35)');
      const drawAgent = (a: LlAgent, label: string, col: string) => {
        const ax = x0 + a.x;
        const ay = laneYs[0] + (laneYs[1] - laneYs[0]) * a.laneY;
        const isBlocked = blocked();
        ctx.fillStyle = isBlocked && !livelocked ? W7_AMBER : livelocked ? W7_RED : col;
        ctx.fillRect(ax - 14, ay - 14, 28, 28);
        ctx.fillStyle = NET_BG;
        ctx.fillRect(ax + (a.dir > 0 ? 3 : -9), ay - 4, 6, 6);
        w7Text(ctx, label, ax, ay + 26, `700 9px ${W7_PIX}`, col, 'center');
        if (xOn && a.mode === 'wait') {
          const f = a.waitTotal > 0 ? a.waitTicks / a.waitTotal : 0;
          ctx.fillStyle = NET_BG;
          ctx.fillRect(ax - 22, ay - 30, 44, 7);
          ctx.fillStyle = NET_CYAN;
          ctx.fillRect(ax - 22, ay - 30, 44 * f, 7);
          w7Text(ctx, `${a.waitTicks}t`, ax, ay - 34, `700 8px ${W7_MONO}`, NET_CYAN, 'center');
        }
        if (xOn && a.mode === 'move') w7Text(ctx, `k=${a.k}`, ax, ay - 20, `600 8px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
      };
      drawAgent(A, 'AGENT A →', NET_CYAN);
      drawAgent(B, '← AGENT B', '#a78bfa');
      if (blocked()) {
        const mx = x0 + (A.x + B.x) / 2;
        const flash = 0.5 + 0.5 * Math.sin(now / 90);
        w7Text(ctx, '✕', mx, laneYs[A.lane] + 6, `700 18px ${W7_MONO}`, `rgba(244,91,122,${0.5 + 0.5 * flash})`, 'center');
      }

      // buttons + mode line
      hits = [];
      const by = top + corH + 12;
      w12Btn(ctx, hits, hover, 'reset', 'RESET CORRIDOR', x0, by, 170, 30, NET_CYAN);
      w7Text(
        ctx,
        backoffOn ? 'RANDOMIZED EXPONENTIAL BACKOFF · asymmetric waits break the tie' : 'SYMMETRIC DETERMINISTIC YIELD · both step to the same lane, same tick',
        x0 + 184,
        by + 19,
        `700 10px ${W7_MONO}`,
        backoffOn ? W7_GREEN : W7_RED
      );

      // x-ray plot
      if (xOn) {
        const py = by + 42;
        const ph = Math.max(80, h - py - 40);
        w10Box(ctx, x0, py, W, ph, NET_PANEL, NET_LINE);
        w7Text(ctx, 'CPU ACTIVITY %  vs  USEFUL THROUGHPUT (passes/min)', x0 + 10, py + 15, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.7)');
        const gx = x0 + 12;
        const gw = W - 24;
        const gy = py + 24;
        const gh = ph - 34;
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.beginPath();
        ctx.moveTo(gx, gy + gh);
        ctx.lineTo(gx + gw, gy + gh);
        ctx.stroke();
        const trace = (get: (p: { act: number; thr: number }) => number, col: string) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          hist.forEach((p, i) => {
            const tx = gx + gw - ((now - p.t) / LL_PLOT) * gw;
            const ty = gy + gh - Math.min(1, get(p)) * gh;
            if (i === 0) ctx.moveTo(tx, ty);
            else ctx.lineTo(tx, ty);
          });
          ctx.stroke();
        };
        trace((p) => p.act / 100, W7_AMBER);
        trace((p) => p.thr / 30, NET_CYAN);
        w7Text(ctx, `■ activity ${activity.toFixed(0)}%`, gx + gw, gy + 10, `600 9px ${W7_MONO}`, W7_AMBER, 'right');
        w7Text(ctx, `■ throughput ${thr.toFixed(1)}/min`, gx + gw, gy + 22, `600 9px ${W7_MONO}`, NET_CYAN, 'right');
      }

      const stateTxt = livelocked ? 'LIVELOCKED' : 'FLOWING';
      w7Text(
        ctx,
        `USEFUL PASSES ${passes}   WASTED RETRIES ${wasted}   STATE ${stateTxt}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        livelocked ? W7_RED : W7_GREEN
      );
      frame += 1;
      if (frame % 6 === 0) report(`PASSES ${passes} · RETRIES ${wasted} · ${stateTxt}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ----------------------------------------------------------------------------
   LAB 51: ATOMICITY (direct writes vs write-ahead-log all-or-nothing transaction)
   ---------------------------------------------------------------------------- */
const AT_GOLD0 = 500;
const AT_ORE0 = 5;
const AT_ORE_VAL = 20;
const AT_SWORD_VAL = 140;
const AT_COST_G = 100;
const AT_COST_ORE = 2;
const AT_STEPS = ['1. DEDUCT 100g', '2. CONSUME 2 ORE', '3. GRANT RELIC SWORD'];

interface AtInv {
  gold: number;
  ore: number;
  sword: number;
}
const atValue = (i: AtInv) => i.gold + i.ore * AT_ORE_VAL + i.sword * AT_SWORD_VAL;
const AT_TOTAL = AT_GOLD0 + AT_ORE0 * AT_ORE_VAL;

const AtomicityLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const delay = params.delay ?? 300;
  const propsRef = useRef({ enabled, delay, xray, onReadout });
  propsRef.current = { enabled, delay, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    type Phase = 'idle' | 'step' | 'crashed' | 'recover';
    let atomic = propsRef.current.enabled;
    let inv: AtInv = { gold: AT_GOLD0, ore: AT_ORE0, sword: 0 };
    let staged: AtInv | null = null;
    let phase: Phase = 'idle';
    let step = 0; // 0..2 index of step in flight
    let stepStart = 0;
    let phaseStart = 0;
    let crashArmed = true;
    let rollbacks = 0;
    let completed = 0;
    let txn = 0;
    let done: boolean[] = [false, false, false];
    let failedAt = -1;
    const wal: { text: string; col: string }[] = [];
    let msg = '';
    let msgCol = W7_GREEN;
    let msgAt = 0;
    let hits: W10Hit[] = [];
    let hover = '';
    const log = (text: string, col: string) => {
      wal.push({ text, col });
      if (wal.length > 16) wal.shift();
    };
    const say = (t: string, c: string, now: number) => {
      msg = t;
      msgCol = c;
      msgAt = now;
    };
    const restart = () => {
      atomic = propsRef.current.enabled;
      inv = { gold: AT_GOLD0, ore: AT_ORE0, sword: 0 };
      staged = null;
      phase = 'idle';
      step = 0;
      done = [false, false, false];
      failedAt = -1;
      rollbacks = 0;
      completed = 0;
      txn = 0;
      wal.length = 0;
      msg = '';
    };
    const execute = (now: number) => {
      if (phase === 'step' || phase === 'crashed' || phase === 'recover') return;
      if (inv.gold < AT_COST_G || inv.ore < AT_COST_ORE) {
        say('INSUFFICIENT FUNDS — RESET INVENTORY', W7_AMBER, now);
        return;
      }
      txn += 1;
      done = [false, false, false];
      failedAt = -1;
      phase = 'step';
      step = 0;
      stepStart = now;
      staged = null;
      wal.length = 0;
      if (atomic) {
        staged = { ...inv };
        log(`TXN #${txn} BEGIN`, NET_CYAN);
      } else log(`TXN #${txn} start · no log, writes hit the live table`, 'rgba(220,218,226,0.6)');
    };
    const finishStep = (now: number) => {
      const i = step;
      if (atomic && staged) {
        if (i === 0) staged.gold -= AT_COST_G;
        if (i === 1) staged.ore -= AT_COST_ORE;
        if (i === 2) staged.sword += 1;
        log(`STAGE ${i + 1} · ${AT_STEPS[i].slice(3).toLowerCase()} (buffered)`, NET_CYAN);
      } else {
        if (i === 0) inv.gold -= AT_COST_G;
        if (i === 1) inv.ore -= AT_COST_ORE;
        if (i === 2) inv.sword += 1;
        log(`WRITE ${i + 1} · ${AT_STEPS[i].slice(3).toLowerCase()} (durable)`, W7_AMBER);
      }
      done[i] = true;
      if (i === 1 && crashArmed) {
        phase = 'crashed';
        phaseStart = now;
        failedAt = 2;
        log('!! SERVER CRASH before step 3', W7_RED);
        say('SERVER CRASHED MID-TRADE', W7_RED, now);
        soundEngine.playHit(0.8, 0.6, false);
        return;
      }
      if (i === 2) {
        if (atomic && staged) {
          inv = { ...staged };
          staged = null;
          log('COMMIT · all 3 steps applied atomically', W7_GREEN);
        }
        completed += 1;
        phase = 'idle';
        say('TRADE COMPLETE', W7_GREEN, now);
        soundEngine.playKnobTick(0.9);
        return;
      }
      step = i + 1;
      stepStart = now;
    };

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        const now = performance.now();
        if (id === 'exec') execute(now);
        else if (id === 'crash') crashArmed = !crashArmed;
        else if (id === 'reset') restart();
      }
    );

    let rafId = 0;
    let frame = 0;
    const loop = (now: number) => {
      const { enabled: at, delay: dly, xray: xOn, onReadout: report } = propsRef.current;
      if (at !== atomic) restart();

      if (phase === 'step' && now - stepStart >= dly) finishStep(now);
      if (phase === 'crashed' && now - phaseStart > 900) {
        if (atomic) {
          phase = 'recover';
          phaseStart = now;
          log('RECOVERY · no COMMIT record found', NET_CYAN);
        } else {
          phase = 'idle';
          log('RESTART · no WAL to replay — half-applied state persists', W7_RED);
          say('RESTARTED WITH CORRUPTED STATE', W7_RED, now);
        }
      }
      if (phase === 'recover' && now - phaseStart > 800) {
        staged = null;
        done = [false, false, false];
        failedAt = -1;
        rollbacks += 1;
        phase = 'idle';
        log('ROLLBACK · staged changes discarded', W7_GREEN);
        say('ROLLED BACK — NOTHING LOST', W7_GREEN, now);
        soundEngine.playKnobTick(0.9);
      }

      const value = atValue(inv);
      const intact = value === AT_TOTAL;
      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · ATOMICITY',
        'THE PLAYER TRADE',
        'Three writes make one trade. Pull the plug mid-way and see what the player is left with.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const invW = Math.min(250, W * 0.3);
      const rightW = xOn ? Math.min(330, W * 0.36) : 0;
      const midW = W - invW - rightW - (xOn ? 20 : 10);
      const panelH = Math.max(210, h - top - 110);

      // inventory
      w10Box(ctx, x0, top, invW, panelH, NET_PANEL, intact ? NET_LINE : W7_RED, intact ? 1 : 2);
      w7Text(ctx, 'PLAYER INVENTORY (LIVE DB)', x0 + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      const row = (i: number, label: string, val: string, col: string) => {
        const ry = top + 34 + i * 54;
        w7Text(ctx, label, x0 + 12, ry + 10, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
        w7Text(ctx, val, x0 + 12, ry + 40, `700 28px ${W7_HEAD}`, col);
      };
      row(0, 'GOLD', `${inv.gold}g`, inv.gold === AT_GOLD0 ? '#ffffff' : W7_AMBER);
      row(1, 'ORE', `${inv.ore}`, inv.ore === AT_ORE0 ? '#ffffff' : W7_AMBER);
      row(2, 'RELIC SWORD', inv.sword ? '✔ OWNED' : '— none', inv.sword ? W7_GREEN : 'rgba(220,218,226,0.45)');
      w7Text(ctx, `VALUE ${value} / ${AT_TOTAL}`, x0 + 12, top + panelH - 12, `700 10px ${W7_MONO}`, intact ? W7_GREEN : W7_RED);

      // steps
      const mx = x0 + invW + 10;
      w10Box(ctx, mx, top, midW, panelH, NET_PANEL, NET_LINE);
      const srv = phase === 'crashed' ? 'CRASHED' : phase === 'recover' ? 'RECOVERING' : 'ONLINE';
      const srvCol = phase === 'crashed' ? W7_RED : phase === 'recover' ? W7_AMBER : W7_GREEN;
      w7Text(ctx, 'TRADE PIPELINE', mx + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      w7Text(ctx, `SERVER ${srv}`, mx + midW - 10, top + 16, `700 9px ${W7_PIX}`, srvCol, 'right');
      const shH = Math.min(56, (panelH - 90) / 3);
      for (let i = 0; i < 3; i += 1) {
        const sy = top + 30 + i * (shH + 8);
        const running = phase === 'step' && step === i;
        const isDone = done[i];
        const failed = failedAt === i && phase !== 'step';
        const col = failed ? W7_RED : isDone ? (atomic ? NET_CYAN : W7_AMBER) : running ? '#ffffff' : NET_LINE;
        w10Box(ctx, mx + 10, sy, midW - 20, shH, NET_BG, col, 2);
        w7Text(ctx, AT_STEPS[i], mx + 20, sy + 20, `700 11px ${W7_MONO}`, '#ffffff');
        w7Text(
          ctx,
          failed ? 'NEVER RAN' : isDone ? (atomic ? 'STAGED' : 'APPLIED') : running ? 'RUNNING…' : 'PENDING',
          mx + 20,
          sy + 36,
          `700 9px ${W7_MONO}`,
          failed ? W7_RED : isDone ? col : 'rgba(220,218,226,0.5)'
        );
        if (running) {
          const f = Math.min(1, (now - stepStart) / dly);
          ctx.fillStyle = NET_PANEL_2;
          ctx.fillRect(mx + 20, sy + shH - 10, midW - 40, 4);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(mx + 20, sy + shH - 10, (midW - 40) * f, 4);
        }
        if (i === 1 && crashArmed) w7Text(ctx, '💥 crash armed', mx + midW - 20, sy + 20, `700 9px ${W7_MONO}`, W7_RED, 'right');
      }
      if (msg && now - msgAt < 4000) {
        w7Text(ctx, msg, mx + midW / 2, top + panelH - 12, `700 11px ${W7_PIX}`, msgCol, 'center');
      }

      // x-ray: WAL + invariant
      if (xOn) {
        const rx = mx + midW + 10;
        w10Box(ctx, rx, top, rightW, panelH, NET_BG, NET_LINE);
        w7Text(ctx, atomic ? 'WRITE-AHEAD LOG' : 'DIRECT WRITE LOG (no WAL)', rx + 10, top + 16, `700 9px ${W7_PIX}`, atomic ? NET_CYAN : W7_AMBER);
        const rows = Math.max(1, Math.floor((panelH - 110) / 13));
        const shown = wal.slice(-rows);
        shown.forEach((l, i) => w7Text(ctx, w10Fit(ctx, l.text, rightW - 20), rx + 10, top + 34 + i * 13, `500 9px ${W7_MONO}`, l.col));
        if (wal.length === 0) w7Text(ctx, 'Press EXECUTE TRADE…', rx + 10, top + 34, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.35)');
        const iy = top + panelH - 70;
        ctx.strokeStyle = NET_LINE;
        ctx.beginPath();
        ctx.moveTo(rx + 8, iy - 6);
        ctx.lineTo(rx + rightW - 8, iy - 6);
        ctx.stroke();
        w7Text(ctx, 'CONSERVATION OF VALUE', rx + 10, iy + 8, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.7)');
        w7Text(ctx, 'gold + 20·ore + 140·sword', rx + 10, iy + 22, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
        w7Text(ctx, `${value} ${intact ? '==' : '!='} ${AT_TOTAL}  ${intact ? '✓ HOLDS' : `✗ BROKEN (${value - AT_TOTAL}g)`}`, rx + 10, iy + 40, `700 11px ${W7_MONO}`, intact ? W7_GREEN : W7_RED);
        if (atomic && staged) {
          w7Text(ctx, `staged: ${staged.gold}g · ${staged.ore} ore · ${staged.sword} sword`, rx + 10, iy + 56, `600 9px ${W7_MONO}`, NET_CYAN);
        }
      }

      // buttons
      hits = [];
      const by = top + panelH + 10;
      const busy = phase !== 'idle';
      w12Btn(ctx, hits, hover, 'exec', busy ? 'TRADE IN PROGRESS…' : 'EXECUTE TRADE', x0, by, 190, 30, NET_CYAN, busy);
      w12Btn(ctx, hits, hover, 'crash', crashArmed ? 'CRASH AT STEP 2: ARMED' : 'SIMULATE CRASH AT STEP 2', x0 + 200, by, 220, 30, W7_RED, crashArmed);
      w12Btn(ctx, hits, hover, 'reset', 'RESET INVENTORY', x0 + 430, by, 160, 30, 'rgba(220,218,226,0.7)');
      w7Text(
        ctx,
        atomic ? 'ATOMIC · WAL buffers writes, COMMIT or ROLLBACK' : 'NON-ATOMIC · every step is durable the moment it runs',
        x0,
        by + 50,
        `700 10px ${W7_MONO}`,
        atomic ? W7_GREEN : W7_RED
      );

      const integ = intact ? 'INTACT' : 'CORRUPTED';
      w7Text(
        ctx,
        `VALUE INTEGRITY ${integ}   ROLLBACKS ${rollbacks}   COMPLETED TRADES ${completed}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        intact ? W7_GREEN : W7_RED
      );
      frame += 1;
      if (frame % 6 === 0) report(`${integ} · ROLLBACKS ${rollbacks} · TRADES ${completed}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   WAVE 13 LABS (World 02): Floating-Point Determinism, Large-World Origin Rebasing,
   Linearizability, Fuzzing, Property-Based Testing
   ============================================================================ */

/* ----------------------------------------------------------------------------
   LAB: FLOATING-POINT DETERMINISM (real float32 FMA vs non-FMA rounding, real Q16.16 integer math)
   ---------------------------------------------------------------------------- */
/* ---- FLOAT DETERMINISM PURE SIM ---- */
const FPD_N = 14;
const FPD_W = 100; // world units
const FPD_H = 62;
const FPD_R = 4.5;
const FPD_DT = 1 / 60;
const FPD_TICKS = 600;
const FPD_ONE = 65536;
const FPD_LUT_N = 16384;
const FPD_LUT_SIN: Int32Array = (() => {
  const t = new Int32Array(FPD_LUT_N);
  for (let i = 0; i < FPD_LUT_N; i += 1) t[i] = Math.round(Math.sin((i / FPD_LUT_N) * Math.PI * 2) * FPD_ONE);
  return t;
})();

const fpdF32 = new Float32Array(1);
const fpdU32 = new Uint32Array(fpdF32.buffer);
const fpdBits = (v: number): number => {
  fpdF32[0] = v;
  return fpdU32[0];
};
/** Monotonic integer key so |key(a)-key(b)| is the ULP distance between two float32 values. */
const fpdOrdered = (v: number): number => {
  const b = fpdBits(v);
  return b & 0x80000000 ? -(b & 0x7fffffff) : b;
};
const fpdUlpDist = (a: number, b: number): number => Math.abs(fpdOrdered(a) - fpdOrdered(b));
const fpdNudge = (v: number, dir: number): number => {
  if (v === 0 || !Number.isFinite(v)) return v;
  fpdF32[0] = v;
  fpdU32[0] = (fpdU32[0] + (v > 0 ? dir : -dir)) >>> 0;
  return fpdF32[0];
};

type FpdArch = 'x86' | 'arm';
interface FpdState {
  px: Float32Array;
  py: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  ix: Int32Array; // fixed-point mirror
  iy: Int32Array;
  ivx: Int32Array;
  ivy: Int32Array;
}
const fpdInit = (): FpdState => {
  const s: FpdState = {
    px: new Float32Array(FPD_N),
    py: new Float32Array(FPD_N),
    vx: new Float32Array(FPD_N),
    vy: new Float32Array(FPD_N),
    ix: new Int32Array(FPD_N),
    iy: new Int32Array(FPD_N),
    ivx: new Int32Array(FPD_N),
    ivy: new Int32Array(FPD_N),
  };
  for (let i = 0; i < FPD_N; i += 1) {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const x = 12 + col * 19 + (row % 2) * 7;
    const y = 10 + row * 20;
    const ang = 0.9 + i * 0.71;
    const sp = 26 + (i % 4) * 5;
    s.px[i] = x;
    s.py[i] = y;
    s.vx[i] = Math.cos(ang) * sp;
    s.vy[i] = Math.sin(ang) * sp;
    s.ix[i] = Math.round(x * FPD_ONE);
    s.iy[i] = Math.round(y * FPD_ONE);
    s.ivx[i] = Math.round(Math.cos(ang) * sp * FPD_ONE);
    s.ivy[i] = Math.round(Math.sin(ang) * sp * FPD_ONE);
  }
  return s;
};

/* --- float32 stepping, two "CPUs" --- */
const fpdStepFloat = (s: FpdState, tick: number, arch: FpdArch) => {
  const fr = Math.fround;
  const fused = arch === 'x86';
  // x86: fused multiply-add (single rounding). ARM64 (here, FMA contraction off): two roundings.
  const madd = (a: number, b: number, c: number) => (fused ? fr(a * b + c) : fr(fr(a * b) + c));
  // trig: x86 libm-style correctly rounded result; ARM64 vectorised polynomial lands 1 ULP off on ~1/4 of inputs
  let trigCalls = 0;
  const sinF = (x: number) => {
    const r = fr(Math.sin(x));
    if (fused) return r;
    trigCalls += 1;
    return (fpdBits(r) + trigCalls) % 4 === 0 ? fpdNudge(r, 1) : r;
  };
  const cosF = (x: number) => {
    const r = fr(Math.cos(x));
    if (fused) return r;
    trigCalls += 1;
    return (fpdBits(r) + trigCalls) % 4 === 0 ? fpdNudge(r, -1) : r;
  };
  const { px, py, vx, vy } = s;
  for (let i = 0; i < FPD_N; i += 1) {
    const ang = fr(fr(0.045) * sinF(fr(fr(0.07) * tick + i)));
    const c = cosF(ang);
    const sn = sinF(ang);
    const nvx = madd(vx[i], c, fr(-fr(vy[i] * sn)));
    const nvy = madd(vx[i], sn, fr(vy[i] * c));
    vx[i] = nvx;
    vy[i] = nvy;
    px[i] = madd(vx[i], FPD_DT, px[i]);
    py[i] = madd(vy[i], FPD_DT, py[i]);
    if (px[i] < FPD_R) {
      px[i] = fr(2 * FPD_R - px[i]);
      vx[i] = -vx[i];
    } else if (px[i] > FPD_W - FPD_R) {
      px[i] = fr(2 * (FPD_W - FPD_R) - px[i]);
      vx[i] = -vx[i];
    }
    if (py[i] < FPD_R) {
      py[i] = fr(2 * FPD_R - py[i]);
      vy[i] = -vy[i];
    } else if (py[i] > FPD_H - FPD_R) {
      py[i] = fr(2 * (FPD_H - FPD_R) - py[i]);
      vy[i] = -vy[i];
    }
  }
  for (let i = 0; i < FPD_N; i += 1) {
    for (let j = i + 1; j < FPD_N; j += 1) {
      const dx = fr(px[j] - px[i]);
      const dy = fr(py[j] - py[i]);
      const d2 = madd(dx, dx, fr(dy * dy));
      if (d2 >= 4 * FPD_R * FPD_R || d2 === 0) continue;
      const d = fr(Math.sqrt(d2));
      const nx = fr(dx / d);
      const ny = fr(dy / d);
      const dvx = fr(vx[i] - vx[j]);
      const dvy = fr(vy[i] - vy[j]);
      const vn = madd(dvx, nx, fr(dvy * ny));
      if (vn <= 0) continue;
      vx[i] = fr(vx[i] - fr(vn * nx));
      vy[i] = fr(vy[i] - fr(vn * ny));
      vx[j] = fr(vx[j] + fr(vn * nx));
      vy[j] = fr(vy[j] + fr(vn * ny));
      const push = fr(fr(2 * FPD_R - d) * 0.5);
      px[i] = fr(px[i] - fr(push * nx));
      py[i] = fr(py[i] - fr(push * ny));
      px[j] = fr(px[j] + fr(push * nx));
      py[j] = fr(py[j] + fr(push * ny));
    }
  }
};

/* --- Q16.16 stepping: identical integer code on every CPU --- */
const fpdMul = (a: number, b: number): number => {
  const ah = a >> 16;
  const al = a & 0xffff;
  return (ah * b + Math.floor((al * b) / 65536)) | 0;
};
const fpdDiv = (a: number, b: number): number => Math.floor((a * 65536) / b) | 0;
const fpdSqrt = (a: number): number => (a <= 0 ? 0 : Math.floor(Math.sqrt(a * 65536)) | 0);
const fpdSinQ = (turns: number): number => FPD_LUT_SIN[turns & (FPD_LUT_N - 1)]; // turns in 1/1024 of a circle
const fpdCosQ = (turns: number): number => FPD_LUT_SIN[(turns + FPD_LUT_N / 4) & (FPD_LUT_N - 1)];
const fpdStepFixed = (s: FpdState, tick: number) => {
  const { ix, iy, ivx, ivy } = s;
  const R = FPD_R * FPD_ONE;
  const W = FPD_W * FPD_ONE;
  const H = FPD_H * FPD_ONE;
  const DT = Math.round(FPD_ONE / 60);
  for (let i = 0; i < FPD_N; i += 1) {
    // angle = 0.045 * sin(0.07 t + i)  (rad)  -> LUT index in 1/1024 turns
    const a1 = Math.round(((0.07 * tick + i) / (Math.PI * 2)) * FPD_LUT_N);
    const angRad = fpdMul(Math.round(0.045 * FPD_ONE), fpdSinQ(a1));
    const idx = Math.round((angRad / FPD_ONE / (Math.PI * 2)) * FPD_LUT_N);
    const c = fpdCosQ(idx);
    const sn = fpdSinQ(idx);
    const nvx = (fpdMul(ivx[i], c) - fpdMul(ivy[i], sn)) | 0;
    const nvy = (fpdMul(ivx[i], sn) + fpdMul(ivy[i], c)) | 0;
    ivx[i] = nvx;
    ivy[i] = nvy;
    ix[i] = (ix[i] + fpdMul(ivx[i], DT)) | 0;
    iy[i] = (iy[i] + fpdMul(ivy[i], DT)) | 0;
    if (ix[i] < R) {
      ix[i] = 2 * R - ix[i];
      ivx[i] = -ivx[i];
    } else if (ix[i] > W - R) {
      ix[i] = 2 * (W - R) - ix[i];
      ivx[i] = -ivx[i];
    }
    if (iy[i] < R) {
      iy[i] = 2 * R - iy[i];
      ivy[i] = -ivy[i];
    } else if (iy[i] > H - R) {
      iy[i] = 2 * (H - R) - iy[i];
      ivy[i] = -ivy[i];
    }
  }
  for (let i = 0; i < FPD_N; i += 1) {
    for (let j = i + 1; j < FPD_N; j += 1) {
      const dx = (ix[j] - ix[i]) | 0;
      const dy = (iy[j] - iy[i]) | 0;
      const d2 = (fpdMul(dx, dx) + fpdMul(dy, dy)) | 0;
      if (d2 >= 4 * FPD_R * FPD_R * FPD_ONE || d2 <= 0) continue;
      const d = fpdSqrt(d2);
      if (d <= 0) continue;
      const nx = fpdDiv(dx, d);
      const ny = fpdDiv(dy, d);
      const dvx = (ivx[i] - ivx[j]) | 0;
      const dvy = (ivy[i] - ivy[j]) | 0;
      const vn = (fpdMul(dvx, nx) + fpdMul(dvy, ny)) | 0;
      if (vn <= 0) continue;
      ivx[i] = (ivx[i] - fpdMul(vn, nx)) | 0;
      ivy[i] = (ivy[i] - fpdMul(vn, ny)) | 0;
      ivx[j] = (ivx[j] + fpdMul(vn, nx)) | 0;
      ivy[j] = (ivy[j] + fpdMul(vn, ny)) | 0;
      const push = (fpdMul(2 * R - d, FPD_ONE / 2)) | 0;
      ix[i] = (ix[i] - fpdMul(push, nx)) | 0;
      iy[i] = (iy[i] - fpdMul(push, ny)) | 0;
      ix[j] = (ix[j] + fpdMul(push, nx)) | 0;
      iy[j] = (iy[j] + fpdMul(push, ny)) | 0;
    }
  }
};


const fpdHex32 = (bits: number): string => (bits >>> 0).toString(16).toUpperCase().padStart(8, '0');

const FloatDeterminismLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const speed = params.speed ?? 2;
  const propsRef = useRef({ enabled, speed, xray, onReadout });
  propsRef.current = { enabled, speed, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let fixed = propsRef.current.enabled;
    let A = fpdInit();
    let B = fpdInit();
    let tick = 0;
    let acc = 0;
    let hist = new Float64Array(FPD_TICKS);
    let ulpNow = 0;
    let driftUnits = 0;
    let worstBall = 0;
    let firstDiffTick = -1;
    let desyncTick = -1;
    let scalePx = 8;
    let hits: W10Hit[] = [];
    let hover = '';

    const restart = () => {
      fixed = propsRef.current.enabled;
      A = fpdInit();
      B = fpdInit();
      tick = 0;
      acc = 0;
      hist = new Float64Array(FPD_TICKS);
      ulpNow = 0;
      driftUnits = 0;
      worstBall = 0;
      firstDiffTick = -1;
      desyncTick = -1;
    };
    const posX = (s: FpdState, i: number) => (fixed ? s.ix[i] / FPD_ONE : s.px[i]);
    const posY = (s: FpdState, i: number) => (fixed ? s.iy[i] / FPD_ONE : s.py[i]);
    const measure = () => {
      let m = 0;
      let u = 0;
      let wb = 0;
      for (let i = 0; i < FPD_N; i += 1) {
        const d = fixed
          ? Math.abs(A.ix[i] - B.ix[i]) + Math.abs(A.iy[i] - B.iy[i])
          : Math.hypot(A.px[i] - B.px[i], A.py[i] - B.py[i]);
        const ul = fixed ? 0 : Math.max(fpdUlpDist(A.px[i], B.px[i]), fpdUlpDist(A.py[i], B.py[i]));
        if (d > m) m = d;
        if (ul >= u) {
          u = ul;
          wb = i;
        }
      }
      driftUnits = fixed ? m / FPD_ONE : m;
      ulpNow = u;
      worstBall = wb;
      hist[tick - 1] = driftUnits;
      if (firstDiffTick < 0 && (driftUnits > 0 || u > 0)) firstDiffTick = tick;
      if (desyncTick < 0 && driftUnits * scalePx > 3) desyncTick = tick;
    };

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        if (id === 'reset') restart();
      }
    );

    const bitRow = (x: number, y: number, bits: number, other: number, cell: number, col: string) => {
      for (let b = 31; b >= 0; b -= 1) {
        const i = 31 - b;
        const cx = x + i * cell + (i > 0 ? 2 : 0) + (i > 8 ? 2 : 0);
        const v = (bits >>> b) & 1;
        const differs = ((bits ^ other) >>> b) & 1;
        ctx.fillStyle = differs ? W7_RED : v ? col : NET_PANEL_2;
        ctx.fillRect(cx, y, cell - 1, 14);
        if (differs) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx + 0.5, y + 0.5, cell - 2, 13);
        }
      }
    };

    let rafId = 0;
    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: en, speed: sp, xray: xOn, onReadout: report } = propsRef.current;
      if (en !== fixed) restart();

      if (tick < FPD_TICKS) {
        acc += dt * 60 * sp;
        let steps = Math.floor(acc);
        acc -= steps;
        steps = Math.min(steps, 40);
        for (let s = 0; s < steps && tick < FPD_TICKS; s += 1) {
          if (fixed) {
            fpdStepFixed(A, tick);
            fpdStepFixed(B, tick);
          } else {
            fpdStepFloat(A, tick, 'x86');
            fpdStepFloat(B, tick, 'arm');
          }
          tick += 1;
          measure();
        }
      }

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · FLOAT DETERMINISM',
        'ONE SIMULATION, TWO CPUS',
        'Identical code and inputs on x86_64 (FMA) and ARM64 (IEEE). Watch a 1-ULP rounding difference become two different games.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const statusH = 56;
      const botH = xOn ? Math.max(150, Math.min(200, h * 0.32)) : 0;
      const arenaH = Math.max(150, h - top - statusH - botH - (xOn ? 10 : 0));
      const aw = (W - 10) / 2;
      scalePx = Math.max(2, Math.min((aw - 16) / FPD_W, (arenaH - 34) / FPD_H));
      const driftPx = driftUnits * scalePx;
      const desynced = driftPx > 3;
      const aCol = NET_CYAN;
      const bCol = W7_AMBER;

      const arena = (ox: number, st: FpdState, label: string, sub: string, col: string, ghost: FpdState | null) => {
        w10Box(ctx, ox, top, aw, arenaH, NET_PANEL, desynced && !fixed ? W7_RED : NET_LINE, desynced && !fixed ? 2 : 1);
        w7Text(ctx, label, ox + 10, top + 16, `700 9px ${W7_PIX}`, col);
        w7Text(ctx, sub, ox + aw - 10, top + 16, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)', 'right');
        const gx = ox + (aw - FPD_W * scalePx) / 2;
        const gy = top + 26;
        ctx.fillStyle = NET_BG;
        ctx.fillRect(gx, gy, FPD_W * scalePx, FPD_H * scalePx);
        ctx.strokeStyle = NET_LINE;
        ctx.lineWidth = 1;
        ctx.strokeRect(gx + 0.5, gy + 0.5, FPD_W * scalePx - 1, FPD_H * scalePx - 1);
        for (let i = 0; i < FPD_N; i += 1) {
          const cx = gx + posX(st, i) * scalePx;
          const cy = gy + posY(st, i) * scalePx;
          if (ghost && xOn) {
            const qx = gx + posX(ghost, i) * scalePx;
            const qy = gy + posY(ghost, i) * scalePx;
            if (Math.hypot(qx - cx, qy - cy) > 0.6) {
              ctx.strokeStyle = W7_RED;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(qx, qy);
              ctx.lineTo(cx, cy);
              ctx.stroke();
            }
            ctx.strokeStyle = 'rgba(255,255,255,0.45)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(qx, qy, FPD_R * scalePx, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(cx, cy, FPD_R * scalePx, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#050507';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          w7Text(ctx, String(i + 1), cx, cy + 3, `700 9px ${W7_MONO}`, '#050507', 'center');
        }
      };
      arena(x0, A, 'CPU A · x86_64 FMA', fixed ? 'Q16.16 integer ALU' : 'fused multiply-add · f32', aCol, null);
      arena(x0 + aw + 10, B, 'CPU B · ARM64 IEEE', fixed ? 'Q16.16 integer ALU' : 'separate mul + add · f32', bCol, A);

      // banner
      const bannerText = fixed
        ? tick > 0
          ? 'BIT-IDENTICAL · 0 ULP'
          : 'READY'
        : desynced
          ? 'DESYNC'
          : ulpNow > 0
            ? 'DIVERGING…'
            : 'IN SYNC';
      const bannerCol = fixed ? W7_GREEN : desynced ? W7_RED : ulpNow > 0 ? W7_AMBER : W7_GREEN;
      ctx.font = `700 11px ${W7_PIX}`;
      const bw = ctx.measureText(bannerText).width + 20;
      w10Box(ctx, x0 + W / 2 - bw / 2, top + arenaH - 28, bw, 22, NET_BG, bannerCol, 2);
      w7Text(ctx, bannerText, x0 + W / 2, top + arenaH - 13, `700 11px ${W7_PIX}`, bannerCol, 'center');

      // x-ray
      if (xOn) {
        const by = top + arenaH + 10;
        const bw1 = Math.min(430, W * 0.5);
        w10Box(ctx, x0, by, bw1, botH, NET_BG, NET_LINE);
        const k = worstBall;
        w7Text(ctx, `BIT COMPARE · ball ${k + 1} x-coordinate`, x0 + 10, by + 16, `700 9px ${W7_PIX}`, NET_CYAN);
        const cell = Math.max(7, Math.min(11, (bw1 - 30) / 32));
        const bitsA = fixed ? A.ix[k] >>> 0 : fpdBits(A.px[k]);
        const bitsB = fixed ? B.ix[k] >>> 0 : fpdBits(B.px[k]);
        w7Text(ctx, 'A', x0 + 8, by + 44, `700 10px ${W7_MONO}`, aCol);
        w7Text(ctx, 'B', x0 + 8, by + 68, `700 10px ${W7_MONO}`, bCol);
        const bx = x0 + 22;
        bitRow(bx, by + 33, bitsA, bitsB, cell, aCol);
        bitRow(bx, by + 57, bitsB, bitsA, cell, bCol);
        w7Text(ctx, fixed ? 'sign + 15 int + 16 frac (Q16.16)' : 'sign | exponent (8) | mantissa (23)', bx, by + 92, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
        w7Text(ctx, `A 0x${fpdHex32(bitsA)}   B 0x${fpdHex32(bitsB)}`, bx, by + 110, `700 10px ${W7_MONO}`, '#ffffff');
        const diffBits = (() => {
          let v = (bitsA ^ bitsB) >>> 0;
          let c = 0;
          while (v) {
            c += v & 1;
            v >>>= 1;
          }
          return c;
        })();
        w7Text(
          ctx,
          fixed ? 'XOR = 0x00000000 · every bit equal' : `XOR = 0x${fpdHex32(bitsA ^ bitsB)} · ${diffBits} bits differ · ${ulpNow.toLocaleString()} ULP`,
          bx,
          by + 128,
          `700 10px ${W7_MONO}`,
          fixed || diffBits === 0 ? W7_GREEN : W7_RED
        );
        if (botH > 150) w7Text(ctx, fixed ? 'integer add/mul/shift are exact: no rounding mode, no FMA' : 'FMA rounds once, mul+add rounds twice: legal under IEEE-754, different bits', bx, by + 146, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)');

        // divergence plot
        const px0 = x0 + bw1 + 10;
        const pw = W - bw1 - 10;
        w10Box(ctx, px0, by, pw, botH, NET_BG, NET_LINE);
        w7Text(ctx, 'DIVERGENCE vs TICK (log scale)', px0 + 10, by + 16, `700 9px ${W7_PIX}`, NET_CYAN);
        const gx = px0 + 44;
        const gw = pw - 58;
        const gy = by + 26;
        const gh = botH - 44;
        ctx.strokeStyle = NET_LINE;
        ctx.lineWidth = 1;
        const decades = [-8, -6, -4, -2, 0, 2];
        for (const dcd of decades) {
          const yy = gy + gh * (1 - (dcd + 8) / 10);
          ctx.beginPath();
          ctx.moveTo(gx, yy);
          ctx.lineTo(gx + gw, yy);
          ctx.stroke();
          w7Text(ctx, `1e${dcd}`, gx - 6, yy + 3, `500 8px ${W7_MONO}`, 'rgba(220,218,226,0.5)', 'right');
        }
        // visible threshold
        const thr = Math.log10(3 / scalePx);
        const ty = gy + gh * (1 - (thr + 8) / 10);
        ctx.strokeStyle = W7_AMBER;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(gx, ty);
        ctx.lineTo(gx + gw, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        w7Text(ctx, 'visible (3 px)', gx + gw - 4, ty - 4, `600 8px ${W7_MONO}`, W7_AMBER, 'right');
        if (fixed) {
          ctx.strokeStyle = W7_GREEN;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(gx, gy + gh);
          ctx.lineTo(gx + (gw * tick) / FPD_TICKS, gy + gh);
          ctx.stroke();
          w7Text(ctx, '0 ULP · flat at zero forever', gx + 8, gy + gh - 8, `700 10px ${W7_MONO}`, W7_GREEN);
        } else {
          ctx.strokeStyle = W7_RED;
          ctx.lineWidth = 2;
          ctx.beginPath();
          let started = false;
          for (let t = 0; t < tick; t += 1) {
            const lv = Math.max(-8, Math.min(2, Math.log10(Math.max(hist[t], 1e-9))));
            const xx = gx + (gw * t) / FPD_TICKS;
            const yy = gy + gh * (1 - (lv + 8) / 10);
            if (!started) {
              ctx.moveTo(xx, yy);
              started = true;
            } else ctx.lineTo(xx, yy);
          }
          ctx.stroke();
          if (firstDiffTick >= 0) {
            const fx = gx + (gw * firstDiffTick) / FPD_TICKS;
            ctx.strokeStyle = W7_AMBER;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(fx, gy);
            ctx.lineTo(fx, gy + gh);
            ctx.stroke();
            w7Text(ctx, `1st ULP @ t${firstDiffTick}`, fx + 4, gy + 10, `600 8px ${W7_MONO}`, W7_AMBER);
          }
          if (desyncTick >= 0) {
            const dx = gx + (gw * desyncTick) / FPD_TICKS;
            ctx.strokeStyle = W7_RED;
            ctx.beginPath();
            ctx.moveTo(dx, gy);
            ctx.lineTo(dx, gy + gh);
            ctx.stroke();
            w7Text(ctx, `DESYNC @ t${desyncTick}`, dx - 4, gy + 22, `700 8px ${W7_MONO}`, W7_RED, 'right');
          }
        }
        w7Text(ctx, 't0', gx, gy + gh + 12, `500 8px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
        w7Text(ctx, `t${FPD_TICKS}`, gx + gw, gy + gh + 12, `500 8px ${W7_MONO}`, 'rgba(220,218,226,0.5)', 'right');
      }

      // buttons + status
      hits = [];
      const by2 = h - statusH + 6;
      w12Btn(ctx, hits, hover, 'reset', 'RESET', x0, by2, 110, 28, NET_CYAN);
      const done = tick >= FPD_TICKS;
      w7Text(ctx, `TICK ${tick} / ${FPD_TICKS}${done ? ' · COMPLETE' : ''}`, x0 + 124, by2 + 18, `700 10px ${W7_MONO}`, 'rgba(220,218,226,0.7)');
      w7Text(ctx, fixed ? 'Q16.16 fixed-point · integer ops + baked trig LUT' : 'FLOAT32 · FMA and libm trig differ by 1 ULP between CPUs', x0 + 300, by2 + 18, `700 10px ${W7_MONO}`, fixed ? W7_GREEN : W7_RED);
      const ulpTxt = ulpNow > 9999999 ? '>10M' : ulpNow.toLocaleString();
      w7Text(
        ctx,
        `DRIFT ${driftPx.toFixed(3)} px   BIT DIFF ${ulpTxt} ULP   MATH ${fixed ? 'Q16.16 FIXED' : 'FLOAT32'}`,
        18,
        h - 8,
        `600 12px ${W7_MONO}`,
        fixed ? W7_GREEN : desynced ? W7_RED : '#ffffff'
      );
      frame += 1;
      if (frame % 6 === 0) report(`DRIFT ${driftPx.toFixed(3)} px · ${ulpTxt} ULP · ${fixed ? 'Q16.16 FIXED' : 'FLOAT32'}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB: LARGE-WORLD COORDINATES / ORIGIN REBASING (real Math.fround float32 pipeline)
   ============================================================================ */
const ORB_R = 24; // orbit radius (m)
const ORB_OMEGA = 0.55; // rad/s
const ORB_GRID = 12; // beacon spacing (m)
const ORB_REBASE_AT = 16; // shift origin when the camera is this far from it (m)
const ORB_HULL: [number, number][] = [
  [4.2, 0],
  [-2.4, 2.6],
  [-1.2, 0],
  [-2.4, -2.6],
];

/** Exact float32 spacing (ULP) at magnitude |x|: 2^(floor(log2|x|) - 23). */
const orbUlp = (x: number): number => {
  const a = Math.abs(x);
  if (a < 1.1754943508222875e-38) return 1.401298464324817e-45;
  return Math.pow(2, Math.floor(Math.log2(a)) - 23);
};
const orbFmtLen = (m: number): string => {
  if (m >= 1000) return `${(m / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 })} km`;
  if (m >= 1) return `${m.toFixed(m >= 100 ? 0 : 1)} m`;
  if (m >= 0.001) return `${(m * 100).toFixed(m >= 0.1 ? 0 : 1)} cm`;
  return `${(m * 1e6).toFixed(m >= 1e-5 ? 1 : 2)} µm`;
};

const OriginRebasingLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const expo = params.dist ?? 6.602;
  const propsRef = useRef({ enabled, expo, xray, onReadout });
  propsRef.current = { enabled, expo, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const fr = Math.fround;
    let phi = 0;
    let paused = false;
    let originX = 0;
    let originY = 0;
    let shifts = 0;
    let flash = 0;
    let lastDist = -1;
    let lastRebase = false;
    let hits: W10Hit[] = [];
    let hover = '';

    const distOf = (e: number) => {
      const v = Math.pow(10, e);
      const digits = Math.pow(10, Math.floor(Math.log10(v)) - 2);
      return Math.max(10, Math.round(v / digits) * digits);
    };
    const resetOrigin = (cx: number, cy: number) => {
      originX = cx;
      originY = cy;
      shifts = 0;
    };

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        if (id === 'pause') paused = !paused;
        if (id === 'reset') {
          phi = 0;
          lastDist = -1;
        }
      }
    );

    let rafId = 0;
    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: reb, expo: ex, xray: xOn, onReadout: report } = propsRef.current;
      const D = distOf(ex);
      const th0 = 0.6;
      const cxW = D * Math.cos(th0); // station centre, float64 world coordinates (metres)
      const cyW = D * Math.sin(th0);
      if (!paused) phi += ORB_OMEGA * dt;
      const shipX = cxW + ORB_R * Math.cos(phi);
      const shipY = cyW + ORB_R * Math.sin(phi);
      const camX = shipX;
      const camY = shipY;
      if (lastDist !== D || lastRebase !== reb) {
        resetOrigin(camX, camY);
        lastDist = D;
        lastRebase = reb;
      }
      if (reb && Math.hypot(camX - originX, camY - originY) > ORB_REBASE_AT) {
        originX = camX;
        originY = camY;
        shifts += 1;
        flash = now;
      }
      if (!reb) {
        originX = 0;
        originY = 0;
      }

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · LARGE WORLD',
        `${orbFmtLen(D)} FROM THE ORIGIN`,
        reb ? 'Floating origin: positions are stored relative to a nearby origin that follows the camera.' : 'Every vertex and the camera live in float32 world space. Far from zero, the numbers get coarse.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const rightW = xOn ? Math.min(310, W * 0.34) : 0;
      const mainW = W - rightW - (xOn ? 10 : 0);
      const panelH = Math.max(230, h - top - 70);
      const mcx = x0 + mainW / 2;
      const mcy = top + panelH / 2;
      const ppm = Math.min(mainW, panelH) / 44;

      w10Box(ctx, x0, top, mainW, panelH, NET_BG, NET_LINE);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 + 1, top + 1, mainW - 2, panelH - 2);
      ctx.clip();

      let maxAbs = 0;
      // The render pipeline. OFF: float32 vertex + float32 camera, subtract in float32 (what a GPU does).
      // ON: subtract the float64 origin first, THEN round to float32.
      const camLx = reb ? fr(camX - originX) : fr(camX);
      const camLy = reb ? fr(camY - originY) : fr(camY);
      const toView = (wx: number, wy: number): [number, number] => {
        const lx = reb ? fr(wx - originX) : fr(wx);
        const ly = reb ? fr(wy - originY) : fr(wy);
        maxAbs = Math.max(maxAbs, Math.abs(lx), Math.abs(ly));
        return [fr(lx - camLx), fr(ly - camLy)];
      };
      const toScreen = (vx: number, vy: number): [number, number] => [mcx + vx * ppm, mcy + vy * ppm];

      // beacon lattice
      const gix = Math.floor(camX / ORB_GRID);
      const giy = Math.floor(camY / ORB_GRID);
      for (let i = -4; i <= 5; i += 1) {
        for (let j = -4; j <= 5; j += 1) {
          const ix = gix + i;
          const iy = giy + j;
          const hh = netHash01(((ix * 73856093) ^ (iy * 19349663)) | 0);
          const wx = ix * ORB_GRID + hh * 5;
          const wy = iy * ORB_GRID + netHash01((hh * 4096) | 0) * 5;
          const [vx, vy] = toView(wx, wy);
          const [sx, sy] = toScreen(vx, vy);
          ctx.fillStyle = 'rgba(220,218,226,0.55)';
          ctx.fillRect(sx - 2, sy - 2, 4, 4);
          if (xOn) {
            const tx = (wx - camX) * ppm + mcx;
            const ty = (wy - camY) * ppm + mcy;
            ctx.strokeStyle = 'rgba(244,91,122,0.55)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(tx, ty);
            ctx.stroke();
          }
        }
      }

      // orbit path and station ring (64 / 20 vertices, each quantised on its own)
      ctx.strokeStyle = 'rgba(6,182,212,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let k = 0; k <= 72; k += 1) {
        const a = (k / 72) * Math.PI * 2;
        const [vx, vy] = toView(cxW + ORB_R * Math.cos(a), cyW + ORB_R * Math.sin(a));
        const [sx, sy] = toScreen(vx, vy);
        if (k === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.strokeStyle = W7_AMBER;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k <= 20; k += 1) {
        const a = (k / 20) * Math.PI * 2;
        const [vx, vy] = toView(cxW + 8 * Math.cos(a), cyW + 8 * Math.sin(a));
        const [sx, sy] = toScreen(vx, vy);
        if (k === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        const [ax, ay] = toView(cxW, cyW);
        const [bx, by] = toView(cxW + 8 * Math.cos(a), cyW + 8 * Math.sin(a));
        const [sax, say] = toScreen(ax, ay);
        const [sbx, sby] = toScreen(bx, by);
        ctx.beginPath();
        ctx.moveTo(sax, say);
        ctx.lineTo(sbx, sby);
        ctx.stroke();
      }

      // spacecraft hull
      const heading = phi + Math.PI / 2;
      const hc = Math.cos(heading);
      const hs = Math.sin(heading);
      const hullWorld = ORB_HULL.map(([lx, ly]) => [shipX + lx * hc - ly * hs, shipY + lx * hs + ly * hc] as [number, number]);
      const hullScr = hullWorld.map(([wx, wy]) => {
        const [vx, vy] = toView(wx, wy);
        return toScreen(vx, vy);
      });
      if (xOn) {
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        hullWorld.forEach(([wx, wy], i) => {
          const tx = (wx - camX) * ppm + mcx;
          const ty = (wy - camY) * ppm + mcy;
          if (i === 0) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        });
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = reb ? NET_CYAN : W7_AMBER;
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.beginPath();
      hullScr.forEach(([sx, sy], i) => {
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // rebase flash
      const age = now - flash;
      if (reb && age < 350) {
        ctx.strokeStyle = `rgba(52,211,153,${1 - age / 350})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(x0 + 2, top + 2, mainW - 4, panelH - 4);
      }
      w7Text(ctx, reb ? 'FLOATING ORIGIN' : 'WORLD-SPACE FLOAT32', x0 + 10, top + 16, `700 9px ${W7_PIX}`, reb ? W7_GREEN : W7_RED);
      w7Text(ctx, `ship ${orbFmtLen(Math.hypot(shipX, shipY))} from (0,0)`, x0 + mainW - 10, top + 16, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)', 'right');

      // precision numbers
      const ulp = orbUlp(Math.max(maxAbs, 1e-3));
      const errBound = ulp / 2;
      const distKm = D / 1000;
      const jittering = !reb && ulp * ppm >= 0.3;

      // x-ray panel
      if (xOn) {
        const rx = x0 + mainW + 10;
        w10Box(ctx, rx, top, rightW, panelH, NET_PANEL, NET_LINE);
        w7Text(ctx, 'FLOAT32 PRECISION', rx + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
        w7Text(ctx, reb ? 'at local coordinates (rebased)' : 'at world coordinates', rx + 10, top + 32, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
        w7Text(ctx, orbFmtLen(ulp), rx + 10, top + 70, `700 30px ${W7_HEAD}`, reb ? W7_GREEN : W7_RED);
        w7Text(ctx, `ULP step = ${ulp.toPrecision(3)} m`, rx + 10, top + 90, `700 10px ${W7_MONO}`, '#ffffff');
        w7Text(ctx, `max rounding error ±${orbFmtLen(errBound)}`, rx + 10, top + 106, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.7)');
        // mantissa bar: 24 significant bits
        const e = Math.floor(Math.log2(Math.max(maxAbs, 1e-3)));
        const intBits = Math.max(0, Math.min(24, e + 1));
        const fracBits = 24 - intBits;
        w7Text(ctx, '24 SIGNIFICANT BITS (1 implicit + 23 mantissa)', rx + 10, top + 132, `700 8px ${W7_PIX}`, 'rgba(220,218,226,0.7)');
        const cw = (rightW - 20) / 24;
        for (let b = 0; b < 24; b += 1) {
          ctx.fillStyle = b < intBits ? W7_AMBER : W7_GREEN;
          ctx.fillRect(rx + 10 + b * cw, top + 140, cw - 1, 16);
        }
        w7Text(ctx, `${intBits} bits spent on whole metres`, rx + 10, top + 174, `600 9px ${W7_MONO}`, W7_AMBER);
        w7Text(ctx, `${fracBits} bits left for the fraction`, rx + 10, top + 188, `600 9px ${W7_MONO}`, W7_GREEN);
        w7Text(ctx, reb ? 'localPos = worldPos(f64) - origin(f64)' : 'vertex(f32) - camera(f32)', rx + 10, top + 212, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.6)');
        w7Text(ctx, reb ? 'then → fround() → GPU' : 'both already rounded → snap', rx + 10, top + 226, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.6)');
        w7Text(ctx, `ORIGIN SHIFTS  ${shifts}`, rx + 10, top + panelH - 40, `700 12px ${W7_MONO}`, reb ? W7_GREEN : 'rgba(220,218,226,0.4)');
        w7Text(ctx, reb ? `origin @ (${(originX / 1000).toFixed(2)}, ${(originY / 1000).toFixed(2)}) km` : 'origin fixed at (0, 0)', rx + 10, top + panelH - 22, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
        w7Text(ctx, 'dashed = exact float64 truth', rx + 10, top + panelH - 8, `500 9px ${W7_MONO}`, 'rgba(255,255,255,0.45)');
      }

      hits = [];
      const by = top + panelH + 8;
      w12Btn(ctx, hits, hover, 'pause', paused ? 'RESUME ORBIT' : 'PAUSE ORBIT', x0, by, 140, 28, NET_CYAN, paused);
      w12Btn(ctx, hits, hover, 'reset', 'RESET ORBIT', x0 + 150, by, 130, 28, 'rgba(220,218,226,0.7)');
      const status = reb ? 'REBASED' : jittering ? 'JITTERING' : 'PRECISE (still close to origin)';
      const ulpMm = ulp * 1000;
      w7Text(
        ctx,
        `DISTANCE ${distKm.toLocaleString(undefined, { maximumFractionDigits: 3 })} km   FLOAT32 ULP ${ulpMm >= 1 ? ulpMm.toFixed(1) : ulpMm.toPrecision(2)} mm   PRECISION ${status}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        reb ? W7_GREEN : jittering ? W7_RED : W7_AMBER
      );
      frame += 1;
      if (frame % 6 === 0) report(`${distKm.toLocaleString(undefined, { maximumFractionDigits: 3 })} km · ULP ${ulpMm >= 1 ? ulpMm.toFixed(1) : ulpMm.toPrecision(2)} mm · ${reb ? 'REBASED' : jittering ? 'JITTERING' : 'PRECISE'}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB: LINEARIZABILITY (real Wing-Gong style history checker over a shared register)
   ============================================================================ */
const LIN_T_MAX = 118;
const LIN_PRESETS: { c: number; k: 'W' | 'R'; v: number; at: number }[] = [
  { c: 0, k: 'W', v: 2, at: 40 },
  { c: 0, k: 'R', v: 0, at: 84 },
  { c: 1, k: 'R', v: 0, at: 54 },
  { c: 1, k: 'R', v: 0, at: 92 },
  { c: 2, k: 'R', v: 0, at: 18 },
  { c: 2, k: 'R', v: 0, at: 68 },
  { c: 2, k: 'R', v: 0, at: 102 },
];
const LIN_REPLICA_LAG = [0, 6, 54]; // replication delay of the replica each client reads from (OFF)
const LIN_NAMES = ['P1', 'P2', 'P3'];
const LIN_COLORS = [NET_CYAN, '#A78BFA', W7_AMBER];

interface LinOp {
  id: number;
  c: number;
  k: 'W' | 'R';
  v: number; // value written, or value the read returned
  inv: number;
  resp: number;
  lp: number; // linearization point (or serve time when no valid one exists)
  bad: boolean;
}

/** Real-time precedence: a completed before b started. */
const linBefore = (a: LinOp, b: LinOp) => a.resp < b.inv;

/** Exhaustive linearizability check for a register that starts at 1. Returns a valid total order, or null. */
const linCheck = (ops: LinOp[]): number[] | null => {
  const n = ops.length;
  const used = new Array<boolean>(n).fill(false);
  const order: number[] = [];
  const dfs = (reg: number): boolean => {
    if (order.length === n) return true;
    for (let i = 0; i < n; i += 1) {
      if (used[i]) continue;
      let minimal = true;
      for (let j = 0; j < n; j += 1) if (!used[j] && j !== i && linBefore(ops[j], ops[i])) minimal = false;
      if (!minimal) continue;
      const op = ops[i];
      if (op.k === 'R' && op.v !== reg) continue;
      used[i] = true;
      order.push(i);
      if (dfs(op.k === 'W' ? op.v : reg)) return true;
      order.pop();
      used[i] = false;
    }
    return false;
  };
  return dfs(1) ? order.slice() : null;
};

const linBuild = (overlap: number, seed: number, atomic: boolean): LinOp[] => {
  const r = w10Rand(seed * 977 + 5);
  const hw = 3 + 12 * overlap;
  const ops: LinOp[] = LIN_PRESETS.map((p, id) => {
    const centre = p.at + (r() - 0.5) * 5;
    return { id, c: p.c, k: p.k, v: p.v, inv: centre - hw, resp: centre + hw, lp: centre, bad: false };
  });
  // a client issues one call at a time
  for (let c = 0; c < 3; c += 1) {
    const mine = ops.filter((o) => o.c === c).sort((a, b) => a.inv - b.inv);
    for (let i = 1; i < mine.length; i += 1) if (mine[i].inv < mine[i - 1].resp + 1.5) mine[i].inv = mine[i - 1].resp + 1.5;
    mine.forEach((o) => {
      o.inv = Math.max(0.5, o.inv);
      o.resp = Math.max(o.inv + 2, Math.min(LIN_T_MAX - 0.5, o.resp));
    });
  }
  const w = ops[0];
  if (atomic) {
    // consensus: every op takes effect atomically at one instant inside [inv, resp]
    ops.forEach((o) => {
      o.lp = o.inv + (0.2 + 0.6 * r()) * (o.resp - o.inv);
    });
    ops.forEach((o) => {
      if (o.k === 'R') o.v = o.lp > w.lp ? 2 : 1;
    });
  } else {
    // replicated reads from lagging replicas: the write reaches each replica late
    const applied = (w.inv + w.resp) / 2;
    w.lp = applied;
    ops.forEach((o) => {
      if (o.k !== 'R') return;
      const serve = (o.inv + o.resp) / 2;
      o.lp = serve;
      o.v = serve >= applied + LIN_REPLICA_LAG[o.c] ? 2 : 1;
    });
  }
  return ops;
};

/** Reads that returned a value older than what was already visible before they began. */
const linStale = (ops: LinOp[]): LinOp[] =>
  ops.filter(
    (o) =>
      o.k === 'R' &&
      ops.some((p) => p.id !== o.id && linBefore(p, o) && p.v > o.v && (p.k === 'W' || p.k === 'R'))
  );

const LinearizabilityLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlapPct = params.overlap ?? 35;
  const propsRef = useRef({ enabled, overlapPct, xray, onReadout });
  propsRef.current = { enabled, overlapPct, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let seed = 1;
    let atomic = propsRef.current.enabled;
    let ovl = propsRef.current.overlapPct;
    let ops = linBuild(ovl / 100, seed, atomic);
    let cursor = 0;
    let running = true;
    let hits: W10Hit[] = [];
    let hover = '';
    const rebuild = () => {
      atomic = propsRef.current.enabled;
      ovl = propsRef.current.overlapPct;
      ops = linBuild(ovl / 100, seed, atomic);
      cursor = 0;
      running = true;
    };

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        if (id === 'run') {
          cursor = 0;
          running = true;
        } else if (id === 'shuffle') {
          seed += 1;
          rebuild();
        }
      }
    );

    let rafId = 0;
    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: en, overlapPct: op, xray: xOn, onReadout: report } = propsRef.current;
      if (en !== atomic || op !== ovl) rebuild();
      if (running) {
        cursor += dt * 17;
        if (cursor >= LIN_T_MAX) {
          cursor = LIN_T_MAX;
          running = false;
        }
      }

      const done = ops.filter((o) => o.resp <= cursor);
      // pending writes may still take effect at any moment, so they stay in the history with an open end
      const set = ops
        .filter((o) => o.resp <= cursor || (o.k === 'W' && o.inv <= cursor))
        .map((o) => (o.resp <= cursor ? o : { ...o, resp: Infinity }));
      const order = linCheck(set);
      const valid = order !== null;
      const stale = linStale(done);
      const staleIds = new Set(stale.map((o) => o.id));
      // linearization points: from the valid order when one exists
      const lpOf = new Map<number, number>();
      if (order) {
        let t = 0;
        order.forEach((i) => {
          t = Math.max(t + 0.001, set[i].inv);
          lpOf.set(set[i].id, t);
        });
      }

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · LINEARIZABILITY',
        'ONE REGISTER, THREE CLIENTS',
        'A shared value x starts at 1. P1 writes 2. Every call is an interval; do the answers still fit one real-time order?'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const labelW = 38;
      const tx0 = x0 + labelW + 8;
      const tw = W - labelW - 18;
      const laneH = Math.max(52, Math.min(70, (h - top - 190) / 3));
      const tY = (c: number) => top + 30 + c * (laneH + 6);
      const xOf = (t: number) => tx0 + (t / LIN_T_MAX) * tw;
      const panelH = 30 + 3 * (laneH + 6) + 6;

      w10Box(ctx, x0, top, W, panelH, NET_PANEL, valid ? NET_LINE : W7_RED, valid ? 1 : 2);
      w7Text(ctx, 'WALL-CLOCK TIME →', tx0, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      for (let t = 0; t <= LIN_T_MAX; t += 20) {
        ctx.strokeStyle = 'rgba(255,255,255,0.07)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(xOf(t), top + 22);
        ctx.lineTo(xOf(t), top + panelH - 4);
        ctx.stroke();
      }
      for (let c = 0; c < 3; c += 1) {
        const y = tY(c);
        ctx.fillStyle = NET_BG;
        ctx.fillRect(tx0, y, tw, laneH);
        w7Text(ctx, LIN_NAMES[c], x0 + 10, y + laneH / 2 + 4, `700 12px ${W7_PIX}`, LIN_COLORS[c]);
      }

      // bars
      ops.forEach((o) => {
        if (o.inv > cursor) return;
        const y = tY(o.c) + 8;
        const bh = laneH - 16;
        const complete = o.resp <= cursor;
        const x1 = xOf(o.inv);
        const x2 = xOf(complete ? o.resp : cursor);
        const bad = complete && staleIds.has(o.id);
        const col = bad ? W7_RED : o.k === 'W' ? W7_AMBER : LIN_COLORS[o.c];
        ctx.fillStyle = bad ? 'rgba(244,91,122,0.28)' : 'rgba(255,255,255,0.08)';
        ctx.fillRect(x1, y, Math.max(2, x2 - x1), bh);
        ctx.strokeStyle = col;
        ctx.lineWidth = bad ? 3 : 2;
        ctx.strokeRect(x1 + 1, y + 1, Math.max(2, x2 - x1) - 2, bh - 2);
        if (!complete) {
          ctx.fillStyle = col;
          ctx.fillRect(x2 - 3, y, 3, bh);
        }
        const label = o.k === 'W' ? `WRITE(${o.v})` : complete ? `READ → ${o.v}` : 'READ …';
        ctx.font = `700 10px ${W7_MONO}`;
        const fitted = w10Fit(ctx, label, Math.max(0, x2 - x1 - 8));
        w7Text(ctx, fitted, x1 + 6, y + 16, `700 10px ${W7_MONO}`, bad ? W7_RED : '#ffffff');
        if (complete) {
          w7Text(ctx, `[${o.inv.toFixed(0)}→${o.resp.toFixed(0)}]`, x1 + 6, y + bh - 6, `500 8px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
        }
      });

      // x-ray: linearization points
      if (xOn) {
        done.forEach((o) => {
          const lp = lpOf.get(o.id) ?? o.lp;
          const y = tY(o.c) + laneH / 2;
          const bad = staleIds.has(o.id);
          ctx.fillStyle = bad ? W7_RED : W7_GREEN;
          ctx.shadowColor = bad ? W7_RED : W7_GREEN;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(xOf(Math.max(o.inv, Math.min(o.resp, lp))), y + 6, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        });
        if (valid) {
          // total order connector
          ctx.strokeStyle = 'rgba(52,211,153,0.5)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          (order as number[]).forEach((i, k) => {
            const o = set[i];
            const px = xOf(Math.max(o.inv, Math.min(o.resp, lpOf.get(o.id) ?? o.lp)));
            const py = tY(o.c) + laneH / 2 + 6;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
        }
      }

      // cursor
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(xOf(cursor), top + 22);
      ctx.lineTo(xOf(cursor), top + panelH - 4);
      ctx.stroke();

      // register strip + verdict
      const sy = top + panelH + 10;
      const wop = ops[0];
      const wLp = lpOf.get(wop.id) ?? wop.lp;
      w10Box(ctx, x0, sy, W, 46, NET_BG, NET_LINE);
      w7Text(ctx, 'REGISTER x', x0 + 10, sy + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      const showW = wop.resp <= cursor || wop.inv <= cursor;
      const sx1 = xOf(Math.min(Math.max(0, wLp), cursor));
      ctx.fillStyle = 'rgba(6,182,212,0.25)';
      ctx.fillRect(tx0, sy + 22, (showW ? sx1 : xOf(cursor)) - tx0, 16);
      w7Text(ctx, 'x = 1', tx0 + 6, sy + 34, `700 10px ${W7_MONO}`, '#ffffff');
      if (showW && cursor >= wLp) {
        ctx.fillStyle = 'rgba(245,184,46,0.28)';
        ctx.fillRect(sx1, sy + 22, xOf(cursor) - sx1, 16);
        w7Text(ctx, 'x = 2', sx1 + 6, sy + 34, `700 10px ${W7_MONO}`, '#ffffff');
      }

      const ty2 = sy + 62;
      let banner = '';
      let bannerCol = W7_GREEN;
      if (cursor < 2) banner = 'PRESS RUN SCENARIO';
      else if (!valid || stale.length) {
        bannerCol = W7_RED;
        // find the witness: a read that went backwards in real time
        const reads = done.filter((o) => o.k === 'R');
        let wit = '';
        for (const r2 of stale) {
          const prior = reads.filter((p) => linBefore(p, r2) && p.v > r2.v).sort((a, b) => b.resp - a.resp)[0];
          if (prior) {
            wit = `${LIN_NAMES[prior.c]} read x=${prior.v}, then LATER ${LIN_NAMES[r2.c]} read x=${r2.v}`;
            break;
          }
          if (wop.resp < r2.inv && wop.v > r2.v) wit = `${LIN_NAMES[r2.c]} read x=${r2.v} after WRITE(${wop.v}) had completed`;
        }
        banner = `⏪ TIME WENT BACKWARDS: ${wit || 'no legal order exists'}`;
      } else {
        banner = atomic
          ? 'EVERY OP HAS ONE ATOMIC POINT · ONCE x=2 IS SEEN, NO ONE READS 1 AGAIN'
          : 'LUCKY: overlaps are wide enough that a legal order exists. Shrink Clock Overlap to expose the stale read.';
      }
      ctx.font = `700 11px ${W7_MONO}`;
      w7Text(ctx, w10Fit(ctx, banner, W - 4), x0 + 2, ty2 + 4, `700 11px ${W7_MONO}`, bannerCol);

      hits = [];
      const by = ty2 + 18;
      w12Btn(ctx, hits, hover, 'run', 'RUN SCENARIO', x0, by, 150, 28, NET_CYAN, running);
      w12Btn(ctx, hits, hover, 'shuffle', 'RE-SHUFFLE', x0 + 160, by, 140, 28, 'rgba(220,218,226,0.7)');
      w7Text(
        ctx,
        atomic ? 'LINEARIZABLE STORE · leader-ordered reads' : 'EVENTUALLY-CONSISTENT REPLICAS · reads served locally',
        x0 + 316,
        by + 18,
        `700 10px ${W7_MONO}`,
        atomic ? W7_GREEN : W7_RED
      );

      const verdict = valid && stale.length === 0 ? 'LINEARIZABLE' : 'VIOLATION';
      w7Text(
        ctx,
        `HISTORY ${verdict}   STALE READS ${stale.length}   OPS CHECKED ${done.length}/${ops.length}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        verdict === 'LINEARIZABLE' ? W7_GREEN : W7_RED
      );
      frame += 1;
      if (frame % 6 === 0) report(`${verdict} · STALE ${stale.length} · CHECKED ${done.length}/${ops.length}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB: FUZZING (real branch-instrumented packet decoder + coverage-guided mutator)
   ============================================================================ */
/* ---- FUZZ TARGET: packet decoder + movement state machine ---- */
const FUZ_BRANCHES = 64;
type FuzCrash = 'ZERO_LEN' | 'NAN_VELOCITY' | 'INV_OVERFLOW';
interface FuzResult {
  cov: Uint8Array;
  crash: FuzCrash | null;
}
const FUZ_CRASHES: FuzCrash[] = ['ZERO_LEN', 'NAN_VELOCITY', 'INV_OVERFLOW'];
const fuzF32 = new Float32Array(1);
const fuzU8 = new Uint8Array(fuzF32.buffer);

/** The code under test. Every `b(n)` is a real branch edge of this parser; the fuzzer reads them back as coverage. */
const fuzTarget = (buf: Uint8Array, state: { mode: number; inv: number }): FuzResult => {
  const cov = new Uint8Array(FUZ_BRANCHES);
  const b = (n: number) => {
    cov[n] = 1;
  };
  b(0);
  if (buf.length === 0) {
    b(1);
    return { cov, crash: 'ZERO_LEN' }; // reads buf[0] of an empty packet
  }
  const declared = buf[0];
  if (declared !== buf.length - 1) {
    b(2);
    if (declared > buf.length - 1) b(3);
    return { cov, crash: null };
  }
  b(5);
  if (buf.length < 2) {
    b(6);
    return { cov, crash: null };
  }
  const type = buf[1];
  const p = buf.subarray(2);
  switch (type) {
    case 1: {
      // HELLO: version, name
      b(7);
      if (p.length < 2) {
        b(8);
        break;
      }
      const ver = p[0];
      if (ver === 1) b(9);
      else if (ver === 2) b(10);
      else b(11);
      const nl = p[1];
      if (nl === 0) b(12);
      else if (nl > p.length - 2) b(13);
      else {
        b(14);
        if (nl > 12) b(15);
        let ok = true;
        for (let i = 0; i < nl; i += 1) if (p[2 + i] < 32 || p[2 + i] > 126) ok = false;
        if (ok) b(16);
        else b(17);
      }
      break;
    }
    case 2: {
      // MOVE: vx fuzF32Bytes, vy fuzF32Bytes, flags
      b(18);
      if (p.length < 8) {
        b(19);
        break;
      }
      b(20);
      fuzU8.set(p.subarray(0, 4));
      const vx = fuzF32[0];
      fuzU8.set(p.subarray(4, 8));
      const vy = fuzF32[0];
      if (Number.isNaN(vx) || Number.isNaN(vy)) {
        b(21);
        return { cov, crash: 'NAN_VELOCITY' }; // NaN poisons the player position forever
      }
      const sp = Math.hypot(vx, vy);
      if (sp === 0) b(22);
      else b(23);
      if (sp > 50) b(24);
      if (!Number.isFinite(sp)) b(25);
      const flags = p.length > 8 ? p[8] : 0;
      if (flags & 1) b(26);
      if (flags & 2) b(27);
      if ((flags & 3) === 3) {
        b(28);
        state.mode = 3;
      }
      if (flags & 4) b(29);
      if (flags & 0x80) b(30);
      if (state.mode === 3 && sp > 0) b(31);
      state.mode = sp === 0 ? 0 : 1;
      break;
    }
    case 3: {
      // ADD_ITEM: id, qty, stack
      b(32);
      if (p.length < 3) {
        b(33);
        break;
      }
      const id = p[0];
      const qty = p[1];
      const stack = p[2];
      if (id < 16) b(35);
      else if (id < 128) b(36);
      else b(37);
      if (qty === 0) b(38);
      else if (qty === 1) b(39);
      else b(40);
      if (stack > 99) b(41);
      if (stack === 0) b(34);
      const add = qty * stack;
      const total = state.inv + add;
      if (total > 32767) {
        b(42);
        return { cov, crash: 'INV_OVERFLOW' }; // int16 inventory weight wraps negative
      }
      state.inv = total > 20000 ? 0 : total;
      break;
    }
    case 4: {
      // CHAT
      b(43);
      if (p.length === 0) {
        b(44);
        break;
      }
      b(45);
      if (p.length > 40) b(46);
      if (p[0] === 0x2f) {
        b(47);
        if (p.length > 1 && p[1] === 0x6b) b(48);
        else if (p.length > 1 && p[1] === 0x77) b(49);
        else b(50);
      } else if (p[0] === 0x21) b(51);
      else b(52);
      let up = 0;
      for (let i = 0; i < p.length; i += 1) if (p[i] >= 65 && p[i] <= 90) up += 1;
      if (up > 8) b(53);
      break;
    }
    case 5: {
      // FIRE: weapon, cooldown
      b(54);
      if (p.length < 2) {
        b(55);
        break;
      }
      b(56);
      if (p[0] > 3) b(57);
      if (p[1] === 0) b(58);
      else if (p[1] > 200) b(59);
      break;
    }
    case 0x7f: {
      // ADMIN: needs a 4 byte signature that matches a keyed hash of the payload
      b(60);
      if (p.length >= 4) {
        let h = 0x811c9dc5;
        for (let i = 4; i < p.length; i += 1) h = Math.imul(h ^ p[i], 16777619);
        const sig = (p[0] | (p[1] << 8) | (p[2] << 16) | (p[3] << 24)) >>> 0;
        if (sig === ((h ^ 0xc0ffee42) >>> 0)) {
          b(61);
          if (p.length > 8) b(62);
          b(63);
        }
      }
      break;
    }
    default:
      b(4);
      break;
  }
  return { cov, crash: null };
};

// ---- driver
const fuzRng = (seed: number) => { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const fuzPkt = (type: number, payload: number[]) => new Uint8Array([payload.length + 1, type, ...payload]);
const fuzF32Bytes = (v: number) => { fuzF32[0] = v; return [...fuzU8]; };
const FUZ_SEEDS = [
  fuzPkt(1, [1, 0]),
  fuzPkt(2, [...fuzF32Bytes(1.5), ...fuzF32Bytes(0), 0]),
  fuzPkt(3, [3, 2, 10]),
  fuzPkt(4, [104, 105]),
];
const FUZ_DICT = [[0x2f, 0x6b], [0x2f, 0x77], [0x2f, 0x78], [0x21], [65, 65, 65, 65, 65, 65, 65, 65, 65], [0x7f]];
const FUZ_INT = [0, 1, 2, 3, 4, 5, 7, 16, 32, 64, 99, 100, 127, 128, 200, 254, 255];
const FUZ_INT32 = [[0, 0, 0xc0, 0x7f], [1, 0, 0x80, 0x7f], [0, 0, 0xc0, 0xff], [0, 0, 0x80, 0x7f], [0xff, 0xff, 0x7f, 0x7f]];
const fuzMutate = (src: Uint8Array, r: () => number, pool: Uint8Array[]): Uint8Array => {
  let a = Array.from(src);
  const n = 1 + Math.floor(r() * 3);
  for (let k = 0; k < n; k += 1) {
    const op = Math.floor(r() * 12);
    const pos = a.length ? Math.floor(r() * a.length) : 0;
    if (op === 0 && a.length) a[pos] ^= 1 << Math.floor(r() * 8);
    else if (op === 1 && a.length) a[pos] = Math.floor(r() * 256);
    else if (op === 2 && a.length) a[pos] = FUZ_INT[Math.floor(r() * FUZ_INT.length)];
    else if (op === 3) a.splice(pos, 0, Math.floor(r() * 256));
    else if (op === 4 && a.length) a.splice(pos, 1);
    else if (op === 5 && a.length >= 4) { const w = FUZ_INT32[Math.floor(r() * FUZ_INT32.length)]; const q = Math.floor(r() * (a.length - 3)); for (let i = 0; i < 4; i += 1) a[q + i] = w[i]; }
    else if (op === 6 && pool.length) { const o = pool[Math.floor(r() * pool.length)]; const cut = Math.floor(r() * (a.length + 1)); a = a.slice(0, cut).concat(Array.from(o.subarray(Math.floor(r() * o.length)))); }
    else if (op === 7 && a.length) a[0] = Math.max(0, a.length - 1); // re-fix the length byte
    else if (op === 8 && a.length > 1) a[1] = FUZ_INT[Math.floor(r() * 7)];
    else if (op === 9) a.splice(pos, 0, ...FUZ_DICT[Math.floor(r() * FUZ_DICT.length)]);
    else if (op === 10 && a.length) { const q = Math.floor(r() * a.length); const chunk = a.slice(q, q + 1 + Math.floor(r() * 16)); a.splice(q, 0, ...chunk, ...chunk); }
    else if (op === 11 && a.length) { const q = Math.floor(r() * a.length); const l = 1 + Math.floor(r() * 12); for (let i = q; i < Math.min(a.length, q + l); i += 1) a[i] = 0; }
    if (a.length > 64) a.length = 64;
  }
  if (r() < 0.5 && a.length) a[0] = (a.length - 1) & 255; // keep length field in sync half the time (structure-aware)
  return Uint8Array.from(a);
};

const FUZ_NAMES: Record<FuzCrash, string> = {
  ZERO_LEN: 'Zero-length packet',
  NAN_VELOCITY: 'NaN velocity',
  INV_OVERFLOW: 'Integer overflow inventory',
};
const FUZ_CRASH_BRANCH: Record<FuzCrash, number> = { ZERO_LEN: 1, NAN_VELOCITY: 21, INV_OVERFLOW: 42 };
const FUZ_MANUAL_LABELS = ['HELLO v1', 'MOVE (1.5, 0.0)', 'ADD_ITEM id 3 ×2', 'CHAT "hi"'];

const fuzHex = (b: Uint8Array, max = 40): string => {
  const parts: string[] = [];
  for (let i = 0; i < Math.min(b.length, max); i += 1) parts.push(b[i].toString(16).toUpperCase().padStart(2, '0'));
  return b.length === 0 ? '(empty)' : parts.join(' ') + (b.length > max ? ' …' : '');
};
const fuzRun = (buf: Uint8Array) => fuzTarget(buf, { mode: 0, inv: 0 });

/** Delta-debugging minimiser: drop chunks (optionally re-fixing the length byte) while the same crash reproduces. */
const fuzMinimize = (buf: Uint8Array, crash: FuzCrash): Uint8Array => {
  let cur = Array.from(buf);
  const still = (c: number[]) => fuzRun(Uint8Array.from(c)).crash === crash;
  for (let chunk = Math.max(1, Math.floor(cur.length / 2)); chunk >= 1; chunk = chunk === 1 ? 0 : Math.max(1, Math.floor(chunk / 2))) {
    for (let i = 0; i + chunk <= cur.length; ) {
      let cand = cur.slice(0, i).concat(cur.slice(i + chunk));
      let ok = still(cand);
      if (!ok && cand.length > 0) {
        const fixed = cand.slice();
        fixed[0] = (fixed.length - 1) & 255;
        if (still(fixed)) {
          cand = fixed;
          ok = true;
        }
      }
      if (ok) cur = cand;
      else i += chunk;
    }
    if (chunk === 0) break;
  }
  return Uint8Array.from(cur);
};

interface FuzFound {
  at: number;
  orig: number;
  min: Uint8Array;
}

const FuzzingLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rate = params.rate ?? 220;
  const propsRef = useRef({ enabled, rate, xray, onReadout });
  propsRef.current = { enabled, rate, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let fuzzing = propsRef.current.enabled;
    let rnd = fuzRng(1234);
    let running = true;
    let execs = 0;
    let acc = 0;
    let seen = new Uint8Array(FUZ_BRANCHES);
    let heat = new Float64Array(FUZ_BRANCHES); // last time each branch was hit
    let crashHeat = new Float64Array(FUZ_BRANCHES);
    let corpus: Uint8Array[] = FUZ_SEEDS.slice();
    let found = new Map<FuzCrash, FuzFound>();
    let lastInput: Uint8Array = new Uint8Array(0);
    let lastWasNew = false;
    let covHist: number[] = [];
    let manualIdx = 0;
    let manualAt = performance.now();
    let hits: W10Hit[] = [];
    let hover = '';

    const mark = (cov: Uint8Array, now: number): boolean => {
      let nw = false;
      for (let i = 0; i < FUZ_BRANCHES; i += 1) {
        if (!cov[i]) continue;
        heat[i] = now;
        if (!seen[i]) {
          seen[i] = 1;
          nw = true;
        }
      }
      return nw;
    };
    const covCount = () => {
      let c = 0;
      for (let i = 0; i < FUZ_BRANCHES; i += 1) c += seen[i];
      return c;
    };
    const restart = () => {
      fuzzing = propsRef.current.enabled;
      rnd = fuzRng(1234);
      running = true;
      execs = 0;
      acc = 0;
      seen = new Uint8Array(FUZ_BRANCHES);
      heat = new Float64Array(FUZ_BRANCHES);
      crashHeat = new Float64Array(FUZ_BRANCHES);
      corpus = FUZ_SEEDS.slice();
      found = new Map();
      lastInput = new Uint8Array(0);
      covHist = [];
      manualIdx = 0;
      manualAt = performance.now();
      // the hand-written suite is always run once so the starting coverage is real
      if (fuzzing) FUZ_SEEDS.forEach((s) => mark(fuzRun(s).cov, performance.now()));
    };
    restart();

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        if (id === 'run') {
          if (!fuzzing && manualIdx >= FUZ_SEEDS.length) {
            seen = new Uint8Array(FUZ_BRANCHES);
            manualIdx = 0;
            manualAt = performance.now();
            execs = 0;
          } else running = !running;
        } else if (id === 'reset') restart();
      }
    );

    let rafId = 0;
    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: en, rate: rt, xray: xOn, onReadout: report } = propsRef.current;
      if (en !== fuzzing) restart();

      if (fuzzing) {
        if (running) {
          acc += dt * rt;
          let n = Math.min(Math.floor(acc), 400);
          acc -= Math.floor(acc);
          while (n > 0) {
            n -= 1;
            const src = corpus[Math.floor(rnd() * corpus.length)];
            const input = fuzMutate(src, rnd, corpus);
            const res = fuzRun(input);
            execs += 1;
            lastInput = input;
            lastWasNew = mark(res.cov, now);
            if (lastWasNew && corpus.length < 120) corpus.push(input);
            if (res.crash) {
              crashHeat[FUZ_CRASH_BRANCH[res.crash]] = now;
              if (!found.has(res.crash)) {
                found.set(res.crash, { at: execs, orig: input.length, min: fuzMinimize(input, res.crash) });
                soundEngine.playHit(0.8, 0.6, false);
              }
            }
            if (execs % 20 === 0) covHist.push(covCount());
          }
        }
      } else if (running && manualIdx < FUZ_SEEDS.length && now - manualAt > 520) {
        const s = FUZ_SEEDS[manualIdx];
        lastInput = s;
        mark(fuzRun(s).cov, now);
        manualIdx += 1;
        execs = manualIdx;
        manualAt = now;
        soundEngine.playKnobTick(0.9);
      }

      const cov = covCount();
      const covPct = (cov / FUZ_BRANCHES) * 100;
      const crashN = found.size;

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · FUZZING',
        'THE PACKET DECODER',
        fuzzing ? 'A coverage-guided fuzzer mutates packets and keeps any input that reaches a new branch.' : 'Four hand-written happy-path packets. Everything is green. Is the decoder actually safe?'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const rightW = xOn ? 258 : 0;
      const mainW = W - rightW - (xOn ? 10 : 0);
      const panelH = Math.max(260, h - top - 70);

      w10Box(ctx, x0, top, mainW, panelH, NET_PANEL, NET_LINE);
      w7Text(ctx, fuzzing ? 'COVERAGE-GUIDED FUZZER' : 'HAND-WRITTEN TEST SUITE', x0 + 10, top + 16, `700 9px ${W7_PIX}`, fuzzing ? NET_CYAN : W7_AMBER);
      w7Text(ctx, `corpus ${corpus.length}`, x0 + mainW - 10, top + 16, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)', 'right');

      let y = top + 34;
      if (fuzzing) {
        w7Text(ctx, 'LATEST INPUT', x0 + 10, y, `700 9px ${W7_PIX}`, 'rgba(220,218,226,0.7)');
        ctx.font = `500 10px ${W7_MONO}`;
        w7Text(ctx, w10Fit(ctx, fuzHex(lastInput, 24), mainW - 20), x0 + 10, y + 16, `500 10px ${W7_MONO}`, lastWasNew ? W7_GREEN : '#ffffff');
        w7Text(ctx, lastWasNew ? '★ new branch reached, kept in corpus' : `${lastInput.length} bytes`, x0 + 10, y + 30, `500 9px ${W7_MONO}`, lastWasNew ? W7_GREEN : 'rgba(220,218,226,0.5)');
        y += 50;
      } else {
        FUZ_MANUAL_LABELS.forEach((lab, i) => {
          const ry = y + i * 24;
          const ran = i < manualIdx;
          w10Box(ctx, x0 + 10, ry, mainW - 20, 20, NET_BG, ran ? W7_GREEN : NET_LINE, 1);
          w7Text(ctx, `TEST ${i + 1}  ${lab}`, x0 + 18, ry + 14, `600 10px ${W7_MONO}`, '#ffffff');
          w7Text(ctx, ran ? 'PASS ✓' : i === manualIdx && running ? 'running…' : 'queued', x0 + mainW - 18, ry + 14, `700 10px ${W7_MONO}`, ran ? W7_GREEN : 'rgba(220,218,226,0.5)', 'right');
        });
        y += 4 * 24 + 6;
      }

      // coverage bar
      w7Text(ctx, `BRANCH COVERAGE  ${cov}/${FUZ_BRANCHES}  (${covPct.toFixed(0)}%)`, x0 + 10, y + 8, `700 10px ${W7_MONO}`, '#ffffff');
      const barW = mainW - 20;
      ctx.fillStyle = NET_PANEL_2;
      ctx.fillRect(x0 + 10, y + 16, barW, 12);
      ctx.fillStyle = covPct > 80 ? W7_GREEN : covPct > 40 ? W7_AMBER : W7_RED;
      ctx.fillRect(x0 + 10, y + 16, (barW * cov) / FUZ_BRANCHES, 12);
      y += 40;
      // coverage sparkline
      if (fuzzing && covHist.length > 1) {
        const sh = 34;
        ctx.strokeStyle = NET_LINE;
        ctx.lineWidth = 1;
        ctx.strokeRect(x0 + 10.5, y + 0.5, barW - 1, sh);
        ctx.strokeStyle = NET_CYAN;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const m = covHist.length;
        for (let i = 0; i < m; i += 1) {
          const xx = x0 + 10 + (barW * i) / Math.max(1, m - 1);
          const yy = y + sh - (sh * covHist[i]) / FUZ_BRANCHES;
          if (i === 0) ctx.moveTo(xx, yy);
          else ctx.lineTo(xx, yy);
        }
        ctx.stroke();
        y += sh + 10;
      } else y += 6;

      // crash list
      w7Text(ctx, 'HIDDEN CRASHES', x0 + 10, y + 8, `700 9px ${W7_PIX}`, W7_RED);
      y += 16;
      (['ZERO_LEN', 'NAN_VELOCITY', 'INV_OVERFLOW'] as FuzCrash[]).forEach((c, i) => {
        const f = found.get(c);
        const ry = y + i * 34;
        w10Box(ctx, x0 + 10, ry, mainW - 20, 30, NET_BG, f ? W7_RED : NET_LINE, f ? 2 : 1);
        w7Text(ctx, FUZ_NAMES[c], x0 + 18, ry + 13, `700 10px ${W7_MONO}`, f ? W7_RED : 'rgba(220,218,226,0.55)');
        if (f) {
          w7Text(ctx, `FOUND @ input #${f.at}  ·  ${f.orig} B → ${f.min.length} B minimal`, x0 + mainW - 18, ry + 13, `600 9px ${W7_MONO}`, '#ffffff', 'right');
          ctx.font = `500 9px ${W7_MONO}`;
          w7Text(ctx, w10Fit(ctx, `repro: ${fuzHex(f.min, 16)}`, mainW - 36), x0 + 18, ry + 25, `500 9px ${W7_MONO}`, W7_AMBER);
        } else {
          w7Text(ctx, fuzzing ? 'searching…' : 'LURKING · undetected', x0 + mainW - 18, ry + 13, `600 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)', 'right');
        }
      });

      // x-ray heatmap
      if (xOn) {
        const rx = x0 + mainW + 10;
        w10Box(ctx, rx, top, rightW, panelH, NET_BG, NET_LINE);
        w7Text(ctx, 'BRANCH HEATMAP · 8×8', rx + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
        const cs = Math.min(26, (rightW - 28) / 8);
        const gx = rx + (rightW - cs * 8) / 2;
        const gy = top + 28;
        for (let i = 0; i < FUZ_BRANCHES; i += 1) {
          const cx = gx + (i % 8) * cs;
          const cy = gy + Math.floor(i / 8) * cs;
          const crashAge = now - crashHeat[i];
          const age = now - heat[i];
          let fill = NET_PANEL_2;
          if (crashHeat[i] > 0) fill = crashAge < 700 ? '#ffffff' : W7_RED;
          else if (seen[i]) {
            const glow = Math.max(0, 1 - age / 600);
            fill = mixHex('#1f6f55', W7_GREEN, glow);
          }
          ctx.fillStyle = fill;
          ctx.fillRect(cx + 1, cy + 1, cs - 2, cs - 2);
          w7Text(ctx, String(i), cx + cs / 2, cy + cs / 2 + 3, `600 8px ${W7_MONO}`, seen[i] || crashHeat[i] > 0 ? '#050507' : 'rgba(220,218,226,0.3)', 'center');
        }
        const ly = gy + cs * 8 + 18;
        const legend: [string, string][] = [
          [NET_PANEL_2, 'not yet reached'],
          [W7_GREEN, 'covered (bright = just hit)'],
          [W7_RED, 'crash site triggered'],
        ];
        legend.forEach(([c, t], i) => {
          ctx.fillStyle = c;
          ctx.fillRect(rx + 12, ly + i * 16, 10, 10);
          w7Text(ctx, t, rx + 28, ly + i * 16 + 9, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.7)');
        });
        w7Text(ctx, 'crash sites: #1 empty, #21 NaN,', rx + 12, ly + 66, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
        w7Text(ctx, '#42 int16 overflow', rx + 12, ly + 80, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
        w7Text(ctx, '#61-63 sit behind a keyed hash:', rx + 12, ly + 100, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
        w7Text(ctx, 'unreachable by blind mutation', rx + 12, ly + 114, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
      }

      hits = [];
      const by = top + panelH + 8;
      const manualDone = !fuzzing && manualIdx >= FUZ_SEEDS.length;
      const runLabel = fuzzing ? (running ? 'PAUSE FUZZ' : 'START FUZZ') : manualDone ? 'RE-RUN TESTS' : running ? 'PAUSE TESTS' : 'RUN TESTS';
      w12Btn(ctx, hits, hover, 'run', runLabel, x0, by, 150, 28, NET_CYAN, fuzzing && running);
      w12Btn(ctx, hits, hover, 'reset', 'RESET', x0 + 160, by, 110, 28, 'rgba(220,218,226,0.7)');
      w7Text(
        ctx,
        fuzzing ? `${rt} inputs/sec` : manualDone ? '100% GREEN · 3 crashes still hide in the decoder' : 'running the 4 happy-path packets…',
        x0 + 286,
        by + 18,
        `700 10px ${W7_MONO}`,
        fuzzing ? NET_CYAN : manualDone ? W7_AMBER : 'rgba(220,218,226,0.6)'
      );
      w7Text(
        ctx,
        `INPUTS TESTED ${execs.toLocaleString()}   BRANCH COVERAGE ${covPct.toFixed(0)}%   CRASHES FOUND ${crashN}/3`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        crashN === 3 ? W7_GREEN : crashN > 0 ? W7_AMBER : '#ffffff'
      );
      frame += 1;
      if (frame % 6 === 0) report(`${execs.toLocaleString()} inputs · ${covPct.toFixed(0)}% coverage · ${crashN}/3 crashes`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB: PROPERTY-BASED TESTING (real inventory engine, random op sequences, real shrinker)
   ============================================================================ */
/* ---- PROPERTY TEST ENGINE: multiplayer inventory & crafting ---- */
const PBT_ITEMS = ['Sword', 'Potion', 'Ore'] as const;
const PBT_PRICE = [80, 25, 10];
const PBT_TOTAL_GOLD = 1000;
type PbtOp =
  | { k: 'spawn' }
  | { k: 'mine'; p: number; q: number }
  | { k: 'craft'; p: number; it: number }
  | { k: 'trade'; from: number; to: number; it: number; q: number }
  | { k: 'sell'; p: number; it: number; q: number };
interface PbtPlayer {
  gold: number;
  inv: [number, number, number];
}
interface PbtWorld {
  players: PbtPlayer[];
  bank: number;
}
const pbtNew = (): PbtWorld => ({ players: [{ gold: 100, inv: [0, 0, 6] }], bank: PBT_TOTAL_GOLD - 100 });
const pbtClone = (w: PbtWorld): PbtWorld => ({
  bank: w.bank,
  players: w.players.map((p) => ({ gold: p.gold, inv: [...p.inv] as [number, number, number] })),
});
/** The engine under test. `bug` re-introduces the negative-quantity trade exploit (qty is never range-checked). */
const pbtApply = (w: PbtWorld, op: PbtOp, bug: boolean): void => {
  const has = (i: number) => i >= 0 && i < w.players.length;
  switch (op.k) {
    case 'spawn':
      if (w.players.length < 2 && w.bank >= 50) {
        w.players.push({ gold: 50, inv: [0, 0, 0] });
        w.bank -= 50;
      }
      return;
    case 'mine':
      if (has(op.p)) w.players[op.p].inv[2] += Math.max(0, Math.min(3, op.q));
      return;
    case 'craft':
      if (has(op.p)) {
        const pl = w.players[op.p];
        const cost = op.it === 0 ? 3 : op.it === 1 ? 1 : 0;
        if (op.it !== 2 && pl.inv[2] >= cost) {
          pl.inv[2] -= cost;
          pl.inv[op.it] += 1;
        }
      }
      return;
    case 'trade': {
      if (!has(op.from) || !has(op.to) || op.from === op.to) return;
      const f = w.players[op.from];
      const t = w.players[op.to];
      if (!bug && op.q <= 0) return; // the fix: reject non-positive quantities
      const cost = PBT_PRICE[op.it] * op.q;
      if (f.inv[op.it] < op.q || t.gold < cost) return; // for q<0 both checks pass trivially
      f.inv[op.it] -= op.q;
      t.inv[op.it] += op.q;
      t.gold -= cost;
      f.gold += cost;
      return;
    }
    case 'sell':
      if (has(op.p) && op.q > 0) {
        const pl = w.players[op.p];
        const cost = PBT_PRICE[op.it] * op.q;
        if (pl.inv[op.it] >= op.q && w.bank >= cost) {
          pl.inv[op.it] -= op.q;
          pl.gold += cost;
          w.bank -= cost;
        }
      }
      return;
  }
};
const pbtEncode = (w: PbtWorld): number[] => {
  const out = [w.players.length, (w.bank >> 8) & 255, w.bank & 255];
  for (const p of w.players) out.push((p.gold >> 8) & 255, p.gold & 255, p.inv[0] & 255, p.inv[1] & 255, p.inv[2] & 255);
  return out;
};
const pbtDecode = (b: number[]): PbtWorld => {
  const n = b[0];
  const w: PbtWorld = { bank: (b[1] << 8) | b[2], players: [] };
  for (let i = 0; i < n; i += 1) {
    const o = 3 + i * 5;
    w.players.push({ gold: (b[o] << 8) | b[o + 1], inv: [b[o + 2], b[o + 3], b[o + 4]] });
  }
  return w;
};
const pbtEq = (a: PbtWorld, b: PbtWorld): boolean =>
  a.bank === b.bank &&
  a.players.length === b.players.length &&
  a.players.every((p, i) => p.gold === b.players[i].gold && p.inv.every((c, j) => c === b.players[i].inv[j]));
const PBT_PROPS = ['Total Gold Conserved', 'Item Count ≥ 0', 'Encode(Decode(x)) == x'];
/** Returns the index of the first violated property after the whole trace, or -1. Checked after every step. */
const pbtRun = (ops: PbtOp[], bug: boolean): number[] => {
  const w = pbtNew();
  const broken = new Set<number>();
  for (const op of ops) {
    pbtApply(w, op, bug);
    const gold = w.bank + w.players.reduce((a, p) => a + p.gold, 0);
    if (gold !== PBT_TOTAL_GOLD) broken.add(0);
    if (w.players.some((p) => p.inv.some((c) => c < 0))) broken.add(1);
    if (!pbtEq(pbtDecode(pbtEncode(w)), w)) broken.add(2);
  }
  return [...broken].sort();
};
const pbtRand = (seed: number) => {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const pbtGen = (seed: number): PbtOp[] => {
  const r = pbtRand(seed * 7919 + 13);
  const n = 8 + Math.floor(r() * 50);
  const ops: PbtOp[] = [];
  const pi = () => Math.floor(r() * 2);
  for (let i = 0; i < n; i += 1) {
    const x = r();
    if (x < 0.1) ops.push({ k: 'spawn' });
    else if (x < 0.3) ops.push({ k: 'mine', p: pi(), q: 1 + Math.floor(r() * 3) });
    else if (x < 0.5) ops.push({ k: 'craft', p: pi(), it: Math.floor(r() * 2) });
    else if (x < 0.85) {
      const p = pi();
      ops.push({ k: 'trade', from: p, to: 1 - p, it: Math.floor(r() * 3), q: Math.floor(r() * 24) - 2 });
    } else ops.push({ k: 'sell', p: pi(), it: Math.floor(r() * 3), q: 1 + Math.floor(r() * 3) });
  }
  return ops;
};
const pbtFmt = (op: PbtOp): string => {
  const P = ['A', 'B'];
  switch (op.k) {
    case 'spawn': return 'Spawn(B)';
    case 'mine': return `Mine(${P[op.p]}, ${op.q})`;
    case 'craft': return `Craft(${P[op.p]}, ${PBT_ITEMS[op.it]})`;
    case 'trade': return `Trade(${P[op.from]}→${P[op.to]}, ${op.q}, ${PBT_ITEMS[op.it]})`;
    case 'sell': return `Sell(${P[op.p]}, ${op.q}, ${PBT_ITEMS[op.it]})`;
  }
};
/** Greedy shrinker: delete chunks (halves → singles), then simplify arguments. Every accepted step is recorded. */
const pbtShrink = (ops0: PbtOp[], prop: number, bug: boolean): PbtOp[][] => {
  const fails = (o: PbtOp[]) => pbtRun(o, bug).includes(prop);
  let cur = ops0;
  const steps: PbtOp[][] = [ops0];
  const accept = (n: PbtOp[]) => {
    cur = n;
    steps.push(n);
  };
  let progress = true;
  while (progress) {
    progress = false;
    for (let chunk = Math.ceil(cur.length / 2); chunk >= 1; chunk = chunk === 1 ? 0 : Math.ceil(chunk / 2)) {
      for (let i = 0; i + chunk <= cur.length; ) {
        const cand = cur.slice(0, i).concat(cur.slice(i + chunk));
        if (cand.length > 0 && fails(cand)) {
          accept(cand);
          progress = true;
        } else i += chunk;
      }
      if (chunk === 0) break;
    }
    for (let i = 0; i < cur.length; i += 1) {
      const op = cur[i];
      if (op.k !== 'trade') continue;
      const tries: PbtOp[] = [];
      if (op.it !== 0) tries.push({ ...op, it: 0 });
      if (op.q < -1) tries.push({ ...op, q: -1 });
      if (op.from !== 0) tries.push({ ...op, from: 0, to: 1 });
      for (const t of tries) {
        const cand = cur.slice();
        cand[i] = t;
        if (fails(cand)) {
          accept(cand);
          progress = true;
          break;
        }
      }
    }
  }
  return steps;
};


const PBT_SEED_BASE = 120000;
const PBT_FORMULAS = ['bank + Σ gold == 1000', 'every stack count ≥ 0', 'decode(encode(world)) == world'];
const PBT_EXAMPLES: { name: string; prop: number; ops: PbtOp[] }[] = [
  {
    name: 'Trade(A→B, 1, Sword) after crafting',
    prop: 0,
    ops: [
      { k: 'spawn' },
      { k: 'mine', p: 0, q: 3 },
      { k: 'craft', p: 0, it: 0 },
      { k: 'trade', from: 0, to: 1, it: 0, q: 1 },
    ],
  },
  {
    name: 'Craft(A, Potion) from 1 Ore',
    prop: 1,
    ops: [
      { k: 'craft', p: 0, it: 1 },
      { k: 'craft', p: 0, it: 1 },
    ],
  },
  {
    name: 'Sell(A, 2, Ore) then save/load',
    prop: 2,
    ops: [{ k: 'sell', p: 0, it: 2, q: 2 }],
  },
];

const PropertyTestingLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const seedsParam = params.seeds ?? 1000;
  const propsRef = useRef({ enabled, seedsParam, xray, onReadout });
  propsRef.current = { enabled, seedsParam, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    type Phase = 'idle' | 'running' | 'shrinking' | 'done';
    let propMode = propsRef.current.enabled;
    let bug = true;
    let phase: Phase = 'idle';
    let seedsDone = 0;
    let seedTotal = propsRef.current.seedsParam;
    let exIdx = 0;
    let exAt = 0;
    let broken: number[] = [];
    let failSeed = -1;
    let failOps: PbtOp[] = [];
    let steps: PbtOp[][] = [];
    let stepIdx = 0;
    let stepAt = 0;
    let passed = false;
    let hits: W10Hit[] = [];
    let hover = '';

    const start = (now: number) => {
      propMode = propsRef.current.enabled;
      seedTotal = propsRef.current.seedsParam;
      seedsDone = 0;
      exIdx = 0;
      exAt = now;
      broken = [];
      failSeed = -1;
      failOps = [];
      steps = [];
      stepIdx = 0;
      passed = false;
      phase = 'running';
    };
    start(performance.now());

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        const now = performance.now();
        if (id === 'run') start(now);
        else if (id === 'bug') {
          bug = !bug;
          start(now);
        }
      }
    );

    let rafId = 0;
    let frame = 0;
    const loop = (now: number) => {
      const { enabled: en, xray: xOn, onReadout: report } = propsRef.current;
      if (en !== propMode) start(now);

      if (phase === 'running') {
        if (!propMode) {
          // example-based: three fixed examples, one per property
          if (now - exAt > 420) {
            exIdx += 1;
            exAt = now;
            soundEngine.playKnobTick(0.8);
            if (exIdx >= PBT_EXAMPLES.length) {
              passed = PBT_EXAMPLES.every((e) => !pbtRun(e.ops, bug).includes(e.prop));
              phase = 'done';
            }
          }
        } else {
          const batch = Math.max(8, Math.ceil(seedTotal / 90));
          for (let i = 0; i < batch && phase === 'running'; i += 1) {
            seedsDone += 1;
            const ops = pbtGen(PBT_SEED_BASE + seedsDone);
            const bad = pbtRun(ops, bug);
            if (bad.length) {
              broken = bad;
              failSeed = seedsDone;
              failOps = ops;
              steps = pbtShrink(ops, bad[0], bug);
              stepIdx = 0;
              stepAt = now;
              phase = 'shrinking';
              soundEngine.playHit(0.8, 0.6, false);
            } else if (seedsDone >= seedTotal) {
              passed = true;
              phase = 'done';
            }
          }
        }
      } else if (phase === 'shrinking') {
        if (now - stepAt > 170) {
          stepAt = now;
          if (stepIdx < steps.length - 1) {
            stepIdx += 1;
            soundEngine.playKnobTick(0.5);
          } else phase = 'done';
        }
      }

      const shrinkFinished = phase === 'done' && steps.length > 0;
      const curTrace = steps.length ? steps[Math.min(stepIdx, steps.length - 1)] : failOps;
      const minimal = steps.length ? steps[steps.length - 1] : [];

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · PROPERTY-BASED TESTING',
        'THE INVENTORY & CRAFTING ENGINE',
        propMode ? 'Random operation sequences hammer three universal invariants. A failure is shrunk to its smallest cause.' : 'Three hand-picked examples. The engine has a subtle bug: will they notice?'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const leftW = Math.min(250, W * 0.3);
      const rightW = xOn ? Math.min(300, W * 0.34) : 0;
      const midW = W - leftW - rightW - (xOn ? 20 : 10);
      const panelH = Math.max(250, h - top - 70);

      // invariants
      w10Box(ctx, x0, top, leftW, panelH, NET_PANEL, NET_LINE);
      w7Text(ctx, 'INVARIANTS', x0 + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      const ranAny = propMode ? seedsDone > 0 : exIdx > 0;
      for (let i = 0; i < 3; i += 1) {
        const cy = top + 28 + i * 74;
        const isBroken = broken.includes(i);
        const state = isBroken ? 'BROKEN' : ranAny ? 'PASS' : '—';
        const col = isBroken ? W7_RED : ranAny ? W7_GREEN : 'rgba(220,218,226,0.4)';
        w10Box(ctx, x0 + 8, cy, leftW - 16, 66, NET_BG, col, isBroken ? 2 : 1);
        ctx.font = `700 10px ${W7_MONO}`;
        w7Text(ctx, w10Fit(ctx, PBT_PROPS[i], leftW - 40), x0 + 16, cy + 18, `700 10px ${W7_MONO}`, '#ffffff');
        ctx.font = `500 9px ${W7_MONO}`;
        w7Text(ctx, w10Fit(ctx, PBT_FORMULAS[i], leftW - 32), x0 + 16, cy + 34, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x0 + 22, cy + 52, 5, 0, Math.PI * 2);
        ctx.fill();
        w7Text(ctx, state, x0 + 34, cy + 56, `700 11px ${W7_PIX}`, col);
      }

      // runner
      const mx = x0 + leftW + 10;
      w10Box(ctx, mx, top, midW, panelH, NET_PANEL, NET_LINE);
      w7Text(ctx, propMode ? 'RANDOM-SEED RUNNER' : 'EXAMPLE-BASED UNIT TESTS', mx + 10, top + 16, `700 9px ${W7_PIX}`, propMode ? NET_CYAN : W7_AMBER);
      let y = top + 32;
      if (!propMode) {
        PBT_EXAMPLES.forEach((e, i) => {
          const ry = y + i * 30;
          const ran = i < exIdx;
          w10Box(ctx, mx + 10, ry, midW - 20, 24, NET_BG, ran ? W7_GREEN : NET_LINE, 1);
          ctx.font = `600 10px ${W7_MONO}`;
          w7Text(ctx, w10Fit(ctx, `TEST ${i + 1}  ${e.name}`, midW - 110), mx + 18, ry + 16, `600 10px ${W7_MONO}`, '#ffffff');
          w7Text(ctx, ran ? 'PASS ✓' : i === exIdx ? 'running…' : 'queued', mx + midW - 18, ry + 16, `700 10px ${W7_MONO}`, ran ? W7_GREEN : 'rgba(220,218,226,0.5)', 'right');
        });
        y += 3 * 30 + 10;
        if (phase === 'done') {
          w7Text(ctx, '3/3 GREEN', mx + 14, y + 14, `700 16px ${W7_HEAD}`, W7_GREEN);
          ctx.font = `500 10px ${W7_MONO}`;
          w7Text(ctx, bug ? 'But the negative-quantity trade exploit is still in the engine.' : 'The engine is currently correct.', mx + 14, y + 34, `500 10px ${W7_MONO}`, bug ? W7_AMBER : 'rgba(220,218,226,0.6)');
          w7Text(ctx, 'Examples only prove the cases you thought of.', mx + 14, y + 50, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.6)');
        }
      } else {
        const pct = Math.min(1, seedsDone / seedTotal);
        w7Text(ctx, `SEED #${seedsDone.toLocaleString()} / ${seedTotal.toLocaleString()}`, mx + 10, y + 8, `700 11px ${W7_MONO}`, '#ffffff');
        ctx.fillStyle = NET_PANEL_2;
        ctx.fillRect(mx + 10, y + 16, midW - 20, 10);
        ctx.fillStyle = failSeed > 0 ? W7_RED : W7_GREEN;
        ctx.fillRect(mx + 10, y + 16, (midW - 20) * pct, 10);
        y += 44;
        if (failSeed > 0) {
          w7Text(ctx, `✗ FAILED at seed #${failSeed}`, mx + 10, y + 4, `700 12px ${W7_HEAD}`, W7_RED);
          w7Text(ctx, `${phase === 'shrinking' ? 'SHRINKING' : 'MINIMAL'} TRACE · ${curTrace.length} ops`, mx + 10, y + 22, `700 9px ${W7_PIX}`, phase === 'shrinking' ? W7_AMBER : W7_GREEN);
          const rows = Math.max(2, Math.floor((panelH - (y - top) - 40) / 13));
          const startAt = Math.max(0, curTrace.length - rows);
          for (let i = startAt; i < curTrace.length; i += 1) {
            const isBug = curTrace[i].k === 'trade' && (curTrace[i] as { q: number }).q < 0;
            ctx.font = `500 10px ${W7_MONO}`;
            w7Text(ctx, w10Fit(ctx, `${String(i + 1).padStart(2, ' ')}. ${pbtFmt(curTrace[i])}`, midW - 20), mx + 10, y + 40 + (i - startAt) * 13, `500 10px ${W7_MONO}`, isBug ? W7_RED : 'rgba(220,218,226,0.75)');
          }
          if (startAt > 0) w7Text(ctx, `… ${startAt} earlier ops`, mx + midW - 10, y + 22, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.4)', 'right');
        } else if (phase === 'done') {
          w7Text(ctx, `✓ ${seedTotal.toLocaleString()} seeds, no counterexample`, mx + 10, y + 6, `700 13px ${W7_HEAD}`, W7_GREEN);
          w7Text(ctx, bug ? '' : 'Engine is correct: all three invariants held on every random run.', mx + 10, y + 26, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.65)');
        } else {
          w7Text(ctx, 'generating random op sequences…', mx + 10, y + 6, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
        }
      }

      // x-ray: shrinking staircase
      if (xOn) {
        const rx = mx + midW + 10;
        w10Box(ctx, rx, top, rightW, panelH, NET_BG, NET_LINE);
        w7Text(ctx, 'COUNTEREXAMPLE SHRINKING', rx + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
        if (steps.length === 0) {
          ctx.font = `500 10px ${W7_MONO}`;
          w7Text(ctx, propMode ? 'waiting for a failing seed…' : 'switch the concept ON to shrink', rx + 10, top + 40, `500 10px ${W7_MONO}`, 'rgba(220,218,226,0.5)');
        } else {
          // milestone lengths: distinct lengths spread across the shrink path
          const lens = steps.map((s) => s.length);
          const uniq: number[] = [];
          lens.forEach((l, i) => {
            if (i === 0 || l !== lens[i - 1]) uniq.push(i);
          });
          const picks: number[] = [];
          const want = Math.min(5, uniq.length);
          for (let k = 0; k < want; k += 1) picks.push(uniq[Math.round((k * (uniq.length - 1)) / Math.max(1, want - 1))]);
          const maxLen = lens[0];
          const bw = rightW - 40;
          picks.forEach((idx, k) => {
            const ly = top + 34 + k * 30;
            const reached = idx <= stepIdx;
            const isLast = k === picks.length - 1;
            const col = reached ? (isLast ? W7_GREEN : W7_AMBER) : 'rgba(220,218,226,0.25)';
            ctx.fillStyle = NET_PANEL_2;
            ctx.fillRect(rx + 10, ly, bw, 20);
            ctx.fillStyle = col;
            ctx.fillRect(rx + 10, ly, Math.max(4, (bw * lens[idx]) / maxLen), 20);
            w7Text(ctx, `${lens[idx]} ops${isLast ? ' MINIMAL' : ''}`, rx + 16, ly + 14, `700 10px ${W7_MONO}`, '#050507');
          });
          const py = top + 34 + picks.length * 30 + 8;
          w7Text(ctx, picks.map((i) => lens[i]).join(' → ') + ' ops', rx + 10, py + 6, `700 10px ${W7_MONO}`, '#ffffff');
          w7Text(ctx, `shrink step ${Math.min(stepIdx + 1, steps.length)} / ${steps.length}`, rx + 10, py + 22, `500 9px ${W7_MONO}`, 'rgba(220,218,226,0.55)');
          const vy = py + 42;
          w7Text(ctx, 'VIOLATED INVARIANT', rx + 10, vy, `700 9px ${W7_PIX}`, W7_RED);
          broken.forEach((b, i) => w7Text(ctx, `✗ ${PBT_PROPS[b]}`, rx + 10, vy + 16 + i * 14, `600 10px ${W7_MONO}`, W7_RED));
          if (shrinkFinished) {
            const my = vy + 22 + broken.length * 14;
            w7Text(ctx, 'MINIMAL COUNTEREXAMPLE', rx + 10, my, `700 9px ${W7_PIX}`, W7_GREEN);
            minimal.forEach((o, i) => {
              ctx.font = `700 10px ${W7_MONO}`;
              w7Text(ctx, w10Fit(ctx, `${i + 1}. ${pbtFmt(o)}`, rightW - 20), rx + 10, my + 16 + i * 14, `700 10px ${W7_MONO}`, '#ffffff');
            });
          }
        }
      }

      // buttons
      hits = [];
      const by = top + panelH + 8;
      w12Btn(ctx, hits, hover, 'run', propMode ? `RUN ${seedTotal.toLocaleString()} RANDOM SEEDS` : 'RUN 3 UNIT TESTS', x0, by, 230, 28, NET_CYAN, phase === 'running' || phase === 'shrinking');
      w12Btn(ctx, hits, hover, 'bug', bug ? 'BUG INJECTED: ON' : 'BUG INJECTED: OFF', x0 + 240, by, 190, 28, bug ? W7_RED : W7_GREEN, bug);
      w7Text(ctx, bug ? 'Trade accepts negative quantities' : 'Trade rejects qty ≤ 0', x0 + 446, by + 18, `700 10px ${W7_MONO}`, bug ? W7_RED : W7_GREEN);

      const seedTxt = propMode ? seedsDone.toLocaleString() : `${exIdx} examples`;
      const bad = broken.length > 0;
      const inv = bad ? 'BROKEN' : ranAny ? 'PASS' : '—';
      const minTxt = shrinkFinished ? `${minimal.length}` : phase === 'shrinking' ? '…' : '—';
      w7Text(
        ctx,
        `SEEDS TESTED ${seedTxt}   INVARIANTS ${inv}   MINIMAL REPRO STEPS ${minTxt}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        bad ? W7_RED : ranAny && (passed || phase !== 'running') ? W7_GREEN : '#ffffff'
      );
      frame += 1;
      if (frame % 6 === 0) report(`${seedTxt} tested · ${inv} · min repro ${minTxt}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   WAVE 14 SHARED HELPERS
   ============================================================================ */
const W14_DIM = 'rgba(220,218,226,0.55)';
const W14_FAINT = 'rgba(220,218,226,0.3)';

const w14Arrow = (
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  col: string,
  lw = 1.5,
  dash = false
) => {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = lw;
  if (dash) ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 8 * Math.cos(a - 0.4), y2 - 8 * Math.sin(a - 0.4));
  ctx.lineTo(x2 - 8 * Math.cos(a + 0.4), y2 - 8 * Math.sin(a + 0.4));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

/* ============================================================================
   LAB: SYSTEMS CORRECTNESS (safety guards + liveness recovery vs raw faults)
   ============================================================================ */
const SC_STATES = ['IDLE', 'QUEUED', 'MATCHED', 'COMMITTED'];
const SC_FEE = 30;
const SC_N = 6;
const SC_DWELL = [0.55, 0.7, 0.8, 0.5];
const SC_RETRY = 1.0;

interface ScPlayer {
  st: number;
  until: number;
  bal: number;
  stuck: boolean;
  stuckAt: number;
  retrying: boolean;
  done: number;
  flash: string;
  flashAt: number;
  flashCol: string;
}

const SystemsCorrectnessLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fault = params.fault ?? 50;
  const propsRef = useRef({ enabled, fault, xray, onReadout });
  propsRef.current = { enabled, fault, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rnd = w10Rand(0x5c0de);
    let sim = 0;
    let mode = propsRef.current.enabled;
    let players: ScPlayer[] = [];
    let illegal = 0;
    let blocked = 0;
    let ops = 0;
    let retries = 0;
    let doubleCharges = 0;
    let illegalAt = -99;

    const init = () => {
      rnd = w10Rand(0x5c0de);
      sim = 0;
      illegal = 0;
      blocked = 0;
      ops = 0;
      retries = 0;
      doubleCharges = 0;
      illegalAt = -99;
      players = Array.from({ length: SC_N }, () => ({
        st: 0,
        until: rnd() * 0.5,
        bal: 50,
        stuck: false,
        stuckAt: 0,
        retrying: false,
        done: 0,
        flash: '',
        flashAt: -99,
        flashCol: W7_AMBER,
      }));
    };
    init();

    const dwell = (s: number) => SC_DWELL[s] * (0.8 + rnd() * 0.4);

    const step = (p: ScPlayer) => {
      if (p.stuck || sim < p.until) return;
      const f = Math.min(1, propsRef.current.fault / 100) * 0.8;
      const guard = mode;
      const note = (s: string, c: string) => {
        p.flash = s;
        p.flashAt = sim;
        p.flashCol = c;
      };
      ops += 1;
      if (p.st === 0) {
        p.st = 1;
        p.until = sim + dwell(1);
      } else if (p.st === 1) {
        if (rnd() < f) {
          // a stale COMMIT message arrives while still QUEUED
          if (guard) {
            blocked += 1;
            note('GUARD: QUEUED→COMMITTED rejected', W7_AMBER);
            p.st = 2;
            p.until = sim + dwell(2);
          } else {
            illegal += 1;
            illegalAt = sim;
            p.st = 3;
            p.bal -= SC_FEE;
            p.until = sim + dwell(3);
            note('ILLEGAL QUEUED→COMMITTED', W7_RED);
          }
        } else {
          p.st = 2;
          p.until = sim + dwell(2);
        }
      } else if (p.st === 2) {
        const retried = p.retrying;
        p.retrying = false;
        if (guard && p.bal < SC_FEE) {
          blocked += 1;
          note('GUARD: insufficient funds', W7_AMBER);
          p.st = 0;
          p.until = sim + dwell(0);
          return;
        }
        if (!retried && rnd() < f) {
          // commit ack lost in the network
          if (!guard) {
            p.stuck = true;
            p.stuckAt = sim;
            note('ACK LOST · STUCK FOREVER', W7_RED);
            return;
          }
          retries += 1;
          p.retrying = true;
          p.until = sim + SC_RETRY;
          note('TIMEOUT → RETRY', NET_CYAN);
          return;
        }
        p.bal -= SC_FEE;
        if (!retried && rnd() < f) {
          if (guard) {
            blocked += 1;
            note('IDEMPOTENCY KEY: duplicate ignored', W7_AMBER);
          } else {
            p.bal -= SC_FEE;
            doubleCharges += 1;
            note('DUPLICATE COMMIT · DOUBLE CHARGE', W7_RED);
          }
        }
        p.st = 3;
        p.until = sim + dwell(3);
      } else {
        p.bal += SC_FEE;
        p.done += 1;
        p.st = 0;
        p.until = sim + dwell(0);
      }
    };

    let rafId = 0;
    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: en, xray: xOn, fault: fPct, onReadout: report } = propsRef.current;
      if (en !== mode) {
        mode = en;
        init();
      }
      sim += dt;
      players.forEach(step);

      const negative = players.some((p) => p.bal < 0);
      const stuckN = players.filter((p) => p.stuck).length;
      const safetyOk = illegal === 0 && !negative;
      const liveOk = stuckN === 0;
      const completion = Math.round(((SC_N - stuckN) / SC_N) * 100);

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · SYSTEMS CORRECTNESS',
        'MATCHMAKING & ECONOMY STATE MACHINE',
        mode ? 'Safety guards reject illegal moves; liveness timeouts retry lost acks.' : 'No guards, no recovery: duplicated, reordered and dropped messages hit raw state.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const rightW = xOn ? Math.min(330, W * 0.4) : 0;
      const leftW = W - rightW - (xOn ? 10 : 0);
      const panelH = Math.max(260, h - top - 40);

      // lobby cluster
      w10Box(ctx, x0, top, leftW, panelH, NET_PANEL, NET_LINE);
      w7Text(ctx, 'LOBBY CLUSTER', x0 + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      w7Text(ctx, `SAFETY ${safetyOk ? 'OK' : 'VIOLATED'}`, x0 + leftW - 150, top + 16, `700 9px ${W7_PIX}`, safetyOk ? W7_GREEN : W7_RED, 'right');
      w7Text(ctx, `LIVENESS ${liveOk ? 'PROGRESSING' : 'STUCK'}`, x0 + leftW - 12, top + 16, `700 9px ${W7_PIX}`, liveOk ? W7_GREEN : W7_RED, 'right');
      const rowH = Math.min(46, (panelH - 44) / SC_N);
      const chipX = x0 + 44;
      const chipW = Math.max(54, Math.min(88, (leftW - 44 - 170) / 4));
      players.forEach((p, i) => {
        const ry = top + 28 + i * rowH;
        const bad = p.bal < 0 || p.stuck;
        w10Box(ctx, x0 + 8, ry, leftW - 16, rowH - 5, NET_BG, bad ? W7_RED : NET_LINE, bad ? 2 : 1);
        w7Text(ctx, `P${i + 1}`, x0 + 16, ry + rowH / 2 + 1, `700 11px ${W7_MONO}`, '#ffffff');
        for (let s = 0; s < 4; s += 1) {
          const cx = chipX + s * (chipW + 4);
          const cur = p.st === s;
          const col = cur ? (p.stuck ? W7_RED : s === 3 ? W7_GREEN : NET_CYAN) : NET_LINE;
          w10Box(ctx, cx, ry + 6, chipW, rowH - 17, cur ? NET_PANEL_2 : NET_BG, col, cur ? 2 : 1);
          w7Text(ctx, SC_STATES[s], cx + chipW / 2, ry + rowH / 2 + 2, `700 8px ${W7_PIX}`, cur ? col : W14_FAINT, 'center');
        }
        const wx = x0 + leftW - 18;
        w7Text(ctx, `${p.bal}g`, wx, ry + rowH / 2 - 2, `700 12px ${W7_MONO}`, p.bal < 0 ? W7_RED : '#ffffff', 'right');
        if (sim - p.flashAt < 1.8) {
          ctx.font = `600 9px ${W7_MONO}`;
          w7Text(ctx, w10Fit(ctx, p.flash, 220), wx, ry + rowH / 2 + 10, `600 9px ${W7_MONO}`, p.flashCol, 'right');
        } else if (p.stuck) {
          w7Text(ctx, `stuck ${(sim - p.stuckAt).toFixed(1)}s`, wx, ry + rowH / 2 + 10, `600 9px ${W7_MONO}`, W7_RED, 'right');
        }
      });

      // x-ray automaton + assertions
      if (xOn) {
        const rx = x0 + leftW + 10;
        w10Box(ctx, rx, top, rightW, panelH, NET_BG, NET_LINE);
        w7Text(ctx, 'TRANSITION AUTOMATON', rx + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
        const nodeW = Math.min(64, (rightW - 40) / 4 - 6);
        const gap = (rightW - 20 - nodeW * 4) / 3;
        const ny = top + 64;
        const nx = (s: number) => rx + 10 + s * (nodeW + gap);
        for (let s = 0; s < 4; s += 1) {
          const cnt = players.filter((p) => p.st === s).length;
          w10Box(ctx, nx(s), ny, nodeW, 34, NET_PANEL_2, s === 3 ? W7_GREEN : NET_CYAN, 2);
          w7Text(ctx, SC_STATES[s].slice(0, 6), nx(s) + nodeW / 2, ny + 15, `700 8px ${W7_PIX}`, '#ffffff', 'center');
          w7Text(ctx, `×${cnt}`, nx(s) + nodeW / 2, ny + 28, `700 9px ${W7_MONO}`, NET_CYAN, 'center');
          if (s < 3) w14Arrow(ctx, nx(s) + nodeW + 1, ny + 17, nx(s + 1) - 1, ny + 17, W7_GREEN, 1.5);
        }
        // return edge COMMITTED -> IDLE
        ctx.strokeStyle = W7_GREEN;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(nx(3) + nodeW / 2, ny + 36);
        ctx.lineTo(nx(3) + nodeW / 2, ny + 52);
        ctx.lineTo(nx(0) + nodeW / 2, ny + 52);
        ctx.lineTo(nx(0) + nodeW / 2, ny + 38);
        ctx.stroke();
        // illegal skip edge QUEUED -> COMMITTED
        const flashOn = sim - illegalAt < 1.5;
        const skipCol = mode ? W7_AMBER : illegal > 0 ? W7_RED : W14_FAINT;
        ctx.save();
        ctx.strokeStyle = skipCol;
        ctx.lineWidth = flashOn ? 3 : 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(nx(1) + nodeW / 2, ny - 2);
        ctx.lineTo(nx(1) + nodeW / 2, ny - 22);
        ctx.lineTo(nx(3) + nodeW / 2, ny - 22);
        ctx.lineTo(nx(3) + nodeW / 2, ny - 4);
        ctx.stroke();
        ctx.restore();
        w7Text(ctx, mode ? `✗ BLOCKED ×${blocked}` : `✗ ILLEGAL ×${illegal}`, nx(2) + nodeW / 2, ny - 27, `700 8px ${W7_PIX}`, skipCol, 'center');
        w7Text(ctx, 'legal (δ)', rx + 10, ny + 70, `600 9px ${W7_MONO}`, W7_GREEN);
        w7Text(ctx, 'illegal / rejected', rx + 80, ny + 70, `600 9px ${W7_MONO}`, skipCol);

        let ay = ny + 92;
        w7Text(ctx, 'SAFETY  □ (bal ≥ 0 ∧ move ∈ δ)', rx + 10, ay, `700 10px ${W7_MONO}`, '#ffffff');
        w7Text(ctx, safetyOk ? 'HOLDS' : 'VIOLATED', rx + rightW - 10, ay, `700 10px ${W7_MONO}`, safetyOk ? W7_GREEN : W7_RED, 'right');
        w7Text(ctx, mode ? `${blocked} bad ops blocked by guards` : `${illegal} illegal moves, ${doubleCharges} double charges`, rx + 10, ay + 14, `500 9px ${W7_MONO}`, W14_DIM);
        ay += 38;
        w7Text(ctx, 'LIVENESS  □ (QUEUED ⇒ ◇ COMMITTED)', rx + 10, ay, `700 10px ${W7_MONO}`, '#ffffff');
        w7Text(ctx, liveOk ? 'HOLDS' : 'VIOLATED', rx + rightW - 10, ay, `700 10px ${W7_MONO}`, liveOk ? W7_GREEN : W7_RED, 'right');
        w7Text(ctx, mode ? `${retries} lost acks recovered by timeout+retry` : `${stuckN} lobbies stuck forever`, rx + 10, ay + 14, `500 9px ${W7_MONO}`, W14_DIM);
        ay += 38;
        ctx.fillStyle = NET_PANEL_2;
        ctx.fillRect(rx + 10, ay, rightW - 20, 10);
        ctx.fillStyle = completion === 100 ? W7_GREEN : completion > 50 ? W7_AMBER : W7_RED;
        ctx.fillRect(rx + 10, ay, ((rightW - 20) * completion) / 100, 10);
        w7Text(ctx, `LOBBY COMPLETION ${completion}%`, rx + 10, ay + 26, `700 9px ${W7_PIX}`, '#ffffff');
        w7Text(ctx, `fault rate ${Math.round(fPct)}% · ${ops} ops`, rx + 10, ay + 42, `500 9px ${W7_MONO}`, W14_DIM);
      }

      const safeTxt = safetyOk ? 'OK' : 'VIOLATED';
      const liveTxt = liveOk ? 'PROGRESSING' : 'STUCK';
      w7Text(
        ctx,
        `SAFETY ${safeTxt}   LIVENESS ${liveTxt}   ILLEGAL ${illegal}   COMPLETION ${completion}%   OPS ${ops}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        safetyOk && liveOk ? W7_GREEN : '#ffffff'
      );
      frame += 1;
      if (frame % 6 === 0) report(`Safety ${safeTxt} · Liveness ${liveTxt} · ${ops} ops`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB: LIVENESS (lock held forever vs lease expiry + failover)
   ============================================================================ */
const LV_WORKERS = 3;
const LV_REVIVE = 5;

interface LvEvent {
  t: number;
  kind: 'beat' | 'crash' | 'expire' | 'handoff';
}

const LivenessLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lease = params.lease ?? 1.5;
  const propsRef = useRef({ enabled, lease, xray, onReadout });
  propsRef.current = { enabled, lease, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let sim = 0;
    let mode = propsRef.current.enabled;
    let leader = 0;
    let alive: boolean[] = [];
    let reviveAt: number[] = [];
    let lastBeat = 0;
    let expiry = 0;
    let electAt = -1;
    let queue: { id: number; since: number }[] = [];
    let nextId = 1;
    let nextArrival = 0;
    let work = 0;
    let served = 0;
    let failovers = 0;
    let maxWait = 0;
    let crashedAt = -1;
    let handoffAt = -99;
    let autoCrashed = false;
    let events: LvEvent[] = [];
    let hover = '';
    let hits: W10Hit[] = [];

    const init = () => {
      sim = 0;
      leader = 0;
      alive = Array.from({ length: LV_WORKERS }, () => true);
      reviveAt = Array.from({ length: LV_WORKERS }, () => -1);
      lastBeat = 0;
      expiry = propsRef.current.lease;
      electAt = -1;
      queue = [];
      nextId = 1;
      nextArrival = 0.2;
      work = 0;
      served = 0;
      failovers = 0;
      maxWait = 0;
      crashedAt = -1;
      handoffAt = -99;
      autoCrashed = false;
      events = [];
      for (let i = 0; i < 6; i += 1) queue.push({ id: nextId++, since: 0 });
    };
    init();

    const crash = () => {
      if (leader < 0 || !alive[leader]) return;
      alive[leader] = false;
      reviveAt[leader] = sim + LV_REVIVE;
      crashedAt = sim;
      events.push({ t: sim, kind: 'crash' });
      soundEngine.playHit(0.5, 0.7, true);
    };

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        if (id === 'crash') crash();
      }
    );

    let rafId = 0;
    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: en, xray: xOn, lease: L, onReadout: report } = propsRef.current;
      if (en !== mode) {
        mode = en;
        init();
      }
      sim += dt;
      if (!autoCrashed && sim > 2.0) {
        autoCrashed = true;
        crash();
      }

      // revive crashed workers as healthy followers (only the lease system can ever re-elect them)
      for (let i = 0; i < LV_WORKERS; i += 1) {
        if (!alive[i] && reviveAt[i] > 0 && sim >= reviveAt[i] && mode) {
          alive[i] = true;
          reviveAt[i] = -1;
        }
      }

      const leaderAlive = leader >= 0 && alive[leader];
      if (leaderAlive) {
        if (mode && sim - lastBeat >= L / 3) {
          lastBeat = sim;
          expiry = sim + L;
          events.push({ t: sim, kind: 'beat' });
        }
      } else if (mode) {
        if (leader >= 0 && sim >= expiry) {
          events.push({ t: sim, kind: 'expire' });
          leader = -1;
          electAt = sim + 0.25;
        } else if (leader < 0 && electAt >= 0 && sim >= electAt) {
          const nxt = alive.findIndex((a) => a);
          if (nxt >= 0) {
            leader = nxt;
            lastBeat = sim;
            expiry = sim + L;
            electAt = -1;
            failovers += 1;
            handoffAt = sim;
            events.push({ t: sim, kind: 'handoff' });
            soundEngine.playPresetSnap();
          } else electAt = sim + 0.25;
        }
      }
      events = events.filter((e) => sim - e.t < 10);

      // arrivals + matchmaking work (only a live leader can host)
      nextArrival -= dt;
      if (nextArrival <= 0 && queue.length < 60) {
        queue.push({ id: nextId++, since: sim });
        nextArrival = 0.55;
      }
      const flowing = leader >= 0 && alive[leader];
      if (flowing && queue.length >= 2) {
        work += dt;
        if (work >= 0.8) {
          work = 0;
          queue.splice(0, 2);
          served += 2;
        }
      }
      const curWait = queue.length ? sim - queue[0].since : 0;
      maxWait = Math.max(maxWait, curWait);
      const stalled = !flowing;

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · LIVENESS',
        'MATCHMAKING QUEUE & ROOM LEASE',
        mode ? 'Heartbeat lease: if the host stops renewing, the lease expires and a healthy worker takes over.' : 'Safe lock held forever: no double-booking, but a crashed host never lets go.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const rightW = xOn ? Math.min(340, W * 0.42) : 0;
      const leftW = W - rightW - (xOn ? 10 : 0);
      const panelH = Math.max(250, h - top - 70);

      // workers
      w10Box(ctx, x0, top, leftW, 84, NET_PANEL, NET_LINE);
      w7Text(ctx, mode ? 'WORKERS · LEASE HOLDER' : 'WORKERS · EXCLUSIVE LOCK', x0 + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      const ww = Math.min(150, (leftW - 40) / LV_WORKERS - 4);
      for (let i = 0; i < LV_WORKERS; i += 1) {
        const bx = x0 + 10 + i * (ww + 8);
        const isLeader = leader === i;
        const dead = !alive[i];
        const col = dead ? W7_RED : isLeader ? W7_GREEN : NET_LINE;
        w10Box(ctx, bx, top + 26, ww, 48, NET_BG, col, isLeader ? 2 : 1);
        w7Text(ctx, `${isLeader ? '♛ ' : ''}W${i + 1}`, bx + 10, top + 46, `700 12px ${W7_MONO}`, dead ? W7_RED : '#ffffff');
        w7Text(ctx, dead ? 'CRASHED ✕' : isLeader ? 'HOST' : 'standby', bx + 10, top + 64, `700 9px ${W7_PIX}`, dead ? W7_RED : isLeader ? W7_GREEN : W14_DIM);
      }

      // queue
      const qy = top + 94;
      const qh = panelH - 94;
      w10Box(ctx, x0, qy, leftW, qh, NET_PANEL, stalled ? W7_RED : NET_LINE, stalled ? 2 : 1);
      w7Text(ctx, `PLAYER QUEUE · ${queue.length} waiting`, x0 + 10, qy + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      w7Text(ctx, stalled ? 'STALLED' : 'FLOWING', x0 + leftW - 12, qy + 16, `700 10px ${W7_PIX}`, stalled ? W7_RED : W7_GREEN, 'right');
      const cols = Math.max(4, Math.floor((leftW - 24) / 26));
      const shown = Math.min(queue.length, cols * 4);
      for (let i = 0; i < shown; i += 1) {
        const q = queue[i];
        const wt = sim - q.since;
        const col = wt < 2 ? W7_GREEN : wt < 4 ? W7_AMBER : W7_RED;
        const px = x0 + 12 + (i % cols) * 26;
        const py = qy + 30 + Math.floor(i / cols) * 26;
        w10Box(ctx, px, py, 20, 20, NET_BG, col, 2);
        w7Text(ctx, String(q.id % 100), px + 10, py + 14, `700 8px ${W7_MONO}`, col, 'center');
      }
      if (queue.length > shown) w7Text(ctx, `+${queue.length - shown}`, x0 + leftW - 12, qy + 30 + 3 * 26 + 14, `700 10px ${W7_MONO}`, W14_DIM, 'right');
      if (stalled) {
        const blink = Math.floor(sim * 2) % 2 === 0;
        w7Text(ctx, 'WAITING FOR HOST...', x0 + leftW / 2, qy + qh - 32, `700 16px ${W7_HEAD}`, blink ? W7_RED : '#8a2a40', 'center');
        w7Text(ctx, `longest wait ${curWait.toFixed(1)}s${mode ? '' : ' · lock never released'}`, x0 + leftW / 2, qy + qh - 14, `600 10px ${W7_MONO}`, W7_RED, 'center');
      } else {
        w7Text(ctx, `matches served ${served / 2}`, x0 + leftW / 2, qy + qh - 14, `600 10px ${W7_MONO}`, W7_GREEN, 'center');
      }

      // x-ray: lease bar + timeline
      if (xOn) {
        const rx = x0 + leftW + 10;
        w10Box(ctx, rx, top, rightW, panelH, NET_BG, NET_LINE);
        w7Text(ctx, mode ? 'HEARTBEAT LEASE' : 'LOCK (NO EXPIRY)', rx + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
        const bw = rightW - 20;
        ctx.fillStyle = NET_PANEL_2;
        ctx.fillRect(rx + 10, top + 28, bw, 16);
        if (mode) {
          const frac = leader >= 0 ? w7Clamp((expiry - sim) / L, 0, 1) : 0;
          const hostDead = leader >= 0 && !alive[leader];
          ctx.fillStyle = hostDead ? W7_RED : frac < 0.4 ? W7_AMBER : W7_GREEN;
          ctx.fillRect(rx + 10, top + 28, bw * frac, 16);
          w7Text(ctx, leader < 0 ? 'EXPIRED · ELECTING…' : `${Math.max(0, expiry - sim).toFixed(2)}s left of ${L.toFixed(1)}s`, rx + 14, top + 40, `700 10px ${W7_MONO}`, '#050507');
        } else {
          const hostDead = leader >= 0 && !alive[leader];
          ctx.fillStyle = hostDead ? W7_RED : W7_GREEN;
          ctx.fillRect(rx + 10, top + 28, bw, 16);
          w7Text(ctx, hostDead ? 'HELD BY DEAD HOST · ∞' : 'held by W1 · renews implicitly', rx + 14, top + 40, `700 10px ${W7_MONO}`, '#050507');
        }
        // timeline strip of last 10s
        const ty = top + 78;
        w7Text(ctx, 'EVENT TIMELINE · last 10s', rx + 10, ty - 8, `700 9px ${W7_PIX}`, NET_CYAN);
        ctx.fillStyle = NET_PANEL_2;
        ctx.fillRect(rx + 10, ty, bw, 44);
        events.forEach((e) => {
          const ex = rx + 10 + bw - ((sim - e.t) / 10) * bw;
          if (e.kind === 'beat') {
            ctx.fillStyle = NET_CYAN;
            ctx.fillRect(ex - 1, ty + 28, 2, 12);
          } else {
            const c = e.kind === 'crash' ? W7_RED : e.kind === 'expire' ? W7_AMBER : W7_GREEN;
            ctx.fillStyle = c;
            ctx.fillRect(ex - 1.5, ty + 4, 3, 36);
            w7Text(ctx, e.kind === 'crash' ? 'CRASH' : e.kind === 'expire' ? 'EXPIRE' : 'FAILOVER', Math.min(ex + 4, rx + rightW - 60), ty + 14, `700 8px ${W7_PIX}`, c);
          }
        });
        w7Text(ctx, '│ heartbeat  █ event', rx + 10, ty + 60, `500 9px ${W7_MONO}`, W14_DIM);
        const by = ty + 84;
        const blocked = crashedAt >= 0 && stalled ? sim - crashedAt : 0;
        w7Text(ctx, 'BLOCKED-PLAYER TIMER', rx + 10, by, `700 9px ${W7_PIX}`, stalled ? W7_RED : NET_CYAN);
        w7Text(ctx, `${blocked.toFixed(1)} s`, rx + 10, by + 28, `700 24px ${W7_HEAD}`, stalled ? W7_RED : W7_GREEN);
        if (sim - handoffAt < 2.5) {
          w7Text(ctx, `FAILOVER HANDOFF → W${leader + 1}`, rx + 10, by + 50, `700 11px ${W7_MONO}`, W7_GREEN);
        } else if (mode) {
          w7Text(ctx, `stall bound ≈ timeout (${L.toFixed(1)}s) + election`, rx + 10, by + 50, `500 9px ${W7_MONO}`, W14_DIM);
        } else {
          w7Text(ctx, 'no expiry ⇒ no bound on waiting', rx + 10, by + 50, `500 9px ${W7_MONO}`, W7_RED);
        }
      }

      hits = [];
      const byBtn = top + panelH + 8;
      w12Btn(ctx, hits, hover, 'crash', 'CRASH LEADER', x0, byBtn, 170, 28, W7_RED, !(leader >= 0 && alive[leader]));
      w7Text(ctx, mode ? `Lease Timeout ${L.toFixed(1)} s` : 'Lease Timeout inactive (lock has no expiry)', x0 + 186, byBtn + 18, `700 10px ${W7_MONO}`, W14_DIM);

      const state = stalled ? 'STALLED' : 'FLOWING';
      w7Text(
        ctx,
        `QUEUE ${state}   FAILOVERS ${failovers}   MAX WAIT ${maxWait.toFixed(1)}s`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        stalled ? W7_RED : W7_GREEN
      );
      frame += 1;
      if (frame % 6 === 0) report(`${state} · ${failovers} failovers · max wait ${maxWait.toFixed(1)}s`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB: SERIALIZABILITY (interleaved guild-bank transactions + precedence graph)
   ============================================================================ */
interface SerOp {
  tx: 1 | 2;
  t: number; // effective time
  t0: number; // requested time
  item: 'A' | 'B';
  rw: 'r' | 'w';
  label: string;
}
interface SerPlan {
  ops: SerOp[];
  finalA: number;
  finalB: number;
  obs: number; // what Tx2 observed (audit: sum read; interest: final total)
  expected: number;
  anomaly: boolean;
  cycle: boolean;
  e12: boolean;
  e21: boolean;
  waited: number;
  order: string;
}

const SER_START = { A: 600, B: 400 };
const SER_END = 1.15;
const r2 = (n: number) => Math.round(n * 100) / 100;

const serExec = (ops: SerOp[], interest: boolean) => {
  let A = SER_START.A;
  let B = SER_START.B;
  let rA = NaN;
  let rB = NaN;
  const sorted = [...ops].sort((a, b) => a.t - b.t || a.tx - b.tx);
  sorted.forEach((o) => {
    if (o.tx === 1) {
      if (o.item === 'A') A -= 50;
      else B += 50;
    } else if (interest) {
      if (o.item === 'A') A *= 1.1;
      else B *= 1.1;
    } else if (o.item === 'A') rA = A;
    else rB = B;
  });
  return { A: r2(A), B: r2(B), obs: interest ? r2(A + B) : r2(rA + rB) };
};

const serPlan = (pct: number, on: boolean, interest: boolean): SerPlan => {
  const s0 = (pct / 100) * 0.9;
  let t1 = 0.3;
  let t1b = 0.7;
  let s = s0;
  let waited = 0;
  if (on) {
    const end2 = s0 + 0.1;
    if (end2 >= 0.3 && s0 < 0.7) {
      if (s0 < 0.3) {
        const shift = end2 + 0.02 - 0.3;
        t1 += shift;
        t1b += shift;
        waited = shift;
      } else {
        s = 0.72;
        waited = 0.72 - s0;
      }
    }
  }
  const lab2 = interest ? ['A ×= 1.1', 'B ×= 1.1'] : ['read A', 'read B'];
  const rw2: 'r' | 'w' = interest ? 'w' : 'r';
  const ops: SerOp[] = [
    { tx: 1, t: t1, t0: 0.3, item: 'A', rw: 'w', label: 'A -= 50' },
    { tx: 1, t: t1b, t0: 0.7, item: 'B', rw: 'w', label: 'B += 50' },
    { tx: 2, t: s, t0: s0, item: 'A', rw: rw2, label: lab2[0] },
    { tx: 2, t: s + 0.1, t0: s0 + 0.1, item: 'B', rw: rw2, label: lab2[1] },
  ];
  const real = serExec(ops, interest);
  const mk = (first: 1 | 2) => {
    const o: SerOp[] = ops.map((x) => ({ ...x, t: (x.tx === first ? 0 : 10) + (x.item === 'A' ? 0 : 1) }));
    return serExec(o, interest);
  };
  const s12 = mk(1);
  const s21 = mk(2);
  const same = (a: { A: number; B: number; obs: number }) => a.A === real.A && a.B === real.B && a.obs === real.obs;
  const anomaly = !(same(s12) || same(s21));
  // conflict edges from the executed order
  let e12 = false;
  let e21 = false;
  for (let i = 0; i < ops.length; i += 1) {
    for (let j = 0; j < ops.length; j += 1) {
      const a = ops[i];
      const b = ops[j];
      if (a.tx === 1 && b.tx === 2 && a.item === b.item && (a.rw === 'w' || b.rw === 'w')) {
        if (a.t < b.t) e12 = true;
        else if (b.t < a.t) e21 = true;
      }
    }
  }
  const order = e12 && !e21 ? 'Tx1 → Tx2' : e21 && !e12 ? 'Tx2 → Tx1' : 'no serial order';
  return { ops, finalA: real.A, finalB: real.B, obs: real.obs, expected: interest ? 1100 : 1000, anomaly, cycle: e12 && e21, e12, e21, waited, order };
};

const SerializabilityLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const interleave = params.interleave ?? 50;
  const propsRef = useRef({ enabled, interleave, xray, onReadout });
  propsRef.current = { enabled, interleave, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let interest = false;
    let cursor = 0;
    let holdUntil = 0;
    let anomalies = 0;
    let counted = false;
    let hover = '';
    let hits: W10Hit[] = [];

    const replay = () => {
      cursor = 0;
      holdUntil = 0;
      counted = false;
    };
    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        if (id === 'tx2') {
          interest = !interest;
          anomalies = 0;
          replay();
        } else if (id === 'replay') replay();
      }
    );

    let rafId = 0;
    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: on, interleave: pct, xray: xOn, onReadout: report } = propsRef.current;
      const plan = serPlan(pct, on, interest);

      if (cursor < SER_END) cursor += dt * 0.3;
      else {
        if (!counted) {
          counted = true;
          if (plan.anomaly) {
            anomalies += 1;
            soundEngine.playHit(0.6, 0.6, false);
          } else soundEngine.playKnobTick(0.8);
          holdUntil = now + 900;
        } else if (now > holdUntil) replay();
      }

      // live account values at the cursor
      let A = SER_START.A;
      let B = SER_START.B;
      let seenA = NaN;
      let seenB = NaN;
      [...plan.ops]
        .sort((a, b) => a.t - b.t || a.tx - b.tx)
        .forEach((o) => {
          if (o.t > cursor) return;
          if (o.tx === 1) {
            if (o.item === 'A') A -= 50;
            else B += 50;
          } else if (interest) {
            if (o.item === 'A') A *= 1.1;
            else B *= 1.1;
          } else if (o.item === 'A') seenA = A;
          else seenB = B;
        });

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · SERIALIZABILITY',
        'GUILD BANK: TRANSFER vs ' + (interest ? 'INTEREST' : 'AUDIT'),
        on ? 'Strict serializable isolation delays one side so the outcome equals a serial order.' : 'Dirty interleaving: the second transaction sees half of the transfer.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const rightW = xOn ? Math.min(300, W * 0.36) : 0;
      const leftW = W - rightW - (xOn ? 10 : 0);
      const panelH = Math.max(250, h - top - 70);

      // accounts
      w10Box(ctx, x0, top, leftW, 92, NET_PANEL, NET_LINE);
      w7Text(ctx, 'SHARED ACCOUNTS', x0 + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      const aw = Math.min(170, (leftW - 60) / 2);
      (['A', 'B'] as const).forEach((k, i) => {
        const bx = x0 + 10 + i * (aw + 10);
        const v = k === 'A' ? A : B;
        w10Box(ctx, bx, top + 26, aw, 54, NET_BG, NET_LINE, 1);
        w7Text(ctx, `ACCOUNT ${k}`, bx + 8, top + 42, `700 9px ${W7_PIX}`, W14_DIM);
        w7Text(ctx, `${r2(v)}g`, bx + 8, top + 68, `700 20px ${W7_HEAD}`, '#ffffff');
      });
      const obsShown = interest ? r2(A + B) : Number.isNaN(seenA) || Number.isNaN(seenB) ? NaN : r2(seenA + seenB);
      const tx = x0 + 10 + 2 * (aw + 10) + 6;
      w7Text(ctx, interest ? 'TOTAL NOW' : 'TX2 SEES TOTAL', tx, top + 42, `700 9px ${W7_PIX}`, W14_DIM);
      const exp = plan.expected;
      const obsCol = Number.isNaN(obsShown) ? W14_FAINT : obsShown === exp || (interest && obsShown !== exp && cursor < SER_END) ? '#ffffff' : W7_RED;
      w7Text(ctx, Number.isNaN(obsShown) ? '…' : `${obsShown}g`, tx, top + 68, `700 20px ${W7_HEAD}`, obsCol);

      // timeline lanes
      const ly = top + 102;
      const lh = panelH - 102;
      w10Box(ctx, x0, ly, leftW, lh, NET_PANEL, NET_LINE);
      w7Text(ctx, 'CONCURRENT SCHEDULE', x0 + 10, ly + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      const lx = x0 + 70;
      const lw = leftW - 90;
      const T = (t: number) => lx + (t / SER_END) * lw;
      const laneY = [ly + 52, ly + 112];
      [1, 2].forEach((tn, i) => {
        w7Text(ctx, `Tx${tn}`, x0 + 12, laneY[i] + 4, `700 12px ${W7_MONO}`, tn === 1 ? NET_CYAN : W7_AMBER);
        ctx.fillStyle = NET_PANEL_2;
        ctx.fillRect(lx, laneY[i] - 1, lw, 2);
      });
      if (on && plan.waited > 0) {
        // blocked wait for the delayed transaction
        const delayed = plan.ops.filter((o) => Math.abs(o.t - o.t0) > 0.001);
        if (delayed.length) {
          const di = delayed[0].tx - 1;
          ctx.fillStyle = 'rgba(245,184,46,0.25)';
          ctx.fillRect(T(delayed[0].t0), laneY[di] - 8, T(delayed[0].t) - T(delayed[0].t0), 16);
          w7Text(ctx, `BLOCKED ${Math.round(plan.waited * 100)}ms`, T(delayed[0].t0) + 4, laneY[di] - 12, `700 8px ${W7_PIX}`, W7_AMBER);
        }
      }
      // conflict links between ops
      if (xOn) {
        plan.ops.forEach((a) => {
          plan.ops.forEach((b) => {
            if (a.tx === 1 && b.tx === 2 && a.item === b.item) {
              ctx.save();
              ctx.setLineDash([3, 3]);
              ctx.strokeStyle = plan.cycle ? W7_RED : W14_FAINT;
              ctx.beginPath();
              ctx.moveTo(T(a.t), laneY[0]);
              ctx.lineTo(T(b.t), laneY[1]);
              ctx.stroke();
              ctx.restore();
            }
          });
        });
      }
      plan.ops.forEach((o) => {
        const px = T(o.t);
        const py = laneY[o.tx - 1];
        const fired = o.t <= cursor;
        const col = o.tx === 1 ? NET_CYAN : W7_AMBER;
        ctx.fillStyle = fired ? col : NET_BG;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        if (o.rw === 'w') {
          ctx.fillRect(px - 6, py - 6, 12, 12);
          if (!fired) ctx.strokeRect(px - 6, py - 6, 12, 12);
        } else {
          ctx.beginPath();
          ctx.arc(px, py, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.font = `600 9px ${W7_MONO}`;
        w7Text(ctx, `${o.rw}(${o.item}) ${o.label}`, px, py + (o.tx === 1 ? -14 : 24), `600 9px ${W7_MONO}`, fired ? '#ffffff' : W14_DIM, 'center');
      });
      // cursor
      ctx.strokeStyle = W7_RED;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(T(Math.min(cursor, SER_END)), ly + 28);
      ctx.lineTo(T(Math.min(cursor, SER_END)), ly + lh - 40);
      ctx.stroke();
      const verdictCol = plan.anomaly ? W7_RED : W7_GREEN;
      w7Text(
        ctx,
        plan.anomaly ? `ANOMALY · observed ${plan.obs}g, serial answer is ${plan.expected}g` : `SERIALIZABLE · equivalent to ${plan.order}`,
        x0 + 12,
        ly + lh - 14,
        `700 11px ${W7_MONO}`,
        cursor >= SER_END ? verdictCol : W14_DIM
      );

      // x-ray: precedence graph
      if (xOn) {
        const rx = x0 + leftW + 10;
        w10Box(ctx, rx, top, rightW, panelH, NET_BG, NET_LINE);
        w7Text(ctx, 'CONFLICT PRECEDENCE GRAPH', rx + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
        const n1x = rx + 60;
        const n2x = rx + rightW - 60;
        const ny = top + 86;
        const gc = plan.cycle ? W7_RED : W7_GREEN;
        [
          [n1x, 'Tx1', NET_CYAN],
          [n2x, 'Tx2', W7_AMBER],
        ].forEach(([nx, nm, c]) => {
          ctx.fillStyle = NET_PANEL_2;
          ctx.beginPath();
          ctx.arc(nx as number, ny, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = plan.cycle ? W7_RED : (c as string);
          ctx.lineWidth = 2;
          ctx.stroke();
          w7Text(ctx, nm as string, nx as number, ny + 4, `700 12px ${W7_MONO}`, '#ffffff', 'center');
        });
        if (plan.e12) w14Arrow(ctx, n1x + 26, ny - 8, n2x - 26, ny - 8, gc, 2);
        if (plan.e21) w14Arrow(ctx, n2x - 26, ny + 8, n1x + 26, ny + 8, gc, 2);
        w7Text(ctx, plan.cycle ? 'CYCLE Tx1 → Tx2 → Tx1' : 'ACYCLIC', rx + rightW / 2, ny + 52, `700 11px ${W7_MONO}`, gc, 'center');
        w7Text(ctx, plan.cycle ? 'no serial order explains this' : `serial order: ${plan.order}`, rx + rightW / 2, ny + 68, `500 9px ${W7_MONO}`, W14_DIM, 'center');
        const iy = ny + 98;
        const lines = [
          `edge Tx1→Tx2: ${plan.e12 ? 'yes' : 'no'}   Tx2→Tx1: ${plan.e21 ? 'yes' : 'no'}`,
          'conflict = same item, ≥1 write',
          on ? 'ON: lock/SSI delays the loser' : 'OFF: no locks, ops interleave',
          `serial answers: ${plan.expected}g either way`,
        ];
        lines.forEach((ln, i) => w7Text(ctx, ln, rx + 12, iy + i * 15, `500 9px ${W7_MONO}`, W14_DIM));
      }

      hits = [];
      const by = top + panelH + 8;
      w12Btn(ctx, hits, hover, 'tx2', interest ? 'TX2: INTEREST +10%' : 'TX2: AUDIT TOTAL A+B', x0, by, 230, 28, W7_AMBER);
      w12Btn(ctx, hits, hover, 'replay', 'REPLAY', x0 + 240, by, 110, 28, NET_CYAN);

      const sched = plan.anomaly ? 'ANOMALY' : 'SERIALIZABLE';
      const obsTxt = `${plan.obs}g`;
      w7Text(
        ctx,
        `SCHEDULE ${sched}   TOTAL OBSERVED ${obsTxt}   ANOMALIES ${anomalies}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        plan.anomaly ? W7_RED : W7_GREEN
      );
      frame += 1;
      if (frame % 6 === 0) report(`${sched} · total ${obsTxt} · ${anomalies} anomalies`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB: INVARIANTS (fail-fast runtime assertions vs silent corruption)
   ============================================================================ */
const INV_MAX_HP = 100;
const INV_ITEMS = 24;
const INV_WW = 100;
const INV_WH = 60;
const INV_TICK = 0.12;
const INV_FUSE = 150;
const INV_NAMES = ['HP ∈ [0, MaxHP]', 'Gold ≥ 0', 'Σ Items == 24', 'Pos ∈ World'];
const INV_FORMULAS = ['0 ≤ hp ≤ 100', 'gold ≥ 0 ∧ finite', 'Σ slots = 24', '0≤x≤100 ∧ 0≤y≤60'];
const INV_EDGE = ['hp = -42 (overkill, no clamp)', 'gold = NaN (price 0/0)', 'dupe stack +7', 'y = -99999 (bad dt)', 'gold = -137 (overspend)'];

interface RpgState {
  hp: number;
  gold: number;
  items: number[];
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const invCheck = (s: RpgState): boolean[] => [
  Number.isFinite(s.hp) && s.hp >= 0 && s.hp <= INV_MAX_HP,
  Number.isFinite(s.gold) && s.gold >= 0,
  s.items.reduce((a, b) => a + b, 0) === INV_ITEMS,
  Number.isFinite(s.x) && Number.isFinite(s.y) && s.x >= 0 && s.x <= INV_WW && s.y >= 0 && s.y <= INV_WH,
];

const InvariantsLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stress = params.stress ?? 35;
  const propsRef = useRef({ enabled, stress, xray, onReadout });
  propsRef.current = { enabled, stress, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rnd = w10Rand(0x1a7);
    let mode = propsRef.current.enabled;
    const fresh = (): RpgState => ({ hp: 80, gold: 250, items: [8, 6, 5, 5], x: 50, y: 30, vx: 9, vy: 5 });
    let s: RpgState = fresh();
    let tick = 0;
    let acc = 0;
    let violations = 0;
    let crashes = 0;
    let corruptSince = -1;
    let firstBadTick = -1;
    let crashAt = -99;
    let edgeIdx = 0;
    let lastOp = '—';
    let lastCatch = '';
    let lastCatchAt = -99;
    let hist: number[][] = [[], [], [], []];
    let hover = '';
    let hits: W10Hit[] = [];
    let simT = 0;

    const init = () => {
      rnd = w10Rand(0x1a7);
      s = fresh();
      tick = 0;
      acc = 0;
      violations = 0;
      crashes = 0;
      corruptSince = -1;
      firstBadTick = -1;
      crashAt = -99;
      edgeIdx = 0;
      lastOp = '—';
      lastCatch = '';
      lastCatchAt = -99;
      hist = [[], [], [], []];
    };
    init();

    const inject = (): string => {
      const k = edgeIdx % 5;
      edgeIdx += 1;
      if (k === 0) s.hp = -42;
      else if (k === 1) s.gold = Number.NaN;
      else if (k === 2) s.items[Math.floor(rnd() * 4)] += 7;
      else if (k === 3) s.y = -99999;
      else s.gold = -137;
      lastOp = INV_EDGE[k];
      return INV_EDGE[k];
    };

    const normalTick = () => {
      const r = rnd();
      if (r < 0.3) {
        s.hp += rnd() < 0.5 ? -Math.round(1 + rnd() * 6) : Math.round(1 + rnd() * 5);
        s.hp = Math.max(1, Math.min(INV_MAX_HP, s.hp));
        lastOp = 'combat.tick()';
      } else if (r < 0.55) {
        s.gold = Math.max(0, s.gold + Math.round((rnd() - 0.45) * 30));
        lastOp = 'economy.tick()';
      } else if (r < 0.75) {
        const a = Math.floor(rnd() * 4);
        const b = Math.floor(rnd() * 4);
        if (a !== b && s.items[a] > 0) {
          s.items[a] -= 1;
          s.items[b] += 1;
        }
        lastOp = 'inventory.move()';
      } else lastOp = 'physics.step()';
      if (Number.isFinite(s.x)) {
        s.x += s.vx * INV_TICK;
        if (s.x > 0 && s.x < INV_WW) {
          if (s.x < 2) s.vx = Math.abs(s.vx);
          else if (s.x > INV_WW - 2) s.vx = -Math.abs(s.vx);
        }
      }
      if (Number.isFinite(s.y)) {
        s.y += s.vy * INV_TICK;
        if (s.y > 0 && s.y < INV_WH) {
          if (s.y < 2) s.vy = Math.abs(s.vy);
          else if (s.y > INV_WH - 2) s.vy = -Math.abs(s.vy);
        }
      }
    };

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        if (id === 'inj') {
          const label = inject();
          soundEngine.playHit(0.7, 0.6, false);
          if (mode) postCheck(label);
        }
      }
    );

    const record = (ok: boolean[]) => {
      ok.forEach((v, i) => {
        hist[i].push(v ? 0 : mode ? 1 : 2);
        if (hist[i].length > 48) hist[i].shift();
      });
    };
    const postCheck = (op: string) => {
      const ok = invCheck(s);
      record(ok);
      if (ok.every(Boolean)) return;
      // fail fast: name the exact operation, then repair
      violations += ok.filter((v) => !v).length;
      lastCatch = `tick #${tick} · ${op}`;
      lastCatchAt = simT;
      if (!ok[0]) s.hp = Number.isFinite(s.hp) ? Math.max(0, Math.min(INV_MAX_HP, s.hp)) : 50;
      if (!ok[1]) s.gold = Number.isFinite(s.gold) ? Math.max(0, s.gold) : 0;
      if (!ok[2]) s.items = [8, 6, 5, 5];
      if (!ok[3]) {
        s.x = Number.isFinite(s.x) ? w7Clamp(s.x, 0, INV_WW) : 50;
        s.y = Number.isFinite(s.y) ? w7Clamp(s.y, 0, INV_WH) : 30;
      }
      soundEngine.playPresetSnap();
    };

    let rafId = 0;
    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      simT += dt;
      const { enabled: en, stress: st, xray: xOn, onReadout: report } = propsRef.current;
      if (en !== mode) {
        mode = en;
        init();
      }
      acc += dt;
      while (acc >= INV_TICK) {
        acc -= INV_TICK;
        tick += 1;
        normalTick();
        let op = lastOp;
        if (rnd() < (st / 100) * 0.12) op = inject();
        if (mode) postCheck(op);
        else {
          const okNow = invCheck(s);
          record(okNow);
          if (firstBadTick < 0 && !okNow.every(Boolean)) {
            firstBadTick = tick;
            corruptSince = tick;
          }
        }
        if (!mode && corruptSince >= 0 && tick - corruptSince >= INV_FUSE) {
          crashes += 1;
          crashAt = simT;
          const rootTick = firstBadTick;
          lastCatch = `root cause was tick #${rootTick}`;
          s = fresh();
          corruptSince = -1;
          firstBadTick = -1;
          soundEngine.playHit(0.5, 0.9, true);
        }
      }

      const ok = invCheck(s);
      const allOk = ok.every(Boolean);
      const okN = ok.filter(Boolean).length;

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · INVARIANTS',
        'RPG COMBAT & ECONOMY SIMULATION',
        mode ? 'Every invariant is asserted after every tick: the first bad write is caught on the spot.' : 'No checks: corrupted state keeps simulating until something unrelated explodes.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const rightW = xOn ? Math.min(340, W * 0.42) : 0;
      const leftW = W - rightW - (xOn ? 10 : 0);
      const panelH = Math.max(250, h - top - 70);

      // world map
      const mapH = Math.min(150, panelH * 0.42);
      w10Box(ctx, x0, top, leftW, panelH, NET_PANEL, NET_LINE);
      w7Text(ctx, `LIVE WORLD · TICK #${tick}`, x0 + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      const mx = x0 + 12;
      const my = top + 26;
      const mw = leftW - 24;
      ctx.fillStyle = NET_BG;
      ctx.fillRect(mx, my, mw, mapH);
      ctx.strokeStyle = ok[3] ? 'rgba(6,182,212,0.6)' : W7_RED;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mx + 0.5, my + 0.5, mw - 1, mapH - 1);
      const sx = Number.isFinite(s.x) ? s.x : 0;
      const sy = Number.isFinite(s.y) ? s.y : 0;
      const outside = !ok[3];
      const dx = mx + w7Clamp(sx / INV_WW, 0, 1) * mw;
      const dy = my + w7Clamp(sy / INV_WH, 0, 1) * mapH;
      ctx.fillStyle = outside ? W7_RED : '#ffffff';
      ctx.fillRect(dx - 5, dy - 5, 10, 10);
      if (outside) w7Text(ctx, `OUT OF WORLD  x=${Number.isFinite(s.x) ? s.x.toFixed(0) : 'NaN'}  y=${Number.isFinite(s.y) ? s.y.toFixed(0) : 'NaN'}`, mx + mw / 2, my + mapH / 2, `700 12px ${W7_MONO}`, W7_RED, 'center');
      // HUD
      let hy = my + mapH + 22;
      const bar = (label: string, valTxt: string, frac: number, good: boolean) => {
        w7Text(ctx, label, mx, hy, `700 9px ${W7_PIX}`, W14_DIM);
        ctx.fillStyle = NET_PANEL_2;
        ctx.fillRect(mx + 54, hy - 9, mw - 150, 12);
        ctx.fillStyle = good ? W7_GREEN : W7_RED;
        ctx.fillRect(mx + 54, hy - 9, (mw - 150) * w7Clamp(Number.isFinite(frac) ? frac : 0, 0, 1), 12);
        w7Text(ctx, valTxt, mx + mw, hy, `700 11px ${W7_MONO}`, good ? '#ffffff' : W7_RED, 'right');
        hy += 26;
      };
      bar('HP', Number.isFinite(s.hp) ? `${Math.round(s.hp)} / ${INV_MAX_HP}` : 'NaN', s.hp / INV_MAX_HP, ok[0]);
      bar('GOLD', Number.isFinite(s.gold) ? `${Math.round(s.gold)}g` : 'NaN', s.gold / 400, ok[1]);
      const sum = s.items.reduce((a, b) => a + b, 0);
      bar('ITEMS', `Σ ${sum} / ${INV_ITEMS}`, sum / (INV_ITEMS + 8), ok[2]);
      w7Text(ctx, `last op: ${lastOp}`, mx, hy + 2, `500 10px ${W7_MONO}`, W14_DIM);
      if (mode && simT - lastCatchAt < 2.5) w7Text(ctx, `✓ CAUGHT + CLAMPED  ${lastCatch}`, mx, hy + 20, `700 10px ${W7_MONO}`, W7_GREEN);
      if (!mode && corruptSince >= 0) {
        const left = Math.max(0, INV_FUSE - (tick - corruptSince));
        w7Text(ctx, `⚠ silently corrupted since tick #${firstBadTick} · unexplained crash in ~${Math.ceil(left * INV_TICK)}s`, mx, hy + 20, `700 10px ${W7_MONO}`, W7_AMBER);
      }
      if (!mode && simT - crashAt < 4) {
        w7Text(ctx, `FATAL: undefined behavior in unrelated system (${lastCatch})`, mx, hy + 38, `700 10px ${W7_MONO}`, W7_RED);
      }

      if (xOn) {
        const rx = x0 + leftW + 10;
        w10Box(ctx, rx, top, rightW, panelH, NET_BG, NET_LINE);
        w7Text(ctx, 'RUNTIME ASSERTIONS', rx + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
        const ch = Math.min(86, (panelH - 36) / 4 - 6);
        const curVals = [
          Number.isFinite(s.hp) ? `hp = ${Math.round(s.hp)}` : 'hp = NaN',
          Number.isFinite(s.gold) ? `gold = ${Math.round(s.gold)}` : 'gold = NaN',
          `Σ = ${sum}`,
          `(${Number.isFinite(s.x) ? s.x.toFixed(0) : 'NaN'}, ${Number.isFinite(s.y) ? s.y.toFixed(0) : 'NaN'})`,
        ];
        for (let i = 0; i < 4; i += 1) {
          const cy = top + 28 + i * (ch + 6);
          const good = ok[i];
          const col = good ? W7_GREEN : W7_RED;
          w10Box(ctx, rx + 8, cy, rightW - 16, ch, NET_PANEL, col, good ? 1 : 2);
          w7Text(ctx, INV_NAMES[i], rx + 16, cy + 15, `700 10px ${W7_MONO}`, '#ffffff');
          w7Text(ctx, !good ? (mode ? 'VIOLATED' : 'BROKEN') : 'OK', rx + rightW - 16, cy + 15, `700 9px ${W7_PIX}`, col, 'right');
          w7Text(ctx, `${INV_FORMULAS[i]}   →   ${curVals[i]}`, rx + 16, cy + 30, `500 9px ${W7_MONO}`, !good ? W7_RED : W14_DIM);
          const hh = hist[i];
          for (let k = 0; k < 48; k += 1) {
            const v = hh[hh.length - 48 + k];
            ctx.fillStyle = v === undefined ? NET_PANEL_2 : v === 0 ? 'rgba(52,211,153,0.5)' : v === 1 ? W7_AMBER : W7_RED;
            ctx.fillRect(rx + 16 + k * ((rightW - 40) / 48), cy + ch - 18, Math.max(2, (rightW - 40) / 48 - 1), 10);
          }
          if (ch > 70) w7Text(ctx, mode ? 'amber = caught on its tick' : 'red = corrupt and unchecked', rx + 16, cy + 56, `500 8px ${W7_MONO}`, W14_FAINT);
        }
      }

      hits = [];
      const by = top + panelH + 8;
      w12Btn(ctx, hits, hover, 'inj', 'INJECT EDGE CASE', x0, by, 190, 28, W7_RED);
      w7Text(ctx, `Stress Rate ${Math.round(st)}% · random edge cases per tick`, x0 + 206, by + 18, `700 10px ${W7_MONO}`, W14_DIM);

      const invTxt = allOk ? '4/4 OK' : mode ? `${okN}/4 OK` : 'BROKEN';
      w7Text(
        ctx,
        `INVARIANTS ${invTxt}   VIOLATIONS CAUGHT ${violations}   TICK #${tick}${mode ? '' : `   CRASHES ${crashes}`}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        allOk ? W7_GREEN : W7_RED
      );
      frame += 1;
      if (frame % 6 === 0) report(`${invTxt} · ${violations} caught · tick #${tick}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB: VACUOUSLY TRUE (for-all over an empty set passes without testing anything)
   ============================================================================ */
const VAC_SLOTS = 20;
const VAC_RUN_SECS = 1.0;

const VacuouslyTrueLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const count = Math.round(params.count ?? 0);
  const propsRef = useRef({ enabled, count, xray, onReadout });
  propsRef.current = { enabled, count, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let bug = false;
    let runAt = -1;
    let runKey = '';
    let hover = '';
    let hits: W10Hit[] = [];
    let ran = false;

    const start = (now: number) => {
      runAt = now;
      ran = true;
      soundEngine.playKnobTick(0.6);
    };
    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        if (id === 'run') start(performance.now());
        else if (id === 'bug') {
          bug = !bug;
          start(performance.now());
        }
      }
    );

    let rafId = 0;
    let frame = 0;
    const loop = (now: number) => {
      const { enabled: guard, count: n, xray: xOn, onReadout: report } = propsRef.current;
      const key = `${guard}|${n}`;
      if (key !== runKey) {
        runKey = key;
        start(now);
      }
      const prog = ran ? w7Clamp((now - runAt) / 1000 / VAC_RUN_SECS, 0, 1) : 0;
      const finished = ran && prog >= 1;
      // failures only exist when real items exist
      const failEnemy = bug && n > 0 ? Math.min(n - 1, 3) : -1;
      const failPacket = bug && n > 0 ? Math.min(n - 1, 1) : -1;
      const blockedRun = guard && n === 0;
      const vacuous = !guard && n === 0;
      const realFail = failEnemy >= 0 || failPacket >= 0;
      const verdict = blockedRun ? 'BLOCKED' : vacuous ? 'VACUOUS TRAP!' : realFail ? 'REAL FAIL' : 'REAL PASS';
      const vCol = blockedRun ? W7_AMBER : vacuous ? W7_AMBER : realFail ? W7_RED : W7_GREEN;
      const samples = blockedRun ? 0 : 2 * n;

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · VACUOUSLY TRUE',
        'CI TEST SUITE: FOR-ALL ASSERTIONS',
        guard ? 'Every for-all check first demands a non-empty sample set.' : 'A silent filter typo yields 0 items, and [].every() happily returns true.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const rightW = xOn ? Math.min(320, W * 0.38) : 0;
      const leftW = W - rightW - (xOn ? 10 : 0);
      const panelH = Math.max(250, h - top - 70);

      // code + spawn grid
      w10Box(ctx, x0, top, leftW, panelH, NET_PANEL, NET_LINE);
      w7Text(ctx, 'TEST SOURCE', x0 + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      const typo = n === 0;
      const lines: { t: string; c: string }[] = [
        { t: `const enemies = world.filter(e => e.type === '${typo ? 'enmey' : 'enemy'}');${typo ? '  // typo!' : ''}`, c: typo ? W7_RED : W14_DIM },
        { t: guard ? 'expect(enemies.length).toBeGreaterThan(0);' : '// (no non-empty precondition)', c: guard ? W7_AMBER : W14_FAINT },
        { t: 'assert(all(enemies, e => e.hp > 0));', c: '#ffffff' },
        { t: `const packets = log.filter(p => p.chan === '${typo ? 'gmae' : 'game'}');`, c: typo ? W7_RED : W14_DIM },
        { t: guard ? 'expect(packets.length).toBeGreaterThan(0);' : '// (no non-empty precondition)', c: guard ? W7_AMBER : W14_FAINT },
        { t: 'assert(all(packets, p => p.valid));', c: '#ffffff' },
      ];
      lines.forEach((l, i) => {
        ctx.font = `600 10px ${W7_MONO}`;
        w7Text(ctx, w10Fit(ctx, l.t, leftW - 30), x0 + 14, top + 36 + i * 15, `600 10px ${W7_MONO}`, l.c);
      });

      // sample grids (enemies + packets)
      const gy = top + 36 + 6 * 15 + 12;
      const cell = Math.max(10, Math.min(22, (leftW - 40) / VAC_SLOTS - 3));
      const rowsDef: [string, number][] = [
        ['enemies', failEnemy],
        ['packets', failPacket],
      ];
      rowsDef.forEach(([nm, failIdx], r) => {
        const ry = gy + r * (cell + 30);
        w7Text(ctx, `${nm}.length = ${blockedRun ? n : n}`, x0 + 14, ry, `700 10px ${W7_MONO}`, n === 0 ? W7_AMBER : '#ffffff');
        for (let i = 0; i < VAC_SLOTS; i += 1) {
          const cx = x0 + 14 + i * (cell + 3);
          const cy = ry + 8;
          if (i < n) {
            const checkedAt = ((i + 1) / Math.max(1, n)) * 0.9;
            const checked = !blockedRun && prog >= checkedAt;
            const isFail = checked && i === failIdx;
            ctx.fillStyle = isFail ? W7_RED : checked ? W7_GREEN : NET_PANEL_2;
            ctx.fillRect(cx, cy, cell, cell);
            ctx.strokeStyle = isFail ? W7_RED : NET_LINE;
            ctx.lineWidth = 1;
            ctx.strokeRect(cx + 0.5, cy + 0.5, cell - 1, cell - 1);
          } else {
            ctx.save();
            ctx.setLineDash([2, 2]);
            ctx.strokeStyle = 'rgba(220,218,226,0.14)';
            ctx.strokeRect(cx + 0.5, cy + 0.5, cell - 1, cell - 1);
            ctx.restore();
          }
        }
        if (n === 0) w7Text(ctx, '∅  EMPTY SET', x0 + 14 + (cell + 3) * 8, ry, `700 10px ${W7_MONO}`, W7_AMBER);
      });

      // result rows
      const ay = gy + 2 * (cell + 30) + 4;
      const assertions = ['all(enemies, e => e.hp > 0)', 'all(packets, p => p.valid)'];
      assertions.forEach((a, i) => {
        const yy = ay + i * 26;
        const fi = i === 0 ? failEnemy : failPacket;
        w10Box(ctx, x0 + 10, yy, leftW - 20, 22, NET_BG, finished ? (blockedRun ? W7_AMBER : fi >= 0 ? W7_RED : vacuous ? W7_AMBER : W7_GREEN) : NET_LINE, 1);
        ctx.font = `600 10px ${W7_MONO}`;
        w7Text(ctx, w10Fit(ctx, a, leftW - 190), x0 + 18, yy + 15, `600 10px ${W7_MONO}`, '#ffffff');
        const res = !finished
          ? 'running…'
          : blockedRun
            ? 'BLOCKED · 0 samples'
            : fi >= 0
              ? `FAIL at #${fi + 1}`
              : n === 0
                ? 'PASS (vacuous)'
                : `PASS ${n}/${n}`;
        const rc = !finished ? W14_DIM : blockedRun ? W7_AMBER : fi >= 0 ? W7_RED : n === 0 ? W7_GREEN : W7_GREEN;
        w7Text(ctx, res, x0 + leftW - 18, yy + 15, `700 10px ${W7_MONO}`, rc, 'right');
      });

      // verdict banner
      const by2 = ay + 60;
      if (finished) {
        const txt = blockedRun
          ? 'VACUOUS TEST BLOCKED (0 SAMPLES)'
          : vacuous
            ? '100% GREEN PASS · 0 CHECKED!'
            : realFail
              ? 'REAL FAILURE CAUGHT'
              : `REAL PASS · ${samples} CHECKED`;
        const bc = blockedRun ? W7_AMBER : vacuous ? W7_GREEN : realFail ? W7_RED : W7_GREEN;
        w10Box(ctx, x0 + 10, by2, leftW - 20, 34, NET_BG, bc, 2);
        w7Text(ctx, txt, x0 + leftW / 2, by2 + 22, `700 15px ${W7_HEAD}`, bc, 'center');
        if (vacuous) w7Text(ctx, 'but nothing was actually tested', x0 + leftW / 2, by2 + 50, `600 10px ${W7_MONO}`, W7_AMBER, 'center');
      }

      if (xOn) {
        const rx = x0 + leftW + 10;
        w10Box(ctx, rx, top, rightW, panelH, NET_BG, NET_LINE);
        w7Text(ctx, 'TRUTH TABLE', rx + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
        const rows = [
          { f: '∀x ∈ ∅ : P(x)', v: 'TRUE', hot: n === 0 },
          { f: `∀x ∈ S, |S|=${n} : P(x)`, v: n === 0 ? '—' : realFail ? 'FALSE' : 'TRUE', hot: n > 0 },
        ];
        rows.forEach((r, i) => {
          const yy = top + 28 + i * 40;
          w10Box(ctx, rx + 8, yy, rightW - 16, 34, NET_PANEL, r.hot ? (i === 0 ? W7_AMBER : W7_GREEN) : NET_LINE, r.hot ? 2 : 1);
          w7Text(ctx, r.f, rx + 16, yy + 21, `700 10px ${W7_MONO}`, '#ffffff');
          w7Text(ctx, `≡ ${r.v}`, rx + rightW - 16, yy + 21, `700 11px ${W7_MONO}`, r.hot ? (i === 0 ? W7_AMBER : W7_GREEN) : W14_FAINT, 'right');
        });
        w7Text(ctx, 'empty ⇒ P is never evaluated', rx + 10, top + 118, `500 9px ${W7_MONO}`, W14_DIM);
        w7Text(ctx, '[].every(fn) === true', rx + 10, top + 132, `500 9px ${W7_MONO}`, W14_DIM);
        const sy = top + 160;
        w7Text(ctx, 'SAMPLES vs ASSERTIONS', rx + 10, sy, `700 9px ${W7_PIX}`, NET_CYAN);
        const bw = rightW - 20;
        ctx.fillStyle = NET_PANEL_2;
        ctx.fillRect(rx + 10, sy + 10, bw, 12);
        ctx.fillStyle = samples === 0 ? W7_AMBER : W7_GREEN;
        ctx.fillRect(rx + 10, sy + 10, Math.max(samples === 0 ? 3 : 0, (bw * samples) / (2 * VAC_SLOTS)), 12);
        w7Text(ctx, `${samples} samples  ·  2 assertions`, rx + 10, sy + 40, `700 11px ${W7_MONO}`, samples === 0 ? W7_AMBER : '#ffffff');
        w7Text(ctx, `${(samples / 2).toFixed(1)} samples per assertion`, rx + 10, sy + 56, `500 9px ${W7_MONO}`, samples === 0 ? W7_AMBER : W14_DIM);
        if (samples === 0) w7Text(ctx, '2 assertions, 0 evidence', rx + 10, sy + 76, `700 10px ${W7_MONO}`, W7_RED);
      }

      hits = [];
      const by = top + panelH + 8;
      w12Btn(ctx, hits, hover, 'run', 'RUN SUITE', x0, by, 140, 28, NET_CYAN, !finished && ran);
      w12Btn(ctx, hits, hover, 'bug', bug ? 'PLANT BUG: ON' : 'PLANT BUG: OFF', x0 + 150, by, 160, 28, bug ? W7_RED : W7_GREEN, bug);
      w7Text(ctx, `Filter / Spawn Count ${n}`, x0 + 326, by + 18, `700 10px ${W7_MONO}`, W14_DIM);

      const vTxt = finished ? verdict : '…';
      w7Text(
        ctx,
        `SAMPLES CHECKED ${finished ? samples : '…'}   VERDICT ${vTxt}   ASSERTIONS 2`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        finished ? vCol : '#ffffff'
      );
      frame += 1;
      if (frame % 6 === 0) report(`${finished ? samples : '…'} checked · ${vTxt}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB: GOLDEN SNAPSHOT TESTS (committed baseline vs candidate, real SHA-256 + LCS diff)
   ============================================================================ */
const W14_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be,
  0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa,
  0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85,
  0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
  0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f,
  0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

/** Synchronous SHA-256 of a UTF-8 string (hex). */
const w14Sha256 = (msg: string): string => {
  const data = new TextEncoder().encode(msg);
  const bitLen = data.length * 8;
  const padded = new Uint8Array((((data.length + 9 + 63) >> 6) << 6));
  padded.set(data);
  padded[data.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000));
  dv.setUint32(padded.length - 4, bitLen >>> 0);
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i += 1) W[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + W14_K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + hh) >>> 0;
  }
  return H.map((x) => x.toString(16).padStart(8, '0')).join('');
};

interface GoldEnt {
  id: string;
  kind: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hpKey: 'hp' | 'health';
  hp: number;
}
interface GoldWorld {
  ents: GoldEnt[];
  inv: { gold: number; potion: number; key: number };
  quest: [string, boolean][];
}

const GOLD_BASE: GoldWorld = {
  ents: [
    { id: 'player', kind: 'hero', x: 142.5, y: 36.25, vx: 3.1, vy: -0.4, hpKey: 'hp', hp: 100 },
    { id: 'goblin_01', kind: 'enemy', x: 88, y: 12.75, vx: -1.2, vy: 0.6, hpKey: 'hp', hp: 34 },
  ],
  inv: { gold: 1250, potion: 3, key: 1 },
  quest: [
    ['intro_done', true],
    ['boss_defeated', false],
    ['door_unlocked', false],
  ],
};

/** Build a candidate world from drift events + noise, deterministic for a given input. */
const goldBuild = (events: number, noisePct: number): GoldWorld => {
  const wd: GoldWorld = {
    ents: GOLD_BASE.ents.map((e) => ({ ...e })),
    inv: { ...GOLD_BASE.inv },
    quest: GOLD_BASE.quest.map(([k, v]) => [k, v] as [string, boolean]),
  };
  let fi = 0;
  wd.ents.forEach((e) => {
    (['x', 'y', 'vx', 'vy'] as const).forEach((f) => {
      fi += 1;
      if (netHash01(fi * 13 + 7) < (noisePct / 100) * 0.6) {
        let dlt = r2((netHash01(fi * 31 + 3) - 0.5) * 1.6);
        if (dlt === 0) dlt = 0.05;
        e[f] = r2(e[f] + dlt);
      }
    });
  });
  for (let i = 0; i < events; i += 1) {
    const k = i % 4;
    const round = Math.floor(i / 4);
    if (k === 0) wd.ents[i % 2].x = r2(wd.ents[i % 2].x + 0.62);
    else if (k === 1) wd.ents[round % 2].hpKey = 'health';
    else if (k === 2) wd.quest[round % 3][1] = !wd.quest[round % 3][1];
    else wd.inv.potion = Math.max(0, wd.inv.potion - 1);
  }
  return wd;
};

const goldHash32 = (s: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
};

const goldLines = (wd: GoldWorld): string[] => {
  const out: string[] = [];
  const f = (n: number) => n.toFixed(2);
  const physics = wd.ents.map((e) => `${e.id}:${f(e.x)},${f(e.y)},${f(e.vx)},${f(e.vy)}`).join('|');
  out.push('{');
  out.push('  "version": 3,');
  out.push(`  "physicsHash": "${goldHash32(physics)}",`);
  out.push('  "entities": [');
  wd.ents.forEach((e, i) => {
    out.push('    {');
    out.push(`      "id": "${e.id}",`);
    out.push(`      "x": ${f(e.x)},`);
    out.push(`      "y": ${f(e.y)},`);
    out.push(`      "vx": ${f(e.vx)},`);
    out.push(`      "vy": ${f(e.vy)},`);
    out.push(`      "${e.hpKey}": ${e.hp}`);
    out.push(i < wd.ents.length - 1 ? '    },' : '    }');
  });
  out.push('  ],');
  out.push('  "inventory": {');
  out.push(`    "gold": ${wd.inv.gold},`);
  out.push(`    "potion": ${wd.inv.potion},`);
  out.push(`    "key": ${wd.inv.key}`);
  out.push('  },');
  out.push('  "quest": {');
  wd.quest.forEach(([k, v], i) => out.push(`    "${k}": ${v}${i < wd.quest.length - 1 ? ',' : ''}`));
  out.push('  }');
  out.push('}');
  return out;
};

interface GoldOp {
  t: '=' | '-' | '+';
  s: string;
  ia: number; // line index in golden (or -1)
  ib: number; // line index in candidate (or -1)
}

/** Line diff via longest-common-subsequence. */
const goldDiff = (a: string[], b: string[]): GoldOp[] => {
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1)
    for (let j = m - 1; j >= 0; j -= 1) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops: GoldOp[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ t: '=', s: a[i], ia: i, ib: j });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ t: '-', s: a[i], ia: i, ib: -1 });
      i += 1;
    } else {
      ops.push({ t: '+', s: b[j], ia: -1, ib: j });
      j += 1;
    }
  }
  while (i < n) {
    ops.push({ t: '-', s: a[i], ia: i, ib: -1 });
    i += 1;
  }
  while (j < m) {
    ops.push({ t: '+', s: b[j], ia: -1, ib: j });
    j += 1;
  }
  return ops;
};

const GoldenSnapshotLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const noise = params.noise ?? 15;
  const propsRef = useRef({ enabled, noise, xray, onReadout });
  propsRef.current = { enabled, noise, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let events = 1;
    let goldenLines = goldLines(goldBuild(0, 0));
    let goldenHash = w14Sha256(goldenLines.join('\n'));
    let scanAt = -1;
    let key = '';
    let hover = '';
    let hits: W10Hit[] = [];

    const runDiff = (now: number) => {
      scanAt = now;
      soundEngine.playKnobTick(0.7);
    };
    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        const now = performance.now();
        if (id === 'diff') runDiff(now);
        else if (id === 'drift') {
          events += 1;
          soundEngine.playHit(0.8, 0.5, false);
          if (propsRef.current.enabled) runDiff(now);
        } else if (id === 'update') {
          goldenLines = goldLines(goldBuild(events, propsRef.current.noise));
          goldenHash = w14Sha256(goldenLines.join('\n'));
          soundEngine.playPresetSnap();
          if (propsRef.current.enabled) runDiff(now);
        }
      }
    );

    let rafId = 0;
    let frame = 0;
    const loop = (now: number) => {
      const { enabled: on, noise: nz, xray: xOn, onReadout: report } = propsRef.current;
      const k = `${on}|${nz}`;
      if (k !== key) {
        key = k;
        if (on) runDiff(now);
      }
      const candLines = goldLines(goldBuild(events, nz));
      const candHash = w14Sha256(candLines.join('\n'));
      const ops = goldDiff(goldenLines, candLines);
      const changedPlus = ops.filter((o) => o.t === '+').length;
      const match = candHash === goldenHash;
      const scan = on && scanAt >= 0 ? w7Clamp((now - scanAt) / 700, 0, 1) : 0;
      const scanned = on && scan >= 1;

      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · GOLDEN SNAPSHOT TESTS',
        'WORLD STATE vs GOLDEN MASTER',
        on ? 'Every serialized field is diffed line by line against the committed golden snapshot.' : 'No snapshot comparison: drift and schema changes pass silently.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const totalH = Math.max(280, h - top - 70);
      const xrayH = xOn ? Math.min(170, totalH * 0.42) : 0;
      const panelH = totalH - xrayH - (xOn ? 8 : 0);
      const half = (W - 10) / 2;

      const lineH = 11;
      const vis = Math.max(6, Math.floor((panelH - 34) / lineH));
      const firstChange = ops.findIndex((o) => o.t !== '=');
      const goldChangedIdx = new Set(ops.filter((o) => o.t === '-').map((o) => o.ia));
      const candChangedIdx = new Set(ops.filter((o) => o.t === '+').map((o) => o.ib));
      const focusLine = on && firstChange >= 0 ? (ops[firstChange].ib >= 0 ? ops[firstChange].ib : ops[firstChange].ia) : 0;
      const startLine = candLines.length > vis ? w7Clamp(focusLine - 3, 0, candLines.length - vis) : 0;

      const drawPanel = (px: number, title: string, lines: string[], changed: Set<number>, isGolden: boolean) => {
        w10Box(ctx, px, top, half, panelH, NET_PANEL, NET_LINE);
        w7Text(ctx, title, px + 10, top + 16, `700 9px ${W7_PIX}`, isGolden ? W7_AMBER : NET_CYAN);
        w7Text(ctx, isGolden ? 'committed' : 'this run', px + half - 10, top + 16, `500 9px ${W7_MONO}`, W14_DIM, 'right');
        for (let i = 0; i < vis; i += 1) {
          const li = startLine + i;
          if (li >= lines.length) break;
          const ly = top + 30 + i * lineH;
          const lineScan = on && li / Math.max(1, lines.length) <= scan;
          const isChanged = on && lineScan && changed.has(li);
          if (isChanged) {
            ctx.fillStyle = isGolden ? 'rgba(244,91,122,0.22)' : 'rgba(52,211,153,0.22)';
            ctx.fillRect(px + 4, ly - 9, half - 8, lineH);
          }
          ctx.font = `500 10px ${W7_MONO}`;
          w7Text(ctx, String(li + 1).padStart(2, ' '), px + 8, ly, `500 9px ${W7_MONO}`, W14_FAINT);
          w7Text(ctx, w10Fit(ctx, `${isChanged ? (isGolden ? '- ' : '+ ') : '  '}${lines[li]}`, half - 40), px + 28, ly, `500 10px ${W7_MONO}`, isChanged ? (isGolden ? W7_RED : W7_GREEN) : 'rgba(220,218,226,0.78)');
        }
        if (on && scan > 0 && scan < 1) {
          ctx.fillStyle = 'rgba(6,182,212,0.5)';
          ctx.fillRect(px + 4, top + 22 + scan * (panelH - 30), half - 8, 2);
        }
      };
      drawPanel(x0, 'GOLDEN MASTER', goldenLines, goldChangedIdx, true);
      drawPanel(x0 + half + 10, 'CANDIDATE OUTPUT', candLines, candChangedIdx, false);
      if (!on) {
        w10Box(ctx, x0 + W / 2 - 150, top + panelH - 40, 300, 28, NET_BG, W7_AMBER, 2);
        w7Text(ctx, 'SNAPSHOT COMPARISON DISABLED', x0 + W / 2, top + panelH - 22, `700 10px ${W7_PIX}`, W7_AMBER, 'center');
      }

      // x-ray: unified diff + hashes
      if (xOn) {
        const ry = top + panelH + 8;
        w10Box(ctx, x0, ry, W, xrayH, NET_BG, NET_LINE);
        w7Text(ctx, 'UNIFIED DIFF + SHA-256', x0 + 10, ry + 16, `700 9px ${W7_PIX}`, NET_CYAN);
        const hw = Math.min(360, W * 0.46);
        const hx = x0 + W - hw - 10;
        w7Text(ctx, 'GOLDEN   ' + (on ? goldenHash.slice(0, 24) + '…' : '—'), hx, ry + 36, `600 10px ${W7_MONO}`, W7_AMBER);
        w7Text(ctx, 'CANDIDATE ' + (on ? candHash.slice(0, 24) + '…' : '—'), hx, ry + 52, `600 10px ${W7_MONO}`, on ? (match ? W7_GREEN : W7_RED) : W14_FAINT);
        w7Text(ctx, on ? (match ? 'HASHES MATCH' : 'HASHES DIFFER') : 'no hash compared', hx, ry + 72, `700 11px ${W7_MONO}`, on ? (match ? W7_GREEN : W7_RED) : W7_AMBER);
        const dl = Math.max(4, Math.floor((xrayH - 34) / 12));
        if (!on) {
          w7Text(ctx, 'diff skipped: turn the concept ON', x0 + 12, ry + 38, `500 10px ${W7_MONO}`, W14_DIM);
        } else if (match) {
          w7Text(ctx, 'no differences', x0 + 12, ry + 38, `500 10px ${W7_MONO}`, W7_GREEN);
        } else {
          // hunks with 1 line of context
          const show: GoldOp[] = [];
          ops.forEach((o, i) => {
            const near = ops.slice(Math.max(0, i - 1), i + 2).some((q) => q.t !== '=');
            if (o.t !== '=' || near) show.push(o);
          });
          const dtxt: { t: string; c: string }[] = [];
          const first = show[0];
          dtxt.push({ t: `@@ -${first.ia >= 0 ? first.ia + 1 : 1} +${first.ib >= 0 ? first.ib + 1 : 1} @@`, c: NET_CYAN });
          show.forEach((o) => dtxt.push({ t: `${o.t === '=' ? ' ' : o.t} ${o.s.trim()}`, c: o.t === '-' ? W7_RED : o.t === '+' ? W7_GREEN : W14_DIM }));
          dtxt.slice(0, dl).forEach((l, i) => {
            ctx.font = `600 10px ${W7_MONO}`;
            w7Text(ctx, w10Fit(ctx, l.t, hx - x0 - 30), x0 + 12, ry + 34 + i * 12, `600 10px ${W7_MONO}`, scanned || scan > 0.5 ? l.c : W14_FAINT);
          });
          if (dtxt.length > dl) w7Text(ctx, `… ${dtxt.length - dl} more lines`, x0 + 12, ry + xrayH - 8, `500 9px ${W7_MONO}`, W14_DIM);
        }
      }

      hits = [];
      const by = top + totalH + 8;
      w12Btn(ctx, hits, hover, 'diff', 'RUN SNAPSHOT DIFF', x0, by, 180, 28, NET_CYAN, on && scan > 0 && scan < 1);
      w12Btn(ctx, hits, hover, 'drift', 'INJECT DRIFT', x0 + 190, by, 140, 28, W7_RED);
      w12Btn(ctx, hits, hover, 'update', 'UPDATE GOLDEN', x0 + 340, by, 150, 28, W7_AMBER);

      const hashTxt = !on ? 'UNCHECKED' : match ? 'MATCH' : 'MISMATCH';
      const statTxt = !on ? 'PASS (unchecked)' : match ? 'PASS' : 'DIFF DETECTED';
      const changed = on ? changedPlus : 0;
      w7Text(
        ctx,
        `HASH ${hashTxt}   CHANGED FIELDS ${on ? changed : '—'}   STATUS ${statTxt}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        !on ? W7_AMBER : match ? W7_GREEN : W7_RED
      );
      frame += 1;
      if (frame % 6 === 0) report(`${hashTxt} · ${on ? changed : '—'} changed · ${statTxt}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB: REGRESSION GATES (4-stage automated merge gate vs unchecked merges)
   ============================================================================ */
const RG_GATES = ['Build & Types', 'Unit & Property', 'Perf Budget ≤16.6ms', 'Visual & Golden Diff'];
const RG_LAT = [12, 38, 24, 31];
const RG_BASE_MS = 12.8;
const RG_STAGE_SECS = 0.75;

type RgKind = 'clean' | 'perf' | 'bug';
interface RgPr {
  id: number;
  kind: RgKind;
  title: string;
  ms: number;
  failing: number;
  visual: number;
  stage: number; // 0..4 = gates done
  stageAt: number;
  status: 'running' | 'merged' | 'blocked' | 'escaped';
  failGate: number;
  failMetric: string;
}

const RegressionGatesLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strict = params.strict ?? 50;
  const propsRef = useRef({ enabled, strict, xray, onReadout });
  propsRef.current = { enabled, strict, xray, onReadout };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rnd = w10Rand(0x6a7e);
    let mode = propsRef.current.enabled;
    let sim = 0;
    let prs: RgPr[] = [];
    let queue: RgPr[] = [];
    let nextId = 101;
    let armed: RgKind = 'clean';
    let mainMs = RG_BASE_MS;
    let desyncLive = false;
    let blockedN = 0;
    let escaped = 0;
    let autoStep = 0;
    let hover = '';
    let hits: W10Hit[] = [];

    const thresholds = (s: number) => ({
      perf: 16.6 + (1 - s / 100) * 6,
      visual: 0.3 + (1 - s / 100) * 3.6,
    });

    const init = () => {
      rnd = w10Rand(0x6a7e);
      sim = 0;
      prs = [];
      queue = [];
      nextId = 101;
      armed = 'clean';
      mainMs = RG_BASE_MS;
      desyncLive = false;
      blockedN = 0;
      escaped = 0;
      autoStep = 0;
    };
    init();

    const submit = (kind: RgKind): RgPr => {
      const id = nextId++;
      const titles = {
        clean: ['Tweak HUD padding', 'Refactor loot table', 'Fix typo in dialogue', 'Cache nav-mesh queries'],
        perf: ['Add per-frame particle sort', 'Enable full-res SSAO'],
        bug: ['Optimize snapshot packing', 'Reorder physics substeps'],
      };
      const list = titles[kind];
      const pr: RgPr = {
        id,
        kind,
        title: list[Math.floor(rnd() * list.length)],
        ms: kind === 'perf' ? RG_BASE_MS + 7.4 : RG_BASE_MS + rnd() * 1.2,
        failing: kind === 'bug' ? 1 : 0,
        visual: kind === 'bug' ? 3.8 : 0.05 + rnd() * 0.3,
        stage: 0,
        stageAt: sim,
        status: 'running',
        failGate: -1,
        failMetric: '',
      };
      prs.unshift(pr);
      if (prs.length > 7) prs.pop();
      if (mode) queue.push(pr);
      else {
        pr.status = 'merged';
        mainMs = pr.ms;
        if (kind !== 'clean') {
          escaped += 1;
          pr.status = 'escaped';
          if (kind === 'bug') desyncLive = true;
          soundEngine.playHit(0.5, 0.8, true);
        }
      }
      return pr;
    };

    const detach = w10Pointer(
      canvas,
      () => hits,
      (id) => {
        hover = id;
      },
      (id) => {
        if (id === 'submit') {
          submit(armed);
          armed = 'clean';
        } else if (id === 'inject') {
          armed = armed === 'clean' ? 'perf' : armed === 'perf' ? 'bug' : 'clean';
          soundEngine.playKnobTick(0.5);
        }
      }
    );

    const evalGate = (pr: RgPr, gate: number, s: number): boolean => {
      const th = thresholds(s);
      if (gate === 0) return true;
      if (gate === 1) {
        if (pr.failing > 0) {
          pr.failMetric = `${pr.failing} failing · netcode.desync.checksum`;
          return false;
        }
        return true;
      }
      if (gate === 2) {
        if (pr.ms > th.perf) {
          pr.failMetric = `frame ${pr.ms.toFixed(1)}ms > budget ${th.perf.toFixed(1)}ms (+${(pr.ms - RG_BASE_MS).toFixed(1)}ms)`;
          return false;
        }
        return true;
      }
      if (pr.visual > th.visual) {
        pr.failMetric = `visual diff ${pr.visual.toFixed(1)}% > ${th.visual.toFixed(1)}%`;
        return false;
      }
      return true;
    };

    let rafId = 0;
    let last = performance.now();
    let frame = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { enabled: en, strict: s, xray: xOn, onReadout: report } = propsRef.current;
      if (en !== mode) {
        mode = en;
        init();
      }
      sim += dt;
      // scripted opening: a perf regression, then a netcode bug, then manual control
      if (autoStep === 0 && sim > 0.4) {
        autoStep = 1;
        submit('perf');
      } else if (autoStep === 1 && sim > 2.6) {
        autoStep = 2;
        submit('bug');
      }

      // gate runner: one PR at a time
      const cur = queue[0];
      if (cur) {
        if (sim - cur.stageAt >= RG_STAGE_SECS) {
          const ok = evalGate(cur, cur.stage, s);
          if (!ok) {
            cur.status = 'blocked';
            cur.failGate = cur.stage;
            blockedN += 1;
            queue.shift();
            soundEngine.playHit(0.6, 0.7, false);
          } else {
            cur.stage += 1;
            cur.stageAt = sim;
            if (cur.stage >= 4) {
              cur.status = 'merged';
              mainMs = cur.ms;
              queue.shift();
              soundEngine.playPresetSnap();
            }
          }
        }
      }

      const th = thresholds(s);
      const shown = prs[0];
      const { w, h } = netPrep(canvas, ctx);
      netBackdrop(
        ctx,
        w,
        h,
        'SCENE · REGRESSION GATES',
        'PR MERGE PIPELINE',
        mode ? 'Four automated gates stand between every PR and main.' : 'No merge gates: whatever is submitted ships straight to main.'
      );
      const x0 = 14;
      const W = w - 28;
      const top = 92;
      const panelH = Math.max(260, h - top - 70);

      // pipeline DAG
      const pipeH = xOn ? 130 : 96;
      w10Box(ctx, x0, top, W, pipeH, NET_PANEL, NET_LINE);
      w7Text(ctx, shown ? `PR #${shown.id} · ${shown.title}` : 'NO PR YET', x0 + 10, top + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      if (shown) {
        const tag = shown.kind === 'perf' ? '+7.4ms PERF REGRESSION' : shown.kind === 'bug' ? 'DESYNC BUG' : 'clean change';
        w7Text(ctx, tag, x0 + W - 12, top + 16, `700 9px ${W7_PIX}`, shown.kind === 'clean' ? W7_GREEN : W7_RED, 'right');
      }
      const nodeCount = 6;
      const gapW = 22;
      const nodeW = (W - 24 - gapW * (nodeCount - 1)) / nodeCount;
      const ny = top + 28;
      const nodeH = pipeH - 40;
      const nodes = ['PR', ...RG_GATES, 'main'];
      nodes.forEach((nm, i) => {
        const nx = x0 + 12 + i * (nodeW + gapW);
        const gi = i - 1;
        let col: string = NET_LINE;
        let tag = '';
        if (i === 0) {
          col = NET_CYAN;
          tag = 'submitted';
        } else if (i === 5) {
          if (shown?.status === 'merged') {
            col = W7_GREEN;
            tag = 'shipped';
          } else if (shown?.status === 'escaped') {
            col = W7_RED;
            tag = 'SHIPPED BROKEN';
          } else if (shown?.status === 'blocked') {
            col = W7_RED;
            tag = 'protected';
          }
        } else if (shown) {
          if (!mode) {
            tag = 'skipped';
          } else if (shown.status === 'blocked' && shown.failGate === gi) {
            col = W7_RED;
            tag = 'FAIL';
          } else if (shown.stage > gi) {
            col = W7_GREEN;
            tag = 'pass';
          } else if (shown.stage === gi && shown.status === 'running') {
            col = NET_CYAN;
            tag = 'running…';
          } else tag = 'waiting';
        }
        w10Box(ctx, nx, ny, nodeW, nodeH, NET_BG, col, col === NET_LINE ? 1 : 2);
        ctx.font = `700 9px ${W7_MONO}`;
        w7Text(ctx, w10Fit(ctx, nm, nodeW - 10), nx + nodeW / 2, ny + 16, `700 9px ${W7_MONO}`, '#ffffff', 'center');
        w7Text(ctx, tag, nx + nodeW / 2, ny + 32, `700 8px ${W7_PIX}`, col === NET_LINE ? W14_DIM : col, 'center');
        if (xOn && gi >= 0 && gi < 4) {
          const metric = gi === 0 ? 'tsc 0 errors' : gi === 1 ? `${shown ? shown.failing : 0} failing / 212` : gi === 2 ? `${shown ? shown.ms.toFixed(1) : RG_BASE_MS.toFixed(1)}ms ≤ ${th.perf.toFixed(1)}` : `${shown ? shown.visual.toFixed(1) : '0.0'}% ≤ ${th.visual.toFixed(1)}%`;
          ctx.font = `500 8px ${W7_MONO}`;
          w7Text(ctx, w10Fit(ctx, metric, nodeW - 8), nx + nodeW / 2, ny + 48, `500 8px ${W7_MONO}`, W14_DIM, 'center');
          w7Text(ctx, `latency ${RG_LAT[gi]}s`, nx + nodeW / 2, ny + 62, `500 8px ${W7_MONO}`, W14_FAINT, 'center');
          if (shown && mode && shown.stage === gi && shown.status === 'running') {
            const p = w7Clamp((sim - shown.stageAt) / RG_STAGE_SECS, 0, 1);
            ctx.fillStyle = NET_CYAN;
            ctx.fillRect(nx, ny + nodeH - 3, nodeW * p, 3);
          }
        }
        if (i < nodeCount - 1) w14Arrow(ctx, nx + nodeW + 2, ny + nodeH / 2, nx + nodeW + gapW - 2, ny + nodeH / 2, mode ? NET_CYAN : W14_FAINT, 1.5, !mode && i > 0 && i < 4);
      });

      // blocked / escaped banner
      const by0 = top + pipeH + 8;
      const lowerH = panelH - pipeH - 8;
      const leftW = Math.min(W * 0.58, W - 280);
      w10Box(ctx, x0, by0, leftW, lowerH, NET_PANEL, NET_LINE);
      w7Text(ctx, 'RECENT PULL REQUESTS', x0 + 10, by0 + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      const rowH = Math.min(26, (lowerH - 28) / 7);
      prs.forEach((p, i) => {
        const ry = by0 + 26 + i * rowH;
        const st = p.status;
        const col = st === 'merged' ? W7_GREEN : st === 'running' ? NET_CYAN : W7_RED;
        w10Box(ctx, x0 + 8, ry, leftW - 16, rowH - 3, NET_BG, col, 1);
        ctx.font = `600 10px ${W7_MONO}`;
        w7Text(ctx, w10Fit(ctx, `#${p.id} ${p.title}`, leftW - 230), x0 + 14, ry + rowH / 2 + 2, `600 10px ${W7_MONO}`, '#ffffff');
        const badge = st === 'blocked' ? `MERGE BLOCKED · ${RG_GATES[p.failGate].split(' ')[0]}` : st === 'escaped' ? 'MERGED · BUG ESCAPED' : st === 'merged' ? 'MERGED' : 'checking…';
        w7Text(ctx, badge, x0 + leftW - 14, ry + rowH / 2 + 2, `700 9px ${W7_MONO}`, col, 'right');
      });

      // main + failing metric panel
      const mx = x0 + leftW + 10;
      const mw = W - leftW - 10;
      const lastBlocked = prs.find((p) => p.status === 'blocked');
      w10Box(ctx, mx, by0, mw, lowerH, NET_BG, desyncLive || mainMs > 16.6 ? W7_RED : NET_LINE, desyncLive || mainMs > 16.6 ? 2 : 1);
      w7Text(ctx, 'main BRANCH (PRODUCTION)', mx + 10, by0 + 16, `700 9px ${W7_PIX}`, NET_CYAN);
      w7Text(ctx, `${mainMs.toFixed(1)} ms`, mx + 10, by0 + 48, `700 24px ${W7_HEAD}`, mainMs > 16.6 ? W7_RED : W7_GREEN);
      w7Text(ctx, mainMs > 16.6 ? 'OVER 16.6ms BUDGET' : 'frame time within budget', mx + 10, by0 + 64, `600 10px ${W7_MONO}`, mainMs > 16.6 ? W7_RED : W14_DIM);
      w7Text(ctx, desyncLive ? '✗ netcode desync LIVE' : '✓ netcode in sync', mx + 10, by0 + 82, `700 10px ${W7_MONO}`, desyncLive ? W7_RED : W7_GREEN);
      if (mode && lastBlocked) {
        w10Box(ctx, mx + 8, by0 + 94, mw - 16, 40, NET_PANEL, W7_RED, 2);
        w7Text(ctx, 'MERGE BLOCKED', mx + 16, by0 + 110, `700 11px ${W7_HEAD}`, W7_RED);
        ctx.font = `600 9px ${W7_MONO}`;
        w7Text(ctx, w10Fit(ctx, lastBlocked.failMetric, mw - 32), mx + 16, by0 + 126, `600 9px ${W7_MONO}`, '#ffffff');
      } else if (!mode && escaped > 0) {
        w7Text(ctx, `${escaped} regressions shipped unchecked`, mx + 10, by0 + 108, `700 10px ${W7_MONO}`, W7_RED);
      }

      hits = [];
      const bBtn = top + panelH + 8;
      w12Btn(ctx, hits, hover, 'submit', armed === 'clean' ? 'SUBMIT PR' : 'SUBMIT PR (REGRESSION)', x0, bBtn, 220, 28, NET_CYAN);
      const armLbl = armed === 'clean' ? 'INJECT PERF/BUG REGRESSION' : armed === 'perf' ? 'ARMED: +7.4ms PERF' : 'ARMED: DESYNC BUG';
      w12Btn(ctx, hits, hover, 'inject', armLbl, x0 + 230, bBtn, 240, 28, armed === 'clean' ? W7_AMBER : W7_RED, armed !== 'clean');
      w7Text(ctx, mode ? `perf budget ${th.perf.toFixed(1)}ms · visual ≤ ${th.visual.toFixed(1)}%` : 'gates disabled', x0 + 486, bBtn + 18, `700 10px ${W7_MONO}`, W14_DIM);

      const gateStatus = !mode ? 'OFF' : queue.length ? 'RUNNING' : blockedN > 0 && lastBlocked && prs[0]?.status === 'blocked' ? 'BLOCKED' : 'PASSING';
      w7Text(
        ctx,
        `PRS BLOCKED ${blockedN}   ESCAPED BUGS ${escaped}   GATE ${gateStatus}`,
        18,
        h - 12,
        `600 12px ${W7_MONO}`,
        escaped > 0 ? W7_RED : '#ffffff'
      );
      frame += 1;
      if (frame % 6 === 0) report(`${blockedN} blocked · ${escaped} escaped · ${gateStatus}`);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      detach();
    };
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   STAGE ROUTER
   ============================================================================ */
export const UiNetStage: React.FC<UiNetStageProps> = (props) => {
  switch (props.conceptId) {
    case 'client-side-prediction':
      return <ClientPredictionLab {...props} />;
    case 'entity-interpolation':
      return <EntityInterpolationLab {...props} />;
    case 'optimistic-ui':
      return <OptimisticUiLab {...props} />;
    case 'fitts-s-law':
      return <FittsLawLab {...props} />;
    case 'hick-s-law':
      return <HicksLawLab {...props} />;
    case 'debounce-throttle':
      return <DebounceThrottleLab {...props} />;
    case 'progressive-disclosure':
      return <ProgressiveDisclosureLab {...props} />;
    case 'skeleton-screens-placeholders':
      return <SkeletonScreensLab {...props} />;
    case 'lag-compensation-rewind':
      return <LagCompensationLab {...props} />;
    case 'rollback-netcode':
      return <RollbackNetcodeLab {...props} />;
    case 'rubber-banding-network':
      return <RubberBandingLab {...props} />;
    case 'perceived-latency':
      return <PerceivedLatencyLab {...props} />;
    case 'prefetching':
      return <PrefetchingLab {...props} />;
    case 'visual-hierarchy':
      return <VisualHierarchyLab {...props} />;
    case 'focus-states-controller-navigation':
      return <FocusNavLab {...props} />;
    case 'tick-rate':
      return <TickRateLab {...props} />;
    case 'extrapolation-dead-reckoning':
      return <DeadReckoningLab {...props} />;
    case 'instant-feedback':
      return <InstantFeedbackLab {...props} />;
    case 'loading-masking-corridors-elevators-fades':
      return <LoadingMaskLab {...props} />;
    case 'graceful-degradation':
      return <GracefulDegradationLab {...props} />;
    case 'progressive-enhancement':
      return <ProgressiveEnhancementLab {...props} />;
    case 'gestalt-principles':
      return <GestaltLab {...props} />;
    case 'jitter-buffer':
      return <JitterBufferLab {...props} />;
    case 'server-reconciliation':
      return <ServerReconciliationLab {...props} />;
    case 'snapshot-compression-delta-encoding':
      return <SnapshotDeltaLab {...props} />;
    case 'interest-management-relevancy':
      return <InterestManagementLab {...props} />;
    case 'minimap-compass':
      return <MinimapCompassLab {...props} />;
    case 'authoritative-server':
      return <AuthoritativeServerLab {...props} />;
    case 'clock-synchronization':
      return <ClockSyncLab {...props} />;
    case 'input-to-photon-latency':
      return <InputToPhotonLab {...props} />;
    case 'contextual-prompts':
      return <ContextualPromptsLab {...props} />;
    case 'waypoints-markers':
      return <WaypointsLab {...props} />;
    case 'safe-area-overscan':
      return <SafeAreaLab {...props} />;
    case 'deadlock-freedom':
      return <DeadlockLab {...props} />;
    case 'race-conditions':
      return <RaceLab {...props} />;
    case 'accessibility-remapping-subtitles-colour-blind-modes-motion-comfort':
      return <AccessibilityLab {...props} />;
    case 'readable-text-at-distance-legibility':
      return <ReadableTextLab {...props} />;
    case 'bandwidth-budget':
      return <BandwidthLab {...props} />;
    case 'starvation':
      return <StarvationLab {...props} />;
    case 'information-scent':
      return <InformationScentLab {...props} />;
    case 'recognition-over-recall':
      return <RecognitionLab {...props} />;
    case 'wayfinding':
      return <WayfindingLab {...props} />;
    case 'idempotency':
      return <IdempotencyLab {...props} />;
    case 'consistency-standards':
      return <ConsistencyLab {...props} />;
    case 'mental-model':
      return <MentalModelLab {...props} />;
    case 'localization':
      return <LocalizationLab {...props} />;
    case 'cheat-resistance':
      return <CheatResistanceLab {...props} />;
    case 'fixed-timestep':
      return <FixedTimestepLab {...props} />;
    case 'determinism':
      return <DeterminismLab {...props} />;
    case 'eventual-consistency':
      return <EventualConsistencyLab {...props} />;
    case 'livelock':
      return <LivelockLab {...props} />;
    case 'atomicity':
      return <AtomicityLab {...props} />;
    case 'floating-point-determinism':
      return <FloatDeterminismLab {...props} />;
    case 'large-world-coordinates-origin-rebasing':
      return <OriginRebasingLab {...props} />;
    case 'linearizability':
      return <LinearizabilityLab {...props} />;
    case 'fuzzing':
      return <FuzzingLab {...props} />;
    case 'property-based-testing':
      return <PropertyTestingLab {...props} />;
    case 'systems-correctness':
      return <SystemsCorrectnessLab {...props} />;
    case 'liveness':
      return <LivenessLab {...props} />;
    case 'serializability':
      return <SerializabilityLab {...props} />;
    case 'invariants':
      return <InvariantsLab {...props} />;
    case 'vacuously-true':
      return <VacuouslyTrueLab {...props} />;
    case 'golden-snapshot-tests':
      return <GoldenSnapshotLab {...props} />;
    case 'regression-gates':
      return <RegressionGatesLab {...props} />;
    default:
      return <ClientPredictionLab {...props} />;
  }
};
