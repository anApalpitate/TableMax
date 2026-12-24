import { describe, expect, it } from 'vitest';
import type { RoomView } from '@tablemax/protocol';
import { roomPrompt } from './room-prompt';

const host = {
  game: { id: 'example', min: 1 },
  self: { role: 'host', seatId: null },
  seats: [{ id: 'a', controller: 'human', ready: false }],
  actions: [],
  revision: 1,
  instanceId: 'room',
  branch: 1,
  playMode: 'play',
  paused: false,
  capabilities: { control: true },
  status: 'lobby',
} as unknown as RoomView;
const ready = {
  ...host,
  revision: 2,
  seats: [{ ...host.seats[0]!, ready: true }],
};
const playing = {
  ...ready,
  revision: 3,
  status: 'playing',
  gameView: {},
} as RoomView;
const waiting = {
  ...playing,
  self: { role: 'player', seatId: 'a' },
  decisionId: null,
} as RoomView;
const active = {
  ...waiting,
  revision: 4,
  decisionId: 'decision',
  actions: [{}],
};
describe('room prompt eligibility', () => {
  it('distinguishes readiness, a successful start, and repeated projections', () => {
    expect(roomPrompt(host, ready)).toBe('ready');
    expect(roomPrompt(ready, playing)).toBe('started');
    expect(roomPrompt(ready, { ...ready, revision: 3 })).toBeNull();
    expect(roomPrompt(null, playing)).toBeNull();
    expect(roomPrompt(ready, { ...playing, branch: 2 })).toBeNull();
    expect(
      roomPrompt(host, { ...ready, game: { ...ready.game!, min: 2 } }),
    ).toBeNull();
  });
  it('requires a newly actionable ordinary human turn', () => {
    expect(roomPrompt(waiting, active, () => true)).toBe('turn');
    expect(roomPrompt(waiting, active, () => false)).toBeNull();
    expect(roomPrompt(waiting, active)).toBeNull();
    expect(
      roomPrompt(
        active,
        { ...active, decisionId: 'other', revision: 5 },
        () => true,
      ),
    ).toBeNull();
    for (const override of [
      { paused: true },
      { actions: [] },
      { branch: 2 },
      { decisionId: null },
      { playMode: 'test' as const },
      { self: host.self },
      { seats: [{ ...ready.seats[0]!, controller: 'bot' as const }] },
    ])
      expect(
        roomPrompt(waiting, { ...active, ...override }, () => true),
      ).toBeNull();
  });
});
