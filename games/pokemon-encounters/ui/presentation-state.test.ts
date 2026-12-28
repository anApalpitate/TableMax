import { describe, expect, it } from 'vitest';
import { rules } from '../rules';
import { face, project } from '../rules/project';
import type { State } from '../rules/state';
import {
  actionEffects,
  actionTrailScope,
  decisionProgress,
  publicZeroColumns,
  soundCues,
  soundRecipe,
} from './presentation-state';
import { savedChanges } from './motion';
import { presentAction, tableTargetSummary } from './action-presentation';
import type { PublicAction } from '../../../packages/game-sdk/src';

function view() {
  return project(
    rules.initialize({
      seats: ['S1', 'S2', 'S3'],
      random: { next: () => 0.4 },
    }) as State,
    { role: 'public' },
  );
}
function action(
  verb: PublicAction['verb'],
  ability: string,
  slots = [0],
): PublicAction {
  return {
    actor: 'S1',
    verb,
    ability,
    cardCategory: ability,
    targets: [{ seat: 'S1', slots }],
  };
}

describe('public presentation preserves information boundaries', () => {
  it('owns local draw/discard/replace trails by saved actor, not by visible or cached piles', () => {
    for (const verb of ['draw', 'discard', 'replace', 'zapdos-pass', 'swap']) {
      const saved = action(verb, 'ordinary-6');
      expect(actionTrailScope(saved, 'S1')).toEqual({
        local: true,
        targets: saved.targets,
      });
      expect(actionTrailScope(saved, null)).toEqual({
        local: true,
        targets: saved.targets,
      });
      expect(actionTrailScope(saved, 'S2')).toEqual({
        local: false,
        targets: [],
      });
      expect(actionTrailScope(saved, '')).toEqual({
        local: false,
        targets: [],
      });
    }
    expect(actionTrailScope(undefined, 'S1')).toEqual({
      local: false,
      targets: [],
    });
  });
  it('keeps other actors public impacts on the viewer board without transferring through local piles', () => {
    const saved = {
      ...action('rocket-refill', 'special-team-rocket'),
      targets: [
        { seat: 'S1', slots: [2] },
        { seat: 'S2', slots: [2] },
        { seat: 'S3', slots: [2] },
      ],
    };
    expect(actionTrailScope(saved, 'S2')).toEqual({
      local: false,
      targets: [{ seat: 'S2', slots: [2] }],
    });
    expect(saved.targets).toHaveLength(3);
  });
  it('keeps the incoming card, ability and public target distinct during Mew replacement', () => {
    const replacement: PublicAction = {
      actor: 'S1',
      verb: 'replace',
      cardCategory: 'ordinary-6',
      ability: 'special-mew',
      targets: [{ seat: 'S1', slots: [1] }],
    };
    const item = presentAction(replacement, { S1: '小林' });
    expect(item).toMatchObject({
      actor: '小林',
      operation: '换入',
      subject: '呆呆兽',
      abilityLabel: '梦幻',
      targets: ['小林 2 号位'],
      targetDetails: [
        {
          seat: 'S1',
          name: '小林',
          slots: [1],
          slotsLabel: '2号位',
          label: '小林 2 号位',
        },
      ],
    });
    expect(item.title).toContain('呆呆兽');
    expect(item.detail).toContain('梦幻能力');
    expect(item.detail).toContain('小林 2 号位');
    expect(`${item.title}${item.detail}`).not.toContain('·');
  });
  it('keeps peek targets and positions out of the concise announcement', () => {
    const peek = action('peek', 'special-charizard', []);
    const item = presentAction(peek, { S1: '小林' });
    expect(item).toMatchObject({
      actor: '小林',
      subject: '喷火龙',
      targets: [],
      targetDetails: [],
      note: '仅本人可见',
    });
    expect(item.detail).not.toContain('号位');
    expect(item.detail).not.toContain('小林');
  });
  it('distinguishes the two committed draw sources without repeating a same-card ability', () => {
    const draw = action('draw', 'special-mew', []);
    const deck = presentAction({ ...draw, source: 'deck' }, {});
    const discard = presentAction({ ...draw, source: 'discard' }, {});
    expect(deck.sourceLabel).toBe('牌库');
    expect(discard.sourceLabel).toBe('弃牌顶');
    expect(deck.subject).toBe('梦幻');
    expect(deck.abilityLabel).toBeNull();
  });
  it('retains full target names and both public swap positions as separate fields', () => {
    const name = '名字比较长的朋友';
    const item = presentAction(action('swap', 'special-snorlax', [0, 5]), {
      S1: name,
    });
    expect(item.targetDetails).toEqual([
      {
        seat: 'S1',
        name,
        slots: [0, 5],
        slotsLabel: '1、6号位',
        label: `${name} 1、6 号位`,
      },
    ]);
    expect(item.targets).toEqual([`${name} 1、6 号位`]);
  });
  it('summarizes all-player targets only when every public seat has the same committed positions', () => {
    const game = view();
    const names = { S1: '小林', S2: '小霞', S3: '小刚' };
    const announcement = action('rocket-refill', 'special-team-rocket', [5]);
    const summary = (targets: PublicAction['targets']) =>
      tableTargetSummary(
        presentAction({ ...announcement, targets }, names).targetDetails,
        game.seatOrder,
      );
    const targets = game.seatOrder.map((seat) => ({ seat, slots: [5] }));
    expect(summary(targets)).toEqual({
      name: '全员',
      slotsLabel: '6号位',
      label: '小林 6 号位；小霞 6 号位；小刚 6 号位',
    });
    expect(summary(targets.slice(1))).toBeNull();
    expect(summary([targets[0]!, targets[0]!, targets[2]!])).toBeNull();
    expect(
      summary([targets[0]!, targets[1]!, { seat: 'S3', slots: [4] }]),
    ).toBeNull();
  });
  it('marks only equal values, never -2/+2, a hidden card or uncertain Ditto', () => {
    const game = view();
    const board = game.boards.S1!;
    const show = (slot: number, card: string) => {
      board[slot] = { slotId: `S1:${slot}`, faceUp: true, card: face(card) };
    };
    show(0, 'ordinary-4#01');
    show(3, 'ordinary-4#02');
    show(1, 'ordinary--2#01');
    show(4, 'special-mew#01');
    show(2, 'special-ditto#01');
    expect(publicZeroColumns(game, 'S1')).toEqual([0]);
    board[3] = { slotId: 'S1:3', faceUp: false, card: null };
    expect(publicZeroColumns(game, 'S1')).toEqual([]);
    show(5, 'ordinary--2#02');
    // Edge Ditto can only copy its known -2 neighbor, so this column is public and certain.
    expect(publicZeroColumns(game, 'S1')).toEqual([2]);
    board[1] = { slotId: 'S1:1', faceUp: false, card: null };
    expect(publicZeroColumns(game, 'S1')).toEqual([]);
  });
  it('does not choose among ambiguous Ditto paths, and uses settled authoritative scores', () => {
    const game = view();
    [
      'ordinary-1#01',
      'special-ditto#01',
      'ordinary-4#01',
      'ordinary-3#01',
      'ordinary-1#02',
      'ordinary-5#01',
    ].forEach((card, slot) => {
      game.boards.S1![slot] = {
        slotId: `S1:${slot}`,
        faceUp: true,
        card: face(card),
      };
    });
    expect(publicZeroColumns(game, 'S1')).toEqual([]);
    game.publicColumns = { S1: [4, 0, 9] };
    game.publicMatchedColumns = { S1: [1] };
    expect(publicZeroColumns(game, 'S1')).toEqual([1]);
  });
  it('publishes resolved Ditto columns only after all their board inputs are public', () => {
    const state = rules.initialize({
      seats: ['S1', 'S2'],
      random: { next: () => 0.4 },
    }) as State;
    state.boards.S1 = [
      'ordinary-1#01',
      'special-ditto#01',
      'ordinary-4#01',
      'ordinary-3#01',
      'ordinary-1#02',
      'ordinary-5#01',
    ].map((instanceId) => ({ instanceId, faceUp: true }));
    expect(project(state, { role: 'public' }).publicColumns.S1).toEqual([
      4, 0, 9,
    ]);
    expect(project(state, { role: 'public' }).publicMatchedColumns.S1).toEqual([
      1,
    ]);
    state.boards.S1[0]!.faceUp = false;
    expect(project(state, { role: 'public' }).publicColumns.S1).toBeNull();
    expect(
      project(state, { role: 'public' }).publicMatchedColumns.S1,
    ).toBeNull();
    expect(
      project(state, { role: 'player', seatId: 'S1' }).publicColumns.S1,
    ).toBeNull();
  });
  it('keeps private peek positions out of public targets and sound input', () => {
    const game = view();
    const peek = action('peek', 'special-charizard', []);
    expect(actionEffects(peek, game).targets).toEqual([]);
    expect(soundCues('replace', peek, game)).toEqual(['charizard']);
    expect(game.peek).toBeNull();
  });
  it('distinguishes natural zero sums from matched positive, negative and zero columns through settlement', () => {
    const state = rules.initialize({
      seats: ['S1', 'S2'],
      random: { next: () => 0.4 },
    }) as State;
    state.boards.S1 = [
      'ordinary--2#01',
      'ordinary-0#01',
      'ordinary--2#02',
      'special-mew#01',
      'ordinary-0#02',
      'ordinary--2#03',
    ].map((instanceId) => ({ instanceId, faceUp: true }));
    const publicView = project(state, { role: 'public' });
    expect(publicView.publicColumns.S1).toEqual([0, 0, 0]);
    expect(publicZeroColumns(publicView, 'S1')).toEqual([1, 2]);
    publicView.roundResult = {
      winners: ['S1'],
      scores: {
        S1: {
          values: [-2, 0, -2, 2, 0, -2],
          columns: [0, 0, 0],
          total: 0,
          copies: [],
        },
      },
    };
    expect(publicZeroColumns(publicView, 'S1')).toEqual([1, 2]);
  });
  it('distinguishes returning Rocket art from triggering its rule ability', () => {
    const game = view();
    game.boards.S1![0] = {
      slotId: 'S1:0',
      faceUp: true,
      card: face('special-team-rocket#01'),
    };
    const pass = action('zapdos-pass', 'special-zapdos');
    const prior = structuredClone(game);
    expect(actionEffects(pass, game)).toMatchObject({
      theme: 'zapdos',
      targets: ['S1:0'],
      rocketReturns: ['S1:0'],
      coin: null,
    });
    expect(soundCues('replace', pass, game)).toEqual([
      'zapdos',
      'rocket-return',
    ]);
    expect(game).toEqual(prior);
    expect(
      actionEffects(action('rocket-refill', 'special-team-rocket'), game)
        .rocketReturns,
    ).toEqual(['S1:0']);
  });
});

describe('saved effects follow actions as well as visible changes', () => {
  it('animates swapping two visually identical hidden cards', () => {
    const before = view(),
      after = structuredClone(before);
    after.events.push({
      id: 100,
      kind: 'replace',
      text: 'saved',
      action: action('swap', 'special-snorlax', [0, 1]),
    });
    expect(savedChanges(before, after)).toEqual(
      expect.arrayContaining(['@saved', 'S1:0', 'S1:1']),
    );
  });
  it('presents repeated same-face coin results on each new saved draw, but never sync', () => {
    const before = view();
    before.coin = 'meowth';
    const after = structuredClone(before);
    const draw = action('draw', 'special-team-rocket', []);
    after.events.push({ id: 100, kind: 'draw', text: 'saved', action: draw });
    expect(savedChanges(before, after)).toContain('@coin');
    expect(soundCues('draw', draw, after)).toEqual(['rocket', 'meowth']);
    expect(savedChanges(after, structuredClone(after))).toEqual([]);
  });
  it('distinguishes opening flips from ordinary draws and declining an ability', () => {
    expect(
      soundCues('draw', action('initial-flip', 'ordinary-6'), view()),
    ).toEqual(['flip']);
    expect(soundCues('draw', action('draw', 'ordinary-6'), view())).toEqual([
      'draw',
    ]);
    expect(
      soundCues(
        'effect-complete',
        action('decline', 'special-snorlax'),
        view(),
      ),
    ).toEqual(['decline']);
  });
  it('prioritizes a winner cue over the final action theme', () => {
    const game = view();
    game.matchWinners = ['S1', 'S2'];
    expect(
      soundCues('round-result', action('swap', 'special-snorlax'), game),
    ).toEqual(['match-result']);
  });
  it('reports parallel initial progress and each independent Zapdos recipient', () => {
    const game = view();
    game.initialDone = ['S3'];
    expect(decisionProgress(game)).toMatchObject({ completed: 1, total: 3 });
    game.phase = 'zapdos-receive';
    game.passProgress = { completed: 1, total: 2 };
    expect(decisionProgress(game)).toMatchObject({ completed: 2, total: 3 });
  });
});

describe('user cry recipes', () => {
  it.each([
    ['snorlax', 'swap'],
    ['charizard', 'peek'],
  ] as const)(
    'distinguishes placing %s from using the ability',
    (theme, ability) => {
      const category = 'special-' + theme;
      expect(soundCues('draw', action('draw', category), view())).toEqual([
        theme,
      ]);
      expect(soundCues('replace', action('replace', category), view())).toEqual(
        ['replace'],
      );
      expect(soundCues('replace', action(ability, category), view())).toEqual([
        theme,
      ]);
    },
  );
  it.each([
    ['ordinary--2', 'pikachu'],
    ['ordinary-0', 'jigglypuff'],
    ['ordinary-1', 'eevee'],
    ['ordinary-3', 'bulbasaur'],
    ['ordinary-4', 'squirtle'],
    ['ordinary-7', 'gengar'],
  ])('plays %s only when it is newly drawn', (category, cry) => {
    const draw: PublicAction = {
      actor: 'S1',
      verb: 'draw',
      cardCategory: category,
      ability: null,
      source: 'deck',
      targets: [],
    };
    expect(soundRecipe('draw', draw, view())).toEqual([
      { cue: cry, lane: 'cry', priority: 1, delayMs: 0, maxLateMs: 700 },
    ]);
    expect(soundCues('replace', { ...draw, verb: 'replace' }, view())).toEqual([
      'replace',
    ]);
    expect(
      soundCues('round-result', { ...draw, verb: 'replace' }, view()),
    ).toEqual(['round-result']);
  });
  it('plays Rocket entrance and coin landing in independent lanes without replaying the BGM on replacement', () => {
    const game = view();
    game.coin = 'meowth';
    const draw = action('draw', 'special-team-rocket', []);
    expect(soundRecipe('draw', draw, game)).toEqual([
      {
        cue: 'rocket',
        lane: 'effect',
        priority: 2,
        delayMs: 0,
        maxLateMs: 700,
      },
      {
        cue: 'meowth',
        lane: 'cry',
        priority: 2,
        delayMs: 1200,
        maxLateMs: 700,
      },
    ]);
    expect(
      soundRecipe('draw', draw, game, { reducedMotion: true })[1]?.delayMs,
    ).toBe(0);
    game.coin = 'pikachu';
    expect(soundRecipe('draw', draw, game)[1]?.cue).toBe('pikachu');
    expect(
      soundCues('replace', action('replace', 'special-team-rocket'), game),
    ).not.toContain('rocket');
  });
  it('never derives an ordinary cry from private peek data or final revealed boards', () => {
    const game = view();
    game.peek = { slot: 1, card: face('ordinary--2#01') };
    expect(
      soundCues('replace', action('peek', 'special-charizard', []), game),
    ).toEqual(['charizard']);
    game.boards.S1![0] = {
      slotId: 'S1:0',
      faceUp: true,
      card: face('ordinary--2#01'),
    };
    expect(soundCues('round-result', undefined, game)).toEqual([
      'round-result',
    ]);
  });
});
