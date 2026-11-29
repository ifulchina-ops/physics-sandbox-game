# Tumbleworks — 2D Physics Sandbox

![Best Physics Sandbox Game](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)
![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ifulchina-ops/physics-sandbox-game/rank.svg)
![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ifulchina-ops/physics-sandbox-game/reward.svg)

Entry for [Make the best physics sandbox game](https://make.fun/c/best-physics-sandbox-game-20261129-0300/) on [make.fun](https://make.fun).

Tumbleworks is an original 2D physics sandbox that runs entirely in the
browser with zero dependencies and no network: a custom verlet engine
(gravity, collisions, springs, friction, restitution) drives balls,
boxes, planks, triangles and ropes you spawn with the mouse.

## How to play

- **Click** the canvas to spawn the selected tool; **drag** any part to
  pick it up and **flick** to throw it.
- **Spring tool:** drag from one point to another to string a rope
  between them — build bridges, swings and catapults.
- **Bomb** blows everything nearby apart; **Wind** shoves the whole
  scene sideways; **Erase** removes parts.
- **Materials matter:** wood is standard, metal is heavy, rubber bounces
  high, glass shatters on hard hits.
- **Sliders:** gravity (0–2×) and bounciness change the feel live.
- **Demolition mode:** 4 levels, limited cannon shots — knock every
  block down. Score is blocks toppled vs shots used.
- **Keyboard:** B ball, X box, P plank, T triangle, S spring, W wind,
  E bomb, Space pause, `.` step, C clear, L preset, 1–4 levels.

## Structure

- `game/index.html` — page + toolbar + HUD
- `game/style.css` — workshop look
- `game/src/physics.js` — the verlet engine (particles, constraints, collisions)
- `game/src/render.js` — canvas drawing, materials, particles, effects
- `game/src/input.js` — mouse, drag-and-throw, toolbar
- `game/src/levels.js` — demolition levels + free-play presets
- `game/src/main.js` — game loop, state, scoring, screenshot staging
- `game/src/audio.js` — synthesized WebAudio sounds, no audio files
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the
  output dir and writes `dossier.json` (run with `node main.ts`,
  `MAKEFUN_OUTPUT_DIR` stands in for `/output` outside the grader)

## Play it locally

```sh
cd game && python3 -m http.server 8123
# open http://localhost:8123/
```

Screenshots in `screenshots/` are real renders of this game running in
a desktop browser: the cover shows the Level 1 tower mid-collapse, then
a ball mid-flight over the rope bridge, the spring bridge in motion,
and a bomb going off in the glass house. License: 0BSD.
