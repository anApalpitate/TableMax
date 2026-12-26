import assert from 'node:assert/strict';
import { sceneViewports } from './viewport-matrix.mjs';

function screen(root) {
  const doc = root.ownerDocument;
  const size = (el) => {
    const r = el.getBoundingClientRect();
    return [r.left, r.top, r.width, r.height].map(Math.round);
  };
  const actions = [
    ...root.querySelectorAll('button,a[href],select,input'),
  ].filter((el) => {
    const r = el.getBoundingClientRect();
    return (
      r.width &&
      r.height &&
      r.bottom > 0 &&
      r.right > 0 &&
      r.top < innerHeight &&
      r.left < innerWidth &&
      getComputedStyle(el).visibility !== 'hidden'
    );
  });
  return {
    width: innerWidth,
    height: innerHeight,
    dpr: devicePixelRatio,
    overflow: doc.documentElement.scrollWidth - innerWidth,
    actions: actions.length,
    small: actions
      .filter(
        (el) =>
          Math.min(
            el.getBoundingClientRect().width,
            el.getBoundingClientRect().height,
          ) < 43.9,
      )
      .map((el) => ({
        type: el.tagName,
        kind: el.classList[0] ?? '',
        rect: size(el),
      }))
      .slice(0, 12),
  };
}

/** Observe a saved scene without creating any new decisions. Each consumer
 * supplies its own invariant and target geometry, not a second test registry. */
export async function sweepScene(
  env,
  clients,
  { label, measure, check, boundary = [], risks = [], skipFull = false },
) {
  const rows = (env.report.sweep ??= []);
  const revision = clients[0].frame.locator('.room-root');
  const first = await revision.getAttribute('data-room-revision');
  for (const c of clients) {
    const initial = c.page.viewportSize();
    const checkpoint = c.checkpoint();
    try {
      const steps = sceneViewports({
        boundary,
        risks,
        landscapeTable: true,
      }).filter(
        (t) =>
          t.device === c.device &&
          t.kind !== 'rotation' &&
          (!skipFull || t.kind !== 'full'),
      );
      for (const row of steps) {
        const view = { width: row.width, height: row.height };
        await c.page.setViewportSize(view);
        const info = await c.measureScreen(screen);
        const name = label + '-' + row.width + 'x' + row.height;
        const visual = await c.capture(name, measure);
        const capture = env.report.captures.at(-1);
        const observation = {
          ...row,
          checkpoint,
          label,
          info,
          name: capture.name,
          revision: capture.revision,
        };
        rows.push(observation);
        assert.equal(
          String(capture.revision),
          first,
          'Scene changed during viewport sweep',
        );
        assert.ok(info.overflow <= 1, JSON.stringify(observation));
        await check(visual, observation, c);
        assert.deepEqual(
          c.checkpoint(),
          checkpoint,
          'Viewport inspection changed the decision',
        );
      }
    } finally {
      await c.page.setViewportSize(initial);
      await c.sync();
    }
  }
}
