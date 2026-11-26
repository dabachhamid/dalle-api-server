# Desert Falcon V2 — Operation Sandstorm

An original run-and-gun arcade game for desktop and mobile browsers.
Pure HTML5 Canvas + JavaScript, no build step and no network access needed.

## Play
* **Offline / local:** open `index.html` directly in a browser (works from `file://`).
* **Hosted:** serve the folder with any static server (`python3 -m http.server`) — a service worker
  then caches everything so the game also runs offline and can be installed as an app (PWA).

## Controls
| Action | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Move / aim up / crouch | ← → ↑ ↓ or WASD | left-half joystick | stick / D-pad |
| Jump (↓+jump drops through bridges) | Space / K / Z | JUMP | A |
| Fire | J / X / Enter | FIRE | X / RT |
| Grenade (walker: cannon) | L / C | 💣 | B / LT |
| Ride / leave the Walker mech | E / F | ⚙ (appears near a mech) | Y |
| Pause / mute | P or Esc / M | ❚❚ button | Start |

## Contents
* 4 playable heroes (Raven, Luna, Nova, Titan) with their own weapons and perks.
* 4 connected missions: Dune Ruins, Canyon Bridges (jungle oasis + caves), Fortress Road, Sunset Citadel.
* 11 enemy types, a rideable Walker mech, weapon crates and 4 bosses.
* Multi-layer parallax, cartoon explosions, screen shake, combo scoring, 3 difficulties, checkpoints.

## Project layout
```
index.html            game shell, menus, touch UI
js/assets-meta.js     generated sprite/background metadata
js/audio.js           procedural WebAudio SFX + music
js/core.js            canvas, asset loader, input (keyboard/touch/gamepad)
js/level.js           mission layouts
js/game.js            player, weapons, enemies, bosses, physics
js/render.js          parallax, terrain, sprites, effects, HUD
js/main.js            game flow and UI
assets/               sprite sheets, cut-out sprites, parallax layers, UI art (webp)
tools/                asset pipeline (Python) — rebuilds every asset from tools/src
tests/                Playwright play-tests
```

## Rebuilding assets
Requires Python 3 with `rembg`, `onnxruntime`, `opencv-python-headless`, `scipy`, `Pillow`:
```
tools/build_all.sh
```

## Tests
```
python3 -m http.server 8765 &
node tests/playtest.js http://localhost:8765/index.html /tmp/shots        # menus + all 4 stages + bosses
node tests/fullrun.js  http://localhost:8765/index.html /tmp/run          # bot plays every mission to the end
node tests/mobile.js   http://localhost:8765/index.html /tmp/mobile       # phone landscape/portrait + touch
```
