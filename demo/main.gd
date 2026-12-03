extends Node2D
# AuraFleet Phase-7 slice 1: real body work on the Phase-6 vertical slice.
# Top-down driveable truck, interactive cockpit (doors/windows/wipers/lights/
# handbrake), OPENABLE body parts (hood / boot / fuel flap / battery cover),
# body dirt (rain muds it, the wash cleans it), engine bay with wear and
# GARAGE MECHANIC SESSIONS (hood open, worst part first, priced), paint from
# the vehicle JSON. ALL simulation runs in the GDExtension; this script only
# feeds inputs and paints state.

const ZONE_COLORS := [
	Color(0.25, 0.85, 0.35), # Depot (green)
	Color(0.95, 0.85, 0.20), # Fuel (yellow)
	Color(0.30, 0.65, 0.90), # Wash (blue)
	Color(0.95, 0.55, 0.15), # Garage (orange)
	Color(0.75, 0.35, 0.90), # Parking (purple)
]
const ZONE_NAMES := ["DEPOT", "FUEL", "WASH", "GARAGE", "PARKING"]
const PHASE_TEXT := [
	"Stop in the GREEN depot zone to load cargo",
	"Loading...",
	"HAUL: stop in the PURPLE bay to deliver",
	"Delivering...",
	"Delivered - cash earned! Keep driving",
]
const TRUCK_LEN := 9.0
const TRUCK_W := 2.5

var sim: AuraSimLoop
var loaded := false
var lane_polys: Array = []
var zone_polys: Array = []
var zone_types: Array = []
var cam: Camera2D
var hud := {}
var steer := 0.0
# Headless smoke-test mode (AURA_SMOKETEST=1): auto-drive, print, quit.
var smoke := false
var smoke_t := 0.0
var smoke_phase := 0
var paint := Color(0.93, 0.66, 0.23)
var lane_surfaces: Array = []
var lane_widths: Array = []
var bridge_decks: Array = []
var bridge_rails: Array = []
var tree_poses: Array = []
var tree_kinds: Array = []
var river_polys: Array = []
var streetlights: Array = []
var fleet_index := 4
const FLEET_FILES := [
	"res://data/vehicles/mercedes_tourismo.json",
	"res://data/vehicles/volvo_9900.json",
	"res://data/vehicles/man_lions_coach.json",
	"res://data/vehicles/marcopolo_dd.json",
	"res://data/vehicles/scania_touring.json",
	"res://data/vehicles/yutong_zk6122.json",
	"res://data/vehicles/speed_coach.json",
	"res://data/vehicles/city_bus.json",
	"res://data/vehicles/isuzu_mv123.json",
	"res://data/vehicles/isuzu_frr_shuttle.json",
	"res://data/vehicles/journey_midibus.json",
	"res://data/vehicles/coach.json",
	"res://data/vehicles/actros_mp4.json",
	"res://data/vehicles/scania_r730.json",
	"res://data/vehicles/man_tgx.json",
	"res://data/vehicles/daf_xf.json",
	"res://data/vehicles/renault_t.json",
	"res://data/vehicles/sleeper_tractor.json",
	"res://data/vehicles/rigid_truck.json",
	"res://data/vehicles/retro_classic.json",
	"res://data/vehicles/crane_utility.json",
	"res://data/vehicles/luxury_cruiser.json",
	"res://data/vehicles/mercedes_amg_gt.json",
	"res://data/vehicles/isuzu_mux.json",
]
const SURFACE_COLORS := [
	Color(0.24, 0.26, 0.30), # asphalt
	Color(0.42, 0.40, 0.36), # sett (cobbles)
	Color(0.55, 0.48, 0.36), # gravel
	Color(0.45, 0.35, 0.24), # dirt
	Color(0.30, 0.24, 0.18), # mud
	Color(0.28, 0.44, 0.20), # grass
]

func _ready() -> void:
	smoke = OS.get_environment("AURA_SMOKETEST") != ""
	sim = AuraSimLoop.new()
	add_child(sim)
	loaded = sim.load_world()
	if not loaded:
		push_error("AuraSim: world failed to load - check demo/data and the extension build")
		set_process(false)
		return
	for lane in sim.get_lane_count():
		lane_polys.append(sim.get_lane_poly(lane))
		lane_surfaces.append(sim.get_lane_surface(lane))
		lane_widths.append(sim.get_lane_width(lane))
	for b in sim.get_bridge_count():
		bridge_decks.append(sim.get_bridge_poly(b))
		bridge_rails.append([sim.get_bridge_rail(b, 0), sim.get_bridge_rail(b, 1)])
	for t in sim.get_tree_count():
		tree_poses.append(sim.get_tree_pose(t))
		tree_kinds.append(sim.get_tree_kind(t))
	for r in sim.get_river_count():
		river_polys.append(sim.get_river_poly(r))
	for sl in sim.get_streetlight_count():
		streetlights.append(sim.get_streetlight_pose(sl))
	for z in sim.get_zone_count():
		zone_polys.append(sim.get_zone_poly(z))
		zone_types.append(sim.get_zone_type(z))
	paint = sim.get_paint_color()
	cam = Camera2D.new()
	cam.zoom = Vector2(2.2, 2.2)
	add_child(cam)
	cam.make_current()
	_build_hud()
	if smoke:
		sim.cockpit_toggle_handbrake() # release the parking brake

func _process(dt: float) -> void:
	if not loaded:
		return
	var th := 0.0
	var br := 0.0
	if Input.is_action_pressed("throttle"):
		th = 1.0
	if Input.is_action_pressed("brake"):
		br = 1.0
	var steer_target := 0.0
	if Input.is_action_pressed("steer_left"):
		steer_target += 1.0
	if Input.is_action_pressed("steer_right"):
		steer_target -= 1.0
	steer = move_toward(steer, steer_target, 1.2 * dt)
	if smoke:
		# Spawn is inside the depot: wait for the loading hold, then haul.
		th = 0.8 if sim.get_job_phase() >= 2 else 0.0
	sim.set_player_inputs(th, br, steer)
	# Interactive cockpit (edge-triggered actions).
	if Input.is_action_just_pressed("door_left"):
		sim.cockpit_door(0, 0.0 if sim.get_cockpit_door(0) > 0.5 else 1.0)
	if Input.is_action_just_pressed("door_right"):
		sim.cockpit_door(1, 0.0 if sim.get_cockpit_door(1) > 0.5 else 1.0)
	if Input.is_action_just_pressed("window_left"):
		sim.cockpit_window(0, 0.0 if sim.get_cockpit_window(0) > 0.5 else 1.0)
	if Input.is_action_just_pressed("window_right"):
		sim.cockpit_window(1, 0.0 if sim.get_cockpit_window(1) > 0.5 else 1.0)
	if Input.is_action_just_pressed("wiper"):
		sim.cockpit_wiper((sim.get_cockpit_wiper() + 1) % 4)
	if Input.is_action_just_pressed("lights"):
		sim.cockpit_toggle_lights()
	if Input.is_action_just_pressed("handbrake"):
		sim.cockpit_toggle_handbrake()
	# Real body work (Phase 7): H hood, B boot, F fuel flap, G battery cover.
	if Input.is_action_just_pressed("hood"):
		sim.body_toggle(0)
	if Input.is_action_just_pressed("boot"):
		sim.body_toggle(1)
	if Input.is_action_just_pressed("fuel_flap"):
		sim.body_toggle(2)
	if Input.is_action_just_pressed("battery_cover"):
		sim.body_toggle(3)
	# Body rig (Phase 7.8): M folds mirrors, J toggles the first hold.
	if Input.is_action_just_pressed("mirror_fold"):
		sim.toggle_mirror_fold()
	if Input.is_action_just_pressed("hold_toggle"):
		sim.set_hold_target(0, 0.0 if sim.get_hold_open(0) > 0.5 else 1.0)
	sim.step_seconds(dt)
	var p := sim.get_player_position()
	var shake := sim.get_camera_shake()
	var jx := (randf() - 0.5) * shake * 6.0
	var jy := (randf() - 0.5) * shake * 6.0
	cam.position = Vector2(p.x + jx, -p.y + jy)
	# Speed zoom = the FOV widening of the 3D rig, in top-down form.
	cam.zoom = Vector2(2.2, 2.2).lerp(Vector2(1.7, 1.7),
			clampf(sim.get_camera_fov_add() / 12.0, 0.0, 1.0))
	_update_hud()
	queue_redraw()
	if smoke:
		_smoke_tick(dt)

func _unhandled_key_input(event: InputEvent) -> void:
	if not loaded or smoke or not (event is InputEventKey) or not event.pressed or event.echo:
		return
	var ke := event as InputEventKey
	if ke.keycode == KEY_BRACKETLEFT or ke.keycode == KEY_BRACKETRIGHT:
		var delta := 1 if ke.keycode == KEY_BRACKETRIGHT else -1
		fleet_index = posmod(fleet_index + delta, FLEET_FILES.size())
		if sim.load_world("res://data/worlds/four_biome_loop.json",
				FLEET_FILES[fleet_index], 6):
			sim.set_livery(0)
			paint = sim.get_paint_color()
	elif ke.keycode == KEY_K:
		var lc := sim.get_livery_count()
		if lc > 0:
			sim.set_livery((sim.get_livery_index() + 1) % lc)
			paint = sim.get_paint_color()

func _draw() -> void:
	if not loaded:
		return
	# Grass ground: a wide field under everything (the world's off-road).
	draw_rect(Rect2(-1400, -1100, 2600, 2100), Color(0.22, 0.38, 0.16))
	# Rivers (under the bridges): blue flow bands.
	for rp in river_polys:
		if rp.size() >= 2:
			draw_polyline(rp, Color(0.20, 0.42, 0.65), 12.0)
	# Trees: kind-colored crowns with a trunk dot (conifers darker).
	for i in tree_poses.size():
		var tp: Vector2 = tree_poses[i]
		var p2 := Vector2(tp.x, -tp.y)
		var kind: int = tree_kinds[i]
		var crown := Color(0.16, 0.34, 0.12) if kind == 1 else Color(0.20, 0.42, 0.16)
		if kind == 2:
			crown = Color(0.45, 0.44, 0.42)  # rock
		draw_circle(p2, 3.2 if kind == 1 else 2.6, crown)
		draw_circle(p2, 0.8, Color(0.30, 0.22, 0.14))
	# Road centerlines, colored by surface type (asphalt/sett/gravel/dirt).
	for i in lane_polys.size():
		var st_i: int = lane_surfaces[i]
		var road := Color(0.24, 0.26, 0.30)
		if st_i >= 0 and st_i < SURFACE_COLORS.size():
			road = SURFACE_COLORS[st_i]
		draw_polyline(lane_polys[i], road, lane_widths[i])
	# Bridge decks (thick) + rails on both sides.
	for d in bridge_decks.size():
		if bridge_decks[d].size() >= 2:
			draw_polyline(bridge_decks[d], Color(0.35, 0.36, 0.40), 16.0)
			for rail in bridge_rails[d]:
				draw_polyline(rail, Color(0.80, 0.82, 0.85), 2.5)
	# Service zones, drawn wider on top.
	for i in zone_polys.size():
		var zt: int = zone_types[i]
		if zt >= 0 and zt < ZONE_COLORS.size() and zone_polys[i].size() >= 2:
			draw_polyline(zone_polys[i], ZONE_COLORS[zt], 13.0)
	# AI traffic.
	for i in sim.get_agent_count():
		var ap := sim.get_agent_position(i)
		draw_circle(Vector2(ap.x, -ap.y), 4.0, Color(0.62, 0.68, 0.78))
	# Player truck: a rotated rectangle with a cab block, painted in the
	# vehicle's data-driven color, dulled by body dirt (mud/dust film).
	var pp := sim.get_player_position()
	var yaw := sim.get_player_yaw()
	var pos := Vector2(pp.x, -pp.y)
	var fwd := Vector2(cos(yaw), -sin(yaw))
	var right := Vector2(sin(yaw), cos(yaw))
	var shell_len := maxf(4.5, sim.get_shell_length())
	var shell_w := maxf(1.8, sim.get_shell_width())
	var hl := shell_len * 0.5
	var hw := shell_w * 0.5
	var corners := PackedVector2Array([
		pos + fwd * hl + right * hw, pos + fwd * hl - right * hw,
		pos - fwd * hl - right * hw, pos - fwd * hl + right * hw,
	])
	var body_paint := paint.lerp(Color(0.45, 0.38, 0.28),
			sim.get_body_dirt() * 0.7)
	draw_colored_polygon(corners, body_paint)
	var cab := PackedVector2Array([
		pos + fwd * hl + right * hw, pos + fwd * hl - right * hw,
		pos + fwd * (hl - 2.2) - right * hw, pos + fwd * (hl - 2.2) + right * hw,
	])
	draw_colored_polygon(cab, Color(0.35, 0.58, 0.85))
	_draw_body_rig(pos, fwd, right)
	# Wipers working? Draw the swept arc when it is raining and they run.
	if sim.get_audio_wiper_hz() > 0.0:
		draw_arc(pos + fwd * (hl - 1.0), shell_w * 1.6,
				-0.6 + yaw, 0.6 + yaw, 12, Color(1, 1, 1, 0.25), 2.0)
	# Headlight cone when the (effective) lamps are on.
	if sim.get_dash_lights():
		var cone := PackedVector2Array([
			pos + fwd * (hl - 0.2) + right * 0.9,
			pos + fwd * (hl - 0.2) - right * 0.9,
			pos + fwd * (hl + 14.0) - right * 5.0,
			pos + fwd * (hl + 14.0) + right * 5.0,
		])
		draw_colored_polygon(cone, Color(1.0, 0.97, 0.85, 0.22))
	# Career line (Phase 8): wallet + day + hired drivers.
	var hired := 0
	for di in sim.get_driver_count():
		if sim.is_driver_hired(di):
			hired += 1
	draw_string(ThemeDB.fallback_font, Vector2(16, 20),
			"€%d · day %d · drivers %d" % [
				int(sim.get_career_balance()),
				sim.get_career_day(), hired],
			HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color(1, 0.95, 0.7))
	# Mud pits (7.9d).
	for mi in sim.get_mud_count():
		var mp := sim.get_mud_pose(mi)
		draw_circle(Vector2(mp.x, -mp.y), sim.get_mud_radius(mi),
				Color(0.28, 0.22, 0.15))
	# Buildings (7.9b): footprints by kind, windows lit at night.
	for bi in sim.get_building_count():
		var bp := sim.get_building_pose(bi)
		var dims := sim.get_building_dims(bi)
		var bcol := Color(0.55, 0.57, 0.60)
		match sim.get_building_kind(bi):
			1: bcol = Color(0.61, 0.54, 0.44)
			2: bcol = Color(0.47, 0.50, 0.54)
			3: bcol = Color(0.42, 0.46, 0.57)
		if dark > 0.35:
			bcol = bcol.lerp(Color(1.0, 0.9, 0.6), 0.25)
		draw_rect(Rect2(bp.x - dims.x * 0.5, -bp.y - dims.y * 0.5,
				dims.x, dims.y), bcol, true)
	# Streetlight glows at night (ON below the sim threshold).
	var dark := sim.get_darkness()
	if dark > 0.35:
		for slp in streetlights:
			var gp := Vector2(slp.x, -slp.y)
			draw_circle(gp, 2.0, Color(1.0, 0.9, 0.55, 0.5))
			draw_circle(gp, 0.7, Color(1.0, 0.95, 0.7, 0.9))
	# Night overlay: the sky darkness dims the whole top-down world.
	if dark > 0.01:
		var sky := sim.get_sky_color()
		draw_rect(Rect2(-1400, -1100, 2600, 2100),
				Color(1.0 - sky[0], 1.0 - sky[1], 1.0 - sky[2],
						dark * 0.55))

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var box := VBoxContainer.new()
	box.position = Vector2(16, 12)
	box.add_theme_constant_override("separation", 4)
	layer.add_child(box)
	for key in ["speed", "fuel", "job", "warn", "help"]:
		var l := Label.new()
		l.text = ""
		if key == "help":
			l.add_theme_font_size_override("font_size", 13)
			l.modulate = Color(0.85, 0.88, 0.95, 0.85)
		elif key == "job":
			l.add_theme_font_size_override("font_size", 18)
			l.modulate = Color(1.0, 0.9, 0.4)
		elif key == "warn":
			l.add_theme_font_size_override("font_size", 14)
			l.modulate = Color(1.0, 0.45, 0.35)
		else:
			l.add_theme_font_size_override("font_size", 22)
		box.add_child(l)
		hud[key] = l

func _update_hud() -> void:
	var gear := sim.get_dash_gear()
	var gear_txt := "R" if gear < 0 else ("N" if gear == 0 else str(gear))
	var tod := sim.get_time_of_day()
	var hh := int(floor(tod)) % 24
	var mm := int(floor(fmod(tod, 1.0) * 60.0))
	var phase := "DAY" if sim.get_darkness() < 0.35 else ("NIGHT" if sim.get_darkness() > 0.85 else "DUSK")
	hud["speed"].text = "%02d:%02d %s  %5.1f km/h  Gear %s  %4d rpm" % [
		hh, mm, phase, sim.get_dash_speed(), gear_txt,
		int(sim.get_dash_rpm())]
	var tanks := int(round(sim.get_dash_fuel() * 10.0))
	var bar := ""
	for i in 10:
		bar += "#" if i < tanks else "."
	hud["fuel"].text = "Fuel [%s] %3d%%   EUR %.2f" % [
		bar, int(round(sim.get_dash_fuel() * 100.0)), sim.get_job_money()]
	var phase := sim.get_job_phase()
	hud["job"].text = PHASE_TEXT[clampi(phase, 0, PHASE_TEXT.size() - 1)]
	# Surface + environment + daylight readout (Phases 7.3-7.5).
	var warn := ""
	if sim.get_dash_handbrake():
		warn += "  (P) HANDBRAKE"
	if sim.get_dash_door_ajar():
		warn += "  DOOR AJAR"
	if sim.get_dash_blown_front() or sim.get_dash_blown_rear():
		warn += "  TIRE BLOWN"
	if sim.get_dash_engine_warning():
		warn += "  ENGINE"
	if sim.get_dash_hood_open():
		warn += "  HOOD OPEN"
	if sim.get_dash_service_due():
		warn += "  SERVICE DUE"
	if sim.get_dash_lights():
		warn += "  | lights on"
	if sim.is_on_bridge():
		warn += "  [BRIDGE rails]"
	if sim.get_rail_events() > 0:
		warn += "  rail hits: %d" % sim.get_rail_events()
	if sim.is_in_water():
		warn += "  IN THE WATER!"
	if sim.get_tree_hits() > 0:
		warn += "  tree hits: %d" % sim.get_tree_hits()
	if sim.get_surface_dust() > 0.3:
		warn += "  dust %d%%" % int(round(sim.get_surface_dust() * 100.0))
	if sim.get_surface_spray() > 0.3:
		warn += "  spray %d%%" % int(round(sim.get_surface_spray() * 100.0))
	hud["warn"].text = ("Surface: %s mu %.2f vis %3d%%" % [
		sim.get_surface_name().to_upper(), sim.get_surface_mu(),
		int(round(sim.get_visibility() * 100.0))]) + \
		("   " + warn if warn.strip_edges() != "" else "")
	var wmode := "auto" if sim.get_cockpit_wiper() > 0 else "off"
	var eng := sim.get_audio_firing_hz()
	var bars := "▁▂▃▄▅▆▇"
	var h := clampi(int(round(sim.get_audio_load() * 6.0)), 0, 6)
	var road := clampi(int(round(sim.get_road_noise_gain() * 6.0)), 0, 6)
	hud["help"].text = ("%s  [%s · %s · cabin:%s · dash:%s · wrap:%s]\n" +
		"W/S drive  A/D steer  SPACE handbrake  [ / ] switch 14-vehicle fleet  K cycle skin\n" +
		"Q/E doors  R/T windows  V wipers(%s)  L lights  H hood  B boot  F fuel  G battery  M mirrors  J hold\n" +
		"Zones: GREEN load  PURPLE deliver  YELLOW fuel  BLUE wash  ORANGE garage\n" +
		"audio: %3dHz %s turbo %3d%% road %s  events %d") % [
			sim.get_vehicle_display_name(), sim.get_shell_casing(), sim.get_axle_layout(),
			sim.get_cabin_flavour(), sim.get_dash_flavour(), sim.get_livery_pattern(),
			wmode, int(round(eng)), bars.substr(0, h + 1),
			int(round(sim.get_turbo_gain() * 100.0)), bars.substr(0, road + 1),
			sim.get_audio_event_count()]
	# Play the one-shots (shell-side sounds; consume the queue).
	for e in sim.get_audio_event_count():
		var name := sim.get_audio_event_name(e)
		if name == "gear_shift" or name == "air_brake_release":
			pass  # hook up AudioStreamPlayer one-shots here
	sim.clear_audio_events()
	# Engine bay readout while the hood is up; mechanic session progress.
	var gp := sim.get_garage_part()
	if gp >= 0:
		hud["fuel"].text += "\n  MECHANIC: %s %3d%%" % [
			garage_part_name(gp), int(round(sim.get_garage_progress() * 100.0))]
	elif sim.get_dash_hood_open():
		var worst := -1
		var worst_v := 1.1
		for i in 6:
			var cv: float = sim.get_bay_condition(i)
			if cv < worst_v:
				worst_v = cv
				worst = i
		hud["fuel"].text += "\n  Bay worst: %s %3d%%" % [
			bay_part_name(worst), int(round(worst_v * 100.0))]

func bay_part_name(i: int) -> String:
	return ["Oil change", "Coolant top-up", "Brake fluid", "Air filter",
			"Drive belt", "Battery"][clampi(i, 0, 5)]

func garage_part_name(i: int) -> String:
	return bay_part_name(i)

func _smoke_tick(dt: float) -> void:
	smoke_t += dt
	var phase := sim.get_job_phase()
	if phase != smoke_phase:
		smoke_phase = phase
		print("SMOKE phase -> ", phase, "  speed=", sim.get_dash_speed(),
				"  money=", sim.get_job_money())
	if smoke_t >= 10.0:
		var ok := sim.get_dash_speed() > 2.0 and sim.get_job_phase() >= 2
		print("SMOKE DONE ok=", ok, " speed=", sim.get_dash_speed(),
				" phase=", sim.get_job_phase(), " fuel=",
				sim.get_job_fuel())
		get_tree().quit(0 if ok else 1)


# Phase 7.8: generic body-rig rendering — every part drawn from its data
# anchor + live state (doors swing, holds drop, mirrors fold, cracks show).
func _draw_body_rig(pos: Vector2, fwd: Vector2, right: Vector2) -> void:
	var n := sim.get_body_part_count()
	for i in n:
		var kind := sim.get_body_part_kind(i)
		var bx := sim.get_body_part_x(i)
		var by := sim.get_body_part_y(i)
		var bw := sim.get_body_part_w(i)
		var bh := sim.get_body_part_h(i)
		var st := sim.get_body_part_state(i)
		var brk := sim.get_body_part_broken(i)
		# Rig frame: x measured from the REAR bumper -> centre offset.
		var dx := bx - sim.get_shell_length() * 0.5
		var anchor := pos + fwd * dx + right * (-by)
		match kind:
			"panel":
				var wear := st
				var pc := paint.lerp(Color(0.32, 0.30, 0.27), wear * 0.8)
				_rot_rect(anchor, fwd, right, bw, bh, pc)
			"wheel":
				draw_circle(anchor, maxf(bw, bh) * 0.5,
						Color(0.13, 0.13, 0.15))
				draw_circle(anchor, maxf(bw, bh) * 0.22,
						Color(0.62, 0.64, 0.70))
			"door":
				var swing := st * 0.9
				var da := anchor + right * (-bh * 0.5 * signf(by)) \
						+ fwd * (swing * 0.5)
				_rot_rect(da, fwd, right, bw, bh,
						Color(0.30, 0.52, 0.75).lerp(
							Color(0.16, 0.30, 0.45), st))
			"hold":
				var drop := st * 0.55
				var ha := anchor + right * (signf(by) * drop)
				_rot_rect(ha, fwd, right, bw, bh,
						Color(0.55, 0.58, 0.64).lerp(
							Color(0.24, 0.26, 0.30), st))
			"mirror":
				var fold := sim.get_mirror_fold()
				var ma := anchor + right * (-signf(by) * fold * 0.45)
				if brk:
					draw_circle(ma, 0.16, Color(0.35, 0.1, 0.1))
				else:
					_rot_rect(ma, fwd, right, bw, bh,
							Color(0.18, 0.20, 0.24))
			"windscreen":
				var crack := sim.get_windscreen_crack()
				var gc := Color(0.62, 0.78, 0.88, 0.55)
				if crack > 0.01:
					gc = gc.lerp(Color(0.85, 0.88, 0.92, 0.6), crack)
				_rot_rect(anchor, fwd, right, bw, bh, gc)
				if crack >= 0.33:
					draw_line(anchor + fwd * -0.2, anchor + right * 0.5,
							Color(0.95, 0.97, 1.0, 0.7), 0.06)
					draw_line(anchor + fwd * -0.2, anchor + right * -0.6,
							Color(0.95, 0.97, 1.0, 0.7), 0.06)
			"screen":
				var glow := 0.35 + 0.4 * sim.get_darkness()
				draw_circle(anchor, 0.18, Color(0.35, 0.62, 0.95, glow))

func _rot_rect(center: Vector2, fwd: Vector2, right: Vector2,
		w: float, h: float, color: Color) -> void:
	var fw := fwd * (w * 0.5)
	var rh := right * (h * 0.5)
	draw_colored_polygon(PackedVector2Array([
		center + fw + rh, center + fw - rh,
		center - fw - rh, center - fw + rh,
	]), color)
