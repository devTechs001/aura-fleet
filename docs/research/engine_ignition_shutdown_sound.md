# Engine ignition & shutdown sound research (start/stop process)

Task: the engine **start** and **stop** sequences in the workspace sound
**cracked/distorted and sudden**. This ledger researches the physical ignition
process and the shutdown process, diagnoses the current synthesis, and maps the
fine-tuning (2026-12-08). Companion to `engine_firing_frequency.md` (running
engine); this one covers the transients between OFF ↔ RUNNING.

## 1. The physical start sequence (what you actually hear)

Stage-by-stage, from the driver's seat of a heavy diesel (bus/coach) and a car.
The stage of startup is more diagnostic than any one sound: sources overlap in
pitch, so the *sequence* is the model (Sparrowcar 2026; Engineer Fix 2025).

| # | Stage | Duration (typical) | Acoustic content |
|---|-------|--------------------|------------------|
| 0 | Key-on / button | ~0.2-0.5 s | Fuel-lift pump **prime**: soft hum/hiss; relays click; on modern diesels a brief accessory/pump whir |
| 1 | Solenoid + pinion | ~0.05 s | One clean **click** (solenoid closes), pinion slides into the ring gear — no grinding in a healthy system |
| 2 | Cranking | 0.3-1.5 s (cold diesel longer) | Starter-motor **whirr** (whine that loads down slightly), plus **rhythmic compression pulses** as pistons go over TDC: a slow "wub-wub" at starter speed, diesel ~150-250 rpm; battery-limited cranks are slower/groaning |
| 3 | First fire / catch | ~1 rev after fuel+glow | First combustion strokes: **flare** — rpm overshoots idle (typically +30-80%, e.g. 700 → 1000-1100 then settles) with a brief **clatter burst** (diesel), a slight shake/jolt; on a cold diesel often a short rough beat before smooth firing |
| 4 | Starter disengage | ~0.1 s at catch+ | Starter whirr **ends** (it must stop the moment the engine fires — a whirr continuing past catch = fault); tiny click as the pinion retracts |
| 5 | Idle settle | 1-3 s (cold: longer, cold-fast-idle decays) | Combustion tone glides **down** from the flare to governed idle; mechanical ticking **fades** as oil pressure rises; belt/accessory whine settles |

Game-engine reference art direction (nabla-engine PR #137, 2026): crank ≤ 0.7 s,
engine note **silent while cranking** (starter sound only), the catch is a
**thump at engineNoteHz(idle × flare) gliding down** to engineNoteHz(idle),
where the looping engine voice takes over behind ~35 ms smoothing; the flare
peaks above idle and settles *during* the next UI beat.

## 2. The physical stop sequence

Diesel ignition-off is *not* the reverse of start:

| # | Stage | Duration | Acoustic content |
|---|-------|----------|------------------|
| 0 | Key-off / fuel cut | instant | Injectors cease (diesel has no throttle valve; pedal = fuel). The combustion tone **dies within 1-2 cycles** — diesels are "almost completely silent when the injectors are off"; the ending "halts suddenly and you feel the energy dissipate... with a slight roll" (r/explainlikeimfive; GM DFCO notes) |
| 1 | Run-down | 0.4-1.5 s | rpm decays via friction + compression pumping (no firing pulses): a **whirr spooling down in pitch**, sometimes uneven as compression strokes resist; on manual cars a slight lurch as the drive train back-drives |
| 2 | Final halt | ~0.1 s | Rotation stops: a soft **shudder/clunk** (final compression + mount settle), then nothing from the block |
| 3 | Post-shutdown | 1-10 s | **Fan overrun** (rushing air fading), **thermal tick/ping** (manifold + catalyst contraction, spaced ticks), **turbo spool-down whine** on boosted engines, relay/pump chirps (DEF pump, fuel-rail depressurising), all decaying (Chevy 19-NA-188; Engineer Fix 2025) |

Run-on/dieseling (hot-spot auto-ignition sputter after key-off) is a fault
case, not the default sound. Exhaust pops/crackles on decel = unburnt fuel
igniting in the exhaust (secondary combustion; tuned petrols) — a diesel bus
should instead show the compression-release (Jake) rattle family already
modelled in `engine_firing_frequency.md` §4.

## 3. Why the current workspace sounds cracked / sudden

Diagnosis of the live stack (`tools/web_preview.cpp` ignition machine +
`tools/coach_systems.js` synth) against §1/§2:

1. **Hard rpm zero at shutdown end** — `engineState==3 → 0` assigns
   `synthRpm = 0.0` instantly while pitch/filter layers still track rpm → an
   audible step (the "sudden" stop).
2. **Fast OFF decay** — 900 rpm/s in state 0 makes the last part of run-down a
   cliff rather than the §2 run-down glide.
3. **Unwindowed one-shot buffers** — `engineTransient()` envelopes are smooth
   at the edges, but the `catch` waveform opens on a full-amplitude compression
   pulse (phase 0 = 0.76·level) through a 1.2 kHz lowpass = a **crack**, not a
   thump; no solenoid click/starter whirr layers precede it.
4. **Catch flare is an inverted sine in time** (`420·sin(π·flareTimer/0.72)`)
   — works but is not a monotone glide from flare→idle as the sources describe;
   its discontinuity with the cranking wobble (`190 + 36·sin(ignTimer·31)`)
   at the state change is another step.
5. **Starter vs combustion overlap** — cranking plays a fixed 14 Hz "fire"
   figure through the engine voice; at catch the voice jumps to 30+ Hz
   instantly (state change), with no starter-disengage beat.
6. **No post-shutdown layers** — fan/tick/turbo run-on sounds are absent, so
   the stop ends "in air".

## 4. Synthesis smoothness contract (the fine-tuning spec)

1. **No hard steps**: every continuous parameter (rpm, gains, filter cutoffs)
   changes through `setTargetAtTime`/ramps; the rpm timeline itself is a
   piecewise-smooth curve with C0-continuous joins (no value jumps > ~30 rpm/s
   equivalent at joins).
2. **Windowed one-shots**: every transient buffer uses raised-cosine edges
   (≥ 8-14 ms in, ≥ 30-60 ms out); the first/last sample is 0.
3. **Monotone pitch glides**: start flare = one convex glide idle×flare → idle
   (settle ~0.7-1.2 s); shutdown = one decay curve idle → 0 with compression
   wobble **amplitude decaying with rpm** (not a sine that outlives the rpm).
4. **Layered stages** (start): prime hiss → solenoid click → starter whirr
   (looping, pitch tracks cranking rpm) + compression wub → catch thump
   (windowed, pitched at flare firing Hz, gliding) → engine voice crossfade-in
   (~35-80 ms) as the starter fades out.
5. **Layered stages** (stop): combustion voice fade (~40-80 ms, fuel cut is
   quick but not a click) → run-down whirr (pitch tracks rpm decay) → final
   halt thud (soft, windowed) → thermal tick series + fan fade, exponentially
   decaying.
6. **Distortion ceiling**: browser smoke pins `peak < .97` (no clipping) and
   `nodes < 110`; keep one-shots through the soft-clip master chain.

## 5. Implementation mapping

- `tools/web_preview.cpp` `tick()` ignition machine: replace hard-zero/900-rpm
  cliffs with a smooth rpm timeline (crank profile, catch flare exponential,
  run-down decay ~idle/1.2 s with fading compression wobble, halt exactly 0
  with zero slope); emit stage events `engine_crank` → `engine_start_catch` →
  `engine_starter_out`, and `engine_stop` → `engine_halt` + `engine_cool_tick`
  on the stop side. No telemetry column applies (client-audio state machine);
  stage profile constants are unit-pinned in JS tests.
- `tools/coach_systems.js`: `engineTransient` = windowed (raised-cosine),
  thump pitched at `engineNoteHz(idle × flare)` gliding to idle; add starter
  whirr layer (existing `starterNoise` gets rpm-tracked pitch + stage gains) +
  solenoid click + post-shutdown tick/fan events (`engine_cool_tick`).
- Tests: extend `tests/engine_voice_tests.js`/`tests/sound_layers_tests.js`
  with windowing + continuity pins; keep `coach_ignition_audio_browser_smoke.cjs`
  contracts (rms > .003, peak < .97, nodes < 110, dedupe) green.

## 6. Sources

1. Sparrowcar — "Car Noises at Startup" (2026): stage-of-startup framing; tick after firing = injectors/valvetrain; whirr continuing past catch = fault.
2. Engineer Fix — "What Does That Sound Mean When Starting Your Car?" (2025): solenoid click → slow crank (cold viscous oil) → grind = pinion/ring-gear; squeal after fire = serpentine belt.
3. txemavs/nabla-engine PR #137 (2026): game-engine start-sequence spec — crank ≤ 0.7 s, catch thump at engineNoteHz(idle × flare) gliding to idle, 35 ms voice smoothing, starter plays first frame.
4. Engineer Fix — "Why Does My Car Sound Like It's Still Running When Turned Off?" (2025): fan overrun, thermal tick/ping of manifold + catalyst, turbo spool-down, dieseling as fault case.
5. ThunderMax "Deceleration Pop Problem" + r/explainlikeimfive DFCO threads: fuel-cut audibility, diesel "injectors off = silent halt", exhaust pops = secondary combustion.
6. GM/Chevy Duramax forum TSB 19-NA-188 summary: normal post-shutdown turbo-linkage / exhaust-throttle / swirl-valve cycles, DEF pump chirps.
7. Prior ledger `engine_firing_frequency.md` (firing rate, Jake rattle) — the running-engine layers the start/stop must crossfade into.

## 7. Limits

Cold-start roughness, glow-plug preheat timing and battery-limited slow cranks
are parameter variations of §1, not separate models; diesel run-on is excluded
(fault). Exact turbo whine pitch is not researched to a fixed Hz (varies by
charger) — modelled as a decaying spool layer only. No measurement microphone
data was available; the spec is literature-derived.
