# PR95 integration with current main

## Integration gate

PR95's pull-request CI exposed a workshop regression after main advanced to
`8959bacc5d5edfd03d080b0fc54f775d101e2a6a`. Its original push-only CI had passed
that workshop step against the older base. Merge main into the existing Arena
branch, preserving the new engine identities/audio, wear model, jobs and chassis
changes. No branch switching, force push or bypass of failed checks.

## Reproduced and fixed

1. `coach_city_tests.js` reproduced reported speed35.99836560252856 rather than
   authoritative36 after one second. The new cluster smoothing had filtered the
   shared telemetry object itself. Keep `getTelemetry()` as the exact served
   snapshot speed/RPM; apply the existing exponential smoothing only to the
   cluster's display copy and its visual RPM marker. No rollback of needle
   gliding, sound identity or physical state. Add checks before convergence,
   including a zero-dt update, so merely relaxing final numeric tolerances would
   not hide the problem.
2. `coach_handling_tests.js` still expected the live handwheel to jump immediately
   to the target angle after main deliberately added damped live presentation.
   Test the exact analytic critically damped response at each mixed frame time,
   assert bounded visual lag and retain exact authoritative normalized state.
   Fixed LHD layout, heading/camera tests, garage controls and physical-wheel
   mapping remain intact. Do not restore instantaneous live wheel snapping just
   to satisfy an obsolete visual expectation.

3. `coach_cabin_controls_tests.js` used a pre-identity minimum cabin engine-gain
   threshold. Preserve main's per-engine voice levels and test the exact cabin
   gain including the selected identity, engine-off silence and increased rear
   proximity, rather than undoing distinct strengths to satisfy an old number.

4. Optional Chromium audio rendering exposed an overrun check requiring a2%
   increase in the entire mix. With the retained sound design, the actual added
   deterministic rattle has RMS0.00193283 but total energy rises only about0.29%.
   Compare paired seeded renders at equal RPM/load and assert a nonzero added
   waveform plus increased energy, without arbitrarily amplifying production
   sound to satisfy the old full-mix threshold. Idle/load, mute, recording decode,
   four horn spectra and per-engine strength assertions remain unchanged.

No Mombasa geometry/source selection, source-city graph, legal access policy,
Nairobi/Sameer construction or palms changed by these integration fixes.

## Validation

- Local reproductions and targeted city/handling/driver-system/engine-voice/input
  tests pass after the fixes.
- Full340 Python tests pass; UI typecheck and production build pass, committed
  UI bundle unchanged; diff/whitespace checks pass.
- Full merged-branch **89/89 JavaScript suites pass**, including every workshop
  command, source-construction regression and new engine-voice checks.
- Incremental full native build and **CTest2/2 pass** with main's wear/job/chassis
  changes retained.
- Chromium audio rendering passes, including the actual overrun difference signal,
  per-engine strengths, mute, local recording and all four spectral horn checks.
- New push/PR CI must pass before merging; earlier failed PR runs are historical,
  not bypassed or treated as success.
