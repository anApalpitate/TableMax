// Only these reviewed developer shortcuts may change without changing the
// candidate service or its standalone source identity. Lifecycle hooks, unknown
// fields and the lockfile stay bound. Never use this for signed payload bytes.
const shortcuts = new Set([
  'doctor',
  'dev:local',
  'build:shared',
  'verify:local',
]);

export function productInput(raw) {
  const manifest = JSON.parse(raw.toString());
  if (
    !/^1\.\d+\.\d+$/.test(manifest?.version) ||
    typeof manifest.version !== 'string' ||
    !manifest.scripts ||
    typeof manifest.scripts !== 'object' ||
    Array.isArray(manifest.scripts)
  )
    throw new Error('Invalid project manifest');
  for (const key of shortcuts) {
    if (!Object.hasOwn(manifest.scripts, key)) continue;
    if (typeof manifest.scripts[key] !== 'string')
      throw new Error('Invalid developer script');
    delete manifest.scripts[key];
  }
  return {
    version: manifest.version,
    input: JSON.stringify({ schemaVersion: 1, manifest }),
  };
}
