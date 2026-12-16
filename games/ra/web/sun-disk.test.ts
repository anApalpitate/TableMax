import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import backUrl from '../../../assets/games/ra/sun-back.svg?url';
import { SunDisk } from './art';

function renderDisk(value?: number) {
  const props = value === undefined ? {} : { value };
  const markup = renderToStaticMarkup(createElement(SunDisk, props));
  const image = markup.match(/<img\b[^>]*>/)?.[0];
  expect(image).toContain('draggable="false"');
  const src = image?.match(/\bsrc="([^"]+)"/)?.[1];
  if (!src) throw new Error('Missing sun disk image');
  return { markup, image, src };
}

it('renders all sixteen numbered faces as the original SVG bytes without a separate image request', () => {
  const prefix = 'data:image/svg+xml;charset=utf-8,';
  for (let value = 1; value <= 16; value++) {
    const { markup, image, src } = renderDisk(value);
    expect(markup).toContain('data-value="' + value + '"');
    expect(image).toContain('alt="' + value + '"');
    expect(src.startsWith(prefix)).toBe(true);
    const id = String(value).padStart(2, '0');
    const original = readFileSync('assets/games/ra/sun-' + id + '.svg');
    expect(Buffer.from(decodeURIComponent(src.slice(prefix.length)))).toEqual(
      original,
    );
  }
});

it('keeps the back on the existing asset path without exposing a number', () => {
  const { markup, image, src } = renderDisk();
  expect(markup).not.toContain('data-value=');
  expect(image).toContain('alt="已用太阳盘"');
  // Vitest inlines this asset. Compare its real rendered URL, including HTML escaping.
  const expected = renderToStaticMarkup(createElement('img', { src: backUrl }));
  expect(expected).toContain('src="' + src + '"');
});
