import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readdir, readFile, writeFile, lstat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../shared/workspace-root.mjs';

const sha = (data) => createHash('sha256').update(data).digest('hex');
const version = '4.8.stable.official.6b1d9928d';
const shell = 'tools/build/scene';
const shared = ['project.godot', 'surface.gd', 'table.tscn'];

/** Packs contain public art code, never the rules, network, tests or a save. */
async function sceneInputs(root, game) {
  if (!/^[a-z][a-z0-9-]*$/.test(game)) throw Error('Invalid scene namespace');
  const harbor = game === 'manila';
  const workspace = harbor
    ? join(root, 'apps/web/pilot/manila/world')
    : join(root, 'games', game, 'scene');
  const spec = Object.fromEntries(
    shared.map((file) => [file, resolve(root, shell, file)]),
  );
  if (harbor) spec['surface.gd'] = resolve(root, 'tools/pilot/surface.gd');
  spec['.godot/global_script_class_cache.cfg'] = resolve(
    root,
    shell,
    'class-cache.cfg',
  );
  const visit = async (folder, prefix) => {
    if ((await lstat(folder)).isSymbolicLink())
      throw Error('Linked scene directory');
    const files = await readdir(folder, { withFileTypes: true });
    for (const entry of files.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const key = prefix + entry.name;
      const path = join(folder, entry.name);
      if (entry.name.startsWith('.') || entry.name.endsWith('.uid')) continue;
      if (
        !/^[a-z][a-z0-9_.-]*$/.test(entry.name) ||
        entry.isSymbolicLink() ||
        Object.hasOwn(spec, key)
      )
        throw Error('Invalid scene input: ' + key);
      if (entry.isDirectory()) await visit(path, key + '/');
      else if (entry.isFile() && /\.(gd|gdshader)$/.test(key)) spec[key] = path;
      else throw Error('Unexpected scene input: ' + key);
    }
  };
  await visit(workspace, '');
  if (!spec['table.gd']) throw Error('Scene entry missing');
  // Only games deriving their view from the screen-space geometry helper
  // receive it. Independent worlds keep their own camera and mesh pipeline.
  if (
    /^extends "res:\/\/geometry\.gd"/m.test(
      await readFile(spec['table.gd'], 'utf8'),
    )
  ) {
    if (spec['geometry.gd']) throw Error('Reserved scene helper');
    spec['geometry.gd'] = resolve(root, shell, 'geometry.gd');
  }
  const files = {};
  for (const [name, path] of Object.entries(spec))
    files[name] = sha((await readFile(path, 'utf8')).replaceAll('\r\n', '\n'));
  return { spec, source: sha(JSON.stringify(files)) };
}
async function record(root, game, source) {
  const bytes = await readFile(
    resolve(root, 'assets/games', game, 'table.pck'),
  );
  return { version, source, bytes: bytes.length, sha256: sha(bytes) };
}
export async function verifyScenePack(root, game) {
  const { spec, source } = await sceneInputs(root, game);
  const manifest = resolve(root, 'assets/games', game, 'table-pack.json');
  const existing = JSON.parse(await readFile(manifest, 'utf8'));
  if (
    JSON.stringify(existing) !==
    JSON.stringify(await record(root, game, source))
  )
    throw Error(
      'Scene pack is stale or damaged. Run node tools/build/pack-table.mjs ' +
        game,
    );
  return [manifest, ...Object.values(spec)];
}

if (isDirectExecution(import.meta.url)) {
  assertWorkspaceRoot();
  const root = process.cwd();
  const game = process.argv[2];
  const { spec, source } = await sceneInputs(root, game);
  const target = resolve('assets/games', game);
  const editor =
    process.env.TABLEMAX_GODOT ??
    resolve('.cache/godot-web/4.8-stable/Godot_v4.8-stable_win64_console.exe');
  const invoke = (args) => {
    const result = spawnSync(editor, ['--headless', ...args], {
      cwd: root,
      windowsHide: true,
      timeout: 60_000,
      encoding: 'utf8',
    });
    if (result.error) throw result.error;
    const log = result.stdout + '\n' + result.stderr;
    // The editor may exit zero even after a script fails to compile.
    if (result.status !== 0 || /(?:SCRIPT )?ERROR:/.test(log)) throw Error(log);
    return result.stdout;
  };
  if (invoke(['--version']).trim() !== version)
    throw Error('Expected Godot ' + version);
  const pack = join(target, 'table.pck');
  if ((await lstat(target)).isSymbolicLink())
    throw Error('Linked asset directory');
  const manifest = join(target, 'table-pack.json');
  for (const path of [pack, manifest]) {
    const existing = await lstat(path).catch((e) => {
      if (e.code !== 'ENOENT') throw e;
    });
    if (existing && (!existing.isFile() || existing.nlink !== 1))
      throw Error('Expected exclusive scene output: ' + path);
  }
  invoke([
    '--path',
    resolve(shell),
    '--script',
    'pack.gd',
    '--',
    pack,
    JSON.stringify(spec),
  ]);
  invoke(['--main-pack', pack, '--quit-after', '3', '--audio-driver', 'Dummy']);
  const data = await record(root, game, source);
  await writeFile(manifest, JSON.stringify(data, null, 2) + '\n');
  await verifyScenePack(root, game);
  console.log(game, data.bytes, data.sha256);
}
