extends RefCounted
## Carved freight, glazed hulls and small tools. Dynamically assigned people
## are separate pieces so a model stamp can never inherit a previous owner.
const A = preload("res://craft.gd")
const B = preload("res://boat.gd")
const I = preload("res://island.gd")
const G = preload("res://goods.gd")
const INK := "143446"
const BONE := "ffe7b2"
const GOLD := "ffce62"
const LACQUER := ["bb3436","007d6d","2a62ad","9256a8","c46a12"]
const INLAY := ["fa7661","53d6b5","80bdff","d99df2","ffc952"]
const HULL := {"nutmeg":"a64015","silk":"ac2349","ginseng":"995726","jade":"087750","pirate":"132333","bare":"75432f"}
const SAIL := {"nutmeg":"df6027","silk":"d43560","ginseng":"fff1ce","jade":"109e75","pirate":"112537","bare":"eac492"}

static func hull(parent: Node3D, cargo: String) -> Node3D:
	var ship := A.node(parent)
	if A.stamp(ship,"hull/"+cargo): return ship
	var b := B.hull(ship,1.85,0.525,HULL[cargo])
	b.scale.y=1.19
	# Gold galleries and portholes, on both sides of the boat.
	for side in [-1,1]:
		for i in 6:
			var x := -0.558+i*0.215
			var u := x/0.925
			var width := sqrt(1-u*u)*(1.12-u*0.22-pow(absf(u),3)*0.43)*0.262
			var p := Vector3(x,0.114,width*side)
			A.disc(ship,p,0.036,0.017,A.gold(),-1,10).rotation.x=PI*0.5
			A.disc(ship,p+Vector3(0,0,side*0.012),0.023,0.012,INK,-1,10).rotation.x=PI*0.5
	var rig := B.rig(ship,Vector3(-0.248,0.187,-0.067),SAIL[cargo])
	rig.scale = Vector3(1.25,1.08,1.18)
	A.spar(ship,Vector3(-0.25,0.97,-0.06),Vector3(0.797,0.245,-0.069),0.0055,BONE)
	A.spar(ship,Vector3(-0.25,0.97,-0.06),Vector3(-0.78,0.209,-0.051),0.0055,BONE)
	if cargo=="pirate":
		A.ball(rig,Vector3(-0.191,0.399,0.071),Vector3(0.153,0.147,0.046),BONE)
		A.box(rig,Vector3(-0.191,0.334,0.071),Vector3(0.09,0.048,0.041),BONE)
		for side in [-1,1]:
			A.ball(rig,Vector3(-0.191+side*0.031,0.397,0.094),Vector3(0.038,0.043,0.016),INK,10)
			var low := Vector3(-0.191+side*0.108,0.211,0.066)
			var high := Vector3(-0.191-side*0.108,0.296,0.066)
			A.spar(rig,low,high,0.013,BONE)
			A.ball(rig,low,Vector3.ONE*0.044,BONE,8)
			A.ball(rig,high,Vector3.ONE*0.044,BONE,8)
		chest(ship,Vector3(-0.59,0.186,0.086),0.9)
	elif cargo != "bare":
		G.item(ship,cargo,Vector3(-0.612,0.186,0.069),0.889)
	# Fittings stay attached to the deck even when the crew is displaced.
	var count := 2 if cargo=="pirate" else (4 if cargo=="jade" else 3)
	for i in count:
		var at := socket(i,cargo)
		A.disc(ship,at+Vector3.DOWN*0.012,0.091,0.021,"54292a",-1,18)
		A.hoop(ship,at,0.086,0.01,A.gold(),18)
	A.remember(ship,"hull/"+cargo)
	return ship

static func socket(i:int, cargo:String)->Vector3:
	return Vector3((0.033 if cargo=="pirate" else -0.108)+i*0.211,0.209,0.063)

# A ring on the actual free socket. Keep it outside the hull stamp so another
# voyage, or two pirates boarding successively, cannot inherit the old berth.
static func boarding_mark(ship:Node3D, seat:Vector3, overview:bool)->Node3D:
	var base:=A.node(ship,seat)
	A.disc(base,Vector3.UP*0.017,0.097,0.027,INK,-1,24)
	A.hoop(base,Vector3.UP*0.038,0.077,0.022,"fffbd8",24)
	for i in 4:
		var band:=Vector3.RIGHT.rotated(Vector3.UP,i*PI/2)
		A.box(base,band*0.076+Vector3.UP*0.039,Vector3(0.048,0.047,0.048),"ff4826")
	# A lookout's pennant frames the correct ship on the three-lane table.
	if overview:
		var tip:=Vector3(0.726-seat.x,0.474,-0.042)
		A.spar(base,Vector3(tip.x,0.002,-0.042),tip,0.014,A.gold())
		A.ball(base,tip,Vector3.ONE*0.054,GOLD,10)
		A.box(base,tip+Vector3(0.134,-0.098,0),Vector3(0.265,0.148,0.024),"f35124")
		A.box(base,tip+Vector3(0.134,-0.098,0.016),Vector3(0.074,0.148,0.013),"fff5cf")
	A.batch(base)
	return base

# An unoccupied arrival marker, never a preview of a committed player piece.
static func sight(parent:Node3D, focused:bool)->Node3D:
	var pointer:=A.node(parent)
	for side in [-1,1]:
		var end:=Vector3(side*0.114,0.116,0)
		A.spar(pointer,Vector3.ZERO,end,0.049,INK,-1,10)
		A.spar(pointer,Vector3.BACK*0.027,end+Vector3.BACK*0.027,0.038,"fff5b2" if not focused else "ff9521",-1,10)
	A.batch(pointer)
	return pointer

static func chest(parent:Node3D, at:Vector3, factor:float)->void:
	var body := A.node(parent,at)
	body.scale=Vector3.ONE*factor
	A.slab(body,Vector3.UP*0.088,Vector3(0.336,0.18,0.216),"8a4224",0.019)
	A.disc(body,Vector3.UP*0.156,0.114,0.341,"be6028",-1,14).rotation.z=PI/2
	for side in [-1,1]:
		A.disc(body,Vector3(side*0.112,0.156,0),0.117,0.04,A.gold(),-1,14).rotation.z=PI/2
		A.box(body,Vector3(side*0.112,0.088,0),Vector3(0.04,0.171,0.23),A.gold())
	A.box(body,Vector3(0,0.13,0.113),Vector3(0.069,0.081,0.022),GOLD)

static func wheel(parent:Node3D, at:Vector3, factor:float)->void:
	var body := A.node(parent,at)
	body.scale=Vector3.ONE*factor
	body.rotation.x=0.82
	A.hoop(body,Vector3.ZERO,0.247,0.039,"85412a",32)
	A.hoop(body,Vector3.UP*0.028,0.246,0.012,A.gold(),32)
	for j in 8:
		var p:=Vector3(cos(j*PI*0.25),0,sin(j*PI*0.25))
		A.spar(body,Vector3.ZERO,p*0.331,0.017,BONE)
		A.spar(body,p*0.266,p*0.365,0.034,"8c4529")
		A.ball(body,p*0.365,Vector3.ONE*0.054,A.gold(),12)
	A.disc(body,Vector3.ZERO,0.088,0.087,A.gold())
	A.disc(body,Vector3.UP*0.047,0.065,0.031,INK)

static func tool(parent:Node3D, key:String)->Node3D:
	var p:=A.node(parent)
	if A.stamp(p,"job/"+key):return p
	match key:
		"insurance":
			A.hoop(p,Vector3.UP*0.081,0.231,0.083,"fff0c7",36)
			for i in 4:
				var j:=i*PI/2+0.35
				var band:=A.node(p)
				band.rotation.y=j
				A.disc(band,Vector3(0.224,0.081,0),0.087,0.129,"ce3922",-1,16).rotation.x=PI/2
			G.coins(p,Vector3(0.187,0,0.175),5)
		"pilot-small","pilot-large":
			wheel(p,Vector3.UP*0.292,0.906 if key=="pilot-large" else 0.744)
			A.disc(p,Vector3.UP*0.044,0.172,0.073,A.gold())
		"shipyard":
			I.cottage(p,Vector3.ZERO,0.56,"b4492c",1)
			I.crate(p,Vector3(0.209,0,0.133),0.176)
		"port":
			I.beacon(p,Vector3.ZERO,0.527)
		_:
			A.spar(p,Vector3.ZERO,Vector3.UP*0.599,0.026,"774126")
			A.ball(p,Vector3.UP*0.611,Vector3.ONE*0.069,A.gold())
			A.slab(p,Vector3(0.154,0.439,0),Vector3(0.363,0.025,0.266),INK).rotation.x=1.38
			A.ball(p,Vector3(0.154,0.46,0.031),Vector3(0.159,0.133,0.066),BONE)
			for side in [-1,1]:
				A.ball(p,Vector3(0.154+side*0.039,0.46,0.061),Vector3(0.039,0.04,0.019),INK,12)
			chest(p,Vector3(-0.039,0,0.068),1.0)
	A.remember(p,"job/"+key)
	return p

static func shore(parent:Node3D, right:bool)->Node3D:
	var key := "lighthouse" if right else "customs"
	var p := A.node(parent)
	if A.stamp(p,key):return p
	var side := 1 if right else -1
	A.disc(p,Vector3.UP*0.056,0.534,0.146,"dba76b",0.5,16)
	A.disc(p,Vector3.UP*0.125,0.513,0.041,"ffe2a2",0.483,20)
	I.palm(p,Vector3(0.234*side,0.139,-0.198),0.93,-side*0.47)
	if right:
		I.beacon(p,Vector3(-0.067,0.14,0.08),0.551)
	else:
		I.cottage(p,Vector3(0.063,0.14,0.082),0.541,"b84c30",1)
	for i in 2:
		I.crate(p,Vector3((0.157+i*0.123)*side,0.146,0.318-i*0.157),0.143+i*0.064,"ad562a" if i else "1e766c")
	A.remember(p,key)
	return p