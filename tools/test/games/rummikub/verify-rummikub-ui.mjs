import { assertWorkspaceRoot } from '../../../shared/workspace-root.mjs';
assertWorkspaceRoot();

// Keep the documented source entry. A retired matrix must fail explicitly
// rather than running different checks under an old package report.
const args = process.argv.slice(2);
if (
  args.filter((value) => value === '--source-layout').length !== 1 ||
  args.some(
    (value) =>
      value !== '--source-layout' && !/^--(?:task|evidence)=.+$/.test(value),
  )
)
  throw Error(
    'Use --source-layout with a unique --task and --evidence for current source verification.',
  );
await import('./rummikub-source-layout.mjs');
