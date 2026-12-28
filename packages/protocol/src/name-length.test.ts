import { describe, expect, it } from 'vitest';
import {
  CommandSchema,
  JoinSchema,
  playerNameError,
  playerNameLength,
  playerNameTaken,
  normalizePlayerName,
} from './index';

describe('player nickname length', () => {
  it.each([
    ['中文名字一共八字', 16, true],
    ['中文名字一共九个字', 18, false],
    ['abcdefghijklmnop', 16, true],
    ['abcdefghijklmnopq', 17, false],
    ['阿明abcdefghijkl', 16, true],
    ['阿明abcdefghijklm', 17, false],
    ['ＡＢＣＤＥＦＧＨ', 16, true],
    ['😀'.repeat(8), 16, true],
    ['😀'.repeat(9), 18, false],
    ['👨‍👩‍👧‍👦'.repeat(8), 16, true],
    ['e\u0301'.repeat(8), 16, true],
    ['  阿明  ', 4, true],
    ['', 0, false],
  ])('counts %s as %i units', (name, units, valid) => {
    expect(playerNameLength(name)).toBe(units);
    expect(playerNameError(name) === null).toBe(valid);
    expect(JoinSchema.safeParse({ name }).success).toBe(valid);
    for (const type of ['add-bot', 'set-bot-name', 'set-seat-name']) {
      expect(
        CommandSchema.safeParse({
          actionId: 'test-name-limit',
          instanceId: '11111111-1111-4111-8111-111111111111',
          revision: 0,
          branch: 0,
          command: {
            type,
            name,
            ...(type === 'add-bot' ? {} : { seatId: 'seat' }),
          },
        }).success,
      ).toBe(valid);
    }
  });
  it('ignores invisible characters only for comparison and rejects empty spellings', () => {
    const seats = [{ id: 'a', name: '小明' }];
    for (const gap of [
      ' ',
      '   ',
      '\t',
      '\u3000\u00a0',
      '\u2009\u2028',
      '\t\u0000 \u200d',
      '\u0000',
      '\u0001',
      '\u007f',
      '\u0085',
      '\u200b',
      '\u200c',
      '\u200d',
      '\u00ad',
      '\u2060',
      '\ufeff',
      '\ufe0f',
      '\u034f',
      '\u202e',
      '\u3164',
      '\u2800',
      '\u{E0100}',
    ]) {
      expect(JoinSchema.safeParse({ name: ' ' + gap + ' ' }).success).toBe(
        false,
      );
      expect(playerNameTaken('小' + gap + '明', seats)).toBe(true);
      expect(
        playerNameTaken('小明', [{ id: 'a', name: '小' + gap + '明' }]),
      ).toBe(true);
      expect(playerNameTaken('小' + gap + '明', seats, 'a')).toBe(false);
    }
    for (const name of [
      '\u0301',
      '\u20dd\t\u200d',
      '\u2066\u200a\u2800\u2069',
    ]) {
      expect(playerNameError(name)).toBe('请输入昵称。');
    }
    expect(playerNameTaken('Ａ\t  b', [{ id: 'b', name: 'a B' }])).toBe(true);
    expect(playerNameTaken('e \u0301', [{ id: 'c', name: 'É' }])).toBe(true);
    expect(normalizePlayerName('小  明')).toBe('小  明');
    expect(normalizePlayerName('👨‍👩‍👧‍👦')).toBe('👨‍👩‍👧‍👦');
    expect(playerNameTaken('e\u200d\u0301', [{ id: 'a', name: 'É' }])).toBe(
      true,
    );
    expect(playerNameTaken('爸\u00ad爸', [{ id: 'a', name: '儿子' }])).toBe(
      true,
    );
  });
  it('also checks expansion caused by generation reversal', () => {
    expect(playerNameLength('dad dad dad dad')).toBe(15);
    expect(playerNameError('dad dad dad dad')).toContain('转换后');
    expect(JoinSchema.safeParse({ name: 'dad dad dad dad' }).success).toBe(
      false,
    );
  });
  it('bounds raw combining text even when it paints as a short name', () => {
    expect(playerNameError('a' + '\u0301'.repeat(128))).not.toBeNull();
  });
});
