import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { diagnose } from '../../dev/doctor.mjs';

// Run only on Apple Silicon, after provisioning the locked toolchain. This
// checks the Rust contracts, not the actual WKWebView or application shutdown.
test('Apple Silicon native toolchain and offline Rust contracts', async () => {
  assert.equal(process.platform + '-' + process.arch, 'darwin-arm64');
  const { target, ready, missing, facts } = await diagnose();
  assert.equal(target, 'darwin-arm64');
  assert(ready, missing.join(', '));
  assert(!('dotnet' in facts) && !('webview2' in facts));
  const output = execFileSync(
    'cargo',
    [
      'test',
      '--locked',
      '--offline',
      '--manifest-path',
      'apps/desktop/tauri-prototype/Cargo.toml',
      '--target',
      'aarch64-apple-darwin',
      '--target-dir',
      'build/tauri-prototype',
    ],
    {
      encoding: 'utf8',
      timeout: 900000,
      windowsHide: true,
      env: {
        ...process.env,
        TABLEMAX_BUNDLED_RECEIPT: undefined,
        TABLEMAX_LOCAL_EDITION: undefined,
      },
    },
  );
  assert.match(
    output,
    /test result: ok\. [1-9]\d* passed; 0 failed; 0 ignored/,
  );
});

test('local installer UI, ownership checks and rehearsal compile on the native SDK', () => {
  assert.equal(process.platform + '-' + process.arch, 'darwin-arm64');
  for (const entry of [
    'apps/desktop/macos/Installer.swift',
    'tools/test/desktop/check-macos-install.swift',
  ])
    execFileSync(
      'xcrun',
      [
        'swiftc',
        '-parse-as-library',
        '-target',
        'arm64-apple-macosx11.0',
        '-warnings-as-errors',
        '-typecheck',
        'apps/desktop/macos/InstallKit.swift',
        entry,
      ],
      { timeout: 120000 },
    );
});
