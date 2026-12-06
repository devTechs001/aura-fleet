# Coach identity, exhaust and passenger display detailing — development 17

6 December 2026. Follows the [MAN bench work](man_bench_16.md).

## User-requested Scania details

The Scania-powered Irizar study already had an SCR/DPF canister, a short underbody tailpipe and two screen-following parked wipers. This revision makes the exhaust outlet visible below the rear bumper and adds a metallic outlet lip/dark bore. The route, diameter and heat clearances are illustrative, not a measured Euro VI installation or an emissions simulation.

Added an original stylized crowned-bird/shield logo study, SCANIA front/rear name badges, IRIZAR front lettering and an IRIZAR i8 rear name badge. This distinguishes the chassis/powertrain identity from the coach bodybuilder. The logo is a simplified original geometry study, not an exact official badge asset or evidence of endorsement. No downloaded logo art is used. Spindle covers supplement the existing parked wiper arms and blades; no unverified sweep or rain-clearing claim is added.

A ceiling-mounted passenger television with bracket, bezel and static welcome graphic belongs to the existing interior-trim kit. It is an optional project fitment, not verified universal i8 equipment. It does not play video or connect to live services.

## Continuing the independent MAN platform

- Added aftertreatment packaging and a formed exhaust outlet with a lip and dark bore to the existing powertrain kit.
- Added a rear MAN name badge and the opposite-side Lion’s Coach lettering; front MAN lettering remains with the fascia and the rear badge with the rear cap.
- Added a ceiling-mounted optional passenger TV to the interior-trim kit, with a static original welcome graphic.
- Added explicit wiper blades and spindle studies to the existing mirrors/wipers kit.
- Added **Rear exhaust** and **Passenger TV** inspection presets to `/man-coach`. These preserve the independent model and do not create inventory.

MAN’s text graphics now have named metadata/finite plane placeholders in the Node/no-DOM path as well as generated canvas textures in the browser. This keeps kit ownership and geometry checks consistent between software validation environments. Graphics are original local text, not photographed manufacturer artwork.

## Compatibility and limits

No additional kits, stock, passenger places, production stages, storage keys, save revisions, road release or physical acceptance claims are added. Existing orders load normally and receive additive visual detail in their existing kits. MAN stays at 20 kits, six tyres and 41 project places; Scania stays at 26 kits, eight tyres and 47 project places. Mercedes geometry and runtime are untouched.

Textures/materials/geometries participate in each model’s existing disposal path. The TV screens are static; there is no media stream or background network request. Body envelopes and all researched specification ledger values are unchanged. Exhaust routing, TV installation and badge placement remain project assumptions, not OEM service/CAD dimensions.

## Validation

`tests/coach_identity_details_tests.js` is included in CI. It checks the requested Scania features, corresponding independent MAN additions, finite geometry, existing-kit ownership and unchanged quantities. Existing Scania body-envelope tests remain in force; identity additions must not silently grow the nominal body envelope.

`tests/coach_identity_details_browser_smoke.cjs` loads both actual studio pages, verifies generated TV textures and captures front/rear/TV views using the loaded model geometry and fixed inspection cameras. Isolated captures are software visual checks, not physical tests. Ignored screenshots stay in `.cache`.

### Recorded local results

- All **37 workflow Node suites** passed, plus TypeScript checking and Vite build.
- Focused identity, MAN coach/manufacturing/bench and Scania body-envelope tests
  were rerun after the final detail/contrast adjustments and passed.
- Both actual studio pages loaded generated screen graphics without page/shader
  errors; front, rear and TV captures were reviewed. The rear Irizar name badge
  was moved clear of the rear glazing after visual review.
- A final MAN-only browser run exercised both new inspection buttons and captured
  their actual UI views; both presets and final contrast-adjusted graphics passed.
- The existing MAN bench browser suite passed with all 20 fitted kits, transient
  controls, reload and mobile checks after the detail additions. Final badge
  backing/contrast changes were subsequently covered by the focused Node and
  MAN studio browser checks.
- `git diff --check` passed. No new native/Python run was required for these
  JavaScript/HTML changes; the preceding revision’s results are not presented as
  fresh development-17 runs. Remote CI and physical certification are not claimed.
- No commit, push, pull request or merge was performed.
