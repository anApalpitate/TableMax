import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { isDirectExecution } from '../../shared/workspace-root.mjs';
import {
  action,
  button,
  choice,
  info,
  object,
  rendered,
  revision,
  saved,
  turnPhone,
  withScreens,
} from './table.mjs';

async function resize(phone, draft, game) {
  const start = await revision(phone);
  await turnPhone(phone, [390, 844]);
  for (const size of [
    [621, 360],
    [620, 360],
    [568, 320],
    [844, 390],
  ]) {
    await turnPhone(phone, size);
    if (game === 'manila') await phone.locator('[data-frame=ready]').waitFor();
    await draft.waitFor();
    assert.ok(await draft.isEnabled());
    await draft.tap({ trial: true });
    await rendered(phone);
    assert.equal(await revision(phone), start);
  }
}

async function firstDecision(host, game) {
  const before = await info(host);
  await button(host, game === 'manila' ? '游戏菜单' : '菜单').click();
  await button(host, '回退').click();
  await host.locator('.pilot-history button').last().click();
  await button(host, '确认').click();
  await button(host, '继续游戏').waitFor();
  assert.ok(Number((await info(host)).branch) > Number(before.branch));
  await button(host, '继续游戏').click();
}

/** A server-side write rejection must neither settle the desk nor lose a legal draft. */
async function rejectBid({ app, host, phones }) {
  const [first, waiting] = phones;
  const before = await revision(first);
  const db = new DatabaseSync(
    join(app.dataRoot, 'ra', 'choice', 'room.sqlite'),
  );
  try {
    db.exec(
      "CREATE TRIGGER pilot_fail BEFORE UPDATE OF data ON saves BEGIN SELECT RAISE(ABORT,'trial rejection'); END",
    );
    await object(first, 'confirm-bid').tap();
    await first
      .getByText(/操作未确认保存/)
      .first()
      .waitFor();
    assert.equal(await revision(first), before);
    for (const p of [host, waiting]) {
      assert.equal(await revision(p), before);
      assert.equal((await info(p)).myTurn, 'false');
      assert.equal((await info(p)).status, 'playing');
    }
    await object(first, 'confirm-bid').waitFor();
    assert.ok(await object(first, 'confirm-bid').isEnabled());
  } finally {
    db.exec('DROP TRIGGER IF EXISTS pilot_fail');
    db.close();
  }
}

export async function swap({ mode = 'choice', onStep } = {}) {
  const raised = mode === 'raise';
  return withScreens(
    { game: 'ra', mode, humans: raised ? 1 : 2 },
    async (context) => {
      const { host, phones, all, mark } = context;
      const [me, other] = phones;
      const before = await revision(host);
      await onStep?.({ ...context, step: 'before' });
      if (!raised) assert.equal(await object(me, 'pass').count(), 0);
      await object(me, raised ? 'disk-9' : 'disk-3').tap();
      await object(me, 'confirm-bid').waitFor();
      await onStep?.({ ...context, step: 'draft' });
      if (!raised) {
        assert.equal(await object(other, 'confirm-bid').count(), 0);
        await resize(me, object(me, 'confirm-bid'), 'ra');
        await rejectBid(context);
      }
      assert.equal(await revision(host), before);
      mark('bid');
      await object(me, 'confirm-bid').tap();
      await saved(host, before);
      await Promise.all(
        all.map((screen) =>
          screen.locator('.pilot-board[data-status=ended]').waitFor(),
        ),
      );
      mark('both-settled');
      for (const screen of all) {
        await screen
          .getByText('交出 ' + (raised ? 13 : 3), { exact: true })
          .first()
          .waitFor();
        await screen.getByText('换回 1', { exact: true }).first().waitFor();
        assert.match(await screen.locator('.sun-bank').innerText(), /尼罗河/);
      }
      await onStep?.({ ...context, step: 'settled' });
      await rendered(me);
      await me.reload();
      await me
        .getByText('交出 ' + (raised ? 13 : 3), { exact: true })
        .first()
        .waitFor();
      if (!raised) {
        await firstDecision(host, 'ra');
        await object(me, 'disk-7').tap();
        await object(me, 'confirm-bid').tap();
        await me.getByText('交出 7', { exact: true }).waitFor();
      }
      await button(host, '菜单').click();
      await host
        .locator('.pilot-modal')
        .getByRole('button', { name: '回到准备页' })
        .click();
      await button(me, '准备').waitFor();
      return raised ? '9 loses to 13' : '3, rollback, 7';
    },
  );
}

export async function voyage({ onStep } = {}) {
  return withScreens(
    { game: 'manila', mode: 'choice', prepared: true },
    async (context) => {
      const { host, phones, mark } = context;
      const me = phones[0];
      const scene = (kind) =>
        me
          .locator(
            '.mh-table[data-page="' +
              kind +
              '"] .tm-pilot-stage[data-frame=ready]',
          )
          .waitFor();
      for (const aboard of [true, false]) {
        if (!aboard) await firstDecision(host, 'manila');
        await scene('board');
        await onStep?.({ ...context, step: aboard ? 'board' : 'stay' });
        const before = await revision(host);
        if (aboard) {
          await choice(me, 'silk').tap();
          await resize(me, action(me, 'confirm'), 'manila');
          assert.equal(await revision(host), before);
          await onStep?.({ ...context, step: 'draft' });
          await action(me, 'confirm').tap();
        } else await choice(me, 'stay').tap();
        await saved(host, before);
        await action(me, 'pass').tap();
        if (!aboard) {
          await choice(me, 'shipyard').tap();
          await onStep?.({ ...context, step: 'divert' });
          await action(me, 'confirm').tap();
        }
        await scene('result');
        await host.locator('.pilot-board[data-status=ended]').waitFor();
        const expected = aboard ? 39 : 42;
        mark('remaining', expected);
        assert.ok(
          (await me.locator('.mh-cash-head').innerText())
            .replace(/\s+/g, '')
            .includes('期末' + expected),
        );
        await onStep?.({ ...context, step: 'result-' + expected });
        await action(me, 'ledger').tap();
        const receipt = (await me.locator('body').innerText()).replace(
          /\s+/g,
          '',
        );
        assert.ok(receipt.includes(aboard ? '货船分红+15' : '海盗掠夺+18'));
        await onStep?.({ ...context, step: 'ledger-' + expected });
        await button(me, '合上账册').tap();
      }
      await action(me, 'next').tap();
      await me.getByText('下航次预览', { exact: true }).waitFor();
      await onStep?.({ ...context, step: 'handoff' });
      await action(me, 'replay').tap();
      await button(me, '准备').waitFor();
      assert.equal(await host.locator('.pilot-crew li').count(), 3);
      return [39, 42];
    },
  );
}

if (isDirectExecution(import.meta.url)) {
  const name = process.argv[2];
  if (name === 'manila') await voyage();
  else if (name === 'ra' || name === 'raise')
    await swap({ mode: name === 'ra' ? 'choice' : 'raise' });
  else throw Error('Expected manila, ra or raise');
}
