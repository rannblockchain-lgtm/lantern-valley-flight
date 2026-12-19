// The little biplane herself, drawn from behind and above: crimson and
// cream wings with rib stitching, brass struts and rigging wires, a
// scarf streaming from the cockpit, paper lanterns glowing at the
// wingtips, and the propeller a translucent amber disc. She banks,
// pitches and shudders with the simulation that flies her.
import { VIEW } from './config.js';

function wing(ctx, span, chord, y, dihedral, topColour, edgeColour) {
  const half = span / 2;
  const grad = ctx.createLinearGradient(0, y - chord / 2, 0, y + chord / 2);
  grad.addColorStop(0, topColour[0]);
  grad.addColorStop(0.55, topColour[1]);
  grad.addColorStop(1, topColour[2]);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-half, y + dihedral);
  ctx.quadraticCurveTo(-half * 0.55, y - chord * 0.62, 0, y - chord / 2);
  ctx.quadraticCurveTo(half * 0.55, y - chord * 0.62, half, y + dihedral);
  ctx.quadraticCurveTo(half * 0.98, y + chord * 0.42, half * 0.86, y + chord / 2 + dihedral * 0.6);
  ctx.lineTo(-half * 0.86, y + chord / 2 + dihedral * 0.6);
  ctx.quadraticCurveTo(-half * 0.98, y + chord * 0.42, -half, y + dihedral);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = edgeColour;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Rib stitching catching the light.
  ctx.strokeStyle = 'rgba(255,225,180,0.28)';
  ctx.lineWidth = 1.4;
  for (let x = -half * 0.88; x <= half * 0.88; x += span / 17) {
    const lift = dihedral * Math.pow(Math.abs(x) / half, 1.6);
    ctx.beginPath();
    ctx.moveTo(x, y - chord * 0.44 + lift);
    ctx.lineTo(x, y + chord * 0.46 + lift);
    ctx.stroke();
  }
  // Cream leading edge, sunlit.
  ctx.strokeStyle = 'rgba(255,238,200,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-half, y + dihedral);
  ctx.quadraticCurveTo(-half * 0.55, y - chord * 0.62, 0, y - chord / 2);
  ctx.quadraticCurveTo(half * 0.55, y - chord * 0.62, half, y + dihedral);
  ctx.stroke();
}

function roundel(ctx, x, y, r) {
  // The valley lantern mark: a gold disc with a crimson flame.
  ctx.fillStyle = '#f3e3c2';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9862e';
  ctx.beginPath(); ctx.arc(x, y, r * 0.78, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a62b2b';
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.52);
  ctx.quadraticCurveTo(x + r * 0.42, y - r * 0.05, x + r * 0.3, y + r * 0.34);
  ctx.quadraticCurveTo(x + r * 0.16, y + r * 0.56, x, y + r * 0.56);
  ctx.quadraticCurveTo(x - r * 0.16, y + r * 0.56, x - r * 0.3, y + r * 0.34);
  ctx.quadraticCurveTo(x - r * 0.42, y - r * 0.05, x, y - r * 0.52);
  ctx.fill();
}

function wingtipLantern(ctx, x, y, t, side) {
  const flicker = 0.85 + 0.15 * Math.sin(t * 11 + side * 3);
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 46);
  glow.addColorStop(0, `rgba(255,216,140,${0.75 * flicker})`);
  glow.addColorStop(0.4, 'rgba(255,164,72,0.30)');
  glow.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(x - 3, y - 4, 2, x, y, 13);
  body.addColorStop(0, '#fff3cf');
  body.addColorStop(0.6, '#ffb45e');
  body.addColorStop(1, '#d96f26');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(x, y, 9.5, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(140,64,22,0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(x, y, 5, 12, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#6e3413';
  ctx.fillRect(x - 4, y + 11, 8, 3.4);
}

/**
 * Draw the plane centred at (cx, cy). size scales the whole aircraft;
 * world supplies bank, pitch, speed and hull for attitude and damage.
 */
export function drawPlane(ctx, world, t, cx = VIEW.width / 2, cy = 478, size = 1) {
  const bob = Math.sin(t * 2.1) * 3 + Math.sin(t * 5.7) * 1.2;
  const shudder = world.shake > 0 ? Math.sin(t * 47) * world.shake * 5 : 0;
  const stallShake = world.stall && world.state === 'fly' ? Math.sin(t * 31) * 2.4 : 0;
  ctx.save();
  ctx.translate(cx + world.bank * 34 + shudder, cy - world.pitch * 30 + bob + stallShake);
  ctx.rotate(world.bank * 0.40);
  ctx.scale(size, size * (1 - Math.abs(world.pitch) * 0.05));

  // Propeller disc, a translucent amber blur ahead of the nose.
  const prop = ctx.createRadialGradient(0, -116, 4, 0, -116, 74);
  prop.addColorStop(0, 'rgba(255,224,170,0.10)');
  prop.addColorStop(0.78, 'rgba(255,205,140,0.16)');
  prop.addColorStop(0.94, 'rgba(255,190,110,0.34)');
  prop.addColorStop(1, 'rgba(255,180,100,0)');
  ctx.fillStyle = prop;
  ctx.beginPath(); ctx.ellipse(0, -116, 76, 30, 0, 0, Math.PI * 2); ctx.fill();
  const bladeA = t * (14 + world.throttle * 30);
  ctx.strokeStyle = 'rgba(90,52,26,0.55)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeA) * -68, -116 + Math.sin(bladeA) * -26);
  ctx.lineTo(Math.cos(bladeA) * 68, -116 + Math.sin(bladeA) * 26);
  ctx.stroke();

  // Lower wing first, then the fuselage over it, then the upper wing.
  wing(ctx, 374, 36, 28, 13, ['#d98a4a', '#b84a32', '#7e2a24'], 'rgba(90,30,24,0.8)');
  roundel(ctx, -150, 34, 15);
  roundel(ctx, 150, 34, 15);

  // Fuselage: a tapered teardrop from engine cowling to tail.
  const fuse = ctx.createLinearGradient(-30, 0, 30, 0);
  fuse.addColorStop(0, '#6e241f');
  fuse.addColorStop(0.32, '#b84a32');
  fuse.addColorStop(0.5, '#e08a52');
  fuse.addColorStop(0.68, '#b84a32');
  fuse.addColorStop(1, '#5f1f1c');
  ctx.fillStyle = fuse;
  ctx.beginPath();
  ctx.moveTo(0, -124);
  ctx.quadraticCurveTo(30, -116, 32, -72);
  ctx.quadraticCurveTo(31, -16, 18, 46);
  ctx.quadraticCurveTo(11, 82, 6, 112);
  ctx.lineTo(-6, 112);
  ctx.quadraticCurveTo(-11, 82, -17, 42);
  ctx.quadraticCurveTo(-31, -16, -32, -72);
  ctx.quadraticCurveTo(-30, -116, 0, -124);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,24,20,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cream cheatline down the spine.
  ctx.strokeStyle = 'rgba(255,238,200,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.quadraticCurveTo(3, -30, 1, 44);
  ctx.quadraticCurveTo(0, 80, 0, 108);
  ctx.stroke();
  // Engine cowling and exhaust stubs.
  ctx.fillStyle = '#4a2c20';
  ctx.beginPath(); ctx.ellipse(0, -110, 22, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c9862e';
  ctx.beginPath(); ctx.arc(0, -116, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,30,0.9)';
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 24, -82);
    ctx.quadraticCurveTo(side * 34, -70, side * 32, -56);
    ctx.stroke();
  }

  // Cockpit, pilot, and the famous scarf.
  ctx.fillStyle = '#2c1a16';
  ctx.beginPath(); ctx.ellipse(0, -4, 18, 25, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5a30';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, -4, 18, 25, 0, 0, Math.PI * 2); ctx.stroke();
  const scarfWave = Math.sin(t * 9) * 7;
  ctx.strokeStyle = '#e8b64c';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, 4);
  ctx.quadraticCurveTo(28 + scarfWave, 26, 20 + scarfWave * 1.6, 56);
  ctx.quadraticCurveTo(16 + scarfWave, 72, 26 + scarfWave * 1.4, 88);
  ctx.stroke();
  ctx.strokeStyle = '#c9862e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(4, 4);
  ctx.quadraticCurveTo(28 + scarfWave, 26, 20 + scarfWave * 1.6, 56);
  ctx.stroke();
  // Head with leather cap and goggles pushed up.
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(0, -8, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6e4026';
  ctx.beginPath(); ctx.arc(0, -11, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(-12, -13, 24, 4);
  ctx.strokeStyle = '#3a2a1c';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(-5.5, -14, 4.4, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(5.5, -14, 4.4, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(190,225,240,0.75)';
  ctx.beginPath(); ctx.arc(-5.5, -14, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5.5, -14, 3.4, 0, Math.PI * 2); ctx.fill();
  // Shoulders in a flying jacket.
  ctx.fillStyle = '#7a4a2a';
  ctx.beginPath(); ctx.ellipse(0, 10, 16, 10, 0, 0, Math.PI * 2); ctx.fill();

  // Upper wing on its cabane, the widest and brightest surface.
  wing(ctx, 432, 40, -66, 16, ['#e89a52', '#c2502f', '#8a2f24'], 'rgba(90,30,24,0.85)');
  roundel(ctx, -178, -56, 16);
  roundel(ctx, 178, -56, 16);
  // Aileron hinge lines.
  ctx.strokeStyle = 'rgba(90,30,24,0.55)';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 120, -34 + Math.abs(side) * 4);
    ctx.lineTo(side * 208, -22);
    ctx.stroke();
  }
  // Struts and rigging wires between the wings.
  ctx.strokeStyle = 'rgba(74,44,26,0.95)';
  ctx.lineWidth = 4.4;
  for (const side of [-1, 1]) {
    for (const fx of [58, 132]) {
      ctx.beginPath();
      ctx.moveTo(side * fx, -30 + fx * 0.05);
      ctx.lineTo(side * (fx - 8), 2 + fx * 0.04);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(40,26,30,0.5)';
  ctx.lineWidth = 1.1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 58, -27); ctx.lineTo(side * 124, 7);
    ctx.moveTo(side * 132, -23); ctx.lineTo(side * 50, 4);
    ctx.moveTo(side * 20, -66); ctx.lineTo(side * 58, -28);
    ctx.stroke();
  }
  // Cabane struts to the fuselage.
  ctx.strokeStyle = 'rgba(74,44,26,0.95)';
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, -58); ctx.lineTo(side * 34, -36);
    ctx.stroke();
  }

  // Tailplane and striped rudder, closest to the camera.
  wing(ctx, 196, 38, 104, 9, ['#d98a4a', '#b84a32', '#7e2a24'], 'rgba(90,30,24,0.8)');
  ctx.fillStyle = '#a62b2b';
  ctx.beginPath();
  ctx.moveTo(0, 66);
  ctx.quadraticCurveTo(13, 82, 11, 112);
  ctx.lineTo(-11, 112);
  ctx.quadraticCurveTo(-13, 82, 0, 66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f3e3c2';
  ctx.fillRect(-10, 92, 20, 6);
  ctx.fillRect(-9, 104, 18, 5);
  roundel(ctx, 0, 82, 8);

  // Lanterns at the upper wingtips, the valley's signature.
  wingtipLantern(ctx, -220, -42, t, -1);
  wingtipLantern(ctx, 220, -42, t, 1);

  // Damage: smoke-dark scorch and a torn patch as the hull fails.
  if (world.hull < 62) {
    ctx.fillStyle = 'rgba(35,26,30,0.5)';
    ctx.beginPath(); ctx.ellipse(96, -44, 34, 13, 0.15, 0, Math.PI * 2); ctx.fill();
  }
  if (world.hull < 34) {
    ctx.fillStyle = 'rgba(30,22,28,0.62)';
    ctx.beginPath(); ctx.ellipse(-128, 22, 40, 14, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(240,220,190,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-150, 14); ctx.lineTo(-118, 30); ctx.lineTo(-104, 16);
    ctx.stroke();
  }
  ctx.restore();
}

/** The plane's soft shadow racing over the fields below. */
export function drawPlaneShadow(ctx, world, t) {
  const horizon = 318 - world.pitch * 40 - (world.alt - 118) * 0.20;
  const groundY = horizon + world.alt * 0.55 * (640 / 95);
  const y = Math.min(712, groundY);
  const spread = Math.max(0.25, 1 - world.alt / 340);
  ctx.save();
  ctx.translate(VIEW.width / 2 + world.bank * 20, y);
  ctx.rotate(world.bank * 0.3);
  ctx.fillStyle = `rgba(14,20,26,${0.30 * spread})`;
  ctx.beginPath(); ctx.ellipse(0, 0, 190 * spread + 40, 17 * spread + 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 4, 26 * spread + 8, 34 * spread + 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  void t;
}
