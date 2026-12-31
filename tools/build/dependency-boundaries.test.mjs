import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { ESLint } from 'eslint';
import { dependencyViolation } from './dependency-boundaries.mjs';

test('production boundaries reject aliases, relative traversal, private sessions and other-game assets', () => {
  const violations = [
    ['apps/web/src/bad.ts', '../../desktop/native/Bridge.js'],
    ['apps/desktop/adapters/bad.ts', '../../web/src/main'],
    ['apps/desktop/adapters/bad.ts', '../src/display-types'],
    ['apps/web/src/bad.ts', '../../desktop/adapters/contracts/display'],
    [
      'packages/platform-core/src/bad.ts',
      '../../../apps/desktop/adapters/client',
    ],
    ['games/uno/web/bad.ts', '../../../apps/desktop/adapters/client'],
    ['packages/web-host/src/bad.ts', '../../../games/uno/index'],
    ['packages/platform-core/src/bad.ts', '@tablemax/game-uno'],
    ['games/uno/web/bad.ts', '../../../apps/web/src/session'],
    ['games/uno/web/bad.ts', '@tablemax/platform-core'],
    ['games/uno/web/bad.ts', '@tablemax/web-host/platform'],
    ['games/uno/web/bad.ts', '@tablemax/web-host/src/types'],
    ['games/uno/web/bad.ts', '@tablemax/game-manila'],
    ['games/uno/web/bad.ts', '../../../assets/games/manila/harbor.webp'],
    ['games/uno/web/bad.ts', '../../../packages/web-host/src/types'],
  ];
  for (const [file, spec] of violations)
    assert.ok(dependencyViolation(resolve(file), spec), `${file}: ${spec}`);
});
test('public contracts, same-game variants and explicit test fixtures remain legal', () => {
  for (const [file, spec] of [
    ['apps/web/src/ok.ts', '../../desktop/adapters/client'],
    ['games/uno/web/ok.ts', '@tablemax/game-sdk'],
    ['games/uno/web/ok.ts', '@tablemax/web-host'],
    ['games/pokemon-encounters/alternate/web/ok.ts', '../../ui/BoardGrid'],
    ['games/uno/web/ok.ts', '../../../assets/games/uno/cards.webp'],
    ['packages/platform-core/src/room.test.ts', '@tablemax/game-uno'],
  ])
    assert.equal(
      dependencyViolation(resolve(file), spec, process.cwd(), {
        testContext: true,
      }),
      null,
    );
  assert.ok(
    dependencyViolation(
      resolve(
        'games/pokemon-encounters/alternate/config/compatibility-fixture.ts',
      ),
      'node:crypto',
    ),
  );
});
test('the actual lint entry rejects dynamic imports and re-exports as well as static imports', async () => {
  const lint = new ESLint();
  for (const code of [
    "import x from '@tablemax/game-uno'; void x;",
    "export * from '@tablemax/game-uno';",
    "void import('@tablemax/game-uno');",
    "const x = require('@tablemax/game-uno'); void x;",
    "type X = import('@tablemax/game-uno').View; export type { X };",
  ]) {
    const [result] = await lint.lintText(code, {
      filePath: 'packages/platform-core/src/boundary-probe.ts',
    });
    assert.equal(
      result.messages.filter((x) => x.ruleId === 'architecture/boundaries')
        .length,
      1,
      JSON.stringify(result.messages),
    );
  }
});

test('shared tools load only the selected platform through explicit dispatchers', async () => {
  const lint = new ESLint();
  const report = async (filePath, code) => {
    const [r] = await lint.lintText(code, { filePath });
    assert(!r.fatalErrorCount);
    return r.messages.filter(
      (m) => m.ruleId === 'architecture/driver-boundaries',
    ).length;
  };
  for (const [path, code] of [
    ['tools/dev/local.mjs', "import './mac.mjs'"],
    ['tools/dev/local.mjs', "export * from './windows-local.mjs'"],
    ['tools/dev/local.mjs', "void import('./mac-task.mjs')"],
    ['tools/dev/local.mjs', 'void import(chosen)'],
    ['tools/dev/doctor.mjs', "require('../build/setup-desktop.mjs')"],
    ['tools/dev/windows-legacy.mjs', "export {launch} from './mac.mjs'"],
    ['tools/dev/mac.mjs', 'void import(`./windows-session.mjs`)'],
    ['tools/build/build.mjs', "void import('./setup-desktop.mjs')"],
    ['tools/build/node-targets.mjs', "export * from './setup-desktop.mjs'"],
    [
      'tools/dev/local.mjs',
      "import {stage} from '../build/stage-apple-silicon-runtime.mjs'",
    ],
    [
      'tools/test/runner/verify-local.mjs',
      "import '../desktop/verify-dual-windows.mjs'",
    ],
  ])
    assert.equal(await report(path, code), 1, path + ' ' + code);
  for (const [path, code] of [
    ['tools/dev/local.mjs', "void import('./mac.mjs')"],
    ['tools/dev/doctor.mjs', "void import('../build/setup-desktop.mjs')"],
    ['tools/build/module-build.mjs', "void import('./setup-desktop.mjs')"],
    ['tools/dev/windows-local.mjs', "import './windows-session.mjs'"],
    ['tools/dev/mac.mjs', "import '../build/stage-apple-silicon-runtime.mjs'"],
    [
      'tools/test/runner/verify-local.mjs',
      "void import('../desktop/verify-dual-windows.mjs')",
    ],
    ['tools/dev/runtime-manifest.mjs', "import '../build/dual-inputs.mjs'"],
  ])
    assert.equal(await report(path, code), 0, path + ' ' + code);
});
