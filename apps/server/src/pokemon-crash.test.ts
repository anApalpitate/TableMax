import { serviceDirectory } from '../../../tools/test/fixtures/service-directory';
import { it, expect } from 'vitest';
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { io, type Socket } from 'socket.io-client';
import type { RoomView, CommandReply, Command } from '@tablemax/protocol';
import { prepareModuleFixture } from '../../../tools/test/fixtures/prepare-module-fixture';
import { safeHttpPort } from '../../../tools/test/fixtures/safe-http-port';

it.each([
  {
    id: 'V08',
    playerCount: 2,
    actions: [
      { type: 'draw', source: 'deck' },
      { type: 'replace', slot: 1 },
      { type: 'peek', slot: 2 },
    ],
  },
  {
    id: 'V06',
    playerCount: 3,
    actions: [
      { type: 'draw', source: 'deck' },
      { type: 'replace', slot: 5 },
    ],
  },
  { id: 'V05', playerCount: 3, actions: [{ type: 'draw', source: 'deck' }] },
])(
  'V15 recovers a real SIGKILL at $id confirmed ability boundary without revealing another seat',
  async ({ id, playerCount, actions }) => {
    const dir = serviceDirectory('tablemax-pokemon-kill-'),
      webDir = join(dir, 'web');
    mkdirSync(webDir);
    writeFileSync(join(webDir, 'index.html'), '<html>fixture</html>');
    const file = join(dir, 'crash.cjs');
    await prepareModuleFixture(dir, ['pokemon-encounters']);
    await build({
      entryPoints: [resolve('tools/test/fixtures/crash-pokemon.ts')],
      outfile: file,
      bundle: true,
      platform: 'node',
      format: 'cjs',
      logLevel: 'silent',
    });
    async function launch(scenario?: string) {
      const child = spawn(process.execPath, [file], {
        stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
        windowsHide: true,
        env: {
          ...process.env,
          TABLEMAX_CRASH_DATA: dir,
          TABLEMAX_CRASH_WEB: webDir,
          TABLEMAX_CRASH_PORT: String(await safeHttpPort()),
          TABLEMAX_CRASH_SCENARIO: scenario,
        },
      });
      let diagnostic = '';
      child.stderr?.on('data', (bytes: Buffer) => {
        diagnostic = (diagnostic + bytes.toString()).slice(-4000);
      });
      const exited = new Promise<void>((done) =>
        child.once('close', () => done()),
      );
      const ready = await new Promise<{
        port: number;
        hostToken: string;
        players?: { token: string }[];
      }>((done, reject) => {
        child.once('message', (message) =>
          done(
            message as {
              port: number;
              hostToken: string;
              players?: { token: string }[];
            },
          ),
        );
        child.once('error', reject);
        child.once('close', (code) =>
          reject(
            new Error(
              `Pokemon crash fixture exited before ready (${code}): ${diagnostic}`,
            ),
          ),
        );
      });
      return {
        ready,
        origin: `http://127.0.0.1:${ready.port}`,
        async kill() {
          if (child.exitCode === null && child.signalCode === null)
            child.kill('SIGKILL');
          await exited;
        },
      };
    }
    const running = await launch(id);
    const clients: Socket[] = [];
    const { ready, origin } = running;
    const players = ready.players!;
    const view = async (token?: string, address = origin): Promise<RoomView> =>
      (
        await (
          await fetch(`${address}/api/session/view`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(token ? { token } : {}),
          })
        ).json()
      ).view;
    const send = async (token: string, command: Command['command']) => {
      const socket = io(origin, {
        auth: { token },
        transports: ['websocket'],
        forceNew: true,
      });
      clients.push(socket);
      const current = await view(token);
      return new Promise<CommandReply>((r, reject) =>
        socket.timeout(5000).emit(
          'room:command',
          {
            actionId: crypto.randomUUID(),
            instanceId: current.instanceId,
            revision: current.revision,
            branch: current.branch,
            command,
          },
          (error: Error | null, reply: CommandReply) =>
            error ? reject(error) : r(reply),
        ),
      );
    };
    try {
      expect(players).toHaveLength(playerCount);
      expect((await send(ready.hostToken, { type: 'resume' })).ok).toBe(true);
      for (const action of actions) {
        const current = await view(players[0]!.token);
        expect(
          (
            await send(players[0]!.token, {
              type: 'game',
              decisionId: current.decisionId!,
              action,
            })
          ).ok,
        ).toBe(true);
      }
      const before = await view(players[0]!.token);
      await running.kill();
      expect(statSync(join(dir, 'foundation.sqlite-wal')).size).toBeGreaterThan(
        32,
      );
      expect(statSync(join(dir, 'room.sqlite-wal')).size).toBeGreaterThan(32);
      const restored = await launch();
      try {
        expect(restored.ready.players).toBeUndefined();
        const recovered = await view(players[0]!.token, restored.origin);
        expect(recovered.gameView).toEqual(before.gameView);
        expect(recovered.self).toEqual(before.self);
        expect(recovered.paused).toBe(true);
        expect(recovered.branch).toBeGreaterThan(before.branch);
        expect(recovered.revision).toBeGreaterThan(before.revision);
        for (const player of players.slice(1))
          expect(
            (
              (await view(player.token, restored.origin)).gameView as {
                peek: unknown;
              }
            ).peek,
          ).toBeNull();
        expect(
          (
            (await view(undefined, restored.origin)).gameView as {
              peek: unknown;
            }
          ).peek,
        ).toBeNull();
      } finally {
        await restored.kill();
      }
    } finally {
      clients.forEach((socket) => socket.disconnect());
      await running.kill();
    }
  },
  20000,
);
