import { expect, it } from 'vitest';
import { cueFor, landingAfterRoll } from './presentation';
it('plays at most one destination after sailing and respects higher results', () => {
  const dock = ['manila:sail', 'manila:arrive:silk'];
  expect(landingAfterRoll(dock)).toBe('dock');
  expect(landingAfterRoll([...dock, 'manila:repair:jade'])).toBe('repair');
  for (const kind of ['result', 'ended', 'plunder'])
    expect(landingAfterRoll([...dock, 'manila:' + kind])).toBeNull();
  expect(cueFor(['manila:auction'])).toBe('auction');
  expect(cueFor(['manila:setup'])).toBe('setup');
  expect(cueFor(['manila:voyage'])).toBe('bell');
});
