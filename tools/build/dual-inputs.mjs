import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { productInput } from '../../apps/server/src/product-input.mjs';
import { assertNodePin } from './node-targets.mjs';
import { readFile, lstat, realpath } from 'node:fs/promises';
import { applicationVersion } from '../shared/application-version.mjs';

export const productManifest = 'product-manifest-v1';

// Limit outstanding filesystem operations even for games with many assets.
// Drain an entire batch before propagating errors or retiring a staging tree.
export async function eachFile(items, parallel, action) {
  if (!parallel) {
    for (const item of items) await action(item);
    return;
  }
  for (let i = 0; i < items.length; i += 8) {
    const done = await Promise.allSettled(
      items.slice(i, i + 8).map(async (item) => action(item)),
    );
    const failure = done.find((result) => result.status === 'rejected');
    if (failure) throw failure.reason;
  }
}

export async function projectDigest(phase) {
  const raw = await phase.read('package.json');
  const { input } = productInput(raw);
  return createHash('sha256').update(input).digest('hex');
}

export async function verifyToolchain(phase) {
  assertNodePin(
    await phase.read('.node-version'),
    (await phase.json('package.json')).engines?.node,
  );
}

// Restrict the override to the server's existing version import. A second
// consumer must declare what it reads before it can use a projected cache key.
export function serviceVersionPlugin(version) {
  return {
    name: 'tablemax-service-version',
    setup(build) {
      build.onResolve(
        { filter: /package\.json$/ },
        ({ path, resolveDir, importer }) => {
          if (resolve(resolveDir, path) !== resolve('package.json')) return;
          if (importer !== resolve('apps/server/src/data-compatibility.ts'))
            throw Error('Undeclared root manifest import: ' + importer);
          return { path: 'project-version', namespace: 'tablemax' };
        },
      );
      build.onLoad(
        { filter: /^project-version$/, namespace: 'tablemax' },
        () => ({
          contents: JSON.stringify({ version }),
          loader: 'json',
        }),
      );
    },
  };
}

export function unitDirectory(id, dual = false) {
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw Error('Invalid build unit id');
  return dual ? 'dual-' + id : id;
}

export function buildDirectory(shared, dual = false) {
  return resolve(
    'build',
    dual ? 'dual' : '.',
    shared ? 'shared-runtime' : 'desktop',
  );
}

const digest = (value) => createHash('sha256').update(value).digest('hex');

export function frozenId({
  version,
  buildVersion,
  assemblerSha256,
  modules,
  units,
  sharedRuntime,
  schemaVersion,
}) {
  const dual = schemaVersion === 2;
  return digest(
    JSON.stringify({
      version,
      buildVersion,
      assemblerSha256,
      ...(dual
        ? { schemaVersion, sharedRuntime: !!sharedRuntime, modules }
        : {}),
      units: units.map(({ id, fingerprint, files }) => ({
        id,
        fingerprint,
        ...(dual ? { files } : {}),
      })),
    }),
  );
}

export function claimPath(paths, target) {
  const key = target.normalize('NFC').toLowerCase();
  if (
    key
      .split('/')
      .some(
        (part) =>
          !part || part === '.' || part === '..' || /[. ]$|[\\:]/.test(part),
      ) ||
    paths.has(key)
  )
    throw Error('Output collision or invalid path: ' + target);
  paths.add(key);
}

// Bind exactly the intended v2 assembly. Never resolve a "latest" pointer here.
export async function verifyFrozenSnapshot(snapshot, path, raw) {
  if (
    snapshot.schemaVersion !== 2 ||
    frozenId(snapshot) !== snapshot.id ||
    resolve(path) !== resolve('build/snapshots', snapshot.id + '.json') ||
    (await applicationVersion()).buildVersion !== snapshot.buildVersion ||
    !(await readFile(path)).equals(raw) ||
    snapshot.assemblerSha256 !==
      digest(await readFile('tools/build/assemble.mjs'))
  )
    throw Error('Dual build snapshot changed');
  for (const unit of snapshot.units) {
    if (
      unit.inputs.profile !== 'dual-v2' ||
      digest(JSON.stringify(unit.inputs)) !== unit.fingerprint
    )
      throw Error('Dual unit input mismatch: ' + unit.id);
  }
}

export async function verifyOutputParent(path) {
  // Do not publish or replace a previous output through a redirected ancestor.
  for (const directory of [resolve('build'), resolve('build/dual'), path]) {
    const st = await lstat(directory).catch((e) => {
      if (e.code !== 'ENOENT') throw e;
    });
    if (
      st &&
      (!st.isDirectory() ||
        st.isSymbolicLink() ||
        (await realpath(directory)) !== directory)
    )
      throw Error('Linked or invalid build output directory');
  }
}
