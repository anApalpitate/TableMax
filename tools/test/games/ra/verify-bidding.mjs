import assert from 'node:assert/strict';
import { paintedTable } from '../../support/table-scene.mjs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import * as game from '../../../../games/ra/index.ts';
import {
  checkPhoneRotation,
  checkViewports,
  verifyBidding,
  withTable,
} from '../../support/source-table.mjs';

import { assertViewport } from '../../support/viewport-matrix.mjs';

const layout = {
  actionCount: { temple: 3, raise: 2 },
  subject: '.ra-lot .ra-tile',
  actor: '.ra-status strong',
  price: '.ra-central-disk',
  action: '.ra-bid-options .ra-bid:enabled',
  regions: [
    '.ra-table',
    '.ra-board',
    '.ra-status',
    '.ra-lot',
    '.ra-player-self',
    '.ra-bid-options',
  ],
  targets: '.ra-bid-options button,.ra-header button,.ra-lot .ra-tile',
};
function measure(root) {
  const rect = (selector) => {
    const node = root.querySelector(selector);
    if (!node) return null;
    const { x, y, width, height } = node.getBoundingClientRect();
    return { x, y, width, height };
  };
  return {
    width: innerWidth,
    height: innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    center: rect('.ra-central-disk'),
    lot: rect('.ra-lot'),
    panel: rect('.ra-decision-panel'),
    firstTile: rect('.ra-lot .ra-tile'),
    actor: rect('.ra-status strong'),
    options: [...root.querySelectorAll('.ra-bid-options button')].map((b) => ({
      width: b.offsetWidth,
      height: b.offsetHeight,
      disabled: b.disabled,
    })),
    disks: [...root.querySelectorAll('.ra-sun img')].map((img) => ({
      label: img.alt,
      decoded: img.naturalWidth > 0,
    })),
  };
}

function checkMetrics(m) {
  assert.ok(m.scrollWidth <= m.width + 1, 'Horizontal page overflow');
  assert.ok(
    m.disks.length > 0 && m.disks.every((item) => item.decoded && item.label),
    'Disk rendering and labels',
  );
  for (const b of m.options)
    assert.ok(b.width >= 44 && b.height >= 44, 'Disk target size');
}

await verifyBidding('ra', async (env) => {
  const seed = 2;
  const names = ['夏至', '云帆', '青禾', '安娜'];
  await withTable(
    env,
    { scene: 'temple', game, seed, names },
    async ({
      tokens,
      host,
      view,
      open,
      act,
      committed,
      send,
      hostToken,
      submissions,
    }) => {
      const [caller, first, second, draw] = tokens;
      const table = () => host().gameView;
      const checkProjection = () => {
        const projected = [
          host(),
          view(),
          ...tokens.map((token) => view(token)),
        ];
        for (const p of projected) {
          assert.equal(p.gameView.publicScoring, false);
          assert.ok(!('bag' in p.gameView) && !('publicScores' in p.gameView));
          for (const board of p.gameView.players)
            assert.equal(Boolean(board.private), board.seat === p.self?.seatId);
        }
      };
      checkProjection();
      assert.equal(table().actor, view(draw).self.seatId);
      const ready = (role, seat) =>
        paintedTable(env.report, open, role, seat, '.ra-board');
      const phone = await ready('phone', caller);
      const desk = await ready('desktop', first);
      const admin = await ready('host');
      const clients = [phone, desk, admin];
      for (const c of clients) {
        await c.frame.locator('.ra-table').waitFor();
        assert.equal(
          await c.frame.locator('.ra-lot > li').count(),
          8,
          c.device,
        );
      }
      await desk.frame.locator('html[data-player-display=wide]').waitFor();
      assert.ok((await desk.measureScreen(measure)).width >= 1000);
      const capture = async (label) => {
        checkProjection();
        for (const c of clients) checkMetrics(await c.capture(label, measure));
      };
      const next = (client, button) => client.commit(button);
      await act(draw, { type: 'draw' });
      assert.equal(table().lot[0]?.id, 'nile-3');
      await capture('draw');
      await next(
        phone,
        phone.frame
          .locator('.ra-turn-controls')
          .getByRole('button', { name: '拍卖' }),
      );
      await capture('offered');
      await next(
        desk,
        desk.frame
          .locator('.ra-bid-options')
          .getByRole('button', { name: '跳过' }),
      );
      await desk.frame.getByText('已跳过', { exact: true }).first().waitFor();
      await act(second, { type: 'pass' });
      await act(draw, { type: 'pass' });
      await phone.sync();
      assert.deepEqual(
        view(caller).actions.map((a) => a.disk),
        [3, 7, 12],
      );
      const bids = phone.frame.locator('.ra-bid-options');
      assert.equal(await bids.getByRole('button', { name: '跳过' }).count(), 0);
      await phone.frame.getByText('你必须出价').waitFor();
      const returned = phone.frame.locator('.ra-bid-facts .ra-disk-fact');
      await returned.getByText('本时代停用', { exact: true }).waitFor();
      for (const disk of [
        returned.locator('.ra-sun'),
        phone.frame.locator('.ra-central-disk .ra-sun'),
      ]) {
        assert.equal(
          await disk.getAttribute('data-value'),
          String(table().center),
          'Return preview must match the authoritative center',
        );
      }
      await capture('forced');
      const initial = await phone.measureScreen(measure);
      env.report.viewports = [];
      await checkViewports(env, {
        scene: 'temple',
        clients,
        measure,
        layout,
        inspect: async (c, item, metrics) => {
          const { device, width, height } = item;
          checkMetrics(metrics);
          env.report.viewports.push({ device, width, height, metrics });
          if (c === phone) {
            assert.ok(
              metrics.panel && metrics.firstTile,
              'Bid and lot are present',
            );
            assertViewport({ lot: metrics.lot, panel: metrics.panel });
            assertViewport({
              width,
              height,
              lot: metrics.firstTile,
              panel: metrics.panel,
            });
            await bids.locator('button').first().tap({ trial: true });
            await bids.locator('.ra-bid:enabled').last().tap({ trial: true });
            if (height < 800) await phone.capture('short-' + height, measure);
            await phone.frame
              .locator('.ra-table')
              .evaluate((el) => el.ownerDocument.defaultView.scrollTo(0, 0));
          } else if (c === admin) {
            assert.ok(
              metrics.scrollHeight <= height + 1,
              'Public table must fit on screen',
            );
          }
        },
      });
      env.report.rotation = await checkPhoneRotation(
        env,
        'temple',
        phone,
        submissions,
        () =>
          bids
            .locator('.ra-bid:enabled')
            .evaluateAll((els) =>
              els.map((el) => el.getAttribute('aria-label')),
            ),
      );
      const bid = bids.getByRole('button', { name: '出价 3', exact: true });
      const state = committed();
      const writer = new DatabaseSync(join(env.work, 'temple', 'room.sqlite'));
      try {
        writer.exec(
          "CREATE TRIGGER fail_disk BEFORE UPDATE OF data ON saves BEGIN SELECT RAISE(ABORT,'simulated save failure'); END",
        );
        await bid.tap();
        await phone.frame.getByText(/操作未确认保存/).waitFor();
        assert.deepEqual(committed(), state);
        assert.equal(await phone.frame.locator('.ra-won-receipt').count(), 0);
        const failed = await phone.capture('rejected', measure);
        assert.deepEqual(
          failed.lot,
          initial.lot,
          'A failed write should not move the lot',
        );
        writer.exec('DROP TRIGGER fail_disk');
      } finally {
        writer.close();
      }
      await next(phone, bid);
      await phone.frame.locator('.ra-won-receipt').waitFor();
      const winner = view(caller).self.seatId;
      assert.equal(table().lastAuction.winner, winner);
      assert.equal(table().center, 3);
      assert.deepEqual(table().lastAuction.tiles, ['nile-3']);
      const saved = committed();
      assert.ok(saved.players[winner].held.includes('nile-3'));
      assert.deepEqual(saved.players[winner].down, [1]);
      await capture('won');
      await phone.page.reload();
      await phone.frame.locator('.ra-table').waitFor();
      assert.equal(await phone.frame.locator('.ra-won-receipt').count(), 0);
      assert.equal(table().center, 3);
      checkProjection();
      const checkpointId = host().history.at(-1).id;
      await send(hostToken, { type: 'rollback', checkpointId });
      await phone.sync();
      assert.equal(committed().center, 1);
      assert.equal(committed().auction.cause, 'invokeOpen');
      checkProjection();
      env.report.forced = {
        seed,
        paid: 3,
        returned: 1,
        tile: 'nile-3',
        restored: true,
      };
    },
  );
  await withTable(
    env,
    { scene: 'raise', game, seed, names },
    async ({ tokens, act, open, host, committed, view }) => {
      const [caller, bidder, other, draw] = tokens;
      await act(draw, { type: 'draw' });
      await act(caller, { type: 'invokeRa' });
      await act(bidder, { type: 'bid', disk: 8 });
      const phone = await open('phone', other);
      const low = phone.frame.getByRole('button', { name: '出价 5，须高于 8' });
      await low.waitFor();
      assert.ok(await low.isDisabled());
      assert.equal(await phone.frame.locator('.ra-bid:enabled').count(), 2);
      assert.match(
        await phone.frame.locator('.ra-lot-status').innerText(),
        /最高出价 8/,
      );
      checkMetrics(await phone.capture('limited', measure));
      await checkViewports(env, {
        scene: 'raise',
        clients: [phone],
        measure,
        layout,
        include: (item) => item.device === 'phone' && item.kind === 'full',
        inspect: (_c, _item, metrics) => checkMetrics(metrics),
      });
      await act(other, { type: 'pass' });
      await act(draw, { type: 'bid', disk: 13 });
      assert.equal(committed().center, 13);
      const auction = host().gameView.lastAuction;
      assert.equal(auction.winner, view(draw).self.seatId);
      assert.deepEqual(
        auction.bids.map((b) => b.disk),
        [8, null, 13, null],
      );
      env.report.autoPass = true;
      // Repeated, voluntary openings spend each caller's lowest disk. When
      // only one is left, the last pass also commits the forced bid.
      for (let n = 0; n < 56; n++) {
        const table = host().gameView;
        const token = tokens.find((t) => view(t).self.seatId === table.actor);
        const actions = view(token).actions;
        const opening = actions.find((a) => a.type === 'invokeRa');
        const pass = actions.find((a) => a.type === 'pass');
        const caller = table.auction?.caller;
        const only = table.players.find((p) => p.seat === caller)?.disks;
        const forced =
          pass && table.auction.bids.length === 2 && only?.length === 1;
        const revision = host().revision;
        await act(token, opening ?? pass ?? actions[0]);
        if (!forced) continue;
        const auction = committed().lastAuction;
        assert.equal(auction.winner, caller);
        assert.equal(auction.bids.at(-1).disk, only[0]);
        assert.equal(host().revision, revision + 1);
        env.report.autoForced = only[0];
        break;
      }
      assert.ok(env.report.autoForced);
    },
  );
});
