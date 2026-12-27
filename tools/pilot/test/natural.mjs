import assert from 'node:assert/strict';
import { isDirectExecution } from '../../shared/workspace-root.mjs';
import {
  action,
  button,
  choice,
  info,
  object,
  ready,
  rendered,
  saved,
  withScreens,
} from './table.mjs';

async function harbor(phone, step, counts) {
  const via = (id) => action(phone, id).tap();
  if (step === 'auction') {
    if (counts.auction <= 3) await via('bid');
    else await via('exit');
  } else if (step === 'bank') {
    await phone.locator('[data-ticket]:enabled').first().tap();
    await via('commit-share');
  } else if (step === 'market') {
    await via('skip-share');
  } else if (step === 'setup') {
    await via('sail');
  } else if (step === 'coast') {
    const ids = await phone
      .locator('button[data-choice]:enabled')
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.choice));
    const id =
      [
        'insurance',
        'pirate-0',
        'silk',
        'pilot-large',
        'port-0',
        'ginseng',
        'shipyard-0',
        'pirate-1',
        'jade',
        'nutmeg',
      ].find((k) => ids.includes(k)) ?? ids[0];
    if (!id) await via('pass');
    else {
      await choice(phone, id).tap();
      await via('confirm');
    }
  } else if (step === 'board') {
    await choice(phone, 'stay').tap();
  } else if (step === 'pilot') {
    await via('pilot');
  } else if (step === 'raid') {
    await choice(phone, 'shipyard').tap();
    await via('confirm');
  } else throw Error('Unrecognised harbor decision ' + step);
}

async function nile(phone, step) {
  const hit = (id) => object(phone, id).tap();
  if (step === 'turn') {
    const tiles = await phone.locator('[data-object^="tile-"]').count();
    if (tiles >= 3 || !(await object(phone, 'draw').count()))
      await hit('invoke');
    else await hit('draw');
  } else if (step === 'bid') {
    const disks = phone.locator('[data-object^="disk-"]:enabled');
    if (await disks.count()) {
      await disks.first().tap();
      await hit('confirm-bid');
    } else await hit('pass');
  } else if (step === 'loss') {
    const piece = phone.locator(
      '[data-object^="loss-"][aria-pressed="false"]:enabled',
    );
    await piece.first().tap();
    await piece.first().tap();
    await hit('confirm-loss');
  } else throw Error('Unrecognised river decision ' + step);
}

/** Only visible controls drive these matches. Neither the production deck nor
 * the opponents are replaced, so the observed path varies between runs. */
export async function completeStage({
  game,
  humans,
  still = false,
  onStep,
  prepared = false,
}) {
  return withScreens({ game, humans, still, prepared }, async (context) => {
    const { host, phones, all, mark } = context;
    const manila = game === 'manila';
    const counts = {},
      actions = Array(humans).fill(0);
    let reconnected = false;
    let reached = false;
    const deadline = Date.now() + 275000;
    while (Date.now() < deadline) {
      const current = await info(host);
      if (current.status === 'ended') {
        reached = true;
        break;
      }
      let actor;
      for (const p of phones) {
        const state = await info(p);
        if (
          state.myTurn === 'true' &&
          state.revision === current.revision &&
          state.ready === 'true'
        ) {
          actor = p;
          break;
        }
      }
      if (!actor) {
        await host.waitForTimeout(90);
        continue;
      }
      if (!reconnected && Object.keys(counts).length >= 1 && humans > 1) {
        reconnected = true;
        const other = phones.find((p) => p !== actor);
        await other.reload();
        await ready(other, game);
        const again = await info(other);
        assert.equal(again.revision, current.revision);
        assert.equal(again.myTurn, 'false');
        mark('waiting-seat-reconnected');
      }
      if (manila) await actor.locator('[data-frame=ready]').waitFor();
      const step = manila
        ? await actor
            .locator('[data-acting=true]')
            .first()
            .getAttribute('data-page')
        : await actor.locator('.sun-bank').getAttribute('data-phase');
      counts[step] = (counts[step] ?? 0) + 1;
      actions[phones.indexOf(actor)]++;
      await onStep?.({ ...context, step, counts, actor });
      if (manila) await harbor(actor, step, counts);
      else await nile(actor, step);
      await saved(host, current.revision);
    }
    assert.ok(reached, 'The natural game did not reach its review boundary');
    for (const page of all)
      await page.locator('.pilot-board[data-status="ended"]').waitFor();
    assert.ok(actions.every((n) => n > 0));
    if (humans > 1) assert.ok(reconnected);
    await onStep?.({ ...context, step: 'result', counts, actor: phones[0] });
    if (manila) {
      assert.ok(counts.auction && counts.coast);
      await phones[0].getByText('首航完成', { exact: true }).waitFor();
      await rendered(host);
      await rendered(phones[0]);
      await action(phones[0], 'next').tap();
      await phones[0].getByText('下航次预览', { exact: true }).waitFor();
    } else {
      await Promise.all(
        all.map((p) => p.locator('[data-phase="handover"]').waitFor()),
      );
      assert.equal(await host.locator('.sun-lines').count(), 0);
      for (const phone of phones) {
        assert.equal(await phone.locator('.sun-lines>div').count(), 5);
        await button(phone, '去留').tap();
        await button(phone, '收尾').tap();
        assert.match(
          await phone.locator('.sun-tally').innerText(),
          /最后一枚可用盘用完|到达终点/,
        );
        await button(phone, '各席').tap();
        assert.equal(await phone.locator('.sun-parties button b').count(), 1);
      }
    }
    await button(phones[0], manila ? '游戏菜单' : '菜单').tap();
    await phones[0]
      .locator('.pilot-modal')
      .getByRole('button', { name: '回到准备页' })
      .tap();
    await Promise.all(phones.map((p) => button(p, '准备').waitFor()));
    assert.equal(
      await host.locator('.pilot-crew li').count(),
      Math.max(manila ? 3 : 2, humans),
    );
    return { counts, actions };
  });
}
if (isDirectExecution(import.meta.url)) {
  const [game, n] = process.argv.slice(2);
  assert.ok(['manila', 'ra'].includes(game) && /^[1-5]$/.test(n));
  await completeStage({
    game,
    humans: Number(n),
    still: process.argv.includes('--still'),
    prepared: process.argv.includes('--prepared'),
  });
}
