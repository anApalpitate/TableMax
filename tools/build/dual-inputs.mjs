import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { productInput } from '../../apps/server/src/product-input.mjs';
import { assertNodePin } from './node-targets.mjs';

export const productManifest = 'product-manifest-v1';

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
