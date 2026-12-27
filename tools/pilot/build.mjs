import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { access, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  isDirectExecution,
  assertWorkspaceRoot,
  workspaceRoot,
} from '../shared/workspace-root.mjs';
import { packHarbor } from './pack.mjs';
import { copyRuntime } from './runtime.mjs';

const root = resolve(workspaceRoot, 'apps/web/pilot');
export async function buildPilot({ webDir, only, study = false }) {
  if (only && !['manila', 'ra'].includes(only)) throw Error('Unknown pilot');
  if (!study)
    for (const folder of ['manila', 'ra'])
      await access(join(root, folder, 'index.tsx'));
  const gameNames = only ? [only] : ['manila', 'ra'];
  const result = await build({
    configFile: false,
    publicDir: false,
    envFile: false,
    root,
    logLevel: 'error',
    resolve: { dedupe: ['react', 'react-dom'] },
    plugins: [
      react(),
      only && {
        name: 'pilot-isolated-game',
        enforce: 'pre',
        transform(source, path) {
          if (path.replaceAll('\\', '/').endsWith('/pilot/main.tsx'))
            return source.replace('./*/index.tsx', './' + only + '/index.tsx');
        },
      },
    ],
    build: {
      write: false,
      outDir: webDir,
      emptyOutDir: false,
      assetsInlineLimit: 0,
      target: ['chrome110', 'safari16'],
    },
  });
  await mkdir(webDir, { recursive: true });
  const output = (Array.isArray(result) ? result : [result]).flatMap(
    (r) => r.output,
  );
  for (const file of output) {
    const full = resolve(webDir, file.fileName);
    await mkdir(join(full, '..'), { recursive: true });
    await writeFile(full, file.type === 'chunk' ? file.code : file.source);
  }
  if (gameNames.includes('manila')) {
    await packHarbor(join(webDir, 'pilot/manila'));
    await copyRuntime(webDir);
  }
  return webDir;
}
if (isDirectExecution(import.meta.url)) {
  assertWorkspaceRoot();
  const id = process.env.TABLEMAX_TASK_ID;
  if (!id || !/^[a-z0-9-]+$/.test(id))
    throw new Error('Set TABLEMAX_TASK_ID to an open study');
  const only = process.argv[2];
  if (only && !['manila', 'ra'].includes(only))
    throw Error('Expected manila or ra');
  const webDir = resolve(
    'tmp',
    id,
    only ? (only === 'manila' ? 'harbor-study' : 'sun-study') : 'scratch',
    'web',
  );
  console.log(await buildPilot({ webDir, only, study: true }));
}
