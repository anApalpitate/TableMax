import { Miniature as K } from '@tablemax/web-host';
import type { UnoView, Card } from '../types';

export type Box = { x: number; y: number; w: number; h: number };
export type Panel = 'pit' | 'track' | 'dial' | 'finish';
export function fitted(
  w: number,
  h: number,
  publicTable: boolean,
  n: number,
  hand: number,
  panel: Panel,
) {
  const bar = Math.max(46, Math.min(h * 0.112, 86)),
    inner = h - bar;
  const lens = new K.Lens(
    w,
    h,
    publicTable ? 0.99 : panel === 'dial' ? 1.12 : 1.018,
  );
  const compact = h < 425 || w < 780;
  const scale = Math.min(w / 844, h / 390);
  const top = bar + inner * 0.242;
  const size = Math.min(inner * 0.315, w * 0.16);
  const side = Math.max(46, Math.min(w * 0.076, h * 0.159));
  const tray = Math.min(inner * 0.365, w * 0.234);
  const laneY = h - tray * 0.512;
  const cw = Math.min(tray * 0.584, w * 0.135);
  const available = w - side * 2 - 23;
  const max = Math.max(
    3,
    Math.floor((available - cw) / Math.max(44, cw * 0.55)) + 1,
  );
  const count = Math.min(hand, max);
  const step = Math.min(cw * 1.08, (available - cw) / Math.max(1, count - 1));
  const cardBox = (i: number, length = count): Box => {
    const spacing =
      length === count
        ? step
        : Math.min(cw * 1.08, (available - cw) / Math.max(1, length - 1));
    const dx = i - (length - 1) * 0.5;
    return {
      x: w * 0.5 + spacing * dx,
      y: laneY + Math.min(6, h * 0.011) * (dx / Math.max(1, length * 0.5)) ** 2,
      w: cw,
      h: cw * 1.375,
    };
  };
  const desk = { x: w * 0.5, y: bar + inner * 0.45 };
  const points = Array.from({ length: n }, (_, i) => {
    const angle =
      (i / n) * K.tau - Math.PI / 2 - (n % 2 === 0 ? Math.PI / n : 0);
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    return {
      angle,
      x: desk.x + dx * w * 0.372,
      y: desk.y + dy * inner * 0.353,
      dx,
      dy,
    };
  });
  const across = Math.min(w * 0.148, inner * 0.2);
  const d = Math.min(inner * 0.323, w * 0.166);
  const card = (x: number, y: number, len: number): Box => ({
    x,
    y,
    w: len * 0.724,
    h: len,
  });
  const draw = publicTable
    ? card(w * 0.395, desk.y, d)
    : card(w * 0.154, top, size * 0.83);
  const topCard = publicTable
    ? card(w * 0.59, desk.y, d)
    : card(w * 0.43, top, size);
  const dial = Math.min(inner * 0.405, w * 0.23);
  const pivot = { x: w * 0.501, y: bar + inner * 0.48 };
  const buttons = [
    [-0.695, 0],
    [0, -0.665],
    [0.695, 0],
    [0, 0.676],
  ].map(([x, y]) => ({
    x: pivot.x + x! * dial,
    y: pivot.y + y! * dial,
    w: Math.max(48, 0.492 * dial),
    h: Math.max(48, 0.492 * dial),
  }));
  return {
    w,
    h,
    bar,
    inner,
    top,
    lens,
    scale,
    compact,
    tray,
    laneY,
    cw,
    side,
    step,
    count,
    max,
    cardBox,
    desk,
    points,
    across,
    draw,
    topCard,
    dial,
    pivot,
    buttons,
    publicTable,
    panel,
  };
}
export type Frame = ReturnType<typeof fitted>;
export const fanAngle = (i: number, count: number) =>
  (i - (count - 1) / 2) * 0.014;
export function pileOrder(hand: Card[], ids: readonly string[]) {
  const fresh = hand.filter((c) => !ids.includes(c.id));
  const rest = ids.flatMap((id) => hand.find((c) => c.id === id) ?? []);
  return rest.concat(fresh);
}
export const nameFor = (g: UnoView, seatId: string | null, labels: string[]) =>
  seatId ? (labels[g.seatOrder.indexOf(seatId)] ?? '') : '';
export function cardHint(card: Card) {
  switch (card.kind) {
    case 'draw-two':
      return '加 2';
    case 'wild-draw-four':
      return '万能加 4';
    case 'reverse':
      return '反转';
    case 'skip':
      return '跳过';
    case 'wild':
      return '变色';
    default:
      return String(card.value);
  }
}
