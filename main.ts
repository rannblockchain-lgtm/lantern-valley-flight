// Lantern Valley Flight, a make.fun flight-game entry (Node 22,
// standard library only). The game itself lives in game/: plain static
// files a desktop browser opens offline — a lantern-lit biplane flown
// from a chase view down a painted dusk valley, golden rings to
// thread, sky lanterns to gather, balloons, rock spires and storm
// puffs to dodge, lit brass instruments (altitude, airspeed, heading),
// and a village runway to land on before dark. This program hands the
// entry in: it copies game/ and screenshots/ (the first by name is the
// cover) to /output and writes /output/dossier.json, the summary the
// judge reads, with the vendored make.fun library.
//
// Serve game/ with any static file server, then open the page it prints.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: dossier text is shaped by text_max_bytes, the
// rest refuse an entry the scorer would refuse (more than 4 screenshots
// or one over 256 KiB; more than 993 entries in game/ or 48 MiB of game
// files, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countFiles(dir: string): number {
  return readdirSync(dir, { withFileTypes: true }).reduce(
    (sum, entry) => sum + (entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1),
    0,
  );
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const gameFiles = countFiles(join(out, 'game'));
  const shots = readdirSync(join(out, 'screenshots'))
    .filter((name) => !name.startsWith('.')).length;
  // One-line run summary, so a local run shows at a glance what was handed in.
  console.log(
    `Lantern Valley Flight: copied ${gameFiles} game files and ${shots} screenshots to ${out}; ` +
    `dossier.json is ${Buffer.byteLength(dossier)} bytes. Home before dark.`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the cap it is over, and exit 1.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
