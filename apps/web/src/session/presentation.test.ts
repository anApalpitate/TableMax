import { describe, expect, it, vi } from 'vitest';
import type { RoomView } from '@tablemax/protocol';
import { tableCommand, tableProjection } from './tableAction';
const lookup = vi.hoisted(() => vi.fn());
vi.mock('../game-clients/registry', () => ({ getGameClient: lookup }));
import { changedGameSlots, gameMotionDuration } from './presentation';

describe('saved presentation variant dispatch', () => {
  it('uses the original client for both changes and lifetime', () => {
    const releaseRef = 'a'.repeat(64);
    const savedChanges = vi.fn(() => ['event:37', 'seat:4']);
    lookup.mockImplementation((id, variant, release) =>
      id === 'pokemon-encounters' &&
      variant === 'original' &&
      release === releaseRef
        ? { savedChanges, motionDuration: () => 7300 }
        : { savedChanges: () => ['original'], motionDuration: 1200 },
    );
    const before = { gameView: { revision: 1 } } as unknown as RoomView;
    const after = {
      game: { id: 'pokemon-encounters', variantId: 'original', releaseRef },
      gameView: { revision: 2 },
    } as unknown as RoomView;
    expect(changedGameSlots(before, after)).toEqual(['event:37', 'seat:4']);
    expect(savedChanges).toHaveBeenCalledWith(before.gameView, after.gameView);
    expect(gameMotionDuration(after)).toBe(7300);
    expect(lookup).toHaveBeenLastCalledWith(
      'pokemon-encounters',
      'original',
      releaseRef,
    );
  });
  it('keeps original and game-free fallbacks', () => {
    lookup.mockImplementation(() => ({
      savedChanges: () => ['original'],
      motionDuration: 1200,
    }));
    const original = {
      game: { id: 'pokemon-encounters' },
    } as RoomView;
    expect(gameMotionDuration(original)).toBe(1200);
    expect(lookup).toHaveBeenLastCalledWith(
      'pokemon-encounters',
      undefined,
      undefined,
    );
    expect(changedGameSlots({} as RoomView, {} as RoomView)).toEqual([]);
    expect(gameMotionDuration({} as RoomView)).toBe(1200);
  });
});

const player = {
  instanceId: '0030bd46-ccc1-4451-a04e-581f03accf57',
  branch: 1,
  revision: 12,
  status: 'playing',
  game: { id: 'sample', variantId: 'default' },
  gameView: { self: { seatId: 'B' } },
  self: { role: 'player', seatId: 'B' },
  paused: false,
  capabilities: { control: false, manage: false },
  decisionId: 'vote-b',
  selectionToken: 'vote-b',
  lifecycleActions: [],
} as unknown as RoomView;
const next = { type: 'advance' };
const host: RoomView = {
  ...player,
  gameView: { seats: ['A', 'B'] },
  self: { role: 'host', seatId: null },
  decisionId: null,
  selectionToken: null,
  capabilities: { control: true, manage: true },
  lifecycleActions: [next],
  transferRequests: [
    {
      requestId: 'device',
      seatId: 'A',
      verificationCode: '123456',
      expiresAt: 1,
    },
  ],
};

describe('private table adapter', () => {
  it('leaves pairing information with the platform and preserves one projection', () => {
    const visible = tableProjection(host);
    expect(visible).not.toHaveProperty('transferRequests');
    expect(visible).not.toHaveProperty('botLearning');
    expect(host.transferRequests).toHaveLength(1);
    expect(visible.gameView).not.toHaveProperty('self');
    expect(tableProjection(player).gameView).toEqual(player.gameView);
  });

  it('keeps simultaneous submissions at their original revision and freezes the JSON payload', () => {
    const action = { type: 'bid', amount: 5 };
    const command = tableCommand(
      player,
      { ...player, revision: 14 },
      action,
      'bid',
    );
    action.amount = 33;
    expect(command).toEqual({
      actionId: 'bid',
      instanceId: player.instanceId,
      branch: player.branch,
      revision: 12,
      command: {
        type: 'game',
        decisionId: 'vote-b',
        action: { type: 'bid', amount: 5 },
      },
    });
  });

  it('rejects stale drafts after a decision, branch, seat, game or identity change', () => {
    const submit = (view: RoomView | null) =>
      tableCommand(player, view, { type: 'vote' }, 'vote');
    for (const change of [
      { instanceId: 'other' },
      { branch: 2 },
      { status: 'ended' as const },
      { paused: true },
      { selectionToken: 'different' },
      { decisionId: 'vote-c' },
      { game: { ...player.game!, variantId: 'other' } },
      { self: { role: 'player' as const, seatId: 'A' } },
      { self: host.self },
    ])
      expect(submit({ ...player, ...change })).toBeNull();
    expect(submit(null)).toBeNull();
    expect(
      tableCommand(player, player, { type: 'vote', bad: undefined }, 'vote'),
    ).toBeNull();
  });

  it('only exposes a still authorized lifecycle command to an administrator', () => {
    const command = tableCommand(host, host, { ...next }, 'next');
    expect(command?.command).toEqual({ type: 'lifecycle', action: next });
    expect(tableCommand(host, host, { type: 'vote' }, 'vote')).toBeNull();
    expect(
      tableCommand(host, { ...host, lifecycleActions: [] }, next, 'next'),
    ).toBeNull();
    expect(
      tableCommand(host, { ...host, revision: 13 }, next, 'next'),
    ).toBeNull();
    const owner = {
      ...player,
      capabilities: host.capabilities,
      lifecycleActions: [next],
    };
    expect(tableCommand(owner, player, next, 'next')).toBeNull();
  });
});
