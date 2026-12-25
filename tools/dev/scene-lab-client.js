// Loaded only in the isolated viewer. The binding accepts bounded sizes and
// anonymous numeric patches, never DOM selectors or game commands.
(async () => {
  const $ = (id) => document.getElementById(id);
  const meta = await window.inspectScene('init');
  const titles = { host: '管理展示', desktop: '电脑玩家', phone: '手机玩家' };
  const verbs = {
    missing: '缺失',
    ambiguous: '重复',
    hidden: '隐藏',
    occluded: '遮挡',
    offscreen: '屏外',
    overflow: '横向溢出',
    'text-overflow': '内容溢出',
    'small-type': '字号不足',
    'line-wrap': '换行',
    'wrong-target': '错位',
    'wrong-coordinate': '坐标偏差',
    'small-target': '热区偏小',
    'outside-stage': '舞台外',
  };
  function element(parent, tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    parent.append(el);
    return el;
  }
  const initial = meta.fields.map((f) => f.start);
  const entries = meta.layout.map((layout) => ({
    ...layout,
    values: [...initial],
    past: [],
    future: [],
    sample: null,
    changes: {},
    serial: 0,
  }));
  let current = entries[0],
    focus = 'core',
    outlines = true,
    baseline = false,
    version = 0;
  function notice(text, error = false) {
    $('notice').textContent = text;
    $('notice').dataset.error = String(error);
  }
  const patch = (entry, values) => ({ version: 2, stamp: entry.stamp, values });
  const describe = (c) => titles[c.device] + (c.seat ? ' · 席 ' + c.seat : '');
  const pos = (s, r) => [
    s.origin.x + r.x * s.origin.sx,
    s.origin.y + r.y * s.origin.sy,
    r.width * s.origin.sx,
    r.height * s.origin.sy,
  ];
  const format = (rect) => rect.map((v) => Math.round(v * 10) / 10).join(' / ');
  const dims = ['width', 'height'];
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  $('title').textContent = meta.title + ' · 构图';
  $('meta').textContent =
    meta.seats +
    ' 席 · 保存版本 ' +
    meta.revision +
    ' · ' +
    meta.name.replace(/\.png$/, '');
  $('file').textContent = meta.source;
  function refresh() {
    $('actor').textContent = describe(current);
    $('undo').disabled = !current.past.length;
    $('redo').disabled = !current.future.length;
    $('compare').setAttribute('aria-pressed', String(baseline));
    $('anchors').replaceChildren(
      ...current.anchors.map(
        (a) => new Option(a.label + (a.shared ? '' : ' · 本端'), a.id),
      ),
    );
    $('anchors').value = focus;
    $('patch').value = JSON.stringify(patch(current, current.values));
    $('css').textContent =
      Object.entries(current.changes)
        .map(([k, v]) => k + ': ' + v + ';')
        .join('\n') || '未修改';
    const phone = current.device === 'phone';
    const limits = phone
      ? [
          [320, Math.min(640, current.height)],
          [Math.max(568, current.width), 1200],
        ]
      : [
          [640, 3840],
          [336, 2160],
        ];
    dims.forEach((id, i) => {
      const slider = $(id);
      slider.min = limits[i][0];
      slider.max = limits[i][1];
      slider.value = current[id];
      slider.previousElementSibling.value = slider.value + ' px';
    });
    for (const [i, f] of meta.fields.entries()) {
      const slider = $('f' + i);
      slider.value = current.values[i];
      slider.previousElementSibling.value = slider.value + f.unit;
      slider.disabled = baseline;
    }
    const linked = current.anchors.find((a) => a.id === focus)?.shared;
    $('facts').replaceChildren();
    for (const entry of entries) {
      if (!entry.sample) continue;
      const { sample: s, photo } = entry;
      const active = entry === current;
      entry.card.toggleAttribute('data-active', active);
      entry.select.setAttribute('aria-pressed', String(active));
      entry.dim.textContent = s.outer.width + ' × ' + s.outer.height;
      entry.status.textContent =
        '净区 ' +
        s.viewport.width +
        ' × ' +
        s.viewport.height +
        ' · DPR ' +
        s.pixelRatio +
        ' · 原点 ' +
        format([s.origin.x, s.origin.y]);
      for (const el of [...photo.children]) if (el !== entry.img) el.remove();
      function box(tag, cls, [x, y, w, h]) {
        const el = element(photo, tag, cls);
        Object.assign(el.style, {
          left: (100 * x) / s.outer.width + '%',
          top: (100 * y) / s.outer.height + '%',
          width: (100 * w) / s.outer.width + '%',
          height: (100 * h) / s.outer.height + '%',
        });
        return el;
      }
      if (outlines) {
        box('div', 'environment', pos(s, s.environment));
        box('div', 'origin', pos(s, s.viewport));
      }
      let chosen;
      for (const a of entry.anchors) {
        const data = s.anchors.find((v) => v.id === a.id);
        const selected = (active || (linked && a.shared)) && a.id === focus;
        if (selected) chosen = data;
        if (!data?.ink || !data.visible || !outlines) continue;
        if (selected) {
          for (const clip of data.scroll) box('div', 'clip', pos(s, clip));
          if (data.obstruction)
            box('div', 'obstruction', pos(s, data.obstruction));
          box('div', 'hit', pos(s, data.rect));
        }
        if (a.id === 'stage' || a.id === 'core') {
          if (selected)
            box('div', 'anchor', pos(s, data.ink)).dataset.id = a.id;
          else continue;
          const overlay = photo.lastElementChild;
          overlay.setAttribute('aria-pressed', 'true');
          overlay.style.pointerEvents = 'none';
          continue;
        }
        const b = box('button', 'anchor', pos(s, data.ink));
        b.dataset.id = a.id;
        b.title = a.label;
        b.setAttribute('aria-label', a.label);
        b.setAttribute('aria-pressed', String(selected));
        b.onclick = () => {
          select(entry, a.id);
        };
      }
      if (s.focus && outlines) box('div', 'focus', pos(s, s.focus));
      if (chosen) {
        const issues = s.issues
          .filter((i) => i.id === focus || i.id === 'viewport')
          .map((i) => verbs[i.reason] ?? i.reason);
        const geometry = chosen.ink ? format(pos(s, chosen.ink)) : '无可测矩形';
        const info =
          chosen.font && chosen.lines
            ? ' · ' + chosen.font.toFixed(1) + 'px · ' + chosen.lines + ' 行'
            : '';
        const hit = chosen.hit === false ? ' · 中心未命中' : '';
        element(
          $('facts'),
          'p',
          '',
          describe(entry) +
            '　' +
            geometry +
            info +
            hit +
            (issues.length ? '　' + issues.join('、') : ''),
        );
      }
      if (meta.drag && outlines && active && !baseline) {
        const anchor = s.anchors.find((a) => a.id === meta.anchor);
        if (anchor?.ink && anchor.visible) {
          const [x, y, w, h] = pos(s, anchor.ink);
          const cx = x + w / 2,
            cy = y + h / 2;
          if (cx > 0 && cy > 0 && cx < s.outer.width && cy < s.outer.height) {
            const grip = element(photo, 'button', 'drag', '✥');
            grip.setAttribute('aria-label', '拖动构图锚点');
            grip.style.left = (100 * cx) / s.outer.width + '%';
            grip.style.top = (100 * cy) / s.outer.height + '%';
            let drag;
            grip.onpointerdown = (e) => {
              if (e.button !== 0) return;
              grip.setPointerCapture(e.pointerId);
              drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
            };
            grip.onpointermove = (e) => {
              if (drag?.id === e.pointerId)
                grip.style.translate =
                  e.clientX - drag.x + 'px ' + (e.clientY - drag.y) + 'px';
            };
            grip.onpointerup = (e) => {
              if (drag?.id !== e.pointerId) return;
              const dx = e.clientX - drag.x,
                dy = e.clientY - drag.y;
              drag = null;
              const v = entry.values.slice(),
                ratio = s.outer.width / entry.img.getBoundingClientRect().width;
              for (const [i, d] of [
                dx / s.origin.sx,
                dy / s.origin.sy,
              ].entries()) {
                const f = meta.fields[i];
                v[i] = clamp(v[i] + Math.round(d * ratio), f.min, f.max);
              }
              edit(v);
            };
            grip.onlostpointercapture = () => {
              if (drag) {
                drag = null;
                grip.style.translate = 'none';
              }
            };
            grip.onkeydown = (e) => {
              if (
                !['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(
                  e.key,
                )
              )
                return;
              e.preventDefault();
              const i = ['ArrowLeft', 'ArrowRight'].includes(e.key) ? 0 : 1,
                v = entry.values.slice(),
                f = meta.fields[i];
              v[i] = clamp(
                v[i] + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1),
                f.min,
                f.max,
              );
              edit(v, true);
            };
          }
        }
      }
    }
    const canPlay = meta.path?.every(
      (id) => current.sample?.anchors.find((a) => a.id === id)?.visible,
    );
    $('play').hidden = !canPlay;
    document.body.dataset.version = String(++version);
  }
  async function draw(entry, values = entry.values, options = {}) {
    const serial = ++entry.serial;
    const result = await window.inspectScene({
      device: entry.device,
      width: entry.width,
      height: entry.height,
      patch: patch(entry, baseline ? initial : values),
    });
    if (serial !== entry.serial) return false;
    entry.img.src = result.sample.image;
    await entry.img.decode();
    if (serial !== entry.serial) return false;
    entry.sample = result.sample;
    entry.changes = result.changes;
    if (options.history) {
      entry.past.push(entry.values);
      if (entry.past.length > 80) entry.past.shift();
      entry.future = [];
    }
    entry.values = values;
    entry.photo.style.width =
      'min(100%, ' + (640 * entry.width) / entry.height + 'px)';
    refresh();
    notice('已测量 · 外框坐标按左、上、宽、高排列');
    if (options.grip)
      entry.photo.querySelector('.drag')?.focus({ preventScroll: true });
    return true;
  }
  function select(entry, id = 'core') {
    const previous = current;
    current = entry;
    focus = id;
    if (previous !== current) {
      $('load').value = '';
      notice('已切换观察身份');
    }
    if (baseline) {
      baseline = false;
      draw(previous).catch(failed);
    }
    refresh();
  }
  function failed() {
    notice('无法应用。请检查场景版本、观察身份、参数范围与当前局面。', true);
  }
  function edit(values, grip = false) {
    if (baseline || !Array.isArray(values)) return;
    draw(current, values, { history: true, grip }).catch(failed);
  }
  for (const entry of entries) {
    const card = (entry.card = element($('views'), 'div', 'view'));
    const row = element(card, 'div', 'row');
    entry.select = element(row, 'button', 'select-view', describe(entry));
    entry.dim = element(row, 'span');
    const preview = element(card, 'div', 'preview');
    entry.photo = element(preview, 'div', 'photo');
    entry.img = element(entry.photo, 'img');
    entry.img.alt = describe(entry) + ' · 当前实测';
    entry.status = element(card, 'small');
    entry.select.onclick = () => select(entry);
  }
  for (const [i, f] of meta.fields.entries()) {
    const row = element($('fields'), 'label', null, f.label);
    const output = element(row, 'output');
    const slider = element(row, 'input');
    slider.id = 'f' + i;
    slider.type = 'range';
    slider.min = f.min;
    slider.max = f.max;
    slider.step = f.step;
    slider.setAttribute('aria-label', f.label);
    slider.oninput = () => {
      output.value = slider.value + f.unit;
    };
    slider.onchange = () => {
      const v = current.values.slice();
      v[i] = slider.valueAsNumber;
      edit(v);
    };
  }
  for (const key of dims) {
    const slider = $(key);
    slider.oninput = () => {
      slider.previousElementSibling.value = slider.value + ' px';
    };
    slider.onchange = () => {
      current[key] = slider.valueAsNumber;
      draw(current).catch(failed);
    };
  }
  $('anchors').onchange = () => {
    focus = $('anchors').value;
    refresh();
  };
  $('outlines').onclick = () => {
    outlines = !outlines;
    $('outlines').setAttribute('aria-pressed', String(outlines));
    refresh();
  };
  $('inspect').onclick = () => {
    $('inspect').setAttribute(
      'aria-pressed',
      String($('views').classList.toggle('solo')),
    );
  };
  $('compare').onclick = () => {
    baseline = !baseline;
    draw(current).catch(failed);
  };
  $('play').onclick = () => {
    const s = current.sample,
      photo = current.photo;
    const [a, b] = meta.path.map((id) =>
      pos(s, s.anchors.find((v) => v.id === id).ink),
    );
    const sx = photo.clientWidth / s.outer.width,
      sy = photo.clientHeight / s.outer.height;
    const at = ([x, y, w, h]) => [(x + w / 2) * sx, (y + h / 2) * sy];
    const [x, y] = at(a),
      [tx, ty] = at(b);
    const marker = element(photo, 'span', 'proof');
    const v = baseline ? initial : current.values;
    const r = Math.min(v[5] * sy, 0.14 * Math.hypot(tx - x, ty - y));
    const effect = marker.animate(
      Array.from({ length: 17 }, (_, i) => {
        const t = i / 16,
          sine = Math.sin(t * Math.PI);
        return {
          left: x + (tx - x) * t + sine * v[6] * sx - 9 + 'px',
          top: y + (ty - y) * t - sine * r - 9 + 'px',
        };
      }),
      {
        duration: 850,
        easing: 'cubic-bezier(' + meta.curve.map((i) => v[i]).join(',') + ')',
      },
    );
    effect.finished.finally(() => marker.remove());
    notice('路径示意 · 使用公开物件，不代表成交结果');
  };
  $('scan').onclick = async () => {
    const entry = current,
      id = focus;
    const min = Number($('width').min);
    const start = entry.width;
    $('scan').disabled = true;
    try {
      let match;
      for (let w = start; w >= Math.max(min, start - 17); w--) {
        const { sample } = await window.inspectScene({
          device: entry.device,
          width: w,
          height: entry.height,
          scan: true,
          patch: patch(entry, entry.values),
        });
        match = sample.issues.find((i) => i.id === id || i.id === 'viewport');
        if (match) {
          entry.width = w;
          break;
        }
      }
      await draw(entry);
      notice(
        match
          ? '首次偏差 · ' +
              entry.width +
              'px · ' +
              (verbs[match.reason] ?? match.reason)
          : '已逐像素检查本段宽度，当前物件未发现偏差',
      );
    } catch {
      failed();
    } finally {
      $('scan').disabled = false;
    }
  };
  for (const [op, from, to] of [
    ['undo', 'past', 'future'],
    ['redo', 'future', 'past'],
  ]) {
    $(op).onclick = () => {
      if (baseline) return;
      const values = current[from].pop();
      if (!values) return;
      current[to].push(current.values);
      draw(current, values).catch(failed);
    };
  }
  $('reset').onclick = () => {
    baseline = false;
    edit(initial.slice());
  };
  $('patch').onfocus = () => $('patch').select();
  $('restore').onclick = () => {
    try {
      const input = JSON.parse($('load').value);
      if (
        input.stamp !== current.stamp ||
        input.version !== 2 ||
        !Array.isArray(input.values) ||
        Object.keys(input).length !== 3
      )
        throw Error();
      baseline = false;
      edit(input.values);
    } catch {
      failed();
    }
  };
  for (const entry of entries) await draw(entry);
  document.body.dataset.ready = 'true';
})().catch(() => {
  document.getElementById('notice').textContent =
    '没有可用的授权场景，预览已停止。';
  document.body.dataset.ready = 'failed';
});
