// The flight itself: a little biplane threading a winding valley.
// Coordinates: dist = metres flown along the valley, x = metres left(-) /
// right(+) of the valley centreline, alt = metres above the floor.
// The centreline curves, so the world the renderer draws bends with it.
import { COURSE, PLANE, SCORE } from './config.js';
import { makeRandom } from './random.js';

export const EV_RING = 1;
export const EV_LANTERN = 2;
export const EV_HIT = 4;
export const EV_NEAR = 8;
export const EV_LAND = 16;
export const EV_CRASH = 32;
export const EV_LEG = 64;

/** Where the valley centreline sits, in metres, at a given distance. */
export function valleyCurve(dist) {
  return Math.sin(dist * 0.00042) * 90 + Math.sin(dist * 0.00113 + 1.7) * 42;
}

function buildCourse(seed) {
  const rnd = makeRandom(seed);
  const items = [];
  // Golden rings to thread, strung along the valley, never twice at the
  // same height in a row, drifting further from centre as dusk deepens.
  let alt = 120;
  for (let d = 520; d < COURSE.length - 500; d += 330 + rnd() * 170) {
    alt = Math.max(46, Math.min(215, alt + (rnd() - 0.5) * 120));
    const spread = 26 + (d / COURSE.length) * 62;
    items.push({ kind: 'ring', dist: d, x: (rnd() - 0.5) * 2 * spread, alt, r: 17, done: false, hit: 0 });
    // A loose trail of sky lanterns curling away from most rings.
    if (rnd() < 0.82) {
      const n = 3 + Math.floor(rnd() * 3);
      const dir = rnd() < 0.5 ? -1 : 1;
      for (let i = 1; i <= n; i += 1) {
        items.push({
          kind: 'lantern', dist: d + i * 52, x: items[items.length - 1].x + dir * i * 13,
          alt: Math.max(30, Math.min(230, alt + Math.sin(i * 1.1) * 22)), r: 7, done: false, hit: 0,
        });
      }
    }
  }
  // Hazards: striped balloons drifting at ring height, rock spires
  // shouldering up from the floor, storm puffs that shove you sideways.
  for (let d = 900; d < COURSE.length - 700; d += 430 + rnd() * 380) {
    const roll = rnd();
    if (roll < 0.42) {
      items.push({ kind: 'balloon', dist: d, x: (rnd() - 0.5) * 150, alt: 70 + rnd() * 130, r: 15, done: false, hit: 0, hue: Math.floor(rnd() * 4) });
    } else if (roll < 0.78) {
      items.push({ kind: 'spire', dist: d, x: (rnd() - 0.5) * 170, alt: 0, top: 62 + rnd() * 105, r: 13, done: false, hit: 0 });
    } else {
      items.push({ kind: 'storm', dist: d, x: (rnd() - 0.5) * 130, alt: 90 + rnd() * 110, r: 30, done: false, hit: 0 });
    }
  }
  items.sort((a, b) => a.dist - b.dist);
  return items;
}

export class World {
  constructor(seed = 7) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.items = buildCourse(this.seed);
    this.dist = 0;
    this.x = 0;
    this.alt = 118;
    this.speed = PLANE.cruiseSpeed;
    this.throttle = 0.55;
    this.bank = 0;        // -1..1 roll
    this.pitch = 0;       // -1 dive .. 1 climb
    this.heading = 262;   // degrees, for the compass ribbon
    this.hull = PLANE.hull;
    this.score = 0;
    this.rings = 0;
    this.ringsTotal = this.items.filter((i) => i.kind === 'ring').length;
    this.lanterns = 0;
    this.time = 0;
    this.wind = 0;        // m/s sideways, gusting
    this.leg = 0;
    this.state = 'fly';   // fly | landed | crashed
    this.message = '';
    this.messageT = 0;
    this.shake = 0;
    this.stall = false;
    this.touchdown = null;
    this.rnd = makeRandom(this.seed * 31 + 5);
    this.gustT = 0;
    this.gustTarget = 0;
  }

  get legInfo() {
    return COURSE.legs[this.leg];
  }

  /** Darkness 0..1 and fog 0..1, easing across each leg boundary. */
  mood() {
    const legs = COURSE.legs;
    let dark = legs[legs.length - 1].dark;
    let fog = legs[legs.length - 1].fog;
    let from = 0;
    for (let i = 0; i < legs.length; i += 1) {
      if (this.dist <= legs[i].until) {
        const prev = i === 0 ? { dark: 0, fog: 0 } : legs[i - 1];
        const t = Math.min(1, Math.max(0, (this.dist - from) / 900));
        dark = prev.dark + (legs[i].dark - prev.dark) * t;
        fog = prev.fog + (legs[i].fog - prev.fog) * t;
        break;
      }
      from = legs[i].until;
    }
    if (this.dist > COURSE.length) { dark = 0.62; fog = 0.1; }
    return { dark, fog };
  }

  say(text) {
    this.message = text;
    this.messageT = 2.6;
  }

  /**
   * Advance one fixed step. input: {bank, pitch, throttleDelta} each
   * -1..1 (throttleDelta is a rate). Returns an event bitmask.
   */
  step(dt, input) {
    if (this.state !== 'fly') return 0;
    let events = 0;
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);

    // Controls ease toward the pilot's hands; the plane has weight.
    const ease = Math.min(1, dt * 3.4);
    this.bank += (input.bank - this.bank) * ease;
    this.pitch += (input.pitch - this.pitch) * Math.min(1, dt * 2.8);
    this.throttle = Math.max(0, Math.min(1, this.throttle + input.throttleDelta * dt * 0.55));

    // Airspeed: throttle pulls, climbing bleeds, diving feeds.
    const target = PLANE.minSpeed - 6 + this.throttle * (PLANE.maxSpeed - PLANE.minSpeed + 6);
    this.speed += (target - this.speed) * Math.min(1, dt * 0.55);
    this.speed -= this.pitch * dt * 7.5;
    this.speed = Math.max(14, Math.min(PLANE.maxSpeed + 14, this.speed));
    this.stall = this.speed < PLANE.minSpeed;

    // Wind gusts wander; storm puffs add their own shove when close.
    this.gustT -= dt;
    if (this.gustT <= 0) {
      this.gustT = 2.5 + this.rnd() * 4;
      this.gustTarget = (this.rnd() - 0.5) * (6 + this.leg * 5);
    }
    this.wind += (this.gustTarget - this.wind) * Math.min(1, dt * 0.5);

    const prevDist = this.dist;
    this.dist += this.speed * dt;
    this.x += (this.bank * PLANE.turnRate * (0.55 + this.speed / PLANE.maxSpeed) + this.wind) * dt;
    this.x = Math.max(-215, Math.min(215, this.x));
    this.heading = (262 + this.bank * 34 + Math.sin(this.dist * 0.00042) * 14 + 360) % 360;

    let climb = this.pitch * PLANE.climbRate * (this.speed / PLANE.cruiseSpeed);
    if (this.stall) climb -= 13; // nose drops, valley rises to meet you
    this.alt += climb * dt;
    if (this.alt > PLANE.ceiling) this.alt = PLANE.ceiling;

    // Leg changes announce themselves.
    const legNow = COURSE.legs.findIndex((l) => this.dist <= l.until);
    const legIdx = legNow === -1 ? COURSE.legs.length - 1 : legNow;
    if (legIdx !== this.leg) {
      this.leg = legIdx;
      this.say(COURSE.legs[legIdx].name);
      events |= EV_LEG;
    }

    // Everything the plane passes this step gets judged once.
    for (const item of this.items) {
      if (item.done || item.dist < prevDist || item.dist > this.dist) continue;
      const dx = this.x - item.x;
      if (item.kind === 'ring') {
        const dy = this.alt - item.alt;
        const off = Math.hypot(dx, dy);
        item.done = true;
        if (off <= item.r) {
          this.rings += 1;
          const centred = off <= item.r * 0.45;
          this.score += SCORE.ring + (centred ? SCORE.ringCentre : 0);
          item.hit = 1;
          this.say(centred ? 'Dead centre! +' + (SCORE.ring + SCORE.ringCentre) : 'Through the ring! +' + SCORE.ring);
          events |= EV_RING;
        } else if (off <= item.r + 9) {
          this.score += SCORE.nearMiss;
          this.say('So close — clipped the glow +' + SCORE.nearMiss);
          events |= EV_NEAR;
        }
      } else if (item.kind === 'lantern') {
        const dy = this.alt - item.alt;
        if (Math.hypot(dx, dy) <= item.r + 6) {
          item.done = true;
          item.hit = 1;
          this.lanterns += 1;
          this.score += SCORE.lantern;
          this.hull = Math.min(PLANE.hull, this.hull + 2);
          events |= EV_LANTERN;
        } else if (this.dist > item.dist + 30) item.done = true;
      } else if (item.kind === 'balloon') {
        const dy = this.alt - item.alt;
        if (Math.hypot(dx, dy) <= item.r + 4) {
          item.done = true;
          events |= this.hurt(16, 'Balloon canvas across the wing!');
        } else if (Math.hypot(dx, dy) <= item.r + 17) {
          this.score += SCORE.nearMiss;
          this.say('Near miss +' + SCORE.nearMiss);
          events |= EV_NEAR;
        }
      } else if (item.kind === 'spire') {
        if (Math.abs(dx) <= item.r && this.alt <= item.top) {
          item.done = true;
          events |= this.hurt(24, 'Rock spire! The wing screams.');
        } else if (Math.abs(dx) <= item.r + 14 && this.alt <= item.top + 12) {
          this.score += SCORE.nearMiss;
          this.say('Threaded the spire +' + SCORE.nearMiss);
          events |= EV_NEAR;
        }
      } else if (item.kind === 'storm') {
        const dy = this.alt - item.alt;
        if (Math.hypot(dx, dy) <= item.r) {
          item.done = true;
          this.wind += (dx >= 0 ? 1 : -1) * 15;
          this.shake = Math.max(this.shake, 0.7);
          this.say('Storm puff — hold her steady!');
          events |= EV_HIT;
        }
      }
    }

    // The ground, and the runway at the end of it.
    const onRunway = this.dist >= COURSE.length - 60 && this.dist <= COURSE.runwayEnd && Math.abs(this.x) <= 26;
    if (this.alt <= 3.2) {
      if (onRunway && this.speed <= 58 && climb > -9) {
        const gentle = Math.abs(this.x) <= 10 && this.speed <= 44;
        this.state = 'landed';
        this.alt = 2.5;
        this.touchdown = { gentle, speed: Math.round(this.speed), off: Math.round(Math.abs(this.x)) };
        this.score += SCORE.landing + (gentle ? 400 : 0) + Math.round(this.hull) * 4;
        events |= EV_LAND;
      } else if (onRunway) {
        events |= this.crash(this.speed > 58 ? 'Too fast — she porpoised off the strip.' : 'Came down too hard.');
      } else {
        events |= this.crash(this.dist >= COURSE.length ? 'Down in the fields short of the lights.' : 'The valley floor rose too soon.');
      }
    }
    if (this.dist > COURSE.runwayEnd + 500 && this.state === 'fly') {
      events |= this.crash('Past the village and into the dark hills.');
    }
    if (this.hull <= 0 && this.state === 'fly') {
      events |= this.crash('The little plane could take no more.');
    }
    return events;
  }

  hurt(amount, text) {
    this.hull -= amount;
    this.shake = 1;
    this.speed = Math.max(20, this.speed - 9);
    this.say(text);
    return EV_HIT;
  }

  crash(text) {
    this.state = 'crashed';
    this.message = text;
    this.messageT = 99;
    this.shake = 1.4;
    return EV_CRASH;
  }

  /** The next ring ahead, for the guide arrow, or null on final approach. */
  nextRing() {
    for (const item of this.items) {
      if (item.kind === 'ring' && !item.done && item.dist > this.dist) return item;
    }
    return null;
  }
}
