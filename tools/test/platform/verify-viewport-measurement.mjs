import { captureReportScreenshot } from '../support/report-screenshots.mjs';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { serveFixture } from '../support/fixture-server.mjs';
import { launchTestBrowser } from '../support/browser-test.mjs';

const option = (name) =>
  process.argv
    .find((arg) => arg.startsWith(`--${name}=`))
    ?.slice(name.length + 3);
const task = option('task'),
  evidence = option('evidence');
assert.match(task ?? '', /^tmp\/[a-z0-9][a-z0-9-]{1,90}$/);
assert.match(evidence ?? '', /^[a-z0-9][a-z0-9-]{1,70}$/);
const work = resolve(task, 'shared', evidence);
const output = resolve(
  'artifacts/maintenance',
  task.split('/')[1],
  'shared',
  evidence,
);
assert(!existsSync(output), 'Evidence must be new');
await mkdir(output, { recursive: true });
await mkdir(work, { recursive: true });
await mkdir(join(work, 'browser-temp'));
process.env.TEMP = process.env.TMP = join(work, 'browser-temp');
process.env.TABLEMAX_AUTO_MAINTENANCE = '0';
const sourceFiles = [
  'packages/web-host/src/viewport/viewport.ts',
  'packages/web-host/src/viewport/scene.ts',
  'packages/web-host/src/viewport/scene-motion.ts',
  'packages/web-host/src/viewport/useViewportSnapshot.ts',
  'packages/web-host/src/index.tsx',
  'tools/test/platform/verify-viewport-measurement.mjs',
];
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const hashes = async () =>
  Object.fromEntries(
    await Promise.all(
      sourceFiles.map(async (path) => [path, sha(await readFile(path))]),
    ),
  );
const report = {
  result: 'running',
  inputs: await hashes(),
  checks: [],
  boundary:
    'Actual React public export in a local browser fixture; not a physical safe-area, phone, service or installer proof.',
};
let server, browser;
try {
  await writeFile(
    join(work, 'index.html'),
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script>window.resizeBalance=0;for(const target of [window,window.visualViewport]){const add=target.addEventListener.bind(target),remove=target.removeEventListener.bind(target);target.addEventListener=(name,...args)=>{if(name==="resize")window.resizeBalance++;return add(name,...args)};target.removeEventListener=(name,...args)=>{if(name==="resize")window.resizeBalance--;return remove(name,...args)}};</script><script type="module" src="/fixture.tsx"></script>',
  );
  await writeFile(
    join(work, 'fixture.tsx'),
    `
import React,{useId,useState} from 'react';
import{createRoot}from'react-dom/client';
import{useViewportSnapshot,sceneLanding,observeSceneMotion}from ${JSON.stringify(resolve('packages/web-host/src/index.tsx'))};
(window as any).measureLanding=sceneLanding;
(window as any).watchLanding=observeSceneMotion;
function Probe(){const id=useId(),[mounted,setMounted]=useState(false),[safe,setSafe]=useState('env(safe-area-inset-bottom, 0px)');const snapshot=useViewportSnapshot('[data-measured-root="'+id+'"]','--safe-');return <main><h1>CSS viewport fixture</h1><button id="mount" onClick={()=>setMounted(v=>!v)}>Toggle root</button><button id="safe" onClick={()=>setSafe('34px')}>Inset 34</button><button id="safe20" onClick={()=>setSafe('20px')}>Inset 20</button><output id="measure">{JSON.stringify(snapshot)}</output>{mounted&&<section data-measured-root={id} style={{'--safe-top':'env(safe-area-inset-top, 0px)','--safe-bottom':safe,'--safe-left':'0px','--safe-right':'0px'} as React.CSSProperties}>Measured root {id}</section>}</main>}
const root=createRoot(document.querySelector('#root')!);root.render(<Probe/>);(window as any).dispose=()=>root.unmount();
`,
  );
  await build({
    configFile: false,
    root: work,
    plugins: [react()],
    logLevel: 'error',
    build: { outDir: join(work, 'dist'), emptyOutDir: true },
    resolve: {
      alias: {
        react: resolve('apps/web/node_modules/react'),
        'react-dom': resolve('apps/web/node_modules/react-dom'),
        '@tablemax/protocol': resolve('packages/protocol/src/index.ts'),
        '@tablemax/game-sdk': resolve('packages/game-sdk/src/index.ts'),
      },
    },
  });
  server = await serveFixture(join(work, 'dist'));
  browser = await launchTestBrowser({ channel: 'msedge', headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url);
  const snapshot = async () =>
    JSON.parse(await page.locator('#measure').innerText());
  await page.locator('#measure').waitFor();
  assert.equal((await snapshot()).available.width, 390);
  await page.locator('#mount').click();
  const actualSafe = await page
    .locator('[data-measured-root]')
    .evaluate(
      (e) =>
        Number.parseFloat(
          getComputedStyle(e).getPropertyValue('--safe-bottom'),
        ) || 0,
    );
  assert.equal((await snapshot()).safeInsets.bottom, actualSafe);
  report.checks.push('actual-env-css-value-and-dpr2-css-size');
  await page.locator('#safe').click();
  await page.waitForFunction(
    () =>
      JSON.parse(document.querySelector('#measure').textContent).available
        .height === 810,
  );
  assert.equal((await snapshot()).safeInsets.bottom, 34);
  report.checks.push('late-root-and-css-inset-subtracted-once');
  await page.locator('#mount').click();
  await page.waitForFunction(
    () =>
      JSON.parse(document.querySelector('#measure').textContent).available
        .height === 844,
  );
  await page.locator('#safe20').click();
  await page.locator('#mount').click();
  await page.waitForFunction(
    () =>
      JSON.parse(document.querySelector('#measure').textContent).available
        .height === 824,
  );
  report.checks.push('root-removal-and-replacement');
  await page.setViewportSize({ width: 390, height: 400 });
  await page.waitForFunction(
    () =>
      JSON.parse(document.querySelector('#measure').textContent).available
        .height === 380,
  );
  report.checks.push('actual-resize');
  await captureReportScreenshot(
    page,
    { path: join(output, 'measurement.png') },
    'process',
  );
  await page.evaluate(() => window.dispose());
  assert.equal(await page.evaluate(() => window.resizeBalance), 0);
  report.checks.push('resize-subscriptions-cleaned');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  report.anchors = await page.evaluate(async () => {
    const layer = document.createElement('section');
    layer.style.cssText =
      'width:200px;height:180px;position:absolute;left:14px;top:18px';
    const scroller = document.createElement('div');
    scroller.style.cssText =
      'width:190px;height:110px;overflow:auto;position:absolute;top:10px;left:5px';
    const target = document.createElement('button');
    target.style.cssText =
      'position:absolute;left:40px;top:50px;width:60px;height:32px';
    const extra = document.createElement('div');
    extra.style.height = '300px';
    scroller.append(extra, target);
    layer.append(scroller);
    document.body.append(layer);
    const settle = () =>
      new Promise((done) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        ),
      );
    let count = 0,
      closed = 0,
      point;
    const stop = window.watchLanding(
      layer,
      [target],
      () => {
        count++;
        point = window.measureLanding(layer, target);
      },
      () => {
        closed++;
      },
    );
    const rows = [];
    for (const zoom of [1, 1.25, 1.5, 1]) {
      layer.style.zoom = zoom;
      scroller.scrollTop = 0;
      window.dispatchEvent(new Event('resize'));
      await settle();
      const initial = point;
      const before = count;
      for (let i = 0; i < 15; i++) scroller.dispatchEvent(new Event('scroll'));
      await settle();
      const coalesced = count - before;
      scroller.scrollTop = 24;
      await settle();
      const after = point;
      scroller.scrollTop = 104;
      await settle();
      rows.push({ zoom, initial, after, coalesced, clipped: point === null });
    }
    const idle = count;
    await settle();
    const quiet = count === idle;
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('pagehide'));
    stop();
    window.dispatchEvent(new Event('resize'));
    await settle();
    target.remove();
    const absent = window.measureLanding(layer, target);
    layer.remove();
    return { rows, quiet, closed, absent, stale: count !== idle };
  });
  for (const row of report.anchors.rows) {
    assert(
      Math.abs(row.initial.x - 75) < 0.6 && Math.abs(row.initial.y - 76) < 0.6,
      JSON.stringify(row),
    );
    assert(Math.abs(row.after.y - 52) < 0.6, JSON.stringify(row));
    assert.equal(row.coalesced, 1);
    assert(row.clipped);
  }
  assert(report.anchors.quiet && !report.anchors.stale);
  assert.equal(report.anchors.absent, null);
  assert.equal(report.anchors.closed, 1);
  assert.equal(await page.evaluate(() => window.resizeBalance), 0);
  report.checks.push('zoom-100-125-150-scroll-clipping-interrupt-cleanup');
  const outer = await context.newPage();
  await outer.goto(server.url);
  await outer.evaluate(() => {
    window.dispose();
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:300px;height:700px;border:0';
    frame.src = location.href;
    document.body.append(frame);
  });
  const inner = outer.frameLocator('iframe');
  await inner.locator('#measure').waitFor();
  assert.deepEqual(
    JSON.parse(await inner.locator('#measure').innerText()).available,
    { width: 300, height: 700 },
  );
  report.checks.push('iframe-local-size-without-parent-margin-subtraction');
  assert.deepEqual(errors, []);
  assert.deepEqual(
    await hashes(),
    report.inputs,
    'Source changed during verification',
  );
  report.result = 'passed';
} catch (error) {
  report.result = 'failed';
  report.error = error.stack;
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server?.close();
  await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify({ result: report.result, checks: report.checks, output }),
  );
}
