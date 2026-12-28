import { expect, it, vi } from 'vitest';
import type { Command, RoomView } from '@tablemax/protocol';
import type { JsonValue } from '@tablemax/game-sdk';
import { RoomCoordinator, token } from './room';
import { GameRegistry } from './game-registry';
import type { Save, SaveExtras, SaveRepository } from './model';
import { rules, bot } from '../../../games/pokemon-encounters';
import {
  rules as templateRules,
  bot as templateBot,
} from '../../../games/template';

class Repository implements SaveRepository {
  value: Save | null = null;
  fail = false;
  saved: Save[] = [];
  transactions: { value: Save; extras: SaveExtras | undefined }[] = [];
  load() {
    return structuredClone(this.value);
  }
  save(value: Save, extras?: SaveExtras) {
    if (this.fail) throw new Error('disk full');
    this.transactions.push(structuredClone({ value, extras }));
    this.saved.push(...(extras?.journal ?? []), value);
    this.value = structuredClone(value);
  }
}
function envelope(view: RoomView, command: Command['command']): Command {
  return {
    actionId: token(),
    instanceId: view.instanceId,
    branch: view.branch,
    revision: view.revision,
    command,
  };
}
function send(
  room: RoomCoordinator,
  command: Command['command'],
  credential = room.hostToken,
) {
  return room.command(credential, envelope(room.view(credential), command));
}
async function pokemon(count = 2) {
  const repository = new Repository();
  const room = new RoomCoordinator(rules, bot, repository);
  const players = [];
  for (let n = 0; n < count; n++) players.push(await room.join(`朋友${n}`));
  return { room, repository, players };
}
async function start(room: RoomCoordinator, players: { token: string }[]) {
  const commands = players.map((player) =>
    envelope(room.view(player.token), { type: 'ready', ready: true }),
  );
  expect(
    (
      await Promise.all(
        players.map((player, i) => room.command(player.token, commands[i]!)),
      )
    ).every((reply) => reply.ok),
  ).toBe(true);
  expect((await send(room, { type: 'start' })).ok).toBe(true);
}
function flip(view: RoomView, slot = 0) {
  return envelope(view, {
    type: 'game',
    decisionId: view.decisionId!,
    action: { type: 'initial-flip', slot },
  });
}

it('allows only administrators and the current owner to rename any seat across match phases', async () => {
  const { room, players } = await pokemon();
  const owner = players[0]!,
    other = players[1]!;
  const ownerSeat = room.view(owner.token).self.seatId!;
  const otherSeat = room.view(other.token).self.seatId!;
  await send(room, { type: 'set-owner', seatId: ownerSeat });
  await send(room, { type: 'add-bot', name: '爸爸' });
  const botSeat = room.view().seats.find((seat) => seat.controller === 'bot')!;
  expect(botSeat.name).toBe('儿子');
  const rename = {
    type: 'set-seat-name',
    seatId: otherSeat,
    name: ' 新名字 ',
  } as const;
  const pendingReady = envelope(room.view(other.token), {
    type: 'ready',
    ready: true,
  });
  for (const name of ['', '   ', '长'.repeat(25)])
    expect(await send(room, { ...rename, name })).toEqual({
      ok: false,
      reason: 'invalid-message',
    });
  for (const credential of [other.token, undefined])
    expect(
      await room.command(credential, envelope(room.view(credential), rename)),
    ).toEqual({
      ok: false,
      reason: 'unauthorized',
    });
  expect((await send(room, rename, owner.token)).ok).toBe(true);
  expect((await room.command(other.token, pendingReady)).ok).toBe(true);
  expect(room.view().seats.find((seat) => seat.id === otherSeat)!.ready).toBe(
    true,
  );
  expect(room.view().seats.find((seat) => seat.id === otherSeat)!.name).toBe(
    '新名字',
  );
  expect(
    (
      await send(
        room,
        { type: 'set-seat-name', seatId: ownerSeat, name: '房主本人' },
        owner.token,
      )
    ).ok,
  ).toBe(true);
  expect(
    (
      await send(
        room,
        { type: 'set-bot-name', seatId: botSeat.id, name: '爸爸' },
        owner.token,
      )
    ).ok,
  ).toBe(true);
  expect(room.view().seats.find((seat) => seat.id === botSeat.id)!.name).toBe(
    '儿子',
  );
  expect(
    await send(room, {
      type: 'set-bot-name',
      seatId: otherSeat,
      name: '旧命令',
    }),
  ).toEqual({ ok: false, reason: 'invalid-seat' });
  expect(await send(room, { ...rename, seatId: 'missing' })).toEqual({
    ok: false,
    reason: 'invalid-seat',
  });
  await start(room, players);
  expect(
    (
      await send(
        room,
        { type: 'set-seat-name', seatId: botSeat.id, name: '对局电脑' },
        owner.token,
      )
    ).ok,
  ).toBe(true);
  expect(
    await send(room, {
      type: 'set-bot-name',
      seatId: botSeat.id,
      name: '旧命令',
    }),
  ).toEqual({ ok: false, reason: 'end-first' });
  await send(room, { type: 'pause' });
  expect((await send(room, { ...rename, name: '暂停改名' })).ok).toBe(true);
  await send(room, { type: 'end' });
  expect(
    (await send(room, { ...rename, name: '结束改名' }, owner.token)).ok,
  ).toBe(true);
  await send(room, { type: 'set-owner', seatId: otherSeat });
  expect(await send(room, rename, owner.token)).toEqual({
    ok: false,
    reason: 'unauthorized',
  });
});

it('saves names transactionally without changing gameplay, identity or old checkpoints', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
  try {
    const { room, repository, players } = await pokemon();
    const owner = players[0]!,
      other = players[1]!;
    const seatId = room.view(other.token).self.seatId!;
    await send(room, {
      type: 'set-owner',
      seatId: room.view(owner.token).self.seatId!,
    });
    await start(room, players);
    await room.command(owner.token, flip(room.view(owner.token)));
    const before = structuredClone(repository.value!);
    const pending = flip(room.view(other.token));
    const input = envelope(room.view(owner.token), {
      type: 'set-seat-name',
      seatId,
      name: ' 爸爸 ',
    });
    repository.fail = true;
    expect(await room.command(owner.token, input)).toEqual({
      ok: false,
      reason: 'save-or-action-failed',
    });
    expect(repository.value).toEqual(before);
    expect(
      room.view(other.token).seats.find((seat) => seat.id === seatId)!.name,
    ).toBe('朋友1');
    repository.fail = false;
    const reply = await room.command(owner.token, input);
    expect(reply.ok).toBe(true);
    const saved = structuredClone(repository.value!);
    expect(saved.seats).toEqual(
      before.seats.map((seat) =>
        seat.id === seatId ? { ...seat, name: '儿子' } : seat,
      ),
    );
    for (const field of [
      'snapshot',
      'history',
      'ownerSeatId',
      'hostSeat',
      'branch',
      'instanceId',
      'readyWindow',
      'gameWindow',
      'decisionClocks',
      'actionClocks',
    ] as const)
      expect(saved[field]).toEqual(before[field]);
    expect(await room.command(owner.token, input)).toEqual(reply);
    expect(repository.value).toEqual(saved);
    expect((await room.command(other.token, pending)).ok).toBe(true);
    await send(room, { type: 'set-seat-name', seatId, name: '最新名字' });
    expect(await room.command(owner.token, input)).toEqual(reply);
    expect(
      room.view(other.token).seats.find((seat) => seat.id === seatId)!.name,
    ).toBe('最新名字');
    await send(room, {
      type: 'rollback',
      checkpointId: room.view(room.hostToken).history[0]!.id,
    });
    expect(
      room.view(other.token).seats.find((seat) => seat.id === seatId)!.name,
    ).toBe('最新名字');
    const restored = new RoomCoordinator(rules, bot, repository);
    expect(restored.view(other.token).self.seatId).toBe(seatId);
    expect(
      restored.view(other.token).seats.find((seat) => seat.id === seatId)!.name,
    ).toBe('最新名字');
    expect(restored.view(owner.token).capabilities.control).toBe(true);
  } finally {
    clock.mockRestore();
  }
});

it.each([2, 6])(
  'accepts %i simultaneous independent flips from one revision without changing other selections',
  async (count) => {
    const { room, repository, players } = await pokemon(count);
    await start(room, players);
    const before = players.map((player) => room.view(player.token));
    const inputs = before.map((view) => flip(view));
    const first = await room.command(players[0]!.token, inputs[0]!);
    expect(first.ok).toBe(true);
    expect(room.view(players[1]!.token).selectionToken).toBe(
      before[1]!.selectionToken,
    );
    const replies = await Promise.all(
      players
        .slice(1)
        .map((player, i) => room.command(player.token, inputs[i + 1]!)),
    );
    expect(replies.every((reply) => reply.ok)).toBe(true);
    const result = room.view().gameView as {
      phase: string;
      initialDone: string[];
    };
    expect(result.phase).toBe('draw');
    expect(result.initialDone).toHaveLength(count);
    expect(room.view(room.hostToken).history).toHaveLength(count);
    expect(await room.command(players[0]!.token, inputs[0]!)).toEqual(first);
    expect(room.view(room.hostToken).history).toHaveLength(count);
    // All previously persisted versions are unchanged even though histories share snapshots.
    expect(
      (
        repository.saved.at(-(count + 1))!.snapshot!.state as {
          initialDone: string[];
        }
      ).initialDone,
    ).toEqual([]);
    expect(
      (
        repository.saved.at(-count)!.snapshot!.state as {
          initialDone: string[];
        }
      ).initialDone,
    ).toHaveLength(1);
  },
);

it('accepts one distinct action per decision and rejects old intents after pause/resume, rollback and restart', async () => {
  const { room, repository, players } = await pokemon();
  await start(room, players);
  const a = players[0]!.token,
    b = players[1]!.token;
  const view = room.view(a),
    late = flip(room.view(b));
  const result = await Promise.all([
    room.command(a, flip(view, 0)),
    room.command(a, flip(view, 1)),
  ]);
  expect(result.filter((reply) => reply.ok)).toHaveLength(1);
  await send(room, { type: 'pause' });
  await send(room, { type: 'resume' });
  expect(await room.command(b, late)).toEqual({
    ok: false,
    reason: 'stale-revision',
  });
  const current = flip(room.view(b));
  await send(room, {
    type: 'rollback',
    checkpointId: room.view(room.hostToken).history[0]!.id,
  });
  expect(await room.command(b, current)).toEqual({
    ok: false,
    reason: 'stale-branch',
  });
  await send(room, { type: 'resume' });
  const old = flip(room.view(b));
  const restored = new RoomCoordinator(rules, bot, repository);
  expect(await restored.command(b, old)).toEqual({
    ok: false,
    reason: 'stale-branch',
  });
});

it('keeps each seat readiness ordered while allowing other seats to prepare concurrently', async () => {
  const { room, players } = await pokemon();
  const [a, b] = players.map((player) => player.token) as [string, string];
  const oldA = envelope(room.view(a), { type: 'ready', ready: true });
  const oldB = envelope(room.view(b), { type: 'ready', ready: true });
  expect((await room.command(a, oldA)).ok).toBe(true);
  expect((await send(room, { type: 'ready', ready: false }, a)).ok).toBe(true);
  expect((await room.command(b, oldB)).ok).toBe(true);
  expect(await room.command(a, { ...oldA, actionId: token() })).toEqual({
    ok: false,
    reason: 'stale-revision',
  });
  expect(room.view(a).seats[0]!.ready).toBe(false);
  const obsolete = envelope(room.view(a), { type: 'ready', ready: true });
  await send(room, { type: 'set-owner', seatId: room.view(a).self.seatId });
  expect(await room.command(a, obsolete)).toEqual({
    ok: false,
    reason: 'stale-revision',
  });
});

it('does not consume an independent choice or publish feedback when saving fails', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
  try {
    const { room, repository, players } = await pokemon();
    await start(room, players);
    const first = players[0]!.token,
      second = players[1]!.token;
    const input = flip(room.view(first)),
      other = flip(room.view(second));
    const before = room.view(first);
    const listener = vi.fn();
    room.subscribe(listener);
    repository.fail = true;
    expect(await room.command(first, input)).toEqual({
      ok: false,
      reason: 'save-or-action-failed',
    });
    expect(room.view(first)).toEqual(before);
    expect(listener).not.toHaveBeenCalled();
    repository.fail = false;
    expect((await room.command(second, other)).ok).toBe(true);
    expect((await room.command(first, input)).ok).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);
  } finally {
    clock.mockRestore();
  }
});

it('defaults ownership to the first human and saves it with admission', async () => {
  const repository = new Repository();
  const room = new RoomCoordinator(templateRules, templateBot, repository);
  expect((await send(room, { type: 'add-bot', name: '电脑玩家' })).ok).toBe(
    true,
  );
  expect(room.view().ownerSeatId).toBeNull();

  repository.fail = true;
  await expect(room.join('入座失败')).rejects.toThrow('disk full');
  expect(room.view().seats).toHaveLength(1);
  expect(room.view().ownerSeatId).toBeNull();
  repository.fail = false;

  const requestKey = token();
  const [first, second] = await Promise.all([
    room.join('首位真人', requestKey),
    room.join('第二位真人'),
  ]);
  const owner = room.view(first.token).self.seatId;
  expect(room.view().ownerSeatId).toBe(owner);
  expect(room.view(second.token).capabilities.control).toBe(false);
  expect(
    new RoomCoordinator(templateRules, templateBot, repository).view(
      first.token,
    ).capabilities.control,
  ).toBe(true);
  expect(await room.join('首位真人', requestKey)).toEqual(first);

  expect((await send(room, { type: 'set-owner', seatId: null })).ok).toBe(true);
  await room.join('后来入座');
  expect(room.view().ownerSeatId).toBeNull();
});

it('delegates only common match controls, persists ownership and never exposes another player secrets', async () => {
  const repository = new Repository();
  let room = new RoomCoordinator(templateRules, templateBot, repository);
  const a = await room.join('房主'),
    b = await room.join('朋友');
  const seat = room.view(a.token).self.seatId!;
  expect(room.view().ownerSeatId).toBe(seat);
  expect(room.view(a.token).capabilities).toEqual({
    manage: false,
    manageSeats: true,
    control: true,
  });
  expect(room.view(b.token).capabilities).toEqual({
    manage: false,
    manageSeats: false,
    control: false,
  });
  expect(room.view().capabilities).toEqual({
    manage: false,
    manageSeats: false,
    control: false,
  });
  await send(room, { type: 'ready', ready: true }, a.token);
  await send(room, { type: 'ready', ready: true }, b.token);
  expect((await send(room, { type: 'start' }, a.token)).ok).toBe(true);
  expect((await send(room, { type: 'pause' }, a.token)).ok).toBe(true);
  expect((await send(room, { type: 'resume' }, a.token)).ok).toBe(true);
  for (const command of [
    { type: 'end' },
    { type: 'new-room' },
    { type: 'set-play-mode', mode: 'test' },
    { type: 'set-owner', seatId: null },
    { type: 'select-game', gameId: 'template' },
    { type: 'add-bot', name: '越权' },
    { type: 'rollback', checkpointId: 'bad' },
    { type: 'order', seats: [] },
    { type: 'join-open', open: true },
  ] as Command['command'][])
    expect(await send(room, command, a.token)).toEqual({
      ok: false,
      reason: 'unauthorized',
    });
  expect(
    await send(room, { type: 'remove-seat', seatId: seat }, a.token),
  ).toEqual({
    ok: false,
    reason: 'end-first',
  });
  for (const player of [a, b]) {
    const view = room.view(player.token);
    expect(
      (
        await send(
          room,
          {
            type: 'game',
            decisionId: view.decisionId!,
            action: view.actions[0] as JsonValue,
          },
          player.token,
        )
      ).ok,
    ).toBe(true);
  }
  expect(room.view(a.token).history).toEqual([]);
  expect(room.view(a.token).lifecycleActions).toEqual([{ type: 'next-round' }]);
  expect(room.view(b.token).lifecycleActions).toEqual([]);
  expect(
    (
      await send(
        room,
        { type: 'lifecycle', action: { type: 'next-round' } },
        a.token,
      )
    ).ok,
  ).toBe(true);
  const pendingPause = envelope(room.view(a.token), { type: 'pause' });
  await send(room, {
    type: 'set-owner',
    seatId: room.view(b.token).self.seatId,
  });
  expect((await room.command(a.token, pendingPause)).ok).toBe(false);
  expect(await send(room, { type: 'pause' }, a.token)).toEqual({
    ok: false,
    reason: 'unauthorized',
  });
  expect((await send(room, { type: 'pause' }, b.token)).ok).toBe(true);
  room = new RoomCoordinator(templateRules, templateBot, repository);
  expect(room.view(b.token).capabilities.control).toBe(true);
  expect((room.view().gameView as { ownSecret: null }).ownSecret).toBeNull();
  await send(room, { type: 'end' });
  expect((await send(room, { type: 'replay' }, b.token)).ok).toBe(true);
  expect(room.view(b.token).capabilities.control).toBe(true);
  expect(room.view().seats.every((entry) => !entry.ready)).toBe(true);
  await send(room, {
    type: 'remove-seat',
    seatId: room.view(b.token).self.seatId!,
  });
  expect(room.view().ownerSeatId).toBeNull();
});

it('labels administrator termination correctly and blocks next rounds for current termination saves and rejects the legacy marker', async () => {
  const repository = new Repository();
  const game = { ...templateRules, ended: () => false };
  let room = new RoomCoordinator(game, templateBot, repository);
  const players = [await room.join('甲'), await room.join('乙')];
  await start(room, players);
  for (const player of players) {
    const current = room.view(player.token);
    await send(
      room,
      {
        type: 'game',
        decisionId: current.decisionId!,
        action: current.actions[0] as JsonValue,
      },
      player.token,
    );
  }
  expect(room.view(room.hostToken).lifecycleActions).toEqual([
    { type: 'next-round' },
  ]);
  await send(room, { type: 'end' });
  expect(room.view().endReason).toBe('管理员结束');
  expect(room.view(room.hostToken).lifecycleActions).toEqual([]);
  expect(
    await send(room, { type: 'lifecycle', action: { type: 'next-round' } }),
  ).toEqual({ ok: false, reason: 'not-actionable' });
  room = new RoomCoordinator(game, templateBot, repository);
  expect(room.view(room.hostToken).lifecycleActions).toEqual([]);
  repository.value!.endReason = '房主结束';
  const original = structuredClone(repository.value);
  expect(() => new RoomCoordinator(game, templateBot, repository)).toThrow(
    'damaged-save',
  );
  expect(repository.value).toEqual(original);
});

function registry() {
  const pokemon = vi.fn(async () => ({ rules, bot }));
  const template = vi.fn(async () => ({
    rules: templateRules,
    bot: templateBot,
  }));
  const entries = new GameRegistry([
    {
      catalog: {
        id: rules.manifest.id,
        name: rules.manifest.name,
        ...rules.manifest.players,
      },
      load: pokemon,
    },
    {
      catalog: {
        id: templateRules.manifest.id,
        name: templateRules.manifest.name,
        ...templateRules.manifest.players,
      },
      load: template,
    },
  ]);
  return { entries, pokemon, template };
}
it('restores an unselected saved lobby without loading game code or parsing its save twice', async () => {
  const repository = new Repository(),
    loaders = registry();
  let room = await RoomCoordinator.open(loaders.entries, repository);
  await send(room, { type: 'set-play-mode', mode: 'test' });
  const read = vi.spyOn(repository, 'load');
  room = await RoomCoordinator.open(loaders.entries, repository);
  expect(read).toHaveBeenCalledTimes(1);
  expect(room.view().game).toBeNull();
  expect(room.view().playMode).toBe('test');
  expect(loaders.pokemon).not.toHaveBeenCalled();
  expect(loaders.template).not.toHaveBeenCalled();
});

it('serializes a delayed game load with later commands and publishes nothing until the new game is saved', async () => {
  const repository = new Repository(),
    loaders = registry();
  const room = await RoomCoordinator.open(loaders.entries, repository);
  await send(room, { type: 'select-game', gameId: 'pokemon-encounters' });
  let finishLoad: (() => void) | undefined;
  loaders.template.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishLoad = () => resolve({ rules: templateRules, bot: templateBot });
      }),
  );
  const previous = room.view(room.hostToken);
  const listener = vi.fn();
  room.subscribe(listener);
  const loading = room.command(
    room.hostToken,
    envelope(previous, { type: 'select-game', gameId: 'template' }),
  );
  await vi.waitFor(() => expect(finishLoad).toBeDefined());
  const late = room.command(
    room.hostToken,
    envelope(previous, { type: 'add-bot', name: '旧游戏人机' }),
  );
  expect(room.view(room.hostToken)).toEqual(previous);
  expect(listener).not.toHaveBeenCalled();
  finishLoad!();
  expect((await loading).ok).toBe(true);
  expect(await late).toEqual({ ok: false, reason: 'stale-instance' });
  expect(listener).toHaveBeenCalledTimes(1);
  expect(room.view().game!.id).toBe('template');
  expect(room.view().seats).toEqual([]);
});

it('does not grant unsaved ownership, select a bot, or infer owners from old hostSeat fields', async () => {
  const { room, repository, players } = await pokemon();
  await send(room, { type: 'add-bot', name: '人机' });
  const botSeat = room.view().seats.find((seat) => seat.controller === 'bot')!;
  expect(await send(room, { type: 'set-owner', seatId: botSeat.id })).toEqual({
    ok: false,
    reason: 'invalid-seat',
  });
  const human = room.view(players[1]!.token).self.seatId!;
  repository.fail = true;
  expect(await send(room, { type: 'set-owner', seatId: human })).toEqual({
    ok: false,
    reason: 'save-or-action-failed',
  });
  expect(room.view(players[1]!.token).capabilities.control).toBe(false);
  repository.fail = false;
  delete repository.value!.ownerSeatId;
  repository.value!.hostSeat = human;
  const original = structuredClone(repository.value);
  expect(() => new RoomCoordinator(rules, bot, repository)).toThrow(
    'damaged-save',
  );
  expect(repository.value).toEqual(original);
});
it('loads only the chosen game, retains ordered identities on switching and restores by saved manifest', async () => {
  const repository = new Repository(),
    loaders = registry();
  let room = await RoomCoordinator.open(loaders.entries, repository);
  expect(room.view().game).toBeNull();
  expect(room.view().catalog).toHaveLength(2);
  expect(loaders.pokemon).not.toHaveBeenCalled();
  expect(loaders.template).not.toHaveBeenCalled();
  await expect(room.join('太早')).rejects.toThrow('game-not-selected');
  const select = envelope(room.view(room.hostToken), {
    type: 'select-game',
    gameId: 'pokemon-encounters',
  });
  const selected = await room.command(room.hostToken, select);
  expect(selected.ok).toBe(true);
  expect(await room.command(room.hostToken, select)).toEqual(selected);
  expect(loaders.pokemon).toHaveBeenCalledTimes(1);
  expect(loaders.template).not.toHaveBeenCalled();
  const a = await room.join('朋友'),
    b = await room.join('朋友二');
  await send(room, {
    type: 'set-owner',
    seatId: room.view(a.token).self.seatId,
  });
  await start(room, [a, b]);
  expect(await send(room, { type: 'select-game', gameId: 'template' })).toEqual(
    { ok: false, reason: 'end-first' },
  );
  const old = room.view(a.token);
  await send(room, { type: 'end' });
  expect(
    (await send(room, { type: 'select-game', gameId: 'template' })).ok,
  ).toBe(true);
  const after = room.view(a.token);
  expect(after.game!.id).toBe('template');
  expect(after.gameView).toBeNull();
  expect(after.instanceId).not.toBe(old.instanceId);
  expect(after.self).toEqual(old.self);
  expect(after.ownerSeatId).toBe(old.ownerSeatId);
  expect(after.seats.map((seat) => seat.id)).toEqual(
    old.seats.map((seat) => seat.id),
  );
  expect(after.seats.every((seat) => !seat.ready)).toBe(true);
  expect(
    await room.command(a.token, envelope(old, { type: 'ready', ready: true })),
  ).toEqual({ ok: false, reason: 'stale-instance' });
  room = await RoomCoordinator.open(loaders.entries, repository);
  expect(room.view(a.token).game!.id).toBe('template');
  expect(loaders.pokemon).toHaveBeenCalledTimes(1);
  expect(loaders.template).toHaveBeenCalledTimes(2);
});

it('keeps the current game and persisted state intact on load/storage failures and rejects unsupported seat counts', async () => {
  const repository = new Repository(),
    loaders = registry();
  const room = await RoomCoordinator.open(loaders.entries, repository);
  repository.fail = true;
  expect(
    await send(room, { type: 'select-game', gameId: 'pokemon-encounters' }),
  ).toEqual({ ok: false, reason: 'save-or-action-failed' });
  expect(room.view().game).toBeNull();
  expect(repository.value).toBeNull();
  repository.fail = false;
  await send(room, { type: 'select-game', gameId: 'pokemon-encounters' });
  const before = room.view();
  loaders.template.mockRejectedValueOnce(new Error('missing local module'));
  expect(await send(room, { type: 'select-game', gameId: 'template' })).toEqual(
    { ok: false, reason: 'game-load-failed' },
  );
  expect(room.view()).toEqual(before);
  for (let n = 0; n < 6; n++) await room.join(`朋友${n}`);
  expect(await send(room, { type: 'select-game', gameId: 'template' })).toEqual(
    { ok: false, reason: 'too-many-seats' },
  );
  expect(room.view().game!.id).toBe('pokemon-encounters');
  expect(room.view().seats).toHaveLength(6);
});

it('limits owner seat management, renames bots after ending, and removes into a recoverable new lobby atomically', async () => {
  const repository = new Repository();
  let room = new RoomCoordinator(templateRules, templateBot, repository);
  const owner = await room.join('房主');
  const friend = await room.join('朋友');
  const ownerSeat = room.view(owner.token).self.seatId!;
  const friendSeat = room.view(friend.token).self.seatId!;
  await send(room, { type: 'add-bot', name: '电脑' });
  const botSeat = room.view().seats.find((seat) => seat.controller === 'bot')!;
  await send(room, { type: 'set-owner', seatId: ownerSeat });

  expect(room.view(owner.token).capabilities.manageSeats).toBe(true);
  for (const command of [
    { type: 'remove-seat', seatId: botSeat.id },
    { type: 'set-bot-name', seatId: botSeat.id, name: '越权' },
  ] as Command['command'][])
    expect(await send(room, command, friend.token)).toEqual({
      ok: false,
      reason: 'unauthorized',
    });
  expect(
    await send(room, { type: 'remove-seat', seatId: ownerSeat }, owner.token),
  ).toEqual({ ok: false, reason: 'cannot-remove-self' });
  expect(
    await send(
      room,
      { type: 'set-bot-name', seatId: friendSeat, name: '改真人' },
      owner.token,
    ),
  ).toEqual({ ok: false, reason: 'invalid-seat' });
  for (const name of ['', ' '.repeat(3), '长'.repeat(25)])
    expect(
      await send(
        room,
        { type: 'set-bot-name', seatId: botSeat.id, name },
        owner.token,
      ),
    ).toEqual({ ok: false, reason: 'invalid-message' });
  expect(
    (
      await send(
        room,
        { type: 'set-bot-name', seatId: botSeat.id, name: '  豆豆  ' },
        owner.token,
      )
    ).ok,
  ).toBe(true);
  expect(room.view().seats.find((seat) => seat.id === botSeat.id)?.name).toBe(
    '豆豆',
  );

  await start(room, [owner, friend]);
  expect(
    await send(room, { type: 'remove-seat', seatId: friendSeat }, owner.token),
  ).toEqual({ ok: false, reason: 'end-first' });
  expect(
    await send(
      room,
      { type: 'set-bot-name', seatId: botSeat.id, name: '进行中' },
      owner.token,
    ),
  ).toEqual({ ok: false, reason: 'end-first' });
  expect(await send(room, { type: 'end' }, owner.token)).toEqual({
    ok: false,
    reason: 'unauthorized',
  });
  await send(room, { type: 'end' });
  const ended = room.view(owner.token);
  expect(
    await send(
      room,
      { type: 'set-bot-name', seatId: botSeat.id, name: '朋友' },
      owner.token,
    ),
  ).toEqual({ ok: false, reason: 'name-taken' });
  expect(
    (
      await send(
        room,
        { type: 'set-bot-name', seatId: botSeat.id, name: '牌友' },
        owner.token,
      )
    ).ok,
  ).toBe(true);
  expect(room.view(owner.token).instanceId).toBe(ended.instanceId);
  expect(room.view(owner.token).gameView).toEqual(ended.gameView);
  const beforeRemoval = room.view(owner.token);
  const removal = envelope(beforeRemoval, {
    type: 'remove-seat',
    seatId: friendSeat,
  });
  repository.fail = true;
  expect(await room.command(owner.token, removal)).toEqual({
    ok: false,
    reason: 'save-or-action-failed',
  });
  expect(room.view(owner.token)).toEqual(beforeRemoval);
  repository.fail = false;
  const removed = await room.command(owner.token, removal);
  expect(removed.ok).toBe(true);
  expect(await room.command(owner.token, removal)).toEqual(removed);
  const after = room.view(owner.token);
  expect(after.instanceId).not.toBe(ended.instanceId);
  expect(after.status).toBe('lobby');
  expect(after.gameView).toBeNull();
  expect(after.ownerSeatId).toBe(ownerSeat);
  expect(after.seats.map((seat) => [seat.id, seat.name, seat.ready])).toEqual([
    [ownerSeat, '房主', false],
    [botSeat.id, '牌友', true],
  ]);
  expect(after.seats.map((seat) => seat.avatarId)).toEqual(
    beforeRemoval.seats
      .filter((seat) => seat.id !== friendSeat)
      .map((seat) => seat.avatarId),
  );
  expect(() => room.view(friend.token)).toThrow('invalid-identity');
  expect(repository.value!.history).toEqual([]);
  expect(
    repository.saved
      .slice()
      .reverse()
      .find((save) => save.instanceId === ended.instanceId)!.status,
  ).toBe('ended');
  expect(
    await room.command(owner.token, envelope(ended, { type: 'replay' })),
  ).toEqual({ ok: false, reason: 'stale-instance' });
  room = new RoomCoordinator(templateRules, templateBot, repository);
  expect(room.view(owner.token).status).toBe('lobby');
  expect(room.view(owner.token).capabilities.manageSeats).toBe(true);
  await send(room, { type: 'remove-seat', seatId: ownerSeat });
  expect(room.view().ownerSeatId).toBeNull();
  expect(() => room.view(owner.token)).toThrow('invalid-identity');
});

it('ends and switches in one transaction, preserving the old game on failures and retrying the instance-changing receipt', async () => {
  const repository = new Repository();
  const loaders = registry();
  const room = await RoomCoordinator.open(loaders.entries, repository);
  await send(room, { type: 'select-game', gameId: 'pokemon-encounters' });
  const owner = await room.join('房主');
  const friend = await room.join('朋友');
  await send(room, {
    type: 'set-owner',
    seatId: room.view(owner.token).self.seatId,
  });
  await start(room, [owner, friend]);
  const before = room.view(room.hostToken);
  const lateAction = flip(room.view(friend.token));
  const input = envelope(before, {
    type: 'select-game',
    gameId: 'template',
    endCurrent: true,
  });
  const listener = vi.fn();
  room.subscribe(listener);
  expect(await room.command(owner.token, input)).toEqual({
    ok: false,
    reason: 'unauthorized',
  });
  loaders.template.mockRejectedValueOnce(new Error('module unavailable'));
  expect(await room.command(room.hostToken, input)).toEqual({
    ok: false,
    reason: 'game-load-failed',
  });
  expect(room.view(room.hostToken)).toEqual(before);
  repository.fail = true;
  const transactionCount = repository.transactions.length;
  expect(await room.command(room.hostToken, input)).toEqual({
    ok: false,
    reason: 'save-or-action-failed',
  });
  expect(room.view(room.hostToken)).toEqual(before);
  expect(repository.transactions).toHaveLength(transactionCount);
  expect(listener).not.toHaveBeenCalled();
  repository.fail = false;
  const reply = await room.command(room.hostToken, input);
  expect(reply.ok).toBe(true);
  expect(await room.command(room.hostToken, input)).toEqual(reply);
  expect(listener).toHaveBeenCalledTimes(1);
  const transaction = repository.transactions.at(-1)!;
  expect(transaction.extras?.journal).toHaveLength(1);
  expect(transaction.extras!.journal![0]).toMatchObject({
    instanceId: before.instanceId,
    revision: before.revision + 1,
    status: 'ended',
    endReason: '管理员结束',
    decisionClocks: [],
  });
  expect(transaction.value.status).toBe('lobby');
  expect(transaction.value.manifest!.id).toBe('template');
  const after = room.view(owner.token);
  expect(after.self.seatId).toBe(before.ownerSeatId);
  expect(after.ownerSeatId).toBe(before.ownerSeatId);
  expect(after.seats.map((seat) => [seat.id, seat.avatarId])).toEqual(
    before.seats.map((seat) => [seat.id, seat.avatarId]),
  );
  expect(after.seats.every((seat) => !seat.ready)).toBe(true);
  expect(after.instanceId).not.toBe(before.instanceId);
  expect(await room.command(friend.token, lateAction)).toEqual({
    ok: false,
    reason: 'stale-instance',
  });
  const restored = await RoomCoordinator.open(loaders.entries, repository);
  expect(restored.view(owner.token).instanceId).toBe(after.instanceId);
  expect(restored.view(owner.token).game!.id).toBe('template');
});

it.each([true, false])(
  'returns Box end to a recoverable lobby with the start join setting %s',
  async (open) => {
    const { repository, players, room: original } = await pokemon();
    let room = original;
    const owner = room.view(players[0]!.token).self.seatId!;
    await send(room, { type: 'set-owner', seatId: owner });
    await send(room, { type: 'join-open', open });
    await start(room, players);
    expect(repository.value!.joinOpenBeforeStart).toBe(open);
    expect(room.view().joinOpen).toBe(false);
    room = new RoomCoordinator(rules, bot, repository);
    const before = room.view();
    const request = envelope(before, { type: 'end', returnToLobby: true });
    expect(await send(room, request.command, players[0]!.token)).toEqual({
      ok: false,
      reason: 'unauthorized',
    });
    repository.fail = true;
    expect(await room.command(room.hostToken, request)).toEqual({
      ok: false,
      reason: 'save-or-action-failed',
    });
    expect(room.view()).toEqual(before);
    repository.fail = false;
    const reply = await room.command(room.hostToken, request);
    expect(reply.ok).toBe(true);
    expect(await room.command(room.hostToken, request)).toEqual(reply);
    expect(room.commandStatus(room.hostToken, request)).toEqual({
      status: 'completed',
      reply,
    });
    const lobby = room.view();
    expect(lobby.status).toBe('lobby');
    expect(lobby.joinOpen).toBe(open);
    expect(lobby.instanceId).not.toBe(before.instanceId);
    expect(lobby.ownerSeatId).toBe(owner);
    expect(lobby.gameView).toBeNull();
    expect(
      lobby.seats.map((seat) => [seat.id, seat.avatarId, seat.ready]),
    ).toEqual(before.seats.map((seat) => [seat.id, seat.avatarId, false]));
    const transaction = repository.transactions.at(-1)!;
    expect(transaction.extras!.journal![0]).toMatchObject({
      instanceId: before.instanceId,
      status: 'ended',
      endReason: '管理员结束',
    });
    room = new RoomCoordinator(rules, bot, repository);
    expect(room.view().status).toBe('lobby');
    expect(room.view().joinOpen).toBe(open);
    expect(room.view(players[0]!.token).self.seatId).toBe(owner);
    if (open)
      await expect(room.join('新朋友')).resolves.toHaveProperty('token');
    else await expect(room.join('新朋友')).rejects.toThrow('joining-closed');
  },
);

it('rejects playing saves missing the original lobby join preference', async () => {
  const { room, repository, players } = await pokemon();
  await start(room, players);
  delete repository.value!.joinOpenBeforeStart;
  const original = structuredClone(repository.value);
  expect(() => new RoomCoordinator(rules, bot, repository)).toThrow(
    'damaged-save',
  );
  expect(repository.value).toEqual(original);
});

it('preserves a closed lobby join setting through ordinary end and replay', async () => {
  const { room, players } = await pokemon();
  await send(room, { type: 'join-open', open: false });
  await start(room, players);
  await send(room, { type: 'end' });
  expect(room.view().status).toBe('ended');
  expect((await send(room, { type: 'replay' })).ok).toBe(true);
  expect(room.view().joinOpen).toBe(false);
});
