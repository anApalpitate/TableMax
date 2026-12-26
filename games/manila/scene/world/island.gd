extends RefCounted

const A = preload("res://world/craft.gd")
const NAVY := "153541"
const IVORY := "fbe3ae"

static func water(parent: Node, at: Vector3, size: Vector3, theme := 0) -> MeshInstance3D:
	var ocean := ShaderMaterial.new()
	ocean.shader = preload("res://world/sea.gdshader")
	ocean.set_shader_parameter("shallows", Color(["3db4ad", "79bcc6", "62d9c1"][theme]))
	ocean.set_shader_parameter("lagoon", Color(["005772", "1c5974", "055279"][theme]))
	return A.slab(parent, at, size, ocean, 0.11, 0.004)

static func palm(parent: Node, at: Vector3, scale: float, phase := 0.0, paper := false) -> Node3D:
	var p := A.node(parent, at)
	p.scale = Vector3.ONE * scale
	p.rotation.y = phase
	var base := Vector3.ZERO
	for i in range(7):
		var point := Vector3(0.106 * sin(0.39 * i), 0.12 * (i + 1), i * 0.018)
		A.spar(p, base, point, 0.062 - i*0.003, "99532e" if i % 2 else "b7743a", 0.068 - i*0.003, 8)
		base = point
	for i in range(10):
		var leaf := A.node(p, base)
		leaf.rotation.y = i * 2.4
		leaf.rotation.z = 0.2 + 0.295 * (i % 3)
		var verts := PackedVector3Array()
		var old := Vector3.ZERO
		for j in range(6):
			var u := j / 5.0
			var w := 0.129 * pow(sin(u*3.14159), 0.62)
			var v := Vector3(u * (0.588 + 0.121 * (i % 2)), 0.16 * u - 0.592 * u * u, 0)
			verts.append(v + Vector3(0, -w * 0.32, w))
			verts.append(v)
			verts.append(v + Vector3(0, -w * 0.32, -w))
			if j > 0 and i < 6 and not paper:
				A.spar(leaf, old, v, 0.007, "a2b755", 0.004, 5)
			old = v
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for k in verts:
			st.add_vertex(k)
		for j in range(5):
			for n in 2:
				var k := j * 3 + n
				for index in [k, k+3, k+1, k+1, k+3, k+4]:
					st.add_index(index)
		st.generate_normals()
		var paint := A.mat(["347451", "4f994b", "76ae50", "1a8055"][i%4])
		paint.cull_mode = BaseMaterial3D.CULL_DISABLED
		A.part(leaf, Vector3.ZERO, st.commit(), paint)
	for i in 3:
		A.ball(p, base + Vector3(0.084 * sin(i*2), -0.039, 0.084 * cos(i*2)), Vector3.ONE * 0.114, "a45627", 10)
	return p

static func cottage(parent: Node, pos: Vector3, size: float, color: String, rank := 0, paper := false) -> Node3D:
	var house := A.node(parent, pos)
	house.scale = Vector3(size, size, size * (0.24 if paper else 1.0))
	var material: String = ["ffdda6", "ffe9c9", "edb070", "dd8151", "fbd98f"][rank % 5]
	A.box(house, Vector3(0, 0.31, 0), Vector3(0.85, 0.62, 0.68), material)
	A.box(house, Vector3(0, 0.044, 0), Vector3(0.91, 0.088, 0.724), NAVY)
	for i in [-1,1]:
		A.box(house, Vector3(i * 0.242, 0.713, 0), Vector3(0.601, 0.075, 0.814), color).rotation.z = -0.5 * i
		A.box(house, Vector3(i * 0.245, 0.71, 0.421), Vector3(0.594, 0.051, 0.028), "ffcd73").rotation.z = -0.5 * i
		A.box(house, Vector3(i * 0.258, 0.352, 0.345), Vector3(0.148, 0.217, 0.03), NAVY)
		A.box(house, Vector3(i * 0.258, 0.371, 0.368), Vector3(0.144, 0.016, 0.01), "efb36a")
		A.box(house, Vector3(i * 0.258, 0.247, 0.365), Vector3(0.193, 0.028, 0.1), color)
		A.box(house, Vector3(i * 0.412, 0.31, 0.343), Vector3(0.037, 0.62, 0.039), "79462f")
		A.box(house, Vector3(i * 0.426, 0.342, 0), Vector3(0.017, 0.22, 0.235), NAVY)
	A.disc(house, Vector3(0, 0.61, 0), 0.37, 0.668, material, -1, 3).rotation.x = PI*0.5
	A.box(house, Vector3(0, 0.241, 0.343), Vector3(0.19, 0.377, 0.036), "894429")
	A.box(house, Vector3(0, 0.473, 0.407), Vector3(0.307, 0.04, 0.166), color).rotation.x = 0.2
	A.box(house, Vector3(0.265, 0.716, -0.1), Vector3(0.12, 0.285, 0.118), "a04b32")
	return house

static func beacon(parent: Node, pos: Vector3, size: float, color := "d34d31") -> Node3D:
	var tower := A.node(parent, pos)
	tower.scale = Vector3.ONE * size
	for i in range(4):
		A.disc(tower, Vector3.UP * (0.1375 + 0.275*i), 0.296 - 0.034*i, 0.275, IVORY if i%2==0 else color, 0.262 - 0.034*i)
		A.disc(tower, Vector3.UP * (0.275*i), 0.304 - 0.034*i, 0.026, NAVY if i==0 else "ecbc86")
	A.disc(tower, Vector3.UP * 1.1, 0.284, 0.076, NAVY)
	A.disc(tower, Vector3.UP * 1.275, 0.16, 0.297, "ffbe48", -1, 8)
	A.ball(tower, Vector3.UP * 1.27, Vector3.ONE * 0.33, "ffdc86")
	for i in range(10):
		var theta := TAU * i / 10.0
		var d := Vector3(cos(theta), 0, sin(theta))
		A.disc(tower, d * 0.25 + Vector3.UP * 1.217, 0.012, 0.17, NAVY, -1, 8)
		A.disc(tower, d * 0.179 + Vector3.UP * 1.264, 0.013, 0.294, NAVY, -1, 8)
	A.hoop(tower, Vector3.UP * 1.302, 0.251, 0.013, NAVY)
	A.disc(tower, Vector3.UP * 1.443, 0.237, 0.17, color, 0.021, 16)
	A.ball(tower, Vector3.UP * 1.549, Vector3.ONE * 0.072, A.gold())
	for i in 3:
		var floor_level := (i+1)*0.276
		for side in 4:
			var o := A.node(tower)
			o.rotation.y = side * PI/2 + i * 0.416
			A.box(o, Vector3(0, floor_level, 0.266 - i*0.034), Vector3(0.081, 0.122, 0.028), NAVY)
			A.box(o, Vector3(0, floor_level, 0.282 - i*0.034), Vector3(0.09, 0.015, 0.018), "fed06c")
	return tower

static func gear(parent: Node, pos: Vector3, radius: float, count: int, paint: Material) -> Node3D:
	var g := A.node(parent, pos)
	g.rotation.x = PI * 0.5
	A.hoop(g, Vector3.ZERO, radius * 0.89, radius * 0.093, paint)
	A.disc(g, Vector3.ZERO, radius * 0.237, radius * 0.18, paint)
	A.disc(g, Vector3.DOWN * radius * 0.12, radius * 0.116, radius * 0.19, NAVY, -1, 6)
	for i in count:
		var a := TAU * i / count
		var axis := Vector3(cos(a), 0, sin(a))
		A.beam(g, axis * radius * 0.91, axis * radius * 1.114, radius * 2.75 / count, radius * 2.75 / count, paint)
		if i % 4 == 0:
			A.spar(g, Vector3.ZERO, axis * radius * 0.89, radius * 0.064, paint)
	A.batch(g)
	return g

static func crate(parent: Node, pos: Vector3, size: float, color := "bc7436") -> Node3D:
	var c := A.node(parent, pos)
	c.scale = Vector3.ONE * size
	A.box(c, Vector3.UP * 0.5, Vector3.ONE * 0.926, color)
	for i in [-1, 1]:
		for j in [-1, 1]:
			A.box(c, Vector3(0, 0.5+i*0.41, j*0.45), Vector3(0.982,0.094,0.117), IVORY)
			A.box(c, Vector3(i*0.4, 0.5, j*0.45), Vector3(0.092,0.949,0.117), IVORY)
			A.box(c, Vector3(i*0.4, 0.5+j*0.449, 0), Vector3(0.098,0.115,1.019), IVORY)
		A.box(c, Vector3(0, 0.5, i*0.454), Vector3(0.098,1.091,0.109), IVORY).rotation.z = 0.75
		A.box(c, Vector3(i*0.46, 0.494, 0), Vector3(0.107,1.031,0.113), "684837")
	return c
