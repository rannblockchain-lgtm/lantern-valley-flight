// Composing one frame: backdrop, valley floor, runway, everything
// ahead sorted far-to-near, drifting cloud wisps, the plane and her
// shadow, particles, dusk darkening, then the instruments.
import { VIEW } from './config.js';
import { Painter, project, drawRing, drawLantern, drawBalloon, drawSpire, drawStorm, horizonY } from './paint.js';
import { drawPlane, drawPlaneShadow } from './plane.js';
import { drawHud, drawTitle, drawEnd, drawPaused } from './hud.js';
import { hash01 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

export class Renderer {
  constructor() {
    this.painter = new Painter();
    this.particles = [];
  }

  burst(x, y, colour, n = 26, speed = 130) {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 26,
        life: 0.9 + Math.random() * 0.7, age: 0, colour,
        r: 2 + Math.random() * 3.4,
      });
    }
  }

  exhaust(world) {
    // Puffs from the exhaust stubs and faint wingtip trails.
    if (world.state !== 'fly') return;
    const cx = VIEW.width / 2 + world.bank * 34;
    const cy = 492 - world.pitch * 30;
    if (Math.random() < 0.6) {
      this.particles.push({
        x: cx + (Math.random() < 0.5 ? -26 : 26), y: cy - 34,
        vx: (Math.random() - 0.5) * 18 - world.bank * 60, vy: 110 + Math.random() * 60,
        life: 0.7, age: 0, colour: 'rgba(240,225,215,0.32)', r: 3 + Math.random() * 4, grow: 13,
      });
    }
    if (Math.abs(world.bank) > 0.45 || world.speed > 68) {
      for (const side of [-1, 1]) {
        this.particles.push({
          x: cx + side * 182, y: cy - 34 + world.bank * side * -44,
          vx: -world.bank * 40, vy: 66,
          life: 0.55, age: 0, colour: 'rgba(255,235,210,0.4)', r: 3, grow: 10,
        });
      }
    }
  }

  drawParticles(ctx, dt) {
    this.particles = this.particles.filter((p) => (p.age += dt) < p.life);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 34 * dt;
      if (p.grow) p.r += p.grow * dt;
      const fade = 1 - p.age / p.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = p.colour;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  /** Foreground cloud wisps the plane brushes through. */
  drawCloudWisps(ctx, world, t) {
    const horizon = horizonY(world);
    for (let i = 0; i < 14; i += 1) {
      const cycle = 2600;
      const ahead = ((i * 613 + 400 - (world.dist % cycle)) % cycle + cycle) % cycle;
      if (ahead < 40 || ahead > 1500) continue;
      const alt = 60 + hash01(i * 31) * 170;
      const x = (hash01(i * 47) - 0.5) * 340;
      const p = project(world, world.dist + ahead, x, alt);
      if (!p) continue;
      const r = (26 + hash01(i * 13) * 30) * p.scale;
      if (r < 4) continue;
      const alpha = Math.min(0.5, ahead / 900) * (ahead < 130 ? ahead / 130 : 1);
      for (let j = 0; j < 5; j += 1) {
        const px = p.x + (hash01(i * 91 + j * 7) - 0.5) * r * 1.7;
        const py = p.y + (hash01(i * 57 + j * 11) - 0.5) * r * 0.5;
        const pr = r * (0.4 + hash01(j * 3 + i) * 0.35);
        const g = ctx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
        g.addColorStop(0, `rgba(250,232,240,${alpha * 0.85})`);
        g.addColorStop(0.65, `rgba(238,214,235,${alpha * 0.4})`);
        g.addColorStop(1, 'rgba(238,214,235,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      }
      void horizon;
      void t;
    }
  }

  /** A brass guide arrow at the frame edge toward the next ring. */
  drawGuide(ctx, world, t) {
    const ring = world.nextRing();
    const target = ring
      ? project(world, ring.dist, ring.x, ring.alt)
      : (world.dist < 9600 ? project(world, 9600, 0, 30) : null);
    if (!target) return;
    const margin = 74;
    const onScreen = target.x > margin && target.x < VIEW.width - margin
      && target.y > 150 && target.y < VIEW.height - 120;
    if (onScreen) return;
    const cx = VIEW.width / 2;
    const cy = 400;
    const angle = Math.atan2(target.y - cy, target.x - cx);
    const ex = Math.max(margin, Math.min(VIEW.width - margin, target.x));
    const ey = Math.max(160, Math.min(VIEW.height - 110, target.y));
    const bob = Math.sin(t * 4.2) * 4;
    ctx.save();
    ctx.translate(ex + Math.cos(angle) * bob, ey + Math.sin(angle) * bob);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(255,207,122,0.95)';
    ctx.strokeStyle = 'rgba(110,64,20,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-12, -13); ctx.lineTo(-5, 0); ctx.lineTo(-12, 13);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  draw(ctx, world, screen, t, dt, opts = {}) {
    const { dark, fog } = world.mood();
    const shakeX = world.shake > 0 ? Math.sin(t * 53) * world.shake * 6 : 0;
    const shakeY = world.shake > 0 ? Math.cos(t * 61) * world.shake * 4 : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    // Roll the whole world a little against the bank, as a chase
    // camera would, pivoting near the horizon.
    ctx.translate(VIEW.width / 2, 380);
    ctx.rotate(-world.bank * 0.055);
    ctx.translate(-VIEW.width / 2, -380);
    ctx.scale(1.03, 1.03);
    ctx.translate(-VIEW.width * 0.015, -VIEW.height * 0.015);

    this.painter.drawBackdrop(ctx, world, t);
    this.painter.drawGround(ctx, world);
    this.painter.drawHills(ctx, world);
    this.painter.drawRunway(ctx, world, t);
    this.painter.drawMist(ctx, world, fog, t);

    // Everything ahead, far to near so near things overlap far ones.
    const next = world.nextRing();
    const visible = [];
    for (const item of world.items) {
      const dz = item.dist - world.dist;
      if (dz < 8 || dz > 2100) continue;
      if (item.done && item.kind !== 'ring') continue;
      visible.push(item);
    }
    visible.sort((a, b) => b.dist - a.dist);
    for (const item of visible) {
      // Haze swallows distant things, more so in the gorge.
      const dz = item.dist - world.dist;
      const haze = Math.max(0, Math.min(0.82, (dz - 500) / 1700 + fog * Math.max(0, (dz - 260) / 1300)));
      ctx.save();
      if (haze > 0.02) ctx.globalAlpha = 1 - haze * 0.75;
      if (item.kind === 'spire') {
        drawSpire(ctx, world, item);
      } else {
        const p = project(world, item.dist, item.x, item.alt);
        if (p) {
          if (item.kind === 'ring') drawRing(ctx, p, item, t, item === next);
          else if (item.kind === 'lantern') drawLantern(ctx, p, item, t);
          else if (item.kind === 'balloon') drawBalloon(ctx, p, item, t);
          else if (item.kind === 'storm') drawStorm(ctx, p, item, t);
        }
      }
      ctx.restore();
    }

    this.drawCloudWisps(ctx, world, t);
    drawPlaneShadow(ctx, world, t);
    if (screen !== SCREEN_END || world.state === 'landed') {
      drawPlane(ctx, world, t, VIEW.width / 2, 492, 0.82);
    } else {
      // Crashed: she rests tilted in the field, lanterns still lit.
      ctx.save();
      ctx.translate(VIEW.width / 2, 560);
      ctx.rotate(0.34);
      ctx.translate(-VIEW.width / 2, -560);
      drawPlane(ctx, world, t, VIEW.width / 2, 560, 0.92);
      ctx.restore();
    }
    this.drawParticles(ctx, dt);

    // Dusk deepening into night, warm at the horizon, indigo above.
    if (dark > 0.01) {
      const night = ctx.createLinearGradient(0, 0, 0, VIEW.height);
      night.addColorStop(0, `rgba(14,12,50,${dark * 0.82})`);
      night.addColorStop(0.5, `rgba(24,18,60,${dark * 0.48})`);
      night.addColorStop(1, `rgba(10,10,38,${dark * 0.66})`);
      ctx.fillStyle = night;
      ctx.fillRect(-40, -40, VIEW.width + 80, VIEW.height + 80);
      // Stars pricking through as it darkens.
      ctx.fillStyle = `rgba(255,246,220,${dark * 0.9})`;
      for (let i = 0; i < 90; i += 1) {
        const sx = hash01(i * 37 + 5) * VIEW.width;
        const sy = hash01(i * 53 + 9) * 250;
        const tw = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7);
        ctx.globalAlpha = dark * tw;
        ctx.beginPath();
        ctx.arc(sx, sy, hash01(i * 71) * 1.5 + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // Vignette to hold the painting together.
    const vig = ctx.createRadialGradient(
      VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
      VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.98,
    );
    vig.addColorStop(0, 'rgba(20,10,30,0)');
    vig.addColorStop(1, 'rgba(20,10,30,0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(-40, -40, VIEW.width + 80, VIEW.height + 80);
    ctx.restore();

    if (screen === SCREEN_TITLE) {
      drawTitle(ctx, world, t);
    } else {
      drawHud(ctx, world, t, opts.muted);
      if (screen === SCREEN_PLAY) this.drawGuide(ctx, world, t);
      if (screen === SCREEN_END) drawEnd(ctx, world, opts.best || 0);
      if (opts.paused) drawPaused(ctx);
    }
  }
}
