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
// The illustration, impact rosette and coin must share one projection.
// Reserve the caption or two preview rows before centering the whole pair.
export function rocketPose({ stage, unit }: Layout, preview = false) {
  const footer = preview ? Math.max(80, unit * 82) : Math.max(44, unit * 47);
  const room = Math.max(1, stage.h - footer);
  const size = Math.min(room * 0.97, stage.w * 0.8);
  const hull = size * 0.72;
  const diameter = Math.min(stage.w * 0.31, room * 0.53);
  const gap = Math.min(stage.w * 0.065, size * 0.13);
  const left = (stage.w - hull - gap - diameter) / 2;
  const centerY = room * 0.5;
  // The window centre is at 47.331% of the artwork height.
  const eye = centerY - (0.5 - 0.47331) * size;
  return {
    group: box(left + hull / 2, centerY, hull, size),
    coin: box(left + hull + gap + diameter / 2, eye, diameter, diameter),
  };
}
export const mid = (r: Rect) => r.x + r.w / 2;
// Project the wooden platform and portrait from the same anchor. The
// visible cap is six world units above the drum's construction plane.
export const standCentre = (l: Layout) => l.stage.h * (l.score ? 0.665 : 0.827);
export const standContact = (l: Layout) =>
  standCentre(l) -
  6 * l.unit * Math.sqrt(1 - (l.publicTable ? 0.744 : 0.653) ** 2);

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
      : Math.max(player ? 30 : 28, Math.min(wide * 0.14, high * 0.155));
  // Measure the lacquer tray from the six 5:7 cards, including their shadows.
  // The hit rectangles follow the real card positions as the viewport changes.
  const limit = Math.min(high - nameH, wide / 1.075);
  const inner = Math.max(6, limit * 0.05);
  const gap = Math.max(5, limit * 0.026);
  const ch = Math.min(
    (high - nameH - 2 * inner - gap) / 2,
    ((wide - 2 * inner - 2 * gap) * 7) / 15,
  );
  const cw = (ch * 5) / 7;
  const w = cw * 3 + inner * 2 + 2 * gap;
  const h = ch * 2 + 2 * inner + gap;
  const frame = box(cx, cy - nameH * 0.48, w, h);
  const caption = box(cx, base(frame) + nameH * 0.45, player ? w : wide, nameH);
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
  const centerY = top + playable * 0.49;
  const boards: ReturnType<typeof fieldBoard>[] = [];
  let stage: Rect;
  let piles: Rect;
  let mode: Mode;
  if (publicTable) {
    const head = top + Math.max(6, h * 0.016);
    const bottom = h - Math.max(9, h * 0.02);
    // With five or six seats, two rows leave enough height for readable
    // cards. Continue clockwise from the lower left around the outside.
    const crowded = count >= 5 && w >= 960 && w / h > 1.38;
    const bay = crowded ? w * 0.266 : Math.min(w * 0.37, (h - top) * 0.75);
    const center = crowded ? w - bay / 2 : w / 2;
    const margin = w * 0.015;
    const column = (w - bay - margin * 2) / (crowded ? 3 : 2);
    const left = Math.ceil(count / 2);
    for (let i = 0; i < count; i++) {
      const west = i < left;
      const levels = crowded ? 2 : west ? left : count - left;
      const step = (bottom - head) / levels;
      const row = crowded
        ? i === 0 || i >= 4
          ? 1
          : 0
        : west
          ? left - i - 1
          : i - left;
      const x = crowded ? (i === 0 ? 0 : i < 4 ? i - 1 : 6 - i) : west ? 0 : 1;
      const cx = margin + (x + 0.5) * column + (!crowded && !west ? bay : 0);
      boards.push(
        fieldBoard(
          cx,
          head + (row + 0.5) * step,
          column * 0.96,
          step * 0.968,
          false,
          score,
        ),
      );
    }
    const width = bay * 0.925;
    stage = box(
      center,
      top + playable * (score ? 0.5 : 0.27),
      width,
      playable * (score ? 0.94 : 0.525),
    );
    piles = box(center, top + playable * 0.762, width * 0.97, playable * 0.35);
    mode = score ? 'podium' : 'valley';
  } else {
    const height = playable * 0.963;
    const width = Math.min(w * 0.54, height * 1.105);
    const focus = Math.min(w - width - w * 0.074, playable * 1.35);
    const gap = Math.min(w * 0.07, playable * 0.15);
    const left = (w - width - focus - gap) / 2;
    const center = left + focus / 2;
    boards.push(
      fieldBoard(
        left + focus + gap + width / 2,
        centerY,
        width,
        height,
        true,
        score,
      ),
    );
    stage = box(center, centerY, focus, playable * 0.94);
    piles = box(center, centerY, focus, playable * 0.88);
    mode = score ? 'podium' : 'camp';
  }
  const sourceHeight = Math.min(piles.h * 0.94, piles.w * 0.76);
  const sourceWidth = sourceHeight * 0.601;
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
