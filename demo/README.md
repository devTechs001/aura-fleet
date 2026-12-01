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

## Goal

GREEN zone: load. PURPLE zone: stop to deliver (hold for 3 s). YELLOW: refuel.
BLUE: wash. ORANGE: garage repairs. Money accumulates on delivery; fuel burns
faster under load.
