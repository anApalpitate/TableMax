export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Mode = 'valley' | 'camp' | 'podium';
const box = (cx: number, cy: number, w: number, h: number): Rect => ({
  x: cx - w / 2,
  y: cy - h / 2,
  w,
  h,
});
export const mid = (r: Rect) => r.x + r.w / 2;
export const base = (r: Rect) => r.y + r.h;
export const style = (r: Rect) => ({
  left: r.x,
  top: r.y,
  width: r.w,
  height: r.h,
});
function fieldBoard(
  cx: number,
  cy: number,
  wide: number,
  high: number,
  player: boolean,
  score: boolean,
) {
  const nameH =
    player && !score
      ? 0
      : Math.max(player ? 30 : 26, Math.min(wide * 0.12, high * 0.16));
  const bottom = high - nameH;
  const w = Math.min(wide, bottom * (player ? 1.91 : 2.16));
  const h = Math.min(bottom, w * (player ? 0.75 : 0.69));
  const frame = box(cx, cy - nameH * 0.48, w, h);
  const caption = box(cx, base(frame) + nameH * 0.43, w * 0.97, nameH);
  const inner = Math.min(w * 0.049, h * 0.079);
  const gap = Math.max(4, Math.min(w * 0.021, h * 0.053));
  const cw = (w - inner * 2 - gap * 2) / 3,
    ch = (h - inner * 2 - gap) / 2;
  const slots = Array.from({ length: 6 }, (_, i) => ({
    x: frame.x + inner + (i % 3) * (cw + gap),
    y: frame.y + inner + Math.floor(i / 3) * (ch + gap),
    w: cw,
    h: ch,
  }));
  return { frame, caption, slots };
}
export function landscape(
  w: number,
  h: number,
  count: number,
  publicTable: boolean,
  score: boolean,
) {
  const unit = Math.max(0.4, Math.min(h / 700, w / 1060));
  const top = Math.max(48, Math.round(63 * unit));
  const foot = Math.max(57, Math.round(75 * unit));
  const tiny = h < 470 || w < 740;
  const playable = h - top - foot;
  const centerY = top + playable * 0.52;
  const boards: ReturnType<typeof fieldBoard>[] = [];
  let stage: Rect;
  let piles: Rect;
  let mode: Mode;
  if (publicTable) {
    // In clockwise order seen from the front, the two banks run in opposite directions.
    const left = Math.ceil(count / 2);
    const bank = Math.min(w * 0.319, (h - top) * 0.7);
    const margin = Math.min(w * 0.039, h * 0.063);
    const head = top + Math.min(h * 0.061, playable * 0.105);
    const bottom = h - Math.max(10, h * 0.028);
    for (let i = 0; i < count; i++) {
      const west = i < left;
      const levels = west ? left : count - left;
      const steps = (bottom - head) / levels;
      const cy = head + steps * ((west ? left - i - 1 : i - left) + 0.5);
      const edge = margin + bank / 2;
      boards.push(
        fieldBoard(west ? edge : w - edge, cy, bank, steps * 0.9, false, score),
      );
    }
    const width = w - 2 * (bank + margin) - w * 0.013;
    stage = box(
      w / 2,
      top + playable * (score ? 0.5 : 0.27),
      width,
      playable * (score ? 0.94 : 0.525),
    );
    piles = box(w / 2, top + playable * 0.762, width * 0.97, playable * 0.35);
    mode = score ? 'podium' : 'valley';
  } else {
    const space = Math.min(w * 0.946, playable * 3.07);
    const width = Math.min(space * 0.572, playable * 1.64);
    const left = (w - space) / 2;
    const cx = w - left - width / 2;
    boards.push(
      fieldBoard(
        cx,
        centerY,
        width,
        playable * (tiny ? 0.91 : 0.875),
        true,
        score,
      ),
    );
    stage = box(
      left + (space - width) * 0.466,
      centerY - (tiny ? 0 : playable * 0.015),
      (space - width) * 0.902,
      playable * 0.94,
    );
    piles = box(mid(stage), centerY, stage.w, playable * 0.78);
    mode = score ? 'podium' : 'camp';
  }
  const sourceWidth = Math.min(piles.w * 0.46, piles.h * 0.81);
  const sourceHeight = Math.min(piles.h * 0.89, sourceWidth * 1.21);
  const sources = [-1, 1].map((dir) =>
    box(
      mid(piles) + dir * sourceWidth * 0.55,
      piles.y + piles.h * 0.486,
      sourceWidth,
      sourceHeight,
    ),
  );
  return {
    w,
    h,
    unit,
    tiny,
    top,
    foot,
    playable,
    boards,
    stage,
    piles,
    sources,
    mode,
    publicTable,
    score,
  };
}
export type Layout = ReturnType<typeof landscape>;
export type Board = Layout['boards'][number];
