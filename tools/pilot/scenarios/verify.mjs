// TABLEMAX_TASK_ID=<active ID> node --import tsx tools/pilot/scenarios/verify.mjs
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { createTestDirectory } from '../../test/fixtures/owned-directory.mjs';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import { createService } from '../../../apps/server/src/service.ts';
import { RandomSource } from '../../../packages/platform-core/src/random.ts';
import { assertWorkspaceRoot } from '../../shared/workspace-root.mjs';
import { pilotGame } from './index.mjs';

assertWorkspaceRoot();
const task =
  process.env.TABLEMAX_TASK_ID ??
  relative(resolve('tmp'), tmpdir()).split(sep)[0];
assert.ok(
  /^[a-z0-9-]+$/.test(task) && existsSync(resolve('tmp', task)),
  'Open a task before testing',
);
const scratch = resolve('tmp', task, 'decisions-study');
mkdirSync(scratch, { recursive: true });
const { path: work, release } = createTestDirectory('verify-', scratch);
process.once('exit', release);
process.env.TMP = process.env.TEMP = work;
const webDir = join(work, 'empty');
mkdirSync(webDir);
const pass = { type: 'pass' };
const bid = (disk) => ({ type: 'bid', disk });

async function table(id, mode, humans, run) {
  const game = pilotGame(id, mode);
  const config = {
    host: '127.0.0.1',
    port: 0,
    dataDir: join(work, id + '-' + mode),
    webDir,
    playMode: 'test',
  };
  if (mode === 'play') {
    const { initialize } = game.rules;
    game.rules.initialize = (ctx) =>
      initialize({ ...ctx, random: new RandomSource(45) });
  }
  let service = await createService(config, game);
  const tokens = [];
  const view = (i) =>
    service.room.view(i === undefined ? service.hostToken : tokens[i]);
  const send = async (i, command, rejection) => {
    const { instanceId, branch, revision } = view(i);
    const result = await service.room.command(
      i === undefined ? service.hostToken : tokens[i],
      {
        actionId: randomUUID(),
        instanceId,
        branch,
        revision,
        command,
      },
    );
    if (rejection) assert.equal(result.reason, rejection);
    else assert.ok(result.ok, result.reason);
  };
  const move = async (i, action, rejection) => {
    await send(
      i,
      { type: 'game', decisionId: view(i).decisionId, action },
      rejection,
    );
    for (let ticks = 0; service.room.botTask(); ticks++) {
      assert.ok(ticks < 150, 'Bot did not yield');
      await delay(20);
    }
    assert.equal(view().botError, null);
  };
  const restart = async () => {
    const before = view().gameView;
    await service.close();
    if (mode === 'choice')
      await assert.rejects(createService(config, pilotGame(id, 'play')), {
        reason: 'data-release-mismatch',
      });
    service = await createService(config, game);
    assert.deepEqual(view().gameView, before);
  };
  try {
    for (const name of ['夏至', '云帆', '青禾', '安娜'].slice(0, humans)) {
      tokens.push((await service.room.join(name)).token);
      await send(tokens.length - 1, { type: 'ready', ready: true });
    }
    while (view().seats.length < view().game.min)
      await send(undefined, {
        type: 'add-bot',
        name: '助手' + view().seats.length,
      });
    if (id === 'ra')
      await send(
        0,
        { type: 'set-game-setup', setup: { publicScoring: true } },
        'invalid-game-setup',
      );
    await send(0, { type: 'start' });
    assert.equal(view().gameView.pilot.finished, false);
    await run({ view, send, move, restart, config, room: service.room });
    assert.equal(view().status, 'ended');
    assert.equal(view().gameView.pilot.finished, true);
    assert.deepEqual(service.room.botTasks(), []);
    await restart();
    for (const i of [undefined, ...tokens.keys()]) {
      const { gameView: v, actions, decisionId, self } = view(i);
      assert.deepEqual(actions, []);
      assert.equal(decisionId, null);
      if (id === 'manila') {
        assert.equal(v.self?.seatId ?? null, self.seatId);
        assert.ok(!('previousVoyage' in v));
      } else {
        assert.equal(v.publicScoring, false);
        assert.ok(!('bag' in v || 'publicScores' in v));
        for (const p of v.players)
          assert.equal(!!p.private, p.seat === self.seatId);
      }
    }
    await send(0, { type: 'replay' });
    assert.equal(view().status, 'lobby');
    assert.equal(view().gameView, null);
    assert.equal(view(0).seats[0].ready, false);
    console.log(id, mode, 'OK');
  } finally {
    await service.close();
  }
}

async function rewind({ view, send }) {
  const rollback = { type: 'rollback', checkpointId: view().history[0].id };
  await send(0, rollback, 'unauthorized');
  await send(undefined, rollback);
  assert.ok(view().paused);
  await send(0, { type: 'resume' });
}

await table('manila', 'choice', 2, async (t) => {
  const { move, send, view, room, restart } = t;
  const events = [];
  room.subscribe((feedback) => events.push(...(feedback?.events ?? [])));
  for (const cargo of [null, 'silk']) {
    if (cargo) await rewind(t);
    assert.equal(view().gameView.phase, 'board');
    assert.equal(view().gameView.dice.length, 2);
    await move(0, { type: 'board', cargo });
    if (!cargo)
      assert.ok(
        events.some((e) => e.kind === 'manila-stay' && e.text.includes('留守')),
      );
    await move(0, pass);
    await move(1, pass);
    if (cargo) {
      await restart();
      assert.ok(view().paused);
      await send(undefined, { type: 'resume' });
    }
    await move(1, { type: 'pilot', moves: [] });
    if (!cargo)
      await move(0, {
        type: 'plunder',
        cargo: 'ginseng',
        destination: 'shipyard',
      });
    const v = view().gameView;
    assert.equal(v.phase, 'round-result');
    assert.equal(view().status, 'ended');
    assert.equal(
      v.result.finance.players[v.seatOrder[0]].closingCash,
      cargo ? 39 : 42,
    );
    assert.deepEqual(v.result.plundered, cargo ? [] : ['ginseng']);
    const advance = { type: 'lifecycle', action: { type: 'next-voyage' } };
    await send(1, advance, 'unauthorized');
    await send(cargo ? 0 : undefined, advance);
    assert.equal(view().gameView.voyage, 2);
    assert.equal(view().gameView.phase, 'auction');
    assert.deepEqual(view().gameView.pilot.lastVoyage, v.result);
    await send(0, advance, 'illegal-action');
  }
});

await table('manila', 'play', 3, async ({ view, move }) => {
  assert.equal(view().gameView.phase, 'auction');
  for (const i of [0, 1, 2]) await move(i, pass);
  await move(0, { type: 'skip-share' });
  await move(
    0,
    view(0).actions.find((a) => a.type === 'setup'),
  );
  // Each pass spends one worker opportunity, including the initial extra
  // placement in a three-player game.
  let opportunities = 0;
  while (view().gameView.phase === 'place') {
    const actor = [0, 1, 2].find((i) =>
      view(i).actions.some((a) => a.type === 'pass'),
    );
    assert.notEqual(actor, undefined);
    assert(++opportunities <= 12);
    await move(actor, pass);
  }
  assert.equal(opportunities, 12);
  const v = view().gameView;
  assert.equal(v.phase, 'round-result');
  assert.equal(v.result.dice.length, 3);
  assert.equal(v.result.port.length + v.result.shipyard.length, 3);
});

await table('ra', 'choice', 1, async (t) => {
  const { view, move, config, room } = t;
  assert.deepEqual(view(0).actions, [bid(3), bid(7), bid(12)]);
  await move(0, pass, 'illegal-action');
  const writer = new DatabaseSync(join(config.dataDir, 'room.sqlite'));
  const before = view().revision;
  let receipts = 0;
  room.subscribe((feedback) => {
    if (feedback) receipts++;
  });
  try {
    writer.exec(
      "CREATE TRIGGER reject_bid BEFORE UPDATE OF data ON saves BEGIN SELECT RAISE(ABORT,'simulated failure'); END",
    );
    await move(0, bid(3), 'save-or-action-failed');
    assert.equal(view().revision, before);
    assert.equal(view().gameView.lastAuction, null);
    assert.equal(receipts, 0);
    writer.exec('DROP TRIGGER reject_bid');
  } finally {
    writer.close();
  }
  await move(0, bid(3));
  const v = view(0).gameView;
  assert.equal(v.actor, v.players[1].seat);
  assert.equal(v.center, 3);
  assert.equal(v.lastAuction.received, 1);
  assert.deepEqual(v.players[0].private.spentDisks, [1]);
  assert.equal(v.players[0].held[0].id, 'nile-3');
  await rewind(t);
  assert.equal(view().gameView.center, 1);
  await move(0, bid(7));
  assert.equal(view().gameView.center, 7);
});

await table('ra', 'raise', 1, async ({ view, move }) => {
  assert.deepEqual(view(0).actions, [bid(9), bid(10), pass]);
  await move(0, bid(5), 'illegal-action');
  await move(0, pass);
  const v = view().gameView;
  assert.deepEqual(
    v.lastAuction.bids.map((b) => b.disk),
    [8, null, 13, null],
  );
  assert.equal(v.lastAuction.winner, v.players[1].seat);
  assert.equal(v.actor, v.players[3].seat);
});

// Exhaust all but one sun, then buy the full row with the remaining disk.
await table('ra', 'play', 2, async ({ view, move }) => {
  for (let step = 0; step < 40; step++) {
    const v = view().gameView;
    const seat = v.players.findIndex((p) => p.seat === v.actor);
    const { actions } = view(seat);
    const disks = v.players.flatMap((p) => p.disks).length;
    if (!disks) {
      assert.equal(v.epoch, 1);
      assert.equal(v.pending.tile.id, 'earthquake-2');
      assert.equal(actions.length, 3);
      await move(seat, actions[0]);
      break;
    }
    const pick = (type) => actions.find((a) => a.type === type);
    await move(
      seat,
      disks > 1
        ? (pick('invokeRa') ?? pick('pass') ?? actions[0])
        : (pick('draw') ??
            pick('invokeRa') ??
            (v.auction.cause === 'invokeFull' ? pick('bid') : pick('pass'))),
    );
  }
  const v = view(0).gameView;
  assert.equal(v.epoch, 2);
  assert.deepEqual(
    v.scenes.map((s) => s.kind),
    ['disaster', 'disaster', 'settlement'],
  );
  assert.equal(v.scenes[0].id, 'earthquake-2');
  assert.equal(v.scenes[1].id, 'drought-1');
  assert.deepEqual(v.scenes[1].discarded, ['nile-10']);
  assert.deepEqual(v.scenes[2].holdings[0].ids, [
    'astronomy-3',
    'pharaoh-9',
    'sphinx-1',
  ]);
  assert.deepEqual(
    v.players[0].held.map((t) => t.id),
    ['pharaoh-9', 'sphinx-1'],
  );
  assert.equal(v.players[0].private.scores.length, 1);
  assert.equal(v.actor, v.players.find((p) => p.disks.includes(9)).seat);
});
