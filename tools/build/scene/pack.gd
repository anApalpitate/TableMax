extends SceneTree

# Only public rendering scripts and shaders enter the pack. A raw source pack
# is small, reproducible, and needs no editor imports, platform DLL or font.
func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 2 or not args[0].ends_with(".pck"):
		quit(1)
		return
	var spec = JSON.parse_string(args[1])
	var pack := PCKPacker.new()
	if not spec is Dictionary or pack.pck_start(args[0]) != OK:
		quit(2)
		return
	for path in spec:
		if pack.add_file("res://" + path, spec[path]) != OK:
			printerr("Could not pack ", path)
			quit(3)
			return
	quit(pack.flush())
