extends "res://geometry.gd"

const River = preload("res://nile.gdshader")
var landscape := ShaderMaterial.new()
var scenery := ""
var tray := ""

func pyramid(x: float, y: float, s: float, lean: float) -> void:
	var pivot := point(x,y,-150)
	var height := 0.74*s
	# Four sloping faces, stepped crest and a small gold cap.
	for i in 6:
		var scale_factor := (6-i)/6.0
		var side := s*scale_factor
		var z := pivot + Vector3.UP * height * (i+0.5) / 6.0
		piece("spire_base",z,Vector3(side,height*0.2,side*0.72),"eeb467" if i%2==0 else "ffc777",Vector3(0,lean,0))
	piece("spire", pivot+Vector3.UP*height*1.05,Vector3(s*0.18,height*0.16,s*0.14),"ffe79c",Vector3(0,lean,0))

func palm(x: float, y: float, h: float) -> void:
	var root := point(x,y,-82)
	piece("trunk",root+Vector3.UP*h*0.5,Vector3(h*0.085,h,h*0.085),"884422",Vector3(0,0,0.09))
	var crown := root+Vector3(-h*0.09,h,0)
	for i in 8:
		var a := TAU*i/8.0
		var radial := Vector3(sin(a),0,cos(a))
		piece("orb",crown+radial*h*0.22,Vector3(h*0.133,h*0.072,h*0.61),"5d9c49" if i%2==0 else "218567",Vector3(0.25 if i%2 else -0.32,a,0))
	piece("orb",crown,Vector3.ONE*h*0.11,"f5b441")

func temple(x: float, y: float, h: float) -> void:
	var base := point(x,y,-108)
	piece("rail",base,Vector3(h*1.9,h*0.12,h*0.49),"bc6a32")
	for i in 6:
		var pos := base+Vector3.RIGHT*(i-2.5)*h*0.249
		piece("trunk",pos+Vector3.UP*h*0.36,Vector3(h*0.157,h*0.71,h*0.157),"ffce7d")
		for k in 2:
			piece("disk",pos+Vector3.UP*h*(0.125+k*0.48),Vector3(h*0.181,h*0.075,h*0.181),"177074")
		piece("block",pos+Vector3.UP*h*0.733,Vector3.ONE*h*0.18,"d68b3f")
	piece("rail",base+Vector3.UP*h*0.91,Vector3(h*1.79,h*0.21,h*0.39),"f1a851")
	piece("rail",base+Vector3.UP*h*1.04,Vector3(h*1.87,h*0.08,h*0.41),"196167")
	for side: int in [-1,1]:
		var pos := base+Vector3.RIGHT*side*h*1.16
		piece("spire_base",pos+Vector3.UP*h*0.57,Vector3(h*0.25,h*1.14,h*0.25),"ffc571",Vector3(0,0.785,0))
		piece("spire",pos+Vector3.UP*h*1.23,Vector3(h*0.205,h*0.18,h*0.205),"ffe087",Vector3(0,0.785,0))

func barque(x: float, y: float, scale_factor: float) -> void:
	var pos := point(x,y,-44)
	var s := scale_factor
	piece("orb",pos,Vector3(s*1.1,s*0.032,s*0.16),"137381")
	piece("orb",pos+Vector3.UP*s*0.072,Vector3(s,s*0.177,s*0.233),"803b21")
	piece("orb",pos+Vector3.UP*s*0.135,Vector3(s,s*0.084,s*0.25),"ffcf56")
	for dir: int in [-1,1]:
		piece("orb",pos+Vector3(dir*s*0.43,s*0.175,0),Vector3(s*0.26,s*0.066,s*0.1),"ffda5c",Vector3(0,0,0.53*dir))
	piece("trunk",pos+Vector3.UP*s*0.56,Vector3(s*0.033,s*0.91,s*0.033),"703619")
	piece("spire",pos+Vector3(-s*0.198,s*0.581,0),Vector3(s*0.48,s*0.705,s*0.115),"ffe39a",Vector3(0,0,-0.355))
	piece("spire",pos+Vector3(s*0.151,s*0.521,0),Vector3(s*0.408,s*0.528,s*0.092),"f78832",Vector3(0,0,0.35))
	piece("block",pos+Vector3(s*0.091,s*0.984,0),Vector3(s*0.19,s*0.089,s*0.021),"dc4937")

func panorama(scene: Dictionary, compact: bool, span: float, center: float) -> void:
	var epoch := int(scene.epoch)
	var y := extent.y - span*0.47
	landscape.shader = River
	landscape.set_shader_parameter("size",extent)
	landscape.set_shader_parameter("solar",Vector2(center + span*(epoch-2)*0.14,y))
	landscape.set_shader_parameter("dusk",(epoch-1)*0.5)
	landscape.set_shader_parameter("span",span)
	backdrop(landscape)
	begin("Banks")
	var left := float(scene.shelf.x)-float(scene.shelf.w)*0.5
	var width := float(scene.shelf.w)
	var bank := y+span*0.148
	var s := minf(span,width*0.266)
	pyramid(left+width*0.119,bank,s*0.48,0.31)
	pyramid(left+width*0.238,bank-s*0.014,s*0.69,-0.29)
	pyramid(left+width*0.319,bank+s*0.04,s*0.367,0.24)
	temple(left+width*0.805,bank+s*0.045,s*0.377)
	for side: int in [-1,1]:
		var edge := left+width*(0.5+0.42*side)
		piece("orb",point(edge,bank+s*0.09,-127),Vector3(s*1.6,s*0.066,s*0.167),"bc7e42")
		palm(edge,bank+s*0.124,s*0.28)
		palm(edge+side*s*0.157,bank+s*0.113,s*0.395)
		if not compact:
			palm(edge-side*s*0.29,bank+s*0.102,s*0.184)
	palm(left+width*0.349,bank+s*0.093,s*0.239)
	barque(left+width*0.436,extent.y-s*0.065,s*0.31)
	finish()

func offering(rect: Dictionary, depth: float) -> void:
	var w := float(rect.w)
	var h := float(rect.h)
	var x := float(rect.x)
	var y := float(rect.y)
	var d := minf(h,w)
	var filled := bool(rect.full)
	slab(x,y+depth*0.24,w+3,h+2,23,depth,"381d13")
	slab(x,y,w+1,h+1,25,depth,"ffdb79" if rect.target else "c7944c")
	slab(x,y,w-2.6,h-2.6,27,depth,"134353")
	if filled:
		slab(x,y-1.2,w-4,h-4,34,depth+5,"f5cf8b")
	else:
		slab(x,y+1.5,w-5,h-6,28,3.0,"1b6269")
		coin(x,y,d*0.29,29,1.0,"388380")
		coin(x,y,d*0.205,30,1.0,"1b6269")
		coin(x,y,d*0.125,31,1.0,"40928a")
		for n in 12:
			var angle := n*PI/6
			var direction := Vector2(cos(angle),sin(angle))
			var at := point(x+d*direction.x*0.217,y+d*direction.y*0.217,29.5)
			piece("block",at,Vector3(d*0.075,1.0,d*0.026),"397e79",Vector3(0,-angle,0))

func render_tray(scene: Dictionary, compact: bool) -> void:
	begin("Auction")
	var board:Dictionary=scene.shelf
	var x := float(board.x)
	var y := float(board.y)
	var w := float(board.w)
	var h := float(board.h)
	var d := clampf(h*0.039,4.0,14.0)
	var inset := clampf(d*0.62,3,9)
	slab(x,y+2,w,h,6,d,"693715","rail")
	slab(x,y,w,h,12,d,"ffce72","rail")
	slab(x,y,w-4,h-4,15,d,"734321","rail")
	slab(x,y,w-2*inset,h-2*inset,17,d,"b58346","rail")
	slab(x,y,w-2*inset-3,h-2*inset-3,18,d,"6a412c","rail")
	for r in scene.lots:
		offering(r,d*0.72)
	if scene.center!=null:
		var disk:Dictionary=scene.center
		var diameter := float(disk.w)
		for i in 4:
			coin(disk.x,disk.y,diameter+diameter*0.25-i*diameter*0.075,26+i*3,6,["542816","ffcc61","0f565b","f9b548"][i])
	if not compact and scene.lots.size()==8:
		var a:Dictionary=scene.lots.front()
		var b:Dictionary=scene.lots.back()
		var free := float(a.x)-float(a.w)*0.5-(x-w*0.5)
		if free>64:
			for side: int in [-1,1]:
				var cx := x+(w*0.5-free*0.5)*side
				var cy := float(b.y)
				var size := minf(free,float(a.h))*0.77
				coin(cx,cy,size,24,6,"4e2c1d")
				coin(cx,cy,size*0.943,25,3,"c28538")
				coin(cx,cy,size*0.893,27,3,"14454b")
				for n in 16:
					var angle:=n*PI/8.0
					var at:=point(cx+cos(angle)*size*0.29,cy+sin(angle)*size*0.29,30)
					piece("orb",at,Vector3(size*0.21,4,size*0.064),"f9c666" if n%2 else "d08137",Vector3(0,-angle,0))
				coin(cx,cy,size*0.39,32,4,"db6f25")
				coin(cx,cy,size*0.32,34,4,"ffbe43")
	finish()

func present(scene: Dictionary, size: Vector2, compact: bool, still: bool) -> void:
	setup(size, 61.0 if compact else 49.0)
	var key := str([size,scene.shelf,scene.epoch,scene.floor,compact])
	if key!=scenery:
		scenery=key
		var h := minf(clampf((size.y-float(scene.floor))/0.755,size.y*0.225,size.y*0.64), float(scene.shelf.w)*0.41)
		panorama(scene,compact,h,float(scene.shelf.x)+float(scene.shelf.w)*0.032)
	landscape.set_shader_parameter("moving",0.0 if still else 0.45)
	var details := key+str([scene.lots,scene.center,scene.full])
	if details!=tray:
		tray=details
		if scene.full:
			render_tray(scene,compact)
		elif layers.has("Auction"):
			layers.Auction.free()
			layers.erase("Auction")
