import { expect, it, vi } from 'vitest';
import type { Command, RoomView } from '@tablemax/protocol';
import { rules, bot } from '../../../games/modern-art';
import type { ModernArtView } from '../../../games/modern-art/ui/view';
import type { Save, SaveRepository } from './model';
import { RoomCoordinator } from './room';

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
const envelope = (view: RoomView, command: Command['command']): Command => ({
  actionId: crypto.randomUUID(),
  instanceId: view.instanceId,
  branch: view.branch,
  revision: view.revision,
  command,
});
const bid = (view: RoomView, amount: number) =>
  envelope(view, {
    type: 'game',
    decisionId: view.decisionId!,
    action: { type: 'bid', amount },
  });
const pass = (view: RoomView) =>
  envelope(view, {
    type: 'game',
    decisionId: view.decisionId!,
    action: { type: 'pass' },
  });
async function openAuction(count = 3) {
  const repository = new Repository();
  const room = new RoomCoordinator(
    {
      ...rules,
      initialize: (context) =>
        rules.initialize({ ...context, random: { next: () => 0.999999 } }),
    },
    bot,
    repository,
  );
  const players = [];
  for (let index = 0; index < count; index++) {
    const player = await room.join(`玩家 ${index + 1}`);
    players.push(player);
    expect(
      (
        await room.command(
          player.token,
          envelope(room.view(player.token), { type: 'ready', ready: true }),
        )
      ).ok,
    ).toBe(true);
  }
  expect(
    (
      await room.command(
        room.hostToken,
        envelope(room.view(room.hostToken), { type: 'start' }),
      )
    ).ok,
  ).toBe(true);
  const view = room.view(players[0]!.token);
  const game = view.gameView as ModernArtView;
  const card = game.self!.hand.find((card) => card.auctionKind === 'open')!;
  expect(card).toBeDefined();
  expect(
    (
      await room.command(
        players[0]!.token,
        envelope(view, {
          type: 'game',
          decisionId: view.decisionId!,
          action: { type: 'offer', cardId: card.id },
        }),
      )
    ).ok,
  ).toBe(true);
  return { room, repository, players, card };
}

it.each([3, 5])(
  'accepts all %i same-price confirmations once and settles atomically',
  async (count) => {
    const { room, players, card } = await openAuction(count);
    const commands = players.map((player) => pass(room.view(player.token)));
    const before = room.view();
    const replies = await Promise.all(
      players.map((player, index) =>
        room.command(player.token, commands[index]!),
      ),
    );
    expect(replies.every((reply) => reply.ok)).toBe(true);
    expect(room.view().revision).toBe(before.revision + count);
    const game = room.view().gameView as ModernArtView;
    expect(game.auction).toBeNull();
    expect(
      game.players[
        players.map((p) => room.view(p.token).self.seatId)[0]!
      ]!.collection.map((c) => c.id),
    ).toEqual([card.id]);
    expect(game.history.filter((entry) => entry.verb === 'sale')).toHaveLength(
      1,
    );
    expect(await room.command(players[0]!.token, commands[0]!)).toEqual(
      replies[0],
    );
    expect(room.view().revision).toBe(before.revision + count);
  },
);

it('rejects a competing bid and old-price confirmation, then accepts a fresh higher bid', async () => {
  const { room, players } = await openAuction();
  const before = players.map((player) => room.view(player.token));
  const replies = await Promise.all([
    room.command(players[0]!.token, bid(before[0]!, 15)),
    room.command(players[1]!.token, bid(before[1]!, 20)),
  ]);
  expect(replies[0]!.ok).toBe(true);
  expect(replies[1]).toEqual({ ok: false, reason: 'stale-revision' });
  expect(await room.command(players[2]!.token, pass(before[2]!))).toEqual({
    ok: false,
    reason: 'stale-revision',
  });
  const current = room.view(players[2]!.token);
  expect(
    await room.command(players[2]!.token, {
      ...pass(before[2]!),
      revision: current.revision,
    }),
  ).toEqual({ ok: false, reason: 'stale-decision' });
  expect(
    (
      await room.command(
        players[1]!.token,
        bid(room.view(players[1]!.token), 20),
      )
    ).ok,
  ).toBe(true);
  expect((room.view().gameView as ModernArtView).auction!.currentBid).toBe(20);
  expect((room.view().gameView as ModernArtView).auction!.passes).toEqual([]);
});

it('does not replace the price window, consume confirmations, or publish feedback when saving fails', async () => {
  const { room, repository, players } = await openAuction();
  const before = players.map((player) => room.view(player.token));
  const saved = structuredClone(repository.value);
  const listener = vi.fn();
  room.subscribe(listener);
  repository.fail = true;
  const failedBid = bid(before[0]!, 15);
  expect(await room.command(players[0]!.token, failedBid)).toEqual({
    ok: false,
    reason: 'save-or-action-failed',
  });
  expect(room.view().revision).toBe(before[0]!.revision);
  expect(room.view(players[0]!.token).gameView).toEqual(before[0]!.gameView);
  expect(repository.value).toEqual(saved);
  expect(listener).not.toHaveBeenCalled();
  repository.fail = false;
  expect((await room.command(players[1]!.token, pass(before[1]!))).ok).toBe(
    true,
  );
  expect((await room.command(players[0]!.token, failedBid)).ok).toBe(true);
  expect(listener).toHaveBeenCalledTimes(2);
  expect((room.view().gameView as ModernArtView).auction!.passes).toEqual([]);
  expect(await room.command(players[2]!.token, pass(before[2]!))).toEqual({
    ok: false,
    reason: 'stale-revision',
  });
});

it('restores a legacy auction without carrying reminder data into the next save or view', async () => {
  const { room, repository, players } = await openAuction();
  const legacy = {
    countdownSeconds: 100,
    nextCountdownSeconds: 40,
    decisionClocks: [
      { id: crypto.randomUUID(), remainingMs: 15000, startedAt: null },
    ],
  };
  Object.assign(repository.value!, legacy);
  const restored = new RoomCoordinator(rules, bot, repository);
  expect(restored.view().paused).toBe(true);
  for (const player of players)
    expect(restored.view(player.token).gameView).toEqual(
      room.view(player.token).gameView,
    );
  for (const key of Object.keys(legacy)) {
    expect(repository.value).not.toHaveProperty(key);
    expect(restored.view()).not.toHaveProperty(key);
  }
  expect(restored.view()).not.toHaveProperty('decisionClock');
  expect(repository.value!.gameWindow).toBeNull();
});
