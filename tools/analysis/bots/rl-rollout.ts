import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import qualifiedUno from './uno-rl-baseline.json';
import type {
  BotDifficulty,
  BotStrategy,
  JsonValue,
} from '../../../packages/game-sdk/src/index';
import { createUnoSearchStrategy } from '../../../games/uno/bot/search-strategy';
import type { UnoSearchResult } from '../../../games/uno/bot/search';
import {
  evaluateBotMatch,
  type EvaluationCheckpoint,
  type EvaluationOptions,
} from './evaluate';
import { rlPilots, type RlGame } from './rl-pilots';
import { catalogRlPilots, type RlPilot } from './rl-catalog-adapters';
import { gridChoices, rackChoices } from './rl-adapters';
import { gridSupplyCandidate } from './grid-supply-candidate';
import { bot as currentGridBot } from '../../../games/power-grid/bot/production';
import { trackPokemonRounds } from './rl-pokemon-round';
import { prepareUnoReturnPair } from './rl-uno-paired-credit';
import type {
  Action as GridAction,
  PowerGridView,
} from '../../../games/power-grid/types';
import {
  gridDecisionRecord,
  purchaseEstimator,
  isOpeningFuelDecision,
} from './rl-grid-economy';
import { withGridTerminalProgress } from './rl-grid-terminal-progress';
import { rackFrontier, rackOutlook } from './rl-rack-frontier';
import { endgameChoices } from './rl-rack-endgame';
import { openingLayouts, openingFollowup } from './rl-rack-opening';
import { originalScoredChoice, horizonFeatures } from './rl-original-horizon';
import type { originalOpeningSearch } from './rl-original-search-cache';
import type { unoOpeningSearch } from './rl-uno-search-cache';
import { distinctRackAlternatives, rackOuts } from './rl-rack-outs';
import { rackBranchPlanner } from './rl-rack-plan-cache';
import { decideRackAction } from '../../../games/rummikub/bot';
import type {
  RummikubView,
  Action as RackAction,
  PlayAction as RackPlay,
} from '../../../games/rummikub/types';
import { RandomSource } from '../../../packages/platform-core/src/random';
import {
  assassinContext,
  decisionContext,
  gridOpeningFuelContext,
} from './rl-context';
import {
  artDemand,
  sealedDemandChoices,
  sellerChoices,
} from '../../../games/modern-art/bot/demand';
import { createFixedWorkExpansionBot } from '../../../games/pokemon-encounters/expansion/bot/evaluation';
import {
  timedExpansionPolicy,
  type expansionReplayMemo,
  type ExpansionTimingMode,
} from './rl-expansion-clock';
import type { AvalonView } from '../../../games/avalon/types';
import {
  policyScores,
  type ActorWeights,
} from '../../../packages/game-sdk/src/actor-scores';
export { policyScores } from '../../../packages/game-sdk/src/actor-scores';

export class MatchStepLimit extends Error {
  constructor(
    readonly seed: number,
    readonly steps: number,
  ) {
    super(`Incomplete RL match ${seed}: step-limit after ${steps} steps`);
  }
}

export interface Policy extends ActorWeights {
  game: RlGame;
  teacherPrior?: number;
  assassin?: {
    actor: Policy;
    anchor: Policy;
    margin: number;
    voteLikelihood?: boolean;
  };
}
const hash = (x: string | Buffer) =>
  createHash('sha256').update(x).digest('hex');

function qualifiedSearch(
  callback?: Parameters<typeof createUnoSearchStrategy>[4],
  pairedScores = false,
  cache?: ReturnType<typeof unoOpeningSearch>,
) {
  if (
    qualifiedUno.reportSha256 !==
      'dbce597848e009b773f5386a546d3343a448d135dbfef2739bfb8bb2d027ccb0' ||
    hash(JSON.stringify(qualifiedUno.calibration)) !==
      qualifiedUno.calibrationDigest ||
    qualifiedUno.samples !== 32
  )
    throw Error('Qualified UNO B source mismatch');
  return createUnoSearchStrategy(
    qualifiedUno.calibration,
    qualifiedUno.calibrationDigest,
    32,
    undefined,
    callback,
    pairedScores,
    cache?.forCalibration(qualifiedUno.calibrationDigest),
  );
}
type Row = {
  obs: number[];
  actions: number[][];
  pick: number;
  logp: number;
  greedyPick?: number;
  greedyProbability?: number;
  priorPick?: number;
  offsets?: number[];
  anchorLogits?: number[];
  search?: boolean;
};
type Request = {
  game: RlGame;
  phase: 'imitate' | 'collect' | 'compare';
  seed: number;
  block: number;
  seat: number;
  pool: number;
  model?: Policy;
  opponent?: Policy;
  arm?: 'baseline' | 'pure' | 'search' | 'grid-fixed-stop';
  evidence?: boolean;
  evidenceIndex?: number;
  profile?: 'tuned';
  greedy?: boolean;
  anchor?: Policy;
  opponentAnchor?: Policy;
  residualMargin?: number;
  rolloutGreedyPrior?: number;
  branchSamples?: number;
  decisionContext?: boolean;
  learnedRole?: 'merlin' | 'assassin';
  learnedPhase?: 'team' | 'vote' | 'assassinate';
  expansionWork?: 'balanced';
  expansionRanking?: boolean;
  expansionTiming?: ExpansionTimingMode;
  artNode?: 'offer' | 'price' | 'fixed' | 'sealed' | 'seller';
  artDemand?: boolean;
  pairedLeafFeatures?: boolean;
  unoPairedReturns?: boolean;
  rackFrontier?: boolean;
  rackOuts?: boolean;
  rackEndgame?: boolean;
  rackOpeningLayouts?: boolean;
  originalHorizon?: boolean;
  rackPlanningCache?: boolean;
  sharedRackPlanning?: boolean;
  rackRoundCredit?: boolean;
  pokemonRoundCredit?: boolean;
  gridProcurement?: boolean;
  gridMaxChanges?: number;
  gridTrace?: boolean;
  gridOpeningFuel?: boolean;
  gridReleaseSupply?: boolean;
  gridTerminalProgress?: boolean;
  voteLikelihood?: boolean;
};
type SupplyDecision = {
  choice: NonNullable<ReturnType<typeof gridSupplyCandidate>>;
  reference: Awaited<ReturnType<BotStrategy['decide']>>;
};
function gridSupplyMemory(input: unknown) {
  if (input === null) return { baseline: null, checked: false };
  const mark = input as { baseline: unknown; checked: boolean } | null;
  if (!mark || typeof mark.checked !== 'boolean')
    throw Error('Invalid release supply memory');
  return {
    baseline: currentGridBot.validateMemory(mark.baseline),
    checked: mark.checked,
  };
}
function encodeGridSupply(choice: SupplyDecision['choice']) {
  const limits = [
    15, 3, 120, 17, 17, 12, 12, 12, 12, 24, 24, 24, 12, 6, 6, 6, 6, 17, 17, 17,
    17, 3,
  ];
  const actionLimits = [1, 17, 150, 12, 12, 12, 12];
  return {
    observation: choice.obs.map((value, i) => Math.min(1, value / limits[i]!)),
    features: choice.actions.map((action) =>
      action.map((value, i) => Math.min(1, value / actionLimits[i]!)),
    ),
    role: 'individual',
    faction: 'individual',
  };
}
const balancedExpansionBot = createFixedWorkExpansionBot('balanced');
export async function episode(
  req: Request,
  onStep?: EvaluationOptions['onStep'],
  sharedRackPlanner?: ReturnType<typeof rackBranchPlanner>,
  sharedSearch?: {
    uno?: ReturnType<typeof unoOpeningSearch>;
    original?: ReturnType<typeof originalOpeningSearch>;
    expansion?: ReturnType<typeof expansionReplayMemo>;
  },
) {
  const budget = req.branchSamples ?? 0;
  if (
    req.arm === 'grid-fixed-stop' &&
    (!req.gridReleaseSupply ||
      req.phase !== 'compare' ||
      req.model ||
      req.anchor ||
      budget)
  )
    throw Error('Fixed stop requires an unlearned release-supply comparison');
  if (
    req.gridReleaseSupply &&
    (req.game !== 'power-grid' ||
      req.profile !== 'tuned' ||
      budget > 1 ||
      req.opponent ||
      req.opponentAnchor ||
      req.decisionContext ||
      req.gridProcurement ||
      req.gridOpeningFuel ||
      req.gridTerminalProgress ||
      req.gridTrace ||
      req.gridMaxChanges !== undefined)
  )
    throw Error(
      'Release supply requires a tuned Power Grid rollout against current fixed opponents',
    );
  if (req.gridTerminalProgress && req.game !== 'power-grid')
    throw Error('Terminal build protection requires Power Grid');
  if (
    !Number.isInteger(budget) ||
    budget < 0 ||
    budget > 8 ||
    (budget &&
      (req.phase !== 'compare' ||
        req.model ||
        req.opponent ||
        req.arm !== 'baseline'))
  )
    throw Error(
      'Counterfactual collection requires the frozen reference strategy',
    );
  if (
    req.residualMargin !== undefined &&
    (!Number.isFinite(req.residualMargin) || req.residualMargin < 0)
  )
    throw Error('Invalid residual margin');
  if (
    req.anchor &&
    (req.anchor.game !== req.game ||
      !req.model ||
      req.residualMargin === undefined)
  )
    throw Error('Invalid imitation anchor');
  if (
    req.opponentAnchor &&
    (req.opponentAnchor.game !== req.game ||
      !req.opponent ||
      req.residualMargin === undefined)
  )
    throw Error('Invalid opponent anchor');
  if (req.model && req.residualMargin !== undefined && !req.anchor)
    throw Error('Residual comparison requires an imitation anchor');
  if (
    req.rolloutGreedyPrior !== undefined &&
    (!Number.isFinite(req.rolloutGreedyPrior) ||
      req.rolloutGreedyPrior < 0.5 ||
      req.rolloutGreedyPrior >= 1 ||
      req.phase !== 'collect' ||
      !req.anchor ||
      !req.model ||
      req.residualMargin === undefined ||
      req.opponent)
  )
    throw Error(
      'Deployment-guided sampling requires a paired residual collection policy',
    );
  if (
    req.expansionWork &&
    (req.game !== 'pokemon-expansion' || req.expansionWork !== 'balanced')
  )
    throw Error('Unsupported expansion work profile');
  if (
    req.expansionTiming &&
    (req.game !== 'pokemon-expansion' ||
      req.expansionWork ||
      req.phase !== 'compare' ||
      budget)
  )
    throw Error(
      'Timed expansion comparison requires the live strategy and complete matches',
    );
  if (
    req.expansionRanking &&
    (req.game !== 'pokemon-expansion' ||
      (!req.expansionTiming && !req.expansionWork))
  )
    throw Error(
      'Expansion ranking requires the measured or balanced expansion strategy',
    );
  type ExpansionRoot = { action: JsonValue; value: number };
  let rankedExpansion: readonly ExpansionRoot[] = [];
  let rootSamples = 0;
  const observeRanking = req.expansionRanking
    ? (rows: readonly ExpansionRoot[], samples: number) => {
        rankedExpansion = rows;
        rootSamples = samples;
      }
    : undefined;
  const expansionMemo = sharedSearch?.expansion;
  if (expansionMemo && !req.expansionTiming)
    throw Error('Expansion replay sharing requires recorded clocks');
  const measured =
    req.expansionTiming &&
    timedExpansionPolicy(req.expansionTiming, observeRanking, expansionMemo);
  const sharedOriginal = sharedSearch?.original;
  const sharedUno = sharedSearch?.uno;
  if (
    (sharedOriginal || sharedUno) &&
    (req.phase !== 'compare' ||
      budget ||
      (sharedOriginal && req.game !== 'pokemon-original') ||
      (sharedUno && (req.game !== 'uno' || req.profile !== 'tuned')))
  )
    throw Error('Opening search sharing requires a deterministic comparison');
  if (req.rackPlanningCache && (req.game !== 'rummikub' || !budget))
    throw Error(
      'Shared rack planning requires a single counterfactual training opening',
    );
  if (
    req.sharedRackPlanning &&
    (req.game !== 'rummikub' ||
      req.phase !== 'compare' ||
      budget ||
      !sharedRackPlanner)
  )
    throw Error(
      'Shared opening search requires one Rummikub comparison worker',
    );
  const rackPlanner = req.sharedRackPlanning
    ? sharedRackPlanner
    : req.rackPlanningCache
      ? rackBranchPlanner()
      : undefined;
  const pilot: RlPilot = req.gridReleaseSupply
    ? { ...rlPilots['power-grid'], bot: currentGridBot }
    : measured
      ? { ...rlPilots['pokemon-expansion'], bot: measured.strategy }
      : sharedOriginal
        ? { ...rlPilots['pokemon-original'], bot: sharedOriginal.strategy }
        : req.expansionWork
          ? {
              ...rlPilots['pokemon-expansion'],
              bot: observeRanking
                ? createFixedWorkExpansionBot('balanced', observeRanking)
                : balancedExpansionBot,
            }
          : rackPlanner
            ? {
                ...rlPilots.rummikub,
                bot: {
                  ...rlPilots.rummikub.bot,
                  decide(input) {
                    return decideRackAction(input, rackPlanner.plan);
                  },
                },
              }
            : rlPilots[req.game];
  if (req.rackFrontier && req.game !== 'rummikub')
    throw Error('Unexpected rack frontier');
  if (req.rackOuts && !req.rackFrontier)
    throw Error('Rack opportunities require the legal layout frontier');
  if (req.rackEndgame && !req.rackOuts)
    throw Error(
      'Endgame scoring requires the legal rack frontier and unseen-tile features',
    );
  if (req.rackOpeningLayouts && !req.rackEndgame)
    throw Error(
      'Opening layout learning requires the frozen endgame reference',
    );
  if (
    req.originalHorizon &&
    (req.game !== 'pokemon-original' || !req.decisionContext)
  )
    throw Error('Original Pokémon horizon requires the original board context');
  if (
    req.gridProcurement &&
    (req.game !== 'power-grid' || !req.decisionContext)
  )
    throw Error('Procurement scope requires Power Grid decision context');
  if (req.gridOpeningFuel && !req.gridProcurement)
    throw Error('Opening fuel learning requires the procurement reference');
  if (req.rackRoundCredit && (!req.rackFrontier || !budget))
    throw Error('Round credit requires paired Rummikub layout rollouts');
  if (
    req.pokemonRoundCredit &&
    (!budget || !['pokemon-original', 'pokemon-expansion'].includes(req.game))
  )
    throw Error('Pokémon round credit requires paired Pokémon counterfactuals');
  if (
    req.artNode &&
    (req.game !== 'modern-art' ||
      !['offer', 'price', 'fixed', 'sealed', 'seller'].includes(req.artNode))
  )
    throw Error('Unsupported Modern Art decision scope');
  const extra = req.gridOpeningFuel
    ? gridOpeningFuelContext
    : Object.hasOwn(decisionContext, req.game)
      ? decisionContext[req.game as keyof typeof decisionContext]
      : undefined;
  if (req.decisionContext && !extra)
    throw Error('Unsupported decision context');
  if (
    req.learnedRole &&
    (req.game !== 'avalon' ||
      !['merlin', 'assassin'].includes(req.learnedRole) ||
      req.profile !== 'tuned')
  )
    throw Error('Unsupported role-scoped correction');
  if (
    req.learnedPhase &&
    (!req.learnedRole ||
      !(
        req.learnedRole === 'assassin' ? ['assassinate'] : ['team', 'vote']
      ).includes(req.learnedPhase))
  )
    throw Error('Unsupported phase-scoped correction');
  const encode = (input: Parameters<BotStrategy['decide']>[0]) => {
    const base = pilot.encode(input);
    if (req.rackFrontier) {
      const view = input.view as RummikubView;
      const actions = input.actions as RackAction[];
      const outs = req.rackOuts ? rackOuts(view, actions) : undefined;
      base.features = base.features.map((row, i) => [
        ...row,
        ...rackOutlook(view, actions[i]!),
        ...(outs?.[i] ?? []),
      ]);
    }
    const withContext = req.decisionContext ? extra!(input, base) : base;
    if (req.artDemand) {
      if (req.game !== 'modern-art')
        throw Error('Demand projection requires Modern Art');
      return artDemand(input, withContext);
    }
    return req.learnedRole === 'assassin'
      ? assassinContext(input, withContext, req.voteLikelihood)
      : withContext;
  };
  const catalog = Object.hasOwn(catalogRlPilots, req.game);
  const anchor = req.anchor && policyScores(req.anchor);
  const opponentAnchor = req.opponentAnchor && policyScores(req.opponentAnchor);
  const rows: Row[] = [],
    nodes: Record<string, number> = {};
  const correctionPhases: Record<string, number> = {};
  const gridAudit: ReturnType<typeof gridDecisionRecord>[] = [];
  const gridChanges = new Map<string, number>();
  const changedFuelRounds: number[] = [];
  if (
    (req.gridTrace || req.gridMaxChanges !== undefined) &&
    (!req.gridProcurement || req.phase !== 'compare' || budget)
  )
    throw Error('Grid intervention audit requires a procurement comparison');
  if (
    req.gridMaxChanges !== undefined &&
    (!Number.isSafeInteger(req.gridMaxChanges) || req.gridMaxChanges < 1)
  )
    throw Error('Invalid grid intervention limit');
  let faction = 'individual',
    role = 'individual';
  let checkpoint: unknown = null;
  const decisions: { observation: string; pick: number }[] = [];
  let latestSearch: UnoSearchResult | undefined;
  type Branch = {
    priority: number;
    id: string;
    checkpoint: EvaluationCheckpoint;
    baseline: JsonValue;
    action: JsonValue;
    obs: number[];
    pair: [number[], number[]];
    rackGame?: number;
    pokemonRound?: number;
    unoPair?: ReturnType<typeof prepareUnoReturnPair>;
  };
  const branches: Branch[] = [];
  let capture: (() => EvaluationCheckpoint) | undefined;
  let forcing: Branch | undefined;
  let applied = false;
  let collecting = budget > 0;
  const aligned = req.game === 'uno' && req.profile === 'tuned';
  if (req.pairedLeafFeatures && !aligned)
    throw Error('Paired leaf features require the frozen UNO search');
  if (req.unoPairedReturns && (!budget || !req.pairedLeafFeatures))
    throw Error('Terminal world labels require paired UNO counterfactuals');
  const baseline =
    req.game === 'uno' &&
    (aligned || (req.phase === 'compare' && req.arm !== 'pure'))
      ? qualifiedSearch(
          (result) => {
            latestSearch = result;
          },
          req.pairedLeafFeatures,
          sharedUno,
        )
      : pilot.bot;
  function policy(model: Policy | undefined, focus: boolean): BotStrategy {
    if (model && model.game !== req.game) throw Error('Policy game mismatch');
    const infer = model && policyScores(model);
    const assassin = model?.assassin;
    if (
      assassin &&
      (req.game !== 'avalon' ||
        req.phase !== 'compare' ||
        !req.decisionContext ||
        req.learnedRole !== 'merlin' ||
        !Number.isFinite(assassin.margin) ||
        assassin.margin < 0 ||
        assassin.margin > 2 ||
        assassin.actor.game !== 'avalon' ||
        assassin.anchor.game !== 'avalon' ||
        assassin.actor.assassin ||
        assassin.anchor.assassin)
    )
      throw Error('Invalid two-role comparison');
    const targetScore = assassin && policyScores(assassin.actor);
    const targetAnchor = assassin && policyScores(assassin.anchor);
    const teacher = focus ? baseline : pilot.bot;
    const gridSupply = focus && req.gridReleaseSupply;
    return {
      ...pilot.bot,
      ...(gridSupply ? { validateMemory: gridSupplyMemory } : {}),
      id:
        gridSupply && req.arm === 'grid-fixed-stop'
          ? teacher.id + '/fixed-stop'
          : model
            ? pilot.bot.id + (gridSupply ? '/rl-supply' : '/rl')
            : teacher.id,
      version: model
        ? hash(
            JSON.stringify(
              (focus ? req.anchor : req.opponentAnchor)
                ? [
                    model,
                    focus ? req.anchor : req.opponentAnchor,
                    req.residualMargin,
                    ...(req.learnedRole ? [req.learnedRole] : []),
                    ...(req.learnedPhase ? [req.learnedPhase] : []),
                    ...(req.artNode ? [req.artNode] : []),
                    ...(req.artDemand ? ['art-demand'] : []),
                    ...(req.pairedLeafFeatures ? ['paired-leaves'] : []),
                    ...(req.voteLikelihood ? ['vote-likelihood'] : []),
                  ]
                : model,
            ),
          )
        : teacher.version,
      async decide(input) {
        input.signal.throwIfAborted();
        if (gridSupply) {
          const memory = gridSupplyMemory(input.memory);
          const original = { ...input, memory: memory.baseline };
          const decision = await teacher.decide(original);
          const choice = memory.checked
            ? undefined
            : gridSupplyCandidate(original, decision.action as GridAction);
          const reference = {
            ...decision,
            memory: {
              baseline: decision.memory,
              checked: memory.checked || choice !== undefined,
            },
          };
          if (choice && req.arm === 'grid-fixed-stop') {
            correctionPhases.powering = 1;
            return { ...reference, action: choice.action };
          }
          return choice
            ? decideTuned(original, teacher, infer, model, focus, {
                choice,
                reference,
              })
            : reference;
        }
        if (
          targetScore &&
          targetAnchor &&
          (input.view as AvalonView).self?.role === 'assassin'
        ) {
          const reference = await teacher.decide(input);
          if (focus) {
            role = 'assassin';
            faction = 'evil';
          }
          if (
            (input.view as AvalonView).phase !== 'assassinate' ||
            input.actions.length < 2
          )
            return reference;
          const extended = assassinContext(
            input,
            encode(input),
            assassin!.voteLikelihood,
          );
          const ref = input.actions.findIndex((a) =>
            isDeepStrictEqual(a, reference.action),
          );
          if (ref < 0) throw Error('Missing reference target');
          const scores = targetScore(extended.observation, extended.features);
          const anchors = targetAnchor(extended.observation, extended.features);
          const deltas = scores.map(
            (score, i) =>
              score - anchors[i]! + (i === ref ? assassin!.margin : 0),
          );
          const top = Math.max(...deltas),
            pick = deltas[ref] === top ? ref : deltas.indexOf(top);
          if (req.evidence) recordDecision(input, encode(input), pick, focus);
          return { ...reference, action: input.actions[pick]! };
        }
        if (
          catalog ||
          req.greedy ||
          budget > 0 ||
          req.residualMargin !== undefined ||
          req.profile === 'tuned' ||
          req.game === 'power-grid' ||
          req.game === 'rummikub'
        )
          return decideTuned(input, teacher, infer, model, focus);
        const teaching = !infer || (focus && req.arm === 'baseline');
        if (input.actions.length === 1)
          return teaching
            ? teacher.decide(input)
            : { action: input.actions[0]!, memory: input.memory };
        const {
          observation,
          features,
          role: observedRole,
          faction: side,
        } = encode(input);
        if (focus) {
          role = observedRole;
          faction = side;
        }
        let pick: number,
          logp = 0,
          memory = input.memory;
        let priorPick: number | undefined;
        if (teaching || !infer) {
          const decision = await teacher.decide(input);
          memory = decision.memory;
          pick = input.actions.findIndex((a) =>
            isDeepStrictEqual(a, decision.action),
          );
          if (pick < 0)
            throw Error('Teacher action missing from authorized candidates');
        } else {
          const scores = infer(observation, features);
          if (model?.teacherPrior) {
            const probability = model.teacherPrior;
            if (!(probability > 0 && probability < 1))
              throw Error('Invalid teacher prior');
            const recommended = await pilot.bot.decide(input);
            priorPick = input.actions.findIndex((a) =>
              isDeepStrictEqual(a, recommended.action),
            );
            if (priorPick < 0)
              throw Error('Prior chose outside authorized list');
            scores[priorPick]! += Math.log(
              (probability * (scores.length - 1)) / (1 - probability),
            );
            memory = recommended.memory;
          }
          if (focus && req.arm === 'search') {
            latestSearch = undefined;
            const fallback = await baseline.decide(input);
            memory = fallback.memory;
            const search = latestSearch as UnoSearchResult | undefined;
            if (search && search.candidates.length > 1) {
              const mapped = input.actions.map((action) =>
                search.candidates.find((c) =>
                  isDeepStrictEqual(c.action, action),
                ),
              );
              if (!mapped.some(Boolean))
                throw Error('Search candidates outside legal list');
              for (let i = 0; i < scores.length; i++)
                scores[i] = mapped[i]
                  ? mapped[i]!.winProbability + 0.02 * Math.tanh(scores[i]!)
                  : -Infinity;
            } else {
              const reference = input.actions.findIndex((a) =>
                isDeepStrictEqual(a, fallback.action),
              );
              if (reference < 0)
                throw Error('Search fallback outside legal list');
              scores.fill(-Infinity);
              scores[reference] = 0;
            }
          }
          const max = Math.max(...scores);
          const weights = scores.map((s) => Math.exp(s - max)),
            total = weights.reduce((s, n) => s + n, 0);
          if (req.phase === 'compare' && req.game === 'uno')
            pick = scores.indexOf(max);
          else {
            let draw = input.random.next() * total;
            pick = weights.findIndex((w) => (draw -= w) < 0);
            if (pick < 0) pick = weights.length - 1;
          }
          logp = Math.log(weights[pick]! / total);
        }
        if (focus) {
          const node = String((input.actions[pick] as { type: string }).type);
          nodes[node] = (nodes[node] ?? 0) + 1;
          if (req.phase !== 'compare')
            rows.push({
              obs: observation,
              actions: features,
              pick,
              logp,
              ...(priorPick === undefined ? {} : { priorPick }),
            });
          if (req.evidence) {
            if (decisions.length === (req.evidenceIndex ?? 0))
              checkpoint = {
                decision: input.decision,
                view: input.view,
                memory: input.memory,
                actions: input.actions,
                pick,
              };
            decisions.push({
              observation: hash(
                JSON.stringify([observation, features, input.decision.id]),
              ),
              pick,
            });
          }
        }
        return { action: input.actions[pick]!, memory };
      },
    };
  }
  async function decideTuned(
    input: Parameters<BotStrategy['decide']>[0],
    teacher: BotStrategy,
    infer: ReturnType<typeof policyScores> | undefined,
    model: Policy | undefined,
    focus: boolean,
    supply?: SupplyDecision,
  ) {
    latestSearch = undefined;
    const unoRandom =
      req.unoPairedReturns &&
      collecting &&
      focus &&
      input.random instanceof RandomSource
        ? input.random.state
        : undefined;
    const rack =
      req.game === 'rummikub' &&
      (req.phase !== 'compare' ||
        infer ||
        ((collecting || req.evidence || req.rackEndgame) && focus))
        ? rackChoices(input, rackPlanner?.plan)
        : undefined;
    const frontier =
      req.rackFrontier && rack
        ? rackFrontier(
            input.view as RummikubView,
            rack.teacher as RackAction,
            rack.actions as RackAction[],
            input.signal,
          )
        : rack?.actions;
    const endgame =
      req.rackEndgame && rack && frontier
        ? endgameChoices(
            input.view as RummikubView,
            rack.teacher as RackAction,
            frontier as RackAction[],
            input.signal,
          )
        : undefined;
    const needsOpeningChoices =
      infer ||
      req.phase !== 'compare' ||
      collecting ||
      req.evidence ||
      (forcing && !applied && input.decision.id === forcing.id);
    const opening =
      req.rackOpeningLayouts && rack && needsOpeningChoices
        ? openingLayouts(
            input.view as RummikubView,
            rack.teacher as RackAction,
            rack.actions as RackAction[],
            input.signal,
          )
        : undefined;
    const rackActions = opening ?? endgame?.actions ?? frontier;
    const original = req.originalHorizon
      ? await (sharedOriginal
          ? sharedOriginal.ranked(input)
          : originalScoredChoice(input))
      : undefined;
    rankedExpansion = [];
    const reference =
      supply?.reference ??
      original?.reference ??
      (rack
        ? { action: endgame?.reference ?? rack.teacher, memory: input.memory }
        : await teacher.decide(input));
    if (original && original.roots.length < 2) return reference;
    let expansion: readonly ExpansionRoot[] | undefined;
    if (req.expansionRanking) {
      const phase = (input.view as { phase: string }).phase;
      if (phase !== 'draw' && phase !== 'place') return reference;
      const roots = rankedExpansion as readonly ExpansionRoot[];
      if (!roots.length) return reference;
      if (!isDeepStrictEqual(roots[0]!.action, reference.action))
        throw Error(
          'Expansion ranking does not reproduce the actual reference action',
        );
      expansion = roots
        .slice(0, 3)
        .filter((root) => root.value - roots[0]!.value <= 2);
      if (expansion.length < 2) return reference;
    }
    if (req.rackOpeningLayouts && (!opening || opening.length < 2))
      return reference;
    const gridPhase = req.gridProcurement
      ? (input.view as PowerGridView).phase
      : undefined;
    const entry =
      req.gridTrace && focus
        ? gridDecisionRecord(
            input.view as PowerGridView,
            reference.action as GridAction,
          )
        : undefined;
    if (entry) gridAudit.push(entry);
    if (gridPhase && gridPhase !== 'offer' && gridPhase !== 'resources')
      return reference;
    if (
      req.gridOpeningFuel &&
      !isOpeningFuelDecision(input.view as PowerGridView)
    )
      return reference;
    if (
      req.gridMaxChanges !== undefined &&
      (gridChanges.get(input.decision.seatId) ?? 0) >= req.gridMaxChanges
    )
      return reference;
    if (focus && forcing && !applied && input.decision.id === forcing.id) {
      if (!isDeepStrictEqual(reference.action, forcing.baseline))
        throw Error(
          'Counterfactual changed the reference action before the intervention',
        );
      applied = true;
      return { ...reference, action: forcing.action };
    }
    if (!infer && req.phase === 'compare' && !(collecting && focus)) {
      if (req.game === 'avalon') {
        const encoded = encode(input);
        role = encoded.role;
        faction = encoded.faction;
        recordDecision(
          input,
          encoded,
          input.actions.findIndex((a) =>
            isDeepStrictEqual(a, reference.action),
          ),
          focus,
        );
      } else if (req.evidence) {
        const visible = rackActions
          ? { ...input, actions: rackActions }
          : input;
        const encoded = encode(visible);
        recordDecision(
          visible,
          encoded,
          visible.actions.findIndex((a) =>
            isDeepStrictEqual(a, reference.action),
          ),
          focus,
        );
      }
      return reference;
    }
    const search =
      focus && aligned
        ? (latestSearch as UnoSearchResult | undefined)
        : undefined;
    const rankedRoots = expansion ?? original?.roots;
    const actions = supply
      ? [reference.action, supply.choice.action]
      : search
        ? search.candidates
            .filter(
              (c) =>
                c.winProbability >=
                Math.max(...search.candidates.map((x) => x.winProbability)) -
                  0.04,
            )
            .map((c) => c.action)
        : rankedRoots
          ? rankedRoots.map((r) => r.action)
          : rackActions
            ? rackActions
            : req.game === 'power-grid'
              ? gridChoices(input, reference.action)
              : req.artNode === 'seller'
                ? sellerChoices(input, reference.action)
                : req.artDemand && req.artNode === 'sealed'
                  ? sealedDemandChoices(input, reference.action)
                  : (pilot.shortlist?.(input, reference.action) ??
                    input.actions);
    const choice = { ...input, actions };
    const encoded = supply ? encodeGridSupply(supply.choice) : encode(choice);
    if (expansion) {
      const best = expansion[0]!.value;
      encoded.features.forEach((features, index) => {
        features.push(
          (expansion![index]!.value - best) / 2,
          index / 2,
          rootSamples / 32,
          Number((input.view as { phase: string }).phase === 'place'),
        );
      });
    }
    if (opening)
      encoded.features = encoded.features.map((row, i) => [
        ...row,
        ...openingFollowup(
          input.view as RummikubView,
          opening[i] as RackPlay,
          input.signal,
        ),
      ]);
    if (original)
      encoded.features = encoded.features.map((row, i) => [
        ...row,
        ...horizonFeatures(original.roots, i),
      ]);
    if (req.pairedLeafFeatures && search?.candidates.length) {
      const rows = search.candidates;
      const best = rows.reduce((a, b) =>
        a.winProbability >= b.winProbability ? a : b,
      );
      const scores = best.paired!;
      if (!scores?.length || scores.length !== search.samples)
        throw Error('Missing shared-hypothesis scores');
      encoded.observation.push(search.samples / 32, best.winProbability);
      encoded.features.forEach((features, i) => {
        const row = rows.find((c) => isDeepStrictEqual(c.action, actions[i]))!;
        if (row.paired?.length !== scores.length)
          throw Error('Unpaired search candidate');
        const deltas = row.paired.map((score, j) => score - scores[j]!);
        const mean = row.winProbability - best.winProbability;
        const variance =
          deltas.reduce((s, x) => s + (x - mean) ** 2, 0) /
          Math.max(1, deltas.length - 1);
        features.push(
          mean,
          Math.sqrt(variance),
          Math.sqrt(variance / deltas.length),
          deltas.filter((d) => d > 0).length / deltas.length,
          deltas.filter((d) => d < 0).length / deltas.length,
          Math.min(...deltas),
          Math.max(...deltas),
        );
      });
    }
    if (
      catalog &&
      (!encoded.observation.every(Number.isFinite) ||
        !encoded.features.every((row) => row.every(Number.isFinite)))
    )
      throw Error(`Non-finite authorized feature at ${input.decision.id}`);
    if (focus) {
      role = encoded.role;
      faction = encoded.faction;
    }
    const assassinTrial =
      req.learnedRole === 'assassin' && req.learnedPhase === 'assassinate';
    const protectedEvil =
      req.game === 'avalon' &&
      encoded.faction === 'evil' &&
      input.actions.some((a) =>
        (assassinTrial
          ? ['quest-card']
          : ['quest-card', 'assassinate']
        ).includes((a as { type: string }).type),
      );
    const artNode = req.artNode
      ? req.artNode === 'seller'
        ? 'seller'
        : req.artNode === 'fixed' || req.artNode === 'sealed'
          ? (input.view as { auction?: { kind: string } }).auction?.kind
          : (input.view as { phase: string }).phase === 'auction'
            ? 'price'
            : 'offer'
      : undefined;
    if (
      actions.length < 2 ||
      protectedEvil ||
      (req.artNode && req.artNode !== artNode) ||
      (aligned && !search) ||
      (req.learnedRole && encoded.role !== req.learnedRole) ||
      (req.learnedPhase &&
        (input.view as AvalonView).phase !== req.learnedPhase)
    )
      return reference;
    const ref = actions.findIndex((a) =>
      isDeepStrictEqual(a, reference.action),
    );
    if (ref < 0) throw Error('Reference action outside training candidates');
    if (collecting && focus) {
      const distinct = req.rackOuts
        ? distinctRackAlternatives(encoded.features, ref)
        : undefined;
      if (distinct && !distinct.length) return reference;
      const marker = hash(
        JSON.stringify([req.seed, input.decision.id, 'counterfactual']),
      );
      const priority = Number.parseInt(marker.slice(0, 8), 16);
      if (branches.length < budget || priority < branches.at(-1)!.priority) {
        const j =
          Number.parseInt(marker.slice(8, 16), 16) %
          (distinct?.length ?? actions.length - 1);
        const other = distinct ? distinct[j]! : j >= ref ? j + 1 : j;
        if (!capture)
          throw Error('Counterfactual lacks a pre-decision checkpoint');
        branches.push({
          priority,
          id: input.decision.id,
          checkpoint: capture(),
          baseline: reference.action,
          action: actions[other]!,
          obs: encoded.observation,
          pair: [encoded.features[ref]!, encoded.features[other]!],
          ...(req.unoPairedReturns
            ? {
                unoPair: prepareUnoReturnPair(
                  input,
                  req.seed,
                  unoRandom,
                  search,
                  reference.action,
                  actions[other]!,
                ),
              }
            : {}),
          ...(req.rackRoundCredit
            ? { rackGame: (input.view as RummikubView).gameNumber }
            : {}),
          ...(req.pokemonRoundCredit
            ? {
                pokemonRound: (input.view as { roundNumber: number })
                  .roundNumber,
              }
            : {}),
        });
        branches.sort((a, b) => a.priority - b.priority);
        if (branches.length > budget) branches.pop();
      }
      return reference;
    }
    const correction = (focus ? anchor : opponentAnchor)?.(
      encoded.observation,
      encoded.features,
    );
    const offsets = search
      ? actions.map(
          (a) =>
            search.candidates.find((c) => isDeepStrictEqual(a, c.action))!
              .winProbability / 0.018,
        )
      : rankedRoots
        ? rankedRoots.map(
            (root, i) =>
              (i === ref ? (req.residualMargin ?? 0) : 0) -
              0.02 * (root.value - rankedRoots[0]!.value),
          )
        : actions.map((_, i) => {
            if (i !== ref) return 0;
            if (
              correction &&
              (req.phase === 'compare' || req.rolloutGreedyPrior !== undefined)
            )
              return req.residualMargin!;
            const prior = model?.teacherPrior;
            return prior
              ? Math.log((prior * (actions.length - 1)) / (1 - prior))
              : 0;
          });
    if (req.rolloutGreedyPrior !== undefined && search)
      offsets[ref]! += req.residualMargin!;
    const scores = infer?.(encoded.observation, encoded.features).map(
      (score, i) => {
        const delta = score - (correction?.[i] ?? 0);
        const threshold =
          correction && search && req.phase === 'compare' && i === ref
            ? req.residualMargin!
            : 0;
        return (
          (search ? 0.8 * Math.tanh(delta) : delta) + offsets[i]! + threshold
        );
      },
    );
    let pick = ref,
      logp = 0;
    let greedyPick: number | undefined, greedyProbability: number | undefined;
    if (scores) {
      if (req.rolloutGreedyPrior !== undefined) {
        const best = Math.max(...scores);
        greedyPick = scores[ref] === best ? ref : scores.indexOf(best);
        // Freeze this preference for the collected sample. PPO reconstructs
        // precisely this distribution from its recorded offsets and old logp.
        const prior = req.rolloutGreedyPrior;
        const bonus = Math.log((prior * (scores.length - 1)) / (1 - prior));
        offsets[greedyPick]! += bonus;
        scores[greedyPick]! += bonus;
      }
      const max = Math.max(...scores);
      const weights = scores.map((x) => Math.exp(x - max)),
        total = weights.reduce((a, b) => a + b, 0);
      if (
        req.phase === 'compare' &&
        (aligned || catalog || req.greedy || correction)
      )
        pick = correction && scores[ref] === max ? ref : scores.indexOf(max);
      else {
        // Couple policy sampling across arms without advancing the reference strategy RNG.
        const u =
          Number.parseInt(
            hash(
              JSON.stringify([
                req.seed,
                input.decision.id,
                input.decision.seatId,
              ]),
            ).slice(0, 8),
            16,
          ) / 0x100000000;
        let draw = u * total;
        pick = weights.findIndex((weight) => (draw -= weight) < 0);
        if (pick < 0) pick = weights.length - 1;
      }
      logp = Math.log(weights[pick]! / total);
      if (greedyPick !== undefined)
        greedyProbability = weights[greedyPick]! / total;
    }
    if (gridPhase && pick !== ref) {
      if (req.gridMaxChanges !== undefined)
        gridChanges.set(
          input.decision.seatId,
          (gridChanges.get(input.decision.seatId) ?? 0) + 1,
        );
      if (entry) {
        entry.selected = actions[pick] as GridAction;
        if (gridPhase === 'resources')
          entry.purchase = purchaseEstimator(input.view as PowerGridView)(
            entry.selected,
          );
      }
    }
    if (focus) {
      if (supply && pick !== ref) correctionPhases.powering = 1;
      if (req.learnedPhase && pick !== ref) {
        const phase = (input.view as AvalonView).phase;
        correctionPhases[phase] = (correctionPhases[phase] ?? 0) + 1;
      }
      if (artNode && pick !== ref)
        correctionPhases[artNode] = (correctionPhases[artNode] ?? 0) + 1;
      if (gridPhase && pick !== ref)
        correctionPhases[gridPhase] = (correctionPhases[gridPhase] ?? 0) + 1;
      if (rankedRoots && pick !== ref) {
        const phase = (input.view as { phase: string }).phase;
        correctionPhases[phase] = (correctionPhases[phase] ?? 0) + 1;
      }
      if (endgame && pick !== ref) {
        const phase = opening ? 'opening-layout' : 'endgame-layout';
        correctionPhases[phase] = (correctionPhases[phase] ?? 0) + 1;
      }
      if (req.gridOpeningFuel && pick !== ref)
        changedFuelRounds.push((input.view as PowerGridView).round);
      const node = (actions[pick] as { type: string }).type;
      nodes[node] = (nodes[node] ?? 0) + 1;
      if (req.phase !== 'compare')
        rows.push({
          obs: encoded.observation,
          actions: encoded.features,
          pick,
          logp,
          offsets,
          ...(greedyPick === undefined
            ? {}
            : {
                priorPick: ref,
                greedyPick,
                greedyProbability: greedyProbability!,
              }),
          ...(correction ? { anchorLogits: correction } : {}),
          search: !!search,
        });
    }
    // Checkpoint keys use the original authorized view and action format for both arms.
    if (req.evidence && supply) {
      recordDecision(choice, encoded, pick, focus);
    } else if (req.evidence) {
      const visible = rackActions ? { ...input, actions: rackActions } : input;
      recordDecision(
        visible,
        encode(visible),
        visible.actions.findIndex((a) => isDeepStrictEqual(a, actions[pick])),
        focus,
      );
    }
    return { action: actions[pick]!, memory: reference.memory };
  }
  function recordDecision(
    input: Parameters<BotStrategy['decide']>[0],
    encoded: ReturnType<typeof pilot.encode>,
    pick: number,
    focus: boolean,
  ) {
    if (!req.evidence || !focus || pick < 0) return;
    if (decisions.length === (req.evidenceIndex ?? 0))
      checkpoint = {
        decision: input.decision,
        view: input.view,
        memory: input.memory,
        actions: input.actions,
        pick,
      };
    decisions.push({
      observation: hash(
        JSON.stringify([
          encoded.observation,
          encoded.features,
          input.decision.id,
        ]),
      ),
      pick,
    });
  }
  const learner = policy(req.model, true),
    rival = req.opponent && policy(req.opponent, false);
  const roundTracker = req.pokemonRoundCredit
    ? trackPokemonRounds(learner)
    : undefined;
  const pools: BotDifficulty[][] = [
    ['default'],
    ['default', 'doubao', 'juewu'],
    ['doubao', 'juewu', 'juewu'],
  ];
  const pool = pools[req.pool]!;
  const opponents = req.gridReleaseSupply
    ? pool.map((level) => (level === 'juewu' ? ('doubao' as const) : level))
    : pool;
  let focusSeat = req.seat;
  if (focusSeat === -1 && req.learnedRole && req.game === 'avalon') {
    // Synthetic sampling chooses the actor before running the complete match.
    // Only that actor's projection goes to decide(); formal seats are explicit.
    const ids = Array.from(
      { length: pilot.seats },
      (_, i) => 'seat-' + (i + 1),
    );
    const opening = pilot.rules.initialize({
      seats: ids,
      random: new RandomSource(req.seed),
    });
    focusSeat = ids.findIndex(
      (seatId) =>
        (pilot.rules.project(opening, { role: 'player', seatId }) as AvalonView)
          .self?.role === req.learnedRole,
    );
  }
  if (!Number.isInteger(focusSeat) || focusSeat < 0 || focusSeat >= pilot.seats)
    throw Error('Invalid RL focus seat');
  const seats = Array.from({ length: pilot.seats }, (_, i) => {
    const offset = (i - focusSeat + pilot.seats) % pilot.seats;
    const strategy =
      offset === 0 ? (roundTracker?.strategy ?? learner) : (rival ?? pilot.bot);
    return {
      id: 'seat-' + (i + 1),
      strategy: req.gridTerminalProgress
        ? withGridTerminalProgress(strategy)
        : strategy,
      difficulty:
        offset === 0 || rival
          ? req.gridReleaseSupply
            ? ('doubao' as const)
            : ('juewu' as const)
          : opponents[(offset - 1 + req.block) % opponents.length]!,
    };
  });
  const match = {
    rules: pilot.rules,
    seats,
    seed: req.seed,
    ...(pilot.setup ? { setup: pilot.setup } : {}),
  };
  const result = await evaluateBotMatch(match, {
    maxSteps: 25000,
    ...(budget
      ? {
          onDecision(_decision, snapshot) {
            capture = snapshot;
          },
        }
      : {}),
    recordActions: req.residualMargin !== undefined,
    ...(onStep ? { onStep } : {}),
  });
  function won(outcome: Awaited<ReturnType<typeof evaluateBotMatch>>) {
    const view = outcome.publicResult as {
      winners?: string[];
      matchWinners?: string[];
      winner?: string;
    };
    const value = view[pilot.winnerField ?? 'winners'];
    const winners = typeof value === 'string' ? [value] : value;
    if (outcome.outcome === 'step-limit')
      throw new MatchStepLimit(req.seed, outcome.checkpoint.steps);
    if (outcome.outcome !== 'ended')
      throw Error(
        `Incomplete RL match ${req.seed}: ${outcome.outcome} after ${outcome.checkpoint.steps} steps`,
      );
    if (!winners?.length) throw Error('Missing terminal RL winner ' + req.seed);
    return Number(winners.includes(seats[focusSeat]!.id));
  }
  const baselineWin = won(result);
  const baselineRounds = roundTracker?.take();
  collecting = false;
  const counterfactuals = [];
  for (const branch of branches) {
    forcing = branch;
    applied = false;
    const alternative = await evaluateBotMatch(match, {
      maxSteps: 25000,
      checkpoint: branch.checkpoint,
    });
    if (!applied) throw Error('Counterfactual intervention did not execute');
    let pokemonCredit;
    if (branch.pokemonRound !== undefined) {
      const before = baselineRounds?.get(branch.pokemonRound);
      const after = roundTracker!.take().get(branch.pokemonRound);
      if (!before || !after)
        throw Error('Missing settlement of the intervened Pokémon round');
      pokemonCredit = {
        round: branch.pokemonRound,
        baseline: before,
        alternative: after,
      };
    }
    let roundCredit;
    const rackGame = branch.rackGame;
    if (rackGame !== undefined) {
      const seat = seats[focusSeat]!.id;
      const settled = [result, alternative].map((matchResult) => {
        const view = matchResult.publicResult as RummikubView;
        const game = view.results[rackGame - 1];
        if (
          view.phase !== 'ended' ||
          game?.gameNumber !== rackGame ||
          !Number.isFinite(game.scores[seat])
        )
          throw Error('Missing intervened Rummikub game settlement');
        return {
          win: Number(game.winners.includes(seat)),
          score: game.scores[seat]!,
        };
      });
      roundCredit = {
        game: rackGame,
        baseline: settled[0]!,
        alternative: settled[1]!,
      };
    }
    counterfactuals.push({
      obs: branch.obs,
      actions: branch.pair,
      gain: won(alternative) - baselineWin,
      ...(branch.unoPair ? { unoCredit: await branch.unoPair() } : {}),
      ...(roundCredit ? { roundCredit } : {}),
      ...(pokemonCredit ? { pokemonCredit } : {}),
      decisionId: branch.id,
      step: branch.checkpoint.steps + 1,
      baselineDigest: result.checkpoint.traceDigest,
      branchDigest: alternative.checkpoint.traceDigest,
    });
  }
  if ((!role || role === 'individual') && req.game === 'avalon') {
    const end = pilot.rules.project(result.checkpoint.snapshot.state, {
      role: 'player',
      seatId: seats[focusSeat]!.id,
    }) as { self: { role: string; alignment: string } };
    role = end.self.role;
    faction = end.self.alignment;
  }
  return {
    rows,
    nodes,
    role,
    faction,
    won: baselineWin,
    focusSeat,
    ...(req.gridOpeningFuel ? { changedFuelRounds } : {}),
    ...(req.gridTrace
      ? {
          gridAudit,
          gridFinal: (result.publicResult as PowerGridView).finalResults.find(
            (r) => r.seatId === seats[focusSeat]!.id,
          ),
        }
      : {}),
    ...(measured ? { expansionTiming: measured.finish() } : {}),
    ...(expansionMemo ? { expansionReplayCache: expansionMemo.stats() } : {}),
    ...(req.learnedPhase ||
    req.artNode ||
    req.gridProcurement ||
    req.gridReleaseSupply ||
    req.originalHorizon ||
    req.expansionRanking ||
    req.rackEndgame
      ? { correctionPhases }
      : {}),
    ...(budget ? { counterfactuals } : {}),
    ...(rackPlanner ? { rackPlanning: rackPlanner.stats() } : {}),
    ...(sharedOriginal ? { originalPlanning: sharedOriginal.stats() } : {}),
    ...(sharedUno ? { unoPlanning: sharedUno.stats() } : {}),
    trace: result.checkpoint.traceDigest,
    ...(result.actionTrace ? { actionTrace: result.actionTrace } : {}),
    steps: result.checkpoint.steps,
    checkpoint,
    decisions,
  };
}
