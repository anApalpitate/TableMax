extends Node3D

# This callback is the only data channel. The page owns the seat, network,
# input validation and storage. A render instance cannot submit a move.
const Table = preload("res://table.gd")
var table: Table
var connection: JavaScriptObject
var receive: JavaScriptObject
var instance := ""
var started := false
var revision := 0

func _ready() -> void:
	table = Table.new()
	add_child(table)
	if OS.has_feature("web"):
		instance = OS.get_cmdline_user_args()[0]
		connection = JavaScriptBridge.get_interface("TableMaxSurface")
		receive = JavaScriptBridge.create_callback(_receive)
		connection.ready(instance, receive)

func _receive(args: Array) -> void:
	if args.size() != 1 or not is_instance_valid(table):
		return
	var payload = JSON.parse_string(args[0])
	if not payload is Dictionary:
		return
	revision += 1
	if payload.get("hidden", false):
		RenderingServer.render_loop_enabled = false
		return
	RenderingServer.render_loop_enabled = true
	var size := Vector2(payload.width, payload.height)
	var compact := bool(payload.compact)
	Engine.max_fps = 30 if compact else 60
	get_viewport().msaa_3d = Viewport.MSAA_DISABLED if compact else Viewport.MSAA_2X
	table.present(payload.scene, size, compact, payload.still)
	if not started or payload.still:
		var drawing := revision
		await RenderingServer.frame_post_draw
		if drawing != revision:
			return
		if payload.still:
			RenderingServer.render_loop_enabled = false
		if connection and not started:
			started = true
			connection.painted(instance)

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST:
		connection = null
		receive = null
		get_tree().quit()
