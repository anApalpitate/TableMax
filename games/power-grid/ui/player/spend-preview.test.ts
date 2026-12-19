import { createRequire } from 'node:module';
import { createElement, type ReactNode } from 'react';
import { expect, it } from 'vitest';
import { SpendPreview } from './SpendPreview';

const { renderToStaticMarkup } = createRequire(
  new URL('../../../../packages/web-host/package.json', import.meta.url),
)('react-dom/server') as { renderToStaticMarkup(element: ReactNode): string };

function preview(props: Parameters<typeof SpendPreview>[0]) {
  return renderToStaticMarkup(createElement(SpendPreview, props)).replace(
    /<[^>]*>/g,
    '',
  );
}

it('projects only authorized balances and distinguishes an auction from a purchase', () => {
  expect(preview({ cash: undefined, amount: 10, floor: 10, bid: true })).toBe(
    '',
  );
  expect(preview({ cash: 12, amount: 12, floor: 7, bid: true })).toBe(
    '最低 7 E竞得后余 0 E',
  );
  expect(preview({ cash: 23, amount: 12, limit: 4 })).toBe(
    '最多 4 份支付后余 11 E',
  );
  expect(preview({ cash: 23, amount: 42 })).toBe('还差 19 E');
});

it('withholds the projected amount when a price or quantity is invalid', () => {
  expect(preview({ cash: 44, amount: undefined, bid: true })).toBe(
    '请核对报价',
  );
  expect(preview({ cash: 44, amount: undefined })).toBe('请核对数量');
});
