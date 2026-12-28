import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import * as game from '../../../games/pokemon-encounters/index.ts';
const button = (doc, name) => doc.getByRole('button', { name, exact: true });
const modal = (doc, name) => doc.getByRole('dialog', { name, exact: true });
const measure = () => [
  innerWidth,
  innerHeight,
  document.documentElement.scrollWidth,
];
await verifyTable('catalog', async (env) => {
  await withTable(
    env,
    {
      game,
      scene: 'details',
      lobby: true,
      catalog: true,
      names: ['豆沙包', '逗号'],
    },
    async ({ open, host, tokens, submissions }) => {
      const manager = await open('host'),
        owner = await open('phone', tokens[0]),
        player = await open('desktop', tokens[1]);
      const a = manager.page,
        o = owner.page,
        p = player.page;
      const revision = host().revision;
      const before = submissions();
      const picker = a.locator('#bot-difficulty');
      if (
        await a.evaluate(
          () =>
            CSS.supports('appearance', 'base-select') &&
            CSS.supports('selector(select::picker(select))'),
        )
      ) {
        const value = await picker.inputValue();
        await picker.click();
        await a.locator('#bot-difficulty:open').waitFor();
        assert(
          await picker.evaluate((el) =>
            [...el.options].every(
              (o) => o.getBoundingClientRect().height >= 44,
            ),
          ),
        );
        await manager.capture('picker', measure);
        await a.keyboard.press('Escape');
        assert.equal(await picker.inputValue(), value);
        assert.equal(
          await picker.evaluate((el) => document.activeElement === el),
          true,
        );
      }
      await button(a, '设置').click();
      const settings = modal(a, '设置');
      await button(settings, '游戏').click();
      assert.equal(await settings.getByText('UNO 人机学习').count(), 0);
      await a.keyboard.press('Escape');
      await button(a, '清空牌桌').click();
      const clear = modal(a, '清空牌桌');
      await button(clear, '确认清空').waitFor();
      assert(
        await button(clear, '取消').evaluate(
          (b) => document.activeElement === b,
        ),
      );
      await manager.capture('clear', measure);
      await button(clear, '取消').click();
      await button(a, '连接帮助').click();
      const help = modal(a, '连接帮助');
      await help.locator('.connection-help__address select').waitFor();
      const url = help.locator('.connection-help__entry input');
      if (await url.isVisible()) await url.fill('example.invalid');
      await manager.capture('help', measure);
      await a.keyboard.press('Escape');
      assert.equal(host().revision, revision);
      assert.equal(submissions(), before);
      for (let i = 0; i < 3; i++) await manager.commit(button(a, '添加人机'));
      const added = host().seats.filter((s) => s.controller === 'bot');
      assert.equal(added.length, 3);
      assert(added.every((s) => !/^人机\d+$/.test(s.name)));
      assert.equal(new Set(host().seats.map((s) => s.name)).size, 5);
      await owner.sync();
      await player.sync();
      await manager.capture('bots', measure);
      await player.capture('waiting', measure);
      for (const [width, height] of [
        [568, 320],
        [844, 390],
        [1024, 600],
        [1024, 768],
      ]) {
        await o.setViewportSize({ width, height });
        await owner.capture('owner-' + width + 'x' + height, measure);
        const geometry = await o.evaluate(() => {
          const pos = (s) => document.querySelector(s).getBoundingClientRect();
          const gear = pos('.countdown-settings-control'),
            profile = pos('.player-profile'),
            launch = pos('.lobby-start button'),
            table = pos('.room-table');
          return {
            gearRight: innerWidth - gear.right,
            gearTop: gear.top,
            ownerVisible: [...document.querySelectorAll('.owner-badge strong')]
              .filter((el) => el.offsetWidth > 0)
              .some((el) => {
                const v = el.getBoundingClientRect(),
                  p = el.closest('.room-heading__meta').getBoundingClientRect();
                return (
                  v.left >= p.left - 1 &&
                  v.right <= p.right + 1 &&
                  el.scrollWidth <= el.clientWidth + 1
                );
              }),
            profileLeft: profile.left,
            profileTop: profile.top,
            tableRight: table.right,
            bottom: launch.bottom,
            width: launch.width,
            ready: pos('.player-ready').width,
            hit: document
              .elementFromPoint(
                gear.left + gear.width / 2,
                gear.top + gear.height / 2,
              )
              ?.closest('button')
              ?.getAttribute('aria-label'),
          };
        });
        assert(
          geometry.ownerVisible &&
            geometry.gearRight <= 22 &&
            geometry.gearTop < 36 &&
            geometry.hit === '设置',
          JSON.stringify(geometry),
        );
        assert(
          geometry.profileLeft > geometry.tableRight &&
            geometry.profileTop < height * 0.43,
          JSON.stringify(geometry),
        );
        assert(
          geometry.bottom <= height &&
            Math.abs(geometry.width - geometry.ready) < 2,
          JSON.stringify(geometry),
        );
      }
      await button(a, '座位设置').click();
      const seats = modal(a, '座位设置');
      await seats.locator('select.seat-difficulty').first().waitFor();
      await manager.capture('seats', measure);
      await button(seats, '逗号编辑名称').click();
      const edit = modal(a, '修改名称'),
        entry = edit.locator('input');
      for (const name of [
        '豆\u200d沙包',
        '豆  沙包',
        '豆\t沙包',
        '豆\u3000沙包',
      ]) {
        await entry.fill(name);
        await edit.getByText(/这个昵称已有人用/).waitFor();
        assert(await button(edit, '保存名称').isDisabled());
      }
      await entry.fill('\u200d\u200b\u0301');
      assert(await button(edit, '保存名称').isDisabled());
      await entry.fill('豆沙包');
      await edit.getByText(/这个昵称已有人用/).waitFor();
      assert(await button(edit, '保存名称').isDisabled());
      const changed = host().revision;
      await entry.fill('换个昵称');
      await button(edit, '保存名称').click();
      await edit.waitFor({ state: 'detached' });
      assert.equal(host().revision, changed + 1);
      assert.equal(host().seats[1].name, '换个昵称');
      await a.keyboard.press('Escape');
      await seats.waitFor({ state: 'detached' });
      await p.emulateMedia({ reducedMotion: 'no-preference' });
      await p
        .locator('.room-table__avatar[data-blink=true]')
        .first()
        .waitFor({ timeout: 8000 });
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await p.waitForFunction(
        () => !document.querySelector('[data-blink=true]'),
      );
      const pick = modal(p, '选择头像');
      await button(p, '更换头像').click();
      await pick
        .locator('input[type=file]')
        .setInputFiles('assets/platform/app-icon-180.png');
      await pick.locator('.avatar-upload__editor').waitFor();
      const confirm = button(pick, '确定'),
        prev = host().revision;
      let blocked = 0;
      await p.route(
        '**/api/session/avatar',
        (r) => {
          blocked++;
          return r.fulfill({
            status: 409,
            json: { ok: false, reason: 'avatar-unavailable' },
          });
        },
        { times: 1 },
      );
      await confirm.click();
      await p
        .getByText(/这个头像已被朋友选走/)
        .first()
        .waitFor();
      assert.equal(blocked, 1);
      assert.equal(host().revision, prev);
      assert(await pick.locator('.avatar-upload__editor').isVisible());
      await confirm.click();
      await pick.waitFor({ state: 'detached' });
      assert.equal(host().revision, prev + 1);
      assert(host().seats[1].avatarId.startsWith('custom-'));
      await button(p, '更换头像').click();
      const preset = pick.locator('button[data-avatar-id]:enabled').first();
      const presetId = await preset.getAttribute('data-avatar-id');
      await preset.click();
      await pick.waitFor({ state: 'detached' });
      assert.equal(host().seats[1].avatarId, presetId);
      const guest = await open('phone', null, { entryPortrait: true });
      await guest.page.setViewportSize({ width: 844, height: 390 });
      await guest.page.locator('#nickname').fill(' 换个昵称 ');
      await button(guest.page, '加入牌桌').tap();
      await guest.page
        .getByText(/这个昵称已有人用/)
        .first()
        .waitFor();
      assert.equal(host().seats.length, 5);
      assert.equal(
        await guest.page.evaluate(() =>
          localStorage.getItem('tablemax-player'),
        ),
        null,
      );
    },
  );
});
