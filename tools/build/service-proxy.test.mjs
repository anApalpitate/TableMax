import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import { loadConfigFromFile } from 'vite';

test('Vite forwards HTTP and WebSocket traffic to the configured service port', async (t) => {
  const previous = process.env.TABLEMAX_PORT;
  t.after(() => {
    if (previous === undefined) delete process.env.TABLEMAX_PORT;
    else process.env.TABLEMAX_PORT = previous;
  });
  const defaultPort = JSON.parse(
    await readFile(
      resolve('packages/protocol/src/default-service-port.json'),
      'utf8',
    ),
  );
  for (const override of [undefined, '41237']) {
    if (override === undefined) delete process.env.TABLEMAX_PORT;
    else process.env.TABLEMAX_PORT = override;
    const { config } = await loadConfigFromFile(
      { command: 'serve', mode: 'development' },
      resolve('apps/web/vite.config.ts'),
    );
    const target = 'http://127.0.0.1:' + (override ?? defaultPort);
    assert.equal(config.server.proxy['/api'], target);
    assert.deepEqual(config.server.proxy['/socket.io'], { target, ws: true });
  }
});
