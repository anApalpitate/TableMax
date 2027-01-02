import { setTimeout as wait } from 'node:timers/promises';
import { RandomSource } from '../../../packages/platform-core/src/random.ts';
import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { checkTablePaint } from '../support/table-scene.mjs';
import { checkInGame } from '../../author/rule-editor/check-in-game.mjs';
const titles = {
  'pokemon-encounters': [6, '.pk-all-fields'],
  'power-grid': [6, '.kw-progress'],
  uno: [6, '[aria-label="本局记录"]'],
  rummikub: [4, '[aria-label="各家战绩"]'],
  'modern-art': [5, '[aria-label="记录"]'],
  avalon: [10, '[aria-label="圆桌纪事"]'],
  ra: [5, '.sun-progress'],
  manila: [5, '[aria-label="航次账册"]'],
};
import {
  names,
  measureTableReading as geometry,
} from '../support/table-readability.mjs';
const control = (root, name) => root.getByRole('button', { name, exact: true });

async function checkNames(frame, book, id) {
  const roster = {
    'pokemon-encounters': ['场地', '.pk-notebook .pk-line h3'],
    'power-grid': ['公司', '.kw-profile h2'],
    uno: ['座次', '.u8-roster b'],
    rummikub: [null, '.rm-ledger tbody th span'],
    'modern-art': [null, '.ma-alcove h3 .ma-name'],
    avalon: ['席位发言', '.avl-seats-book li b'],
    ra: ['藏品', '.sun-account h3'],
    manila: ['同桌与行情', '.mh-list .mh-seat > span'],
  }[id];
  const [tab, selector] = roster;
  if (id === 'modern-art') {
    await control(book, '关闭').click();
    await control(frame.locator('.ma-nav'), '馆藏').click();
  }
  if (tab) await control(book, tab).click();
  for (let i = 0; i < 3; i++) {
    const nickname = names[i];
    if (id === 'power-grid')
      await book
        .locator('.kw-roster button')
        .filter({ hasText: nickname })
        .click();
    if (id === 'ra')
      await book.locator('nav[aria-label="查看席位"] button').nth(i).click();
    const label = book.locator(selector).filter({ hasText: nickname }).first();
    await label.waitFor({ timeout: 2800 });
    await label.scrollIntoViewIfNeeded();
    const identity = book
      .locator('[data-player-name]:visible')
      .filter({ hasText: nickname });
    assert(
      await identity.evaluateAll((matches) =>
        matches.some((node) => {
          const style = getComputedStyle(node);
          return (
            style.backgroundImage !== 'none' &&
            node.tabIndex < 0 &&
            !node.matches('button, a, [role=button]') &&
            node.scrollWidth <= node.clientWidth + 1
          );
        }),
      ),
      id + ' readable identity ' + i,
    );
    assert(
      await label.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const area = el.closest('[role=dialog],dialog').getBoundingClientRect();
        return (
          [...range.getClientRects()].every(
            (r) => r.left >= area.left - 1 && r.right <= area.right + 1,
          ) &&
          (!el.clientWidth ||
            el.scrollWidth <= el.clientWidth + 1 ||
            getComputedStyle(el).overflowX === 'visible')
        );
      }),
      id + ' full name ' + i,
    );
  }
}
await verifyTable('catalog', async (env) => {
  const include =
    process.env.TABLEMAX_SCENE_SET?.split(',') ?? Object.keys(titles);
  for (const id of include) {
    assert(Object.hasOwn(titles, id));
    const [n, logs] = titles[id];
    const game = await import('../../../games/' + id + '/index.ts');
    await withTable(
      env,
      { game, scene: id, names: names.slice(0, n), seed: 11 },
      async ({
        open,
        host,
        send,
        hostToken,
        tokens,
        view,
        submissions,
        act,
      }) => {
        if (host().paused) await send(hostToken, { type: 'resume' });
        const before = [host().revision, submissions()];
        const actor =
          tokens.find((t) => view(t).actions.length > 0) ?? tokens[0];
        const admin = await open('host'),
          desk = await open('desktop', actor),
          user = await open(
            'phone',
            tokens.find((t) => t !== actor),
          );
        async function snap(c, label) {
          const g = await c.capture(label, geometry);
          assert.equal(
            g.reachableAfterScroll,
            g.scrollClipped,
            label +
              ' reachable after scroll ' +
              JSON.stringify(g.controlIssues),
          );
          assert(g.overflow <= 1, id + ' page overflow');
          for (const field of [
            'small',
            'hiddenCenter',
            'nameless',
            'smallText',
          ])
            assert.equal(
              g[field],
              0,
              id +
                ' ' +
                c.device +
                ' ' +
                label +
                ' ' +
                field +
                ' ' +
                JSON.stringify(g.controlIssues),
            );
          if (g.harbor) {
            const { page, layout, painted, display, ready } = g.harbor;
            assert.equal(
              layout,
              page,
              'harbor cannot retain labels from an earlier phase',
            );
            if (display === 'stage')
              assert.equal(painted, 'yes', 'undrawn harbor canvas');
            if (label === 'repaint')
              assert(ready && display === 'stage', '3D harbor must recover');
          }
          return g;
        }
        for (const c of [admin, desk, user]) {
          await checkTablePaint(c.frame, id, c.device);
          await snap(c, 'table');
          const status = {
            'pokemon-encounters': '.pk-seat,.pk-hero',
            'modern-art': '.ma-patron',
            ra: '.sun-wait,.sun-store',
            rummikub: '.rm-seat',
          }[id];
          if (status) {
            const passive = c.frame.locator(status);
            assert(
              await passive.evaluateAll((nodes) =>
                nodes.every((n) => !n.matches('button,[role=button],a[href]')),
              ),
            );
            if (await passive.count()) {
              const notice = passive.first();
              const rect = await notice.boundingBox();
              await notice.click({
                position: { x: rect.width * 0.67, y: rect.height * 0.5 },
              });
              assert.equal(
                await c.frame
                  .locator(
                    '.table-playfield [role=dialog]:visible, .table-playfield dialog[open]',
                  )
                  .count(),
                0,
              );
            }
          }
        }
        if (process.env.TABLEMAX_REVIEW_PROGRESS === '1') {
          const memory = new Map(),
            random = new RandomSource(6001 + n),
            signal = AbortSignal.timeout(80000);
          await send(hostToken, { type: 'set-play-mode', mode: 'test' });
          const sampleSteps = {
            avalon: 17,
            manila: 16,
            'modern-art': 13,
            'power-grid': 23,
            ra: 19,
            rummikub: 17,
            uno: 12,
            'pokemon-encounters': 14,
          }[id];
          for (let i = 0; i < sampleSteps && host().status === 'playing'; i++) {
            signal.throwIfAborted();
            const token = tokens.find(
              (x) => view(x).actions.length && view(x).decisionId,
            );
            const prev = host();
            if (token) {
              const own = view(token),
                seatId = own.self.seatId;
              const choice = await game.bot.decide({
                view: own.gameView,
                actions: own.actions,
                decision: { id: own.decisionId, seatId },
                memory: memory.get(seatId) ?? null,
                random,
                difficulty: 'default',
                signal,
              });
              assert(choice.action);
              const ms = own.actionTiming?.find(
                (t) => t.actionType === choice.action.type,
              )?.remainingMs;
              if (ms > 0) await wait(ms + 1, undefined, { signal });
              await act(token, choice.action);
              if (choice.memory !== undefined)
                memory.set(seatId, choice.memory);
            } else {
              assert.equal(prev.lifecycleActions.length, 1);
              await send(hostToken, {
                type: 'lifecycle',
                action: prev.lifecycleActions[0],
              });
            }
            assert.equal(host().revision, prev.revision + 1);
          }
          assert(host().revision > before[0]);
          await Promise.all([admin, desk, user].map((c) => c.sync()));
          await snap(admin, 'midgame');
          await snap(desk, 'midgame');
          if (id === 'power-grid') {
            const actor = desk.frame.locator('.kw-actor .kw-person strong');
            if (await actor.count()) {
              const bounds = await actor.evaluate((el) => {
                const text = document.createRange();
                text.selectNodeContents(el);
                const node = el.getBoundingClientRect();
                return {
                  w: el.clientWidth,
                  h: el.clientHeight,
                  sw: el.scrollWidth,
                  sh: el.scrollHeight,
                  fits: [...text.getClientRects()].every(
                    (r) =>
                      r.left >= node.left - 1 &&
                      r.right <= node.right + 1 &&
                      r.top >= node.top - 1 &&
                      r.bottom <= node.bottom + 1,
                  ),
                };
              });
              assert(
                bounds.fits &&
                  bounds.sw <= bounds.w + 1 &&
                  bounds.sh <= bounds.h + 1,
                'power grid full active name ' + JSON.stringify(bounds),
              );
            }
          }
          await snap(user, 'midgame');
          const current = [host().revision, submissions()];
          await user.page.setViewportSize({ width: 568, height: 320 });
          await snap(user, 'resized');
          if (id === 'manila') {
            await user.frame
              .locator('.mh-view [data-frame=ready] canvas')
              .waitFor();
            await user.page.evaluate(async () => {
              for (let i = 0; i < 12; i++)
                await new Promise((resolve) => requestAnimationFrame(resolve));
            });
            await snap(user, 'repaint');
          }
          for (const c of [desk, user]) {
            const header = c.frame
              .locator('.table-playfield header ' + logs)
              .first();
            await header.click();
            if (id === 'pokemon-encounters')
              await control(c.frame.locator('.pk-whole'), '记录').click();
            const book = c.frame
              .locator('.table-playfield')
              .getByRole('dialog')
              .last();
            await book.waitFor();
            if (id === 'power-grid') await control(book, '记录').click();
            if (id === 'ra' && host().gameView.lastAuction) {
              const sale = host().gameView.lastAuction;
              const digest = book.locator('.sun-digest .sun-last-sale');
              assert(await control(book, '上场拍卖').isVisible());
              assert.equal(await book.locator('.sun-digest button').count(), 0);
              assert(
                await digest.isVisible(),
                'public sale summary is missing',
              );
              if (sale.winner) {
                const winner = sale.bids.find((b) => b.seat === sale.winner);
                assert.equal(
                  await digest
                    .locator('.sun-token[data-spent=false]')
                    .innerText(),
                  String(winner.disk),
                  'wrong paid disk',
                );
                assert.equal(
                  await digest
                    .locator('.sun-token[data-spent=true]')
                    .innerText(),
                  String(sale.received),
                  'wrong received disk',
                );
                assert.equal(
                  await digest.locator('.sun-person img').count(),
                  1,
                );
              }
            }
            if (id === 'manila' && (await book.locator('.mh-fleet').count())) {
              const fleet = book.locator('.mh-fleet');
              assert.equal(
                await fleet.locator('.mh-die').count(),
                host().gameView.boats.reduce(
                  (n, b) =>
                    n +
                    host().gameView.dice.filter(
                      (d) => d.values[b.cargo] !== undefined,
                    ).length,
                  0,
                ),
              );
              assert.equal(
                await fleet.locator('.mh-crew-list .tm-player-mark').count(),
                host().gameView.boats.reduce(
                  (n, b) => n + (b.plundered ? 0 : b.crew.length),
                  0,
                ),
              );
            }
            await snap(c, 'events');
          }
          assert.deepEqual([host().revision, submissions()], current);
          return;
        }
        const p = user.frame;
        await p.setViewportSize({ width: 568, height: 320 });
        await snap(user, 'short');
        if (id === 'power-grid') {
          for (const width of [568, 660, 740, 844]) {
            await p.setViewportSize({
              width,
              height: width === 568 ? 320 : 390,
            });
            const info = await user.measureScreen(() => {
              const header = document.querySelector('.kw-head');
              const visible = [...header.children].filter(
                (el) => el.clientWidth,
              );
              const over = visible
                .filter((el) => el.scrollWidth > el.clientWidth + 1)
                .map((el) => el.className);
              const last = visible.at(-1).getBoundingClientRect();
              return { over, right: last.right, width: innerWidth };
            });
            assert(
              info.right <= info.width && info.over.length === 0,
              JSON.stringify(info),
            );
            assert(await p.locator('.kw-head .kw-progress').isVisible());
            assert(await p.locator('.kw-head .kw-open-history').isVisible());
          }
          await p.setViewportSize({ width: 568, height: 320 });
        }
        if (id === 'uno') {
          const state = host().gameView;
          for (const end of [p, desk.frame]) {
            const counters = await end
              .locator('.u8-rival')
              .evaluateAll((nodes) =>
                nodes.map((node) => {
                  const label = node.querySelector('.u8-remaining b');
                  const r = label.getBoundingClientRect(),
                    gate = node.getBoundingClientRect();
                  return {
                    seat: Number(node.dataset.seat),
                    count: Number(label.textContent),
                    visible:
                      r.height >= 16 &&
                      r.width > 0 &&
                      r.x >= gate.x - 1 &&
                      r.right <= gate.right + 2 &&
                      label.contains(
                        document.elementFromPoint(
                          r.x + r.width / 2,
                          r.y + r.height / 2,
                        ),
                      ),
                  };
                }),
              );
            assert.equal(counters.length, n - 1);
            assert.equal(new Set(counters.map((o) => o.seat)).size, n - 1);
            for (const counter of counters) {
              assert(counter.visible, JSON.stringify(counter));
              assert.equal(
                counter.count,
                state.players[state.seatOrder[counter.seat - 1]].handCount,
              );
            }
            assert.equal(
              await end
                .locator('.u8-hood button[aria-label="本局记录"]')
                .count(),
              1,
            );
            assert.match(
              await end.locator('.u8-number').innerText(),
              /第\s*1\s*局/,
            );
            assert.equal(
              await end
                .locator(
                  'button:is(.u8-flow,.u8-line,.u8-discard),button:has(.u8-rival)',
                )
                .count(),
              0,
            );
            const quick = end.locator('.u8-locate');
            if (await quick.count())
              assert.match(await quick.innerText(), /可出 [1-9]/);
            for (const hint of ['.u8-flow', '.u8-line', '.u8-discard'])
              await end.locator(hint).evaluate((el) => el.click());
            assert.equal(await end.locator('dialog.u8-files[open]').count(), 0);
          }
          assert.equal(
            await admin.frame.locator('.u8-marker .u8-remaining svg').count(),
            n,
          );
          assert.equal(
            await admin.frame.locator('.u8-marker .u8-total svg').count(),
            n,
          );
        }
        if (id === 'rummikub') {
          assert.equal(
            await p.locator('.rm-actor:is(button,[role=button])').count(),
            0,
          );
          await control(p, '展开桌面').tap();
          await control(p, '显示牌架').tap();
          assert.equal(
            await p.locator('.rm-flat.rm-scores svg rect').count(),
            3,
          );
        }
        const menu = control(p, '设置').first();
        await menu.click();
        const dialog = p.locator('dialog.table-menu[open]');
        await dialog.waitFor();
        const settings = dialog;
        assert.equal(
          await settings
            .getByRole('switch', { name: '声音', exact: true })
            .count(),
          1,
        );
        assert.equal(await control(settings, '设置').count(), 0);
        assert.equal(await settings.getByRole('timer').count(), 0);
        assert.equal(
          await control(settings, '基本').getAttribute('aria-pressed'),
          'true',
        );
        const widths = await dialog
          .locator('.settings-tabs button')
          .evaluateAll((buttons) =>
            buttons.map((button) => button.getBoundingClientRect().width),
          );
        assert(
          widths.length >= 4 && Math.max(...widths) - Math.min(...widths) < 1,
          id + ' short settings ' + JSON.stringify(widths),
        );
        await snap(user, 'basic');
        await control(settings, '游戏').click();
        await snap(user, 'options');
        await control(dialog, '规则').click();
        const guide = dialog.locator('.tm-guide, .tm-book');
        await guide.locator('article img').first().waitFor();
        if (process.env.TABLEMAX_RULE_DRAFT)
          await checkInGame(guide, id, process.env.TABLEMAX_RULE_DRAFT);
        await snap(user, 'guide');
        assert(
          await guide.evaluate((root) => {
            const view = root.querySelector('article').getBoundingClientRect(),
              first = root.querySelector('section').getBoundingClientRect();
            const title = root
              .closest('.table-guide')
              .querySelector('.panel-heading h2');
            const pixels = getComputedStyle(title);
            const controls = title.parentElement.getBoundingClientRect();
            const rail = root
              .querySelector('.tm-contents')
              .getBoundingClientRect();
            const actions = [...title.parentElement.querySelectorAll('button')];
            if (
              actions.length !== 2 ||
              controls.width > rail.width + 2 ||
              (root.matches('.tm-book')
                ? controls.bottom > view.top + 1 ||
                  controls.left <
                    root.querySelector('.tm-page-turn').getBoundingClientRect()
                      .right -
                      1
                : controls.left < view.right - 1) ||
              view.height < innerHeight * 0.8 ||
              !actions.every((b) => {
                const r = b.getBoundingClientRect();
                return (
                  r.width >= 43.9 &&
                  r.height >= 43.9 &&
                  b.contains(
                    document.elementFromPoint(
                      r.x + r.width / 2,
                      r.y + r.height / 2,
                    ),
                  )
                );
              })
            )
              return false;
            const fromTop = Math.max(view.top, first.top);
            return (
              pixels.fontSize &&
              parseFloat(pixels.fontSize) >= 20 &&
              Math.min(view.bottom, first.bottom, innerHeight) - fromTop > 80 &&
              !!root.querySelector('.tm-index button[aria-current]')
            );
          }),
          id + ' first chapter on short screen',
        );
        const chapters = guide.locator('.tm-index button');
        const sections = guide.locator('article section');
        const previous = control(guide, '上一节'),
          next = control(guide, '下一节');
        for (const b of [next, previous]) {
          const bounds = await b.evaluate((el) => {
            const r = el.getBoundingClientRect(),
              p = el
                .closest('.box-overlay-panel__content')
                .getBoundingClientRect();
            return [
              r.left - p.left,
              r.top - p.top,
              p.right - r.right,
              p.bottom - r.bottom,
            ];
          });
          assert(
            Math.min(...bounds) >= -1,
            id + ' chapter controls ' + JSON.stringify(bounds),
          );
        }
        assert(await previous.isDisabled());
        await next.tap();
        await sections.nth(1).locator('h3').waitFor();
        assert.equal(
          await chapters.nth(1).getAttribute('aria-current'),
          'location',
        );
        await previous.tap();
        assert.equal(
          await chapters.first().getAttribute('aria-current'),
          'location',
        );
        await chapters.first().press('End');
        assert(
          await chapters
            .last()
            .evaluate(
              (el) =>
                document.activeElement === el &&
                getComputedStyle(el).outlineStyle !== 'none',
            ),
          id + ' last chapter keyboard focus',
        );
        await chapters.last().press('Enter');
        await guide.locator('article section:focus').last().waitFor();
        assert(
          await sections.last().evaluate((el) => document.activeElement === el),
          id + ' opened chapter',
        );
        assert(await next.isDisabled());
        await sections.last().press('ArrowLeft');
        assert(
          await chapters.last().evaluate((el) => document.activeElement === el),
          id + ' back to index',
        );
        await chapters.last().press('Home');
        await chapters.first().press('Enter');
        const illustration = guide.locator('.tm-figure').first();
        await illustration.focus();
        await illustration.press('Enter');
        const enlarged = guide.locator('dialog.tm-enlarged[open]');
        await enlarged.waitFor();
        assert(
          await enlarged.locator('img').evaluate(async (img) => {
            await img.decode();
            const b = img.getBoundingClientRect();
            return (
              b.width > 200 && b.height > 120 && b.bottom <= innerHeight + 1
            );
          }),
          id + ' enlarged illustration',
        );
        await snap(user, 'diagram');
        await enlarged
          .getByRole('button', { name: '关闭大图' })
          .press('Escape');
        await enlarged.waitFor({ state: 'detached' });
        assert(
          await illustration.evaluate((el) => document.activeElement === el),
          id + ' return focus from illustration',
        );
        await control(dialog, '返回').last().click();
        await control(dialog, '关闭面板').click();
        await dialog.waitFor({ state: 'detached' });
        await p.setViewportSize({ width: 844, height: 390 });
        await p
          .locator('.table-playfield header ' + logs)
          .first()
          .click();
        if (id === 'pokemon-encounters')
          await control(p.locator('.pk-whole'), '记录').click();
        const book = p.locator('.table-playfield').getByRole('dialog').last();
        await book.waitFor();
        if (id === 'power-grid') await control(book, '记录').click();
        await snap(user, 'record');
        await p.setViewportSize({ width: 568, height: 320 });
        await snap(user, 'book');
        await checkNames(p, book, id);
        await snap(user, 'players');
        await desk.frame
          .locator('.table-playfield header ' + logs)
          .first()
          .click();
        if (id === 'pokemon-encounters')
          await control(desk.frame.locator('.pk-whole'), '记录').click();
        const top = desk.frame
          .locator('.table-playfield')
          .getByRole('dialog')
          .last();
        await top.waitFor();
        if (id === 'power-grid') await control(top, '记录').click();
        await snap(desk, 'record');
        assert.deepEqual([host().revision, submissions()], before);
        console.log('audited', id, n);
      },
    );
  }
});
