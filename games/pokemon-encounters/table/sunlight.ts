import type { Layout } from './layout';
import { terrain, figureMesh, footing, type Figure } from './meadow';

const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in float color;
layout(location=2) in float surface;
uniform vec4 lens;
uniform bool shadowPass;
out vec3 xyz;
out vec3 pigment;
out vec3 depthMap;
flat out int finish;
void main(){
  float tilt=lens.z, lift=lens.w;
  xyz=position;
  finish=int(surface);
  pigment=mod(floor(color/vec3(65536.,256.,1.)),256.)/255.;
  depthMap=vec3((position.xy+vec2(.59,.48)*position.z)*vec2(1.,tilt)/lens.xy, .82-position.z/lens.y);
  vec2 xy=vec2(position.x,position.y*tilt-position.z*lift)/lens.xy;
  float distanceToEye=(lift*position.y+tilt*position.z)/lens.y;
  gl_Position=shadowPass
    ?(finish==6||finish==7?vec4(-3.,0.,0.,1.):vec4(depthMap*2.-1.,1.))
    :vec4(xy.x*2.-1.,1.-xy.y*2.,.44-distanceToEye*.7,1.);
}`;

const fragment = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 xyz;
in vec3 pigment;
in vec3 depthMap;
flat in int finish;
out vec4 outputColor;
uniform vec4 lens;
uniform sampler2DShadow shadow;
uniform vec4 contact;
float random(vec2 p){
   vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
   a+=dot(a,a.yzx+33.33);
   return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
   vec2 f=fract(p),i=floor(p);
   f=f*f*(3.-2.*f);
   return mix(mix(random(i),random(i+vec2(1.,0.)),f.x),mix(random(i+vec2(0.,1.)),random(i+vec2(1.)),f.x),f.y);
}
float visibility(float sun){
   vec3 p=depthMap;
   if(min(p.x,p.y)<.002||max(p.x,p.y)>.998)return 1.;
   p.z-=.0012+(1.-sun)*.003;
   vec2 pixel=.76/vec2(textureSize(shadow,0));
   return .25*(texture(shadow,p+vec3(pixel,0.))+texture(shadow,p-vec3(pixel,0.))
    +texture(shadow,p+vec3(pixel.x,-pixel.y,0.))+texture(shadow,p+vec3(-pixel.x,pixel.y,0.)));
}
void main(){
   vec3 eye=vec3(0.,lens.w,lens.z);
   vec3 light=normalize(vec3(-.59,-.48,1.));
   vec3 n=normalize(cross(dFdx(xyz),dFdy(xyz)));
   if(dot(n,eye)<0.)n=-n;
   float sun=max(dot(n,light),0.);
   float bounce=max(0.,n.z);
   float rim=1.-max(0.,dot(n,eye));
   float visible=visibility(sun);
   vec3 albedo=pigment;
   vec2 p=xyz.xy;
   float fine=random(gl_FragCoord.xy)-.5;
   if(finish==1){
     albedo*=.82+.21*noise(p/39.)+.13*noise(p/8.);
     albedo+=.052*noise(p/2.8);
   }else if(finish==2){
     p+=vec2(xyz.z*.43,xyz.z);
     float knots=noise(p*vec2(.014,.036));
     float g=sin(p.y*2.+knots*14.+sin(p.x*.027)*2.);
     albedo*=.926+.048*g+.102*knots+fine*.05;
   }else if(finish==4){
     albedo*=.93+.1*noise(p*.07)+.08*bounce;
   }else if(finish==5){
     float r=noise(p*vec2(.043,.113));
     float a=abs(noise(p*.073+r*.55)-.56);
     albedo=albedo*(.86+.19*r)+(1.-smoothstep(.00,.031,a))*.23;
   }else if(finish==8){
     albedo*=.86+.24*noise(p/11.);
   }
   vec3 brightness=vec3(.583,.668,.738)+vec3(.19,.172,.14)*bounce+vec3(.303,.247,.194)*sun*visible;
   vec3 painted=albedo*brightness;
   painted+=vec3(.89,.99,.96)*rim*rim*.094;
   if(finish==3){
     painted+=vec3(1.,.93,.62)*(.24*pow(max(0.,dot(n,normalize(light+eye))),16.)+.18*rim);
   }
   if(finish==6)painted=mix(painted,vec3(.73,.93,.95),.18);
   if(finish==7)painted=mix(painted,vec3(1.,1.,.995),.61);
   // Ambient contact fades across the receiving wooden cap. Directional
   // shadows are still rendered from the real meshes in the depth pass.
   if(finish==2 && contact.z>0. && abs(xyz.z-37.)<.02){
     vec2 foot=(xyz.xy-contact.xy)/contact.z;
     float turn=sin(contact.w),side=cos(contact.w);
     foot=mat2(side,turn,-turn,side)*foot;
     vec2 sole=(vec2(abs(foot.x),foot.y)-vec2(.224,.092))/vec2(.235,.27);
     vec2 body=(foot+vec2(.0,.16))/vec2(.69,.53);
     painted*=1.-.42*exp(-dot(sole,sole)*1.45)-.32*exp(-dot(body,body)*1.7);
   }
   float vignette=length((xyz.xy*vec2(1.,lens.z))/lens.xy-.5);
   outputColor=vec4(painted*(1.002-.126*vignette*vignette)+.026*fine,1.);
}`;

function compile(gl: WebGL2RenderingContext, body: string) {
  const program = gl.createProgram()!;
  for (const [kind, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, body],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
}

/** Fixed orthographic stage. Redraw only when the stage geometry changes. */
export function sunlight(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    depth: true,
    antialias: true,
  });
  if (!gl) return;
  const lit = compile(gl, fragment);
  const shade = compile(
    gl,
    `#version 300 es
 precision highp float;
 void main(){}`,
  );
  // Only the pile/centre arrangement alternates on a given player table.
  // Keep at most two meshes on the GPU. A resize or context change replaces both.
  if (![lit, shade].every((p) => gl.getProgramParameter(p, gl.LINK_STATUS))) {
    const reason = [lit, shade].map((p) => gl.getProgramInfoLog(p)).join(' ');
    gl.deleteProgram(lit);
    gl.deleteProgram(shade);
    throw new Error(reason || 'Invalid meadow shader');
  }
  const passes = [shade, lit].map((program, index) => ({
    program,
    shadow: index === 0,
    lens: gl.getUniformLocation(program, 'lens'),
    pass: gl.getUniformLocation(program, 'shadowPass'),
  }));
  gl.useProgram(lit);
  gl.uniform1i(gl.getUniformLocation(lit, 'shadow'), 0);
  const contact = gl.getUniformLocation(lit, 'contact');
  let current: Layout | undefined;
  type Layer = {
    buffer: WebGLBuffer;
    vertices: number;
    foreground: number;
    w: number;
    h: number;
    tilt: number;
    lift: number;
  };
  const variants = new Map<boolean, Layer>();
  let pawn:
    { parts: Figure; buffer: WebGLBuffer; vertices: number } | undefined;
  const clear = () => {
    if (pawn) gl.deleteBuffer(pawn.buffer);
    pawn = undefined;
    for (const { buffer } of variants.values()) gl.deleteBuffer(buffer);
    variants.clear();
  };
  const atlas = gl.createTexture();
  const frame = gl.createFramebuffer();
  const edge = Math.min(1536, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number);
  gl.bindTexture(gl.TEXTURE_2D, atlas);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, edge, edge);
  for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.LINEAR);
  for (const param of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.CLAMP_TO_EDGE);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_COMPARE_MODE,
    gl.COMPARE_REF_TO_TEXTURE,
  );
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.DEPTH_ATTACHMENT,
    gl.TEXTURE_2D,
    atlas,
    0,
  );
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteFramebuffer(frame);
    gl.deleteTexture(atlas);
    gl.deleteProgram(lit);
    gl.deleteProgram(shade);
    throw Error('Depth texture unavailable');
  }
  gl.enable(gl.DEPTH_TEST);
  return {
    paint(layout: Layout, draw: boolean, parts: Figure | undefined) {
      const scale = Math.min(
        Math.max(1, window.devicePixelRatio),
        2.25,
        Math.sqrt(4100000 / (layout.w * layout.h)),
      );
      const width = Math.round(layout.w * scale),
        height = Math.round(layout.h * scale);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      if (layout !== current) {
        clear();
        current = layout;
      }
      let layer = variants.get(draw);
      if (!layer) {
        const { mesh, foreground, w, h, tilt, lift } = terrain(layout, draw);
        const buffer = gl.createBuffer();
        if (!buffer) throw Error('Meadow vertex buffer unavailable');
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          mesh.data.subarray(0, mesh.size),
          gl.STATIC_DRAW,
        );
        layer = {
          buffer,
          vertices: mesh.size / 5,
          foreground,
          w,
          h,
          tilt,
          lift,
        };
        variants.set(draw, layer);
      }
      const { buffer, vertices, foreground, w, h, tilt, lift } = layer;
      const pad = footing(layout, tilt, lift);
      if (parts?.length && pad.size > 0 && pawn?.parts !== parts) {
        const mesh = figureMesh(layout, parts, tilt, lift);
        const handle = pawn?.buffer ?? gl.createBuffer();
        if (!handle) throw Error('Miniature buffer unavailable');
        gl.bindBuffer(gl.ARRAY_BUFFER, handle);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          mesh.data.subarray(0, mesh.size),
          gl.DYNAMIC_DRAW,
        );
        pawn = { parts, buffer: handle, vertices: mesh.size / 5 };
      }
      const bind = (handle: WebGLBuffer) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, handle);
        for (const [attribute, length, offset] of [
          [0, 3, 0],
          [1, 1, 12],
          [2, 1, 16],
        ] as const) {
          gl.enableVertexAttribArray(attribute);
          gl.vertexAttribPointer(
            attribute,
            length,
            gl.FLOAT,
            false,
            20,
            offset,
          );
        }
      };
      for (const { shadow, program, lens, pass } of passes) {
        bind(buffer);
        gl.useProgram(program);
        if (!shadow) {
          gl.uniform4f(
            contact,
            pad.x,
            pad.y,
            parts?.length ? pad.size : 0,
            pad.yaw,
          );
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadow ? frame : null);
        gl.bindTexture(gl.TEXTURE_2D, shadow ? null : atlas);
        gl.viewport(
          0,
          0,
          shadow ? edge : canvas.width,
          shadow ? edge : canvas.height,
        );
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform4f(lens, w, h, tilt, lift);
        gl.uniform1i(pass, shadow ? 1 : 0);
        if (shadow) gl.drawArrays(gl.TRIANGLES, 0, vertices);
        else {
          // Keep distant hills and trees behind the raised playing surfaces.
          // They still cast shadows, but cannot clip a rim or a nameplate.
          gl.drawArrays(gl.TRIANGLES, 0, foreground);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.drawArrays(gl.TRIANGLES, foreground, vertices - foreground);
        }
        if (parts?.length && pad.size > 0 && pawn) {
          bind(pawn.buffer);
          gl.drawArrays(gl.TRIANGLES, 0, pawn.vertices);
        }
      }
    },
    dispose() {
      gl.useProgram(null);
      gl.deleteFramebuffer(frame);
      gl.deleteTexture(atlas);
      clear();
      gl.deleteProgram(lit);
      gl.deleteProgram(shade);
    },
  };
}
