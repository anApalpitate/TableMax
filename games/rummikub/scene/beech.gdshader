shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled;
uniform vec2 size;

void fragment(){
	vec2 p=UV*size;
	float fibers=sin(p.y*0.43+2.0*sin(p.x*0.008)+0.75*cos(p.x*0.015+p.y*0.052));
	float rings=cos(p.y*0.155+sin(p.x*0.013)+fibers*0.3);
	vec3 surface=mix(vec3(1.0,0.977,0.894),vec3(0.902,0.79,0.605),smoothstep(0.05,1.1,length(UV-vec2(0.36,0.12))));
	ALBEDO=surface+vec3(0.008,0.011,0.014)*(fibers+0.55*rings);
}
