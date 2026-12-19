// Lantern Valley Flight — shared numbers. The logical stage is 1280x720;
// the canvas is scaled to the window while keeping that aspect, so the
// screenshots and a desktop window frame the valley the same way.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 120; // fixed simulation step, seconds

// The course: three legs down one valley as dusk deepens into night,
// then the village runway. Distances are metres along the valley.
export const COURSE = {
  length: 9600,          // runway threshold
  runwayEnd: 10600,
  legs: [
    { name: 'Leg I · Dusk Valley', until: 3200, dark: 0.0, fog: 0.0 },
    { name: 'Leg II · Mist Gorge', until: 6400, dark: 0.22, fog: 0.55 },
    { name: 'Leg III · Lantern Night', until: 9600, dark: 0.52, fog: 0.18 },
  ],
};

export const PLANE = {
  minSpeed: 26,          // m/s, below this she stalls and sinks
  cruiseSpeed: 52,
  maxSpeed: 86,
  climbRate: 17,         // m/s of altitude at full pitch
  turnRate: 26,          // m/s sideways at full bank
  ceiling: 260,          // metres above the valley floor
  hull: 100,
};

export const SCORE = { ring: 250, ringCentre: 150, lantern: 60, nearMiss: 40, landing: 1000 };
