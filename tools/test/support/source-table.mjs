import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve, relative } from 'node:path';
import {
  activeTask,
  recordScene,
  recordOutputs,
} from '../../maintenance/task-outputs.mjs';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { godotWebPlugin } from '../../build/godot-web.mjs';
import { retryChunks } from '../../build/retry-chunks.mjs';
import { readTarget, targetIssues, togetherRange } from './scene-probe.mjs';
import { materializeScene } from './scene-bundle.mjs';
import { countSceneInputs, measureSceneDocument } from './scene-audit.mjs';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { captureBrowserScreenshot } from './screenshots.mjs';
import { safeHttpPort } from '../fixtures/safe-http-port.ts';
import { createService } from '../../../apps/server/src/service.ts';
import { readCurrentSave } from '../../../apps/server/src/save-audit.ts';
import { RandomSource } from '../../../packages/platform-core/src/random.ts';
import { AVATAR_PRESETS } from '../../../packages/protocol/src/avatars.ts';
import {
  assertRotation,
  phoneBox,
  phoneTable,
  assertViewport,
  compareCoverage,
  layoutBranch,
  parseViewportOptions,
  summarizeViewports,
  seekBoundary,
} from './viewport-matrix.mjs';

export const digest = (bytes) =>
  createHash('sha256').update(bytes).digest('hex');

// Local tools subscribe to the fixture's semantic checkpoints, never to its
// command channel. Only test clients and metadata can reach the observer.
let review;
export function attachSceneReview(observer) {
  assert(!review && typeof observer?.visit === 'function');
  review = observer;
  return () => {
    review = undefined;
  };
}

async function inventory(game) {
  const files = execFileSync(
    'git',
    [
      'ls-files',
      '--cached',
      '--others',
      '--exclude-standard',
      '-z',
      '--',
      'apps/web/src',
      'apps/web/pilot/manila/world',
      'tools/pilot/surface.gd',
      'apps/web/index.html',
      'apps/server/src',
      'packages',
      'pnpm-lock.yaml',
      'assets/platform',
      ...(game === 'catalog'
        ? ['assets/games', 'games', 'tools/test/platform/verify-orb-layout.mjs']
        : [
            'assets/games/' + game,
            'games/' + game,
            'tools/test/games/' + game,
          ]),
      'tools/test/support/source-table.mjs',
      'tools/test/support/table-scene.mjs',
      'tools/test/support/table-readability.mjs',
      'tools/build/scene',
      'tools/build/pack-table.mjs',
      'tools/build/godot-web.mjs',
      'tools/build/retry-chunks.mjs',
      'tools/build/scene-worker.js',
      'tools/maintenance/task-outputs.mjs',
      'tools/test/support/scene-probe.mjs',
      'tools/test/support/scene-bundle.mjs',
      'tools/test/support/scene-audit.mjs',
      ...(review?.inputs ?? []),
      'tools/test/support/scene-sweep.mjs',
      'tools/test/box/verify-living-room.mjs',
      'tools/test/box/verify-lobby-details.mjs',
      'tools/test/platform/verify-table-response.mjs',
      'tools/test/platform/verify-table-latency.mjs',
      'tools/test/support/table-latency.mjs',
      'tools/test/box/verify-landscape.mjs',
      'tools/test/box/verify-table-preferences.mjs',
      'tools/test/platform/verify-scene-frames.mjs',
      'tools/test/platform/verify-table-readability.mjs',
      'tools/test/platform/verify-table-interruptions.mjs',
      'tools/test/platform/verify-table-switch.mjs',
      'tools/test/platform/verify-full-table.mjs',
      'tools/test/platform/verify-webkit-tables.mjs',
      'tools/dev/scene-studio.mjs',
      'tools/dev/scene-editor.mjs',
      'tools/dev/scene-editor.css',
      'tools/test/support/scene-preview.mjs',
      'tools/test/support/scene-preview.html',
      'tools/test/support/frame-sample.mjs',
      'tools/test/support/motion-check.mjs',
      'tools/test/support/playback-sample.mjs',
      'tools/test/support/playing-clips.mjs',
      'tools/test/support/blocked-save.mjs',
      'tools/test/support/bid-entry.mjs',
      'tools/test/fixtures/safe-http-port.ts',
      'tools/test/support/viewport-matrix.mjs',
      'tools/test/support/browser-test.mjs',
      'tools/test/support/screenshots.mjs',
    ],
    { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
  )
    .split('\0')
    .filter(Boolean)
    .sort();
  const result = {};
  for (const file of files) result[file] = digest(await readFile(file));
  return result;
}

// Compile the actual application with the development client loader. No changes to
// the production entry, package registry, installed games or working save directory.
const joint = process.argv[4] === '--joint';
const samplingArgs = () => process.argv.slice(joint ? 5 : 4);
// The original SDK Screen remains a separate compatibility target. Only the
// isolated Vite fixture omits the optional scene adapter for those tests.
export function verifyScreen(game, run) {
  return verifyTable(game, run, undefined, { screenOnly: true });
}

export function verifyBidding(game, run) {
  return verifyTable(game, run, parseViewportOptions(game, samplingArgs()), {
    screenOnly: true,
  });
}

async function runMenus(env, menus, run) {
  const comparison = menus.length > 1;
  env.report.menuOrder = menus.map(({ mode }) => mode);
  const batches = {};
  for (const { mode, checks, probe } of menus) {
    const work = comparison ? join(env.work, mode) : env.work;
    const output = comparison ? join(env.output, mode) : env.output;
    const report = comparison
      ? {
          ...env.report,
          captures: [],
          errors: [],
          started: new Date().toISOString(),
        }
      : env.report;
    if (comparison) {
      await mkdir(work);
      await mkdir(output);
    }
    const matrix = (report.matrix = {
      mode,
      checks,
      rows: [],
      ...(probe && { probe, search: [] }),
    });
    const start = performance.now();
    try {
      await run({ ...env, work, output, report, matrix });
      assert.deepEqual(report.errors, []);
      if (probe)
        assert(
          matrix.search.length &&
            matrix.search.every(
              ({ scene }) =>
                matrix.rows.filter((r) => r.scene === scene && r.desired)
                  .length === 3,
            ),
          'Missing actual boundary coverage',
        );
      matrix.summary = summarizeViewports(matrix.rows);
      assert.ok(
        matrix.rows.every(
          (row) => Number.isFinite(row.elapsedMs) && row.elapsedMs > 0,
        ),
        'Missing measurement time',
      );
      if (mode === 'core') assert.ok(matrix.summary.sizes.length <= 5);
      assert.deepEqual([...matrix.summary.fullSizes].sort(), [
        '1280x720',
        '844x390',
      ]);
      report.result = 'passed';
    } catch (error) {
      report.result = 'failed';
      report.failure = String(error.message).slice(0, 500);
      throw error;
    } finally {
      matrix.elapsedMs = performance.now() - start;
      batches[mode] = matrix;
      if (comparison) {
        report.ended = new Date().toISOString();
        await writeFile(
          join(output, 'report.json'),
          JSON.stringify(report, null, 2) + '\n',
        );
      }
    }
  }
  if (comparison) {
    env.report.menus = Object.fromEntries(
      Object.entries(batches).map(([mode, { summary, elapsedMs }]) => [
        mode,
        { summary, elapsedMs, report: mode + '/report.json' },
      ]),
    );
    const comparison = (env.report.comparison = compareCoverage(batches));
    assert.ok(
      comparison.combinationsSaved > 0,
      'No reduction in role/scene/size combinations',
    );
    assert.deepEqual(
      comparison.missingChecks,
      [],
      'Legacy check missing from risk replay',
    );
    assert.deepEqual(comparison.missingBranches, [], 'Missing layout branch');
  }
}

export async function verifyTable(
  game,
  run,
  menus,
  {
    interactiveStudio = false,
    studio = false,
    historyCache = false,
    match,
    webkitFixture = false,
    screenOnly = false,
  } = {},
) {
  assertWorkspaceRoot();
  assert(
    !interactiveStudio || !process.env.TABLEMAX_TEST_HISTORY_RUN_ID,
    'Registered checks stay headless',
  );
  const [task, id] = process.argv.slice(2);
  const extra = samplingArgs();
  if (match) {
    assert(!joint && !menus && /^[a-z][a-z0-9-]*-\d+$/.test(match));
    assert.deepEqual(extra, ['--match=' + match]);
    extra.shift();
  }
  if (joint)
    assert(
      !process.env.TABLEMAX_SCENE_SET && !review && !studio,
      'Joint scene must be complete and independent',
    );
  assert.ok(
    (menus || !extra.length) &&
      [task, id, game].every((s) => s && /^[a-z0-9][a-z0-9-]{0,69}$/.test(s)),
    'Expected a unique task and run ID',
  );
  const area = extra.length ? 'matrix' : 'ui';
  const tracked = activeTask(process.cwd(), task);
  const scenes = new Set();
  const work = resolve('tmp', task, area, id);
  const output = resolve('artifacts/maintenance', task, area, id);
  await mkdir(resolve(work, '..'), { recursive: true });
  await mkdir(resolve(output, '..'), { recursive: true });
  await mkdir(work);
  await mkdir(output);
  process.env.TABLEMAX_AUTO_MAINTENANCE = '0';
  process.env.TABLEMAX_TEST_MAINTENANCE = '0';
  process.env.TEMP = process.env.TMP = work;
  const { launchTestBrowser } = await import('./browser-test.mjs');

  const report = {
    game,
    task,
    id,
    joint,
    node: process.version,
    head: execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
    }).trim(),
    scope:
      'Source App, isolated loopback service + SQLite, simulated clients. Not human, LAN, native or installation evidence.',
    started: new Date().toISOString(),
    captures: [],
    errors: [],
    result: 'running',
  };
  if (joint || process.env.TABLEMAX_SCENE_AUDIT === '1')
    report.audit = {
      version: 2,
      fixtures: [],
      clients: [],
      screenshotMs: 0,
      pngBytes: 0,
    };
  let browser;
  try {
    const files = await inventory(game);
    const input = JSON.stringify(files, null, 2) + '\n';
    report.inputSha256 = digest(input);
    if (screenOnly) report.presentation = 'sdk-screen';
    await writeFile(join(output, 'inputs.json'), input);
    const buildStart = performance.now();
    const bundle = await materializeScene(
      resolve('tmp', task),
      await build({
        configFile: false,
        mode: 'production',
        envFile: false,
        publicDir: false,
        root: resolve('apps/web'),
        cacheDir: join(work, 'vite'),
        plugins: [
          screenOnly && {
            name: 'sdk-screen-fixture',
            enforce: 'pre',
            transform(code, id) {
              if (
                id.replaceAll('\\', '/') !==
                resolve('games', game, 'web/index.tsx').replaceAll('\\', '/')
              )
                return;
              return code + '\ndelete client.table;\n';
            },
          },
          react(),
          godotWebPlugin(),
          retryChunks(),
          studio && {
            name: 'isolated-scene-editor',
            async generateBundle() {
              this.emitFile({
                type: 'asset',
                fileName: 'assets/scene-editor.css',
                source: await readFile('tools/dev/scene-editor.css'),
              });
            },
          },
        ],
        resolve: { dedupe: ['react', 'react-dom'] },
        define: { 'import.meta.env.PROD': 'false' },
        build: {
          write: false,
          outDir: join(work, 'web'),
          // Mirror the module build. Short sounds otherwise become data: media
          // that the service's same-origin policy correctly refuses to load.
          assetsInlineLimit: 0,
          emptyOutDir: false,
          target: ['chrome110', 'safari16'],
        },
        logLevel: 'error',
      }),
    );
    const { webDir } = bundle;
    report.web = bundle.binding;
    if (tracked && bundle.binding.written)
      recordOutputs(
        process.cwd(),
        task,
        'bundle',
        bundle.entries.map(
          (name) =>
            tracked.work + '/web-' + bundle.binding.signature + '/' + name,
        ),
        { run: id, disposable: true },
      );
    if (report.audit) report.audit.buildMs = performance.now() - buildStart;
    browser = await launchTestBrowser({
      // The macOS headless shell otherwise forces CPU SwiftShader for WebGL.
      ...(process.platform === 'darwin'
        ? { args: ['--enable-gpu', '--use-angle=metal'] }
        : { channel: 'msedge' }),
      webkitFixture,
      headless: !interactiveStudio,
      ...(historyCache
        ? { ignoreDefaultArgs: ['--disable-back-forward-cache'] }
        : {}),
    });
    report.browser = browser.version();
    const runStart = performance.now();
    const env = {
      work,
      webDir,
      browser,
      report,
      output,
      scenes,
      memoryOnly: Boolean(
        tracked &&
        !joint &&
        !studio &&
        !review &&
        !report.audit &&
        process.env.TABLEMAX_TEST_SCREENSHOTS !== 'all',
      ),
    };
    if (menus) await runMenus(env, menus, run);
    else await run(env);
    if (review) report.review = await review.finish();
    if (report.audit) report.audit.runMs = performance.now() - runStart;
    assert.deepEqual(report.errors, []);
    await bundle.verify();
    assert.ok(
      JSON.stringify(files) === JSON.stringify(await inventory(game)),
      'Source inputs changed during run',
    );
    report.result = 'passed';
  } catch (error) {
    report.result = 'failed';
    report.failure = String(error.message).slice(0, 500);
    throw error;
  } finally {
    await browser?.close();
    report.ended = new Date().toISOString();
    await writeFile(
      join(output, 'report.json'),
      JSON.stringify(report, null, 2) + '\n',
    );
    if (tracked) recordScene(process.cwd(), report, area, scenes);
    console.log(
      JSON.stringify({
        id,
        game,
        result: report.result,
        output,
        captures: report.captures.length,
        errors: report.errors,
      }),
    );
  }
}

export async function withTable(
  env,
  {
    game,
    scene,
    seed,
    names,
    lobby = false,
    catalog = false,
    surface: defaultSurface,
  },
  run,
) {
  const { browser, report, output, work, webDir } = env;
  env.scenes?.add(
    relative(process.cwd(), join(work, scene)).replaceAll('\\', '/'),
  );
  // Windows can allocate a Fetch-blocked port (for example, 4045) for port 0.
  const port = await safeHttpPort();
  if (catalog) assert.equal(report.game, 'catalog');
  const service = await createService(
    { dataDir: join(work, scene), webDir, host: '127.0.0.1', port },
    catalog
      ? undefined
      : {
          bot: game.bot,
          variantId: game.variantId,
          rules: {
            ...game.rules,
            initialize: (ctx) =>
              game.rules.initialize({ ...ctx, random: new RandomSource(seed) }),
          },
        },
  );
  const { room, hostToken } = service;
  let submissions = 0;
  const lastActions = new Map();
  {
    const command = room.command.bind(room);
    room.command = (...args) => {
      submissions++;
      if (args[1]?.command?.type === 'game') lastActions.set(args[0], args[1]);
      return command(...args);
    };
  }
  const clients = [];
  const reviewers = [];
  const view = (token) => room.view(token);
  const host = () => view(hostToken);
  // Lobby switches create a fresh instance at revision zero. Bind every
  // measurement to all three coordinates, keeping opaque IDs out of reports.
  const instances = new Map();
  const locationOf = ({ instanceId, branch, revision }) => {
    if (!instances.has(instanceId))
      instances.set(instanceId, instances.size + 1);
    return { generation: instances.get(instanceId), branch, revision };
  };
  const committed = () => {
    const db = new DatabaseSync(join(work, scene, 'room.sqlite'), {
      readOnly: true,
    });
    try {
      const saved = readCurrentSave(db);
      assert.equal(saved.revision, host().revision);
      const state = saved.snapshot.state;
      game.rules.validateState(
        state,
        saved.seats.map((s) => s.id),
      );
      return state;
    } finally {
      db.close();
    }
  };
  const send = async (token, command) => {
    const { instanceId, branch, revision } = view(token);
    const result = await room.command(token, {
      actionId: randomUUID(),
      instanceId,
      branch,
      revision,
      command,
    });
    assert.ok(result.ok, result.reason);
  };
  const act = (token, action) =>
    send(token, { type: 'game', decisionId: view(token).decisionId, action });
  try {
    assert.equal(await service.listen(), port);
    const origin = 'http://127.0.0.1:' + port;
    (report.loopbackPorts ??= []).push({ scene, port });
    const tokens = [];
    // The historical captures started at avatar-20. Continue from the first
    // preset once we reach the end instead of inventing IDs for larger tables.
    const firstAvatar = AVATAR_PRESETS.findIndex(
      ({ id }) => id === 'avatar-20',
    );
    assert.ok(firstAvatar >= 0 && names.length <= AVATAR_PRESETS.length);
    for (const [index, name] of names.entries()) {
      const { token } = await room.join(
        name,
        undefined,
        AVATAR_PRESETS[(firstAvatar + index) % AVATAR_PRESETS.length].id,
      );
      tokens.push(token);
      await send(token, { type: 'ready', ready: true });
    }
    if (!lobby) await send(hostToken, { type: 'start' });
    if (report.audit)
      report.audit.fixtures.push({
        scene,
        seed,
        seats: names.length,
        lobby,
        catalog,
        game: host().game?.id,
        initialRevision: host().revision,
      });
    // An explicit choice exercises the corresponding user-visible table.
    // Leave storage untouched for default, upgrade and preference-switch tests.
    const open = async (
      device,
      token = hostToken,
      { surface = defaultSurface, entryPortrait = false } = {},
    ) => {
      assert.ok(
        surface === undefined || surface === 'spatial' || surface === 'flat',
      );
      if (surface !== undefined) {
        report.tablePreferences ??= {};
        report.tablePreferences[scene] ??= [];
        report.tablePreferences[scene].push({ device, surface });
      }
      const phone = device === 'phone';
      const admin = device === 'host';
      const isWebKit = browser.browserType().name() === 'webkit';
      assert.equal(admin, token === hostToken);
      const expectedSeat = view(token).self?.seatId;
      const opened = performance.now();
      const page = await browser.newPage({
        viewport: phone
          ? entryPortrait
            ? phoneBox
            : phoneTable
          : { width: 1280, height: 720 },
        ...(phone
          ? {
              hasTouch: true,
              isMobile: true,
              userAgent: isWebKit
                ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
                : 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
            }
          : {}),
        reducedMotion: 'reduce',
      });
      clients.push(page);
      page.setDefaultTimeout(8000);
      page.on('pageerror', (e) => report.errors.push(e.message.slice(0, 160)));
      await page.route('**/*', (route) => {
        if (new URL(route.request().url()).origin === origin)
          return route.continue();
        report.errors.push('Unexpected external request');
        return route.abort();
      });
      await page.addInitScript(
        ({ admin, token, origin, isWebKit, surface }) => {
          if (location.origin !== origin) return;
          if (surface !== undefined)
            localStorage.setItem(
              'tablemax-spatial-tables-v1',
              surface === 'flat' ? 'flat' : '3d',
            );
          if (isWebKit) {
            localStorage.setItem('tablemax-sound-muted', 'true');
            const play = HTMLMediaElement.prototype.play;
            HTMLMediaElement.prototype.play = function () {
              this.muted = true;
              return play.call(this);
            };
          }
          if (admin) sessionStorage.setItem('tablemax-host', token);
          else if (token) {
            localStorage.setItem('tablemax-player', token);
          }
        },
        { admin, token, origin, isWebKit, surface },
      );
      await page.goto(
        origin + (admin ? '/host' : '/player') + (lobby ? '' : '/game'),
      );
      const frame = page;
      if (!admin) {
        await page.locator('[data-player-root]').waitFor();
        assert.equal(
          await page.locator('iframe[data-player-frame]').count(),
          0,
        );
      }
      const sync = async () => {
        const { instanceId, branch, revision } = host();
        assert.match(instanceId, /^[a-zA-Z0-9_-]+$/);
        const current = frame.locator(
          `.room-root[data-room-instance="${instanceId}"][data-room-branch="${branch}"][data-room-revision="${revision}"]`,
        );
        try {
          await current.waitFor();
        } catch (error) {
          // Log only public synchronization coordinates, never the URL or credentials.
          const observed = await frame
            .evaluate(() => {
              const root = document.querySelector('.room-root');
              const table = root?.querySelector('main[data-table-active]');
              return {
                revision: root?.dataset.roomRevision,
                table: table?.dataset.tableGame,
                width: table?.clientWidth,
                height: table?.clientHeight,
                branch: root?.dataset.roomBranch,
                visible: document.visibilityState,
                online: navigator.onLine,
              };
            })
            .catch(() => null);
          (report.syncFailures ??= []).push({
            device,
            branch,
            revision,
            observed,
          });
          throw error;
        }
        if (report.audit) await current.evaluate(countSceneInputs, origin);
      };
      await sync();
      // Only the lobby's uncredentialled entry viewport has no seat.
      // Never count this guest as the administrator or a registered player.
      const joining = token === null && lobby && phone && entryPortrait;
      const seat = joining ? null : admin ? 0 : tokens.indexOf(token) + 1;
      const clientNumber = report.audit?.clients.push({
        seat,
        scene,
        device,
        sessionReadyMs: performance.now() - opened,
      });
      const measureScreen = async (measure) => {
        await sync();
        const root = frame.locator('.room-root');
        await root.evaluate(async (el) => {
          const doc = el.ownerDocument;
          await doc.fonts.ready;
          await Promise.all(
            [...doc.images]
              .filter((i) => i.loading !== 'lazy' && i.currentSrc)
              .map((i) => i.decode()),
          );
          await new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(done)),
          );
          // The floating control animates to its new resting position on resize.
          // Do not sample halfway through that transition, or stop game clocks.
          const orb = doc.querySelector('.interaction-orb');
          for (const animation of orb?.getAnimations() ?? []) {
            if (animation instanceof CSSTransition)
              await animation.finished.catch(() => {});
          }
        });
        return root.evaluate(measure);
      };
      const capture = async (label, measure) => {
        // A phase may last several turns (e.g. a paired auction). Retain
        // every occurrence so earlier SHA records still name their own file.
        const base = [scene, device, label].join('-');
        let name = base + '.png';
        for (let i = 2; report.captures.some((c) => c.name === name); i++) {
          name = base + '-' + i + '.png';
        }
        const snapshot = host();
        const location = locationOf(snapshot);
        const metrics = await measureScreen(measure);
        const observation = report.audit
          ? await frame.locator('.room-root').evaluate(measureSceneDocument)
          : undefined;
        const start = performance.now();
        const png = env.memoryOnly
          ? await page.screenshot({ type: 'png', animations: 'disabled' })
          : await captureBrowserScreenshot(page, {
              path: join(output, name),
              animations: 'disabled',
            });
        if (report.audit) {
          report.audit.screenshotMs += performance.now() - start;
          assert.deepEqual(
            locationOf(host()),
            location,
            'Scene changed while capturing ' + name,
          );
          if (joining) {
            const entry = view(token);
            assert.equal(snapshot.status, 'lobby');
            assert.equal(entry.self.role, 'public');
            assert.equal(entry.self.seatId, null);
            assert.equal(entry.gameView, null);
            assert.deepEqual(entry.actions, []);
            assert(
              !entry.capabilities.control &&
                !entry.capabilities.manage &&
                !entry.capabilities.manageSeats,
            );
            assert(await frame.locator('#nickname').isVisible());
            assert(
              await frame.evaluate(
                () =>
                  !localStorage.getItem('tablemax-player') &&
                  !sessionStorage.getItem('tablemax-host') &&
                  !document.querySelector('main[data-table-active]'),
              ),
            );
          } else {
            assert(
              admin ? seat === 0 : seat > 0 && seat <= names.length,
              'Unregistered scene viewer',
            );
            if (!admin) assert.equal(view(token).self.seatId, expectedSeat);
          }
          report.audit.pngBytes += png.length;
        }
        report.captures.push({
          name,
          ...(env.memoryOnly && { stored: false }),
          ...(observation && {
            scene,
            device,
            label,
            clientNumber,
            seat,
            branch: location.branch,
            generation: location.generation,
            game: snapshot.game?.id,
            observation,
          }),
          sha256: digest(png),
          revision: location.revision,
          viewport: page.viewportSize(),
          metrics,
        });
        if (review?.accepts(name)) {
          const { revision, branch, instanceId } = host();
          const count = submissions;
          const verify = () => {
            const current = host();
            assert(
              current.revision === revision &&
                current.branch === branch &&
                current.instanceId === instanceId &&
                submissions === count,
              'Scene changed while reviewing',
            );
          };
          await review.visit({
            name,
            scene,
            label,
            seed,
            seats: names.length,
            device,
            branch,
            generation: location.generation,
            revision,
            signature: report.web.signature,
            input: report.inputSha256,
            browser,
            output,
            observedPage: page,
            clients: reviewers.filter((c) => !c.page.isClosed()),
            verify,
          });
          verify();
        }
        return metrics;
      };
      if (review)
        reviewers.push({
          page,
          frame,
          sync,
          measureScreen,
          device,
          seat,
          authorized: () => {
            const role = view(token).self;
            return admin
              ? role?.role === 'host'
              : role?.role === 'player' &&
                  !!role.seatId &&
                  role.seatId === expectedSeat;
          },
        });
      // A successful, single-step action in this instance. Failed writes, lobby
      // transitions, retries and rollbacks have different semantics and stay explicit.
      const checkpoint = () => ({ ...locationOf(host()), submissions });
      const commit = async (
        button,
        { observer, key, revision = host().revision } = {},
      ) => {
        const before = checkpoint();
        const target = await button.evaluate(readTarget);
        const evidence = {
          scene,
          device,
          seat,
          before,
          target,
          initialIssues: targetIssues(target),
          input: key ? 'keyboard' : phone ? 'touch' : 'mouse',
        };
        (report.actions ??= []).push(evidence);
        assert.equal(before.revision, revision, 'Stale action fixture');
        if (key) await button.press(key);
        else if (phone) await button.tap();
        else await button.click();
        const next = revision + 1;
        await (observer?.frame ?? frame)
          .locator('.room-root[data-room-revision="' + next + '"]')
          .waitFor();
        assert.deepEqual(
          checkpoint(),
          { ...before, revision: next, submissions: before.submissions + 1 },
          'Expected exactly one saved action in the same branch',
        );
        evidence.saved = checkpoint();
      };
      return {
        page,
        frame,
        sync,
        capture,
        measureScreen,
        device,
        commit,
        checkpoint,
      };
    };
    await run({
      service,
      open,
      tokens,
      act,
      host,
      view,
      send,
      hostToken,
      committed,
      submissions: () => submissions,
      retryLast: async (token, action) => {
        const message = lastActions.get(token);
        assert.deepEqual(
          message?.command.action,
          action,
          'Unexpected submitted game command',
        );
        const reply = await room.command(token, message);
        assert.ok(
          reply.ok,
          'Duplicate command did not return its stored receipt',
        );
        assert.equal(reply.revision, message.revision + 1);
      },
    });
  } catch (error) {
    for (const [index, page] of clients.entries())
      if (!page.isClosed()) {
        await captureBrowserScreenshot(page, {
          path: join(output, scene + '-failed-' + index + '.png'),
        }).catch(() => {});
      }
    throw error;
  } finally {
    for (const page of clients) await page.close();
    await service.close();
  }
}

// Inspect the actual game document. A desktop player may have a much smaller
// iframe than its outer window, and two equal viewports can represent
// different devices. Keep geometry separate from the structural signature.
function renderedLayout(
  root,
  { subject, actor, price, action, regions, targets },
) {
  const box = (el) => {
    if (!el) return null;
    const { x, y, width, height } = el.getBoundingClientRect();
    return width && height ? { x, y, width, height } : null;
  };
  const first = (selector) =>
    [...root.querySelectorAll(selector)].find((el) => box(el));
  const item = first(subject),
    lot = box(item);
  const button = first(action);
  const control = box(button);
  const group = [item, first(price), button];
  const scroller = document.scrollingElement;
  const ordinary = group.every((el) => {
    if (!el) return false;
    for (let p = el; p && p !== scroller; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (
        ['fixed', 'sticky'].includes(s.position) ||
        (s.overflowY !== 'visible' && p.scrollHeight > p.clientHeight + 1)
      )
        return false;
    }
    return true;
  });
  const structure = regions.map((selector) => {
    const el = first(selector);
    if (!el) return null;
    const style = getComputedStyle(el);
    const tracks = (v) => (v === 'none' ? 0 : v.split(' ').length);
    return [
      style.display,
      style.position,
      style.flexDirection,
      tracks(style.gridTemplateColumns),
      tracks(style.gridTemplateRows),
    ];
  });
  const clipping = {
    x: 0,
    y: 0,
    right: innerWidth,
    bottom: Math.max(innerHeight, document.documentElement.scrollHeight),
  };
  // Natural vertical page scrolling is permitted. An overflow-hidden parent
  // that cuts off part of a painting or tile is a different failure.
  for (
    let p = item?.parentElement;
    p && p !== document.body;
    p = p.parentElement
  ) {
    const r = p.getBoundingClientRect(),
      s = getComputedStyle(p);
    if (['clip', 'hidden'].includes(s.overflowX) && r.width) {
      clipping.x = Math.max(clipping.x, r.left);
      clipping.right = Math.min(clipping.right, r.right);
    }
    if (['clip', 'hidden'].includes(s.overflowY) && r.height) {
      clipping.y = Math.max(clipping.y, r.top);
      clipping.bottom = Math.min(clipping.bottom, r.bottom);
    }
  }
  const { x, y, right, bottom } = clipping;
  return {
    display: document.documentElement.dataset.playerDisplay ?? 'management',
    structure,
    initialScroll: [scrollX, scrollY],
    maxScroll: scroller.scrollHeight - scroller.clientHeight,
    ordinary,
    net: { width: innerWidth, height: innerHeight },
    lot,
    clip: { x, y, width: right - x, height: bottom - y },
    actor: box(first(actor)),
    price: box(first(price)),
    control,
    subjectRatio: lot
      ? (lot.width * lot.height) / (innerWidth * innerHeight)
      : null,
    actionDistance:
      lot && control
        ? Math.hypot(
            lot.x + lot.width / 2 - (control.x + control.width / 2),
            lot.y + lot.height / 2 - (control.y + control.height / 2),
          )
        : null,
    orb: box(document.querySelector('.interaction-orb')),
    targets: [...root.querySelectorAll(targets)].map(box).filter(Boolean),
  };
}

async function checkPhonePanel(client, action) {
  const target = client.frame.locator(action).first();
  await target.tap({ trial: true });
  const reached = await target.evaluate(readTarget);
  assert.deepEqual(targetIssues(reached), [], JSON.stringify(reached));
  await client.frame.getByRole('button', { name: '规则', exact: true }).tap();
  const dialog = client.frame.locator('dialog.overlay-panel[open]');
  await dialog.waitFor();
  const panel = await dialog.evaluate((el) => {
    const maxScroll = el.scrollHeight - el.clientHeight;
    el.scrollTop = maxScroll;
    return { maxScroll, scrolled: el.scrollTop };
  });
  if (panel.maxScroll > 1)
    assert.ok(panel.scrolled > 0, 'Short-screen rules cannot scroll');
  await dialog.getByRole('button', { name: '关闭面板', exact: true }).tap();
  await dialog.waitFor({ state: 'detached' });
  await client.frame
    .locator('.room-root')
    .evaluate((el) => el.ownerDocument.defaultView.scrollTo(0, 0));
  return { ...panel, reached, actionReachable: true, closed: true };
}

export async function checkViewports(
  env,
  { scene, clients, measure, layout, inspect, include = () => true },
) {
  const { matrix } = env;
  const visits = matrix.checks.filter(
    (item) => item.kind !== 'rotation' && include(item),
  );
  const devices = [...new Set(visits.map((item) => item.device))];
  for (const device of devices) {
    const client = clients.find((c) => c.device === device);
    assert.ok(client, 'Missing ' + device + ' client');
    const order = visits
      .filter((item) => item.device === device)
      .sort((a, b) => Number(a.kind === 'full') - Number(b.kind === 'full'));
    if (
      device === 'desktop' &&
      matrix.probe &&
      order.some((i) => i.kind === 'risk' || i.kind === 'composition')
    ) {
      const first = client.checkpoint();
      const original = client.page.viewportSize();
      const trace = [];
      matrix.search.push({ scene, trace });
      try {
        const extra = await seekBoundary(
          matrix.probe,
          async (outer) => {
            await client.page.setViewportSize(outer);
            return client.measureScreen(() => ({
              width: innerWidth,
              height: innerHeight,
              display: document.documentElement.dataset.playerDisplay,
            }));
          },
          trace,
        );
        for (const item of extra) {
          const same = order.find(
            (x) => x.width === item.width && x.height === item.height,
          );
          if (same)
            order[order.indexOf(same)] = {
              ...same,
              desired: item.desired,
              side: item.side,
              reasons: [
                ...new Set([same.reason, ...(same.reasons ?? []), item.reason]),
              ],
            };
          else order.splice(order.length - 1, 0, item);
        }
      } finally {
        await client.page.setViewportSize(original);
        await client.sync();
        assert.deepEqual(
          client.checkpoint(),
          first,
          'Searching dimensions changed the decision',
        );
      }
    }
    for (const item of order) {
      const start = performance.now();
      const { width, height, kind } = item;
      await client.page.setViewportSize({ width, height });
      const baseline = client.checkpoint();
      const metrics = await client.measureScreen(measure);
      const details = await client.frame
        .locator('.room-root')
        .evaluate(renderedLayout, layout);
      const row = {
        scene,
        ...item,
        ...details,
        branch: layoutBranch({ ...details, device }),
      };
      matrix.rows.push(row);
      row.checkpoint = baseline;
      if (item.desired) {
        assert.deepEqual(
          details.net,
          item.desired,
          'Probe missed the requested document dimensions',
        );
        assert.equal(details.display, 'wide');
        const { axis } = matrix.probe;
        row.matches = await client.frame
          .locator('html')
          .evaluate(
            (el, q) => el.ownerDocument.defaultView.matchMedia(q).matches,
            '(min-' + axis + ': ' + matrix.probe[axis] + 'px)',
          );
        assert.equal(row.matches, item.side >= 0);
      }
      if (details.ordinary) {
        const boxes = [details.lot, details.price, details.control].map(
          (r) => ({ ...r, y: r.y + details.initialScroll[1] }),
        );
        row.commonScroll = togetherRange(
          boxes,
          0,
          details.net.height,
          details.maxScroll,
        );
      }
      if (device === 'phone') {
        const action = client.frame.locator(layout.action);
        const count = await action.count();
        assert.equal(
          count,
          layout.actionCount?.[scene] ?? 1,
          'Wrong number of legal actions',
        );
        row.initial = await action.first().evaluate(readTarget);
        row.initialIssues = targetIssues(row.initial);
        assert(
          row.initial.visible && !row.initialIssues.includes('small-target'),
          'Required phone action hidden or too small',
        );
        if (kind === 'full')
          assert.deepEqual(row.initialIssues, [], JSON.stringify(row.initial));
      }
      assert.deepEqual(client.page.viewportSize(), { width, height });
      assert.ok(details.lot, 'Missing rendered subject');
      assertViewport({
        ...details.net,
        scrollWidth: metrics.scrollWidth,
        lot: details.lot,
        clip: details.clip,
        orb: details.orb,
        targets: details.targets,
      });
      if (kind === 'composition' || (kind === 'full' && device !== 'phone')) {
        assert.ok(
          details.actor && details.price,
          'Missing actor or price reference',
        );
      }
      await inspect(client, item, metrics);
      if (device === 'phone' && (kind === 'narrow' || kind === 'risk')) {
        row.panelCheck = await checkPhonePanel(client, layout.action);
      }
      assert.deepEqual(
        client.checkpoint(),
        baseline,
        'Measurement changed the decision',
      );
      row.elapsedMs = performance.now() - start;
    }
    const expected =
      device === 'phone' ? phoneTable : { width: 1280, height: 720 };
    assert.deepEqual(
      client.page.viewportSize(),
      expected,
      'Gameplay must use a primary viewport',
    );
  }
}

// Standalone interaction checks reuse the matrix guard and compare the
// entire local draft in memory. Never put hidden IDs or choices in the report.
export async function checkDraftRotation(
  env,
  scene,
  phone,
  submissions,
  readDraft,
) {
  const matrix = {
    checks: [{ kind: 'rotation', device: 'phone', ...phoneBox }],
    rows: [],
  };
  const {
    guardOpen,
    inert,
    blocked,
    restored,
    submissionsBefore,
    submissionsAfter,
  } = await checkPhoneRotation(
    { ...env, matrix },
    scene,
    phone,
    submissions,
    readDraft,
  );
  (env.report.rotations ??= []).push({
    scene,
    guardOpen,
    inert,
    blocked,
    restored,
    submissionsBefore,
    submissionsAfter,
  });
}
export async function checkPhoneRotation(
  env,
  scene,
  phone,
  submissions,
  readDraft,
) {
  const item = env.matrix.checks.find((c) => c.kind === 'rotation');
  const { width, height } = item;
  const { page, frame } = phone;
  assert.deepEqual(
    page.viewportSize(),
    phoneTable,
    'Table must be playable in landscape before rotation',
  );
  assert.deepEqual(
    { width, height },
    phoneBox,
    'Game guard must be exercised in portrait',
  );
  const sameDocument = await frame.locator('html').elementHandle();
  await page
    .locator('[data-player-root][data-table-surface="landscape"]:not([inert])')
    .waitFor();
  const start = performance.now();
  const before = await readDraft();
  const submissionsBefore = submissions();
  const root = frame.locator('.room-root');
  await root.evaluate((el) => {
    const events = ['pointerdown', 'keydown', 'click'];
    const doc = el.ownerDocument;
    let count = 0;
    const record = (event) => {
      if (el.contains(event.target)) count++;
    };
    for (const e of events) doc.addEventListener(e, record, true);
    el.endGuardObservation = () => {
      for (const e of events) doc.removeEventListener(e, record, true);
      delete el.endGuardObservation;
      return count;
    };
  });
  await page.setViewportSize({ width, height });
  const guard = page.locator(
    '.phone-orientation-guard[data-turn-to="landscape"][open]',
  );
  await guard.waitFor();
  const inert = (await page.locator('[data-player-root][inert]').count()) === 1;
  const guardOpen = await guard.isVisible();
  await page.touchscreen.tap(width / 2, height / 2);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  const reachedFrame = await root.evaluate((el) => el.endGuardObservation());
  const blocked =
    reachedFrame === 0 &&
    (await guard.isVisible()) &&
    (await guard.evaluate((el) => el.contains(el.ownerDocument.activeElement)));
  await page.setViewportSize(phoneTable);
  await page.locator('.phone-orientation-guard').waitFor({ state: 'detached' });
  await phone.sync();
  assert(
    await sameDocument.evaluate((el) => el === document.documentElement),
    'Rotation replaced the player document',
  );
  await sameDocument.dispose();
  const restored =
    (await page.locator('[data-player-root]:not([inert])').count()) === 1;
  const result = {
    guardOpen,
    inert,
    blocked,
    restored,
    before,
    after: await readDraft(),
    submissionsBefore,
    submissionsAfter: submissions(),
  };
  env.matrix.rows.push({
    scene,
    ...item,
    net: null,
    branch: layoutBranch({
      device: 'phone',
      display: 'blocked',
      structure: ['modal', 'inert'],
    }),
    elapsedMs: performance.now() - start,
    rotation: result,
  });
  assertRotation(result);
  return result;
}
