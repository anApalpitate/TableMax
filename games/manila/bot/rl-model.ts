import type { BotStrategy, JsonValue } from '@tablemax/game-sdk';
import type { Action as ManilaAction, ManilaView } from '../rules/view';
import {
  boundedAmountChoices,
  policyScores,
  type ActorWeights,
} from '../../../packages/game-sdk/src/actor-scores';

type Input = Parameters<BotStrategy['decide']>[0];
const hot = (values: readonly string[], key: unknown) =>
  values.map((value) => Number(value === key));
const scale = (value: number, limit: number) =>
  Math.max(-1, Math.min(1, value / limit));

const cargo = ['nutmeg', 'silk', 'ginseng', 'jade'] as const;
export function manilaEncode(input: Input) {
  const v = input.view as ManilaView,
    self = v.self!;
  if (self.seatId !== input.decision.seatId)
    throw Error('Manila seat mismatch');
  const observation = [
    scale(v.voyage, 10),
    v.placementRound / 4,
    v.movement / 3,
    scale(self.cash, 100),
    scale(self.availableCredit, 50),
    scale(v.auction.bid, 60),
    ...cargo.flatMap((c) => {
      const boat = v.boats.find((x) => x.cargo === c);
      return [
        scale(v.market[c], 30),
        scale(
          self.shares.filter((x) => x.cargo === c && !x.mortgaged).length,
          4,
        ),
        scale(boat?.position ?? 0, 14),
        scale(boat?.crew.length ?? 0, 4),
      ];
    }),
  ];
  const features = (input.actions as readonly ManilaAction[]).map((a) => {
    const space =
      a.type === 'place' ? v.spaces.find((x) => x.id === a.space) : undefined;
    const choice = 'cargo' in a ? a.cargo : space?.cargo;
    return [
      ...hot(
        [
          'bid',
          'pass',
          'buy-share',
          'skip-share',
          'setup',
          'place',
          'board',
          'pilot',
          'plunder',
          'mortgage',
          'repay',
        ],
        a.type,
      ),
      ...hot(
        ['cargo', 'port', 'shipyard', 'pirate', 'pilot', 'insurance'],
        space?.kind,
      ),
      ...hot(cargo, choice),
      scale('amount' in a ? a.amount : (space?.cost ?? 0), self.cash || 1),
      scale(space?.payout ?? 0, 40),
      ...cargo.map((c) => {
        if (a.type === 'setup')
          return scale(a.positions[a.cargos.indexOf(c)] ?? 0, 5);
        return a.type === 'pilot'
          ? scale(a.moves.find((m) => m.cargo === c)?.delta ?? 0, 2)
          : 0;
      }),
      Number(a.type === 'plunder' && a.destination === 'port'),
    ];
  });
  return { observation, features };
}

export function manilaLearningChoices(input: Input, teacher: JsonValue) {
  const view = input.view as ManilaView;
  if (['mortgage', 'repay', 'setup'].includes((teacher as ManilaAction).type))
    return [teacher];
  const actions = input.actions.filter(
    (a) => !['mortgage', 'repay'].includes((a as ManilaAction).type),
  );
  const own = view.self!;
  const floor = view.auction.bid + 1;
  return boundedAmountChoices(
    actions,
    teacher,
    own.cash,
    floor,
    Math.min(own.cash + own.availableCredit, floor + 10),
  );
}

type ManilaWeights = ActorWeights & { game: 'manila' };
type Model = {
  schema: 1;
  anchor: ManilaWeights;
  actor: ManilaWeights;
  margin: number;
};
function readModel(input: unknown): Model {
  const m = input as Model | null;
  if (
    !m ||
    m.schema !== 1 ||
    !Number.isFinite(m.margin) ||
    m.margin < 0 ||
    m.margin > 2
  )
    throw Error('Invalid Manila residual model');
  for (const actor of [m.anchor, m.actor])
    if (
      !actor ||
      actor.game !== 'manila' ||
      actor.obs !== 22 ||
      actor.act !== 28 ||
      actor.hidden > 32
    )
      throw Error('Invalid Manila actor dimensions');
  return m;
}

/** Trial registration remains isolated until whole-match acceptance is complete. */
export function createManilaResidualTrial(incumbent: BotStrategy): BotStrategy {
  return {
    ...incumbent,
    version: incumbent.version + '/residual-trial',
    model: {
      difficulties: ['juewu'],
      supportsMatch: (seatCount) => seatCount === 4,
      validate(input) {
        const m = readModel(input);
        policyScores(m.anchor);
        policyScores(m.actor);
        return m as unknown as JsonValue;
      },
    },
    async decide(input) {
      const reference = await incumbent.decide(input);
      if (input.model === undefined) return reference;
      if (
        input.difficulty !== 'juewu' ||
        (input.view as ManilaView).seatOrder.length !== 4
      )
        throw Error('Manila residual model requires four-player Juewu');
      input.signal.throwIfAborted();
      const actions = manilaLearningChoices(input, reference.action);
      if (actions.length === 1) return reference;
      const ref = actions.findIndex(
        (a) => JSON.stringify(a) === JSON.stringify(reference.action),
      );
      if (ref < 0) throw Error('Reference action outside training candidates');
      const m = readModel(input.model);
      const { observation, features } = manilaEncode({ ...input, actions });
      const anchor = policyScores(m.anchor)(observation, features);
      const scores = policyScores(m.actor)(observation, features).map(
        (score, i) => score - anchor[i]! + (i === ref ? m.margin : 0),
      );
      const max = Math.max(...scores);
      return {
        ...reference,
        action: actions[scores[ref] === max ? ref : scores.indexOf(max)]!,
      };
    },
  };
}
