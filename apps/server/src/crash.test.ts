import { serviceDirectory } from '../../../tools/test/fixtures/service-directory';
import { it, expect } from 'vitest';
import { spawn } from 'node:child_process';
import { resolve, join } from 'node:path';
import { statSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { io } from 'socket.io-client';
import type { CommandReply } from '@tablemax/protocol';

it('recovers a transaction ACK after forcibly killing the actual server process', async () => {
  const dir = serviceDirectory('tablemax-crash-');
  const path = join(dir, 'server.cjs');
  const webDir = join(dir, 'web');
  const { mkdirSync } = await import('node:fs');
  mkdirSync(webDir);
  writeFileSync(join(webDir, 'index.html'), '<html>fixture</html>');
  await build({
    entryPoints: [resolve('tools/test/fixtures/crash-service.ts')],
    outfile: path,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node22',
  });
  async function launch() {
    const child = spawn(process.execPath, [path], {
      env: {
        ...process.env,
        TABLEMAX_CRASH_DATA: dir,
        TABLEMAX_CRASH_WEB: webDir,
      },
      windowsHide: true,
      stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
    });
    let diagnostic = '';
    child.stderr?.on('data', (bytes: Buffer) => {
      diagnostic = (diagnostic + bytes.toString()).slice(-4000);
    });
    const exited = new Promise<void>((done) =>
      child.once('close', () => done()),
    );
    const ready = await new Promise<{ port: number; hostToken: string }>(
      (done, reject) => {
        child.once('message', (message) =>
          done(message as { port: number; hostToken: string }),
        );
        child.once('error', reject);
        child.once('close', (code) =>
          reject(
            new Error(
              `crash fixture exited before ready (${code}): ${diagnostic}`,
            ),
          ),
        );
      },
    );
    return {
      child,
      ready,
      origin: `http://127.0.0.1:${ready.port}`,
      exited,
      async kill() {
        if (child.exitCode === null && child.signalCode === null)
          child.kill('SIGKILL');
        await exited;
      },
    };
  }
  const running = await launch();
  const { ready, origin } = running;
  const post = async (url: string, body: unknown) =>
    (
      await fetch(`${origin}${url}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    ).json();
  const host = io(origin, {
    auth: { token: ready.hostToken },
    transports: ['websocket'],
  });
  const send = async (command: unknown) => {
    const { view } = await post('/api/session/view', {
      token: ready.hostToken,
    });
    return new Promise<CommandReply>((r, reject) =>
      host.timeout(2000).emit(
        'room:command',
        {
          actionId: crypto.randomUUID(),
          instanceId: view.instanceId,
          revision: view.revision,
          branch: view.branch,
          command,
        },
        (error: Error | null, result: CommandReply) =>
          error ? reject(error) : r(result),
      ),
    );
  };
  try {
    const player = await post('/api/session/join', { name: '恢复玩家' });
    const p = io(origin, {
      auth: { token: player.token },
      transports: ['websocket'],
    });
    try {
      const { view } = await post('/api/session/view', { token: player.token });
      await new Promise<CommandReply>((r) =>
        p.emit(
          'room:command',
          {
            actionId: 'ready',
            instanceId: view.instanceId,
            revision: view.revision,
            branch: view.branch,
            command: { type: 'ready', ready: true },
          },
          r,
        ),
      );
      await send({ type: 'add-bot', name: '恢复电脑' });
      expect((await send({ type: 'start' })).ok).toBe(true);
      const before = (await post('/api/session/view', { token: player.token }))
        .view;
      await running.kill();
      // A forced termination leaves the acknowledged changes in the service's
      // WAL files. Reopen the exact compiled executable, not a different source build.
      expect(statSync(join(dir, 'foundation.sqlite-wal')).size).toBeGreaterThan(
        32,
      );
      expect(statSync(join(dir, 'room.sqlite-wal')).size).toBeGreaterThan(32);
      const restored = await launch();
      try {
        const response = await fetch(`${restored.origin}/api/session/view`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: player.token }),
        });
        expect(response.status).toBe(200);
        const { view } = await response.json();
        expect(view.self).toEqual(before.self);
        expect(view.gameView).toEqual(before.gameView);
        expect(view.paused).toBe(true);
        expect(view.revision).toBeGreaterThan(before.revision);
        expect(view.branch).toBeGreaterThan(before.branch);
        const health = await (
          await fetch(`${restored.origin}/api/foundation/health`)
        ).json();
        expect(health.starts).toBe(2);
        expect(restored.ready.hostToken).not.toBe(ready.hostToken);
      } finally {
        await restored.kill();
      }
    } finally {
      p.disconnect();
    }
  } finally {
    host.disconnect();
    await running.kill();
  }
}, 15_000);
