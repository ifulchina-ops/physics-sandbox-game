// Tumbleworks — make.fun hand-in program (harness program/v1).
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from
// vendor/makefun-game.ts. Outside the grader MAKEFUN_OUTPUT_DIR stands
// in for /output. Node standard library only; run with `node main.ts`.
import { buildDossier } from './vendor/makefun-game.ts';
import {
  chmodSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(
  process.env.MAKEFUN_OUTPUT_DIR ?? '/output',
);

function copyTree(src, dest) {
  if (!existsSync(src)) throw new Error(`missing input: ${src}`);
  mkdirSync(dest, { recursive: true });
  let count = 0;
  for (const name of readdirSync(src)) {
    cpSync(join(src, name), join(dest, name), { recursive: true });
    count++;
  }
  return count;
}

// Recursively chmod a copied tree writable (files 0644, dirs 0755).
function makeWritable(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (lstatSync(p).isDirectory()) {
      makeWritable(p);
      chmodSync(p, 0o755);
    } else {
      chmodSync(p, 0o644);
    }
  }
}

function main() {
  // The grader copies this repository read-only (0444 files, 0555 dirs) and
  // runs the program twice into the same /output: cpSync carries those modes
  // into the copy, so a plain rmSync on the second run cannot delete the
  // read-only tree (EACCES, exit 1). Make the old tree writable first.
  if (existsSync(outDir)) makeWritable(outDir);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const gameEntries = copyTree(join(repoRoot, 'game'), join(outDir, 'game'));
  const shotEntries = copyTree(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));
  if (shotEntries < 3 || shotEntries > 4) {
    throw new Error(`expected 3 or 4 screenshots, found ${shotEntries}`);
  }
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`wrote ${outDir}: ${gameEntries} game entries, ${shotEntries} screenshots, dossier ${dossier.length} bytes`);
}

main();
