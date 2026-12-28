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
  expect(cueFor(['manila:voyage'])).toBe('voyage');
  expect(cueFor(['manila:trade'])).toBe('coin');
  expect(cueFor(['manila:bid'])).toBe('raise');
  expect(cueFor(['manila:place:insurance', 'manila:insurance-income'])).toBe(
    'premium',
  );
  expect(cueFor(['manila:bid', 'manila:auction'])).toBe('auction');
});

it('distinguishes an actual shipyard landing from an insurance payment', () => {
  const finalRoll = ['manila:sail', 'manila:result', 'manila:repair:ginseng'];
  expect(cueFor(finalRoll)).toBe('yard-result');
  expect(landingAfterRoll(finalRoll)).toBeNull();
  expect(cueFor([...finalRoll, 'manila:repair:jade'])).toBe('yard-result');
  expect(cueFor([...finalRoll, 'manila:ended'])).toBe('celebration');
  expect(cueFor([...finalRoll, 'manila:plunder:silk'])).toBe('pirate');
  expect(cueFor(['manila:result', 'manila:insurance-pay'])).toBe('bell');
  expect(cueFor(['manila:insurance-pay'])).toBe('claim');
  expect(cueFor(['manila:result', 'manila:arrive:silk'])).toBe('bell');
});
