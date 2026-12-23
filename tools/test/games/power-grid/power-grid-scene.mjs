import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const hash = (x) =>
  createHash('sha256').update(JSON.stringify(x)).digest('hex');
const key = 'power-grid-dense';

export function describe(
  rules,
  seats,
  { state, initial, seed, trace, target },
) {
  rules.validateState(state, seats);
  const actor = rules.decisions(state)[0].seatId;
  const projections = {};
  for (const seatId of [null, ...seats]) {
    const view = rules.project(
      state,
      seatId ? { role: 'player', seatId } : { role: 'public' },
    );
    const actions = seatId ? rules.legalActions(state, seatId) : [];
    assert.equal(view.self?.seatId ?? null, seatId);
    for (const seat of seats)
      if (seat !== seatId) assert.equal(view.players[seat].cash, null);
    if (seatId !== actor) assert.deepEqual(actions, []);
    else {
      assert(
        actions.some((a) => a.type === 'build' && a.cityId === target.cityId),
      );
      assert.deepEqual(
        view.buildOptions.find((o) => o.cityId === target.cityId),
        target,
      );
      assert(
        target.connectionCost > 0 &&
          target.cost === target.buildingCost + target.connectionCost &&
          view.self.cash >= target.cost,
      );
    }
    projections[seatId ?? 'host'] = hash({ view, actions });
  }
  return {
    id: 'power-grid-six-build-v1',
    version: rules.manifest.rulesVersion,
    seats,
    actor,
    target,
    initial: hash(initial),
    randomStart: 728,
    randomEnd: seed,
    steps: trace.length,
    traceSha: hash(trace),
    stateSha: hash(state),
    projections,
  };
}

export function pilotScene(work, generate, measure) {
  return async (entry, seats) => {
    assert.equal(entry.key, 'power-grid');
    const file = join(work, 'isolated-scene.json');
    const times = [];
    let baseline, scene;
    for (let i = 0; i < (measure ? 3 : 1); i++) {
      const start = performance.now();
      const fresh = await generate(seats, entry.bot);
      const identity = describe(entry.rules, seats, fresh);
      const built = performance.now();
      if (!baseline) {
        baseline = identity;
        writeFileSync(file, JSON.stringify(fresh), { flag: 'wx' });
      }
      assert.deepEqual(identity, baseline);
      const reload = performance.now();
      scene = JSON.parse(readFileSync(file, 'utf8'));
      assert.deepEqual(describe(entry.rules, seats, scene), baseline);
      times.push({
        buildMs: built - start,
        storeAndCompareMs: reload - built,
        reloadMs: performance.now() - reload,
      });
    }
    writeFileSync(
      join(work, 'scene.json'),
      JSON.stringify({ baseline, times }, null, 2),
    );
    return { state: scene.state, steps: baseline.steps, key };
  };
}

export function checkScene(fixture, baseline) {
  const item = fixture.games[key];
  const { host, player } = item.playing;
  assert.equal(item.stateSha256, baseline.stateSha);
  assert.equal(player.self.seatId, baseline.actor);
  assert.equal(host.self.seatId, null);
  assert.equal(host.self.role, 'host');
  assert.equal(player.self.role, 'player');
  assert.deepEqual(
    player.seats.map((s) => s.id),
    baseline.seats,
  );
  assert.deepEqual(
    player.gameView.buildOptions.find(
      (o) => o.cityId === baseline.target.cityId,
    ),
    baseline.target,
  );
  for (const room of [host, player]) {
    assert.equal(
      hash({ view: room.gameView, actions: room.actions }),
      baseline.projections[room.self.seatId ?? 'host'],
    );
  }
  return {
    game: player.gameView,
    publicGame: host.gameView,
    actions: player.actions,
    decision: { id: player.decisionId },
  };
}
