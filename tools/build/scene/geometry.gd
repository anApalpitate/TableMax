extends Node3D

# Orthographic geometry in CSS pixels. The top face of a piece aligns with
# its DOM target, independently of camera pitch, pixel ratio or viewport.
# Geometry is batched by shape. No room data, piece names or rules live here.
var camera := Camera3D.new()
var extent := Vector2.ZERO
var tilt := 1.0
var shapes := {}
var batches := {}
var layers := {}
var active_layer := ""
var paint := StandardMaterial3D.new()
var sun := DirectionalLight3D.new()

func _ready() -> void:
	add_child(camera)
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.keep_aspect = Camera3D.KEEP_HEIGHT
	camera.current = true
	paint.vertex_color_use_as_albedo = true
	paint.vertex_color_is_srgb = true
	paint.roughness = 0.76
	paint.cull_mode = BaseMaterial3D.CULL_DISABLED
	var world := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_COLOR
	environment.background_color = Color("154e54")
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color("d8ecff")
	environment.ambient_light_energy = 0.54
	world.environment = environment
	add_child(world)
	sun.light_color = Color("ffefd9")
	sun.light_energy = 0.78
	sun.rotation_degrees = Vector3(-50, -34, 0)
	add_child(sun)

func setup(size: Vector2, degrees: float) -> void:
	extent = size
	tilt = deg_to_rad(degrees)
	camera.size = size.y
	camera.far = maxf(4000, size.y * 5.0)
	camera.position = Vector3(0, sin(tilt), cos(tilt)) * camera.far * 0.5
	camera.look_at(Vector3.ZERO)

func point(x: float, y: float, height := 0.0) -> Vector3:
	return Vector3(x - extent.x * 0.5, height, (y - extent.y * 0.5 + height * cos(tilt)) / sin(tilt))

func begin(name_key: String) -> void:
	active_layer = name_key
	batches.clear()

func finish() -> void:
	var stage := Node3D.new()
	stage.name = active_layer
	if layers.has(active_layer):
		layers[active_layer].free()
	add_child(stage)
	layers[active_layer] = stage
	for kind in batches:
		var items: Array = batches[kind]
		var mesh := MultiMesh.new()
		mesh.transform_format = MultiMesh.TRANSFORM_3D
		mesh.use_colors = true
		mesh.mesh = shape(kind)
		mesh.instance_count = items.size()
		for i in items.size():
			mesh.set_instance_transform(i,items[i][0])
			mesh.set_instance_color(i,items[i][1])
		var group := MultiMeshInstance3D.new()
		group.multimesh = mesh
		group.material_override = paint
		stage.add_child(group)
	batches.clear()

func shape(kind: String) -> Mesh:
	if shapes.has(kind):
		return shapes[kind]
	var mesh: Mesh
	match kind:
		"block":
			var box := BoxMesh.new()
			box.size = Vector3.ONE
			mesh = box
		"stone", "rail":
			mesh = beveled(0.112 if kind=="stone" else 0.023)
		"orb":
			var sphere := SphereMesh.new()
			sphere.radial_segments = 16
			sphere.rings = 8
			mesh = sphere
		"disk", "cone", "spire", "trunk", "spire_base":
			var drum := CylinderMesh.new()
			drum.height = 1.0
			drum.radial_segments = 4 if kind.begins_with("spire") else (12 if kind=="trunk" else 40)
			drum.top_radius = 0.0 if kind in ["cone","spire"] else (0.40 if kind in ["trunk","spire_base"] else 0.5)
			mesh = drum
		_:
			assert(false,"Unknown shape")
	shapes[kind] = mesh
	return mesh

func beveled(radius: float) -> ArrayMesh:
	var profiles := []
	for edge: Vector2 in [Vector2(-0.5,0.963), Vector2(-0.29,1.0), Vector2(0.32,1.0), Vector2(0.5,0.972)]:
		var loop := PackedVector3Array()
		for corner in 4:
			var mid := Vector2.from_angle((corner + 0.5) * PI * 0.5).sign() * (0.5 - radius)
			for arc in 5:
				var v := (mid + Vector2.from_angle((corner + arc / 4.0) * PI * 0.5) * radius) * edge.y
				loop.append(Vector3(v.x, edge.x, v.y))
		profiles.append(loop)
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	surface.set_smooth_group(-1)
	for i in 20:
		var next := (i+1)%20
		for ring in 3:
			var low: PackedVector3Array = profiles[ring]
			var high: PackedVector3Array = profiles[ring+1]
			for vertex in [low[i],low[next],high[i],high[i],low[next],high[next]]:
				surface.add_vertex(vertex)
		surface.add_vertex(Vector3(0,0.5,0))
		surface.add_vertex(profiles[3][i])
		surface.add_vertex(profiles[3][next])
	surface.generate_normals()
	return surface.commit()

func piece(kind: String, at: Vector3, size: Vector3, tint: String, rotation_angles := Vector3.ZERO) -> void:
	if not batches.has(kind):
		batches[kind] = []
	var pose := Transform3D(Basis.from_euler(rotation_angles) * Basis.from_scale(size), at)
	batches[kind].append([pose,Color(tint)])

func slab(x: float, y: float, w: float, h: float, top: float, depth: float, tint: String, kind := "stone") -> void:
	if w <= 0 or h <= 0:
		return
	piece(kind,point(x,y,top)-Vector3.UP*depth*0.5,Vector3(w,depth,h/sin(tilt)),tint)

func coin(x: float, y: float, diameter: float, top: float, depth: float, tint: String, aspect := 1.0) -> void:
	piece("disk",point(x,y,top)-Vector3.UP*depth*0.5,Vector3(diameter,depth,diameter*aspect/sin(tilt)),tint)

func backdrop(material: ShaderMaterial) -> void:
	var panel := QuadMesh.new()
	panel.size = Vector2(1.001,1.001)
	var mesh := MeshInstance3D.new()
	mesh.mesh = panel
	mesh.material_override = material
	mesh.position = Vector3(0,0,-camera.far*0.84)
	mesh.scale = Vector3(extent.x,extent.y,1)
	mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	camera.add_child(mesh)
	if layers.has("backdrop"):
		layers.backdrop.free()
	layers.backdrop = mesh
