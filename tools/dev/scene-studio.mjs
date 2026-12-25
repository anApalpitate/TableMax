import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as game from '../../games/modern-art/index.ts';
import { verifyTable, withTable } from '../test/support/source-table.mjs';
import { mountSceneEditor } from './scene-editor.mjs';
import { captureBrowserScreenshot } from '../test/support/screenshots.mjs';

const options = process.argv.splice(4);
const interactiveStudio = options.includes('--interactive');
assert(
  options.every((x) => x === '--interactive'),
  'Unknown studio option',
);
assert(
  !interactiveStudio || !process.env.TABLEMAX_TEST_HISTORY_RUN_ID,
  'Automated checks are headless',
);
const spec = {
  id: 'modern-art/salon',
  title: '画廊 · 构图',
  anchor: '.ma-auction__paintings',
  motion: '.ma-wall-light',
  position: [0, 1],
  grip: [0.5, 0.34],
  fields: [
    {
      label: '照明横移',
      name: '--ma-light-offset',
      min: -90,
      max: 90,
      step: 1,
      start: 0,
      unit: 'px',
    },
    {
      label: '灯具高度',
      name: '--ma-lamp-height',
      min: -42,
      max: 42,
      step: 1,
      start: 0,
      unit: 'px',
    },
    {
      label: '拱门高度',
      name: '--ma-pool-y',
      min: -65,
      max: 65,
      step: 1,
      start: 0,
      unit: 'px',
    },
    {
      label: '拱门比例',
      name: '--ma-arch-size',
      min: 0.7,
      max: 1.3,
      step: 0.02,
      start: 1,
    },
    {
      label: '灯光强度',
      name: '--ma-wall-brightness',
      min: 0.1,
      max: 1,
      step: 0.05,
      start: 1,
    },
    ...['起段时间', '起段进度', '收束时间', '收束进度'].map((label, i) => ({
      label,
      min: 0,
      max: 1,
      step: 0.01,
      start: [0.2, 0.65, 0.22, 1][i],
    })),
  ],
  curve: { name: '--ma-ease', indices: [5, 6, 7, 8] },
};
process.env.TABLEMAX_SCENE_TRIAL = '1';
const scene = 'atelier';
const seed = 1;
await verifyTable(
  'modern-art',
  async (env) => {
    const { report } = env;
    report.recipe = { seed, scene, subject: spec.id };
    await withTable(
      { ...env, matrix: true },
      { game, scene, seed, names: ['夏至', '云帆', '青禾', '安娜'] },
      async ({ open, act, view, host, tokens, submissions }) => {
        const [seller, , other] = tokens;
        const lot = view(seller).gameView.self.hand.find(
          (card) => card.auctionKind === 'open',
        );
        await act(seller, { type: 'offer', cardId: lot.id });
        await act(other, { type: 'bid', amount: 12 });
        const admin = await open('host');
        const { page } = admin;
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        const subject = page.locator('.ma-screen');
        await subject.locator('.ma-wall').waitFor();
        const revision = host().revision,
          count = submissions();
        const attach = () => subject.evaluate(mountSceneEditor, spec);
        await attach();
        if (interactiveStudio) {
          console.log('本地画廊预览已打开，关闭窗口即可退出。');
          await page.waitForEvent('close', { timeout: 0 });
          return;
        }
        const box = () =>
          page.getByLabel('构图差异').inputValue().then(JSON.parse);
        const handle = page.getByRole('button', { name: '拖动装饰锚点' });
        const command = (name) =>
          page.getByRole('button', { name, exact: true }).click();
        const price = page.locator('.ma-auction__price');
        const initial = await price.boundingBox();
        assert.deepEqual((await box()).properties, {});
        await handle.press('ArrowRight');
        assert.deepEqual((await box()).properties, {
          '--ma-light-offset': '1px',
        });
        await command('复位');
        const inspectLight = () =>
          page
            .locator('.ma-wall-light')
            .evaluate((el) => el.getBoundingClientRect().x);
        const light = await inspectLight();
        const b = await handle.boundingBox();
        await page.mouse.move(b.x + 22, b.y + 22);
        await page.mouse.down();
        await page.mouse.move(b.x + 62, b.y + 36, { steps: 6 });
        await page.mouse.up();
        const diff = await box();
        assert.equal(diff.properties['--ma-light-offset'], '40px');
        assert.equal(diff.properties['--ma-lamp-height'], '14px');
        assert(Math.abs((await inspectLight()) - light - 40) < 0.25);
        await command('撤销');
        assert.deepEqual((await box()).properties, {});
        await command('重做');
        assert.deepEqual(await box(), diff);
        await page.getByRole('slider', { name: '灯光强度' }).press('ArrowLeft');
        await page
          .getByRole('slider', { name: '起段时间' })
          .press('ArrowRight');
        const reviewed = await box();
        assert.equal(reviewed.properties['--ma-wall-brightness'], '0.95');
        assert.equal(
          reviewed.properties['--ma-ease'],
          'cubic-bezier(0.21, 0.65, 0.22, 1)',
        );
        await command('预演');
        await writeFile(
          join(env.output, 'appearance.json'),
          JSON.stringify(reviewed, null, 2) + '\n',
          { flag: 'wx' },
        );
        await command('换边');
        await page.setViewportSize({ width: 1600, height: 1000 });
        await admin.measureScreen(() => true);
        report.editor = await page.locator('#scene-studio').evaluate((el) => {
          const section = el.shadowRoot.querySelector('section');
          const box = section.getBoundingClientRect();
          return {
            panel: box.toJSON(),
            host: el.getBoundingClientRect().toJSON(),
            hit: document.elementFromPoint(box.x + 28, box.y + 30) === el,
            body: getComputedStyle(document.body).zoom,
            scrollY,
          };
        });
        await captureBrowserScreenshot(page, {
          path: join(env.output, 'studio.png'),
        });
        assert(report.editor.hit, JSON.stringify(report.editor));
        await page.setViewportSize({ width: 970, height: 690 });
        await command('收起');
        assert(!(await handle.isVisible()));
        await command('展开');
        assert.deepEqual(await box(), reviewed);
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.locator('#scene-studio').evaluate((el) => el.detachScene());
        assert.equal(await page.locator('#scene-studio').count(), 0);
        await admin.measureScreen((el) => Boolean(el));
        assert.deepEqual(await price.boundingBox(), initial);
        assert(Math.abs((await inspectLight()) - light) < 0.25);
        assert.equal(host().revision, revision);
        assert.equal(submissions(), count);
        assert.equal(host().gameView.self, null);
        await attach();
        assert.deepEqual((await box()).properties, {});
        const restore = async (preset) => {
          await page.getByLabel('载入已审阅差异').fill(JSON.stringify(preset));
          await command('载入差异');
        };
        await restore(reviewed);
        assert.deepEqual(await box(), reviewed);
        await restore({ ...reviewed, scene: 'other' });
        await page.getByText('场景或版本不匹配', { exact: true }).waitFor();
        await restore({
          ...reviewed,
          properties: { '--ma-light-offset': '2600px' },
        });
        await page.getByText('超出构图范围', { exact: true }).waitFor();
        assert.deepEqual(await box(), reviewed);
        report.checks = {
          replay: true,
          invalidRejected: true,
          revision,
          priceStable: true,
          unchanged: true,
          undo: true,
          keyboard: true,
          drag: true,
          resize: true,
          delta: reviewed,
        };
      },
    );
  },
  undefined,
  { interactiveStudio, studio: true },
);
