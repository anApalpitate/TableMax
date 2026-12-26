extends Node3D

# Only anonymous public pieces enter this scene. The browser supplies measured
# anchors in the lane rectangle, keeping keyboard, drag and tap targets aligned.
const A = preload("res://world/craft.gd")
const Boat = preload("res://world/boat.gd")
const Goods = preload("res://world/goods.gd")
const Island = preload("res://world/island.gd")
const Merchant = preload("res://world/companion.gd")
const Studio = preload("res://world/studio.gd")
const SPAN := 7.2

var eye := Camera3D.new()
var sea: ShaderMaterial
var dock: Node3D
var visitors: Array[Node3D] = []
var hulls := {}
var span_y := 4.0
var pitch := 1.0
var clock := 0.0
var reduced := false
var last_layout := ""
var market: Node3D
var market_key := ""
var models: Array[Node3D] = []

func _ready() -> void:
	add_child(eye)
	eye.projection = Camera3D.PROJECTION_ORTHOGONAL
	eye.keep_aspect = Camera3D.KEEP_HEIGHT
	eye.current = true
	Studio.light(self)
	var water := Island.water(self, Vector3(0, -0.04, 0), Vector3(9, 0.08, 22))
	sea = water.material_override
	sea.set_shader_parameter("shallows",Color("219a9b"))
	sea.set_shader_parameter("lagoon",Color("00394f"))

func point(x: float, y: float, elevation := 0.0) -> Vector3:
	return Vector3((x - 0.5) * SPAN, elevation,
			((y - 0.5) * span_y + elevation * cos(pitch)) / sin(pitch))

func wharf(top: float, compact: bool) -> void:
	if dock:
		dock.free()
	for visitor in visitors:
		visitor.free()
	visitors.clear()
	dock = A.node(self, point(0.5, top), "Tidal quay")
	var tone := A.pine("623019", "bc7846")
	var walnut := A.pine("402211", "84472c")
	A.box(dock, Vector3(0,0.018,-1.05), Vector3(8,0.09,2.1),walnut)
	for i in 6:
		A.box(dock,Vector3(0,0.069,-0.09-0.17*i), Vector3(8,0.032,0.163), tone)
	A.slab(dock,Vector3(0,0.094,-0.045),Vector3(7.4,0.065,0.1),walnut)
	A.box(dock,Vector3(0,0.12,0.007),Vector3(7.4,0.013,0.012),A.gold())
	for n in range(-7,8):
		A.disc(dock,Vector3(n*0.5,0.046,0.01),0.041,0.178,"713c27")
		A.disc(dock,Vector3(n*0.5,0.14,0.01),0.044,0.018,A.gold())
	for side in [-1,1]:
		var edge: float = side * 3.61
		var z := span_y * 0.47 / sin(pitch)
		A.box(dock,Vector3(edge,0.03,z), Vector3(0.16,0.13,z*2.2),walnut)
		A.box(dock,Vector3(edge-side*0.074,0.1,z), Vector3(0.009,0.025,z*2.2),A.gold())
		A.slab(dock,Vector3(edge-side*0.17,0.015,0.08),Vector3(0.72,0.09,0.83),tone)
		Island.palm(dock,Vector3(edge-side*0.06,0.054,0.29),0.63 if not compact else 0.38,side*0.74)
		if not compact:
			Island.cottage(dock,Vector3(side*2.47,0.09,-0.24),0.37,"e56534",0)
			Island.cottage(dock,Vector3(side*2.04,0.09,-0.25),0.29,"257a71",1)
			Island.crate(dock,Vector3(side*2.86,0.09,-0.10),0.17)
			Island.palm(dock,Vector3(side*1.74,0.095,-0.19),0.43,float(side))
	if not compact:
		Island.beacon(dock,Vector3(2.99,0.075,0.25),0.52)
		for i in 2:
			var guest := Merchant.new()
			add_child(guest)
			guest.build(i,["128774","235688"][i])
			guest.position = point(0.32 + i*0.36,top+0.022,0.06)
			guest.scale = Vector3.ONE*clampf(span_y*top*0.61,0.20,0.49)
			guest.rotation.x = -0.85
			visitors.append(guest)
		A.disc(dock,Vector3(0,0.09,-0.36),0.233,0.042,"114e53")
		Island.gear(dock,Vector3(0,0.125,-0.36),0.188,12,A.gold())
	A.batch(dock)

func exchange(goods: Array, layout: String) -> void:
	var key := layout + JSON.stringify(goods)
	if market_key == key:
		return
	market_key = key
	if market:
		market.free()
	models.clear()
	if goods.is_empty():
		return
	market = A.node(self, Vector3.ZERO, "Merchant stands")
	var counter := A.node(market)
	for item in goods:
		var width := float(item.width)*SPAN
		var depth := float(item.height)*span_y/sin(pitch)
		var diameter := minf(width*0.93,depth*0.95)
		var pos := point(item.x,item.y,0.03)
		var color: String=Boat.COLORS[item.cargo]
		A.slab(counter,pos,Vector3(width,0.07,depth),A.pine("462318","9d4c26"),0.095)
		A.slab(counter,pos+Vector3.UP*0.042,Vector3(width-0.035,0.023,depth-0.035),A.gold(),0.065)
		A.slab(counter,pos+Vector3.UP*0.057,Vector3(width-0.064,0.015,depth-0.065),color if item.selected else "123e43",0.055)
		A.disc(counter,pos+Vector3.UP*0.076,diameter*0.417,0.03,"643724")
		A.disc(counter,pos+Vector3.UP*0.094,diameter*0.403,0.022,A.pine("824831","df9e56"))
		A.hoop(counter,pos+Vector3.UP*0.109,diameter*0.38,diameter*0.011,A.gold())
		var model := Goods.item(market,item.cargo,pos+Vector3.UP*0.119,diameter*1.34)
		model.rotation.y=-0.34
		models.append(model)
		for corner in [Vector3(1,0,1), Vector3(-1,0,-1), Vector3(-1,0,1), Vector3(1,0,-1)]:
			A.disc(counter,pos+Vector3((width/2-0.08)*corner.x,0.071,(depth/2-0.08)*corner.z),0.026,0.01,A.gold(),-1,10)
	A.batch(counter)

func piece(row: Dictionary) -> Node3D:
	var cargo: String = row.cargo
	var color: String = Boat.COLORS.get(cargo,"b76136")
	var vessel := A.node(self)
	var key := "hull-" + cargo + str(row.lost)
	if not A.stamp(vessel,key):
		var shadow := A.disc(vessel, Vector3(0.015,-0.003,0.024),0.505,0.004,"0a5256")
		shadow.scale.z=0.317
		var shell := Boat.hull(vessel,0.99,0.285,color)
		var rig := Boat.rig(shell,Vector3(-0.208,0.152,0),color)
		rig.scale=Vector3(0.64,0.52,0.6)
		rig.rotation.x=-0.38
		if not cargo.is_empty() and not row.lost:
			Goods.item(shell,cargo,Vector3(-0.337,0.173,0.028),0.36)
		A.remember(vessel,key)
	for seat in int(row.capacity):
		var position_on_deck := Vector3(-0.064+seat*0.129,0.176,0)
		if seat < row.crew.size():
			var pawn := Boat.pawn(vessel,position_on_deck,row.crew[seat],0)
			pawn.scale=Vector3.ONE*0.83
		else:
			A.disc(vessel,position_on_deck,0.056,0.009,"fff6c8" if row.free and seat==row.crew.size() else "663f2e",-1,16)
			A.hoop(vessel,position_on_deck+Vector3.UP*0.009,0.052,0.004,A.gold(),16)
	if row.selected:
		A.hoop(vessel,Vector3.DOWN*0.004,0.52,0.02,"ffdb72",32).scale.z=0.35
	A.batch(vessel)
	return vessel

func present(scene: Dictionary, size: Vector2, compact: bool, still: bool) -> void:
	span_y=SPAN*size.y/size.x
	pitch=deg_to_rad(66 if compact else 53)
	eye.size=span_y
	eye.position=Vector3(0,sin(pitch),cos(pitch))*9.0
	eye.look_at(Vector3.ZERO)
	reduced=still
	sea.set_shader_parameter("motion", 0.0 if still else 1.0)
	var layout := str(size) + "/" + str(scene.top) + "/" + str(compact)
	if last_layout!=layout:
		last_layout=layout
		wharf(scene.top,compact)
	exchange(scene.get("goods",[]),layout)
	var present_keys := {}
	for row in scene.fleet:
		var index := int(row.lane)
		present_keys[index]=true
		var stamp := str([row.cargo,row.crew,row.capacity,row.free,row.selected,row.lost])
		if not hulls.has(index) or hulls[index].stamp!=stamp:
			if hulls.has(index):
				hulls[index].node.free()
			hulls[index]={"node":piece(row),"stamp":stamp}
		var entry: Dictionary=hulls[index]
		var vessel: Node3D=entry.node
		var factor := float(row.length)*SPAN
		entry.anchor=point(row.x,row.y,0.008)+Vector3.BACK*factor*(0.105 if compact else 0.144)
		vessel.position=entry.anchor
		vessel.scale=Vector3.ONE*factor
	for index in hulls.keys():
		if not present_keys.has(index):
			hulls[index].node.free()
			hulls.erase(index)
	_pose()

func _pose() -> void:
	for i in visitors.size():
		visitors[i].pose(clock,false,reduced)
	for i in models.size():
		models[i].rotation.y=-0.34 if reduced else -0.34 + sin(clock*0.45+i)*0.22
	for i in hulls:
		var ship: Node3D=hulls[i].node
		ship.rotation.x=0.0 if reduced else sin(clock*1.85+i*1.4)*0.036
		ship.rotation.z=0.0 if reduced else cos(clock*1.36+i)*0.013
		ship.position.y=0.008 if reduced else 0.008+sin(clock*1.87+i)*0.006

func _process(delta: float) -> void:
	if not reduced:
		clock+=delta
		_pose()
