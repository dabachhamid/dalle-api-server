# Desert Falcon V3 — Operation Sandstorm

Original run-and-gun arcade game for desktop and mobile browsers. HTML5 Canvas + plain JavaScript,
no build step, no network needed (works from `file://`; a service worker caches everything when hosted).

## Play
* Open `index.html` directly, or serve the folder (`python3 -m http.server`) to get offline/PWA support.

## Controls
| Action | Keyboard | Touch | Gamepad |
|---|---|---|---|
| Move / aim up / crouch-crawl | ← → ↑ ↓ or WASD | floating joystick (left half) | stick / D-pad |
| Jump (↓ + jump drops through bridges) | Space / K / Z | JUMP | A |
| Fire | J / X / Enter | FIRE | X / RT |
| Grenade (walker: cannon) | L / C | 💣 | B / LT |
| Ride / leave the Walker | E / F | ⚙ (shown near a walker) | Y |
| Pause / mute | P, Esc / M | ❚❚ | Start |

Touch buttons support several fingers at once and sliding a finger from one button to another.

## What is new in V3
* **Skeletal animation.** Heroes are 13-bone cut-out rigs built from the original art (torso, head, scarf, two-segment arms, thigh/shin/foot per leg).
  Legs use 2-bone IK with planted feet (no foot sliding); the gun arm aims exactly where shots go.
  States: idle/breathing, run (speed-matched stride), skid stop, jump/rise, fall, land squash, crouch, crawl, shoot (standing/running/jumping), aim up, hurt, death, victory.
* **Rigged enemies.** Soldiers walk with IK legs and have telegraphed attacks; the sword arm, grenade arm, dog legs/head, parachute canopy,
  walker legs + gatling, jeep wheels + turret, and the tank's rocket pod all move independently.
  Every enemy goes through idle → alert ("!") → engage → wind-up (glint) → attack → recover / retreat, plus hurt and death.
* **Designed missions.** Each of the 4 missions has: arrival, light skirmish, a new enemy introduced alone, rest stops with supplies,
  checkpoint flags, a locked ambush arena with waves entering from the screen edges, a pre-boss supply stop, and the boss.
  An attack-token system limits how many enemies attack at once.
* **Physics/camera/input fixes, mobile improvements, versioned service worker** — see `REPORT.md`.

## Layout
```
index.html          shell, menus, touch UI
js/rig-data.js      generated rig metadata (bones, joints, atlas rects)
js/rig.js           HeroRig (IK skeleton + state poses) and PartRig (enemy/vehicle rigs)
js/anim.js          enemy & vehicle poses for every AI state
js/game.js          player, weapons, enemy AI, bosses, encounters, camera, physics
js/level.js         mission layouts (beats, fights, checkpoints, supplies)
js/render.js        parallax, terrain, actors, effects, HUD
js/core.js / main.js / audio.js   canvas+assets+input / flow+UI / procedural audio
assets/rig/         rig part atlases (webp)       assets/bg, assets/sprites, assets/ui
tools/              asset pipeline (Python) — tools/build_all.sh rebuilds everything from tools/src
tests/              Playwright tests (see REPORT.md)
docs/               screenshots, videos, test results
```

## Tests
```
python3 -m http.server 8766 &
node tests/bot.js    http://localhost:8766/index.html /tmp/bot raven      # real play, no god mode, all 4 missions
node tests/mobile.js http://localhost:8766/index.html /tmp/mobile           # touch / multi-touch / rotate / pause
node tests/smoke.js  http://localhost:8766/index.html /tmp/smoke
open tests/rig-preview.html (via the server)                                # every animation of every hero
```
