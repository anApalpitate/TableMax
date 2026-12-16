import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { captureBrowserScreenshot } from './screenshots.mjs';
import { createService } from '../../../apps/server/src/service.ts';
import { readCurrentSave } from '../../../apps/server/src/save-audit.ts';
import { RandomSource } from '../../../packages/platform-core/src/random.ts';

export const digest = (bytes) =>
  createHash('sha256').update(bytes).digest('hex');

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
export async function verifyTable(game, run) {
  assertWorkspaceRoot();
  const [task, id, ...extra] = process.argv.slice(2);
  assert.ok(
    !extra.length &&
      [task, id, game].every((s) => s && /^[a-z0-9][a-z0-9-]{0,69}$/.test(s)),
    'Expected a unique task and run ID',
  );
  const work = resolve('tmp', task, 'ui', id);
  const output = resolve('artifacts/maintenance', task, 'ui', id);
  await mkdir(resolve(work, '..'), { recursive: true });
  await mkdir(resolve(output, '..'), { recursive: true });
  await mkdir(work);
  await mkdir(output);
  process.env.TABLEMAX_AUTO_MAINTENANCE = '0';
  process.env.TABLEMAX_TEST_MAINTENANCE = '0';
  process.env.TEMP = process.env.TMP = work;
  const { launchTestBrowser } = await import('./browser-test.mjs');
  const webDir = join(work, 'web');
  const report = {
    game,
    task,
    id,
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
  let browser;
  try {
    const files = await inventory(game);
    const input = JSON.stringify(files, null, 2) + '\n';
    report.inputSha256 = digest(input);
    await writeFile(join(output, 'inputs.json'), input);
    await build({
      configFile: false,
      root: resolve('apps/web'),
      cacheDir: join(work, 'vite'),
      plugins: [react()],
      resolve: { dedupe: ['react', 'react-dom'] },
      define: { 'import.meta.env.PROD': 'false' },
      build: {
        outDir: webDir,
        emptyOutDir: false,
        target: ['chrome110', 'safari16'],
      },
      logLevel: 'error',
    });
    browser = await launchTestBrowser({ channel: 'msedge', headless: true });
    report.browser = browser.version();
    await run({ work, webDir, browser, report, output });
    assert.deepEqual(report.errors, []);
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

export async function withTable(env, { game, scene, seed, names }, run) {
  const { browser, report, output, work, webDir } = env;
  const service = await createService(
    { dataDir: join(work, scene), webDir, host: '127.0.0.1', port: 0 },
    {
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
  const clients = [];
  const view = (token) => room.view(token);
  const host = () => view(hostToken);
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
    const origin = 'http://127.0.0.1:' + (await service.listen());
    const tokens = [];
    for (const [index, name] of names.entries()) {
      const { token } = await room.join(
        name,
        undefined,
        'avatar-' + (20 + index),
      );
      tokens.push(token);
      await send(token, { type: 'ready', ready: true });
    }
    await send(hostToken, { type: 'start' });
    const open = async (device, token = hostToken) => {
      const phone = device === 'phone';
      const admin = device === 'host';
      assert.equal(admin, token === hostToken);
      const page = await browser.newPage({
        viewport: phone
          ? { width: 390, height: 844 }
          : { width: 1280, height: 720 },
        ...(phone
          ? {
              hasTouch: true,
              isMobile: true,
              userAgent:
                'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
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
        ({ admin, token, origin }) => {
          if (location.origin !== origin) return;
          if (admin) sessionStorage.setItem('tablemax-host', token);
          else {
            localStorage.setItem('tablemax-player', token);
            // Cover both the older display preference and the three-layout contract.
            localStorage.setItem('tablemax-player-display-mode', 'wide');
            localStorage.setItem('tablemax-workspace-display-mode-v2', 'wide');
          }
        },
        { admin, token, origin },
      );
      await page.goto(origin + (admin ? '/host/game' : '/player/game'));
      const frame = admin
        ? page
        : page.frameLocator('iframe[data-player-frame]');
      const sync = async () => {
        await frame
          .locator('.room-root[data-room-revision="' + host().revision + '"]')
          .waitFor();
      };
      await sync();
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
        const name = [scene, device, label].join('-') + '.png';
        const metrics = await measureScreen(measure);
        const png = await captureBrowserScreenshot(page, {
          path: join(output, name),
          animations: 'disabled',
        });
        report.captures.push({
          name,
          sha256: digest(png),
          revision: host().revision,
          viewport: page.viewportSize(),
          metrics,
        });
        return metrics;
      };
      return { page, frame, sync, capture, measureScreen };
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
