extends Node3D
## Native On-Metal 3D World Driver for AuraFleet (Godot 4.6+ Forward+).
##
## Streams real 2 km county map tiles, cross-tile roads, 3D elevated viaducts,
## source building footprints, and the 12-bay Central Bus Station (way/125299163)
## directly from C++20 `AuraSimLoop` (`SimLoopBridge::loadSourceMap`).

const SurfaceFrames = preload("res://godot/scripts/road_surface_frames.gd")

const VEHICLE_DEF_REL := "data/vehicles/mercedes_tourismo.json"
const DEFAULT_MAP_REL := "data/generated/nairobi_upload_models_v1"
const FALLBACK_WORLD_REL := "data/scenes/cbd_terminal.json"

const CAMERA_MODES := [
	"chase", "cockpit", "hood", "orbit", "aerial", "curbside", "wheel",
	"station-overview", "platform", "ticket-hall",
	"front-quarter", "rear-quarter", "mirror-left", "passenger"
]

var sim: Object = null
var world_root: Node3D
var tiles_root: Node3D
var bridges_node: MeshInstance3D
var bridge_struct_node: MeshInstance3D
var signals_root: Node3D
var station_root: Node3D
var coach_root: Node3D
var coach_wheels: Array[Node3D] = []
var camera: Camera3D
var sun: DirectionalLight3D
var env_node: WorldEnvironment

var loaded_tile_nodes := {}
var last_cell := Vector2i(999999, 999999)
var wheel_spin_rad := 0.0
var cam_index := 0
var orbit_yaw := -0.55
var orbit_pitch := 0.34
var orbit_dist := 24.0
var rmb_dragging := false
var hud_visible := true
var role_drawer: PanelContainer

# Compact non-blocking native HUD references
var hud_panel: PanelContainer
var speed_label: Label
var status_label: Label
var auto_btn: Button
var park_btn: Button
var cam_select: OptionButton

var mat_ground: StandardMaterial3D
var mat_asphalt: StandardMaterial3D
var mat_bridge: StandardMaterial3D
var mat_bridge_struct: StandardMaterial3D
var mat_kerb: StandardMaterial3D
var mat_marking: StandardMaterial3D
var mat_sig_pole: StandardMaterial3D
var mat_sig_red: StandardMaterial3D
var mat_sig_amber: StandardMaterial3D
var mat_sig_green: StandardMaterial3D
var mat_sig_off: StandardMaterial3D
var mat_building: StandardMaterial3D
var mat_apron: StandardMaterial3D
var mat_coach_body: StandardMaterial3D
var mat_coach_glass: StandardMaterial3D
var mat_tyre: StandardMaterial3D
var signal_lenses := []
var last_signal_count := -1


func _ready() -> void:
	_init_materials()
	_init_environment()
	_init_scene_graph()
	_init_hud()
	_boot_cpp_simulation()


func _init_materials() -> void:
	mat_ground = StandardMaterial3D.new()
	mat_ground.albedo_color = Color(0.53, 0.54, 0.52)
	mat_ground.roughness = 0.96

	mat_asphalt = StandardMaterial3D.new()
	mat_asphalt.albedo_color = Color(0.20, 0.21, 0.23)
	mat_asphalt.roughness = 0.88

	mat_bridge = StandardMaterial3D.new()
	mat_bridge.albedo_color = Color(0.24, 0.25, 0.28)
	mat_bridge.roughness = 0.84

	mat_bridge_struct = StandardMaterial3D.new()
	mat_bridge_struct.albedo_color = Color(0.62, 0.63, 0.60)
	mat_bridge_struct.roughness = 0.88

	mat_kerb = StandardMaterial3D.new()
	mat_kerb.albedo_color = Color(0.67, 0.68, 0.65)
	mat_kerb.roughness = 0.90

	mat_marking = StandardMaterial3D.new()
	mat_marking.albedo_color = Color(0.92, 0.90, 0.82)
	mat_marking.roughness = 0.72

	mat_sig_pole = StandardMaterial3D.new()
	mat_sig_pole.albedo_color = Color(0.23, 0.27, 0.29)
	mat_sig_pole.metallic = 0.45
	mat_sig_pole.roughness = 0.50

	mat_sig_red = StandardMaterial3D.new()
	mat_sig_red.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat_sig_red.albedo_color = Color(1.0, 0.23, 0.18)

	mat_sig_amber = StandardMaterial3D.new()
	mat_sig_amber.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat_sig_amber.albedo_color = Color(1.0, 0.72, 0.18)

	mat_sig_green = StandardMaterial3D.new()
	mat_sig_green.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat_sig_green.albedo_color = Color(0.16, 0.89, 0.47)

	mat_sig_off = StandardMaterial3D.new()
	mat_sig_off.albedo_color = Color(0.14, 0.16, 0.17)
	mat_sig_off.roughness = 0.60

	mat_building = StandardMaterial3D.new()
	mat_building.vertex_color_use_as_albedo = true
	mat_building.roughness = 0.82

	mat_apron = StandardMaterial3D.new()
	mat_apron.albedo_color = Color(0.35, 0.36, 0.38)
	mat_apron.roughness = 0.90

	mat_coach_body = StandardMaterial3D.new()
	mat_coach_body.albedo_color = Color(0.91, 0.63, 0.22)
	mat_coach_body.metallic = 0.25
	mat_coach_body.roughness = 0.38

	mat_coach_glass = StandardMaterial3D.new()
	mat_coach_glass.albedo_color = Color(0.11, 0.16, 0.21, 0.82)
	mat_coach_glass.roughness = 0.12
	mat_coach_glass.metallic = 0.35

	mat_tyre = StandardMaterial3D.new()
	mat_tyre.albedo_color = Color(0.11, 0.11, 0.12)
	mat_tyre.roughness = 0.92


func _init_environment() -> void:
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.24, 0.49, 0.82)
	sky_mat.sky_horizon_color = Color(0.72, 0.82, 0.92)
	sky_mat.ground_horizon_color = Color(0.58, 0.60, 0.58)
	sky_mat.ground_bottom_color = Color(0.42, 0.44, 0.42)

	var sky := Sky.new()
	sky.sky_material = sky_mat

	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.ssao_enabled = true
	env.fog_enabled = true
	env.fog_density = 0.00022
	env.fog_aerial_perspective = 0.45

	env_node = WorldEnvironment.new()
	env_node.environment = env
	add_child(env_node)

	sun = DirectionalLight3D.new()
	sun.light_energy = 1.35
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 420.0
	sun.rotation_degrees = Vector3(-56.0, 38.0, 0.0)
	add_child(sun)


func _init_scene_graph() -> void:
	world_root = Node3D.new()
	world_root.name = "WorldRoot"
	add_child(world_root)

	# Quiet neutral regional ground plane (matches browser preview ground policy)
	var ground_mesh := PlaneMesh.new()
	ground_mesh.size = Vector2(36000.0, 36000.0)
	var ground_inst := MeshInstance3D.new()
	ground_inst.mesh = ground_mesh
	ground_inst.material_override = mat_ground
	ground_inst.position = Vector3(1200.0, -0.32, 0.0)
	world_root.add_child(ground_inst)

	tiles_root = Node3D.new()
	tiles_root.name = "StreamedTiles"
	world_root.add_child(tiles_root)

	bridges_node = MeshInstance3D.new()
	bridges_node.name = "ElevatedBridges"
	bridges_node.material_override = mat_bridge
	world_root.add_child(bridges_node)

	bridge_struct_node = MeshInstance3D.new()
	bridge_struct_node.name = "ElevatedBridgeStructure"
	bridge_struct_node.material_override = mat_bridge_struct
	world_root.add_child(bridge_struct_node)

	signals_root = Node3D.new()
	signals_root.name = "SignalPoles"
	world_root.add_child(signals_root)

	station_root = Node3D.new()
	station_root.name = "CentralBusStation"
	world_root.add_child(station_root)

	coach_root = _build_tourismo_coach(mat_coach_body, true)
	add_child(coach_root)

	camera = Camera3D.new()
	camera.fov = 56.0
	camera.near = 0.28
	camera.far = 9000.0
	camera.current = true
	add_child(camera)


func _build_tourismo_coach(body_mat: Material, track_wheels: bool) -> Node3D:
	var root := Node3D.new()
	# Coach frame: +X forward in C++ -> rotated via root.rotation.y = yaw - PI/2
	# Here local -Z is forward, +X is right, +Y is up.
	var lower := MeshInstance3D.new()
	var lower_box := BoxMesh.new()
	lower_box.size = Vector3(2.55, 1.45, 13.10)
	lower.mesh = lower_box
	lower.material_override = body_mat
	lower.position = Vector3(0.0, 1.12, 0.0)
	root.add_child(lower)

	var upper := MeshInstance3D.new()
	var upper_box := BoxMesh.new()
	upper_box.size = Vector3(2.53, 1.62, 12.96)
	upper.mesh = upper_box
	upper.material_override = body_mat
	upper.position = Vector3(0.0, 2.62, 0.02)
	root.add_child(upper)

	var glass := MeshInstance3D.new()
	var glass_box := BoxMesh.new()
	glass_box.size = Vector3(2.56, 1.12, 12.50)
	glass.mesh = glass_box
	glass.material_override = mat_coach_glass
	glass.position = Vector3(0.0, 2.58, -0.08)
	root.add_child(glass)

	var axle_z := [-3.95, 2.35, 3.85]
	for az in axle_z:
		for sx in [-1.08, 1.08]:
			var pivot := Node3D.new()
			pivot.position = Vector3(sx, 0.52, az)
			var cyl := CylinderMesh.new()
			cyl.top_radius = 0.52
			cyl.bottom_radius = 0.52
			cyl.height = 0.32
			var wmesh := MeshInstance3D.new()
			wmesh.mesh = cyl
			wmesh.material_override = mat_tyre
			wmesh.rotation_degrees = Vector3(0.0, 0.0, 90.0)
			pivot.add_child(wmesh)
			root.add_child(pivot)
			if track_wheels:
				coach_wheels.append(pivot)
	return root


func _boot_cpp_simulation() -> void:
	if not ClassDB.class_exists("AuraSimLoop"):
		status_label.text = "GDExtension missing — run ./tools/install_native.sh first"
		return

	sim = ClassDB.instantiate("AuraSimLoop")
	add_child(sim)

	var repo_root := ProjectSettings.globalize_path("res://")
	var env_map := OS.get_environment("AURA_NAIROBI_MAP_DIR")
	var map_dir := env_map if not env_map.is_empty() else repo_root.path_join(DEFAULT_MAP_REL)
	var veh_path := repo_root.path_join(VEHICLE_DEF_REL)

	if FileAccess.file_exists(map_dir.path_join("index.json")):
		var ok: bool = sim.load_source_map(map_dir, veh_path, true, 0)
		if ok:
			_build_central_station()
			_sync_streamed_tiles()
			status_label.text = "Real Nairobi Map Pack · Bay B01 (way/125299163)"
			return

	var fallback := repo_root.path_join(FALLBACK_WORLD_REL)
	sim.set_world_path(fallback)
	sim.set_vehicle_def_path(veh_path)
	if sim.load_world():
		status_label.text = "Fallback Terminal Scene (run prepare_nairobi_map for 698-tile city)"


func _build_central_station() -> void:
	var spec: Dictionary = sim.get_central_station_spec()
	if not spec.get("enabled", false):
		return

	# Parcel apron (way/125299163)
	var parcel: PackedVector2Array = spec.get("parcel", PackedVector2Array())
	if parcel.size() >= 3:
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		st.set_normal(Vector3.UP)
		for i in range(1, parcel.size() - 1):
			st.add_vertex(Vector3(parcel[0].x, 0.015, -parcel[0].y))
			st.add_vertex(Vector3(parcel[i + 1].x, 0.015, -parcel[i + 1].y))
			st.add_vertex(Vector3(parcel[i].x, 0.015, -parcel[i].y))
		var apron := MeshInstance3D.new()
		apron.mesh = st.commit()
		apron.material_override = mat_apron
		station_root.add_child(apron)

	# Parked coaches & architectural solids
	var parked_mat := StandardMaterial3D.new()
	parked_mat.albedo_color = Color(0.18, 0.44, 0.72)
	parked_mat.roughness = 0.42
	for bay in spec.get("bays", []):
		if bay.get("occupied", false):
			var pc := _build_tourismo_coach(parked_mat, false)
			pc.position = Vector3(bay["x"], 0.0, -bay["y"])
			pc.rotation.y = bay["yaw"] - PI * 0.5
			station_root.add_child(pc)

	var hall_st := SurfaceTool.new()
	hall_st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for solid in spec.get("solids", []):
		var sid: String = solid.get("id", "")
		if sid.begins_with("coach-"):
			continue
		_append_extruded_polygon(hall_st, solid["pts"], float(solid["h"]), Color(0.84, 0.80, 0.73))
	var hall_mi := MeshInstance3D.new()
	hall_mi.mesh = hall_st.commit()
	hall_mi.material_override = mat_building
	station_root.add_child(hall_mi)


func _sync_streamed_tiles() -> void:
	if sim == null or not sim.is_source_map_active():
		return
	var cx: int = sim.get_current_cell_x()
	var cy: int = sim.get_current_cell_y()
	if Vector2i(cx, cy) == last_cell:
		return
	last_cell = Vector2i(cx, cy)

	var active_ids: PackedStringArray = sim.get_active_tile_ids()
	var keep := {}
	for tid in active_ids:
		keep[tid] = true
		if not loaded_tile_nodes.has(tid):
			var chunk := _build_tile_node(tid)
			tiles_root.add_child(chunk)
			loaded_tile_nodes[tid] = chunk

	for existing_id in loaded_tile_nodes.keys():
		if not keep.has(existing_id):
			var old_node: Node3D = loaded_tile_nodes[existing_id]
			old_node.queue_free()
			loaded_tile_nodes.erase(existing_id)

	_rebuild_window_bridges()


func _build_tile_node(tile_id: String) -> Node3D:
	var root := Node3D.new()
	root.name = tile_id

	var b_st := SurfaceTool.new()
	b_st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var buildings: Array = sim.get_tile_buildings(tile_id)
	var palette := [
		Color(0.79, 0.77, 0.73),
		Color(0.71, 0.74, 0.77),
		Color(0.82, 0.76, 0.68),
		Color(0.67, 0.70, 0.73),
	]
	var idx := 0
	for b in buildings:
		var col: Color = palette[idx % palette.size()]
		idx += 1
		_append_extruded_polygon(b_st, b["pts"], float(b["h"]), col)
	if buildings.size() > 0:
		b_st.generate_normals()
		var b_mi := MeshInstance3D.new()
		b_mi.mesh = b_st.commit()
		b_mi.material_override = mat_building
		root.add_child(b_mi)

	var r_st := SurfaceTool.new()
	r_st.begin(Mesh.PRIMITIVE_TRIANGLES)
	r_st.set_normal(Vector3.UP)
	var k_st := SurfaceTool.new()
	k_st.begin(Mesh.PRIMITIVE_TRIANGLES)
	k_st.set_normal(Vector3.UP)
	var m_st := SurfaceTool.new()
	m_st.begin(Mesh.PRIMITIVE_TRIANGLES)
	m_st.set_normal(Vector3.UP)

	var roads: Array = sim.get_tile_roads(tile_id)
	var node_hits := {}
	var node_pos := {}
	var node_max_w := {}
	for r in roads:
		var pts: PackedVector2Array = r["pts"]
		var nids: PackedInt64Array = r.get("node_ids", PackedInt64Array())
		var rw := float(r["w"])
		var seen_nodes := {}
		for k in range(mini(pts.size(), nids.size())):
			var nid := int(nids[k])
			if nid == 0 or seen_nodes.has(nid):
				continue
			seen_nodes[nid] = true
			node_hits[nid] = int(node_hits.get(nid, 0)) + 1
			node_pos[nid] = pts[k]
			node_max_w[nid] = maxf(float(node_max_w.get(nid, 0.0)), rw)

	for nid in node_hits.keys():
		if int(node_hits[nid]) >= 2:
			var jp: Vector2 = node_pos[nid]
			var jr := maxf(2.6, float(node_max_w[nid]) * 0.54 + 0.55)
			_append_disc_2d(r_st, jp, jr, 0.032, 12)

	var mouth_trims := {}
	for nid in node_hits.keys():
		if int(node_hits[nid]) >= 2:
			mouth_trims[nid] = float(node_max_w[nid]) * 0.5 + 0.45

	var has_kerbs := false
	var has_marks := false
	for r in roads:
		var pts: PackedVector2Array = r["pts"]
		var rw := float(r["w"])
		var rid := String(r.get("id", ""))
		_append_road_ribbon_2d(r_st, pts, rw, 0.03)
		if rid != "way/693744690":
			_append_kerb_runs_2d(k_st, pts, rw, 0.14, r.get("node_ids", PackedInt64Array()), mouth_trims)
			has_kerbs = true
			if int(r.get("lanes", 1)) >= 2 and rw >= 5.8:
				_append_dashed_centerline_2d(m_st, pts, 0.042)
				has_marks = true

	if sim.has_method("get_tile_roadside_features"):
		var rf: Dictionary = sim.get_tile_roadside_features(tile_id)
		for dline in rf.get("drains", []):
			_append_road_ribbon_2d(k_st, dline, 0.65, 0.01)
			has_kerbs = true
		for gline in rf.get("guardrails", []):
			_append_road_ribbon_2d(k_st, gline, 0.24, 0.65)
			has_kerbs = true

	if roads.size() > 0:
		var r_mi := MeshInstance3D.new()
		r_mi.mesh = r_st.commit()
		r_mi.material_override = mat_asphalt
		root.add_child(r_mi)
	if has_kerbs:
		var k_mi := MeshInstance3D.new()
		k_mi.mesh = k_st.commit()
		k_mi.material_override = mat_kerb
		root.add_child(k_mi)
	if has_marks:
		var m_mi := MeshInstance3D.new()
		m_mi.mesh = m_st.commit()
		m_mi.material_override = mat_marking
		root.add_child(m_mi)

	return root


func _rebuild_window_bridges() -> void:
	var bridges: Array = sim.get_elevated_bridges()
	if bridges.is_empty():
		bridges_node.mesh = null
		bridge_struct_node.mesh = null
		return
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var bst := SurfaceTool.new()
	bst.begin(Mesh.PRIMITIVE_TRIANGLES)
	for br in bridges:
		var pts: PackedVector3Array = br["pts"]
		var hw := float(br["w"]) * 0.5
		var plan := PackedVector2Array()
		for point in pts:
			plan.append(Vector2(point.x, point.z))
		var closed_height := pts.size() >= 4 and absf(pts[0].y - pts[pts.size() - 1].y) < 0.000001
		var frames := SurfaceFrames.build(plan, 2.0 * (hw + 0.24), closed_height)
		var dist_acc := 0.0
		var next_pier := 26.0
		for i in range(pts.size() - 1):
			var a := pts[i]
			var b := pts[i + 1]
			var dir := Vector2(b.x - a.x, b.z - a.z)
			var seg_len := dir.length()
			if seg_len < 0.05:
				continue
			dir = dir / seg_len
			var normal := Vector2(-dir.y, dir.x)
			var fa: Vector2 = frames[i] if frames[i] != Vector2.ZERO else normal
			var fb: Vector2 = frames[i + 1] if frames[i + 1] != Vector2.ZERO else normal
			var na := Vector3(fa.x * hw, 0.0, fa.y * hw)
			var nb := Vector3(fb.x * hw, 0.0, fb.y * hw)
			var aL := a + na + Vector3(0.0, 0.05, 0.0)
			var aR := a - na + Vector3(0.0, 0.05, 0.0)
			var bL := b + nb + Vector3(0.0, 0.05, 0.0)
			var bR := b - nb + Vector3(0.0, 0.05, 0.0)
			st.set_normal(Vector3.UP)
			st.add_vertex(aL); st.add_vertex(bL); st.add_vertex(bR)
			st.add_vertex(aL); st.add_vertex(bR); st.add_vertex(aR)

			# Close the underside between the same rings as the deck and fascia.
			var drop := Vector3(0.0, 0.61, 0.0)
			bst.set_normal(Vector3.DOWN)
			bst.add_vertex(aR - drop); bst.add_vertex(bR - drop); bst.add_vertex(bL - drop)
			bst.add_vertex(aR - drop); bst.add_vertex(bL - drop); bst.add_vertex(aL - drop)

			# Parapets & box-girder soffit
			for side_s in [-1.0, 1.0]:
				var edge_a := a + na * side_s
				var edge_b := b + nb * side_s
				var top_a := edge_a + Vector3(0.0, 0.92, 0.0)
				var top_b := edge_b + Vector3(0.0, 0.92, 0.0)
				var bot_a := edge_a - Vector3(0.0, 0.56, 0.0)
				var bot_b := edge_b - Vector3(0.0, 0.56, 0.0)
				bst.set_normal(Vector3.UP)
				bst.add_vertex(bot_a); bst.add_vertex(bot_b); bst.add_vertex(top_b)
				bst.add_vertex(bot_a); bst.add_vertex(top_b); bst.add_vertex(top_a)

			dist_acc += seg_len
			if dist_acc >= next_pier and a.y > 3.2:
				next_pier += 34.0
				_append_pier_column(bst, Vector3(a.x, 0.0, a.z), a.y - 0.55, 0.62)
	bridges_node.mesh = st.commit()
	bridge_struct_node.mesh = bst.commit()


func _append_disc_2d(st: SurfaceTool, c: Vector2, r: float, y_elev: float, segs: int) -> void:
	var cv := Vector3(c.x, y_elev, -c.y)
	for i in range(segs):
		var a0 := TAU * float(i) / float(segs)
		var a1 := TAU * float(i + 1) / float(segs)
		var p0 := Vector3(c.x + cos(a0) * r, y_elev, -(c.y + sin(a0) * r))
		var p1 := Vector3(c.x + cos(a1) * r, y_elev, -(c.y + sin(a1) * r))
		st.add_vertex(cv); st.add_vertex(p1); st.add_vertex(p0)


func _append_kerb_runs_2d(st: SurfaceTool, pts: PackedVector2Array, width: float, kerb_h: float, node_ids: PackedInt64Array = PackedInt64Array(), mouth_trims: Dictionary = {}) -> void:
	var hw := maxf(1.5, width * 0.5)
	var kw := 0.22
	var plan := PackedVector2Array()
	for point in pts:
		plan.append(Vector2(point.x, -point.y))
	var frames := SurfaceFrames.build(plan, 2.0 * (hw + kw))
	for i in range(pts.size() - 1):
		var a := Vector3(pts[i].x, kerb_h, -pts[i].y)
		var b := Vector3(pts[i + 1].x, kerb_h, -pts[i + 1].y)
		var dx := b.x - a.x
		var dz := b.z - a.z
		var seg_len := sqrt(dx * dx + dz * dz)
		if seg_len < 0.5:
			continue
		var direction := Vector3(dx / seg_len, 0.0, dz / seg_len)
		var normal := Vector2(-direction.z, direction.x)
		var trim_a := float(mouth_trims.get(node_ids[i], 0.0)) if i < node_ids.size() else 0.0
		var trim_b := float(mouth_trims.get(node_ids[i + 1], 0.0)) if i + 1 < node_ids.size() else 0.0
		if seg_len - trim_a - trim_b < 0.8:
			continue
		a += direction * trim_a
		b -= direction * trim_b
		var fa: Vector2 = normal if trim_a > 0.0 or frames[i] == Vector2.ZERO else frames[i]
		var fb: Vector2 = normal if trim_b > 0.0 or frames[i + 1] == Vector2.ZERO else frames[i + 1]
		for s in [-1.0, 1.0]:
			var in_off := minf(hw * s, (hw + kw) * s)
			var out_off := maxf(hw * s, (hw + kw) * s)
			var a0 := Vector3(a.x + fa.x * in_off, kerb_h, a.z + fa.y * in_off)
			var a1 := Vector3(a.x + fa.x * out_off, kerb_h, a.z + fa.y * out_off)
			var b0 := Vector3(b.x + fb.x * in_off, kerb_h, b.z + fb.y * in_off)
			var b1 := Vector3(b.x + fb.x * out_off, kerb_h, b.z + fb.y * out_off)
			st.set_normal(Vector3.UP)
			st.add_vertex(a1); st.add_vertex(b1); st.add_vertex(b0)
			st.add_vertex(a1); st.add_vertex(b0); st.add_vertex(a0)


func _append_dashed_centerline_2d(st: SurfaceTool, pts: PackedVector2Array, y_elev: float) -> void:
	var acc := 0.0
	for i in range(pts.size() - 1):
		var a := Vector3(pts[i].x, y_elev, -pts[i].y)
		var b := Vector3(pts[i + 1].x, y_elev, -pts[i + 1].y)
		var dx := b.x - a.x
		var dz := b.z - a.z
		var seg_len := sqrt(dx * dx + dz * dz)
		if seg_len < 0.4:
			continue
		if fmod(acc, 9.0) < 3.6:
			var nx := -dz / seg_len * 0.07
			var nz := dx / seg_len * 0.07
			st.add_vertex(Vector3(a.x + nx, y_elev, a.z + nz))
			st.add_vertex(Vector3(b.x + nx, y_elev, b.z + nz))
			st.add_vertex(Vector3(b.x - nx, y_elev, b.z - nz))
			st.add_vertex(Vector3(a.x + nx, y_elev, a.z + nz))
			st.add_vertex(Vector3(b.x - nx, y_elev, b.z - nz))
			st.add_vertex(Vector3(a.x - nx, y_elev, a.z - nz))
		acc += seg_len


func _append_pier_column(st: SurfaceTool, base: Vector3, h: float, r: float) -> void:
	for s in range(6):
		var a0 := TAU * float(s) / 6.0
		var a1 := TAU * float(s + 1) / 6.0
		var p0 := base + Vector3(cos(a0) * r, 0.0, sin(a0) * r)
		var p1 := base + Vector3(cos(a1) * r, 0.0, sin(a1) * r)
		var t0 := p0 + Vector3(0.0, h, 0.0)
		var t1 := p1 + Vector3(0.0, h, 0.0)
		st.add_vertex(p0); st.add_vertex(p1); st.add_vertex(t1)
		st.add_vertex(p0); st.add_vertex(t1); st.add_vertex(t0)


func _sync_signal_poles() -> void:
	if not sim or not sim.has_method("get_signal_poles"):
		return
	var poles: Array = sim.get_signal_poles()
	if poles.size() != last_signal_count:
		last_signal_count = poles.size()
		signal_lenses.clear()
		for ch in signals_root.get_children():
			ch.queue_free()
		var mast_mesh := CylinderMesh.new()
		mast_mesh.top_radius = 0.075
		mast_mesh.bottom_radius = 0.095
		mast_mesh.height = 4.6
		var lens_mesh := SphereMesh.new()
		lens_mesh.radius = 0.10
		lens_mesh.height = 0.20
		for sp in poles:
			var holder := Node3D.new()
			holder.position = Vector3(float(sp["x"]), 0.0, -float(sp["y"]))
			holder.rotation.y = float(sp["yaw"]) + PI
			var mast := MeshInstance3D.new()
			mast.mesh = mast_mesh
			mast.material_override = mat_sig_pole
			mast.position = Vector3(0.0, 2.3, 0.0)
			holder.add_child(mast)
			var r_mi := MeshInstance3D.new(); r_mi.mesh = lens_mesh; r_mi.position = Vector3(0.16, 3.65, 0.0)
			var a_mi := MeshInstance3D.new(); a_mi.mesh = lens_mesh; a_mi.position = Vector3(0.16, 3.35, 0.0)
			var g_mi := MeshInstance3D.new(); g_mi.mesh = lens_mesh; g_mi.position = Vector3(0.16, 3.05, 0.0)
			holder.add_child(r_mi); holder.add_child(a_mi); holder.add_child(g_mi)
			signals_root.add_child(holder)
			signal_lenses.append([r_mi, a_mi, g_mi])
	for idx in range(mini(poles.size(), signal_lenses.size())):
		var ph := int(poles[idx].get("phase", 0))
		var trio: Array = signal_lenses[idx]
		trio[0].material_override = mat_sig_red if ph == 2 else mat_sig_off
		trio[1].material_override = mat_sig_amber if ph == 1 else mat_sig_off
		trio[2].material_override = mat_sig_green if ph == 0 else mat_sig_off


func _append_road_ribbon_2d(st: SurfaceTool, pts: PackedVector2Array, width: float, y_elev: float) -> void:
	var hw := maxf(1.5, width * 0.5)
	var plan := PackedVector2Array()
	for point in pts:
		plan.append(Vector2(point.x, -point.y))
	var frames := SurfaceFrames.build(plan, hw * 2.0)
	for i in range(pts.size() - 1):
		var a := Vector3(pts[i].x, y_elev, -pts[i].y)
		var b := Vector3(pts[i + 1].x, y_elev, -pts[i + 1].y)
		var dx := b.x - a.x
		var dz := b.z - a.z
		var seg_len := sqrt(dx * dx + dz * dz)
		if seg_len < 0.05:
			continue
		var normal := Vector2(-dz / seg_len, dx / seg_len)
		var fa: Vector2 = frames[i] if frames[i] != Vector2.ZERO else normal
		var fb: Vector2 = frames[i + 1] if frames[i + 1] != Vector2.ZERO else normal
		var aL := Vector3(a.x + fa.x * hw, y_elev, a.z + fa.y * hw)
		var aR := Vector3(a.x - fa.x * hw, y_elev, a.z - fa.y * hw)
		var bL := Vector3(b.x + fb.x * hw, y_elev, b.z + fb.y * hw)
		var bR := Vector3(b.x - fb.x * hw, y_elev, b.z - fb.y * hw)
		st.add_vertex(aL); st.add_vertex(bL); st.add_vertex(bR)
		st.add_vertex(aL); st.add_vertex(bR); st.add_vertex(aR)


func _append_extruded_polygon(st: SurfaceTool, pts: PackedVector2Array, height_m: float, col: Color) -> void:
	var n := pts.size()
	if n < 3:
		return
	st.set_color(col)
	# Wall quads
	for i in range(n):
		var p0 := pts[i]
		var p1 := pts[(i + 1) % n]
		var a0 := Vector3(p0.x, 0.0, -p0.y)
		var b0 := Vector3(p1.x, 0.0, -p1.y)
		var a1 := Vector3(p0.x, height_m, -p0.y)
		var b1 := Vector3(p1.x, height_m, -p1.y)
		st.add_vertex(a0); st.add_vertex(b0); st.add_vertex(b1)
		st.add_vertex(a0); st.add_vertex(b1); st.add_vertex(a1)
	# Roof triangles (ear-clipping via Geometry2D.triangulate_polygon)
	var roof_col := col.lightened(0.08)
	st.set_color(roof_col)
	var tri := Geometry2D.triangulate_polygon(pts)
	for k in range(0, tri.size(), 3):
		var pa := pts[tri[k]]
		var pb := pts[tri[k + 1]]
		var pc := pts[tri[k + 2]]
		st.add_vertex(Vector3(pa.x, height_m, -pa.y))
		st.add_vertex(Vector3(pc.x, height_m, -pc.y))
		st.add_vertex(Vector3(pb.x, height_m, -pb.y))


func _init_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)

	hud_panel = PanelContainer.new()
	hud_panel.position = Vector2(14.0, 14.0)
	layer.add_child(hud_panel)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 6)
	hud_panel.add_child(vbox)

	var title := Label.new()
	title.text = "AURAFLEET NATIVE · CENTRAL BUS STATION"
	vbox.add_child(title)

	speed_label = Label.new()
	speed_label.text = "0.0 km/h · N · 600 RPM"
	vbox.add_child(speed_label)

	status_label = Label.new()
	status_label.text = "Initializing C++20 AuraSimLoop..."
	vbox.add_child(status_label)

	var row1 := HBoxContainer.new()
	vbox.add_child(row1)

	var depart_btn := Button.new()
	depart_btn.text = "Depart B01"
	depart_btn.pressed.connect(func():
		if sim: sim.depart_station()
	)
	row1.add_child(depart_btn)

	auto_btn = Button.new()
	auto_btn.text = "Auto Drive: OFF"
	auto_btn.pressed.connect(func():
		if sim: sim.set_autopilot_enabled(not sim.is_autopilot_enabled())
	)
	row1.add_child(auto_btn)

	park_btn = Button.new()
	park_btn.text = "Park Brake"
	park_btn.pressed.connect(func():
		if sim: sim.cockpit_toggle_handbrake()
	)
	row1.add_child(park_btn)

	var row2 := HBoxContainer.new()
	vbox.add_child(row2)

	for g_pair in [["R", -1], ["N", 0], ["D", 1]]:
		var gb := Button.new()
		gb.text = g_pair[0]
		var g_val: int = g_pair[1]
		gb.pressed.connect(func():
			if sim:
				sim.set_autopilot_enabled(false)
				sim.set_gear_mode(g_val)
		)
		row2.add_child(gb)

	cam_select = OptionButton.new()
	for m in CAMERA_MODES:
		cam_select.add_item(m)
	cam_select.item_selected.connect(func(idx: int): cam_index = idx)
	row2.add_child(cam_select)

	var roles_btn := Button.new()
	roles_btn.text = "Roles & Controls [M]"
	roles_btn.pressed.connect(func():
		if role_drawer: role_drawer.visible = not role_drawer.visible
	)
	row2.add_child(roles_btn)

	_init_role_drawer(layer)


func _init_role_drawer(layer: CanvasLayer) -> void:
	role_drawer = PanelContainer.new()
	role_drawer.visible = false
	role_drawer.position = Vector2(16.0, 178.0)
	role_drawer.custom_minimum_size = Vector2(360.0, 260.0)
	layer.add_child(role_drawer)

	var tabs := TabContainer.new()
	role_drawer.add_child(tabs)

	# 1. Driver role tab
	var drv := VBoxContainer.new()
	drv.name = "Driver"
	tabs.add_child(drv)
	var drv_row1 := HBoxContainer.new()
	drv.add_child(drv_row1)
	var prog_btn := Button.new()
	prog_btn.text = "PowerShift E/C/M"
	prog_btn.pressed.connect(func():
		if sim:
			sim.cycle_shift_program()
	)
	drv_row1.add_child(prog_btn)
	var epbc_btn := Button.new()
	epbc_btn.text = "ePBC Auto-Park"
	epbc_btn.pressed.connect(func():
		if sim:
			sim.toggle_epbc()
	)
	drv_row1.add_child(epbc_btn)
	var drv_row2 := HBoxContainer.new()
	drv.add_child(drv_row2)
	var lgt_btn := Button.new()
	lgt_btn.text = "Headlights [L]"
	lgt_btn.pressed.connect(func():
		if sim:
			sim.cockpit_toggle_lights()
	)
	drv_row2.add_child(lgt_btn)
	var wip_btn := Button.new()
	wip_btn.text = "Wiper Auto"
	wip_btn.pressed.connect(func():
		if sim:
			sim.cockpit_wiper_auto()
	)
	drv_row2.add_child(wip_btn)

	# 2. Dispatch role tab
	var dsp := VBoxContainer.new()
	dsp.name = "Dispatch"
	tabs.add_child(dsp)
	var corridors := [
		["Central Bus Station · Bay B01", 1287.44, -11.70, -1.067, false, false],
		["Tom Mboya Street · CBD", 1114.2, -61.7, 2.0, true, false],
		["Kenyatta Avenue · Spine", 60.8, 12.5, 0.5, true, false],
		["Uhuru Highway · Trunk", 12.5, 17.3, 2.1, true, false],
		["Nairobi Expressway · Viaduct", 301.21, -594.77, -1.11, true, true],
		["Chiromo / Westlands", -1284.6, 1991.2, 2.2, true, false],
		["Kiambu / North Corridor", 2741.3, 2919.4, 0.9, true, false],
	]
	for c in corridors:
		var cb := Button.new()
		cb.text = "Dispatch: " + str(c[0])
		var cx: float = c[1]
		var cy: float = c[2]
		var cyaw: float = c[3]
		var csnap: bool = c[4]
		var celev: bool = c[5]
		cb.pressed.connect(func():
			if sim:
				if celev and sim.has_method("relocate_to_elevated_point"):
					sim.relocate_to_elevated_point(cx, cy, cyaw)
				else:
					sim.relocate_to_world_point(cx, cy, cyaw, csnap)
				_sync_streamed_tiles()
		)
		dsp.add_child(cb)

	# 3. Engineer role tab
	var eng := VBoxContainer.new()
	eng.name = "Engineer"
	tabs.add_child(eng)
	var eng_row := HBoxContainer.new()
	eng.add_child(eng_row)
	for part_pair in [["Entry Door", "door_r"], ["Engine Bay", "boot"], ["Front Hood", "hood"]]:
		var pb := Button.new()
		pb.text = part_pair[0]
		var pkey: String = part_pair[1]
		pb.pressed.connect(func():
			if not sim: return
			if pkey == "door_r":
				var cur: float = sim.get_cockpit_door(1)
				sim.cockpit_door(1, 0.0 if cur > 0.5 else 1.0)
			else:
				sim.body_toggle(pkey)
		)
		eng_row.add_child(pb)
	var liv_row := HBoxContainer.new()
	eng.add_child(liv_row)
	for liv_pair in [["Obsidian", 0], ["Polar White", 1], ["Silver Arrow", 2]]:
		var lb := Button.new()
		lb.text = liv_pair[0]
		var lidx: int = liv_pair[1]
		lb.pressed.connect(func():
			if sim:
				sim.set_livery_index(lidx)
		)
		liv_row.add_child(lb)

	# 4. World & Weather role tab
	var wrld := VBoxContainer.new()
	wrld.name = "World"
	tabs.add_child(wrld)
	var tod_row := HBoxContainer.new()
	wrld.add_child(tod_row)
	for tod_pair in [["Morning", 6.75], ["Midday", 12.0], ["Dusk", 18.15], ["Night", 22.5]]:
		var tb := Button.new()
		tb.text = tod_pair[0]
		var hr: float = tod_pair[1]
		tb.pressed.connect(func():
			if sim:
				sim.set_time_of_day(hr, 1.0e9)
		)
		tod_row.add_child(tb)
	var wth_row := HBoxContainer.new()
	wrld.add_child(wth_row)
	for w_pair in [["Clear", 0.0, 0.0], ["Light Rain", 0.45, 0.12], ["Storm", 0.92, 0.32]]:
		var wb := Button.new()
		wb.text = w_pair[0]
		var r_val: float = w_pair[1]
		var f_val: float = w_pair[2]
		wb.pressed.connect(func():
			if sim:
				sim.set_weather_rain(r_val)
				sim.set_weather_fog(f_val)
		)
		wth_row.add_child(wb)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_RIGHT:
			rmb_dragging = event.pressed
		elif event.pressed and event.button_index == MOUSE_BUTTON_WHEEL_UP:
			orbit_dist = clampf(orbit_dist - 2.2, 6.0, 260.0)
		elif event.pressed and event.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			orbit_dist = clampf(orbit_dist + 2.2, 6.0, 260.0)
	elif event is InputEventMouseMotion and rmb_dragging:
		orbit_yaw -= event.relative.x * 0.006
		orbit_pitch = clampf(orbit_pitch + event.relative.y * 0.005, 0.06, 1.42)
	elif event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_H:
				hud_visible = not hud_visible
				hud_panel.visible = hud_visible
				if not hud_visible and role_drawer:
					role_drawer.visible = false
			KEY_M:
				if role_drawer:
					role_drawer.visible = not role_drawer.visible
			KEY_C:
				cam_index = (cam_index + 1) % CAMERA_MODES.size()
				cam_select.select(cam_index)
			KEY_P, KEY_SPACE:
				if sim: sim.cockpit_toggle_handbrake()
			KEY_G:
				if sim: sim.set_autopilot_enabled(not sim.is_autopilot_enabled())
			KEY_L:
				if sim: sim.cockpit_toggle_lights()
			KEY_1, KEY_2, KEY_3, KEY_4, KEY_5, KEY_6, KEY_7, KEY_8, KEY_9:
				cam_index = event.keycode - KEY_1
				cam_select.select(cam_index)
			KEY_0:
				cam_index = 9
				cam_select.select(cam_index)


func _process(delta: float) -> void:
	if sim == null:
		return

	if not sim.is_autopilot_enabled():
		var th := 1.0 if (Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP)) else 0.0
		var br := 1.0 if (Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN)) else 0.0
		var st_l := 1.0 if (Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT)) else 0.0
		var st_r := 1.0 if (Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT)) else 0.0
		if th > 0.0 and sim.get_gear_mode() == 0:
			sim.depart_station()
		sim.set_player_inputs(th, br, st_l - st_r)

	sim.step_seconds(minf(delta, 0.05))
	_sync_streamed_tiles()
	_sync_signal_poles()

	var pos2: Vector2 = sim.get_player_position()
	var yaw: float = sim.get_player_yaw()
	var att: Vector3 = sim.get_player_attitude()
	var wm: Vector2 = sim.get_player_wheel_motion()

	var pos3 := Vector3(pos2.x, att.x, -pos2.y)
	coach_root.position = pos3
	coach_root.rotation = Vector3(att.y, yaw - PI * 0.5, att.z)

	wheel_spin_rad = fmod(wheel_spin_rad + wm.y * delta, TAU)
	for idx in range(coach_wheels.size()):
		var steer := wm.x if idx < 2 else 0.0
		coach_wheels[idx].rotation = Vector3(-wheel_spin_rad, steer, 0.0)

	_update_camera(pos3, yaw)
	_update_hud(Vector3(pos2.x, yaw, -pos2.y))


func _update_camera(bus_pos: Vector3, yaw: float) -> void:
	var fwd := Vector3(cos(yaw), 0.0, -sin(yaw))
	var right := Vector3(sin(yaw), 0.0, cos(yaw))
	var mode: String = CAMERA_MODES[cam_index]

	match mode:
		"chase":
			camera.position = bus_pos - fwd * 17.5 + Vector3(0.0, 5.4, 0.0)
			camera.look_at(bus_pos + fwd * 8.0 + Vector3(0.0, 2.2, 0.0), Vector3.UP)
		"cockpit":
			camera.position = bus_pos + fwd * 5.65 + right * 0.72 + Vector3(0.0, 2.38, 0.0)
			camera.look_at(camera.position + fwd * 30.0 - Vector3(0.0, 0.6, 0.0), Vector3.UP)
		"hood":
			camera.position = bus_pos + fwd * 6.62 + Vector3(0.0, 1.95, 0.0)
			camera.look_at(camera.position + fwd * 35.0, Vector3.UP)
		"aerial":
			camera.position = bus_pos + Vector3(0.0, 165.0, 42.0)
			camera.look_at(bus_pos, Vector3.UP)
		"curbside":
			camera.position = bus_pos - right * 8.5 + fwd * 4.0 + Vector3(0.0, 2.6, 0.0)
			camera.look_at(bus_pos + Vector3(0.0, 1.8, 0.0), Vector3.UP)
		"wheel":
			camera.position = bus_pos + right * 2.4 + fwd * 3.8 + Vector3(0.0, 0.9, 0.0)
			camera.look_at(bus_pos + right * 1.1 + fwd * 3.9 + Vector3(0.0, 0.55, 0.0), Vector3.UP)
		"station-overview":
			camera.position = Vector3(1215.0, 46.0, 48.0)
			camera.look_at(Vector3(1288.0, 2.0, 28.0), Vector3.UP)
		"platform":
			camera.position = Vector3(1284.0, 2.4, 26.0)
			camera.look_at(Vector3(1287.4, 1.8, 11.7), Vector3.UP)
		"ticket-hall":
			camera.position = Vector3(1301.0, 3.2, 19.0)
			camera.look_at(Vector3(1287.0, 1.8, 28.0), Vector3.UP)
		_:
			var ox := cos(orbit_pitch) * cos(orbit_yaw) * orbit_dist
			var oz := cos(orbit_pitch) * sin(orbit_yaw) * orbit_dist
			var oy := sin(orbit_pitch) * orbit_dist
			camera.position = bus_pos + Vector3(ox, oy + 1.8, oz)
			camera.look_at(bus_pos + Vector3(0.0, 1.8, 0.0), Vector3.UP)


func _update_hud(pose: Vector3) -> void:
	var kmh: float = sim.get_dash_speed()
	var rpm: float = sim.get_dash_rpm()
	var gm: int = sim.get_gear_mode()
	var g_str := "R" if gm < 0 else ("N" if gm == 0 else "D" + str(maxi(1, sim.get_dash_gear())))
	var pb := "PARK ON" if sim.get_dash_handbrake() else "PARK OFF"
	speed_label.text = "%.1f km/h · %s · %.0f RPM · %s" % [kmh, g_str, rpm, pb]
	auto_btn.text = "Auto Drive: ON" if sim.is_autopilot_enabled() else "Auto Drive: OFF"
	var rw_txt := ""
	if sim.has_method("get_road_works_stats"):
		var rws: Dictionary = sim.get_road_works_stats()
		rw_txt = " · %d/%d rules · %d signals" % [
			int(rws.get("turn_restrictions_enforced", 0)),
			int(rws.get("turn_restrictions_total", 0)),
			int(rws.get("signals", 0)),
		]
	status_label.text = "Pos (%.0f, %.0f) m · Cell (%d, %d) · %d tiles%s" % [
		pose.x, -pose.z, sim.get_current_cell_x(), sim.get_current_cell_y(),
		sim.get_active_tile_ids().size(), rw_txt
	]
