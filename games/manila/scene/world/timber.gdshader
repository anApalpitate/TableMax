shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform vec4 honey : source_color;
uniform vec4 dark : source_color;
uniform bool along_z = false;
varying vec3 timber_pos;

void vertex() {
	timber_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

float hash(vec2 p) {
	vec3 v = fract(p.xyx * vec3(0.1793, 0.1671, 0.1931));
	v += dot(v, v.yzx + 19.52);
	return fract((v.x + v.y) * v.z);
}

float noise(vec2 uv) {
	vec2 i = floor(uv);
	vec2 f = smoothstep(vec2(0.0), vec2(1.0), fract(uv));
	return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x),
		mix(hash(i + vec2(0.,1.)), hash(i + vec2(1.)), f.x), f.y);
}

void fragment() {
	vec3 p = along_z ? timber_pos.zyx : timber_pos;
	vec2 uv = vec2(p.x, p.z + p.y * .66);
	float bend = .032 * noise(uv * vec2(1.8, 5.0)) + .008 * sin(uv.x * 3.5);
	uv.y += bend;
	float body = noise(uv * vec2(1.25, 16.0));
	float pore = noise(uv * vec2(8.0, 155.0));
	float grain = .5 + .5 * sin(uv.y * 200.0 + 6.0 * body);
	ALBEDO = mix(dark.rgb, honey.rgb, .58 * body + .26 * pore + .16 * grain);
	ROUGHNESS = .44 + .14 * pore;
}
