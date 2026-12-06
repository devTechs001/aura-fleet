# Scania / Irizar smart deck, entry controls and speakers — revision 10

Research checked 2026-12-06. Original procedural design and parked demonstration, not an OEM control unit, certified door controller, electrical diagram or CAN connection.

## References consulted before implementation

- [Irizar UK 2026 i8 technical catalogue](https://www.irizar.com/images/Experience/Birmingham%202026/UK_2026_irizar_catalogo_Tecnico_i8_ENG.pdf), driver/equipment sections: centre-HMI body-system controls, multiplexing, driver/guide microphones, Bosch Smart Series audiovisual equipment and electric key/button at the front door. Individual LEDs and optional night loading lights support the boarding scene hierarchy. Equipment varies by market/chassis; integral MX/ZF specifications are not used as Scania drivetrain evidence.
- Bosch Media Service, *Bosch turns the passenger cabin into an entertainment center*, 2017-10-19: steering-wheel commands, distinct driver/passenger audio zones, USB/AUX/media sources and driver/guide microphone arrangements informed the zone-control concept. The official product page and press article fetches failed; the indexed official press-release excerpt was available through search [1](https://www.bosch-presse.de/pressportal/de/en/bosch-turns-the-passenger-cabin-into-an-entertainment-center-130560.html). No unavailable full-page text was treated as read.

## Implemented controls

- Twelve extra labelled deck keys on a supported satin/soft-touch console: Boarding, Travel, Night, Auto close, Hold, Open, Close, Bell, Acknowledge, Mute, Zone and Manual.
- Five illuminated interior door-station keys and a weather-sealed exterior passenger-call key. Exterior call opens the door and latches a request until acknowledged. Button lights indicate active modes/call/hold/mute; short physical travel and text feedback confirm an action.
- **Focus touch console** and **Focus door station** bring the controls into view. The full accessible HTML pad has 48-pixel-high buttons. Physical controls use pointer events and CSS-pixel proximity (24 touch / 12 mouse); pinch, drag and cancelled gestures do not activate buttons. Hidden ancestors and rear-facing smart panels are excluded. The proximity selection is a usability aid, not a calibrated physical touchscreen.

## Explicit automation, never silent door motion by default

Boarding opens the door, selects bright lighting and requests the boarding chime. Travel closes the door and restores curtains/day lighting; it is blocked before making partial changes if Hold or simulated obstruction is on. Night selects dim lighting/night instruments and closes curtains, without forcing a door close.

**Optional timed close is off by default**. Once enabled, an eight-second countdown starts only after the door is fully open. Hold/obstruction cancels the countdown and inhibits *all* close paths, including the old entry button. A simulated obstruction while closing reopens the door. Manual cancels timed closing. This is an explicit user-operated parked demonstration, not a real obstruction sensor, certified interlock or road-driving controller.

## Speakers and sound

Sixteen fitted saloon speaker enclosures under the racks and two ceiling-mounted driver monitors, with alloy rings, recessed perforated grilles and a cradled gooseneck microphone prop. Eighteen modelled speakers is a custom visual layout, not an Irizar/Bosch installation claim.

Web Audio stays off until **Enable audio** is pressed. The boarding bell is an original synthetic two-tone chime, not an OEM recording. A chosen local audio file is played from an object URL in the browser, never uploaded. Volume/mute operate on the output; driver/saloon selection changes a stereo preview balance. This does **not** route eighteen physical sound channels or capture a microphone. Contexts/media/object URLs are cleaned up on disposal. There are no external music streams or autoplay permission bypasses.

## Manufacture and checks

Still 26 kit categories: console/microphone hardware belongs to `cockpit`, door station/call key to `entry`, speakers to `interior_trim`. Study `irizar-study-v10`, order `irizar-factory-v8` rejects earlier geometry/QC evidence. No Mercedes runtime/storage changes.

Unit checks cover guarded door sequences, countdown/reset/reopen, independent instances, bounds, speaker/console/station hardware, pixel tolerance, hidden/behind-camera targets, opt-in audio and resource lifecycle. Chromium checks exercise actual touch ray-picks, door-side controls, timed closing, holds/obstruction, original chime, local WAV playback, zone/mute and mobile controls. Logs/images are ignored `.cache/` artifacts.

### Executed validation

- All **29 workflow-targeted Node suites** passed (`.cache/js10-final.log`).
- **281 Python tests** and **2 CTest targets** passed. TypeScript typecheck, Vite build and C++ preview rebuild passed.
- Final Chromium touchscreen workflow passed after visual polish: actual physical deck/station taps, auto-close/hold/obstruction, reactive legacy door UI, enabled chime, in-memory local WAV, zone/mute, 390px mobile controls and hide/show focus. No page or shader errors (`.cache/smart10-final-browser.log`).
- Reviewed final deck and door-station screenshots: labels remain visible during press animation and station keys sit in front of trim.
- Final manufacturing Chromium regression passed: all 26 kits/47 places, reloads, actual bench picking, mobile selection and the adjacent Scania in the Mercedes shared yard; no page errors, Mercedes runtime unchanged (`.cache/factory10-browser.log`).
