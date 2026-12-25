import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { localFile } from '../test/runner/evidence.mjs';
import { verifyTable, withTable } from '../test/support/source-table.mjs';
import { gameIds } from '../test/runner/scopes.mjs';

// Minimal live example: a normal registered game, a seeded legal deal,
// the same initial revision observed through three independent sessions.
// No state template, game identifier switch or direct component mounting.
export async function reviewOpening(gameId, options) {
  assert(gameIds.includes(gameId));
  const root = process.cwd();
  const entry = (path) => localFile(root, 'games/' + gameId + '/' + path);
  const module = JSON.parse(readFileSync(entry('game-module.json'), 'utf8'));
  assert(
    !module.internal && module.id === gameId && module.catalog.id === gameId,
  );
  const seats = Number(options.get('seats') ?? module.catalog.max);
  const seed = Number(options.get('seed') ?? 19);
  assert(
    Number.isSafeInteger(seats) &&
      seats >= module.catalog.min &&
      seats <= module.catalog.max,
    'Unsupported seat count',
  );
  assert(
    Number.isSafeInteger(seed) && seed > 0 && seed < 0x100000000,
    'Invalid deal seed',
  );
  const names = Array.from(
    { length: seats },
    (_, i) =>
      [
        '八个汉字测试玩家',
        'SixteenLetterABC',
        '云帆ArtStudio12',
        '小夏',
        '青荷',
        '萤火',
        '秋月',
        '白鹭',
        '青松',
        '夕照',
      ][i] ?? '同桌' + (i + 1),
  );
  const game = await import(pathToFileURL(entry('index.ts')).href);
  await verifyTable(gameId, async (env) => {
    await withTable(
      { ...env, matrix: true },
      { game, scene: 'start', seed, names },
      async ({
        host,
        open,
        send,
        hostToken,
        tokens,
        view,
        committed,
        submissions,
      }) => {
        if (host().paused) await send(hostToken, { type: 'resume' });
        const admin = await open('host'),
          desktop = await open('desktop', tokens[0]),
          phone = await open('phone', tokens[1]);
        const revision = host().revision,
          count = submissions();
        const before = committed();
        for (const client of [admin, desktop, phone]) {
          await client.frame
            .locator('.room-root main:not(.game-loading)')
            .first()
            .waitFor();
        }
        await admin.capture('opening', (root) => ({
          width: root.ownerDocument.defaultView.innerWidth,
        }));
        assert(!host().gameView.self);
        assert.notEqual(
          view(tokens[0]).self.seatId,
          view(tokens[1]).self.seatId,
        );
        assert.equal(host().revision, revision);
        assert.equal(submissions(), count);
        assert.deepEqual(committed(), before);
        env.report.opening = {
          seed,
          seats,
          revision,
          version: module.compatibility.rulesVersion,
          unchanged: true,
        };
      },
    );
  });
}
