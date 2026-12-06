# MAN bench exercises and installed assembly inspection — development 16

**6 December 2026.** Continues [MAN construction arena 15](man_construction_15.md) and the [sample-led cabin / OEM option research 14](man_samples_14.md).

Open **`/man`**. This revision adds **transient reference-sample controls**, not new factory stock, real test equipment, safety evidence or a road release. The baseline remains the independent 12.101 m two-axle diesel study; 20 batches, six tyres, 18 double-seat modules and one five-place rear bench / 41 project passenger places remain unchanged.

## Why the bench representation changed

The first MAN factory created representative samples by flattening renderable meshes into a display group. That was sufficient for static viewing, but discarded the joint hierarchy needed for a meaningful recline, headrest or door demonstration.

`createArtifacts()` now preserves the original MAN transform hierarchy while filtering out every other kit. It retains only one representative wheel and one two-place module, while retaining all five rear places and both entry leaves. A non-matching renderable parent is replaced with a transform-only group when a matching descendant needs it. Bench samples still come from the same original MAN builders as the installed model; there is no imported Scania seat/cockpit or unrelated prop substitution.

The original finite-geometry reports, quantities, prerequisite graph and production semantics are unchanged. Added joint names/display-role metadata do not change the manufactured geometry or specification. **The existing `man-factory-v1` / `man-study-v3` saved orders remain compatible.**

## Sample-only exercises

Controls appear for the selected supported kit, but are disabled until that complete batch has been manufactured in the current MAN order. Existing installed batches also qualify because these are retained reference samples, not available stock. Core rig methods reject changes while the rig is disabled; this is a UI/workflow guard, not a tamper-proof inventory system.

| Selected kit | Transient controls | Limits / meaning |
| --- | --- | --- |
| Double-seat module | Extra recline and headrest lift | 0–0.20 rad extra recline (about 11.46°), 0–65 mm lift; both sample places move |
| Five-place rear bench | Headrest lift | All five sample headrests lift; rear backrests remain fixed |
| Entry set | Open / close both sample door leaves | Bounded 0–1.10 rad hinged animation; steps/risers/handrails stay fixed |
| Cockpit | Sample handwheel, reference media page, dim displays | ±540° illustrative wheel travel; a fixed parked 12-inch cluster and separate 7-inch reference pages |
| Lighting set | Off, cabin/reading, exterior, all lens groups | Private emissive-material changes; no voltage/current/thermal/light-distribution test |

**These are project visualization limits, not measured MAN adjustment travel, steering ratio or door kinematics.** The hinged entry demonstration is not an OEM plug-door mechanism. The cockpit rim does not steer the bench wheel sample or the assembled coach. Media/climate/status pages do not read CAN data, operate HVAC, play media or diagnose faults.

The seat feature choices remain informed by MAN’s March 2026 seating brochure, with optional equipment explicitly distinguished from standard equipment in revision 14. New controls add no claim that this is an exact ComfortLine/StyleLine model or a certified seat layout.

### Isolation and lifetime

- New `tools/man_bench.js` owns transient rig state, original pose references and private resources.
- Articulated bench nodes are clones. Their movement never changes the donor model or the separately built installed coach.
- Lighting materials and cockpit screen materials/textures are privately owned by their bench rigs. Lamp tests and display changes do not mutate other samples or the installed vehicle.
- The 12-inch cluster remains a **parked bench readout**. The media selector changes the separate 7-inch reference page; no live vehicle functions are implied.
- **Reset this sample** restores just that rig’s neutral pose/display/lamp state. Resetting the MAN production order disables and neutralizes its sample rigs; it does not reset another brand.
- Bench operations do not invoke production actions, write local storage, change made/checked/installed quantities, consume stock or mark a kit checked. Reloading restores the saved order but starts the transient exercises at neutral.
- Door updates clamp the time step to 100 ms; hidden tabs do not catch up with a large animation jump. Motion is user-triggered, not a continuous automatic demonstration.
- Cloned test materials and generated display textures are disposed once with the kit. Shared donor geometry/textures retain their original owner and are not disposed by each sample.

Manufacture → geometry-check → install remains the production workflow. Reference exercises are optional and **not** prerequisites masquerading as physical acceptance tests.

## Installed-only inspection views

The assembly selector offers:

1. **Assembled:** the ordinary installed-kit model.
2. **Shell / roof cutaway:** hides exterior shell/roof/glazing/caps/mirrors and the entry glazed leaves/stiles to expose fitted internal work. It does not create hidden inventory.
3. **Selected installed kit only:** isolates the currently selected kit **only if it is installed**. Selecting a manufactured-but-uninstalled kit leaves this bay view empty; use its reference bench instead.
4. **Illustrative exploded view:** applies bounded project offsets to the fitted kits. Wheels and side skins/glazing separate laterally, roof/HVAC lift, and front/rear groups separate longitudinally. These are **not real disassembly paths, tooling envelopes, validated lifting clearances or a factory installation sequence**.

`createAssemblyView()` caches the baseline local positions, restores them before each inspection update, reapplies the ordinary order visibility, and only then filters or offsets the installed geometry. This avoids incremental explosion drift or a cutaway accidentally revealing uninstalled parts. Offset conversion uses the model/parent transforms rather than assuming every mesh has the same local axes.

**Restore assembled view** resets the inspection pose without touching the order. Selecting a new kit, fitting a kit or restoring an order keeps the inspection filter consistent. On reload, the transient inspection mode returns to Assembled.

No acceptance badge, road driving, ADAS/braking check, verified mass/turning circle, homologation or new manufacturing kit is added.

## Validation scope

`tests/man_bench_tests.js` is explicit in CI. It checks:

- Hierarchical representative sample selection, two seat pivots, five fixed rear backs and both door pivots.
- Disabled/enabled rig guards, finite/clamped inputs, no unsupported page/circuit/prototype keys, exact neutral reset and no donor/assembly/order mutation.
- Separate cockpit display textures and lamp materials, and one-time disposal of their private resources.
- Empty/uninstalled bay safety in all inspection modes, selected-kit filtering, shell cutaway, repeated exploded/restored positions without drift, unchanged order snapshots and disposal reset.
- Same-origin script order in dedicated and shared-yard pages.

`tests/man_bench_browser_smoke.cjs` exercises the actual manufactured-only controls, visible cockpit textures and door animation, storage snapshot invariance, full 20-kit fitting, selected/cutaway/exploded views, reload-neutral transient state and 390px mobile width. It captures local ignored screenshots and page/shader errors.

These are local software/visual regressions, never material, electrical, ergonomic or road-safety certification.

### Recorded local results — 6 December 2026

- **36 workflow Node suites passed**, including the new bench suite. The focused
  bench suite also passed with a translated, rotated, non-uniformly scaled
  assembly root to exercise inspection offset/reset handling.
- **281 Python tests and both native CTest targets passed.**
- TypeScript type checking, Vite production build and the native preview build
  passed.
- The new actual-browser bench smoke passed twice, including a final run after
  improving sample camera targets/angles. The existing manufacturing browser
  smoke also passed: all 20 batches, prerequisite/check/install flow, 41 project
  places, save/reload/reset isolation and the shared yard were exercised.
- Reviewed captured desktop bench, cockpit, entry, cutaway and exploded views,
  plus the narrow-screen controls. No page or shader errors were reported by
  either browser suite. These checks are local, not remote CI or OEM validation.
- `git diff --check` passed. No commit, push, pull request or merge was performed.
