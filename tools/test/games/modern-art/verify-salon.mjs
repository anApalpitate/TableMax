import { watchMotion } from '../../support/motion-check.mjs';
import { listenForClips } from '../../support/playing-clips.mjs';
import { withBlockedSave } from '../../support/blocked-save.mjs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { captureBrowserScreenshot } from '../../support/screenshots.mjs';
import { checkBidEntry } from '../../support/bid-entry.mjs';
import assert from 'node:assert/strict';
import * as game from '../../../../games/modern-art/index.ts';
import { auctionNames } from '../../../../games/modern-art/ui/public/labels.ts';
import { cardName } from '../../../../games/modern-art/table/catalogue.ts';
import { verifyTable, withTable } from '../../support/source-table.mjs';

const board = (client) => client.frame.locator('.ma-salon');
const button = (scope, name) =>
  scope.getByRole('button', { name, exact: true });

async function captureEntrance(env, client, kind, revision) {
  await client.sync();
  const layer = board(client).locator('[data-auction-entrance="' + kind + '"]');
  await layer.waitFor({ timeout: 2200 });
  const metrics = await layer.evaluate(async (el) => {
    const animations = el.getAnimations({ subtree: true });
    const seal = el.querySelector('.ma-entrance__seal');
    const strip = el.querySelector('.ma-entrance__banner');
    const box = el.getBoundingClientRect();
    const view = el.closest('.ma-salon').getBoundingClientRect();
    const first = getComputedStyle(
      el.querySelector('.ma-entrance__rays'),
    ).transform;
    await new Promise((ok) =>
      requestAnimationFrame(() => requestAnimationFrame(ok)),
    );
    const moved =
      first !==
      getComputedStyle(el.querySelector('.ma-entrance__rays')).transform;
    // Sample the same hold frame on fast and slow renderers.
    for (const a of animations) {
      a.pause();
      a.currentTime = 600;
    }
    const bounds = [
      seal,
      strip.querySelector('strong'),
      strip.querySelector('p'),
    ].map((node) => node.getBoundingClientRect());
    return {
      full:
        Math.abs(view.width - box.width) < 1 &&
        Math.abs(view.height - box.height) < 1,
      title: strip.querySelector('strong').textContent,
      duration: animations
        .map((a) => a.effect.getTiming().duration)
        .sort((a, b) => a - b),
      moved,
      visible:
        bounds.every(
          (r) =>
            r.height > 0 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1,
        ) && Number(getComputedStyle(el).opacity) === 1,
      passive:
        getComputedStyle(el).pointerEvents === 'none' &&
        !el.contains(
          document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          ),
        ),
    };
  });
  assert.deepEqual(metrics, {
    full: true,
    title: auctionNames[kind],
    duration: [700, 1600, 1600, 1600, 1600],
    moved: true,
    visible: true,
    passive: true,
  });
  const name = 'salon-' + client.device + '-entrance-' + kind + '.png';
  const png = await captureBrowserScreenshot(client.page, {
    path: join(env.output, name),
    animations: 'allow',
  });
  env.report.captures.push({
    name,
    metrics,
    sha256: createHash('sha256').update(png).digest('hex'),
    revision,
    viewport: client.page.viewportSize(),
  });
}
const checkedPrices = new Set();
async function chooseAction(
  client,
  admin,
  action,
  player,
  auction,
  beforeSave,
) {
  await client.sync();
  const stage = board(client);
  const rack = stage.locator('.ma-rack');
  const desk = stage.locator('.ma-bid');
  let control;
  switch (action.type) {
    case 'offer':
    case 'add-double': {
      const card = player.hand.find((item) => item.id === action.cardId);
      assert(card);
      const preview = button(rack, '预选 ' + cardName(card));
      if (client.device === 'phone') await preview.tap();
      else await preview.click();
      assert.equal(await preview.getAttribute('aria-pressed'), 'true');
      await preview.evaluate(async (work) => {
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
        const method = work.querySelector('.ma-method');
        const area = work.closest('.ma-scrollworks').getBoundingClientRect();
        const label = method.getBoundingClientRect();
        if (
          method.scrollWidth > method.clientWidth + 1 ||
          label.top < area.top - 1 ||
          label.bottom > area.bottom + 1
        )
          throw Error(
            'Selected auction type is clipped: ' + method.textContent,
          );
      });
      control = rack.locator('.ma-go');
      break;
    }
    case 'decline-double':
      control = button(rack, '不补画');
      break;
    case 'set-price':
    case 'bid':
    case 'sealed-bid': {
      const field = desk.getByRole('textbox', {
        name:
          { sealed: '暗标金额', fixed: '一口价金额' }[auction.kind] ??
          '出价金额',
        exact: true,
      });
      if (!checkedPrices.has(auction.kind)) {
        await checkBidEntry(client, field, desk.locator('.ma-go[data-bid]'));
        checkedPrices.add(auction.kind);
      }
      await field.fill(String(action.amount));
      assert.equal(await field.inputValue(), String(action.amount));
      control =
        action.type === 'sealed-bid' && action.amount === 0
          ? button(desk, '不投标')
          : desk.locator(`.ma-go[data-bid="${auction.kind}"]`);
      break;
    }
    case 'pass':
      control = button(desk, auction.kind === 'open' ? '不加价' : '放弃');
      break;
    case 'buy':
      assert.equal(
        await desk.locator('.ma-post strong>b:not(.ma-paddle)').innerText(),
        String(auction.fixedPrice),
      );
      control = button(desk, '买入');
      break;
    default:
      assert.fail('Unexpected player action ' + action.type);
  }
  assert.equal(
    await stage.getByText(/自购后剩|买下后剩|估价减出价|暂时领先/).count(),
    0,
  );
  if (auction) {
    assert.equal(
      await stage
        .locator(
          '.ma-nav .ma-auction-kind,.ma-nav .ma-full-kind,.ma-nav .ma-short-kind',
        )
        .count(),
      0,
    );
    const marker = stage.locator('.ma-hall .ma-label .ma-auction-kind');
    assert.equal(await marker.getAttribute('data-method'), auction.kind);
    const visible = await marker.evaluate((el) => {
      const mark = el.getBoundingClientRect(),
        photo = el.closest('.ma-hall').querySelector('.ma-portals .ma-print'),
        art = photo.getBoundingClientRect(),
        box = photo.closest('.ma-hall').getBoundingClientRect();
      return {
        inside:
          mark.left >= box.left - 1 &&
          mark.right <= box.right + 1 &&
          mark.top > art.bottom - 1 &&
          mark.bottom <= box.bottom + 1,
        border: getComputedStyle(photo, '::after').backgroundImage.includes(
          'gradient',
        ),
      };
    });
    assert.deepEqual(
      visible,
      { inside: true, border: true },
      'visible auction label and pigment ' + auction.kind,
    );
    if (
      ['bid', 'sealed-bid', 'set-price'].includes(action.type) &&
      action.amount
    )
      assert(!/\d/.test(await control.innerText()));
  }
  await beforeSave(control);
  await client.commit(control, { observer: admin });
}

async function checkResult(client, table, saved) {
  const result = table.roundResult;
  assert.equal(saved.results.length, result.round);
  const receipts = board(client).locator('.ma-awards .ma-receipts');
  await receipts.waitFor();
  assert.equal(
    await receipts.locator('button[data-buyer]').count(),
    table.seatOrder.length,
  );
  for (const id of table.seatOrder) {
    const payout = result.paintings[id].reduce(
      (total, card) => total + result.values[card.artistId],
      0,
    );
    const receipt = receipts.locator(`button[data-buyer="${id}"]`);
    assert.equal(result.income[id], payout);
    assert.equal(
      await receipt.locator('[data-payout]').getAttribute('data-payout'),
      String(payout),
    );
    assert.equal(
      await receipt.getAttribute('data-victor'),
      String(table.winners.includes(id)),
    );
    if (table.finalCash)
      assert.equal(
        await receipt.locator('strong [data-value=coin]').innerText(),
        String(saved.cash[id]),
      );
    else assert.equal(table.players[id].cash, null);
  }
  if (table.finalCash) assert.deepEqual(table.finalCash, saved.cash);
}

async function inspectSale(env, client, label, log, revision, hammer = false) {
  const observe = await watchMotion(
    client,
    hammer ? '.ma-hammer' : '.ma-cargo',
    [
      'ma-block',
      'ma-hammer',
      'ma-hit',
      'ma-stamp',
      'ma-collect',
      'ma-release',
      'ma-acquire',
      'ma-payment',
    ],
    hammer ? 276 : 700,
    '.ma-salon',
    revision,
  );
  await observe(env, label, revision, async ({ animated }) => {
    for (const key of ['ma-block', 'ma-hammer', 'ma-hit'])
      assert(animated.includes(key), key);
    assert.equal(
      animated.filter((k) => k === 'ma-collect').length,
      log.cards.length,
    );
    assert.equal(
      animated.filter((k) => k === 'ma-payment').length,
      log.amount ? 3 : 0,
    );
    const metrics = await board(client).evaluate(
      (root, { buyer, seller, amount, ids }) => {
        const b = root.getBoundingClientRect();
        const zoom = b.width / root.clientWidth;
        const seat = (id) =>
          Array.from(root.querySelectorAll('.ma-patron')).find(
            (el) => el.dataset.buyer === id,
          );
        const target = seat(buyer);
        const payee =
          buyer === seller ? root.querySelector('[data-bank]') : seat(seller);
        const journeys = [...root.querySelectorAll('.ma-cargo')];
        const measure = (el, target) => {
          const animation = el
            .getAnimations()
            .find((a) => ['ma-collect', 'ma-payment'].includes(a.id));
          if (!animation || !target) return 9999;
          const end = animation.effect.getKeyframes().at(-1);
          const matrix = new DOMMatrix(end.transform);
          const expected = target.getBoundingClientRect();
          const base = el.offsetParent.getBoundingClientRect();
          return Math.hypot(
            base.left +
              (matrix.m41 + el.offsetWidth / 2) * zoom -
              expected.left -
              expected.width / 2,
            base.top +
              (matrix.m42 + el.offsetHeight / 2) * zoom -
              expected.top -
              expected.height / 2,
          );
        };
        const hand = root.querySelector('.ma-rack');
        const obscured = hand
          ? journeys.some((el) => {
              const r = el.getBoundingClientRect(),
                h = hand.getBoundingClientRect();
              return (
                r.x + r.width * 0.5 >= h.left &&
                r.y + r.height * 0.5 < h.bottom &&
                r.y > h.top
              );
            })
          : false;
        const errors = journeys.map((el, index) => {
          if (el.querySelector('.ma-print').dataset.work !== ids[index])
            return 9999;
          const slot = [
            ...target.querySelectorAll('.ma-gallery .ma-print'),
          ].find((n) => n.dataset.work === ids[index]);
          return measure(
            el,
            slot?.clientWidth
              ? slot
              : target.querySelector('.ma-ticket .ma-paddle'),
          );
        });
        const payment = amount
          ? [...root.querySelectorAll('.ma-coin')].map((el) =>
              measure(el, payee),
            )
          : [];
        const line = root.querySelector('.ma-deal');
        const bounds = line.getBoundingClientRect();
        const trigger = root.querySelector('.ma-hammer');
        const hit = trigger.getBoundingClientRect();
        return {
          errors,
          payment,
          obscured,
          wrap: line.scrollWidth > line.clientWidth + 1,
          inside:
            bounds.left >= 0 &&
            bounds.right <= innerWidth + 1 &&
            bounds.bottom <= innerHeight + 1,
          visible:
            hit.left >= 0 &&
            hit.right <= innerWidth + 1 &&
            hit.top >= 0 &&
            hit.bottom <= innerHeight + 1,
          bank: !!root.querySelector('[data-bank]'),
        };
      },
      {
        buyer: log.winner,
        seller: log.actor,
        amount: log.amount,
        ids: log.cards.map((c) => c.id),
      },
    );
    assert(
      metrics.errors.length === log.cards.length &&
        metrics.errors.every((n) => n < 2) &&
        metrics.payment.every((n) => n < 2) &&
        metrics.inside &&
        metrics.visible &&
        !metrics.wrap &&
        !metrics.obscured,
      JSON.stringify(metrics),
    );
    assert.equal(metrics.bank, !!log.amount && log.actor === log.winner);
    // Sample the actual composite. A frame backing painted on top of its
    // artwork can move to the correct slot and still be visibly blank.
    if (!hammer) {
      const png = await client.page.screenshot({
        animations: 'allow',
        type: 'png',
      });
      const shades = await client.frame.evaluate(async (source) => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + source;
        await image.decode();
        const scale = image.naturalWidth / innerWidth;
        return [...document.querySelectorAll('.ma-cargo .ma-print')].map(
          (print) => {
            const r = print.getBoundingClientRect();
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 20;
            const ctx = canvas.getContext('2d');
            const edge = Math.min(r.width, r.height) * 0.46 * scale;
            ctx.drawImage(
              image,
              (r.left + r.width / 2) * scale - edge / 2,
              (r.top + r.height / 2) * scale - edge / 2,
              edge,
              edge,
              0,
              0,
              20,
              20,
            );
            const rgba = ctx.getImageData(0, 0, 20, 20).data;
            const palette = new Set();
            for (let i = 0; i < rgba.length; i += 4)
              palette.add(
                ((rgba[i] >> 4) << 8) |
                  ((rgba[i + 1] >> 4) << 4) |
                  (rgba[i + 2] >> 4),
              );
            return palette.size;
          },
        );
      }, png.toString('base64'));
      assert(
        shades.length === log.cards.length && shades.every((n) => n > 7),
        'Blank painting in flight ' + JSON.stringify(shades),
      );
      metrics.shades = shades;
    }
    (env.report.transfers ??= []).push({ label, ...metrics });
  });
}

async function inspectDetail(client, env) {
  await board(client).locator('.ma-portals button[data-portal]').first().tap();
  const ledger = board(client).getByRole('dialog');
  const frame = ledger.locator('.ma-detail');
  for (let attempt = 0; attempt < 3; attempt++) {
    await button(ledger, '放大画作').tap();
    await ledger
      .locator('.ma-detail[data-zoom=true]')
      .waitFor({ timeout: 1800 });
    await frame.press('ArrowRight');
    const position = () =>
      frame.evaluate((el) => el.firstElementChild.style.transform);
    assert.match(await position(), /-10%/);
    const box = await frame.boundingBox();
    assert(box?.width > 100);
    const controls = await client.page.context().newCDPSession(client.page);
    try {
      for (const [type, dx] of [
        ['touchStart', 0.12],
        ['touchMove', 0.32],
        ['touchMove', 0.51],
        ['touchMove', 0.76],
        ['touchMove', 0.95],
        ['touchEnd', 0],
      ]) {
        // Finish panning before lifting the finger. A burst of CDP messages
        // in one frame can be interpreted as a fling instead of a drag.
        if (type === 'touchEnd') {
          await client.frame.waitForFunction(
            () =>
              document
                .querySelector('.ma-detail>div')
                ?.style.transform.includes('50%'),
            undefined,
            { timeout: 1800 },
          );
        }
        await controls.send('Input.dispatchTouchEvent', {
          type,
          touchPoints:
            type === 'touchEnd'
              ? []
              : [{ x: box.x + box.width * dx, y: box.y + box.height * 0.5 }],
        });
        if (type === 'touchMove')
          await frame.evaluate(
            () =>
              new Promise((done) =>
                requestAnimationFrame(() =>
                  requestAnimationFrame(() => done(true)),
                ),
              ),
          );
      }
    } finally {
      await controls.detach();
    }
    await client.frame.waitForFunction(
      () =>
        document
          .querySelector('.ma-detail>div')
          ?.style.transform.includes('50%'),
      undefined,
      { timeout: 1800 },
    );
    assert(
      await frame.evaluate((el) => {
        const window = el.getBoundingClientRect(),
          print = el.querySelector('.ma-print').getBoundingClientRect();
        return (
          Math.abs(window.left - print.left) < 1 &&
          Math.abs(print.width - 2 * window.width) < 1 &&
          getComputedStyle(el).overflow === 'hidden' &&
          getComputedStyle(el.querySelector('.ma-print')).overflow === 'hidden'
        );
      }),
    );
    if (attempt === 0)
      await client.capture('detail', () => ({ width: innerWidth }));
    await button(ledger, '看全图').tap();
    await ledger
      .locator('.ma-detail[data-zoom=false]')
      .waitFor({ timeout: 1800 });
    assert.equal(await position(), 'none');
    assert.equal(
      await button(ledger, '放大画作').getAttribute('aria-pressed'),
      'false',
    );
  }
  await button(ledger, '放大画作').press('Enter');
  await ledger.locator('.ma-detail[data-zoom=true]').waitFor({ timeout: 1800 });
  await button(ledger, '看全图').press('Space');
  await ledger
    .locator('.ma-detail[data-zoom=false]')
    .waitFor({ timeout: 1800 });
  await button(ledger, '关闭').tap();
  await ledger.waitFor({ state: 'detached' });
  env.report.inspection = true;
}

await verifyTable('modern-art', async (env) => {
  const names = ['伊宁', '贝林', '怀青', '晓光', '晨星'];
  await withTable(
    env,
    { surface: 'flat', game, scene: 'formal-salon', seed: 19, names },
    async ({ committed, open, tokens, view, host }) => {
      const g = () => host().gameView;
      const phoneToken = tokens.find((token) => view(token).actions.length);
      assert(phoneToken);
      const admin = await open('host', undefined, { surface: 'spatial' });
      const phone = await open('phone', phoneToken);
      await phone.page.setViewportSize({ width: 568, height: 320 });
      const clients = new Map([[phoneToken, phone]]);
      for (const token of tokens) {
        if (token !== phoneToken)
          clients.set(token, await open('desktop', token));
      }

      await board(admin).locator('.ma-room[data-mode="sculpted"]').waitFor();
      await board(phone)
        .locator('.ma-hall:has(.ma-room[data-mode="painted"])')
        .waitFor();
      assert(
        await board(phone).locator('.ma-room[data-mode="painted"]').isHidden(),
      );
      assert.equal(await button(board(admin), '手牌').count(), 0);
      assert.equal(
        await board(admin).locator('.ma-rack, .ma-bank .ma-value').count(),
        0,
      );

      const entrances = new Set();
      env.report.sounds = [];
      const clips = {
        open: 'auction-open-v2',
        once: 'auction-once-v2',
        sealed: 'auction-sealed-v2',
        fixed: 'auction-fixed-v2',
        double: 'double-open-v2',
      };
      const sounds = await listenForClips(
        admin,
        'modern-art',
        Object.values(clips),
        env.report,
      );
      let joined = false;
      const quiet = Array.from(clients.values()).find((c) => c !== phone);
      for (const c of [admin, phone]) {
        await c.page.emulateMedia({ reducedMotion: 'no-preference' });
        await c.frame.locator('.ma-salon[data-still="false"]').waitFor();
      }
      const modes = new Set();
      const photographed = new Set();
      const rounds = [];
      const sealedDraft = new Map();
      let steps = 0;
      let pairedSales = 0;
      let sealedSales = 0;
      let shortScreenOffer = false;
      while (steps < 500) {
        const table = g();
        assert.equal(table.self, null);
        if (table.roundResult) {
          await admin.sync();
          const saved = committed();
          await checkResult(admin, table, saved);
          if (table.round === 1 || table.phase === 'ended') {
            await phone.sync();
            await checkResult(phone, table, saved);
          }
          rounds.push(table.round);
          if (table.phase === 'ended') break;
          await admin.commit(
            button(board(admin), `开始第 ${table.round + 1} 轮`),
          );
          assert.equal(g().phase, 'offer');
          continue;
        }

        const actor = tokens.find((token) => view(token).actions.length);
        assert(actor);
        const { actions, gameView } = view(actor);
        const client = clients.get(actor);
        const { auction } = table;
        if (auction) modes.add(auction.kind);
        const candidate =
          actions.find((a) => a.type === 'add-double') ??
          actions.find((a) => a.type === 'set-price' && a.amount === 12) ??
          actions.find(
            (a) =>
              a.type === 'sealed-bid' && a.amount === tokens.indexOf(actor) + 4,
          ) ??
          actions.find(
            (a) => a.type === 'bid' && !auction.currentBid && a.amount === 9,
          ) ??
          actions.find((a) => a.type === 'pass') ??
          actions[0];
        assert(candidate);
        const unchanged = admin.checkpoint();
        await chooseAction(
          client,
          admin,
          candidate,
          gameView.self,
          auction,
          async (control) => {
            const label = auction?.kind ?? 'preview';
            if (!photographed.has(label)) {
              photographed.add(label);
              await client.capture('auction-' + label, () => [
                innerWidth,
                innerHeight,
              ]);
            }
            assert.deepEqual(
              admin.checkpoint(),
              unchanged,
              'Preview submitted an action',
            );
            if (
              client === phone &&
              candidate.type === 'offer' &&
              !shortScreenOffer
            ) {
              const measured = await control.evaluate((el) => {
                const { left, right, top, bottom } = el.getBoundingClientRect();
                const { innerWidth, innerHeight, document } =
                  el.ownerDocument.defaultView;
                return (
                  left >= 0 &&
                  right <= innerWidth + 1 &&
                  top >= 0 &&
                  bottom <= innerHeight + 1 &&
                  document.documentElement.scrollWidth <= innerWidth + 1
                );
              });
              assert(measured, 'Short-screen offer confirmation is clipped');
              shortScreenOffer = true;
              await withBlockedSave(env, 'formal-salon', async () => {
                await control.tap();
                await board(client).locator('.ma-failure').waitFor();
                assert.equal(host().revision, unchanged.revision);
                for (const c of [phone, admin])
                  assert.equal(
                    await board(c).locator('.ma-entrance').count(),
                    0,
                  );
              });
            }
            if (candidate.type === 'sealed-bid') {
              assert.equal(gameView.self.sealedBid, null);
              assert(!('sealedBids' in auction));
              assert.equal(auction.currentBid, 0);
              assert.equal(auction.highBidder, null);
              assert.equal(table.latest.sealedBids, null);
              assert.equal(table.latest.amount, null);
              assert.equal(
                await board(admin)
                  .locator('.ma-personal, .ma-revealed')
                  .count(),
                0,
              );
            }
          },
        );
        steps++;

        const after = g();
        const last = after.latest;
        const kind = after.auction?.kind;
        const receipt =
          last?.verb === 'sale'
            ? last.cards.length === 2
              ? 'pair'
              : 'single'
            : last?.verb === 'round-result'
              ? 'tally'
              : null;
        if (receipt && !photographed.has(receipt)) {
          photographed.add(receipt);
          if (receipt === 'tally') {
            const ranks = await watchMotion(
              admin,
              '.ma-ranks [data-rank] .ma-rate',
              ['ma-rank', 'ma-payment'],
              237,
              '.ma-salon',
              host().revision,
            );
            await ranks(env, 'ranking', host().revision, ({ animated }) =>
              assert.equal(animated.filter((k) => k === 'ma-rank').length, 3),
            );
            assert.equal(
              await board(admin).locator('.ma-strike,.ma-cargo').count(),
              0,
            );
          } else {
            await Promise.all([
              inspectSale(
                env,
                admin,
                receipt,
                last,
                host().revision,
                receipt === 'single',
              ),
              inspectSale(env, phone, receipt, last, host().revision),
            ]);
            await quiet.sync();
            assert.equal(
              await board(quiet).locator('.ma-strike,.ma-cargo').count(),
              0,
            );
          }
          for (const c of [admin, phone]) {
            await c.sync();
            await c.capture(receipt, () => ({ height: innerHeight }));
          }
          if (receipt === 'single') {
            const before = host().revision;
            await inspectDetail(phone, env);
            assert.equal(host().revision, before);
          }
        }
        if (
          last?.verb === 'sale' &&
          last.amount &&
          last.actor !== last.winner &&
          !photographed.has('seller')
        ) {
          photographed.add('seller');
          await inspectSale(env, admin, 'seller', last, host().revision);
        }
        if (kind && (last?.verb === 'offer' || last?.verb === 'double-add')) {
          if (!entrances.has(kind)) {
            entrances.add(kind);
            await Promise.all(
              [admin, phone].map((c) =>
                captureEntrance(env, c, kind, host().revision),
              ),
            );
            await sounds.check(host().revision, [clips[kind]]);
            await quiet.sync();
            assert.equal(
              await board(quiet).locator('[data-auction-entrance]').count(),
              0,
            );
          }
          if (!joined && last.verb === 'double-add') {
            await board(admin)
              .locator('[data-auction-entrance="' + kind + '"]')
              .waitFor();
            assert.notEqual(kind, 'double');
            joined = true;
            await button(board(admin), '记录').click();
            const ledger = board(admin).getByRole('dialog', {
              name: '拍卖记录',
            });
            await ledger.waitFor();
            assert.equal(await board(admin).locator('.ma-entrance').count(), 0);
            await button(ledger, '关闭').click();
            await ledger.waitFor({ state: 'detached' });
          }
        } else if (steps < 6) {
          await admin.sync();
          assert.equal(
            await board(admin).locator('[data-auction-entrance]').count(),
            0,
          );
        }
        if (candidate.type === 'add-double' && after.auction) {
          assert.equal(after.auction.cards.length, 2);
          assert.equal(after.auction.seller, gameView.self.seatId);
          const pair = board(admin).locator(
            '.ma-portals[data-pair="true"] button[data-portal]',
          );
          await pair.last().waitFor();
          assert.equal(await pair.count(), 2);
        }
        if (last?.verb === 'sale' && auction?.cards.length === 2) pairedSales++;
        if (after.auction && client === phone) {
          const quote = after.artists.find(
            (a) => a.id === after.auction.cards[0].artistId,
          );
          await phone.sync();
          const label = board(phone).locator('.ma-label .ma-here');
          assert.equal(await label.count(), 1);
          assert(
            (await label.innerText()).includes(String(quote.currentValue)),
          );
        }
        if (candidate.type !== 'sealed-bid') continue;

        const id = gameView.self.seatId;
        sealedDraft.set(id, candidate.amount);
        if (after.auction?.id === auction.id) {
          assert.deepEqual(
            new Set(after.auction.submitted),
            new Set(sealedDraft.keys()),
          );
          for (const token of tokens) {
            const { self } = view(token).gameView;
            assert.equal(self.sealedBid, sealedDraft.get(self.seatId) ?? null);
          }
          await client.sync();
          const personal = board(client).locator('.ma-personal');
          await personal.waitFor();
          assert.equal(
            await personal.innerText(),
            candidate.amount ? '我的暗标 ' + candidate.amount : '我不投标',
          );
          const waiting = clients.get(
            tokens.find(
              (token) =>
                token !== actor && view(token).gameView.self.sealedBid === null,
            ),
          );
          assert(waiting);
          await waiting.sync();
          assert.equal(
            await board(waiting).locator('.ma-personal, .ma-revealed').count(),
            0,
          );
          assert.equal(
            await board(admin).locator('.ma-personal, .ma-revealed').count(),
            0,
          );
          assert.equal(
            await board(admin)
              .locator('.ma-letters [data-sealed="true"]')
              .count(),
            sealedDraft.size,
          );
        } else {
          assert.equal(last.verb, 'sale');
          assert.deepEqual(last.sealedBids, Object.fromEntries(sealedDraft));
          const revealed = board(admin).locator('.ma-revealed > [data-won]');
          await revealed.last().waitFor();
          assert.deepEqual(
            await revealed.evaluateAll((entries) =>
              entries.map((entry) => Number(entry.lastChild.textContent)),
            ),
            table.seatOrder.map((seat) => last.sealedBids[seat]),
          );
          const winner = board(admin).locator(
            '.ma-revealed > [data-won="true"]',
          );
          assert.equal(await winner.count(), 1);
          assert.match(
            await winner.innerText(),
            new RegExp(String(last.sealedBids[last.winner]) + '$'),
          );
          sealedDraft.clear();
          sealedSales++;
        }
      }

      assert.equal(g().phase, 'ended');
      assert.deepEqual(rounds, [1, 2, 3, 4]);
      assert.deepEqual([...modes].sort(), [
        'double',
        'fixed',
        'once',
        'open',
        'sealed',
      ]);
      assert(shortScreenOffer && pairedSales > 0 && sealedSales > 0);
      assert.deepEqual(entrances, modes);
      assert(joined);
      assert(
        photographed.has('single') &&
          photographed.has('pair') &&
          photographed.has('tally'),
      );
      assert(
        env.report.inspection &&
          env.report.transfers.length === 5 &&
          photographed.has('seller'),
      );

      await button(board(admin), '记录').click();
      const history = board(admin).getByRole('dialog', { name: '拍卖记录' });
      await history.waitFor();
      const listedSales = g().history.filter((entry) => entry.verb === 'sale');
      assert(listedSales.length > 0);
      const rows = history.locator('li[data-sale="true"] .ma-sale');
      assert.deepEqual(
        await rows.evaluateAll((entries) =>
          entries.map((entry) => entry.dataset.sale),
        ),
        listedSales.map((entry) => entry.id).reverse(),
      );
      await button(history, '关闭').click();
      await history.waitFor({ state: 'detached' });
      await phone.page.reload();
      await phone.sync();
      await checkResult(phone, g(), committed());
      await phone.capture('final-balance', () => ({ width: innerWidth }));
      const totals = await board(phone)
        .locator('.ma-receipts strong')
        .evaluateAll((nodes) =>
          nodes.map((el) => el.scrollWidth - el.clientWidth),
        );
      assert.ok(totals.length > 0 && totals.every((d) => d <= 1));
      assert.ok(
        await board(phone)
          .locator('.ma-receipts button[data-buyer]')
          .evaluateAll((rows) =>
            rows.every((row) => {
              const name = row
                .querySelector('.ma-name')
                .getBoundingClientRect();
              const status = row
                .querySelector('.ma-set + span')
                .getBoundingClientRect();
              const cash = row.querySelector('strong').getBoundingClientRect();
              return (
                name.right <= status.left + 1 &&
                status.bottom <= cash.top + 1 &&
                row.scrollWidth <= row.clientWidth + 1
              );
            }),
          ),
      );
      env.report.salon = {
        steps,
        rounds,
        modes: [...modes],
        pairedSales,
        sealedSales,
        shortScreenOffer,
      };
    },
  );
});
