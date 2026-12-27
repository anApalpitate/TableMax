import { setTimeout as wait } from 'node:timers/promises';
import { RandomSource } from '../../../packages/platform-core/src/random.ts';
import assert from 'node:assert/strict';
import { verifyTable, withTable } from '../support/source-table.mjs';
import { checkTablePaint } from '../support/table-scene.mjs';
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
const names = [
  '八个汉字测试玩家',
  'SixteenLetterABC',
  '云帆ArtStudio12',
  '林间',
  '山雀',
  '星河',
  '秋风',
  '夏雨',
  '冬雪',
  '春水',
];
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
function geometry(root) {
  const doc = root.ownerDocument;
  const field =
    [...doc.querySelectorAll('dialog[open]')].at(-1) ??
    root.querySelector('[role="dialog"][aria-modal=true]') ??
    root.querySelector('.pk-whole') ??
    root.querySelector('.table-playfield');
  const rect = (e) => e.getBoundingClientRect();
  const visible = (e) => {
    const b = rect(e);
    return (
      b.width > 0 &&
      b.height > 0 &&
      b.top < innerHeight &&
      b.left < innerWidth &&
      b.right > 0 &&
      b.bottom > 0 &&
      e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      !e.closest('[inert],[hidden]')
    );
  };
  const hits = [
    ...field.querySelectorAll('button,a[href],input,select,[role=button]'),
  ].filter(visible);
  const audit = {
    enabled: 0,
    small: 0,
    hiddenCenter: 0,
    scrollClipped: 0,
    nameless: 0,
    clipped: 0,
    truncation: {},
    smallText: 0,
    minIcon: 0,
    controlIssues: [],
    overflow: doc.documentElement.scrollWidth - innerWidth,
  };
  const dims = (b) => [b.left, b.top, b.width, b.height].map(Math.round);
  for (const el of hits) {
    if (el.matches(':disabled')) continue;
    const b = rect(el);
    const center = [b.x + b.width / 2, b.y + b.height / 2];
    if (
      center[0] < 0 ||
      center[1] < 0 ||
      center[0] >= innerWidth ||
      center[1] >= innerHeight
    )
      continue;
    audit.enabled++;
    const issues = [];
    if (Math.min(b.width, b.height) < 43.9) issues.push('small');
    const hit = doc.elementFromPoint(...center);
    if (!el.contains(hit)) {
      let scrollClipped = false;
      for (let node = el.parentElement; node; node = node.parentElement) {
        const s = getComputedStyle(node);
        const bounds = rect(node);
        if (
          (/^(auto|scroll)$/.test(s.overflowY) &&
            (center[1] < bounds.top || center[1] > bounds.bottom)) ||
          (/^(auto|scroll)$/.test(s.overflowX) &&
            (center[0] < bounds.left || center[0] > bounds.right))
        )
          scrollClipped = true;
      }
      issues.push(scrollClipped ? 'scrollClipped' : 'hiddenCenter');
    }
    if (
      !el.matches('input,select,[aria-label],[aria-labelledby]') &&
      !el.innerText?.trim() &&
      !el.querySelector('img[alt]:not([alt=""])')
    )
      issues.push('nameless');
    issues.forEach((k) => audit[k]++);
    if (issues.length && audit.controlIssues.length < 12)
      audit.controlIssues.push({
        box: dims(b),
        issues,
        control: el.classList[0],
        hit: hit?.classList[0] || hit?.tagName,
        parent: el.parentElement.classList[0],
      });
  }
  const walker = doc.createTreeWalker(field, NodeFilter.SHOW_TEXT),
    range = doc.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (
      !node.textContent.trim() ||
      !el ||
      el.closest('script,style,svg,option,[aria-hidden=true]') ||
      !visible(el)
    )
      continue;
    range.selectNodeContents(node);
    const b = rect(el),
      size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 15.99) audit.smallText++;
    if (
      el.scrollWidth > el.clientWidth + 1 &&
      b.width > 4 &&
      ['hidden', 'clip'].includes(getComputedStyle(el).overflowX)
    ) {
      audit.clipped++;
      const selector = [
        el.parentElement.classList[0],
        el.classList[0] || el.tagName,
      ].join('>');
      audit.truncation[selector] = (audit.truncation[selector] || 0) + 1;
    }
  }
  const harbor = field.querySelector('.mh-table');
  if (harbor) {
    const labels = harbor.querySelector('.mh-signs');
    const stage = harbor.querySelector('.tm-pilot-stage');
    audit.harbor = {
      layout: labels?.dataset.layout,
      page: harbor.dataset.page,
      display: harbor.querySelector('.mh-view')?.dataset.render,
      painted: stage?.dataset.drawn,
      ready: stage?.dataset.frame === 'ready',
    };
  }
  const icons = [
    ...field.querySelectorAll(
      'header button[aria-label] svg,header a[aria-label] svg',
    ),
  ].filter(visible);
  if (icons.length)
    audit.minIcon = Math.round(
      Math.min(...icons.map((el) => Math.min(rect(el).width, rect(el).height))),
    );
  return audit;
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
              const digest = book.locator('.sun-digest button');
              assert(
                await digest.isVisible(),
                'public sale summary is missing',
              );
              if (sale.winner)
                assert(
                  (await digest.innerText()).includes('换回 ' + sale.received),
                  'wrong received disk',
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
        const menu = control(p, '游戏菜单').first();
        await menu.click();
        const dialog = p.locator('dialog.table-menu[open]');
        await dialog.waitFor();
        await snap(user, 'menu');
        await control(dialog, '设置').click();
        const settings = dialog.locator('.unified-settings-panel');
        await control(settings, '游戏').click();
        await snap(user, 'options');
        await control(settings, '返回').click();
        await control(dialog, '规则').click();
        const guide = dialog.locator('.tm-guide');
        await guide.locator('article img').first().waitFor();
        await snap(user, 'guide');
        assert(
          await guide.evaluate((root) => {
            const view = root.querySelector('article').getBoundingClientRect(),
              first = root.querySelector('section').getBoundingClientRect();
            const title = root
              .closest('.table-guide')
              .querySelector('.panel-heading h2');
            const pixels = getComputedStyle(title);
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
