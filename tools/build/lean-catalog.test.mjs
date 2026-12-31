import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { leanCatalogPlugin } from './lean-catalog.mjs';
import {
  removeDevelopmentClients,
  removeDevelopmentDetails,
} from './module-build.mjs';

test('development transform drops detailed module imports before bundling', async () => {
  const root = await mkdtemp(
    resolve(process.env.TABLEMAX_TASK_TMP ?? 'tmp', 'lean-catalog-'),
  );
  try {
    const directory = resolve(root, 'games/example');
    await mkdir(directory, { recursive: true });
    await mkdir(resolve(root, 'games/no-manifest'));
    await writeFile(
      resolve(directory, 'game-module.json'),
      JSON.stringify({
        id: 'example',
        order: 1,
        internal: false,
        catalog: {
          id: 'example',
          name: 'Example',
          min: 2,
          max: 6,
          internalOnly: true,
        },
        library: { tags: ['cards'], searchTerms: ['alias'] },
        cover: 'assets/games/example/cover.webp',
        introduction: { lead: 'DO_NOT_BUNDLE_DETAILED_RULES' },
        entries: { web: 'DO_NOT_BUNDLE_WEB_ENTRY' },
        compatibility: { sdk: 1, protocol: 8, webHost: 1 },
        budgets: { basis: 'DO_NOT_BUNDLE_BUDGETS' },
      }),
    );
    const watched = [];
    const plugin = leanCatalogPlugin(root);
    const directories = [];
    plugin.configureServer({
      watcher: { add: (folder) => directories.push(folder) },
    });
    const output = await plugin.transform.call(
      { addWatchFile: (file) => watched.push(file) },
      'const definitions=import.meta.glob("game-module.json",{eager:true});',
      resolve(root, 'apps/web/src/catalog.ts'),
    );
    assert.match(output, /Example/);
    assert.match(output, /\?url/);
    assert.match(output, /alias/);
    assert.doesNotMatch(
      output,
      /DO_NOT_BUNDLE|import\.meta\.glob|internalOnly/,
    );
    assert.deepEqual(directories, [resolve(root, 'games')]);
    assert.deepEqual(watched, [resolve(directory, 'game-module.json')]);
    await writeFile(
      resolve(directory, 'game-module.json'),
      JSON.stringify({
        id: 'example',
        compatibility: { sdk: 1, protocol: 8, webHost: 1 },
        variants: [
          {
            id: 'obsolete',
            compatibility: { sdk: 1, protocol: 7, webHost: 1 },
          },
        ],
      }),
    );
    await assert.rejects(
      plugin.transform.call(
        { addWatchFile() {} },
        '',
        resolve(root, 'apps/web/src/catalog.ts'),
      ),
      /Incompatible development game/,
    );
    assert.equal(
      await plugin.transform('', resolve(root, 'apps/web/src/other.ts')),
      undefined,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('production strips development detail globs and refuses missing boundaries', () => {
  const code =
    'import x from "x";\nconst development=import.meta.glob("all-source-details");\nconst cached=new Map();\nexport function details(){}';
  const transformed = removeDevelopmentDetails(code);
  assert.doesNotMatch(transformed, /all-source-details|import\.meta\.glob/);
  assert.match(transformed, /const development=\{\};/);
  assert.match(transformed, /const cached=new Map/);
  assert.throws(
    () => removeDevelopmentDetails('const development={};'),
    /boundary/,
  );
});

test('production and incremental discovery omit both source client glob maps only', () => {
  const source = [
    'const title = "const development";',
    'const development = { first: import.meta.glob("initial"), retry: import.meta.glob("alternate") };',
    'const loaded = new Map();',
    'const extra = import.meta.glob("required");',
  ].join('\n');
  const built = removeDevelopmentClients(source);
  assert.doesNotMatch(built, /initial|alternate/);
  assert.match(built, /const title = "const development"/);
  assert.match(built, /const loaded = new Map/);
  assert.match(built, /import\.meta\.glob\("required"\)/);
  assert.throws(
    () =>
      removeDevelopmentClients(
        source.replace('const loaded', 'const other = 1; const loaded'),
      ),
    /boundary/,
  );
});
