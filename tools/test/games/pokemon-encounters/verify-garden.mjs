import { watchMotion } from '../../support/motion-check.mjs';
import assert from 'node:assert/strict';
import * as game from '../../../../games/pokemon-encounters/index.ts';
import {
  checkDraftRotation,
  verifyTable,
  withTable,
} from '../../support/source-table.mjs';
import { beginFrameSample } from '../../support/frame-sample.mjs';
import { paintedTable } from '../../support/table-scene.mjs';
import { beginPlaybackSample } from '../../support/playback-sample.mjs';
import { withBlockedSave } from '../../support/blocked-save.mjs';

// Measure only public artwork and geometry. Keep private card identities
// and command data out of screenshot metrics.
function layout(root) {
  const board = root.querySelector(
    'main.spatial-table[data-table-active] .pk-meadow',
  );
  const all = (selector) => [...board.querySelectorAll(selector)];
  const slots = all('.pk-field .pk-slot');
  const backs = all('.pk-field .pk-back');
  const faces = all('.pk-field .pk-front img.pk-animal');
  const cards = all('.pk-field .pk-tile');
  const first = backs.at(0)?.outerHTML;
  const rect = (node) => node.getBoundingClientRect();
  const frame = rect(board);
  const inside = (node) => {
    const b = rect(node);
    return (
      b.width > 0 &&
      b.height > 0 &&
      b.left >= frame.left - 0.5 &&
      b.right <= frame.right + 0.5 &&
      b.top >= frame.top - 0.5 &&
      b.bottom <= frame.bottom + 0.5
    );
  };
  const reachable = (button) => {
    const r = rect(button);
    const hit = button.ownerDocument.elementFromPoint(
      r.left + r.width / 2,
      r.top + r.height / 2,
    );
    return (
      inside(button) &&
      button.contains(hit) &&
      Math.min(r.width, r.height) >= 44
    );
  };
  return {
    role: board.dataset.role,
    surface: board.dataset.garden,
    revision: Number(board.dataset.revision),
    count: slots.length,
    backs: backs.length,
    // Card backs all bear the same Poké Ball mark. No image, face id,
    // numeric value or name can be present, even under the emblem.
    exposed: backs.filter((back) => {
      const tile = back.closest('.pk-slot');
      return (
        back.outerHTML !== first ||
        back.textContent.trim() !== '' ||
        !back.querySelector('.pk-emblem[aria-hidden="true"]') ||
        tile.querySelector(
          'img,image,title,desc,use,[data-category],[data-portrait],.pk-cardname,.pk-points',
        ) ||
        !/^(左上|上中|右上|左下|下中|右下) 暗牌$/.test(
          tile.getAttribute('aria-label'),
        ) ||
        tile.title !== tile.getAttribute('aria-label')
      );
    }).length,
    minTarget: Math.min(
      ...slots.map((el) => Math.min(rect(el).width, rect(el).height)),
    ),
    art: faces.map((img) => [
      Math.round(rect(img).width),
      Math.round(rect(img).height),
    ]),
    cropped: all('.pk-tile>img.pk-animal').filter((img) => {
      const art = rect(img),
        card = rect(img.parentElement);
      return (
        art.left < card.left - 0.5 ||
        art.top < card.top - 0.5 ||
        art.right > card.right + 0.5 ||
        art.bottom > card.bottom + 0.5
      );
    }).length,
    portraitCards: cards.filter((card) => {
      const b = rect(card);
      return b.width > 0 && b.width < b.height;
    }).length,
    hidden: slots.filter((s) => !inside(s)).length,
    // The selection cue belongs to the card, never a stitched frame around the hit area.
    segmentedEdges: all('.pk-slot,.pk-source,.pk-deck,.pk-tile').filter((el) =>
      [null, '::before', '::after'].some((part) => {
        const style = getComputedStyle(el, part);
        return /dashed|dotted/.test(
          style.borderStyle + ' ' + style.outlineStyle,
        );
      }),
    ).length,
    blocked: all(
      'button.pk-slot:enabled,.pk-action:enabled,.pk-source[data-legal="true"]:enabled',
    ).filter((b) => !reachable(b)).length,
    overflow: root.ownerDocument.documentElement.scrollWidth - innerWidth,
    motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    still: board.dataset.still === 'true',
    privatePeek: all(
      '.pk-hero[data-inspecting="true"],[aria-label^="本人私看"]',
    ).length,
  };
}
await verifyTable('pokemon-encounters', async (env) => {
  const scene = 'garden';
  await withTable(
    { ...env, matrix: true },
    {
      scene,
      game,
      seed: 784,
      names: ['杏子', '桃子', '青柠', '小栗', '向日葵', '橘子'],
    },
    async ({
      host,
      view,
      act,
      send,
      hostToken,
      open,
      tokens,
      committed,
      retryLast,
      submissions,
    }) => {
      const table = () => host().gameView;
      const current = tokens.find(
        (t) => view(t).self.seatId === table().turnSeat,
      );
      const next = tokens[(tokens.indexOf(current) + 1) % tokens.length];
      assert(current && next && current !== next);
      assert.deepEqual(host().self, { role: 'host', seatId: null });
      const firstSeat = view(current).self.seatId,
        nextSeat = view(next).self.seatId;
      assert.equal(firstSeat, table().turnSeat);
      assert.equal(
        nextSeat,
        table().seatOrder[
          (table().seatOrder.indexOf(firstSeat) + 1) % tokens.length
        ],
      );
      const ready = (role, token) =>
        paintedTable(env.report, open, role, token, '.pk-meadow');
      const phone = await ready('phone', current),
        desk = await ready('desktop', next),
        admin = await ready('host');
      const clients = [admin, desk, phone];
      const sync = async () => {
        await Promise.all(clients.map((c) => c.sync()));
        for (const client of clients) {
          await client.frame
            .locator(
              '.pk-meadow[data-garden="valley"][data-revision="' +
                host().revision +
                '"]',
            )
            .waitFor();
        }
      };
      const snap = async (c, label) => {
        // During pk-land, rotateX temporarily foreshortens the two arriving faces.
        // Measure the final drawn card after its real animation has finished.
        await c.frame
          .locator('.pk-field .pk-tile')
          .evaluateAll(async (tiles) => {
            await Promise.allSettled(
              tiles.flatMap((tile) =>
                tile
                  .getAnimations()
                  .filter((a) =>
                    ['pk-land', 'pk-dock'].includes(a.animationName),
                  )
                  .map((a) => a.finished),
              ),
            );
          });
        const m = await c.capture(label, layout);
        assert.equal(m.role, c === admin ? 'host' : 'player');
        assert.equal(m.surface, 'valley');
        assert.equal(m.revision, host().revision);
        assert.equal(m.exposed, 0);
        assert.equal(
          await c.frame
            .locator('.pk-slot:has(.pk-back) + .pk-ability-mark')
            .count(),
          0,
        );
        assert.equal(m.privatePeek, 0);
        assert.equal(m.hidden, 0);
        assert.equal(m.segmentedEdges, 0, label + ' card edge');
        assert.equal(m.blocked, 0, label + ' input obstructed');
        assert.equal(m.motion, c !== admin);
        assert.equal(m.still, m.motion);
        assert.ok(m.overflow <= 1);
        assert.equal(m.count, c === admin ? 36 : 6);
        assert.equal(m.portraitCards, m.count);
        assert.equal(m.cropped, 0, label + ' art outside card');
        if (c !== admin) assert(m.minTarget >= 44);
        const seats =
          c === admin ? table().seatOrder : [c === desk ? nextSeat : firstSeat];
        const projection = seats.flatMap((id) => table().boards[id]);
        const exposed = projection.filter((s) => s.faceUp);
        assert.equal(m.backs, projection.length - exposed.length);
        assert.equal(m.art.length, exposed.length);
        assert(m.art.every(([w, h]) => w > 0 && h > 0));
        const artwork = await c.frame
          .locator('.pk-field .pk-slot')
          .evaluateAll((nodes) =>
            nodes.map((n) => n.querySelector('img')?.dataset.portrait ?? null),
          );
        assert.deepEqual(
          artwork,
          projection.map((s) => s.card?.categoryId ?? null),
        );
      };
      const slot = (c, n) =>
        c.frame.locator('button.pk-slot[data-spot="' + n + '"]');
      const place = (c, n) => c.frame.locator('.pk-field .pk-slot').nth(n);
      const confirm = (c) => c.frame.locator('.pk-controls button.pk-primary');
      const noConfirm = async (c) => assert.equal(await confirm(c).count(), 0);
      const privateChoice = async (c) => {
        for (const other of clients.filter((other) => other !== c)) {
          assert.equal(
            await other.frame
              .locator(
                '.pk-picked,.pk-slot[aria-pressed=true],.pk-controls .pk-primary,.pk-carry',
              )
              .count(),
            0,
          );
        }
      };
      const verifyCovered = () => {
        const projection = table();
        assert(Array.isArray(projection.discard));
        assert.equal(projection.discard.length, projection.discardCount);
        assert(projection.peek === null);
        assert.deepEqual(host().actions, []);
        for (const token of tokens) {
          const personal = view(token).gameView;
          assert.equal(personal.discard, null);
          assert(personal.peek === null);
          assert(
            JSON.stringify(personal.boards) ===
              JSON.stringify(projection.boards),
          );
          for (const slot of Object.values(personal.boards).flat()) {
            assert(!Object.hasOwn(slot, 'instanceId'));
            if (!slot.faceUp) assert(slot.card === null);
          }
        }
      };
      const save = async (c, b) => {
        const rev = host().revision;
        await c.commit(b);
        await sync();
        assert.equal(host().revision, rev + 1);
      };
      await admin.page.emulateMedia({ reducedMotion: 'no-preference' });
      await admin.frame.locator('.pk-meadow[data-still="false"]').waitFor();
      verifyCovered();
      await sync();
      assert.equal(await admin.frame.locator('button.pk-slot').count(), 0);
      assert.equal(await phone.frame.locator('button.pk-slot').count(), 6);
      assert.equal(await desk.frame.locator('button.pk-slot').count(), 6);
      const whole = (c) => c.frame.locator('[data-pk-view="whole"]');
      const toggleAuto = async (enabled) => {
        await phone.frame
          .getByRole('button', { name: '设置', exact: true })
          .tap();
        const tools = phone.frame.locator('dialog.table-menu[open]');
        const settings = tools;
        await settings.getByRole('button', { name: '游戏', exact: true }).tap();
        const option = settings.getByRole('switch', { name: '自动切换视角' });
        assert.equal(
          await option.getAttribute('aria-checked'),
          String(!enabled),
        );
        await option.tap();
        assert.equal(
          await option.getAttribute('aria-checked'),
          String(enabled),
        );
        await tools
          .getByRole('button', { name: '关闭面板', exact: true })
          .tap();
      };
      const position = await admin.frame
        .locator('.pk-hero[data-pawn=figure]')
        .evaluate((el) => {
          const face = el
            .querySelector('.pk-standee img')
            .getBoundingClientRect();
          const shade = el.querySelector('.pk-shadow').getBoundingClientRect();
          const label = el
            .querySelector('.pk-hero-name')
            .getBoundingClientRect();
          return {
            contact: Math.abs(
              face.top + face.height * 0.977 - shade.top - shade.height * 0.47,
            ),
            label: label.top - face.bottom,
            ratio: face.width / face.height,
          };
        });
      assert(
        position.contact < 2 &&
          Math.abs(position.ratio - 1) < 0.02 &&
          position.label > -5,
        JSON.stringify(position),
      );
      const stage = admin.frame.locator('.pk-hero[data-pawn=figure]');
      assert.equal(await stage.locator('button').count(), 0);
      assert.equal(await stage.locator('.pk-standee img').isVisible(), false);
      assert.equal(
        await admin.frame
          .locator('[data-garden=valley][data-miniature=true]')
          .count(),
        1,
      );
      await stage.click();
      assert.equal(await admin.frame.locator('dialog[open]').count(), 0);
      assert.equal(await admin.frame.locator('button.pk-seat').count(), 0);
      await admin.capture('miniature', () => [innerWidth, innerHeight]);
      const earlier = submissions();
      await phone.frame
        .getByRole('button', { name: '全桌场地', exact: true })
        .tap();
      const browse = whole(phone);
      await browse.getByRole('button', { name: '轮到你，返回操作' }).waitFor();
      const watchedName = view(next).seats.find(
        (seat) => seat.id === nextSeat,
      ).name;
      await browse
        .getByRole('button', {
          name: '查看' + watchedName + '的公开场地',
          exact: true,
        })
        .tap();
      const other = browse.getByRole('article', {
        name: watchedName + '的公开场地',
      });
      assert.equal(await other.locator('.pk-back').count(), 6);
      const recordButton = browse.getByRole('button', {
        name: '记录',
        exact: true,
      });
      await phone.page.setViewportSize({ width: 568, height: 320 });
      for (const btn of await browse.locator('header button').all()) {
        const rect = await btn.boundingBox();
        assert(rect.width >= 44 && rect.height >= 44);
        await btn.tap({ trial: true });
      }
      await recordButton.tap();
      const journal = phone.frame.getByRole('dialog', { name: '野外手册' });
      await journal
        .getByRole('button', { name: '记录', exact: true, pressed: true })
        .waitFor();
      await journal.getByRole('button', { name: '关闭手册' }).tap();
      await other.waitFor();
      await phone.page.setViewportSize({ width: 844, height: 390 });
      await browse.getByRole('button', { name: '设置' }).tap();
      await phone.frame.getByRole('button', { name: '关闭面板' }).tap();

      await other.waitFor();
      await recordButton.tap();
      await journal.getByRole('button', { name: '图鉴', exact: true }).tap();
      const ability = journal.getByRole('button', {
        name: '能力牌',
        exact: true,
      });
      await ability.tap();
      await ability.focus();
      const scroll = journal.locator('.pk-pages');
      const y = await scroll.evaluate((e) => {
        e.scrollTop = 78;
        return e.scrollTop;
      });
      assert(y > 0);
      await slot(desk, 1).click();
      await save(desk, confirm(desk));
      assert(await journal.isVisible());
      assert.equal(await ability.getAttribute('aria-pressed'), 'true');
      assert(await ability.evaluate((e) => e === document.activeElement));
      assert.equal(await scroll.evaluate((e) => e.scrollTop), y);
      await phone.capture('reading-through-turn', () => [
        innerWidth,
        innerHeight,
      ]);
      await journal.getByRole('button', { name: '关闭手册' }).tap();
      assert.equal(submissions(), earlier + 1);
      assert.equal(await other.locator('.pk-back').count(), 5);
      assert.equal(await other.locator('.pk-front').count(), 1);
      assert.equal(
        await browse.locator('.pk-primary,.pk-carry,[data-inspecting]').count(),
        0,
      );
      await browse.getByRole('button', { name: '轮到你，返回操作' }).tap();
      await browse.waitFor({ state: 'detached' });
      await toggleAuto(true);
      const submitted = submissions();
      const before = committed();
      await slot(phone, 1).tap();
      await phone.frame
        .getByRole('button', { name: '取消', exact: true })
        .tap();
      await noConfirm(phone);
      assert.deepEqual(committed(), before);
      assert.equal(submissions(), submitted);
      await slot(phone, 1).tap();
      await save(phone, confirm(phone));
      await whole(phone)
        .getByRole('button', { name: '返回个人视角' })
        .waitFor();
      await recordButton.tap();
      await journal.getByRole('button', { name: '图鉴', exact: true }).tap();
      await ability.tap();
      for (const t of tokens)
        if (t !== current && t !== next)
          await act(t, { type: 'initial-flip', slot: 1 });
      await sync();
      await whole(phone).waitFor({ state: 'detached' });
      assert(await journal.isVisible());
      assert.equal(await ability.getAttribute('aria-pressed'), 'true');
      await phone.page.keyboard.press('Escape');
      await journal.waitFor({ state: 'detached' });
      await toggleAuto(false);
      assert.equal(table().phase, 'draw');
      assert.equal(table().deckCount, 19);
      for (const c of clients) await snap(c, 'draw');
      // Use the real menu, including a user gesture on the display before
      // the first measured media request. Selection never changes the room.
      const menu = admin.frame.locator('dialog.table-menu[open]');
      const openMenu = () =>
        admin.frame.getByRole('button', { name: '设置', exact: true }).click();
      const idle = submissions();
      await openMenu();
      await menu
        .getByRole('switch', { name: '声音', exact: true, checked: true })
        .waitFor();
      await menu.getByRole('button', { name: '关闭面板', exact: true }).click();
      await menu.waitFor({ state: 'detached' });
      assert.equal(submissions(), idle);
      const samples = await Promise.all(clients.map(beginFrameSample));
      const hear = await beginPlaybackSample(admin);
      const receipts = await admin.frame
        .locator('.pk-meadow')
        .evaluateHandle((board) => {
          const revisions = [];
          const observer = new MutationObserver((entries) => {
            for (const entry of entries)
              for (const node of entry.addedNodes)
                if (
                  node instanceof HTMLElement &&
                  node.matches(
                    '.pk-flights:is([data-verb=replace],[data-verb=swap])',
                  ) &&
                  node.querySelector('.pk-arc[data-path=move]')
                )
                  revisions.push(Number(board.dataset.revision));
          });
          observer.observe(board, { childList: true, subtree: true });
          return (stop = false) => {
            if (stop) observer.disconnect();
            return revisions;
          };
        });
      const deck = (c) => c.frame.getByRole('button', { name: /^从牌库取牌/ });
      verifyCovered();
      assert.equal(await deck(admin).count(), 0);
      assert.equal(await deck(desk).count(), 0);
      assert.equal(
        await phone.frame.locator('.pk-source[data-legal=true]').count(),
        2,
      );
      await save(phone, deck(phone));
      assert.equal(table().held.categoryId, 'special-snorlax');
      // Drawing and replacing are distinct saved revisions. The drawn
      // card must retire before probing a rejected replacement.
      await admin.frame
        .locator('.pk-flights[data-verb=draw]')
        .waitFor({ state: 'detached', timeout: 850 });
      await snap(admin, 'taken');
      await snap(phone, 'taken');
      await slot(phone, 4).tap();
      await snap(phone, 'choice');
      const picked = slot(phone, 4);
      assert.equal(await picked.getAttribute('aria-pressed'), 'true');
      assert(await picked.locator('.pk-picked').isVisible());
      assert(
        await picked.evaluate(
          (el) =>
            el.querySelector('.pk-tile').getBoundingClientRect().top <
            el.getBoundingClientRect().top,
        ),
      );
      await privateChoice(phone);
      const basis = committed();
      const at = host().revision;
      const heard = await hear();
      await withBlockedSave(env, scene, async () => {
        const count = submissions();
        await confirm(phone).tap();
        await phone.frame.getByText(/操作未确认保存/).waitFor();
        await phone.frame
          .locator('.pk-alert')
          .filter({ hasText: '未能提交' })
          .waitFor();
        assert.equal(submissions(), count + 1);
        assert.equal(host().revision, at);
        assert.deepEqual(committed(), basis);
        assert.equal(await slot(phone, 4).getAttribute('aria-pressed'), 'true');
        await snap(phone, 'failure');
        assert.equal((await hear()).length, heard.length);
        assert.deepEqual(await receipts.evaluate((read) => read()), []);
        await privateChoice(phone);
        assert.equal(
          await admin.frame
            .locator('.pk-flights,.pk-slot[data-saved=true]')
            .count(),
          0,
        );
        assert(await confirm(phone).isEnabled());
      });
      const receiving = await watchMotion(
        admin,
        '.pk-flights[data-verb=replace] .pk-arc[data-path=move]',
        [
          'pk-cast',
          'pk-dock',
          'pk-turn-card',
          'pk-travelling-shadow',
          'pk-lift-card',
        ],
        231,
        '.pk-ground',
      );
      await save(phone, confirm(phone));
      await receiving(env, 'placement', host().revision, async () => {
        const routes = admin.frame.locator('.pk-flights .pk-arc');
        assert.equal(await routes.count(), 2);
        assert.equal(await routes.first().locator('.pk-back').count(), 1);
        assert.equal(
          await routes.first().locator('img,[data-portrait]').count(),
          0,
        );
        assert.equal(
          await routes.last().locator('img').getAttribute('data-portrait'),
          'special-snorlax',
        );
      });
      assert.equal(table().phase, 'snorlax-choice');
      await retryLast(current, { type: 'replace', slot: 4 });
      assert.equal(host().revision, at + 1);
      assert.deepEqual(await receipts.evaluate((read) => read()), [at + 1]);
      // Only the host receives the full discarded pile, others see the top.
      assert(table().discardCount > 1);
      const beforeJournal = submissions();
      const action = admin.frame.locator('.pk-controls [data-verb="replace"]');
      await action.waitFor();
      assert.equal(await action.locator('.pk-event-seat img').count(), 1);
      assert.equal(
        await action
          .locator('.pk-event-card img')
          .getAttribute('data-portrait'),
        'special-snorlax',
      );
      assert.match(await action.getAttribute('aria-label'), /卡比兽.*下中/);
      await admin.capture('after-replace', () => [innerWidth, innerHeight]);
      await desk.frame
        .getByRole('button', { name: '记录', exact: true })
        .click();
      const moves = desk.frame.locator('.pk-journal .pk-events');
      await moves.locator('[data-verb=replace]').waitFor();
      await desk.capture('steps', () => [innerWidth, innerHeight]);
      await desk.frame.getByRole('button', { name: '关闭手册' }).click();
      for (const c of clients) {
        const click = (button) => (c === phone ? button.tap() : button.click());
        await click(
          c.frame.getByRole('button', { name: '全桌场地', exact: true }),
        );
        const journal = c.frame.locator('.pk-journal');
        await click(
          (c === admin ? journal : whole(c)).getByRole('button', {
            name: '牌堆',
            exact: true,
          }),
        );
        const cards = await journal
          .locator('.pk-album img')
          .evaluateAll((nodes) => nodes.map((n) => n.dataset.portrait));
        const expected =
          c === admin
            ? table().discard.slice().reverse()
            : [table().discardTop];
        assert.deepEqual(
          cards,
          expected.map((face) => face.categoryId),
        );
        await click(
          journal.getByRole('button', { name: '关闭手册', exact: true }),
        );
        if (c !== admin) {
          await whole(c).waitFor();
          await click(whole(c).locator('.pk-whole-return'));
          await whole(c).waitFor({ state: 'detached' });
        }
      }
      assert.equal(submissions(), beforeJournal);
      await slot(phone, 4).tap();
      await snap(phone, 'first');
      await noConfirm(phone);
      await slot(phone, 1).tap();
      const pair = () =>
        phone.frame
          .locator('button.pk-slot[aria-pressed=true]')
          .evaluateAll((nodes) =>
            nodes.map((node) => [
              Number(node.dataset.spot),
              node.querySelector('.pk-picked')?.textContent,
            ]),
          );
      const expected = [
        [1, '2'],
        [4, '1'],
      ];
      assert.deepEqual(await pair(), expected);
      await slot(phone, 1).tap();
      await noConfirm(phone);
      assert.deepEqual(await pair(), [[4, '1']]);
      await slot(phone, 1).tap();
      await snap(phone, 'pair');
      await privateChoice(phone);
      // The order is stamped on the physical tiles themselves. The confirm
      // button must name these same two positions in that order.
      const checkPair = async () => {
        assert.deepEqual(await pair(), expected);
        assert.equal(await confirm(phone).innerText(), '下中 ⇄ 上中');
        assert(await confirm(phone).isEnabled());
        const marks = await phone.frame
          .locator('.pk-slot .pk-picked')
          .evaluateAll((nodes) =>
            nodes.map((node) => {
              const r = node.getBoundingClientRect(),
                tile = node.closest('button').getBoundingClientRect();
              const x = r.x + r.width * 0.5,
                y = r.y + r.height * 0.5;
              return (
                r.width > 0 &&
                r.height > 0 &&
                x >= tile.left &&
                x <= tile.right &&
                y >= tile.top &&
                y <= tile.bottom &&
                !node.querySelector('image,img')
              );
            }),
          );
        assert.deepEqual(marks, [true, true]);
      };
      await checkPair();
      const unsent = submissions();
      await slot(phone, 1).focus();
      await checkDraftRotation(env, scene, phone, submissions, pair);
      await phone.frame
        .locator('button.pk-slot[data-spot="1"]:focus')
        .waitFor();
      for (const [width, height] of [
        [568, 320],
        [660, 390],
        [740, 360],
        [844, 390],
      ]) {
        await phone.page.setViewportSize({ width, height });
        await snap(phone, 'pair-' + width + 'x' + height);
        await checkPair();
      }
      assert.equal(submissions(), unsent);
      await privateChoice(phone);
      const a = committed().boards[table().turnSeat];
      const crossing = await watchMotion(
        admin,
        '.pk-flights[data-verb=swap] .pk-arc',
        ['pk-cast', 'pk-dock', 'pk-travelling-shadow', 'pk-lift-card'],
        222,
        '.pk-ground',
      );
      await save(phone, confirm(phone));
      await crossing(env, 'crossing', host().revision, async () => {
        const positions = await admin.frame
          .locator('.pk-flights .pk-arc')
          .evaluateAll((nodes) =>
            nodes.map((el) => {
              const box = el.getBoundingClientRect();
              return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
            }),
          );
        assert.equal(positions.length, 2);
        assert(
          Math.hypot(
            positions[0].x - positions[1].x,
            positions[0].y - positions[1].y,
          ) > 48,
        );
        assert.equal(
          await phone.frame.locator('.pk-flights').count(),
          0,
          'Reduced motion',
        );
      });
      const b = committed().boards[view(current).self.seatId];
      assert.deepEqual(b[1], a[4]);
      assert.deepEqual(b[4], a[1]);
      assert.equal(table().turnSeat, view(next).self.seatId);
      await snap(admin, 'swapped');
      const swap = admin.frame.locator('.pk-controls [data-verb=swap]');
      assert.equal(
        await swap.locator('img[data-portrait=special-snorlax]').count(),
        1,
      );
      await admin.frame
        .getByRole('button', { name: '记录', exact: true })
        .click();
      await admin.frame
        .locator(
          '.pk-events [data-verb=swap] img[data-portrait=special-snorlax]',
        )
        .waitFor();
      await admin.capture('swap-record', () => [innerWidth, innerHeight]);
      await admin.frame.getByRole('button', { name: '关闭手册' }).click();
      await snap(phone, 'waiting');
      assert.deepEqual(await receipts.evaluate((read) => read(true)), [
        at + 1,
        at + 2,
      ]);
      await receipts.dispose();
      await phone.page.setViewportSize({ width: 568, height: 320 });
      await phone.measureScreen(() => true);
      const readOnly = phone.frame
        .locator('.pk-field .pk-slot:has(.pk-front) + .pk-ability-mark')
        .first();
      const beforeRead = submissions();
      assert(
        await readOnly.evaluate((el) => {
          const card = el.previousElementSibling.getBoundingClientRect();
          const badge = el.getBoundingClientRect();
          return (
            badge.width >= 44 &&
            badge.height >= 44 &&
            badge.bottom <= card.top + card.height / 2
          );
        }),
      );
      await readOnly.tap();
      // Native close removes [open] before the asynchronous close event
      // unmounts the dialog and its close button.
      const abilityTip = phone.frame.locator('dialog.pk-ability-tip');
      await abilityTip.waitFor();
      assert.match(await abilityTip.innerText(), /交换自己场地/);
      await phone.capture('short-tip', () => [innerWidth, innerHeight]);
      await abilityTip.getByRole('button', { name: '关闭能力说明' }).tap();
      await abilityTip.waitFor({ state: 'detached' });
      assert.equal(submissions(), beforeRead);
      assert.equal(
        await phone.frame.locator('.pk-picked,.pk-carry').count(),
        0,
      );
      assert.equal(await readOnly.getAttribute('aria-expanded'), 'false');
      await phone.page.setViewportSize({ width: 844, height: 390 });
      assert.deepEqual(
        await phone.frame
          .locator(
            '.pk-field button:not(.pk-ability-mark[aria-haspopup="dialog"]),.pk-controls button',
          )
          .evaluateAll((nodes) => nodes.map((el) => el.className)),
        [],
      );
      assert.equal(await deck(phone).count(), 0);
      assert.equal(await deck(desk).count(), 1);
      verifyCovered();
      await admin.page.waitForFunction(
        () =>
          window.tablePlayback?.length >= 3 &&
          window.tablePlayback.every((e) => e.result !== 'pending'),
      );
      env.report.playback = { beforeMute: await hear() };
      assert.deepEqual(
        env.report.playback.beforeMute.map(({ revision, volume, result }) => [
          revision,
          volume,
          result,
        ]),
        [
          [at, 0.45, 'started'],
          [at + 1, 0.32, 'started'],
          [at + 2, 0.45, 'started'],
        ],
      );
      await openMenu();
      await menu
        .getByRole('switch', { name: '声音', exact: true, checked: true })
        .click();
      await menu
        .getByRole('switch', { name: '声音', exact: true, checked: false })
        .waitFor();
      await admin.page.keyboard.press('Escape');
      await menu.waitFor({ state: 'detached' });
      const mutedAt = (await hear()).length;
      await save(desk, deck(desk));
      assert.equal(table().held.categoryId, 'special-charizard');
      await slot(desk, 0).click();
      await save(desk, confirm(desk));
      assert.equal(table().phase, 'charizard-choice');
      // The two exposed tiles are plain images without an action. All and
      // only authorized backs are reachable by pointer and keyboard.
      for (const i of [0, 1]) {
        assert.equal(await slot(desk, i).count(), 0);
        assert.equal(await place(desk, i).locator('.pk-front').count(), 1);
      }
      const choices = await desk.frame
        .locator('button.pk-slot:enabled')
        .evaluateAll((nodes) => nodes.map((n) => Number(n.dataset.spot)));
      assert.deepEqual(choices, [2, 3, 4, 5]);
      assert.deepEqual(
        choices,
        view(next)
          .actions.filter((a) => a.type === 'peek')
          .map((a) => a.slot),
      );
      const beforeShortcut = submissions();
      await slot(desk, 2).focus();
      for (const [key, i] of [
        ['ArrowDown', 5],
        ['ArrowLeft', 4],
        ['ArrowUp', 4], // slot 1 in this column is already exposed
        ['ArrowRight', 5],
        ['ArrowUp', 2],
        ['ArrowDown', 5],
      ]) {
        await desk.page.keyboard.press(key);
        assert(
          await slot(desk, i).evaluate(
            (el) =>
              el.ownerDocument.activeElement === el &&
              el.matches(':focus-visible') &&
              getComputedStyle(el).outlineStyle !== 'none' &&
              el.getAttribute('aria-pressed') === 'false',
          ),
          key +
            ' should visibly focus the authorized slot without selecting it: ' +
            i,
        );
      }
      await desk.page.keyboard.press('Enter');
      assert.equal(await slot(desk, 5).getAttribute('aria-pressed'), 'true');
      await desk.page.keyboard.press('Escape');
      await noConfirm(desk);
      assert.equal(
        await desk.frame.locator('dialog.table-menu[open]').count(),
        0,
      );
      await slot(desk, 5).click();
      await snap(desk, 'peek-target');
      await privateChoice(desk);
      assert.equal(await confirm(desk).innerText(), '私看右下');
      assert.equal(await place(desk, 5).locator('.pk-back').count(), 1);
      await slot(desk, 5).click();
      await noConfirm(desk);
      await slot(desk, 5).click();
      assert.equal(await slot(desk, 5).getAttribute('aria-pressed'), 'true');
      assert.equal(submissions(), beforeShortcut);
      const countAtResize = submissions(),
        heldRev = host().revision;
      for (const [width, height] of [
        [650, 900],
        [740, 360],
        [1280, 720],
      ]) {
        await desk.page.setViewportSize({ width, height });
        await desk.frame
          .locator('main[data-player-table="landscape"] .pk-meadow')
          .waitFor();
        const measured = await desk.measureScreen(layout);
        assert.equal(measured.exposed, 0);
        assert.equal(measured.blocked, 0);
        assert.equal(measured.privatePeek, 0);
        assert.equal(measured.hidden, 0);
        assert(measured.minTarget >= 44);
        const focus = await slot(desk, 5).evaluate(
          (el) => el.ownerDocument.activeElement === el,
        );
        assert(focus, 'Keyboard focus lost at ' + width + 'x' + height);
        assert.equal(await slot(desk, 5).getAttribute('aria-pressed'), 'true');
        assert.equal(submissions(), countAtResize);
        assert.equal(host().revision, heldRev);
      }
      env.report.focusRoundTrip = true;
      const prePeek = committed();
      const secret = (client) =>
        client.frame.locator('.pk-hero[data-inspecting=true]');
      const concealed = async () => {
        const peek = view(next).gameView.peek;
        assert(peek && peek.slot === 5);
        await secret(desk).waitFor();
        assert.equal(await secret(desk).count(), 1);
        const portrait = await secret(desk)
          .locator('.pk-standee img')
          .getAttribute('data-portrait');
        assert(portrait === peek.card.categoryId, 'Wrong private face');
        assert.equal(await place(desk, 5).locator('.pk-back').count(), 1);
        assert.equal(
          await place(desk, 5)
            .locator('img,[data-portrait],.pk-points')
            .count(),
          0,
        );
        assert(table().peek === null);
        for (const t of tokens)
          if (t !== next) assert(view(t).gameView.peek === null);
        for (const c of [admin, phone]) {
          assert.equal(await secret(c).count(), 0);
          assert.equal(
            await c.frame.locator('[aria-label^="本人私看"]').count(),
            0,
          );
          assert.equal(
            await c.frame
              .locator('.pk-standee img')
              .getAttribute('data-portrait'),
            'special-charizard',
          );
        }
        assert.deepEqual(table().events.at(-1).action.targets, [
          { seat: nextSeat, slots: [] },
        ]);
      };
      // Never capture the private card, including on automatic failure screenshots.
      try {
        await save(desk, confirm(desk));
        await concealed();
        await desk.page.setViewportSize({ width: 1920, height: 1080 });
        await concealed();
        env.report.desktopBeforeReload = await samples[1]();
        await desk.page.reload();
        await sync();
        await concealed();
        samples[1] = await beginFrameSample(desk);
        assert.equal(
          await desk.frame
            .locator(
              '.pk-flights,.pk-burst,.pk-slot[data-saved=true],.pk-picked',
            )
            .count(),
          0,
        );
        await desk.page.setViewportSize({ width: 1280, height: 720 });
        await save(
          desk,
          desk.frame.getByRole('button', { name: '看完收起', exact: true }),
        );
        await secret(desk).waitFor({ state: 'detached' });
        await admin.frame
          .getByRole('button', { name: '记录', exact: true })
          .click();
        for (const verb of ['peek', 'close-peek']) {
          const action = admin.frame
            .locator('.pk-events [data-verb="' + verb + '"]')
            .first();
          await action.waitFor();
          assert.equal(await action.locator('.pk-address').count(), 0);
          assert.equal(await action.locator('.pk-event-card img').count(), 1);
          assert.equal(
            await action
              .locator('.pk-event-card img')
              .getAttribute('data-portrait'),
            'special-charizard',
          );
          assert.doesNotMatch(
            await action.getAttribute('aria-label'),
            /右下|下中|左下|上中/,
          );
        }
        await admin.capture('public-peek-record', () => [
          innerWidth,
          innerHeight,
        ]);
        await admin.frame.getByRole('button', { name: '关闭手册' }).click();
        assert.equal(
          await desk.frame.locator('[aria-label^="本人私看"]').count(),
          0,
        );
        assert.equal(await place(desk, 5).locator('.pk-back').count(), 1);
        verifyCovered();
      } catch (error) {
        await desk.page.close();
        throw error;
      }
      const checkpoint = host().history.at(-2);
      assert(checkpoint);
      env.report.frames = await Promise.all(samples.map((f) => f()));
      await send(hostToken, { type: 'rollback', checkpointId: checkpoint.id });
      await sync();
      assert.deepEqual(committed(), prePeek);
      await desk.page.reload();
      await desk.sync();
      assert.equal(await secret(desk).count(), 0);
      assert.equal(
        await desk.frame
          .locator('.pk-picked,.pk-slot[aria-pressed=true]')
          .count(),
        0,
      );
      await desk.frame
        .locator('.pk-meadow[data-phase=charizard-choice][data-garden=valley]')
        .waitFor();
      verifyCovered();
      // Rollback pauses the room. Reconnecting another player must not
      // silently resume it or make unrevealed cards interactive.
      assert.equal(host().paused, true);
      assert.deepEqual(view(next).actions, []);
      assert.equal(
        await desk.frame.locator('.table-playfield[inert]').count(),
        1,
      );
      for (const spot of choices) {
        assert.equal(await place(desk, spot).locator('.pk-back').count(), 1);
        assert.equal(await slot(desk, spot).count(), 0);
      }
      assert.equal(
        await desk.frame.locator('button.pk-slot:enabled').count(),
        0,
      );
      await send(hostToken, { type: 'resume' });
      await sync();
      assert.equal(host().paused, false);
      assert.deepEqual(committed(), prePeek);
      verifyCovered();
      assert.deepEqual(
        await desk.frame
          .locator('button.pk-slot:enabled')
          .evaluateAll((nodes) =>
            nodes.map((node) => Number(node.dataset.spot)),
          ),
        choices,
      );
      assert.equal(
        await desk.frame.locator('button.pk-slot:enabled').count(),
        4,
      );
      assert.equal((await hear()).length, mutedAt);
      env.report.checks = {
        cancel: true,
        rejected: true,
        retained: true,
        dedup: true,
        swap: true,
        privatePeek: true,
        keyboard: true,
        liveTable: true,
        autoView: true,
        rollback: true,
        muted: true,
      };
    },
  );
  // Use an ordinary three-seat deal whose first draw starts a relay.
  await withTable(
    { ...env, matrix: true },
    { scene: 'relay', game, seed: 9, names: ['晚风', '茶茶', '山雀'] },
    async ({ open, host, tokens, act, view, submissions }) => {
      const board = () => host().gameView;
      const token = tokens.find(
        (t) => view(t).self.seatId === board().turnSeat,
      );
      const admin = await open('host', undefined, { surface: 'spatial' });
      const phone = await open('phone', token, { surface: 'flat' });
      await admin.frame.locator('.pk-meadow[data-garden=valley]').waitFor();
      await phone.page.setViewportSize({ width: 568, height: 320 });
      await admin.frame
        .getByRole('button', { name: '设置', exact: true })
        .click();
      await admin.frame
        .getByRole('button', { name: '关闭面板', exact: true })
        .click();
      await admin.frame.locator('.pk-meadow').evaluate(() => {
        const play = HTMLMediaElement.prototype.play;
        window.openingFlip = [];
        HTMLMediaElement.prototype.play = function () {
          const result = play.call(this);
          result.then(
            () => {
              if (!this.muted && !this.loop)
                window.openingFlip.push(Math.round(this.duration * 1000));
            },
            () => {},
          );
          return result;
        };
      });
      for (const [i, t] of tokens.entries()) {
        await act(t, { type: 'initial-flip', slot: 0 });
        if (!i)
          await admin.frame.waitForFunction(
            () => window.openingFlip.includes(380),
            undefined,
            { timeout: 5000 },
          );
      }
      await act(token, { type: 'draw', source: 'deck' });
      assert.equal(board().phase, 'zapdos-self');
      for (const c of [admin, phone]) {
        await c.sync();
        const marks = c.frame.locator('[data-verb=relay] .pk-event-seat img');
        await marks.first().waitFor();
        assert.equal(await marks.count(), c === admin ? 2 : 1);
        assert(
          await marks.evaluateAll((els) =>
            els.every((e) => e.complete && e.naturalWidth > 0),
          ),
        );
      }
      for (const c of [admin, phone]) {
        assert(
          await c.frame.locator('.pk-hero').evaluate((el) => {
            const art = el
              .querySelector('.pk-standee img')
              .getBoundingClientRect();
            const box = el.getBoundingClientRect();
            return art.bottom < box.bottom && art.width <= box.width + 1;
          }),
        );
      }
      await admin.capture('passing', () => [innerWidth, innerHeight]);
      const prev = submissions();
      await phone.frame.locator('.pk-standee').tap();
      assert.equal(await phone.frame.locator('.pk-journal').count(), 0);
      await phone.frame.locator('button.pk-slot[data-spot="1"]').tap();
      const receiver = phone.frame.locator('.pk-message .pk-event-seat');
      await receiver.waitFor();
      assert.equal(
        await receiver.getAttribute('aria-label'),
        host().seats.find(
          (s) =>
            s.id ===
            board().seatOrder[
              (board().seatOrder.indexOf(board().turnSeat) + 1) % 3
            ],
        ).name,
      );
      await phone.capture('recipient', () => [innerWidth, innerHeight]);
      assert.equal(submissions(), prev);
      await phone.commit(
        phone.frame.locator('.pk-controls button.pk-primary'),
        { observer: admin },
      );
      assert.equal(board().phase, 'zapdos-receive');
      const next = tokens.find((t) => view(t).actions.length);
      await act(next, { type: 'replace', slot: 1 });
      await admin.sync();
      await admin.frame.getByText(/接最后一棒/).waitFor();
      assert.equal(
        await admin.frame.locator('[data-verb=relay] .pk-event-seat').count(),
        1,
      );
    },
  );
});
