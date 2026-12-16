import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import * as modern from '../../../games/modern-art/index.ts';
import * as ra from '../../../games/ra/index.ts';
import { launchDesktop } from '../../test/support/desktop-test.mjs';
import { playerFrame } from '../../test/support/player-test.mjs';
import { withTable } from '../../test/support/source-table.mjs';
import { localFile } from '../../test/runner/evidence.mjs';
import { frozenRuntime, sha } from './frozen-runtime.mjs';

const { values: args } = parseArgs({
  options: Object.fromEntries(
    [
      'task',
      'series',
      'runtime',
      'baseline',
      'scenario',
      'before',
      'after',
      'before-ref',
      'after-ref',
      'pairs',
      'samples',
    ].map((name) => [name, { type: 'string' }]),
  ),
});
const { root, work, env, source, record, save } = await frozenRuntime(args);
const modernArt = args.scenario === 'modern-art';
assert.ok(modernArt || args.scenario === 'ra');
const spec = modernArt
  ? {
      game: modern,
      seed: 1,
      selector: '[data-ma-action=bid]',
      result: '.ma-auction__price strong',
    }
  : {
      game: ra,
      seed: 2,
      selector: '.ra-bid-options button[aria-label="出价 3"]',
      result: '.ra-central-disk .ra-sun[data-value="3"]',
    };
const pairs = Number(args.pairs ?? 2),
  samples = Number(args.samples ?? 10);
assert.ok(
  [pairs, samples].every((n) => Number.isInteger(n) && n >= 1 && n <= 30),
);
const git = (...args) =>
  execFileSync('git', args, {
    windowsHide: true,
    maxBuffer: 128 * 1024 * 1024,
  });
const bytes = async (path) => readFile(localFile(root, path));
const report = {
  game: args.scenario,
  pairs,
  samples,
  seed: spec.seed,
  scope:
    'Isolated WinForms development test host + same loopback source service, SQLite, real WebView2. Only previously rendered Vite UI builds differ. No signed runtime modification, physical display or installer measurement.',
  timing:
    'Trusted native player click. Passive socket send timestamp. Disabled button before saved revision = pending. If already acknowledged by next frame, no pending frame is imputed. Result = expected revision and visible game value across two animation frame callbacks. Host times calibrated by minimum round trip.',
  feedbackTiming:
    'Direct feedback node insert/remove calls, by DOM identity. Synchronous native call duration only, excluding React reconciliation and later layout. Zero is possible at browser clock resolution. Timing of an observed node replacement alone does not establish its performance impact.',
  noticeTiming:
    'Read-only observation of toolbar receipt visibility and placement. Observer delivery time relative to transport submit, never the time spent computing layout.',
  source: git('rev-parse', 'HEAD').toString().trim(),
  host: record.host,
  web: {},
  rows: [],
  result: 'incomplete',
  errors: [],
};
async function buildInput(side) {
  const id = args[side],
    ref = args[side + '-ref'];
  assert.match(id, /^[a-zA-Z0-9_-]+$/);
  assert.match(ref, /^(?:[0-9a-f]{8,40}|workspace)$/);
  const run = 'artifacts/maintenance/' + args.task + '/ui/' + id + '/';
  const proof = JSON.parse(await bytes(run + 'report.json')),
    raw = await bytes(run + 'inputs.json');
  assert.equal(proof.result, 'passed');
  assert.equal(proof.game, args.scenario);
  assert.equal(proof.inputSha256, sha(raw));
  const files = JSON.parse(raw),
    selected = [
      'apps/web/src',
      'apps/web/index.html',
      'apps/server/src',
      'packages',
      'pnpm-lock.yaml',
      'assets/platform',
      'assets/games/' + args.scenario,
      'games/' + args.scenario,
    ];
  const commit =
    ref === 'workspace'
      ? null
      : git('rev-parse', ref + '^{commit}')
          .toString()
          .trim();
  // The source verifier may have run before commit. Bind actual file bytes,
  // rather than assuming the report's checkout HEAD includes its working tree.
  const tree = commit
    ? git('ls-tree', '-rz', commit, '--', ...selected)
        .toString()
        .split('\0')
        .filter(Boolean)
        .map((row) => row.split('\t'))
    : git(
        'ls-files',
        '--cached',
        '--others',
        '--exclude-standard',
        '-z',
        '--',
        ...selected,
      )
        .toString()
        .split('\0')
        .filter(Boolean)
        .map((name) => ['', name]);
  const stream = commit
    ? execFileSync('git', ['cat-file', '--batch'], {
        windowsHide: true,
        input: tree.map(([row]) => row.split(' ')[2]).join('\n') + '\n',
        maxBuffer: 128 * 1024 * 1024,
      })
    : null;
  let pos = 0;
  for (const [, file] of tree) {
    let content;
    if (stream) {
      const end = stream.indexOf(10, pos),
        size = Number(stream.toString('utf8', pos, end).split(' ')[2]);
      content = stream.subarray(end + 1, end + 1 + size);
      pos = end + size + 2;
      if (file === 'pnpm-lock.yaml' && sha(content) !== files[file])
        content = Buffer.from(content.toString().replaceAll('\n', '\r\n'));
    } else content = await bytes(file);
    assert.equal(sha(content), files[file], file + ' drifted from ' + id);
    if (
      file.startsWith('apps/server/') ||
      file.startsWith('packages/') ||
      file.startsWith('assets/') ||
      file.includes('/rules/')
    )
      assert.equal(
        sha(await bytes(file)),
        files[file],
        'Changed shared input: ' + file,
      );
  }
  const webDir = localFile(root, 'tmp/' + args.task + '/ui/' + id + '/web');
  const members = {};
  for (const f of (
    await readdir(webDir, { recursive: true, withFileTypes: true })
  ).filter((x) => x.isFile())) {
    const path = relative(webDir, join(f.parentPath, f.name)).replaceAll(
      '\\',
      '/',
    );
    members[path] = sha(await readFile(localFile(webDir, path)));
  }
  assert.ok(members['index.html']);
  report.web[side] = {
    id,
    commit,
    sourceHead: proof.head,
    inputSha256: proof.inputSha256,
    checked: tree.length,
    members,
  };
  return webDir;
}

async function calibrate(frame) {
  let best;
  for (let i = 0; i < 7; i++) {
    const begin = performance.now(),
      seen = await frame.evaluate(() => performance.now()),
      end = performance.now();
    if (!best || end - begin < best.rtt)
      best = { offset: (begin + end) / 2 - seen, rtt: end - begin };
  }
  return best;
}

// Renderer-only observation. Never copy or log command bodies or credentials.
function arm({ player, selector, result, revision, modernArt }) {
  const button = player ? document.querySelector(selector) : null;
  const root = document.querySelector('.room-root');
  const state = { frames: [], visible: document.visibilityState };
  const clock = () => performance.now();
  const onscreen = (el) =>
    el &&
    el.getClientRects().length &&
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const matches = () => {
    if (Number(root.dataset.roomRevision) !== revision) return false;
    const value = document.querySelector(result);
    return onscreen(value) && (!modernArt || value.textContent.includes('37'));
  };
  const pending = () =>
    button?.disabled &&
    Number(root.dataset.roomRevision) < revision &&
    onscreen(button);
  const click = (e) => {
    if (e.isTrusted) state.click = clock();
  };
  const cleanup = [];
  // Track only the saved-receipt element. Reading data attributes avoids
  // introducing extra style or geometry queries in the measured frame.
  const notice = root.querySelector('.toolbar-save-feedback');
  state.noticePresent = Boolean(notice);
  state.notice = [];
  if (notice) {
    const watch = new MutationObserver((records) => {
      state.notice.push({
        at: clock(),
        visible: notice.dataset.visible === 'true',
        positioned: notice.hasAttribute('data-positioned'),
        placementWrite: records.some(
          (r) =>
            r.attributeName === 'data-positioned' ||
            r.attributeName === 'style',
        ),
      });
    });
    watch.observe(notice, {
      attributes: true,
      attributeFilter: ['style', 'data-positioned', 'data-visible'],
    });
    cleanup.push(() => watch.disconnect());
  }
  // React can move an existing message or mount a different node. Observe
  // those two cases separately, without reading any message or player text.
  state.feedback = [];
  state.animationsStarted = [];
  const identities = new WeakMap();
  let nextId = 0;
  const identify = (node) => {
    if (!identities.has(node)) identities.set(node, ++nextId);
    return identities.get(node);
  };
  const feedbackClasses = [
    'session-feedback',
    'toolbar-save-feedback',
    'ra-won-receipt',
    'ra-decision-receipt',
  ];
  for (const name of feedbackClasses)
    for (const node of root.getElementsByClassName(name)) identify(node);
  for (const method of [
    'appendChild',
    'insertBefore',
    'removeChild',
    'replaceChild',
  ]) {
    const original = Node.prototype[method];
    Node.prototype[method] = function (...args) {
      const node = args[0];
      const tag =
        node instanceof HTMLElement &&
        typeof node.className === 'string' &&
        /feedback|receipt/.test(node.className) &&
        feedbackClasses.find((name) => node.classList.contains(name));
      if (!tag) return Reflect.apply(original, this, args);
      const id = identify(node);
      const start = clock();
      const value = Reflect.apply(original, this, args);
      const end = clock();
      state.feedback.push({ tag, id, method, at: start, cost: end - start });
      return value;
    };
    cleanup.push(() => {
      Node.prototype[method] = original;
    });
  }
  const animation = () => state.animationsStarted.push(clock());
  root.addEventListener('animationstart', animation, true);
  cleanup.push(() =>
    root.removeEventListener('animationstart', animation, true),
  );
  if (player) {
    button.addEventListener('click', click, { capture: true, once: true });
    cleanup.push(() => button.removeEventListener('click', click, true));
    for (const transport of [WebSocket, XMLHttpRequest]) {
      const original = transport.prototype.send;
      transport.prototype.send = function (...values) {
        if (
          state.click &&
          !state.sent &&
          typeof values[0] === 'string' &&
          values[0].includes('"room:command",')
        ) {
          state.sent = clock();
          state.transport = transport.name;
        }
        return Reflect.apply(original, this, values);
      };
      cleanup.push(() => {
        transport.prototype.send = original;
      });
    }
  }
  const observe = () => {
    const entered = clock();
    if (state.click && !state.waitDom && pending()) state.waitDom = clock();
    if (!state.resultDom && matches()) {
      state.resultDom = clock();
      state.resultProbeCost = state.resultDom - entered;
    }
  };
  const observer = new MutationObserver(observe);
  observer.observe(root, {
    subtree: true,
    attributes: true,
    attributeFilter: ['disabled', 'data-room-revision', 'data-value'],
    childList: true,
  });
  let previousResult = false;
  function tick(stamp) {
    state.frames.push(stamp);
    if (state.click && !state.waitFrame && pending()) state.waitFrame = clock();
    const ready = matches();
    if (ready && !previousResult && !state.resultFrame)
      state.firstFrame = clock();
    if (ready && previousResult && !state.resultFrame) {
      state.resultFrame = clock();
      state.animations = document
        .getAnimations()
        .filter((a) => a.playState === 'running').length;
    }
    previousResult = ready;
    if (
      (state.resultFrame && clock() - state.resultFrame >= 800) ||
      clock() - begin > 10000
    ) {
      observer.disconnect();
      for (const f of cleanup) f();
      state.done = true;
    } else requestAnimationFrame(tick);
  }
  const begin = clock();
  window.__response = state;
  requestAnimationFrame(tick);
}

async function openPair(origin, hostToken, token, profile) {
  const app = await launchDesktop({
    executablePath: join(source, 'TableMax.exe'),
    env: {
      ...env,
      TABLEMAX_PROTOTYPE_URL: origin + '/host',
      TABLEMAX_BOX_DIRECTORY: profile,
      TABLEMAX_DATA_DIR: profile,
    },
  });
  try {
    const host = await app.firstWindow();
    const ready = app.waitForEvent('window');
    await app.request('new-window', {
      url: origin + '/player',
      managed: false,
      partition: 'response-player',
      width: 1440,
      height: 960,
    });
    const player = await ready;
    for (const [page, admin] of [
      [host, true],
      [player, false],
    ]) {
      page.setDefaultTimeout(9000);
      page.on('pageerror', (e) => report.errors.push(e.name));
      await page.addInitScript(
        ({ origin, admin, token, legacyWide }) => {
          if (location.origin !== origin) return;
          if (admin) sessionStorage.setItem('tablemax-host', token);
          else {
            localStorage.setItem('tablemax-player', token);
            if (legacyWide)
              localStorage.setItem('tablemax-player-display-mode', 'wide');
            localStorage.setItem('tablemax-workspace-display-mode-v2', 'wide');
          }
        },
        {
          origin,
          admin,
          token: admin ? hostToken : token,
          legacyWide: !modernArt,
        },
      );
      await page.goto(origin + (admin ? '/host/game' : '/player/game'));
    }
    const windows = await app.request('windows');
    assert.equal(windows.length, 2);
    assert.ok(windows.every((w) => !w.visible && w.rendered && w.audioMuted));
    const frame = await playerFrame(player);
    await frame.locator('html[data-player-display=wide]').waitFor();
    return {
      app,
      host,
      frame,
      windows: windows.map(({ role, content, zoom }) => ({
        role,
        content,
        zoom,
      })),
    };
  } catch (error) {
    await app.close();
    throw error;
  }
}

async function series(side, pair, webDir) {
  const scene = side + '-' + pair;
  const names = ['夏至', '云帆', '青禾', '安娜'];
  await withTable(
    { work, webDir, report },
    { scene, game: spec.game, seed: spec.seed, names },
    async (table) => {
      const { tokens, act, send, hostToken, host, view, service, committed } =
        table;
      const [a, b, c, d] = tokens;
      let actor;
      if (modernArt) {
        const lot = view(a).gameView.self.hand.find(
          (card) => card.auctionKind === 'open',
        );
        await act(a, { type: 'offer', cardId: lot.id });
        await act(c, { type: 'bid', amount: 12 });
        actor = b;
      } else {
        await act(d, { type: 'draw' });
        assert.equal(host().gameView.lot[0].id, 'nile-3');
        await act(a, { type: 'invokeRa' });
        for (const token of [b, c, d]) await act(token, { type: 'pass' });
        actor = a;
      }
      const origin = 'http://127.0.0.1:' + service.app.server.address().port;
      const native = await openPair(
        origin,
        hostToken,
        actor,
        join(work, 'profile-' + scene),
      );
      const { app, frame, host: screen } = native;
      const detail = { side, pair, windows: native.windows, rows: [] };
      report.rows.push(detail);
      try {
        for (const target of [screen, frame])
          await target
            .locator(modernArt ? '.ma-auction__price' : '.ra-table')
            .waitFor();
        detail.devices = await Promise.all(
          [frame, screen].map((t) =>
            t.evaluate(() => ({
              width: innerWidth,
              height: innerHeight,
              dpr: devicePixelRatio,
              ua: navigator.userAgent,
            })),
          ),
        );
        for (let n = 0; n <= samples; n++) {
          const revision = host().revision + 1;
          const sync =
            '.room-root[data-room-revision="' + (revision - 1) + '"]';
          await Promise.all([
            frame.locator(sync).waitFor(),
            screen.locator(sync).waitFor(),
          ]);
          const button = frame.locator(spec.selector);
          if (modernArt) await frame.locator('#ma-bid-amount').fill('37');
          await button.waitFor();
          await delay(n === 0 ? 800 : 180);
          const userClock = await calibrate(frame),
            hostClock = await calibrate(screen);
          const observation = {
            selector: spec.selector,
            result: spec.result,
            revision,
            modernArt,
          };
          await screen.evaluate(arm, { ...observation, player: false });
          await frame.evaluate(arm, { ...observation, player: true });
          await button.click();
          const [p, h] = await Promise.all(
            [frame, screen].map(async (t) => {
              await t.waitForFunction(() => window.__response.done, undefined, {
                timeout: 12000,
              });
              return t.evaluate(() => window.__response);
            }),
          );
          assert.ok(
            p.click &&
              p.sent &&
              p.resultDom &&
              p.firstFrame &&
              p.resultFrame &&
              h.resultDom &&
              h.firstFrame &&
              h.resultFrame,
            'Incomplete markers: ' +
              JSON.stringify([p, h].map((x) => Object.keys(x))),
          );
          assert.equal(host().revision, revision);
          const state = committed();
          if (modernArt) {
            assert.equal(state.auction.currentBid, 37);
            assert.equal(state.auction.highBidder, view(actor).self.seatId);
          } else {
            assert.equal(state.center, 3);
            assert.equal(state.lastAuction.winner, view(actor).self.seatId);
          }
          const frames = (t) =>
            t.frames
              .slice(1)
              .map((x, i) => ({ delta: x - t.frames[i], at: x - t.resultDom }))
              .filter((x) => x.at >= 0 && x.at < 800)
              .map((x) => x.delta);
          const timeline = (t, offset) => {
            const relative = (at) => at + offset - p.sent;
            return {
              noticePresent: t.noticePresent,
              notice: t.notice.map(({ at, ...flags }) => ({
                ...flags,
                atMs: relative(at),
                phase:
                  at < t.resultDom
                    ? 'before-dom'
                    : at < t.firstFrame
                      ? 'dom-to-first'
                      : at < t.resultFrame
                        ? 'first-to-second'
                        : 'after-second',
              })),
              submitToDomMs: relative(t.resultDom),
              submitToFirstFrameMs: relative(t.firstFrame),
              domToFirstFrameMs: t.firstFrame - t.resultDom,
              firstToSecondFrameMs: t.resultFrame - t.firstFrame,
              domObservationCostMs: t.resultProbeCost,
              feedback: t.feedback.map(({ at, ...rest }) => ({
                ...rest,
                atMs: relative(at),
              })),
              feedbackNativeCallsMs: t.feedback.reduce(
                (sum, e) => sum + e.cost,
                0,
              ),
              animationStartsMs: t.animationsStarted.map(relative),
            };
          };
          const row = {
            index: n,
            warmup: n === 0,
            revision,
            transport: p.transport,
            clickToWaitDomMs: p.waitDom ? p.waitDom - p.click : null,
            clickToWaitFrameMs: p.waitFrame ? p.waitFrame - p.click : null,
            clickToFirstFeedbackMs: (p.waitFrame ?? p.resultFrame) - p.click,
            clickToSubmitMs: p.sent - p.click,
            playerTimeline: timeline(p, 0),
            hostTimeline: timeline(h, hostClock.offset - userClock.offset),
            submitToPlayerResultMs: p.resultFrame - p.sent,
            submitToHostResultMs:
              h.resultFrame + hostClock.offset - p.sent - userClock.offset,
            calibrationBoundMs: (userClock.rtt + hostClock.rtt) / 2,
            playerFrameDeltasMs: frames(p),
            hostFrameDeltasMs: frames(h),
            playerAnimations: p.animations,
            hostAnimations: h.animations,
            visibility: [p.visible, h.visible],
          };
          assert.ok(
            row.hostFrameDeltasMs.length && row.playerFrameDeltasMs.length,
          );
          detail.rows.push(row);
          if (n < samples) {
            await send(hostToken, {
              type: 'rollback',
              checkpointId: host().history.at(-1).id,
            });
            await send(hostToken, { type: 'resume' });
            if (modernArt) assert.equal(host().gameView.auction.currentBid, 12);
            else assert.equal(host().gameView.center, 1);
          }
        }
      } finally {
        await app.close();
      }
      console.log(scene, detail.rows.length);
    },
  );
}
try {
  const web = {
    before: await buildInput('before'),
    after: await buildInput('after'),
  };
  for (let pair = 0; pair < pairs; pair++) {
    for (const side of pair % 2 ? ['after', 'before'] : ['before', 'after'])
      await series(side, pair, web[side]);
  }
  assert.deepEqual(report.errors, []);
  const stats = (values) => {
    const sorted = values.filter((x) => x != null).sort((a, b) => a - b),
      n = sorted.length;
    return {
      n,
      median: sorted[Math.ceil(n / 2) - 1] ?? null,
      p95: sorted[Math.ceil(n * 0.95) - 1] ?? null,
    };
  };
  const metrics = (set) =>
    Object.fromEntries(
      [
        'clickToSubmitMs',
        'clickToWaitDomMs',
        'clickToWaitFrameMs',
        'clickToFirstFeedbackMs',
        'submitToPlayerResultMs',
        'submitToHostResultMs',
        'calibrationBoundMs',
        'playerFrameDeltasMs',
        'hostFrameDeltasMs',
      ].map((k) => [k, stats(set.flatMap((x) => x[k]))]),
    );
  const phaseMetrics = (set) =>
    Object.fromEntries(
      ['playerTimeline', 'hostTimeline'].map((key) => {
        const timelines = set.map((row) => row[key]);
        const feedback = timelines.flatMap((t) => t.feedback);
        const replaces = timelines.filter((t) =>
          t.feedback.some(
            (out, i) =>
              out.method === 'removeChild' &&
              t.feedback
                .slice(i + 1)
                .some(
                  (next) =>
                    next.tag === out.tag &&
                    next.id !== out.id &&
                    next.method !== 'removeChild',
                ),
          ),
        ).length;
        return [
          key,
          {
            ...Object.fromEntries(
              [
                'submitToDomMs',
                'submitToFirstFrameMs',
                'domToFirstFrameMs',
                'firstToSecondFrameMs',
                'domObservationCostMs',
                'feedbackNativeCallsMs',
              ].map((k) => [k, stats(timelines.map((x) => x[k]))]),
            ),
            feedbackNodeCalls: feedback.length,
            observedReplacementSamples: replaces,
            distinctFeedbackSamples: timelines.filter(
              (t) =>
                new Set(
                  t.feedback
                    .filter(
                      (e) =>
                        e.method !== 'removeChild' &&
                        e.tag === 'session-feedback',
                    )
                    .map((e) => e.id),
                ).size > 1,
            ).length,
            toolbarReceiptsObserved: timelines.filter((t) => t.noticePresent)
              .length,
            firstVisibleNoticeMs: stats(
              timelines.map(
                (t) => t.notice.find((e) => e.visible && e.atMs >= 0)?.atMs,
              ),
            ),
            firstPositionedNoticeMs: stats(
              timelines.map(
                (t) =>
                  t.notice.find(
                    (e) =>
                      e.visible &&
                      e.positioned &&
                      e.placementWrite &&
                      e.atMs >= 0,
                  )?.atMs,
              ),
            ),
            firstAnimationStartMs: stats(
              timelines.map((t) => t.animationStartsMs.find((ms) => ms >= 0)),
            ),
          },
        ];
      }),
    );
  for (const block of report.rows) {
    const set = block.rows.filter((x) => !x.warmup);
    block.summary = { ...metrics(set), ...phaseMetrics(set) };
  }
  report.phases = {};
  for (const side of ['before', 'after']) {
    const set = report.rows
      .filter((x) => x.side === side)
      .flatMap((x) => x.rows)
      .filter((x) => !x.warmup);
    report[side] = metrics(set);
    report.phases[side] = phaseMetrics(set);
  }
  report.result = 'passed';
} finally {
  await save(report);
}
