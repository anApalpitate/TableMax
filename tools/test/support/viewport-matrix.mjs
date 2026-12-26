import assert from 'node:assert/strict';

// Only the sizes the two original bidding verifiers actually visited. The
// 712-wide regression came from a different fixture, not the old bidding run.
const original = {
  'modern-art': {
    phone: ['320x568', '390x660', '390x844'],
    host: [
      '1920x1080',
      '2560x1440',
      '3840x2160',
      '2560x1600',
      '3440x1440',
      '1280x720',
    ],
    desktop: ['1920x1080', '3840x2160', '1280x720'],
  },
  ra: {
    phone: ['320x568', '390x660', '390x844'],
    host: [
      '960x540',
      '1920x1080',
      '2560x1600',
      '3440x1440',
      '3840x2160',
      '1280x720',
    ],
    // The desktop pass and forced-bid screenshot already covered this role.
    desktop: ['1280x720'],
  },
};
const daily = {
  phone: ['320x568', '390x844'],
  host: ['1920x1080', '1280x720'],
  desktop: ['1920x1080', '1280x720'],
};
const extras = {
  '390x660': ['short-phone-panel', 'phone'],
  '712x336': ['compact-player-clip', 'desktop'],
  '844x390': ['compact-player-clip', 'desktop'],
  '960x540': ['compact-table', 'host'],
  '2560x1440': ['scale', 'host'],
  '2560x1600': ['aspect-16-10', 'host'],
  '3440x1440': ['ultrawide', 'host'],
  '3840x2160': ['4k', 'host', 'desktop'],
};
const kinds = {
  '320x568': ['narrow', 'narrow-touch'],
  '390x844': ['full', 'phone-play'],
  '1280x720': ['full', 'desktop-play'],
  '1920x1080': ['composition', 'layout-reference'],
};
const size = ({ width, height }) => width + 'x' + height;
export const checkKey = (item) => item.device + ':' + size(item);
export const phoneTable = Object.freeze({ width: 844, height: 390 });
export const phoneBox = Object.freeze({ width: 390, height: 844 });

export function selectViewportMatrix({ game, ...options }) {
  assert.ok(Object.hasOwn(original, game), 'Unknown bidding game');
  return buildViewportMatrix(original[game], {
    landscapeTable: true,
    ...options,
  });
}

// Game-owned fixtures can use the same current sizes without inheriting the
// historical bidding menu or creating their own copy of the device matrix.
export function sceneViewports(options = {}) {
  return buildViewportMatrix(null, options).checks;
}

function buildViewportMatrix(
  legacy,
  { mode = 'core', risks = [], boundary = [], landscapeTable = false },
) {
  assert.ok(['legacy', 'core', 'risk'].includes(mode), 'Unknown matrix');
  assert.ok(mode !== 'legacy' || legacy, 'No previous menu for this fixture');
  assert.ok(Array.isArray(risks) && Array.isArray(boundary));
  assert.equal(new Set(risks).size, risks.length, 'Duplicate viewport risk');
  assert.equal(
    new Set(boundary).size,
    boundary.length,
    'Duplicate explicit boundary',
  );
  assert.ok(
    mode !== 'legacy' || (!risks.length && !boundary.length),
    'Legacy selection is frozen',
  );
  const checks = [];
  function add(device, dimensions, kind, reason) {
    assert.ok(Object.hasOwn(daily, device), 'Unknown role');
    assert.match(dimensions, /^[1-9]\d*x[1-9]\d*$/);
    let [width, height] = dimensions.split('x').map(Number);
    assert.ok(
      Number.isSafeInteger(width) && Number.isSafeInteger(height),
      'Invalid viewport',
    );
    if (device === 'phone') {
      // Retain historical menu IDs but bind evidence to the viewport in use.
      if (landscapeTable) {
        if (kind === 'rotation') {
          ({ width, height } = phoneBox);
          reason = 'portrait-guard-and-restore';
        } else if (width < height) [width, height] = [height, width];
      } else if (width > height) {
        assert.equal(
          kind,
          'rotation',
          'This fixture has no landscape player frame',
        );
      }
    }
    const row = { device, width, height, kind, reason };
    const existing = checks.find((c) => checkKey(c) === checkKey(row));
    if (!existing) checks.push(row);
    else if (existing.reason !== reason)
      existing.reasons = [
        ...new Set([existing.reason, ...(existing.reasons ?? []), reason]),
      ];
  }
  for (const [device, sizes] of Object.entries(
    mode === 'legacy' ? legacy : daily,
  )) {
    for (const key of sizes)
      add(device, key, ...(kinds[key] ?? ['risk', extras[key][0]]));
  }
  add('phone', '844x390', 'rotation', 'guard-and-restore');
  if (risks.includes('all')) assert.equal(risks.length, 1, 'Use all or a list');
  const selected =
    risks.includes('all') ||
    (!risks.length && mode === 'risk' && !boundary.length)
      ? Object.keys(extras)
      : risks;
  for (const key of selected) {
    assert.ok(Object.hasOwn(extras, key), 'Unknown viewport risk: ' + key);
    const [reason, ...devices] = extras[key];
    for (const device of devices) add(device, key, 'risk', reason);
  }
  for (const item of boundary) {
    assert.match(item, /^(host|desktop|phone):\d+x\d+$/);
    const [device, dimensions] = item.split(':');
    add(device, dimensions, 'risk', 'explicit-boundary');
  }
  return { mode: risks.length || boundary.length ? 'risk' : mode, checks };
}

export function parseViewportOptions(game, args) {
  const values = new Map();
  for (const arg of args) {
    const match = /^--(matrix|risk|boundary|order|probe)=(.+)$/.exec(arg);
    assert.ok(
      match && !values.has(match[1]),
      'Unknown or duplicate viewport option: ' + arg,
    );
    values.set(match[1], match[2]);
  }
  const mode = values.get('matrix') ?? 'core';
  if (mode === 'compare') {
    assert.ok(
      !values.has('risk') && !values.has('boundary') && !values.has('probe'),
      'Compare always replays the same three menus',
    );
    const order = values.get('order') ?? 'legacy-first';
    assert.ok(
      ['legacy-first', 'core-first'].includes(order),
      'Unknown comparison order',
    );
    const modes =
      order === 'core-first'
        ? ['core', 'legacy', 'risk']
        : ['legacy', 'core', 'risk'];
    return modes.map((mode) => selectViewportMatrix({ game, mode }));
  }
  assert.ok(!values.has('order'), 'Order only applies to compare');
  const menu = selectViewportMatrix({
    game,
    mode,
    risks: values.get('risk')?.split(','),
    boundary: values.get('boundary')?.split(','),
  });
  if (values.has('probe')) {
    assert(mode !== 'legacy', 'Historical checks are fixed');
    const match = /^(width|height):([1-9]\d{2,3})x([1-9]\d{2,3})$/.exec(
      values.get('probe'),
    );
    assert(match, 'Expected width:960x650 or height:1000x580');
    const [, axis, w, h] = match;
    assert(
      +w >= 640 && +w <= 2880 && +h >= 320 && +h <= 1800,
      'Unsupported game viewport',
    );
    menu.probe = { axis, width: +w, height: +h };
    menu.mode = 'risk';
  }
  return [menu];
}

// The shared projection fixture has no outer PlayerFrame. It measures net
// component viewports; orientation must go through the dedicated frame test.
export function selectLayoutCases(keys, only = []) {
  assert.ok(
    keys.length && new Set(keys).size === keys.length,
    'Expected unique layout scenes',
  );
  assert.equal(new Set(only).size, only.length, 'Duplicate layout case');
  const { checks } = buildViewportMatrix(null, { mode: 'risk' });
  const cases = [];
  for (const key of keys) {
    for (const item of checks) {
      if (item.kind === 'rotation') continue;
      const { device, width, height, kind, reason } = item;
      const role = device === 'host' ? 'host' : 'player';
      // Keep historical IDs. Spell out compact desktop sizes to avoid
      // confusing them with a rotated phone or a different frame size.
      const suffix =
        device === 'desktop' && width < 1280
          ? 'desktop-' + size(item)
          : role +
            '-' +
            (width === 2560 || (width === 390 && height !== 844)
              ? size(item)
              : width);
      const id = key + '-' + suffix;
      if (kind === 'full' || only.includes(id))
        cases.push({
          id,
          kind: 'game',
          key,
          role,
          device,
          width,
          height,
          selection: kind,
          reason,
        });
    }
  }
  assert.equal(
    new Set(cases.map((item) => item.id)).size,
    cases.length,
    'Duplicate role/size identifier',
  );
  assert.ok(
    only.every((id) => cases.some((item) => item.id === id)),
    'Unknown layout role or size',
  );
  // Preserve the established host, portrait, desktop order per scene.
  return cases.sort(
    (a, b) =>
      keys.indexOf(a.key) - keys.indexOf(b.key) ||
      Number(b.device === 'host') - Number(a.device === 'host'),
  );
}

// A branch describes a rendered layout, never a nominal width. Pixel sizes
// stay in the evidence next to the signature for review and comparisons.
export function layoutBranch({ device, display, structure }) {
  return JSON.stringify([device, display, structure]);
}
export function summarizeViewports(rows) {
  const keys = rows.map((row) => row.scene + ':' + checkKey(row));
  assert.equal(
    new Set(keys).size,
    rows.length,
    'Duplicate scene and role viewport',
  );
  const full = rows.filter((r) => r.kind === 'full');
  const branches = [...new Set(rows.map((r) => r.branch))];
  const summary = {
    combinations: rows.length,
    sizes: [...new Set(rows.map(size))],
    fullSizes: [...new Set(full.map(size))],
    branchCount: branches.length,
    branches,
    scenes: {},
  };
  for (const scene of new Set(rows.map((r) => r.scene))) {
    const selected = rows.filter((r) => r.scene === scene);
    summary.scenes[scene] = {
      combinations: selected.length,
      sizes: [...new Set(selected.map(size))],
      branchCount: new Set(selected.map((r) => r.branch)).size,
      elapsedMs: selected.reduce((sum, r) => sum + r.elapsedMs, 0),
    };
  }
  return summary;
}

export function compareCoverage({ legacy, core, risk }) {
  const source = legacy.rows;
  const toEntry = (r) => ({
    scene: r.scene,
    check: checkKey(r),
    branch: r.branch,
  });
  const sameBranch = (a, b) =>
    a.scene === b.scene && a.device === b.device && a.branch === b.branch;
  const matches = (row, rows) => rows.some((other) => sameBranch(row, other));
  const omitted = source.filter((r) => !matches(r, core.rows));
  const missing = omitted.filter((r) => !matches(r, risk.rows));
  const missingChecks = source.filter(
    (r) =>
      !risk.rows.some((t) => sameBranch(r, t) && checkKey(r) === checkKey(t)),
  );
  // An older suite may never have visited some independent risk branches.
  // Keep them visible even when every legacy row has a core equivalent.
  const extra = risk.rows.filter((row) => !matches(row, core.rows));
  const riskOnlyBranches = extra
    .filter((row, index) => !matches(row, extra.slice(0, index)))
    .map((row) => ({
      scene: row.scene,
      branch: row.branch,
      checks: extra.filter((other) => sameBranch(row, other)).map(checkKey),
    }));
  return {
    combinationsSaved: source.length - core.rows.length,
    completeMsSaved: legacy.elapsedMs - core.elapsedMs,
    needsRisk: omitted.map(toEntry),
    riskOnlyBranches,
    missingBranches: missing.map(toEntry),
    missingChecks: missingChecks.map(toEntry),
  };
}
const rectangle = (r) => {
  assert.ok(
    r &&
      ['x', 'y', 'width', 'height'].every((k) => Number.isFinite(r[k])) &&
      r.width >= 0 &&
      r.height >= 0,
    'Invalid rectangle',
  );
  return { ...r, right: r.x + r.width, bottom: r.y + r.height };
};
function intersects(left, right) {
  const a = rectangle(left),
    b = rectangle(right);
  return (
    Math.min(a.right, b.right) > Math.max(a.x, b.x) &&
    Math.min(a.bottom, b.bottom) > Math.max(a.y, b.y)
  );
}
export function assertViewport({
  width,
  height,
  scrollWidth,
  allowVerticalScroll = false,
  lot,
  clip,
  panel,
  orb,
  targets = [],
  coveredControls = [],
}) {
  if (scrollWidth !== undefined)
    assert.ok(scrollWidth <= width + 1, 'Horizontal overflow');
  assert.deepEqual(coveredControls, [], 'Covered controls');
  if (orb)
    assert.ok(
      !targets.some((r) => intersects(orb, r)),
      'Floating control overlaps a target',
    );
  if (lot !== undefined) {
    const lots = (Array.isArray(lot) ? lot : [lot]).map(rectangle);
    if (panel)
      assert.ok(
        !lots.some((r) => intersects(panel, r)),
        'Bid panel covers the lot',
      );
    if (clip || width !== undefined) {
      const frame = rectangle(clip ?? { x: 0, y: 0, width, height });
      assert.ok(
        lots.some(
          (r) =>
            r.width > 0 &&
            r.height > 0 &&
            r.x >= frame.x - 1 &&
            r.right <= frame.right + 1 &&
            ((!clip && allowVerticalScroll) ||
              (r.y >= frame.y - 1 && r.bottom <= frame.bottom + 1)),
        ),
        'No complete visible lot',
      );
    }
  }
}
export function assertRotation({
  guardOpen,
  inert,
  blocked,
  restored,
  before,
  after,
  submissionsBefore,
  submissionsAfter,
}) {
  assert.ok(
    guardOpen && inert && blocked && restored,
    'Phone guard or recovery failed',
  );
  assert.ok(
    before !== undefined && after !== undefined,
    'Missing draft observations',
  );
  assert.deepEqual(after, before, 'Rotation lost a draft');
  assert.ok(
    Number.isSafeInteger(submissionsBefore) && submissionsBefore >= 0,
    'Missing submission count',
  );
  assert.equal(
    submissionsAfter,
    submissionsBefore,
    'Unexpected submission during rotation',
  );
}
export function assertDraft({ before, after, min, expectedMin, disabled }) {
  assert.ok(
    typeof before === 'string' &&
      Number.isFinite(expectedMin) &&
      Number(before) < expectedMin,
  );
  assert.equal(after, before, 'Stale draft was replaced');
  assert.equal(min, expectedMin, 'Minimum bid not refreshed');
  assert.equal(disabled, true, 'Stale draft can submit');
}
export function assertStable(before, after, tolerance = 1) {
  const keys = ['x', 'y', 'width', 'height'].filter(
    (k) => Object.hasOwn(before, k) || Object.hasOwn(after, k),
  );
  assert.ok(keys.length);
  for (const key of keys)
    assert.ok(
      Math.abs(before[key] - after[key]) <= tolerance,
      'Lot moved: ' + key,
    );
}

// Seek in the embedded document, not the browser window. Correct both axes
// from actual measurements; stop on caps, discontinuities or repeated sizes.
export async function seekBoundary(probe, measure, trace) {
  const { axis, width, height } = probe;
  const found = [];
  for (const side of [-1, 0, 1]) {
    const desired = { width, height };
    desired[axis] += side;
    let outer = { ...desired };
    const visited = new Set();
    for (let n = 0; n < 6; n++) {
      const key = size(outer);
      if (
        visited.has(key) ||
        outer.width < 320 ||
        outer.width > 3840 ||
        outer.height < 300 ||
        outer.height > 2160
      )
        break;
      visited.add(key);
      const net = await measure(outer);
      trace.push({ side, desired, outer, net });
      if (
        net.width === desired.width &&
        net.height === desired.height &&
        net.display === 'wide'
      ) {
        found.push({
          device: 'desktop',
          ...outer,
          kind: 'risk',
          reason: 'document-' + axis,
          desired,
          side,
        });
        break;
      }
      outer = {
        width: outer.width + desired.width - net.width,
        height: outer.height + desired.height - net.height,
      };
    }
    assert(
      found.at(-1)?.side === side,
      'Uncovered game boundary ' + size(desired),
    );
  }
  return found;
}
