import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { trialPorts } from '../study.mjs';
import { launchTestBrowser } from '../../test/support/browser-test.mjs';
import { launchPilot } from '../server.mjs';
import { pilotGame } from '../scenarios/index.mjs';
import { button, info, object, ready, turnPhone } from './table.mjs';

const task = process.env.TABLEMAX_TASK_ID;
assert.match(task ?? '', /^[a-z0-9-]+$/);
const scratch = resolve('tmp', task, 'scratch');
const webDir = join(scratch, 'web');
const dataRoot = await mkdtemp(join(scratch, 'continuity-'));
const { port, playerPort } = await trialPorts();
const create = () =>
  launchPilot({
    webDir,
    dataRoot,
    port,
    playerPort,
    loadGame: pilotGame,
    localOnly: true,
  });
const browser = await launchTestBrowser({ channel: 'msedge', headless: true });
let trial;
const host = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const phone = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
const errors = [];
for (const tab of [host, phone]) {
  tab.setDefaultTimeout(15000);
  tab.on('pageerror', (e) => errors.push(e.message.slice(0, 120)));
}
let statusQueries = 0,
  deliveries = 0,
  dropped = false;
try {
  await phone.addInitScript(() => {
    document.documentElement?.removeAttribute('data-fullscreen');
    Object.defineProperty(Element.prototype, 'requestFullscreen', {
      configurable: true,
      value: async () => {
        throw new DOMException(
          'Test browser refuses fullscreen',
          'NotAllowedError',
        );
      },
    });
    window.pilotSounds = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const outcome = play.call(this);
      outcome.then(
        () => window.pilotSounds.push('played'),
        () => window.pilotSounds.push('declined'),
      );
      return outcome;
    };
  });
  // Simulate the loss of one acknowledgement on this isolated test connection.
  // Never record authentication or the room payload. The query, not a second
  // distinct transaction, must resolve the saved command.
  await phone.routeWebSocket('**/api/io/**', (socket) => {
    const local = socket.connectToServer();
    let ack;
    socket.onMessage((packet) => {
      if (typeof packet === 'string') {
        if (packet.includes('"room:command:status"')) statusQueries++;
        if (
          packet.includes('"room:command"') &&
          packet.includes('"type":"bid"')
        ) {
          deliveries++;
          const id = /^42(\d+)\[/.exec(packet)?.[1];
          if (!dropped && id) ack = '43' + id + '[';
        }
      }
      local.send(packet);
    });
    local.onMessage((packet) => {
      if (ack && typeof packet === 'string' && packet.startsWith(ack)) {
        dropped = true;
        ack = undefined;
      } else socket.send(packet);
    });
  });
  async function open() {
    trial = await create();
    await host.goto(trial.url);
    await button(host, '必须出价').click();
    const reply = host.waitForResponse((r) =>
      r.url().endsWith('/control/open'),
    );
    await button(host, /开桌 · 太阳神/).click();
    const result = await (await reply).json();
    assert.ok(result.ok);
    return result.table.joinUrl;
  }
  const url = await open();
  assert.equal(await host.locator('.pilot-invite a').getAttribute('href'), url);
  await phone.goto(url);
  await phone.getByRole('textbox').fill('初阳');
  await button(phone, '入座').tap();
  await button(host, /补齐/).click();
  await button(phone, '准备').tap();
  await button(phone, '开始试玩').tap();
  await turnPhone(phone, [390, 844]);
  assert.equal(await phone.evaluate(() => !!document.fullscreenElement), false);
  await turnPhone(phone, [844, 390]);
  await ready(phone, 'ra');
  const before = await info(phone);
  await object(phone, 'disk-7').tap();
  assert.equal(await revisionOfDesk(), before.revision);
  assert.deepEqual(await phone.evaluate(() => window.pilotSounds), []);
  await trial.close();
  trial = undefined;
  const next = await open();
  assert.equal(next, url);
  await phone.goto(next);
  await button(host, '继续游戏').waitFor();
  await ready(phone, 'ra');
  assert.ok(await host.getByText('已恢复上次存档').isVisible());
  assert.equal(await object(phone, 'confirm-bid').count(), 0);
  await button(host, '继续游戏').click();
  await object(phone, 'disk-3').tap();
  await object(phone, 'confirm-bid').tap();
  await host.getByText('交出 3', { exact: true }).first().waitFor();
  await phone
    .locator('.pilot-board[data-ready=true][data-status=ended]')
    .waitFor();
  await phone.waitForFunction(() => window.pilotSounds.length > 0);
  assert.deepEqual(await phone.evaluate(() => window.pilotSounds), ['played']);
  assert.ok(dropped && statusQueries >= 1 && deliveries === 1);
  await button(phone, '菜单').tap();
  await phone.getByRole('switch', { name: '音效' }).tap();
  await button(phone, '视频').tap();
  await phone.getByRole('switch', { name: '减少动态' }).tap();
  await button(phone, '玩法').tap();
  await phone.getByRole('heading', { name: /神明换取石板/ }).waitFor();
  await button(phone, '本桌').tap();
  await button(phone, '回到准备页').tap();
  await button(phone, '准备').tap();
  await button(phone, '开始试玩').tap();
  await ready(phone, 'ra');
  await object(phone, 'disk-12').tap();
  await object(phone, 'confirm-bid').tap();
  await host.getByText('交出 12', { exact: true }).first().waitFor();
  assert.deepEqual(await phone.evaluate(() => window.pilotSounds), ['played']);
  await button(host, '菜单').click();
  await button(host, '换一桌').click();
  await button(host, /开桌 · 马尼拉/).click();
  await host.locator('.pilot-invite a').waitFor();
  await phone.goto(url);
  await phone.getByRole('heading', { name: '马尼拉' }).waitFor();
  await phone.getByRole('textbox').waitFor();
  await button(host, '换一桌').click();
  await button(host, '必须出价').click();
  await button(host, /开桌 · 太阳神/).click();
  await phone.goto(url);
  await ready(phone, 'ra');
  await phone.getByText('交出 12', { exact: true }).first().waitFor();
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify({
      restart: true,
      modeIsolation: true,
      fullscreenDenied: true,
      mutedReplay: true,
      dropped,
      statusQueries,
      deliveries,
    }),
  );
} finally {
  await browser.close();
  await trial?.close();
}
async function revisionOfDesk() {
  return (await info(host)).revision;
}
