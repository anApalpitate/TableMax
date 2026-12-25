import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../../shared/workspace-root.mjs';
import { registeredScenes, gameIds } from '../runner/scopes.mjs';
import { digest, keyOf, localFile } from '../runner/evidence.mjs';

const roleNames = ['desktop', 'host', 'phone'];
const slug = /^[a-z][a-z0-9-]{0,69}$/;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const sha = /^[a-f0-9]{64}$/;
const sum = (list, pick) => list.reduce((n, x) => n + pick(x), 0);
const finite = (v) => Number.isFinite(v) && v >= 0;
const read = (root, p) => readFileSync(localFile(root, p));
const parse = (root, p) => JSON.parse(read(root, p));
const pathOf = (root, p) => relative(root, p).replaceAll('\\', '/');

// The ledger binds the exact process invocation. The source table additionally
// records dynamically loaded inputs and the hash of every rendered image.
export function verifySceneReceipt(selection, item, exec, entry, task, strict) {
  assert(
    selection.status === 'passed' &&
      selection.decision === 'execute' &&
      selection.complete === true,
    'A new completed run is required',
  );
  assert.equal(item.id, selection.id);
  assert.equal(item.runtime, 'node');
  assert.deepEqual(item.nodeArgs, ['--import=tsx']);
  assert.equal(item.script, entry.script);
  const [folder, run, ...args] = item.args;
  assert.equal(folder, task);
  assert.match(run, slug);
  assert(
    exec.status === 'passed' && exec.complete === true && exec.code === 0,
    'Failed or incomplete case',
  );
  assert.equal(selection.fingerprint, item.binding.key);
  assert.equal(
    keyOf(exec.binding),
    selection.fingerprint,
    'Wrong execution fingerprint',
  );
  assert.deepEqual(exec.binding.command, {
    runtime: 'node',
    nodeArgs: item.nodeArgs,
    script: item.script,
    args: item.args,
  });
  if (strict)
    assert.deepEqual(
      args,
      ['--joint', ...entry.jointArgs],
      'Partial scene arguments',
    );
  const flags = args[0] === '--joint' ? args.slice(1) : args;
  const area = flags.length ? 'matrix' : 'ui';
  const base = 'artifacts/maintenance/' + task + '/' + area + '/' + run + '/';
  return { run, area, base };
}
export function verifySceneShot(report, shot, strict) {
  assert.match(shot.name, /^[a-z0-9][a-zA-Z0-9_.-]+\.png$/);
  assert(roleNames.includes(shot.device), 'Unrecognized viewer');
  const f = report.audit.fixtures.find((f) => f.scene === shot.scene);
  assert(
    f && Number.isInteger(f.seats) && f.seats > 0 && f.seats <= 12,
    'Unknown fixture',
  );
  assert(
    shot.name.startsWith(shot.scene + '-' + shot.device + '-' + shot.label),
    'Wrong scene or role',
  );
  const client = report.audit.clients[shot.clientNumber - 1];
  assert(
    client && client.device === shot.device && client.scene === shot.scene,
    'Wrong session',
  );
  if (strict) {
    assert.equal(client.seat, shot.seat, 'Wrong seat');
    assert(
      shot.device === 'host'
        ? shot.seat === 0
        : Number.isInteger(shot.seat) && shot.seat > 0 && shot.seat <= f.seats,
      'Invalid seat',
    );
    assert(
      Number.isInteger(shot.generation) &&
        shot.generation >= 1 &&
        Number.isInteger(shot.branch) &&
        shot.branch >= 0,
      'Missing instance or branch',
    );
    assert(gameIds.includes(shot.game), 'Unregistered game');
    if (!f.lobby) assert.equal(shot.game, f.game);
  }
  assert(Number.isSafeInteger(shot.revision) && shot.revision >= 0);
  const o = shot.observation;
  assert(
    o?.viewport?.length === 2 && o.viewport.every((n) => n > 0) && o.dpr > 0,
    'Missing actual viewport',
  );
  assert(
    ['clicks', 'keys', 'pointers', 'scrolls', 'cancels'].every(
      (k) =>
        Number.isSafeInteger(o.interactions?.[k]) && o.interactions[k] >= 0,
    ),
  );
  return f;
}
export function peerReason(a, b) {
  // Prior reports may establish the same *test camera* without a seat
  // number. Never infer missing identity fields from the current client.
  for (const field of [
    'check',
    'scene',
    'device',
    'name',
    'seats',
    'seed',
    'revision',
    'clientNumber',
    'width',
    'height',
    'dpr',
    'zoom',
  ]) {
    if (a[field] !== b[field]) return field;
  }
  if (!a.net.every((v, i) => v === b.net[i])) return 'net';
  for (const field of ['game', 'seat', 'branch', 'generation']) {
    if (
      a[field] !== undefined &&
      b[field] !== undefined &&
      a[field] !== b[field]
    )
      return field;
  }
  return null;
}
export function verifyImage(bytes, record) {
  assert.equal(
    bytes.subarray(0, 8).toString('hex'),
    '89504e470d0a1a0a',
    'PNG required',
  );
  assert.equal(bytes.readUInt32BE(16), record.width, 'Wrong image width');
  assert.equal(bytes.readUInt32BE(20), record.height, 'Wrong image height');
  assert.equal(bytes.length, record.bytes, 'Wrong byte count');
  assert.equal(digest(bytes), record.sha256, 'Image digest mismatch');
}
function verifyBundle(root, task, web) {
  assert.match(web.signature, sha);
  const folder = localFile(root, 'tmp/' + task + '/web-' + web.signature);
  const index = [];
  let total = 0;
  function visit(base) {
    for (const entry of readdirSync(base, { withFileTypes: true })) {
      const path = resolve(base, entry.name);
      assert(!entry.isSymbolicLink(), 'Linked web output');
      if (entry.isDirectory()) visit(path);
      else {
        assert(entry.isFile());
        const file = pathOf(folder, path);
        const bytes = read(folder, file);
        index.push([file, digest(bytes)]);
        total += bytes.length;
      }
    }
  }
  visit(folder);
  index.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  assert.equal(total, web.bytes);
  assert.equal(index.length, web.members);
  assert.equal(
    digest(JSON.stringify(index)),
    web.signature,
    'Wrong web inventory',
  );
}
export function readSceneRun(root, task, runId, strict = true) {
  assert.match(task, slug);
  assert.match(runId, uuid);
  const home = 'artifacts/maintenance/test-history/runs/' + runId + '/';
  const ledger = parse(root, home + 'results.json');
  const prepared = parse(root, home + 'prepared.json');
  assert(
    ledger.runId === runId &&
      ledger.run.id === runId &&
      ledger.run.state === 'passed' &&
      !ledger.failures,
    'Not a passing ledger',
  );
  assert(
    ledger.version === 2 &&
      ledger.executed > 0 &&
      !ledger.reused &&
      !ledger.unexecuted.length,
  );
  assert.equal(prepared.tests.length, ledger.executed);
  assert.equal(ledger.executed, ledger.selections.length);
  const registry = registeredScenes();
  const cases = [],
    shots = [],
    inputs = new Map(),
    records = new Set();
  let web, client, head;
  for (const selection of ledger.selections) {
    const item = prepared.tests.find((t) => t.id === selection.id);
    const entry = registry.find((s) => s.script === item?.script);
    assert(
      entry && !cases.some((x) => x.id === entry.id),
      'Duplicate or unregistered scene',
    );
    const relativePath = pathOf(root, selection.evidencePath);
    assert(
      relativePath.startsWith(home) &&
        /^\d+\/execution\.json$/.test(relativePath.slice(home.length)),
      'Missing execution record',
    );
    const execution = parse(root, relativePath);
    const { run, area, base } = verifySceneReceipt(
      selection,
      item,
      execution,
      entry,
      task,
      strict,
    );
    const verified = new Map();
    for (const file of [
      'report.json',
      'inputs.json',
      'screenshot-index.json',
    ]) {
      const bytes = read(root, base + file),
        hash = digest(bytes);
      if (strict) {
        assert(
          execution.binding.evidenceRequirements.files.includes(base + file),
          'Undeclared scene output',
        );
        assert(
          execution.artifacts.some(
            (a) =>
              a.path === base + file &&
              a.bytes === bytes.length &&
              a.sha256 === hash,
          ),
          'Unbound or stale scene output ' + base + file,
        );
      }
      verified.set(file, { hash, content: JSON.parse(bytes) });
    }
    const r = verified.get('report.json').content;
    assert(
      r.result === 'passed' &&
        r.errors.length === 0 &&
        r.task === task &&
        r.id === run &&
        r.captures.length,
      'Unfinished report ' + run,
    );
    if (strict)
      assert(
        r.joint && r.audit?.version === 2 && !r.review,
        'Expected a joint source report',
      );
    assert.equal(verified.get('inputs.json').hash, r.inputSha256);
    for (const [path, hash] of Object.entries(
      verified.get('inputs.json').content,
    )) {
      assert.match(hash, sha);
      if (inputs.has(path))
        assert.equal(inputs.get(path), hash, 'Mixed source: ' + path);
      else inputs.set(path, hash);
    }
    const engine = [r.node, r.browser];
    if (!web) {
      web = {
        signature: r.web.signature,
        bytes: r.web.bytes,
        members: r.web.members,
      };
      head = r.head;
      client = engine;
    }
    assert.deepEqual(engine, client, 'Mixed runtime');
    assert.equal(r.head, head, 'Mixed commits');
    assert.deepEqual(
      {
        signature: r.web.signature,
        bytes: r.web.bytes,
        members: r.web.members,
      },
      web,
      'Mixed web outputs',
    );
    const { fixtures, buildMs, runMs, screenshotMs, pngBytes, clients } =
      r.audit;
    assert(
      [
        buildMs,
        runMs,
        screenshotMs,
        pngBytes,
        r.web.written,
        ...clients.map((c) => c.sessionReadyMs),
      ].every(finite),
      'Incomplete timing observations',
    );
    const index = verified.get('screenshot-index.json').content;
    const images = new Map();
    for (const img of index.records) {
      assert.match(img.path, /^[a-zA-Z0-9][a-zA-Z0-9_.-]+\.png$/);
      const bytes = read(root, base + img.path);
      verifyImage(bytes, img);
      assert(
        !images.has(img.requested),
        'Duplicate screenshot ' + img.requested,
      );
      images.set(img.requested, img);
    }
    const roles = new Set();
    let total = 0;
    for (const shot of r.captures) {
      const f = verifySceneShot(r, shot, strict);
      const img = images.get(shot.name);
      const path = base + shot.name;
      assert(
        img && img.path === shot.name && !records.has(path),
        'Missing or repeated image ' + path,
      );
      records.add(path);
      assert.equal(shot.sha256, img.sha256, path);
      assert.deepEqual(
        [shot.viewport.width, shot.viewport.height],
        [img.width, img.height],
      );
      total += img.bytes;
      const o = shot.observation;
      roles.add(shot.device);
      shots.push({
        check: entry.id,
        run,
        area,
        path,
        name: shot.name,
        scene: shot.scene,
        label: shot.label,
        device: shot.device,
        game: shot.game,
        seat: shot.seat,
        clientNumber: shot.clientNumber,
        seed: f.seed,
        seats: f.seats,
        generation: shot.generation,
        branch: shot.branch,
        revision: shot.revision,
        width: img.width,
        height: img.height,
        net: o.viewport,
        dpr: o.dpr,
        zoom: o.zoom,
        sha256: img.sha256,
        bytes: img.bytes,
        counts: o.counts,
        interactions: o.interactions,
      });
    }
    assert.equal(total, pngBytes, 'Unexpected capture bytes');
    const devices = [...roles].sort();
    cases.push({
      id: entry.id,
      run,
      area,
      game: r.game,
      devices,
      fixtures,
      report: base + 'report.json',
      sha256: verified.get('report.json').hash,
      input: r.inputSha256,
      screens: r.captures.length,
      images: images.size,
      bytes: total,
      written: r.web.written,
      buildMs,
      runMs,
      screenshotMs,
      elapsedMs: selection.durationMs,
      sessions: clients.map((c) => ({
        scene: c.scene,
        device: c.device,
        seat: c.seat,
        readyMs: c.sessionReadyMs,
      })),
    });
  }
  if (strict) {
    assert.deepEqual(
      cases.map((c) => c.id).sort(),
      registry.map((e) => e.id).sort(),
      'Joint review requires every registered scene',
    );
    for (const game of [...gameIds, 'catalog']) {
      const roles = new Set(
        cases.filter((row) => row.game === game).flatMap((c) => c.devices),
      );
      assert.deepEqual(
        [...roles].sort(),
        roleNames,
        'Missing role for ' + game,
      );
    }
    for (const [path, hash] of inputs) {
      assert(
        /^(?:apps\/(?:web\/(?:index\.html$|src\/)|server\/src\/)|assets\/(?:platform|games)\/|packages\/|games\/|pnpm-lock\.yaml$|tools\/(?:test|dev)\/)/.test(
          path,
        ),
        'Unexpected source ' + path,
      );
      assert.equal(
        digest(read(root, path)),
        hash,
        'Changed candidate input ' + path,
      );
    }
  }
  verifyBundle(root, task, web);
  return {
    id: runId,
    ledger: home + 'results.json',
    ledgerSha: digest(read(root, home + 'results.json')),
    joint: strict,
    head,
    client,
    web,
    sourceCount: inputs.size,
    sourceSha: keyOf(Object.fromEntries(inputs)),
    totals: {
      checks: cases.length,
      screens: shots.length,
      images: sum(cases, (c) => c.images),
      sessions: sum(cases, (c) => c.sessions.length),
      bytes: sum(cases, (c) => c.bytes),
      buildMs: sum(cases, (c) => c.buildMs),
      screenshotMs: sum(cases, (c) => c.screenshotMs),
      runMs: sum(cases, (c) => c.runMs),
      written: sum(cases, (c) => c.written),
      elapsedMs: Date.parse(ledger.finishedAt) - Date.parse(ledger.startedAt),
      fingerprintMs: ledger.timings.totalFingerprintMs,
    },
    cases,
    shots,
  };
}
export function compareSceneRuns(before, after) {
  const old = new Map(before.shots.map((s) => [s.check + '|' + s.name, s]));
  const additions = [],
    changed = [],
    paired = [];
  for (const shot of after.shots) {
    const ref = shot.check + '|' + shot.name;
    const origin = old.get(ref);
    if (!origin) {
      additions.push(shot.path);
      continue;
    }
    old.delete(ref);
    const reason = peerReason(origin, shot);
    if (reason) changed.push({ before: origin.path, after: shot.path, reason });
    else
      paired.push({
        before: origin.path,
        after: shot.path,
        seatRecorded: origin.seat !== undefined && shot.seat !== undefined,
        branchRecorded:
          origin.branch !== undefined && shot.branch !== undefined,
        generationRecorded:
          origin.generation !== undefined && shot.generation !== undefined,
      });
  }
  const byCheck = after.cases.map((c) => {
    const prev = before.cases.find((p) => p.id === c.id);
    return {
      check: c.id,
      previous: prev?.run,
      current: c.run,
      paired: paired.filter((p) => p.after.includes('/' + c.run + '/')).length,
      screens: [prev?.screens, c.screens],
      elapsedMs: [prev?.elapsedMs, c.elapsedMs],
      captureMs: [prev?.screenshotMs, c.screenshotMs],
      pngBytes: [prev?.bytes, c.bytes],
    };
  });
  return {
    paired,
    additions,
    changed,
    missing: [...old.values()].map((s) => s.path),
    byCheck,
  };
}

if (isDirectExecution(import.meta.url)) {
  assertWorkspaceRoot();
  const [task, id, candidate, reference, ...rest] = process.argv.slice(2);
  assert(!rest.length && slug.test(id) && candidate !== reference);
  const root = process.cwd();
  const after = readSceneRun(root, task, candidate);
  const before = reference
    ? readSceneRun(root, task, reference, false)
    : undefined;
  const comparison = before ? compareSceneRuns(before, after) : undefined;
  const output = localFile(
    root,
    'artifacts/maintenance/' + task + '/review/' + id,
  );
  mkdirSync(resolve(output, '..'), { recursive: true });
  mkdirSync(output);
  const summary = {
    version: 1,
    task,
    after,
    before,
    comparison,
    result: 'passed',
    limits:
      'New source checks only. A baseline does not establish fields it never recorded. Input counters are cumulative per document and restart on reload. Screenshot time is part of scene time.',
  };
  writeFileSync(
    resolve(output, 'comparison.json'),
    JSON.stringify(summary, null, 2) + '\n',
    { flag: 'wx' },
  );
  console.log(
    JSON.stringify({
      run: candidate,
      head: after.head,
      web: after.web,
      ...after.totals,
      paired: comparison?.paired.length,
      added: comparison?.additions.length,
      unpaired: comparison?.changed.length,
      missing: comparison?.missing.length,
    }),
  );
}
