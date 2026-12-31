import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { diagnose } from '../../dev/doctor.mjs';

// This is an actual Windows prerequisites test. Platform-neutral mocks live
// in local.test.mjs. A missing system component must be reported as a failure.
test('the current Windows CLI resolves the locked SDK and a WebView2 runtime', async () => {
  assert.equal(process.platform + '-' + process.arch, 'win32-x64');
  const { target, ready, missing, facts } = await diagnose();
  assert.equal(target, 'win32-x64');
  assert(ready, missing.join(', '));
  assert.equal(
    facts.dotnet,
    JSON.parse(readFileSync('global.json', 'utf8')).sdk.version,
  );
  assert.match(facts.webview2, /^\d+\.\d+\.\d+\.\d+/);
  assert(!('rust' in facts) && !('sdk' in facts));
});
