extends "res://geometry.gd"

const Wood = preload("res://beech.gdshader")
var grain := ShaderMaterial.new()
var size_stamp := ""
var felt_stamp := ""

func counter(x: float, y: float, s: float, side: int) -> void:
	# A brass and enamel inlay in the clear margins of a sparse tabletop.
	coin(x,y,s,24,4,"083b35")
	coin(x,y,s*0.94,25,4,"c69143")
	coin(x,y,s*0.90,26,4,"19463e")
	coin(x,y,s*0.78,27,4,"d29c55")
	coin(x,y,s*0.742,28,4,"0b5348")
	for i in 16:
		var angle := i*PI/8.0
		var mid := point(x+cos(angle)*s*0.419,y+sin(angle)*s*0.419,29.0)
		piece("block",mid,Vector3(s*0.064,2,s*0.015),"f8d999", Vector3(0,-angle,0))
	for i in 4:
		var angle := i*PI/2.0
		var mid := point(x+cos(angle)*s*0.169,y+sin(angle)*s*0.169,32.0)
		piece("stone",mid,Vector3(s*0.211,9,s*0.202),["fead54","499792","f7e6b5","c85644"][i if side<0 else 3-i],Vector3(0,0.7854,0))
	coin(x,y,s*0.157,39,6,"fdd678")
	coin(x,y,s*0.12,41,5,"178074")

func frame(r: Dictionary, groups: Array) -> void:
	var x := float(r.x)
	var y := float(r.y)
	var w := float(r.w)
	var h := float(r.h)
	var gap := clampf(minf(w,h)*0.044,8,23)
	slab(x,y+2,w,h,5,gap*0.88,"68351d","rail")
	slab(x,y,w,h,8,6,"c67c36","rail")
	slab(x,y,w-gap*0.33,h-gap*0.33,9,4,"f9d078","rail")
	slab(x,y,w-gap*0.51,h-gap*0.51,11,7,"885222","rail")
	slab(x,y,w-gap*1.04,h-gap*1.04,12,6,"052e2f","rail")
	slab(x,y,w-gap*1.39,h-gap*1.39,13,4,"125651","rail")
	slab(x,y,w-gap*1.87,h-gap*1.87,14,3,"499e77","rail")
	slab(x,y,w-gap*2,h-gap*2,15,3,"146954","rail")
	for dx: int in [-1,1]:
		for dy: int in [-1,1]:
			var cx := x+dx*(w*0.5-gap*0.845)
			var cy := y+dy*(h*0.5-gap*0.845)
			coin(cx,cy,gap*0.70,17,4,"70411e")
			coin(cx,cy,gap*0.60,19,4,"ffd77c")
			coin(cx,cy,gap*0.39,20,2,"1b7366")
		var free := w*0.35
		for row in groups:
			free=minf(free,w*0.5+(x-float(row.x))*dx-float(row.w)*0.5)
		if free > 98 and h>150 and w>510:
			var diameter := minf(0.68*free,h*0.52)
			var cx := x+dx*(w*0.5-free*0.48)
			counter(cx,y,diameter,dx)
			for dir: int in [-1,1]:
				var length := h*0.5-diameter*0.52-gap*2.8
				if length>18:
					slab(cx,y+dir*(diameter*0.53+length*0.5),2,length,24,1,"c9ae6a","block")
					coin(cx,y+dir*(diameter*0.53+length),6,25,4,"e1b259")

func rack(r: Dictionary, tiles: Array) -> void:
	var x := float(r.x)
	var y := float(r.y)
	var w := float(r.w)
	var h := float(r.h)
	slab(x,y,w,h,8,9,"673119","rail")
	slab(x,y-1,w-4,h-3,10,7,"eba85b","rail")
	slab(x,y,w-9,h-11,12,6,"bf773d","rail")
	for i in 13:
		var offset := (i/13.0-0.46)*h
		slab(x,y+offset,w-14,1.2,13,1,"cb864c","block")
	var shelves: Array[float] = []
	for tile in tiles:
		if not tile.rack:
			continue
		var foot := float(tile.y) + float(tile.h)*0.5 + (3 if tile.selected else 0)
		if foot<y-h*0.5 or foot>y+h*0.5-5:
			continue
		if shelves.any(func(line):return absf(line-foot)<5):
			continue
		shelves.append(foot)
		slab(x,foot+1.7,w-11,8.5,16,6,"793e20","rail")
		slab(x,foot,w-11,5.2,18,4,"eca553","rail")
		slab(x,foot-1.5,w-11,1.8,20,3,"ffde8e","block")

func group(row: Dictionary) -> void:
	var x := float(row.x)
	var y := float(row.y)
	var w := float(row.w)
	var h := float(row.h)
	var edge := "fac76d" if row.fresh else ("f3a356" if row.incomplete else "51ac94")
	slab(x,y+1,w,h,20,6,"073837","rail")
	slab(x,y,w,h,22,3,edge,"rail")
	slab(x,y,w-4,h-4,23,3,"553828" if row.incomplete else "0c493f","rail")

func ivory(tile: Dictionary) -> void:
	var x := float(tile.x)
	var y := float(tile.y)
	var w := float(tile.w)
	var h := float(tile.h)
	var selected := bool(tile.selected)
	var d := clampf(w*0.135,3,14)
	var relief := 55.0 if selected else 41.0
	var color := "955628" if tile.rack else "062f32"
	slab(x+1,y+d*0.42,w,h-d*0.35,26,d*0.7,color)
	if tile.moving:
		return
	slab(x,y+d*0.22,w,h-d*0.4,relief-7,d*0.78,"c38948")
	slab(x,y,w,h-d*0.42,relief-4,d*0.52,"fae2b0")
	slab(x,y-d*0.22,w-1,h-d*0.54,relief,d*0.46,"ffe38a" if selected else "fffbed")
	slab(x,y-d*0.24,w-4,h-d*0.62-2,relief+1,1,"ffeda0" if selected else "fffef9")

func present(scene: Dictionary, size: Vector2, compact: bool, _still: bool) -> void:
	setup(size,63 if compact else 51)
	if size_stamp!=str(size):
		size_stamp=str(size)
		grain.shader=Wood
		grain.set_shader_parameter("size",size)
		backdrop(grain)
	var key := str([scene.boards,scene.groups])
	if key!=felt_stamp:
		felt_stamp=key
		begin("Felt")
		for board in scene.boards:
			frame(board,scene.groups)
		for row in scene.groups:
			group(row)
		finish()
	begin("Tiles")
	for r in scene.racks:
		rack(r,scene.tiles)
	for tile in scene.tiles:
		ivory(tile)
	finish()
