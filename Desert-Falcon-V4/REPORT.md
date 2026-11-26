# Desert Falcon V4 — report

Built on **your uploaded `desert-falcon-original-v3.zip`** (your characters and art). Nothing was redrawn or replaced: every
animated part is cut from your painted PNGs.

## 1. Skeletal cut-out animation (no new art)
`tools/extract.py` pulls each painted character out of your atlases (`tools/orig/`) into `tools/src/`.
`tools/build_rig.py` splits it into parts using alpha masks: nearest-bone assignment plus hand-drawn part polygons
(`tools/rigs/*.json`) and covered joints. It then exports part atlases (`assets/rig/*.webp`) and pivots (`js/rig-data.js`).

| Character | Parts | Animated in code |
|---|---|---|
| Raven, Luna, Nova, Titan | head, torso, (scarf), near upper arm, weapon + forearms, far upper arm, thighs, shins, feet | breathing idle; run cycle (2-bone leg IK, planted feet, gun bob); skid; jump / fall / land squash; crouch + crawl; shoot recoil; aim up, diagonal up, diagonal down, straight down; hurt flash + knock-back; death fall; victory |
| Sword, rifle, bazooka, shield soldiers | torso, weapon/sword/shield arm, thighs, shins | walk cycle with IK legs, alert, wind-up, attack (slash / recoil kick / shield bash), recover, hurt, death fall |
| Grenadier | torso, throwing arm, legs | wind-up, over-the-top throw, recover |
| Robot dog | body, head, front legs, hind legs | gallop, leap, sniff / bark |
| Walker mech (player + crimson enemies + Warlord boss) | hull, gatling, front leg (2 parts), back leg (2 parts) | stomping walk, gatling tracks the player |
| Jeep | body, turret, both wheels | wheels spin with distance travelled, turret aims, recoil |
| Tank boss | hull, turret | turret raises for the salvo, cannon kick |
| Helicopter / Gunship boss | hull, spinning tail fan, chin gatling (+ code-drawn main rotor) | nose dips when flying forward, gun tracks the player |
| General boss | body, head, cannon arm | cannon arm aims and recoils, head turns and shouts |
| Paratrooper / jet trooper | canopy + soldier / body + legs | sway, legs trail |

Preview of every hero move: `tests/rig-preview.html`, plus `docs/videos/hero-animations.mp4` and `docs/videos/gameplay-moves.mp4`.

## 2. Crouch
Crouch with **Down / S** on the keyboard or the new **▼ DUCK** touch button.
- The crouched hurtbox is 58 px tall instead of 140, so rifle and bazooka shots pass over the hero.
- The hero can keep firing while crouched.
- Tested for all 4 heroes: 0 hits taken while crouched. A standing control run in the same situation does get hit.

## 3. Aiming at short enemies
- New aim directions: up+forward fires diagonally up; in the air, down fires straight down and down+forward fires diagonally down.
- Forgiving aim in every direction: a shot bends up to 0.45 rad toward an enemy whose body is close to the aim line.
- Tested for all 4 heroes against robot dogs: standing, crouching, jump + straight down and jump + diagonal down all kill the dog.

## 4. Hitboxes match each sprite
`build_rig.py` measures every sprite's painted body: the central 84% of opaque columns, from the top of the art to the feet.
`fitHitboxes()` scales that to the on-screen size, including the horizontal offset.
- For paratroopers only the soldier counts, not the canopy.
- The General's box follows his drawn position behind the parapet.
- Open the game with `?hitboxes` to see them (`docs/screenshots/enemy-states-and-hitboxes.jpg`, `bosses-with-hitboxes.jpg`).

## 5. Mobile
- Controls: joystick, plus FIRE / JUMP / ▼ DUCK / 💣 / ⚙ buttons.
- Several buttons work at once, and a finger can slide from one button to another.
- If the phone cancels the touch, every control is released.
- No scroll or zoom during play.

Lag:
- Adaptive resolution now steps down after 1 slow second on phones (was 2).
- Two helicopter/general full-image sprites are no longer loaded.

## 6. Bugs found in the browser and fixed
1. `sw.js` was missing from the zip: a 404 on every load, and offline mode didn't work. It is now generated with a versioned cache.
2. A dog could get pinned behind a crate. Crates block bullets, so it couldn't be shot, and it killed the respawning hero over and over. Dogs now leap over obstacles.
3. A respawn could land on a melee enemy. Nearby ground enemies are now pushed back and hold off briefly.
4. A jet trooper could hover off-screen when the player stood at the edge of a locked ambush area, so the wave never ended (soft-lock). Its hover point is now clamped inside the view. As a safety net, any wave enemy that stays off-screen for 4 s is brought back.
5. The helicopter pitched nose-up when flying forward.
6. Bosses washed out under constant fire. The hit flash is now lighter on bosses.

## 7. Test results (Playwright + Chromium) — `docs/test-results/`

| Test | Result |
|---|---|
| Real play, **no god mode**, normal damage, 4 heroes × 4 missions chained through "NEXT MISSION" | **16/16 missions cleared**, 0 JS errors. Titan's mission 3 was cleared on a re-run after the bot learned to jump and aim down at enemies below a ledge (first run: stuck, not a game error). |
| `mechanics.js` — crouch dodge, short targets, all aim directions, all 4 heroes | 29/29 PASS |
| `mobile.js` — Pixel 7 / iPhone 13: move, fire, jump, DUCK, grenade, multi-touch, slide, touchcancel, no scroll/zoom, pause in background, rotate prompt | 20/20 PASS |
| `perf.js` desktop | 59–60 FPS on all missions |
| `perf.js` phone with CPU slowed ×4 | 52–57 FPS on average, 43 minimum |
| Opening `index.html` directly from disk (offline) | works, 0 errors |

## 8. Known limitations
- Each character has one painted pose. Parts that were hidden in the painting don't exist, so the far arm and a few overlaps show small seams in extreme poses. The run cycle is made by moving those pieces, not by new frames.
- The helicopter's main rotor is drawn in code, because the art has none.
- The General's legs are hidden behind the parapet, as before.
- Tested in Chromium only, emulating Android and iPhone. Safari / WebKit and real devices were not tested.
- Difficulty was checked with a bot, so a human pass is still worth doing.
