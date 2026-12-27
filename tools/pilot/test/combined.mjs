import assert from 'node:assert/strict';
import { additions } from '../library.mjs';
import {
  button,
  info,
  ready,
  revision,
  saved,
  turnPhone,
  withScreens,
} from './table.mjs';

// Check the actual combined launcher independently of the source box. A
// synthetic phone owns one seat. The rest are ordinary computer opponents.
const requested = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
for (const game of requested.length ? requested : additions) {
  assert(additions.includes(game));
  await withScreens(
    { game, humans: 1, still: true },
    async ({ host, phones: [phone] }) => {
      const menu = (page) =>
        page
          .locator('.pilot-playfield')
          .getByRole('button', { name: '游戏菜单', exact: true })
          .first();
      await menu(host).click();
      await button(host, '暂停游戏').click();
      await button(phone, '继续游戏').waitFor();
      await button(host, '继续游戏').waitFor();
      const frozen = await revision(host);
      assert.equal(await revision(phone), frozen);
      await turnPhone(phone, [390, 844]);
      await turnPhone(phone, [568, 320]);
      await phone.reload();
      await ready(phone, game);
      await button(phone, '继续游戏').waitFor();
      assert.equal((await info(phone)).table, game);
      assert.equal(await revision(phone), frozen);
      await button(phone, '桌面菜单').tap();
      await button(phone, '玩法').tap();
      const images = phone.locator('.pilot-guide img');
      await images.first().waitFor();
      assert((await images.count()) >= 3);
      await images.evaluateAll((els) =>
        Promise.all(els.map((img) => img.decode())),
      );
      await button(phone, /回到桌面/).tap();
      assert.equal(await revision(host), frozen);
      await button(phone, '继续游戏').tap();
      await Promise.all([saved(phone, frozen), saved(host, frozen)]);
      assert.equal(await host.locator('.pilot-pause').count(), 0);
      assert.equal(await phone.locator('.pilot-pause').count(), 0);
      await turnPhone(phone, [844, 390]);
      return { restored: true, guide: true, resumed: true };
    },
  );
}
