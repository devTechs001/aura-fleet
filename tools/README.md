# Web preview UI (Phase 7.9 tooling)

`aura_web_preview` drives the **real SimLoopBridge** (the same C++ bridge the
Godot shell uses) and serves it to a browser — no Godot binary needed.
**The default client is a 3D game** (Three.js): a full body-rig vehicle
model (doors swing, mirrors fold, holds drop, wheels roll + steer,
headlight/brake lamps, windscreen cracks), chase + cockpit cameras, the
day/night sky driving sun/fog/streetlights, rain particles, a synthesized
engine/turbo/road/air-brake soundscape (WebAudio, driven by the sim's
audio mix), a horn, a minimap and a vehicle switcher (truck / coach /
midibus / tractor — **coach is the default**). The sim runs on a fixed
60 Hz thread, so the game is real-time regardless of network jitter.

    AURA_WEB_PORT=8080 ./build/aura_web_preview   # fictional left-hand training loop
    AURA_WORLD=legacy ./build/aura_web_preview     # original right-hand loop

The left-hand training loop is fictional, not a surveyed Kenyan location. It
changes lane targets and boarding side, not the entire traffic-rule or vehicle
cockpit model. See `docs/research/kenya_environment_plan.md` for limitations.

In the 3D menu, choose **No Rain**, **Rain Showers** or **Heavy Storm** to
manually hold precipitation. Wet roads dry gradually. Select **Scenario Rain**
to let the delivery job's existing scripted rain resume. Fog controls are
independent of rain; they change the rendering, visibility, AI speed target
and automatic headlights but do not add road moisture. Fog and rain settings
are global approximations, not a local weather forecast or meteorological model.

Routes: `/` (3D game), `/2d` (top-down fallback), `/world`, `/state`,
`POST /input`, `POST /action`, `POST /vehicle {"name":"coach"}`
(state adds steer angle, wheel spin, brake input and door/window
fractions for the 3D shells).

- `GET /` — single-page canvas UI (world, body rig, HUD, audio layers)
- `GET /world` — static world JSON (lanes by surface, zones, trees, rivers,
  bridges + rails, streetlights, paint)
- `GET /state` — advances the sim by wall-clock time (60 Hz frames) and
  returns a full snapshot (player, dash, sky/day-night, weather, surface,
  audio mix + event queue, camera rig, job, agents, the whole body rig)
- `POST /env {"rain":0.4,"fog":0.9}` — set manual rain and fog intensities
  (0..1). `POST /env {"rainMode":"scenario"}` returns rain control to the
  scripted delivery hazard; it leaves fog and retained wetness unchanged.
- `POST /input {th,br,st}` — manual drive (the autopilot resumes after 4 s)
- `POST /action {"name":...}` — handbrake, lights, wiper(+auto), doors,
  windows, hood/boot/fuel/battery, mirror fold, hold release

Autopilot: pure-pursuit lane following with zone stops — loads at the depot,
delivers at the parking zone, refuels in passing, forever.
