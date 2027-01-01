import { watchMotion } from '../../support/motion-check.mjs';
import assert from 'node:assert/strict';
import * as game from '../../../../games/ra/index.ts';
import { withBlockedSave } from '../../support/blocked-save.mjs';
import { verifyTable, withTable } from '../../support/source-table.mjs';

const scene = 'sun-boat';
const names = ['阿顿', '白鹭', '伊西斯', '北风', '绿洲'];
const board = (client) => client.frame.locator('.sun-bank');
const object = (client, id) =>
  board(client).locator('[data-object="' + id + '"]');

async function placed(client, quality) {
  await board(client)
    .locator(quality === 'standard' ? '.sun-canvas' : '.sun-flat')
    .waitFor();
  await client.frame
    .locator(
      '.sun-bank[data-art=' +
        (quality === 'standard' ? 'painted' : 'flat') +
        ']',
    )
    .waitFor();
  assert.equal(
    await board(client).locator('canvas').count(),
    quality === 'standard' ? 1 : 0,
  );
}

function privacy(publicView, otherViews) {
  const g = publicView.gameView;
  assert.deepEqual(publicView.actions, []);
  if (g.phase === 'ended') return;
  assert.equal(g.publicScores, undefined);
  assert(g.players.every((p) => p.private === null));
  assert.equal(g.disasterDecision, undefined);
  for (const v of otherViews) {
    assert.deepEqual(
      v.gameView.players.filter((p) => p.private).map((p) => p.seat),
      [v.self.seatId],
    );
    if (g.pending)
      assert.equal(
        !!v.gameView.disasterDecision,
        g.pending.owner === v.self.seatId,
      );
  }
}

await verifyTable('ra', async (env) => {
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
      hostToken,
      send,
      submissions,
    }) => {
      const current = () => host().gameView;
      const actor = () =>
        tokens.find((token) => view(token).self.seatId === current().actor);
      const start = actor();
      assert(start);
      const admin = await open('host', undefined, { surface: 'spatial' });
      const phone = await open('phone', start, { surface: 'flat' });
      await phone.page.setViewportSize({ width: 568, height: 320 });
      for (const c of [admin, phone]) {
        await c.page.emulateMedia({ reducedMotion: 'no-preference' });
        await c.frame.locator('.sun-bank[data-still="false"]').waitFor();
      }
      await placed(admin, 'standard');
      await placed(phone, 'light');
      for (const c of [admin, phone]) {
        const gap = await board(c)
          .locator('.sun-tools')
          .evaluate((el) => {
            const [home, settings] = [...el.children].map((node) =>
              node.getBoundingClientRect(),
            );
            return settings.left - home.right;
          });
        assert(
          gap >= 0 && gap <= 11,
          'Keep table settings together with the lobby shortcut',
        );
      }
      privacy(host(), tokens.map(view));
      await phone.commit(object(phone, 'invoke'), { observer: admin });
      assert(current().auction);
      const bidder = actor();
      assert(bidder && bidder !== start);
      const active = await open('desktop', bidder, { surface: 'spatial' });
      await placed(active, 'standard');
      const legal = view(bidder).actions.find(
        (action) => action.type === 'bid',
      );
      assert(legal);
      const disk = object(active, 'disk-' + legal.disk);
      await disk.press('Enter');
      assert.equal(await disk.getAttribute('aria-pressed'), 'true');
      assert.equal(
        await board(admin)
          .locator('[aria-pressed="true"][data-object^="disk-"]')
          .count(),
        0,
      );
      const preview = board(active).locator('.sun-note .sun-trade');
      assert.deepEqual(await preview.locator('.sun-token').allTextContents(), [
        String(legal.disk),
        String(current().center),
      ]);
      assert.equal(
        await preview.locator('.sun-token[data-spent=true]').count(),
        1,
      );
      assert.equal(
        await board(admin).locator('.sun-note .sun-trade').count(),
        0,
      );
      await active
        .capture('offer', () => {
          const line = document.querySelector(
            '.sun-note .sun-trade',
          ).parentElement;
          return { visible: line.scrollWidth <= line.clientWidth + 1 };
        })
        .then((size) => assert(size.visible));
      const before = active.checkpoint();
      const confirm = object(active, 'confirm-bid');
      await withBlockedSave(env, scene, async () => {
        await confirm.click();
        await active.frame
          .locator('.table-feedback .session-feedback')
          .waitFor();
        assert.equal(host().revision, before.revision);
        assert.equal(await disk.getAttribute('aria-pressed'), 'true');
      });
      await active.commit(confirm, { observer: admin });
      assert.equal(submissions(), before.submissions + 2);
      await active.page.reload();
      await active.sync();
      await placed(active, 'standard');
      assert.equal(await object(active, 'confirm-bid').count(), 0);
      const saved = committed();
      const checkpoint = host().history.at(-1);
      assert(checkpoint);
      await send(hostToken, { type: 'rollback', checkpointId: checkpoint.id });
      assert(host().paused);
      assert.equal(host().branch, before.branch + 1);
      assert.notDeepEqual(committed(), saved);
      await send(hostToken, { type: 'resume' });
      await active.sync();
      assert.equal(await disk.getAttribute('aria-pressed'), 'false');

      await phone.sync();
      const log = board(phone).locator('.sun-paper[data-page=recent]');
      await board(phone).locator('.sun-cycle b').tap();
      assert.equal(await log.count(), 0);
      await board(phone).locator('.sun-progress').tap();
      await log.waitFor();
      assert(
        await log.evaluate((el) => {
          const page = el.querySelector('.sun-pages').getBoundingClientRect(),
            header = el.querySelector('header');
          return (
            page.height >= innerHeight * 0.91 &&
            page.right <= header.getBoundingClientRect().left + 1 &&
            header.scrollHeight <= header.clientHeight + 1
          );
        }),
      );
      const original = admin.page.viewportSize();
      await board(admin).locator('.sun-progress').click();
      const hostLog = board(admin).locator('.sun-paper[data-page=recent]');
      await hostLog.waitFor();
      for (const [width, height] of [
        [960, 540],
        [712, 336],
      ]) {
        await admin.page.setViewportSize({ width, height });
        await admin.frame.waitForFunction((w) => innerWidth === w, width);
        const metrics = await admin.capture('records-' + width, () => {
          const paper = document.querySelector('.sun-paper');
          const header = paper.querySelector('header');
          const body = paper
            .querySelector('.sun-pages')
            .getBoundingClientRect();
          const close = paper
            .querySelector('.sun-close')
            .getBoundingClientRect();
          return {
            room: body.height / innerHeight,
            gap: header.getBoundingClientRect().left - body.right,
            overflow: header.scrollHeight - header.clientHeight,
            hit: !!document
              .elementFromPoint(
                close.x + close.width / 2,
                close.y + close.height / 2,
              )
              ?.closest('.sun-close'),
          };
        });
        assert(
          metrics.room >= 0.91 &&
            metrics.gap >= -1 &&
            metrics.overflow <= 1 &&
            metrics.hit,
          JSON.stringify(metrics),
        );
      }
      await hostLog.locator('.sun-close').click();
      await admin.page.setViewportSize(original);
      let readDuringTurn = false,
        enlargedTile = false;
      const seenScenes = new Set();
      const inspectedOmens = new Set();
      const eras = [current().epoch];
      let steps = 0;
      let disasters = 0;
      let exchanges = 0;
      while (current().phase !== 'ended' && steps < 400) {
        const t = actor();
        assert(t);
        const options = view(t).actions;
        const take = (type) => options.find((action) => action.type === type);
        const action =
          take('spendGod') ??
          take('finishGod') ??
          take('draw') ??
          take('invokeRa') ??
          (current().auction?.bids.some((b) => b.disk !== null)
            ? take('pass')
            : undefined) ??
          options[0];
        assert(action);
        if (action.type === 'discard') disasters++;
        const wasReading = !readDuringTurn;
        // Never assume an animation after a burst of revisions. Let both
        // clients display the preceding revision before the candidate move.
        if (
          !wasReading &&
          (seenScenes.size < 4 || inspectedOmens.size < 3) &&
          (current().auction ||
            current().pending ||
            !seenScenes.has('sun') ||
            current().phase === 'godChain' ||
            action.type === 'spendGod' ||
            !seenScenes.has('epoch'))
        )
          await Promise.all([admin.sync(), phone.sync()]);
        await act(t, action);
        steps++;
        if (!readDuringTurn && actor() === start) {
          await phone.sync();
          await log.locator('.sun-your-turn').waitFor({ timeout: 4000 });
          await phone.capture('ledger-during-turn', () => ({
            height: document.querySelector('.sun-paper .sun-pages')
              .clientHeight,
          }));
          await log.getByRole('button', { name: '关闭' }).tap();
          readDuringTurn = true;
        }
        if (
          !enlargedTile &&
          current().lot.some(Boolean) &&
          current().phase === 'turn'
        ) {
          await admin.sync();
          const tile = board(admin).locator('[data-object^=tile-]').first();
          if (await tile.count()) {
            await tile.click();
            const rule = board(admin).locator('.sun-paper[data-page=goods]');
            await rule.waitFor({ timeout: 4000 });
            const size = await admin.capture('enlarged-tile', () => {
              const img = document.querySelector('.sun-rule img'),
                r = img.getBoundingClientRect(),
                p = img.closest('.sun-pages');
              return {
                width: r.width,
                height: r.height,
                ready: img.complete && img.naturalWidth > 0,
                visible:
                  p.scrollWidth <= p.clientWidth + 1 &&
                  p.scrollHeight <= p.clientHeight + 1,
              };
            });
            assert(
              size.width >= 255 &&
                size.height >= 248 &&
                size.ready &&
                size.visible,
              JSON.stringify(size),
            );
            await rule.getByRole('button', { name: '关闭' }).click();
            enlargedTile = true;
          }
        }
        privacy(host(), tokens.map(view));
        const cues = current().scenes;
        if (cues.some((cue) => cue.kind === 'won')) exchanges++;
        const moment =
          cues.some((c) => c.kind === 'settlement') &&
          current().phase !== 'ended'
            ? 'epoch'
            : cues.some((c) => c.kind === 'disaster' && c.discarded.length)
              ? 'loss'
              : cues.some((c) => c.kind === 'won' && c.tiles.length > 1)
                ? 'win'
                : cues.some((c) => c.kind === 'ra')
                  ? 'sun'
                  : '';
        const omen = cues.some((x) => x.kind === 'god')
          ? 'god'
          : cues.some((x) => x.kind === 'disaster')
            ? 'disaster'
            : cues.some((x) => x.kind === 'ra')
              ? 'ra'
              : null;
        const inspectOmen =
          omen &&
          !inspectedOmens.has(omen) &&
          !wasReading &&
          current().phase !== 'ended';
        const checkOmen = async (client) => {
          const layer = board(client).locator(
            '.sun-omen[data-omen=' + omen + ']',
          );
          assert(
            await layer.evaluate(
              (el) =>
                getComputedStyle(el).pointerEvents === 'none' &&
                el.getBoundingClientRect().width >=
                  el.parentElement.clientWidth - 1 &&
                !!el.querySelector('.sun-reveal')?.naturalWidth,
            ),
          );
          inspectedOmens.add(omen);
        };
        if (
          moment &&
          !seenScenes.has(moment) &&
          !wasReading &&
          current().phase !== 'ended'
        ) {
          seenScenes.add(moment);
          const revision = host().revision;
          const cue = moment === 'win' ? 'collect' : moment;
          const selector = '.sun-passage[data-cue=' + cue + ']';
          await Promise.all(
            [admin, phone].map(async (c) => {
              const item =
                moment === 'loss'
                  ? '.sun-lost-stone'
                  : moment === 'win'
                    ? '.sun-salute'
                    : '.sun-daylight';
              const exchange =
                moment === 'win' && c === phone
                  ? await watchMotion(
                      c,
                      '.sun-flat .sun-inbound',
                      ['sun-trade-arc', 'sun-arrive'],
                      335,
                      '.sun-flat',
                      revision,
                    )
                  : null;
              const sample = await watchMotion(
                c,
                selector + ' ' + item,
                [
                  'sun-ascend',
                  'sun-dawn',
                  'sun-coronation',
                  'sun-current',
                  'sun-sink',
                  'sun-catch',
                  'sun-azimuth',
                  'sun-apparition',
                  'sun-bloom',
                  'sun-unfold',
                  'sun-fan',
                  'sun-offer',
                  'sun-impact',
                ],
                moment === 'loss'
                  ? cues.some((x) => x.kind === 'won')
                    ? 820
                    : 415
                  : moment === 'win'
                    ? 420
                    : 372,
                selector,
                revision,
              );
              if (exchange)
                await exchange(env, 'disks', revision, ({ animated }) => {
                  assert.equal(
                    animated.filter((name) => name === 'sun-trade-arc').length,
                    2,
                  );
                });
              await sample(env, moment, revision, async () => {
                const layer = board(c).locator(selector);
                assert.equal(await layer.getAttribute('aria-hidden'), 'true');
                assert.equal(
                  await layer.locator('button,input,.sun-token').count(),
                  0,
                );
                assert.equal(
                  await layer.locator('.sun-lost-stone').count(),
                  cues
                    .filter((x) => x.kind === 'disaster')
                    .flatMap((x) => x.discarded).length,
                );
                if (inspectOmen) await checkOmen(c);
                if (moment === 'epoch')
                  assert.equal(
                    await layer.locator('.sun-wheel b').innerText(),
                    current().epoch === 1 ? 'Ⅰ' : 'Ⅱ',
                  );
                if (moment === 'win' && c === phone)
                  assert.equal(
                    await layer.locator('.sun-gift-stone').count(),
                    cues.find((x) => x.kind === 'won').tiles.length,
                  );
              });
            }),
          );
          await active.sync();
          assert.equal(await board(active).locator('.sun-passage').count(), 0);
          if (moment === 'win') {
            await board(admin).locator('.sun-progress').click();
            await board(admin)
              .getByRole('button', { name: '上场拍卖', exact: true })
              .click();
            const sale = current().lastAuction;
            const owned = current().players.find(
              (p) => p.seat === sale.winner,
            ).held;
            const n = owned.filter((tile) =>
              sale.tiles.includes(tile.id),
            ).length;
            assert.ok(
              (
                await board(admin).locator('.sun-inventory').innerText()
              ).includes('当前仍持有 ' + n + ' 枚'),
            );
            await admin.capture('holdings', () => ({ width: innerWidth }));
            await board(admin)
              .locator('.sun-paper')
              .getByRole('button', { name: '关闭' })
              .click();
          }
        } else if (inspectOmen) {
          const revision = host().revision;
          const sample = await watchMotion(
            admin,
            '.sun-omen[data-omen=' + omen + '] .sun-halo',
            [
              'sun-apparition',
              'sun-bloom',
              'sun-unfold',
              'sun-fan',
              'sun-offer',
              'sun-impact',
            ],
            650,
            '.sun-omen',
            revision,
          );
          await sample(env, 'omen-' + omen, revision, () => checkOmen(admin));
        }
        if (current().phase === 'settlement') {
          const epoch = current().epoch;
          assert.equal(actor(), undefined);
          assert.deepEqual(host().lifecycleActions, [{ type: 'nextEpoch' }]);
          assert.equal(committed().phase, 'settlement');
          for (const c of [admin, phone]) {
            await c.sync();
            const summary = board(c).getByRole('region', {
              name: epoch === 1 ? '第一时代结算' : '第二时代结算',
            });
            await summary.waitFor();
            assert.equal(
              await summary.locator('.sun-parties button').count(),
              names.length,
            );
            assert.equal(
              await summary.locator('.sun-sum').count(),
              c === admin ? 0 : 1,
            );
            if (c === admin) {
              await summary.locator('.sun-parties button').first().click();
              assert.equal(
                await summary.locator('.sun-lines > div').count(),
                5,
              );
              assert.equal(await summary.locator('.sun-lines b').count(), 0);
            }
            await c.capture('settled-' + epoch, () => ({
              rows: document.querySelectorAll('.sun-lines > div').length,
            }));
          }
          const advance = board(admin).getByRole('button', {
            name: epoch === 1 ? '进入第二时代' : '进入第三时代',
          });
          await admin.commit(advance, { observer: phone });
          assert.equal(current().epoch, epoch + 1);
          assert.equal(current().phase, 'turn');
          assert.deepEqual(host().lifecycleActions, []);
        }
        if (!eras.includes(current().epoch)) {
          eras.push(current().epoch);
          await admin.sync();
          assert.match(
            await board(admin).locator('.sun-progress').innerText(),
            /时代/,
          );
          assert.equal(await board(admin).locator('.sun-tally').count(), 0);
        }
      }
      assert.deepEqual([...seenScenes].sort(), ['epoch', 'loss', 'sun', 'win']);
      assert.deepEqual(eras, [1, 2, 3]);
      assert.deepEqual([...inspectedOmens].sort(), ['disaster', 'god', 'ra']);
      assert(enlargedTile && readDuringTurn);
      assert.equal(current().phase, 'ended');
      assert(disasters > 0 && exchanges > 0);
      const final = current();
      const persisted = committed();
      assert.equal(persisted.winner, final.winner);
      assert.equal(final.publicScores.length, names.length);
      const winnerIndex = final.players.findIndex(
        (p) => p.seat === final.winner,
      );
      const winner = names[winnerIndex];
      for (const c of [admin, phone]) {
        await c.sync();
        await board(c).getByRole('region', { name: '整局结算' }).waitFor();
        const standings = board(c).locator('.sun-parties button');
        assert.equal(await standings.count(), names.length);
        const first = standings.first();
        assert.match(await first.innerText(), new RegExp(winner));
        assert.match(await first.innerText(), /获胜/);
        if (c.device === 'phone') await first.tap();
        else await first.click();
        assert.equal(await board(c).locator('.sun-lines > div').count(), 7);
        await board(c)
          .getByRole('button', { name: '第一时代', exact: true })
          .click();
        assert.equal(await board(c).locator('.sun-lines > div').count(), 5);
        await c.page.reload();
        await c.sync();
        await board(c).getByRole('region', { name: '整局结算' }).waitFor();
        assert.equal(await standings.count(), names.length);
        assert.match(await standings.first().innerText(), new RegExp(winner));
      }
      env.report.sunBoat = {
        stages: eras,
        actions: steps,
        disasters,
        exchanges,
        phone: [568, 320],
        revision: host().revision,
      };
    },
  );
});
