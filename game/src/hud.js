// Brass-and-walnut instruments over the painting: lit dials for
// altitude, airspeed and heading, a compass ribbon, throttle and hull,
// score plaques, the leg progress ribbon, and the title / end screens.
import { COURSE, VIEW } from './config.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Trebuchet MS", Verdana, sans-serif';

export function plaque(ctx, x, y, w, h, r = 12, alpha = 0.82) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, `rgba(58,38,26,${alpha})`);
  grad.addColorStop(0.5, `rgba(38,24,20,${alpha})`);
  grad.addColorStop(1, `rgba(26,16,18,${alpha})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(216,164,84,0.9)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,180,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 3.5, y + 3.5, w - 7, h - 7, Math.max(4, r - 3));
  ctx.stroke();
  // Corner screws.
  ctx.fillStyle = '#c9862e';
  for (const [sx, sy] of [[x + 10, y + 10], [x + w - 10, y + 10], [x + 10, y + h - 10], [x + w - 10, y + h - 10]]) {
    ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, Math.PI * 2); ctx.fill();
  }
}

function dial(ctx, cx, cy, r, fraction, label, value, unit, danger) {
  // Lit brass-rimmed gauge with a cream face.
  const rim = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r * 1.12);
  rim.addColorStop(0, '#e8c078');
  rim.addColorStop(0.7, '#a8742e');
  rim.addColorStop(1, '#6e4a1c');
  ctx.fillStyle = rim;
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.1, 0, Math.PI * 2); ctx.fill();
  const face = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  face.addColorStop(0, '#fff6dd');
  face.addColorStop(0.8, '#f3e0b4');
  face.addColorStop(1, '#dec08a');
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  // Ticks over a 240-degree sweep.
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r * 0.72 : r * 0.82;
    ctx.strokeStyle = danger && i < 2 ? '#b83a2a' : '#5a4028';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r * 0.93, cy + Math.sin(a) * r * 0.93);
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, fraction)) * Math.PI * 1.5;
  ctx.strokeStyle = '#a62b2b';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(a) * r * 0.18, cy - Math.sin(a) * r * 0.18);
  ctx.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a4028';
  ctx.font = `bold ${Math.round(r * 0.34)}px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(value, cx, cy + r * 0.62);
  ctx.font = `${Math.round(r * 0.24)}px ${SANS}`;
  ctx.fillStyle = '#8a6a42';
  ctx.fillText(`${label} ${unit}`, cx, cy + r * 0.86);
}

function compassRibbon(ctx, world) {
  const w = 330;
  const x = VIEW.width / 2 - w / 2;
  const y = 14;
  plaque(ctx, x, y, w, 44, 10, 0.78);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 5, w - 12, 34, 7);
  ctx.clip();
  const pxPerDeg = 3.1;
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.textAlign = 'center';
  for (let d = -70; d <= 70; d += 5) {
    const heading = ((Math.round((world.heading + d) / 5) * 5) % 360 + 360) % 360;
    const off = ((heading - world.heading + 540) % 360) - 180;
    const px = VIEW.width / 2 + off * pxPerDeg;
    if (px < x + 10 || px > x + w - 10) continue;
    const major = heading % 45 === 0;
    ctx.strokeStyle = major ? '#ffe6a3' : 'rgba(255,230,180,0.55)';
    ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(px, y + 30);
    ctx.lineTo(px, y + (major ? 18 : 24));
    ctx.stroke();
    if (names[heading]) {
      ctx.fillStyle = heading === 270 ? '#ffb45e' : '#ffe6a3';
      ctx.font = `bold 15px ${SERIF}`;
      ctx.fillText(names[heading], px, y + 16);
    }
  }
  ctx.restore();
  // Fixed lubber mark and digital heading.
  ctx.fillStyle = '#ffcf7a';
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2 - 7, y + 2);
  ctx.lineTo(VIEW.width / 2 + 7, y + 2);
  ctx.lineTo(VIEW.width / 2, y + 12);
  ctx.closePath(); ctx.fill();
  ctx.font = `bold 14px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(world.heading)).padStart(3, '0')}°`, VIEW.width / 2, y + 58);
}

export function drawHud(ctx, world, t, muted) {
  // Left instrument cluster: altitude, airspeed, throttle, hull.
  plaque(ctx, 16, 14, 252, 128, 14, 0.8);
  dial(ctx, 72, 66, 42, world.alt / 280, 'ALT', String(Math.round(world.alt * 3.281)), 'ft', false);
  const knots = Math.round(world.speed * 1.944);
  dial(ctx, 176, 66, 42, (world.speed - 14) / 86, 'SPEED', String(knots), 'kt', true);
  // Throttle lever track.
  ctx.fillStyle = 'rgba(255,230,180,0.85)';
  ctx.font = `bold 11px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText('THROTTLE', 30, 128);
  ctx.fillStyle = 'rgba(20,12,10,0.85)';
  ctx.beginPath(); ctx.roundRect(104, 118, 92, 11, 5); ctx.fill();
  const thr = ctx.createLinearGradient(104, 0, 196, 0);
  thr.addColorStop(0, '#c9862e');
  thr.addColorStop(1, '#ffb45e');
  ctx.fillStyle = thr;
  ctx.beginPath(); ctx.roundRect(104, 118, 92 * world.throttle, 11, 5); ctx.fill();
  ctx.fillStyle = '#ffe6a3';
  ctx.beginPath(); ctx.arc(104 + 92 * world.throttle, 123.5, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5a20';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Hull.
  ctx.fillStyle = 'rgba(255,230,180,0.85)';
  ctx.fillText('HULL', 206, 128);
  ctx.fillStyle = 'rgba(20,12,10,0.85)';
  ctx.beginPath(); ctx.roundRect(206, 118, 48, 11, 5); ctx.fill();
  ctx.fillStyle = world.hull > 45 ? '#7db35e' : world.hull > 22 ? '#e8a34e' : '#c93b3b';
  ctx.beginPath(); ctx.roundRect(206, 118, 48 * Math.max(0, world.hull) / 100, 11, 5); ctx.fill();

  compassRibbon(ctx, world);

  // Right score plaque.
  plaque(ctx, VIEW.width - 268, 14, 252, 128, 14, 0.8);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffcf7a';
  ctx.font = `bold 30px ${SERIF}`;
  ctx.fillText(world.score.toLocaleString('en-US'), VIEW.width - 244, 52);
  ctx.font = `12px ${SANS}`;
  ctx.fillStyle = 'rgba(255,230,180,0.8)';
  ctx.fillText('SCORE', VIEW.width - 244, 70);
  ctx.font = `bold 19px ${SANS}`;
  ctx.fillStyle = '#ffe6a3';
  ctx.fillText(`◎ ${world.rings}/${world.ringsTotal} rings`, VIEW.width - 244, 98);
  ctx.fillText(`✦ ${world.lanterns} lanterns`, VIEW.width - 244, 124);
  ctx.textAlign = 'right';
  ctx.font = `13px ${SANS}`;
  ctx.fillStyle = 'rgba(255,230,180,0.85)';
  const remain = Math.max(0, COURSE.length - world.dist);
  ctx.fillText(world.dist >= COURSE.length ? 'RUNWAY!' : `${(remain / 1000).toFixed(1)} km to runway`, VIEW.width - 34, 52);
  // Wind arrow.
  const wind = world.wind;
  ctx.fillText(`wind ${Math.abs(Math.round(wind))} ${wind >= 0 ? '→' : '←'}`, VIEW.width - 34, 72);
  if (muted) ctx.fillText('muted (M)', VIEW.width - 34, 92);

  // Bottom leg ribbon: progress down the valley with leg ticks.
  const bw = 620;
  const bx = VIEW.width / 2 - bw / 2;
  const by = VIEW.height - 34;
  plaque(ctx, bx, by - 8, bw, 34, 10, 0.72);
  ctx.fillStyle = 'rgba(20,12,10,0.85)';
  ctx.beginPath(); ctx.roundRect(bx + 16, by + 6, bw - 32, 8, 4); ctx.fill();
  const prog = Math.max(0, Math.min(1, world.dist / COURSE.length));
  const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  pg.addColorStop(0, '#e8a34e');
  pg.addColorStop(0.6, '#c96a8a');
  pg.addColorStop(1, '#7a6ab8');
  ctx.fillStyle = pg;
  ctx.beginPath(); ctx.roundRect(bx + 16, by + 6, (bw - 32) * prog, 8, 4); ctx.fill();
  for (const leg of COURSE.legs) {
    const lx = bx + 16 + (bw - 32) * (leg.until / COURSE.length);
    ctx.fillStyle = '#ffe6a3';
    ctx.fillRect(lx - 1, by + 2, 2, 16);
  }
  // Little plane marker.
  const mx = bx + 16 + (bw - 32) * prog;
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath();
  ctx.moveTo(mx + 9, by + 10); ctx.lineTo(mx - 7, by + 4); ctx.lineTo(mx - 3, by + 10); ctx.lineTo(mx - 7, by + 16);
  ctx.closePath(); ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = `bold 13px ${SERIF}`;
  ctx.fillStyle = '#ffe6a3';
  ctx.fillText(world.dist >= COURSE.length ? 'Final approach — village runway' : world.legInfo.name, VIEW.width / 2, by + 2);

  // Centre message, fading.
  if (world.messageT > 0 && world.message && world.state === 'fly') {
    const alpha = Math.min(1, world.messageT / 0.7);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `bold 27px ${SERIF}`;
    const w = ctx.measureText(world.message).width + 56;
    plaque(ctx, VIEW.width / 2 - w / 2, 118, w, 48, 12, 0.78);
    ctx.fillStyle = '#ffe6a3';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, VIEW.width / 2, 151);
    ctx.restore();
  }

  // Stall warning, flashing amber.
  if (world.stall && world.state === 'fly' && Math.sin(t * 9) > -0.2) {
    ctx.font = `bold 24px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb45e';
    ctx.strokeStyle = 'rgba(60,20,10,0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText('⚠ STALL — nose down, add throttle', VIEW.width / 2, 196);
    ctx.fillText('⚠ STALL — nose down, add throttle', VIEW.width / 2, 196);
  }
}

export function drawTitle(ctx, world, t) {
  // Title over the living scene: name in painted serif, a walnut plaque
  // of instructions, and the invitation to fly.
  ctx.save();
  const shade = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  shade.addColorStop(0, 'rgba(24,14,44,0.34)');
  shade.addColorStop(0.45, 'rgba(24,14,44,0)');
  shade.addColorStop(1, 'rgba(18,10,36,0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = `italic 30px ${SERIF}`;
  ctx.fillStyle = '#ffdf9e';
  ctx.shadowColor = 'rgba(40,16,8,0.8)';
  ctx.shadowBlur = 10;
  ctx.fillText('✦  a dusk flight down the valley  ✦', VIEW.width / 2, 86);
  ctx.font = `bold 88px ${SERIF}`;
  const titleGrad = ctx.createLinearGradient(0, 96, 0, 176);
  titleGrad.addColorStop(0, '#fff3cf');
  titleGrad.addColorStop(0.55, '#ffc46a');
  titleGrad.addColorStop(1, '#d96f26');
  ctx.fillStyle = titleGrad;
  ctx.fillText('Lantern Valley Flight', VIEW.width / 2, 172);
  ctx.shadowBlur = 0;
  ctx.font = `21px ${SERIF}`;
  ctx.fillStyle = 'rgba(255,240,210,0.95)';
  ctx.fillText('Thread the golden rings, gather sky lanterns, and bring her home before dark.', VIEW.width / 2, 208);

  plaque(ctx, VIEW.width / 2 - 330, 528, 660, 128, 16, 0.86);
  ctx.font = `17px ${SANS}`;
  ctx.fillStyle = '#ffe6a3';
  const lines = [
    'A / D or ← →  bank      W / S or ↑ ↓  climb & dive',
    'Shift / Ctrl or mouse wheel  throttle      Space  boost',
    'Hold the mouse to steer toward the pointer',
    'Dodge balloons, spires and storm puffs — then land slow and gentle.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 560 + i * 27));

  const pulse = 0.72 + 0.28 * Math.sin(t * 3.2);
  ctx.font = `bold 27px ${SERIF}`;
  ctx.fillStyle = `rgba(255,220,150,${pulse})`;
  ctx.fillText('Press Enter to take off', VIEW.width / 2, 688);
  ctx.restore();
  void world;
}

export function drawEnd(ctx, world, best) {
  ctx.save();
  ctx.fillStyle = 'rgba(18,10,36,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640;
  const h = 372;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height / 2 - h / 2;
  plaque(ctx, x, y, w, h, 18, 0.92);
  ctx.textAlign = 'center';
  const landed = world.state === 'landed';
  ctx.font = `bold 52px ${SERIF}`;
  const grad = ctx.createLinearGradient(0, y + 30, 0, y + 96);
  grad.addColorStop(0, '#fff3cf');
  grad.addColorStop(1, landed ? '#e8a34e' : '#c96a6a');
  ctx.fillStyle = grad;
  ctx.fillText(landed ? 'Home before dark ✦' : 'Down in the valley', VIEW.width / 2, y + 84);
  ctx.font = `italic 20px ${SERIF}`;
  ctx.fillStyle = 'rgba(255,238,205,0.92)';
  const flavour = landed
    ? (world.touchdown && world.touchdown.gentle
      ? 'A feather landing on the village strip — the lanterns approve.'
      : 'Bumpy, but she is down and the village lights are lit.')
    : world.message;
  ctx.fillText(flavour, VIEW.width / 2, y + 122);
  ctx.font = `19px ${SANS}`;
  ctx.fillStyle = '#ffe6a3';
  const rows = [
    `Score   ${world.score.toLocaleString('en-US')}${best > 0 ? `      Best   ${best.toLocaleString('en-US')}` : ''}`,
    `Rings threaded   ${world.rings} of ${world.ringsTotal}      Lanterns gathered   ${world.lanterns}`,
    `Distance flown   ${(Math.min(world.dist, COURSE.length) / 1000).toFixed(1)} km      Hull remaining   ${Math.max(0, Math.round(world.hull))}%`,
  ];
  if (landed && world.touchdown) {
    rows.push(`Touchdown   ${Math.round(world.touchdown.speed * 1.944)} kt, ${world.touchdown.off} m off centre`);
  }
  rows.forEach((row, i) => ctx.fillText(row, VIEW.width / 2, y + 172 + i * 36));
  ctx.font = `bold 24px ${SERIF}`;
  ctx.fillStyle = '#ffcf7a';
  ctx.fillText('Press R to fly again', VIEW.width / 2, y + h - 34);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(18,10,36,0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  plaque(ctx, VIEW.width / 2 - 220, VIEW.height / 2 - 84, 440, 168, 16, 0.92);
  ctx.textAlign = 'center';
  ctx.font = `bold 40px ${SERIF}`;
  ctx.fillStyle = '#ffe6a3';
  ctx.fillText('Holding pattern', VIEW.width / 2, VIEW.height / 2 - 18);
  ctx.font = `18px ${SANS}`;
  ctx.fillStyle = 'rgba(255,238,205,0.92)';
  ctx.fillText('P resume · R restart · M mute', VIEW.width / 2, VIEW.height / 2 + 28);
  ctx.restore();
}
