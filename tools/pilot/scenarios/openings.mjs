// Server-side only. A guided room saves the actual decision as its opening
// snapshot. All later human moves go through the normal room command path.
import { RandomSource } from '../../../packages/platform-core/src/random.ts';

function playTo(rules, context, state, opening) {
  for (const action of opening) {
    const [{ seatId }] = rules.decisions(state);
    const result = rules.apply(state, action, seatId, context);
    state = rules.validateState(result.state, context.seats);
  }
  if (rules.decisions(state)[0]?.seatId !== context.seats[0])
    throw new Error('试点开局没有轮到首席');
  return state;
}

export function raOpening(rules, context, mode) {
  // Rotate the same four-seat table for the raise exercise so the first
  // person joining has the 5/9/10 disks. Preserve clockwise turn order.
  const { seats } = context;
  const deal =
    mode === 'raise' ? [...seats.slice(2), ...seats.slice(0, 2)] : seats;
  const state = rules.initialize({
    ...context,
    seats: deal,
    random: new RandomSource(2),
  });
  state.seats = [...seats];
  return playTo(rules, context, rules.validateState(state, seats), [
    { type: 'draw' },
    { type: 'invokeRa' },
    ...(mode === 'raise'
      ? [{ type: 'bid', disk: 8 }]
      : [{ type: 'pass' }, { type: 'pass' }, { type: 'pass' }]),
  ]);
}

// Match the project's 3D reference deal. Dice resume at the saved movement
// count, including after a restart, failed command or rollback.
function manilaDeck() {
  let stream = 3;
  let range = 12;
  return {
    next() {
      do {
        stream = (stream * 48271) % 2147483647;
      } while (stream > 2147483646 - (2147483646 % range));
      return (((stream - 1) % range) + 0.5) / range--;
    },
  };
}

export function manilaDice(movement) {
  const dice = [4, 3, 3, 4, 4, 3, 1, 3, 4];
  let index = movement * 3;
  return {
    next() {
      if (index >= dice.length) throw new Error('首航骰序已用完');
      return (dice[index++] - 0.5) / 6;
    },
  };
}

export function manilaOpening(rules, context) {
  const state = rules.initialize({ ...context, random: manilaDeck() });
  return playTo(rules, { ...context, random: manilaDice(0) }, state, [
    { type: 'pass' },
    { type: 'pass' },
    { type: 'bid', amount: 1 },
    // The previous two confirmations applied to zero, not the new price.
    { type: 'pass' },
    { type: 'pass' },
    { type: 'skip-share' },
    {
      type: 'setup',
      cargos: ['silk', 'ginseng', 'jade'],
      positions: [5, 3, 1],
    },
    ...[
      'cargo-silk-0',
      'pirate-0',
      'pilot-large',
      'shipyard-0',
      'port-0',
      'cargo-ginseng-0',
      'port-1',
      'cargo-jade-0',
      'insurance',
    ].map((space) => ({ type: 'place', space })),
  ]);
}
