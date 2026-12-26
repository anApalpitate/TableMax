extends RefCounted

const A = preload("res://world/craft.gd")
const COLORS := {"nutmeg": "cf5c20", "silk": "ae3762", "ginseng": "dee1ca", "jade": "148362"}
const PARCHMENT := "ffe7b6"

## Hand-built miniature paraw. Its moving parts stay separate from the hull.
static func hull(parent: Node, length: float, beam: float, color: String, paper := false) -> Node3D:
	var b := A.node(parent)
	var rings := []
	for profile: Vector3 in [Vector3(0.78, 0.5, 0), Vector3(0.97, 0.94, 0.075), Vector3(1, 1, 0.14)]:
		var ring := PackedVector3Array()
		for i in 32:
			var t := TAU * i / 32
			var x := cos(t)
			var w := sin(t) * (1.12 - x * 0.22 - pow(abs(x), 3) * 0.43)
			ring.append(Vector3(x * length * 0.5 * profile.x,
				profile.z + pow(abs(x), 6) * 0.09 * profile.z / 0.14, w * beam * 0.5 * profile.y))
		rings.append(ring)
	A.part(b, Vector3.ZERO, A.loft(rings), color)
	for i in 32:
		var a: Vector3 = rings.back()[i]
		var c: Vector3 = rings.back()[(i + 1) % 32]
		A.spar(b, a, c, 0.014, PARCHMENT if paper else A.gold(), -1, 7)
		if i % 2 == 0:
			A.ball(b, rings[1][i], Vector3.ONE * 0.024, "ffce70", 10)
	var deck := rings.back() as PackedVector3Array
	deck = deck.duplicate()
	for i in deck.size():
		deck[i].y += 0.004
	A.part(b, Vector3.ZERO, A.loft([rings.back(), deck]), A.pine("94512c","dfaa5a"))
	return b

static func sail(parent: Node3D, high: float, width: float, color: String, left: bool, paper: bool) -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rows := 7
	var cols := 5
	var side := -1.0 if left else 1.0
	for i in rows + 1:
		var u := float(i) / rows
		var strip := 0.95 - u * 0.84
		if left:
			strip = 1.0 - u * u * 0.68
		for j in cols + 1:
			var v := float(j) / cols
			var x := (0.022 + width * strip * v) * side
			var y := high * u + 0.10 + v * (0.045 + 0.045 * u)
			var point := Vector3(x, y, 0.07 * sin(PI * v) * strip * (0.1 if paper else 1.0))
			st.add_vertex(point)
			if i and j:
				var k := i * (cols + 1) + j
				for idx in [k-cols-2, k-1, k, k, k-cols-1, k-cols-2]:
					st.add_index(idx)
			if j == cols or j == 0:
				if (i == 0 or (i == rows and left)) and j == cols:
					A.spar(parent, point, Vector3(0, y - 0.045, 0), 0.008, "784528", -1, 8)
	st.generate_normals()
	var canvas := A.mat(color).duplicate() as StandardMaterial3D
	canvas.cull_mode = BaseMaterial3D.CULL_DISABLED
	A.part(parent, Vector3.ZERO, st.commit(), canvas)

static func rig(parent: Node, at: Vector3, color: String, paper := false) -> Node3D:
	var pivot := A.node(parent, at)
	A.spar(pivot, Vector3.ZERO, Vector3.UP * 0.74, 0.016, "713c27", 0.009)
	A.ball(pivot, Vector3.UP * 0.75, Vector3.ONE * 0.044, A.gold())
	sail(pivot, 0.5, 0.36, color, true, paper)
	sail(pivot, 0.44, 0.25, "fff0c9", false, paper)
	A.box(pivot, Vector3(-0.10, 0.695, 0), Vector3(0.19, 0.065, 0.009), "fa502a").rotation.z = 0.1
	for y in [0.25, 0.37, 0.49]:
		A.spar(pivot, Vector3(-0.36 + y*y*0.75, y+0.04, 0.026),
			Vector3(0, y, 0.026), 0.005, "ffc262", -1, 6)
	return pivot

static func pawn(parent: Node, at: Vector3, color: String, mark := 1) -> Node3D:
	var p := A.node(parent, at)
	if mark == 0 and A.stamp(p,"mate-"+color): return p
	A.disc(p, Vector3.UP * 0.02, 0.075, 0.04, "5e3525", 0.072)
	A.disc(p, Vector3.UP * 0.079, 0.069, 0.10, color, 0.042)
	A.hoop(p, Vector3.UP * 0.04, 0.064, 0.008, A.gold(), 18)
	A.ball(p, Vector3.UP * 0.148, Vector3(0.112, 0.104, 0.112), "ffcd88", 16)
	A.disc(p, Vector3.UP * 0.175, 0.071, 0.016, color, 0.067, 20)
	A.disc(p, Vector3.UP * 0.195, 0.048, 0.035, color, 0.034, 20)
	for side in [-1, 1]:
		A.ball(p, Vector3(0.023 * side, 0.15, 0.052), Vector3(0.011, 0.017, 0.012), "271c21", 8)
	if mark > 0:
		A.ink(p, str(mark), Vector3(0, 0.216, 0), 0.042, "fff4cc")
	else:
		A.remember(p,"mate-"+color)
	return p
