import { tileNames } from '../../../../games/ra/rules/data';

const pictures = import.meta.glob<string>(
  '../../../../assets/games/ra/tiles/*.webp',
  { eager: true, query: '?url', import: 'default' },
);
const sounds = import.meta.glob<string>(
  '../../../../assets/games/ra/audio/{draw,bid,open,won,clear,hold,god,disaster,epoch,arrival}.flac',
  { eager: true, query: '?url', import: 'default' },
);
export type Sound =
  | 'draw'
  | 'bid'
  | 'open'
  | 'won'
  | 'clear'
  | 'hold'
  | 'god'
  | 'disaster'
  | 'epoch'
  | 'arrival';
export const art = (face: string) =>
  pictures['../../../../assets/games/ra/tiles/' + face + '.webp']!;
export const audio = (key: Sound) =>
  sounds['../../../../assets/games/ra/audio/' + key + '.flac']!;

export const faces = Object.keys(tileNames);
export const faceIndex = (f: string) => faces.indexOf(f);
export const digitIndex = (v: number) => faces.length + v;
export const scarabIndex = digitIndex(17);

export const bitmaps = new Map<string, HTMLImageElement>();
let illustrations: Promise<void> | undefined;
export function fetchArt() {
  return (illustrations ??= Promise.all(
    faces.map(async (name) => {
      const image = new Image();
      image.src = art(name);
      await image.decode();
      bitmaps.set(name, image);
    }),
  )
    .then(() => {})
    .catch((e) => {
      illustrations = undefined;
      throw e;
    }));
}

/** The stone faces come straight from the project. The enamel stamps, die
 * numbers and radiating cuts are local engraving for the cast 3D pieces. */
export function engrave() {
  const c = document.createElement('canvas');
  c.width = c.height = 2048;
  const p = c.getContext('2d')!;
  const stamp = (i: number, draw: () => void) => {
    p.save();
    p.translate((i % 8) * 256 + 128, Math.floor(i / 8) * 256 + 128);
    draw();
    p.restore();
  };
  for (const [name, image] of bitmaps)
    stamp(faceIndex(name), () => p.drawImage(image, -128, -128, 256, 256));
  for (let i = 1; i <= 16; i++) {
    stamp(digitIndex(i), () => {
      p.textAlign = 'center';
      p.textBaseline = 'middle';
      p.font = '900 ' + (i < 10 ? 201 : 175) + 'px Georgia, Cambria, serif';
      const m = p.measureText(String(i));
      const dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) * 0.5;
      p.fillStyle = '#fff7b6';
      p.lineWidth = 5;
      p.strokeStyle = '#fff2a4';
      p.strokeText(String(i), 0, dy + 1, 226);
      p.fillText(String(i), 0, dy + 3, 226);
      p.fillStyle = '#381700';
      p.fillText(String(i), 0, dy - 3, 226);
      p.fillStyle = '#102f3f';
      p.fillText(String(i), 0, dy, 226);
    });
  }
  stamp(scarabIndex, () => {
    p.fillStyle = '#eda741';
    p.strokeStyle = '#fbd582';
    p.lineWidth = 7;
    for (let s = 0; s < 2; s++) {
      p.scale(-1, 1);
      p.beginPath();
      p.moveTo(0, 18);
      p.lineTo(65, -10);
      p.lineTo(98, -58);
      p.lineTo(68, -95);
      p.lineTo(59, -87);
      p.stroke();
      p.beginPath();
      p.moveTo(37, 4);
      p.lineTo(78, 28);
      p.lineTo(107, 11);
      p.stroke();
      p.beginPath();
      p.moveTo(19, 42);
      p.lineTo(74, 59);
      p.lineTo(78, 104);
      p.lineTo(52, 93);
      p.stroke();
      p.beginPath();
      p.moveTo(5, -9);
      p.quadraticCurveTo(103, 21, 6, 98);
      p.closePath();
      p.fill();
    }
    p.beginPath();
    p.moveTo(-46, -7);
    p.quadraticCurveTo(0, -78, 46, -7);
    p.quadraticCurveTo(0, -26, -46, -7);
    p.fill();
    p.beginPath();
    p.arc(0, -74, 27, 0, Math.PI * 2);
    p.fillStyle = '#e56530';
    p.fill();
    p.stroke();
  });
  return c;
}
