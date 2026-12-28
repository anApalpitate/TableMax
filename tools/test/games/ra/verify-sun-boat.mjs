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
      await placed(admin, 'standard');
      await placed(phone, 'light');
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
        if (current().scenes.some((cue) => cue.kind === 'won')) exchanges++;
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
      assert.deepEqual(eras, [1, 2, 3]);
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
