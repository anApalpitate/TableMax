import type { PublicAction } from '@tablemax/web-host';
import type { PokemonView } from '../rules/project';
import { COIN_LAND_MS, SOUND_MAX_LATE_MS } from './sound-timing';
import { creatureCries, creatureThemes } from '../shared/presentation';
import { original } from '../variants/original';
import { topology } from '../shared/topology';

/** null is the public table; an unidentified player cannot own local anchors. */
export function actionTrailScope(
  action: PublicAction | undefined,
  viewerSeat: string | null,
) {
  const local =
    viewerSeat === null || Boolean(viewerSeat && action?.actor === viewerSeat);
  return {
    local,
    targets: (action?.targets ?? []).filter(
      (target) => local || Boolean(viewerSeat && target.seat === viewerSeat),
    ),
  };
}
const originalGrid = topology(original.layout);

export type EffectTheme = 'mew' | 'zapdos' | 'snorlax' | 'charizard' | 'rocket';
export type SoundCue =
  | 'draw'
  | 'flip'
  | 'decline'
  | 'replace'
  | 'effect-complete'
  | 'discard'
  | 'deal'
  | 'round-result'
  | 'match-result'
  | 'mew'
  | 'zapdos'
  | 'snorlax'
  | 'charizard'
  | 'rocket'
  | 'rocket-return'
  | 'meowth'
  | 'pikachu'
  | 'jigglypuff'
  | 'eevee'
  | 'bulbasaur'
  | 'squirtle'
  | 'gengar'
  | 'error';

export type SoundLane = 'effect' | 'cry';
export interface SoundCueRecipe {
  cue: SoundCue;
  /** Variant-local resource URL, resolved before the shared cue fallback. */
  source?: string;
  lane: SoundLane;
  priority: 1 | 2 | 3;
  delayMs: number;
  maxLateMs: number;
}

const ordinaryCries = creatureCries as Record<string, SoundCue>;

const themes = creatureThemes;

/** Only committed public metadata and the viewer's authorized projection enter here. */
export function actionEffects(
  action: PublicAction | undefined,
  view?: PokemonView | null,
) {
  const theme = action?.ability ? themes[action.ability] : undefined;
  const targets =
    action?.targets.flatMap(({ seat, slots }) =>
      slots.map((slot) => `${seat}:${slot}`),
    ) ?? [];
  const active =
    action && !['decline', 'close-peek', 'deal'].includes(action.verb);
  const coin =
    action?.verb === 'draw' && action.ability === 'special-team-rocket'
      ? view?.coin
      : null;
  const rocketReturns =
    action &&
    theme &&
    action.verb !== 'draw' &&
    (theme !== 'rocket' || action.verb === 'rocket-refill')
      ? action.targets.flatMap(({ seat, slots }) =>
          slots
            .filter(
              (slot) =>
                view?.boards[seat]?.[slot]?.card?.categoryId ===
                'special-team-rocket',
            )
            .map((slot) => `${seat}:${slot}`),
        )
      : [];
  return { theme: active ? theme : undefined, targets, coin, rocketReturns };
}

export function soundCues(
  kind: string,
  action: PublicAction | undefined,
  view?: PokemonView | null,
): SoundCue[] {
  return soundRecipe(kind, action, view).map(({ cue }) => cue);
}

/** One saved event, at most two fixed media lanes; never infer a hidden card. */
export function soundRecipe(
  kind: string,
  action: PublicAction | undefined,
  view?: PokemonView | null,
  { reducedMotion = false }: { reducedMotion?: boolean } = {},
): SoundCueRecipe[] {
  const effects = actionEffects(action, view);
  const cues: SoundCueRecipe[] = [];
  const cue = (
    sound: SoundCue,
    lane: SoundLane,
    priority: 1 | 2 | 3,
    delayMs = 0,
  ): SoundCueRecipe => ({
    cue: sound,
    lane,
    priority,
    delayMs,
    maxLateMs: SOUND_MAX_LATE_MS,
  });
  // A final saved result has priority over its last mechanical/ability cue.
  if (kind === 'round-result')
    return [
      cue(
        view?.matchWinners.length ? 'match-result' : 'round-result',
        'effect',
        3,
      ),
    ];
  if (action?.verb === 'initial-flip') return [cue('flip', 'effect', 1)];
  if (action?.verb === 'decline') return [cue('decline', 'effect', 1)];
  if (action?.verb === 'deal' || action?.verb === 'discard')
    return [cue(action.verb, 'effect', 1)];
  if (effects.coin) {
    cues.push(cue('rocket', 'effect', 2));
    cues.push(cue(effects.coin, 'cry', 2, reducedMotion ? 0 : COIN_LAND_MS));
  } else if (
    effects.theme &&
    // Placing an optional ability is not activating it. Keep the creature
    // accent on the draw and on the deliberate swap or private peek.
    !(
      action?.verb === 'replace' &&
      (effects.theme === 'snorlax' || effects.theme === 'charizard')
    ) &&
    (effects.theme !== 'rocket' || action?.verb === 'draw')
  ) {
    cues.push(cue(effects.theme, 'effect', 2));
  } else {
    const cry =
      action?.verb === 'draw' && action.cardCategory
        ? ordinaryCries[action.cardCategory]
        : undefined;
    if (cry) cues.push(cue(cry, 'cry', 1));
    else if (['draw', 'replace', 'effect-complete'].includes(kind))
      cues.push(cue(kind as SoundCue, 'effect', 1));
  }
  if (effects.rocketReturns.length)
    cues.push(cue('rocket-return', 'effect', 2, cues.length ? 420 : 0));
  return cues;
}

/** A Ditto is certain only when all visible anchored choices agree; unknown cards stay unknown. */
export function publicZeroColumns(view: PokemonView, seat: string): number[] {
  const board = view.boards[seat];
  if (!board) return [];
  const settled = view.roundResult?.scores[seat]?.values;
  if (settled)
    return originalGrid.columns.flatMap(([a, b], column) =>
      settled[a!] === settled[b!] ? [column] : [],
    );
  const matched = view.publicMatchedColumns?.[seat];
  if (matched) return matched;
  const resolve = (slot: number, path: number[] = []): Set<number | null> => {
    if (path.includes(slot)) return new Set();
    const item = board[slot];
    if (!item?.faceUp || !item.card) return new Set([null]);
    if (item.card.value !== null) return new Set([item.card.value]);
    const choices = new Set<number | null>();
    for (const next of originalGrid.horizontalNeighbors(slot))
      for (const value of resolve(next, [...path, slot])) choices.add(value);
    return choices;
  };
  return originalGrid.columns.flatMap(([top, bottom], column) => {
    if (!board[top!]?.faceUp || !board[bottom!]?.faceUp) return [];
    const first = resolve(top!),
      second = resolve(bottom!);
    if (
      first.size !== 1 ||
      second.size !== 1 ||
      first.has(null) ||
      second.has(null)
    )
      return [];
    const a = [...first][0]!,
      b = [...second][0]!;
    return a === b ? [column] : [];
  });
}

export function decisionProgress(view: PokemonView) {
  switch (view.phase) {
    case 'initial-flip':
      return {
        labels: view.seatOrder.map((_, i) => `玩家 ${i + 1}`),
        completed: view.initialDone.length,
        label: '初始翻牌',
        total: view.seatOrder.length,
      };
    case 'mew-other':
      return {
        labels: ['取牌', '朋友的牌', '自己换入'],
        completed: 1,
        label: '梦幻交换',
        total: 3,
      };
    case 'mew-self':
      return {
        labels: ['取牌', '朋友的牌', '自己换入'],
        completed: 2,
        label: '梦幻交换',
        total: 3,
      };
    case 'zapdos-self':
      return {
        labels: view.seatOrder.map((_, i) =>
          i === 0 ? '自己换入' : `传牌 ${i}`,
        ),
        completed: 0,
        label: '闪电鸟传牌',
        total: view.seatOrder.length,
      };
    case 'zapdos-receive':
      return {
        labels: view.seatOrder.map((_, i) =>
          i === 0 ? '自己换入' : `传牌 ${i}`,
        ),
        completed: 1 + (view.passProgress?.completed ?? 0),
        label: '闪电鸟传牌',
        total: view.seatOrder.length,
      };
    case 'rocket-meowth':
    case 'rocket-pikachu':
      return {
        labels: ['取牌', '抛硬币', '换牌'],
        completed: 2,
        label: '火箭队',
        total: 3,
      };
    case 'snorlax-choice':
    case 'charizard-choice':
      return {
        labels: ['取牌', '换入', '能力'],
        completed: 2,
        label: '本次操作',
        total: 3,
      };
    case 'charizard-view':
      return {
        labels: ['取牌', '换入', '查看', '关闭'],
        completed: 3,
        label: '喷火龙查看',
        total: 4,
      };
    case 'place':
      return {
        labels: ['取牌', '换入或弃掉'],
        completed: 1,
        label: '本次操作',
        total: 2,
      };
    default:
      return {
        labels: ['取牌', '换入或弃掉'],
        completed: 0,
        label: '本次操作',
        total: 2,
      };
  }
}

export function heldDescription(
  view: PokemonView,
  names: Record<string, string>,
) {
  const actor = names[view.actorSeat ?? view.turnSeat] ?? '当前玩家';
  if (view.phase === 'mew-self') return `${actor} 从朋友处拿到 · 等待换入`;
  if (view.phase === 'zapdos-receive') return `传递给 ${actor} · 等待换入`;
  if (view.phase === 'rocket-pikachu')
    return `${actor} 暂持 · 等待全员同位换牌`;
  return `${actor} 暂持 · 尚未放入场地`;
}
