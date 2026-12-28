import { expect, it } from 'vitest';
import { playerNameError, normalizePlayerName } from '@tablemax/protocol';
import { tableNicknames, botNickname } from './bot-names';
it('chooses unique, valid nicknames even with a fixed draw and reserved seats', () => {
  const seats: { id: string; name: string }[] = [];
  expect(new Set(tableNicknames).size).toBe(tableNicknames.length);
  for (const name of tableNicknames) {
    expect(playerNameError(name)).toBeNull();
    expect(normalizePlayerName(name)).toBe(name);
    expect(botNickname(seats, () => 0)).toBe(name);
    seats.push({ id: String(seats.length), name });
  }
  expect(botNickname(seats, () => 0.5)).toBe('桌友1');
});
