# Human gait & seated coach passengers — research ledger

Numbers driving `tools/human_gait.js`, `tools/passenger_figures.js` and
`src/aura/sim/gait.hpp` (compiled 7 Dec 2026). Sources are public web pages
cited inline; nothing is traced from licensed material.

## Gait cycle (normal adult, comfortable speed)

| Quantity | Researched value | Source |
| --- | --- | --- |
| Stance / swing | 60-61% / 39-40% of cycle | Bone and Spine "Normal and Abnormal Gait Cycle"; Musculoskeletal Key "Gait Evaluation" |
| Sub-phases (Rancho Los Amigos) | IC 0%, loading 0-10%, midstance 10-30%, terminal stance 30-50%, preswing 50-60%, initial swing 60-73%, midswing 73-87%, terminal swing 87-100% | Bone and Spine; Musculoskeletal Key |
| Double support | ~20% of cycle (two ~10% windows); absent in running | Wikipedia "Gait cycle"; Oncourse gait lesson |
| Stride length | 1.4-1.7 m at comfortable speed; increases LOGARITHMICALLY with speed while cadence rises linearly | Musculoskeletal Key |
| Step length | ~0.7 m (half stride) | Oncourse gait lesson |
| Cadence | 90-120 steps/min; 115-120 at comfortable pace; fairly stable with age | Bone and Spine; Musculoskeletal Key |
| Comfortable speed | 1.2-1.4 m/s (free velocity 1.3 m/s ≈ 80 m/min; 90% of people 0.9-1.8) | Bone and Spine; Musculoskeletal Key |
| Cycle duration | ~1.1 s at normal speed | Musculoskeletal Key |
| Walking speed identity | speed = step length × cadence | Musculoskeletal Key |

Joint sagittal arcs (degrees, comfortable speed):

| Joint | Key values | Source |
| --- | --- | --- |
| Hip | +30 flexion at heel strike → −10 extension at terminal stance (~40° arc) | Bone and Spine; Musculoskeletal Key |
| Knee | 0-5° at contact; 15-20° flexion in loading response (shock absorption); ~60° peak in initial swing; 35-40° in preswing | Bone and Spine; Musculoskeletal Key |
| Ankle | neutral at contact; ~5° plantarflexion loading; ~10° dorsiflexion at heel rise; 15-20° plantarflexion at toe-off | Musculoskeletal Key "Gait Analysis" |

Model fit: `strideM(v) = 0.25 + 1.35·ln(1+v)` → 1.43 m at 1.4 m/s
(cadence 117 spm inside the 115-120 band), 1.12 m at 0.9 m/s (97 spm), tapering
to 1.64 m at 1.8 m/s. Phase advance is speed-coupled
(`phaseRate = v / stride`), which is exactly the v = step × cadence identity —
planted feet therefore never skate.

## Seated coach passengers

| Quantity | Researched value | Source |
| --- | --- | --- |
| Seat (cushion) height above floor | 39-43 cm (heavy bus) / 44-50 cm (coach); fixed seats ~43 cm | JES UTM 2021 Nigerian bus seat study; Cornell ergonomics notes |
| Popliteal height | 46-50 cm | JES UTM 2021 |
| Backrest recline | seat-to-back 105-125° (15-25° from vertical); comfort optimum 100-110° trunk-thigh; preferred backrest incline 13-15° | Kinglong C-3 seat spec; Cornell "Ergonomics of sitting" |
| Hip / knee angle (vehicle seating) | hip 95-120°, knee 95-135° (Rebiffe 1969) | D'Source seat design module |
| Cushion depth / width | 440-550 mm / ~480 mm (Grandjean) | D'Source |
| Sitting height (seat→vertex) | 83.2 ± 4.5 cm mean | JES UTM 2021 |

Applied: seated hip joint rides 0.07 m above the cushion top (gluteal tissue),
thigh near-horizontal, shin vertical, feet flat on the floor, trunk reclined
15° (105° seat-to-back), head counter-pitched to stay level.

## Wheelchair / accessibility

Not modelled; figures are ambulant project characters only.
