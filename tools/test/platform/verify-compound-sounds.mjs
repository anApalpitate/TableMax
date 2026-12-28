import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { RandomSource } from '../../../packages/platform-core/src/random.ts';
import * as ra from '../../../games/ra/index.ts';
import * as grid from '../../../games/power-grid/index.ts';
import * as manila from '../../../games/manila/index.ts';
import { verifyTable, withTable } from '../support/source-table.mjs';

// Listen for actual playback in the muted test browser. Match the loaded FLAC
// bytes, not filenames in hashed bundles, the play request or a mocked player.
async function listen(open, game, labels, report) {
  const client = await open('host', undefined, { surface: 'flat' });
  const page = client.frame;
  await page
    .getByRole('button', { name: '游戏菜单', exact: true })
    .first()
    .click();
  await page
    .getByRole('button', { name: '关闭面板', exact: true })
    .last()
    .click();
  const assets = Object.fromEntries(
    labels.map((label) => [
      createHash('sha256')
        .update(
          readFileSync('assets/games/' + game + '/audio/' + label + '.flac'),
        )
        .digest('hex'),
      label,
    ]),
  );
  await page.evaluate((map) => {
    const records = (window.tableSoundChecks = []);
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const revision = Number(
        document.querySelector('.room-root').dataset.roomRevision,
      );
      if (!this.loop && !this.muted && this.volume > 0)
        this.addEventListener(
          'playing',
          async () => {
            const item = { revision, clip: null };
            records.push(item);
            const data = await (await fetch(this.currentSrc)).arrayBuffer();
            const sha = await crypto.subtle.digest('SHA-256', data);
            const key = Array.from(new Uint8Array(sha), (b) =>
              b.toString(16).padStart(2, '0'),
            ).join('');
            item.clip = map[key] ?? 'other';
          },
          { once: true },
        );
      return play.call(this);
    };
  }, assets);
  return {
    client,
    async check(revision, expected) {
      await client.sync();
      const read = () =>
        page.evaluate(
          (rev) =>
            window.tableSoundChecks
              .filter((r) => r.revision === rev)
              .map((r) => r.clip),
          revision,
        );
      await page
        .waitForFunction(
          ({ revision, expected }) =>
            expected.every((clip) =>
              window.tableSoundChecks.some(
                (r) => r.revision === revision && r.clip === clip,
              ),
            ),
          { revision, expected },
          { timeout: 8500 },
        )
        .catch(async () => {
          throw Error(
            game +
              ' expected ' +
              expected +
              ' heard ' +
              JSON.stringify(await read()),
          );
        });
      const actual = await read();
      assert.deepEqual(actual, expected);
      report.sounds.push({ game, revision, actual });
    },
  };
}
const names = ['山雀', '松林', '青竹', '晚风', '海棠'];
await verifyTable('catalog', async (env) => {
  env.report.sounds = [];
  const lowRolls = {
    ...manila,
    rules: {
      ...manila.rules,
      apply: (s, a, id, ctx) =>
        manila.rules.apply(s, a, id, { ...ctx, random: { next: () => 0.01 } }),
    },
  };
  await withTable(
    env,
    { game: lowRolls, scene: 'payout', names: names.slice(0, 3), seed: 23882 },
    async ({ host, open, view, tokens, act }) => {
      const { client, check } = await listen(
        open,
        'manila',
        ['premium', 'claim', 'yard-result', 'bell-v1'],
        env.report,
      );
      const g = () => host().gameView;
      const play = async (type, filter = () => true) => {
        const t = tokens.find((k) => view(k).self.seatId === g().turnSeat);
        const action = view(t).actions.find(
          (a) => a.type === type && filter(a),
        );
        assert(action, 'missing ' + type + ' in ' + g().phase);
        await act(t, action);
        await client.sync();
      };
      for (let i = 0; i < 3 && g().phase === 'auction'; i++) await play('pass');
      await play('skip-share');
      await play('setup', (a) => a.positions.join() === '3,3,3');
      const insurer = g().turnSeat;
      await play('place', (a) => a.space === 'insurance');
      await check(host().revision, ['premium']);
      for (let i = 0; i < 4 && g().phase === 'place'; i++) await play('pass');
      assert.equal(g().phase, 'round-result');
      assert(g().result.finance.players[insurer].expenses.insurance > 0);
      await check(host().revision, ['claim', 'yard-result']);
      await client.capture('paid', () => [innerWidth, innerHeight]);
    },
  );
  await withTable(
    env,
    { game: ra, scene: 'disaster', names, seed: 1 },
    async ({ host, open, view, tokens, act }) => {
      const { client, check } = await listen(
        open,
        'ra',
        ['won', 'god', 'disaster', 'epoch', 'final'],
        env.report,
      );
      for (let i = 0; i < 400 && host().status === 'playing'; i++) {
        const g = host().gameView;
        const t = tokens.find((k) => view(k).self.seatId === g.actor);
        const options = view(t).actions;
        const take = (type) => options.find((a) => a.type === type);
        await act(
          t,
          take('spendGod') ??
            take('finishGod') ??
            take('draw') ??
            take('invokeRa') ??
            (g.auction?.bids.some((b) => b.disk !== null)
              ? take('pass')
              : undefined) ??
            options[0],
        );
        const current = host().gameView;
        const kinds = current.scenes.map((s) => s.kind);
        if (
          kinds.includes('disaster') &&
          kinds.includes('won') &&
          current.epoch === g.epoch &&
          current.phase !== 'ended'
        ) {
          await check(host().revision, ['won', 'disaster']);
          return;
        }
        if (g.phase === 'auction' || current.phase === 'auction')
          await client.sync();
      }
      assert.fail('No automatic disaster in won lot');
    },
  );
  await withTable(
    env,
    { game: grid, scene: 'step', seed: 4, names: names.slice(0, 3) },
    async ({ host, view, tokens, open, act }) => {
      const random = new RandomSource(6004),
        memory = new Map(),
        signal = AbortSignal.timeout(180000);
      const sample = await listen(
        open,
        'power-grid',
        ['step', 'supply-v3'],
        env.report,
      );
      for (let i = 0; i < 1200 && host().status === 'playing'; i++) {
        signal.throwIfAborted();
        const g = host().gameView;
        const token = tokens.find((k) => view(k).actions.length);
        const own = view(token),
          seatId = own.self.seatId;
        const choice = await grid.bot.decide({
          view: own.gameView,
          actions: own.actions,
          decision: { seatId, id: own.decisionId },
          random,
          signal,
          difficulty: 'default',
          memory: memory.get(seatId) ?? null,
        });
        if (choice.memory !== undefined) memory.set(seatId, choice.memory);
        await sample.client.sync();
        await act(token, choice.action);
        if (host().gameView.step === 3 && host().status === 'playing') {
          const changes = host().gameView.history.slice(
            host().gameView.history.findIndex((e) => e.id === g.latest?.id) + 1,
          );
          assert(changes.some(({ verb }) => verb === 'supply'));
          await sample.check(host().revision, ['supply-v3', 'step']);
          return;
        }
      }
      assert.fail('No saved Step 3');
    },
  );
});
