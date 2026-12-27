import {
  lstatSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
} from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { members, safe, taskPaths, snapshot } from './task-outputs.mjs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
// Match the reviewed-file guard before reading any temporary file bytes.
const identityPath =
  /(?:^|\/)(?:credentials|private-keys|secrets\.json|credentials\.json|local state|(?:cookies|login data|\.env)[^/]*)(?:\/|$)|\.(?:key|pem|pfx|p12)$/i;

// On Windows a Global device junction can look like a plain directory to
// Node 22. Check identity before enumerating a directory or reading a file.
const redirected = (path) =>
  process.platform === 'win32' &&
  relative(path, realpathSync.native(path)) !== '';

export function fixtureTarget(path) {
  if (lstatSync(path).isSymbolicLink()) return readlinkSync(path);
  if (!redirected(path)) throw new Error('Expected a junction');
  // Check the direct target as well: a chain ending at the expected path
  // is not the declared single local junction.
  const target = execFileSync(
    'pwsh.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      '$j=Get-Item -LiteralPath $env:TABLEMAX_FIXTURE_LINK -Force -ErrorAction Stop; if ($j.LinkType -ne "Junction") {exit 1}; [Console]::Write($j.LinkTarget)',
    ],
    {
      env: { ...process.env, TABLEMAX_FIXTURE_LINK: path },
      windowsHide: true,
      encoding: 'utf8',
      timeout: 10000,
    },
  );
  if (!/^Global\\[A-Za-z]:\\/i.test(target))
    throw new Error('Unexpected junction target');
  return target.slice(7);
}
const inside = (root, path) => {
  const local = relative(root, path);
  return !isAbsolute(local) && local !== '..' && !local.startsWith('..' + sep);
};

// A second, explicitly authorized cleanup may retire the original unclaimed
// test outputs after handoff. Never rewrite the first receipt or infer a
// retirement from an empty directory. Only a later sealed record can attest
// to the entire set. Retained assets are always checked independently.
function laterRetirement(root, file, task, receipt, consumed) {
  const pointer = task.control + '/retired-by.txt';
  if (!lstatSync(safe(root, pointer), { throwIfNoEntry: false })) return;
  const id = file(pointer).toString().trim();
  const later = taskPaths(id);
  const summary = JSON.parse(file(later.control + '/summary.json'));
  const seal = JSON.parse(file(later.control + '/consumed.json'));
  const path = later.output + '/cleanup-receipt.json';
  const proof = file(path);
  if (
    id === task.id ||
    summary.version !== 1 ||
    summary.taskId !== id ||
    summary.status !== 'closed' ||
    summary.capability !== 'history-only' ||
    seal.digest !== summary.digest ||
    seal.summaryHash !== sha256(JSON.stringify(summary)) ||
    !summary.retained.some((f) => f.path === path && f.sha256 === sha256(proof))
  )
    throw new Error('Missing or changed cleanup receipt');
  const record = JSON.parse(proof);
  const matches = record.released?.filter((r) => r.taskId === task.id);
  const released = matches?.[0];
  if (
    record.version !== 1 ||
    record.taskId !== id ||
    record.status !== 'removed' ||
    matches?.length !== 1 ||
    !/^[a-f0-9]{64}$/.test(record.manifestSha256) ||
    !(Date.parse(record.finished) > Date.parse(receipt.finished)) ||
    !(Date.parse(record.finished) >= Date.parse(summary.started)) ||
    !(Date.parse(record.finished) <= Date.parse(summary.finished)) ||
    !consumed.summaryHash ||
    released?.summaryHash !== consumed.summaryHash ||
    !receipt.unknown.length ||
    released.count !== receipt.unknown.length ||
    released.bytes !== receipt.unknownBytes ||
    released.pathsHash !== sha256(JSON.stringify(receipt.unknown)) ||
    !receipt.unknown.every(
      (p) =>
        p.startsWith(task.work + '/') || p.startsWith(task.output + '/ui/'),
    )
  )
    throw new Error('Cleanup does not match the original residual files');
  return { taskId: id, count: released.count, bytes: released.bytes };
}

// Read-only structural checks. This does not execute HTML, cleanup, or product code.
export function auditTaskDelivery(root, delivery) {
  root = resolve(root);
  const failures = [];
  const checked = new Set();
  let retirement;
  const fail = (reason) => failures.push({ reason });
  function file(path) {
    if (
      typeof path !== 'string' ||
      !path ||
      isAbsolute(path) ||
      /[\\:*?]/.test(path) ||
      path.split('/').some((part) => ['', '.', '..', '.git'].includes(part))
    )
      throw new Error('Invalid workspace file: ' + path);
    const absolute = resolve(root, path);
    if (!inside(root, absolute)) throw new Error('Path escapes workspace');
    for (let cursor = absolute; cursor !== root; cursor = dirname(cursor)) {
      if (lstatSync(cursor).isSymbolicLink())
        throw new Error('Linked path is not accepted: ' + path);
    }
    if (redirected(absolute) || !lstatSync(absolute).isFile())
      throw new Error('Not a regular file: ' + path);
    checked.add(path);
    return readFileSync(absolute);
  }
  function protect(action) {
    try {
      action();
    } catch (error) {
      fail(error.message);
    }
  }
  const id = delivery?.taskId;
  if (
    delivery?.version !== 1 ||
    !/^[a-z0-9][a-z0-9-]{0,80}$/.test(id ?? '') ||
    !['visual-change', 'change', 'analysis'].includes(delivery.type)
  )
    return {
      failed: true,
      failures: [{ reason: 'Invalid delivery identity' }],
    };
  const temporaryRoot = 'tmp/' + id;
  const temporary = delivery.temporary;
  if (temporary?.summary) {
    protect(() => {
      const task = taskPaths(id);
      if (
        Object.keys(temporary).length !== 1 ||
        temporary.summary !== task.control + '/summary.json'
      )
        throw new Error('Expected this task’s close receipt');
      const receipt = JSON.parse(file(temporary.summary));
      const consumed = JSON.parse(file(task.control + '/consumed.json'));
      if (
        consumed.summaryHash &&
        sha256(JSON.stringify(receipt)) !== consumed.summaryHash
      )
        throw new Error('Task receipt changed');
      if (
        receipt.version !== 1 ||
        receipt.taskId !== id ||
        !['remaining', 'closed'].includes(receipt.status) ||
        !receipt.finished ||
        !/^[a-f0-9]{64}$/.test(receipt.digest) ||
        receipt.digest !== consumed.digest ||
        receipt.capability !== 'history-only' ||
        !Array.isArray(receipt.unknown) ||
        !Array.isArray(receipt.retained) ||
        (receipt.status === 'closed') !== !receipt.unknown.length
      )
        throw new Error('Unfinished or invalid task receipt');
      retirement = laterRetirement(root, file, task, receipt, consumed);
      const expected = new Set(retirement ? [] : receipt.unknown);
      for (const f of receipt.retained) {
        const historical = [
          ...(receipt.runs ?? []),
          ...(receipt.pinnedRuns ?? []).map((run) => ({ run })),
        ].some(
          (r) =>
            /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(r.run) &&
            f.path.startsWith(
              'artifacts/maintenance/test-history/runs/' + r.run + '/',
            ),
        );
        if (
          !historical &&
          !f.path.startsWith(task.output + '/') &&
          !f.path.startsWith(task.work + '/')
        )
          throw new Error('Invalid retained scope');
        if (snapshot(root, f.path).sha256 !== f.sha256)
          throw new Error('Retained file changed');
        if (!historical) expected.add(f.path);
      }
      for (const path of [
        ...members(root, task.work),
        ...members(root, task.output),
      ])
        if (!expected.delete(path))
          throw new Error('Unreported task output: ' + path);
      if (expected.size) throw new Error('Missing task output');
    });
  } else if (temporary?.none) {
    if (
      typeof temporary.none !== 'string' ||
      !temporary.none.trim() ||
      temporary.root ||
      temporary.cleanup
    )
      fail('No-temporary-files reason must be exclusive');
    protect(() => {
      try {
        lstatSync(resolve(root, temporaryRoot));
      } catch (error) {
        if (error.code === 'ENOENT') return;
        throw error;
      }
      throw new Error('Declared task temporary directory exists');
    });
  } else if (temporary?.root === temporaryRoot) {
    protect(() => {
      const cleanup = temporary.cleanup;
      const control = 'artifacts/maintenance/' + id + '/';
      for (const key of ['launcher', 'script', 'manifest'])
        if (
          typeof cleanup?.[key] !== 'string' ||
          !cleanup[key].startsWith(control) ||
          dirname(cleanup[key]) !== control.slice(0, -1)
        )
          throw new Error('Cleanup controls must belong to this task');
      if (
        !cleanup.launcher.endsWith('.cmd') ||
        !cleanup.script.endsWith('.ps1')
      )
        throw new Error('Missing CMD launcher or PowerShell wrapper');
      const launcher = file(cleanup.launcher);
      const wrapper = file(cleanup.script);
      const manifest = file(cleanup.manifest);
      if (sha256(manifest) !== cleanup.manifestSha256)
        throw new Error('Cleanup manifest hash changed');
      const plan = JSON.parse(manifest);
      if (
        plan.version !== 1 ||
        plan.id !== id ||
        plan.authorization !== 'retire-reviewed-tmp-once' ||
        plan.taskRoot !== temporaryRoot ||
        plan.entries?.length !== 1 ||
        plan.entries[0].name !== id ||
        !plan.entries[0].reason ||
        !plan.entries[0].files?.length
      )
        throw new Error('Cleanup manifest does not select this exact task');
      for (const [path, bytes] of [
        [cleanup.launcher, launcher],
        [cleanup.script, wrapper],
      ]) {
        const controls = plan.controlFiles?.filter(
          (item) => item.name === path.slice(control.length),
        );
        if (controls?.length !== 1 || controls[0].sha256 !== sha256(bytes))
          throw new Error('Cleanup control hash changed: ' + path);
      }
      if (
        !launcher.toString().includes(cleanup.script.slice(control.length)) ||
        !wrapper.toString().includes('Clean-Intermediates.ps1') ||
        !wrapper.toString().includes('-TemporaryManifest')
      )
        throw new Error(
          'Cleanup controls do not name the existing cleanup path',
        );
      const expected = new Set();
      const identities = new Set();
      for (const path of plan.protectedIdentityFiles ?? []) {
        if (
          typeof path !== 'string' ||
          !path.startsWith(temporaryRoot + '/') ||
          !identityPath.test(path) ||
          identities.has(path) ||
          /[\\:*?]/.test(path) ||
          path.split('/').some((part) => ['', '.', '..', '.git'].includes(part))
        )
          throw new Error('Invalid protected identity path');
        identities.add(path);
      }
      for (const item of plan.entries[0].files) {
        if (
          !item.path?.startsWith(temporaryRoot + '/') ||
          expected.has(item.path)
        )
          throw new Error('Duplicate or foreign temporary member');
        if (identityPath.test(item.path))
          throw new Error('Identity files cannot be selected for cleanup');
        expected.add(item.path);
        const bytes = file(item.path);
        if (bytes.length !== item.bytes || sha256(bytes) !== item.sha256)
          throw new Error('Temporary file changed: ' + item.path);
      }
      // A negative path test can leave a junction beside its empty target.
      // Bind both without ever traversing a link or admitting linked files.
      const retained = new Map();
      const protectedTargets = new Set();
      const taskDirectory = resolve(root, temporaryRoot);
      for (const { path, target } of plan.protectedLinks ?? []) {
        for (const name of [path, target]) {
          if (
            typeof name !== 'string' ||
            !name.startsWith(temporaryRoot + '/') ||
            name
              .split('/')
              .some(
                (segment) =>
                  !segment ||
                  segment === '.' ||
                  segment === '..' ||
                  segment === '.git',
              ) ||
            /[\\:*?]/.test(name) ||
            !inside(taskDirectory, resolve(root, name))
          )
            throw new Error('Invalid protected fixture path');
        }
        if (
          retained.has(path) ||
          dirname(target) !== temporaryRoot ||
          path === target ||
          protectedTargets.has(target)
        )
          throw new Error('Duplicate or nested protected fixture');
        retained.set(path, resolve(root, target));
        protectedTargets.add(target);
      }
      function inventory(directory) {
        if (lstatSync(directory).isSymbolicLink() || redirected(directory))
          throw new Error('Linked temporary directory is protected');
        for (const name of readdirSync(directory)) {
          if (name === '.git')
            throw new Error('Nested repository is protected');
          const absolute = resolve(directory, name);
          const stat = lstatSync(absolute);
          const key = relative(root, absolute).split(sep).join('/');
          if (
            stat.isSymbolicLink() ||
            (stat.isDirectory() && redirected(absolute))
          ) {
            const target = retained.get(key);
            if (
              !target ||
              resolve(dirname(absolute), fixtureTarget(absolute)) !== target
            )
              throw new Error('Linked temporary member');
            retained.delete(key);
            continue;
          }
          if (protectedTargets.has(key)) {
            if (!stat.isDirectory() || readdirSync(absolute).length)
              throw new Error('Fixture target must remain an empty directory');
            protectedTargets.delete(key);
          }
          if (stat.isDirectory()) inventory(absolute);
          else if (stat.isFile() && identities.delete(key)) continue;
          else if (!expected.delete(key))
            throw new Error('Unlisted temporary member');
        }
      }
      inventory(taskDirectory);
      if (
        expected.size ||
        retained.size ||
        protectedTargets.size ||
        identities.size
      )
        throw new Error('Temporary inventory is incomplete');
    });
  } else fail('Declare the task temporary root or a no-files reason');

  if (delivery.type === 'visual-change') {
    protect(() => {
      verifyPreview(
        root,
        delivery.preview,
        file,
        temporary?.summary
          ? taskPaths(id).output + '/delivery/'
          : temporaryRoot + '/',
        Boolean(temporary?.summary),
      );
    });
  } else if (delivery.preview)
    fail('Only a visual task declares a visual preview');
  return {
    taskId: id,
    type: delivery.type,
    checkedFiles: checked.size,
    ...(retirement && { retirement }),
    failed: failures.length > 0,
    failures,
    limits:
      'Static references and inventory only; no rendering, provenance or cleanup execution proved.',
  };
}

export function verifyPreview(root, preview, file, base, sealed) {
  if (
    typeof preview?.html !== 'string' ||
    !preview.html.startsWith(base) ||
    !/\.html?$/i.test(preview.html) ||
    !preview.limitations?.trim() ||
    !preview.before?.trim() ||
    !preview.renderings?.length
  )
    throw new Error(
      'Visual task requires HTML, renderings and evidence limits',
    );
  const visited = new Set();
  function resource(from, value) {
    if (!value || value.startsWith('#') || value.startsWith('data:')) return;
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value))
      throw new Error('Remote preview dependency: ' + value);
    const decoded = decodeURIComponent(value.split(/[?#]/)[0]);
    if (isAbsolute(decoded)) throw new Error('Absolute preview dependency');
    const absolute = resolve(root, dirname(from), decoded);
    if (!inside(root, absolute)) throw new Error('Preview dependency escapes');
    const path = relative(root, absolute).split(sep).join('/');
    if (sealed && !path.startsWith(base))
      throw new Error('Preview needs a self-contained delivery directory');
    if (visited.has(path)) return;
    visited.add(path);
    const bytes = file(path);
    if (/\.css$/i.test(path)) css(path, bytes.toString());
  }
  function css(from, source) {
    for (const match of source.matchAll(
      /url\(\s*['"]?([^'"\s)]+)['"]?\s*\)|@import\s+['"]([^'"]+)['"]/gi,
    ))
      resource(from, match[1] ?? match[2]);
  }
  const html = file(preview.html)
    .toString()
    .replace(/<!--[\s\S]*?-->/g, '');
  if (/<base\b/i.test(html)) throw new Error('Preview base URL is unsupported');
  for (const tag of html.matchAll(
    /<(img|script|link|iframe|video|audio|source|object)\b[^>]*>/gi,
  ))
    for (const attr of tag[0].matchAll(
      /\b(src|href|poster|data|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    )) {
      const value = attr[2] ?? attr[3] ?? attr[4];
      if (attr[1].toLowerCase() === 'srcset') {
        if (value.includes('data:'))
          throw new Error('Inline srcset is unsupported');
        for (const candidate of value.split(','))
          resource(preview.html, candidate.trim().split(/\s+/)[0]);
      } else resource(preview.html, value);
    }
  css(preview.html, html);
  for (const rendering of preview.renderings) {
    if (
      !['actual-rendering', 'design-illustration'].includes(rendering.kind) ||
      !rendering.role?.trim() ||
      !rendering.viewport?.trim() ||
      !visited.has(rendering.path)
    )
      throw new Error('Rendering must be labelled and referenced by HTML');
    file(rendering.path);
  }
}
