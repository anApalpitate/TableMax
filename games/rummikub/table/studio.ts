import { normalizeMeld, parseMeld } from '../shared/melds';
import { prepareTurn } from '../shared/turn';
import type { Meld, PlayAction, RummikubView } from '../types';
import {
  type Binding,
  type DraftContext,
  type DraftGroup,
  type TurnDraft,
  initialDraft,
  isJoker,
  moveTiles,
  placementFor,
  restoreDraft,
  splitGroup,
} from '../ui/draft';

export type Sketch = { draft: TurnDraft; picked: string[] };
export type Destination = 'new' | 'rack' | { group: string; index?: number };

export function editable(
  group: DraftGroup,
  game: RummikubView,
  context: DraftContext,
) {
  return (
    !!game.self &&
    game.self.seatId === game.turnSeat &&
    (game.self.opened ||
      group.tiles.every((id) => context.originalRack.has(id)))
  );
}

export function readCache(key: string): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

export function saveCache(key: string, value: unknown) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* A private tab with storage disabled can still play. */
  }
}

export function restoreSketch(
  game: RummikubView,
  context: DraftContext,
  scope: string,
  value: unknown,
): Sketch {
  const empty = { draft: initialDraft(game), picked: [] };
  if (
    !game.self ||
    game.turnSeat !== game.self.seatId ||
    !value ||
    typeof value !== 'object' ||
    !('scope' in value) ||
    value.scope !== scope ||
    !('draft' in value)
  )
    return empty;
  const draft = restoreDraft(value.draft, context);
  if (
    !draft ||
    draft.tray.length ||
    draft.nextGroup >= Number.MAX_SAFE_INTEGER ||
    draft.groups.some(
      (g) =>
        !g.tiles.length ||
        !/^(saved-\d+|draft-[1-9]\d*)$/.test(g.id) ||
        (g.id.startsWith('draft-') && Number(g.id.slice(6)) >= draft.nextGroup),
    )
  )
    return empty;
  if (!game.self.opened) {
    // During an opening even a validly formed stored draft cannot unlock or
    // change a public set. Keep all physical tiles and any joker faces fixed.
    if (
      empty.draft.groups.some((g, i) => {
        const next = draft.groups[i];
        return (
          !next ||
          g.id !== next.id ||
          g.kind !== next.kind ||
          JSON.stringify(g.tiles) !== JSON.stringify(next.tiles)
        );
      }) ||
      Object.entries(empty.draft.bindings).some(
        ([id, face]) =>
          face.color !== draft.bindings[id]?.color ||
          face.value !== draft.bindings[id]?.value,
      )
    )
      return empty;
  }
  const picked =
    'picked' in value && Array.isArray(value.picked)
      ? value.picked.filter(
          (id): id is string =>
            typeof id === 'string' &&
            (context.originalRack.has(id) ||
              (game.self!.opened && context.originalTable.has(id))),
        )
      : [];
  return { draft, picked: [...new Set(picked)] };
}

function shape(group: DraftGroup, draft: TurnDraft): Meld | null {
  // A binding chosen by the player wins over any suggested value.
  const parsed = parseMeld(group.tiles, draft.bindings);
  if (!parsed || parsed.kind !== 'run') return parsed;
  // Prefer the upper end for an unbound joker. This matters when a run
  // with two valid readings straddles the opening threshold.
  const free = group.tiles.filter((id) => isJoker(id) && !draft.bindings[id]);
  if (!free.length) return parsed;
  const color = parsed.tiles[0]!.color;
  const high = Math.max(
    ...parsed.tiles.filter((t) => !free.includes(t.tileId)).map((t) => t.value),
  );
  for (let value = Math.min(13, high + free.length); value > high; value--) {
    const option = parseMeld(
      group.tiles,
      { ...draft.bindings, [free[0]!]: { value, color } },
      'run',
    );
    if (option) return option;
  }
  return parsed;
}

// Canonicalize only the sets touched by a move. A player can leave
// incomplete fragments anywhere on the felt while planning the turn.
function arrange(draft: TurnDraft, affected: Set<string>): TurnDraft {
  const bindings = { ...draft.bindings };
  const groups = draft.groups.map((group) => {
    if (!affected.has(group.id)) return group;
    const parsed = shape(group, draft);
    if (!parsed) return group;
    for (const p of parsed.tiles)
      if (isJoker(p.tileId))
        bindings[p.tileId] = { color: p.color, value: p.value };
    return {
      ...group,
      kind: parsed.kind,
      tiles: parsed.tiles.map((p) => p.tileId),
    };
  });
  return { ...draft, groups, bindings };
}

export function move(
  draft: TurnDraft,
  ids: string[],
  to: Destination,
  context: DraftContext,
) {
  const next = moveTiles(draft, ids, to, context);
  if (next === draft) return draft;
  const affected = new Set(
    draft.groups
      .filter((g) => g.tiles.some((id) => ids.includes(id)))
      .map((g) => g.id),
  );
  if (to === 'new') affected.add('draft-' + draft.nextGroup);
  if (typeof to === 'object') affected.add(to.group);
  if (to === 'rack') {
    next.bindings = { ...draft.bindings };
    ids.forEach((id) => delete next.bindings[id]);
  }
  return arrange(next, affected);
}

export function bind(draft: TurnDraft, id: string, face: Binding | null) {
  const bindings = { ...draft.bindings };
  if (face) bindings[id] = face;
  else delete bindings[id];
  const group = draft.groups.find((g) => g.tiles.includes(id));
  return arrange({ ...draft, bindings }, new Set(group ? [group.id] : []));
}

export function split(draft: TurnDraft, id: string) {
  const group = draft.groups.find((g) => g.tiles.includes(id));
  if (!group) return draft;
  const next = splitGroup(draft, group.id, id);
  return arrange(next, new Set([group.id, 'draft-' + draft.nextGroup]));
}

export function exchanges(
  game: RummikubView,
  draft: TurnDraft,
  context: DraftContext,
  picked: string[],
) {
  const tile = picked.length === 1 ? picked[0] : null;
  if (!tile || isJoker(tile)) return [];
  return draft.groups.flatMap((group) => {
    if (!editable(group, game, context) || group.tiles.includes(tile))
      return [];
    return group.tiles.flatMap((id, index) => {
      if (!isJoker(id)) return [];
      const replacement = parseMeld(
        group.tiles.map((t) => (t === id ? tile : t)),
        draft.bindings,
      );
      if (!replacement) return [];
      return [{ id, index, group: group.id, tile }];
    });
  });
}

export function exchange(
  draft: TurnDraft,
  choice: ReturnType<typeof exchanges>[number],
  context: DraftContext,
): Sketch {
  const lifted = move(draft, [choice.id], 'new', context);
  const placed = move(
    lifted,
    [choice.tile],
    { group: choice.group, index: choice.index },
    context,
  );
  return { draft: bind(placed, choice.id, null), picked: [choice.id] };
}

export function checkGroup(
  group: DraftGroup,
  draft: TurnDraft,
  context: DraftContext,
) {
  if (group.tiles.length < 3)
    return { issue: '还缺 ' + (3 - group.tiles.length) + ' 张', meld: null };
  const tiles = group.tiles.map((id) => placementFor(id, draft, context));
  if (tiles.some((p) => !p)) return { issue: '请指定百搭', meld: null };
  try {
    return {
      issue: '',
      meld: normalizeMeld({
        kind: group.kind,
        tiles: tiles.filter((p) => p !== null),
      }),
    };
  } catch {
    const values = tiles.map((t) => t!.value);
    const colors = tiles.map((t) => t!.color);
    return {
      issue:
        new Set(colors).size === 1
          ? '数字须连续'
          : new Set(values).size === 1
            ? '颜色不能重复'
            : '同色顺子或同数异色',
      meld: null,
    };
  }
}

export function reviewTurn(
  game: RummikubView,
  draft: TurnDraft,
  context: DraftContext,
) {
  const table: Meld[] = [];
  const errors = new Map<string, string>();
  let points = 0;
  for (const group of draft.groups) {
    const { issue, meld } = checkGroup(group, draft, context);
    if (!meld) {
      errors.set(group.id, issue);
      continue;
    }
    table.push(meld);
    for (const p of meld.tiles)
      if (context.originalRack.has(p.tileId)) points += p.value;
  }
  const count = context.originalRack.size - draft.rack.length;
  const opening = !game.self?.opened;
  let action: PlayAction | null = null;
  let issue = errors.values().next().value ?? '';
  if (!issue && opening && points < 30)
    issue = '首出还差 ' + (30 - points) + ' 点';
  if (!issue && !count) issue = '至少出一张手牌';
  if (!issue && game.self && game.turnSeat === game.self.seatId) {
    action = prepareTurn(
      {
        table: game.table,
        rack: [...context.originalRack],
        opened: game.self.opened,
      },
      table,
    );
    if (!action) issue = '换下百搭后，原组的牌也要拼好';
  }
  return { action, issue, count, points, errors };
}

export function landing(group: DraftGroup, draft: TurnDraft, picked: string[]) {
  const keep = group.tiles.filter((t) => !picked.includes(t));
  if (keep.length === group.tiles.length - picked.length) return null;
  return shape({ ...group, tiles: [...keep, ...picked] }, draft);
}
