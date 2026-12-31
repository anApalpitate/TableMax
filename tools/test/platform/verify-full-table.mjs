import {
  names as reviewNames,
  measureTableReading,
} from '../support/table-readability.mjs';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { RandomSource } from '../../../packages/platform-core/src/random.ts';
import { verifyTable, withTable } from '../support/source-table.mjs';
import {
  paintedTable,
  displayResources,
  tableSelector,
} from '../support/table-scene.mjs';

// One complete, fast automated match, with the ordinary source service and
// SQLite. Strategies only see that seat's projection. No prepared state,
// injected rolls, admin game moves, patched transactions or real player data.
const cases = {
  manila: {
    counts: [3, 4, 5],
    selector: '[data-mn-world]',
    seed: 23882,
  },
  ra: { counts: [5], selector: '[data-ra-world]', seed: 1 },
  rummikub: {
    counts: [4],
    seed: 15,
  },
  'pokemon-encounters': {
    counts: [6],
    seed: 784,
  },
  'power-grid': { counts: [3, 6], seed: 43641 },
  'modern-art': { counts: [5], seed: 471 },
  uno: { counts: [6], seed: 181 },
  avalon: { counts: [5, 10], seed: 117 },
};
const [, gameId, rawCount] =
  /^--match=([a-z][a-z-]+)-(\d+)$/.exec(process.argv[4] ?? '') ?? [];
assert(Object.hasOwn(cases, gameId), 'Pass --match=<game>-<seats>');
const count = Number(rawCount);
const recipe = cases[gameId];
const selector = tableSelector(gameId) ?? recipe.selector;
assert(selector);
assert(recipe.counts.includes(count));
const game = await import('../../../games/' + gameId + '/index.ts');
assert.equal(game.rules.manifest.id, gameId);
const match = gameId + '-' + count;
const review = process.env.TABLEMAX_REVIEW_TURNS === '1';
const names = review
  ? reviewNames.slice(0, count)
  : Array.from({ length: count }, (_, i) => '牌友' + (i + 1));
function geometry(root) {
  return {
    width: innerWidth,
    height: innerHeight,
    overflow: document.documentElement.scrollWidth - innerWidth,
    layers: root.querySelectorAll('[data-table-scene]').length,
    active: root.querySelectorAll('[data-table-scene=ready] canvas').length,
    gameTables: root.querySelectorAll(
      'main[data-table-active] .table-playfield',
    ).length,
    resources: performance
      .getEntriesByType('resource')
      .filter((e) => /\.(?:pck|wasm)$/.test(e.name)).length,
  };
}
await verifyTable(
  gameId,
  async (env) => {
    const result = (env.report.match = {
      gameId,
      count,
      seed: recipe.seed,
      method:
        'Fast default strategies on simulated seats. Normal room commands and saved revisions. Two connected browser observers. No per-control, LAN or human claim.',
      steps: 0,
      phases: {},
      decisions: 0,
      lifecycle: 0,
      syncs: 0,
    });
    await withTable(
      env,
      { game, seed: recipe.seed, scene: match, names },
      async ({
        host,
        hostToken,
        tokens,
        view,
        open,
        send,
        act,
        committed,
        retryLast,
      }) => {
        if (host().paused) await send(hostToken, { type: 'resume' });
        await send(hostToken, { type: 'set-play-mode', mode: 'test' });
        const ready = (role, token) =>
          paintedTable(env.report, open, role, token, selector);
        const admin = await ready('host'),
          player = await ready('phone', tokens[0]);
        const clients = [admin, player];
        const check = async (label) => {
          assert.deepEqual(host().actions, []);
          assert.equal(host().self.seatId, null);
          for (const c of clients) {
            await c.sync();
            await c.frame.locator(selector).first().waitFor();
            const box = await c.capture(label, geometry);
            assert(box.overflow <= 1, JSON.stringify(box));
            assert(box.width > box.height);
            assert(box.layers <= 1 && box.active <= 1);
            if (tableSelector(gameId)) {
              assert.equal(box.gameTables, 1);
              assert.equal(box.layers, 0);
              assert.equal(box.resources, 0);
              const resources = await displayResources(c.page);
              if (gameId === 'manila' && label === 'start')
                assert.deepEqual(resources.map((r) => r.type).sort(), [
                  'pck',
                  'wasm',
                ]);
              if (gameId !== 'manila') assert.deepEqual(resources, []);
            } else {
              assert.equal(box.gameTables, 0);
              if (label === 'start') assert.equal(box.active, 1);
            }
          }
          ++result.syncs;
        };
        const reviewFrame = async (client, label) => {
          const m = await client.capture(label, measureTableReading);
          assert.equal(
            m.reachableAfterScroll,
            m.scrollClipped,
            label +
              ' reachable after scroll ' +
              JSON.stringify(m.controlIssues),
          );
          assert(m.overflow <= 1, label + ' table overflow');
          for (const k of ['small', 'hiddenCenter', 'nameless', 'smallText'])
            assert.equal(
              m[k],
              0,
              label + ' ' + k + ' ' + JSON.stringify(m.controlIssues),
            );
          if (label !== 'result') return;
          if (gameId === 'pokemon-encounters' && client === player) {
            assert.equal(m.scoreColumns?.length, 3);
            for (const col of m.scoreColumns)
              assert(
                col.misalignment < 1 &&
                  col.gap >= 0 &&
                  col.lines === 1 &&
                  col.fits,
                JSON.stringify(col),
              );
          }
          if (gameId === 'power-grid' && client === player && count === 6) {
            const list = client.frame.locator('.kw-leaderboard');
            const active = list.locator('[aria-pressed=true]');
            const original = await active.textContent();
            const checkpoint = client.checkpoint();
            const page = client.frame.locator('.kw-rank-turn');
            await page.waitFor();
            for (
              let i = 0;
              i < count &&
              (await page.getAttribute('data-direction')) === 'down';
              i++
            ) {
              const offset = await list.evaluate((el) => el.scrollTop);
              await page.tap();
              await client.measureScreen(() => true);
              assert((await list.evaluate((el) => el.scrollTop)) > offset);
            }
            assert.equal(await page.getAttribute('data-direction'), 'up');
            assert(
              await list.evaluate(
                (el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 1,
              ),
            );
            await page.tap();
            await client.measureScreen(() => true);
            assert.equal(await list.evaluate((el) => el.scrollTop), 0);
            assert.equal(await active.textContent(), original);
            assert.deepEqual(client.checkpoint(), checkpoint);
          }
          if (gameId === 'modern-art' && client === player) {
            const receipts = client.frame.locator('.ma-receipts');
            assert.equal(await receipts.locator('[data-buyer]').count(), count);
            assert(
              await receipts.evaluate((el) => {
                const full = [...el.querySelectorAll('[data-buyer]')];
                return full.every((row) => {
                  const box = row.getBoundingClientRect();
                  const name = row.querySelector('.ma-name');
                  return (
                    box.top >= el.getBoundingClientRect().top - 1 &&
                    box.bottom <= el.getBoundingClientRect().bottom + 1 &&
                    box.height >= 43.9 &&
                    name.scrollWidth <= name.clientWidth + 1 &&
                    row.contains(
                      el.ownerDocument.elementFromPoint(
                        box.left + box.width / 2,
                        box.top + box.height / 2,
                      ),
                    )
                  );
                });
              }),
              'All five auction results must show the full name and have a reachable touch target',
            );
          }
          if (gameId === 'manila' && client === player) {
            const rows = client.frame.locator(
              '.mh-ledger .mh-final-ranks article',
            );
            assert.equal(await rows.count(), count);
            assert(
              await rows.evaluateAll((elements) => {
                const limit = document
                  .querySelector('.mh-rail')
                  .getBoundingClientRect().top;
                return elements.every(
                  (el) => el.getBoundingClientRect().bottom <= limit + 1,
                );
              }),
              'All wealth rows above the rail',
            );
          }
          if (['uno', 'rummikub'].includes(gameId)) {
            assert.equal(m.finalScores?.rows, count);
            assert.equal(
              m.finalScores.fullyVisible,
              count,
              'All scores above the replay controls',
            );
          }
        };
        const original = player.page.viewportSize();
        const small = { width: 568, height: 320 };
        const reviewed = new Set();
        if (review) {
          result.turns = [];
          await player.page.setViewportSize(small);
          await send(hostToken, { type: 'pause' });
          assert.equal(host().paused, true);
          for (const c of clients) {
            await c.sync();
            await c.frame.locator('.table-notice').waitFor();
            assert.equal(
              await c.frame.locator('.table-playfield[inert]').count(),
              1,
            );
            await reviewFrame(c, 'paused');
          }
          await send(hostToken, { type: 'resume' });
          await player.sync();
          await player.page.setViewportSize(original);
        }
        const start = host();
        assert.equal(start.status, 'playing');
        const seats = tokens.map((t) => view(t).self.seatId);
        assert.equal(new Set(seats).size, count);
        const memory = new Map();
        const random = new RandomSource(6001 + count);
        const signal = AbortSignal.timeout(480000);
        await check('start');
        if (review) await player.page.setViewportSize(small);
        const visited = new Set();
        while (host().status === 'playing' && result.steps < 2400) {
          signal.throwIfAborted();
          const prior = host(),
            stage = String(prior.gameView.phase ?? 'turn');
          assert(!prior.paused && !prior.botError);
          result.phases[stage] = (result.phases[stage] ?? 0) + 1;
          // No choice of strategy may depend on the state stored on disk.
          const token = tokens.find((t) => {
            const own = view(t);
            return own.decisionId && own.actions.length;
          });
          if (token) {
            const own = view(token);
            const seatId = own.self.seatId;
            const decision = { id: own.decisionId, seatId };
            const choice = await game.bot.decide({
              view: own.gameView,
              actions: own.actions,
              decision,
              memory: memory.get(seatId) ?? null,
              difficulty: 'default',
              random,
              signal,
            });
            assert(choice?.action, 'No action in ' + stage);
            if (review && token === tokens[0] && reviewed.size < 8) {
              const key = JSON.stringify([stage, choice.action.type]);
              if (!reviewed.has(key)) {
                reviewed.add(key);
                const label = 'decision-' + reviewed.size;
                const rev = prior.revision;
                await player.sync();
                await reviewFrame(player, label);
                assert.equal(view(token).decisionId, own.decisionId);
                assert.equal(host().revision, rev);
                result.turns.push({
                  label,
                  stage,
                  action: choice.action.type,
                  revision: rev,
                });
              }
            }
            // The legal action list can include a response that must wait for
            // another seat's timed reaction window, even in test play mode.
            const timing = own.actionTiming?.find(
              (t) => t.actionType === choice.action.type,
            );
            if (timing?.remainingMs > 0) {
              assert(timing.running);
              await wait(timing.remainingMs + 1, undefined, { signal });
              assert.equal(view(token).decisionId, own.decisionId);
              assert(
                !(
                  view(token).actionTiming?.find(
                    (t) => t.actionType === choice.action.type,
                  )?.remainingMs > 0
                ),
              );
              result.waited = (result.waited ?? 0) + 1;
            }
            await act(token, choice.action);
            if (choice.memory !== undefined) memory.set(seatId, choice.memory);
            if (!result.decisions) await retryLast(token, choice.action);
            ++result.decisions;
          } else {
            assert.equal(
              prior.lifecycleActions.length,
              1,
              'Missing or ambiguous transition: ' + stage,
            );
            await send(hostToken, {
              type: 'lifecycle',
              action: prior.lifecycleActions[0],
            });
            ++result.lifecycle;
          }
          result.steps++;
          assert.equal(
            host().revision,
            prior.revision + 1,
            'Expected one revision per action',
          );
          assert.equal(host().branch, start.branch);
          assert.equal(host().instanceId, start.instanceId);
          if (!visited.has(stage) || result.steps % 12 === 0) {
            visited.add(stage);
            await Promise.all(clients.map((c) => c.sync()));
            ++result.syncs;
            committed();
          }
        }
        assert.equal(host().status, 'ended');
        const saved = committed();
        assert(game.rules.ended(saved));
        assert.equal(host().revision, start.revision + result.steps);
        for (const [index, t] of tokens.entries()) {
          const snapshot = view(t);
          assert.equal(snapshot.status, 'ended');
          assert.equal(snapshot.self.seatId, seats[index]);
          assert.equal(snapshot.revision, host().revision);
        }
        if (review) {
          assert(reviewed.size > 0);
          await reviewFrame(player, 'result');
          await player.page.setViewportSize(original);
          await reviewFrame(admin, 'result');
        }
        await check('ended');
        result.lastRevision = host().revision;
        result.finished = true;
        // The first joined human controls replay. Their phone returns to the
        // landscape lobby, keeping the same seats but clearing prior readiness.
        assert(view(tokens[0]).capabilities.control);
        const again = player.frame.getByRole('button', {
          name: /^(再来一局|再开一局|回准备页|原班再玩|回到准备页)$/,
        });
        await again.tap();
        assert.deepEqual(player.page.viewportSize(), {
          width: 844,
          height: 390,
        });
        await admin.frame.locator('.box-screen').waitFor();
        await player.frame.locator('.box-screen').waitFor();
        assert.equal(host().status, 'lobby');
        assert.notEqual(host().instanceId, start.instanceId);
        assert.deepEqual(
          tokens.map((t) => view(t).self.seatId),
          seats,
        );
        assert.equal(host().history.length, 0);
        assert(host().seats.every((seat) => !seat.ready));
        result.replayed = true;
      },
    );
  },
  undefined,
  { match },
);
