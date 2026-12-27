import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { assertWorkspaceRoot } from '../shared/workspace-root.mjs';
import { launchPilot } from './server.mjs';
import { pilotGame } from './scenarios/index.mjs';
import { preparedClient } from './client.mjs';

assertWorkspaceRoot();
const args = new Set(process.argv.slice(2));
for (const arg of args)
  if (!['--local', '--no-browser', '--prepare'].includes(arg))
    throw Error('Unknown option ' + arg);

function browse(url) {
  const cmd =
    process.platform === 'win32'
      ? ['rundll32.exe', 'url.dll,FileProtocolHandler']
      : process.platform === 'darwin'
        ? ['open']
        : ['xdg-open'];
  const child = spawn(cmd[0], [...cmd.slice(1), url], {
    windowsHide: true,
    stdio: 'ignore',
  });
  child.once('error', () => console.log('请在浏览器打开上方地址。'));
  child.unref();
}

async function run() {
  const webDir = await preparedClient();
  if (args.has('--prepare')) {
    console.log('客户端已就绪。');
    return;
  }
  let stopped = false;
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    await app.close();
    console.log('试验桌已关闭。');
  };
  const app = await launchPilot({
    webDir,
    dataRoot: resolve('.pilot-rooms', 'v1'),
    loadGame: pilotGame,
    localOnly: args.has('--local'),
    onQuit: stop,
  });
  console.log('\nTableMax · 独立试验桌\n' + app.url);
  console.log(
    '试玩时请保持此窗口开启。回到选桌页点击“关闭试验桌”，或在这里按 Ctrl+C。',
  );
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => void stop());
  if (!args.has('--no-browser')) browse(app.url);
}

run().catch((error) => {
  if (error.code === 'EADDRINUSE')
    console.error('试验桌端口已被占用，请检查是否已在运行。');
  else if (
    error.code === 'ENOENT' &&
    error.path?.toLowerCase().includes('godot')
  )
    console.error(
      '缺少构建用的 Godot 4.8，请按 tools/pilot/README.md 准备编辑器。',
    );
  else console.error('启动失败。', error.message);
  process.exitCode = 1;
});
