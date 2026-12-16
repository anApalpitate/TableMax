// The faces differ only in the number and its accessible name.
// Build each URI once from the fixed range, never from player-supplied text.
const rays = Array.from(
  { length: 12 },
  (_, i) => `<path d="M64 17v7" transform="rotate(${i * 30} 64 64)"/>`,
).join('');

const faces = Array.from({ length: 16 }, (_, index) => {
  const value = index + 1;
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="太阳圆盘 ${value}">`,
    '<circle cx="64" cy="64" r="60" fill="#174B61" stroke="#102E42" stroke-width="4"/>',
    '<circle cx="64" cy="64" r="51" fill="#FFD472" stroke="#D5953B" stroke-width="3"/>',
    `<g fill="none" stroke="#A85421" stroke-linecap="round" stroke-width="2.5">${rays}</g>`,
    `<text x="64" y="65" text-anchor="middle" dominant-baseline="central" fill="#142F46" font-family="Arial, sans-serif" font-size="52" font-weight="700">${value}</text>`,
    '</svg>',
  ].join('');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
});

export function sunDiskFace(value: number) {
  return faces[value - 1];
}
