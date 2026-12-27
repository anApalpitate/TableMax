// This suite exercises the retained light table and its own controls.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import * as game from '../../../../games/modern-art/index.ts';
import { verifyTable, withTable } from '../../support/source-table.mjs';

async function diagnostics(client) {
  return client.frame
    .locator('.room-root')
    .evaluate((el) =>
      el.ownerDocument.defaultView.__tablemaxReadRoomSyncDiagnostics(),
    );
}
await verifyTable('modern-art', async (env) => {
  const report = env.report;
  await withTable(
    env,
    {
      surface: 'flat',
      game,
      scene: 'wake',
      seed: 1,
      names: ['梅', '古董', '收藏家', '紫荆', '一帆'],
    },
    async ({
      service,
      open,
      act,
      send,
      view,
      host,
      hostToken,
      tokens,
      committed,
    }) => {
      const [seller, bidder, other] = tokens;
      await act(seller, { type: 'offer', cardId: 'manuel-01' });
      const admin = await open('host'),
        desk = await open('desktop', other);
      // Only the subsequently opened fixture handset is disconnected. Do not read
      // transport headers, frames or the contents of any credential.
      const sockets = new Set();
      const track = (_request, socket) => sockets.add(socket);
      service.app.server.on('upgrade', track);
      const phone = await open('phone', bidder);
      const field = phone.frame.getByRole('spinbutton', { name: '你的出价' });
      await field.waitFor();
      await field.fill('42');
      const end = performance.now() + 5000;
      while (!sockets.size && performance.now() < end) await delay(20);
      service.app.server.off('upgrade', track);
      assert.equal(sockets.size, 1, 'Expected one upgraded phone channel');
      const current = host().revision;
      const dev = await phone.page.context().newCDPSession(phone.page);
      await dev.send('Page.setWebLifecycleState', { state: 'frozen' });
      await phone.page.context().setOffline(true);
      for (const socket of sockets) socket.destroy();
      await act(other, { type: 'bid', amount: 99 });
      await Promise.all([admin.sync(), desk.sync()]);
      assert.equal(host().revision, current + 1);
      const start = performance.now();
      await phone.page.context().setOffline(false);
      await dev.send('Page.setWebLifecycleState', { state: 'active' });
      await dev.detach();
      await phone.sync();
      await field.waitFor();
      // A rival's bid updates the legal range, never the user's draft.
      assert.equal(await field.inputValue(), '42');
      assert(await phone.frame.locator('[data-ma-action=bid]').isDisabled());
      await phone.frame.getByRole('button', { name: /填写最低报价 100/ }).tap();
      assert.equal(await field.inputValue(), '100');
      assert(await field.isEnabled());
      assert.equal(host().revision, current + 1);
      const entries = await diagnostics(phone);
      const recovered = entries.filter(
        (x) => x.phase === 'connection' && x.kind === 'confirmed',
      );
      assert(recovered.length >= 2);
      report.reconnect = {
        elapsedMs: performance.now() - start,
        confirmations: recovered.length,
        revision: host().revision,
        othersAdvanced: true,
      };

      // Delay delivery of the acknowledgement after the database commit. The
      // client must query the existing command rather than send a second bid.
      const orig = service.room.command.bind(service.room);
      const lookup = service.room.commandStatus.bind(service.room);
      let submitted = 0,
        queries = 0,
        completion;
      service.room.command = async (token, input) => {
        const match = token === bidder && input.command.type === 'game';
        if (match) submitted++;
        const reply = await orig(token, input);
        if (match && reply.ok) await delay(1650);
        return reply;
      };
      service.room.commandStatus = (token, input) => {
        const value = lookup(token, input);
        if (token === bidder) {
          queries++;
          completion = value.status;
        }
        return value;
      };
      const previous = host().revision;
      await field.press('Enter');
      await Promise.all([phone.sync(), admin.sync(), desk.sync()]);
      await delay(1950);
      assert.equal(submitted, 1);
      assert.equal(queries, 1);
      assert.equal(completion, 'completed');
      assert.equal(host().revision, previous + 1);
      committed();
      assert.equal(host().gameView.auction.currentBid, 100);
      assert.equal(
        host().gameView.auction.highBidder,
        view(bidder).self.seatId,
      );
      assert.equal(host().gameView.self, null);
      report.lateReply = {
        submitted,
        queries,
        completion,
        revision: host().revision,
      };

      const key = randomBytes(32).toString('hex'),
        seatId = view(bidder).self.seatId;
      const checkpointId = host().history.at(-1).id;
      const request = await service.room.requestTransfer(seatId, key);
      await send(hostToken, {
        type: 'approve-transfer',
        requestId: request.requestId,
      });
      const status = service.room.transferStatus(key);
      assert.equal(status.status, 'approved');
      await phone.frame
        .locator('.ma-auction__paintings')
        .waitFor({ state: 'hidden' });
      assert.throws(() => view(bidder), /invalid-identity/);
      const next = await open('phone', status.token);
      await next.sync();
      assert.equal(view(status.token).self.seatId, seatId);
      await send(hostToken, { type: 'rollback', checkpointId });
      await Promise.all([next.sync(), admin.sync(), desk.sync()]);
      assert.equal(view(status.token).self.seatId, seatId);
      assert.throws(() => view(bidder), /invalid-identity/);
      committed();
      report.transfer = {
        oldBoardHidden: true,
        oldSeatRejected: true,
        restoredAfterRollback: true,
      };
    },
  );
});
