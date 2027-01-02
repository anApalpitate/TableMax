import { describe, expect, it } from 'vitest';
import { RandomSource } from '../../../packages/platform-core/src/random';
import { rules } from './index';
import { bot } from '../bot';
import { competitiveAuction, decideFromState } from '../bot/test-fixtures';
import { leadingRival, rivalPressure } from '../bot/mischief';
import { influenceScore } from '../bot/evaluation';
import { CARGO, CARGOS, MARKET } from './catalog';
import { turnSeat, validateState, type State } from './state';
import { finalScores, resolveWinners } from './scoring';
import { startFinance } from './finance';
import type { Action, ManilaView } from './view';

const seats = ['A', 'B', 'C', 'D'];
const context = (ids = seats, random = { next: () => 0 }) => ({
  seats: ids,
  random,
});
function apply(s: State, a: Action, random = { next: () => 0 }): State {
  const before = JSON.stringify(s),
    actor = turnSeat(s)!;
  const result = rules.apply(s, a, actor, context(s.seats, random))
    .state as State;
  expect(JSON.stringify(s)).toBe(before);
  return validateState(result, s.seats);
}
function fixture(ids = seats): State {
  let s = rules.initialize(context(ids)) as State;
  for (let i = 0; i < ids.length; i++) s = apply(s, { type: 'pass' });
  s = apply(s, { type: 'skip-share' });
  s = apply(s, {
    type: 'setup',
    cargos: ['nutmeg', 'silk', 'ginseng'],
    positions: [3, 3, 3],
  });
  // These controlled board fixtures predate the voyage cash ledger and may
  // install cash/occupants directly. Keep them explicitly in the legacy shape.
  delete s.voyageFinance;
  return s;
}
function existing(s: State, id: string, seat: string): void {
  const space = s.spaces.find((x) => x.id === id)!;
  space.occupant = seat;
  s.players[seat]!.usedWorkers++;
  for (const b of s.boats)
    b.crew = s.spaces
      .filter((x) => x.cargo === b.cargo && x.occupant)
      .map((x) => x.occupant!);
}
function finalPlacement(positions = [3, 3, 3]): State {
  const s = fixture();
  s.placementRound = 3;
  s.movement = 2;
  s.boats.forEach((b, i) => {
    b.position = positions[i]!;
  });
  s.dice = [1, 2].map((movement) => ({
    movement,
    values: { nutmeg: 1, silk: 1, ginseng: 1 },
  }));
  return s;
}
function passPlacements(s: State, random = { next: () => 0 }): State {
  for (let i = 0; i < s.seats.length * 4 && s.phase === 'place'; i++)
    s = apply(s, { type: 'pass' }, random);
  return s;
}

describe('Manila classic 2005 rules', () => {
  it('pins original printed cargo, berth, market and participant constants', () => {
    expect(CARGO).toEqual({
      nutmeg: { name: '肉豆蔻', payout: 24, costs: [2, 3, 4] },
      silk: { name: '丝绸', payout: 30, costs: [3, 4, 5] },
      ginseng: { name: '人参', payout: 18, costs: [1, 2, 3] },
      jade: { name: '翡翠', payout: 36, costs: [3, 4, 5, 5] },
    });
    expect(MARKET).toEqual([0, 5, 10, 15, 20, 30]);
    expect(() => rules.initialize(context(['A', 'B']))).toThrow();
    expect(() => rules.initialize(context(['A', 'A', 'B']))).toThrow();
  });
  it.each([3, 4, 5])(
    'deals %i players two shares only from each cargo first three, preserving five total',
    (count) => {
      const ids = Array.from({ length: count }, (_, i) => `S${i}`),
        s = rules.initialize(context(ids, new RandomSource(51))) as State;
      expect(validateState(s, ids)).toEqual(s);
      for (const p of Object.values(s.players)) {
        expect(p.cash).toBe(30);
        expect(p.shares).toHaveLength(2);
        expect(p.shares.every((x) => /[1-3]$/.test(x.id))).toBe(true);
      }
      for (const c of CARGOS)
        expect(
          s.stock[c] +
            Object.values(s.players)
              .flatMap((p) => p.shares)
              .filter((x) => x.cargo === c).length,
        ).toBe(5);
    },
  );
  it('rejects a restored bid beyond collateral and a voyage-wide pass in a single-pass game', () => {
    const s = apply(rules.initialize(context()) as State, {
      type: 'bid',
      amount: 54,
    });
    expect(() => validateState(s, seats)).not.toThrow();
    s.auction.bid++;
    expect(() => validateState(s, seats)).toThrow('Invalid Manila state');
    const place = fixture();
    place.players.B!.passed = true;
    expect(() => validateState(place, seats)).toThrow('Invalid Manila state');
  });
  it('allows any pending bidder, binds confirmations to one price and restores the same decisions', async () => {
    let s = rules.initialize(context()) as State;
    function send(id: string, action: Action) {
      const result = rules.apply(s, action, id, context());
      s = validateState(JSON.parse(JSON.stringify(result.state)), seats);
    }
    const decision = (id: string) =>
      rules.decisions(s).find((x) => x.seatId === id);
    const initial = decision('C')!;
    expect(rules.decisions(s).map((x) => x.seatId)).toEqual(seats);
    expect(new Set(rules.decisions(s).map((x) => x.id)).size).toBe(4);
    expect(initial.concurrencyGroup).toBeTruthy();
    expect(rules.legalActions(s, 'stranger')).toEqual([]);
    const answer = await bot.decide({
      view: rules.project(s, { role: 'player', seatId: 'C' }),
      actions: rules.legalActions(s, 'C'),
      decision: initial,
      memory: null,
      difficulty: 'default',
      random: new RandomSource(44),
      signal: new AbortController().signal,
    });
    expect(rules.legalActions(s, 'C')).toContainEqual(answer.action);
    send('D', { type: 'pass' });
    expect(decision('C')).toEqual(initial);
    expect(() => send('D', { type: 'pass' })).toThrow('Illegal');
    send('C', { type: 'bid', amount: 8 });
    expect(decision('C')).toBeUndefined();
    expect(decision('D')).toBeDefined();
    expect(decision('D')!.concurrencyGroup).not.toBe(initial.concurrencyGroup);
    const before = decision('A')!;
    send('B', { type: 'pass' });
    expect(decision('A')).toEqual(before);
    expect(() => send('B', { type: 'bid', amount: 9 })).toThrow('Illegal');
    send('D', { type: 'bid', amount: 9 });
    expect(decision('A')!.id).not.toEqual(before.id);
    expect(rules.decisions(s).map((x) => x.seatId)).toEqual(['A', 'B', 'C']);
    send('A', { type: 'pass' });
    send('C', { type: 'pass' });
    expect(s.phase).toBe('auction');
    send('B', { type: 'pass' });
    expect(s.phase).toBe('share');
    expect(s.harborMaster).toBe('D');
    expect(s.latest).toContain('第4座');
    expect(s.players.D!.cash).toBe(21);
    expect(s.players.C!.cash).toBe(30);
  });
  it('winning bidder alone pays after prior confirmations reset and starts placing', () => {
    let s = rules.initialize(context()) as State;
    s = apply(s, { type: 'pass' });
    s = apply(s, { type: 'bid', amount: 3 });
    s = apply(s, { type: 'pass' });
    s = apply(s, { type: 'pass' });
    s = apply(s, { type: 'pass' });
    expect(s.phase).toBe('share');
    expect(s.harborMaster).toBe('B');
    expect(s.players.B!.cash).toBe(27);
    expect(s.players.A!.cash).toBe(30);
    s = apply(s, { type: 'skip-share' });
    s = apply(s, {
      type: 'setup',
      cargos: ['jade', 'ginseng', 'silk'],
      positions: [5, 4, 0],
    });
    expect(turnSeat(s)).toBe('B');
  });
  it('raises strictly, forbids same-price re-entry and does not leak or pre-charge losing collateral', () => {
    let s = rules.initialize(context()) as State;
    s.players.A!.cash = 1;
    delete s.voyageFinance;
    s = apply(s, { type: 'bid', amount: 13 });
    expect(s.players.A!.cash).toBe(1);
    expect(s.players.A!.shares.every((x) => !x.mortgaged)).toBe(true);
    expect(() =>
      rules.apply(s, { type: 'bid', amount: 13 }, 'B', context()),
    ).toThrow();
    expect(() =>
      rules.apply(s, { type: 'bid', amount: 14 }, 'A', context()),
    ).toThrow();
    s = apply(s, { type: 'pass' });
    s = apply(s, { type: 'pass' });
    s = apply(s, { type: 'pass' });
    expect(s.phase).toBe('financing');
    expect(turnSeat(s)).toBe('A');
    const chosen = s.players.A!.shares[1]!;
    s = apply(s, { type: 'mortgage', shareId: chosen.id });
    expect(s.phase).toBe('share');
    expect(s.players.A!.cash).toBe(0);
    expect(s.players.A!.shares[1]!.mortgaged).toBe(true);
    expect(s.players.A!.shares[0]!.mortgaged).toBe(false);
    const pub = rules.project(s, { role: 'public' }) as ManilaView;
    expect(pub.players.A!.revealedShares).toEqual([]);
  });
  it('forces multiple chosen collateral steps and rejects another owner’s share', () => {
    let s = rules.initialize(context()) as State;
    s.players.A!.cash = 0;
    delete s.voyageFinance;
    s = apply(s, { type: 'bid', amount: 24 });
    for (let i = 0; i < 3; i++) s = apply(s, { type: 'pass' });
    expect(s.phase).toBe('financing');
    expect(() =>
      rules.apply(
        s,
        { type: 'mortgage', shareId: s.players.B!.shares[0]!.id },
        'A',
        context(),
      ),
    ).toThrow();
    s = apply(s, { type: 'mortgage', shareId: s.players.A!.shares[1]!.id });
    expect(s.phase).toBe('financing');
    expect(s.players.A!.cash).toBe(12);
    s = apply(s, { type: 'mortgage', shareId: s.players.A!.shares[0]!.id });
    expect(s.phase).toBe('share');
    expect(s.players.A!.cash).toBe(0);
  });
  it('prices one optional share at max(5,market), decreases only corresponding stock', () => {
    let s = rules.initialize(context()) as State;
    for (let i = 0; i < 4; i++) s = apply(s, { type: 'pass' });
    s.market.jade = 20;
    const stock = s.stock.jade;
    s = apply(s, { type: 'buy-share', cargo: 'jade' });
    expect(s.players.A!.cash).toBe(10);
    expect(s.players.A!.shares).toHaveLength(3);
    expect(s.stock.jade).toBe(stock - 1);
    expect(s.phase).toBe('setup');
    expect(() =>
      rules.apply(s, { type: 'buy-share', cargo: 'jade' }, 'A', context()),
    ).toThrow();
  });
  it('enumerates all 600 lane configurations and validates exact parameters and actors', () => {
    let s = rules.initialize(context()) as State;
    for (let i = 0; i < 4; i++) s = apply(s, { type: 'pass' });
    s = apply(s, { type: 'skip-share' });
    expect(
      rules.legalActions(s, 'A').filter((x) => (x as Action).type === 'setup'),
    ).toHaveLength(600);
    for (const a of [
      { type: 'setup', cargos: ['jade', 'silk', 'jade'], positions: [3, 3, 3] },
      {
        type: 'setup',
        cargos: ['jade', 'silk', 'ginseng'],
        positions: [6, 2, 1],
      },
      {
        type: 'setup',
        cargos: ['jade', 'silk', 'ginseng'],
        positions: [3, 3, 2],
      },
      { type: 'pass', extra: 1 },
    ])
      expect(() => rules.validateAction(a)).toThrow();
    expect(() =>
      rules.apply(
        s,
        {
          type: 'setup',
          cargos: ['jade', 'silk', 'ginseng'],
          positions: [3, 3, 3],
        },
        'D',
        context(),
      ),
    ).toThrow();
  });
  it('allows only cheapest vacant crew and first pirate berth; preserves input immutability', () => {
    let s = fixture();
    expect(rules.legalActions(s, 'A')).toContainEqual({
      type: 'place',
      space: 'cargo-nutmeg-0',
    });
    expect(rules.legalActions(s, 'A')).not.toContainEqual({
      type: 'place',
      space: 'cargo-nutmeg-1',
    });
    expect(rules.legalActions(s, 'A')).not.toContainEqual({
      type: 'place',
      space: 'pirate-1',
    });
    s = apply(s, { type: 'place', space: 'cargo-nutmeg-0' });
    expect(s.players.A!.cash).toBe(28);
    expect(s.boats[0]!.crew).toEqual(['A']);
  });
  it('three players place twice before first roll and receive four workers', () => {
    let s = fixture(['A', 'B', 'C']);
    for (let i = 0; i < 3; i++)
      s = apply(s, {
        type: 'place',
        space: `cargo-${['nutmeg', 'silk', 'ginseng'][i]}-0`,
      });
    expect(s.movement).toBe(0);
    expect(s.placementRound).toBe(2);
    expect(turnSeat(s)).toBe('A');
    for (let i = 0; i < 3; i++)
      s = apply(s, {
        type: 'place',
        space: `cargo-${['nutmeg', 'silk', 'ginseng'][i]}-1`,
      });
    expect(s.movement).toBe(1);
    expect(s.placementRound).toBe(3);
    expect(
      (rules.project(s, { role: 'public' }) as ManilaView).players.A!
        .availableWorkers,
    ).toBe(2);
  });
  it.each([3, 4, 5])(
    'skips exactly one placement and permits the next after reload at %i seats',
    (count) => {
      const ids = [...seats, 'E'].slice(0, count);
      let s = fixture(ids);
      const before = structuredClone(s);
      for (let i = 0; i < count; i++) s = apply(s, { type: 'pass' });
      s = validateState(JSON.parse(JSON.stringify(s)), ids);
      expect(s.placementRound).toBe(2);
      expect(turnSeat(s)).toBe('A');
      expect(s.movement).toBe(count === 3 ? 0 : 1);
      expect(s.spaces.every((x) => x.occupant === null)).toBe(true);
      const view = rules.project(s, {
        role: 'player',
        seatId: 'A',
      }) as ManilaView;
      expect(view.players.A!.availableWorkers).toBe(count === 3 ? 3 : 2);
      expect(view.players.A!.passed).toBe(false);
      s = apply(s, { type: 'place', space: 'pirate-0' });
      expect(s.spaces.find((x) => x.id === 'pirate-0')!.occupant).toBe('A');
      expect(s.players.A!.usedWorkers).toBe(2);
      expect(validateState(before, ids).players.A!.usedWorkers).toBe(0);
    },
  );
  it('repeated single passes still complete all three rolls', () => {
    let s = fixture();
    s = apply(s, { type: 'pass' });
    expect(rules.legalActions(s, 'A')).toEqual([]);
    s = passPlacements(s);
    expect(s.phase).toBe('round-result');
    expect(s.movement).toBe(3);
  });
  it('2005 insolvent blind passenger may take paid posts, consumes all funds and cannot insure', () => {
    let s = fixture();
    s.players.A!.cash = 1;
    s.players.A!.shares.forEach((x) => {
      x.mortgaged = true;
    });
    // Cheapest post is ginseng at 1: no blind privilege while it is affordable.
    expect(rules.legalActions(s, 'A')).not.toContainEqual({
      type: 'place',
      space: 'port-2',
    });
    s.players.A!.cash = 0;
    expect(rules.legalActions(s, 'A')).toContainEqual({
      type: 'place',
      space: 'port-0',
    });
    expect(rules.legalActions(s, 'A')).not.toContainEqual({
      type: 'place',
      space: 'insurance',
    });
    s = apply(s, { type: 'place', space: 'port-0' });
    expect(s.players.A!.cash).toBe(0);
  });
  it('second-roll pirates board free in captain order, cannot displace full crews, promote remaining pirate', () => {
    let s = finalPlacement([13, 13, 9]);
    s.placementRound = 2;
    s.phase = 'board';
    s.boardQueue = [0, 1];
    s.boardCursor = 0;
    existing(s, 'pirate-0', 'B');
    existing(s, 'pirate-1', 'C');
    for (let i = 0; i < 3; i++) existing(s, `cargo-nutmeg-${i}`, 'D');
    validateState(s, seats);
    expect(rules.legalActions(s, 'B')).toContainEqual({
      type: 'board',
      cargo: 'silk',
    });
    expect(rules.legalActions(s, 'B')).not.toContainEqual({
      type: 'board',
      cargo: 'nutmeg',
    });
    s = apply(s, { type: 'board', cargo: 'silk' });
    expect(turnSeat(s)).toBe('C');
    expect(s.boats[1]!.crew).toEqual(['B']);
    expect(s.players.B!.cash).toBe(30);
    s = apply(s, { type: 'board', cargo: null });
    expect(s.phase).toBe('place');
    expect(s.spaces.find((x) => x.id === 'pirate-0')!.occupant).toBe('C');
    expect(s.spaces.find((x) => x.id === 'pirate-1')!.occupant).toBeNull();
  });
  it('pilots act small then large; pilot reaching 13 triggers no pirate and exceeding it docks', () => {
    let s = finalPlacement([12, 12, 10]);
    existing(s, 'pilot-small', 'B');
    existing(s, 'pilot-large', 'C');
    existing(s, 'pirate-0', 'D');
    s = passPlacements(s);
    expect(s.phase).toBe('pilot-small');
    s = apply(s, { type: 'pilot', moves: [{ cargo: 'nutmeg', delta: 1 }] });
    expect(s.phase).toBe('pilot-large');
    expect(s.boats[0]!.plundered).toBe(false);
    s = apply(s, {
      type: 'pilot',
      moves: [
        { cargo: 'nutmeg', delta: 1 },
        { cargo: 'silk', delta: -1 },
      ],
    });
    expect(s.boats[0]!.destination).toBe('port');
    expect(s.boats[0]!.plundered).toBe(false);
  });
  it('small pilot rejects ±2; large supports one ±2 or two ±1 but never offboard backwards', () => {
    const s = finalPlacement([0, 8, 9]);
    s.phase = 'pilot-small';
    existing(s, 'pilot-small', 'A');
    expect(() =>
      rules.apply(
        s,
        { type: 'pilot', moves: [{ cargo: 'silk', delta: 2 }] },
        'A',
        context(),
      ),
    ).toThrow();
    expect(rules.legalActions(s, 'A')).not.toContainEqual({
      type: 'pilot',
      moves: [{ cargo: 'nutmeg', delta: -1 }],
    });
    s.phase = 'pilot-large';
    existing(s, 'pilot-large', 'A');
    expect(rules.legalActions(s, 'A')).toContainEqual({
      type: 'pilot',
      moves: [{ cargo: 'silk', delta: 2 }],
    });
    expect(rules.legalActions(s, 'A')).toContainEqual({
      type: 'pilot',
      moves: [
        { cargo: 'silk', delta: 1 },
        { cargo: 'ginseng', delta: -1 },
      ],
    });
  });
  it('third-roll exact13 with no pirates arrives, increments market and crew divide whole cargo payout', () => {
    let s = finalPlacement([12, 13, 4]);
    existing(s, 'cargo-nutmeg-0', 'B');
    existing(s, 'cargo-nutmeg-1', 'C');
    existing(s, 'port-0', 'B');
    s = passPlacements(s);
    expect(s.phase).toBe('round-result');
    expect(s.boats[0]!.destination).toBe('port');
    expect(s.players.B!.cash).toBe(48);
    expect(s.players.C!.cash).toBe(42);
    expect(s.market.nutmeg).toBe(5);
  });
  it('third-roll pirates clear crew and split loot, captain chooses independent destinations', () => {
    let s = finalPlacement([12, 12, 3]);
    existing(s, 'pirate-0', 'B');
    existing(s, 'pirate-1', 'C');
    existing(s, 'cargo-nutmeg-0', 'A');
    s = passPlacements(s);
    expect(s.phase).toBe('plunder');
    expect(s.boats[0]!.crew).toEqual([]);
    expect(turnSeat(s)).toBe('B');
    s = apply(s, { type: 'plunder', cargo: 'nutmeg', destination: 'port' });
    expect(s.phase).toBe('plunder');
    s = apply(s, { type: 'plunder', cargo: 'silk', destination: 'shipyard' });
    expect(s.phase).toBe('round-result');
    expect(s.players.B!.cash).toBe(57);
    expect(s.players.C!.cash).toBe(57);
    expect(s.players.A!.cash).toBe(30);
    expect(s.market.nutmeg).toBe(5);
    expect(s.market.silk).toBe(0);
  });
  it.each([
    [0, 0],
    [1, 6],
    [2, 14],
    [3, 29],
  ])(
    'charges cumulative repairs for %i arrivals even at empty berths',
    (count, fee) => {
      const s = finalPlacement([0, 1, 2].map((i) => (i < count ? 3 : 13)));
      existing(s, 'insurance', 'A');
      s.players.A!.cash += 10;
      const result = passPlacements(s);
      expect(result.result!.shipyard).toHaveLength(count);
      expect(result.players.A!.cash).toBe(30 + 10 - fee);
    },
  );
  it('insurance pays 6/8/15 for occupied and empty repair slots, except its own claim', () => {
    let s = finalPlacement();
    existing(s, 'insurance', 'A');
    s.players.A!.cash += 10;
    existing(s, 'shipyard-0', 'A');
    existing(s, 'shipyard-1', 'B');
    s = passPlacements(s);
    expect(s.players.A!.cash).toBe(17);
    expect(s.players.B!.cash).toBe(38);
    expect(s.players.C!.cash).toBe(30);
    expect(s.phase).toBe('round-result');
  });
  it('insurer receives all other income first, then chooses collateral, bank covers irrecoverable shortfall', () => {
    let s = finalPlacement();
    existing(s, 'insurance', 'A');
    existing(s, 'shipyard-2', 'B');
    s.players.A!.cash = 0;
    s = passPlacements(s);
    expect(s.phase).toBe('financing');
    expect(s.payment?.amount).toBe(29);
    expect(s.players.B!.cash).toBe(45);
    s = apply(s, { type: 'mortgage', shareId: s.players.A!.shares[1]!.id });
    expect(s.phase).toBe('financing');
    s = apply(s, { type: 'mortgage', shareId: s.players.A!.shares[0]!.id });
    expect(s.phase).toBe('round-result');
    expect(s.players.A!.cash).toBe(0);
    expect(s.players.B!.cash).toBe(45);
    expect(s.players.A!.shares.every((x) => x.mortgaged)).toBe(true);
  });
  it('restores insurer’s mandatory collateral choice and rejects missing settlement/forged amount', () => {
    let s = finalPlacement();
    existing(s, 'insurance', 'A');
    s.players.A!.cash = 0;
    s = passPlacements(s);
    expect(validateState(JSON.parse(JSON.stringify(s)), seats)).toEqual(s);
    const missing = structuredClone(s);
    missing.settlementBefore = null;
    expect(() => validateState(missing, seats)).toThrow();
    const forged = structuredClone(s);
    forged.payment!.amount++;
    expect(() => validateState(forged, seats)).toThrow();
  });
  it('2005 scoring counts every share even mortgaged, subtracts 15 and has shared ties', () => {
    const s = fixture();
    s.market = { nutmeg: 20, silk: 30, ginseng: 10, jade: 5 };
    s.players.A!.shares[0]!.mortgaged = true;
    const expected =
      30 + s.players.A!.shares.reduce((n, x) => n + s.market[x.cargo], 0) - 15;
    expect(finalScores(s).A).toBe(expected);
    expect(resolveWinners({ A: 100, B: 100, C: 99 }, ['A', 'B', 'C'])).toEqual([
      'A',
      'B',
    ]);
    const before = finalScores(s).A;
    s.players.A!.cash -= 15;
    s.players.A!.shares[0]!.mortgaged = false;
    expect(finalScores(s).A).toBe(before);
  });
  it('repayment costs15 and makes identity public, mortgage by itself keeps initially concealed cargo private', () => {
    let s = fixture();
    const id = s.players.A!.shares[0]!.id;
    s = apply(s, { type: 'mortgage', shareId: id });
    expect(
      (rules.project(s, { role: 'public' }) as ManilaView).players.A!
        .revealedShares,
    ).toEqual([]);
    s = apply(s, { type: 'repay', shareId: id });
    expect(s.players.A!.cash).toBe(27);
    expect(
      (rules.project(s, { role: 'public' }) as ManilaView).players.A!
        .revealedShares[0]!.id,
    ).toBe(id);
  });
  it('increments 20 straight to30, ends atomically, reveals final scores and rejects further actions', () => {
    let s = finalPlacement([13, 0, 0]);
    s.market.nutmeg = 20;
    s = passPlacements(s);
    expect(s.phase).toBe('ended');
    expect(s.market.nutmeg).toBe(30);
    expect(rules.decisions(s)).toEqual([]);
    expect(rules.lifecycleActions(s)).toEqual([]);
    expect(s.scores).toEqual(finalScores(s));
    expect(() =>
      rules.apply(s, { type: 'next-voyage' }, 'A', context()),
    ).toThrow();
  });
  it('projects only own hidden shares, no mutable aliases, and invalid player gets public information', () => {
    const s = fixture(),
      pub = rules.project(s, { role: 'public' }) as ManilaView,
      a = rules.project(s, { role: 'player', seatId: 'A' }) as ManilaView;
    expect(pub.self).toBeNull();
    expect(a.self!.shares).toHaveLength(2);
    expect(
      Object.values(pub.players).every((p) => p.revealedShares.length === 0),
    ).toBe(true);
    expect(rules.project(s, { role: 'player', seatId: 'X' })).toEqual(pub);
    a.self!.shares[0]!.cargo = 'jade';
    a.players.B!.cash = 0;
    expect(s.players.B!.cash).toBe(30);
    expect(rules.project(s, { role: 'public' })).toEqual(pub);
  });
  it.each(['version', 'stock', 'crew', 'phase', 'seats', 'unknown'])(
    'rejects tampered save invariant %s',
    (key) => {
      const s = fixture();
      if (key === 'version') s.version = 2 as 1;
      if (key === 'stock') s.stock.jade++;
      if (key === 'crew') s.boats[0]!.crew = ['A'];
      if (key === 'phase') s.phase = 'board';
      if (key === 'seats') s.seats.reverse();
      if (key === 'unknown')
        (s as unknown as Record<string, unknown>).cheat = true;
      expect(() => validateState(s, seats)).toThrow();
    },
  );
  it('lifecycle only advances settled voyages and preserves immutable share/market economy', () => {
    const s = passPlacements(fixture()),
      next = rules.applyLifecycle(s, { type: 'next-voyage' }, context())
        .state as State;
    expect(validateState(next, seats)).toEqual(next);
    expect(next.voyage).toBe(2);
    expect(next.phase).toBe('auction');
    expect(next.players.A!.shares).toEqual(s.players.A!.shares);
    expect(next.market).toEqual(s.market);
    expect(() =>
      rules.applyLifecycle(fixture(), { type: 'next-voyage' }, context()),
    ).toThrow();
  });
});

describe('Manila complete voyage finance', () => {
  it('tracks the whole voyage from auction, including purchases, posts, insurance and separate financing', () => {
    let s = rules.initialize(context()) as State;
    s = apply(s, { type: 'bid', amount: 3 });
    for (let i = 0; i < 3; i++) s = apply(s, { type: 'pass' });
    s = apply(s, { type: 'buy-share', cargo: 'jade' });
    const share = s.players.A!.shares[0]!;
    s = apply(s, { type: 'mortgage', shareId: share.id });
    s = apply(s, { type: 'repay', shareId: share.id });
    s = apply(s, {
      type: 'setup',
      cargos: ['nutmeg', 'silk', 'ginseng'],
      positions: [3, 3, 3],
    });
    for (const space of ['insurance', 'port-0', 'cargo-nutmeg-0', 'shipyard-0'])
      s = apply(s, { type: 'place', space }, { next: () => 0.99 });
    s = passPlacements(s, { next: () => 0.99 });
    expect(s.phase).toBe('round-result');
    const finance = s.result!.finance!;
    expect(finance).toEqual(s.voyageFinance);
    expect(finance.players.A).toEqual({
      openingCash: 30,
      closingCash: 29,
      income: { cargo: 0, piracy: 0, port: 0, shipyard: 0, insurance: 10 },
      expenses: { auction: 3, shares: 5, placement: 0, insurance: 0 },
      borrowed: 12,
      redeemed: 15,
    });
    expect(finance.players.B!.income.port).toBe(6);
    expect(finance.players.B!.expenses.placement).toBe(4);
    expect(finance.players.C!.income.cargo).toBe(24);
    expect(finance.players.C!.expenses.placement).toBe(2);
    expect(finance.players.D!.income.shipyard).toBe(0);
    expect(s.result!.income.A).toBe(0); // Legacy settlement delta excludes the earlier insurance income.
    expect(validateState(JSON.parse(JSON.stringify(s)), seats)).toEqual(s);
  });
  it('counts repeated crew payouts, port and repair income, excluding insurance self-payments', () => {
    let s = finalPlacement([13, 3, 3]);
    existing(s, 'insurance', 'A');
    existing(s, 'shipyard-0', 'A');
    existing(s, 'shipyard-1', 'B');
    existing(s, 'cargo-nutmeg-0', 'C');
    existing(s, 'cargo-nutmeg-1', 'C');
    existing(s, 'port-0', 'D');
    s.voyageFinance = startFinance(s.voyage, s.seats, s.players);
    s = passPlacements(s);
    expect(s.result!.finance!.players.A!.expenses.insurance).toBe(8);
    expect(s.result!.finance!.players.A!.income.shipyard).toBe(0);
    expect(s.result!.finance!.players.B!.income.shipyard).toBe(8);
    expect(s.result!.finance!.players.C!.income.cargo).toBe(24);
    expect(s.result!.finance!.players.D!.income.port).toBe(6);
  });
  it('keeps forced insurance collateral separate and records only the amount actually paid', () => {
    let s = finalPlacement();
    existing(s, 'insurance', 'A');
    existing(s, 'shipyard-2', 'B');
    s.players.A!.cash = 0;
    s.voyageFinance = startFinance(s.voyage, s.seats, s.players);
    s = passPlacements(s);
    expect(s.phase).toBe('financing');
    expect(s.voyageFinance!.players.B!.income.shipyard).toBe(15);
    s = validateState(JSON.parse(JSON.stringify(s)), seats);
    s = apply(s, { type: 'mortgage', shareId: s.players.A!.shares[0]!.id });
    s = apply(s, { type: 'mortgage', shareId: s.players.A!.shares[1]!.id });
    const entry = s.result!.finance!.players.A!;
    expect(entry.borrowed).toBe(24);
    expect(entry.expenses.insurance).toBe(24);
    expect(
      Object.values(entry.income).reduce((sum, value) => sum + value, 0),
    ).toBe(0);
    expect(entry.openingCash).toBe(0);
    expect(entry.closingCash).toBe(0);
    expect(s.players.B!.cash).toBe(45);
  });
  it('classifies pirate plunder separately from ordinary cargo dividends', () => {
    let s = finalPlacement([12, 3, 3]);
    existing(s, 'pirate-0', 'A');
    existing(s, 'pirate-1', 'B');
    s.voyageFinance = startFinance(s.voyage, s.seats, s.players);
    s = passPlacements(s);
    expect(s.phase).toBe('plunder');
    s = apply(s, { type: 'plunder', cargo: 'nutmeg', destination: 'port' });
    expect(s.result!.finance!.players.A!.income.piracy).toBe(12);
    expect(s.result!.finance!.players.B!.income.piracy).toBe(12);
    expect(s.result!.finance!.players.A!.income.cargo).toBe(0);
  });
  it('preserves missing legacy history until the following voyage and keeps the final voyage ledger', () => {
    let s = passPlacements(fixture());
    expect(s).not.toHaveProperty('voyageFinance');
    expect(s.result).not.toHaveProperty('finance');
    expect(validateState(JSON.parse(JSON.stringify(s)), seats)).toEqual(s);
    s = rules.applyLifecycle(s, { type: 'next-voyage' }, context())
      .state as State;
    expect(s.voyageFinance!.voyage).toBe(2);
    expect(s.voyageFinance!.players.A!.openingCash).toBe(s.players.A!.cash);
    expect(validateState(s, seats)).toEqual(s);
    let ended = finalPlacement([13, 3, 3]);
    ended.market.nutmeg = 20;
    ended.voyageFinance = startFinance(
      ended.voyage,
      ended.seats,
      ended.players,
    );
    ended = passPlacements(ended);
    expect(ended.phase).toBe('ended');
    expect(ended.result!.finance).toEqual(ended.voyageFinance);
    expect(
      (rules.project(ended, { role: 'public' }) as ManilaView).result!.finance,
    ).toEqual(ended.voyageFinance);
  });
  it('projects only public financial categories while preserving concealed share identities', () => {
    let s = finalPlacement();
    existing(s, 'insurance', 'A');
    s.voyageFinance = startFinance(s.voyage, s.seats, s.players);
    s = passPlacements(s);
    while (s.phase === 'financing')
      s = apply(s, rules.legalActions(s, turnSeat(s)!)[0] as Action);
    const pub = rules.project(s, { role: 'public' }) as ManilaView;
    const own = rules.project(s, { role: 'player', seatId: 'A' }) as ManilaView;
    expect(pub.result!.finance).toEqual(own.result!.finance);
    expect(pub.players.A!.revealedShares).toEqual([]);
    const serialized = JSON.stringify(pub.result!.finance);
    expect(serialized).not.toContain('shareId');
    for (const share of s.players.A!.shares)
      expect(serialized).not.toContain(share.id);
    pub.result!.finance!.players.A!.closingCash = 999;
    expect(s.result!.finance!.players.A!.closingCash).not.toBe(999);
  });
  it.each([
    'unknown',
    'negative',
    'balance',
    'category',
    'voyage',
    'undefined',
  ])('rejects forged or incomplete finance data: %s', (kind) => {
    const s = rules.initialize(context()) as State;
    const entry = s.voyageFinance!.players.A!;
    if (kind === 'unknown')
      (s.voyageFinance as unknown as Record<string, unknown>).hidden = true;
    if (kind === 'negative') entry.income.cargo = -1;
    if (kind === 'balance') entry.openingCash++;
    if (kind === 'category')
      (entry.income as unknown as Record<string, unknown>).cargoId = 'silk';
    if (kind === 'voyage') s.voyageFinance!.voyage++;
    if (kind === 'undefined')
      (s as unknown as Record<string, unknown>).voyageFinance = undefined;
    expect(() => validateState(s, seats)).toThrow();
  });
  it('requires a settled finance snapshot to agree with the complete authoritative ledger', () => {
    let s = finalPlacement();
    s.voyageFinance = startFinance(s.voyage, s.seats, s.players);
    s = passPlacements(s);
    const missing = structuredClone(s);
    delete missing.result!.finance;
    expect(() => validateState(missing, seats)).toThrow();
    const changed = structuredClone(s);
    changed.result!.finance!.players.A!.income.cargo++;
    changed.result!.finance!.players.A!.expenses.placement++;
    expect(() => validateState(changed, seats)).toThrow();
  });
});

describe('Manila authorized local strategies', () => {
  it.each(bot.difficulties!)(
    'completes original 3/4/5-player seeded games with %s and validates every saved decision',
    async (difficulty) => {
      for (const count of [3, 4, 5]) {
        const ids = Array.from({ length: count }, (_, i) => `P${i}`),
          random = new RandomSource(count * 91),
          strategyRandom = new RandomSource(count * 251);
        let s = rules.initialize(context(ids, random)) as State;
        for (let step = 0; step < 3000 && !rules.ended(s); step++) {
          const decision = rules.decisions(s)[0]!;
          expect(decision).toBeDefined();
          const actions = rules.legalActions(s, decision.seatId),
            view = rules.project(s, {
              role: 'player',
              seatId: decision.seatId,
            });
          const { action } = await bot.decide({
            view,
            actions,
            decision,
            memory: null,
            difficulty,
            random: strategyRandom,
            signal: new AbortController().signal,
          });
          expect(rules.isLegalAction!(s, action, decision.seatId)).toBe(true);
          s = apply(s, action as Action, random);
          if (step % 17 === 0)
            s = validateState(JSON.parse(JSON.stringify(s)), ids);
        }
        expect(s.phase).toBe('ended');
        expect(s.winners.length).toBeGreaterThan(0);
      }
    },
  );
  it('replays identical rule and strategy seeds byte-for-byte and restores the same pending result', async () => {
    async function play() {
      let s = fixture();
      const rng = new RandomSource(144),
        brng = new RandomSource(391);
      for (let n = 0; n < 70 && !rules.ended(s); n++) {
        const decision = rules.decisions(s)[0]!;
        const { action } = await bot.decide({
          view: rules.project(s, { role: 'player', seatId: decision.seatId }),
          actions: rules.legalActions(s, decision.seatId),
          decision,
          memory: null,
          difficulty: 'juewu',
          random: brng,
          signal: new AbortController().signal,
        });
        s = apply(s, action as Action, rng);
      }
      return s;
    }
    expect(await play()).toEqual(await play());
  });
  it('rejects incompatible bot memory and respects cancellation', async () => {
    expect(() => bot.validateMemory({})).toThrow();
    const s = fixture(),
      decision = rules.decisions(s)[0]!,
      abort = new AbortController();
    abort.abort();
    await expect(
      bot.decide({
        view: rules.project(s, { role: 'player', seatId: 'A' }),
        actions: rules.legalActions(s, 'A'),
        decision,
        memory: null,
        difficulty: 'default',
        random: new RandomSource(1),
        signal: abort.signal,
      }),
    ).rejects.toThrow('cancelled');
  });
});

describe('Manila bounded pressure', () => {
  it('takes the smallest cash-funded bid against a public leader without using the hidden holdings', async () => {
    const state = competitiveAuction(context());
    const authorized = rules.project(state, {
      role: 'player',
      seatId: 'A',
    }) as ManilaView;
    expect(leadingRival(authorized)).toBe('B');
    expect((await decideFromState(state, 'juewu')).action).toEqual({
      type: 'pass',
    });
    const mischief = await decideFromState(state, 'mischief');
    expect(mischief.action).toEqual({
      type: 'bid',
      amount: state.auction.bid + 1,
    });
    expect(rules.legalActions(state, 'A')).toContainEqual(mischief.action);

    const hidden = structuredClone(state);
    const a = hidden.players.B!.shares[0]!;
    hidden.players.B!.shares[0] = hidden.players.C!.shares[0]!;
    hidden.players.C!.shares[0] = a;
    expect(
      rules.project(validateState(hidden, seats), {
        role: 'player',
        seatId: 'A',
      }),
    ).toEqual(authorized);
    expect(await decideFromState(hidden, 'mischief')).toEqual(mischief);

    const tightFunds = structuredClone(state);
    tightFunds.players.A!.cash = state.auction.bid + 3;
    tightFunds.voyageFinance = startFinance(
      tightFunds.voyage,
      seats,
      tightFunds.players,
    );
    expect((await decideFromState(tightFunds, 'mischief')).action).toEqual({
      type: 'pass',
    });
    const overlap = structuredClone(state);
    overlap.players.B!.cash = 32;
    overlap.market.silk = 20;
    overlap.voyageFinance = startFinance(
      overlap.voyage,
      seats,
      overlap.players,
    );
    const projected = rules.project(overlap, {
      role: 'player',
      seatId: 'A',
    }) as ManilaView;
    expect(leadingRival(projected)).toBeUndefined();
    expect(await decideFromState(overlap, 'mischief')).toEqual(
      await decideFromState(overlap, 'juewu'),
    );
  });

  it('evaluates an actual boarder diluting a rival crew instead of moving the rival', async () => {
    const state = finalPlacement([13, 13, 9]);
    state.phase = 'board';
    state.placementRound = 2;
    state.boardQueue = [0];
    state.boardCursor = 0;
    existing(state, 'pirate-0', 'A');
    existing(state, 'cargo-silk-0', 'B');
    validateState(state, seats);
    const view = rules.project(state, {
      role: 'player',
      seatId: 'A',
    }) as ManilaView;
    const action = { type: 'board', cargo: 'silk' } as const;
    expect(rules.legalActions(state, 'A')).toContainEqual(action);
    const original = structuredClone(view);
    expect(influenceScore(view, action, true, 'B')).toBeCloseTo(-15);
    expect(rivalPressure(view, 'B')(action)).toBe(4);
    expect(view).toEqual(original);
    expect(
      apply(state, action).boats.find(({ cargo }) => cargo === 'silk')?.crew,
    ).toEqual(['B', 'A']);
  });

  it('assigns no target-specific setup value to the identity of an unrevealed share', () => {
    const state = competitiveAuction(context());
    const view = rules.project(state, {
      role: 'player',
      seatId: 'A',
    }) as ManilaView;
    const target = 'B';
    const disclosed = state.players.B!.shares[0]!;
    const set: Action = {
      type: 'setup',
      cargos: CARGOS.filter((cargo) => cargo !== disclosed.cargo),
      positions: [3, 3, 3],
    };
    expect(rivalPressure(view, target)(set)).toBe(0);
    disclosed.revealed = true;
    const scoped = rules.project(state, {
      role: 'player',
      seatId: 'A',
    }) as ManilaView;
    expect(rivalPressure(scoped, target)(set)).toBeGreaterThan(0);
    expect(
      rivalPressure(
        scoped,
        target,
      )({ type: 'mortgage', shareId: state.players.A!.shares[0]!.id }),
    ).toBe(0);
  });
});
