import assert from 'node:assert/strict';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { captureBrowserScreenshot } from './screenshots.mjs';

/**
 * Arm before the actual move. Observe two natural frames before holding
 * only the named animation group at a known time. Never advance game timers,
 * modify the projection or move a control. No element text enters the report.
 */
export async function watchMotion(
  client,
  selector,
  names,
  at,
  group = selector,
  revision,
) {
  const probe = await client.frame.evaluateHandle(
    ({ selector, names, at, group, revision }) => {
      // Random outcomes cannot be predicted before the move. In that case
      // bind to the newly saved revision, not a previous copy of the layer.
      const old = new Set(
        revision === undefined ? document.querySelectorAll(selector) : [],
      );
      let stop = false;
      let held = [];
      let resolve;
      const result = new Promise((done) => {
        resolve = done;
      });
      let first;
      const timer = setTimeout(() => {
        stop = true;
        resolve(null);
      }, 12000);
      const observe = async () => {
        if (stop) return;
        const room = document.querySelector('.room-root');
        if (
          revision !== undefined &&
          Number(room?.dataset.roomRevision) !== revision
        ) {
          requestAnimationFrame(observe);
          return;
        }
        const node = Array.from(document.querySelectorAll(selector)).find(
          (el) => !old.has(el),
        );
        const container = node?.closest(group);
        const anims =
          container
            ?.getAnimations({ subtree: true })
            .filter((a) => names.includes(a.animationName || a.id)) ?? [];
        if (node && anims.length) {
          const style = getComputedStyle(node);
          const box = node.getBoundingClientRect();
          const frame = [
            box.x,
            box.y,
            box.width,
            box.height,
            style.transform,
            style.opacity,
            style.rotate,
            style.translate,
          ].join('/');
          if (!first) first = frame;
          else if (
            frame !== first &&
            anims.some(
              (a) => a.playState === 'running' && Number(a.currentTime) > 0,
            )
          ) {
            clearTimeout(timer);
            held = anims;
            const animated = anims.map((a) => a.animationName || a.id);
            for (const a of held) {
              a.pause();
              a.currentTime = at;
            }
            await Promise.all(held.map((a) => a.ready.catch(() => {})));
            for (const a of held)
              if (a.playState === 'paused') a.currentTime = at;
            const b = node.getBoundingClientRect();
            resolve({
              at,
              animated,
              visible:
                b.width > 0 &&
                b.height > 0 &&
                b.bottom > 0 &&
                b.right > 0 &&
                b.left < innerWidth &&
                b.top < innerHeight,
              passive: !node.contains(
                document.elementFromPoint(
                  b.x + b.width * 0.5,
                  b.y + b.height * 0.5,
                ),
              ),
            });
            return;
          }
        }
        requestAnimationFrame(observe);
      };
      requestAnimationFrame(observe);
      return {
        result,
        release() {
          stop = true;
          clearTimeout(timer);
          for (const a of held) if (a.playState === 'paused') a.play();
        },
      };
    },
    { selector, names, at, group, revision },
  );
  return async (env, label, revision, check) => {
    try {
      const metrics = await probe.evaluate((p) => p.result);
      assert(
        metrics?.visible,
        'Missing movement or offscreen ' +
          selector +
          ' ' +
          JSON.stringify(metrics),
      );
      assert(metrics.passive, 'Motion blocked input ' + selector);
      if (check) await check(metrics);
      await motionShot(env, client, label, revision, metrics);
      return metrics;
    } finally {
      await probe.evaluate((p) => p.release());
      await probe.dispose();
    }
  };
}

export async function motionShot(env, client, label, revision, metrics) {
  const name = client.device + '-' + label + '.png';
  assert(!env.report.captures.some((c) => c.name === name));
  assert.equal(
    await client.frame.locator('.room-root').getAttribute('data-room-revision'),
    String(revision),
  );
  const png = env.memoryOnly
    ? await client.page.screenshot({ type: 'png', animations: 'allow' })
    : await captureBrowserScreenshot(client.page, {
        path: join(env.output, name),
        animations: 'allow',
      });
  assert.equal(
    await client.frame.locator('.room-root').getAttribute('data-room-revision'),
    String(revision),
  );
  env.report.captures.push({
    name,
    revision,
    viewport: client.page.viewportSize(),
    sha256: createHash('sha256').update(png).digest('hex'),
    metrics,
    ...(env.memoryOnly && { stored: false }),
  });
  return png;
}
