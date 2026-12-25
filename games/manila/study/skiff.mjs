// Isolated comparison rig. It is not imported by the game entry. All mesh
// coordinates are local to the existing animated hull; it cannot take input.
export function mountSkiffs(root, { noDevice = false, failLoad = false } = {}) {
  const doc = root.ownerDocument;
  const started = performance.now();
  const stats = {
    ready: 0,
    draws: 0,
    lost: 0,
    triangles: 0,
    buffers: 0,
    fitting: 0,
    initialMs: 0,
    skipped: 0,
  };
  const stops = [];
  const paint = (model) => {
    const still = model.querySelector('picture');
    const cargo = model.querySelector('.mn-freight');
    const detail = model
      .closest('[data-mn-cargo]')
      .getAttribute('data-mn-cargo');
    const tints = {
      silk: 0xa05795,
      jade: 0x23796c,
      nutmeg: 0xbe573c,
      ginseng: 0xdba333,
    };
    const canvas = doc.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.className = 'mn-study-boat';
    Object.assign(canvas.style, {
      display: 'block',
      position: 'absolute',
      pointerEvents: 'none',
      inset: '0',
      zIndex: '1',
      width: '100%',
      height: '100%',
      filter: 'drop-shadow(2px 4px 2px #02343a99)',
    });
    let gl,
      program,
      buffer,
      frame = 0;
    const jobs = [];
    const dispose = () => {
      cancelAnimationFrame(frame);
      for (const f of jobs.splice(0)) f();
      still.style.removeProperty('visibility');
      canvas.remove();
      if (gl && program) gl.deleteProgram(program);
      if (gl && buffer) gl.deleteBuffer(buffer);
    };
    try {
      if (failLoad) throw Error('Isolated mesh load failed');
      gl = noDevice
        ? null
        : canvas.getContext('webgl2', {
            alpha: true,
            antialias: true,
            depth: true,
            preserveDrawingBuffer: true,
            powerPreference: 'low-power',
          });
      if (!gl) {
        stats.skipped++;
        return;
      }
      program = gl.createProgram();
      const shader = (kind, source) => {
        const unit = gl.createShader(kind);
        gl.shaderSource(unit, source);
        gl.compileShader(unit);
        if (!gl.getShaderParameter(unit, gl.COMPILE_STATUS))
          throw Error(gl.getShaderInfoLog(unit));
        gl.attachShader(program, unit);
        gl.deleteShader(unit);
      };
      shader(
        gl.VERTEX_SHADER,
        `#version 300 es
        layout(location=0) in vec3 position;
        layout(location=1) in vec3 albedo;
        uniform vec3 attitude;
        uniform vec2 frame;
        uniform float portrait;
        out vec4 projected;
        out vec3 pigment;
        out vec3 world;
        out vec3 plank;
        mat2 rotation(float a) {
          float c=cos(a),s=sin(a);
          return mat2(c,s,-s,c);
        }
        void main(){
          vec3 p=position;
          p.yz=rotation(attitude.x)*p.yz;
          p.xz=rotation(attitude.y)*p.xz;
          p.xy=rotation(attitude.z)*p.xy;
          world=p;
          plank=position;
          vec2 view=rotation(.96)*p.yz;
          vec2 pixel=vec2(p.x,view.y);
          if(portrait>0.5)pixel=vec2(-pixel.y,pixel.x);
          gl_Position=vec4(pixel/frame,view.x/150.,1.);
          projected=gl_Position;
          pigment=albedo;
        }`,
      );
      shader(
        gl.FRAGMENT_SHADER,
        `#version 300 es
        precision highp float;
        in vec3 world;
        in vec3 pigment;
        in vec3 plank;
        out vec4 color;
        void main(){
          vec3 n=normalize(cross(dFdx(world),dFdy(world)));
          vec3 light=normalize(vec3(-.34,.42,1.0));
          float diffuse=max(0.,dot(n,light));
          float sheen=pow(max(0.,dot(n,normalize(vec3(-.35,-.13,1.)))),14.);
          float fiber=sin(plank.x*.08+plank.y*1.8+sin(plank.x*.17+plank.y*.4));
          float joinery=smoothstep(.34,.65,abs(fract((plank.x+8.)/11.)-.5));
          float wood=step(.12,pigment.r-pigment.g);
          float grain=wood*(fiber*.065-joinery*.42);
          color=vec4(pigment*(.59+.44*diffuse+grain)+vec3(.14,.11,.05)*sheen,1.);
        }`,
      );
      gl.transformFeedbackVaryings(
        program,
        ['projected'],
        gl.INTERLEAVED_ATTRIBS,
      );
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const data = [];
      const quad = (a, b, c, d, tint) => {
        const rgb = [tint >> 16, (tint >> 8) & 255, tint & 255].map(
          (x) => x / 255,
        );
        for (const vertex of [a, b, c, a, c, d]) data.push(...vertex, ...rgb);
      };
      // Ribs from a transom to a swept stem. Each strake has its own
      // waterline, tumblehome and camber, with a raised gunwale above.
      const sections = [
        [-94, 8, 3],
        [-89, 14, 1],
        [-79, 17, 0],
        [-46, 21, -1],
        [0, 22, -2],
        [42, 20, -1],
        [71, 14, 1],
        [89, 7, 6],
        [99, 0, 10],
      ];
      const planks = [
        [0.57, -16, 0x502115],
        [0.83, -11, 0xae512b],
        [0.94, -7, 0xc77a3d],
        [1, -4, 0x672d1b],
        [1, 1, 0x13544d],
        [1, 5, 0xe9a757],
        [1.01, 7, 0xffd985],
        [0.89, 7, 0x704021],
        [0.87, -1, 0xcc8b49],
      ];
      const side = (i, j, sign) => {
        const [x, beam, rise] = sections[i],
          [scale, z] = planks[j];
        return [x * (0.95 + 0.05 * scale), beam * scale * sign, z + rise];
      };
      for (let i = 0; i < sections.length - 1; i++) {
        for (const s of [-1, 1])
          for (let j = 0; j < planks.length - 1; j++) {
            quad(
              side(i, j, s),
              side(i + 1, j, s),
              side(i + 1, j + 1, s),
              side(i, j + 1, s),
              planks[j][2],
            );
          }
        const base = planks.length - 1;
        quad(
          side(i, base, -1),
          side(i, base, 1),
          side(i + 1, base, 1),
          side(i + 1, base, -1),
          i % 2 ? 0xba703b : 0xd69249,
        );
      }
      for (let i = 0; i < planks.length - 2; i++)
        quad(
          side(0, i, -1),
          side(0, i, 1),
          side(0, i + 1, 1),
          side(0, i + 1, -1),
          planks[i][2],
        );
      const box = (x, y, z, length, beam, height, color) => {
        const ring = (level) =>
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([dx, dy]) => [
            x + (dx * length) / 2,
            y + (dy * beam) / 2,
            z + level,
          ]);
        const b = ring(0),
          t = ring(height);
        quad(...t, color);
        for (let i = 0; i < 4; i++) {
          const k = (i + 1) % 4;
          quad(b[i], t[i], t[k], b[k], color);
        }
      };
      for (const at of [-77, -63, -47, -31, -15, 1, 17, 33, 49, 65, 76])
        box(at, 0, -3, 1.5, Math.abs(at) > 60 ? 22 : 33, 4, 0x854f2e);
      for (const at of [-67, 56]) box(at, 0, 1, 10, 31, 4, 0xe3a25b);
      for (const at of [-73, 67])
        for (const sign of [-1, 1]) box(at, 15 * sign, 3, 3, 3, 8, 0xe5aa64);
      if (cargo) {
        box(-21, 0, 1, 45, 26, 12, tints[detail] ?? 0xe4a659);
        for (const at of [-40, -7]) box(at, 0, 0, 3, 28, 14, 0xffda89);
        box(25, -1, 1, 25, 22, 9, 0x98502c);
        for (const at of [17, 32]) box(at, -1, 0, 2, 23, 11, 0xeeb868);
      }
      stats.triangles += data.length / 18;
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      // Append three diagnostic vertices outside the draw range. Transform
      // feedback reads the actual shader projection without changing the mesh.
      const marks = [
        [99, 0, 11],
        [0, 0, 0],
        [-79, 17, 1],
      ];
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([...data, ...marks.flatMap((p) => [...p, 0, 0, 0])]),
        gl.STATIC_DRAW,
      );
      for (const i of [0, 1]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      const attitude = gl.getUniformLocation(program, 'attitude');
      function draw(phase = 1) {
        const roll =
          phase === 1
            ? 0
            : Math.sin(phase * Math.PI * 3) * Math.sin(phase * Math.PI);
        gl.uniform3f(attitude, roll * 0.19, roll * 0.045, roll * 0.06);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, data.length / 6);
        stats.draws++;
      }
      function fit() {
        const w = model.clientWidth,
          h = model.clientHeight;
        if (!w || !h) return;
        const dpr = Math.min(Math.max(devicePixelRatio, 1.5), 2);
        if (
          canvas.width === Math.round(w * dpr) &&
          canvas.height === Math.round(h * dpr) &&
          canvas.dataset.ready
        )
          return;
        canvas.dataset.ready = 'true';
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        stats.buffers += canvas.width * canvas.height;
        gl.viewport(0, 0, canvas.width, canvas.height);
        const vertical = h > w;
        const scale = Math.max(101 / Math.max(w, h), 28 / Math.min(w, h));
        gl.uniform2f(
          gl.getUniformLocation(program, 'frame'),
          w * scale,
          h * scale,
        );
        gl.uniform1f(
          gl.getUniformLocation(program, 'portrait'),
          vertical ? 1 : 0,
        );
        draw();
        stats.fitting++;
      }
      canvas.measureHull = () => {
        const result = new Float32Array(12);
        const feedback = gl.createBuffer();
        try {
          gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, feedback);
          gl.bufferData(
            gl.TRANSFORM_FEEDBACK_BUFFER,
            result.byteLength,
            gl.STREAM_READ,
          );
          gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, feedback);
          gl.enable(gl.RASTERIZER_DISCARD);
          gl.beginTransformFeedback(gl.POINTS);
          gl.drawArrays(gl.POINTS, data.length / 6, marks.length);
          gl.endTransformFeedback();
          gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, result);
          if (gl.getError() !== gl.NO_ERROR)
            throw Error('Projection read failed');
          const box = canvas.getBoundingClientRect();
          return Object.fromEntries(
            ['bow', 'center', 'cleat'].map((key, i) => [
              key,
              {
                x: box.x + ((result[i * 4] + 1) * box.width) / 2,
                y: box.y + ((1 - result[i * 4 + 1]) * box.height) / 2,
              },
            ]),
          );
        } finally {
          gl.disable(gl.RASTERIZER_DISCARD);
          gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
          gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
          gl.deleteBuffer(feedback);
        }
      };
      const lost = () => {
        stats.lost++;
        dispose();
      };
      canvas.addEventListener('webglcontextlost', lost, { once: true });
      jobs.push(() => canvas.removeEventListener('webglcontextlost', lost));
      fit();
      if (
        gl.getError() !== gl.NO_ERROR ||
        !model.clientWidth ||
        !model.clientHeight
      )
        throw Error('Mesh initialization failed');
      model.append(canvas);
      still.style.visibility = 'hidden';
      const resize = new ResizeObserver(fit);
      resize.observe(model);
      jobs.push(() => resize.disconnect());
      const motion = () => {
        if (doc.hidden || !model.isConnected) return;
        const animation = model
          .getAnimations()
          .find((a) => a.playState === 'running');
        const timing = animation?.effect.getComputedTiming();
        const progress = timing?.progress;
        if (model.dataset.voyaging === 'true' && typeof progress === 'number') {
          draw(progress);
          frame = requestAnimationFrame(motion);
        } else draw();
      };
      const observer = new MutationObserver(() => {
        cancelAnimationFrame(frame);
        motion();
      });
      // A branch may unload the cargo without changing the hull element.
      // Fall back to the authorized layered terminal rather than retaining
      // a stale 3D crate or building a new context during settlement.
      const load = new MutationObserver(() => {
        if (model.querySelector('.mn-freight') !== cargo) dispose();
      });
      load.observe(model, { childList: true });
      jobs.push(() => load.disconnect());
      observer.observe(model, {
        attributes: true,
        attributeFilter: ['data-voyaging'],
      });
      jobs.push(() => observer.disconnect());
      const visibility = () => {
        cancelAnimationFrame(frame);
        if (!doc.hidden && model.isConnected) draw();
      };
      doc.addEventListener('visibilitychange', visibility);
      jobs.push(() => doc.removeEventListener('visibilitychange', visibility));
      stats.ready++;
      stops.push(dispose);
    } catch (e) {
      stats.error = String(e.message).slice(0, 240);
      dispose();
    }
  };
  for (const model of root.querySelectorAll('.mn-lane .mn-boat .mn-model'))
    paint(model);
  stats.initialMs = performance.now() - started;
  root.skiffTrial = {
    stats,
    stop: () => stops.splice(0).forEach((stop) => stop()),
  };
  return stats;
}
