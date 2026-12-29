extends Node3D
## CSS is used only for the viewport and pointer coordinate system. All pieces
## and hit volumes live in metres. Only the game's own plaque positions leave
## this scene. Changing a DOM label cannot move a miniature or its hit volume.
const A = preload("res://craft.gd")
const B = preload("res://boat.gd")
const G = preload("res://goods.gd")
const I = preload("res://island.gd")
const S = preload("res://shipyard.gd")
const Pet = preload("res://companion.gd")
const Die = preload("res://die.gd")
const Rooms = preload("res://rooms.gd")
const Bay = preload("res://bay.gd")

var camera: Camera3D
var stage: Node3D
var trim: Node3D
var preview: Node3D
var crowd: Node3D
var voyage: Node3D
var carry: Node3D
var m := {}
var w := 1.0
var h := 1.0
var unit := 1.0
var tilt := 0.0
var pitch := 1.0
var still := false
var compact := false
var tiny := false
var tags := {}
var hits := {}
var people := []
var boats := {}
var tokens := {}
var shadows := {}
var movement := []
var seen := 0.0
var clock := 0.0
var down := ""
var start := Vector2.ZERO
var hovered := ""
var origin := Vector2.ZERO
var touched := false
var ready_pawn: Node3D
var hammer: Node3D
var reacted := -1
var journey := false
var cash_signs := []
var sea: ShaderMaterial

func _ready() -> void:
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.near = 0.1
	camera.far = 60.0
	add_child(camera)
	camera.current = true
	var world := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("6eb6bb")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("e9f5ff")
	env.ambient_light_energy = 0.46
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.91
	env.tonemap_white = 4.0
	world.environment = env
	add_child(world)
	for i in 2:
		var sun := DirectionalLight3D.new()
		sun.light_color = Color("ffe6bf" if i==0 else "b0deff")
		sun.light_energy = 0.829 if i==0 else 0.227
		sun.rotation_degrees = Vector3(-48,42,0) if i==0 else Vector3(-26,-142,0)
		add_child(sun)
	crowd = A.node(self)
	sea = ShaderMaterial.new()
	sea.shader = preload("res://sea.gdshader")
	sea.set_shader_parameter("lagoon", Color("025473"))
	sea.set_shader_parameter("shallows", Color("56c7b5"))

func present(model:Dictionary, size:Vector2, reduced:bool)->void:
	if size.x < 1 or size.y < 1 or not model.has("page"):return
	var prior := m
	var resize := size!=Vector2(w,h)
	var rebuild:bool= resize or m.get("key")!=model.key or reduced!=still
	m = model
	still = reduced
	sea.set_shader_parameter("motion",0.0 if still else 1.0)
	if not rebuild:
		_preview()
		return
	var travel:bool= not prior.is_empty() and not resize and not still and prior.session==m.session and int(prior.step)+1==int(m.step) and m.get("show",false)
	var old_tokens := {}
	var old_ships := {}
	if travel:
		# A change between the close-up and the harbor also changes camera
		# pitch. Carry a screen anchor across that cut, not the old world Z.
		for id in tokens:old_tokens[id] = project(tokens[id].global_position)
		for id in boats:old_ships[id] = project(boats[id].node.global_position)
		if ready_pawn:old_tokens["#hand"] = project(ready_pawn.global_position)
	gesture("cancel",Vector2.ZERO)
	if stage: stage.free()
	stage = A.node(self)
	trim = A.node(stage)
	voyage = A.node(stage)
	preview = null
	hammer = null
	ready_pawn = null
	tokens.clear()
	shadows.clear()
	tags.clear()
	hits.clear()
	boats.clear()
	movement.clear()
	cash_signs.clear()
	seen = 0.0
	w = size.x
	h = size.y
	compact = h<355.0 or w<820.0
	tiny = h<248.0 or w<680.0
	unit = minf(w/8.2,h/4.8)
	var angle := 46.0
	match m.page:
		"board","raid": angle = 37.0 if not m.host else 48.0
		"coast","pilot","setup": angle = 53.0
		"result": angle = 41.0
	tilt=deg_to_rad(angle)
	pitch=sin(tilt)
	camera.size=h/unit
	camera.position=Vector3(0,sin(tilt),cos(tilt))*14.0
	camera.look_at(Vector3.ZERO)
	journey = travel and int(m.roll)>int(prior.roll)
	reacted = int(prior.active) if travel else -1
	origin = Vector2(w*0.5,h*0.92)
	# A small game-specific geometry cache is sufficient for every orientation.
	if resize or A.geometry.size() > 384:
		A.geometry.clear()
	var area := Rooms.studio(self)
	match m.page:
		"board":
			if not m.host: Bay.crossing(self,area)
			else: Bay.harbor(self,area)
		"coast","pilot","setup": Bay.harbor(self,area)
		"raid": Bay.raids(self,area)
		"result": Rooms.book(self,area)
		"wharf": Rooms.wharf(self,area)
		"bank": Rooms.cashier(self,area)
		"auction": Rooms.auction(self,area)
		_: Rooms.exchange(self,area)
	A.batch(trim)
	_preview()
	if travel:
		for id in old_ships:
			var anchor:Vector2=old_ships[id]
			old_ships[id]=at(anchor.x,anchor.y,0.041)
		_cross(prior,old_tokens,old_ships)
	_pose(0.0)

func markers()->Dictionary:
	return {"tags":tags,"key":m.get("key",""),"compact":compact,"tiny":tiny}

# Projecting a point at the top of a part keeps an inscription stable as the
# perspective of the workbench changes. Neither caption size nor DPR enters.
func at(x:float,y:float,high:=0.0)->Vector3:
	return Vector3((x-w*0.5)/unit,high,((y-h*0.5)/unit+high*cos(tilt))/pitch)

func project(point:Vector3)->Vector2:
	return Vector2(w*0.5+point.x*unit,h*0.5+(point.z*pitch-point.y*cos(tilt))*unit)

func mark(id:String,x:float,y:float,width:float,height:float)->void:
	tags[id]=[x/w,y/h,width/w,height/h]

func tablet(x:float,y:float,width:float,height:float,paint:Variant,level:=0.0,depth:=0.055,bevel:=0.078)->Node3D:
	var node := A.slab(trim,at(x,y,level)-Vector3.UP*depth*0.5,Vector3(width/unit,depth,height/unit/pitch),paint,bevel,minf(0.016,depth*0.23))
	return node

func frame(area:Rect2,fill:Variant,level:=0.0)->void:
	var center:=area.get_center()
	var width:=area.size.x
	var height:=area.size.y
	tablet(center.x,center.y+unit*0.09,width+unit*0.16,height+unit*0.14,A.pine("552521","af532c"),level-0.077,0.145,0.21)
	tablet(center.x,center.y+unit*0.044,width+unit*0.116,height+unit*0.108,A.gold(),level-0.059,0.04,0.204)
	tablet(center.x,center.y,width+unit*0.071,height+unit*0.07,S.INK,level-0.034,0.052,0.199)
	tablet(center.x,center.y,width,height,fill,level,0.062,0.161)

# Soft depth-tested contact patch on the actual support (including a
# rolling deck). Unit mesh and materials are shared across successive moves.
func contact(parent:Node3D,point:Vector3,width:float,depth:float,opacity:float)->MeshInstance3D:
	var k:="shadow"+str(opacity)
	if not A.materials.has(k):
		var shadow:=ShaderMaterial.new()
		shadow.shader=preload("res://shadow.gdshader")
		shadow.set_shader_parameter("opacity",opacity)
		A.materials[k]=shadow
	if not A.geometry.has("footprint"):
		var plane:=PlaneMesh.new()
		plane.size=Vector2.ONE
		A.geometry.footprint=plane
	var mark_node:=A.part(parent,point,A.geometry.footprint,A.materials[k])
	mark_node.scale=Vector3(width,1.0,depth)
	return mark_node

func shade(x:float,y:float,width:float,height:float,level:=0.009,opacity:=0.49)->void:
	contact(trim,at(x,y,level),width/unit,height/(unit*pitch),opacity)

func permit(id:String)->bool:
	return m.live.has(id)

func target(id:String, node:Node3D, box:AABB, area:Rect2, ring:=false)->void:
	if not id.begins_with("#") and not permit(id):return
	hits[id]={"node":node,"box":box,"area":area,"ring":ring}

func pawn(parent:Node3D,post:String,place:Vector3,seat:int,factor:float)->Node3D:
	var p:=B.pawn(parent,place,S.LACQUER[seat])
	p.scale=Vector3.ONE*factor
	tokens[post]=p
	shadows[post]=contact(parent,place+Vector3(0.018,0.003,0.009)*factor,0.247*factor,0.19*factor,0.62)
	return p

func ship(boat:Dictionary,x:float,y:float,width:float,turn:=0.0)->Node3D:
	var id:String=boat.id
	var vessel:=S.hull(stage,id)
	vessel.position=at(x,y,0.041)
	vessel.scale=Vector3.ONE*width/1.85/unit
	vessel.rotation.y=turn
	var post:= "pirate" if id=="pirate" else "cargo-"+id
	for i in boat.crew.size():
		var seat:=int(boat.crew[i])
		if seat>=0:
			pawn(vessel,post+"-"+str(i),S.socket(i,id),seat,1.226)
	var slot:=int(boat.get("boardingSlot",-1))
	if m.page=="board" and slot>=0:
		S.boarding_mark(vessel,S.socket(slot,id),m.host)
	var base:=vessel.position
	# Keep the waterline horizontal while the ship heels and pitches.
	var waterline:=A.node(stage,base)
	waterline.scale=vessel.scale
	waterline.rotation.y=turn
	contact(waterline,Vector3(0.044,0.0,0.037),2.36,0.911,0.67)
	var spray:=A.node(waterline,Vector3(-0.672,0.008,0))
	for side in [-1,1]:
		for i in 7:
			var crest:=A.ball(spray,Vector3(-0.082*i,0,side*(0.116+0.018*i)),Vector3(0.139-0.011*i,0.016,0.039-0.003*i),"c9f8e9" if i%2==0 else "79d2ce",8)
			crest.rotation.y=0.204*side
	A.batch(spray)
	boats[id]={"node":vessel,"base":base,"turn":turn,"width":width,"water":waterline,"spray":spray,"distance":int(boat.get("pos",0)),"at_sea":boat.get("end","sea")=="sea"}
	if m.page=="board" and slot>=0:
		boats[id].berth=S.socket(slot,id)
	var action:=str(boat.get("target",""))
	if permit(action):
		target(action,vessel,AABB(Vector3(-0.98,-0.045,-0.337),Vector3(1.96,0.81,0.674)),Rect2(x-width*0.55,y-width*0.346,width*1.1,maxf(44.0,width*0.512)),true)
	return vessel

func _hit(point:Vector2)->String:
	if not Rect2(0,0,w,h).has_point(point):return ""
	var pixel:=point*get_viewport().get_visible_rect().size/Vector2(w,h)
	var from:=camera.project_ray_origin(pixel)
	var direction:=camera.project_ray_normal(pixel)
	var best:=""
	var distance:=INF
	for key in hits:
		var hit:Dictionary=hits[key]
		var inverse:Transform3D=hit.node.global_transform.affine_inverse()
		var volume:AABB=hit.box
		var intersects:bool=volume.intersects_ray(inverse*from,inverse.basis*direction)!=null
		var rect:Rect2=hit.area
		if not intersects and not rect.has_point(point):continue
		var d:=rect.get_center().distance_squared_to(point)+(0.0 if intersects else 1000000.0)
		if d<distance:
			best=key
			distance=d
	return best

func gesture(kind:String, point:Vector2)->void:
	if kind=="down":
		down=_hit(point)
		start=point
		touched=false
	elif kind=="move" and not down.is_empty():
		if point.distance_to(start)<7.0 and not touched:return
		touched=true
		if down.begins_with("#helm/"):
			_preview()
			_bearing(down.get_slice("/",1),_sweep(point))
			return
		if (down=="#pawn" or down=="stay" or down=="#load") and int(m.local)>=0:
			if not carry:
				if down=="#load":
					carry=G.item(self,m.spare,Vector3.ZERO,clampf(58.0/unit/0.46,0.81,3.26))
				else:
					carry=B.pawn(self,Vector3.ZERO,S.LACQUER[int(m.local)])
					carry.scale=Vector3.ONE*clampf(37.0/unit/0.21,1.06,3.35)
			carry.position=at(point.x,point.y-12,2.23)
			carry.rotation.z=0.151 if not still else 0.0
			var next:=_hit(point)
			if next!=hovered:
				hovered=next
				_preview()
				get_parent().call("send",{"type":"near","id":next})
	elif kind=="cancel" or kind=="up":
		var picked:=_hit(point) if kind=="up" else ""
		var was_drag:=touched and (down=="#pawn" or down=="stay" or down=="#load")
		if down.begins_with("#helm/"):
			var bearing:=_sweep(point)
			if kind=="up" and bearing!=0 and Rect2(0,0,w,h).has_point(point):
				get_parent().call("send",{"type":"steer","id":down.get_slice("/",1),"steps":bearing})
			down=""
			touched=false
			if stage:_preview()
			return
		var accepted:=picked!="" and picked!="#pawn" and (was_drag or (not touched and picked==down))
		down=""
		hovered=""
		touched=false
		if carry:
			carry.free()
			carry=null
			_preview()
		if accepted and permit(picked):
			get_parent().call("send",{"type":"pick","id":picked})
		elif was_drag:
			get_parent().call("send",{"type":"near","id":""})

func _preview()->void:
	if preview:preview.free()
	preview=A.node(stage)
	for id in boats:
		var boat:Dictionary=boats[id]
		if not boat.has("berth"):continue
		var selected:bool=not m.host and permit(id) and (hovered==id or (hovered=="" and m.selected==id))
		var vessel:Node3D=boat.node
		if boat.has("pointer"):
			if boat.focused==selected:continue
			boat.pointer.free()
		boat.pointer=S.sight(vessel,selected)
		boat.pointer.position=boat.berth+Vector3.UP*0.135
		boat.focused=selected
	for key in hits:
		if key.begins_with("#"):continue
		var item:Dictionary=hits[key]
		var strong:bool=hovered==key or (hovered=="" and m.selected==key)
		if item.ring:
			var vessel:Node3D=item.node
			var base:Vector3=boats["pirate" if key=="stay" else key].base
			var halo:=A.hoop(preview,base-Vector3.UP*0.012,1.012,0.028 if strong else 0.015,"fff19c" if strong else "f9b544",56)
			halo.rotation.y=boats["pirate" if key=="stay" else key].turn
			halo.scale=vessel.scale*Vector3(1.0,1.0,0.39)
			if strong and m.page=="board" and boats.has(key) and boats[key].has("berth"):
				# Approach from the bow so the free-place sign stays readable.
				var berth:Vector3=boats[key].berth
				var mouth:=vessel.to_global(berth+Vector3(0.73,0.053,0.24))
				var end:=vessel.to_global(berth+Vector3.UP*0.057)
				for i in 9:
					var f:=float(i)/9.0
					var knot:=mouth.lerp(end,f)+Vector3.UP*sin(f*PI)*vessel.scale.x*0.116
					A.ball(preview,knot,Vector3.ONE*0.043*vessel.scale.x,S.GOLD,8)
			elif strong and m.page!="board":
				var to:=project(base)
				for i in 11:
					var f:=(i+1)/12.0
					var p:=origin.lerp(to,f)
					p.y-=sin(PI*f)*h*0.064
					A.ball(preview,at(p.x,p.y,0.093),Vector3.ONE*0.055,S.GOLD,8)
		elif strong:
			var rect:Rect2=item.area
			var pos:=rect.get_center()
			for side in [-1,1]:
				var edge:float=pos.x+side*rect.size.x*0.453
				var top:float=pos.y-rect.size.y*0.443
				var low:float=pos.y+rect.size.y*0.443
				A.spar(preview,at(edge,top,0.273),at(edge,low,0.273),0.018,"ffde7b")
				for z in [top,low]:
					A.ball(preview,at(edge,z,0.273),Vector3.ONE*0.058,"fff7ca",8)
	for id in m.get("forecast",{}):
		if down!="#helm/"+id:_bearing(id,int(m.forecast[id]))
	A.batch(preview)

func _sweep(point:Vector2)->int:
	var delta:=point.x-start.x
	if absf(delta)<16.0:return 0
	var permitted:Array=m.get("allowed",{}).get(down.get_slice("/",1),[])
	var direction:=1 if delta>0 else -1
	var choice:=0
	for step in permitted:
		if int(step)==direction:choice=direction
		if absf(delta)>61 and int(step)==direction*2:return direction*2
	return choice

func _bearing(id:String,delta:int)->void:
	if not boats.has(id) or not boats[id].has("step") or delta==0:return
	var ship_data:Dictionary=boats[id]
	var bounds:Rect2=ship_data.slot
	var a:=project(ship_data.base)
	var s:=1 if delta>0 else -1
	var end_x:=clampf(a.x+delta*ship_data.step,bounds.position.x+15,bounds.end.x-15)
	var y:=bounds.position.y+bounds.size.y*0.182
	var arrow:=minf(0.112*unit,11.0)
	for k in absi(delta):
		var point:=at(end_x-1.45*k*s*arrow,y,0.412)
		for side in [-1,1]:
			A.spar(preview,point,at(end_x-1.45*k*s*arrow-s*arrow,y+side*arrow,0.412),0.026,"ffe376")

func _cross(old:Dictionary, old_tokens:Dictionary, old_ships:Dictionary)->void:
	if (m.page=="coast" or m.page=="pilot" or (m.host and m.page=="board")) and old.page in ["coast","pilot","board"]:
		for id in boats:
			if not old_ships.has(id):continue
			var piece:Dictionary=boats[id]
			if old_ships[id].distance_to(piece.base)>0.03:
				piece.from=old_ships[id]
				piece.stride=1
				for vessel in old.boats:
					if str(vessel.id)==str(id):
						piece.stride=clampi(absi(int(piece.distance)-int(vessel.pos)),1,6)
						break
	for post in tokens:
		var owner:=int(m.assignments.get(post,-1))
		if owner<0 or old.assignments.get(post)==owner:continue
		var p:Node3D=tokens[post]
		var source:=at(origin.x,origin.y,0.31)
		if owner==int(m.local) and old_tokens.has("#hand"):
			var hand:Vector2=old_tokens["#hand"]
			source=at(hand.x,hand.y,0.143)
		elif people[owner].visible:
			source=people[owner].position+Vector3.UP*0.424
		var boarding:bool=old.page=="board"
		if boarding:
			# A second pirate can also be promoted into the first seat.
			# Only an actually vacated seat may be used as the launch site.
			for post_id in ["pirate-0","pirate-1"]:
				if post_id==post or old.assignments.get(post_id)!=owner or m.assignments.get(post_id)==owner:continue
				if old_tokens.has(post_id):
					var seat_point:Vector2=old_tokens[post_id]
					source=at(seat_point.x,seat_point.y,0.263)
					break
		# Announce the physical berth, never a preselection. Project from the
		# destination before the first travel pose displaces the figure.
		var glint:Node3D
		if boarding and post.begins_with("cargo-"):
			glint=A.node(p.get_parent(),p.position+Vector3.UP*0.009)
			var glaze:=A.mat("fff1ae").duplicate() as StandardMaterial3D
			glaze.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
			A.hoop(glint,Vector3.ZERO,0.178,0.018,glaze,36)
			for i in 8:
				var offset:=Vector3(0.195,0.092 if i%2 else 0.057,0).rotated(Vector3.UP,TAU*i/8.0)
				A.spar(glint,offset*0.95,offset*1.255,0.013,glaze,-1,8)
			A.batch(glint)
			glint.visible=false
			var foot:=project(p.global_position)
			var diameter:=clampf(p.global_basis.x.length()*unit*0.48,31.0,85.0)
			mark("landed",foot.x,foot.y,diameter,diameter)
		var distance:=source.distance_to(p.global_position)
		var landing:Node3D=shadows[post]
		var cast:=contact(voyage,source,0.27,0.178,0.41)
		movement.append({"piece":p,"to":p.position,"from":source,"duration":0.58 if boarding else clampf(0.322+distance*0.044,0.38,0.62),"scale":p.scale,"ground":cast,"landing":landing,"boarding":boarding,"glint":glint})
	var credited:Dictionary={}
	# A repair obligation may already have credited these incomes on its
	# previous step. Never pay or show those credits twice.
	if old.get("charges","")!="insurance":
		for flow in m.get("remit",[]):
			var seat:=int(flow.seat)
			var amount:=int(flow.amount)
			var point:Vector3=old_ships.get(flow.from,at(w*0.5,h*0.54,0.19))
			if boats.has(flow.from):point=boats[flow.from].base
			_coins(seat,amount,point+Vector3.UP*0.151)
			credited[seat]=int(credited.get(seat,0))+amount
	for i in int(m.count):
		var balance:=int(m.cash[i])-int(old.cash[i])-int(credited.get(i,0))
		if balance!=0:_coins(i,balance,at(w*0.5,h*0.54,0.26))

func _coins(i:int,amount:int,source:Vector3)->void:
	var seat:Vector3
	if people[i].visible:
		seat=people[i].position+Vector3.UP*0.495
	elif i==int(m.local):
		seat=at(w*0.757,h*0.026,0.29)
	else:return
	var money:=A.node(voyage)
	G.coins(money,Vector3.ZERO,mini(absi(amount),4),0.103)
	movement.append({"piece":money,"from":source if amount>0 else seat,"to":seat if amount>0 else source,"duration":0.674+i*0.049,"cash":true})
	cash_signs.append(i)

func _process(delta:float)->void:
	if not is_instance_valid(stage) or still:return
	clock+=delta
	seen+=minf(delta,0.08)
	_pose(delta)

func _pose(_delta:float)->void:
	var t:=0.0 if still else clock
	for i in people.size():
		var pet:Pet=people[i]
		if not pet.visible:continue
		var acting:=i==int(m.active)
		var power:=0.0 if still else sin(PI*minf(seen/0.897,1.0))
		pet.gaze=clampf(-pet.position.x*0.08,-0.25,0.25)
		pet.lean=0.35 if acting else 0.0
		pet.salute=power if i==reacted else (0.34 if acting else 0.0)
		pet.pose(t,acting,still,power*0.45 if cash_signs.has(i) else 0.0)
		pet.head.rotation.x-=tilt*0.889
	if hammer:
		hammer.rotation.z=0.34*sin(PI*minf(seen/0.329,1.0)) if reacted>=0 else 0.0
	for id in boats:
		var item:Dictionary=boats[id]
		var piece:Node3D=item.node
		if item.has("pointer"):
			var lift:=0.133 if still else 0.146+0.049*sin(t*4.25)
			item.pointer.position=item.berth+Vector3.UP*lift
			item.pointer.scale=Vector3.ONE*(1.29 if item.focused else 1.0)
		var phase:=t*1.71+float(item.base.x)
		var speed:=0.0
		piece.position=item.base
		if item.has("from"):
			# A die is read before the hull travels. Ease through each printed
			# subdivision without stopping on an intermediate decision.
			var stride:int=item.stride
			var fraction:=clampf((seen-(0.254 if journey else 0.0))/(0.31+stride*0.053),0.0,1.0)
			var amount:=smoothstep(0.0,1.0,fraction)
			var track:float=amount*stride
			var distance:float=(floorf(track)+lerpf(fmod(track,1.0),smoothstep(0.0,1.0,fmod(track,1.0)),0.32))/stride
			speed=sin(PI*fraction)
			piece.position=item.from.lerp(item.base,distance)
			if fraction>=1.0:item.erase("from")
		item.water.position=Vector3(piece.position.x,0.011,piece.position.z)
		item.spray.visible=item.at_sea or speed>0.0
		item.spray.scale=Vector3(0.516+speed*0.936+sin(phase)*0.043,1.0,0.875+speed*0.27)
		if not still and (item.at_sea or speed>0.0):
			piece.position.y+=sin(phase)*0.012
			piece.rotation.z=sin(phase)*0.014+speed*0.041
			piece.rotation.x=cos(phase*0.74)*0.026
	for effect in movement:
		var part:Node3D=effect.piece
		var f:=minf(1.0,seen/effect.duration)
		var destination:Vector3=part.get_parent().to_global(effect.to)
		var travel:=smoothstep(0.0,1.0,f)
		var arc:=4.0*f*(1.0-f)
		var line:Vector3=effect.from.lerp(destination,travel)
		if effect.has("cash"):
			part.global_position=line+Vector3.UP*arc*0.379
			part.rotation.z=arc*0.24
			if f>=1.0:part.visible=false
			continue
		var height:=0.634 if effect.boarding else 0.463
		var direction:=signf(destination.x-effect.from.x)
		part.global_position=line+Vector3.UP*arc*height
		var contact_time:=maxf(0.0,(seen-effect.duration)/0.177)
		var rebound:=sin(PI*minf(contact_time,1.0))
		part.rotation.z=-direction*(0.271*arc-0.154*rebound)
		part.scale=effect.scale*Vector3(1.0+rebound*0.065,1.0-rebound*0.093,1.0+rebound*0.065)*(1.0+arc*0.19)
		var patch:Node3D=effect.ground
		patch.visible=f<0.89
		patch.global_position=Vector3(line.x+0.051*arc,0.014,line.z+0.035*arc)
		effect.landing.visible=f>0.77
		if effect.glint:
			var age:=clampf((seen-effect.duration+0.028)/0.403,0.0,1.0)
			effect.glint.visible=age>0.0 and age<1.0
			var radius:=0.59+smoothstep(0.0,0.48,age)*0.65
			effect.glint.scale=Vector3(radius,1.0+age,radius)*(1.0-0.93*smoothstep(0.62,1.0,age))
			effect.glint.rotation.y=age*0.44
	if seen>0.97 and not movement.is_empty():movement.clear()
# Let the compositor compile the actual surface variants while people join.
# This is a material swatch. No table projection, targets or decisions exist.
func warmup()->Node3D:
	var swatch:=A.node(self)
	if is_instance_valid(stage):return swatch
	camera.size=3.42
	camera.position=Vector3(0,4.0,6.0)
	camera.look_at(Vector3.ZERO)
	var base:=A.node(swatch)
	A.slab(base,Vector3(0,-0.238,0),Vector3(3.8,0.28,2.4),A.pine(),0.101)
	A.slab(base,Vector3(0,-0.066,0),Vector3(3.7,0.11,2.3),sea,0.122)
	A.hoop(base,Vector3(0,0.018,0),0.769,0.021,A.gold())
	G.item(base,"silk",Vector3(0.15,0.03,0.827),0.83)
	A.batch(base)
	var skiff:=S.hull(swatch,"silk")
	skiff.position=Vector3(-0.403,0.03,0.235)
	var mascot:=Pet.new()
	swatch.add_child(mascot)
	mascot.build(0,S.LACQUER[0])
	mascot.position=Vector3(0.613,0,-0.511)
	var paint:=ShaderMaterial.new()
	paint.shader=preload("res://shadow.gdshader")
	A.part(swatch,Vector3(0.372,0.01,-0.308),PlaneMesh.new(),paint)
	return swatch
