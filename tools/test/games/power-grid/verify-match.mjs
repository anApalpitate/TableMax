// This suite exercises the retained light table and its own controls.
import assert from 'node:assert/strict';
import * as game from '../../../../games/power-grid/index.ts';
import { GERMANY_REGIONS } from '../../../../games/power-grid/data/germany.ts';
import { RandomSource } from '../../../../packages/platform-core/src/random.ts';
import { verifyTable, withTable } from '../../support/source-table.mjs';

// The default strategy chooses from each player's own projection. Every
// decision, including bids and fuel recipes, must go through a real control.
const names = ['林溪', '乙号公司', '青屿'];
const seed = 43641;
async function operate(client, room, action) {
  const { frame } = client;
  const press = async (button) =>
    client.device === 'phone' ? button.tap() : button.click();
  const button = (name) => frame.getByRole('button', { name, exact: true });
  const phase = room.gameView.phase;
  if (action.type === 'select-regions') {
    const regions = frame.locator('.pg-region-choices button');
    for (const [i, region] of GERMANY_REGIONS.entries()) {
      if (
        ((await regions.nth(i).getAttribute('aria-pressed')) === 'true') !==
        action.regions.includes(region.id)
      )
        await press(regions.nth(i));
    }
    return frame.locator('.pg-action-dock .pg-primary');
  }
  if (action.type === 'offer' || action.type === 'bid') {
    if (action.type === 'offer')
      await press(
        frame.locator(
          '.pg-select-plants button[data-plant-id="' + action.plantId + '"]',
        ),
      );
    const input = frame.getByRole('spinbutton', { name: '报价金额' });
    await input.fill(String(action.amount));
    return frame.locator('.pg-action-dock .pg-primary');
  }
  if (action.type === 'pass')
    return button(phase === 'offer' ? '本轮不买电厂' : '退出本次竞拍');
  if (action.type === 'buy-resource') {
    const purchase = frame.locator(
      '.pg-resource-purchase[data-plant-id="' +
        action.plantId +
        '"][data-resource="' +
        action.resource +
        '"]',
    );
    await purchase.locator('input').fill(String(action.quantity ?? 1));
    return purchase.locator('.pg-resource-buy');
  }
  if (action.type === 'build') {
    await frame
      .locator('.pg-build-controls select')
      .selectOption(action.cityId);
    const quote = room.gameView.buildOptions.find(
      (o) => o.cityId === action.cityId,
    );
    assert.equal(
      await frame.locator('.pg-build-price').textContent(),
      '总价 ' + quote.cost + ' 电币',
    );
    assert.equal(
      await frame
        .locator('.pg-build-preview .pg-spend-preview strong')
        .textContent(),
      room.gameView.self.cash - quote.cost + ' E',
    );
    return frame.locator('.pg-build-preview .pg-primary');
  }
  if (action.type === 'run') {
    const run = frame.locator(
      '[data-run-plant="' +
        action.plantId +
        '"][data-run-coal="' +
        action.coal +
        '"]',
    );
    const menu = frame
      .locator('.pg-run-options:not([open])')
      .filter({ has: run });
    if (await menu.count()) await press(menu.locator('summary'));
    return run;
  }
  if (action.type === 'finish') {
    if (phase === 'powering') {
      await frame
        .locator('.pg-power-finish select')
        .selectOption(String(action.cities));
      return frame.locator('.pg-power-finish .pg-primary');
    }
    return button(phase === 'building' ? '完成建设' : '完成采购');
  }
  if (action.type === 'discard-plant')
    return button('淘汰 ' + action.plantId + ' 号');
  if (action.type === 'salvage' || action.type === 'discard-salvage') {
    const entry = frame.locator(
      '.pg-salvage[data-resource="' + action.resource + '"]',
    );
    return action.type === 'salvage'
      ? entry.getByRole('button', {
          name: '存入 ' + action.plantId + ' 号',
          exact: true,
        })
      : entry.locator('.pg-danger');
  }
  if (action.type === 'transfer' || action.type === 'swap-resources') {
    const control = frame.locator('.pg-transfers>button');
    if ((await control.getAttribute('aria-expanded')) !== 'true')
      await press(control);
    const choices = ['transfer', 'swap-resources'].flatMap((type) =>
      room.actions.filter((a) => a.type === type),
    );
    const index = choices.findIndex(
      (choice) => JSON.stringify(choice) === JSON.stringify(action),
    );
    assert(index >= 0);
    return frame.locator('.pg-transfer-list button').nth(index);
  }
  assert.fail('No visible control for ' + action.type);
}
function geometry(root) {
  const box = root.getBoundingClientRect(),
    doc = root.ownerDocument;
  const top = doc.querySelector('.interaction-orb')?.getBoundingClientRect();
  const covered = top
    ? [...doc.querySelectorAll('.pg-toolbar :is(button,a)')].filter((b) => {
        const r = b.getBoundingClientRect();
        return (
          r.width &&
          r.x < top.right &&
          r.right > top.x &&
          r.y < top.bottom &&
          r.bottom > top.y
        );
      }).length
    : 0;
  const finish = doc
    .querySelector('.pg-action-dock:has(.pg-purchase-market)>button')
    ?.getBoundingClientRect();
  const ledgers = [...doc.querySelectorAll('[data-final-powered]')].map(
    (card) => ({
      powered: +card.dataset.finalPowered,
      cities: +card.dataset.finalConnected,
    }),
  );
  const dock = doc.querySelector('.pg-action-dock')?.getBoundingClientRect();
  return {
    finishFullyVisible:
      !finish ||
      Boolean(
        dock && finish.bottom <= dock.bottom + 1 && finish.top >= dock.top - 1,
      ),
    ledgers,
    width: box.width,
    height: box.height,
    covered,
    overflow: doc.documentElement.scrollWidth - doc.defaultView.innerWidth,
  };
}
await verifyTable('power-grid', async (env) => {
  const progress = (env.report.match = {
    seed,
    players: names.length,
    steps: 0,
    phases: {},
    types: {},
    devices: {},
    samples: [],
    round: 0,
  });
  await withTable(
    env,
    { surface: 'flat', game, scene: 'match', seed, names },
    async ({
      tokens,
      open,
      service,
      host,
      view,
      committed,
      send,
      hostToken,
    }) => {
      if (host().paused) await send(hostToken, { type: 'resume' });
      const desk = await open('host'),
        clients = [];
      for (const [i, t] of tokens.entries())
        clients.push(await open(i === 0 ? 'phone' : 'desktop', t));
      const random = new RandomSource(63185),
        signal = new AbortController().signal;
      const envelopes = [];
      const command = service.room.command.bind(service.room);
      service.room.command = (token, envelope, ...args) => {
        if (envelope.command.type === 'game')
          envelopes.push({
            index: tokens.indexOf(token),
            action: envelope.command.action,
          });
        return command(token, envelope, ...args);
      };
      const collected = new Set();
      const take = async (client, label) => {
        if (collected.has(label)) return;
        const g = await client.capture(label, geometry);
        assert(
          g.overflow <= 1 && g.covered === 0 && g.finishFullyVisible,
          JSON.stringify(g),
        );
        if (label.startsWith('ended-'))
          assert.deepEqual(
            g.ledgers,
            host().gameView.finalResults.map(({ powered, cities }) => ({
              powered,
              cities,
            })),
          );
        collected.add(label);
      };
      const first = host().revision;
      const started = performance.now();
      while (host().gameView.phase !== 'ended' && progress.steps < 1800) {
        const index = tokens.findIndex((t) => view(t).actions.length);
        assert(index >= 0);
        const current = view(tokens[index]),
          client = clients[index];
        const { phase, round, self, players } = current.gameView;
        for (const [id, p] of Object.entries(players))
          if (id !== self.seatId) assert.equal(p.cash, null);
        assert.equal(host().gameView.self, null);
        assert.deepEqual(host().actions, []);
        const { action } = await game.bot.decide({
          view: current.gameView,
          actions: current.actions,
          decision: { id: current.decisionId, seatId: self.seatId },
          memory: null,
          difficulty: 'default',
          random,
          signal,
        });
        assert(
          current.actions.some(
            (entry) => JSON.stringify(entry) === JSON.stringify(action),
          ),
        );
        progress.pending = { phase, round, index, type: action.type };
        await client.sync();
        const submit = await operate(client, current, action);
        await submit.waitFor({ state: 'visible' });
        if (action.type !== 'finish' && action.type !== 'pass') {
          await take(client, phase + '-' + client.device);
          if (phase === 'resources' && players[self.seatId].plants.length >= 3)
            await take(client, 'fleet-' + client.device);
        }
        assert.equal(host().revision, current.revision);
        const begin = performance.now();
        if (client.device === 'phone') await submit.tap();
        else await submit.click();
        await client.frame
          .locator(
            '.room-root[data-room-revision="' + (current.revision + 1) + '"]',
          )
          .waitFor();
        progress.samples.push(performance.now() - begin);
        progress.steps++;
        assert.equal(host().revision, first + progress.steps);
        assert.equal(envelopes.length, progress.steps);
        assert.deepEqual(envelopes.at(-1), { index, action });
        const phases = progress.phases;
        phases[phase] = (phases[phase] ?? 0) + 1;
        const types = progress.types;
        types[action.type] = (types[action.type] ?? 0) + 1;
        const devices = progress.devices;
        devices[client.device] = (devices[client.device] ?? 0) + 1;
        if (round !== progress.round) {
          committed();
          progress.round = round;
          console.log(
            'Saved round',
            round,
            'after',
            progress.steps,
            'decisions.',
          );
        }
      }
      delete progress.pending;
      progress.elapsed = performance.now() - started;
      const result = committed();
      assert.equal(result.phase, 'ended');
      assert(result.winners.length);
      for (const required of [
        'regions',
        'offer',
        'auction',
        'building',
        'resources',
        'powering',
      ])
        assert(progress.phases[required] > 0, required);
      for (const client of [desk, ...clients]) {
        await client.sync();
        await client.frame.locator('.pg-results').waitFor();
        await take(client, 'ended-' + client.device);
      }
      for (const token of tokens) {
        const final = view(token).gameView;
        assert.deepEqual(final.finalResults, result.finalResults);
        assert.deepEqual(final.winners, result.winners);
      }
      progress.ranking = result.finalResults.map(
        ({ powered, cities, cash }) => ({ powered, cities, cash }),
      );
      progress.winners = result.winners.length;
      progress.lastRevision = host().revision;
    },
  );
});
