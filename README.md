# Double Lantern — Spot the Difference

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/zimingwang290-design/spot-difference-game/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/zimingwang290-design/spot-difference-game/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

Two lanterns, two pictures, one sharp eye. **Double Lantern** is a complete
spot-the-difference game that runs offline in a desktop browser from static
files — no build step, no network requests, no external assets. Every
picture is drawn procedurally on canvas and every sound is synthesized with
WebAudio.

## Play

Open `game/index.html` in Chrome (or serve the folder with any static HTTP
server). The **ORIGINAL** and its **TWIN** sit side by side; click each
difference in either picture before the lantern timer burns down. The header
always shows how many you have found and how many are still hiding.

- **6 scenes, 51 differences** — Harbor Dawn (9), Market Morning (9),
  Forest Camp (7), Observatory Night (9), Bakery Street (9) and Coral Reef
  (8). Each scene is drawn twice from the same code with the twin's changes
  switched on: a lighthouse beam goes out, a pigeon gains a top hat, the
  moon turns crescent, a clownfish loses its stripes, a crab finds a party
  hat…
- **Scoring** — 150 points per find, +25 for each step of your streak.
  A wrong click costs 50 points and 5 seconds and breaks the streak;
  clearing a scene banks 5 points per second left on the clock.
  Each scene earns 1–3 stars — three means no misses and no hints.
- **Hints** — 3 per scene. A shrinking golden ring lights one hiding spot
  for 3 seconds, at −75 points and −10 seconds.
- **Progression** — scenes unlock in order, finished scenes can be replayed
  for stars, and progress is remembered between visits.
- **Controls** — click either panel with the mouse, or play by keyboard:
  arrow keys move a real 1.8× magnifier lens, `Tab` switches picture,
  `Enter` marks, `H` hint, `P`/`Esc` pause, `R` restart, `M` mute.
- **Feel** — found differences ring green with a check badge on *both*
  pictures at once, sparkle bursts and floating score text, a red ✕ and a
  shake on a miss, streak chimes that climb the pentatonic scale, and a
  pulsing, ticking timer in the last ten seconds. Gentle animation (water
  shimmer, twinkling stars, rising bubbles, fireflies) never moves a
  difference.

## Layout

- `game/index.html` + `game/src/` — `scenes.js` (the six procedural scenes
  and their difference tables), `main.js` (state, input, HUD, overlays),
  `audio.js` (WebAudio synth), `style.css`.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to
  `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via
  `vendor/makefun-game.ts`.
- `screenshots/` + `shots.json` — real renders of the `?shot=cover`,
  `?shot=observatory`, `?shot=reef` and `?shot=win` staged states.
- `NOTES.md` — design notes. MIT licensed (see `LICENSE`).
