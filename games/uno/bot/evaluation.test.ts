import { expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import type { JsonValue } from '../../../packages/game-sdk/src/index';
import { evaluateBotMatch } from '../../../tools/analysis/bots/evaluate';
import type { EvaluationCheckpoint } from '../../../tools/analysis/bots/evaluate';
import { bot, rules } from '..';

const fixture = {
  rules,
  seed: 781,
  seats: [
    { id: 'seat-1', strategy: bot, difficulty: 'default' },
    { id: 'seat-2', strategy: bot, difficulty: 'doubao' },
    { id: 'seat-3', strategy: bot, difficulty: 'juewu' },
    { id: 'seat-4', strategy: bot, difficulty: 'default' },
  ] as const,
};

it('records identical logical actions and isolates a reused projection buffer from seat observers', async () => {
  const digest = createHash('sha256');
  const reference = await evaluateBotMatch(fixture, {
    maxSteps: 32,
    onStep: (e) => {
      digest.update(JSON.stringify(e)).update('\n');
    },
  });
  const buffer: Record<string, JsonValue> = {};
  const sharedProjection = {
    ...rules,
    project(...args: Parameters<typeof rules.project>) {
      const view = rules.project(...args) as Record<string, JsonValue>;
      for (const k of Object.keys(buffer)) delete buffer[k];
      return Object.assign(buffer, view);
    },
  };
  const observer = {
    ...bot,
    observe(input: Parameters<NonNullable<typeof bot.observe>>[0]) {
      const result = bot.observe!(input);
      (input.view as Record<string, JsonValue>).self = null;
      return result;
    },
  };
  const measured = await evaluateBotMatch(
    {
      ...fixture,
      rules: sharedProjection,
      seats: fixture.seats.map((s) => ({ ...s, strategy: observer })),
    },
    { maxSteps: 32, recordActions: true },
  );
  expect(measured.actionTrace).toBe(digest.digest('hex'));
  expect(measured.checkpoint).toEqual(reference.checkpoint);
  expect(measured.publicResult).toEqual(reference.publicResult);
});

it('checks membership in the original legal list even if the bot edits the choices it received', async () => {
  const listedRules = { ...rules };
  delete listedRules.isLegalAction;
  expect(listedRules.isLegalAction).toBeUndefined();
  const list = vi.fn(listedRules.legalActions);
  const editingBot = {
    ...bot,
    async decide(input: Parameters<typeof bot.decide>[0]) {
      const invalid = { type: 'does-not-exist' };
      (input.actions as JsonValue[]).push(invalid);
      return { action: invalid, memory: null };
    },
  };
  await expect(
    evaluateBotMatch(
      {
        ...fixture,
        rules: {
          ...listedRules,
          legalActions: list,
          validateAction: (a) => a as JsonValue,
        },
        seats: fixture.seats.map((s) => ({ ...s, strategy: editingBot })),
      },
      { maxSteps: 2, recordActions: true },
    ),
  ).rejects.toThrow('Illegal evaluation action');
  expect(list).toHaveBeenCalledTimes(1);
});

it('preserves lazy forks when the rule implementation updates its input in place', async () => {
  const mutable = {
    ...rules,
    apply(...args: Parameters<typeof rules.apply>) {
      const next = rules.apply(...args);
      Object.assign(args[0] as Record<string, JsonValue>, next.state);
      return { ...next, state: args[0] };
    },
  };
  const match = { ...fixture, rules: mutable };
  let fork: (() => EvaluationCheckpoint) | undefined;
  const withFork = await evaluateBotMatch(match, {
    maxSteps: 30,
    onDecision(_d, save) {
      fork ??= save;
    },
  });
  const start = fork!();
  const copy = structuredClone(start);
  const resumed = await evaluateBotMatch(match, {
    maxSteps: 30,
    checkpoint: start,
    recordActions: true,
  });
  expect(resumed.checkpoint).toEqual(withFork.checkpoint);
  expect(fork!()).toEqual(copy);
  expect(start).toEqual(copy);
});

it('uses the same committed trace when a seeded mixed UNO match is resumed', async () => {
  const first = await evaluateBotMatch(fixture, { maxSteps: 17 });
  expect(first.outcome).toBe('step-limit');
  expect(first.checkpoint.steps).toBe(17);
  const restarted = await evaluateBotMatch(fixture, {
    maxSteps: 15000,
    checkpoint: JSON.parse(JSON.stringify(first.checkpoint)),
  });
  const uninterrupted = await evaluateBotMatch(fixture, { maxSteps: 15000 });
  expect(uninterrupted.outcome).toBe('ended');
  expect(uninterrupted.publicResult).toMatchObject({
    phase: 'ended',
    winners: [expect.any(String)],
  });
  expect(restarted).toEqual(uninterrupted);
  await expect(
    evaluateBotMatch(
      { ...fixture, seed: 782 },
      { maxSteps: 15000, checkpoint: first.checkpoint },
    ),
  ).rejects.toThrow('does not match');
}, 30_000);

it('rejects an injected illegal action before emitting any committed trace step', async () => {
  const first = await evaluateBotMatch(fixture, { maxSteps: 1 });
  const snapshot = structuredClone(first.checkpoint);
  const step = vi.fn();
  const badBot = {
    ...bot,
    async decide() {
      return {
        action: { type: 'play', cardId: 'unknown-card' },
        memory: null,
      };
    },
  };
  await expect(
    evaluateBotMatch(
      {
        ...fixture,
        seats: fixture.seats.map((seat) => ({ ...seat, strategy: badBot })),
      },
      { maxSteps: 5, checkpoint: first.checkpoint, onStep: step },
    ),
  ).rejects.toThrow('Illegal evaluation action');
  expect(step).not.toHaveBeenCalled();
  expect(first.checkpoint).toEqual(snapshot);
});

it('leaves the current checkpoint unchanged when a strategy is cancelled', async () => {
  const start = await evaluateBotMatch(fixture, { maxSteps: 1 });
  const controller = new AbortController();
  const cancelledBot = {
    ...bot,
    async decide() {
      controller.abort();
      throw new Error('Aborted');
    },
  };
  const result = await evaluateBotMatch(
    {
      ...fixture,
      seats: fixture.seats.map((seat) => ({ ...seat, strategy: cancelledBot })),
    },
    { maxSteps: 5, checkpoint: start.checkpoint, signal: controller.signal },
  );
  expect(result.outcome).toBe('cancelled');
  expect(result.checkpoint).toEqual(start.checkpoint);
});
