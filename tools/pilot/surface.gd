extends Node3D

# The world sees a drawing model, never the connection or an action credential.
const Table = preload("res://table.gd")
var table: Table
var bridge: JavaScriptObject
var channel: JavaScriptObject
var receive: JavaScriptObject
var instance := ""
var revision := -1
var shown := -1
var still := false
var dragging := false
var sleeping := false
var light := false
var constrained := false
var slow := 0
var fast := 0
var last_tick := 0
var gesture_frame := 0

# Measure only active rendered frames. Never change camera, input coordinates
# or user preferences. Skip pauses, first-frame compilation and resize stalls.
func _process(_delta: float) -> void:
	if sleeping or still or light or shown != revision or shown < 1:
		last_tick = 0
		return
	var now := Time.get_ticks_msec()
	var elapsed := now - last_tick
	last_tick = now
	if elapsed <= 0 or elapsed > 250:
		slow = 0
		fast = 0
		return
	slow = slow + 1 if elapsed > 42 else 0
	fast = fast + 1 if elapsed <= 22 else 0
	if (not constrained and slow >= 12) or (constrained and fast >= 180):
		constrained = not constrained
		slow = 0
		fast = 0
		antialias()

func antialias() -> void:
	get_viewport().msaa_3d = Viewport.MSAA_DISABLED if light or constrained else Viewport.MSAA_2X

func preview_frame() -> void:
	gesture_frame += 1
	var request := gesture_frame
	var seq := revision
	RenderingServer.render_loop_enabled = true
	await RenderingServer.frame_post_draw
	if request == gesture_frame and seq == revision and still:
		RenderingServer.render_loop_enabled = false
var prepared: Node3D

func _ready() -> void:
	table = Table.new()
	add_child(table)
	if OS.has_feature("web"):
		instance = OS.get_cmdline_user_args()[0]
		bridge = JavaScriptBridge.get_interface("TableMaxSurface")
		channel = JavaScriptBridge.get_interface("TablePilotFrame")
		receive = JavaScriptBridge.create_callback(_receive)
		bridge.ready(instance, receive)

func send(event: Dictionary) -> void:
	if channel and shown >= 0 and shown == revision:
		channel.picked(instance, shown, JSON.stringify(event))

func _receive(args: Array) -> void:
	if args.size() != 1 or not is_instance_valid(table):
		return
	var data = JSON.parse_string(args[0])
	if not data is Dictionary:
		return
	if data.kind == "warm":
		if revision >= 0:
			return
		get_viewport().msaa_3d = Viewport.MSAA_DISABLED if data.stableSurface else Viewport.MSAA_2X
		if table.has_method("warmup"):
			prepared = table.call("warmup")
		await RenderingServer.frame_post_draw
		clear_preview()
		if revision < 0 and channel:
			RenderingServer.render_loop_enabled = false
			channel.shown(instance, 0, "{}")
		return
	if data.kind == "sleep":
		sleeping = true
		RenderingServer.render_loop_enabled = false
		return
	var seq := int(data.seq)
	if data.kind != "draw":
		if data.kind == "cancel":
			dragging = false
		elif seq != revision or shown != revision:
			return
		elif data.kind == "down":
			dragging = true
		elif not dragging:
			return
		elif data.kind == "up":
			dragging = false
		if table.has_method("gesture"):
			table.call("gesture", data.kind, Vector2(data.x, data.y))
			if still and not sleeping:
				preview_frame()
		return
	if seq <= revision:
		return
	revision = seq
	sleeping = false
	last_tick = 0
	clear_preview()
	RenderingServer.render_loop_enabled = true
	if dragging and data.reset:
		dragging = false
		if table.has_method("gesture"):
			table.call("gesture", "cancel", Vector2.ZERO)
	var pixels := Vector2i(data.pw, data.ph)
	if data.stableSurface:
		get_window().content_scale_mode = Window.CONTENT_SCALE_MODE_VIEWPORT
		get_window().content_scale_aspect = Window.CONTENT_SCALE_ASPECT_IGNORE
		get_window().content_scale_size = pixels
	# Canvas policy 0 lets the display server detect external DPR / size
	# changes. Setting Window.size here would consume the change before
	# the GL framebuffer has actually been resized.
	for attempt in 10:
		if Vector2i(get_viewport().get_visible_rect().size) == pixels:
			break
		await get_tree().process_frame
		if revision != seq or not channel:
			return
	if Vector2i(get_viewport().get_visible_rect().size) != pixels:
		channel.shown(instance, -1, "{}")
		return
	var size := Vector2(data.width, data.height)
	light = data.light
	Engine.max_fps = 30 if light else 60
	antialias()
	still = data.still
	table.present(data.model, size, still)
	await RenderingServer.frame_post_draw
	if seq != revision or not channel:
		return
	if still:
		RenderingServer.render_loop_enabled = false
	shown = seq
	var anchors: Dictionary = table.call("markers") if table.has_method("markers") else {}
	channel.shown(instance, shown, JSON.stringify(anchors))

func clear_preview() -> void:
	if is_instance_valid(prepared):
		prepared.visible = false
		prepared.queue_free()
		prepared = null

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST:
		channel = null
		bridge = null
		receive = null
		get_tree().quit()
