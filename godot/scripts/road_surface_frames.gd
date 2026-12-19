class_name RoadSurfaceFrames
extends RefCounted
## Shared, bounded cross-sections for visual road/kerb/viaduct ribbons.
## XY here is the renderer's horizontal XZ plane. Source points are never moved.
## A zero frame marks a reversal: callers must use the segment normal there.

static func build(points: PackedVector2Array, width: float, allow_closed: bool = true) -> PackedVector2Array:
	var frames := PackedVector2Array()
	var count := points.size()
	if count == 0:
		return frames
	var closed := allow_closed and count >= 4 and points[0].distance_to(points[count - 1]) < 0.000001
	var last_unique := count - 2 if closed else count - 1
	for i in range(count):
		var index := 0 if closed and i == count - 1 else i
		var before := Vector2.ZERO
		var after := Vector2.ZERO
		var before_len := 0.0
		var after_len := 0.0
		for step in range(1, count):
			var j := index - step
			if closed:
				j = posmod(j, last_unique + 1)
			elif j < 0:
				break
			var delta := points[index] - points[j]
			if delta.length() > 0.000001:
				before_len = delta.length()
				before = delta / before_len
				break
		for step in range(1, count):
			var j := index + step
			if closed:
				j = posmod(j, last_unique + 1)
			elif j >= count:
				break
			var delta := points[j] - points[index]
			if delta.length() > 0.000001:
				after_len = delta.length()
				after = delta / after_len
				break
		if before == Vector2.ZERO or after == Vector2.ZERO:
			var direction := before if after == Vector2.ZERO else after
			frames.append(Vector2(-direction.y, direction.x))
			continue
		if before.dot(after) < -0.5:
			frames.append(Vector2.ZERO)
			continue
		var tangent := (before + after).normalized()
		var normal := Vector2(-tangent.y, tangent.x)
		var scale := minf(2.0, 1.0 / maxf(0.001, normal.dot(Vector2(-after.y, after.x))))
		var reach_before := absf(normal.dot(before)) * width * 0.5
		var reach_after := absf(normal.dot(after)) * width * 0.5
		if reach_before > 0.00000001:
			scale = minf(scale, before_len * 0.45 / reach_before)
		if reach_after > 0.00000001:
			scale = minf(scale, after_len * 0.45 / reach_after)
		frames.append(normal * scale)
	return frames
