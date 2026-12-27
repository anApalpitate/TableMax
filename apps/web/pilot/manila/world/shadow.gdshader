shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
uniform float opacity = 0.46;

void fragment() {
	vec2 p = UV*2.0-1.0;
	float r = dot(p,p);
	ALBEDO = vec3(.037,.076,.1);
	ALPHA = opacity*(1.0 - smoothstep(.02,.96,r));
}