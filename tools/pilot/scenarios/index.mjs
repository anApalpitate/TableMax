import { fullTable } from './complete.mjs';
import { isDeepStrictEqual } from 'node:util';
import * as manila from '../../../games/manila/index.ts';
import * as ra from '../../../games/ra/index.ts';
import { manilaDice, manilaOpening, raOpening } from './openings.mjs';

const nextVoyage = { type: 'next-voyage' };

function validateVoyage(input, seats) {
  const rules = manila.rules;
  if (input.voyage === 1) return rules.validateState(input, seats);
  // The second auction is a read-only preview. Verify both the receipt and
  // its exact transition using the original state validator and referee.
  const { previousVoyage, ...current } = input;
  const previous = rules.validateState(previousVoyage, seats);
  if (
    previous.voyage !== 1 ||
    !isDeepStrictEqual(
      current,
      rules.applyLifecycle(previous, nextVoyage).state,
    )
  )
    throw new Error('上一航次与新竞拍不符');
  return { ...rules.validateState(current, seats), previousVoyage: previous };
}

function manilaRules(guided) {
  const base = manila.rules;
  return {
    initialize: (ctx) =>
      guided ? manilaOpening(base, ctx) : base.initialize(ctx),
    validateState: validateVoyage,
    ended: (s) => s.phase === 'round-result' || s.voyage > 1 || base.ended(s),
    apply(s, action, seat, ctx) {
      const result = base.apply(
        s,
        action,
        seat,
        guided ? { ...ctx, random: manilaDice(s.movement) } : ctx,
      );
      if (action.type === 'board' && action.cargo === null) {
        const text = `第${s.seats.indexOf(seat) + 1}座海盗留守，未登船。`;
        if (result.state.latest === s.latest) result.state.latest = text;
        result.events = [
          { kind: 'manila-stay', text },
          ...result.events.filter((event) => event.kind !== 'manila-action'),
        ].slice(0, 8);
      }
      return result;
    },
    applyLifecycle(s, action, ctx) {
      const result = base.applyLifecycle(s, action, ctx);
      result.state.previousVoyage = structuredClone(s);
      return result;
    },
  };
}

function raRules(mode) {
  const base = ra.rules;
  const setup = {
    ...base.setup,
    validate(input) {
      const value = base.setup.validate(input);
      if (value.publicScoring) throw new Error('试点仅向本人展示分数');
      return value;
    },
  };
  return {
    setup,
    initialize(ctx) {
      setup.validate(ctx.setup ?? setup.defaults);
      return mode === 'play'
        ? base.initialize(ctx)
        : raOpening(base, ctx, mode);
    },
    validateState(input, seats) {
      const s = base.validateState(input, seats);
      if (s.publicScoring || s.epoch > 2 || base.ended(s))
        throw new Error('太阳神试点存档超出范围');
      return s;
    },
    // This isolated one-epoch pilot stops at the next opening. Official
    // tables wait on the saved settlement for a controller's explicit action.
    apply(s, action, seat, ctx) {
      const result = base.apply(s, action, seat, ctx);
      if (result.state.phase === 'settlement') {
        const { scenes } = result.state;
        result.state = base.applyLifecycle(
          result.state,
          { type: 'nextEpoch' },
          ctx,
        ).state;
        result.state.scenes = scenes;
      }
      return result;
    },
    ended: (s) => s.epoch > 1 || (mode !== 'play' && s.lastAuction !== null),
  };
}

export function pilotGame(gameId, mode = 'play') {
  if (gameId !== 'manila' && gameId !== 'ra') return fullTable(gameId, mode);
  const harbor = gameId === 'manila';
  if (
    (!harbor && gameId !== 'ra') ||
    !(mode === 'play' || mode === 'choice' || (mode === 'raise' && !harbor))
  )
    throw new Error('未知试点或模式');
  const { rules: base, bot } = harbor ? manila : ra;
  const guided = mode !== 'play';
  const count = harbor ? 3 : 4;
  const players = guided ? { min: count, max: count } : base.manifest.players;
  // Distinct save identity even if a launch accidentally reuses a directory.
  const rulesVersion = `${base.manifest.rulesVersion}-pilot-${mode}`;
  const layer = harbor ? manilaRules(guided) : raRules(mode);
  const { ended } = layer;
  const rules = {
    ...base,
    ...layer,
    manifest: { ...base.manifest, rulesVersion, players },
    initialize(ctx) {
      if (ctx.seats.length < players.min || ctx.seats.length > players.max)
        throw new Error('试点座位数不符');
      return layer.initialize(ctx);
    },
    decisions: (s) => (ended(s) ? [] : base.decisions(s)),
    legalActions: (s, seat) => (ended(s) ? [] : base.legalActions(s, seat)),
    ...(base.isLegalAction && {
      isLegalAction: (s, action, seat) =>
        !ended(s) && base.isLegalAction(s, action, seat),
    }),
    apply(s, action, seat, ctx) {
      if (ended(s)) throw new Error('试点已完成');
      return (layer.apply ?? base.apply)(s, action, seat, ctx);
    },
    project(s, viewer) {
      const view = base.project(s, viewer);
      const pilot = { mode, finished: ended(s) };
      if (harbor)
        pilot.lastVoyage = s.previousVoyage
          ? base.project(s.previousVoyage, { role: 'public' }).result
          : view.result;
      return { ...view, pilot };
    },
  };
  return {
    rules,
    bot: {
      ...bot,
      rulesVersion,
      async decide(input) {
        // Only the bot's own authorized actions are available here.
        const choice =
          guided &&
          input.actions.find((a) =>
            harbor
              ? a.type === 'pass' ||
                (a.type === 'pilot' && a.moves.length === 0)
              : mode === 'raise' && a.type === 'bid' && a.disk === 13,
          );
        return choice
          ? { action: choice, memory: input.memory }
          : bot.decide(input);
      },
    },
  };
}
