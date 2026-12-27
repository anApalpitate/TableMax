// One small directional depth atlas, a planar water reflection and embossed
// materials. The colour pass and pick projection use the same camera basis.
const header = `#version 300 es
precision highp float;
`;

const model = `
layout(location=0)in vec3 point;
layout(location=1)in vec3 normal;
layout(location=2)in vec4 pigment;
layout(location=3)in vec2 coord;
layout(location=4)in mat3 object;
layout(location=7)in vec3 center;
layout(location=8)in float emphasis;
uniform vec3 camera;
uniform vec2 halfView;
uniform float surface;
uniform float radius;
const vec3 light=normalize(vec3(-.56,1.,-.32));
const vec3 east=normalize(vec3(1.,.56,0.));
const vec3 north=cross(light,east);
vec3 sun(vec3 p){
  return vec3(dot(p,east),dot(p,north),-dot(p,light)*.56)/radius;
}
`;
export const depthVertex =
  header +
  model +
  `
void main(){gl_Position=vec4(sun(object*point+center),1.);}
`;
export const depthFragment = header + 'void main(){}';

export const lightVertex =
  header +
  model +
  `
uniform bool mirror;
out vec3 local;
out vec3 world;
out vec4 paint;
out vec3 smoothN;
out vec2 uv;
out vec3 pos;
out float gleam;
out vec3 planeUV;
void main(){
  vec3 p=object*point+center;
  pos=.5+.5*sun(p);
  paint=pigment;
  local=point;
  world=p;
  uv=coord;
  smoothN=object*normal;
  gleam=emphasis;
  if(mirror)p.y=2.*surface-p.y;
  float depth=dot(p.yz,camera.xy);
  vec2 xy=vec2(p.x,dot(p.yz,vec2(camera.y,-camera.x)));
  gl_Position=vec4(xy/halfView,-depth/(radius*2.),1.-depth/camera.z);
  planeUV=gl_Position.xyw;
}
`;
export const lightFragment =
  header +
  `
uniform highp sampler2DShadow daylight;
uniform sampler2D stamps;
uniform sampler2D wave;
uniform sampler2D sky;
uniform vec3 camera;
uniform float radius;
uniform float surface;
uniform float time;
uniform float softness;
uniform bool mirror;
in vec3 world;
in vec3 local;
in vec3 pos;
in vec3 smoothN;
in vec2 uv;
in vec4 paint;
in float gleam;
in vec3 planeUV;
out vec4 outputColor;

const vec3 light=normalize(vec3(-.56,1.,-.32));
float shadow(vec3 where,float incidence){
  // Bias follows slope in light space, keeping small engravings attached.
  where.z-=softness*(.11+.48*(1.-incidence));
  vec2 s=softness*vec2(1.,1.);
  float center=texture(daylight,where);
  if(mirror)return center;
  float x=texture(daylight,where+vec3(s*vec2(.76,.39),0.))
        +texture(daylight,where+vec3(s*vec2(.39,-.76),0.))
        +texture(daylight,where-vec3(s*vec2(.39,-.76),0.))
        +texture(daylight,where-vec3(s*vec2(.76,.39),0.));
  return (center+x)*.20;
}
float noise(vec2 p){return texture(wave,p).r;}
float sq(float x){return x*x;}
float soft(float x){
  return x>.84?.84+.16*(1.-exp(-6.25*(x-.84))):x;
}
vec3 river(vec3 v,float lit){
  vec2 q=(world.xz+vec2(0.,.22)*world.y)/radius;
  vec2 t=time*vec2(.006,.011);
  vec2 flow=texture(wave,q*1.21+t).rg-.5;
  vec2 ripples=(texture(wave,(q+.035*flow)*vec2(2.2,4.6)-t).gb-.5);
  vec2 under=texture(wave,q*4.+ripples*.17+t).rg-.5;
  vec2 direction=planeUV.xy/planeUV.z*.5+.5;
  direction+=ripples*vec2(.012,.036)+flow*.031+under*.012;
  vec4 reflection=texture(sky,clamp(direction,.0,1.));
  float sun=max(0.,dot(reflect(-v,normalize(vec3(flow.x,.86,flow.y+under.x))),light));
  vec3 deep=vec3(.017,.308,.38);
  vec3 sand=vec3(.14,.76,.71);
  vec3 bed=mix(deep,sand,clamp(.44+.42*q.x-.19*q.y+flow.x*.9,0.,1.));
  float line=max(0.,1.-abs(under.x+.23*ripples.y)*8.);
  vec3 clear=bed+vec3(.39,.57,.40)*(line*line*.38+.20*ripples.x+.1*under.y);
  clear+=vec3(.27,.64,.64)*(.34*flow.y+.21*ripples.y);
  clear*=.63+.43*lit;
  float glint=sq(sq(sq(sun)));
  clear+=vec3(.17,.25,.18)*glint*lit;
  float glitter=smoothstep(.54,.79,flow.x+under.y+.35*ripples.x);
  clear+=vec3(1.,.85,.51)*glitter*lit;
  return mix(clear,reflection.rgb,.31*reflection.a);
}
void main(){
  float tag=paint.w;
  vec2 screen=planeUV.xy/planeUV.z;
  vec3 v=normalize(camera.z*vec3(0.,camera.xy)-world);
  if(mirror&&world.y<surface+.01)discard;
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  if(dot(smoothN,smoothN)>.00001)n=normalize(smoothN);
  if(dot(n,v)<0.)n=-n;
  float incidence=max(0.,dot(n,light));
  float lit=shadow(pos,incidence);
  vec3 base=paint.xyz;
  vec2 coords=(world.xz+vec2(.29,.77)*world.y)/radius;
  vec2 grain=texture(wave,coords*11.).rb-.5;
  if(tag>7.5){discard;}
  if(tag>2.5&&tag<3.5){
    vec4 print=texture(stamps,uv);
    if(print.a<.44)discard;
    base=print.rgb;
  }
  vec3 c;
  if(tag>1.5&&tag<2.5){
    c=river(v,lit);
  }else{
    float metal=tag>.5&&tag<1.5?1.:0.;
    float gemstone=tag>6.5?1.:0.;
    vec3 r=reflect(-v,n);
    vec3 h=normalize(v+light);
    float f=pow(1.-clamp(dot(v,n),0.,1.),3.);
    vec3 warm=vec3(1.,.92,.80);
    vec3 upper=vec3(.432,.507,.583)+.12*n.y;
    vec3 bounce=vec3(.11,.073,.043)*max(0.,-n.y)+vec3(.07,.044,.025)*max(0.,-n.x);
    float ao=mix(.76,1.,smoothstep(0.,.095,(world.y-surface)/radius));
    vec3 diffuse=(upper+bounce+lit*incidence*.64*warm)*ao;
    vec3 env=mix(vec3(.31,.21,.18),vec3(1.19,1.13,1.24),smoothstep(-.23,.26,r.y));
    float strips=sin(5.*atan(r.x,r.z)+1.61);
    float gleaming=pow(max(0.,strips),4.);
    env+=vec3(.45,.37,.26)*gleaming;
    env+=.26*cos(20.*r.y+.08);
    if(tag>4.5&&tag<5.5){
      float pores=texture(wave,coords*47.).g;
      float vein=smoothstep(.68,.87,noise(coords*.77+grain*.022));
      base*=1.0-.15*vein+.07*(pores-.5)+.09*grain.x;
    }
    if(tag>5.5&&tag<6.5){
      float streak=noise(coords*vec2(1.9,18.)+vec2(0.,.12)*grain.x);
      base*=.85+.33*streak;
    }
    vec3 k=mix(diffuse,diffuse*.51+env*.51,metal);
    c=k*base;
    float spec=pow(max(0.,dot(n,h)),mix(31.,105.,metal+gemstone));
    float side=pow(max(0.,dot(r,normalize(vec3(.58,.60,-.86)))),11.);
    c+=mix(vec3(.97,.93,.79),vec3(1.,.88,.52),metal)*(
      (.085+.96*metal+.68*gemstone)*spec*lit+(.035+.48*metal+.29*gemstone)*side+f*.195
    );
    c+=base*grain.x*mix(.034,.087,metal);
    if(tag>3.5&&tag<4.5)c=base*1.17;
    if(gleam>0.)c+=vec3(1.,.66,.20)*gleam*(.21+.31*f);
    if(gleam<0.)c=mix(c,vec3(.082,.19,.217)+c*.38,-gleam);
  }
  c*=1.038-.062*dot(screen,screen);
  float dith=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  c=vec3(soft(c.r),soft(c.g),soft(c.b))+.021*dith;
  outputColor=vec4(c,1.);
}
`;
