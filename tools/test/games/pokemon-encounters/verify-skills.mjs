import { watchMotion } from '../../support/motion-check.mjs';
import assert from 'node:assert/strict';
import * as game from '../../../../games/pokemon-encounters/index.ts';
import { verifyTable, withTable } from '../../support/source-table.mjs';
import { listenForClips } from '../../support/playing-clips.mjs';
import { withBlockedSave } from '../../support/blocked-save.mjs';

const players = ['茶茶', '木棉', '青竹', '松果', '双叶', '柠檬'];
const button = (c, name) => c.frame.getByRole('button', { name, exact: true });
const slot = (c, n) => c.frame.locator('button.pk-slot[data-spot="' + n + '"]');
const confirm = (c) => c.frame.locator('.pk-controls .pk-primary');
async function logCard(c, verb, id) {
  await button(c, '记录').click();
  const line = c.frame.locator('.pk-events [data-verb="' + verb + '"]').first();
  await line.waitFor();
  assert.equal(
    await line
      .locator('.pk-event-card img[data-portrait="' + id + '"]')
      .count(),
    1,
  );
  assert(
    await line.locator('.pk-event-card img').evaluateAll(async (images) => {
      await Promise.all(images.map((i) => i.decode()));
      return images.every(
        (i) => i.naturalWidth > 0 && i.getBoundingClientRect().width > 0,
      );
    }),
  );
  assert((await line.locator('.pk-event-seat img').count()) >= 1);
  if (verb === 'peek' || verb === 'close-peek') {
    assert.equal(await line.locator('.pk-address').count(), 0);
    assert.equal(await line.locator('.pk-event-card').count(), 1);
    assert.doesNotMatch(
      await line.getAttribute('aria-label'),
      /右下|下中|左下|上中/,
    );
  }
}
async function sample(c, category) {
  const canvas = c.frame.locator(
    'canvas.pk-burst[data-effect="' + category + '"]',
  );
  await canvas.waitFor({ timeout: 4500 });
  const check = await canvas.evaluate(async (el) => {
    const ctx = el.getContext('2d');
    const signature = () => {
      // Sample aggregate painted values only, never card or identity data.
      let sum = 0;
      for (let k = 1; k <= 5; k++) {
        const line = ctx.getImageData(
          0,
          Math.floor((el.height * k) / 6),
          el.width,
          1,
        ).data;
        for (let i = 0; i < line.length; i += 16)
          sum += line[i] + line[i + 2] + line[i + 3];
      }
      return sum;
    };
    const values = [];
    for (let i = 0; i < 5; i++) {
      await new Promise((done) => requestAnimationFrame(done));
      values.push(signature());
    }
    return {
      changes: new Set(values).size,
      ink: Math.max(...values),
      transparent: getComputedStyle(el).pointerEvents === 'none',
    };
  });
  assert(
    check.transparent && check.ink > 0 && check.changes >= 3,
    JSON.stringify(check),
  );
  return check.changes;
}
await verifyTable('pokemon-encounters', async (env) => {
  env.report.skills = [];
  env.report.sounds = [];
  for (const [scene, seed, coin] of [
    ['rocket', 15, 'pikachu'],
    ['mew', 4],
    ['zapdos', 26],
    ['meowth', 15, 'meowth'],
  ]) {
    const source = coin
      ? {
          ...game,
          rules: {
            ...game.rules,
            apply: (s, a, id, ctx) =>
              game.rules.apply(s, a, id, {
                ...ctx,
                random: { next: () => (coin === 'pikachu' ? 0.8 : 0.2) },
              }),
          },
        }
      : game;
    await withTable(
      env,
      { scene, game: source, seed, names: players },
      async ({ host, view, open, tokens, act, submissions }) => {
        const current = () => host().gameView;
        for (const [i, k] of tokens.entries())
          await act(k, { type: 'initial-flip', slot: i % 3 });
        const who = tokens.find(
          (k) => view(k).self.seatId === current().turnSeat,
        );
        const admin = await open('host', undefined, { surface: 'spatial' });
        const phone = await open('phone', who, { surface: 'flat' });
        const quiet = scene === 'meowth';
        const audio =
          scene === 'mew'
            ? await listenForClips(
                admin,
                'pokemon-encounters',
                ['mew-v1', 'replace-v1'],
                env.report,
              )
            : null;
        await phone.page.setViewportSize({ width: 568, height: 320 });
        for (const c of [admin, phone]) {
          const reduce = quiet && c === phone;
          await c.page.emulateMedia({
            reducedMotion: reduce ? 'reduce' : 'no-preference',
          });
          await c.frame
            .locator('.pk-meadow[data-still="' + reduce + '"]')
            .waitFor({ timeout: 10000 });
        }
        const deck = phone.frame.getByRole('button', { name: /^从牌库取牌/ });
        const category = coin ? 'special-team-rocket' : 'special-' + scene;
        const before = host().revision;
        if (scene === 'rocket') {
          await withBlockedSave(env, scene, async () => {
            await deck.tap();
            await phone.frame.getByText(/未能提交/).waitFor();
            assert.equal(host().revision, before);
            for (const c of [admin, phone])
              assert.equal(await c.frame.locator('.pk-burst').count(), 0);
          });
        }
        // The two GPUs need not finish sampling together. Observe actual
        // coin rotation from animationstart rather than inspecting it only
        // after the other client's five canvas readbacks have completed.
        const toss =
          scene === 'rocket'
            ? await phone.frame.evaluateHandle(() => {
                let done;
                const result = new Promise((resolve) => {
                  done = resolve;
                });
                const timer = setTimeout(() => {
                  document.removeEventListener('animationstart', check);
                  done({ running: false, moved: false });
                }, 6000);
                function check(e) {
                  const coin = e.target;
                  if (
                    e.animationName !== 'pk-toss' ||
                    !coin.matches('.pk-coin')
                  )
                    return;
                  document.removeEventListener('animationstart', check);
                  const running = coin
                    .getAnimations()
                    .some(
                      (a) =>
                        a.animationName === 'pk-toss' &&
                        a.playState === 'running',
                    );
                  const start = getComputedStyle(coin).transform;
                  requestAnimationFrame(() =>
                    requestAnimationFrame(() => {
                      clearTimeout(timer);
                      done({
                        running,
                        moved:
                          coin.isConnected &&
                          getComputedStyle(coin).transform !== start,
                      });
                    }),
                  );
                }
                document.addEventListener('animationstart', check);
                return () => result;
              })
            : null;
        await deck.tap();
        await Promise.all([admin.sync(), phone.sync()]);
        assert.equal(host().revision, before + 1);
        assert.equal(current().held.categoryId, category);
        if (coin) assert.equal(current().coin, coin);
        const measured = await Promise.all(
          (quiet ? [admin] : [admin, phone]).map((c) => sample(c, category)),
        );
        if (quiet)
          assert.equal(await phone.frame.locator('.pk-burst').count(), 0);
        if (toss) {
          const observed = await toss.evaluate((probe) => probe());
          assert(observed.running && observed.moved, JSON.stringify(observed));
          await toss.dispose();
        }
        if (!quiet)
          await Promise.all(
            [phone, admin].map((c) =>
              c.capture('skill', () => [innerWidth, innerHeight]),
            ),
          );
        env.report.skills.push({ scene, measured, reducedPhone: quiet });
        const count = submissions();
        if (scene === 'rocket') {
          const mark = phone.frame.locator('.pk-hero .pk-ability-mark');
          const tip = phone.frame.getByRole('dialog', {
            name: '火箭队能力说明',
          });
          await mark.tap();
          await tip.waitFor();
          assert.match(await tip.innerText(), /喵喵面.*皮卡丘面/);
          assert(
            await tip.evaluate((el) => {
              const box = el.getBoundingClientRect();
              return (
                box.left >= 0 &&
                box.top >= 0 &&
                box.right <= innerWidth &&
                box.bottom <= innerHeight
              );
            }),
          );
          await phone.capture('ability-tip', () => [innerWidth, innerHeight]);
          await button(phone, '关闭能力说明').tap();
          await tip.waitFor({ state: 'detached' });
          assert.equal(
            await phone.frame.locator('.pk-picked,.pk-carry').count(),
            0,
          );
          assert.equal(submissions(), count);
          await slot(phone, 0).tap();
          const list = phone.frame.locator('.pk-replace');
          await list.waitFor();
          await mark.tap();
          await tip.waitFor();
          await phone.page.keyboard.press('Escape');
          await tip.waitFor({ state: 'detached' });
          assert.equal(
            await slot(phone, 0).getAttribute('aria-pressed'),
            'true',
          );
          assert.equal(submissions(), count);
          assert.equal(await list.locator('.pk-badge img').count(), 6);
          const rows = await phone.frame
            .locator('.pk-replace > span')
            .evaluateAll((rows) =>
              rows.map((el) => {
                const b = el.getBoundingClientRect();
                return {
                  covered:
                    el.querySelector('strong').dataset.covered === 'true',
                  hidden:
                    el.querySelectorAll('img').length === 1 &&
                    !!el.querySelector('strong .pk-back') &&
                    !el.querySelector('strong [data-portrait]') &&
                    el.querySelector('strong').textContent.trim() === '',
                  publicCard:
                    !!el.querySelector('strong [data-portrait]') &&
                    !!el.querySelector('strong i')?.textContent,
                  inside:
                    b.left >= 0 &&
                    b.right <= innerWidth &&
                    b.bottom <=
                      document
                        .querySelector('.pk-controls')
                        .getBoundingClientRect().top +
                        2,
                };
              }),
            );
          assert.equal(rows.length, 6);
          await Promise.all(
            [admin, phone].map(async (client) => {
              const aligned = await client.frame
                .locator('.pk-hero')
                .evaluate((el) => {
                  const box = el.getBoundingClientRect(),
                    left = el
                      .querySelector('.pk-standee')
                      .getBoundingClientRect(),
                    coin = el.querySelector('.pk-coin');
                  // Measure the stable anchor, independently of the airborne transform.
                  const trio = el.querySelector('.pk-trio-frame');
                  const art = trio.querySelector('img');
                  const frame = trio.getBoundingClientRect();
                  const image = art.getBoundingClientRect();
                  const right = {
                    left: box.left + coin.offsetLeft,
                    top: box.top + coin.offsetTop,
                    right: box.left + coin.offsetLeft + coin.offsetWidth,
                    bottom: box.top + coin.offsetTop + coin.offsetHeight,
                  };
                  return {
                    balance: Math.abs(
                      left.left - box.left - (box.right - right.right),
                    ),
                    centers: Math.abs(
                      left.top +
                        left.height / 2 -
                        (right.top + right.bottom) / 2,
                    ),
                    portraitX: Math.abs(
                      frame.left +
                        frame.width / 2 -
                        (left.left + left.width / 2),
                    ),
                    portraitY: Math.abs(
                      frame.top +
                        frame.height / 2 -
                        (right.top + right.bottom) / 2,
                    ),
                    filled:
                      Math.abs(frame.height - left.height) < 1 &&
                      Math.abs(frame.width - left.width) < 1,
                    source: [art.naturalWidth, art.naturalHeight],
                    fixed: getComputedStyle(art).animationName === 'none',
                    matte:
                      getComputedStyle(art).filter.includes('pk-trio-matte'),
                    crop: [
                      ((frame.left - image.left) * 1154) / image.width,
                      ((frame.top - image.top) * 649) / image.height,
                      (frame.width * 1154) / image.width,
                      (frame.height * 649) / image.height,
                    ].map(Math.round),
                    gap: right.left - left.right,
                  };
                });
              assert(
                aligned.filled &&
                  aligned.fixed &&
                  aligned.matte &&
                  aligned.balance <= 1 &&
                  aligned.centers <= 1 &&
                  aligned.gap > 0 &&
                  aligned.portraitX <= 1 &&
                  aligned.portraitY <= 1,
                JSON.stringify(aligned),
              );
              assert.deepEqual(aligned.source, [1154, 649]);
              assert(
                aligned.crop.every(
                  (n, i) => Math.abs(n - [536, 35, 400, 580][i]) <= 1,
                ),
                JSON.stringify(aligned),
              );
            }),
          );
          assert(
            rows.every(
              (r, i) =>
                r.inside &&
                r.covered === (i % 3 !== 0) &&
                (r.covered ? r.hidden : r.publicCard),
            ),
            JSON.stringify(rows),
          );
          assert.equal(await admin.frame.locator('.pk-replace').count(), 0);
          assert.equal(submissions(), count);
          await phone.capture('preview', () => [innerWidth, innerHeight]);
          const fan = await watchMotion(
            admin,
            '.pk-flights[data-verb=rocket-refill] .pk-arc[data-path=refill]',
            [
              'pk-cast',
              'pk-lift-card',
              'pk-travelling-shadow',
              'pk-turn-card',
              'pk-dock',
            ],
            526,
            '.pk-ground',
          );
          await phone.commit(confirm(phone), { observer: admin });
          assert.equal(current().events.at(-1).action.verb, 'rocket-refill');
          await fan(env, 'refilling', host().revision, async () => {
            const group = admin.frame.locator('.pk-flights');
            assert.equal(
              await group.locator('[data-path=return] img').count(),
              0,
            );
            assert.equal(
              await group.locator('[data-path=return] .pk-back').count(),
              7,
            );
            assert.equal(
              await group.locator('[data-path=refill] .pk-front').count(),
              6,
            );
          });
          await admin.frame
            .locator('.pk-flights')
            .waitFor({ state: 'detached' });
          assert.equal(
            await admin.frame.locator('.pk-slot[data-changed]').count(),
            6,
          );
          await admin.capture('after-refill', () => ({ width: innerWidth }));
          await logCard(admin, 'rocket-refill', category);
          await admin.capture('record', () => [innerWidth, innerHeight]);
          const journal = admin.frame.locator('.pk-journal');
          await journal
            .getByRole('button', { name: '图鉴', exact: true })
            .click();
          await journal
            .getByRole('button', { name: '能力牌', exact: true })
            .click();
          const portrait = journal.locator('.pk-dex .pk-trio');
          await portrait.scrollIntoViewIfNeeded();
          assert.equal(
            await portrait.getAttribute('aria-label'),
            '火箭队：武藏、小次郎、喵喵',
          );
          const art = portrait.locator('img');
          await art.evaluate((el) => el.decode());
          assert.equal(await art.getAttribute('data-portrait'), category);
          await admin.capture('album', () => [innerWidth, innerHeight]);
        } else if (scene === 'mew') {
          await audio.check(host().revision, ['mew-v1']);
          // Detect even a transient second entrance during either placement.
          for (const client of [admin, phone])
            await client.frame.evaluate(() => {
              const starts = (window.mewStarts = []);
              const observer = new MutationObserver((records) => {
                for (const r of records)
                  for (const node of r.addedNodes) {
                    if (
                      node instanceof Element &&
                      (node.matches('.pk-skill-layer') ||
                        node.querySelector('.pk-skill-layer'))
                    )
                      starts.push(
                        document.querySelector('.room-root').dataset
                          .roomRevision,
                      );
                  }
              });
              observer.observe(document.body, {
                subtree: true,
                childList: true,
              });
            });
          const checkPlacement = async () => {
            await audio.check(host().revision, ['replace-v1']);
            for (const client of [admin, phone]) {
              const after = await client.measureScreen((root) => ({
                revision: Number(root.dataset.roomRevision),
                starts: window.mewStarts,
                layers: document.querySelectorAll('.pk-skill-layer').length,
                active: [...document.querySelectorAll('.pk-burst')].map(
                  (el) => [el.tagName, el.dataset.effect],
                ),
              }));
              assert.deepEqual(
                after,
                {
                  revision: host().revision,
                  starts: [],
                  layers: 0,
                  active: [],
                },
                client.device + ' ' + JSON.stringify(after),
              );
            }
          };
          await phone.frame.locator('.pk-friends button').first().tap();
          await slot(phone, 4).tap();
          assert.equal(submissions(), count);
          await phone.commit(confirm(phone), { observer: admin });
          await checkPlacement();
          await slot(phone, 3).tap();
          await phone.commit(confirm(phone), { observer: admin });
          await checkPlacement();
          assert.equal(current().phase, 'draw');
          await logCard(admin, 'mew-target', category);
          assert.equal(
            await admin.frame
              .locator('.pk-events [data-verb=mew-target] .pk-event-seat img')
              .count(),
            2,
          );
        } else {
          for (const client of [admin, phone]) {
            await client.frame
              .locator('.pk-burst')
              .waitFor({ state: 'detached', timeout: 3500 });
            assert.equal(await client.frame.locator('.pk-burst').count(), 0);
          }
          await slot(phone, 3).tap();
          await phone.commit(confirm(phone), { observer: admin });
          await logCard(admin, coin ? 'replace' : 'zapdos-pass', category);
        }
      },
    );
  }
});
