import { beforeAll, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { GameRegistry, RoomCoordinator } from '@tablemax/platform-core';
import type {
  Save,
  SaveRepository,
} from '../../../packages/platform-core/src/model';
import type { Command } from '@tablemax/protocol';
import { rules, bot } from '../../../games/manila';
import { bot as previousBot } from '../../../games/manila/bot';
import type { ManilaView } from '../../../games/manila/rules/view';
import { WorkerBotExecutor } from './bot-executor';
import { SqliteSaveRepository } from './save-repository';
import { competitiveAuction } from '../../../games/manila/bot/test-fixtures';

let workerPath: string;
beforeAll(async () => {
  const root = resolve(process.env.TABLEMAX_TEST_TMP_ROOT ?? 'tmp');
  mkdirSync(root, { recursive: true });
  const output = mkdtempSync(join(root, 'manila-worker-'));
  mkdirSync(join(output, 'bots'));
  workerPath = join(output, 'bot-worker.cjs');
  const module = JSON.parse(
    readFileSync('games/manila/game-module.json', 'utf8'),
  );
  const strategyEntry: string = module.entries.bot;
  module.entries = {
    rules: 'games/manila.cjs',
    bot: 'bots/manila.cjs',
    web: 'web/manila.js',
  };
  writeFileSync(join(output, 'modules.json'), JSON.stringify([module]));
  await build({
    entryPoints: ['apps/server/src/bot-worker.ts'],
    outfile: workerPath,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    logLevel: 'silent',
  });
  await build({
    entryPoints: [strategyEntry],
    outfile: join(output, 'bots/manila.cjs'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    logLevel: 'silent',
  });
});
class MemoryRepository implements SaveRepository {
  value: Save | null = null;
  load() {
    return structuredClone(this.value);
  }
  save(value: Save) {
    this.value = structuredClone(value);
  }
}
async function fixture(count: number) {
  const room = new RoomCoordinator(
    rules,
    bot,
    new MemoryRepository(),
    undefined,
    'test',
  );
  const host = async (command: Command['command']) => {
    const v = room.view(room.hostToken);
    expect(
      (
        await room.command(room.hostToken, {
          actionId: crypto.randomUUID(),
          instanceId: v.instanceId,
          revision: v.revision,
          branch: v.branch,
          command,
        })
      ).ok,
    ).toBe(true);
  };
  for (let i = 0; i < count; i++) {
    await host({
      type: 'add-bot',
      name: `航商${i + 1}`,
      difficulty:
        count === 4 && i === 3 ? 'doubao' : i === 1 ? 'mischief' : 'default',
    });
  }
  await host({ type: 'start' });
  return { room, host };
}
for (const count of [3, 4, 5]) {
  it(`Manila ${count} seats mixed levels finish naturally in real 32MiB Workers through the platform save path`, async () => {
    const { room, host } = await fixture(count);
    const executor = new WorkerBotExecutor(workerPath);
    const phases = new Set<string>();
    let decisions = 0;
    while (room.view().status === 'playing' && decisions < 2500) {
      const v = room.view().gameView as ManilaView;
      expect(v.self).toBeNull();
      phases.add(v.phase);
      const task = room.botTask();
      expect(task).not.toBeNull();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2000);
      try {
        const result = await executor.execute(task!, controller.signal);
        expect(
          (
            await room.submitBot(
              task!,
              result.action,
              result.memory,
              result.random,
            )
          ).ok,
        ).toBe(true);
      } finally {
        clearTimeout(timer);
      }
      decisions++;
      if (decisions === count + 4) {
        const stale = room.botTask()!;
        const point = room.view(room.hostToken).history.at(-1)!;
        await host({ type: 'rollback', checkpointId: point.id });
        expect(room.view().paused).toBe(true);
        expect(
          (
            await room.submitBot(
              stale,
              stale.actions[0]!,
              null,
              stale.data.random,
            )
          ).ok,
        ).toBe(false);
        await host({ type: 'resume' });
      }
    }
    const final = room.view();
    expect(final.status).toBe('ended');
    const game = final.gameView as ManilaView;
    expect(game.winners.length).toBeGreaterThan(0);
    expect(Object.values(game.market)).toContain(30);
    expect(Object.keys(game.scores!)).toHaveLength(count);
    expect(
      phases.has('auction') && phases.has('setup') && phases.has('place'),
    ).toBe(true);
    expect(final.botError).toBeNull();
  }, 240000);
}
it('Manila cancels an obsolete real Worker without adding a saved checkpoint', async () => {
  const { room } = await fixture(3);
  const controller = new AbortController();
  const result = new WorkerBotExecutor(workerPath).execute(
    room.botTask()!,
    controller.signal,
  );
  controller.abort();
  await expect(result).rejects.toThrow('cancelled');
  expect(room.view(room.hostToken).history).toHaveLength(0);
});

it('Manila Mischief saves a counterbid and resumes the same SQLite decision', async () => {
  const dir = mkdtempSync(
    join(
      resolve(process.env.TABLEMAX_TEST_TMP_ROOT ?? 'tmp'),
      'manila-mischief-',
    ),
  );
  const game = { ...rules, initialize: competitiveAuction };
  let repository = new SqliteSaveRepository(dir);
  let room = new RoomCoordinator(game, bot, repository, undefined, 'test');
  const host = async (command: Command['command']) => {
    const v = room.view(room.hostToken);
    expect(
      (
        await room.command(room.hostToken, {
          actionId: crypto.randomUUID(),
          instanceId: v.instanceId,
          revision: v.revision,
          branch: v.branch,
          command,
        })
      ).ok,
    ).toBe(true);
  };
  try {
    await host({ type: 'add-bot', name: '航商甲', difficulty: 'mischief' });
    await host({ type: 'add-bot', name: '航商乙', difficulty: 'default' });
    await host({ type: 'add-bot', name: '航商丙', difficulty: 'default' });
    await host({ type: 'start' });
    const task = room.botTask()!;
    const view = task.view as ManilaView;
    expect(task.data).toMatchObject({
      difficulty: 'mischief',
      version: bot.version,
    });
    expect(room.view().game?.botDifficulties).toContain('mischief');
    expect(view.players[view.auction.highBidder!]!.revealedShares).toEqual([]);
    const executor = new WorkerBotExecutor(workerPath);
    const started = performance.now();
    const result = await executor.execute(task, AbortSignal.timeout(2000));
    expect(performance.now() - started).toBeLessThan(2000);
    expect(result.action).toEqual({
      type: 'bid',
      amount: view.auction.bid + 1,
    });
    expect(
      (await room.submitBot(task, result.action, result.memory, result.random))
        .ok,
    ).toBe(true);
    await host({
      type: 'rollback',
      checkpointId: room.view(room.hostToken).history[0]!.id,
    });
    repository.close();
    repository = new SqliteSaveRepository(dir);
    room = new RoomCoordinator(game, bot, repository, room.hostToken, 'test');
    expect(room.view()).toMatchObject({ restored: true, paused: true });
    await host({ type: 'resume' });
    const revived = room.botTask()!;
    expect(revived.data).toEqual(task.data);
    expect(await executor.execute(revived, AbortSignal.timeout(2000))).toEqual(
      result,
    );
  } finally {
    repository.close();
  }
});

it('resolves a prior pinned Manila absolute bot and keeps its replay draft editable', async () => {
  const root = resolve(process.env.TABLEMAX_TEST_TMP_ROOT ?? 'tmp');
  mkdirSync(root, { recursive: true });
  const dir = mkdtempSync(join(root, 'manila-previous-release-'));
  const old = 'a'.repeat(64);
  const latest = 'b'.repeat(64);
  let release = old;
  const registry = new GameRegistry([
    {
      catalog: {
        id: rules.manifest.id,
        name: rules.manifest.name,
        ...rules.manifest.players,
      },
      async load(_variant, pin = release) {
        return {
          rules,
          bot: pin === old ? previousBot : bot,
          releaseRef: pin,
          restoreOnly: release !== pin,
        };
      },
    },
  ]);
  let repository = new SqliteSaveRepository(dir);
  let room = await RoomCoordinator.open(
    registry,
    repository,
    undefined,
    'test',
    'manila',
  );
  const send = (command: Command['command']) => {
    const { instanceId, revision, branch } = room.view(room.hostToken);
    return room.command(room.hostToken, {
      actionId: crypto.randomUUID(),
      instanceId,
      revision,
      branch,
      command,
    });
  };
  try {
    for (const name of ['航商甲', '航商乙', '航商丙'])
      expect(
        (await send({ type: 'add-bot', name, difficulty: 'juewu' })).ok,
      ).toBe(true);
    expect((await send({ type: 'start' })).ok).toBe(true);
    release = latest;
    repository.close();
    repository = new SqliteSaveRepository(dir);
    room = await RoomCoordinator.open(registry, repository, room.hostToken);
    expect(room.view().game).toMatchObject({
      releaseRef: old,
      restoreOnly: true,
    });
    expect(
      (repository.load() as Save | null)?.snapshot?.bots[
        room.view().seats[0]!.id
      ],
    ).toMatchObject({ difficulty: 'juewu', version: '1.2.0' });
    expect((await send({ type: 'end' })).ok).toBe(true);
    expect((await send({ type: 'replay' })).ok).toBe(true);
    repository.close();
    repository = new SqliteSaveRepository(dir);
    room = await RoomCoordinator.open(registry, repository, room.hostToken);
    expect(room.view().game).toMatchObject({
      releaseRef: latest,
      botDifficulties: ['default', 'mischief'],
    });
    expect(
      room.view().seats.every((seat) => seat.botDifficulty === 'juewu'),
    ).toBe(true);
    expect(await send({ type: 'start' })).toEqual({
      ok: false,
      reason: 'unsupported-bot-difficulty',
    });
    for (const seat of room.view().seats)
      expect(
        (
          await send({
            type: 'set-bot-difficulty',
            seatId: seat.id,
            difficulty: 'default',
          })
        ).ok,
      ).toBe(true);
    expect((await send({ type: 'start' })).ok).toBe(true);
    expect(room.botTask()?.data).toMatchObject({
      version: bot.version,
      difficulty: 'default',
    });
  } finally {
    repository.close();
  }
}, 10000);
