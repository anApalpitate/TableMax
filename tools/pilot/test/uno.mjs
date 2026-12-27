import assert from 'node:assert/strict';
import { isDirectExecution } from '../../shared/workspace-root.mjs';
import { button, revision, saved, withScreens, rendered } from './table.mjs';

const u = (page, id) => page.locator('[data-u="' + id + '"]').first();
const group = (page) => page.locator('.u8-table');
async function buttonReady(page, id) {
  return u(page, id)
    .isEnabled({ timeout: 1000 })
    .catch(() => false);
}

/** A browser per seat. The strategy can only use the faces of the hand whose
 * controls are active. It is intentionally unrelated to the server opponents. */
export function playCards({
  humans = 3,
  still = true,
  step,
  limit = 2300,
} = {}) {
  return withScreens(
    { game: 'uno', humans, still },
    async ({ host, phones, all, mark }) => {
      const counts = {};
      const begin = Date.now();
      let rounds = 0,
        finished = false;
      const guard = async (phase) => {
        counts[phase] = (counts[phase] ?? 0) + 1;
        await step?.({ phase, n: counts[phase], host, phones, all });
      };
      await rendered(phones[0]);
      await rendered(host);
      assert.equal(await host.locator('[data-u=card]').count(), 0);
      for (let move = 0; move < limit && Date.now() - begin < 720000; move++) {
        const before = await revision(host);
        const data = await Promise.all(
          phones.map((p) =>
            p.evaluate(() => {
              const root = document.querySelector('.pilot-board');
              const raw = root.querySelector('.u8-table');
              const enabled = (id) =>
                !!raw.querySelector('[data-u="' + id + '"]:enabled');
              return {
                rev: root.dataset.revision,
                ready: root.dataset.ready === 'true',
                actor: root.dataset.myTurn === 'true',
                ended: root.dataset.status === 'ended',
                declare: enabled('declare'),
                next: enabled('next'),
                stage: raw.dataset.stage,
                response: enabled('accept'),
                wild: enabled('color-red'),
                pass: enabled('pass'),
                draw: enabled('draw'),
                card: !!raw.querySelector('[data-u=card][data-legal=true]'),
                legal: enabled('locate'),
              };
            }),
          ),
        );
        if (data.every((d) => d.ended)) {
          await guard('finished');
          finished = true;
          break;
        }
        if (!data.every((d) => d.rev === before && d.ready)) {
          await host.waitForTimeout(45);
          continue;
        }
        const index = data.findIndex((s) => s.declare);
        const which =
          index === -1
            ? data.findIndex(
                (s) => s.next || s.draw || s.response || s.pass || s.wild,
              )
            : index;
        if (which < 0) {
          if (humans === 1) {
            await host.waitForTimeout(120);
            continue;
          }
          assert.fail(
            'No legal control for an independent player ' +
              JSON.stringify(data),
          );
        }
        const p = phones[which],
          s = data[which];
        if (s.declare) {
          await guard('shout');
          await u(p, 'declare').tap();
        } else if (s.next) {
          await guard('newRound');
          rounds++;
          await u(p, 'next').tap();
        } else {
          if (!s.card && s.legal) {
            await u(p, 'locate').tap();
            s.card = true;
          }
          if (s.card || s.wild) {
            if (s.card) {
              await guard('play');
              await p.locator('[data-u=card][data-legal=true]').first().tap();
            }
            if (
              s.wild ||
              (await group(p).getAttribute('data-stage')) === 'dial'
            ) {
              await guard('colour');
              assert.equal(await revision(host), before);
              await u(
                p,
                'color-' + ['red', 'green', 'blue', 'yellow'][move % 4],
              ).tap();
            }
          } else if (s.response) {
            if (
              (await u(p, 'challenge').count()) &&
              (await buttonReady(p, 'challenge'))
            ) {
              await guard('challenge');
              await u(p, 'challenge').tap();
            } else {
              await guard('penalty');
              await u(p, 'accept').tap();
            }
          } else if (s.draw) {
            await guard('draw');
            await u(p, 'draw').tap();
          } else if (s.pass) {
            await guard('pass');
            await u(p, 'pass').tap();
          } else assert.fail('No action for ' + s.stage);
        }
        await saved(host, before);
        if (move % 100 === 99)
          console.log('turns', move + 1, 'rounds', rounds + 1);
      }
      assert.ok(finished);
      assert.ok(rounds > 0);
      for (const page of all) {
        await page.getByText(/赢得整场/).waitFor();
        const totals = await page
          .locator('.u8-receipts strong')
          .allTextContents();
        assert.ok(totals.some((n) => Number(n) >= 500));
      }
      mark('500');
      await u(phones[0], 'replay').tap();
      await button(phones[0], '准备').waitFor();
      return { rounds: rounds + 1, counts };
    },
  );
}
if (isDirectExecution(import.meta.url)) await playCards();
