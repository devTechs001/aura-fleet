# AuraFleet Drive — Phase 6 vertical slice

Drive a rigid truck around the four-biome loop: pick up cargo at the depot,
haul it through the rain band, stop in the purple bay, get paid. Interactive
cockpit: doors, windows, wipers (auto mode when rain starts), lights,
handbrake — all with real interlocks (door ajar caps throttle; handbrake on
means engine braking only).

## Run

```bash
./scripts/build_demo.sh                      # builds + stages the extension
GODOT_BIN=/path/to/godot ./scripts/build_demo.sh   # launches the game
```

or open `demo/` as a project in Godot 4.6 (the extension must be staged first
via `./scripts/build_demo.sh`).

## Controls

| Key | Action |
|-----|--------|
| W / S (or Up/Down) | Throttle / brake |
| A / D (or Left/Right) | Steer |
| Space | Handbrake (needed to park; blocks throttle) |
| Q / E | Left / right door |
| R / T | Left / right window |
| V | Wiper level (off → 1 → 2 → 3 → off; auto engages with rain) |
| L | Lights |
| H / B / F / G | Hood / boot / fuel flap / battery cover (open & close) |

## Goal

GREEN zone: load. PURPLE zone: stop to deliver (hold for 3 s). YELLOW: refuel.
BLUE: wash — also cleans the mud off the body. ORANGE: garage — drive in,
**open the hood (H)** and the mechanic repairs the worst engine-bay parts one
by one (priced, real durations; watch the progress in the HUD). Rain muds the
body; dirt and an open hood add real aerodynamic drag.

The engine bay wears with distance, rpm and dust: a clogged filter or a tired
belt derates the engine (SERVICE DUE lamp). Open the hood to inspect the
bay (worst part shown in the HUD).

**Buildings** (Phase 7.9b): city blocks cluster around every service
zone (workshops at the garage, warehouses at the depot, towers at the
pickup/parking), sheds and warehouses line the routes at strategic
spots — all solid: drive into one and the truck bounces off with a
thud and body damage.

**Body rig** (Phase 7.8): the vehicle is drawn entirely from its data
rig — casing panels, doors (swing as they open), mirrors (fold with **M**,
break on impacts), luggage holds (drop with **J**), wheels, windscreen
(cracks show after hits), cabin screens (glow at night) — all anchored at
the attachment points declared in the vehicle JSON.

**Audio** (Phase 7.6): the sim exposes a layered, physics-driven mix —
cylinder-aware engine firing + harmonic bank + load depth, turbo whine
(the truck is a 6-cyl turbo per its JSON flavour), intake roar, mechanical
clatter, gear-mesh whine, surface road noise (sett rumble, gravel crunch,
rain hiss on asphalt) — plus one-shot events (gear shifts, air-brake
release, tree impact, rail graze, water splash, blowout) that the shell
plays as it polls. The HUD shows the live layer bars.

Roads now have **real surfaces** — asphalt, city cobblestones (sett), forest
gravel, village dirt (which turns to **mud in the rain**): grip and rolling
resistance change per surface (watch the HUD readout; braking on gravel is
much longer). Two bridges have **rails**: leave the deck and the truck scrapes
the rail (speed scrub + rail-hit counter) — and the decks carry you **over
the rivers** (drive into a river off the bridge and the truck floods: grip
collapse + drag). Off the road the ground is **grass** (heavy rolling
resistance — stay on the tarmac). Forests line the forest/village lanes:
trees are solid — hitting one stops the truck (tree-hit counter).
