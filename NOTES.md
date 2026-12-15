# Double Lantern — build notes

Entry for make.fun `best-spot-the-difference-game-20261215-0400` ($100).
The game is static files under `game/` — no build step, fully offline,
zero external assets: all art is canvas paths and gradients, all sound is
WebAudio synthesis.

## The core trick

Each of the six scenes is a **single draw function** parameterised by a set
of difference ids. The ORIGINAL panel calls it with the empty set, the TWIN
with every id switched on. Since both panels execute identical code, the
pair is guaranteed identical everywhere except the 7–9 planted changes —
there is no way for the two pictures to drift apart by accident. Hotspot
coordinates live in a table beside each scene, sized generously (r 26–46
on a 560×400 stage) so clicks feel fair.

Difference types are mixed in every scene so players cannot settle into one
search strategy:

- **Colour swaps** — boat flag, sail stripe, awnings, tent, backpack,
  planet ring, telescope, bicycle, post box, coral, jellyfish.
- **Vanishings** — dock cat, bookshop cat, guitar, satellite dish,
  treasure gold, bunting flag, bread loaf, cake tier.
- **Additions** — extra gull, lantern, barrel, mushroom, comet,
  constellation star, purple fish, sign star, crab party hat, clam pearl.
- **State flips** — lighthouse beam out, windows going dark, clock hands
  moved, moon crescent/flipped, owl eyes shut, dome shutter closed,
  street lamp lit at noon, clownfish stripes gone, turtle spots moved.

## Tuning

- 150–180 seconds per scene against 7–9 differences: relaxed for the first
  half, tense for the last two, which is where hints get spent.
- Find = 150 + 25 × streak; miss = −50 pts, −5 s, streak reset; hint
  (3/scene) = −75 pts, −10 s, golden ring shrinking onto the spot over 3 s;
  clear bonus = 5 pts per second left. Score never drops below the value
  it had when the scene started, so restarting is never punished twice.
- Stars: 3 = no misses, no hints; 2 = ≤2 misses and ≤1 hint; else 1.
- The header counter (`Found x / y` + big `N differences remaining`) is
  always on screen and turns pink at two remaining — the state of the hunt
  reads at a glance, including in screenshots.

## Feel and access

Found spots ring green with a check badge on **both** panels, with sparkle
bursts and floating `+pts`; misses get a red ✕, a panel shake and a low
buzz. Streak chimes climb a pentatonic scale; the last ten seconds tick
with a pulsing timer. Keyboard play is first-class: arrows move a real
1.8× magnifier lens (the scene is redrawn zoomed inside the lens), Tab
switches panels, Enter marks, H/P/R/M cover hint/pause/restart/mute, and
an aria-live status line narrates every find by name ("Found: the crab
found a party hat. 4 to go."). Ambient animation — water shimmer, star
twinkle, fireflies, bubbles, campfire flicker — is decorative only and
never moves or hides a difference.

## Screenshots

`?shot=cover|observatory|reef|win` stages fixed, photogenic states with
the timer frozen: harbor mid-game with 3 ringed and 6 remaining,
observatory with a live golden hint ring, reef with 4 ringed, and the
campaign-complete card. Captured headless at 1280×800, each under 256 KiB.

## Files

`game/src/scenes.js` (drawing kit + six scenes + difference tables) ·
`main.js` (shell, input, HUD, overlays, screenshot staging) ·
`audio.js` (synth) · `style.css` · `index.html`.
`main.ts` hands in via `vendor/makefun-game.ts`.
