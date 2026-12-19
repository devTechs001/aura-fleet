extends SceneTree
## Run without the map pack or extension build:
## godot --headless --path . --script tests/road_surface_frames_test.gd
const Frames = preload("res://godot/scripts/road_surface_frames.gd")
var failures := 0

func check(condition: bool, message: String) -> void:
	if not condition:
		failures += 1
		push_error(message)

func _initialize() -> void:
	var corner := PackedVector2Array([Vector2(0, 0), Vector2(40, 0), Vector2(40, 40)])
	var before := corner.duplicate()
	var frames := Frames.build(corner, 8.44)
	check(frames[1].is_equal_approx(Vector2(-1, 1)), "Right-angle corner has a shared miter")
	check(corner == before, "Source points must remain unchanged")
	var ring := PackedVector2Array()
	for i in range(16):
		var angle := TAU * float(i) / 16.0
		ring.append(Vector2(cos(angle), sin(angle)) * 40.0)
	ring.append(ring[0])
	for reverse in [false, true]:
		var points := ring.duplicate()
		if reverse:
			points.reverse()
		var result := Frames.build(points, 8.44)
		check(result[0] == result[result.size() - 1], "Closed roundabout seam shares its cross-section")
		check(result.size() == points.size(), "Every source station retains its frame")
		for frame in result:
			check(frame.is_finite() and frame.length() <= 2.000001, "Bounded finite ring frame")
	var duplicate := PackedVector2Array([Vector2.ZERO, Vector2.ZERO, Vector2(20, 0), Vector2(20, 20)])
	var dup_frames := Frames.build(duplicate, 8.44)
	check(dup_frames[0] == dup_frames[1], "Duplicate stations share a frame")
	var reversal := Frames.build(PackedVector2Array([Vector2.ZERO, Vector2(20, 0), Vector2.ZERO]), 8.44)
	check(reversal[1] == Vector2.ZERO, "Reversal is explicitly split, not a miter spike")
	var open := Frames.build(ring, 8.44, false)
	check(not open[0].is_equal_approx(open[open.size() - 1]), "Spiral ramp is open when endpoint heights differ")
	if failures == 0:
		print("PASS native road frames: corner, roundabout seam, winding, duplicates, reversal and spiral")
	quit(1 if failures > 0 else 0)
