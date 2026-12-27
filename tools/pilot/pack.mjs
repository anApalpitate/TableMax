import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, rename } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  assertWorkspaceRoot,
  isDirectExecution,
  workspaceRoot,
} from '../shared/workspace-root.mjs';

const editorVersion = '4.8.stable.official.6b1d9928d';
const base = resolve(workspaceRoot, 'tools/build/scene');
const defaultWorld = resolve(workspaceRoot, 'apps/web/pilot/manila/world');

/** Build the trial world in isolation. No save, rule, strategy or formal scene asset is packed. */
export async function packHarbor(outputDir, world = defaultWorld) {
  const editor =
    process.env.TABLEMAX_GODOT ??
    resolve(
      workspaceRoot,
      '.cache/godot-web/4.8-stable/Godot_v4.8-stable_win64_console.exe',
    );
  function invoke(args) {
    const result = spawnSync(editor, ['--headless', ...args], {
      cwd: workspaceRoot,
      windowsHide: true,
      timeout: 60_000,
      encoding: 'utf8',
    });
    if (result.error) throw result.error;
    const log = result.stdout + '\n' + result.stderr;
    if (result.status !== 0 || /(?:SCRIPT )?ERROR:/.test(log)) throw Error(log);
    return result.stdout;
  }
  const inputs = {
    'project.godot': join(base, 'project.godot'),
    '.godot/global_script_class_cache.cfg': join(base, 'class-cache.cfg'),
    'table.tscn': join(base, 'table.tscn'),
    'surface.gd': resolve(workspaceRoot, 'tools/pilot/surface.gd'),
  };
  async function collect(dir, prefix) {
    if ((await lstat(dir)).isSymbolicLink())
      throw Error('Linked world directory');
    const files = await readdir(dir, { withFileTypes: true });
    for (const entry of files.sort((a, b) =>
      a.name.localeCompare(b.name, 'en'),
    )) {
      if (entry.name.startsWith('.') || entry.name.endsWith('.uid')) continue;
      const name = prefix + entry.name,
        path = join(dir, entry.name);
      if (
        !/^[a-z0-9][a-z0-9_.-]*$/i.test(entry.name) ||
        Object.hasOwn(inputs, name)
      )
        throw Error('Invalid world file: ' + name);
      if (entry.isDirectory()) await collect(path, name + '/');
      else if (entry.isFile() && /\.(gd|gdshader|webp|png)$/i.test(name))
        inputs[name] = path;
      else throw Error('Unexpected world file: ' + name);
    }
  }
  await collect(resolve(world), '');
  if (!inputs['table.gd']) throw Error('Missing world/table.gd');
  await mkdir(outputDir, { recursive: true });
  if ((await lstat(outputDir)).isSymbolicLink()) throw Error('Linked output');
  const path = resolve(outputDir, 'table.pck');
  const temp = resolve(outputDir, 'pending-' + process.pid + '.pck');
  for (const output of [path, temp]) {
    const info = await lstat(output).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (info && (!info.isFile() || info.nlink !== 1))
      throw Error('Invalid pack path');
  }
  if (invoke(['--version']).trim() !== editorVersion)
    throw Error('Expected Godot ' + editorVersion);
  invoke([
    '--path',
    base,
    '--script',
    'pack.gd',
    '--',
    temp,
    JSON.stringify(inputs),
  ]);
  invoke(['--main-pack', temp, '--audio-driver', 'Dummy', '--quit-after', '3']);
  const data = await readFile(temp);
  await rename(temp, path);
  return {
    path,
    bytes: data.length,
    digest: createHash('sha256').update(data).digest('hex'),
  };
}

if (isDirectExecution(import.meta.url)) {
  assertWorkspaceRoot();
  const id = process.env.TABLEMAX_TASK_ID;
  if (!id || !/^[a-z0-9-]+$/.test(id))
    throw Error('Set TABLEMAX_TASK_ID before a study build');
  console.log(await packHarbor(resolve('tmp', id, 'harbor-study/packed')));
}
