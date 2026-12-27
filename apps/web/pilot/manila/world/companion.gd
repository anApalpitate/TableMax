# Model adapted from the TableMax 3D study (ca6da425), world/companion.gd.
extends Node3D

const A = preload("res://craft.gd")
const COAT := ["c47942", "fff1cc", "49515d", "e5a242", "e2d3bc"]
const CHIN := ["f9cf8f", "f9e6bd", "eee2cb", "ffd699", "faf1e0"]
const INK := "211a24"
const LACE := "fff0c5"

var head: Node3D
var paws: Array[Node3D] = []
var eyes: Array[Node3D] = []
var animal := 0
var rhythm := 0.0
var gaze := 0.0
var salute := 0.0
var lean := 0.0
var costume := ""
var kind := ""

func build(index: int, color: String, theme := 0) -> void:
	animal = index % 5
	costume = color
	rhythm = index * 1.37
	kind = ["水獭", "海鸥", "船猫", "沙狐", "熊猫"][animal]
	var body := A.node(self, Vector3.ZERO, "Body")
	var coat: String = COAT[animal]
	A.ball(body, Vector3(0, 0.36, 0), Vector3(0.82, 0.93, 0.68), color)
	A.ball(body, Vector3(0, 0.39, 0.055), Vector3(0.764, 0.86, 0.661), LACE)
	for i in range(2):
		A.ball(body, Vector3(0, 0.27 + i * 0.105, 0.386), Vector3(0.049, 0.049, 0.023), A.gold())
	A.hoop(body, Vector3(0, 0.57, 0), 0.349, 0.065, color).scale.z = 0.92
	A.spar(body, Vector3(-0.08, 0.53, 0.36), Vector3(0.02, 0.33, 0.40), 0.072, color, 0.019)
	A.spar(body, Vector3(-0.07, 0.53, 0.36), Vector3(-0.21, 0.39, 0.34), 0.067, color, 0.012)
	A.ball(body, Vector3(-0.08, 0.54, 0.36), Vector3(0.15, 0.11, 0.094), A.gold())
	head = A.node(self, Vector3(0, 0.73, 0), "Head")
	var face := A.node(head, Vector3(0, 0.29, 0))
	A.ball(face, Vector3.ZERO, Vector3(1.04, 0.94, 0.89), coat, 36)
	if animal == 1:
		A.ball(face, Vector3(0, -0.115, 0.409), Vector3(0.45, 0.145, 0.33), "d97419")
		A.ball(face, Vector3(0, -0.04, 0.441), Vector3(0.46, 0.169, 0.38), "ffb935")
		for sign_x in [-1, 1]:
			A.ball(face, Vector3(sign_x * 0.065, -0.004, 0.591), Vector3(0.019, 0.015, 0.019), "a8501c")
	else:
		A.ball(face, Vector3(0, -0.182, 0.095), Vector3(0.857, 0.553, 0.717), CHIN[animal], 32)
		for sign_x in [-1, 1]:
			A.ball(face, Vector3(sign_x * 0.084, -0.133, 0.396), Vector3(0.24, 0.197, 0.187), LACE)
			if animal in [2, 3]:
				var ear := A.node(face, Vector3(sign_x * 0.331, 0.286, 0.02))
				ear.rotation.z = -sign_x * 0.29
				A.disc(ear, Vector3(0, 0.111, 0), 0.173, 0.33, coat, 0.011, 6)
				A.disc(ear, Vector3(0, 0.129, 0.043), 0.125, 0.211, "e68e76", 0.001, 4)
				for j in [-1, 1]:
					A.spar(face, Vector3(0.17 * sign_x, -0.16, 0.44),
						Vector3(sign_x * 0.48, -0.143 + j*0.044, 0.408), 0.009, LACE, 0.004)
			else:
				var fur := INK if animal == 4 else coat
				A.ball(face, Vector3(0.37 * sign_x, 0.294, -0.026), Vector3(0.324, 0.335, 0.201), fur)
				A.ball(face, Vector3(0.38 * sign_x, 0.298, 0.001), Vector3(0.226, 0.24, 0.177), "985049")
			for j in 3:
				A.ball(face, Vector3((0.074 + 0.042*j) * sign_x, -0.125 - 0.033*(j%2), 0.489 - 0.01*j),
					Vector3.ONE * 0.014, "ab744a", 8)
		A.ball(face, Vector3(0, -0.072, 0.47), Vector3(0.172, 0.102, 0.108), "41262a")
		A.ball(face, Vector3(-0.028, -0.051, 0.515), Vector3(0.042, 0.021, 0.014), "f9d9be", 12)
		A.ball(face, Vector3(0, -0.217, 0.411), Vector3(0.113, 0.079, 0.047), "633135")
	for side in [-1, 1]:
		if animal == 4:
			A.ball(face, Vector3(side*0.225, 0.03, 0.352), Vector3(0.269, 0.31, 0.133), "383643").rotation.z = side*0.42
		var eye := A.node(head, Vector3(side*0.205, 0.324, 0.395 if animal != 4 else 0.414))
		eye.rotation.y = side * 0.37
		A.ball(eye, Vector3.ZERO, Vector3(0.126, 0.165, 0.096), A.mat(INK, 0.19))
		A.ball(eye, Vector3(-0.013, 0.028, 0.046), Vector3.ONE * 0.043, "fffcef", 16)
		A.ball(eye, Vector3(0.024, -0.026, 0.044), Vector3.ONE * 0.016, "d5dbdf", 10)
		eyes.append(eye)
		A.ball(face, Vector3(side * 0.308, -0.087, 0.339), Vector3(0.129, 0.064, 0.04), "ed927b").rotation.y = side*0.53
		var arm := A.node(self, Vector3(side * 0.31, 0.40, 0.11))
		arm.rotation.z = side * 0.07
		A.ball(arm, Vector3(0, -0.04, 0.11), Vector3(0.273, 0.319, 0.403), color)
		A.ball(arm, Vector3(0, -0.06, 0.253), Vector3(0.261, 0.26, 0.155), LACE)
		A.ball(arm, Vector3(0, -0.064, 0.344), Vector3(0.26, 0.243, 0.282), coat)
		for j in [-1, 1]:
			A.ball(arm, Vector3(j*0.055, -0.076, 0.428), Vector3(0.102, 0.129, 0.133), coat, 16)
		paws.append(arm)
	var hat := A.node(face, Vector3(0.033, 0.406, -0.067))
	hat.rotation = Vector3(-0.14, -0.04, -0.112)
	if animal == 0:
		hat.rotation.z = 0.18
		A.disc(hat, Vector3(0, 0.09, 0), 0.227, 0.217, A.pine("a16c36", "e8b773"), 0.21)
		A.hoop(hat, Vector3.UP * 0.199, 0.19, 0.019, "ffdb88")
		A.disc(hat, Vector3.UP * 0.021, 0.239, 0.078, color, 0.232)
		A.disc(hat, Vector3.ZERO, 0.303, 0.039, A.bronzed())
	elif animal in [2, 3]:
		A.ball(hat, Vector3.ZERO, Vector3(0.55, 0.223, 0.53), color)
		A.ball(hat, Vector3.UP * 0.124, Vector3.ONE * 0.092, A.gold())
	else:
		A.disc(hat, Vector3.ZERO, 0.316, 0.139, "233844", 0.388)
		A.ball(hat, Vector3(0, 0.094, 0), Vector3(0.852, 0.277, 0.82), LACE)
		A.ball(hat, Vector3(0, -0.046, 0.214), Vector3(0.626, 0.069, 0.505), "283343")
		A.hoop(hat, Vector3.UP * 0.008, 0.351, 0.017, A.gold())
		A.ball(hat, Vector3(0, 0.052, 0.382), Vector3(0.144, 0.151, 0.054), A.gold())
	if theme == 1:
		A.spar(hat, Vector3.ZERO, Vector3(0.12, 0.44, 0), 0.021, "f6db9b")
		A.box(hat, Vector3(0.21, 0.381, 0), Vector3(0.218, 0.139, 0.018), color)
	elif theme == 2:
		A.hoop(hat, Vector3.UP * 0.31, 0.23, 0.02, "4cd6cc")
	A.batch(face)
	A.batch(body)
	for arm in paws:
		A.batch(arm)

func pose(clock: float, active: bool, still: bool, mood := 0.0) -> void:
	var t := clock + rhythm
	var f := 0.0 if still else 1.0
	var blink := smoothstep(0.0, 0.115, absf(fmod(t, 4.12) - 2.3))
	for eye in eyes:
		eye.scale.y = lerpf(1.0, maxf(0.06, blink), f)
	head.position.y = 0.73 + (0.014 * sin(t*2.75) + mood * 0.08) * f
	head.rotation.x = (0.26 if active else 0.12) + f * (0.044 * sin(t*1.7) + lean * 0.13)
	head.rotation.y = gaze + (0.098 * sin(t*0.83)) * f
	head.rotation.z = (0.056 * sin(t*1.8) + mood * 0.13) * f
	for i in paws.size():
		var paw := paws[i]
		var raise := salute if i == 0 else mood
		paw.rotation.x = -(0.05 * sin(t * 2 + i) + raise * 1.15 - lean * 0.28) * f
		paw.position.z = 0.11 + (lean * 0.24 if i == 0 else 0.0) * f
