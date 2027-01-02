import { describe, expect, it } from 'vitest';
import { rules } from './index';
import { project } from './project';
import type { State } from './state';
import type { Action } from './view';
import { presentationChanges } from '../shared/presentation';
import {
  initialDraft,
  passage,
  risk,
  stageModel,
  shipOutcomes,
  voyageReceipt,
} from '../table/voyage';
import {
  berthLabel,
  insuranceCeiling,
  cueFor,
  SavedFeedback,
  type Feedback,
} from '../ui/presentation';
import { evaluateDefault } from '../bot/default';

const seats = ['A', 'B', 'C'];
const context = { seats, random: { next: () => 0.7 } };
const fresh = () => rules.initialize(context) as State;
const publicView = (state: State) => project(state, { role: 'public' });
function feedback(revision: number, branch = 0): Feedback {
  return {
    instanceId: 'test-instance',
    branch,
    revision,
    events: [{ kind: 'manila-action', text: '已保存' }],
  };
}
describe('Manila saved presentation boundaries', () => {
  it('keeps a concurrent player draft scoped to this auction while rechecking current prices and permissions', () => {
    const first = fresh();
    function snapshot(s: State, branch = 1) {
      const seatId = 'C';
      const pending = rules.decisions(s).find((d) => d.seatId === seatId);
      const view = {
        instanceId: 'test',
        branch,
        revision: s.serial,
        decisionId: pending?.id ?? null,
        self: { role: 'player', seatId },
        gameView: project(s, { role: 'player', seatId }),
        seats: seats.map((id) => ({ id, name: id })),
        actions: rules.legalActions(s, seatId),
        paused: false,
      } as unknown as Parameters<typeof passage>[0];
      return passage(view, false);
    }
    const initial = snapshot(first);
    expect(initial.acting).toBe(true);
    const raised = rules.apply(first, { type: 'bid', amount: 9 }, 'B', context)
      .state as State;
    const current = snapshot(raised);
    expect(current.scope).toBe(initial.scope);
    expect(current.version).not.toBe(initial.version);
    expect(current.bids[0]?.amount).toBe(10);
    expect(snapshot(raised, 2).scope).not.toBe(current.scope);
    const passed = rules.apply(raised, { type: 'pass' }, 'C', context)
      .state as State;
    expect(snapshot(passed).acting).toBe(false);
    expect(snapshot(passed).bids).toEqual([]);
    const again = rules.apply(passed, { type: 'bid', amount: 10 }, 'A', context)
      .state as State;
    expect(snapshot(again).acting).toBe(true);
  });
  it('separates new arrivals, new captures, and the later pirate destination', () => {
    const before = publicView(fresh());
    before.boats = before.cargos.slice(0, 3).map((c) => ({
      cargo: c.id,
      destination: 'sea',
      position: 11,
      destinationIndex: null,
      crew: [],
      plundered: false,
    }));
    const after = structuredClone(before);
    after.boats[0]!.destination = 'port';
    after.boats[1]!.plundered = true;
    after.boats[2]!.destination = 'shipyard';
    expect(shipOutcomes(before, after)).toEqual(after.boats);
    expect(shipOutcomes(after, structuredClone(after))).toEqual([]);
    const landed = structuredClone(after);
    landed.boats[1]!.destination = 'port';
    expect(shipOutcomes(after, landed)).toEqual([landed.boats[1]]);
    expect(shipOutcomes(landed, after)).toEqual([]);
    expect(shipOutcomes(before, { ...after, voyage: 2 })).toEqual([]);
  });
  it('keeps old faces out of decisions and shows a new roll only on its own voyage', () => {
    const g = publicView(fresh());
    g.boats = g.cargos.slice(0, 3).map((c) => ({
      cargo: c.id,
      position: 11,
      destination: 'sea',
      destinationIndex: null,
      crew: [],
      plundered: false,
    }));
    const values = Object.fromEntries(g.boats.map((b, i) => [b.cargo, 4 + i]));
    g.movement = 2;
    g.dice = [
      { movement: 1, values },
      { movement: 2, values },
    ];
    for (const phase of [
      'place',
      'board',
      'pilot-small',
      'pilot-large',
    ] as const) {
      g.phase = phase;
      const p = passage(
        {
          gameView: g,
          instanceId: 'harbor',
          branch: 1,
          revision: 8,
          self: { role: 'host' },
          seats: seats.map((id) => ({ id, name: id })),
          actions: [],
        } as unknown as Parameters<typeof passage>[0],
        false,
      );
      expect(
        stageModel(p, initialDraft(g), true).boats.map((b) => b.die),
      ).toEqual([0, 0, 0]);
      expect(voyageReceipt(g, structuredClone(g)).roll).toBeUndefined();
    }
    const third = { movement: 3, values };
    const next = { ...g, movement: 3, dice: [...g.dice, third] };
    expect(voyageReceipt(g, next).roll).toEqual(third);
    expect(voyageReceipt(next, g).roll).toBeUndefined();
    expect(
      voyageReceipt(g, { ...next, voyage: g.voyage + 1 }).roll,
    ).toBeUndefined();
    expect(voyageReceipt(g, { ...next, dice: g.dice }).roll).toBeUndefined();
  });
  it('keeps a paused or ungranted captain read-only until the same seat may decide', () => {
    const gameView = project(fresh(), { role: 'player', seatId: 'A' });
    gameView.phase = 'plunder';
    gameView.turnSeat = 'A';
    gameView.boats = [
      {
        cargo: 'ginseng',
        position: 13,
        crew: [],
        plundered: true,
        destination: 'sea',
        destinationIndex: null,
      },
    ];
    const options = ['port', 'shipyard'].map((destination) => ({
      type: 'plunder',
      cargo: 'ginseng',
      destination,
    }));
    const base = {
      instanceId: 'harbor',
      branch: 1,
      revision: 38,
      decisionId: 'captain',
      self: { role: 'player', seatId: 'A' },
      gameView,
      seats: seats.map((id) => ({ id, name: id })),
      actions: options,
      paused: false,
    } as unknown as Parameters<typeof passage>[0];
    const draft = initialDraft(gameView);
    for (const view of [
      { ...base, paused: true, actions: [] },
      { ...base, paused: true },
      { ...base, actions: [] },
      { ...base, self: { ...base.self, seatId: 'B' } },
    ]) {
      const state = passage(view, false);
      expect(state.acting).toBe(false);
      expect(state.actions).toEqual([]);
      expect(state.raid).toBeUndefined();
      expect(stageModel(state, draft, false)).toMatchObject({
        live: [],
        pending: ['ginseng'],
      });
    }
    const resumed = passage(base, false);
    expect(resumed.acting).toBe(true);
    expect(resumed.raid?.cargo).toBe('ginseng');
    expect(stageModel(resumed, draft, false).live).toEqual([
      'port',
      'shipyard',
    ]);
  });
  it('recognises another accomplice from the same merchant boarding at 13', () => {
    const g = publicView(fresh());
    g.phase = 'board';
    g.boats = [
      {
        cargo: 'jade',
        position: 13,
        destination: 'sea',
        destinationIndex: null,
        plundered: false,
        crew: ['A'],
      },
    ];
    const next = structuredClone(g);
    next.boats[0]!.crew.push('A');
    expect(berthLabel(g.boats[0]!)).toBe('');
    expect(presentationChanges(g, next)).toContain('manila:board:jade');
    expect(presentationChanges(next, structuredClone(next))).toEqual([]);
  });
  it('excludes prior arrivals and self payments from the public insurance ceiling and cash effect', () => {
    const g = publicView(fresh());
    g.boats = [
      {
        cargo: 'jade',
        position: 14,
        destination: 'port',
        destinationIndex: 0,
        crew: [],
        plundered: false,
      },
      {
        cargo: 'silk',
        position: 12,
        destination: 'sea',
        destinationIndex: null,
        crew: [],
        plundered: false,
      },
      {
        cargo: 'nutmeg',
        position: 6,
        destination: 'sea',
        destinationIndex: null,
        crew: [],
        plundered: false,
      },
    ];
    expect(berthLabel(g.boats[0]!)).toBe('港A');
    expect(insuranceCeiling(g, 'A')).toBe(14);
    const player = project(fresh(), { role: 'player', seatId: 'A' });
    player.boats = g.boats;
    player.spaces = g.spaces;
    const offer = player.spaces.find((s) => s.kind === 'insurance')!;
    expect(risk(player, offer)).toMatch(
      /先收 ₱10，送修依次赔 6＋8，最多赔 ₱14$/,
    );
    const atSea = structuredClone(player);
    atSea.boats[0]!.destination = 'sea';
    atSea.boats[0]!.destinationIndex = null;
    expect(risk(atSea, offer)).toMatch(/6＋8＋15，最多赔 ₱29$/);
    g.spaces.find((s) => s.kind === 'shipyard' && s.index === 0)!.occupant =
      'A';
    g.spaces.find((s) => s.kind === 'insurance')!.occupant = 'A';
    expect(insuranceCeiling(g, 'A')).toBe(8);
    expect(risk(player, offer)).toMatch(/A 免赔、B 赔 ₱8，最多赔 ₱8$/);
    expect(risk(g, offer)).toMatch(/最多赔 ₱14$/);
    const next = structuredClone(g);
    next.result = {
      voyage: 1,
      income: {},
      port: ['jade', 'silk'],
      shipyard: ['nutmeg'],
      plundered: [],
      dice: [],
    };
    expect(presentationChanges(g, next)).not.toContain('manila:insurance-pay');
    next.result.shipyard.push('silk');
    expect(presentationChanges(g, next)).toContain('manila:insurance-pay');
  });
  it('classifies compound final outcomes without reading a localized message', () => {
    const before = publicView(fresh());
    before.phase = 'place';
    before.boats = [
      {
        cargo: 'silk',
        position: 12,
        destination: 'sea',
        destinationIndex: null,
        crew: ['A'],
        plundered: false,
      },
    ];
    const after = structuredClone(before);
    after.latest = '任意改写不影响事件';
    after.phase = 'ended';
    after.spaces[0]!.occupant = 'A';
    after.boats[0]!.destination = 'port';
    after.boats[0]!.position = 16;
    after.dice.push({ movement: 3, values: { silk: 4 } });
    after.result = {
      voyage: 1,
      income: { A: 30 },
      port: ['silk'],
      shipyard: [],
      plundered: [],
      dice: after.dice,
    };
    after.market.silk = 30;
    const changes = presentationChanges(before, after);
    expect(changes).toContain(`manila:place:${after.spaces[0]!.id}`);
    expect(changes).toEqual(
      expect.arrayContaining([
        'manila:sail',
        'manila:arrive:silk',
        'manila:result',
        'manila:ended',
        'manila:market:silk',
      ]),
    );
    expect(cueFor(changes)).toBe('celebration');
  });
  it('does not disclose the identity of a mortgaged private share', () => {
    const state = fresh(),
      share = state.players.A!.shares[0]!;
    const result = rules.apply(
      state,
      { type: 'mortgage', shareId: share.id },
      'A',
      context,
    );
    expect(result.events).toEqual([
      { kind: 'manila-trade', text: '股份交易已保存' },
    ]);
    expect(JSON.stringify(result.events)).not.toContain(share.id);
    expect(JSON.stringify(result.events)).not.toContain(share.cargo);
    const projection = publicView(result.state as State);
    expect(projection.players.A!.revealedShares).toHaveLength(0);
  });
  it('consumes initial, muted and repeated feedback without replaying it', () => {
    const seen = new SavedFeedback(feedback(1));
    expect(seen.accept(feedback(1))).toBe(false);
    expect(seen.accept(feedback(2))).toBe(true);
    expect(seen.accept(feedback(2))).toBe(false);
    expect(seen.accept(null)).toBe(false);
    expect(seen.accept(feedback(3, 1))).toBe(true);
  });
  it.each([3, 4, 5])(
    'keeps compound feedback wire-safe during a natural %s-seat game',
    (count) => {
      const ids = Array.from({ length: count }, (_, index) => `P${index}`);
      let seed = count * 971;
      const random = {
        next() {
          seed ^= seed << 13;
          seed ^= seed >>> 17;
          seed ^= seed << 5;
          return (seed >>> 0) / 0x100000000;
        },
      };
      const ctx = { seats: ids, random };
      let state = rules.initialize(ctx) as State;
      let sawCompound = false;
      for (let step = 0; state.phase !== 'ended' && step < 2000; step++) {
        const decision = rules.decisions(state)[0]!;
        const view = project(state, {
          role: 'player',
          seatId: decision.seatId,
        });
        const actions = rules.legalActions(state, decision.seatId) as Action[];
        const ranked = actions
          .map((action) => ({ action, score: evaluateDefault(view, action) }))
          .sort((a, b) => b.score - a.score);
        const result = rules.apply(
          state,
          ranked[0]!.action,
          decision.seatId,
          ctx,
        );
        expect(result.events?.length ?? 0).toBeLessThanOrEqual(8);
        for (const event of result.events ?? []) {
          expect(event.kind.length).toBeLessThanOrEqual(64);
          expect(event.text.length).toBeLessThanOrEqual(100);
        }
        if ((result.events?.length ?? 0) > 1) sawCompound = true;
        state = rules.validateState(result.state, ids) as State;
      }
      expect(state.phase).toBe('ended');
      expect(sawCompound).toBe(true);
    },
  );
});
