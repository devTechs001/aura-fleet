# Reference-led driver lounge and passenger media — pass 09

6 December 2026. The existing Explore coach is refined in place: 55 passenger places plus driver, eight tyres, one middle entry, grounded suspension, saved-lot protections and the existing Production inspection workflow remain.

## References actually reviewed

1. [Daimler Truck: Safety Coach Tourismo 15 RHD, 16 September 2024](https://www.daimlertruck.com/en/newsroom/pressrelease/safety-coach-mercedes-benz-tourismo-15-rhd-test-vehicle-in-detail-53260033). Full text retrieved: an elegantly arched cockpit flowing into the passenger side, clearly arranged instruments, leather multifunction wheel, right-side infotainment with touch/buttons/rotaries, driver climate, powered luggage flaps, speakers and passenger monitors. This informs the continuous dashboard moulding and grouped controls rather than scattered free-standing boxes.
2. [Mercedes-Benz Tourismo model page](https://www.mercedes-benz-bus.com/int/en/models/tourismo-rhd.html). Image search returned a current manufacturer cockpit photograph; downloaded and visually reviewed the instrument binnacle, dark low-glare dashboard, integrated right media panel, paired vents, switch rows, multifunction wheel and recessed cup holder. This photograph is a layout reference, not proof that every shown feature belongs to the 2024 test vehicle.
3. [Mercedes-Fans Tourismo introduction](https://www.mercedes-fans.de/magazin/sternstunde/der-nachfolger-des-europaeischen-bestsellers-der-neue-hochdecker-reisebus-mercedes-benz-tourismo.12066). A second downloaded cockpit photograph was visually reviewed for the sweeping passenger-side dash, raised central instrument cowl, storage and driver access. No photograph is embedded as the game's dashboard texture.
4. [MEKRA Lang bus mirror/camera catalogue](https://bus-news.com/wp-content/uploads/sites/4/2020/08/MEKRA-Lang-Bus-Catalog.pdf), introductory/coach-system pages retrieved. Coach mirror systems offer main and wide-angle glass, adjustable/folding mounting systems, heaters and optional camera/entry-light equipment. This informs roof-hung supports, separate main/wide-angle faces and functional fold/aim/heater state. The custom arm shape is not claimed to be an exact Tourismo or MEKRA part.

The supplied samples and earlier technical research remain in the previous research notes. Downloaded comparison images are kept only in ignored `.cache/coach09-reference/`; no external photos were added to the distributable game assets.

## Driver workspace redesign

### Continuous, modern dashboard

The experience no longer uses the detached catalogue cockpit's shelf-and-floating-box arrangement. Its own `buildModernCoachCockpit` constructs electronics and wheel mounts around an actual **manufactured dashboard moulding kit**:

- Curved full-width shell with a shaped cross-section and softened edges.
- Arched, shaded instrument binnacle and curved hood lip; instrument face sits in its opening.
- A right-side media console enclosing its touchscreen, eight grouped rockers and three rotary controls.
- Integrated circular vents with actual louvres, flush demister outlets, satin waist line, padded knee treatment, side armrest and recessed cup holder.
- Separate ignition, transmission selector, parking brake, gooseneck PA microphone, USB/power recesses, opening storage drawers and pedals.
- Dark low-glare technical surfaces with reduced environmental reflectance, black leather wheel and rich cognac upholstery. Metallic highlights remain on fittings rather than turning the complete dashboard white/silver.

The generic detached catalogue cockpit is unchanged. It remains a study available in Production; this pass replaces only the furnished experience cockpit.

### Deck floor and glass removal

Both the translucent driver-side divider and the smoked glass behind the driver workplace are removed. Low padded leather bulkheads flank the open aisle instead. The two protective **middle-entry** seat shields remain; they are not driver-deck glass.

A second new manufacture-first kit adds a dark patterned driver mat, seven fan-like inlay lines, perimeter detailing, correctly oriented OBSIDIAN / DRIVER LOUNGE lettering, carpeted stair treads, bronze stair nosings and pleated cognac lower side upholstery. The mat sits below the pedals and no raised ornament obstructs the walking path.

### Clickable controls and useful transport functions

The eight rockers and rotary knobs now work in **both** touch and physical presentation modes; selecting touch no longer makes the 3D rockers inert. The touchscreen retains its touch-mode hit regions and physical mode remains available with a matching HTML switch bank.

Eight top/side-deck technology keys operate real local state:

| Key | Behaviour |
|---|---|
| FOLD | Smoothly fold/unfold both roof-hung mirrors |
| HEAT | Toggle mirror-heater state/indicators |
| PA | Nine-second passenger attention banner and opt-in attention chime |
| READ | Toggle installed reading-light lenses under the cabin-light master |
| STATUS | Cycle driving, comfort, service/TPM and parking-surround pages |
| MEDIA | Cycle automatic, scenic, route preview, lounge and safety content |
| RET | Cycle stationary retarder demonstration levels 0–3; shown in instruments |
| MOOD | Warm, soft or night-rest cabin-light intensity |

A distinct **pneumatic middle-entry lever** opens/closes the door. It is separate from the R/N/D selector: changing gear does not operate a passenger door. The lever, key, brake, drawers, screen tiles, wheel keys and switch bank are all routed through `experience.interact` and shared validated state. The top-deck keys have text legends and corresponding accessible HTML controls.

The instrument display is redrawn on relevant state changes, with restrained arcs/numerals, park/gear/entry status, climate/media, a nominal eight-tyre TPM layout and a reversing-responsive parking schematic. Nominal pressures, voltages and parking graphics are explicitly labelled **local demonstrations**, not live sensors or a real 360° camera feed. The stationary workshop is not presented as a driving/autonomous system.

## Passenger experience

Eight new recessed speaker pods include cones and physical grille slots. A PA microphone is installed at the driver console. PA shows an attention/announcement banner on the passenger monitors; a two-note Web Audio chime plays only if the user already enabled sound, with volume/mute respected. It never requests microphone permission, records speech or implies a working speech-broadcast backend.

The passenger monitor faces share **one reusable canvas texture**, updated at at most five simulation frames per second rather than allocating a texture every animation frame. Content includes:

- A subtly animated original scenic landscape.
- A clearly labelled local journey/route preview.
- A calm cabin lounge animation.
- A seat-belt/aisle/entry safety briefing.

Automatic mode chooses a different next scene with varied 9–16-second dwell and a fade-in; it does not immediately repeat, flicker between random frames, stream online video or call a media service. A per-experience random seed varies later programme order across visits. Screens-off pauses programme time. PA overlays are synchronized, and manual programme selection is available. The scene history is bounded to 32 entries.

## Mirrors, wheels and rear

The previous lower stalks are replaced by **roof-mounted hanging arms**, sealed rounded heads and separate rear-facing main/wide-angle glass. Mirror heads fold from the roof pivots, main-glass aiming is bounded and heater indicators follow state. Reflection remains the workshop's filtered environment; these mirrors are not live rear-scene render targets or calibrated visibility simulations. No expensive extra per-frame scene cameras were introduced.

Sixty gold hexagonal nut covers fit the ten nuts on each of the six outer wheel ends. They are one instanced draw, follow steer/tag angles, remain grounded and do not add extra hubs/brakes to the inner drive tyres. The drive pairs still share six total wheel-end brakes across eight tyres.

The rear bumper now wraps farther into both side skirts with a full-width rounded lower edge. Its diffuser/fins sit proud of the rear exterior surface rather than disappearing behind the new bumper. Four recessed parking-sensor details complete the lower rear while the existing closed lamp sockets and opening service hatch remain intact.

## Manufacture-first workflow and budgets

The workbench has **14 actual kits**: new dashboard mouldings and driver-lounge trim/speakers join the twelve existing kits. Replacing dashboard mouldings retains the live cluster, touchscreen and controls; mirror replacements rebind their live fold/aim/heater update; gold covers belong to the existing grounded running-gear kit. Manufacture → inspect → assemble gates, revisions, resource disposal and unchanged Production/saved lots are retained.

Final Node model: **791 geometry-bearing objects / 766,144 stored vertices**, inside the existing 850 / 800,000 limits. The object count is lower than pass 08 because the old experience cockpit was replaced, not buried under new geometry. Browser-only labels add a few faces; no extra dynamic lights or mirror scene-render passes were added.

## Validation

- `tests/coach_driver_lounge_tests.js`: removed driver glass/retained entry shields, actual curved dashboard kit, floor/stairs/leather/speakers, all rocker input modes, top-deck functions, independent door/gear levers, roof-mirror fold/aim/heat, PA timeout/read/mood/retarder pages, non-repeating/paused passenger content, gold cover transforms, rear wrap and replacement/disposal/state preservation, finite transforms and existing budgets. Added to CI.
- Finishing tests now manufacture/replace all fourteen kits; earlier experience/continuity tests were updated specifically for the user-directed glass removal and always-clickable rockers.
- `tests/coach_driver_lounge_browser_smoke.cjs`: live selectors and reused animated texture, fold/aim/heat, mood/read/retarder/PA controls, real canvas pneumatic-lever click, new kit gates, mobile and unchanged Production/lots.
- Final browser and visual outcomes are recorded in the main [coach guide](../COACH_EXPERIENCE.md). Generated screenshots remain ignored `.cache/coach09/` files.
