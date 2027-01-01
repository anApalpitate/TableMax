/** Run from this checkout with node --import tsx apps/web/pilot/manila/verify.ts.
 * This exercises the actual referee and the trial's presentation adapters only.
 * Browser tests separately cover picking, layout, WebGL and session changes. */
import assert from 'node:assert/strict';
import type { RoomView } from '@tablemax/protocol';
import { rules } from '../../../../games/manila/rules';
import {
  turnSeat,
  validateState,
  type State,
} from '../../../../games/manila/rules/state';
import {
  account,
  insurers,
  route,
  remittances,
} from '../../../../games/manila/table/accounts';
import {
  actualCost,
  adjust,
  atPosition,
  initialDraft,
  legal,
  passage,
  replaceCargo,
  steer,
  sameSetup,
  stageModel,
  type Action,
  type ManilaView,
} from '../../../../games/manila/table/voyage';

function expedition(n: number, throws: number[]) {
  let i = 0;
  const seats = Array.from('ABCDE').slice(0, n);
  const context = {
    seats,
    random: {
      next() {
        const v = throws[i++ - 11];
        return v === undefined ? 0.3 : (v - 0.5) / 6;
      },
    },
  };
  let state = rules.initialize(context) as State;
  const move = (a: Action) => {
    const next = rules.apply(state, a, turnSeat(state)!, context).state;
    state = validateState(next, seats);
  };
  const station = (space: string) => move({ type: 'place', space });
  const pass = (count: number) => {
    for (let j = 0; j < count; j++) move({ type: 'pass' });
  };
  function read(
    id: string | null = turnSeat(state),
    options: {
      formal?: boolean;
      control?: boolean;
      branch?: number;
      restored?: boolean;
    } = {},
  ) {
    const self = id
      ? { role: 'player' as const, seatId: id }
      : { role: 'host' as const, seatId: null };
    const gameView = rules.project(
      state,
      id ? { role: 'player', seatId: id } : { role: 'public' },
    ) as ManilaView;
    const view = {
      self,
      gameView,
      seats: seats.map((id, i) => ({ id, name: String(i + 1) })),
      instanceId: 'study',
      branch: options.branch ?? 1,
      restored: options.restored ?? false,
      revision: state.serial,
      decisionId: rules.decisions(state)[0]?.id,
      actions: id ? rules.legalActions(state, id) : [],
      capabilities: { control: options.control ?? id === null },
      lifecycleActions:
        (options.control ?? id === null)
          ? (rules.lifecycleActions?.(state) ?? [])
          : [],
    } as RoomView;
    return passage(
      view,
      options.formal ? rules.ended(state) : state.phase === 'round-result',
    );
  }
  function pledge() {
    const action = read().actions.find((x) => x.type === 'mortgage');
    assert.ok(action);
    move(action);
  }
  function advance() {
    state = validateState(
      rules.applyLifecycle!(state, { type: 'next-voyage' }, context).state,
      seats,
    );
  }
  return { move, station, pass, read, pledge, advance };
}

const load: Extract<Action, { type: 'setup' }> = {
  type: 'setup',
  cargos: ['silk', 'ginseng', 'jade'],
  positions: [3, 3, 3],
};

function checkSetups(count: number) {
  const t = expedition(count, []);
  t.pass(count);
  t.move({ type: 'skip-share' });
  const p = t.read(),
    g = p.g;
  const initial = initialDraft(g).setup;
  const options = new Map([[initial.cargos.join(), initial]]);
  for (const setup of options.values()) {
    for (const id of setup.cargos) {
      const next = replaceCargo(g, setup, id);
      options.set(next.cargos.join(), next);
    }
  }
  assert.equal(options.size, 24);
  const commands = p.actions.filter((a) => a.type === 'setup');
  assert.equal(commands.length, 600);
  for (const command of commands) {
    let draft = options.get(command.cargos.join())!;
    for (let i = 0; i < 3; i++)
      draft = atPosition(draft, i, command.positions[i]!);
    assert.ok(sameSetup(draft, command));
  }
  const observer = t.read(null);
  assert.equal(observer.page, 'wharf');
  assert.equal(observer.self, null);
  const model = stageModel(observer, initialDraft(observer.g), false);
  assert.deepEqual(model.live, []);
  assert.deepEqual(model.boats, []);
  assert.ok(!('shares' in model));
}

function crossing(board: boolean) {
  const t = expedition(3, [4, 3, 3, 4, 4, 3, 1, 3, 4]);
  t.pass(2);
  t.move({ type: 'bid', amount: 1 });
  t.pass(2);
  t.move({ type: 'skip-share' });
  t.move({ ...load, positions: [5, 3, 1] });
  for (const space of [
    'cargo-silk-0',
    'pirate-0',
    'pilot-large',
    'shipyard-0',
    'port-0',
    'cargo-ginseng-0',
    'port-1',
    'cargo-jade-0',
    'insurance',
  ])
    t.station(space);
  const actor = t.read(),
    guest = t.read('C'),
    publicTable = t.read(null);
  const draft = { ...initialDraft(actor.g), selected: 'silk' };
  assert.deepEqual(
    actor.g.boats.map((b) => b.position),
    [13, 10, 7],
  );
  assert.deepEqual(stageModel(actor, draft, false).live, ['stay', 'silk']);
  assert.deepEqual(stageModel(guest, initialDraft(guest.g), false).live, []);
  assert.equal(publicTable.g.self, null);
  assert.equal(legal(guest, 'silk'), undefined);
  const cmd = legal(actor, board ? 'silk' : 'stay');
  assert.ok(cmd);
  t.move(cmd);
  t.pass(3);
  t.move({ type: 'pilot', moves: [] });
  if (!board) {
    const chosen = legal(t.read(), 'shipyard');
    assert.deepEqual(chosen, {
      type: 'plunder',
      cargo: 'ginseng',
      destination: 'shipyard',
    });
    t.move(chosen!);
  }
  const { records, g } = t.read('A');
  assert.ok(records);
  const bill = account(records, 'A')!;
  assert.equal(bill.entry.closingCash, board ? 39 : 42);
  assert.equal(bill.entry.income[board ? 'cargo' : 'piracy'], board ? 15 : 18);
  assert.equal(bill.entry.income.port, 6);
  assert.equal(bill.entry.expenses.placement, 12);
  assert.equal(
    bill.items.reduce((n, line) => n + line.amount, 0),
    bill.net,
  );
  const split = route(g, g.boats[board ? 0 : 1]!);
  assert.equal(
    split.credits.find((x) => x.id === 'A')?.amount,
    board ? 15 : 18,
  );
  assert.equal(
    remittances(g)
      .filter((item) => item.seat === 0)
      .reduce((sum, item) => sum + item.amount, 0),
    board ? 21 : 24,
  );
  assert.equal(g.market.ginseng, board ? 5 : 0);
  const legacy = { ...records };
  delete legacy.finance;
  assert.equal(account(legacy, 'A'), null);
}

function pirates() {
  const t = expedition(5, [5, 5, 5, 5, 5, 5, 1, 1, 1]);
  t.move({ type: 'bid', amount: 17 });
  t.pass(4);
  t.move({ type: 'buy-share', cargo: 'nutmeg' });
  t.move(load);
  for (const job of [
    'pirate-0',
    'pirate-1',
    'pilot-small',
    'pilot-large',
    'insurance',
    'cargo-silk-0',
    'cargo-jade-0',
    'cargo-ginseng-0',
    'port-0',
    'shipyard-0',
  ])
    t.station(job);
  const current = t.read();
  assert.deepEqual(stageModel(current, initialDraft(current.g), false).live, [
    'stay',
    'silk',
    'ginseng',
    'jade',
  ]);
  t.move({ type: 'board', cargo: 'silk' });
  t.move({ type: 'board', cargo: null });
  assert.equal(t.read().captain, 'B');
  t.pass(5);
  const small = t.read();
  assert.equal(small.g.phase, 'pilot-small');
  const s = adjust(small.actions, [], 'silk', -1);
  assert.deepEqual(steer(small.actions, [], 'silk', -2), s);
  assert.ok(s);
  t.move(s);
  const large = t.read();
  assert.equal(large.g.phase, 'pilot-large');
  for (const choice of large.actions.filter((a) => a.type === 'pilot')) {
    let built: (typeof choice)['moves'] = [];
    for (const change of choice.moves)
      for (let j = 0; j < Math.abs(change.delta); j++) {
        const next = adjust(
          large.actions,
          built,
          change.cargo,
          Math.sign(change.delta),
        );
        assert.ok(next);
        built = next.moves;
      }
    assert.deepEqual(built, choice.moves);
  }
  t.move({
    type: 'pilot',
    moves: [
      { cargo: 'jade', delta: -1 },
      { cargo: 'ginseng', delta: -1 },
    ],
  });
  for (const [i, cargo] of load.cargos.entries()) {
    const dest = i === 1 ? 'port' : 'shipyard';
    const p = t.read();
    assert.equal(p.raid?.cargo, cargo);
    assert.deepEqual(
      stageModel(p, initialDraft(p.g), false).pending,
      load.cargos.slice(i),
    );
    const answer = legal(p, dest);
    assert.ok(answer);
    t.move(answer);
  }
  const { g, records } = t.read('B');
  assert.ok(records);
  assert.equal(account(records, 'B')!.entry.income.piracy, 84);
  assert.equal(insurers(g).cost, 8);
  assert.equal(insurers(g).invoice[0]!.self, true);
}

function shortfall() {
  const t = expedition(3, Array(9).fill(1));
  t.move({ type: 'bid', amount: 40 });
  t.pass(2);
  t.pledge();
  t.move({ type: 'skip-share' });
  t.move(load);
  t.station('insurance');
  t.pass(11);
  assert.equal(t.read().g.payment?.reason, 'insurance');
  assert.equal(t.read(null).actions.length, 0);
  t.pledge();
  const { g, records } = t.read('A');
  assert.ok(records);
  const coverage = insurers(g);
  assert.equal(coverage.cost, 29);
  assert.equal(coverage.actual, 24);
  assert.equal(coverage.covered, 5);
  assert.equal(account(records, 'A')!.entry.closingCash, 0);
  const broke = expedition(3, []);
  broke.move({ type: 'bid', amount: 54 });
  broke.pass(2);
  broke.pledge();
  broke.pledge();
  broke.move({ type: 'skip-share' });
  broke.move(load);
  const traveler = broke.read();
  assert.equal(legal(traveler, 'insurance'), undefined);
  assert.equal(
    actualCost(
      traveler.g,
      traveler.spaces.find((s) => s.cargo === 'silk')!,
    ),
    0,
  );
}

function fullGame() {
  const t = expedition(3, Array(45).fill(6));
  const formal = { formal: true };
  let privateIds: string[] = [];
  for (let voyage = 1; voyage <= 5; voyage++) {
    const start = t.read('A', formal);
    assert.equal(start.g.voyage, voyage);
    assert.equal(start.g.phase, 'auction');
    assert.equal(start.g.result, null);
    assert.equal(start.next, undefined);
    if (voyage === 1) privateIds = start.self!.shares.map((share) => share.id);
    assert.deepEqual(
      start.self!.shares.map((share) => share.id),
      privateIds,
    );
    const hostStart = t.read(null, formal);
    assert.equal(hostStart.self, null);
    assert.deepEqual(hostStart.g.players.A!.revealedShares, []);
    assert.deepEqual(t.read('B', formal).g.players.A!.revealedShares, []);
    const packet = JSON.stringify(
      stageModel(start, initialDraft(start.g), false),
    );
    for (const id of privateIds) assert.ok(!packet.includes(id));

    t.pass(3);
    t.move({ type: 'skip-share' });
    t.move(load);
    for (let i = 0; i < 12 && t.read().g.phase === 'place'; i++) t.pass(1);
    const owner = t.read(null, formal);
    assert.ok(owner.records);
    assert.equal(owner.records.voyage, voyage);
    assert.ok(account(owner.records, 'A'));

    if (voyage === 5) {
      assert.equal(owner.g.phase, 'ended');
      assert.ok(owner.ended);
      assert.ok(owner.g.winners.length);
      assert.ok(owner.g.scores);
      assert.deepEqual(
        owner.g.players.A!.revealedShares.map((share) => share.id),
        privateIds,
      );
      assert.equal(owner.g.market.silk, 30);
      assert.equal(owner.next, undefined);
      assert.equal(t.read('A', formal).next, undefined);
      continue;
    }
    assert.equal(owner.g.phase, 'round-result');
    assert.equal(owner.ended, false);
    const director = t.read(owner.g.harborMaster, formal);
    assert.equal(director.view.capabilities.control, false);
    assert.deepEqual(director.next, { type: 'next-voyage' });
    assert.deepEqual(owner.next, director.next);
    assert.equal(t.read('B', formal).next, undefined);
    assert.equal(t.read(null, { ...formal, control: false }).next, undefined);
    const restored = t.read(owner.g.harborMaster, {
      ...formal,
      branch: 2,
      restored: true,
    });
    assert.notEqual(restored.scope, director.scope);
    assert.notEqual(restored.version, director.version);
    assert.deepEqual(restored.records, director.records);
    assert.deepEqual(restored.next, director.next);
    if (voyage % 2) t.move(director.next!);
    else t.advance();
  }
}

for (const players of [3, 4, 5]) checkSetups(players);
crossing(true);
crossing(false);
pirates();
shortfall();
fullGame();
console.log(
  'Manila checked opening arrangements, pilot choices, boarding, three raids, insurance, blind passage, five voyages, handover permissions and final disclosure.',
);
