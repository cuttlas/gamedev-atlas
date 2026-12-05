import React, { useEffect, useRef } from 'react';
import { BUILT_PLATFORMER_CONCEPTS } from '../concepts';
import type { PedalConfig, SimInput } from '../engine/types';
import { WORLD_HEIGHT } from '../stages/platformer/level';
import { renderPlatformer } from '../stages/platformer/render';
import { FIXED_DT, PlatformerSim } from '../stages/platformer/sim';

interface StageCanvasProps {
  sceneId: string;
  pedals: Record<string, PedalConfig>;
  soloId: string | null;
  bypassAll: boolean;
  xray: boolean;
  abTwin: boolean;
  activeLabel?: string;
  offWhisper?: string;
  resetSignal?: number;
  onReadouts: (readouts: Record<string, string>) => void;
  onBypassChange: (bypass: boolean) => void;
  onToggleXray: () => void;
}

export const StageCanvas: React.FC<StageCanvasProps> = ({
  sceneId,
  pedals,
  soloId,
  bypassAll,
  xray,
  abTwin,
  activeLabel = 'CONCEPT ON',
  offWhisper = 'Concept is OFF — toggle it ON below to feel the difference.',
  resetSignal = 0,
  onReadouts,
  onBypassChange,
  onToggleXray,
}) => {
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rawCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const propsRef = useRef({ sceneId, pedals, soloId, bypassAll, xray, abTwin, activeLabel });
  propsRef.current = { sceneId, pedals, soloId, bypassAll, xray, abTwin, activeLabel };

  const callbacksRef = useRef({ onReadouts, onBypassChange, onToggleXray });
  callbacksRef.current = { onReadouts, onBypassChange, onToggleXray };

  const simsRef = useRef<{ main: PlatformerSim; raw: PlatformerSim } | null>(null);
  const pendingClickAttack = useRef(false);

  // Switch scene cleanly when sceneId changes
  useEffect(() => {
    if (simsRef.current) {
      simsRef.current.main.setScene(sceneId);
      simsRef.current.raw.setScene(sceneId);
    }
  }, [sceneId]);

  // Reset into lockstep when A/B Twin toggles or reset button is clicked
  useEffect(() => {
    if (simsRef.current) {
      simsRef.current.main.reset();
      simsRef.current.raw.reset();
    }
  }, [abTwin, resetSignal]);

  useEffect(() => {
    const mainSim = new PlatformerSim(BUILT_PLATFORMER_CONCEPTS, sceneId, true);
    const rawSim = new PlatformerSim(BUILT_PLATFORMER_CONCEPTS, sceneId, false);
    simsRef.current = { main: mainSim, raw: rawSim };

    const keys = new Set<string>();
    let jumpQueued = false;
    let attackQueued = false;
    let resetQueued = false;

    const onKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLInputElement | null;
      if (
        activeEl &&
        (activeEl.tagName === 'TEXTAREA' ||
          (activeEl.tagName === 'INPUT' && activeEl.type !== 'range'))
      ) {
        return;
      }

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }

      if (e.code === 'Tab') {
        callbacksRef.current.onBypassChange(true);
        return;
      }

      if (e.code === 'KeyX' && !e.repeat) {
        callbacksRef.current.onToggleXray();
        return;
      }

      if ((e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') && !e.repeat) {
        jumpQueued = true;
      }
      if ((e.code === 'KeyJ' || e.code === 'KeyZ' || e.code === 'Enter') && !e.repeat) {
        attackQueued = true;
      }
      if (e.code === 'KeyR' && !e.repeat) {
        resetQueued = true;
      }

      keys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        callbacksRef.current.onBypassChange(false);
        return;
      }
      keys.delete(e.code);
    };

    const onBlur = () => {
      keys.clear();
      callbacksRef.current.onBypassChange(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let readoutFrame = 0;

    const loop = (now: number) => {
      const frameDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      accumulator += frameDt;

      const {
        sceneId: curSceneId,
        pedals: pCfg,
        soloId: sId,
        bypassAll: bAll,
        xray: xOn,
        abTwin: twin,
        activeLabel: aLabel,
      } = propsRef.current;

      mainSim.syncPedals(pCfg, sId, bAll);
      rawSim.syncPedals(pCfg, null, true);

      const mainCanvas = mainCanvasRef.current;
      const rawCanvas = rawCanvasRef.current;

      const resizeCanvas = (canvas: HTMLCanvasElement | null) => {
        if (!canvas) return { w: 800, h: 400 };
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const tw = Math.max(1, Math.floor(rect.width * dpr));
        const th = Math.max(1, Math.floor(rect.height * dpr));
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }
        return { w: rect.width, h: rect.height };
      };

      const mainSize = resizeCanvas(mainCanvas);
      const rawSize = twin ? resizeCanvas(rawCanvas) : null;
      const viewWorldW = (mainSize.w / Math.max(1, mainSize.h)) * WORLD_HEIGHT;

      while (accumulator >= FIXED_DT) {
        const input: SimInput = {
          left: keys.has('KeyA') || keys.has('ArrowLeft'),
          right: keys.has('KeyD') || keys.has('ArrowRight'),
          jumpHeld: keys.has('Space') || keys.has('KeyW') || keys.has('ArrowUp'),
          jumpJustPressed: jumpQueued,
          attackJustPressed: attackQueued || pendingClickAttack.current,
          resetJustPressed: resetQueued,
        };
        jumpQueued = false;
        attackQueued = false;
        resetQueued = false;
        pendingClickAttack.current = false;

        mainSim.step(input, viewWorldW);
        if (twin) {
          rawSim.step(input, viewWorldW);
        }
        accumulator -= FIXED_DT;
      }

      if (mainCanvas) {
        const ctx = mainCanvas.getContext('2d');
        if (ctx) {
          const dpr = mainCanvas.width / Math.max(1, mainSize.w);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderPlatformer(ctx, mainSim, {
            width: mainSize.w,
            height: mainSize.h,
            xray: xOn,
            soloId: sId,
            label: twin ? aLabel : undefined,
            labelAccent: '#E85D3F',
          });
        }
      }

      if (twin && rawCanvas && rawSize) {
        const ctx = rawCanvas.getContext('2d');
        if (ctx) {
          const dpr = rawCanvas.width / Math.max(1, rawSize.w);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderPlatformer(ctx, rawSim, {
            width: rawSize.w,
            height: rawSize.h,
            xray: false,
            label: 'RAW (OFF)',
            labelAccent: '#9A8F82',
          });
        }
      }

      readoutFrame += 1;
      if (readoutFrame % 4 === 0) {
        const nextReadouts: Record<string, string> = {};
        for (const mod of BUILT_PLATFORMER_CONCEPTS) {
          if (!pCfg[mod.id]?.enabled && mod.id !== curSceneId) continue;
          try {
            const r = mainSim.getReadout(mod.id);
            if (r) nextReadouts[mod.id] = r;
          } catch {
            // Never let a telemetry readout exception kill the simulation loop
          }
        }
        callbacksRef.current.onReadouts(nextReadouts);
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
  }, []);

  const anyActive =
    !bypassAll &&
    (soloId !== null ? Boolean(pedals[soloId]?.enabled) : Object.values(pedals).some((p) => p.enabled));

  return (
    <div
      className={`stage-viewport ${abTwin ? 'stage-viewport--twin' : ''}`}
      onMouseDown={() => {
        pendingClickAttack.current = true;
      }}
    >
      {abTwin && (
        <div className="stage-pane stage-pane--raw">
          <canvas ref={rawCanvasRef} className="stage-canvas" />
        </div>
      )}
      <div className="stage-pane stage-pane--main">
        <canvas ref={mainCanvasRef} className="stage-canvas" />
      </div>

      {!anyActive && !abTwin && (
        <div className="stage-whisper">
          <span>{bypassAll ? 'HOLDING TAB · RAW COMPARISON' : offWhisper}</span>
        </div>
      )}

      <div className="stage-controls-hint">
        <span><kbd>A</kbd><kbd>D</kbd> Move</span>
        <span><kbd>Space</kbd> Jump</span>
        <span><kbd>J</kbd> / Click Strike</span>
        <span><kbd>Hold Tab</kbd> Raw Compare</span>
        <span><kbd>X</kbd> X-Ray</span>
        <span><kbd>R</kbd> Reset</span>
      </div>
    </div>
  );
};
