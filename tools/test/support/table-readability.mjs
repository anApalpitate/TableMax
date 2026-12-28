// Synthetic nicknames at the platform limit. The metrics retain selectors only.
export const names = [
  '八个汉字测试玩家',
  'SixteenLetterABC',
  '云帆ArtStudio12',
  '林间',
  '山雀',
  '星河',
  '秋风',
  '夏雨',
  '冬雪',
  '春水',
];

// Self-contained so the browser can run this against the live page.
export function measureTableReading(root) {
  const doc = root.ownerDocument;
  const field =
    [...doc.querySelectorAll('dialog[open]')].at(-1) ??
    root.querySelector('[role="dialog"][aria-modal=true]') ??
    root.querySelector('main.spatial-table > .table-notice') ??
    root.querySelector('.pk-whole') ??
    root.querySelector('.table-playfield');
  const rect = (e) => e.getBoundingClientRect();
  const visible = (e) => {
    const b = rect(e);
    return (
      b.width > 0 &&
      b.height > 0 &&
      b.top < innerHeight &&
      b.left < innerWidth &&
      b.right > 0 &&
      b.bottom > 0 &&
      e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      !e.closest('[inert],[hidden]')
    );
  };
  const hits = [
    ...field.querySelectorAll('button,a[href],input,select,[role=button]'),
  ].filter(visible);
  const audit = {
    enabled: 0,
    small: 0,
    hiddenCenter: 0,
    scrollClipped: 0,
    reachableAfterScroll: 0,
    nameless: 0,
    clipped: 0,
    truncation: {},
    smallText: 0,
    minIcon: 0,
    controlIssues: [],
    overflow: doc.documentElement.scrollWidth - innerWidth,
  };
  const dims = (b) => [b.left, b.top, b.width, b.height].map(Math.round);
  for (const el of hits) {
    if (el.matches(':disabled')) continue;
    const b = rect(el);
    const center = [b.x + b.width / 2, b.y + b.height / 2];
    if (
      center[0] < 0 ||
      center[1] < 0 ||
      center[0] >= innerWidth ||
      center[1] >= innerHeight
    )
      continue;
    audit.enabled++;
    const issues = [];
    if (Math.min(b.width, b.height) < 43.9) issues.push('small');
    const hit = doc.elementFromPoint(...center);
    if (!el.contains(hit)) {
      let scrollClipped = false;
      for (let node = el.parentElement; node; node = node.parentElement) {
        const s = getComputedStyle(node);
        const bounds = rect(node);
        if (
          (/^(auto|scroll)$/.test(s.overflowY) &&
            (center[1] < bounds.top || center[1] > bounds.bottom)) ||
          (/^(auto|scroll)$/.test(s.overflowX) &&
            (center[0] < bounds.left || center[0] > bounds.right))
        )
          scrollClipped = true;
      }
      issues.push(scrollClipped ? 'scrollClipped' : 'hiddenCenter');
    }
    if (
      !el.matches('input,select,[aria-label],[aria-labelledby]') &&
      !el.innerText?.trim() &&
      !el.querySelector('img[alt]:not([alt=""])')
    )
      issues.push('nameless');
    issues.forEach((k) => audit[k]++);
    if (issues.includes('scrollClipped')) {
      const ancestors = [];
      for (let node = el.parentElement; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (
          [style.overflowX, style.overflowY].some(
            (v) => v === 'scroll' || v === 'auto',
          )
        )
          ancestors.push([node, node.scrollLeft, node.scrollTop]);
      }
      try {
        el.scrollIntoView({
          block: 'center',
          inline: 'nearest',
          behavior: 'instant',
        });
        const area = rect(el);
        const front = el.contains(
          doc.elementFromPoint(
            area.left + area.width / 2,
            area.top + area.height / 2,
          ),
        );
        const inside = ancestors.every(([node]) => {
          const bounds = rect(node);
          return (
            area.top >= bounds.top - 1 &&
            area.bottom <= bounds.bottom + 1 &&
            area.left >= bounds.left - 1 &&
            area.right <= bounds.right + 1
          );
        });
        if (front && inside) audit.reachableAfterScroll++;
      } finally {
        for (const [node, x, y] of ancestors)
          node.scrollTo({ left: x, top: y, behavior: 'instant' });
      }
    }
    if (issues.length && audit.controlIssues.length < 12)
      audit.controlIssues.push({
        box: dims(b),
        issues,
        control: el.classList[0],
        hit: hit?.classList[0] || hit?.tagName,
        parent: el.parentElement.classList[0],
      });
  }
  const walker = doc.createTreeWalker(field, NodeFilter.SHOW_TEXT),
    range = doc.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (
      !node.textContent.trim() ||
      !el ||
      el.closest('script,style,svg,option,[aria-hidden=true]') ||
      !visible(el)
    )
      continue;
    range.selectNodeContents(node);
    const b = rect(el),
      size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 15.99) audit.smallText++;
    if (
      el.scrollWidth > el.clientWidth + 1 &&
      b.width > 4 &&
      ['hidden', 'clip'].includes(getComputedStyle(el).overflowX)
    ) {
      audit.clipped++;
      const selector = [
        el.parentElement.classList[0],
        el.classList[0] || el.tagName,
      ].join('>');
      audit.truncation[selector] = (audit.truncation[selector] || 0) + 1;
    }
  }
  const columns = [...field.querySelectorAll('.pk-columns .pk-column')].filter(
    visible,
  );
  if (columns.length) {
    const cards = columns[0].closest('.pk-field').querySelectorAll('.pk-slot');
    const controls = rect(field.querySelector('.pk-ribbon'));
    audit.scoreColumns = columns.map((column, i) => {
      range.selectNodeContents(column);
      const c = rect(column),
        card = rect(cards[i + 3]);
      return {
        misalignment: Math.abs(
          c.left + c.width / 2 - card.left - card.width / 2,
        ),
        gap: controls.top - c.bottom,
        lines: range.getClientRects().length,
        fits: column.scrollWidth <= column.clientWidth + 1,
      };
    });
  }
  const standings = field.querySelector('.u8-receipts,.rm-honours');
  if (standings && visible(standings)) {
    const edge = rect(field.querySelector('.u8-bill .u8-actions,.rm-controls'));
    const rows = standings.querySelectorAll(
      '.u8-receipts > div:not(:first-child),tbody tr',
    );
    audit.finalScores = {
      rows: rows.length,
      fullyVisible: [...rows].filter(
        (row) =>
          rect(row).bottom <= edge.top + 1 &&
          rect(row).top >= rect(standings).top - 1,
      ).length,
    };
  }
  const harbor = field.querySelector('.mh-table');
  if (harbor) {
    const labels = harbor.querySelector('.mh-signs');
    const stage = harbor.querySelector('.tm-pilot-stage');
    audit.harbor = {
      layout: labels?.dataset.layout,
      page: harbor.dataset.page,
      display: harbor.querySelector('.mh-view')?.dataset.render,
      painted: stage?.dataset.drawn,
      ready: stage?.dataset.frame === 'ready',
    };
  }
  const icons = [
    ...field.querySelectorAll(
      'header button[aria-label] svg,header a[aria-label] svg',
    ),
  ].filter(visible);
  if (icons.length)
    audit.minIcon = Math.round(
      Math.min(...icons.map((el) => Math.min(rect(el).width, rect(el).height))),
    );
  return audit;
}
