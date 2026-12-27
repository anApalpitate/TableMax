import { studyPath, tableSource, titles, originalStudies } from './library.mjs';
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
  const gameNames = only ? [only] : titles;
  for (const title of gameNames) {
    const folder = tableSource(title);
    if (only || !study) await access(join(folder, 'index.tsx'));
    if (!study && !originalStudies.includes(title))
      await access(join(folder, 'guide.ts'));
  }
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
          if (
            !/\/pilot\/(?:main|handbook|Options|PilotPreferences)\.tsx$/.test(
              path.replaceAll('\\', '/'),
            )
          )
            return;
          return source
            .replace('./*/index.tsx', './' + only + '/index.tsx')
            .replaceAll(
              '../../../games/*/table/',
              '../../../games/' + only + '/table/',
            );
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
  const only = process.argv[2];
  const webDir = join(studyPath(id, only), 'web');
  console.log(await buildPilot({ webDir, only, study: true }));
}
