# Model adapted from the TableMax 3D study (ca6da425), world/die.gd.
extends Node3D
## The upper face always encodes a saved throw. Physics and frame rate never choose the result.
const A = preload("res://craft.gd")
const POINTS := [
	[], [[0,0]], [[-1,-1],[1,1]], [[-1,-1],[0,0],[1,1]],
	[[-1,-1],[1,1],[-1,1],[1,-1]], [[-1,-1],[1,1],[-1,1],[1,-1],[0,0]],
	[[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]
]
var elapsed := 1.0
var tilt := 0.0
var start := Vector3.ZERO

func make(value: int, color: String, width: float, angle: float, roll: bool) -> void:
	start = position
	scale = Vector3.ONE * width
	tilt = angle
	rotation.x = tilt
	elapsed = 0.0 if roll else 1.0
	set_process(roll)
	var key := "die%d-" % value+color
	if A.stamp(self,key): return
	A.slab(self, Vector3.ZERO, Vector3.ONE, color, 0.142, 0.077, 5)
	var other := [2,3] if value in [1,6] else ([1,3] if value in [2,5] else [1,2])
	var faces := [value, 7-value, other[0], 7-other[0], other[1], 7-other[1]]
	var rotations := [Vector3.ZERO, Vector3(PI,0,0), Vector3(PI/2,0,0), Vector3(-PI/2,0,0), Vector3(0,0,PI/2), Vector3(0,0,-PI/2)]
	for side in 6:
		var face := A.node(self)
		face.rotation = rotations[side]
		for dot in POINTS[faces[side]]:
			A.disc(face,Vector3(dot[0]*0.257,0.502,dot[1]*0.257),0.081,0.012,
				"19212b" if color == "dee1ca" else "fffbdc", -1, 16)
	A.remember(self,key)

func _process(delta: float) -> void:
	elapsed = minf(1,elapsed+delta*1.78)
	var rise := absf(sin(elapsed*PI*2.0)) * (1.0-elapsed)
	var left := pow(1.0-elapsed,1.7)
	position = start + Vector3(0.086*left,0.51*rise,0.1*left)
	rotation = Vector3(tilt + left*TAU*1.5, left*TAU,left*PI)
	if elapsed >= 1.0:
		set_process(false)
