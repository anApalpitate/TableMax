extends RefCounted

## Dimensions in metres. The default print surface lies on the table, facing +Y.
static var materials := {}
static var fonts := {}

static func mat(tint: String, roughness := 0.58, metal := 0.0) -> StandardMaterial3D:
	var key := "%s-%.2f-%.2f" % [tint, roughness, metal]
	if not materials.has(key):
		var paint := StandardMaterial3D.new()
		paint.albedo_color = Color(tint)
		paint.roughness = roughness
		paint.metallic = metal
		materials[key] = paint
	return materials[key]

static func node(parent: Node, pos := Vector3.ZERO, title := "") -> Node3D:
	var n := Node3D.new()
	if not title.is_empty():
		n.name = title
	parent.add_child(n)
	n.position = pos
	return n

static func part(parent: Node, at: Vector3, mesh: Mesh, paint: Variant) -> MeshInstance3D:
	var n := MeshInstance3D.new()
	n.mesh = mesh
	n.material_override = paint if paint is Material else mat(paint)
	parent.add_child(n)
	n.position = at
	return n

static func box(parent: Node, at: Vector3, size: Vector3, paint: Variant) -> MeshInstance3D:
	# Boxes are transformed in batches. Keep a dimensioned copy for callers that rotate them.
	var key := "box%s" % size
	if not geometry.has(key):
		var mesh := BoxMesh.new()
		mesh.size = size
		geometry[key] = mesh
	return part(parent, at, geometry[key], paint)

static func disc(parent: Node, at: Vector3, radius: float, height: float, paint: Variant,
		top := -1.0, sides := 32) -> MeshInstance3D:
	var key := "disc%s|%s|%s|%d" % [radius,height,top,sides]
	if not geometry.has(key):
		var mesh := CylinderMesh.new()
		mesh.top_radius = radius if top < 0.0 else top
		mesh.bottom_radius = radius
		mesh.height = height
		mesh.radial_segments = sides
		mesh.rings = 1
		geometry[key] = mesh
	return part(parent, at, geometry[key], paint)

static func font(weight := 700) -> SystemFont:
	if not fonts.has(weight):
		var f := SystemFont.new()
		f.font_names = PackedStringArray(["Microsoft YaHei UI", "Microsoft YaHei", "Noto Sans CJK SC", "SimHei"])
		f.font_weight = weight
		f.multichannel_signed_distance_field = true
		f.msdf_size = 64
		f.msdf_pixel_range = 8
		f.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
		fonts[weight] = f
	return fonts[weight]

static func ink(parent: Node, content: String, at: Vector3, height: float, tint: String,
		angle := -90.0, weight := 700) -> Label3D:
	var tag := Label3D.new()
	tag.font = font(weight)
	tag.font_size = 64
	tag.pixel_size = height / tag.font_size
	tag.modulate = Color(tint)
	tag.outline_size = 0
	tag.text = content
	tag.double_sided = false
	tag.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	tag.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	tag.rotation_degrees.x = angle
	tag.position = at
	parent.add_child(tag)
	return tag

static var geometry := {}

static func ball(parent: Node, at: Vector3, size: Vector3, paint: Variant, edges := 24) -> MeshInstance3D:
	var key := "orb%d" % edges
	if not geometry.has(key):
		var orb := SphereMesh.new()
		orb.radial_segments = edges
		orb.rings = edges / 2
		geometry[key] = orb
	var mesh := part(parent, at, geometry[key], paint)
	mesh.scale = size
	return mesh

static func hoop(parent: Node, at: Vector3, r: float, wire: float, paint: Variant, steps := 48) -> MeshInstance3D:
	var key := "ring%s-%s-%d" % [r, wire, steps]
	if not geometry.has(key):
		var torus := TorusMesh.new()
		torus.inner_radius = maxf(0.001, r - wire)
		torus.outer_radius = r + wire
		torus.rings = steps
		torus.ring_segments = 8
		geometry[key] = torus
	return part(parent, at, geometry[key], paint)

static func spar(parent: Node, a: Vector3, b: Vector3, radius: float, paint: Variant, top := -1.0, sides := 12) -> MeshInstance3D:
	var axis := (b - a).normalized()
	var result := disc(parent, (a + b) * 0.5, radius, a.distance_to(b), paint, top, sides)
	result.basis = Basis(Quaternion(Vector3.UP, axis))
	return result

static func beam(parent: Node, a: Vector3, b: Vector3, width: float, depth: float, paint: Variant) -> MeshInstance3D:
	var result := box(parent, (a + b) * 0.5, Vector3(width, a.distance_to(b), depth), paint)
	result.basis = Basis(Quaternion(Vector3.UP, (b - a).normalized()))
	return result

## Connect clockwise sections in the XZ plane. Each successive profile is higher up.
static func loft(profiles: Array, caps := true) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var count: int = profiles[0].size()
	for i in profiles.size() - 1:
		var low: PackedVector3Array = profiles[i]
		var high: PackedVector3Array = profiles[i + 1]
		for j in count:
			var k := (j + 1) % count
			st.add_vertex(low[j])
			st.add_vertex(low[k])
			st.add_vertex(high[j])
			st.add_vertex(high[j])
			st.add_vertex(low[k])
			st.add_vertex(high[k])
	if caps:
		st.set_smooth_group(1)
		for profile in [0, -1]:
			var face: PackedVector3Array = profiles[profile]
			var middle := Vector3.ZERO
			for v in face:
				middle += v / count
			for j in count:
				var k := (j + 1) % count
				st.add_vertex(middle)
				st.add_vertex(face[j if profile == -1 else k])
				st.add_vertex(face[k if profile == -1 else j])
	st.generate_normals()
	st.index()
	return st.commit()

static func slab(parent: Node, at: Vector3, size: Vector3, paint: Variant, radius := 0.052, bevel := 0.009, steps := 4) -> MeshInstance3D:
	radius = minf(radius, minf(size.x, size.z) * 0.495)
	bevel = minf(bevel, minf(radius, size.y * 0.49))
	var key := "slab%s|%s|%s|%s" % [size, radius, bevel, steps]
	if not geometry.has(key):
		var sections: Array = []
		var half := size * 0.5
		var levels := [Vector2(-half.y, bevel), Vector2(-half.y + bevel, 0.0),
			Vector2(half.y - bevel, 0.0), Vector2(half.y, bevel)]
		if bevel < 0.00001:
			levels = [levels[0], levels[3]]
		for level: Vector2 in levels:
			var section := PackedVector3Array()
			for q in 4:
				var center := Vector3((half.x - radius) * (1 if q == 0 or q == 3 else -1), level.x,
					(half.z - radius) * (1 if q < 2 else -1))
				for j in steps + 1:
					var t := PI * 0.5 * (q + float(j) / steps)
					section.append(center + Vector3(cos(t), 0.0, sin(t)) * maxf(0.0001, radius - level.y))
			sections.append(section)
		geometry[key] = loft(sections)
	return part(parent, at, geometry[key], paint)

static func gold() -> Material:
	return mat("e5ac57", 0.32, 0.52)

static func bronzed() -> Material:
	return mat("976239", 0.5, 0.3)

static func pine(shade := "9d5030", light := "c3753f", direction := 0) -> ShaderMaterial:
	var key := "wood" + shade + light + str(direction)
	if not materials.has(key):
		var wood := ShaderMaterial.new()
		wood.shader = preload("res://world/timber.gdshader")
		wood.set_shader_parameter("dark", Color(shade))
		wood.set_shader_parameter("honey", Color(light))
		wood.set_shader_parameter("along_z", direction != 0)
		materials[key] = wood
	return materials[key]

## Batch repeated static decorations without baking any animated transforms.
static func batch(parent: Node3D) -> void:
	var groups := {}
	for item in parent.find_children("*", "MeshInstance3D", true, false):
		if item.mesh == null or not item.material_override:
			continue
		var key: Material = item.material_override
		if not groups.has(key):
			groups[key] = []
		groups[key].append(item)
	for paint in groups:
		if groups[paint].size() < 3:
			continue
		var surface := SurfaceTool.new()
		var inverse := parent.global_transform.affine_inverse()
		for item: MeshInstance3D in groups[paint]:
			surface.append_from(item.mesh, 0, inverse * item.global_transform)
			item.free()
		part(parent, Vector3.ZERO, surface.commit(), paint)

## Reuse baked meshes, never scene nodes or rules-dependent labels.
static var prototypes := {}

static func remember(parent: Node3D, key: String) -> void:
	batch(parent)
	var inverse := parent.global_transform.affine_inverse()
	var bits := []
	for piece in parent.find_children("*","MeshInstance3D",true,false):
		bits.append([inverse*piece.global_transform,piece.mesh,piece.material_override])
	prototypes[key] = bits

static func stamp(parent: Node3D, key: String) -> bool:
	if not prototypes.has(key): return false
	for bit in prototypes[key]:
		var piece := part(parent,Vector3.ZERO,bit[1],bit[2])
		piece.transform = bit[0]
	return true
