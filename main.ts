// Double Lantern — hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/: plain HTML/CSS/JS that
// runs offline in desktop Chrome with no build step. This entrypoint is
// only the courier — it copies game/ and screenshots/ into /output (or
// MAKEFUN_OUTPUT_DIR when running outside the grader) and writes
// dossier.json with the vendored make.fun library, which is the summary
// the judge reads.
//
// Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const ENTRY_NAME = "Double Lantern — Spot the Difference";
const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

// Caps handed to the dossier builder: a modest text budget, at most four
// screenshots of 256 KiB each, and game/ kept small enough to share the
// output folder's entry and size limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
  console.log(`${ENTRY_NAME}: game + screenshots copied, dossier.json written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`${ENTRY_NAME}: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
