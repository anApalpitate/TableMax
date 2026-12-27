extends RefCounted
## The west stand opens into an exchange, a cashier's tray or a ship register.
## Crowds persist across all three sets and are keyed only by the public order.
const A = preload("res://craft.gd")
const G = preload("res://goods.gd")
const I = preload("res://island.gd")
const S = preload("res://shipyard.gd")
const Pet = preload("res://companion.gd")
const IVORY := "f7dfa6"
const INK := "153d48"

static func studio(t)->Rect2:
	var w:float=t.w
	var h:float=t.h
	var u:float=t.unit
	var m:Dictionary=t.m
	var bright:=A.pine("8f4225","d08b48")
	t.tablet(w*0.5,h*0.5,w+40.0,h+40.0,A.pine("672f25","b96939"),-0.45,0.085)
	for k in range(9):
		t.tablet(w*0.5,k*h/9.0,w+40.0,0.008*u,"6f3724",-0.443,0.009,0.003)
	var area:=Rect2(w*0.039,h*0.017,w*0.922,h*0.936)
	if t.compact:
		area=Rect2(w*0.013,h*0.022,w*0.974,h*0.94)
	var band := 0.0 if t.compact else h*(0.248 if m.page=="coast" else 0.269)
	var bidding:bool=m.page=="auction" and t.compact
	if bidding:band=maxf(46.0,h*0.208)
	if m.page=="board" and not m.host and not t.compact:band=h*0.209
	if band>0:
		if not bidding:windows(t,band)
		t.tablet(w*0.5,band*0.771,w,band*0.292,bright,-0.141,0.129)
		t.tablet(w*0.5,band*0.991,w,band*0.206,"0c4246",-0.107,0.082)
		t.tablet(w*0.5,band*0.907,w,u*0.032,A.gold(),-0.064,0.033)
		area.position.y+=band
		area.size.y-=band
	while t.people.size()<int(m.count):
		var pet:=Pet.new()
		t.crowd.add_child(pet)
		pet.build(t.people.size(),S.LACQUER[t.people.size()])
		t.people.append(pet)
	var seat_w:float=(0.949 if bidding else 0.759)*w/int(m.count)
	for i in int(t.people.size()):
		var pet:Pet=t.people[i]
		pet.visible=band>0 and i<int(m.count)
		if not pet.visible:continue
		var x:float=w*0.5+seat_w*(i-(int(m.count)-1)*0.5)
		var focus:bool=i==int(m.active)
		if bidding:
			var figure:=minf(band*0.594,seat_w*0.308)
			pet.position=t.at(x-seat_w*0.357,band*0.887,-0.152)
			pet.rotation.y=0.17
			pet.scale=Vector3.ONE*figure/u
			var sign:float=x+seat_w*0.128
			t.tablet(sign,band*0.533,seat_w*0.718,band*0.863,IVORY if focus else INK,0.309,0.082)
			t.mark("seat"+str(i),sign,band*0.494,seat_w*0.704,band*0.907)
			continue
		var plaque_h:=clampf(band*0.305,43.0,band*0.46)
		var plaque_y:=band-plaque_h*0.5
		var size:float=minf((band-plaque_h)*0.733,seat_w*0.57)
		pet.scale=Vector3.ONE*size/u
		pet.position=t.at(x,band-plaque_h*0.625,-0.304)
		pet.rotation.y=(0.5-x/w)*0.33
		t.shade(x-size*0.132,band*0.516,size*1.77,size*1.42,-0.438,0.42)
		var width:=seat_w*0.966
		t.tablet(x,plaque_y+0.022*u,width,plaque_h+0.067*u,A.gold(),0.454,0.089)
		t.tablet(x,plaque_y,width-0.044*u,plaque_h,IVORY if focus else INK,0.512,0.096)
		t.mark("seat"+str(i),x,plaque_y,width-0.077*u,maxf(43.0,plaque_h))
		if int(m.bid)>0 and i==int(m.lead) and m.page=="auction":
			var pole:=t.at(x+size*0.821,plaque_y-plaque_h*0.51,0.013) as Vector3
			var stick:=A.node(t.trim,pole)
			stick.scale=Vector3.ONE*size/u
			A.spar(stick,Vector3.ZERO,Vector3(-0.09,0.777,0),0.031,"71361c")
			A.disc(stick,Vector3(-0.09,0.789,0),0.24,0.069,A.gold()).rotation.x=PI*0.5
			A.disc(stick,Vector3(-0.09,0.789,0.031),0.208,0.043,S.LACQUER[i]).rotation.x=PI*0.5
			t.mark("paddle",x+size*0.731,plaque_y-plaque_h*0.51-size*0.789*cos(t.tilt),size*0.439,size*0.38)
	var islands:bool=not t.compact or m.page=="board"
	if islands:
		for side in [-1,1]:
			var placement:=0.04 if side<0 else 0.96
			var factor:=0.074 if not t.compact else 0.066
			var y:float=band*0.84 if band>0 else h*0.193
			var p:=S.shore(t.trim,side>0)
			p.position=t.at(w*placement,y,0.022)
			p.rotation.y=-side*0.253
			p.scale=Vector3.ONE*w*factor/u
			t.shade(w*placement,y+w*factor*0.106,0.166*w,w*factor*1.118,-0.261)
	return area

static func exchange(t,area:Rect2)->void:
	var w:=area.size.x
	var h:=area.size.y
	var m:Dictionary=t.m
	var u:float=t.unit
	var base:=area.get_center()
	t.frame(area,"124f4e")
	var span:=w*(0.764 if not t.tiny else 0.766)
	var width:=span*0.245
	var pitch:=span*0.25
	var high:=h*0.907
	for i in 4:
		var id:String=m.cargos[i]
		var x:float=area.position.x+w*0.013+pitch*(i+0.5)
		var head_h:=clampf(h*0.159,44.0,53.0+u*0.146)
		var low_h:=clampf(h*0.304,61.0,128.0+u*0.104)
		var y:float=base.y
		t.tablet(x,y+u*0.035,width*0.965,high,"966041",0.051,0.074,0.115)
		t.tablet(x,y,width*0.966,high,IVORY,0.089,0.061,0.114)
		var head_y:=y-high*0.5+head_h*0.5+0.03*u
		var low_y:=y+high*0.5-low_h*0.5-0.029*u
		t.tablet(x,head_y,width*0.905,head_h,S.HULL[id],0.114,0.043)
		t.mark("name-"+id,x,head_y,width*0.905,head_h)
		t.mark("stock-"+id,x,low_y,width*0.936,low_h)
		t.tablet(x,low_y-low_h*0.5,width*0.803,0.031*u,A.gold(),0.104,0.021)
		var gap:=low_y-low_h*0.5-head_y-head_h*0.5
		var center:=head_y+head_h*0.5+gap*0.611
		var diameter:=minf(width*0.829,gap*1.115)
		t.shade(x-diameter*0.04,center+diameter*0.04,diameter*1.31,diameter*0.773,0.119,0.52)
		var item:=G.item(t.stage,id,t.at(x,center,0.133),diameter/0.531/u)
		item.rotation.y=-0.267+(i%2)*0.136
		t.target(id,item,AABB(Vector3(-0.27,0,-0.22),Vector3(0.54,0.41,0.44)),Rect2(x-width*0.473,y-high*0.5,width*0.947,high))
		if t.permit(id):
			t.tablet(x,y+0.04*u,width,high+0.082*u,"f5be52",0.036,0.041,0.114)
	var left:=area.position.x+span+w*0.026
	var right:=area.end.x-w*0.016
	var pillar:=right-left
	var cx:=(left+right)*0.5
	t.tablet(cx,base.y,pillar,high,A.pine("bf863d","e6bd75"),0.065,0.051,0.103)
	var low:=maxf(high*0.434,74.0)
	var cy:float=base.y+(high-low)*0.5
	t.tablet(cx,cy,pillar*0.963,low,INK,0.102,0.062,0.106)
	t.mark("lead",cx,cy,pillar*0.96,low)
	var height:=high-low
	var top:=base.y-high*0.5
	var scale_factor:=minf(pillar*0.874,height*1.02)
	t.shade(cx,top+height*0.645,pillar*0.997,height*0.756,0.077)
	var plinth:=A.node(t.stage,t.at(cx-scale_factor*0.178,top+height*0.569,0.091))
	plinth.scale=Vector3.ONE*scale_factor/u
	G.gavel(plinth,Vector3.ZERO)
	G.coins(plinth,Vector3(0.412,0,-0.176),clampi(3+int(m.bid)/3,3,9),0.108)
	G.coins(plinth,Vector3(0.657,0,-0.029),3,0.092)
	t.hammer=plinth

static func cashier(t,area:Rect2)->void:
	t.frame(area,"145354")
	var d:=area.size
	var p:=area.position
	var x:float=p.x+d.x*0.183
	var y:float=p.y+d.y*0.506
	var u:float=t.unit
	t.tablet(x,y,d.x*0.319,d.y*0.873,A.pine("b17137","e2b867"),0.062,0.057)
	var bank:=A.node(t.trim,t.at(x,y-d.y*0.147,0.122))
	var k:=minf(d.x*0.508,d.y*0.841)
	bank.scale=Vector3.ONE*k/u
	S.chest(bank,Vector3(-0.032,0,-0.031),1.119)
	for i in 3:
		G.coins(bank,Vector3((i-1)*0.139,0,0.136),4-i,0.069)
	t.mark("debt",x,p.y+d.y*0.761,d.x*0.308,d.y*0.338)
	t.mark("cashier",p.x+d.x*0.666,y,d.x*0.613,d.y*0.896)

static func book(t,area:Rect2)->void:
	var d:=area.size
	var p:=area.position
	var m:Dictionary=t.m
	var u:float=t.unit
	var left:=d.x*(0.478 if t.tiny else (0.527 if not m.host else 0.438))
	var sea:=Rect2(p,Vector2(left,d.y))
	var book:=Rect2(p+Vector2(left+u*0.164,0),Vector2(d.x-left-u*0.164,d.y))
	t.frame(sea,t.sea)
	t.frame(book,IVORY)
	t.mark("ledger",book.get_center().x,book.get_center().y,book.size.x*0.967,book.size.y*0.963)
	var row:=d.y/3.0
	for i in int(m.boats.size()):
		var b:Dictionary=m.boats[i]
		var y:float=p.y+row*(i+0.56)
		var breadth:=minf(left*0.426,row*1.496)
		var x:float=p.x+left*0.26
		t.ship(b,x,y+row*0.079,breadth,0.12)
		var note:=p.x+left*0.741
		t.tablet(note,y-row*0.058,left*0.478,row*0.861,INK if b.end=="port" else "713e32",0.084,0.051,0.089)
		t.mark("route-"+b.id,note,y-row*0.058,left*0.478,row*0.861)
		if i<2:t.tablet(p.x+left*0.508,p.y+row*(i+1),left*0.94,0.018*u,"8ddbc2",0.026,0.016)
# A separate auction pit. The hammer, lead and raised paddle are the only
# bidding instruments. The goods stay on the two side counters until a sale.
static func auction(t,area:Rect2)->void:
	var d:=area.size
	var p:=area.position
	var c:=area.get_center()
	var u:float=t.unit
	var h:=d.y
	var wing:=d.x*(0.306 if not t.tiny else 0.289)
	t.frame(area,"135957")
	var wood:=A.pine("8a3720","b76539",1)
	for i in range(2):
		var side:=1 if i else -1
		var wx:=c.x+side*(d.x-wing)*0.5
		t.tablet(wx,c.y,wing*0.971,h*0.929,wood,0.067,0.083,0.233)
		t.tablet(wx,c.y,wing*0.963,h*0.916,A.gold(),0.084,0.034,0.218)
		t.tablet(wx,c.y,wing*0.95,h*0.899,A.pine("a6532f","e9b86c"),0.098,0.026,0.211)
		for j in 2:
			var id:String=t.m.cargos[i*2+j]
			var x:=wx+side*wing*0.235
			var y:=c.y+(j-0.5)*h*0.433
			var diameter:=minf(wing*0.425,h*0.393)
			t.shade(x-diameter*0.092,y+diameter*0.071,diameter*1.303,diameter*0.836,0.106,0.58)
			A.disc(t.trim,t.at(x,y+diameter*0.064,0.146),diameter*0.543/u,0.065,S.HULL[id],-1,48)
			A.disc(t.trim,t.at(x,y+diameter*0.044,0.179),diameter*0.51/u,0.046,A.gold(),-1,48)
			A.disc(t.trim,t.at(x,y+diameter*0.024,0.204),diameter*0.477/u,0.044,IVORY,-1,48)
			G.item(t.trim,id,t.at(x,y+diameter*0.071,0.236),diameter*1.808/u).rotation.y=-side*0.269
			var label_w:=wing*0.468
			var badge:=wx-side*wing*0.202
			var high:=minf(h*0.407,maxf(60.0,h*0.329))
			t.tablet(badge,y,label_w,high,INK,0.162,0.066,0.105)
			t.mark("offer-"+id,badge,y,label_w,high)
		for j in [-1,1]:
			A.disc(t.trim,t.at(wx+wing*0.409*j,c.y,0.121),0.032,0.023,A.gold())
		t.tablet(wx,c.y,wing*0.694,0.018*u,"955629",0.129,0.027)
	var width:=d.x-wing*2
	var span:=minf(width*0.801,h*0.723)
	var hammer_y:=p.y+h*0.318
	var palm:=Vector2(c.x,hammer_y)
	var center:Vector3=t.at(palm.x,palm.y,0.036)
	var edge:=span*0.58/u
	A.disc(t.trim,center,edge,0.031,"0c4949",-1,76)
	A.hoop(t.trim,center+Vector3.UP*0.031,edge*0.976,0.017,A.gold(),80)
	A.hoop(t.trim,center+Vector3.UP*0.032,edge*0.789,0.009,"b29d5a",64)
	for n in 48:
		var direction:=Vector3(cos(n*TAU/48),0,sin(n*TAU/48))
		var at:=center+Vector3.UP*0.03
		A.spar(t.trim,at+direction*edge*0.838,at+direction*edge*(0.941 if n%3==0 else 0.873),0.01,"f7ca72",-1,5)
	t.shade(c.x-span*0.098,hammer_y+span*0.124,span*1.031,span*0.617,0.076)
	var gavel:=A.node(t.stage,t.at(c.x-span*0.217,hammer_y+span*0.023,0.088))
	gavel.scale=Vector3.ONE*span*0.862/u
	G.gavel(gavel,Vector3.ZERO)
	t.hammer=gavel
	var bid:=int(t.m.bid)
	if bid>0:
		var stack:=A.node(t.stage,t.at(c.x+span*0.208,hammer_y-span*0.078,0.087))
		stack.scale=Vector3.ONE*span/u
		G.coins(stack,Vector3.ZERO,clampi(bid,1,8),0.124)
		if bid>8:G.coins(stack,Vector3(0.182,0,0.142),clampi(bid-8,1,6),0.092)
		if bid>14:G.coins(stack,Vector3(-0.145,0,-0.204),clampi(bid-14,1,7),0.088)
	var panel:=width*0.947
	var floor_y:=p.y+h*0.757
	var panel_h:=h*0.414
	t.tablet(c.x,floor_y+u*0.035,panel,panel_h,A.gold(),0.097,0.096,0.168)
	t.tablet(c.x,floor_y,panel-0.041*u,panel_h-0.027*u,INK,0.122,0.074,0.152)
	for side in [-1,1]:
		var x:float=c.x+side*panel*0.434
		A.disc(t.trim,t.at(x,floor_y,0.144),0.036,0.026,A.gold())
	t.mark("lead",c.x,floor_y,panel*0.851,panel_h)

# Spectators see unassigned hulls and all four commodities, never a copy of
# the harbour master's private positions. Nothing has left the store yet.
static func wharf(t,area:Rect2)->void:
	var d:=area.size
	var p:=area.position
	var u:float=t.unit
	var pier:=d.x*0.403
	var back:=Rect2(p,Vector2(pier,d.y))
	var pool:=Rect2(p+Vector2(pier+u*0.122,0),Vector2(d.x-pier-u*0.122,d.y))
	t.frame(back,A.pine("9e5228","e3ac62"))
	t.frame(pool,t.sea)
	for i in 4:
		var id:String=t.m.cargos[i]
		var x:=p.x+pier*(0.253+0.495*(i%2))
		var y:=p.y+d.y*(0.229+0.477*floori(i/2.0))
		var scale:=minf(pier*0.394,d.y*0.305)
		t.shade(x,y,scale*1.182,scale*0.883,0.036)
		G.item(t.trim,id,t.at(x,y,0.042),scale*1.849/u).rotation.y=-0.228
		var high:=maxf(34.0,d.y*0.116)
		t.tablet(x,y+scale*0.269+high*0.333,pier*0.457,high,S.HULL[id],0.084,0.044)
		t.mark("dock-"+id,x,y+scale*0.269+high*0.333,pier*0.457,high)
	var x:=pool.get_center().x
	var y:=p.y+d.y*0.156
	t.tablet(x,y,pool.size.x*0.853,d.y*0.239,INK,0.093,0.061)
	t.mark("loading",x,y,pool.size.x*0.853,d.y*0.239)
	for i in 3:
		var at:=Vector2(x+(i-1)*pool.size.x*0.276,p.y+d.y*(0.586 if i!=1 else 0.831))
		var span:=minf(pool.size.x*0.334,d.y*0.57)
		var hull:=S.hull(t.trim,"bare")
		hull.position=t.at(at.x,at.y,0.062)
		hull.scale=Vector3.ONE*span/u/1.85
		hull.rotation.y=(i-1)*-0.224
		t.shade(at.x,at.y,span*1.217,span*0.356,0.037)

# Portholes cut above the rail. Their count follows the gaps between seats.
# The shoreline is scenery only. It never adds a hit target or cargo.
static func windows(t,band:float)->void:
	var w:float=t.w
	var u:float=t.unit
	var h:=band*0.657
	var count:=int(t.m.count)
	for j in range(count+1):
		var x:=w*0.5+w*0.759*(j/float(count)-0.5)
		var p:=A.node(t.trim,t.at(x,h*0.458,-0.039))
		p.rotation.x=PI*0.5-t.tilt
		var r:=minf(h/u*0.438,0.211*w/count/u)
		A.disc(p,Vector3.ZERO,r*1.095,0.062,"512626")
		A.disc(p,Vector3.UP*0.047,r,0.055,"459ba7")
		A.hoop(p,Vector3.UP*0.062,r*0.953,0.033,A.gold())
		var view:=A.node(p,Vector3.UP*0.098)
		view.scale=Vector3.ONE*r
		if j==count-1:
			A.ball(view,Vector3(0.303,0,0.071),Vector3(0.388,0.072,0.388),"ffda79",16)
		for i in 2:
			var height:=0.233+0.161*sin(i*0.71+j*1.42)
			A.ball(view,Vector3((i-0.5)*0.766,0.029,0.266),Vector3(0.899,0.084,height),"377a6e" if i else "438377",12)
		for i in 3:
			var row:=0.322+i*0.143
			var length:=1.515-i*0.152
			A.ball(view,Vector3(0,0.058,row),Vector3(length,0.069,0.19),"87d5c2" if i==0 else "287783",12)
		for i in 2:
			var y:=-0.462+i*0.281
			var dx:=sin(j+i*3.711)*0.364
			A.spar(view,Vector3(dx-0.321,0.081,y),Vector3(dx+0.38,0.081,y),0.024,"d1ebe2", -1,6)
		for k in 8:
			var loc:=Vector3(cos(k*TAU/8),0,sin(k*TAU/8))*r
			A.ball(p,loc+Vector3.UP*0.069,Vector3.ONE*0.039,"ffe4a3",8)
	t.tablet(w*0.5,h*0.961,w+20.0,u*0.066,A.pine("78432c","915733"),-0.177,0.052)
