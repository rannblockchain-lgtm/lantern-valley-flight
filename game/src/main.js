// Lantern Valley Flight — entry point. Wires the simulation, the
// painter, controls and sound together; handles the title / play /
// end screens, pause, best score, and the deterministic ?shot= scenes
// the screenshots are taken from.
import { VIEW, STEP } from './config.js';
import {
  World, EV_RING, EV_LANTERN, EV_HIT, EV_NEAR, EV_LAND, EV_CRASH, EV_LEG,
} from './world.js';
import { Renderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_END } from './render.js';
import { project } from './paint.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { stageShot } from './shots.js';

window.addEventListener('error', (e) => {
  document.title = `error: ${e.message} @ ${e.filename}:${e.lineno}`;
});
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shotName = params.get('shot');

const world = new World(seed);
const renderer = new Renderer();
const sound = new Sound();
let screen = SCREEN_TITLE;
let paused = false;
let best = 0;
try { best = Number(localStorage.getItem('lantern-valley-best') || 0) || 0; } catch { best = 0; }
let announced = '';

function announce(text) {
  if (text && text !== announced) {
    announced = text;
    status.textContent = text;
  }
}

function startFlight() {
  sound.ensure();
  if (screen === SCREEN_TITLE || screen === SCREEN_END) {
    world.reset();
    screen = SCREEN_PLAY;
    paused = false;
    world.say('Leg I · Dusk Valley');
    announce('Takeoff. Thread the golden rings and land before dark.');
  }
}

const input = new Input(canvas, {
  onStart: startFlight,
  onRestart: () => {
    sound.ensure();
    world.reset();
    screen = SCREEN_PLAY;
    paused = false;
    world.say('Leg I · Dusk Valley');
  },
  onPause: () => {
    if (screen === SCREEN_PLAY) paused = !paused;
  },
  onMute: () => {
    sound.ensure();
    announce(sound.toggleMute() ? 'Sound muted.' : 'Sound on.');
  },
  onGesture: () => {
    sound.ensure();
    if (screen === SCREEN_TITLE) startFlight();
  },
});

function handleEvents(events) {
  if (!events) return;
  const ring = world.items.find((i) => i.kind === 'ring' && i.hit && i.dist <= world.dist);
  if (events & EV_RING) {
    sound.ring();
    const p = ring ? project(world, ring.dist + 30, ring.x, ring.alt) : null;
    renderer.burst(p ? p.x : VIEW.width / 2, p ? p.y : 360, 'rgba(255,205,110,0.95)', 34, 170);
    announce(world.message);
  }
  if (events & EV_LANTERN) {
    sound.lantern();
    renderer.burst(VIEW.width / 2, 430, 'rgba(255,190,100,0.9)', 14, 90);
  }
  if (events & EV_NEAR) { sound.near(); announce(world.message); }
  if (events & EV_HIT) { sound.hit(); announce(world.message); }
  if (events & EV_LEG) { sound.leg(); announce(world.message); }
  if (events & EV_LAND) {
    sound.land();
    renderer.burst(VIEW.width / 2, 520, 'rgba(255,220,150,0.95)', 60, 220);
    screen = SCREEN_END;
    if (world.score > best) {
      best = world.score;
      try { localStorage.setItem('lantern-valley-best', String(best)); } catch { /* private mode */ }
    }
    announce(`Landed. Score ${world.score}.`);
  }
  if (events & EV_CRASH) {
    sound.crash();
    renderer.burst(VIEW.width / 2, 540, 'rgba(200,150,120,0.9)', 44, 160);
    screen = SCREEN_END;
    if (world.score > best) {
      best = world.score;
      try { localStorage.setItem('lantern-valley-best', String(best)); } catch { /* private mode */ }
    }
    announce(`Down in the valley. Score ${world.score}.`);
  }
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * (window.devicePixelRatio || 1));
  canvas.height = Math.round(VIEW.height * scale * (window.devicePixelRatio || 1));
  canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
  canvas.style.left = `${Math.round((window.innerWidth - VIEW.width * scale) / 2)}px`;
  canvas.style.top = `${Math.round((window.innerHeight - VIEW.height * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', resize);
resize();

// Screenshot mode: stage the scene, wait for the paintings to arrive,
// then draw one exact frame and flag readiness for the capture script.
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  const drawShot = () => {
    ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
    // A few particle passes so exhaust and trails live in the frame.
    for (let i = 0; i < 12; i += 1) {
      renderer.exhaust(world);
      renderer.draw(ctx, world, screen, staged.t + i * 0.016, 0.016, { best: world.score, muted: false });
    }
    document.title = 'shot-ready';
    window.__shotReady = true;
  };
  const wait = () => {
    const p = renderer.painter;
    const loaded = p.backdrop.complete && p.backdrop.naturalWidth
      && p.floor.complete && p.floor.naturalWidth;
    if (loaded && !p.floorTile) p.buildTile();
    if (p.ready || loaded) drawShot();
    else setTimeout(wait, 60);
  };
  wait();
} else {
  let last = performance.now();
  let accumulator = 0;
  let elapsed = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    elapsed += dt;
    if (screen === SCREEN_PLAY && !paused) {
      accumulator += dt;
      const controls = input.read();
      while (accumulator >= STEP) {
        const events = world.step(STEP, controls);
        handleEvents(events);
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
      renderer.exhaust(world);
    } else if (screen === SCREEN_TITLE) {
      // The valley drifts behind the title: a slow scenic circuit.
      world.dist += dt * 16;
      world.bank = Math.sin(elapsed * 0.24) * 0.34;
      world.pitch = Math.sin(elapsed * 0.17) * 0.14;
      world.alt = 118 + Math.sin(elapsed * 0.2) * 16;
      if (world.dist > 2600) world.reset();
      renderer.exhaust(world);
    }
    sound.update(world.speed, world.throttle, screen === SCREEN_PLAY && !paused);
    ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
    renderer.draw(ctx, world, screen, elapsed, dt, { best, muted: sound.muted, paused });
  };
  requestAnimationFrame(frame);
}
