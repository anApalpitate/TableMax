shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled;
uniform vec2 size;
uniform vec2 solar;
uniform float span;
uniform float dusk;
uniform float moving;

float ridge(float x, float a) {
	return sin(x * 5.1 + a) * 0.21 + sin(x * 13.7 - a) * 0.12 + sin(x * 21.0 + a) * 0.07;
}
void fragment() {
	vec2 p = UV * size;
	vec2 q = (p - solar) / span;
	float r = length(q);
	float angle = atan(q.x,q.y);
	float glow = 1.0 - smoothstep(0.14,1.6,r);
	float rays = pow(abs(cos(angle * 18.0)),44.0) * smoothstep(0.26,0.31,r) * (1.0-smoothstep(0.35,0.56,r));
	vec3 sky = mix(vec3(0.04,0.19,0.23),vec3(0.20,0.42,0.44),smoothstep(-1.8,-0.12,q.y));
	sky = mix(sky,vec3(0.87,0.44,0.22),smoothstep(-0.54,0.09,q.y));
	sky += vec3(0.78,0.40,0.14) * (glow*glow + rays * 0.5);
	sky = mix(sky,vec3(1.0,0.91,0.61), 1.0-smoothstep(0.228,0.233,r));
	sky += vec3(0.9,0.7,0.45) * (1.0-smoothstep(0.001,0.006,abs(r-0.253)));
	sky *= mix(vec3(1.0),vec3(1.16,0.8,0.87),dusk);
	if (q.y > 0.092 + ridge(q.x,1.0) * 0.19) { sky = vec3(0.70,0.35,0.18); }
	if (q.y > 0.154 + ridge(q.x,4.0) * 0.13) { sky = vec3(0.94,0.59,0.25); }
	if (q.y > 0.189 + ridge(q.x,2.0) * 0.06) { sky = vec3(0.16,0.33,0.32); }
	if (q.y > 0.215) {
		float t = TIME * moving;
		float wave = sin(q.x*12.1 + 7.0*sin(q.y*45.0) + 0.6*t) + sin(q.x*27.0+q.y*140.0-t);
		float glint = smoothstep(0.6,0.94,sin(240.0*q.y + wave*1.9 + t*0.15));
		float reflection = (1.0-smoothstep(0.09,0.26,abs(q.x+wave*0.036)))*smoothstep(0.0,0.85,glint+0.23);
		sky = mix(vec3(0.06,0.43,0.47),vec3(0.03,0.24,0.32),smoothstep(0.21,0.57,q.y));
		sky += vec3(0.18,0.38,0.29) * glint * max(0.08,wave);
		sky = mix(sky,vec3(1.0,0.73,0.31),reflection);
	}
	ALBEDO = sky;
}
