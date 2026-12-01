import { card, validProfileInstance, type Card } from './cards';
import { grid, lines, matchesResolvedTask, task } from './research';
import type { RulesProfile, VictoryPolicy } from './config/types';
import {
  researchReward,
  mergeVictory,
  type ScoreEffect,
} from './research-rewards';
export type Score = {
  values: number[];
  matchedLines: number[];
  zeroSlots: number[];
  base: number;
  research: {
    taskId: string;
    achieved: boolean;
    deduction: number;
    effects?: ScoreEffect[];
    title?: string | null;
    victory?: VictoryPolicy;
  }[];
  victory?: VictoryPolicy;
  deduction: number;
  total: number;
  copies: {
    slot: number;
    direction: 'left' | 'right' | 'up' | 'down';
    path: number[];
    value: number;
  }[];
};
export type ResolvedCardDefinitions = Readonly<Record<string, Card>>;
const lineMasks = lines.map((line) =>
  line.reduce((mask, slot) => mask | (1 << slot), 0),
);

export function scoreBoard(
  board: readonly string[],
  taskIds: readonly string[] = [],
  preReveal: readonly boolean[] = Array(9).fill(true),
  profile: RulesProfile = 'research-buffer-v2',
  resolvedDefinitions?: ResolvedCardDefinitions,
): Score {
  if (
    board.length !== 9 ||
    new Set(board).size !== 9 ||
    preReveal.length !== 9 ||
    new Set(taskIds).size !== taskIds.length ||
    board.some((id) => !validProfileInstance(id, profile))
  )
    throw new Error('Invalid expansion scoring board');
  const cards = board.map(
      (id) => resolvedDefinitions?.[id] ?? card(id, profile),
    ),
    fixed = cards.map((c) => c.value ?? 0),
    copySlots = grid.slots.filter((i) => cards[i]!.value === null);
  if (copySlots.length > 4) throw new Error('Too many expansion copies');
  const candidates: Score[] = [];
  function enumerate(index: number, choices: Record<number, number>) {
    if (index < copySlots.length) {
      const slot = copySlots[index]!;
      for (const to of cards[slot]!.copy === 'vertical'
        ? grid.verticalNeighbors(slot)
        : grid.horizontalNeighbors(slot))
        enumerate(index + 1, { ...choices, [slot]: to });
      return;
    }
    // Only copy cards need a path. Ordinary cards already have their final value.
    const values = copySlots.length ? fixed.slice() : fixed;
    const copies: Score['copies'] = [];
    for (const slot of copySlots) {
      const path = [slot];
      let anchor = slot;
      while (cards[anchor]!.value === null) {
        anchor = choices[anchor]!;
        if (path.includes(anchor)) return;
        path.push(anchor);
      }
      const value = fixed[anchor]!;
      values[slot] = value;
      const next = choices[slot]!;
      copies.push({
        slot,
        direction:
          next === slot - 3
            ? 'up'
            : next === slot + 3
              ? 'down'
              : next < slot
                ? 'left'
                : 'right',
        path,
        value,
      });
    }
    const matchedLines: number[] = [];
    let zeroMask = 0;
    for (let i = 0; i < lines.length; i++) {
      const [a, b, c] = lines[i]!;
      if (values[a!] === values[b!] && values[b!] === values[c!]) {
        matchedLines.push(i);
        zeroMask |= lineMasks[i]!;
      }
    }
    const zeroSlots: number[] = [];
    let base = 0;
    for (let i = 0; i < values.length; i++) {
      if (zeroMask & (1 << i)) zeroSlots.push(i);
      else base += values[i]!;
    }
    const score: Score = {
      values,
      matchedLines,
      zeroSlots,
      base,
      research: [],
      deduction: 0,
      total: base,
      copies,
    };
    score.research = taskIds.map((taskId) => {
      const achieved = matchesResolvedTask(
        taskId,
        score,
        preReveal,
        profile,
        cards,
      );
      if (profile !== 'legacy')
        return {
          taskId,
          achieved,
          ...researchReward(
            task(taskId, profile),
            achieved,
            board,
            score,
            preReveal,
            profile,
            resolvedDefinitions,
          ),
        };
      return {
        taskId,
        achieved,
        deduction: achieved ? task(taskId, profile).reward : 0,
      };
    });
    score.deduction = score.research.reduce((n, r) => n + r.deduction, 0);
    score.total = base - score.deduction;
    if (profile !== 'legacy')
      score.victory = mergeVictory(score.research.map((r) => r.victory!));
    candidates.push(score);
  }
  enumerate(0, {});
  candidates.sort((a, b) => {
    if (a.base !== b.base) return a.base - b.base;
    if (a.deduction !== b.deduction) return b.deduction - a.deduction;
    for (let i = 0; i < 9; i++)
      if (a.values[i] !== b.values[i]) return a.values[i]! - b.values[i]!;
    const order = { left: 0, right: 1, up: 2, down: 3 };
    for (let i = 0; i < a.copies.length; i++) {
      const difference =
        order[a.copies[i]!.direction] - order[b.copies[i]!.direction];
      if (difference) return difference;
    }
    return 0;
  });
  if (!candidates[0]) throw new Error('No anchored expansion copy assignment');
  return candidates[0];
}
