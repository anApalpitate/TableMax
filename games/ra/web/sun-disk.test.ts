import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { SunDisk } from './art';

function renderDisk(value?: number) {
  const props = value === undefined ? {} : { value };
  const markup = renderToStaticMarkup(createElement(SunDisk, props));
  const image = markup.match(/<img\b[^>]*>/)?.[0];
  const src = image?.match(/\bsrc="([^"]+)"/)?.[1];
  if (!src) throw new Error('Missing sun disk image');
  return { markup, image, src };
}

it('keeps every playable denomination distinguishable and labelled', () => {
  const faces = new Set<string>();
  for (let value = 1; value <= 16; value++) {
    const { image, src } = renderDisk(value);
    expect(image).toContain('alt="' + value + '"');
    faces.add(src);
  }
  expect(faces.size).toBe(16);
  expect(faces.has(renderDisk().src)).toBe(false);
});
it('keeps used disks anonymous', () => {
  const { markup, image } = renderDisk();
  expect(markup).not.toContain('data-value=');
  expect(image).toContain('alt="已用太阳盘"');
});
