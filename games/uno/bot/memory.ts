import type { BotDifficulty } from '@tablemax/game-sdk';
import { CARD_IDS } from '../data/catalog';
import { COLORS, type Color } from '../types';
import type { UnoMemoryObservation } from '../rules/project';

export type Memory = {
  version: 1;
  roundNumber: number;
  serial: number;
  knownCards: Record<string, string[]>;
  colorHints: Record<string, { color: Color; strength: number }>;
};
export function validMemory(input: unknown): Memory | null {
  if (input === null) return null;
  const m = input as Memory;
  if (
    !m ||
    typeof m !== 'object' ||
    Array.isArray(m) ||
    Object.keys(m).sort().join(',') !==
      'colorHints,knownCards,roundNumber,serial,version' ||
    m.version !== 1 ||
    !Number.isSafeInteger(m.roundNumber) ||
    m.roundNumber < 1 ||
    !Number.isSafeInteger(m.serial) ||
    m.serial < 0 ||
    !m.knownCards ||
    typeof m.knownCards !== 'object' ||
    Array.isArray(m.knownCards) ||
    Object.keys(m.knownCards).length > 6 ||
    !Object.values(m.knownCards).every(
      (ids) =>
        Array.isArray(ids) &&
        ids.length <= 108 &&
        new Set(ids).size === ids.length &&
        ids.every((id) => CARD_IDS.includes(id)),
    ) ||
    !m.colorHints ||
    typeof m.colorHints !== 'object' ||
    Array.isArray(m.colorHints) ||
    Object.keys(m.colorHints).length > 6 ||
    !Object.values(m.colorHints).every(
      (hint) =>
        hint &&
        typeof hint === 'object' &&
        Object.keys(hint).sort().join(',') === 'color,strength' &&
        COLORS.includes(hint.color) &&
        Number.isFinite(hint.strength) &&
        hint.strength >= 0 &&
        hint.strength <= 1,
    )
  )
    throw new Error('UNO 策略记忆版本或内容无效。');
  return structuredClone(m);
}
function fresh(view: UnoMemoryObservation): Memory {
  return {
    version: 1,
    roundNumber: view.roundNumber,
    serial: 0,
    knownCards: {},
    colorHints: {},
  };
}
export function observe(
  view: UnoMemoryObservation,
  memory: unknown,
  difficulty: BotDifficulty,
): Memory {
  const owned = validMemory(memory);
  if (
    owned &&
    (Object.keys(owned.knownCards).some(
      (seat) => !view.seatOrder.includes(seat),
    ) ||
      Object.keys(owned.colorHints).some(
        (seat) => !view.seatOrder.includes(seat),
      ))
  )
    throw new Error('UNO 策略观察身份或座位无效。');
  return observeOwnedRolloutMemory(view, owned, difficulty);
}

/** Update memory already validated and privately owned by this simulation branch. */
export function observeOwnedRolloutMemory(
  view: UnoMemoryObservation,
  memory: Memory | null,
  difficulty: BotDifficulty,
): Memory {
  if (!view.self) throw new Error('UNO 策略观察身份或座位无效。');
  const m =
    memory && memory.roundNumber === view.roundNumber ? memory : fresh(view);
  const latest = view.latest;
  if (!latest || latest.serial <= m.serial) return m;
  if (difficulty !== 'default' && latest.actor) {
    if (latest.verb === 'play' && latest.card) {
      m.knownCards[latest.actor] = (m.knownCards[latest.actor] ?? []).filter(
        (id) => id !== latest.card!.id,
      );
      if (latest.color)
        m.colorHints[latest.actor] = {
          color: latest.color,
          strength: latest.card.color === null ? 0.65 : 0.35,
        };
    }
    if (
      latest.verb === 'challenge-draw-four' &&
      latest.actor === view.self.seatId &&
      view.self.challengeEvidence
    ) {
      const e = view.self.challengeEvidence;
      m.knownCards[e.offender] = e.cards
        .map((card) => card.id)
        .slice(difficulty === 'doubao' ? -3 : 0);
    }
  }
  if (difficulty === 'default') {
    m.knownCards = {};
    m.colorHints = {};
  }
  m.serial = latest.serial;
  return m;
}
