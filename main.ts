// Lanternfall: a card duel that plays offline in a desktop browser from the static files in game/.
// This program hands the game in: it copies game/ and screenshots/ to the output folder and writes
// dossier.json, the summary the judge reads, with the kit's vendored library.
//
//   node serve.ts                              play it at http://localhost:8080
//   MAKEFUN_OUTPUT_DIR=out node main.ts        build the hand-in folder locally

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text of 160 KiB, at most 4 screenshots of 256 KiB, game/ within 993 entries and 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy a folder of the repository into the output; copies keep the repository's read-only modes, so make them writable. */
function copyFolder(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) return;
  cpSync(from, join(out, name), { recursive: true });
  makeWritable(join(out, name));
}

function makeWritable(path: string): void {
  chmodSync(path, statSync(path).isDirectory() ? 0o755 : 0o644);
  if (!statSync(path).isDirectory()) return;
  for (const entry of readdirSync(path)) makeWritable(join(path, entry));
}

mkdirSync(out, { recursive: true });
copyFolder('game');
mkdirSync(join(out, 'screenshots'), { recursive: true });
copyFolder('screenshots');

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Lanternfall handed in: game/, screenshots/ and dossier.json are in ' + out);
} catch (error) {
  console.error('dossier refused: ' + (error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
}
