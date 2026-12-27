shader_type spatial;
render_mode diffuse_burley, specular_schlick_ggx;
uniform vec4 shallows : source_color = vec4(0.18,0.74,0.73,1.);
uniform vec4 lagoon : source_color = vec4(0.015,0.35,0.47,1.);
uniform float motion = 1.;
uniform float glint = 1.;
varying vec2 sea;

void vertex() {
	sea = (MODEL_MATRIX * vec4(VERTEX, 1.)).xz;
}
void fragment() {
	float t = TIME * motion;
	vec2 p = sea * .786;
	p.y += sin(p.x * 4.8 + t) * .018 + .022 * cos(p.x * 2.7 - t * .56);
	float a = sin(p.x * 4. + p.y * 5. + t * .35);
	float b = cos(2. * p.x - 3.5 * p.y + t * .65);
	float ripple = sin(p.y * 45. - a * 4.2 + b + t) * cos(15. * p.x + b * 3. - .5 * t);
	float caustic = smoothstep(.9, .997, ripple);
	float blend = .54 + .10 * a + .135 * b + .041 * ripple + .119 * sin(p.x * 1.73 + p.y * 1.1);
	ALBEDO = mix(lagoon.rgb, shallows.rgb, blend) + glint * caustic * vec3(.09,.18,.14);
	ROUGHNESS = .37;
	SPECULAR = .28;
	NORMAL = normalize(NORMAL + .038 * vec3(a + ripple, b - ripple, .2));
}
