import { additions } from './library.mjs';
import { createHash } from 'node:crypto';
import { readFile, readdir, lstat, mkdir, writeFile } from 'node:fs/promises';
import { resolve, relative, join } from 'node:path';
import { workspaceRoot } from '../shared/workspace-root.mjs';
import { buildPilot } from './build.mjs';

const inputs = [
  'apps/web/pilot',
  'tools/pilot/library.mjs',
  ...additions.flatMap((id) => ['games/' + id, 'assets/games/' + id]),
  'apps/web/src/components/table-kit.css',
  'apps/web/src/components/guide-chapters.css',
  'apps/web/src/components/FieldGuide.tsx',
  'apps/web/src/components/EnvironmentSetting.tsx',
  'apps/web/src/session/roomTone.ts',
  'apps/web/src/assets/avatars.ts',
  'apps/web/src/assets/figures.ts',
  'apps/web/src/session/randomId.ts',
  'apps/web/src/session/tableAction.ts',
  'apps/web/src/session/reliableRoomSync.ts',
  'packages/protocol/src',
  'packages/web-host/src',
  'assets/platform',
  'assets/games/ra',
  'assets/games/manila',
  'games/ra/rules',
  'games/manila/rules',
  'tools/build/scene',
  'tools/build/scene-worker.js',
  'tools/build/godot-web.mjs',
  'tools/pilot/build.mjs',
  'tools/pilot/runtime.mjs',
  'tools/pilot/pack.mjs',
  'games/ra/table',
  'games/manila/table',
  'tools/pilot/surface.gd',
  'pnpm-lock.yaml',
];

/** Hash the actual trial input and output, including images and shader sources.
 * Ready workspaces can launch offline without invoking the editor again. */
async function digest(root, entries) {
  const hash = createHash('sha256');
  async function visit(path) {
    const info = await lstat(path);
    if (info.isDirectory()) {
      for (const entry of (await readdir(path)).sort()) {
        if (
          entry.startsWith('.') ||
          entry === 'node_modules' ||
          entry.endsWith('.uid')
        )
          continue;
        await visit(join(path, entry));
      }
    } else {
      if (!info.isFile() || info.isSymbolicLink())
        throw Error('Unexpected trial input');
      hash.update(relative(root, path).replaceAll('\\', '/'));
      hash.update('\0' + info.size + '\0');
      hash.update(await readFile(path));
    }
  }
  for (const source of entries) await visit(resolve(root, source));
  return hash.digest('hex');
}

export async function preparedClient(
  folder = resolve(workspaceRoot, 'build/pilot'),
) {
  const webDir = join(folder, 'web');
  const seal = join(folder, 'client.json');
  const source = await digest(workspaceRoot, inputs);
  try {
    const cached = JSON.parse(await readFile(seal, 'utf8'));
    if (
      cached.source === source &&
      cached.output === (await digest(webDir, ['.']))
    )
      return webDir;
  } catch (e) {
    if (e.code !== 'ENOENT' && !(e instanceof SyntaxError)) throw e;
  }
  console.log('正在构建试验桌…');
  await mkdir(folder, { recursive: true });
  await buildPilot({ webDir });
  if (source !== (await digest(workspaceRoot, inputs)))
    throw Error('构建期间源文件有变化，请重新启动。');
  const output = await digest(webDir, ['.']);
  await writeFile(seal, JSON.stringify({ source, output }) + '\n');
  return webDir;
}
