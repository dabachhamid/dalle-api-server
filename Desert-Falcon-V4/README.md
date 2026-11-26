# Desert Falcon V4 — Rigged Characters

Run-and-gun browser game (HTML5 canvas, vanilla JS). Open `index.html` (works offline; served over http it also
installs a service worker for offline play).

## What changed from the uploaded version
* **Skeletal cut-out animation for every character** — the painted art is split into parts with alpha masks
  (no new art): heroes = head, torso, scarf, upper arms, weapon+forearms, thighs, shins, feet;
  soldiers = torso, weapon/sword/shield arm, thighs, shins; dog = body, head, front legs, hind legs;
  walker mechs = hull, gatling, both legs (upper+lower); jeep = body, turret, two wheels; tank = hull, turret;
  helicopters = hull, tail fan, chin gatling (+ code-drawn main rotor); general = body, head, cannon arm; para = canopy, soldier.
  Animated in code: breathing idle, run cycle with leg IK (feet don't slide) and gun bob, jump/fall/land, crouch and crawl,
  shoot recoil, aim up/diagonal/down, hurt flash + recoil, death fall, victory.
* **Crouch** — Down / S, or the ▼ DUCK touch button. Crouched hurtbox is 58 px (standing 140), so rifle and rocket fire passes over.
  You can shoot while crouched.
* **Aiming** — up, up+forward (diagonal), and in the air down / down+forward. Shots bend toward a target whose body is close to
  the aim line, so dogs and crouched soldiers are hittable.
* **Hitboxes measured from each sprite's real painted body** (`tools/build_rig.py` writes `hb` per rig; `fitHitboxes()` scales it).
  Add `?hitboxes` to the URL to see them.
* **Mobile** — joystick + FIRE / JUMP / ▼ DUCK / 💣 / ⚙ (multi-touch, slide between buttons); faster adaptive resolution on phones.
* Fixes: missing `sw.js` (404), dogs pinned behind crates, respawns landing on melee enemies, helicopter pitch.

## Rebuilding the rigs
```
cd tools
python3 extract.py     # one-off: pulls the painted characters out of orig/ (your uploaded atlases) into src/
python3 build_rig.py   # rigs/*.json (joints + part polygons) -> assets/rig/*.webp atlases + js/rig-data.js
python3 build_sw.py    # offline cache list
```
Needs Python 3 with numpy, opencv-python-headless, Pillow.

## Tests (Playwright)
```
python3 -m http.server 8768 &
node tests/mechanics.js http://localhost:8768/index.html /tmp/m   # crouch dodge, short targets, aim directions (4 heroes)
node tests/mobile.js    http://localhost:8768/index.html /tmp/mob # touch: move, fire, jump, duck, grenade, multi-touch
node tests/bot.js       http://localhost:8768/index.html /tmp/bot raven   # real play, no god mode, all 4 missions
node tests/perf.js      http://localhost:8768/index.html 4        # FPS with 4x CPU throttle (phone)
open tests/rig-preview.html?states=idle,run,crouch,jump,aimup,dead  # every hero animation
```
