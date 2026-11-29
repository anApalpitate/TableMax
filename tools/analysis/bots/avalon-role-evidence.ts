import { chooseAction } from '../../../games/avalon/bot';
import type {
  Action,
  AvalonView,
  ProposalResult,
  Role,
} from '../../../games/avalon/types';
import type { BotDifficulty } from '../../../packages/game-sdk/src/index';

/** Infer role probabilities from votes already revealed to a six-player assassin.
 * The only private inputs are the assassin's own seat and known accomplice. */
export function merlinVoteLikelihood(
  view: AvalonView,
  signal: AbortSignal,
): Map<string, number> {
  const own = view.self;
  if (
    view.phase !== 'assassinate' ||
    view.variant !== 'configured' ||
    view.seatOrder.length !== 6 ||
    own?.role !== 'assassin' ||
    own.knowledge.evilSeats.length !== 1
  )
    return new Map();
  const accomplice = own.knowledge.evilSeats[0]!;
  const evil = [own.seatId, accomplice];
  const good = view.seatOrder.filter((seat) => !evil.includes(seat));
  const votes: Action[] = [
    { type: 'vote-team', vote: 'approve' },
    { type: 'vote-team', vote: 'reject' },
  ];
  const levels: BotDifficulty[] = ['default', 'doubao', 'juewu'];
  const history: ProposalResult[] = [];
  const prefixes = view.history.map((proposal) => {
    const quests = view.quests.filter(
      (q) => q.questNumber < proposal.questNumber,
    );
    const clean = !proposal.team.some((id) => evil.includes(id));
    const state: AvalonView = {
      ...view,
      phase: 'vote',
      team: proposal.team,
      leader: proposal.leader,
      questNumber: proposal.questNumber,
      proposalNumber: proposal.proposalNumber,
      rejectedTeams: proposal.proposalNumber - 1,
      history: [...history],
      quests,
      successCount: quests.filter((q) => q.succeeded).length,
      failCount: quests.filter((q) => !q.succeeded).length,
      submittedSeats: [],
      discussion: null,
      assassin: null,
      assassinationTarget: null,
      winner: null,
      winReason: null,
      winners: [],
      revealedRoles: null,
      latest: null,
      self: null,
    };
    history.push(proposal);
    return { state, proposal, clean };
  });
  const cache = new Map<string, number>();
  function likelihood(id: string, role: Role, merlin: string) {
    const key = [id, role, role === 'percival' ? merlin : ''].join('/');
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    const logs = levels.map((level) => {
      let log = 0;
      for (const { state, proposal, clean } of prefixes) {
        signal.throwIfAborted();
        if (proposal.proposalNumber === 5) continue;
        const projected: AvalonView = {
          ...state,
          self: {
            seatId: id,
            role,
            alignment: 'good',
            knowledge: {
              evilSeats: role === 'merlin' ? evil : [],
              merlinCandidates: role === 'percival' ? [merlin, accomplice] : [],
            },
            submitted: false,
            vote: null,
            questCard: null,
          },
        };
        const predicted = chooseAction(
          projected,
          votes,
          level,
          { next: () => 0 },
          signal,
        );
        if (predicted.type !== 'vote-team')
          throw Error('Missing predicted public vote');
        // Allow off-policy teammates and incomplete social evidence.
        log += Math.log(predicted.vote === proposal.votes[id] ? 0.86 : 0.14);
        if (proposal.leader === id && role === 'merlin')
          log += Math.log(clean ? 1.25 : 0.12);
      }
      return log;
    });
    const peak = Math.max(...logs);
    const result =
      peak +
      Math.log(
        logs.reduce((sum, value) => sum + Math.exp(value - peak), 0) /
          logs.length,
      );
    cache.set(key, result);
    return result;
  }
  const assignments = good.flatMap((merlin) =>
    good
      .filter((id) => id !== merlin)
      .map((percival) => ({
        merlin,
        log: good.reduce(
          (s, id) =>
            s +
            likelihood(
              id,
              id === merlin
                ? 'merlin'
                : id === percival
                  ? 'percival'
                  : 'servant',
              merlin,
            ),
          0,
        ),
      })),
  );
  const peak = Math.max(...assignments.map((x) => x.log));
  const weights = assignments.map((x) => Math.exp(x.log - peak));
  const sum = weights.reduce((s, n) => s + n, 0);
  return new Map(
    good.map((id) => [
      id,
      assignments.reduce(
        (s, x, i) => s + (x.merlin === id ? weights[i]! : 0),
        0,
      ) / sum,
    ]),
  );
}
