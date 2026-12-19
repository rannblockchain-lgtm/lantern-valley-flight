// Painting the valley: a generated dusk backdrop for the far ridges, a
// generated aerial painting of the valley floor sampled in perspective
// strips so the ground truly rushes beneath the plane, and a hand-drawn
// lantern-lit biplane seen from behind and above, lit by the same sunset.
import { VIEW } from './config.js';
import { valleyCurve } from './world.js';
import { hash01 } from './random.js';

export const FOCAL = 640;
export const CAM = 0.55; // camera height factor in the projection

export function horizonY(world) {
  return 318 - world.pitch * 40 - (world.alt - 118) * 0.20;
}

/** Project a world point (dist, x, alt) to screen; null when behind. */
export function project(world, dist, x, alt) {
  const dz = dist - world.dist;
  if (dz < 6) return null;
  const lateral = (x + valleyCurve(dist)) - (world.x + valleyCurve(world.dist));
  const scale = FOCAL / dz;
  return {
    x: VIEW.width / 2 + lateral * scale,
    y: horizonY(world) + (world.alt - alt) * CAM * scale,
    scale,
    dz,
  };
}

export class Painter {
  constructor() {
    this.backdrop = new Image();
    this.backdrop.src = './assets/valley.jpg';
    this.floor = new Image();
    this.floor.src = './assets/floor.jpg';
    this.floorTile = null; // mirrored 2x2 tile, built once the image lands
    this.ready = false;
    let loaded = 0;
    const done = () => { loaded += 1; if (loaded >= 2) this.ready = true; };
    this.backdrop.onload = done;
    this.floor.onload = () => { this.buildTile(); done(); };
  }

  buildTile() {
    const img = this.floor;
    const c = document.createElement('canvas');
    c.width = img.width * 2;
    c.height = img.height * 2;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.save(); g.translate(img.width * 2, 0); g.scale(-1, 1); g.drawImage(img, 0, 0); g.restore();
    g.save(); g.translate(0, img.height * 2); g.scale(1, -1); g.drawImage(img, 0, 0); g.restore();
    g.save(); g.translate(img.width * 2, img.height * 2); g.scale(-1, -1); g.drawImage(img, 0, 0); g.restore();
    this.floorTile = c;
  }

  /** Far ridges and sunset sky, panning gently against the bank. */
  drawBackdrop(ctx, world, t) {
    const horizon = horizonY(world);
    const w = 1460;
    const h = (w * 864) / 1536;
    const pan = -world.bank * 30 - Math.sin(world.dist * 0.00042) * 22;
    if (this.backdrop.complete && this.backdrop.naturalWidth) {
      ctx.drawImage(this.backdrop, (VIEW.width - w) / 2 + pan, horizon - h * 0.545, w, h);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, horizon);
      grad.addColorStop(0, '#3b2d63');
      grad.addColorStop(0.7, '#b45a3c');
      grad.addColorStop(1, '#e8a34e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VIEW.width, horizon + 4);
    }
    // Birds riding the evening thermal, far off.
    ctx.strokeStyle = 'rgba(30,20,45,0.75)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const bx = ((hash01(i * 17 + 3) * 1600 + t * (9 + i * 2)) % 1500) - 110;
      const by = 92 + hash01(i * 29) * 120 + Math.sin(t * 1.3 + i * 2.1) * 6;
      const flap = Math.sin(t * 7 + i * 1.7) * 4;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by + flap);
      ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 9, by + flap);
      ctx.stroke();
    }
  }

  /**
   * The valley floor: horizontal strips of the aerial painting, each
   * strip a slice of ground at its own distance, so fields, the river
   * and village lights stream past in true perspective and bend with
   * the valley curve.
   */
  drawGround(ctx, world) {
    const horizon = horizonY(world);
    // Base wash under everything, in case a strip ever gaps.
    const base = ctx.createLinearGradient(0, horizon, 0, VIEW.height);
    base.addColorStop(0, '#5d6b8a');
    base.addColorStop(0.25, '#33503e');
    base.addColorStop(1, '#1d3325');
    ctx.fillStyle = base;
    ctx.fillRect(0, horizon, VIEW.width, VIEW.height - horizon);

    if (!this.floorTile) return;
    const tile = this.floorTile;
    const TILE_M = 980; // metres of valley per painted tile (2x2 mirrored)
    const pxPerM = tile.width / TILE_M;
    const stripH = 4;
    for (let y = horizon + 1; y < VIEW.height; y += stripH) {
      // Cap the sampled distance: past a couple of kilometres the
      // painting is haze anyway, and huge source rects are slow.
      const dz = Math.min(2400, (FOCAL * CAM * Math.max(6, world.alt)) / Math.max(1, y - horizon));
      const dist = world.dist + dz;
      const metresWide = (VIEW.width / FOCAL) * dz;
      const srcW = metresWide * pxPerM;
      const centreM = world.x + valleyCurve(world.dist) - valleyCurve(dist);
      let srcX = (centreM * pxPerM - srcW / 2) % tile.width;
      if (srcX < 0) srcX += tile.width;
      let srcY = (dist * pxPerM) % tile.height;
      if (srcY < 0) srcY += tile.height;
      const srcRowH = Math.max(1.6, (dz * 0.045) * pxPerM);
      // Draw the strip, wrapping around the tile seam when needed.
      let drawn = 0;
      let sx = srcX;
      while (drawn < VIEW.width - 0.5) {
        const remaining = srcW - (drawn / VIEW.width) * srcW;
        if (remaining <= 0.5) break;
        const take = Math.min(remaining, tile.width - sx);
        if (take <= 0.5) { sx = 0; continue; }
        const destW = (take / srcW) * VIEW.width;
        ctx.drawImage(tile, sx, srcY, take, srcRowH, drawn, y, destW + 1, stripH + 1);
        drawn += destW;
        sx = 0;
        if (destW < 0.5) break;
      }
    }
    // Evening shade pooling toward the bottom of the frame, and a warm
    // rim of sunset along the horizon line.
    const shade = ctx.createLinearGradient(0, horizon, 0, VIEW.height);
    shade.addColorStop(0, 'rgba(255,190,110,0.16)');
    shade.addColorStop(0.18, 'rgba(40,30,80,0.05)');
    shade.addColorStop(1, 'rgba(16,12,44,0.34)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, horizon, VIEW.width, VIEW.height - horizon);
  }

  /**
   * Rolling foothills along the horizon, breaking the straight edge
   * where the painted floor meets the far ridges. Two sine ridges at
   * different depths, sliding slowly as the valley bends.
   */
  drawHills(ctx, world) {
    const horizon = horizonY(world);
    const layers = [
      { amp: 22, base: 4, colour: 'rgba(74,84,120,0.55)', freq: 0.0042, speed: 0.00021 },
      { amp: 14, base: 13, colour: 'rgba(36,58,60,0.88)', freq: 0.0061, speed: 0.00043 },
    ];
    for (const layer of layers) {
      const fade = ctx.createLinearGradient(0, horizon - layer.amp, 0, horizon + 34);
      fade.addColorStop(0, layer.colour);
      fade.addColorStop(1, 'rgba(36,58,60,0)');
      ctx.fillStyle = fade;
      ctx.beginPath();
      ctx.moveTo(-20, horizon + 34);
      for (let x = -20; x <= VIEW.width + 20; x += 9) {
        const phase = x * layer.freq + world.dist * layer.speed + world.x * 0.0016;
        const jag = (hash01(Math.floor(x / 9) + Math.floor(world.dist / 140) * 31) - 0.5) * 5;
        const y = horizon + layer.base
          - Math.abs(Math.sin(phase)) * layer.amp
          - Math.sin(phase * 2.7 + 1.3) * layer.amp * 0.32
          - Math.sin(phase * 6.3) * 2.4 + jag;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(VIEW.width + 20, horizon + 30);
      ctx.closePath();
      ctx.fill();
    }
    // A warm rim where the sunset catches the nearer ridge.
    ctx.strokeStyle = 'rgba(255,190,120,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = -20; x <= VIEW.width + 20; x += 16) {
      const phase = x * 0.0061 + world.dist * 0.00043 + world.x * 0.0016;
      const y = horizon + 16 - Math.abs(Math.sin(phase)) * 17 - Math.sin(phase * 2.7 + 1.3) * 5.4;
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  /** Soft mist bands hugging the horizon and the gorge. */
  drawMist(ctx, world, fog, t) {
    const horizon = horizonY(world);
    const strength = 0.16 + fog * 0.5;
    for (let i = 0; i < 5; i += 1) {
      const y = horizon - 6 + i * 17 + Math.sin(t * 0.24 + i * 1.9) * 4;
      const grad = ctx.createLinearGradient(0, y - 16, 0, y + 22);
      grad.addColorStop(0, 'rgba(238,220,235,0)');
      grad.addColorStop(0.5, `rgba(238,220,235,${strength * (1 - i * 0.14)})`);
      grad.addColorStop(1, 'rgba(238,220,235,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y - 16, VIEW.width, 38);
    }
  }

  /** The village runway on final approach: lit strip, threshold lamps. */
  drawRunway(ctx, world, t) {
    const near = project(world, 9600, 0, 0);
    const far = project(world, 10600, 0, 0);
    if (!near || !far) return;
    const halfNear = 24 * near.scale;
    const halfFar = 24 * far.scale;
    ctx.beginPath();
    ctx.moveTo(near.x - halfNear, near.y);
    ctx.lineTo(near.x + halfNear, near.y);
    ctx.lineTo(far.x + halfFar, far.y);
    ctx.lineTo(far.x - halfFar, far.y);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, far.y, 0, near.y);
    grad.addColorStop(0, '#4a4238');
    grad.addColorStop(1, '#6b5d49');
    ctx.fillStyle = grad;
    ctx.fill();
    // Centreline dashes and edge lamps rushing toward the plane.
    for (let d = 9620; d <= 10580; d += 56) {
      const p = project(world, d, 0, 0);
      if (!p) continue;
      const wDash = Math.max(1, 1.6 * p.scale);
      ctx.fillStyle = 'rgba(255,240,200,0.9)';
      ctx.fillRect(p.x - wDash / 2, p.y - Math.max(1, 3.4 * p.scale), wDash, Math.max(2, 7 * p.scale));
      for (const side of [-1, 1]) {
        const lamp = project(world, d, side * 26, 0);
        if (!lamp) continue;
        const r = Math.max(1.4, 1.15 * lamp.scale);
        const pulse = 0.75 + 0.25 * Math.sin(t * 5 + d * 0.05);
        const glow = ctx.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, r * 5);
        glow.addColorStop(0, `rgba(255,214,130,${0.85 * pulse})`);
        glow.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(lamp.x, lamp.y, r * 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe9b0';
        ctx.beginPath(); ctx.arc(lamp.x, lamp.y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

/** A golden ring to thread, with lanterns strung around its rim. */
export function drawRing(ctx, p, item, t, isNext) {
  const r = item.r * p.scale;
  if (r < 2) return;
  const pulse = isNext ? 0.75 + 0.25 * Math.sin(t * 4.2) : 0.55;
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.55);
  glow.addColorStop(0, `rgba(255,196,84,${0.20 * pulse})`);
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.55, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = Math.max(1.6, r * 0.085);
  const rim = ctx.createLinearGradient(p.x - r, p.y - r, p.x + r, p.y + r);
  rim.addColorStop(0, '#ffe6a3');
  rim.addColorStop(0.5, '#f5a83c');
  rim.addColorStop(1, '#c96a1e');
  ctx.strokeStyle = rim;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.strokeStyle = 'rgba(255,244,205,0.85)';
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.93, 0, Math.PI * 2); ctx.stroke();
  // Paper lanterns bobbing around the rim.
  const n = 10;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + Math.sin(t * 1.4 + i) * 0.03;
    const lx = p.x + Math.cos(a) * r;
    const ly = p.y + Math.sin(a) * r;
    const lr = Math.max(1.6, r * 0.075);
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr * 3.2);
    lg.addColorStop(0, 'rgba(255,220,150,0.95)');
    lg.addColorStop(0.4, 'rgba(255,170,70,0.55)');
    lg.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(lx, ly, lr * 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffdf9e';
    ctx.beginPath(); ctx.ellipse(lx, ly, lr * 0.8, lr, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (isNext && r > 14) {
    // A small chevron marking the ring the guide arrow points to.
    ctx.fillStyle = 'rgba(255,230,170,0.95)';
    const cy = p.y - r - 14 + Math.sin(t * 4.2) * 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 9, cy - 8); ctx.lineTo(p.x + 9, cy - 8); ctx.lineTo(p.x, cy + 3);
    ctx.closePath(); ctx.fill();
  }
}

/** One drifting sky lantern, warm paper over a small flame. */
export function drawLantern(ctx, p, item, t) {
  const r = Math.max(2, item.r * p.scale * 0.62);
  const bob = Math.sin(t * 1.8 + item.dist * 0.05) * r * 0.16;
  const x = p.x;
  const y = p.y + bob;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
  glow.addColorStop(0, 'rgba(255,214,140,0.9)');
  glow.addColorStop(0.35, 'rgba(255,164,72,0.42)');
  glow.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.15, x, y, r * 1.15);
  body.addColorStop(0, '#fff3cf');
  body.addColorStop(0.55, '#ffb45e');
  body.addColorStop(1, '#d96f26');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.82, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(150,70,25,0.55)';
  ctx.lineWidth = Math.max(0.7, r * 0.07);
  for (const f of [-0.45, 0, 0.45]) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(r * 0.82 * (1 - Math.abs(f))) + 0.5, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a3c16';
  ctx.fillRect(x - r * 0.28, y + r * 0.94, r * 0.56, Math.max(1.4, r * 0.2));
}

/** A striped balloon, basket and all, best given a wide berth. */
export function drawBalloon(ctx, p, item, t) {
  const r = item.r * p.scale;
  if (r < 3) return;
  const palettes = [
    ['#c93b3b', '#f3e3c2'], ['#2e6f8e', '#f3e3c2'],
    ['#7a4a9e', '#f0c75e'], ['#2f7d5b', '#f3e3c2'],
  ];
  const [main, stripe] = palettes[item.hue % palettes.length];
  const sway = Math.sin(t * 0.7 + item.dist * 0.03) * r * 0.05;
  const x = p.x + sway;
  const y = p.y;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.86, r, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = main;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = stripe;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.ellipse(x + i * r * 0.42, y, r * 0.17, r * 1.02, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const shade = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.2, x, y, r * 1.25);
  shade.addColorStop(0, 'rgba(255,230,180,0.5)');
  shade.addColorStop(0.55, 'rgba(255,200,140,0)');
  shade.addColorStop(1, 'rgba(30,16,60,0.45)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,35,20,0.8)';
  ctx.lineWidth = Math.max(0.8, r * 0.03);
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.86, r, 0, 0, Math.PI * 2); ctx.stroke();
  // Ropes and basket below the envelope.
  const by = y + r * 1.42;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.4, y + r * 0.88); ctx.lineTo(x - r * 0.22, by);
  ctx.moveTo(x + r * 0.4, y + r * 0.88); ctx.lineTo(x + r * 0.22, by);
  ctx.stroke();
  const bw = r * 0.52;
  const bh = r * 0.42;
  const basket = ctx.createLinearGradient(x, by, x, by + bh);
  basket.addColorStop(0, '#9a6a38');
  basket.addColorStop(1, '#5f3d1e');
  ctx.fillStyle = basket;
  ctx.beginPath();
  ctx.moveTo(x - bw / 2, by); ctx.lineTo(x + bw / 2, by);
  ctx.lineTo(x + bw * 0.38, by + bh); ctx.lineTo(x - bw * 0.38, by + bh);
  ctx.closePath(); ctx.fill();
  // Burner flame flicker.
  const flame = ctx.createRadialGradient(x, by - r * 0.12, 0, x, by - r * 0.12, r * 0.3);
  flame.addColorStop(0, 'rgba(255,220,150,0.9)');
  flame.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = flame;
  ctx.beginPath(); ctx.arc(x, by - r * 0.12, r * 0.3, 0, Math.PI * 2); ctx.fill();
}

/** A rock spire shouldering out of the valley floor, pines on its flanks. */
export function drawSpire(ctx, world, item) {
  const base = project(world, item.dist, item.x, 0);
  const top = project(world, item.dist, item.x, item.top);
  if (!base || !top) return;
  const halfBase = item.r * 1.7 * base.scale;
  const seed = Math.floor(item.dist);
  const grad = ctx.createLinearGradient(base.x - halfBase, 0, base.x + halfBase, 0);
  grad.addColorStop(0, '#2e2a48');
  grad.addColorStop(0.42, '#55466a');
  grad.addColorStop(0.62, '#8a6248');
  grad.addColorStop(1, '#211d3a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(base.x - halfBase, base.y);
  const steps = 10;
  for (let i = 1; i < steps; i += 1) {
    const f = i / steps;
    const wob = (hash01(seed + i * 7) - 0.5) * halfBase * 0.85 * (1 - f);
    ctx.lineTo(base.x - halfBase * (1 - f * 0.92) + wob, base.y + (top.y - base.y) * f);
  }
  ctx.lineTo(top.x, top.y);
  for (let i = steps - 1; i >= 1; i -= 1) {
    const f = i / steps;
    const wob = (hash01(seed + 40 + i * 11) - 0.5) * halfBase * 0.85 * (1 - f);
    ctx.lineTo(base.x + halfBase * (1 - f * 0.92) + wob, base.y + (top.y - base.y) * f);
  }
  ctx.lineTo(base.x + halfBase, base.y);
  ctx.closePath();
  ctx.fill();
  // Sunset catching the crest, and dark pines clinging low.
  ctx.strokeStyle = 'rgba(255,196,120,0.75)';
  ctx.lineWidth = Math.max(1, base.scale * 0.7);
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(base.x + halfBase * 0.34, base.y + (top.y - base.y) * 0.55);
  ctx.stroke();
  ctx.fillStyle = 'rgba(18,38,30,0.75)';
  for (let i = 0; i < 14; i += 1) {
    const f = hash01(seed + 90 + i * 13) * 0.42;
    const px = base.x + (hash01(seed + 120 + i * 7) - 0.5) * halfBase * 1.5 * (1 - f);
    const py = base.y + (top.y - base.y) * f;
    const s = Math.max(1.4, base.scale * (1.7 + hash01(seed + i) * 1.5));
    ctx.beginPath();
    ctx.moveTo(px, py - s * 1.7); ctx.lineTo(px - s * 0.55, py); ctx.lineTo(px + s * 0.55, py);
    ctx.closePath(); ctx.fill();
  }
}

/** A bruised storm puff, lit from inside now and then. */
export function drawStorm(ctx, p, item, t) {
  const r = item.r * p.scale;
  if (r < 4) return;
  for (let i = 0; i < 9; i += 1) {
    const a = hash01(Math.floor(item.dist) + i * 19) * Math.PI * 2;
    const d = hash01(Math.floor(item.dist) + i * 23) * r * 0.55;
    const px = p.x + Math.cos(a) * d * 1.25;
    const py = p.y + Math.sin(a) * d * 0.62;
    const pr = r * (0.34 + hash01(i * 7 + Math.floor(item.dist)) * 0.3);
    const g = ctx.createRadialGradient(px, py - pr * 0.3, pr * 0.1, px, py, pr);
    g.addColorStop(0, 'rgba(112,96,150,0.92)');
    g.addColorStop(0.6, 'rgba(70,58,105,0.88)');
    g.addColorStop(1, 'rgba(48,40,82,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
  }
  const flicker = Math.sin(t * 9 + item.dist) > 0.93;
  if (flicker) {
    ctx.strokeStyle = 'rgba(255,240,180,0.95)';
    ctx.lineWidth = Math.max(1.2, r * 0.035);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + r * 0.2);
    ctx.lineTo(p.x - r * 0.14, p.y + r * 0.55);
    ctx.lineTo(p.x + r * 0.05, p.y + r * 0.55);
    ctx.lineTo(p.x - r * 0.1, p.y + r * 0.95);
    ctx.stroke();
  }
}
