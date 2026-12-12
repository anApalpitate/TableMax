import type { BotStrategy, JsonValue } from '@tablemax/game-sdk';
import {
  policyScores,
  type ActorWeights,
} from '../../../packages/game-sdk/src/actor-scores';
import { ROLES, type Action as AvalonAction, type AvalonView } from '../types';
import { cleanProbability, hypotheses } from './reasoning';
import { merlinVoteLikelihood } from './role-evidence';
type Input = Parameters<BotStrategy['decide']>[0];
type Encoded = {
  observation: number[];
  features: number[][];
  role: string;
  faction: string;
};
const hot = (keys: readonly string[], key: unknown) =>
  keys.map((x) => Number(x === key));
const count = (value: number, limit: number) => Math.min(value / limit, 1);
const scale = (value: number, limit: number) =>
  Math.max(-1, Math.min(1, value / limit));

export function avalonEncode(input: Input) {
  const view = input.view as AvalonView;
  const self = view.self!;
  if (self.seatId !== input.decision.seatId)
    throw Error('Avalon seat mismatch');
  const rotation = view.seatOrder.indexOf(self.seatId);
  const seats = view.seatOrder.map(
    (_, i) => view.seatOrder[(i + rotation) % view.seatOrder.length]!,
  );
  // Sealed submissions, submission order and the latest event never enter either head.
  const observation = [
    ...hot(ROLES, self.role),
    Number(self.alignment === 'evil'),
    view.questNumber / 5,
    view.rejectedTeams / 5,
    view.successCount / 3,
    view.failCount / 3,
    ...hot(
      ['team', 'vote', 'quest', 'assassinate', 'discussion', 'reveal'],
      view.phase,
    ),
    ...seats.flatMap((id) => [
      Number(id === view.leader),
      Number(view.team.includes(id)),
      Number(self.knowledge.evilSeats.includes(id)),
      Number(self.knowledge.merlinCandidates.includes(id)),
      count(
        view.quests.filter((q) => q.team.includes(id) && !q.succeeded).length,
        3,
      ),
      count(
        view.quests.filter((q) => q.team.includes(id) && q.succeeded).length,
        3,
      ),
      count(view.history.filter((p) => p.votes[id] === 'reject').length, 12),
    ]),
  ];
  const features = (input.actions as AvalonAction[]).map((a) => {
    const team =
      a.type === 'propose-team'
        ? a.team
        : 'target' in a
          ? [a.target]
          : view.team;
    return [
      ...hot(
        [
          'acknowledge',
          'finish-discussion',
          'skip-discussion',
          'propose-team',
          'vote-team',
          'quest-card',
          'assassinate',
        ],
        a.type,
      ),
      Number(a.type === 'vote-team' && a.vote === 'approve'),
      Number(a.type === 'quest-card' && a.card === 'fail'),
      ...seats.map((id) => Number(team.includes(id))),
      count(
        team.filter((id) => self.knowledge.evilSeats.includes(id)).length,
        3,
      ),
      count(
        team.filter((id) => self.knowledge.merlinCandidates.includes(id))
          .length,
        2,
      ),
      count(
        view.quests.filter(
          (q) => !q.succeeded && q.team.every((id) => team.includes(id)),
        ).length,
        3,
      ),
    ];
  });
  return { observation, features, role: self.role, faction: self.alignment };
}

export function avalonDecisionContext(input: Input, base: Encoded) {
  const view = input.view as AvalonView,
    own = view.self!;
  const beliefs = hypotheses(view, 'juewu');
  const threshold = view.questFailThresholds[view.questNumber - 1]!;
  const sign = own.alignment === 'good' ? 1 : -1;
  const clean = (team: string[]) => cleanProbability(team, beliefs, threshold);
  const rotation = view.seatOrder.indexOf(own.seatId);
  const seats = view.seatOrder.map(
    (_, i) => view.seatOrder[(i + rotation) % view.seatOrder.length]!,
  );
  const currentRisk = view.team.length ? 1 - clean(view.team) : 0;
  const observation = [
    ...base.observation,
    currentRisk,
    threshold / 3,
    Number(view.rejectedTeams === 4),
    Number(view.successCount === 2),
    Number(view.failCount === 2),
    ...seats.flatMap((seat) => [
      beliefs.reduce(
        (total, h) => total + (h.evil.includes(seat) ? h.weight : 0),
        0,
      ),
      scale(
        view.history.filter((p) => p.leader === seat && p.approved).length,
        5,
      ),
    ]),
  ];
  const features = (input.actions as readonly AvalonAction[]).map(
    (action, i) => {
      const team = action.type === 'propose-team' ? action.team : view.team;
      const decision =
        action.type === 'propose-team' || action.type === 'vote-team';
      const reject = action.type === 'vote-team' && action.vote === 'reject';
      const risk = team.length ? 1 - clean(team) : 0;
      const continuity = view.quests
        .filter((q) => q.succeeded)
        .reduce(
          (n, q) => n + q.team.filter((seat) => team.includes(seat)).length,
          0,
        );
      return [
        ...base.features[i]!,
        risk,
        sign * (0.5 - risk),
        Number(team.includes(own.seatId)),
        scale(continuity, 12),
        decision ? (reject ? -1 : 1) * sign * (0.5 - risk) : 0,
        reject && view.rejectedTeams === 4 ? -sign : 0,
      ];
    },
  );
  return { ...base, observation, features };
}

/** An assassin can compare past public proposals with the evil seats they know. */
export function assassinContext(
  input: Input,
  base: Encoded,
  voteLikelihood = false,
): Encoded {
  const view = input.view as AvalonView;
  const self = view.self!;
  const evil = new Set([self.seatId, ...self.knowledge.evilSeats]);
  const early = view.history.filter((p) => p.proposalNumber < 5);
  const probabilities = voteLikelihood
    ? merlinVoteLikelihood(view, input.signal)
    : undefined;
  const tainted = (team: readonly string[]) =>
    team.some((seat) => evil.has(seat));
  const dirty = early.filter((p) => tainted(p.team));
  const clean = early.filter((p) => !tainted(p.team));
  const features = (input.actions as readonly AvalonAction[]).map(
    (action, i) => {
      if (action.type !== 'assassinate' || self.role !== 'assassin')
        return [
          ...base.features[i]!,
          ...Array(voteLikelihood ? 12 : 10).fill(0),
        ];
      const seat = action.target;
      const leads = early.filter((p) => p.leader === seat);
      const informedRejects = dirty.filter(
        (p) => p.votes[seat] === 'reject',
      ).length;
      const informedApprovals = clean.filter(
        (p) => p.votes[seat] === 'approve',
      ).length;
      return [
        ...base.features[i]!,
        Number(evil.has(seat)),
        scale(informedRejects, 12),
        scale(informedApprovals, 12),
        informedRejects / Math.max(1, dirty.length),
        informedApprovals / Math.max(1, clean.length),
        scale(leads.length, 6),
        scale(leads.filter((p) => tainted(p.team)).length, 6),
        scale(leads.filter((p) => !p.team.includes(seat)).length, 6),
        scale(
          early.filter(
            (p) => p.team.includes(seat) && p.votes[seat] === 'reject',
          ).length,
          6,
        ),
        scale(early.length - informedRejects - informedApprovals, 12),
        ...(probabilities
          ? [
              probabilities.get(seat) ?? 0,
              (probabilities.get(seat) ?? 0) -
                Math.max(0, ...probabilities.values()),
            ]
          : []),
      ];
    },
  );
  return { ...base, features };
}

type Actor = ActorWeights & { game: 'avalon' };
type Pair = {
  actor: Actor;
  anchor: Actor;
  margin: number;
  voteLikelihood?: boolean;
};
type Combined = { schema: 1; merlin: Pair; assassin: Pair };
export function readAvalonResidual(input: unknown): Combined {
  const model = input as Combined | null;
  if (!model || model.schema !== 1 || model.assassin?.voteLikelihood !== true)
    throw Error('Invalid Avalon role model');
  for (const [name, pair] of [
    ['merlin', model.merlin],
    ['assassin', model.assassin],
  ] as const) {
    if (
      !pair ||
      !Number.isFinite(pair.margin) ||
      pair.margin < 0 ||
      pair.margin > 2
    )
      throw Error('Invalid Avalon role margin');
    for (const actor of [pair.anchor, pair.actor]) {
      if (
        !actor ||
        actor.game !== 'avalon' ||
        actor.schema !== 1 ||
        actor.precision !== 'i8' ||
        actor.hidden !== 24 ||
        actor.obs !== 78 ||
        actor.act !== (name === 'merlin' ? 24 : 36)
      )
        throw Error('Invalid Avalon role actor dimensions');
    }
  }
  return model;
}
export function validateAvalonResidual(input: unknown): JsonValue {
  const m = readAvalonResidual(input);
  for (const pair of [m.merlin, m.assassin]) {
    policyScores(pair.anchor);
    policyScores(pair.actor);
  }
  return m as unknown as JsonValue;
}
export function avalonResidualAction(
  input: Input,
  reference: AvalonAction,
): JsonValue {
  const view = input.view as AvalonView;
  if (
    view.variant !== 'configured' ||
    view.seatOrder.length !== 6 ||
    input.difficulty !== 'juewu'
  )
    throw Error('Avalon role model requires six-player configured Juewu');
  const role = view.self!.role;
  if (
    input.actions.length < 2 ||
    !(
      (role === 'merlin' && ['team', 'vote'].includes(view.phase)) ||
      (role === 'assassin' && view.phase === 'assassinate')
    )
  )
    return reference;
  const model = readAvalonResidual(input.model);
  const pair = role === 'merlin' ? model.merlin : model.assassin;
  const base = avalonDecisionContext(input, avalonEncode(input));
  const { observation, features } =
    role === 'assassin' ? assassinContext(input, base, true) : base;
  const ref = input.actions.findIndex(
    (action) => JSON.stringify(action) === JSON.stringify(reference),
  );
  if (ref < 0) throw Error('No legal reference Avalon action');
  const anchor = policyScores(pair.anchor)(observation, features);
  const scores = policyScores(pair.actor)(observation, features).map(
    (s, i) => s - anchor[i]! + (i === ref ? pair.margin : 0),
  );
  const top = Math.max(...scores);
  return input.actions[scores[ref] === top ? ref : scores.indexOf(top)]!;
}
