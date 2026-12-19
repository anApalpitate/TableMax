import type { ArtistId, ModernArtView } from './view';

// Both a first offer and a second painting can end a round before the sale.
// Use the public counts only. The caller has already checked the offered action.
export function closingOffer(
  view: Pick<ModernArtView, 'artists' | 'players'>,
  artistId: ArtistId,
) {
  if (view.artists.find((artist) => artist.id === artistId)?.playedCount === 4)
    return '第五幅';
  if (Object.values(view.players).reduce((n, p) => n + p.handCount, 0) === 1)
    return '最后一幅';
  return null;
}

/** currentValue remains authoritative; history stores increments, including the
 * current round once settled. Excluding that round prevents double counting. */
export function marketValueParts(
  artist: ModernArtView['artists'][number],
  round: number,
) {
  const historical = artist.history
    .slice(0, Math.max(0, round - 1))
    .reduce((total, value) => total + value, 0);
  return {
    historical,
    increment: artist.currentValue > 0 ? artist.currentValue - historical : 0,
    eligible: artist.currentValue > 0,
  };
}
