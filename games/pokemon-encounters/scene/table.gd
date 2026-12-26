extends "res://geometry.gd"

const Sunshine=preload("res://sunshine.gdshader")
var last_size := ""
var last_layout := ""
var light := ShaderMaterial.new()

func flower(x: float, y: float, r: float, lift: float, color: String) -> void:
	var origin := point(x,y,lift)
	for petal in 5:
		var a := petal*TAU/5.0-0.25
		var at := origin+Vector3(cos(a),0,sin(a))*r*0.55
		piece("orb",at,Vector3(r,r*0.37,r*0.80),color,Vector3(0,-a,0.19))
	piece("orb",origin+Vector3.UP*r*0.32,Vector3.ONE*r*0.79,"ffb32c")

func leaves(x:float,y:float,r:float,lift:float,sign_x:float) -> void:
	for i in 5:
		var a := (i-2)*0.90
		var scale_factor := 0.92 if i%2 else 0.74
		var pos := point(x,y,lift-1)+Vector3(cos(a)*sign_x,0,sin(a))*r*0.74
		var color: String = ["4c9040","91c53d","458542","a8d75d","5ea148"][i]
		piece("orb",pos,Vector3(r*1.76,r*0.48,r*0.86)*scale_factor,color,Vector3(0,-a*sign_x,0.17))

func garland(compact: bool) -> void:
	begin("Flowerbed")
	var w := extent.x
	var h := extent.y
	var unit := minf(w,h)
	var radius := clampf(unit*0.048,13,55)
	var count := 4 if compact else 7
	for i in count:
		for side: int in [-1,1]:
			var x := w*0.5 + side*(w*0.50-radius*0.44)
			var y := radius*0.19+(h-radius*0.38)*i/(count-1.0)
			leaves(x,y,radius*(0.69 if i%2 else 1.02),-66,-side)
			if i==0 or i==count-1 or i%3==0:
				flower(x+side*radius*0.085,y,radius*0.64,-37,"ff7851" if i%2 else "fff5cc")
	for n in 14:
		var x := (0.5+n)*w/14
		var y := 0.0 if n%2==0 else h
		leaves(x,y,radius*0.52,-88,1)
		if n%3==0:
			flower(x,y,radius*0.45,-46,"ffd050")
	finish()

func garden(r: Dictionary, player:bool) -> void:
	var x := float(r.x)
	var y := float(r.y)
	var m := 8.0 if player else 0.0
	var w := float(r.w)+m
	var h := float(r.h)+m
	var fresh := bool(r.active)
	slab(x,y+2,w+3,h+2,3,9,"744125" if fresh else "2c573a")
	slab(x,y,w+1,h,6,6,"b66425" if fresh else "49825c")
	slab(x,y-1,w-3,h-4,9,5,"fff7c0")
	slab(x,y-1,w-6,h-7,12,6,"ffcc61" if fresh else ("79af82" if player else "badca0"))
	if player:
		return
	var radius := clampf(w*0.031,5.0,15.0)
	var pivot := y-h*0.5+radius*2.25
	var edge := x+w*0.5-radius*2.8
	leaves(edge-radius*0.61,pivot,radius*1.51,19,-1)
	flower(edge,pivot,radius,26,"ff7e5c" if fresh else "fff6e6")
	flower(edge-radius*2.26,pivot+radius*0.21,radius*0.77,25,"fff093")

func playing_piece(r: Dictionary) -> void:
	var selected := bool(r.selected)
	var w := float(r.w)
	var h := float(r.h)
	var x := float(r.x)
	var y := float(r.y)
	var k := clampf(w*0.047,2.0,8.0)
	var top := 40.0 if selected else 29.0
	slab(x+0.4,y+1.1,w-0.5,h-0.3,18,k,"b57823" if selected else "466641")
	slab(x,y,w-0.6,h-0.7,22,k,"ffdc4e" if selected else "567675")
	slab(x,y-1,w-1.7,h-1.2,top,k,"ffee8f" if selected else "ffffe8")
	slab(x,y-1,w-4.4,h-4.3,top+2,2,"ffe8af")

func bench(r: Dictionary) -> void:
	var x := float(r.x)
	var y := float(r.y)
	var w := float(r.w)
	var h := float(r.h)
	slab(x,y+1,w,h,9,7,"905623","rail")
	slab(x,y,w-1,h-2,12,6,"e9af4a","rail")
	slab(x,y,w-5,h-6,14,6,"906024","rail")
	slab(x,y-1,w-7,h-8,15,4,"fff4d1","rail")

func pile(r: Dictionary) -> void:
	for layer in int(r.layers):
		var offset := (int(r.layers)-layer)*1.48
		slab(float(r.x)+offset*0.38,float(r.y)+offset,float(r.w)+2,float(r.h)+1,23+layer*2,2,"fff8da" if layer%2 else "ad6f32")

func present(scene: Dictionary, size: Vector2, compact: bool, _still: bool) -> void:
	setup(size,66.0 if compact else 54.0)
	var key := str([size,compact])
	if size_stamp_changed(key):
		light.shader=Sunshine
		light.set_shader_parameter("size",size)
		backdrop(light)
		garland(compact)
	var layout := key+str([scene.boards,scene.stands,scene.player])
	if last_layout!=layout:
		last_layout=layout
		begin("Trays")
		for board in scene.boards:
			garden(board,scene.player)
		for stand in scene.stands:
			bench(stand)
		finish()
	begin("Cards")
	for r in scene.cards:
		playing_piece(r)
	for r in scene.piles:
		pile(r)
	finish()

func size_stamp_changed(key:String) -> bool:
	if last_size==key:
		return false
	last_size=key
	return true
