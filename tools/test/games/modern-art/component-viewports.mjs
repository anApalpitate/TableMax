import assert from 'node:assert/strict';
import { selectViewportMatrix } from '../../support/viewport-matrix.mjs';

// These fixtures only render a subset of the live bidding surfaces. Keep
// historical replay local: the two menus did not visit the same sizes.
export function componentViewports({
  args,
  device,
  legacy,
  additional = [],
  targeted = false,
}) {
  const options = new Map();
  for (const item of args.filter((value) =>
    /^--(?:matrix|risk|boundary)(?:=|$)/.test(value),
  )) {
    const parsed = /^--(matrix|risk)=(.+)$/.exec(item);
    assert.ok(
      parsed && !options.has(parsed[1]),
      'Unsupported or duplicate fixture option: ' + item,
    );
    options.set(parsed[1], parsed[2]);
  }
  assert.ok(
    !targeted || !options.size,
    'Choose an exact subset or a viewport matrix',
  );
  const mode = options.get('matrix') ?? 'core';
  const risks = options.get('risk')?.split(',') ?? [];
  assert.ok(
    ['legacy', 'core', 'risk'].includes(mode),
    'Unknown fixture matrix',
  );
  assert.equal(new Set(risks).size, risks.length, 'Duplicate fixture risk');
  const supported = [...legacy, ...additional];
  const keys = supported.map(([w, h]) => w + 'x' + h);
  if (targeted) return { mode: 'targeted', sizes: supported };
  if (mode === 'legacy') {
    assert.equal(risks.length, 0, 'Legacy selection is frozen');
    return { mode, sizes: legacy };
  }
  const { checks, mode: selection } = selectViewportMatrix({
    landscapeTable: false,
    game: 'modern-art',
    mode,
    risks,
  });
  for (const key of risks) {
    if (key === 'all') continue;
    assert.ok(
      keys.includes(key) &&
        checks.some(
          (c) =>
            c.device === device &&
            c.kind === 'risk' &&
            c.width + 'x' + c.height === key,
        ),
      'Unsupported fixture risk: ' + key,
    );
  }
  const sizes = supported.filter(([width, height]) =>
    checks.some(
      (c) => c.device === device && c.width === width && c.height === height,
    ),
  );
  assert.ok(sizes.length, 'Empty fixture matrix');
  return { mode: selection, sizes };
}

export function targetedSizes(text, supported) {
  const sizes = text.split(',').map((key) => {
    const known = supported.find(
      ([width, height]) => key === width + 'x' + height,
    );
    assert.ok(known, 'Unsupported requested size: ' + key);
    return known;
  });
  assert.equal(new Set(sizes).size, sizes.length, 'Duplicate exact size');
  return sizes;
}
