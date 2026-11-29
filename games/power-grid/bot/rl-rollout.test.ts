import { expect, it } from 'vitest';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { gridChoices } from '../../../tools/analysis/bots/rl-adapters';
import { rlPilots } from '../../../tools/analysis/bots/rl-pilots';
import { decisionContext } from '../../../tools/analysis/bots/rl-context';
import { rules } from '../rules';
import { pressureAuction } from './test-fixtures';

it('retains the exact legal recommendation and parameter features in all trainable phases', () => {
  const seats = ['S1', 'S2', 'S3'];
  const auction = pressureAuction({ seats, random: new RandomSource(11) }, 4);
  const seatId = auction.actor!;
  for (const phase of [
    'auction',
    'resources',
    'building',
    'powering',
  ] as const) {
    const state = structuredClone(auction);
    state.phase = phase;
    state.players[seatId]!.plants[0]!.resources.oil = 2;
    const actions = rules.legalActions(state, seatId);
    const type = {
      auction: 'bid',
      resources: 'buy-resource',
      building: 'build',
      powering: 'run',
    }[phase];
    const teacher = actions
      .filter((a) => (a as { type: string }).type === type)
      .at(-1)!;
    expect(teacher).toBeDefined();
    const input = {
      view: rules.project(state, { role: 'player', seatId }),
      actions,
      decision: { id: phase, seatId },
      memory: null,
      signal: new AbortController().signal,
      random: new RandomSource(4),
    };
    const choices = gridChoices(input, teacher);
    expect(choices).toContain(teacher);
    expect(choices.length).toBeGreaterThan(1);
    expect(choices.every((a) => actions.includes(a))).toBe(true);
    const candidate = { ...input, actions: choices };
    const encoded = decisionContext['power-grid'](
      candidate,
      rlPilots['power-grid'].encode(candidate),
    );
    expect(encoded.features).toHaveLength(choices.length);
    expect(encoded.features.flat().every(Number.isFinite)).toBe(true);
    expect(encoded.observation.every(Number.isFinite)).toBe(true);
    if (phase === 'auction')
      expect(choices.length).toBeLessThan(actions.length);
  }
});
