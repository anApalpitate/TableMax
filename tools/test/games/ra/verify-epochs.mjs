import assert from 'node:assert/strict';
import { join } from 'node:path';
import { captureBrowserScreenshot } from '../../support/screenshots.mjs';
import * as game from '../../../../games/ra/index.ts';
import { verifyScreen, withTable } from '../../support/source-table.mjs';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import { paintedTable } from '../../support/table-scene.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';

function layout(root) {
  const all = (q) => [...root.querySelectorAll(q)];
  const lots = all('.ra-lot > li');
  const boxes = lots.map((l) => l.getBoundingClientRect());
  const overlap = boxes.some((b, i) =>
    boxes
      .slice(i + 1)
      .some(
        (other) =>
          other.left < b.right - 1 &&
          other.top < b.bottom - 1 &&
          other.right > b.left + 1 &&
          other.bottom > b.top + 1,
      ),
  );
  return {
    small: all('.ra-public-seats .ra-preview-tile:enabled').filter(
      (el) =>
        Math.min(
          el.getBoundingClientRect().width,
          el.getBoundingClientRect().height,
        ) < 43.9,
    ).length,
    visibleHoldings: all('.ra-public-seats .ra-seat-holdings').every(
      (el) =>
        el.clientHeight + 1 >= el.scrollHeight &&
        el.scrollWidth <= el.clientWidth + 1,
    ),
    height: innerHeight,
    lastSeat: Math.max(
      0,
      ...all('.ra-public-seats article').map(
        (el) => el.getBoundingClientRect().bottom,
      ),
    ),
    overY: document.documentElement.scrollHeight - innerHeight,
    slots: lots.length,
    filled: all('.ra-lot [data-occupied="true"]').length,
    overlap,
    noArt: all('.ra-tile-missing').length,
    over: document.documentElement.scrollWidth - innerWidth,
    ranks: all('.ra-rank').length,
    privateTotal: all('.ra-personal-score').length,
    scoreLabels: all('.ra-running-score').length,
    fullWidth: Math.round(boxes[0]?.width ?? 0),
    low: Math.round(boxes.at(-1)?.bottom ?? 0),
  };
}
await verifyScreen('ra', async (env) => {
  const scene = 'river';
  const names = ['阿顿', '白鹭', '伊西斯', '北风', '绿洲'];
  await withTable(
    env,
    { scene, game, names, seed: 1 },
    async ({
      open,
      act,
      host,
      view,
      tokens,
      committed,
      submissions,
      send,
      hostToken,
    }) => {
      const table = () => host().gameView;
      const ready = (role, seat) =>
        paintedTable(env.report, open, role, seat, '.ra-board');
      const admin = await ready('host'),
        desk = await ready('desktop', tokens[0]),
        phone = await ready('phone', tokens[3]);
      const clients = [admin, desk, phone];
      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      for (const c of clients) await c.frame.locator('.ra-table').waitFor();
      const sync = () => Promise.all(clients.map((c) => c.sync()));
      const snap = async (c, label) => {
        const m = await c.capture(label, layout);
        assert(m.over <= 1 && !m.overlap && m.noArt === 0, JSON.stringify(m));
        if (c === admin) {
          assert(!m.privateTotal);
          assert.equal(m.small, 0);
          assert(
            m.visibleHoldings && m.lastSeat <= m.height + 1 && m.overY <= 1,
            'All five public holdings must fit ' +
              label +
              ': ' +
              JSON.stringify(m),
          );
          if (table().phase !== 'ended') assert(!m.scoreLabels);
        }
        if (c === desk && table().phase !== 'ended') {
          const wallets = await c.frame
            .locator('.ra-public-wallet')
            .evaluateAll((nodes) =>
              nodes.map((row) => {
                const b = row.getBoundingClientRect();
                const card = row.closest('article').getBoundingClientRect();
                return {
                  inside:
                    b.width > 0 &&
                    b.left >= card.left &&
                    b.right <= card.right &&
                    b.bottom <= card.bottom &&
                    row.scrollWidth <= row.clientWidth + 1,
                  values: [...row.querySelectorAll('.ra-sun')].map((el) =>
                    el.hasAttribute('data-value')
                      ? Number(el.dataset.value)
                      : null,
                  ),
                };
              }),
            );
          assert.equal(wallets.length, table().players.length);
          for (const [i, player] of table().players.entries()) {
            assert(wallets[i].inside, 'Public disks clipped for seat ' + i);
            assert.deepEqual(
              wallets[i].values,
              [...player.disks, ...Array(player.spent).fill(null)],
              'Only public disk faces, never a spent value',
            );
          }
        }
        if (label === 'full') {
          assert.equal(m.slots, 8);
          assert.equal(m.filled, 8);
        }
      };
      const all = async (label) => {
        await sync();
        for (const c of clients) await snap(c, label);
        if (label === 'loss' || label === 'epoch-2') {
          const count = submissions();
          const tile = desk.frame
            .locator('.ra-personal .ra-holding-tile:visible')
            .last();
          await tile.scrollIntoViewIfNeeded();
          const inspect = await tile.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return {
              width: r.width,
              height: r.height,
              hit: el.contains(
                el.ownerDocument.elementFromPoint(
                  r.left + r.width / 2,
                  r.top + r.height / 2,
                ),
              ),
            };
          });
          assert(
            inspect.hit && Math.min(inspect.width, inspect.height) >= 44,
            JSON.stringify({ label, inspect }),
          );
          const intended = await tile.getAttribute('aria-controls');
          if (label === 'loss') await tile.click();
          else await tile.press('Enter');
          const preview = desk.frame.locator('.ra-holding-dialog[open]');
          await preview.waitFor();
          assert.equal(await preview.getAttribute('id'), intended);
          assert(await preview.getAttribute('data-rule'));
          const internal = await preview.evaluate((el) => {
            const b = el.getBoundingClientRect();
            return (
              b.x >= 0 &&
              b.y >= 0 &&
              b.right <= innerWidth + 1 &&
              b.bottom <= innerHeight + 1
            );
          });
          assert(internal);
          await snap(desk, label + '-holding');
          await desk.page.keyboard.press('Escape');
          await preview.waitFor({ state: 'detached' });
          assert(
            await tile.evaluate((el) => el === el.ownerDocument.activeElement),
          );
          assert.equal(submissions(), count);
          (env.report.holdings ??= []).push({ label, inspect, internal });
        }
      };
      const hide = async () => {
        await admin.sync();
        await admin.frame
          .locator('.ra-table')
          .evaluate(
            () =>
              new Promise((done) =>
                requestAnimationFrame(() => requestAnimationFrame(done)),
              ),
          );
        const skip = admin.frame.locator('.ra-skip-presentation');
        if (await skip.count()) await skip.click();
      };
      const privacy = () => {
        const g = table();
        assert(!g.publicScoring);
        if (g.phase === 'ended') return;
        assert(!g.publicScores && g.players.every((p) => p.private === null));
        for (const token of tokens) {
          const v = view(token);
          assert.equal(v.gameView.players.filter((p) => p.private).length, 1);
          assert(
            v.gameView.players.find((p) => p.seat === v.self.seatId).private,
          );
          if (g.pending)
            assert.equal(
              !!v.gameView.disasterDecision,
              g.pending.owner === v.self.seatId,
            );
        }
      };
      await all('opening');
      let steps = 0,
        full = 0,
        gods = 0,
        disasters = 0,
        wins = 0;
      const epochs = [];
      const stops = await Promise.all(clients.map(beginFrameSample));
      const hear = await beginPlaybackSample(admin);
      const sound = admin.frame.locator('.ra-sound');
      await sound.click();
      assert.equal(await sound.getAttribute('aria-pressed'), 'false');
      const sceneShot = async (label) => {
        await captureBrowserScreenshot(admin.page, {
          path: join(env.output, 'river-host-' + label + '.png'),
          animations: 'allow',
        });
      };
      while (table().phase !== 'ended' && steps < 400) {
        const before = table();
        const t = tokens.find((t) => view(t).self.seatId === before.actor);
        const options = view(t).actions;
        const take = (type) => options.find((a) => a.type === type);
        const action =
          take('spendGod') ??
          take('finishGod') ??
          take('draw') ??
          take('invokeRa') ??
          (before.auction?.bids.some((b) => b.disk !== null)
            ? take('pass')
            : undefined) ??
          options[0];
        assert(action);
        if (
          action.type === 'invokeRa' &&
          before.lot.filter(Boolean).length === 8
        ) {
          if (!full) {
            await hide();
            await all('full');
            for (const c of clients) {
              const position = await c.frame
                .locator('.ra-track-slots')
                .evaluate((el) => {
                  const boat = el
                    .querySelector('.ra-track-token')
                    .getBoundingClientRect();
                  const marks = [...el.querySelectorAll('.ra-track-step')];
                  const step = marks.findIndex(
                    (m) => m.dataset.current === 'true',
                  );
                  const box = marks[step]?.getBoundingClientRect();
                  return {
                    index: step + 1,
                    drawn: Number(el.getAttribute('aria-valuenow')),
                    difference: box
                      ? Math.abs(
                          box.left + box.width / 2 - boat.left - boat.width / 2,
                        )
                      : null,
                  };
                });
              assert.equal(position.index, before.raDrawn);
              assert.equal(position.drawn, before.raDrawn);
              if (before.raDrawn)
                assert(
                  position.difference !== null && position.difference <= 1.5,
                  JSON.stringify(position),
                );
              (env.report.track ??= []).push({ device: c.device, ...position });
            }
            privacy();
          }
          full++;
        }
        if (action.type === 'discard') {
          if (!disasters) {
            await hide();
            privacy();
            await all('loss');
          }
          disasters++;
        }
        if (action.type === 'spendGod') gods++;
        if (!wins && before.auction?.bids.length === 4) await hide();
        if (
          before.epoch === 1 &&
          before.raDrawn === before.limit - 1 &&
          action.type === 'draw'
        )
          await hide();
        const revision = host().revision;
        await act(t, action);
        steps++;
        assert.equal(host().revision, revision + 1);
        const now = table();
        if (steps === 1) {
          await sync();
          await sound.click();
          assert.equal(await sound.getAttribute('aria-pressed'), 'true');
          await snap(admin, 'reactivated');
          assert.deepEqual(await hear(), []);
        }
        if (steps === 2) {
          await admin.page.waitForFunction(() =>
            window.tablePlayback.some((e) => e.result === 'started'),
          );
          assert.equal((await hear()).length, 1);
        }
        if (!wins && now.scenes.some((s) => s.kind === 'won')) {
          const receipt = admin.frame.locator('.ra-entrance-exchange');
          await receipt.waitFor();
          const target = now.scenes.find((s) => s.kind === 'won').seat;
          const resized = [];
          const paid = admin.frame.locator('.ra-scene-flight[data-move=paid]');
          await paid.waitFor();
          const originalFlight = await paid.elementHandle();
          // Observe during the resize sequence as well. On a busy renderer
          // waiting for two resizes and audio first can miss the entire flight.
          const progress = admin.page.evaluate(async () => {
            const node = document.querySelector(
              '.ra-scene-flight[data-move="received"]',
            );
            if (!node) return { problem: 'missing received disk' };
            const motion = node
              .getAnimations()
              .find((a) => a.animationName === 'ra-disc-path');
            if (!motion)
              return {
                problem: 'no disk animation',
                style: getComputedStyle(node).animationName,
              };
            while (
              node.isConnected &&
              motion.currentTime < 590 &&
              motion.playState === 'running'
            )
              await new Promise((done) => requestAnimationFrame(done));
            return { at: motion.currentTime, playState: motion.playState };
          });
          for (const [width, height] of [
            [1420, 790],
            [1280, 720],
          ]) {
            await admin.page.setViewportSize({ width, height });
            const match = await admin.page.waitForFunction(
              (seatId) => {
                const card = [
                  ...document.querySelectorAll('[data-ra-seat]'),
                ].find((el) => el.dataset.raSeat === seatId);
                const center = document
                  .querySelector('.ra-central-disk .ra-sun')
                  ?.getBoundingClientRect();
                const seat = card
                  ?.querySelector(
                    '.ra-seat-summary-disks [data-spent]:last-child .ra-sun',
                  )
                  ?.getBoundingClientRect();
                if (!center || !seat) return false;
                const near = (kind, from, to) => {
                  const flight = document.querySelector(
                    '.ra-scene-flight[data-move="' + kind + '"]',
                  );
                  if (!flight) return false;
                  const x = parseFloat(flight.style.left),
                    y = parseFloat(flight.style.top);
                  const dx = parseFloat(flight.style.getPropertyValue('--dx')),
                    dy = parseFloat(flight.style.getPropertyValue('--dy'));
                  return (
                    Math.hypot(
                      x - from.left - from.width / 2,
                      y - from.top - from.height / 2,
                    ) < 1 &&
                    Math.hypot(
                      x + dx - to.left - to.width / 2,
                      y + dy - to.top - to.height / 2,
                    ) < 1
                  );
                };
                return (
                  near('paid', seat, center) && near('received', center, seat)
                );
              },
              target,
              { timeout: 1200 },
            );
            assert(await match.jsonValue());
            assert(await originalFlight.evaluate((el) => el.isConnected));
            await match.dispose();
            resized.push({ width, height });
          }
          await originalFlight.dispose();
          env.report.exchangeResize = resized;
          await admin.page.waitForFunction(() =>
            window.tablePlayback.some(
              (s) => s.volume === 0.5 && s.result === 'started',
            ),
          );
          const sampled = await progress;
          assert(sampled.at >= 590, JSON.stringify(sampled));
          const evidence = await receipt.evaluate((el) => {
            const bounds = el.querySelector('small').getBoundingClientRect();
            const banner = el
              .closest('.ra-scene')
              .querySelector('.ra-entrance-banner')
              .getBoundingClientRect();
            return {
              values: [...el.querySelectorAll('.ra-sun')].map((s) =>
                Number(s.dataset.value),
              ),
              gap: banner.top - bounds.bottom,
            };
          });
          env.report.exchange = evidence;
          assert.deepEqual(evidence.values, [now.center, before.center]);
          assert(evidence.gap >= 0, 'The exchange caption overlaps the winner');
          await sceneShot('exchange');
          assert.equal(
            (await hear()).filter((s) => s.volume === 0.5).length,
            1,
          );
          await hide();
          await sound.click();
          assert.equal(await sound.getAttribute('aria-pressed'), 'false');
          env.report.playback = await hear();
        }
        if (now.scenes.some((s) => s.kind === 'won')) wins++;
        if (now.phase === 'settlement' || now.phase === 'ended') {
          privacy();
          const state = committed();
          for (const id of state.seats) {
            const scores = state.players[id].scores;
            assert.equal(scores.length, before.epoch);
            const score = scores.at(-1),
              previous = scores.at(-2)?.total ?? 10;
            const sum = Object.values(score.parts).reduce((n, v) => n + v, 0);
            assert.equal(score.total, Math.max(0, previous + sum));
            assert.equal(score.delta, score.total - previous);
          }
          epochs.push({ epoch: before.epoch, steps });
          if (before.epoch === 1) {
            const beat = admin.frame.locator('.ra-scene[data-beat="scoring"]');
            await beat.waitFor({ state: 'attached' });
            assert.match(
              await beat.locator('.ra-scene-caption').innerText(),
              /第 1 时代/,
            );
            assert.equal(
              await admin.frame
                .locator('.ra-running-score,.ra-score-pop')
                .count(),
              0,
            );
            await sceneShot('scoring');
          }
          await hide();
          if (now.phase === 'settlement') {
            assert.equal(now.actor, null);
            assert.deepEqual(host().lifecycleActions, [{ type: 'nextEpoch' }]);
            await send(hostToken, {
              type: 'lifecycle',
              action: { type: 'nextEpoch' },
            });
            assert.equal(table().epoch, before.epoch + 1);
          }
          await all('epoch-' + before.epoch);
        }
      }
      assert.equal(table().phase, 'ended');
      assert.equal(epochs.length, 3);
      assert(full > 0 && gods > 0 && disasters > 0 && wins > 0);
      env.report.frames = await Promise.all(stops.map((f) => f()));
      const players = table().players;
      assert(players.every((p) => p.private.scores.length === 3));
      const ordered = players
        .map((p) => ({
          id: p.seat,
          total: p.private.score,
          highest: Math.max(...p.disks, ...p.private.spentDisks),
        }))
        .sort((a, b) => b.total - a.total || b.highest - a.highest);
      assert.equal(ordered[0].id, table().winner);
      const winner = admin.frame.locator(
        '[data-ra-seat="' + table().winner + '"] .ra-rank',
      );
      assert.match(await winner.getAttribute('aria-label'), /第 1 名/);
      await winner.click();
      await admin.frame.locator('.ra-record-list').waitFor();
      await snap(admin, 'winner');
      await admin.page.keyboard.press('Escape');
      for (const c of [phone, desk]) {
        assert.equal(await c.frame.locator('.ra-rank-review').count(), 5);
        const bounds = await c.frame
          .locator('.ra-rank-review')
          .evaluateAll((nodes) =>
            nodes.map((el) => {
              const b = el.getBoundingClientRect();
              return {
                w: b.width,
                h: b.height,
                end: b.bottom,
                viewport: innerHeight,
              };
            }),
          );
        assert(bounds.every((b) => b.h >= 44 && b.w >= 44));
        assert(
          bounds.at(-1).end <= bounds.at(-1).viewport + 1,
          'Five final places must be visible on ' + c.device,
        );
        const open = c.frame.locator('.ra-rank-review').first();
        if (c === phone) await open.tap();
        else await open.click();
        const panel = c.frame.locator('.ra-score-table');
        await panel.waitFor();
        const record = players.find((p) => p.seat === ordered[0].id).private;
        const rows = await panel
          .locator('tbody tr')
          .evaluateAll((items) =>
            items.map((item) => [
              item.dataset.category,
              [...item.querySelectorAll('td')].map((cell) =>
                cell.textContent.trim(),
              ),
            ]),
          );
        assert.equal(rows.length, 7);
        for (const [kind, cells] of rows)
          assert.deepEqual(
            cells,
            record.scores.map((s) => {
              if (s.epoch < 3 && ['disks', 'monument'].includes(kind))
                return '—';
              return String(
                s.parts[kind] > 0 ? '+' + s.parts[kind] : s.parts[kind],
              );
            }),
          );
        assert.deepEqual(
          (await panel.locator('tfoot tr:last-child td').allTextContents()).map(
            Number,
          ),
          record.scores.map((s) => s.total),
        );
        assert(
          await panel.evaluate(
            (el) => el.getBoundingClientRect().right <= innerWidth + 1,
          ),
        );
        await snap(c, 'winner');
        await c.page.keyboard.press('Escape');
      }
      const sounds = await hear();
      assert.deepEqual(sounds, env.report.playback);
      await admin.page.reload();
      await admin.sync();
      await admin.frame.locator('.ra-rank').first().waitFor();
      assert.equal(await admin.frame.locator('.ra-scene').count(), 0);
      assert.equal(await admin.frame.locator('.ra-rank').count(), 5);
      assert.equal(await sound.getAttribute('aria-pressed'), 'false');
      env.report.match = {
        steps,
        epochs,
        full,
        gods,
        disasters,
        wins,
        soundRequests: sounds.length,
        ranks: ordered.map((r) => r.total),
        restored: true,
      };
    },
  );
});
