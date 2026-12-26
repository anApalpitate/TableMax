import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  writeFile,
} from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { launchDesktop } from './desktop-test.mjs';

const { io } = createRequire(resolve('apps/web/package.json'))(
  'socket.io-client',
);
const marker = '.tablemax-data.json';
const digest = /^[a-f0-9]{64}$/;

/** Test-only boot of the exact executable that will consume generated saves.
 * Keep its mutable package cache, native configuration and data in the test root. */
export async function inspectDesktopFixtureBuild(
  executablePath,
  work,
  games,
  visit,
) {
  const base = await realpath(resolve(work));
  const tempRoot = await realpath(resolve('tmp'));
  assert.ok(
    base.startsWith(tempRoot + sep),
    'Fixture build probes require an isolated workspace tmp directory',
  );
  const root = await mkdtemp(join(base, 'desktop-binding-'));
  const box = join(root, 'box');
  const dataDir = join(root, 'data');
  await mkdir(box);
  await writeFile(
    join(box, 'TableMax.config.json'),
    JSON.stringify({ dataDirectory: dataDir }) + '\n',
    { flag: 'wx' },
  );
  const session = {
    root,
    work: base,
    box,
    executablePath: resolve(executablePath),
    dataIdentity: undefined,
    games: {},
  };
  const desktop = await launchDesktop({
    executablePath: session.executablePath,
    args: ['--foundation-test', '--tablemax-test-mode'],
    env: desktopFixtureEnvironment(session, dataDir),
    timeout: 120000,
  });
  const selected = new Map();
  let socket;
  try {
    const host = await desktop.firstWindow();
    await host.waitForFunction(() => !!sessionStorage.getItem('tablemax-host'));
    const token = await host.evaluate(() =>
      sessionStorage.getItem('tablemax-host'),
    );
    assert.ok(token);
    const origin = new URL(host.url()).origin;
    assert.equal(new URL(origin).hostname, '127.0.0.1');
    const runtime = await desktop.request('runtime');
    session.runtime = {
      appVersion: runtime.appVersion,
      releaseVersion: runtime.releaseVersion,
      packaged: runtime.packaged,
      node: runtime.versions.node,
    };
    async function view() {
      const response = await fetch(origin + '/api/session/view', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      assert.equal(response.status, 200);
      return (await response.json()).view;
    }
    socket = io(origin, {
      auth: { token },
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });
    await new Promise((done, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Desktop binding probe socket timed out')),
        5000,
      );
      socket.once('room:view', () => {
        clearTimeout(timer);
        done();
      });
      socket.once('connect_error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
    async function command(command) {
      const current = await view();
      const reply = await new Promise((done, reject) =>
        socket.timeout(5000).emit(
          'room:command',
          {
            actionId: randomUUID(),
            instanceId: current.instanceId,
            revision: current.revision,
            branch: current.branch,
            command,
          },
          (error, result) => (error ? reject(error) : done(result)),
        ),
      );
      assert.equal(reply.ok, true, JSON.stringify(reply));
    }
    for (const game of games) {
      assert.ok(
        !selected.has(game.id),
        'A fixture probe must select each game only once',
      );
      await command({ type: 'select-game', gameId: game.id });
      if (game.variantId !== undefined)
        await command({ type: 'select-variant', variantId: game.variantId });
      // An authorized save proves the selected release, even if the game was
      // already selected by the program's default fresh lobby.
      await command({ type: 'join-open', open: true });
      const current = await view();
      assert.equal(current.game.id, game.id);
      assert.equal(current.game.variantId, game.variantId);
      assert.match(current.game.releaseRef, digest);
      selected.set(game.id, {
        variantId: game.variantId,
        releaseRef: current.game.releaseRef,
      });
      if (visit) await visit({ host, origin, game, current, command, view });
    }
  } finally {
    socket?.disconnect();
    await desktop.close();
  }
  const identity = JSON.parse(await readFile(join(dataDir, marker), 'utf8'));
  assert.equal(identity.schemaVersion, 1);
  assert.equal(identity.foundationFormat, 2);
  assert.equal(identity.roomFormat, 3);
  assert.match(identity.buildVersion, /^\d+\.\d+\.\d+\.\d+$/);
  assert.match(identity.buildSha256, digest);
  assert.equal(identity.buildVersion, session.runtime.appVersion);
  session.dataIdentity = {
    buildVersion: identity.buildVersion,
    buildSha256: identity.buildSha256,
  };
  const releases = JSON.parse(
    await readFile(join(box, 'games', 'index.json'), 'utf8'),
  ).releases;
  const database = new DatabaseSync(join(dataDir, 'room.sqlite'), {
    readOnly: true,
  });
  try {
    const saved = database
      .prepare('SELECT data FROM journal ORDER BY rowid')
      .all()
      .map((row) => JSON.parse(row.data));
    for (const [id, selection] of selected) {
      const release = releases[selection.releaseRef];
      const recorded = saved.findLast(
        (entry) =>
          entry._storage === 2 &&
          entry.value.manifest?.id === id &&
          entry.value.releaseRef === selection.releaseRef,
      )?.value;
      assert.ok(
        recorded,
        'The actual desktop did not save the selected release',
      );
      assert.equal(recorded?.variantId, selection.variantId);
      assert.equal(release?.gameId, id);
      assert.equal(release.variantId, selection.variantId);
      assert.match(release.code, digest);
      const moduleRoot = join(box, 'games', id, 'blobs', release.code);
      for (const entry of [
        release.module.entries.rules,
        release.module.entries.bot,
      ]) {
        const path = resolve(moduleRoot, entry);
        assert.ok(path.startsWith(moduleRoot + sep));
        const stats = await lstat(path);
        assert.ok(stats.isFile() && !stats.isSymbolicLink());
        assert.equal(await realpath(path), path);
      }
      const compatibility =
        selection.variantId === undefined
          ? release.module.compatibility
          : release.module.variants.find(
              (variant) => variant.id === selection.variantId,
            ).compatibility;
      assert.equal(recorded.manifest.gameVersion, compatibility.gameVersion);
      assert.equal(recorded.manifest.rulesVersion, compatibility.rulesVersion);
      assert.equal(recorded.manifest.stateVersion, compatibility.stateVersion);
      session.games[id] = {
        dataIdentity: session.dataIdentity,
        manifest: recorded.manifest,
        ...selection,
        moduleRoot,
        rulesEntry: release.module.entries.rules,
        botEntry: release.module.entries.bot,
        strategyVersion: compatibility.strategyVersion,
      };
    }
  } finally {
    database.close();
  }
  await writeFile(
    join(root, 'binding.json'),
    JSON.stringify(session, null, 2) + '\n',
    { flag: 'wx' },
  );
  return session;
}

export function desktopFixtureEnvironment(binding, dataDir, additions = {}) {
  const directory = resolve(dataDir);
  assert.ok(
    directory.startsWith(binding.work + sep),
    'Fixture database path must stay inside its isolated test root',
  );
  return {
    ...additions,
    TABLEMAX_DATA_DIR: directory,
    TABLEMAX_BOX_DIRECTORY: binding.box,
    TABLEMAX_PORT: '0',
    TABLEMAX_HOST: '127.0.0.1',
    TABLEMAX_AUTO_MAINTENANCE: '0',
    TABLEMAX_INSTALLATION_HEALTH_PIPE: undefined,
    TABLEMAX_INSTALLATION_HEALTH_TOKEN: undefined,
    TABLEMAX_INSTALLATION_INDEPENDENT: undefined,
    TABLEMAX_WEB_DEV_URL: undefined,
    TABLEMAX_PROTOTYPE_URL: undefined,
    NODE_PATH: undefined,
  };
}
