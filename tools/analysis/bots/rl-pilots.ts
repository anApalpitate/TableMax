import type {
  BotStrategy,
  JsonValue,
} from '../../../packages/game-sdk/src/index';
import { bot as unoBot, rules as unoRules } from '../../../games/uno';
import { unoPilotMatch } from '../../../games/uno/config';
import {
  COLORS,
  type Action as UnoAction,
  type UnoView,
} from '../../../games/uno/types';
import type { Memory } from '../../../games/uno/bot';
import { bot as avalonBot } from '../../../games/avalon/bot';
import { rules as avalonRules } from '../../../games/avalon/rules';
import { avalonEncode } from '../../../games/avalon/bot/rl-model';
import { catalogRlPilots, type RlPilot } from './rl-catalog-adapters';
import { extraRlPilots } from './rl-adapters';

type Input = Parameters<BotStrategy['decide']>[0];
const hot = (values: readonly string[], value: unknown) =>
  values.map((x) => Number(x === value));
const count = (n: number, scale: number) => Math.min(n / scale, 1);

// Only the seat projection, its recoverable memory and authorized choices enter the encoders.
function uno(input: Input) {
  const view = input.view as UnoView;
  const self = view.self!;
  if (self.seatId !== input.decision.seatId) throw Error('UNO seat mismatch');
  const memory = input.memory as Memory | null;
  const seats = view.seatOrder;
  const own = seats.indexOf(self.seatId);
  const next = seats[(own + view.direction + seats.length) % seats.length]!;
  const colors = COLORS.map(
    (color) => self.hand.filter((c) => c.color === color).length,
  );
  const observation = [
    ...colors.map((n) => count(n, 10)),
    ...hot(COLORS, view.activeColor),
    ...hot(
      ['turn', 'drawn', 'choose-color', 'draw-four', 'draw-penalty'],
      view.stage,
    ),
    count(view.drawPenalty?.count ?? 0, 12),
    count(view.drawCount, 108),
    ...seats.flatMap((_, i) => {
      const player =
        view.players[
          seats[(own + i * view.direction + seats.length) % seats.length]!
        ]!;
      return [count(player.handCount, 20), count(player.score, 500)];
    }),
    ...hot(COLORS, memory?.colorHints[next]?.color),
    count(self.hand.filter((c) => !c.color).length, 4),
    Number(view.unoWindow !== null),
  ];
  const actions = input.actions as UnoAction[];
  const features = actions.map((a) => {
    const card =
      a.type === 'play' ? self.hand.find((c) => c.id === a.cardId) : undefined;
    const color = ('color' in a && a.color) || card?.color;
    return [
      ...hot(
        [
          'play',
          'draw',
          'pass',
          'choose-color',
          'accept-draw-four',
          'accept-draw-penalty',
          'challenge-draw-four',
          'declare-uno',
          'catch-uno',
        ],
        a.type,
      ),
      ...hot(
        ['number', 'skip', 'reverse', 'draw-two', 'wild', 'wild-draw-four'],
        card?.kind,
      ),
      ...hot(COLORS, color),
      (card?.value ?? 0) / 9,
      color ? count(colors[COLORS.indexOf(color)]!, 10) : 0,
      Number(!!color && color === view.activeColor),
      Number(!!color && color === memory?.colorHints[next]?.color),
    ];
  });
  return { observation, features, role: 'individual', faction: 'individual' };
}

export const rlPilots = {
  ...catalogRlPilots,
  ...extraRlPilots,
  uno: {
    rules: unoRules,
    bot: unoBot,
    seats: 4,
    setup: unoPilotMatch.setup as JsonValue,
    encode: uno,
  },
  avalon: {
    rules: avalonRules,
    bot: avalonBot,
    seats: 6,
    setup: undefined,
    encode: avalonEncode,
  },
} satisfies Record<string, RlPilot>;
export type RlGame = keyof typeof rlPilots;
