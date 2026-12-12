import { COLORS, getTile } from '../../../games/rummikub/data/catalog';
import type {
  Action,
  Color,
  Meld,
  RummikubView,
} from '../../../games/rummikub/types';

const face = (color: Color, value: number) =>
  COLORS.indexOf(color) * 13 + value - 1;
const joker = 52;
/** The greedy actor keeps the reference on ties and the earliest other action at each score. */
export function distinctRackAlternatives(
  features: readonly number[][],
  reference: number,
): number[] {
  const seen = new Set([JSON.stringify(features[reference])]);
  const indices: number[] = [];
  features.forEach((row, i) => {
    const key = JSON.stringify(row);
    if (!seen.has(key)) {
      indices.push(i);
      seen.add(key);
    }
  });
  return indices;
}
const tileFace = (id: string) => {
  const tile = getTile(id);
  return tile.joker ? joker : face(tile.color!, tile.value!);
};

// The other two faces required for a three-tile meld containing this natural.
const partners = Array.from({ length: 52 }, (_, f) => {
  const pairs: [number, number][] = [];
  const start = Math.floor(f / 13) * 13;
  for (
    let first = Math.max(start, f - 2);
    first <= Math.min(start + 10, f);
    first++
  ) {
    const others = [first, first + 1, first + 2].filter((n) => n !== f);
    pairs.push([others[0]!, others[1]!]);
  }
  const group = COLORS.map((c) => face(c, (f % 13) + 1)).filter(
    (other) => other !== f,
  );
  for (let i = 0; i < group.length; i++)
    for (let j = i + 1; j < group.length; j++)
      pairs.push([group[i]!, group[j]!]);
  return pairs;
});

function tableFaces(table: readonly Meld[]) {
  const extend = new Set<number>(),
    release = new Set<number>();
  for (const meld of table) {
    const first = meld.tiles[0]!;
    if (meld.kind === 'group') {
      if (meld.tiles.length === 3) {
        const missing = COLORS.find((c) =>
          meld.tiles.every((p) => p.color !== c),
        )!;
        extend.add(face(missing, first.value));
      } else {
        for (const p of meld.tiles)
          if (!getTile(p.tileId).joker) release.add(face(p.color, p.value));
      }
    } else {
      const low = meld.tiles.reduce((a, b) => (a.value < b.value ? a : b));
      const high = meld.tiles.reduce((a, b) => (a.value > b.value ? a : b));
      if (low.value > 1) extend.add(face(first.color, low.value - 1));
      if (high.value < 13) extend.add(face(first.color, high.value + 1));
      if (meld.tiles.length >= 4)
        for (const p of [low, high])
          if (!getTile(p.tileId).joker) release.add(face(p.color, p.value));
    }
  }
  if (extend.size) extend.add(joker);
  return { extend, release };
}

/** Count unseen physical copies from the authorized table and own rack, never from the pool or other racks. */
export function rackOuts(
  view: RummikubView,
  actions: readonly Action[],
): number[][] {
  const self = view.self!;
  const unseen = new Array<number>(53).fill(2);
  const own = self.rack.map((t) => ({ id: t.id, face: tileFace(t.id) }));
  for (const t of own) unseen[t.face]!--;
  for (const meld of view.table)
    for (const p of meld.tiles) unseen[tileFace(p.tileId)]!--;
  const total = Math.max(
    1,
    unseen.reduce((a, b) => a + b, 0),
  );
  return actions.map((action) => {
    const played = action.type === 'submit-turn';
    const table = played ? action.table : view.table;
    const onTable = new Set(table.flatMap((m) => m.tiles.map((p) => p.tileId)));
    const rest = own.filter((t) => !onTable.has(t.id));
    const rack = new Uint8Array(53);
    for (const t of rest) rack[t.face]!++;
    const completes = partners.map((pairs) =>
      pairs.some(
        ([a, b]) =>
          Number(rack[a] === 0) + Number(rack[b] === 0) <= rack[joker]!,
      ),
    );
    completes.push(completes.some(Boolean));
    const { extend, release } = tableFaces(table);
    let meldCopies = 0,
      tableCopies = 0,
      sharedCopies = 0;
    unseen.forEach((copies, f) => {
      if (completes[f]) meldCopies += copies;
      if (extend.has(f)) {
        tableCopies += copies;
        if (completes[f]) sharedCopies += copies;
      }
    });
    const opened = self.opened || played;
    return [
      meldCopies / total,
      tableCopies / total,
      sharedCopies / total,
      opened
        ? rest.filter((t) => extend.has(t.face)).length /
          Math.max(1, rest.length)
        : 0,
      opened
        ? Math.min(1, [...release].filter((f) => completes[f]).length / 8)
        : 0,
    ];
  });
}
