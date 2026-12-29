import { FrameBudget } from './budget';
import { stride, type Mesh } from './clay';
import { type Pose, type Lens, mount } from './space';
import {
  depthVertex,
  depthFragment,
  lightVertex,
  lightFragment,
} from './sunlight';

type GL = WebGL2RenderingContext;
type Cast = {
  vao: WebGLVertexArrayObject;
  stream: WebGLBuffer;
  geometry: WebGLBuffer;
  count: number;
  values: Float32Array;
  used: number;
};
type Batch = { items: number[]; solid: boolean };
export class Diorama {
  groups = new Map<Mesh, Batch>();
  constructor(
    readonly lens: Lens,
    readonly surface: number,
    readonly reflections = false,
  ) {}
  put(mesh: Mesh, pose: Pose, emphasis = 0, solid = true) {
    let group = this.groups.get(mesh);
    if (!group) {
      group = { items: [], solid };
      this.groups.set(mesh, group);
    }
    group.items.push(...pose.x, ...pose.y, ...pose.z, ...pose.o, emphasis);
    return pose;
  }
  piece(parent: Pose, mesh: Mesh, pose: Pose, emphasis = 0) {
    return this.put(mesh, mount(parent, pose), emphasis);
  }
}

function shader(g: GL, vert: string, frag: string) {
  const p = g.createProgram()!;
  for (const [kind, text] of [
    [g.VERTEX_SHADER, vert],
    [g.FRAGMENT_SHADER, frag],
  ] as const) {
    const s = g.createShader(kind)!;
    g.shaderSource(s, text);
    g.compileShader(s);
    g.attachShader(p, s);
    g.deleteShader(s);
  }
  g.linkProgram(p);
  return p;
}

function validate(g: GL, p: WebGLProgram) {
  if (!g.getProgramParameter(p, g.LINK_STATUS)) {
    const message = g
      .getAttachedShaders(p)
      ?.map((s) => g.getShaderInfoLog(s))
      .join('\n');
    throw Error('桌面着色器 ' + message);
  }
}

let noise: Uint8Array | undefined;
/** Three tileable octaves, generated once. Shared by the river and stone. */
function turbulence() {
  const data = new Uint8Array(256 * 256 * 4);
  let seed = 601;
  const unit = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let c = 0; c < 3; c++) {
    const sum = new Float32Array(256 * 256);
    for (let k = 0; k < 4; k++) {
      const count = 8 << k;
      const field = Float32Array.from({ length: count * count }, unit);
      const read = (x: number, y: number) =>
        field[(x % count) + (y % count) * count]!;
      for (let i = 0; i < sum.length; i++) {
        const x = ((i % 256) * count) / 256,
          y = ((i >> 8) * count) / 256,
          u = x | 0,
          v = y | 0;
        const s = (x - u) ** 2 * (3 - 2 * (x - u)),
          t = (y - v) ** 2 * (3 - 2 * (y - v));
        const f = read(u, v) * (1 - s) + read(u + 1, v) * s;
        const h = read(u, v + 1) * (1 - s) + read(u + 1, v + 1) * s;
        sum[i] = sum[i]! + 0.53 * 0.52 ** k * (f * (1 - t) + h * t);
      }
    }
    for (let i = 0; i < sum.length; i++) {
      data[i * 4 + c] = Math.max(
        0,
        Math.min(255, Math.round(127 + 350 * (sum[i]! - 0.51))),
      );
    }
  }
  return data;
}

export class Kiln {
  readonly g: GL;
  readonly limit: number;
  readonly depth: WebGLProgram;
  readonly light: WebGLProgram;
  readonly casts = new Map<Mesh, Cast>();
  readonly sun: WebGLFramebuffer;
  readonly mirror: WebGLFramebuffer;
  readonly glass: WebGLTexture;
  readonly z: WebGLRenderbuffer;
  readonly images: WebGLTexture[] = [];
  private reflected = false;
  private reflecting = false;
  private readonly budget = new FrameBudget();
  private readonly radius: WebGLUniformLocation | null;
  private first = true;
  private readonly stableSurface =
    /AppleWebKit/i.test(navigator.userAgent) &&
    !/(?:Chrom(?:e|ium)|Edg)\//i.test(navigator.userAgent);
  private scene: Diorama | undefined;
  private mirrors = new Map<string, WebGLUniformLocation | null>();
  constructor(
    private canvas: HTMLCanvasElement,
    atlas: HTMLCanvasElement | (() => HTMLCanvasElement),
  ) {
    const g = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'low-power',
      preserveDrawingBuffer: false,
    });
    if (!g) throw Error('此设备无法显示 WebGL 2');
    this.g = g;
    this.depth = shader(g, depthVertex, depthFragment);
    this.light = shader(g, lightVertex, lightFragment);
    // Queue both links before painting the CPU atlas. Querying LINK_STATUS
    // after each link serializes driver compilation on the input thread.
    let sheet: HTMLCanvasElement;
    try {
      sheet = typeof atlas === 'function' ? atlas() : atlas;
      noise ??= turbulence();
      validate(g, this.depth);
      validate(g, this.light);
    } catch (err) {
      g.deleteProgram(this.light);
      g.deleteProgram(this.depth);
      throw err;
    }
    this.radius = g.getUniformLocation(this.depth, 'radius');
    this.limit = matchMedia('(pointer:coarse)').matches ? 1280 : 2048;
    g.enable(g.DEPTH_TEST);
    g.depthFunc(g.LEQUAL);
    const tex = (unit: number, repeat = false) => {
      const image = g.createTexture()!;
      this.images.push(image);
      g.activeTexture(g.TEXTURE0 + unit);
      g.bindTexture(g.TEXTURE_2D, image);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      if (!repeat) {
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      }
      return image;
    };
    tex(0);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, sheet);
    g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    tex(1, true);
    g.texImage2D(
      g.TEXTURE_2D,
      0,
      g.RGBA,
      256,
      256,
      0,
      g.RGBA,
      g.UNSIGNED_BYTE,
      noise,
    );
    g.generateMipmap(g.TEXTURE_2D);
    const lightMap = tex(2);
    g.texStorage2D(
      g.TEXTURE_2D,
      1,
      g.DEPTH_COMPONENT24,
      this.limit,
      this.limit,
    );
    g.texParameteri(
      g.TEXTURE_2D,
      g.TEXTURE_COMPARE_MODE,
      g.COMPARE_REF_TO_TEXTURE,
    );
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_FUNC, g.LEQUAL);
    this.sun = g.createFramebuffer()!;
    g.bindFramebuffer(g.FRAMEBUFFER, this.sun);
    g.framebufferTexture2D(
      g.FRAMEBUFFER,
      g.DEPTH_ATTACHMENT,
      g.TEXTURE_2D,
      lightMap,
      0,
    );
    g.drawBuffers([g.NONE]);
    g.readBuffer(g.NONE);
    if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) {
      g.deleteProgram(this.depth);
      g.deleteProgram(this.light);
      this.images.forEach((x) => g.deleteTexture(x));
      g.deleteFramebuffer(this.sun);
      throw Error('桌面光影初始化失败');
    }
    this.mirror = g.createFramebuffer()!;
    this.glass = tex(3);
    this.z = g.createRenderbuffer()!;
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.useProgram(this.light);
    ['stamps', 'wave', 'daylight', 'sky'].forEach((name, i) =>
      g.uniform1i(this.loc(name), i),
    );
    g.uniform1f(this.loc('softness'), 1.33 / this.limit);
  }
  private loc(name: string) {
    if (!this.mirrors.has(name))
      this.mirrors.set(name, this.g.getUniformLocation(this.light, name));
    return this.mirrors.get(name)!;
  }
  private make(mesh: Mesh): Cast {
    const g = this.g;
    const geometry = g.createBuffer()!,
      stream = g.createBuffer()!,
      vao = g.createVertexArray()!;
    g.bindVertexArray(vao);
    g.bindBuffer(g.ARRAY_BUFFER, geometry);
    g.bufferData(g.ARRAY_BUFFER, mesh.vertices, g.STATIC_DRAW);
    let off = 0;
    for (const [i, d] of [3, 3, 4, 2, 3, 3, 3, 3, 1].entries()) {
      if (i === 4) {
        off = 0;
        g.bindBuffer(g.ARRAY_BUFFER, stream);
      }
      g.enableVertexAttribArray(i);
      g.vertexAttribPointer(
        i,
        d,
        g.FLOAT,
        false,
        (i >= 4 ? 13 : stride) * 4,
        off * 4,
      );
      if (i >= 4) g.vertexAttribDivisor(i, 1);
      off += d;
    }
    const cast = {
      vao,
      stream,
      geometry,
      count: mesh.vertices.length / stride,
      values: new Float32Array(0),
      used: 0,
    };
    this.casts.set(mesh, cast);
    return cast;
  }
  private size(w: number, h: number, reflect: boolean, ratio: number) {
    const g = this.g;
    // On WebKit a second allocation of an onscreen WebGL surface may detach
    // its compositor layer even while WebGL keeps drawing valid pixels.
    // Keep the original buffer. The lens and pick projection still resize on
    // every layout change. CSS maps that projection to the current net area.
    if (this.stableSurface) {
      if (!this.first && this.reflecting === reflect) return false;
      const width = Math.max(w, h),
        height = Math.min(w, h);
      w = width;
      h = height;
    }
    const scale =
      ratio *
      Math.min(
        2.35,
        Math.max(1.15, devicePixelRatio),
        Math.sqrt(3200000 / (w * h)),
      );
    const width = Math.round(w * scale),
      height = Math.round(h * scale);
    if (
      !this.first &&
      this.reflecting === reflect &&
      this.canvas.width === width &&
      this.canvas.height === height
    )
      return false;
    this.first = false;
    this.canvas.width = width;
    this.canvas.height = height;
    this.reflecting = reflect;
    const rw = reflect ? Math.ceil(width * 0.35) : 1,
      rh = reflect ? Math.ceil(height * 0.35) : 1;
    g.activeTexture(g.TEXTURE3);
    g.bindTexture(g.TEXTURE_2D, this.glass);
    g.texImage2D(
      g.TEXTURE_2D,
      0,
      g.RGBA,
      rw,
      rh,
      0,
      g.RGBA,
      g.UNSIGNED_BYTE,
      null,
    );
    g.bindRenderbuffer(g.RENDERBUFFER, this.z);
    g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT16, rw, rh);
    g.bindFramebuffer(g.FRAMEBUFFER, this.mirror);
    g.framebufferTexture2D(
      g.FRAMEBUFFER,
      g.COLOR_ATTACHMENT0,
      g.TEXTURE_2D,
      this.glass,
      0,
    );
    g.framebufferRenderbuffer(
      g.FRAMEBUFFER,
      g.DEPTH_ATTACHMENT,
      g.RENDERBUFFER,
      this.z,
    );
    this.reflected =
      g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE;
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    return true;
  }
  frame(scene: Diorama, seconds: number, animating = false) {
    const g = this.g;
    const { lens, surface } = scene;
    const scale = this.budget.sample(performance.now(), animating);
    const resized = this.size(
      lens.w,
      lens.h,
      scene.reflections,
      this.stableSurface ? 1 : scale,
    );
    const updated = resized || this.scene !== scene;
    this.scene = scene;
    const radius = Math.max(lens.w * 0.69, lens.h * 1.32);
    const render = (onlySolid: boolean) => {
      for (const [mesh, group] of scene.groups) {
        if (onlySolid && !group.solid) continue;
        const cast = this.casts.get(mesh)!;
        g.bindVertexArray(cast.vao);
        g.drawArraysInstanced(
          g.TRIANGLES,
          0,
          cast.count,
          group.items.length / 13,
        );
      }
    };
    if (updated) {
      for (const [mesh, group] of scene.groups) {
        const cast = this.casts.get(mesh) ?? this.make(mesh);
        // Only transforms and emphasis vary. Grow the stream geometrically,
        // reuse the typed storage, and skip unchanged instance groups.
        const items = group.items;
        const grow = items.length > cast.values.length;
        if (grow)
          cast.values = new Float32Array(
            Math.max(items.length, cast.values.length * 2),
          );
        let changed = cast.used !== items.length;
        for (let i = 0; i < items.length; i++) {
          const v = Math.fround(items[i]!);
          if (cast.values[i] !== v) {
            cast.values[i] = v;
            changed = true;
          }
        }
        if (!changed) continue;
        cast.used = items.length;
        g.bindBuffer(g.ARRAY_BUFFER, cast.stream);
        if (grow)
          g.bufferData(g.ARRAY_BUFFER, cast.values.byteLength, g.DYNAMIC_DRAW);
        g.bufferSubData(g.ARRAY_BUFFER, 0, cast.values, 0, cast.used);
      }
      g.useProgram(this.depth);
      g.uniform1f(this.radius, radius);
      g.bindFramebuffer(g.FRAMEBUFFER, this.sun);
      g.viewport(0, 0, this.limit, this.limit);
      g.clear(g.DEPTH_BUFFER_BIT);
      render(true);
    }
    g.useProgram(this.light);
    g.uniform3f(this.loc('camera'), lens.s, lens.c, lens.distance);
    g.uniform2f(this.loc('halfView'), lens.w * 0.5, lens.h * 0.5);
    g.uniform1f(this.loc('surface'), surface);
    g.uniform1f(this.loc('radius'), radius);
    g.uniform1f(this.loc('time'), seconds);
    if (updated && scene.reflections && this.reflected) {
      g.uniform1i(this.loc('mirror'), 1);
      g.activeTexture(g.TEXTURE3);
      g.bindTexture(g.TEXTURE_2D, this.images[0]!);
      g.bindFramebuffer(g.FRAMEBUFFER, this.mirror);
      g.viewport(
        0,
        0,
        Math.ceil(this.canvas.width * 0.35),
        Math.ceil(this.canvas.height * 0.35),
      );
      g.clearColor(0, 0, 0, 0);
      g.clear(g.DEPTH_BUFFER_BIT | g.COLOR_BUFFER_BIT);
      render(true);
      g.bindTexture(g.TEXTURE_2D, this.glass);
    }
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.uniform1i(this.loc('mirror'), 0);
    g.viewport(0, 0, this.canvas.width, this.canvas.height);
    g.clearColor(0.024, 0.34, 0.36, 1);
    g.clear(g.DEPTH_BUFFER_BIT | g.COLOR_BUFFER_BIT);
    render(false);
    g.bindVertexArray(null);
  }
  close() {
    const g = this.g;
    // WebGL defers destruction of a program while it is still in use.
    g.useProgram(null);
    for (const { geometry, stream, vao } of this.casts.values()) {
      g.deleteBuffer(geometry);
      g.deleteBuffer(stream);
      g.deleteVertexArray(vao);
    }
    g.deleteProgram(this.light);
    g.deleteProgram(this.depth);
    g.deleteRenderbuffer(this.z);
    g.deleteFramebuffer(this.mirror);
    g.deleteFramebuffer(this.sun);
    this.images.forEach((x) => g.deleteTexture(x));
    this.casts.clear();
    this.mirrors.clear();
    this.scene = undefined;
    this.images.length = 0;
  }
}
