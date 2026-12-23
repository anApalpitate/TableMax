import { afterEach, expect, it } from 'vitest';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { PackageStore, readPreinstalledMapping } from './store';
import { PROJECT_GAME_PUBLIC_KEY } from './project-public-key';
import { createService } from '../service';
import { createGameRegistry } from '../game-registry';
import { RoomCoordinator, type Save } from '@tablemax/platform-core';
import { WorkerBotExecutor } from '../bot-executor';

import {
  copyPreinstalled,
  currentReleases,
  catalog,
  currentFixtureCompatible,
  packagedWorkerPath,
} from './preinstalled.fixture';
const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0))
    rmSync(root, { recursive: true, force: true });
});
function fixture(payload = true) {
  const temporaryRoot = resolve(process.env.TABLEMAX_TEST_TMP_ROOT ?? 'tmp');
  mkdirSync(temporaryRoot, { recursive: true });
  const root = mkdtempSync(join(temporaryRoot, 'preinstalled-games-'));
  roots.push(root);
  const webDir = join(root, 'app', 'web');
  const source = join(root, 'app', 'preinstalled-games');
  mkdirSync(webDir, { recursive: true });
  writeFileSync(join(webDir, 'index.html'), '<html>isolated bootstrap</html>');
  if (payload) copyPreinstalled(source);
  const options = {
    root: join(root, 'games'),
    publicKey: PROJECT_GAME_PUBLIC_KEY,
    protectedReleaseIds: () => [],
    fetch: (() => {
      throw new Error('bootstrap must be offline');
    }) as typeof fetch,
  };
  return {
    root,
    source,
    options,
    config: {
      dataDir: join(root, 'data'),
      gamesDir: options.root,
      webDir,
      host: '127.0.0.1',
      port: 0,
      playMode: 'test' as const,
    },
  };
}

it.skipIf(!currentFixtureCompatible)(
  'validates the full parent chain even after opening the original verified directory',
  async () => {
    const f = fixture();
    const store = new PackageStore(f.options);
    await store.importPreinstalled(f.source);
    const before = readFileSync(join(f.options.root, 'index.json'));
    const alias = join(f.root, 'linked-app');
    symlinkSync(
      join(f.root, 'app'),
      alias,
      process.platform === 'win32' ? 'junction' : 'dir',
    );
    try {
      await expect(
        store.importPreinstalled(join(alias, 'preinstalled-games')),
      ).rejects.toThrow('preinstalled-link-rejected');
      expect(
        readFileSync(join(f.options.root, 'index.json')).equals(before),
      ).toBe(true);
    } finally {
      unlinkSync(alias);
    }
  },
);

it.skipIf(!currentFixtureCompatible)(
  'keeps identical verified metadata untouched on restart but repairs a changed catalog and receipt',
  async () => {
    const f = fixture();
    const open = async () => {
      const store = new PackageStore(f.options);
      expect(await store.importPreinstalled(f.source)).toHaveLength(
        currentReleases.length,
      );
      expect(store.snapshot().unavailableReleaseIds).toEqual([]);
    };
    await open();
    const receipts = join(f.options.root, '.preinstalled');
    const names = readdirSync(receipts);
    expect(names).toHaveLength(1);
    const files = [
      join(f.options.root, 'catalog.json'),
      join(receipts, names[0]!),
    ];
    const expected = files.map((p) => readFileSync(p));
    for (const f of files) utimesSync(f, 1000000000, 1000000000);
    const stamps = files.map((p) => statSync(p).mtimeMs);
    await open();
    expect(files.map((p) => statSync(p).mtimeMs)).toEqual(stamps);
    files.forEach((p, i) => {
      const invalid = Buffer.from(expected[i]!);
      invalid[0] = 0;
      writeFileSync(p, invalid);
      utimesSync(p, 1000000000, 1000000000);
    });
    await open();
    files.forEach((p, i) =>
      expect(readFileSync(p).equals(expected[i]!)).toBe(true),
    );
  },
);

it.skipIf(!currentFixtureCompatible)(
  'bootstraps all current compatible signed gameplays before the full service opens, with no network or restart required',
  async () => {
    const f = fixture();
    const service = await createService(f.config);
    try {
      expect(service.installation.currentMappingSha256).toBe(
        createHash('sha256')
          .update(readFileSync(join(f.source, 'bootstrap.json')))
          .digest('hex'),
      );
      const inspected = new PackageStore(f.options);
      await inspected.importPreinstalled(f.source);
      const installed = inspected.snapshot();
      expect(Object.keys(installed.index.releases)).toHaveLength(
        currentReleases.length,
      );
      expect(installed.unavailableReleaseIds).toEqual([]);
      for (const [method, url] of [
        ['GET', '/api/game-packages'],
        ['POST', '/api/game-packages/manage'],
        ['POST', '/api/game-packages/import'],
      ] as const) {
        const response = await service.app.inject({
          method,
          url,
          headers: { authorization: 'Bearer ' + service.hostToken },
          ...(method === 'POST' ? { payload: { operation: 'refresh' } } : {}),
        });
        expect(response.statusCode).toBe(404);
      }
      expect(service.room.view().game?.id).toBe('pokemon-encounters');
      expect(service.room.view().game?.variantId).toBe('original');
      const store = new PackageStore(f.options);
      const before = readFileSync(join(f.options.root, 'index.json'));
      await store.importPreinstalled(f.source);
      expect(store.currentMappingSha256).toBe(
        service.installation.currentMappingSha256,
      );
      expect(readFileSync(join(f.options.root, 'index.json'))).toEqual(before);
      for (const release of currentReleases) {
        expect(store.resolveModule(release.releaseId)).toBeDefined();
        const code = catalog.blobs.find((blob) => blob.id === release.code)!;
        const base = '/game-packages/' + release.releaseId + '/';
        for (const path of [
          release.module.entries.web,
          ...(release.module.styles ?? []),
        ]) {
          const response = await service.app.inject(base + path);
          expect(response.statusCode, release.gameId + ':' + path).toBe(200);
          expect(
            createHash('sha256').update(response.rawPayload).digest('hex'),
          ).toBe(code.files.find((file) => file.path === path)?.sha256);
          for (const encoding of ['br', 'gzip']) {
            const packed = await service.app.inject({
              url: base + path,
              headers: { 'accept-encoding': encoding },
            });
            expect(packed.headers['content-encoding']).toBe(encoding);
            expect(packed.headers.vary).toContain('Accept-Encoding');
            const decoded =
              encoding === 'gzip'
                ? gunzipSync(packed.rawPayload)
                : brotliDecompressSync(packed.rawPayload);
            expect(decoded.equals(response.rawPayload)).toBe(true);
          }
        }
        const details = await service.app.inject(
          '/api/game-packages/releases/' + release.releaseId + '/details',
        );
        expect(details.statusCode, release.gameId).toBe(200);
        expect(details.json().id).toBe(release.gameId);
      }
    } finally {
      await service.close();
    }
    // A default untouched lobby legitimately has no save; the full payload still
    // provides its default on reopening without changing persistence semantics.
    const reopened = await createService(f.config);
    try {
      expect(reopened.room.view().game?.id).toBe('pokemon-encounters');
      expect(reopened.room.view().game?.variantId).toBe('original');
    } finally {
      await reopened.close();
    }
  },
  30000,
);

it.skipIf(!currentFixtureCompatible)(
  'loads each bundled gameplay and saves an authorized decision from the actual packaged Worker',
  async () => {
    const f = fixture();
    const store = new PackageStore(f.options);
    await store.importPreinstalled(f.source);
    const registry = createGameRegistry(false, store);
    const workerPath = packagedWorkerPath();
    const executor = new WorkerBotExecutor(workerPath, (task) => {
      const installed = store.resolveModule(task.releaseRef!)!;
      return join(installed.root, installed.release.module.entries.bot);
    });
    for (const release of currentReleases) {
      const loaded = await registry.load(release.gameId, release.variantId);
      let saved: Save | null = null;
      const repository = {
        load: () => structuredClone(saved),
        save: (value: Save) => {
          saved = structuredClone(value);
        },
      };
      const room = new RoomCoordinator(
        loaded.rules,
        loaded.bot,
        repository,
        undefined,
        'test',
        registry,
        undefined,
        release.variantId,
        release.releaseId,
      );
      const host = async (
        command: import('@tablemax/protocol').Command['command'],
      ) => {
        const view = room.view(room.hostToken);
        expect(
          (
            await room.command(room.hostToken, {
              actionId: crypto.randomUUID(),
              instanceId: view.instanceId,
              revision: view.revision,
              branch: view.branch,
              command,
            })
          ).ok,
          release.gameId,
        ).toBe(true);
      };
      for (let i = 0; i < loaded.rules.manifest.players.min; i++)
        await host({ type: 'add-bot', name: 'Bundled ' + i });
      await host({ type: 'start' });
      const task = room.botTask()!;
      expect(task.releaseRef).toBe(release.releaseId);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2000);
      try {
        const result = await executor.execute(task, controller.signal);
        expect(
          (
            await room.submitBot(
              task,
              result.action,
              result.memory,
              result.random,
            )
          ).ok,
          release.gameId,
        ).toBe(true);
      } finally {
        clearTimeout(timeout);
      }
      const before = repository.load()!;
      const restored = await RoomCoordinator.open(registry, repository);
      expect(restored.view().game?.releaseRef, release.gameId).toBe(
        release.releaseId,
      );
      expect(restored.view().gameView).toEqual(room.view().gameView);
      expect(restored.view().paused).toBe(true);
      const after = repository.load()!;
      expect(after.snapshot).toEqual(before.snapshot);
      expect(after.history).toEqual(before.history);
      expect(after.seats).toEqual(before.seats);
    }
  },
  30000,
);

it.skipIf(!currentFixtureCompatible)(
  'repairs corrupt, missing and uninstalled modules from the full payload',
  async () => {
    const f = fixture();
    const store = new PackageStore(f.options);
    await store.importPreinstalled(f.source);
    const uno = currentReleases.find((r) => r.gameId === 'uno')!;
    const unoRulesPath = join(
      f.options.root,
      uno.gameId,
      'blobs',
      uno.code,
      uno.module.entries.rules,
    );
    const originalRules = readFileSync(unoRulesPath);
    const damagedRules = Buffer.from(originalRules);
    damagedRules[0] = damagedRules[0]! ^ 0xff;
    writeFileSync(unoRulesPath, damagedRules);
    await new PackageStore(f.options).importPreinstalled(f.source);
    expect(readFileSync(unoRulesPath)).toEqual(originalRules);
    rmSync(join(f.options.root, uno.gameId, 'blobs', uno.code), {
      recursive: true,
    });
    const restarted = new PackageStore(f.options);
    expect(restarted.resolveModule(uno.releaseId)).toBeUndefined();
    await restarted.importPreinstalled(f.source);
    expect(restarted.resolveModule(uno.releaseId)).toBeDefined();
    restarted.uninstall(uno.releaseId);
    await new PackageStore(f.options).importPreinstalled(f.source);
    const reopened = new PackageStore(f.options);
    await reopened.importPreinstalled(f.source);
    expect(reopened.resolveModule(uno.releaseId)).toBeDefined();
  },
  30000,
);

it.skipIf(!currentFixtureCompatible)(
  'rejects corrupt or absent complete payloads without changing saved bytes',
  async () => {
    const f = fixture();
    const store = new PackageStore(f.options);
    await store.importPreinstalled(f.source);
    const before = readFileSync(join(f.options.root, 'index.json'));
    writeFileSync(
      join(f.source, 'blobs', currentReleases[0]!.code + '.zip'),
      'corrupt',
    );
    await expect(store.importPreinstalled(f.source)).rejects.toThrow(
      'archive-hash-mismatch',
    );
    expect(readFileSync(join(f.options.root, 'index.json'))).toEqual(before);
    const absent = fixture(false);
    await expect(createService(absent.config)).rejects.toMatchObject({
      message: 'data-payload-invalid',
      cause: expect.objectContaining({ message: 'missing-preinstalled-games' }),
    });
    await expect(
      new PackageStore(absent.options).importPreinstalled(absent.source),
    ).rejects.toThrow('missing-preinstalled-games');
  },
  30000,
);

it.skipIf(!currentFixtureCompatible)(
  'uses only bundled releases after restart despite an invalid cached catalog',
  async () => {
    const f = fixture();
    const store = new PackageStore(f.options);
    await store.importPreinstalled(f.source);
    const registry = createGameRegistry(false, store);
    expect(
      registry
        .catalog()
        .find((g) => g.id === 'avalon')
        ?.variants?.map((v) => v.id),
    ).toEqual(['configured']);
    for (const release of currentReleases) {
      expect(store.current(release.gameId, release.variantId)?.releaseId).toBe(
        release.releaseId,
      );
      expect(
        (await registry.load(release.gameId, release.variantId)).releaseRef,
      ).toBe(release.releaseId);
    }
    writeFileSync(
      join(f.options.root, 'catalog.json'),
      'invalid old cached directory',
    );
    const restarted = new PackageStore(f.options);
    await restarted.importPreinstalled(f.source);
    expect(restarted.current('avalon', 'configured')?.releaseId).toBe(
      store.current('avalon', 'configured')?.releaseId,
    );
  },
  30000,
);

it.skipIf(currentFixtureCompatible)(
  'rejects the preserved pre-baseline module protocol without changing payload files',
  () => {
    const f = fixture();
    const bootstrapBefore = readFileSync(join(f.source, 'bootstrap.json'));
    const catalogBefore = readFileSync(join(f.source, 'catalog.json'));
    expect(() =>
      readPreinstalledMapping(f.source, PROJECT_GAME_PUBLIC_KEY),
    ).toThrow('incompatible-preinstalled-release');
    expect(readFileSync(join(f.source, 'bootstrap.json'))).toEqual(
      bootstrapBefore,
    );
    expect(readFileSync(join(f.source, 'catalog.json'))).toEqual(catalogBefore);
  },
);
