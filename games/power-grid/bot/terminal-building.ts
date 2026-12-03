import type { BotStrategy } from '@tablemax/game-sdk';
import { buildOptions } from '../rules/engine';
import { maximumProduction } from '../rules/production';
import type { Action, PowerGridView } from '../types';
import { bot, chooseAction } from './index';

const continuationLimit = 8;

type Build = Extract<Action, { type: 'build' }>;
type Board = PowerGridView & { self: NonNullable<PowerGridView['self']> };
type Ranking = readonly [power: number, cash: number, cities: number];

function build(view: Board, action: Build): Board {
  const own = view.self;
  const player = view.players[own.seatId]!;
  const option = view.buildOptions.find(
    (entry) => entry.cityId === action.cityId,
  )!;
  const cash = own.cash - option.cost;
  const after: Board = {
    ...view,
    self: { ...own, cash },
    players: {
      ...view.players,
      [own.seatId]: {
        ...player,
        cash,
        cities: [...player.cities, action.cityId],
      },
    },
  };
  return { ...after, buildOptions: buildOptions(after, own.seatId) };
}

function compareRanking(a: Ranking, b: Ranking): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

function chooseTerminalAction(
  view: PowerGridView,
  actions: readonly Action[],
  base: Action,
  fixedStop: boolean,
  signal: AbortSignal,
): Action {
  const own = view.self;
  if (
    !own ||
    view.phase !== 'building' ||
    view.seatOrder.length !== 4 ||
    !Object.values(view.players).some(
      (player) => player.cities.length >= view.endThreshold,
    )
  )
    return base;
  const finish = actions.find((action) => action.type === 'finish');
  if (!finish) return base;
  const position = view.playerOrder.indexOf(own.seatId);
  if (position < 0) return base;
  const following = view.playerOrder.slice(0, position).reverse();
  const player = view.players[own.seatId]!;
  const capacity = maximumProduction(player.plants);
  if (!following.length && player.cities.length >= capacity) return finish;
  if (fixedStop) return base;

  const start: Board = { ...view, self: own };
  const rivals = view.playerOrder.filter((seat) => seat !== own.seatId);
  const opponentSupply = rivals.map((seat) => ({
    seat,
    capacity: maximumProduction(view.players[seat]!.plants),
    canBuild: following.includes(seat),
  }));
  function supplyUpper(board: Board) {
    return opponentSupply.map(({ seat, capacity, canBuild }) => {
      // Relax the unknown opponent budget. All current destinations remain in
      // the bound, even those outside the search or too expensive in practice.
      const options = canBuild ? buildOptions(board, seat) : [];
      return {
        power: Math.min(
          capacity,
          board.players[seat]!.cities.length + options.length,
        ),
        options,
      };
    });
  }

  const legalBuilds = new Map(
    actions
      .filter((action): action is Build => action.type === 'build')
      .map((action) => [action.cityId, action]),
  );
  const candidates = view.buildOptions
    .filter(
      (option) => option.cost <= own.cash && legalBuilds.has(option.cityId),
    )
    .sort((a, b) => a.cost - b.cost || a.cityId.localeCompare(b.cityId));
  if (!candidates.length) return base;

  const choices = new Set<Action>([base, finish]);
  const add = (city: string) => choices.add(legalBuilds.get(city)!);
  if (player.cities.length < capacity) add(candidates[0]!.cityId);

  const initialUpper = supplyUpper(start);
  let blockingCity: string | undefined;
  let blockingGain = 0;
  let nextCity: string | undefined;
  let nextCost = Infinity;
  for (const option of candidates) {
    if (signal.aborted) return base;
    const after = build(start, legalBuilds.get(option.cityId)!);
    if (
      following.length &&
      initialUpper.some(({ options }) =>
        options.some(({ cityId }) => cityId === option.cityId),
      )
    ) {
      const gain = supplyUpper(after).reduce(
        (sum, next, i) => sum + initialUpper[i]!.power - next.power,
        0,
      );
      if (gain > blockingGain) {
        blockingGain = gain;
        blockingCity = option.cityId;
      }
    }
    if (player.cities.length + 2 <= capacity) {
      const second = Math.min(...after.buildOptions.map(({ cost }) => cost));
      if (second <= after.self.cash && option.cost + second < nextCost) {
        nextCost = option.cost + second;
        nextCity = option.cityId;
      }
    }
  }
  if (blockingCity) add(blockingCity);
  if (nextCity) add(nextCity);

  function evaluate(first: Action) {
    let board = start;
    let action = first;
    for (let n = 0; action.type === 'build'; n++) {
      if (signal.aborted || n === continuationLimit) return;
      board = build(board, action);
      const legal: Action[] = board.buildOptions
        .filter(({ cost }) => cost <= board.self.cash)
        .map(({ cityId }) => ({ type: 'build', cityId }));
      legal.push(finish!);
      action = chooseAction(
        board,
        legal,
        'default',
        {
          next() {
            throw new Error('Default building unexpectedly uses randomness');
          },
        },
        signal,
      );
    }
    const cities = board.players[board.self.seatId]!.cities.length;
    const rank: Ranking = [Math.min(capacity, cities), board.self.cash, cities];
    const upper = supplyUpper(board);
    return {
      rank,
      guaranteedWin: upper.every(({ power }) => rank[0] > power),
      // Each list contains every reachable city and its public cost. When
      // those lists agree, the two routes offer later builders the same moves.
      opportunity: JSON.stringify(
        upper.map(({ options }) =>
          options.map(({ cityId, cost }) => [cityId, cost]),
        ),
      ),
    };
  }

  const reference = evaluate(base);
  if (!reference || reference.guaranteedWin) return base;
  let selected = base;
  let best = reference;
  for (const choice of choices) {
    if (choice === base) continue;
    const result = evaluate(choice);
    if (!result) continue;
    // Builders unable to tie either branch on fuel cannot change our rank.
    // All rivals with enough fuel have already finished their building turn.
    const remainingCannotTie = opponentSupply.every(
      ({ canBuild, capacity: rivalCapacity }) =>
        !canBuild ||
        rivalCapacity < Math.min(result.rank[0], reference.rank[0]),
    );
    const betterRanking =
      (remainingCannotTie || result.opportunity === reference.opportunity) &&
      compareRanking(result.rank, reference.rank) > 0;
    if (
      (result.guaranteedWin || betterRanking) &&
      (result.guaranteedWin !== best.guaranteedWin
        ? result.guaranteedWin
        : compareRanking(result.rank, best.rank) > 0)
    ) {
      selected = choice;
      best = result;
    }
  }
  return signal.aborted ? base : selected;
}

function terminalStrategy(fixedStop: boolean): BotStrategy {
  return {
    ...bot,
    version: fixedStop ? bot.version : '1.1.6',
    id: fixedStop
      ? 'power-grid-terminal-stop-control'
      : 'power-grid-terminal-building-candidate',
    difficulties: ['default'],
    validateMemory(input) {
      if (input !== null && input !== true)
        throw new Error('Invalid terminal building memory');
      return input;
    },
    async decide(input) {
      const used = this.validateMemory(input.memory);
      const original = await bot.decide({
        ...input,
        difficulty: 'default',
        memory: null,
      });
      if (used) return { ...original, memory: true };
      const action = chooseTerminalAction(
        input.view as PowerGridView,
        input.actions as readonly Action[],
        original.action as Action,
        fixedStop,
        input.signal,
      );
      return { action, memory: action === original.action ? null : true };
    },
  };
}

export const terminalBuildingCandidate = terminalStrategy(false);
export const fixedTerminalStop = terminalStrategy(true);
