extends RefCounted

static func light(parent: Node, theme := 0) -> WorldEnvironment:
	var world := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(["9adbed", "fad7a3", "87c6dc"][theme])
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("eef6ff")
	env.ambient_light_energy = 0.33
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	world.environment = env
	parent.add_child(world)
	var sun := DirectionalLight3D.new()
	sun.light_color = Color("ffebca")
	sun.light_energy = 0.82
	sun.rotation_degrees = Vector3(-48, -44, 0)
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 13
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.light_angular_distance = 0.0
	sun.shadow_blur = 1.8
	sun.shadow_normal_bias = 0.8
	parent.add_child(sun)
	var fill := DirectionalLight3D.new()
	fill.light_energy = 0.15
	fill.light_color = Color(["b9deff", "ffb064", "9bf9ff"][theme])
	fill.rotation_degrees = Vector3(-29, 144, 0)
	parent.add_child(fill)
	return world
