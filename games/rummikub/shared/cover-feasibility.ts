const groupMasks = [7, 11, 13, 14, 15]; // Three different colours, or all four.

function rankChoices(required: number[], available: number[], wilds: number) {
  const unique = new Set<number>();
  const counts = [0, 0, 0, 0];
  // Once same-rank groups have been removed, the remaining tiles must belong
  // to runs. Encode the four counts, joker usage and optional-tile flag.
  function groups(first: number, wild: number, played: boolean) {
    const code = counts.reduceRight((key, n) => key * 5 + n, 0);
    const key = (code * 3 + wild) * 2 + Number(played);
    unique.add(key);
    for (let i = first; i < groupMasks.length; i++) {
      const mask = groupMasks[i]!;
      if (counts.some((n, c) => mask & (1 << c) && !n)) continue;
      for (let c = 0; c < 4; c++) if (mask & (1 << c)) counts[c]!--;
      groups(i, wild, played);
      for (let c = 0; c < 4; c++) if (mask & (1 << c)) counts[c]!++;
    }
  }
  function assign(color: number, wild: number, played: boolean) {
    if (color === 4) {
      groups(0, wild, played);
      return;
    }
    for (let n = required[color]!; n <= available[color]!; n++)
      for (let j = 0; j <= wilds - wild; j++) {
        counts[color] = n + j;
        assign(color + 1, wild + j, played || n > required[color]!);
      }
  }
  assign(0, 0, false);
  return Uint16Array.from(unique);
}

/** A negative result rules out even a partition that ignores joker release restrictions. */
export function createCoverCheck(signal?: AbortSignal) {
  const cache = new Map<number, Uint16Array>();
  return function mayCover(
    required: readonly number[],
    available: readonly number[],
    needExtra: boolean,
  ): boolean {
    const requiredWild = required[52]!,
      totalWild = available[52]!;
    const options = Array.from({ length: 13 }, (_, rank) => {
      const lower = [0, 1, 2, 3].map((c) => required[13 * c + rank]!);
      const upper = [0, 1, 2, 3].map((c) => available[13 * c + rank]!);
      const key = [...lower, ...upper].reduce((n, v) => 3 * n + v, totalWild);
      let choices = cache.get(key);
      if (!choices) {
        choices = rankChoices(lower, upper, totalWild);
        if (cache.size >= 512) cache.delete(cache.keys().next().value!);
        cache.set(key, choices);
      }
      return choices;
    });
    const failed = options.map(() => new Set<number>());
    let work = 0;
    // Each seven-bit field holds a colour's counts of length-one, length-two
    // and mature runs in base five (two natural copies and up to two jokers).
    function visit(
      rank: number,
      pending: number,
      usedWild: number,
      played: boolean,
    ): boolean {
      // This is a prune only. If the auxiliary computation is too large, the
      // original search remains authoritative.
      if (signal?.aborted) return true;
      if (rank === 13) {
        for (let c = 0; c < 4; c++)
          if (((pending >>> (7 * c)) & 127) % 25) return false;
        return (
          usedWild >= requiredWild &&
          (!needExtra || played || usedWild > requiredWild)
        );
      }
      const key = (pending * 3 + usedWild) * 2 + Number(played);
      if (failed[rank]!.has(key)) return false;
      for (const option of options[rank]!) {
        if (++work > 100000) return true;
        const wild = Math.floor(option / 2) % 3;
        if (usedWild + wild > totalWild) continue;
        let runs = Math.floor(option / 6);
        let next = 0,
          valid = true;
        for (let c = 0; c < 4; c++) {
          const field = (pending >>> (7 * c)) & 127;
          const one = field % 5,
            two = Math.floor(field / 5) % 5,
            mature = Math.floor(field / 25);
          const spare = (runs % 5) - one - two;
          runs = Math.floor(runs / 5);
          if (spare < 0) {
            valid = false;
            break;
          }
          // Joining adjacent runs is always valid in this relaxation, so keep
          // mature runs before starting new runs that still need two successors.
          const continued = Math.min(spare, mature);
          next |=
            (spare - continued + 5 * one + 25 * (two + continued)) << (7 * c);
        }
        if (
          valid &&
          visit(rank + 1, next, usedWild + wild, played || Boolean(option % 2))
        )
          return true;
      }
      failed[rank]!.add(key);
      return false;
    }
    return visit(0, 0, 0, false);
  };
}
