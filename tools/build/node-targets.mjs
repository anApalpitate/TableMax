import { readFileSync } from 'node:fs';

// A new Node pin needs both archives and the Mac executable digest reviewed.
const archives = {
  '22.14.0': {
    'win32-x64': {
      suffix: 'win-x64',
      format: 'zip',
      sha256:
        '55b639295920b219bb2acbcfa00f90393a2789095b7323f79475c9f34795f217',
    },
    'darwin-arm64': {
      suffix: 'darwin-arm64',
      format: 'tar.xz',
      sha256:
        '4e845cb71b4e897289312743b2e31c405a8a48720655404d82a4dce23fc43527',
      executableSha256:
        'e2d4915d03eda6a2f00a09920e7eeb7a04ad123f9aaad61b1481179fe1bf50e0',
    },
  },
};

export const nodeVersion = readFileSync(
  new URL('../../.node-version', import.meta.url),
  'utf8',
).trim();

export function nodeTarget(target, version = nodeVersion) {
  if (
    !Object.hasOwn(archives, version) ||
    !Object.hasOwn(archives[version], target)
  )
    throw Error(
      'Unsupported Node version or target: ' + version + '/' + target,
    );
  const entry = archives[version][target];
  const prefix = 'node-v' + version + '-' + entry.suffix;
  const name = prefix + '.' + entry.format;
  return Object.freeze({
    ...entry,
    version,
    target,
    name,
    prefix: prefix + '/',
    url: 'https://nodejs.org/dist/v' + version + '/' + name,
  });
}

export function assertNodePin(pin, engine, actual = process.versions.node) {
  const version = pin.toString().trim();
  if (
    version !== nodeVersion ||
    actual !== version ||
    engine !== '>=' + version + ' <' + (Number(version.split('.')[0]) + 1)
  )
    throw Error(
      'Node version mismatch: check .node-version, engines.node and the running Node',
    );
  nodeTarget('win32-x64', version);
  nodeTarget('darwin-arm64', version);
}
