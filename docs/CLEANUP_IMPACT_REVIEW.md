# Review of reported feature losses

> **Subsequent policy change:** older guessed/partial scenes, including the
> former driving and Sameer/Thika presentations, are now retired from the active
> app. Keep labelled visual estimates on source geometry. See
> [current baseline policy](SOURCE_BASELINE_POLICY.md); route-preservation notes
> below describe the earlier milestone, not the current active navigation.

## Scope and method

User-requested pause before further map integration or removals. Compared
pre-cleanup `42259f0`, cleanup `7a9e6c5`, and current `cd36252`. No production
features were changed or restored during this review. This supplements, rather
than replaces, `LEGACY_WORLD_REMOVAL.md` with user-visible consequences.

Evidence includes Git diffs, actual Chromium/WebGL rendering on the running C++
preview, opening all twelve command-menu tabs, exercising corridor layer
controls, and the existing ambient-life browser suite. Generated screenshots
and JSON receipts are ignored under `data/generated/cleanup-impact-review/`.

## Findings

| Reported area | Actual finding | User-visible consequence |
| --- | --- | --- |
| Sameer | Corridor HTML, renderer and approved frontage unchanged. Runtime loaded 49 frontage assets, approved body top 22 m, display shift 0, clearance 2.8662392701820782 m. Sameer detail layer enabled; screenshot inspected. | Present in `/south-corridor?focus=sameer`, **not** automatically incorporated into the separate `/nairobi` city viewer. File preservation alone would not have demonstrated this; rendering was checked. Rejected redesign was not reapplied. |
| Menus | All twelve `/drive` command tabs opened successfully: fleet, skins, mech, views, blueprints, career, guide, tours, showcase, motion, display, info. **Four scenic viewpoint buttons really were removed**: Highway Flyover, Forest Road, River Bridge, Village Speed Hump, along with their hardcoded coordinates/handlers. Old Godot demo and its fleet UI also deleted. | Main menu remains, but the scenic-camera workflow and old demo menu are gone. `/nairobi` is a different presentation with its own controls, not the simulator menu. Calling everything preserved was too broad. |
| Thika highways | Corridor renderer and studies unchanged. Runtime has 172 ordered constructed road pieces across phases 40 southern / 17 roundabout / 115 Thika; pilot has ten pieces and 833 enhanced patches. Thika highway focus and controls worked. | Accessible in the corridor study, not a newly joined playable Nairobi highway network. Source geometry plus artistic study widths/details must not be presented as a surveyed current reconstruction. |
| Flyovers | Runtime corridor contains four upper and seven lower junction pieces. Roysambu and Allsops views render; upper/lower toggles work independently. **Cleanup did delete the old main-scene inferred pier/cap/bearing generation** and scenic flyover camera. Deck/barrier rendering branch remains. | Corridor spans survived. The old synthetic support dressing is genuinely gone. Main `/drive` has zero `flyoverSlab` objects both before and after this cleanup against the current world; that is not evidence of fully integrated playable flyovers. |
| Vehicles | Canonical `data/vehicles/`, current vehicle renderer/coach systems, C++ web roster and launch machinery unchanged by cleanup. Old demo's duplicated vehicle definitions/UI deleted; old-loop CLI traffic scenario removed and default Godot AI spawns disabled. Main scene loads `assembled-coach-v16`, factory `buildCurrentVehicle`. | Real loss of the old demo/traffic experience, not deletion of the canonical fleet. Keeping definitions does **not** mean every historical vehicle is selectable: current base driving roster is Tourismo plus separately launched studies. No claim that every vehicle has been runtime-validated. |
| Clouds | Shared sky, ambient-life and weather modules unchanged. Existing ambient browser suite **passed** on the actual city and terrain studio: all six cloud forms, drift/pause, birds, day/night/storm response, mobile and reduced-motion reload behavior. | Clouds work in `/drive` and the studio; this does not imply the separate `/nairobi` renderer has identical weather controls. Clear sky, night/storm bird suppression and reduced-motion preferences intentionally affect presentation. |
| Other scenic dressing | Removed old fictional maps/generator and guarded non-source ground, roadside forest/grass, terrain grading, automatic shoulders/curbs/cracks/gantries. Current source-city helpers/materials remain. | Old invented driving scenery is unavailable. Several deleted client branches were already excluded from source-city rendering, so their deletion does not by itself explain a new missing Nairobi mesh. |

## Preview mismatch is a real delivery problem

The previously supplied `/nairobi` preview is a separate source-city viewer.
Its full-scene CSS hides the atlas header and sidebar until inspection is opened;
it does not instantiate `/drive`'s command menu/current coach or the accumulated
corridor renderer. Supplying that route as if it demonstrated the whole simulator
made preserved work look absent. This is not a sufficient explanation for every
complaint: the removals above and incomplete cross-view integration remain real.

Correct feature entry points on the same preview server:

- `/drive`: main simulator, command menus, current vehicle, clouds/activity.
- `/south-corridor?focus=sameer`: approved Sameer and accumulated corridor studies.
- `/south-corridor?focus=thika-highway-pass`: ordered Thika study.
- `/south-corridor?focus=roysambu-levels`: upper/lower junction study.
- `/nairobi`: separate source-city view, not the full simulator.

## Verification details and limitations

1. Served the exact `42259f0` main HTML through browser request interception,
   then current HTML against the same running server/world. Both rendered
   1,403 road-surface meshes, 20 landmarks, `assembled-coach-v16`, sky, six cloud
   choices plus scenario-following mode, twelve birds, twelve functional menu
   tabs, corridor link, no world-load warnings, and zero browser errors.
   This isolates **client differences**, not a full historic backend replay.
   C++ web preview and canonical vehicle files also have no Git differences
   across the cleanup range.
2. Actual current corridor readiness, counts, Sameer screenshot, Thika and
   Roysambu/Allsops screenshots, and reversible Sameer/highway/upper/lower/pier
   layer controls all passed without browser errors. These are study renderings;
   they do not establish navigation or collision readiness.
3. `tests/ambient_life_browser_smoke.cjs` passed, including actual cloud controls
   and no browser/GLSL errors or external requests.
4. **Vehicle driving smoke is not a clean pass.** The existing test first stopped
   because it assumes only one catalogue entry, whereas the live launch registry
   now also contains `scania_irizar`. The registry was left untouched. A scratch
   copy permitting additional launched entries loaded the assembled coach and
   passed initial authoritative forward launch, then timed out waiting for the
   neutral free-rev threshold: observed about 1,334 RPM versus required >1,400.
   This remains an unresolved test/behavior discrepancy, not a proven cleanup
   regression (vehicle/backend files did not change). Further reverse/cockpit
   assertions were not reached. Throttle input was cleared after the failed run.
5. Generated evidence is local/ignored, not guaranteed to survive a new sandbox.
   Durable conclusions and limitations are recorded here. No full historical
   demo replay, full-fleet drive test, or new Godot build was performed.

## Recommended next steps — not yet implemented

- Keep integration/removals paused until this review is accepted.
- Make simulator versus source-city versus corridor-study navigation explicit;
  do not silently replace the simulator preview with `/nairobi`.
- Recover useful scenic-camera access using approved current study targets,
  without restoring fictional coordinates or rejected Sameer styling.
- Investigate the coach RPM discrepancy and update the catalogue test to respect
  legitimate user launches before claiming full vehicle regression coverage.
- Treat promoting corridor geometry into a drivable world as a separate reviewed
  task requiring elevation, clearance, collision and navigation acceptance.
