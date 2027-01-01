import type { ManilaView } from '../rules/view';

// A confirmation only binds the price currently on the table.
export function awaitingBid(auction: ManilaView['auction'], seat: string) {
  return auction.highBidder !== seat && !auction.passed.includes(seat);
}
