import { it, expect } from 'vitest';
import type { Command } from '@tablemax/protocol';
import { RoomCoordinator, hash, token } from './room';
import type { Save, SaveRepository } from './model';
import { rules, bot } from '../../../games/template';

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
it('rejects oversized names and unsupported stored names without changing seats', async () => {
  const repository = new Repository();
  let room = new RoomCoordinator(rules, bot, repository);
  await expect(room.join('中文名字一共九个字')).rejects.toThrow('invalid-name');
  expect(room.view().seats).toHaveLength(0);
  const key = token();
  const original = await room.join('中文名字一共八字', key);
  room = new RoomCoordinator(rules, bot, repository);
  expect(await room.join('中文名字一共八字', key)).toEqual(original);
  expect(room.view().seats).toHaveLength(1);
  repository.value!.seats[0]!.name = '这是已有存档中保留的较长姓名';
  const before = structuredClone(repository.value);
  expect(() => new RoomCoordinator(rules, bot, repository)).toThrow(
    'damaged-save',
  );
  expect(repository.value).toEqual(before);
});
it('restores names accepted at the previous validation boundary without admitting new invisible names', async () => {
  const repository = new Repository();
  let room = new RoomCoordinator(rules, bot, repository);
  const key = token();
  const original = await room.join('旧名', key);
  const seat = repository.value!.seats[0]!;
  for (const spelling of ['\u200d', 'd\u00adad', '小\u200c明']) {
    seat.name = spelling;
    const before = structuredClone(repository.value);
    room = new RoomCoordinator(rules, bot, repository);
    expect(room.view(original.token).seats[0]!.name).toBe(spelling);
    expect(await room.join('旧名', key)).toEqual(original);
    if (spelling === '\u200d')
      await expect(room.join(spelling, token())).rejects.toThrow(
        'invalid-name',
      );
    else
      await expect(
        room.join(spelling === '小\u200c明' ? '小明' : '儿子'),
      ).rejects.toThrow('name-taken');
    expect(repository.value).toEqual(before);
  }
  for (const invalid of ['\u200b', '爸爸', ' 旧名 ']) {
    seat.name = invalid;
    expect(() => new RoomCoordinator(rules, bot, repository)).toThrow(
      'damaged-save',
    );
  }
});
function run(
  room: RoomCoordinator,
  command: Command['command'],
  credential = room.hostToken,
) {
  const view = room.view(credential);
  return room.command(credential, {
    actionId: token(),
    instanceId: view.instanceId,
    revision: view.revision,
    branch: view.branch,
    command,
  });
}
it('recovers simultaneous and lost join replies after restart without storing plaintext credentials', async () => {
  const repository = new Repository();
  let room = new RoomCoordinator(rules, bot, repository);
  const key = token();
  const replies = await Promise.all([
    room.join('朋友', key),
    room.join('朋友', key),
  ]);
  expect(replies[0]).toEqual(replies[1]);
  expect(room.view().seats).toHaveLength(1);
  const serialized = JSON.stringify(repository.value);
  expect(serialized).not.toContain(replies[0]!.token);
  expect(serialized).not.toContain(key);
  expect(serialized).toContain(hash(key));
  room = new RoomCoordinator(rules, bot, repository);
  expect(await room.join('朋友', key)).toEqual(replies[0]);
  expect(room.view().revision).toBe(1);
  await expect(room.join('另一名字', key)).rejects.toThrow(
    'session-request-conflict',
  );
  await run(room, { type: 'join-open', open: false });
  expect(await room.join('朋友', key)).toEqual(replies[0]);
  await expect(room.join('新人', token())).rejects.toThrow('joining-closed');
});
it('does not occupy a seat when persisting admission fails and can retry the same request', async () => {
  const repository = new Repository();
  const room = new RoomCoordinator(rules, bot, repository);
  const key = token();
  repository.fail = true;
  await expect(room.join('朋友', key)).rejects.toThrow('disk full');
  expect(room.view().seats).toHaveLength(0);
  repository.fail = false;
  const result = await room.join('朋友', key);
  expect(await room.join('朋友', key)).toEqual(result);
  expect(room.view().seats).toHaveLength(1);
});
it('normalizes new names before duplicate checks and preserves normalized names and receipts', async () => {
  const repository = new Repository();
  let room = new RoomCoordinator(rules, bot, repository);
  const key = token();
  const original = await room.join('  爸爸  ', key);
  expect(room.view(original.token).seats[0]!.name).toBe('儿子');
  const before = room.view();
  await expect(room.join('儿子')).rejects.toThrow('name-taken');
  expect(room.view()).toEqual(before);
  room = new RoomCoordinator(rules, bot, repository);
  expect(room.view(original.token).seats[0]!.name).toBe('儿子');
  expect(await room.join('  爸爸  ', key)).toEqual(original);
  expect(room.view().seats).toHaveLength(1);
  expect(room.view().seats[0]!.name).toBe('儿子');
});
it('rejects legacy bindings without altering them and restores valid current phone identity', async () => {
  const repository = new Repository();
  let room = new RoomCoordinator(rules, bot, repository);
  const joinKey = token();
  const original = await room.join('朋友', joinKey);
  const seatId = room.view(original.token).self.seatId!;
  const valid = structuredClone(repository.value);
  repository.value!.bindings = {
    [hash(token())]: { seatId, expires: Date.now() + 120000 },
  };
  const legacy = structuredClone(repository.value);
  expect(() => new RoomCoordinator(rules, bot, repository)).toThrow(
    'damaged-save',
  );
  expect(repository.value).toEqual(legacy);
  repository.value = valid;
  room = new RoomCoordinator(rules, bot, repository);
  expect(room.view(original.token).self.seatId).toBe(seatId);
  expect(await room.join('朋友', joinKey)).toEqual(original);
  const view = room.view(room.hostToken);
  expect(
    await room.command(room.hostToken, {
      actionId: token(),
      instanceId: view.instanceId,
      revision: view.revision,
      branch: view.branch,
      command: { type: 'rebind', seatId },
    }),
  ).toEqual({ ok: false, reason: 'invalid-message' });
  await run(room, { type: 'join-open', open: false });
  expect(repository.value!.bindings).toBeUndefined();
  await run(room, { type: 'remove-seat', seatId });
  await expect(room.join('朋友', joinKey)).rejects.toThrow(
    'session-request-revoked',
  );
});
it('replays with the same ordered seats and identities, fresh readiness and isolated old commands', async () => {
  const repository = new Repository();
  let room = new RoomCoordinator(rules, bot, repository);
  const a = await room.join('甲', token());
  const b = await room.join('乙', token());
  await run(room, { type: 'add-bot', name: '电脑' });
  await run(room, {
    type: 'order',
    seats: room
      .view()
      .seats.map((s) => s.id)
      .reverse(),
  });
  await run(room, { type: 'ready', ready: true }, a.token);
  await run(room, { type: 'ready', ready: true }, b.token);
  await run(room, { type: 'start' });
  const old = room.view(a.token);
  const obsolete = {
    actionId: token(),
    instanceId: old.instanceId,
    revision: old.revision,
    branch: old.branch,
    command: { type: 'ready' as const, ready: true },
  };
  await run(room, { type: 'end' });
  const before = room.view(a.token);
  const request = {
    ...obsolete,
    revision: before.revision,
    command: { type: 'replay' as const },
  };
  expect(await room.command(b.token, request)).toEqual({
    ok: false,
    reason: 'unauthorized',
  });
  const accepted = await room.command(room.hostToken, request);
  expect(accepted.ok).toBe(true);
  expect(await room.command(room.hostToken, request)).toEqual(accepted);
  const after = room.view(a.token);
  expect(after.instanceId).not.toBe(old.instanceId);
  expect(after.gameView).toBeNull();
  expect(after.seats.map((s) => s.id)).toEqual(before.seats.map((s) => s.id));
  expect(after.seats.every((s) => s.ready === (s.controller === 'bot'))).toBe(
    true,
  );
  expect(after.self).toEqual(before.self);
  expect(after.ownerSeatId).toBe(before.self.seatId);
  expect(room.view(room.hostToken).history).toEqual([]);
  expect(await room.command(a.token, obsolete)).toEqual({
    ok: false,
    reason: 'stale-instance',
  });
  room = new RoomCoordinator(rules, bot, repository);
  expect(room.view(a.token).self).toEqual(before.self);
  expect(await run(room, { type: 'start' })).toEqual({
    ok: false,
    reason: 'not-ready',
  });
  await run(room, { type: 'ready', ready: true }, a.token);
  await run(room, { type: 'ready', ready: true }, b.token);
  expect((await run(room, { type: 'start' })).ok).toBe(true);
  await run(room, { type: 'end' });
  await run(room, { type: 'new-room' });
  expect(room.view().seats).toEqual([]);
  expect(() => room.identity(a.token)).toThrow('invalid-identity');
  const first = await room.join('新房首位');
  expect(room.view().ownerSeatId).toBe(room.view(first.token).self.seatId);
});
it('keeps the finished match intact when replay storage fails', async () => {
  const repository = new Repository();
  const room = new RoomCoordinator(rules, bot, repository);
  const a = await room.join('甲');
  const b = await room.join('乙');
  await run(room, { type: 'ready', ready: true }, a.token);
  await run(room, { type: 'ready', ready: true }, b.token);
  await run(room, { type: 'start' });
  await run(room, { type: 'end' });
  const before = room.view(a.token);
  repository.fail = true;
  expect(await run(room, { type: 'replay' })).toEqual({
    ok: false,
    reason: 'save-or-action-failed',
  });
  expect(room.view(a.token)).toEqual(before);
});

it('claims the displayed name once across concurrent joins, offline seats, bots and renames', async () => {
  const repository = new Repository();
  const room = new RoomCoordinator(rules, bot, repository);
  const key = token();
  const [winner, other] = await Promise.allSettled([
    room.join('Lily', key),
    room.join(' ｌＩＬＹ ', token()),
  ]);
  expect(winner.status).toBe('fulfilled');
  expect(other).toMatchObject({
    status: 'rejected',
    reason: { message: 'name-taken' },
  });
  expect(room.view().seats).toHaveLength(1);
  const a = await room.join('Lily', key);
  for (const name of ['\t\u200b\u2066 ', '\u0001\u0000', '\u0301\u200c']) {
    await expect(room.join(name, token())).rejects.toThrow('invalid-name');
  }
  const b = await room.join('月亮');
  for (const name of [
    '月  亮',
    '月\t亮',
    '月 \u0000\u3000亮',
    '月\u200d亮',
    '月\u200c亮',
    '月\u00ad亮',
  ]) {
    await expect(room.join(name)).rejects.toThrow('name-taken');
    expect(
      await run(room, {
        type: 'set-seat-name',
        seatId: room.view(a.token).self.seatId!,
        name,
      }),
    ).toMatchObject({ ok: false, reason: 'name-taken' });
  }
  const first = room.view(a.token).self.seatId!;
  const second = room.view(b.token).self.seatId!;
  const before = room.view();
  for (const command of [
    { type: 'set-seat-name', seatId: second, name: 'LILY' },
    { type: 'set-seat-name', seatId: first, name: ' 月亮 ' },
    { type: 'add-bot', name: 'Lily' },
  ] as const)
    expect(await run(room, command)).toEqual({
      ok: false,
      reason: 'name-taken',
    });
  expect(room.view()).toEqual(before);
  expect(
    (await run(room, { type: 'set-seat-name', seatId: first, name: 'lily' }))
      .ok,
  ).toBe(true);
  expect((await run(room, { type: 'add-bot', name: '水獭' })).ok).toBe(true);
  const seat = room.view().seats.find((s) => s.controller === 'bot')!;
  const saved = room.view();
  expect(
    await run(room, { type: 'set-bot-name', seatId: seat.id, name: '月亮' }),
  ).toEqual({ ok: false, reason: 'name-taken' });
  await expect(room.join('水獭')).rejects.toThrow('name-taken');
  expect(room.view()).toEqual(saved);
  expect((await run(room, { type: 'remove-seat', seatId: second })).ok).toBe(
    true,
  );
  expect((await room.join('月亮')).duplicateName).toBe(false);
});
