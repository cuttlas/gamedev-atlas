import React, { useEffect, useRef } from 'react';

interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export const HeroSceneBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let time = 0;
    let last = performance.now();
    const puffs: Puff[] = [];
    let lastCycle = -1;

    const spawnPuffs = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 30 + Math.random() * 90;
        puffs.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          size: 2.5 + Math.random() * 3,
          life: 0.45,
          maxLife: 0.45,
          color,
        });
      }
    };

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      const tw = Math.floor(w * dpr);
      const th = Math.floor(h * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Carbon night sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#09090D');
      sky.addColorStop(0.65, '#13131A');
      sky.addColorStop(1, '#1D1B25');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 2. Slowly drifting pixel stars
      const scroll = time * 38;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      for (let i = 0; i < 42; i++) {
        const sx = (((i * 173 - scroll * 0.14) % (w + 40)) + (w + 40)) % (w + 40) - 20;
        const sy = 14 + ((i * 61) % Math.max(40, h - 70));
        const sz = i % 4 === 0 ? 2.5 : 1.5;
        ctx.fillRect(Math.floor(sx), Math.floor(sy), sz, sz);
      }

      // 3. Parallax city skyline silhouettes with warm glowing windows
      const groundY = h - 26;
      const bSpacing = 74;
      const startB = Math.floor((scroll * 0.35) / bSpacing) - 1;
      const endB = startB + Math.ceil(w / bSpacing) + 3;
      for (let i = startB; i <= endB; i++) {
        const bx = i * bSpacing - scroll * 0.35;
        const bh = 48 + (Math.abs(i * 47 + 13) % Math.max(50, Math.floor(h * 0.56)));
        const bw = 48 + (Math.abs(i * 23) % 20);
        const by = groundY - bh;

        ctx.fillStyle = '#101015';
        ctx.fillRect(bx, by, bw, bh + 30);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, bw, bh + 30);

        // Glowing warm amber & coral windows
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 107, 74, 0.22)' : 'rgba(245, 184, 46, 0.2)';
        for (let wy = by + 10; wy < groundY - 14; wy += 16) {
          for (let wx = bx + 8; wx < bx + bw - 10; wx += 12) {
            if ((Math.abs(i * 7 + wx + wy) % 5) !== 0) {
              ctx.fillRect(wx, wy, 5, 7);
            }
          }
        }
      }

      // 4. Scrolling ground deck with emerald turf cap + floating platform
      ctx.fillStyle = '#191920';
      ctx.fillRect(0, groundY, w, h - groundY);
      ctx.fillStyle = '#34D399';
      ctx.fillRect(0, groundY, w, 5);
      ctx.fillStyle = '#A7F3D0';
      ctx.fillRect(0, groundY, w, 2);

      // Scrolling tile ticks on ground
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      const tileOff = -(scroll % 44);
      for (let tx = tileOff; tx < w; tx += 44) {
        ctx.beginPath();
        ctx.moveTo(tx, groundY + 6);
        ctx.lineTo(tx, h);
        ctx.stroke();
      }

      // 5. Autonomous hero running & occasionally hopping on the right side of the banner
      const heroX = Math.max(w * 0.56, w - 340);
      const cycleDuration = 2.6;
      const cycleIndex = Math.floor(time / cycleDuration);
      const phase = (time % cycleDuration) / cycleDuration;

      // Jump arc during phase 0.35 -> 0.72
      let jumpY = 0;
      let scaleX = 1;
      let scaleY = 1;
      let slashing = false;

      if (phase >= 0.35 && phase <= 0.72) {
        const t = (phase - 0.35) / 0.37;
        jumpY = -Math.sin(t * Math.PI) * 58;
        if (t < 0.18) {
          scaleX = 0.82;
          scaleY = 1.2;
        } else if (t > 0.85) {
          scaleX = 1.22;
          scaleY = 0.8;
        }
        if (t > 0.42 && t < 0.62) {
          slashing = true;
        }
      }

      // Spawn dust puff on takeoff
      if (cycleIndex !== lastCycle && phase >= 0.35) {
        lastCycle = cycleIndex;
        spawnPuffs(heroX, groundY, '#A7F3D0', 6);
      }

      // Decorative scrolling crate passing under the jump!
      const crateX = heroX + (0.53 - phase) * 320;
      if (crateX > w * 0.42 && crateX < w + 40) {
        const cs = 26;
        const cy = groundY - cs;
        ctx.fillStyle = '#D97706';
        ctx.fillRect(crateX - cs / 2, cy, cs, cs);
        ctx.strokeStyle = '#FFD426';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(crateX - cs / 2 + 4, cy + 4);
        ctx.lineTo(crateX + cs / 2 - 4, cy + cs - 4);
        ctx.moveTo(crateX + cs / 2 - 4, cy + 4);
        ctx.lineTo(crateX - cs / 2 + 4, cy + cs - 4);
        ctx.stroke();
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 2;
        ctx.strokeRect(crateX - cs / 2, cy, cs, cs);
      }

      // Update & draw puffs
      for (let i = puffs.length - 1; i >= 0; i--) {
        const pt = puffs[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          puffs.splice(i, 1);
          continue;
        }
        pt.vy += 260 * dt;
        pt.x += pt.vx * dt - 38 * dt;
        pt.y += pt.vy * dt;
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
      }
      ctx.globalAlpha = 1;

      // Draw Hero
      const pw = 22;
      const ph = 32;
      const runBob = jumpY === 0 ? Math.sin(time * 20) * 1.8 : 0;

      ctx.save();
      ctx.translate(heroX, groundY + jumpY);
      ctx.scale(scaleX, scaleY);

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(0, -jumpY + 1, pw * 0.6 * (1 + jumpY / 160), 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animated coral scarf tail
      const flutter = Math.sin(time * 18) * 3;
      ctx.fillStyle = '#FF5E3A';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, -ph + 18 + runBob);
      ctx.lineTo(-22, -ph + 16 + flutter);
      ctx.lineTo(-19, -ph + 23 + flutter);
      ctx.lineTo(-5, -ph + 23 + runBob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Body
      ctx.fillStyle = '#F4F2EE';
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph + runBob, pw, ph - runBob, 4);
      ctx.fill();
      ctx.stroke();

      // Visor
      ctx.fillStyle = '#09090C';
      ctx.fillRect(1, -ph + 6 + runBob, 10, 7);
      ctx.fillStyle = '#FF6B4A';
      ctx.fillRect(6, -ph + 8 + runBob, 3.5, 3);

      // Scarf collar
      ctx.fillStyle = '#FF5E3A';
      ctx.fillRect(-pw / 2 + 1, -ph + 17 + runBob, pw - 2, 5);

      // Occasional mid-air energy slash arc!
      if (slashing) {
        ctx.strokeStyle = 'rgba(245, 184, 46, 0.9)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(16, -ph / 2, 20, -0.9, 0.9);
        ctx.stroke();
      }
      ctx.restore();

      // 6. Smooth left-side readability vignette so title text is effortless to read
      const fade = ctx.createLinearGradient(0, 0, w, 0);
      fade.addColorStop(0, 'rgba(13, 13, 17, 0.94)');
      fade.addColorStop(0.52, 'rgba(13, 13, 17, 0.72)');
      fade.addColorStop(0.85, 'rgba(13, 13, 17, 0.18)');
      fade.addColorStop(1, 'rgba(13, 13, 17, 0.35)');
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, w, h);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return <canvas ref={canvasRef} className="hero-scene-canvas" aria-hidden="true" />;
};
