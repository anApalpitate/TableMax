import { expect, it, vi } from 'vitest';
import type { BotStrategy } from '@tablemax/game-sdk';
import type { Command } from '@tablemax/protocol';
import { rules, bot } from '../../../games/template';
import { RoomCoordinator } from './room';
import { BotScheduler } from './bot-scheduler';
import { botModelDigest, type BotModelProvider } from './bot-model';
import { GameRegistry } from './game-registry';
import type { Save, SaveRepository } from './model';

class Repository implements SaveRepository {
  value: Save | null = null;
  fail = false;
  load() {
    return structuredClone(this.value);
  }
  save(value: Save) {
    if (this.fail) throw new Error('disk full');
    this.value = structuredClone(value);
  }
}
const strategy: BotStrategy = {
  ...bot,
  difficulties: ['default', 'doubao', 'juewu'],
};
it('immediate confirmation declarations require every authorized action to match', async () => {
  const immediateStrategy = { ...strategy, immediateActions: ['confirm'] };
  for (const [actions, expected] of [
    [[{ type: 'confirm' }], true],
    [
      [
        { type: 'confirm', value: 1 },
        { type: 'confirm', value: 2 },
      ],
      true,
    ],
    [[{ type: 'confirm' }, { type: 'choose', value: 1 }], undefined],
    [[], undefined],
  ] as const) {
    const room = new RoomCoordinator(
      {
        ...rules,
        legalActions: () => actions.map((action) => ({ ...action })),
      },
      immediateStrategy,
      new Repository(),
    );
    await add(room, 'default');
    await add(room, 'default');
    expect((await command(room, { type: 'start' })).ok).toBe(true);
    const task = room.botTask();
    expect(task?.actions).toEqual(actions);
    expect(task!.immediate).toBe(expected);
  }
});
function command(
  room: RoomCoordinator,
  value: Command['command'],
  token = room.hostToken,
) {
  const { instanceId, branch, revision } = room.view(token);
  return room.command(token, {
    instanceId,
    branch,
    revision,
    actionId: crypto.randomUUID(),
    command: value,
  });
}
async function add(
  room: RoomCoordinator,
  difficulty: 'default' | 'doubao' | 'juewu',
) {
  const name = `机器人${room.view().seats.length + 1}`;
  expect(
    await command(room, { type: 'add-bot', name, difficulty }),
  ).toMatchObject({ ok: true });
  return room.view().seats.at(-1)!.id;
}

it('restricts level changes to host-owned bot seats in the lobby and commits them atomically', async () => {
  const repository = new Repository();
  const room = new RoomCoordinator(rules, strategy, repository);
  const phone = await room.join('手机朋友');
  const seatId = await add(room, 'doubao');
  const change = {
    type: 'set-bot-difficulty',
    seatId,
    difficulty: 'juewu',
  } as const;
  expect(await command(room, change, phone.token)).toEqual({
    ok: false,
    reason: 'unauthorized',
  });
  expect(
    await command(room, {
      ...change,
      seatId: room.view(phone.token).self.seatId!,
    }),
  ).toEqual({ ok: false, reason: 'invalid-seat' });
  repository.fail = true;
  expect(await command(room, change)).toEqual({
    ok: false,
    reason: 'save-or-action-failed',
  });
  expect(room.view().seats.find((s) => s.id === seatId)!.botDifficulty).toBe(
    'doubao',
  );
  repository.fail = false;
  expect((await command(room, change)).ok).toBe(true);
  expect(room.view().seats[0]!.botDifficulty).toBeNull();
  expect(room.view(room.hostToken).self).toEqual({
    role: 'host',
    seatId: null,
  });
  expect(room.view(room.hostToken).actions).toEqual([]);
  await command(room, { type: 'ready', ready: true }, phone.token);
  await command(room, { type: 'start' });
  expect(await command(room, change)).toEqual({
    ok: false,
    reason: 'not-in-lobby',
  });
  expect(repository.value!.snapshot!.bots[seatId]!.difficulty).toBe('juewu');
});

it('rejects unavailable levels and malformed wire values without creating seats', async () => {
  const room = new RoomCoordinator(rules, bot, new Repository());
  expect(
    await command(room, { type: 'add-bot', name: '高级', difficulty: 'juewu' }),
  ).toEqual({ ok: false, reason: 'unsupported-bot-difficulty' });
  expect(
    await command(room, {
      type: 'add-bot',
      name: '捣蛋王',
      difficulty: 'mischief',
    }),
  ).toEqual({ ok: false, reason: 'unsupported-bot-difficulty' });
  expect(room.view().game?.botDifficulties).toEqual(['default']);
  expect(room.view().seats).toHaveLength(0);
  await command(room, { type: 'add-bot', name: '旧默认' });
  expect(room.view().seats[0]!.botDifficulty).toBe('default');
  const invalid = {
    type: 'set-bot-difficulty',
    seatId: room.view().seats[0]!.id,
    difficulty: 'cheat',
  };
  expect(await command(room, invalid as Command['command'])).toEqual({
    ok: false,
    reason: 'invalid-message',
  });
  expect(room.view().seats[0]!.botDifficulty).toBe('default');
});

it('only opens the reviewed model level for a new game and keeps the saved model pinned', async () => {
  const approved = { anchor: { x: 1, y: 2 }, scores: [1, 3] };
  const reordered = { scores: [1, 3], anchor: { y: 2, x: 1 } };
  const other = { scores: [3, 1], anchor: { y: 2, x: 1 } };
  expect(botModelDigest(reordered)).toBe(botModelDigest(approved));
  expect(botModelDigest(other)).not.toBe(botModelDigest(approved));
  const release = 'a'.repeat(64);
  const correct = 'b'.repeat(64);
  const changed = 'c'.repeat(64);
  let activeRef: string | undefined = changed;
  const provider: BotModelProvider = {
    active(binding) {
      expect(binding).toMatchObject({
        releaseRef: release,
        difficulty: 'juewu',
        strategyVersion: strategy.version,
      });
      return activeRef;
    },
    load(binding, ref) {
      expect(binding.releaseRef).toBe(release);
      return ref === correct ? reordered : other;
    },
  };
  const reviewed: BotStrategy = {
    ...strategy,
    model: {
      difficulties: ['juewu'],
      requiredDigest: botModelDigest(approved),
      supportsMatch: (seats) => seats === 2,
      validate: (model) => model as typeof approved,
    },
  };
  const registry = new GameRegistry([
    {
      catalog: {
        id: rules.manifest.id,
        name: rules.manifest.name,
        ...rules.manifest.players,
      },
      async load() {
        return { rules, bot: reviewed, releaseRef: release };
      },
    },
  ]);
  const repository = new Repository();
  let room = await RoomCoordinator.open(
    registry,
    repository,
    undefined,
    'test',
    rules.manifest.id,
    provider,
  );
  const first = await add(room, 'default');
  expect(room.view().game?.addBotDifficulties).toEqual(['default', 'doubao']);
  expect(
    await command(room, {
      type: 'add-bot',
      name: '未验模型',
      difficulty: 'juewu',
    }),
  ).toEqual({ ok: false, reason: 'unsupported-bot-difficulty' });
  activeRef = correct;
  expect(room.view().game?.botDifficulties).toEqual(['default', 'doubao']);
  expect(room.view().game?.addBotDifficulties).toEqual([
    'default',
    'doubao',
    'juewu',
  ]);
  const second = await add(room, 'juewu');
  expect(room.view().game?.botDifficulties).toEqual([
    'default',
    'doubao',
    'juewu',
  ]);
  activeRef = undefined;
  const initial = repository.value;
  expect(await command(room, { type: 'start' })).toEqual({
    ok: false,
    reason: 'unsupported-bot-difficulty',
  });
  expect(repository.value).toEqual(initial);
  activeRef = correct;
  expect((await command(room, { type: 'start' })).ok).toBe(true);
  expect(repository.value?.snapshot?.bots).toMatchObject({
    [first]: { difficulty: 'default' },
    [second]: { difficulty: 'juewu', modelRef: correct },
  });
  activeRef = changed;
  room = await RoomCoordinator.open(
    registry,
    repository,
    room.hostToken,
    'test',
    rules.manifest.id,
    provider,
  );
  expect(room.view()).toMatchObject({
    restored: true,
    paused: true,
    game: { botDifficulties: ['default', 'doubao', 'juewu'] },
  });
  const pinned = repository.value!.snapshot!.bots[second]!;
  expect(room.botModelData(pinned)).toEqual(approved);
  expect(() => room.botModelData({ ...pinned, modelRef: changed })).toThrow();
});

it('passes each saved level to scheduling and preserves it through rollback, restart and replay', async () => {
  const repository = new Repository();
  const seen: string[] = [];
  const observed: BotStrategy = {
    ...strategy,
    async decide(input) {
      seen.push(input.difficulty ?? 'missing');
      return bot.decide(input);
    },
  };
  const room = new RoomCoordinator(rules, observed, repository);
  for (const level of ['default', 'doubao', 'juewu'] as const)
    await add(room, level);
  await command(room, { type: 'start' });
  const scheduler = new BotScheduler(room, 1);
  try {
    await vi.waitFor(() =>
      expect(room.view(room.hostToken).lifecycleActions).toHaveLength(1),
    );
  } finally {
    scheduler.stop();
  }
  expect(seen).toEqual(['default', 'doubao', 'juewu']);
  const checkpoint = room.view(room.hostToken).history.at(-1)!;
  expect(
    (await command(room, { type: 'rollback', checkpointId: checkpoint.id })).ok,
  ).toBe(true);
  expect(room.botTask()).toBeNull();
  const restored = new RoomCoordinator(rules, observed, repository);
  expect(restored.view().paused).toBe(true);
  expect(restored.view().seats.map((s) => s.botDifficulty)).toEqual(seen);
  await command(restored, { type: 'resume' });
  expect(restored.botTask()!.data.difficulty).toBe('juewu');
  await command(restored, { type: 'end' });
  await command(restored, { type: 'replay' });
  expect(restored.view().seats.map((s) => s.botDifficulty)).toEqual(seen);
  await command(restored, { type: 'start' });
  expect(
    Object.values(repository.value!.snapshot!.bots).map((b) => b.difficulty),
  ).toEqual(seen);
});

it('rejects missing saved seat and checkpoint difficulties without selecting defaults', async () => {
  const repository = new Repository();
  const room = new RoomCoordinator(rules, bot, repository);
  await add(room, 'default');
  await add(room, 'default');
  expect((await command(room, { type: 'start' })).ok).toBe(true);
  const task = room.botTask()!;
  const action = await bot.decide({
    view: task.view,
    actions: task.actions,
    decision: task.decision,
    memory: null,
    random: { next: () => 0 },
    signal: new AbortController().signal,
  });
  expect(
    (await room.submitBot(task, action.action, action.memory, task.data.random))
      .ok,
  ).toBe(true);
  const valid = repository.value!;
  expect(valid.history).toHaveLength(1);
  const id = task.decision.seatId;
  for (const missing of [
    'seat',
    'current',
    'checkpoint',
    'all-seats',
    'all-memories',
  ]) {
    const corrupt = structuredClone(valid);
    if (missing === 'seat')
      delete corrupt.seats.find((seat) => seat.id === id)!.botDifficulty;
    else if (missing === 'all-seats') {
      for (const seat of corrupt.seats) delete seat.botDifficulty;
    } else if (missing === 'all-memories') {
      for (const snapshot of [
        corrupt.snapshot!,
        ...corrupt.history.map((h) => h.before),
      ])
        for (const data of Object.values(snapshot.bots)) delete data.difficulty;
    } else {
      const snapshot =
        missing === 'current' ? corrupt.snapshot! : corrupt.history[0]!.before;
      delete snapshot.bots[id]!.difficulty;
    }
    repository.value = corrupt;
    const original = structuredClone(corrupt);
    expect(() => new RoomCoordinator(rules, bot, repository), missing).toThrow(
      'incompatible-strategy',
    );
    expect(repository.value).toEqual(original);
  }
});

it('refuses incompatible or inconsistent saved levels without replacing the save', async () => {
  const repository = new Repository();
  const room = new RoomCoordinator(rules, strategy, repository);
  const seatId = await add(room, 'doubao');
  await add(room, 'default');
  await command(room, { type: 'start' });
  const before = structuredClone(repository.value);
  expect(() => new RoomCoordinator(rules, bot, repository)).toThrow(
    'incompatible-strategy',
  );
  expect(repository.value).toEqual(before);
  repository.value!.snapshot!.bots[seatId]!.difficulty = 'juewu';
  expect(() => new RoomCoordinator(rules, strategy, repository)).toThrow(
    'incompatible-strategy',
  );
  expect(repository.value!.snapshot!.bots[seatId]!.difficulty).toBe('juewu');
});

it('reaction timers compete independently, freeze on pause and cancel stale windows without bot failures', async () => {
  vi.useFakeTimers();
  let notify = () => {};
  let paused = false,
    window = 'first',
    revision = 1;
  const submitted: string[] = [];
  const failed = vi.fn();
  const tasks = () =>
    ['a', 'b'].map((seat, i) => ({
      gameId: 'test',
      rulesVersion: '1',
      instanceId: 'i',
      revision,
      branch: 0,
      decision: { id: `${window}:${seat}`, seatId: seat },
      view: null,
      actions: [{ type: 'respond' }],
      data: {
        id: 'test',
        version: '1',
        memory: null,
        random: 123,
        difficulty: 'default' as const,
      },
      timing: { key: window, minMs: i ? 100 : 300, maxMs: i ? 100 : 300 },
    }));
  const fake = {
    get botPaused() {
      return paused;
    },
    playMode: 'normal',
    subscribe(cb: () => void) {
      notify = cb;
      return () => {};
    },
    botTasks: tasks,
    botActionDelay: () => 0,
    submitBot: async (task: ReturnType<typeof tasks>[number]) => {
      submitted.push(task.decision.seatId);
      window = 'closed';
      notify();
      return { ok: true };
    },
    botFailed: failed,
  } as unknown as RoomCoordinator;
  // Once one response saves, its window no longer has any pending actions.
  const initialTasks = tasks;
  Object.defineProperty(fake, 'botTasks', {
    value: () => (window === 'closed' ? [] : initialTasks()),
  });
  const executor = {
    execute: async () => ({
      action: { type: 'respond' },
      memory: null,
      random: 123,
    }),
  };
  const scheduler = new BotScheduler(fake, undefined, 2000, executor);
  try {
    await vi.advanceTimersByTimeAsync(40);
    paused = true;
    notify();
    await vi.advanceTimersByTimeAsync(1000);
    expect(submitted).toEqual([]);
    paused = false;
    revision++;
    notify();
    await vi.advanceTimersByTimeAsync(59);
    expect(submitted).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(submitted).toEqual(['b']);
    await vi.advanceTimersByTimeAsync(1000);
    expect(submitted).toEqual(['b']);
    expect(failed).not.toHaveBeenCalled();
  } finally {
    scheduler.stop();
    vi.useRealTimers();
  }
});

it('rechecks the pending bot without constructing another private projection or accepting a mismatched task', async () => {
  const project = vi.fn(rules.project),
    legalActions = vi.fn(rules.legalActions);
  const repo = new Repository();
  const room = new RoomCoordinator(
    { ...rules, project, legalActions },
    bot,
    repo,
  );
  await add(room, 'default');
  await add(room, 'default');
  expect(await command(room, { type: 'start' })).toMatchObject({ ok: true });
  const task = room.botTask()!;
  const before = structuredClone(repo.value);
  project.mockClear();
  legalActions.mockClear();
  room.botActionDelay(task, task.actions[0]!);
  expect(project).not.toHaveBeenCalled();
  expect(legalActions).not.toHaveBeenCalled();
  for (const changed of [
    { ...task, gameId: 'unrelated' },
    { ...task, data: { ...task.data, random: task.data.random + 1 } },
  ]) {
    expect(
      await room.submitBot(changed, task.actions[0]!, null, task.data.random),
    ).toMatchObject({ ok: false, reason: 'stale-revision' });
    expect(repo.value).toEqual(before);
  }
  expect(
    await room.submitBot(task, task.actions[0]!, null, task.data.random),
  ).toMatchObject({ ok: true });
  expect(repo.value!.revision).toBe(before!.revision + 1);
});
