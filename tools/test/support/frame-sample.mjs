// Bounded, content-free timing of the actual table while the scenario runs.
// Only public layout names and relative frame gaps are returned. No DOM text,
// player data, screenshots, network paths or commands are recorded here.
export async function beginFrameSample(client) {
  const node = client.frame.locator(client.sampleRoot ?? '.room-root').first();
  const handle = await node.evaluateHandle((root) => {
    const view = root.ownerDocument.defaultView;
    const gaps = [];
    let previous = 0,
      frame = 0;
    const tick = (time) => {
      if (previous) gaps.push(Math.round((time - previous) * 10) / 10);
      previous = time;
      if (gaps.length < 3600) frame = view.requestAnimationFrame(tick);
    };
    frame = view.requestAnimationFrame(tick);
    return () => {
      view.cancelAnimationFrame(frame);
      return { width: view.innerWidth, height: view.innerHeight, gaps };
    };
  });
  return async () => {
    try {
      const { width, height, gaps } = await handle.evaluate((stop) => stop());
      if (gaps.length < 2) throw Error('No rendered frame sample');
      const ordered = [...gaps].sort((a, b) => a - b);
      return {
        device: client.device,
        width,
        height,
        count: gaps.length,
        p95Ms: ordered[Math.ceil(0.95 * gaps.length) - 1],
        over33: gaps.filter((ms) => ms > 1000 / 30).length,
        maxMs: ordered.at(-1),
        gaps,
      };
    } finally {
      await handle.dispose();
    }
  };
}
