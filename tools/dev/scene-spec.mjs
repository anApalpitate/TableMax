import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { localFile, keyOf } from '../test/runner/evidence.mjs';

export const devices = ['host', 'desktop', 'phone'];
const identifier = /^[a-z][a-z0-9-]*$/;

export function sceneSpec(root, source) {
  const spec = JSON.parse(readFileSync(localFile(root, source), 'utf8'));
  const fields = spec.fields.map(
    ([name, label, min, max, start, step, unit = '']) => {
      assert(
        /^--[a-z][a-z0-9-]+$/.test(name) &&
          label &&
          ['', 'px', 'deg', 'ms'].includes(unit),
      );
      assert(
        [min, max, start, step].every(Number.isFinite) &&
          step > 0 &&
          min <= start &&
          start <= max &&
          min < max,
      );
      return { name, label, min, max, start, step, unit };
    },
  );
  assert(new Set(fields.map((f) => f.name)).size === fields.length);
  const anchors = spec.anchors.map(([id, label, selector, role = 'public']) => {
    assert(
      identifier.test(id) &&
        label &&
        selector &&
        ['public', 'host', 'player', ...devices].includes(role),
    );
    return { id, label, selector, role };
  });
  assert(new Set(anchors.map((a) => a.id)).size === anchors.length);
  assert(anchors.some((a) => a.id === spec.anchor));
  const curve = spec.curve && { name: spec.curve, indices: [] };
  if (curve) {
    assert(/^--[a-z][a-z0-9-]+$/.test(curve.name));
    for (const [i, label] of [
      '起段时间',
      '起段进度',
      '收束时间',
      '收束进度',
    ].entries()) {
      curve.indices.push(fields.length);
      fields.push({
        label,
        start: [0.2, 0.65, 0.22, 1][i],
        step: 0.01,
        min: 0,
        max: 1,
        unit: '',
      });
    }
  }
  let drag;
  if (spec.drag) {
    assert(
      Array.isArray(spec.drag) &&
        spec.drag.length === 2 &&
        spec.drag[0] !== spec.drag[1] &&
        spec.visual,
    );
    drag = spec.drag.map((name) => fieldIndex(fields, name, 'px'));
  }
  const path = spec.path && scenePathSpec(spec.path, anchors, fields);
  return { ...spec, fields, anchors, curve, drag, path };
}

function fieldIndex(fields, name, unit) {
  const i = fields.findIndex((f) => f.name && f.name === name);
  assert(
    i >= 0 && fields[i].unit === unit,
    'Unknown parameter or unexpected unit',
  );
  return i;
}
// Parameter order is an editor concern. Resolve the names owned by the
// current scene, never the position of a field in another game's file.
export function scenePathSpec(path, anchors, fields) {
  assert(
    Array.isArray(path.anchors) &&
      path.anchors.length === 2 &&
      path.anchors[0] !== path.anchors[1],
  );
  for (const id of path.anchors)
    assert(
      anchors.some((a) => a.id === id && ['public', 'host'].includes(a.role)),
      'Public motion anchor required',
    );
  const field = (name, unit) => fieldIndex(fields, name, unit);
  const rise = field(path.rise, 'px'),
    bend = field(path.bend, 'px'),
    duration = field(path.duration, 'ms'),
    limit = field(path.limit, '');
  assert(
    rise !== bend &&
      fields[duration].min > 0 &&
      fields[rise].min >= 0 &&
      fields[limit].min >= 0,
  );
  return { anchors: path.anchors, rise, bend, duration, limit };
}

export function sceneTargets(spec, device) {
  assert(devices.includes(device), 'Unknown device');
  const list = spec.anchors.filter(
    (a) =>
      a.role === 'public' ||
      a.role === device ||
      (a.role === 'player' && device !== 'host'),
  );
  return [
    { id: 'stage', label: '舞台', selector: spec.stage, role: 'public' },
    { id: 'core', label: '核心区', selector: spec.core, role: 'public' },
    ...list,
  ].map((a) => ({
    ...a,
    visibleOnly: true,
    container: a.id === 'stage' || a.id === 'core',
    stage: a.id === 'stage' ? a.selector : undefined,
    typography: a.id !== 'stage' && a.id !== 'core',
    onScreen: true,
    ...spec.checks?.[a.id],
  }));
}
export function sceneIdentity(
  {
    signature,
    input,
    scene,
    label,
    revision,
    seats,
    seed,
    generation = 1,
    branch = 0,
    name,
  },
  device,
  seat,
) {
  assert(
    devices.includes(device) &&
      Number.isSafeInteger(revision) &&
      revision >= 0 &&
      Number.isSafeInteger(generation) &&
      generation >= 1 &&
      Number.isSafeInteger(branch) &&
      branch >= 0 &&
      Number.isSafeInteger(seats),
  );
  assert([signature, input].every((v) => /^[a-f0-9]{64}$/.test(v)));
  assert(
    device === 'host'
      ? seat === 0
      : Number.isSafeInteger(seat) && seat > 0 && seat <= seats,
    'Invalid scene identity',
  );
  return keyOf({
    signature,
    input,
    scene,
    label,
    name,
    generation,
    branch,
    revision,
    seats,
    seed,
    device,
    seat,
  });
}
export function validateAppearance(spec, stamp, patch) {
  assert(patch && typeof patch === 'object' && !Array.isArray(patch));
  assert.deepEqual(Object.keys(patch).sort(), ['stamp', 'values', 'version']);
  assert(
    patch.version === 2 && patch.stamp === stamp,
    'Wrong scene, input, role or revision',
  );
  const values = patch.values;
  assert(
    Array.isArray(values) && values.length === spec.fields.length,
    'Wrong field count',
  );
  const changes = {};
  const clean = spec.fields.map((f, i) => {
    const n = values[i],
      steps = (n - f.min) / f.step;
    assert(
      Number.isFinite(n) &&
        n >= f.min &&
        n <= f.max &&
        Math.abs(steps - Math.round(steps)) < 1e-6,
      'Invalid value for ' + f.label,
    );
    const value = Number(n.toFixed(4));
    if (f.name && value !== f.start) changes[f.name] = String(value) + f.unit;
    return value;
  });
  if (
    spec.curve &&
    spec.curve.indices.some((i) => clean[i] !== spec.fields[i].start)
  )
    changes[spec.curve.name] =
      'cubic-bezier(' +
      spec.curve.indices.map((i) => clean[i]).join(', ') +
      ')';
  return changes;
}
export function sceneSize(device, width, height) {
  assert(
    devices.includes(device) &&
      Number.isSafeInteger(width) &&
      Number.isSafeInteger(height),
  );
  const phone = device === 'phone';
  assert(
    width >= (phone ? 320 : 640) &&
      width <= (phone ? 640 : 3840) &&
      height >= (phone ? 568 : 336) &&
      height <= (phone ? 1200 : 2160),
  );
  assert(!phone || height >= width, 'Phone gameplay is portrait only');
  return { width, height };
}
