import { assertWorkspaceRoot } from '../../../shared/workspace-root.mjs';
assertWorkspaceRoot();

// Keep the documented source entry. A retired matrix must fail explicitly
// rather than running different checks under an old package report.
const args = process.argv.slice(2);
if (
  args.filter((value) => value === '--layout-debug').length !== 1 ||
  args.some(
    (value) =>
      value !== '--layout-debug' &&
      !/^--(?:task|evidence|phase|only|contrast-audit)=.+$/.test(value),
  )
)
  throw Error(
    'Use --layout-debug with a unique --task and --evidence for current source verification.',
  );
await import('./pokemon-layout-debug.mjs');
