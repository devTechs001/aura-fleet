# Web preview UI (Phase 7.9 tooling)

`aura_web_preview` drives the **real SimLoopBridge** (the same C++ bridge the
Godot shell uses) and serves it to a browser — no Godot binary needed:

    AURA_WEB_PORT=8080 ./build/aura_web_preview   # then open http://localhost:8080

- `GET /` — single-page canvas UI (world, body rig, HUD, audio layers)
- `GET /world` — static world JSON (lanes by surface, zones, trees, rivers,
  bridges + rails, streetlights, paint)
- `GET /state` — advances the sim by wall-clock time (60 Hz frames) and
  returns a full snapshot (player, dash, sky/day-night, weather, surface,
  audio mix + event queue, camera rig, job, agents, the whole body rig)
- `POST /input {th,br,st}` — manual drive (the autopilot resumes after 4 s)
- `POST /action {"name":...}` — handbrake, lights, wiper(+auto), doors,
  windows, hood/boot/fuel/battery, mirror fold, hold release

Autopilot: pure-pursuit lane following with zone stops — loads at the depot,
delivers at the parking zone, refuels in passing, forever.
