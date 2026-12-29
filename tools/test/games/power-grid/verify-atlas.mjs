import { watchMotion } from '../../support/motion-check.mjs';
import { checkBidEntry } from '../../support/bid-entry.mjs';
import assert from 'node:assert/strict';
import * as game from '../../../../games/power-grid/index.ts';
import { getPlant } from '../../../../games/power-grid/data/catalog.ts';
import { income } from '../../../../games/power-grid/data/economy.ts';
import {
  EDGES,
  getCity,
  REGIONS,
} from '../../../../games/power-grid/data/germany.ts';
import { fuelUse } from '../../../../games/power-grid/rules/production.ts';
import { resourcePurchaseCost } from '../../../../games/power-grid/rules/resource-purchase.ts';
import { verifyTable, withTable } from '../../support/source-table.mjs';
import { checkTablePaint } from '../../support/table-scene.mjs';

const stages = [
  'regions',
  'offer',
  'auction',
  'resources',
  'building',
  'powering',
];
const press = (client, control) =>
  client.device === 'phone' ? control.tap() : control.click();
const button = (client, name) =>
  client.frame.getByRole('button', { name, exact: true });
const actionButton = (client, type) =>
  client.frame.locator(`.kw-stage button[data-act="${type}"]`);
const number = (client, name) =>
  client.frame.getByRole('spinbutton', { name, exact: true });

async function selectCity(client, cityId) {
  await press(client, button(client, '城市册'));
  const index = client.frame.getByRole('dialog', { name: '城市册' });
  await press(client, index.locator(`button[data-city="${cityId}"]`));
  const invoice = client.frame.locator('.kw-invoice');
  await invoice
    .getByRole('heading', { name: getCity(cityId).name, exact: true })
    .waitFor();
  return invoice;
}

async function verifyRoute(client, invoice, quote, cash) {
  assert.equal(
    await invoice.locator('.kw-pay > span').first().textContent(),
    `地皮 ${quote.buildingCost} ＋ 线路 ${quote.connectionCost}`,
  );
  assert.equal(
    await invoice.locator('.kw-spend').textContent(),
    `余 ${cash - quote.cost} 电币`,
  );
  assert.equal(
    await invoice.locator('[data-act=build]').textContent(),
    `确认建设 ${quote.cost}`,
  );
  if (!quote.connectionCost && quote.path.length < 2) {
    await invoice.getByText('首城免连接费', { exact: true }).waitFor();
    return;
  }
  const route = invoice.locator('.kw-route');
  await press(client, route);
  assert.equal(await route.getAttribute('aria-expanded'), 'true');
  const legs = invoice.locator('.kw-legs button');
  const expected = quote.path.slice(1).map((to, index) => {
    const from = quote.path[index];
    const edge = EDGES.find(
      (e) =>
        (e.from === from && e.to === to) || (e.from === to && e.to === from),
    );
    assert.ok(edge);
    return [getCity(from).name + ' → ' + getCity(to).name, edge.cost];
  });
  const visible = await legs.evaluateAll((items) =>
    items.map((item) => [
      item.querySelector('span').textContent,
      Number(item.querySelector('b').textContent),
    ]),
  );
  assert.deepEqual(visible, expected);
  assert.equal(
    visible.reduce((sum, [, cost]) => sum + cost, 0),
    quote.connectionCost,
  );
  await press(client, legs.first());
  assert.equal(await legs.first().getAttribute('aria-pressed'), 'true');
}

async function verifyRecord(client, entry, seatName) {
  await client.sync();
  const book = client.frame.getByRole('dialog', { name: '电网资料' });
  if (await button(client, '记录').isVisible())
    await press(client, button(client, '记录'));
  else {
    await press(client, client.frame.locator('.kw-progress'));
    await press(
      client,
      book.getByRole('button', { name: '记录', exact: true }),
    );
  }
  const record = book.locator(`.kw-log [data-kind="${entry.verb}"]`).first();
  await record.waitFor();
  // The visible journal separates player, action, city and currency. Bind
  // the label and amount to the saved event instead of its old punctuation.
  assert.equal(
    await record.locator('.kw-person').getAttribute('aria-label'),
    seatName,
  );
  assert.equal(
    await record.locator('.kw-person strong').textContent(),
    seatName,
  );
  assert(await record.locator('.kw-face img').isVisible());
  const row = record.locator(':scope > span').last();
  const cash = row.locator('[data-value=energy]');
  assert(await cash.isVisible());
  assert.equal(await cash.locator('svg').getAttribute('aria-label'), '电币');
  const value =
    entry.verb === 'build' ? String(entry.amount) : '+' + income(entry.amount);
  assert.equal(await cash.textContent(), value);
  const expected =
    entry.verb === 'build'
      ? '连接' + getCity(entry.cityId).name + '支付' + value
      : '供电' + entry.amount + '城收入' + value;
  assert.equal((await row.textContent()).replace(/\s/g, ''), expected);
  await press(client, book.getByRole('button', { name: '关闭资料' }));
  await book.waitFor({ state: 'detached' });
}

await verifyTable('power-grid', async (env) => {
  await withTable(
    env,
    { game, scene: 'atlas', seed: 43641, names: ['林溪', '乙号公司', '青屿'] },
    async ({
      open,
      view,
      host,
      hostToken,
      tokens,
      send,
      committed,
      submissions,
    }) => {
      if (host().paused) await send(hostToken, { type: 'resume' });
      const admin = await open('host', hostToken, { surface: 'spatial' });
      const clients = [
        await open('phone', tokens[0], { surface: 'flat' }),
        await open('desktop', tokens[1], { surface: 'spatial' }),
        await open('desktop', tokens[2], { surface: 'spatial' }),
      ];
      for (const client of [admin, ...clients.slice(0, 2)]) {
        await client.page.emulateMedia({ reducedMotion: 'no-preference' });
        await client.frame.locator('.kw-table[data-still=false]').waitFor();
      }
      await checkTablePaint(admin.frame, 'power-grid', 'host');
      await checkTablePaint(clients[0].frame, 'power-grid', 'phone', true);
      await checkTablePaint(clients[1].frame, 'power-grid', 'desktop');
      assert.equal(await admin.frame.locator('.kw-purse').count(), 0);
      assert.equal(host().gameView.self, null);
      const entered = new Set();
      const reads = clients.find(
        (c) =>
          c !==
          clients[
            tokens.findIndex(
              (t) => view(t).self.seatId === host().gameView.actor,
            )
          ],
      );
      const reading = reads.frame.locator('.kw-book');
      await reads.frame.locator('.kw-actor').click();
      assert.equal(await reading.count(), 0);
      await reads.frame.locator('.kw-open-history').click();
      await reading.locator('.kw-log').waitFor();
      let stayed = false;
      const visibleStages = new Set();
      const connected = new Set();
      const supplied = new Set();
      let raised = false;
      let plantsBought = 0;
      let purchases = 0;
      let saves = 0;

      while (host().gameView.round === 1) {
        assert.ok(saves < 60, 'First round did not reach supply settlement');
        const phase = host().gameView.phase;
        const token = tokens.find(
          (candidate) => view(candidate).self.seatId === host().gameView.actor,
        );
        assert.ok(token);
        const index = tokens.indexOf(token);
        const client = clients[index];
        const witness = clients[index === 0 ? 1 : 0];
        const room = view(token);
        const { actions, gameView: grid } = room;
        const seat = room.self.seatId;
        const name = room.seats.find(({ id }) => id === seat).name;
        const company = grid.players[seat];
        const cash = grid.self.cash;
        await client.sync();
        if (!stayed && client === reads) {
          assert(await reading.locator('.kw-log').isVisible());
          assert(await reading.locator('button[data-return=true]').isVisible());
          await reading.getByRole('button', { name: '关闭资料' }).click();
          stayed = true;
        }
        assert.equal(
          await client.frame.locator('.kw-purse > b').textContent(),
          String(cash),
        );
        assert.ok(
          Object.entries(grid.players).every(
            ([id, p]) => id === seat || p.cash === null,
          ),
        );
        assert.ok(stages.includes(phase), phase);
        await client.frame
          .locator(`.kw-table[data-stage="${phase}"][data-owner=true]`)
          .waitFor();
        entered.add(phase);
        const before = {
          revision: host().revision,
          submissions: submissions(),
        };
        let target;
        let build;
        let fuel;
        let run;
        let powered;
        const auctionCash =
          phase === 'offer' || phase === 'auction'
            ? new Map(
                tokens.map((token) => {
                  const { self, gameView } = view(token);
                  return [self.seatId, gameView.self.cash];
                }),
              )
            : null;
        let offeredPlant = grid.auction?.plantId;
        switch (phase) {
          case 'regions': {
            const option = actions.find(
              ({ type }) => type === 'select-regions',
            );
            assert.ok(option);
            for (const region of option.regions) {
              const pick = button(
                client,
                REGIONS.find(({ id }) => id === region).name,
              );
              await press(client, pick);
              assert.equal(await pick.getAttribute('aria-pressed'), 'true');
            }
            target = actionButton(client, 'select-regions');
            break;
          }
          case 'offer': {
            const offer = actions.find(
              (a) => a.type === 'offer' && a.amount === a.plantId,
            );
            assert.ok(offer);
            offeredPlant = offer.plantId;
            const plant = client.frame.locator(
              `.kw-available button[data-plant="${offer.plantId}"]`,
            );
            await press(client, plant);
            assert.equal(await plant.getAttribute('aria-pressed'), 'true');
            assert.equal(
              await number(client, '起拍价').inputValue(),
              String(offer.amount),
            );
            if (!plantsBought)
              await checkBidEntry(
                client,
                number(client, '起拍价'),
                button(client, '发起竞拍'),
              );
            assert.equal(
              await client.frame.locator('.kw-market .kw-spend').count(),
              0,
            );
            target = actionButton(client, 'offer');
            break;
          }
          case 'auction': {
            const bid = actions.find(({ type }) => type === 'bid');
            if (!raised && bid) {
              await checkBidEntry(
                client,
                number(client, '报价'),
                client.frame.locator('.kw-bidding .kw-console .kw-go'),
              );
              await number(client, '报价').fill(String(bid.amount));
              assert.equal(
                await client.frame.locator('.kw-bidding .kw-spend').count(),
                0,
              );
              target = actionButton(client, 'bid');
              assert.equal(await target.innerText(), '出价');
              raised = true;
            } else target = actionButton(client, 'pass');
            break;
          }
          case 'resources': {
            const plant = company.plants[0];
            const face = getPlant(plant.id);
            const resource = face.fuel === 'hybrid' ? 'coal' : face.fuel;
            fuel = actions.find(
              (a) =>
                a.type === 'buy-resource' &&
                a.plantId === plant.id &&
                a.resource === resource &&
                (a.quantity ?? 1) === face.input,
            );
            if (face.input > 0 && !plant.resources[resource]) {
              assert.ok(fuel);
              const track = client.frame.locator(
                `button[data-fuel="${resource}"]`,
              );
              await press(client, track);
              await press(
                client,
                client.frame.locator(`button[data-storage="${plant.id}"]`),
              );
              await number(client, '份数').fill(String(face.input));
              const cost = resourcePurchaseCost(
                resource,
                grid.resources[resource],
                face.input,
              );
              assert.ok(cost > 0);
              target = actionButton(client, 'buy-resource');
              assert.equal(await target.textContent(), `购入 ${cost} 币`);
              assert.equal(
                await track.locator('i[data-chosen=true]').count(),
                face.input,
              );
              fuel = {
                ...fuel,
                cost,
                quantity: face.input,
                previous: grid.resources[resource],
              };
            } else {
              fuel = undefined;
              target = button(client, '结束采购');
            }
            break;
          }
          case 'building': {
            if (company.cities.length < 2) {
              build = grid.buildOptions
                .filter(
                  (b) =>
                    actions.some(
                      (a) => a.type === 'build' && a.cityId === b.cityId,
                    ) &&
                    (!company.cities.length || b.connectionCost > 0),
                )
                .sort((a, b) => a.cost - b.cost)[0];
              assert.ok(
                build,
                'Expected an affordable city with a paid connection after the opening city',
              );
              const alt = grid.buildOptions.find((b) => b.cost !== build.cost);
              if (alt) await selectCity(client, alt.cityId);
              const invoice = await selectCity(client, build.cityId);
              if (alt) {
                const swap = invoice.locator('.kw-compare');
                assert.ok(
                  (await swap.textContent()).includes(alt.cost + ' 电币'),
                );
                await press(client, swap);
                assert.equal(
                  await invoice.locator('h2').textContent(),
                  getCity(alt.cityId).name,
                );
                await press(client, swap);
                assert.equal(
                  await invoice.locator('h2').textContent(),
                  getCity(build.cityId).name,
                );
                if (index === 0 && build.connectionCost)
                  await client.capture('compare-towns', () => ({
                    width: innerWidth,
                  }));
              }
              await verifyRoute(client, invoice, build, cash);
              const quality = index === 0 ? 'light' : 'standard';
              if (build.connectionCost > 0 && !connected.has(quality)) {
                const layout = await client.capture(
                  `paid-route-${quality}`,
                  (root) => ({
                    map: root.querySelector('.kw-geography canvas').width,
                    width: innerWidth,
                    overflow: document.documentElement.scrollWidth - innerWidth,
                  }),
                );
                assert.ok(layout.map > 0 && layout.overflow <= 1);
              }
              target = invoice.locator('button[data-act=build]');
            } else target = button(client, '结束建设');
            break;
          }
          case 'powering': {
            run = actions.find(({ type }) => type === 'run');
            if (run) {
              target = actionButton(client, 'run');
              assert.match(
                await target.getAttribute('aria-label'),
                new RegExp(`运行 ${run.plantId} 号厂`),
              );
            } else {
              powered = company.powered;
              assert.ok(powered > 0);
              await number(client, '供电城数').fill(String(powered));
              const payout = client.frame.locator(
                '.kw-dispatch .kw-console > strong',
              );
              assert.equal(
                await payout.textContent(),
                `收入 ${income(powered)}`,
              );
              const currency = payout.locator('[data-value=energy]');
              assert(await currency.isVisible());
              assert.equal(
                await currency.textContent(),
                String(income(powered)),
              );
              assert.equal(
                await currency.locator('svg').getAttribute('aria-label'),
                '电币',
              );
              target = button(client, '结束供电');
            }
            break;
          }
        }
        assert.equal(host().revision, before.revision);
        assert.equal(submissions(), before.submissions);
        const animation =
          build && build.connectionCost > 0
            ? 'connection'
            : run
              ? 'run'
              : fuel
                ? 'buy-resource'
                : powered
                  ? 'supply'
                  : '';
        const observe =
          animation && !visibleStages.has('animated-' + animation)
            ? await watchMotion(
                admin,
                animation === 'connection'
                  ? '.kw-connection .kw-lift'
                  : '.kw-delivery[data-shipment="' + animation + '"]',
                [
                  'kw-deliver',
                  'kw-current',
                  'kw-charged',
                  'kw-break-ground',
                  'kw-contact',
                  'kw-switch-on',
                  'kw-strike',
                  'kw-stocked',
                ],
                animation === 'connection' ? 435 : 366,
                '.kw-board',
              )
            : null;
        const phoneFlash =
          run && index === 0 && !visibleStages.has('phone-start')
            ? await watchMotion(
                client,
                '.kw-delivery[data-shipment=run]',
                ['kw-deliver', 'kw-switch-on', 'kw-strike'],
                372,
                '.kw-board',
              )
            : null;
        await client.commit(target, { observer: admin });
        await client.sync();
        if (observe) {
          visibleStages.add('animated-' + animation);
          await observe(env, animation, host().revision, async (metrics) => {
            if (animation === 'connection') {
              const wire = admin.frame.locator('.kw-connection');
              assert.equal(
                await wire.getAttribute('data-segments'),
                String(build.path.length - 1),
              );
              const road = await wire.locator('.kw-flow').getAttribute('d');
              assert.equal(road.split(' Q ').length, build.path.length);
              assert(!road.includes('NaN'));
              const house = await wire.locator('.kw-lift').evaluate((el) => ({
                opacity: Number(getComputedStyle(el).opacity),
                height: el.getBoundingClientRect().height,
              }));
              assert(
                house.opacity > 0.8 && house.height > 20,
                JSON.stringify(house),
              );
              assert(metrics.animated.includes('kw-charged'));
            } else if (animation === 'buy-resource') {
              assert.equal(
                await admin.frame.locator('.kw-delivery b').textContent(),
                '×' + fuel.quantity,
              );
              assert(
                await admin.frame
                  .locator(
                    '[data-storage="' + fuel.plantId + '"][data-arrival=true]',
                  )
                  .isVisible(),
              );
            } else if (animation === 'supply') {
              const paid = admin.frame.locator('.kw-delivery .kw-person');
              assert.equal(await paid.getAttribute('aria-label'), name);
              assert.equal(await paid.locator('img').count(), 1);
              assert.equal(
                await paid.locator('b').innerText(),
                String(index + 1),
              );
            } else if (animation === 'run') {
              assert(metrics.animated.includes('kw-switch-on'));
              assert.equal(
                await admin.frame
                  .locator('.kw-generator[data-start=true]')
                  .count(),
                1,
              );
            }
          });
        }
        if (phoneFlash) {
          visibleStages.add('phone-start');
          await phoneFlash(env, 'start', host().revision);
        }
        // Even with the active-status label preceding the plant strip, each
        // image must be clipped to its own thumbnail, not cover the seat.
        const masked = await admin.frame
          .locator('.kw-company .kw-paint')
          .evaluateAll(
            (chips) =>
              chips.filter((chip) => {
                const a = chip.getBoundingClientRect(),
                  b = chip.parentElement.getBoundingClientRect();
                return (
                  a.left < b.left - 1 ||
                  a.right > b.right + 1 ||
                  a.top < b.top - 1 ||
                  a.bottom > b.bottom + 1
                );
              }).length,
          );
        assert.equal(masked, 0, 'Plant art obscures a company');
        saves++;
        const next = view(token).gameView;
        const publicCompany = host().gameView.players[seat];
        const targetScene =
          build && build.connectionCost > 0
            ? 'wired'
            : run
              ? 'running'
              : fuel
                ? 'storage'
                : '';
        if (targetScene && !visibleStages.has(targetScene)) {
          visibleStages.add(targetScene);
          await admin.capture(targetScene, () => true);
          await client.capture(targetScene, () => true);
        }
        assert.equal(publicCompany.cash, null);
        if (auctionCash && !next.auction) {
          const award = host().gameView.history.findLast(
            (event) => event.verb === 'purchase-plant',
          );
          assert.equal(award?.plantId, offeredPlant);
          assert.ok(!grid.history.some(({ id }) => id === award.id));
          const winner = tokens.find(
            (candidate) => view(candidate).self.seatId === award.actor,
          );
          assert.ok(winner);
          assert.equal(
            view(winner).gameView.self.cash,
            auctionCash.get(award.actor) - award.amount,
          );
          assert.ok(
            host().gameView.players[award.actor].plants.some(
              (p) => p.id === award.plantId,
            ),
          );
          assert.ok(!host().gameView.actualMarket.includes(award.plantId));
          plantsBought++;
        }
        if (fuel) {
          purchases++;
          assert.equal(next.self.cash, cash - fuel.cost);
          assert.equal(
            host().gameView.resources[fuel.resource],
            fuel.previous - fuel.quantity,
          );
          assert.equal(
            publicCompany.plants[0].resources[fuel.resource],
            fuel.quantity,
          );
        }
        if (build) {
          assert.equal(next.self.cash, cash - build.cost);
          assert.ok(publicCompany.cities.includes(build.cityId));
          if (build.connectionCost > 0) {
            connected.add(index === 0 ? 'light' : 'standard');
            await verifyRecord(witness, host().gameView.latest, name);
          }
        }
        if (run) {
          const old = company.plants.find(
            ({ id }) => id === run.plantId,
          ).resources;
          const now = publicCompany.plants.find(
            ({ id }) => id === run.plantId,
          ).resources;
          for (const [resource, quantity] of Object.entries(
            fuelUse(run.plantId, run.coal),
          ))
            assert.equal(now[resource], old[resource] - quantity);
          await client.frame
            .locator('.kw-generator[data-powered=true]')
            .waitFor();
        }
        if (powered) {
          supplied.add(index === 0 ? 'light' : 'standard');
          assert.equal(next.self.cash, cash + income(powered));
          assert.equal(publicCompany.powered, powered);
          const entry = host().gameView.history.findLast(
            (event) => event.verb === 'supply' && event.actor === seat,
          );
          assert.equal(entry?.amount, powered);
          await verifyRecord(witness, entry, name);
        }
      }
      assert.deepEqual([...entered].sort(), [...stages].sort());
      assert(stayed);
      assert.ok(raised);
      assert.equal(plantsBought, 3);
      assert.equal(purchases, 3);
      assert.deepEqual([...connected].sort(), ['light', 'standard']);
      assert.deepEqual([...supplied].sort(), ['light', 'standard']);
      assert.equal(committed().round, 2);
      for (const kind of ['connection', 'run', 'buy-resource', 'supply'])
        assert(visibleStages.has('animated-' + kind));
      assert(visibleStages.has('phone-start'));
      env.report.atlas = {
        saves,
        plantsBought,
        purchases,
        connected: [...connected],
        supplied: [...supplied],
      };
    },
  );
});
