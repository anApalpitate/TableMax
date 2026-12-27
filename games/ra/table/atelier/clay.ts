import { Miniature } from '@tablemax/web-host';
export const {
  metal,
  stone,
  wood,
  inlay,
  glow,
  water,
  decal,
  circle,
  round,
  mesh,
  cache,
} = Miniature;
export type Mesh = Miniature.Mesh;
export type Clay = Miniature.Clay;
export const gold = metal(0xe5a039),
  edge = metal(0xffce70),
  bronze = metal(0x9d5121),
  copper = metal(0xc4672b);
export const ivory = stone(0xffdea1),
  sand = stone(0xd49857),
  sienna = stone(0x9f522f);
export const aqua = 0x2ac6bf,
  blue = 0x064f72,
  teal = 0x057980,
  mint = 0x7ce1cd,
  ink = 0x102f41,
  black = 0x191c29;
export const ruby = 0xb83421,
  coral = 0xe75b29,
  cream = 0xffedb8;
