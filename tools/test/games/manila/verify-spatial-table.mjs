import { checkBidEntry } from '../../support/bid-entry.mjs';
import assert from 'node:assert/strict';
import { bot, rules } from '../../../../games/manila/index.ts';
import { withBlockedSave } from '../../support/blocked-save.mjs';
import { verifyTable, withTable } from '../../support/source-table.mjs';

const game = {
  bot,
  rules: {
    ...rules,
    apply: (state, raw, seat, context) =>
      rules.apply(state, raw, seat, {
        ...context,
        random: { next: () => 0.95 },
      }),
  },
};

await verifyTable('manila', async (env) => {
  const scene = 'spatial-voyages';
  await withTable(
    env,
    { game, scene, seed: 23882, names: ['远帆', '兰舟', '白帆'] },
    async ({
      open,
      host,
      hostToken,
      view,
      tokens,
      send,
      act,
      committed,
      submissions,
    }) => {
      if (host().paused) await send(hostToken, { type: 'resume' });
      const tokenFor = (id) =>
        tokens.find((token) => view(token).self.seatId === id);
      const actor = () => tokenFor(host().gameView.turnSeat);
      const opening = actor();
      const guest = tokens.find((token) => token !== opening);
      // The first human normally owns the room and is also the opening harbor master.
      await send(hostToken, { type: 'set-owner', seatId: null });
      assert.equal(host().capabilities.control, true);
      assert.equal(view(opening).capabilities.control, false);
      assert.equal(view(guest).capabilities.control, false);
      const play = async (match) => {
        const token = actor();
        const choice = view(token).actions.find(match);
        assert.ok(choice, host().gameView.phase);
        await act(token, choice);
      };
      const admin = await open('host', hostToken, { surface: 'spatial' });
      const player = await open('phone', opening, { surface: 'flat' });
      const observer = await open('desktop', guest, { surface: 'flat' });
      const gamePhase = ({ frame }, phase) =>
        frame.locator(`.mh-table[data-phase=${phase}]`).waitFor();
      const control = ({ frame }, action) =>
        frame.locator(`[data-act=${action}]`);
      const drawing = admin.frame.locator(
        '.mh-view[data-render=stage] [data-frame=ready][data-drawn=yes] canvas[data-renderer]',
      );
      await drawing.waitFor({ timeout: 45000 });
      await gamePhase(player, 'auction');
      assert.equal(
        await player.frame.locator('.mh-view').getAttribute('data-render'),
        'plain',
      );
      assert.equal(
        await player.frame.locator('.tm-pilot-stage,canvas').count(),
        0,
      );
      assert.equal(await admin.frame.locator('[data-wallet-seat]').count(), 0);
      assert.equal(
        await player.frame
          .locator('[data-wallet-seat]')
          .getAttribute('data-wallet-seat'),
        view(opening).self.seatId,
      );
      assert.equal(
        await observer.frame
          .locator('[data-wallet-seat]')
          .getAttribute('data-wallet-seat'),
        view(guest).self.seatId,
      );

      const last = committed();
      const revision = host().revision;
      const amount = player.frame.getByRole('spinbutton', { name: '出价金额' });
      await checkBidEntry(player, amount, control(player, 'bid'));
      await amount.fill('40');
      let rejected = submissions();
      await withBlockedSave(env, scene, async () => {
        await control(player, 'bid').tap();
        await player.frame
          .getByRole('alert')
          .filter({ hasText: '未保存，可重试' })
          .waitFor();
        assert.equal(submissions(), rejected + 1);
        assert.equal(host().revision, revision);
        assert.deepEqual(committed(), last);
        assert.match(await control(player, 'bid').textContent(), /40/);
      });
      await player.commit(control(player, 'bid'), { observer: admin });
      rejected = submissions();
      while (host().gameView.phase === 'auction')
        await play((action) => action.type === 'pass');
      assert.ok(submissions() > rejected);
      await Promise.all(
        [admin, player, observer].map((client) => client.sync()),
      );
      await gamePhase(player, 'financing');
      await player.frame.locator('button[data-ticket]').first().tap();
      assert.equal(await control(admin, 'commit-share').count(), 0);
      assert.equal(await control(observer, 'commit-share').count(), 0);
      await player.commit(control(player, 'commit-share'), { observer: admin });

      for (let voyage = 1; voyage <= 5; voyage++) {
        if (voyage > 1)
          while (host().gameView.phase === 'auction')
            await play((action) => action.type === 'pass');
        await play((action) => action.type === 'skip-share');
        await play(
          (action) =>
            action.type === 'setup' &&
            action.cargos.join() === 'silk,ginseng,jade' &&
            action.positions.join() === '3,3,3',
        );
        while (host().gameView.phase === 'place')
          await play((action) => action.type === 'pass');
        await Promise.all(
          [admin, player, observer].map((client) => client.sync()),
        );
        if (voyage === 5) break;
        await gamePhase(player, 'round-result');
        assert.equal(await control(observer, 'next').count(), 0);
        assert.equal(await control(player, 'replay').count(), 0);
        assert.deepEqual(
          host().gameView.players[view(opening).self.seatId].revealedShares,
          [],
        );
        assert.equal(host().gameView.result.voyage, voyage);
        assert.deepEqual(view(opening).lifecycleActions, []);
        assert.ok(
          view(opening).actions.some(({ type }) => type === 'next-voyage'),
        );
        assert.ok(
          host().lifecycleActions.some(({ type }) => type === 'next-voyage'),
        );
        if (voyage <= 2) {
          const director = voyage === 1 ? admin : player;
          await director.commit(control(director, 'next'), { observer: admin });
        } else {
          await play((action) => action.type === 'next-voyage');
        }
        assert.equal(host().gameView.voyage, voyage + 1);
        assert.equal(host().gameView.result, null);
      }

      await gamePhase(admin, 'ended');
      await gamePhase(player, 'ended');
      assert.equal(host().gameView.market.silk, 30);
      assert.equal(await control(admin, 'next').count(), 0);
      assert.equal(await control(player, 'next').count(), 0);
      assert.equal(await control(player, 'replay').count(), 0);
      assert.ok(await control(admin, 'replay').isEnabled());
      await control(player, 'ledger').tap();
      const wealth = player.frame.getByRole('dialog', { name: '航次账册' });
      await wealth
        .getByText('现金 + 股份市值 − 每张未赎回抵押股份 15 比索')
        .waitFor();
      assert.equal(
        await wealth.locator('[data-winner=true]').count(),
        host().gameView.winners.length,
      );
      for (const name of ['远帆', '兰舟', '白帆'])
        await wealth.getByText(name, { exact: true }).waitFor();
      env.report.spatialVoyages = {
        voyages: 5,
        unchangedAfterRejectedSave: true,
        observed: ['host', 'phone', 'desktop'],
      };
    },
  );
});
