# Active source baseline — supersedes earlier scene-preservation decisions

## User decision

The full uploaded Nairobi map is now the only active Nairobi baseline. Retire
older guessed/incomplete city scenes and features, including the previously
preserved authored Sameer/Thika studies. The user explicitly chose **source
geometry plus labelled visual estimates**, not a measurement-only wireframe.

A pinned map is the project's reference dataset, not proof of current reality,
legal access or independently surveyed geometry. Record evidence gaps honestly.

## Runtime retirement implemented

- `/nairobi`, `/2d`, `/survey`, `/south-corridor`, `/south-construction`,
  `/skyline-study`, `/architecture-studies` and their page aliases now show the
  canonical `/nairobi-map/` with an explicit retirement notice.
- Default, unknown and retired `AURA_START_VIEW` settings select the full upload,
  never the old driving client. Explicit non-map tool/source-city starts remain,
  including the new isolated `bus-station` start described below.
- Old partial Nairobi/corridor/fictional ecosystem geometry JSON endpoints and
  the old `/world` and `/survey-world` map responses return a retirement error,
  not old geometry or an empty-but-apparently-valid world.
- The source-city catalogue's Nairobi entry points to the full upload, removes
  old small-extract counts and refuses direct older Nairobi city-data files.
  Choosing Nairobi from `/cities` opens the canonical full-upload view.
- Hand-authored landmark substitutions are no longer instantiated in the older
  source-city viewer. Guessed skyline/architectural study links are hidden.
- Canonical navigation no longer offers old driving, Sameer/Thika or CBD scene
  links. Genuine other-city source inputs and source-based presentations remain;
  shared geometry helpers, vehicle definitions, manufacturing/garage tools,
  physics, weather/material libraries and unit fixtures are not deleted.

## What “discarded” means in this milestone

These scenes are **retired from the active app**, not wholesale file deletion.
Historical authoring code, research, generators and old browser suites remain in
Git as inactive history/shared regression inputs. The central runtime policy in
`tools/source_city_policy.hpp` prevents their bookmarked routes from reviving
retired geography. Old product browser suites are no longer acceptance tests for
those URLs; current checks are `source_baseline_browser_smoke.cjs` and
`nairobi_full_map_browser_smoke.cjs`.

The native vehicle-tool backend (`SimLoopBridge::loadVehicleBench`) is now
map-independent by default: `aura_web_preview` and `aura_sim_cli tyres` load
real vehicle definitions (`vehicles/mercedes_tourismo.json`, etc.) onto a flat
asphalt bench at the origin with zero road network, zero source buildings, zero
AI agents, and zero synthetic loop geometry. Neither `run_preview.prepare()` nor
default `aura_web_preview` startup invokes `acquire_nairobi_draft.py` or reads
`data/generated/nairobi_cbd_source_draft.json`. Explicit `AURA_WORLD_FILE`
overrides remain fail-closed (requiring georeferenced `geo.source` metadata),
and `prepare_cities()` survives only for historical offline regression suites.

## Estimates the user chose to retain

Keep the natural visual style, explicitly labelled:

- Missing building heights: current inferred defaults or source-level estimates.
- Road widths without a usable source tag: visual estimates, not measured lanes.
- Facade palettes/patterns, roofs, material detail and flat reference ground.
- Mapped-point symbols and flat cover fills, not engineered physical facilities.

The source nodes/footprints/IDs and provenance remain unchanged. No fabricated
street connections, landmark placements, bridge joins or guessed city layouts
may be promoted under “visual estimates”. Do not turn inferred values into
source tags or suggest source-tagged values are independently verified.

The canonical UI now says **SOURCE GEOMETRY · LABELLED VISUAL ESTIMATES** and
explains the distinction. Future details must carry a source ID/evidence record,
coordinate and grade checks, uncertainty status, and regression coverage.
Unsupported shapes/relations/grades stay deferred rather than guessed.

## Startup and validation

`run_preview.py` first checks the canonical manifest and verification hashes
against the compact pinned receipt; missing/mismatched data fails visibly without
substituting the old city. It restages application assets only. See
[full-map build instructions](NAIROBI_FULL_MAP_VIEW.md) to restore large ignored
artifacts after a fresh sandbox. No raw extract or generated model pack was
deleted or reduced during this retirement.

Validation: source policy native tests, fail-closed launcher tests, real-browser
retired-route/data/catalogue/chooser checks, full-map region loading, preserved
shared-tool endpoints, and existing offline regressions. This does not establish
full-map collision/navigation, vehicle-driving or terrain readiness.

Completed checks for this policy milestone: **441 Python tests**, **312 native
tests / zero failures**, and both current real-browser baseline/full-map suites
passed. The C++ preview was rebuilt and restarted with no start-view override;
the default root opens the canonical full upload. No full driving acceptance
is implied by the native-library regression result.

## Isolated driving start

`/drive` now opens the authored CBD bus-station sandbox, not the retired city
game. Its local footprint/operations are labelled gameplay estimates with no
map placement or source-road exit. The canonical upload and `/world` gate remain
unchanged. See [the terminal manual](BUS_TERMINAL.md).
