import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  constants,
  mkdir,
  readFile,
  writeFile,
  mkdtemp,
  lstat,
  copyFile,
} from 'node:fs/promises';
import { basename, join, resolve, dirname, sep, relative } from 'node:path';
import {
  activeTask,
  recordOutputs,
  recordRuntime,
} from '../../maintenance/task-outputs.mjs';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { applicationVersion } from '../../shared/application-version.mjs';
import { createReadPhase } from '../../build/read-phase.mjs';
import { runUnitPool } from '../../build/unit-scheduler.mjs';
import {
  buildUnit,
  discover,
  unitsFor,
  validateInputs,
  inventory,
} from '../../build/module-build.mjs';
import { packageGames } from '../../release/game-packages.mjs';
import { runtimeCatalog } from '../../release/catalog-history.mjs';
import { verifyGamePackages } from '../../release/verify-game-packages.mjs';
import { projectGameCatalog } from '../../../packages/game-sdk/src/metadata.mjs';

// Build only isolated test inputs. Do not write any release, development desktop
// or latest-snapshot pointer, and do not borrow a historical install identity.
assertWorkspaceRoot();
const [, , task, history] = process.argv;
assert.match(
  task ?? '',
  /^tmp\/[a-z0-9][a-z0-9-]{0,95}$/,
  'Expected tmp/<task-id> and optionally one internal build directory',
);
assert(process.argv.length <= 5);
if (history)
  assert.match(
    history,
    /^artifacts\/package-payloads\/v\d+\.\d+\.\d+\/internal-games-[a-zA-Z0-9]{6}$/,
  );
for (const parent of ['tmp', task]) {
  await mkdir(parent, { recursive: true });
  const st = await lstat(parent);
  assert(st.isDirectory() && !st.isSymbolicLink());
}
process.env.TABLEMAX_PACKAGE_TASK_ROOT = task;
const root = await mkdtemp(resolve(task, 'source-runtime-'));
const app = join(root, 'app');
const out = join(root, 'signed');
const target = join(app, 'preinstalled-games');
const { releaseVersion: version, buildVersion } = await applicationVersion();
const started = performance.now();
const modules = (await discover()).filter((m) => !m.internal);
// Reuse reads within a phase, never across the final verification boundary.
// The same scheduler as the production build keeps native tool use exclusive.
const inputPhase = createReadPhase('source-runtime-inputs');
const inputs = await unitsFor(modules, inputPhase, { production: true });
const units = await runUnitPool(inputs, {
  jobs: 2,
  run: (unit) => buildUnit(unit, false, { inputPhase }),
});
const built = performance.now();
const snapshot = { modules, units, version, buildVersion };
const releaseTag = 'v' + version;
await packageGames({
  out,
  releaseTag,
  snapshot,
  history: history ? [resolve(history)] : [],
  keyPath:
    process.env.TABLEMAX_GAME_SIGNING_KEY ??
    resolve('secrets/game-release-ed25519.pem'),
});
const taskId = task.slice(4);
const tracked = activeTask(process.cwd(), taskId);
const verification = await verifyGamePackages({
  out,
  tag: releaseTag,
  onProbe(probe) {
    if (tracked)
      recordOutputs(
        process.cwd(),
        taskId,
        'resource-probe',
        ['entry.ts', 'texture.webp'].map(
          (name) => task + '/' + basename(probe) + '/' + name,
        ),
      );
  },
});
assert(verification.passed);
const bytes = await readFile(
  join(out, 'TableMax-game-catalog-' + releaseTag + '.json'),
);
const catalog = runtimeCatalog(JSON.parse(bytes.toString()).payload);
const declared = modules.flatMap((m) =>
  (m.variants?.length ? m.variants : [{}]).map(
    (v) => m.id + ':' + (v.id ?? ''),
  ),
);
assert.deepEqual(
  catalog.releases.map((r) => r.gameId + ':' + (r.variantId ?? '')).sort(),
  declared.sort(),
);
const sha = (data) => createHash('sha256').update(data).digest('hex');
await mkdir(join(target, 'blobs'), { recursive: true });
for (const blob of catalog.blobs) {
  const data = await readFile(join(out, blob.assetName));
  assert.equal(sha(data), blob.archiveSha256);
  await writeFile(join(target, 'blobs', blob.id + '.zip'), data, {
    flag: 'wx',
  });
}
await writeFile(join(target, 'catalog.json'), bytes, { flag: 'wx' });
await writeFile(
  join(target, 'bootstrap.json'),
  JSON.stringify(
    { schemaVersion: 1, releaseIds: catalog.releases.map((r) => r.releaseId) },
    null,
    2,
  ) + '\n',
  { flag: 'wx' },
);
const generated = new Set([
  'package.json',
  'web/catalog.json',
  'preinstalled-games/bootstrap.json',
  'preinstalled-games/catalog.json',
  ...catalog.blobs.map(
    (blob) => 'preinstalled-games/blobs/' + blob.id + '.zip',
  ),
]);
let links = '';
for (const unit of units) {
  const isGame = unit.id.startsWith('game-');
  if (isGame && !unit.id.endsWith('-metadata')) continue;
  for (const f of unit.files) {
    if (isGame && f.path !== 'cover.webp') continue;
    const prefix =
      unit.id === 'platform-box'
        ? 'web'
        : unit.id === 'platform-runtime'
          ? 'web/runtime/v1'
          : isGame
            ? 'web/games/' + unit.id.slice(5, -9) + '/metadata'
            : '';
    const path = resolve(app, prefix, f.path);
    assert(path.startsWith(app + sep));
    await mkdir(dirname(path), { recursive: true });
    await copyFile(
      join(unit.directory, 'files', f.path),
      path,
      constants.COPYFILE_EXCL,
    );
    assert.equal(sha(await readFile(path)), f.sha256);
    generated.add(relative(app, path).replaceAll('\\', '/'));
    if (unit.id === 'platform-runtime' && f.path.endsWith('.css'))
      links += '<link rel="stylesheet" href="/runtime/v1/' + f.path + '">';
  }
}
const index = join(app, 'web/index.html');
await writeFile(
  index,
  (await readFile(index, 'utf8')).replace('</head>', links + '</head>'),
);
await writeFile(
  join(app, 'package.json'),
  JSON.stringify(
    {
      name: 'tablemax-desktop',
      version,
      buildVersion,
      private: true,
      desktopRuntime: 'net48-webview2',
      nodeVersion: '22.14.0',
    },
    null,
    2,
  ) + '\n',
  { flag: 'wx' },
);
await writeFile(
  join(app, 'web/catalog.json'),
  // The second argument is the public cover URL, not Array.map's index.
  JSON.stringify(
    modules.map((item) =>
      projectGameCatalog(
        item,
        item.cover ? `/games/${item.id}/metadata/cover.webp` : null,
      ),
    ),
  ) + '\n',
  { flag: 'wx' },
);
const assembled = performance.now();
const verificationPhase = createReadPhase('source-runtime-verification');
for (const unit of units) await validateInputs(unit, verificationPhase);
assert.deepEqual(
  (await discover()).filter((m) => !m.internal),
  modules,
);
const record = {
  kind: 'isolated-source-test',
  app,
  version,
  buildVersion,
  verification,
  files: await inventory(app),
  units: units.map(({ id, fingerprint }) => ({ id, fingerprint })),
  timings: {
    buildMs: built - started,
    packageAndCopyMs: assembled - built,
    verificationMs: performance.now() - assembled,
    cacheHits: units.filter((unit) => unit.cached).length,
    phases: [inputPhase.stats, verificationPhase.stats],
  },
};
await writeFile(
  join(root, 'source-runtime.json'),
  JSON.stringify(record, null, 2) + '\n',
  { flag: 'wx' },
);
if (tracked) {
  const files = record.files
    .filter((f) => generated.has(f.path))
    .map((f) => ({ ...f, path: 'app/' + f.path }));
  const signed = new Set([
    'build-record.json',
    'verification.json',
    'TableMax-game-catalog-' + releaseTag + '.json',
    ...catalog.blobs.map((blob) => blob.assetName),
  ]);
  for (const file of await inventory(out)) {
    if (signed.has(file.path))
      files.push({ ...file, path: 'signed/' + file.path });
  }
  const proof = Buffer.from(JSON.stringify(record, null, 2) + '\n');
  files.push({
    path: 'source-runtime.json',
    bytes: proof.length,
    sha256: sha(proof),
  });
  recordRuntime(process.cwd(), taskId, basename(root), files);
}
console.log(
  JSON.stringify({
    app,
    TABLEMAX_TEST_SOURCE_PACKAGES: target,
    TABLEMAX_TEST_SOURCE_WORKER: join(app, 'bot-worker.cjs'),
  }),
);
