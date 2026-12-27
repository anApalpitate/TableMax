# Model adapted from the TableMax 3D study (ca6da425), world/goods.gd.
extends RefCounted
## Small cargo sculptures share proportions with the certificates and on-board freight.
const A = preload("res://craft.gd")

static func item(parent: Node, cargo: String, at: Vector3, factor := 1.0) -> Node3D:
	var model := A.node(parent,at)
	model.scale = Vector3.ONE * factor
	if A.stamp(model,"commodity/"+cargo): return model
	match cargo:
		"silk":
			for i in 3:
				var roll := A.node(model,Vector3(0,0.066+(0.116 if i==2 else 0.0),[0.069,-0.069,0][i]))
				roll.rotation.z = PI*0.5
				A.disc(roll,Vector3.ZERO,0.071,0.366,["9a2853","f0be62","df486b"][i])
				A.disc(roll,Vector3.ZERO,0.064,0.382,"fbe5b1")
				A.disc(roll,Vector3.ZERO,0.041,0.391,"ad5227")
				A.disc(roll,Vector3.ZERO,0.024,0.395,"381f20")
				for side in [-1,1]:
					A.disc(roll,Vector3.UP*side*0.103,0.074,0.026,A.gold())
		"nutmeg":
			A.disc(model,Vector3.UP*0.066,0.166,0.133,"a5572f",0.214,14)
			A.hoop(model,Vector3.UP*0.129,0.206,0.015,"e9ae55")
			for i in range(9):
				var theta := i*2.4
				var rad := 0.15 if i<6 else 0.081
				var p := A.node(model,Vector3(cos(theta)*rad,0.131+(0.086 if i>=6 else 0.0),sin(theta)*rad))
				p.rotation = Vector3(i*0.43, i*0.76, i*0.2)
				A.ball(p,Vector3.ZERO,Vector3(0.109,0.147,0.114),"83401e" if i%2 else "bc632c",14)
				A.hoop(p,Vector3.ZERO,0.055,0.005,"f8af50",16).rotation.x=PI/2
		"jade":
			for i in 4:
				var p := A.node(model,Vector3((i-1.5)*0.087,0.017,0.052*sin(i*3.65)))
				p.rotation.z = -(i-1.5)*0.371
				var h: float = [0.166,0.306,0.241,0.151][i]
				var paint := A.mat(["28b189","119873","63cf9c","138866"][i],0.23,0.13)
				A.disc(p,Vector3.UP*h*0.5,0.078,h,paint,0.072,5)
				A.disc(p,Vector3.UP*(h+0.041),0.072,0.084,paint,0.003,5)
		"ginseng":
			for i in [-1,1]:
				var root := A.node(model,Vector3(i*0.089,0.078,0))
				root.rotation.y = i*0.451
				A.ball(root,Vector3.ZERO,Vector3(0.139,0.11,0.273),"ffca7b",16)
				for side in [-1,1]:
					A.spar(root,Vector3(0,0,0.083),Vector3(side*0.058,-0.03,0.233),0.041,"eca555",0.005)
					A.ball(root,Vector3(0.042*side,0.086,-0.147),Vector3(0.081,0.157,0.059),"6d9a38").rotation.z=-side*0.66
				A.hoop(root,Vector3.ZERO,0.06,0.009,"a54a21",16).rotation.x=PI/2
	A.remember(model,"commodity/"+cargo)
	return model

static func coins(parent: Node, at: Vector3, count: int, radius := 0.09) -> void:
	var group := A.node(parent,at)
	var key := "coin%s/%s" % [count,radius]
	if A.stamp(group,key): return
	for i in count:
		A.disc(group,Vector3(sin(i*2)*0.004, i*0.028+0.012,cos(i)*0.005),radius,0.024,A.gold(),radius*0.985,24)
	A.hoop(group,Vector3.UP*(count*0.028),radius*0.75,0.006,"ffdb7e",24)
	A.remember(group,key)

static func gavel(parent: Node, pos: Vector3) -> void:
	var block := A.node(parent,pos)
	if A.stamp(block,"hammer"): return
	var wood := A.pine("542120","aa4929")
	A.disc(block,Vector3.UP*0.025,0.297,0.063,wood,0.277,36)
	A.hoop(block,Vector3.UP*0.06,0.247,0.016,A.gold())
	A.disc(block,Vector3.UP*0.076,0.238,0.052,wood,0.224,36)
	var hammer := A.node(block,Vector3.UP*0.29)
	hammer.rotation = Vector3(0.08,-0.623,-0.146)
	A.spar(hammer,Vector3.ZERO,Vector3(0.757,-0.043,0),0.058,wood,0.045)
	A.spar(hammer,Vector3(0.496,-0.032,0),Vector3(0.832,-0.044,0),0.086,wood,0.063)
	A.spar(hammer,Vector3(0.497,-0.032,0),Vector3(0.531,-0.032,0),0.088,A.gold())
	A.disc(hammer,Vector3.ZERO,0.13,0.331,wood)
	A.disc(hammer,Vector3.ZERO,0.14,0.1,A.gold())
	for d in [-1,1]:
		A.disc(hammer,Vector3.UP*d*0.167,0.163,0.088,wood)
		A.hoop(hammer,Vector3.UP*d*0.166,0.157,0.017,A.gold())
	A.remember(block,"hammer")
