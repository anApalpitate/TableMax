import type { MeldPattern } from '../shared/solver';

// The extra entry in the per-face array is always zero, including at both rank boundaries.
const missing = 53;
const neighbors = Array.from({ length: 52 }, (_, face) => {
  const rank = face % 13;
  return [-2, -1, 1, 2].map((step) =>
    rank + step < 0 || rank + step >= 13 ? missing : face + step,
  );
});

export function scoreMeldBranches(
  patterns: readonly MeldPattern[],
  available: readonly number[],
  weights: readonly number[],
) {
  const remaining = Uint8Array.from([...available, 0]);
  const colorsAtRank = new Uint8Array(13);
  const occupied: number[] = [];
  for (let face = 0; face < 52; face++) {
    if (!remaining[face]) continue;
    occupied.push(face);
    colorsAtRank[face % 13]!++;
  }
  const scores = new Map<MeldPattern, number>();
  for (const pattern of patterns) {
    let lastCopies = 0;
    for (const face of pattern.natural) {
      remaining[face]!--;
      if (remaining[face] !== 0) continue;
      colorsAtRank[face % 13]!--;
      lastCopies++;
    }
    let isolated = 0,
      unsupported = 0,
      singleOption = 0,
      doubles = 0;
    for (const face of occupied) {
      const copies = remaining[face]!;
      if (!copies) continue;
      const near = neighbors[face]!;
      const previous = remaining[near[1]!]! > 0,
        next = remaining[near[2]!]! > 0;
      const runs =
        Number(previous && remaining[near[0]!]! > 0) +
        Number(previous && next) +
        Number(next && remaining[near[3]!]! > 0);
      const otherColors = colorsAtRank[face % 13]! - 1;
      const groups = otherColors === 3 ? 4 : Number(otherColors === 2);
      const ways = runs + groups;
      if (!previous && !next && !otherColors) isolated += copies;
      if (!ways) unsupported += copies;
      if (ways === 1) singleOption += copies;
      if (copies === 2) doubles++;
    }
    const jokers = available[52]! - pattern.joker.length;
    const features = [
      Number(pattern.kind === 'run'),
      pattern.natural.length / 13,
      pattern.points / 120,
      pattern.joker.length / 2,
      jokers / 2,
      isolated / 10,
      unsupported / 20,
      singleOption / 30,
      doubles / 20,
      Number(unsupported > 0 && jokers === 0),
      (pattern.joker.length * unsupported) / 20,
      lastCopies / 13,
    ];
    let score = 0;
    for (let i = 0; i < features.length; i++)
      score += features[i]! * weights[i]!;
    scores.set(pattern, score);
    for (const face of pattern.natural) {
      if (!remaining[face]) colorsAtRank[face % 13]!++;
      remaining[face]!++;
    }
  }
  return scores;
}
