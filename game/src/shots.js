// Screenshot scenes behind ?shot=cover|title|night|landing. Each one
// flies the real simulation with a simple autopilot to a chosen moment
// — mid-valley at golden hour, the title, lantern night, and short
// final over the runway lights — so every frame is the game itself.
import { STEP } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_END } from './render.js';

/**
 * Autopilot: steer for the next ring (or the runway), ease the
 * throttle for the phase of flight, and keep clear of the floor.
 */
function autopilot(world, targetDist) {
  const ring = world.nextRing();
  let tx = 0;
  let talt = 118;
  if (ring && world.dist < 9000) {
    tx = ring.x;
    talt = ring.alt;
  } else if (world.dist >= 8600) {
    tx = 0;
    // A gentle glide slope onto the strip.
    talt = Math.max(0, (9780 - world.dist) * 0.08);
  }
  const bank = Math.max(-1, Math.min(1, (tx - world.x) / 34 - world.bank * 0.35));
  const pitch = Math.max(-1, Math.min(1, (talt - world.alt) / 42));
  let throttleDelta = 0;
  const wantThrottle = world.dist > 8800 ? 0.34 : 0.72;
  if (world.throttle < wantThrottle - 0.03) throttleDelta = 1;
  else if (world.throttle > wantThrottle + 0.03) throttleDelta = -1;
  void targetDist;
  return { bank, pitch, throttleDelta };
}

/** Frame the next ring dead ahead, `ahead` metres out, slightly low-left. */
function frameRing(world, ahead) {
  const ring = world.nextRing();
  if (!ring) return;
  world.dist = ring.dist - ahead;
  world.x = ring.x - 14;
  world.alt = Math.max(52, ring.alt + 6);
  world.speed = 58;
  world.throttle = 0.72;
}

function flyTo(world, targetDist, maxSeconds = 420) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, autopilot(world, targetDist));
    if (world.dist >= targetDist || world.state !== 'fly') break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * The cover is the richest honest frame: banked through the dusk
 * valley, a ring ahead, lanterns strung along the way.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    // Idle on the title: a slow drift so the valley lives behind it.
    flyTo(world, 640);
    world.bank = 0.32;
    world.pitch = 0.12;
    world.say('');
    world.messageT = 0;
    return { screen: SCREEN_TITLE, t: 14.2 };
  }
  if (name === 'night') {
    flyTo(world, 7350);
    frameRing(world, 300);
    world.bank = -0.42;
    world.pitch = 0.18;
    world.say('Leg III · Lantern Night');
    return { screen: SCREEN_PLAY, t: 96.5 };
  }
  if (name === 'landing') {
    flyTo(world, 9280);
    // Short final: low, slow, lined up on the lamps.
    world.dist = 9435;
    world.x = 3;
    world.alt = 27;
    world.speed = 39;
    world.throttle = 0.32;
    world.bank = 0.06;
    world.pitch = -0.14;
    world.say('Final approach — slow and gentle');
    return { screen: SCREEN_PLAY, t: 151.8 };
  }
  if (name === 'end') {
    flyTo(world, 10300);
    if (world.state === 'fly') {
      // The autopilot overshot; settle her on the strip for the frame.
      world.state = 'landed';
      world.touchdown = { gentle: true, speed: 41, off: 4 };
    }
    return { screen: SCREEN_END, t: 168.4 };
  }
  // cover (default): golden hour, mid-bank, ring and lanterns ahead.
  flyTo(world, 1980);
  frameRing(world, 270);
  world.bank = 0.46;
  world.pitch = 0.22;
  world.say('Through the ring! +250');
  return { screen: SCREEN_PLAY, t: 37.6 };
}
