import assert from 'node:assert/strict';
import { RandomSource } from '../../../packages/platform-core/src/random.ts';
import { isDirectExecution } from '../../shared/workspace-root.mjs';
import { pilotGame } from '../scenarios/index.mjs';
import { titles } from '../library.mjs';

// A rule and projection walk, separate from the real-room and browser runs.
// Seat choices are based only on a player's own view. Never use the saved
// deck or other people's roles to advise the local strategy.
async function complete(id) {
  assert(titles.includes(id));
  if (id === 'manila') return import('../../../games/manila/index.ts');
  if (id === 'ra') return import('../../../games/ra/index.ts');
  return pilotGame(id);
}
export async function walkMatch(game, count, seed, visit) {
  const { rules, bot } = await complete(game);
  const seats = Array.from({ length: count }, (_, i) => 'seat-' + (i + 1));
  const context = {
    seats,
    random: new RandomSource(seed),
    setup: rules.setup?.defaults,
  };
  const memories = seats.map(() => null);
  const choices = seats.map((_, i) => new RandomSource(seed + 37 + i));
  let state = rules.initialize(context),
    step = 0;
  const phases = new Set(),
    moves = new Set();
  const signal = new AbortController().signal;
  while (step < 4800) {
    const v = rules.project(state, { role: 'public' });
    phases.add(v.phase);
    assert.ok(
      !v.self && !v.deck && !v.hands && !v.racks && !v.roles && !v.sealedBids,
    );
    if (game === 'avalon' && !rules.ended(state))
      assert.equal(v.revealedRoles, null);
    if (
      (game === 'modern-art' || game === 'power-grid') &&
      !rules.ended(state)
    ) {
      for (const p of Object.values(v.players)) assert.equal(p.cash, null);
    }
    if (rules.ended(state)) {
      assert.deepEqual(rules.decisions(state), []);
      rules.validateState(structuredClone(state), seats);
      await visit?.({ v, step, state, context });
      return { count, seed, step, phases: [...phases], moves: [...moves] };
    }
    if (step % 23 === 0)
      state = rules.validateState(structuredClone(state), seats);
    const decisions = rules.decisions(state);
    let action, update;
    if (!decisions.length) {
      const next = rules.lifecycleActions(state);
      assert.equal(next.length, 1, game + ' stalled at ' + v.phase);
      action = next[0];
      await visit?.({ v, step, state, action, context });
      update = rules.applyLifecycle(state, action, context);
    } else {
      const decision =
        decisions.find((d) => d.seatId === v.unoWindow?.seatId) ?? decisions[0];
      const { seatId } = decision;
      const index = seats.indexOf(seatId);
      assert.ok(index >= 0);
      const view = rules.project(state, { role: 'player', seatId });
      if (view.self) assert.equal(view.self.seatId, seatId);
      const actions = rules.legalActions(state, seatId);
      const answer = await bot.decide({
        view,
        actions,
        decision,
        memory: memories[index],
        random: choices[index],
        signal,
        difficulty: 'default',
      });
      action = answer.action;
      memories[index] = bot.validateMemory(answer.memory);
      await visit?.({
        v,
        step,
        state,
        action,
        seatId,
        view,
        actions,
        decision,
        context,
      });
      update = rules.apply(state, action, seatId, context);
    }
    moves.add(action.type);
    state = update.state;
    if (bot.observe)
      for (const [i, seatId] of seats.entries()) {
        memories[i] = bot.observe({
          view: rules.project(state, { role: 'player', seatId }),
          memory: memories[i],
          seatId,
          difficulty: 'default',
        });
      }
    step++;
  }
  throw new Error(game + ' did not finish in ' + step + ' decisions');
}
if (isDirectExecution(import.meta.url)) {
  const games = process.argv.slice(2);
  for (const id of games.length ? games : titles) {
    assert.ok(titles.includes(id));
    const { min, max } = (await complete(id)).rules.manifest.players;
    const runs = [];
    for (let count = min; count <= max; count++)
      runs.push(await walkMatch(id, count, 141 + count));
    console.log(
      JSON.stringify({
        id,
        counts: runs.map((r) => r.count),
        steps: runs.reduce((n, r) => n + r.step, 0),
        phases: [...new Set(runs.flatMap((r) => r.phases))],
        moves: [...new Set(runs.flatMap((r) => r.moves))],
      }),
    );
  }
}
