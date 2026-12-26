shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled;
uniform vec2 size;

void fragment() {
	vec2 p = size * UV;
	float shade = length((UV-vec2(0.45,0.26))*vec2(0.85,0.77));
	float grain = sin(0.39*p.y+sin(p.x*0.008)*1.7+sin(p.y*0.221+p.x*0.014)*0.42);
	float daylight = 0.5 + 0.5 * cos(p.x * 0.033 + p.y * 0.014) * sin(p.x * 0.013 + p.y * 0.041);
	float edge = min(min(UV.x,1.0-UV.x)*size.x,min(UV.y,1.0-UV.y)*size.y);
	float leaf = 1.0 - smoothstep(-12.0, min(size.x,size.y)*0.077 + 12.0, edge);
	vec3 wood = mix(vec3(1.0,0.939,0.78),vec3(0.88,0.666,0.40),shade*0.83);
	wood += vec3(0.011,0.013,0.014)*grain+0.035*daylight;
	vec3 bushes = mix(vec3(0.18,0.48,0.26),vec3(0.64,0.81,0.38),daylight);
	ALBEDO=mix(wood,bushes,leaf*0.78);
}
