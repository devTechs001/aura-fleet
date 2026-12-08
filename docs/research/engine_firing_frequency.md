# Engine ignition (firing) frequency — research ledger

**Task:** research the vehicles' ignition sound frequency and fine-tune the
sound engine to the exact numbers. Status: research complete 2026-12-08
(branch `arena/282d48f8-aura-fleet`); all figures below verified against
primary/technical sources and the user-supplied brief. Implementation is
pinned to these numbers by `tests/engine_voice_tests.js`,
`tests/sound_layers_tests.js`, `tests/dsp_audio_tests.cpp`,
`tests/audio_tests.cpp` and the `runEngine` CLI telemetry.

## 1. Core formula (verified)

4-stroke: each cylinder fires once per **two** crank revolutions, so

**Firing frequency (Hz) = (RPM / 60) × (Cylinders / 2)** — i.e. engine order
`cyl/2` of crank speed (1st order = RPM/60).

| Engine | firing order | firing = order |
|---|---|---|
| inline-4 | 2nd | 2×RPM/60 |
| inline-5 (Scania DC09) | 2.5th | 2.5×RPM/60 |
| inline-6 (OM470, MAN D26, DC13) | 3rd | 3×RPM/60 |
| V8 (DC16 crossplane) | 4th | 4×RPM/60 |

Worked anchors (all pinned in tests):

| Case | RPM | cyl | firing Hz |
|---|---|---|---|
| idle, 6-cyl bus | 600 | 6 | **30** |
| idle resonance band | 700 | 6 | **35** |
| acceleration | 1800 | 6 | **90** |
| Scania DC09 generator case | 1500 | 5 | **62.5** |
| MAN industrial case | 750 | 6 | **37.5** |

Two-stroke would be (RPM/60)×cyl — not used here (all fleet engines are
4-stroke). A dead/misfiring cylinder shows at 0.5 order and odd multiples;
uneven-fire V-engines add half-orders (1.5, 4.5 …).

## 2. Observed bus frequencies (measured bands)

User brief (detailed bus acoustic study) — dominant noise/vibration peaks:

| Band | Excited by | 6-cyl interpretation |
|---|---|---|
| **~35 Hz** idle resonance | engine firing order at low rpm | 3rd order at ~700 rpm idle |
| **45 & 55 Hz** (50–80 km/h) | 3rd order = firing | 3rd order at 900 / 1100 rpm |
| **80 Hz** | 4th and 4.5th orders | 4th at 1200, 4.5th at ~1067 rpm |
| **118 & 130 Hz** | 6th order = 2× firing | 6th at 1180 / 1300 rpm |

Independent corroboration:

- Eaton (SAE 2018-01-1284 + 2020 CDA/NVH webinar): inline-6 4-stroke fires at
  3rd order; table gives 600 rpm→**30 Hz**, 700→**35**, 900→**45**, 1200→60
  (6CF mode); misfire/CDA shifts firing order down (2CF→1st order).
- Cui et al., *Shock and Vibration* 2024 (bus interior noise, hybrid
  MBD/FEM): dominant engine excitation at idle is **2nd order ≈ 26 Hz**;
  bus acoustic cavity modes **f1=25.6, f2=49.8, f3=69.9, f4=87.4, f5=89.4,
  f6=91.8 Hz** — the boom paths the orders excite (f1↔ idle 2nd order,
  f2↔ the 45–55 band, f4↔ the 80 Hz band).
- MDPI Sensors 2026 (12 m city bus, I6 7.23 dm³): most diagnostically
  relevant vibration bands **8–12 Hz** (powertrain rigid-body/mounts) and
  **25–35 Hz** (firing at idle→low rpm transition); idle class 0–700 rpm,
  low 700–1200 rpm.
- Heavy-duty powertrain mount rigid-body modes: 10–25 Hz (Eaton).

So the picture is: **source = order lines (exact kinematics), path =
structural/cavity resonances (the measured fixed bands)**. A Campbell map of
the fleet's orders against the bands is `docs/review/engine_firing_campbell.png`.

## 3. Brand & model specifics (fleet)

| Fleet voice | Config | Firing order | idle rpm | idle Hz | notes |
|---|---|---|---|---|---|
| `om470_i6` / `garage_om470` | Mercedes OM470 I6 | 1-5-3-6-2-4, 3rd | 600 | 30 | coach |
| `man_d26` | MAN D2676 I6 (Lion's Coach) | 1-5-3-6-2-4, 3rd | **600 governed** | 30 | 12.42 L, torque plateau 930–1350 rpm |
| `scania_dc13` | Scania DC13 I6 (Irizar) | 1-5-3-6-2-4, 3rd | 600 | 30 | 12.7 L, XPI, integrated exhaust brake |
| `scania_dc09` (add) | Scania DC09 **I5** | 1-2-4-5-3, **2.5th** | ~650 | 27.1 | 9.3 L; 1500 rpm → **62.5 Hz** |
| `scania_v8` | DC16 V8 crossplane | 4th (+half-order bank burble) | 600 | 40 | uneven bank firing |

MAN D2676 datasheet: idle speed 600 rpm governed; rated 1800 rpm. Scania
DC13: rated 1900–2100 rpm; exhaust brake 256 kW. Scania DC09: five cylinders,
firing order 1-2-4-5-3 (press release 7 Dec 2017).

## 4. Sound changes: acceleration vs braking, gears, idle

- **Acceleration**: pitch = firing frequency scales linearly with RPM; the
  dominant low-speed source is diesel exhaust noise whose **fundamental is
  the firing frequency** with harmonics across the spectrum (AMT shift-noise
  study). Orders sweep up through the fixed bands (§2) — peaks appear when an
  order crosses a cavity/mount mode (Campbell crossings).
- **Idle (600 rpm)**: firing fundamental 30 Hz + the ~35 Hz resonance band +
  cavity f1 25.6 Hz boom; steady, no whine; injector clatter 500–2000 Hz on
  top; narrow low-frequency line in the FFT (engine order) at very low level.
- **Gear change (AMT)**: shift transient is driven first by the engine-speed
  change Δω, then torque ΔT (clutch engagement speed/time secondary).
  Three distinct sounds around every change:
  1. **in-gear whine** — gear mesh frequency `GMF = teeth × input_rpm / 60`
     (distinct per gear ratio; whine band 500–5000 Hz, most audible under
     load and on coast when engine masking is weak);
  2. **during/after the change (clutch open)** — unloaded-gear **rattle**
     200–2000 Hz (backlash impacts driven by engine torsionals) + AMT
     clutch-servo **vent hiss** 100–500 Hz on every shift + the firing pitch
     dropping/rising with the rpm step (rev-match blip on downshift);
  3. **re-engagement** — torque transient re-excites the firing harmonics at
     the new gear's rpm (new mesh pitch immediately after the change).
- **Braking / deceleration**: RPM falls → firing pitch falls. Engine braking:
  compression-release (**Jake**) brake vents each cylinder once per two revs
  → a sharp **rapping at the firing rate** ("machine-gun", best 1200–2100 rpm,
  pitch rising with rpm, broadband spikes); exhaust-brake butterfly = quieter
  low hum/hiss with heavy backpressure; driveline retarder ≈ silent. Service
  brakes: creep groan 15–500 Hz near standstill, moan ~100 Hz, squeal
  1–5 kHz, squeak >5 kHz (already synthesised).

## 5. Implementation mapping (exact tuning targets)

| Layer | Target |
|---|---|
| `src/aura/audio/dsp_graph.hpp` | `cylinderFiringHz(rpm,cyl)` = (rpm/60)·(cyl/2) — authoritative; additive bank locked to firing multiples; Jake comb |
| `src/aura/world/audio_model.hpp` | `firingHz` exact; resonance band table (35/45/55/80/118/130 Hz) exposed; gear-whine mesh Hz per gear |
| `tools/coach_systems.js` | combustion oscillator at cycle rate rpm/120 (firing/cyl) with firing harmonics; fixed peaking-resonance bank at the §2 bands; idle emphasis at 30–35 Hz; per-gear mesh whine + shift rattle + AMT vent hiss + re-engagement; overrun rapping modulated at firing rate |
| CLI `runEngine` + telemetry | `firing_hz`, `gear_whine_hz` columns; rev sweep through gears; tail pinned |
| Tests | formula anchors (§1), band table, per-gear whine distinct, shift/after-shift layers, idle state |

## 6. Sources

1. frequencydetector.com/engine-vibration-analyzer — firing/order formulas,
   Campbell diagram convention, misfire 0.5-order, V-engine half-orders.
2. promtengine.com/calculators/firing-interval — firing interval + order table.
3. Eaton, SAE 2018-01-1284 (cylinder deactivation NVH) — I6 4-stroke 1-5-3-6-2-4,
   firing-frequency limits table (6CF 30→75 Hz over 600–1500 rpm).
4. Eaton, "The Truth About Diesel CDA and NVH" webinar (2020) — 3rd-order
   firing table (600→30, 700→35, 900→45 Hz), mount modes 10–25 Hz.
5. Cui, Zhai, Cao, *Shock and Vibration* 2024, 9583817 — bus interior boom:
   2nd order 26 Hz idle; cavity modes 25.6/49.8/69.9/87.4/89.4/91.8 Hz.
6. MDPI Sensors 26(22):7127 (2026) — city bus vibration classes, 8–12 & 25–35
   Hz bands, idle 0–700 rpm.
7. Scania press release P171204EN (2017) — DC09 5-cyl 1-2-4-5-3; DC13 6-cyl.
8. Scania DC13 engine leaflet — 6 in-line, 4-stroke, 1-5-3-6-2-4, 12.7 L.
9. MAN D2676 LOH datasheet — 6 in-line, idle 600 rpm governed, 1-5-3-6-2-4.
10. "Noise Analysis and Research on AMT Gear Shifting" (2015) — exhaust noise
    fundamental = igniting frequency; shift noise driven by Δrpm then Δtorque.
11. Jake/exhaust-brake explainers (Cummins-via-Autopian; USA Diesel Finder;
    Sparrowcar; Wikipedia) — compression-release rapping at firing rate
    (one event per cylinder per two revs), 1200–2100 rpm, exhaust brake hum.
12. Gear-mesh references (vibromera.eu; greensky-power; Wasil Zafar) —
    GMF = teeth×rpm/60; whine 500–5000 Hz; rattle 200–2000 Hz (backlash,
    unloaded gears).

## 7. Limits

- The user-brief band set (45/55/80/118/130 Hz) is from a bus acoustic study
  we could not re-locate online; it is treated as authoritative input and is
  consistent with (a) the exact order kinematics and (b) the independently
  measured cavity modes in [5] and order tables in [3][4].
- Proprietary OEM recordings are never used or claimed; all synthesis is
  procedural (existing repo policy).
- Gear-mesh teeth counts are per-gear proxies (real gearboxes are
  proprietary); GMF formula and per-gear distinctness are exact, absolute Hz
  per gear is representative.
- Frequencies describe source kinematics; perceived loudness additionally
  depends on the cabin transfer function (covered by the inside/outside
  presets in the sound engine).
