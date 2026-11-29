import type {
  BotStrategy,
  GameRules,
  JsonValue,
} from '../../../packages/game-sdk/src/index';
import { bot as artBot, rules as artRules } from '../../../games/modern-art';
import type {
  Action as ArtAction,
  ModernArtView,
} from '../../../games/modern-art/ui/view';
import { bot as manilaBot, rules as manilaRules } from '../../../games/manila';
import type {
  Action as ManilaAction,
  ManilaView,
} from '../../../games/manila/rules/view';
import { bot as raBot, rules as raRules } from '../../../games/ra';
import type { Action as RaAction, RaView } from '../../../games/ra/rules';
import { evaluateRa } from '../../../games/ra/bot/valuation';
import {
  auctionDiskEncoder,
  encodeAuctionDisk,
} from '../../../games/ra/bot/learning';
import { botsByVariant as pokemonBots } from '../../../games/pokemon-encounters/bot';
import {
  rulesByVariant as pokemonRules,
  type Action as OriginalAction,
} from '../../../games/pokemon-encounters/rules';
import type { PokemonView } from '../../../games/pokemon-encounters/rules/project';
import type { Action as ExpansionAction } from '../../../games/pokemon-encounters/expansion/state';
import type { View as ExpansionView } from '../../../games/pokemon-encounters/expansion/project';
import { createFixedWorkExpansionBot } from '../../../games/pokemon-encounters/expansion/bot/evaluation';
import anchors from './rl-catalog-anchors.json';

type Input = Parameters<BotStrategy['decide']>[0];
export type RlPilot = {
  rules: GameRules;
  bot: BotStrategy;
  seats: number;
  setup?: JsonValue | undefined;
  encode(input: Input): {
    observation: number[];
    features: number[][];
    role: string;
    faction: string;
  };
  shortlist?(input: Input, teacher: JsonValue): readonly JsonValue[];
  winnerField?: 'winner' | 'matchWinners';
};

const hot = (values: readonly string[], key: unknown) =>
  values.map((value) => Number(value === key));
const scale = (value: number, limit: number) =>
  Math.max(-1, Math.min(1, value / limit));
const individual = { role: 'individual', faction: 'individual' };

function anchored(
  bot: BotStrategy,
  serialized: unknown,
  key: string,
): BotStrategy {
  const weights = bot.model!.validate(serialized);
  return {
    ...bot,
    version: bot.version + '/' + key,
    decide(input) {
      return bot.decide(
        input.difficulty === 'juewu' ? { ...input, model: weights } : input,
      );
    },
  };
}

// Keep the reference intent and a bounded amount frontier. Training and comparison
// share this filter. Identity is rule-supplied; the filter only drops choices.
function amountChoices(
  input: Input,
  teacher: JsonValue,
  cash: number,
  floor: number,
  ceiling: number,
) {
  const reference = teacher as { amount?: number };
  const anchor = reference.amount ?? floor;
  const width = Math.max(2, Math.floor(cash / 20));
  const keep = new Set([
    floor,
    ceiling,
    ...[-2, -1, 0, 1, 2].map((step) => anchor + step * width),
  ]);
  return input.actions.filter((action) => {
    const { amount } = action as { amount?: number };
    return amount === undefined || keep.has(amount);
  });
}

const auctionTypes = ['open', 'once', 'sealed', 'fixed', 'double'];
function artEncode(input: Input) {
  const v = input.view as ModernArtView,
    self = v.self!;
  if (self.seatId !== input.decision.seatId)
    throw Error('Modern Art seat mismatch');
  const observation = [
    v.round / 4,
    scale(self.cash, 300),
    scale(self.hand.length, 20),
    ...hot(auctionTypes, v.auction?.kind),
    Number(v.auction?.seller === self.seatId),
    scale(v.auction?.currentBid ?? 0, 100),
    ...v.artists.flatMap((a) => [
      a.playedCount / 5,
      scale(a.currentValue, 100),
      scale(self.hand.filter((c) => c.artistId === a.id).length, 8),
    ]),
  ];
  const features = (input.actions as readonly ArtAction[]).map((a) => {
    const cards =
      'cardId' in a
        ? self.hand.filter((c) => c.id === a.cardId)
        : (v.auction?.cards ?? []);
    const charge =
      'amount' in a
        ? a.amount
        : a.type === 'buy'
          ? (v.auction?.fixedPrice ?? 0)
          : 0;
    return [
      ...hot(
        [
          'offer',
          'add-double',
          'bid',
          'sealed-bid',
          'set-price',
          'decline-double',
          'pass',
          'buy',
        ],
        a.type,
      ),
      scale(charge, self.cash || 1),
      scale(charge, 120),
      cards.length / 2,
      ...hot(auctionTypes, cards[0]?.auctionKind),
      ...v.artists.map((x) => cards.filter((c) => c.artistId === x.id).length),
      scale(
        cards.reduce(
          (sum, c) =>
            sum +
            (v.artists.find((x) => x.id === c.artistId)?.currentValue ?? 0),
          0,
        ),
        120,
      ),
    ];
  });
  return { observation, features, ...individual };
}

const cargo = ['nutmeg', 'silk', 'ginseng', 'jade'] as const;
function manilaEncode(input: Input) {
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
  return { observation, features, ...individual };
}

function raEncode(input: Input) {
  const v = input.view as RaView,
    self = v.players.find((p) => p.seat === input.decision.seatId)!;
  if (!self.private) throw Error('Ra seat mismatch');
  const value = v.auction
    ? evaluateRa(v, self, 'juewu', input.signal)
    : undefined;
  const alreadyActed = new Set(v.auction?.bids.map((bid) => bid.seat));
  const later = v.players.filter(
    (p) => p.seat !== self.seat && !alreadyActed.has(p.seat),
  );
  const kinds = [
    'god',
    'gold',
    'pharaoh',
    'nile',
    'flood',
    'civilization',
    'monument',
    'disaster',
  ];
  const observation = [
    v.epoch / 3,
    v.raDrawn / v.limit,
    scale(v.center, 16),
    scale(self.private.score, 80),
    ...kinds.flatMap((kind) => [
      scale(self.held.filter((t) => t.kind === kind).length, 8),
      scale(v.lot.filter((t) => t?.kind === kind).length, 8),
    ]),
    ...Array.from({ length: 4 }, (_, i) => scale(self.disks[i] ?? 0, 16)),
    scale(
      Math.max(0, ...(v.auction?.bids.map((bid) => bid.disk ?? 0) ?? [])),
      16,
    ),
    Number(v.auction?.caller === self.seat),
    scale(later.filter((p) => p.disks.length > 0).length, 3),
  ];
  const features = (input.actions as readonly RaAction[]).map((a) => {
    const selected = a.type === 'spendGod' ? v.lot[a.slot] : undefined;
    const discarded =
      a.type === 'discard'
        ? self.held.filter((t) => a.tileIds.includes(t.id))
        : [];
    return [
      ...hot(
        ['draw', 'invokeRa', 'pass', 'finishGod', 'bid', 'spendGod', 'discard'],
        a.type,
      ),
      scale(a.type === 'bid' ? a.disk : 0, 16),
      ...hot(kinds, selected?.kind),
      ...kinds.map(
        (kind) => discarded.filter((t) => t.kind === kind).length / 2,
      ),
      scale(value?.(a) ?? 0, 20),
      ...(encodeAuctionDisk(v, a, self.seat) ??
        Array(auctionDiskEncoder.width).fill(0)),
      a.type === 'bid'
        ? scale(
            later.filter((p) => p.disks.some((disk) => disk > a.disk)).length,
            3,
          )
        : 0,
    ];
  });
  return { observation, features, ...individual };
}

// Both variants preserve the distinction between known card values and empty
// information. Only the expansion contributes its reserved-card and research inputs.
function pokemonEncode(input: Input, expansion: boolean) {
  const v = input.view as PokemonView | ExpansionView;
  const seat = input.decision.seatId,
    own = v.boards[seat]!;
  const cards = (board: typeof own) =>
    board.flatMap((slot) => (slot.card ? [slot.card] : []));
  const expanded = expansion ? (v as ExpansionView) : undefined;
  const observation = [
    scale(v.roundNumber, 8),
    scale(v.deckCount, 144),
    scale(v.discardCount, 144),
    scale(v.winsBySeat[seat]!, 3),
    scale(
      Math.max(
        ...v.seatOrder
          .filter((id) => id !== seat)
          .map((id) => v.winsBySeat[id]!),
      ),
      3,
    ),
    own.filter((slot) => slot.faceUp).length / Math.max(1, own.length),
    scale(
      cards(own).reduce((sum, c) => sum + (c.value ?? 0), 0),
      60,
    ),
    scale(v.held?.value ?? 0, 16),
    Number(!!v.held?.ability),
    scale(v.discardTop?.value ?? 0, 16),
    scale(expanded?.activeResearch.length ?? 0, 2),
    ...hot(
      [
        'draw',
        'held',
        'initial-flip',
        'research-vote',
        'charizard-view',
        'mewtwo-choice',
      ],
      v.phase,
    ),
  ];
  const features = (
    input.actions as readonly (OriginalAction | ExpansionAction)[]
  ).map((a) => {
    const target = 'seat' in a ? a.seat : seat;
    const indexes = 'slot' in a ? [a.slot] : 'a' in a ? [a.a, a.b] : [];
    const targetCards = indexes.map((i) => v.boards[target]?.[i]?.card ?? null);
    const fromDiscard = a.type === 'draw' && a.source === 'discard';
    const picked =
      fromDiscard && 'discardIndex' in a
        ? expanded?.discardOptions[a.discardIndex]
        : v.discardTop;
    const task =
      a.type === 'vote-research'
        ? expanded?.researchCandidates.find(
            (candidate) => candidate.id === a.taskId,
          )
        : undefined;
    return [
      ...hot(
        [
          'initial-flip',
          'replace',
          'peek',
          'mew-target',
          'draw',
          'draw-buffer',
          'store-buffer',
          'swap',
          'reposition',
          'mewtwo-target',
          'mewtwo-exchange',
          'ninja-target',
          'row-target',
          'pass-direction',
          'discard-held',
          'decline-ability',
          'close-peek',
          'activate-arceus',
          'extra-draw',
          'vote-research',
        ],
        a.type,
      ),
      Number(fromDiscard),
      fromDiscard ? scale(picked?.value ?? 0, 16) : 0,
      Number(target === seat),
      scale(v.winsBySeat[target] ?? 0, 3),
      ...Array.from({ length: 2 }, (_, i) => [
        Number(!!targetCards[i]),
        scale(targetCards[i]?.value ?? 0, 16),
        Number(!!targetCards[i]?.ability),
        (indexes[i] ?? -1) / 8,
      ]).flat(),
      Number(a.type === 'ninja-target' && a.swap),
      Number(a.type === 'pass-direction' && a.direction === 'clockwise'),
      ...(expansion
        ? [
            task ? (expanded!.researchCandidates.indexOf(task) + 1) / 8 : 0,
            scale(task?.reward ?? 0, 24),
            scale(task?.failurePenalty ?? 0, 24),
          ]
        : []),
    ];
  });
  return { observation, features, ...individual };
}

export const catalogRlPilots = {
  'pokemon-original': {
    rules: pokemonRules.original,
    bot: pokemonBots.original,
    seats: 4,
    encode: (input: Input) => pokemonEncode(input, false),
    winnerField: 'matchWinners',
  },
  'pokemon-expansion': {
    rules: pokemonRules.expansion,
    bot: createFixedWorkExpansionBot(),
    seats: 4,
    encode: (input: Input) => pokemonEncode(input, true),
    winnerField: 'matchWinners',
  },
  'modern-art': {
    rules: artRules,
    bot: anchored(artBot, anchors.modernArt, 'accepted-once'),
    seats: 4,
    encode: artEncode,
    shortlist(input: Input, teacher: JsonValue) {
      const v = input.view as ModernArtView;
      const a = v.auction;
      const floor =
        a?.kind === 'sealed' || a?.kind === 'fixed'
          ? 0
          : (a?.currentBid ?? 0) + 1;
      const cash = v.self!.cash;
      return amountChoices(
        input,
        teacher,
        cash,
        floor,
        Math.min(cash, floor + 40),
      );
    },
  },
  ra: {
    rules: raRules,
    bot: anchored(raBot, anchors.ra, 'accepted-disk'),
    seats: 4,
    setup: { publicScoring: false },
    encode: raEncode,
    winnerField: 'winner',
    shortlist(input: Input, teacher: JsonValue) {
      const action = teacher as RaAction;
      if (
        (action.type !== 'bid' && action.type !== 'pass') ||
        !(input.actions as readonly RaAction[]).some((a) => a.type === 'bid')
      )
        return [teacher];
      return input.actions.filter((a) =>
        ['bid', 'pass'].includes((a as RaAction).type),
      );
    },
  },
  manila: {
    rules: manilaRules,
    bot: manilaBot,
    seats: 4,
    encode: manilaEncode,
    shortlist(input: Input, teacher: JsonValue) {
      const v = input.view as ManilaView;
      const type = (teacher as ManilaAction).type;
      if (type === 'mortgage' || type === 'repay' || type === 'setup')
        return [teacher];
      const stable = input.actions.filter(
        (a) => !['mortgage', 'repay'].includes((a as ManilaAction).type),
      );
      const own = v.self!;
      const floor = v.auction.bid + 1;
      return amountChoices(
        { ...input, actions: stable },
        teacher,
        own.cash,
        floor,
        Math.min(own.cash + own.availableCredit, floor + 10),
      );
    },
  },
} satisfies Record<string, RlPilot>;
