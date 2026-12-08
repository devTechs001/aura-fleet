# Mercedes custom coach: progressive pull-away and cockpit refit

Work log: 4 December 2026. Applies to the existing **Tourismo-based LHD Obsidian custom coach**, not a new manufacturer-certified variant.

## What changed

### More deliberate response, without inventing vehicle mass

The configured mass remains **17,400 kg**, yaw inertia **182,874 kg·m²**, wheelbase **6.09 m** and original powertrain/brake parameters unchanged. These are the existing simulation settings, not newly verified kerb/load measurements.

- `controls.throttleRateUp`: **8 → 3 units/s**, making a zero-to-full demand ramp approximately **0.125 → 0.333 s**.
- JSON and browser metadata in `tools/coach_systems.js` agree. The authoritative native input bridge remains the only applied-pedal response layer; no second browser throttle smoother was added.
- Throttle release remains 16 units/s. Service-brake application/release remain 12/20 units/s; brake priority and door/gear inhibits are unchanged. Braking has not been delayed for a cosmetic heavy feel.
- The Mercedes drive adapter's visual body spring is slightly slower and more strongly damped: pitch/roll/heave presentation frequencies **1.10 / 0.90 / 1.25 Hz**, damping ratio **0.94**. These are **authored visual settings**, not measured suspension frequencies. They do not change physical mass, tyre grip, force balance, stopping distance or authoritative vehicle pose.

This is an initial feel adjustment, not an assertion that a coach has become physically heavier. Passenger/luggage presets, actual axle-load distribution, braking-distance and acceleration calibration remain future work; no empty/loaded mass has been fabricated.

### Cockpit restructuring

The actual `buildCurrentVehicle()` / `buildCoachExperience()` geometry donor was modified, not just the old catalogue sample:

- Replaced the uniform lower dashboard cross-section through the driver's knee area with a high continuous shelf and separated passenger/outer return sections.
- Split the upholstered knee casing around the steering-column bay, leaving a **real opening**, not a dark rectangle painted over solid geometry.
- Added a curved, supported passenger-console waterfall return, edge trim and restrained service-panel reveals.
- Preserved cluster/media anchors, steering/column adjustment, functional switches, pedals, driver-door clipping and the 14 replaceable manufacturing kits.
- Kept the existing mesh budget: **836 geometry-bearing objects / 797,747 stored vertices** in the Node assembly check (limits 850 / 800,000).

All new sections are visual estimates. No ergonomic reach, crash clearance, load-bearing structure or exact Tourismo Comfort Plus fit is certified.

## References and generation limits

- Existing [Tourismo M/3 layout ledger](tourismo_m3_layout_and_build.md) remains the published-envelope reference. Its 13.115 m three-axle base and custom interior must not be confused with every Tourismo variant or market configuration.
- [2017 launch / driving report, Bus & Coach Buyer](https://www.busandcoachbuyer.com/building-success/) distinguishes LHD Basic Plus / Comfort Plus and separate right-hand-drive installations. Used for generation context, not the new throttle/suspension values.
- [Blickpunkt LKW & BUS: Neue Schickeria, 10 August 2017](https://blickpunkt-lkw-bus.com/post/2017/08/10/neue-schickeria). The returned cockpit photograph was visually checked: open lower knee/column space, sloping centre console and integrated mouldings informed the original refit. It shows different gear/control equipment; those controls were **not** copied as proof of this project's GO 250-8 or custom installation.
- [Mercedes-Benz Tourismo comfort page](https://www.mercedes-benz-bus.com/fr_BE/models/tourismo-rhd/comfort-and-design/comfort.html) now redirects to a newer whole-model page. It includes updated digital cockpit/powertrain material; it was **not used to overwrite the selected legacy engine/gearbox or claim a generation-correct full digital retrofit**.

No manufacturer/editorial image is used as a mesh texture or committed reference asset. Research thumbnails and static review screenshots remain in ignored `.cache/`.

## Validation and limits

Passed locally:

- New `tests/mercedes_weight_cockpit_tests.js`: mass/inertia unchanged, JSON/JS demand agreement, unchanged braking/release, stable bounded body settling across frame rates, ray-tested open knee bay and retained upper shelf, finite geometry/budget and unchanged seat/kit counts.
- All existing `tests/coach_*_tests.js`; the lounge detail-count test now expects the two retained side mouldings plus the open-knee shelf instead of one full-width extrusion.
- `tests/preview_input_tests.js`: actual inline controller still transmits raw bounded demand; fallback metadata updated to the new Mercedes profile.
- MAN geometry/cabin/manufacturing/bench tests, ensuring shared-parts isolation.
- Static browser rendering of the **actual shared cockpit** in deck/knee/console views, visually reviewed with no page errors. That scratch inspection detaches the cockpit from the full body; floating neighbouring items in it do not represent the complete installed vehicle.

Native driving, acceleration/stopping-distance runs and full `/workshop` browser end-to-end were **not** exercised in this pass because the native preview requires the source-city runtime world. The full CI Node list attempt reached `tests/thika_mwiki_tests.js` and stopped on an absent ignored `data/generated/nairobi-south-corridor.json` artifact; retired geography was not regenerated to bypass that limitation. Targeted affected suites pass. Full Python discovery passed **467 tests, 14 skipped**.

### Pre-merge native follow-up

CI exposed a regression test that still required the former 8 units/s throttle ramp. The native single-actuator test now checks every fixed-step demand sample against the configured 3 units/s ramp, including prompt lift-off and unchanged brake application. This retains the no-cascaded-delay contract rather than merely extending a timeout. A local Release build of `aura_tests` then passed **317 tests, zero failures**, including the existing acceleration/coast/braking bounds test. This supersedes the earlier lack of native unit validation; it does not establish full interactive driving/workshop end-to-end coverage or measured OEM performance.
