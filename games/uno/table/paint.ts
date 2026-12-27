import type { Card, Color } from '../types';
import { COLORS } from '../types';

export const paint: Record<Color, string> = {
  red: '#e1373e',
  yellow: '#ffc639',
  green: '#14945e',
  blue: '#1971d7',
};
export const pigment = (c: Color) => Number.parseInt(paint[c].slice(1), 16);
export const symbols: Record<Color, string> = {
  red: '●',
  yellow: '◆',
  green: '▲',
  blue: '■',
};
export const seatColors = [
  0xdb3933, 0x0875b4, 0xe19012, 0x048769, 0x934bb7, 0xd95096,
];
export const seatInk = (i: number) =>
  '#' + seatColors[i]!.toString(16).padStart(6, '0');
export const glyph = (card: Card) => {
  switch (card.kind) {
    case 'number':
      return String(card.value);
    case 'reverse':
      return '⇄';
    case 'skip':
      return '⊘';
    case 'draw-two':
      return '+2';
    case 'wild-draw-four':
      return '+4';
    case 'wild':
      return '✦';
  }
};
export function stamp(card: Card | null) {
  if (!card) return 54;
  if (!card.color) return card.kind === 'wild' ? 52 : 53;
  return (
    COLORS.indexOf(card.color) * 13 +
    (card.kind === 'number'
      ? card.value!
      : card.kind === 'draw-two'
        ? 12
        : card.kind === 'skip'
          ? 11
          : 10)
  );
}

/** Painted once, then shared by all instances of the same face. A card's
 * visual index carries no identity and never selects a card from a hand. */
export function enamel() {
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = 2048;
  const p = atlas.getContext('2d')!;
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string,
  ) {
    p.beginPath();
    p.roundRect(x, y, w, h, r);
    p.fillStyle = fill;
    p.fill();
  }
  function words(
    x: number,
    y: number,
    text: string,
    size: number,
    ink: string,
    wide: number,
    outline = false,
  ) {
    p.font =
      'italic 1000 ' +
      size +
      'px "Arial Black",Arial,"Microsoft YaHei",sans-serif';
    p.textAlign = 'center';
    p.textBaseline = 'middle';
    p.lineJoin = 'round';
    const m = p.measureText(text),
      mid = y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    if (outline) {
      p.strokeStyle = '#192535';
      p.lineWidth = 13;
      p.strokeText(text, x - 1, mid + 7, wide);
      p.fillStyle = '#192535';
      p.fillText(text, x - 1, mid + 7, wide);
      p.lineWidth = 7;
      p.strokeText(text, x, mid, wide);
    }
    p.fillStyle = ink;
    p.fillText(text, x, mid, wide);
  }
  for (let n = 0; n <= 54; n++) {
    const c = n < 52 ? COLORS[Math.floor(n / 13)] : undefined;
    const g =
      n < 52
        ? n % 13 < 10
          ? String(n % 13)
          : n % 13 === 10
            ? '⇄'
            : n % 13 === 11
              ? '⊘'
              : '+2'
        : n === 52
          ? '✦'
          : '+4';
    const back = n === 54;
    p.save();
    p.translate((n % 8) * 256, Math.floor(n / 8) * 256);
    p.scale(1, 256 / 352);
    rect(0, 0, 256, 352, 25, '#fff9e7');
    rect(10, 10, 236, 332, 18, c ? paint[c] : back ? '#073e4e' : '#162337');
    p.save();
    p.clip();
    if (back || !c) {
      for (let k = 0; k < 4; k++) {
        p.beginPath();
        p.moveTo(128, 176);
        p.arc(
          128,
          176,
          back ? 86 : 107,
          (k * Math.PI) / 2 - 0.27,
          ((k + 1) * Math.PI) / 2 - 0.31,
        );
        p.fillStyle = paint[COLORS[k]!]!;
        p.fill();
      }
      if (back) {
        p.lineWidth = 8;
        p.strokeStyle = '#fff0be';
        p.beginPath();
        p.arc(128, 176, 91, 0, Math.PI * 2);
        p.stroke();
        p.beginPath();
        p.arc(128, 176, 63, 0, Math.PI * 2);
        p.fillStyle = '#053446';
        p.fill();
        p.fillStyle = '#fff1c5';
        p.fill(new Path2D('M139 123L91 180H121L109 231L166 164H135Z'));
        for (let row = 0; row < 2; row++)
          for (let i = 0; i < 12; i++)
            for (let j = 0; j < 2; j++) {
              if ((i + j) % 2 === 0)
                p.fillRect(21 + i * 18, 28 + row * 261 + j * 18, 18, 18);
            }
      }
    } else {
      p.fillStyle = '#fffbd74a';
      for (let i = 0; i < 3; i++) {
        p.save();
        p.translate(-35, 176 + i * 36);
        p.rotate(-0.63);
        p.fillRect(0, 0, 420, i === 1 ? 14 : 5);
        p.restore();
      }
      const shine = p.createLinearGradient(0, 0, 248, 320);
      shine.addColorStop(0, '#ffffff11');
      shine.addColorStop(0.54, '#ffffff31');
      shine.addColorStop(1, '#00153622');
      p.fillStyle = shine;
      p.fillRect(0, 0, 256, 352);
    }
    p.restore();
    if (!back) {
      const dark = c === 'yellow';
      words(
        125,
        176,
        g,
        g.length > 1 ? 128 : g === '⇄' ? 151 : 178,
        '#fffeee',
        197,
        true,
      );
      if (g === '6' || g === '9') rect(85, 257, 88, 9, 4, '#fff9e7');
      for (let i = 0; i < 2; i++) {
        p.save();
        if (i) {
          p.translate(256, 352);
          p.rotate(Math.PI);
        }
        words(43, 47, g, 53, dark ? '#263147' : '#fffbe9', 56);
        if (c) words(43, 96, symbols[c], 40, dark ? '#263147' : '#fffbe9', 43);
        else
          for (let k = 0; k < 4; k++)
            rect(
              30 + (k % 2) * 14,
              78 + Math.floor(k / 2) * 14,
              12,
              12,
              3,
              paint[COLORS[k]!]!,
            );
        p.restore();
      }
    }
    p.restore();
  }
  return atlas;
}
