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
import { evaluateBotMatch } from './evaluate';
import { rlPilots, type RlGame } from './rl-pilots';

export interface Policy {
  game: RlGame;
  schema: 1;
  obs: number;
  act: number;
  hidden: number;
  // Row-major float32 matrices exported directly from the trained actor.
  state: string;
  action: string;
  bias: string;
  output: string;
  teacherPrior?: number;
}
const hash = (x: string | Buffer) =>
  createHash('sha256').update(x).digest('hex');
export function policyScores(model: Policy) {
  function unpack(encoded: string, size: number) {
    const bytes = Buffer.from(encoded, 'base64');
    if (bytes.length !== size * 4) throw Error('Bad policy dimensions');
    const data = Float32Array.from({ length: size }, (_, i) =>
      bytes.readFloatLE(i * 4),
    );
    if (!data.every(Number.isFinite)) throw Error('Nonfinite policy');
    return data;
  }
  if (
    model.schema !== 1 ||
    !Number.isInteger(model.hidden) ||
    model.hidden < 1 ||
    model.hidden > 256
  )
    throw Error('Unknown policy schema');
  const w = unpack(model.state, model.obs * model.hidden),
    a = unpack(model.action, model.act * model.hidden);
  const b = unpack(model.bias, model.hidden),
    out = unpack(model.output, model.hidden);
  return (obs: number[], actions: number[][]) => {
    if (obs.length !== model.obs) throw Error('Observation schema changed');
    const base = Array.from(b, (bias, h) => {
      for (let j = 0; j < obs.length; j++)
        bias += obs[j]! * w[h * model.obs + j]!;
      return bias;
    });
    return actions.map((features) => {
      if (features.length !== model.act) throw Error('Action schema changed');
      let score = 0;
      for (let h = 0; h < base.length; h++) {
        let value = base[h]!;
        for (let j = 0; j < features.length; j++)
          value += features[j]! * a[h * model.act + j]!;
        score += Math.tanh(value) * out[h]!;
      }
      return score;
    });
  };
}

function qualifiedSearch(
  callback?: Parameters<typeof createUnoSearchStrategy>[4],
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
  );
}
type Row = {
  obs: number[];
  actions: number[][];
  pick: number;
  logp: number;
  priorPick?: number;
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
  arm?: 'baseline' | 'pure' | 'search';
  evidence?: boolean;
  evidenceIndex?: number;
};
export async function episode(req: Request) {
  const pilot = rlPilots[req.game];
  const rows: Row[] = [],
    nodes: Record<string, number> = {};
  let faction = '',
    role = '';
  let checkpoint: unknown = null;
  const decisions: { observation: string; pick: number }[] = [];
  let latestSearch: UnoSearchResult | undefined;
  const baseline =
    req.phase === 'compare' && req.game === 'uno' && req.arm !== 'pure'
      ? qualifiedSearch((result) => {
          latestSearch = result;
        })
      : pilot.bot;
  function policy(model: Policy | undefined, focus: boolean): BotStrategy {
    if (model && model.game !== req.game) throw Error('Policy game mismatch');
    const infer = model && policyScores(model);
    const teacher = focus ? baseline : pilot.bot;
    return {
      ...pilot.bot,
      id: model ? pilot.bot.id + '/rl' : teacher.id,
      version: model ? hash(JSON.stringify(model)) : teacher.version,
      async decide(input) {
        input.signal.throwIfAborted();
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
        } = pilot.encode(input);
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
  const learner = policy(req.model, true),
    rival = req.opponent && policy(req.opponent, false);
  const pools: BotDifficulty[][] = [
    ['default'],
    ['default', 'doubao', 'juewu'],
    ['doubao', 'juewu', 'juewu'],
  ];
  const pool = pools[req.pool]!;
  const seats = Array.from({ length: pilot.seats }, (_, i) => {
    const offset = (i - req.seat + pilot.seats) % pilot.seats;
    return {
      id: 'seat-' + (i + 1),
      strategy: offset === 0 ? learner : (rival ?? pilot.bot),
      difficulty:
        offset === 0 || rival
          ? ('juewu' as const)
          : pool[(offset - 1 + req.block) % pool.length]!,
    };
  });
  const result = await evaluateBotMatch(
    {
      rules: pilot.rules,
      seats,
      seed: req.seed,
      ...(pilot.setup ? { setup: pilot.setup } : {}),
    },
    { maxSteps: 25000 },
  );
  const view = result.publicResult as { winners?: string[] };
  if (result.outcome !== 'ended' || !view.winners?.length)
    throw Error('Incomplete RL match ' + req.seed);
  if (!role && req.game === 'avalon') {
    const end = pilot.rules.project(result.checkpoint.snapshot.state, {
      role: 'player',
      seatId: seats[req.seat]!.id,
    }) as { self: { role: string; alignment: string } };
    role = end.self.role;
    faction = end.self.alignment;
  }
  return {
    rows,
    nodes,
    role,
    faction,
    won: Number(view.winners.includes(seats[req.seat]!.id)),
    trace: result.checkpoint.traceDigest,
    steps: result.checkpoint.steps,
    checkpoint,
    decisions,
  };
}
