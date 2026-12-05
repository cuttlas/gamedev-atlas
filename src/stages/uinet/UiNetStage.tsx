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

    // Local predicted state vs authoritative server state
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
        localPos.x = w / 2;
        localPos.y = h / 2 + 20;
        serverPos.x = w / 2;
        serverPos.y = h / 2 + 20;
        confirmedDisplayPos.x = w / 2;
        confirmedDisplayPos.y = h / 2 + 20;
      }

      const dx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const dy = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) -
        (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);

      const speed = 260;
      const len = Math.hypot(dx, dy) || 1;
      const ndx = dx !== 0 || dy !== 0 ? dx / len : 0;
      const ndy = dx !== 0 || dy !== 0 ? dy / len : 0;

      // 1. Apply immediately to local predicted ship
      if (ndx !== 0 || ndy !== 0) {
        localPos.x = Math.max(36, Math.min(w - 36, localPos.x + ndx * speed * dt));
        localPos.y = Math.max(95, Math.min(h - 40, localPos.y + ndy * speed * dt));
        localPos.angle = Math.atan2(ndy, ndx);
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

      // Subtle arena grid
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

      // Pinned scene header
      ctx.fillStyle = '#06B6D4';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('SCENE · CLIENT-SIDE PREDICTION', 18, 26);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.fillText('LATENCY ARENA', 18, 52);
      ctx.fillStyle = 'rgba(220,218,226,0.78)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText('Steer with WASD / Arrows — feel 0ms local prediction vs. full round-trip server lag', 18, 72);

      // X-Ray: show server ghost + lag tether line
      if (xOn) {
        ctx.strokeStyle = 'rgba(245, 184, 46, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(localPos.x, localPos.y);
        ctx.lineTo(confirmedDisplayPos.x, confirmedDisplayPos.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Ghosted confirmed server ship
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
   LAB 2: ENTITY INTERPOLATION (Discrete Server Snapshots vs Smooth Lerp)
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
    let startTime = performance.now();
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
      const elapsedSec = (now - startTime) / 1000;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      // Emit discrete server snapshots at tickRate Hz
      if (now - lastTickTime >= tickMs) {
        lastTickTime = now;
        const pos = getTruePos(elapsedSec, w, h);
        snapshots.push({ t: now, x: pos.x, y: pos.y });
        if (snapshots.length > 14) snapshots.shift();
      }

      // Compute displayed remote entity position
      let displayX = w / 2;
      let displayY = h / 2 + 24;

      if (snapshots.length > 0) {
        if (!interpOn || snapshots.length < 2) {
          const latest = snapshots[snapshots.length - 1];
          displayX = latest.x;
          displayY = latest.y;
        } else {
          // Render 1 tick in the past and lerp between surrounding snapshots
          const renderTime = now - tickMs;
          let a = snapshots[0];
          let b = snapshots[snapshots.length - 1];
          for (let i = 0; i < snapshots.length - 1; i++) {
            if (snapshots[i].t <= renderTime && snapshots[i + 1].t >= renderTime) {
              a = snapshots[i];
              b = snapshots[i + 1];
              break;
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

      // Grid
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

      // Header
      ctx.fillStyle = '#06B6D4';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText('SCENE · ENTITY INTERPOLATION', 18, 26);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 24px "Chakra Petch", sans-serif';
      ctx.fillText('REMOTE SNAPSHOT STREAM', 18, 52);
      ctx.fillStyle = 'rgba(220,218,226,0.78)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText('Watch the remote bot glide at 60fps from sparse server ticks — toggle OFF to see raw teleporting', 18, 72);

      // X-Ray: draw recent discrete server snapshots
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
        });
      }

      // Draw remote bot
      ctx.fillStyle = interpOn ? '#06B6D4' : '#f45b7a';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.fillRect(displayX - 15, displayY - 15, 30, 30);
      ctx.strokeRect(displayX - 15, displayY - 15, 30, 30);

      // Bot visor
      ctx.fillStyle = '#09090c';
      ctx.fillRect(displayX - 8, displayY - 6, 16, 7);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(displayX - 4, displayY - 4, 8, 3);

      frame += 1;
      if (frame % 8 === 0) {
        report(interpOn ? `${tickRate}Hz → 60fps (+${Math.round(tickMs)}ms buf)` : `RAW ${tickRate}Hz SNAP`);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetSignal]);

  return <canvas ref={canvasRef} className="stage-canvas" />;
};

/* ============================================================================
   LAB 3: OPTIMISTIC UI (Instant RPG Shop with Server Delay & Rollback)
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

  const latency = params.latency ?? 600;
  const failRate = params.failRate ?? 20;

  useEffect(() => {
    setGold(500);
    setItems(INITIAL_SHOP);
    setPendingIds({});
    setToast(null);
    setInFlightCount(0);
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
      setToast({ kind: 'err', text: 'Not enough gold! Click Reset or Claim +100g.' });
      return;
    }
    if (!enabled && (pendingIds[item.id] ?? 0) > 0) return;

    soundEngine.playStomp(true);
    setInFlightCount((c) => c + 1);
    setPendingIds((p) => ({ ...p, [item.id]: (p[item.id] ?? 0) + 1 }));

    const willFail = Math.random() * 100 < failRate;

    if (enabled) {
      // Optimistic: update immediately!
      setGold((g) => g - item.cost);
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, owned: it.owned + 1 } : it))
      );

      setTimeout(() => {
        setInFlightCount((c) => Math.max(0, c - 1));
        setPendingIds((p) => ({ ...p, [item.id]: Math.max(0, (p[item.id] ?? 1) - 1) }));
        if (willFail) {
          // Rollback!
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
    } else {
      // Blocking: freeze until server replies
      setTimeout(() => {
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

      {toast && (
        <div className={`shop-toast shop-toast--${toast.kind}`}>{toast.text}</div>
      )}
    </div>
  );
};

/* ============================================================================
   LAB 4: FITTS'S LAW (Target Acquisition Speed Test)
   ============================================================================ */
const FittsLawLab: React.FC<Omit<UiNetStageProps, 'conceptId'>> = ({
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const [target, setTarget] = useState({ x: 52, y: 54 });
  const [lastClickPos, setLastClickPos] = useState<{ x: number; y: number } | null>(null);
  const [spawnedAt, setSpawnedAt] = useState(() => performance.now());
  const [times, setTimes] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);

  const size = enabled ? (params.targetSize ?? 64) : 20;

  useEffect(() => {
    setTimes([]);
    setMisses(0);
    setLastClickPos(null);
    setSpawnedAt(performance.now());
  }, [resetSignal, enabled]);

  const avgMs =
    times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;

  useEffect(() => {
    onReadout(
      avgMs !== null ? `AVG ${avgMs}ms · MISS ${misses}` : `SIZE ${size}px · CLICK TARGET`
    );
  }, [avgMs, misses, size, onReadout]);

  const handleHit = (e: React.MouseEvent) => {
    e.stopPropagation();
    const now = performance.now();
    const elapsed = Math.round(now - spawnedAt);
    soundEngine.playJump(1.15, 0.9);
    setTimes((prev) => [...prev.slice(-7), elapsed]);
    setLastClickPos({ x: target.x, y: target.y });
    // Spawn next target at a clear distance away
    const nextX = target.x > 50 ? 14 + Math.random() * 28 : 58 + Math.random() * 28;
    const nextY = 30 + Math.random() * 52;
    setTarget({ x: nextX, y: nextY });
    setSpawnedAt(now);
  };

  return (
    <div
      className="uinet-lab-panel uinet-lab-arena"
      onClick={() => {
        soundEngine.playHit(0.6, 0.5, false);
        setMisses((m) => m + 1);
      }}
    >
      <div className="uinet-lab-header">
        <div>
          <div className="uinet-lab-code">SCENE · FITTS’S LAW</div>
          <h2 className="uinet-lab-title">TARGET ACQUISITION TEST</h2>
          <p className="uinet-lab-hint">
            Click the glowing target as fast as you can — compare {params.targetSize ?? 64}px (ON) vs. tiny 20px (OFF)
          </p>
        </div>
        <div className="fitts-stats">
          <span>AVG: <strong>{avgMs ? `${avgMs}ms` : '—'}</strong></span>
          <span>HITS: <strong>{times.length}</strong></span>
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
        HIT
      </button>
    </div>
  );
};

/* ============================================================================
   LAB 5: HICK'S LAW (Ability Callout Decision Speed Test)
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
  resetSignal,
  onReadout,
}) => {
  const count = enabled ? 4 : (params.choices ?? 16);
  const pool = ALL_ABILITIES.slice(0, count);

  const [promptAbility, setPromptAbility] = useState(pool[0]);
  const [promptedAt, setPromptedAt] = useState(() => performance.now());
  const [times, setTimes] = useState<number[]>([]);
  const [wrongFlash, setWrongFlash] = useState<string | null>(null);

  const pickNext = (currentPool: string[], exclude?: string) => {
    const candidates = currentPool.filter((a) => a !== exclude);
    return candidates[Math.floor(Math.random() * candidates.length)] ?? currentPool[0];
  };

  useEffect(() => {
    setTimes([]);
    setPromptAbility(pickNext(ALL_ABILITIES.slice(0, count)));
    setPromptedAt(performance.now());
  }, [resetSignal, enabled, count]);

  const avgMs =
    times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;

  useEffect(() => {
    onReadout(
      avgMs !== null ? `${count} OPTS · AVG ${avgMs}ms` : `${count} CHOICES · PICK PROMPT`
    );
  }, [avgMs, count, onReadout]);

  const handlePick = (ability: string) => {
    if (ability === promptAbility) {
      const elapsed = Math.round(performance.now() - promptedAt);
      soundEngine.playJump(1.2, 0.9);
      setTimes((prev) => [...prev.slice(-7), elapsed]);
      setPromptAbility(pickNext(pool, ability));
      setPromptedAt(performance.now());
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
          <span>AVG: <strong>{avgMs ? `${avgMs}ms` : '—'}</strong></span>
        </div>
      </div>

      <div className="hick-prompt-banner">
        <span>CAST NOW:</span>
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
    default:
      return <ClientPredictionLab {...props} />;
  }
};
