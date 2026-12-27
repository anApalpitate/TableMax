extends RefCounted
const A = preload("res://craft.gd")
const S = preload("res://shipyard.gd")
const I = preload("res://island.gd")
const G = preload("res://goods.gd")
const B = preload("res://boat.gd")
const Die = preload("res://die.gd")
const NAVY := "123e4b"
const SEAFOAM := "b3e4c2"

# The small boat is in the foreground; the three actual cargoes fan out behind
# it. All three remain comparable when more than one can be boarded.
static func crossing(t,area:Rect2)->void:
	var d:=area.size
	var p:=area.position
	var m:Dictionary=t.m
	var u:float=t.unit
	t.frame(area,t.sea)
	var width:=minf(d.x*0.269,d.y*(0.623 if t.tiny else 0.671))
	var note_h:=clampf(d.y*0.139,44.0,77.0)
	var note_w:=minf(d.x*0.287,maxf(144.0,width*0.971))
	for i in int(m.boats.size()):
		var b:Dictionary=m.boats[i]
		var x:float=p.x+d.x*[0.187,0.5,0.813][i]
		var legal:bool=t.permit(b.id)
		var length:=width*(1.0 if legal else 0.819)
		var y:float=p.y+d.y*(0.325 if legal else 0.291)
		t.ship(b,x,y,length,[0.099,0.006,-0.076][i])
		var plate_y:=y+length*0.128+note_h*0.5+u*0.054
		t.tablet(x,plate_y+0.039*u,note_w,note_h+0.04*u,A.gold() if legal else "165965",0.081,0.048)
		t.tablet(x,plate_y,note_w*0.978,note_h,S.GOLD if legal else NAVY,0.107,0.045)
		t.mark("board-"+b.id,x,plate_y,note_w,note_h)
		if int(b.die)>0 and not t.tiny:
			var die:=Die.new()
			t.stage.add_child(die)
			die.position=t.at(x+note_w*0.644,plate_y,0.206)
			die.make(int(b.die),B.COLORS[b.id],minf(note_h*0.725,d.x*0.027)/u,PI*0.5-t.tilt,t.journey and not t.still)
	var pirate:=pirates(m)
	var span:=minf(d.x*0.322,d.y*(0.495 if t.tiny else 0.591))
	var x:float=p.x+d.x*0.469
	var y:float=p.y+d.y*(0.889 if t.tiny else 0.868)
	var corsair:Node3D=t.ship(pirate,x,y,span,0.307)
	t.origin=Vector2(x,y)
	var post_x:=p.x+d.x*0.804
	var post_y:=p.y+d.y*0.827
	var post_w:=minf(d.x*0.291,span*1.29)
	var post_h:=clampf(d.y*0.174,44.0,83.0)
	t.tablet(post_x,post_y,post_w,post_h,"153140",0.143,0.045)
	t.mark("stay",post_x,post_y,post_w,post_h)
	if t.permit("stay"):
		t.target("stay",corsair,AABB(Vector3(-1,-0.06,-0.38),Vector3(2,1,0.76)),Rect2(x-span*0.57,y-span*0.327,span*1.14,span*0.518),true)
	var gx:=p.x+d.x*0.152
	var gy:=p.y+d.y*0.841
	if t.compact and int(m.active)>=0:
		var mate:Node3D=t.people[int(m.active)]
		mate.visible=true
		var factor:=minf(d.y*0.201,d.x*0.079)
		mate.position=t.at(p.x+d.x*0.069,p.y+d.y*0.951,0.083)
		mate.scale=Vector3.ONE*factor/u
		mate.rotation.y=0.251
		t.shade(p.x+d.x*0.065,p.y+d.y*0.938,factor*1.717,factor*0.638,0.059)
		t.mark("captain",p.x+d.x*0.213,gy,d.x*0.182,maxf(44.0,d.y*0.219))
	else:
		t.mark("captain",gx,gy,d.x*0.25,maxf(44.0,d.y*0.22))
	for i in 7:
		var point:=Vector2(x-span*0.47-i*u*0.193,y+u*0.126+sin(i*1.03)*u*0.048)
		A.ball(t.trim,t.at(point.x,point.y,0.032),Vector3(0.092-i*0.008,0.021,0.024),"bbedd2",8)

static func pirates(m:Dictionary)->Dictionary:
	return {"id":"pirate","crew":[m.posts["pirate-0"],m.posts["pirate-1"]],"target":"stay"}

static func harbor(t,area:Rect2)->void:
	var d:=area.size
	var p:=area.position
	var u:float=t.unit
	var m:Dictionary=t.m
	var setup:bool=m.page=="setup"
	var pilot:bool=m.page=="pilot"
	var board:bool=m.page=="board"
	var side:=0.0
	var base:=0.0
	var left:=0.0
	if setup:
		left=clampf(d.x*0.163,102.0,d.x*0.217)
		side=maxf(271.0,d.x*0.471)
	elif pilot:
		side=maxf(143.0,d.x*0.204)
	else:
		side=clampf(d.x*0.247,179.0,d.x*0.333)
		base=maxf(49.5,d.y*0.211)
	var height:=d.y-base
	var row:=height/3.0
	var sea:=Rect2(p+Vector2(left,0),Vector2(d.x-left-side-u*0.074,height))
	var right:=Rect2(p+Vector2(d.x-side,0),Vector2(side,height))
	t.frame(sea,t.sea)
	t.frame(right,A.pine("995025","d09856",1))
	if setup:
		var tray:=Rect2(p,Vector2(left-u*0.072,height))
		t.frame(tray,NAVY)
		var spare:=str(m.spare)
		var center:=tray.get_center()
		var freight:=G.item(t.stage,spare,t.at(center.x,center.y-height*0.023,0.062),minf(left*1.388,height*0.756)/u)
		t.target("#load",freight,AABB(Vector3(-0.23,0,-0.21),Vector3(0.46,0.41,0.42)),tray)
		t.origin=center
		t.mark("reserve",center.x,center.y,tray.size.x*0.977,height*0.932)
	var berth:=maxf(90.0,sea.size.x*(0.176 if not setup else 0.372))
	if t.tiny:berth=94.0 if not setup else 77.0
	var title_w:=minf(sea.size.x*0.516,berth)
	var first:=sea.position.x+title_w
	var nav:=sea.size.x-title_w
	var step_w:=maxf(44.0,(right.size.x-6.0)/6.0)
	if setup:step_w=right.size.x/6.0
	for i in int(m.boats.size()):
		var boat:Dictionary=m.boats[i]
		var id:String=boat.id
		var x:float=sea.position.x+title_w*0.5
		var y:float=sea.position.y+(i+0.5)*row
		var key:="lane-"+id
		var plaque_h:=row*0.932
		t.tablet(x,y,title_w*0.961,plaque_h,S.HULL[id] if setup else NAVY,0.062,0.067)
		t.mark(key,x,y,title_w*0.975,plaque_h)
		if i<2:t.tablet(first+nav*0.494,y+row*0.5,nav*0.972,0.016*u,SEAFOAM,0.012,0.012)
		var has_die:bool=int(boat.die)>0 and not setup
		var die_size:=clampf(row*0.392,24.0,54.0) if has_die else 0.0
		var track_y:float=y+row*0.321
		if has_die:
			var die:=Die.new()
			t.stage.add_child(die)
			die.position=t.at(first+die_size*0.803,y-row*0.052,0.237)
			die.make(int(boat.die),B.COLORS[id],die_size/u,PI*0.5-t.tilt,t.journey and not t.still)
		var start:=first+die_size*1.434
		var room:=sea.end.x-start
		var ruler:bool=not t.compact and not setup and room>=313
		var length:=minf(room*(0.913 if setup else 0.512),row*(1.18 if ruler else 1.485))
		var f:=clampf(float(boat.pos)/14.0,0.0,1.0)
		var ax:=start+0.568*length
		var bx:=sea.end.x-0.546*length
		var cx:=lerpf(ax,bx,f) if not setup else start+room*0.5
		var cy:float=y+row*(0.029 if ruler else 0.143)
		if ruler:
			var spacing:=(bx-ax)/14.0
			if spacing>24.0:
				t.mark("ruler-"+id,ax+spacing*6.5,track_y,spacing*14.0,row*0.247)
			else:
				t.mark("ruler-"+id,(ax+bx)*0.5,track_y,maxf(224.0,bx-ax),row*0.247)
		if not setup:
			for k in 15:
				var q:=lerpf(ax,bx,k/14.0)
				var z:float=track_y if not ruler else cy+length*0.05
				if absf(q-cx)>length*0.501 or (k==13 and int(boat.pos)!=13):
					var pin:=A.disc(t.trim,t.at(q,z if ruler else y+row*0.38,0.018),0.033 if k==13 else 0.014,0.014,S.GOLD if k==13 else "a2d7c6",-1,10)
					pin.scale.z=1.0/t.pitch
			if str(boat.end)!="sea":t.mark("land-"+id,start+room*0.157,y,room*0.27,plaque_h)
		var vessel:Node3D=t.ship(boat,cx,cy,length)
		if pilot and m.active==m.local and not m.host and boat.end=="sea":
			t.boats[id].step=(bx-ax)/14.0
			t.boats[id].slot=Rect2(start,y-row*0.5,room,row)
			t.target("#helm/"+id,vessel,AABB(Vector3(-1.0,0,-0.34),Vector3(2,0.795,0.67)),Rect2(cx-length*0.561,cy-row*0.511,length*1.12,maxf(44.0,row*0.732)))
		if setup:
			t.mark("steps-"+str(i),right.get_center().x,y,right.size.x,plaque_h)
			for j in 6:
				var xi:=right.position.x+(j+0.5)*step_w
				var tone:=S.GOLD if int(boat.pos)==j else NAVY
				t.tablet(xi,y,step_w*0.914,minf(plaque_h,row*0.844),tone,0.079,0.063)
		elif pilot:
			t.mark("turn-"+id,right.get_center().x,y,right.size.x*0.987,plaque_h)
		elif not board:
			# The plate and the miniature are two ways to pick the same free berth.
			var pick:Variant=t.hits.get(id)
			if pick!=null:
				pick.area=pick.area.merge(Rect2(sea.position.x,y-plaque_h*0.5,title_w,plaque_h))
	if not setup and not pilot:
		for i in 6:
			var col:=i%2
			var j:=floori(i/2.0)
			var id:=("port-" if col==0 else "shipyard-")+str(j)
			var width:=right.size.x*0.492
			var x:float=right.position.x+right.size.x*(0.25+col*0.5)
			var y:float=right.position.y+row*(j+0.5)
			_post(t,id,Vector2(x,y),Vector2(width,row*0.931),false)
		var entry:=p.y+height+base*0.531
		var tray:=Rect2(Vector2(p.x,entry-base*0.438),Vector2(d.x,base*0.876))
		t.frame(tray,A.pine("492723","834027"))
		var allow:bool=int(m.local)>=0 and m.active==m.local and not board and m.live.size()>0
		var dock_w:=clampf(d.x*0.086,48.0,base*1.23) if allow else 0.0
		if allow:
			var seat:=int(m.local)
			var cx:=p.x+dock_w*0.5
			var py:=entry+base*0.246
			var pad:=minf(dock_w,base)*0.443
			A.disc(t.trim,t.at(cx,entry+base*0.147,0.091),pad/u,0.043,A.gold())
			var pawn:=B.pawn(t.stage,t.at(cx,py,0.143),S.LACQUER[seat])
			pawn.scale=Vector3.ONE*minf(base*3.714,dock_w*4.801)/u
			t.origin=Vector2(cx,py)
			t.ready_pawn=pawn
			t.target("#pawn",pawn,AABB(Vector3(-0.089,0,-0.089),Vector3(0.178,0.219,0.178)),Rect2(p.x,entry-base*0.5,dock_w,base))
			t.mark("hand",cx,entry,dock_w,base)
		var span:=(d.x-dock_w)/5.0
		for i in 5:
			var key:String=["pirate-0","pirate-1","pilot-small","pilot-large","insurance"][i]
			_post(t,key,Vector2(p.x+dock_w+span*(i+0.5),entry),Vector2(span*0.979,base*0.842),true)

static func _post(t,id:String,center:Vector2,d:Vector2,service:bool)->void:
	var m:Dictionary=t.m
	var person:=int(m.posts.get(id,-1))
	var x:float=center.x
	var y:float=center.y
	var u:float=t.unit
	var open:bool=t.permit(id)
	var paint:String=S.LACQUER[person] if person>=0 else (("205d5b" if service else NAVY) if open else "42616a")
	var board:Node3D=t.tablet(x,y,d.x,d.y,paint,0.072,0.06)
	if open:
		t.tablet(x,y,d.x+0.029*u,d.y+0.036*u,S.GOLD,0.047,0.046)
	var portion:=clampf(d.x*0.276,0.0,d.y*0.694)
	if t.compact and d.x<132.0:portion=0.0
	if person>=0 and portion>0:
		var size:=minf(portion*5.0,d.y*3.507)
		A.disc(t.trim,t.at(x-d.x*0.335,y+d.y*0.138,0.094),size*0.107/u,0.031,"ffdb83",-1,22)
		t.pawn(t.stage,id,t.at(x-d.x*0.335,y+d.y*0.203,0.117),person,size/u)
	elif portion>0.0:
		var item:=S.tool(t.stage,id.get_slice("-",0) if not service else id)
		item.scale=Vector3.ONE*minf(portion*1.36,d.y*1.133)/u
		item.position=t.at(x-d.x*0.346,y+d.y*0.24,0.108)
	t.mark(id,x+portion*0.5,y,d.x-portion,maxf(44.0,d.y))
	t.target(id,board,AABB(Vector3(-d.x*0.5/u,-0.046,-d.y*0.5/u/t.pitch),Vector3(d.x/u,0.114,d.y/u/t.pitch)),Rect2(center-d*0.5,d))

static func raids(t,area:Rect2)->void:
	var m:Dictionary=t.m
	var d:=area.size
	var p:=area.position
	var u:float=t.unit
	t.frame(area,t.sea)
	var count:=int(m.pending.size())
	var step:=d.x*0.425/maxi(1,count)
	for i in count:
		var cargo:String=m.pending[i]
		var vessel:Dictionary={}
		for b in m.boats:
			if b.id==cargo:vessel=b
		var width:=minf(step*0.932,d.y*0.679)
		var x:float=p.x+d.x*0.5+step*(i-(count-1)*0.5)
		var y:float=p.y+d.y*0.33
		t.ship(vessel,x,y,width)
		t.mark("loot-"+cargo,x,y+width*0.136+15.0,step,36.0)
	var cx:=area.get_center().x
	var cy:float=p.y+d.y*0.859
	t.ship(pirates(m),cx,cy,minf(d.x*0.348,d.y*0.647),-0.125)
	t.origin=Vector2(cx,cy)
	for i in 2:
		var key:="shipyard" if i==1 else "port"
		var x:float=p.x+d.x*(0.15+0.7*i)
		var y:float=p.y+d.y*0.426
		var span:=minf(d.x*0.236,d.y*0.554)
		A.disc(t.trim,t.at(x,y,0.055),span*0.538/u,0.126,"edb668",-1,22)
		var building:=S.tool(t.stage,key)
		building.position=t.at(x,y,0.147)
		building.scale=Vector3.ONE*span*0.88/u
		for k in range(3):
			I.crate(t.trim,t.at(x+(k-1)*0.141*span,y+span*0.154,0.186),span*0.141/u)
		var hh:=maxf(55.0,d.y*0.257)
		var ww:=d.x*0.261
		t.tablet(x,p.y+d.y*0.755,ww,hh,NAVY if i==0 else "763e2c",0.171,0.083)
		t.mark(key,x,p.y+d.y*0.755,ww,hh)
		t.target(key,building,AABB(Vector3(-0.523,0,-0.523),Vector3(1.046,0.901,1.046)),Rect2(x-ww*0.5,y-span*0.58,ww,span))