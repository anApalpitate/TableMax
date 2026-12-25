// Installed by Playwright on a single isolated local scene. No product entry,
// network transport, storage, game state, token or object serialization.
export async function mountSceneEditor(subject, spec) {
  const doc = subject.ownerDocument,
    win = doc.defaultView;
  if (
    win.location.hostname !== '127.0.0.1' ||
    doc.getElementById('scene-studio')
  )
    throw Error('Expected a fresh local scene');
  const host = doc.createElement('div');
  host.id = 'scene-studio';
  const shadow = host.attachShadow({ mode: 'open' });
  const element = (tag, parent, content) => {
    const item = doc.createElement(tag);
    parent.append(item);
    if (content !== undefined) item.textContent = content;
    return item;
  };
  const stylesheet = element('link', shadow);
  stylesheet.rel = 'stylesheet';
  const loaded = new Promise((resolve, reject) => {
    stylesheet.onload = () => resolve();
    stylesheet.onerror = () => reject(Error('Studio stylesheet unavailable'));
  });
  stylesheet.href = '/assets/scene-editor.css';
  const panel = element('section', shadow);
  const top = element('header', panel);
  element('h2', top, spec.title);
  const addButton = (parent, label, fn) => {
    const b = element('button', parent, label);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };
  addButton(top, '换边', () => panel.classList.toggle('right'));
  const body = element('div', panel);
  const toggle = addButton(top, '收起', () => {
    body.hidden = !body.hidden;
    handle.hidden = body.hidden;
    toggle.textContent = body.hidden ? '展开' : '收起';
  });
  const handle = element('button', shadow, '✥');
  handle.type = 'button';
  handle.className = 'handle';
  handle.setAttribute('aria-label', '拖动装饰锚点');
  const sliders = [];
  const previous = new Map();
  let state = spec.fields.map((f) => f.start),
    committed = [...state],
    history = [],
    next = [],
    drag = null;
  const origin = subject.querySelector(spec.anchor);
  if (!origin) throw Error('No visible anchor');
  const [h, v] = spec.position;
  function clamp(n, f) {
    return Math.min(f.max, Math.max(f.min, Math.round(n / f.step) * f.step));
  }
  function locate() {
    const box = origin.getBoundingClientRect();
    handle.style.left = box.left + box.width * spec.grip[0] + state[h] + 'px';
    handle.style.top = box.top + box.height * spec.grip[1] + state[v] + 'px';
  }
  const prop = (f, val) => String(Number(val.toFixed(3))) + (f.unit ?? '');
  function apply() {
    const diff = {};
    for (const [i, f] of spec.fields.entries()) {
      const value = prop(f, state[i]);
      sliders[i].input.value = String(state[i]);
      sliders[i].value.textContent = value;
      if (!f.name) continue;
      subject.style.setProperty(f.name, value);
      if (state[i] !== f.start) diff[f.name] = value;
    }
    if (spec.curve) {
      const { name, indices } = spec.curve;
      const bezier =
        'cubic-bezier(' +
        indices.map((i) => Number(state[i].toFixed(3))).join(', ') +
        ')';
      subject.style.setProperty(name, bezier);
      if (indices.some((i) => state[i] !== spec.fields[i].start))
        diff[name] = bezier;
    }
    exportBox.value = JSON.stringify(
      { scene: spec.id, version: 1, properties: diff },
      null,
      2,
    );
    undo.disabled = history.length === 0;
    redo.disabled = next.length === 0;
    locate();
  }
  function save() {
    if (state.some((n, i) => n !== committed[i])) {
      history.push(committed);
      if (history.length > 80) history.shift();
      next = [];
      committed = [...state];
    }
    apply();
  }
  for (const [i, f] of spec.fields.entries()) {
    if (f.name) previous.set(f.name, subject.style.getPropertyValue(f.name));
    const label = element('label', body);
    element('span', label, f.label);
    const value = element('span', label);
    value.className = 'value';
    const input = element('input', label);
    input.type = 'range';
    input.min = String(f.min);
    input.max = String(f.max);
    input.step = String(f.step);
    input.setAttribute('aria-label', f.label);
    input.oninput = () => {
      state[i] = Number(input.value);
      apply();
    };
    input.onchange = save;
    sliders.push({ input, value });
  }
  if (spec.curve)
    previous.set(
      spec.curve.name,
      subject.style.getPropertyValue(spec.curve.name),
    );
  const actions = element('footer', body);
  const undo = addButton(actions, '撤销', () => {
    if (!history.length) return;
    next.push(committed);
    committed = history.pop();
    state = [...committed];
    apply();
  });
  const redo = addButton(actions, '重做', () => {
    if (!next.length) return;
    history.push(committed);
    committed = next.pop();
    state = [...committed];
    apply();
  });
  addButton(actions, '复位', () => {
    state = spec.fields.map((f) => f.start);
    save();
  });
  const preview = addButton(actions, '预演', () => {
    const art = subject.querySelector(spec.motion);
    if (!art || win.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return;
    const ease = spec.curve
      ? subject.style.getPropertyValue(spec.curve.name)
      : 'ease-out';
    art.animate([{ opacity: 0.12 }, { opacity: 1 }], {
      duration: 850,
      easing: ease,
    });
  });
  preview.disabled = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  element(
    'p',
    body,
    '拖动金色锚点或调整滑杆。仅修改本页装饰。复制差异用于代码评审。',
  ).className = 'note';
  const exportBox = element('textarea', body);
  exportBox.readOnly = true;
  exportBox.setAttribute('aria-label', '构图差异');
  exportBox.onfocus = () => exportBox.select();
  handle.onpointerdown = (e) => {
    if (drag || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, values: [...state], id: e.pointerId };
    handle.setPointerCapture(e.pointerId);
  };
  handle.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    state[h] = clamp(drag.values[h] + e.clientX - drag.x, spec.fields[h]);
    state[v] = clamp(drag.values[v] + e.clientY - drag.y, spec.fields[v]);
    apply();
  };
  handle.onpointerup = (e) => {
    if (drag?.id === e.pointerId) {
      drag = null;
      save();
    }
  };
  handle.onlostpointercapture = () => {
    if (drag) {
      state = drag.values;
      drag = null;
      apply();
    }
  };
  handle.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key))
      return;
    e.preventDefault();
    e.stopPropagation();
    const i = e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? h : v;
    state[i] = clamp(
      state[i] +
        (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) *
          spec.fields[i].step,
      spec.fields[i],
    );
    save();
  };
  doc.body.append(host);
  try {
    await loaded;
  } catch (error) {
    host.remove();
    throw error;
  }
  const observer = new ResizeObserver(locate);
  observer.observe(origin);
  win.addEventListener('scroll', locate, true);
  const detach = () => {
    observer.disconnect();
    win.removeEventListener('scroll', locate, true);
    changes.disconnect();
    for (const [key, value] of previous) subject.style.setProperty(key, value);
    host.remove();
  };
  const changes = new MutationObserver(() => {
    if (!origin.isConnected || !subject.isConnected) detach();
  });
  changes.observe(doc.body, { subtree: true, childList: true });
  // Replay reviewed values through the same typed bounds. Never evaluate a
  // pasted selector or permit arbitrary inline declarations.
  host.loadAppearance = (preset) => {
    if (
      preset?.scene !== spec.id ||
      preset.version !== 1 ||
      !preset.properties ||
      Array.isArray(preset.properties)
    )
      throw Error('场景或版本不匹配');
    const values = spec.fields.map((f) => f.start);
    const numeric = (i, raw) => {
      const f = spec.fields[i],
        unit = f.unit ?? '';
      if (typeof raw !== 'string' || !raw.endsWith(unit))
        throw Error('单位不匹配');
      const n = Number(raw.slice(0, raw.length - unit.length));
      if (!Number.isFinite(n) || prop(f, clamp(n, f)) !== raw)
        throw Error('超出构图范围');
      values[i] = n;
    };
    for (const [name, value] of Object.entries(preset.properties)) {
      if (name === spec.curve?.name) {
        if (
          typeof value !== 'string' ||
          !value.startsWith('cubic-bezier(') ||
          !value.endsWith(')')
        )
          throw Error('曲线格式错误');
        const parts = value.slice(13, -1).split(', ');
        if (parts.length !== 4) throw Error('曲线参数不足');
        spec.curve.indices.forEach((k, i) => numeric(k, parts[i]));
      } else {
        const index = spec.fields.findIndex((f) => f.name === name);
        if (index < 0) throw Error('未知构图参数');
        numeric(index, value);
      }
    }
    state = values;
    save();
  };
  const load = element('textarea', body);
  load.setAttribute('aria-label', '载入已审阅差异');
  load.placeholder = '在这里粘贴同场景的参数差异';
  const status = element('p', body);
  status.setAttribute('role', 'status');
  addButton(body, '载入差异', () => {
    try {
      host.loadAppearance(JSON.parse(load.value));
      status.textContent = '已应用到本页';
    } catch (error) {
      status.textContent = error.message;
    }
  });
  host.detachScene = detach;
  apply();
}
