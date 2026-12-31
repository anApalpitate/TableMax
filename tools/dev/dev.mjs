import {
  assertWorkspaceRoot,
  isDirectExecution,
} from '../shared/workspace-root.mjs';
if (isDirectExecution(import.meta.url)) assertWorkspaceRoot();

const args = process.argv.slice(2);
if (args[0] === '--') args.shift();
// A bare pnpm dev still uses the original Windows path and argument handling.
if (args[0] !== '--dual') await import('./windows-legacy.mjs');
else {
  const { localMain } = await import('./local.mjs');
  args.shift();
  if (!args.length || (args[0].startsWith('--') && args[0] !== '--help'))
    args.unshift('dev');
  try {
    await localMain(args);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
