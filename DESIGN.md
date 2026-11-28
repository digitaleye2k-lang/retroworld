# Dust & Iron — Vertical Slice Design

`Dust & Iron` is an original, mouse-led tactical stealth game with a late-1980s DOS adventure-game presentation. It borrows the *feeling* of a tightly staged western heist—small squad, readable sight-lines, deliberate timing—without using the setting, cast, plot, art, or assets of any existing game.

## The demo: “The Silent Ledger”

**Goal:** cross the armed Mesa Junction yard, sabotage the telegraph, take the payroll ledger, and get every surviving hand out through the west gate.

**Map flow:**

1. **West gate approach** — a scrubby southern lane that establishes formation movement and brush hiding.
2. **Paymaster office** — a dense adobe block with cover, hard walls, and a guarded ledger route.
3. **Freight depot and switchyard** — long lanes, railcars, and overlapping rifle sight-lines.
4. **Water tower and cargo shed** — the relay sits in the eastern half of the yard, protected by patrols and an alarm call-out.
5. **West gate** — extraction becomes tense because every surviving hand must regroup at the original exit.

The map uses deliberately placed exterior walls and sight-line blockers, not procedural clutter, so the player can understand why a plan succeeds or fails.

## The crew

| Character | Role | Active ability | Tactical use |
| --- | --- | --- | --- |
| June “Quill” Mercer | Pathfinder | **Coin Toss** | Throw a brief sound lure into a guard’s patrol route. |
| Silas Rook | Long gun | **Cover Shot** | Incapacitate a visible guard at range, but adds alarm. |
| Tomás “Ox” Garza | Strongarm | **Quiet Takedown** | Incapacitate a nearby unalerted guard without raising alarm. |

Each hand has a colored hat, a readable silhouette, a unique speed, health, and a distinct control verb. Those roles support larger maps without changing the basic interface.

## Core loop

1. Start with the whole crew selected, or focus a hand with a portrait or `1–3`; use `Shift` to form a subset.
2. Click a reachable point to route the selected hands there in a loose formation; double-click to run.
3. Press `Space` to freeze time and queue a maneuver. This gives the demo the intended “think, then execute” rhythm.
4. Use `F` to arm the focused weapon or `Q` to arm the selected ability; click the map or a guard to commit it.
5. Select all hands with `A`, shift-select a subset, pan with the arrow keys, press `C` to center on the selected crew, or click the tactical minimap to navigate the expanded yard.
6. Keep out of the gold sight cones. Armed guards use rifles, pistols, or shotguns after spotting the crew; low cover can stop a round.
7. Cut the telegraph, steal the ledger, then reach the west gate with the surviving crew.

## What is implemented in this vertical slice

- Collision-safe formation movement with grid routing around buildings, props, walls, and fences.
- A scrollable yard district with a tactical minimap and eleven authored landmarks.
- Three selectable, animated heroes and nine armed patrols, with a telegraph-triggered reinforcement wave.
- Field-of-view cones that respect walls, cover, and brush; patrols can conceal themselves in authored hiding patches.
- Audio-free readable alert, weapon fire, noise-lure, close takedown, and noisy ranged takedown systems.
- Tactical pause with queued moves, skills, weapon fire, enemy fire, squad health, cover, and hard failure states.
- A three-step objective chain: cut wires, steal ledger, extract.
- Objective pickup, full-squad extraction, failure, reset, keyboard controls, responsive presentation, and entirely self-contained artwork.

## Expansion path

The next production pass would add authored multi-step objectives, inventory objects, alternate disguises, interiors, guard communication, character banter, save slots, and a map editor. The existing entity and command structure is intentionally small enough to grow into those systems.


## Shared asset libraries (use these in every new game)
- **Sound:** `assets/sfx/` + `assets/rw-sfx.js` (real gunshots, reloads, melee, footsteps, foley, cards, dice, sports, car sounds). See `assets/sfx/README.md`. Classic cartridges get recorded sounds automatically through `assets/rw-sfx-classic.js`. Trophy-locked game backgrounds live in `assets/rw-bgfx.js`.
- **Textures:** `assets/textures/` (CC0 SBS + Classic 64 packs, `index.json` catalogue). See `assets/textures/README.md`.
- **3D models:** `assets/models/` (retro nature glb, PSX cars obj, low-poly jeep glb with sand/snow/wood skins in `assets/models/jeep/`). See `assets/models/README.md`.
- **Explosions & effects:** `assets/fx/` + `assets/rw-fx.js` (11 pixel-art sprite animations: `boom-small`, `boom-pop`, `boom-spark`, `boom-fire`, `boom-cloud`, `boom-burst`, `boom-big`, `boom-huge`, `fireball`, `flash-burst`, `splash-water`). `RWFX.spawn(name,x,y,{size})`, then `RWFX.update(dt)` + `RWFX.draw(ctx)` each frame inside the world transform. Catalogue: `assets/fx/index.json`.
- **More effects (pack 3):** in `assets/fx/` via `rw-fx.js` (grid sheets supported): Brackeys pixel `pixel-blast`, `hit-big`, `hit-white`, `blood-hit`, `star-burst`, `ring-fire`, `ring-electric`, `vortex`; realistic webp flipbooks `real-explosion`, `real-smoke-blast`, `smoke-wisp`, `real-fire` (smooth, best for non-pixel games like Last Stand); Free Pixel Effects `px-weaponhit`, `px-magichit`, `px-brightfire`, `px-firespin`, `px-freeze`, `px-shield`, `px-flamelash`, `px-sunburn`, `px-felspell`, `px-magicspell` (magic/fantasy). All CC0.
- **Platformer art:** `assets/sprites/platformer/` (bakudas Generic Platformer Pack: animated hero idle/run/jump, 3 patrol slimes, eye demon, seamless `tile_ground`/`tile_platform` + end caps, clouds, trees, rocks, mushrooms, sign; full `atlas.png` with regions in `index.json`). Used by Captain Leap.
- **Dungeon art:** `assets/sprites/dungeon/` (Legacy Dungeon: 16px castle `tileset.png`, warrior princess 24-frame strip `princess.png` 96×64 cells, coin/gem spin strips, ledge, bricks, stone, banners, chests, sky backgrounds). Used by Castle Climb + Dungeon Dash.
- **RPG art:** `assets/sprites/rpg/` (Generic RPG Pack: kobold, slimes, fox, worm, bee boss, NPC characters, props, tiles, UI boxes).
- **Music:** `assets/music/rpg/` (6 loopable RPG tracks, see README). Last Stand ships its own soundtrack in `games/last-stand/audio/`.
- **Sprites:** `assets/sprites/military/` (pixel tank, rocket launcher, APC, supply truck, scout car in forest/desert/snow, side view 32×21) and `assets/sprites/topdown/` (police officer walk/shoot/die strips, player with pistol/SMG/shotgun/chaingun/flamethrower + walk/run, zombie walk, blood splats). Frame sizes in each folder's `index.json`. Draw with `imageSmoothingEnabled=false`.
Keep synth/procedural fallbacks so a game still works if a file fails to load.
