import {
  cargo,
  destination,
  grades,
  names,
  occupier,
  sum,
  type BoatView,
  type ManilaView,
  type VoyageResult,
} from './voyage';

export const incoming = {
  cargo: '货船分红',
  piracy: '海盗掠夺',
  port: '港口',
  shipyard: '修船坞',
  insurance: '承保金',
};
export const outgoing = {
  auction: '竞拍',
  shares: '购股',
  placement: '派遣',
  insurance: '保险理赔',
};
export type Line = { label: string; amount: number };
function lines<T extends Record<string, number>>(
  totals: T,
  titles: { [K in keyof T]: string },
  direction: 1 | -1,
): Line[] {
  return (Object.keys(totals) as (keyof T)[])
    .filter((k) => totals[k])
    .map((k) => ({ label: titles[k], amount: totals[k]! * direction }));
}
/** Settlement income alone omits all spending before the last throw. */
export function account(record: VoyageResult, id: string) {
  const entry = record.finance?.players[id];
  if (!entry) return null;
  const income = sum(entry.income),
    expense = sum(entry.expenses);
  const net = entry.closingCash - entry.openingCash;
  const loan = entry.borrowed - entry.redeemed;
  const items = [
    ...lines(entry.income, incoming, 1),
    ...lines(entry.expenses, outgoing, -1),
    ...(entry.borrowed ? [{ label: '质押借款', amount: entry.borrowed }] : []),
    ...(entry.redeemed ? [{ label: '赎回', amount: -entry.redeemed }] : []),
  ];
  return { entry, income, expense, net, loan, items };
}
export function nextGrade(value: number) {
  return (
    grades[Math.min(grades.length - 1, grades.indexOf(value) + 1)] ?? value
  );
}
export function priceChange(
  g: ManilaView,
  record: VoyageResult,
  cargo: BoatView['cargo'],
) {
  const price = g.market[cargo];
  const before = record.port.includes(cargo)
    ? grades[grades.indexOf(price) - 1]
    : undefined;
  return before !== undefined ? '₱' + before + ' → ₱' + price : '₱' + price;
}
export function insurers(g: ManilaView) {
  const by = occupier(g, 'insurance');
  let cost = 0;
  const invoice = g.boats
    .filter((b) => b.destination === 'shipyard')
    .sort((a, b) => a.destinationIndex! - b.destinationIndex!)
    .map((b) => {
      const job = g.spaces.find(
        (s) => s.kind === 'shipyard' && s.index === b.destinationIndex,
      )!;
      const self = !!by && job.occupant === by;
      const amount = self ? 0 : job.payout!;
      if (by) cost += amount;
      return { name: destination(b), b, job, by, self, amount };
    });
  const actual = by
    ? g.result?.finance?.players[by]?.expenses.insurance
    : undefined;
  return {
    by,
    invoice,
    cost,
    actual,
    covered: actual === undefined ? null : Math.max(0, cost - actual),
  };
}
/** Recipients are the workers present at the time of the saved result.
 * A person can own several paid berths. No missing crew are reconstructed. */
export function route(g: ManilaView, b: BoatView) {
  const recipients = b.plundered
    ? g.spaces
        .filter((s) => s.kind === 'pirate' && s.occupant)
        .map((s) => s.occupant!)
    : b.destination === 'port'
      ? b.crew
      : [];
  const unit = recipients.length
    ? cargo(g, b.cargo).payout / recipients.length
    : 0;
  const credits = [...new Set(recipients)].map((id) => ({
    id,
    amount: unit * recipients.filter((x) => x === id).length,
  }));
  const job = g.spaces.find(
    (s) => s.kind === b.destination && s.index === b.destinationIndex,
  );
  const ownDamage =
    !!job?.occupant &&
    job.kind === 'shipyard' &&
    job.occupant === occupier(g, 'insurance');
  const name =
    names[b.cargo] + (b.plundered ? '被掠' : '') + ' → ' + destination(b);
  return { name, unit, credits, job, ownDamage };
}

/** Cash which actually originated on a ship or in its occupied berth.
 * The insurer can be asked to finance the repair after these credits. */
export function remittances(g: ManilaView) {
  if (!g.result?.finance && g.payment?.reason !== 'insurance') return [];
  return g.boats.flatMap((b) => {
    const receipt = route(g, b);
    const payments = [...receipt.credits];
    if (receipt.job?.occupant && !receipt.ownDamage && receipt.job.payout)
      payments.push({ id: receipt.job.occupant, amount: receipt.job.payout });
    return payments.map((pay) => ({
      from: b.cargo,
      seat: g.seatOrder.indexOf(pay.id),
      amount: pay.amount,
    }));
  });
}
