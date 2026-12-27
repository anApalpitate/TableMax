import { it, expect, onTestFinished } from 'vitest';
import {
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  lstatSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createService } from './service';
import { createConnection } from 'node:net';
import {
  brotliCompressSync,
  brotliDecompressSync,
  gzipSync,
  gunzipSync,
} from 'node:zlib';
import { GameRegistry } from '@tablemax/platform-core';

function temporary(name: 'web' | 'service') {
  const base = realpathSync(tmpdir());
  const path = mkdtempSync(join(base, 'tablemax-' + name + '-'));
  onTestFinished(() => {
    if (
      lstatSync(path).isSymbolicLink() ||
      dirname(realpathSync(path)) !== base
    )
      throw new Error('Changed test root');
    rmSync(path, { recursive: true, maxRetries: 3 });
  });
  return path;
}

it('serves packed shared runtime at its original URL with an identity response', async () => {
  const webDir = temporary('web');
  const dataDir = temporary('service');
  const packed = [
    ['assets/index-A1.js', 'text/javascript', 'export const fixture = true;'],
    ['runtime/v1/assets/main-B2.css', 'text/css', ':root { color: red; }'],
  ] as const;
  mkdirSync(join(webDir, 'assets'));
  mkdirSync(join(webDir, 'runtime/v1/assets'), { recursive: true });
  const engine = 'runtime/v1/godot-4.8-db4f4b1b';
  const wasm = Buffer.from([0, 97, 115, 109, 1, 0, 0, 0]);
  mkdirSync(join(webDir, engine));
  writeFileSync(join(webDir, engine, 'godot.wasm.gz'), gzipSync(wasm));
  for (const [path, , body] of packed)
    writeFileSync(join(webDir, path + '.br'), brotliCompressSync(body));
  const service = await createService(
    { host: '127.0.0.1', port: 0, webDir, dataDir },
    new GameRegistry([]),
  );
  try {
    for (const accept of [
      'gzip, deflate, br',
      'identity',
      'br',
      'gzip;q=0, *;q=1',
    ]) {
      const response = await service.app.inject({
        url: '/' + engine + '/godot.wasm',
        headers: { 'accept-encoding': accept },
      });
      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain('application/wasm');
      expect(response.headers.vary).toContain('Accept-Encoding');
      if (accept === 'gzip, deflate, br') {
        expect(response.headers['content-encoding']).toBe('gzip');
        expect(gunzipSync(response.rawPayload)).toEqual(wasm);
      } else {
        expect(response.headers['content-encoding']).toBeUndefined();
        expect(response.rawPayload).toEqual(wasm);
      }
    }
    expect(
      (await service.app.inject('/' + engine + '/godot.wasm.gz')).statusCode,
    ).toBe(404);
    expect(
      (
        await service.app.inject({
          url: '/' + engine + '/godot.wasm',
          headers: { 'accept-encoding': '*;q=0' },
        })
      ).statusCode,
    ).toBe(406);
    for (const [path, contentType, body] of packed) {
      const url = '/' + path;
      const response = await service.app.inject({
        url,
        headers: { 'accept-encoding': 'identity' },
      });
      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain(contentType);
      expect(response.headers['content-encoding']).toBeUndefined();
      expect(response.body).toBe(body);
      expect(response.headers.vary).toContain('Accept-Encoding');
      expect(response.headers.etag).toBeTruthy();
      expect(response.headers['cache-control']).toContain('no-cache');
      for (const [accept, encoding] of [
        ['gzip, deflate, br', 'br'],
        ['gzip, deflate', 'gzip'],
        ['gzip;q=0.8, br;q=0', 'gzip'],
        ['BR;q=0.4, gzip;q=0.6', 'gzip'],
        ['br;q=0, *;q=0.9', 'gzip'],
        ['gzip;q=0, br;q=0', 'identity'],
        ['identity;q=1, br;q=0.3', 'identity'],
      ] as const) {
        const result = await service.app.inject({
          url,
          headers: { 'accept-encoding': accept },
        });
        expect(result.statusCode).toBe(200);
        expect(result.headers['content-encoding'] ?? 'identity').toBe(encoding);
        const data =
          encoding === 'br'
            ? brotliDecompressSync(result.rawPayload)
            : encoding === 'gzip'
              ? gunzipSync(result.rawPayload)
              : result.rawPayload;
        expect(data.toString()).toBe(body);
        const head = await service.app.inject({
          url,
          method: 'HEAD',
          headers: { 'accept-encoding': accept },
        });
        expect(head.headers['content-encoding'] ?? 'identity').toBe(encoding);
        expect(head.body).toBe('');
        const repeated = await service.app.inject({
          url,
          headers: {
            'accept-encoding': accept,
            'if-none-match': '"stale", ' + result.headers.etag,
          },
        });
        expect(repeated.statusCode).toBe(304);
        expect(repeated.rawPayload).toHaveLength(0);
        expect(repeated.headers.vary).toContain('Accept-Encoding');
      }
      const refused = await service.app.inject({
        url,
        headers: { 'accept-encoding': 'identity;q=0,*;q=0' },
      });
      expect(refused.statusCode).toBe(406);
      const head = await service.app.inject({ method: 'HEAD', url });
      expect(head.statusCode).toBe(200);
      expect(head.body).toBe('');
      expect((await service.app.inject(url + '.br')).statusCode).toBe(404);
      const changed = body + '\n/* new revision */';
      writeFileSync(join(webDir, path + '.br'), brotliCompressSync(changed));
      const refreshed = await service.app.inject({
        url,
        headers: {
          'accept-encoding': 'gzip',
          'if-none-match': String(response.headers.etag),
        },
      });
      expect(refreshed.statusCode).toBe(200);
      expect(refreshed.headers.etag).not.toEqual(response.headers.etag);
      expect(gunzipSync(refreshed.rawPayload).toString()).toBe(changed);
      writeFileSync(join(webDir, path + '.br'), Buffer.from('damaged'));
      const broken = await service.app.inject({
        url,
        headers: {
          'accept-encoding': 'br',
          'if-none-match': String(refreshed.headers.etag),
        },
      });
      expect(broken.statusCode).toBe(500);
    }
  } finally {
    await service.close();
  }
});

it('shares one packed engine across Brotli, concurrent gzip and raw clients at the same URL', async () => {
  const webDir = temporary('web');
  const dataDir = temporary('service');
  const folder = 'runtime/v1/godot-4.8-db4f4b1b';
  const url = '/' + folder + '/godot.wasm';
  mkdirSync(join(webDir, folder), { recursive: true });
  const file = join(webDir, folder, 'godot.wasm.br');
  const source = Buffer.from([0, 97, 115, 109, 1, 0, 0, 0]);
  const packed = brotliCompressSync(source);
  writeFileSync(file, packed);
  const service = await createService(
    { host: '127.0.0.1', port: 0, webDir, dataDir },
    new GameRegistry([]),
  );
  try {
    const request = (accept: string) =>
      service.app.inject({ url, headers: { 'accept-encoding': accept } });
    const responses = await Promise.all(
      Array.from({ length: 6 }, () => request('gzip, deflate')),
    );
    for (const r of responses) {
      expect(r.statusCode).toBe(200);
      expect(r.headers['content-encoding']).toBe('gzip');
      expect(r.headers.vary).toContain('Accept-Encoding');
      expect(gunzipSync(r.rawPayload)).toEqual(source);
    }
    for (const [accept, expected] of [
      ['gzip, deflate, br', 'br'],
      ['br;q=0, gzip', 'gzip'],
      ['gzip;q=1, br;q=0.5', 'gzip'],
      ['identity', 'identity'],
      ['br;q=0,gzip;q=0', 'identity'],
    ] as const) {
      const r = await request(accept);
      expect(r.statusCode).toBe(200);
      expect(r.headers['content-type']).toContain('application/wasm');
      expect(r.headers['cache-control']).toContain('immutable');
      expect(r.headers['content-encoding'] ?? 'identity').toBe(expected);
      if (expected === 'br') expect(r.rawPayload).toEqual(packed);
      else
        expect(
          expected === 'gzip' ? gunzipSync(r.rawPayload) : r.rawPayload,
        ).toEqual(source);
    }
    expect((await request('*;q=0')).statusCode).toBe(406);
    expect((await service.app.inject(url + '.br')).statusCode).toBe(404);
    const head = await service.app.inject({
      url,
      method: 'HEAD',
      headers: { 'accept-encoding': 'br' },
    });
    expect(head.statusCode).toBe(200);
    expect(head.body).toBe('');
    expect(head.headers['content-encoding']).toBe('br');
    // Replace the bytes twice. Never reuse a previous conversion or a rejected promise.
    writeFileSync(file, Buffer.from([255]));
    expect((await request('gzip')).statusCode).toBe(500);
    const changed = Buffer.from([0, 97, 115, 109, 1, 0, 0, 0, 0, 1, 0]);
    writeFileSync(file, brotliCompressSync(changed));
    expect(gunzipSync((await request('gzip')).rawPayload)).toEqual(changed);
    expect(readdirSync(join(webDir, folder))).toEqual(['godot.wasm.br']);
  } finally {
    await service.close();
  }
});

it('serves role routes, rejects unknown APIs, and keeps data paths private', async () => {
  const webDir = temporary('web');
  const dataDir = temporary('service');
  writeFileSync(join(webDir, 'index.html'), '<html>local fixture</html>');
  writeFileSync(join(webDir, 'fixture.js'), 'export const fixture = true;');
  const display = 'runtime/v1/godot-4.8-db4f4b1b';
  mkdirSync(join(webDir, display), { recursive: true });
  writeFileSync(
    join(webDir, display, 'scene-worker.js'),
    'self.onmessage=()=>{};',
  );
  const service = await createService(
    {
      host: '127.0.0.1',
      port: 0,
      webDir,
      dataDir,
    },
    new GameRegistry([]),
  );
  try {
    const health = await service.app.inject('/api/foundation/health');
    expect(health.statusCode).toBe(200);
    expect(health.body).not.toContain(dataDir);
    const asset = await service.app.inject('/fixture.js');
    const worker = await service.app.inject('/' + display + '/scene-worker.js');
    expect(worker.statusCode).toBe(200);
    expect(worker.headers['content-security-policy']).toContain(
      "script-src 'self' 'wasm-unsafe-eval';",
    );
    expect(worker.headers['content-security-policy']).not.toContain(
      "'unsafe-eval'",
    );
    expect(asset.statusCode).toBe(200);
    expect(asset.body).toBe('export const fixture = true;');
    expect(asset.headers['content-security-policy']).not.toContain(
      'wasm-unsafe-eval',
    );
    expect(asset.headers['content-security-policy']).toContain(
      "frame-ancestors 'none'",
    );
    for (const path of [
      '/',
      '/?invite=friend',
      '/host',
      '/host/',
      '/host?invite=friend',
      '/player',
      '/player/',
      '/player?invite=friend',
      '/host/game',
      '/host/game/',
      '/player/game',
      '/player/game/',
      '/player/game?choice=test',
    ]) {
      const page = await service.app.inject(path);
      expect(page.statusCode).toBe(200);
      expect(page.body).toContain('local fixture');
      expect(page.body).not.toContain(service.hostToken);
      expect(page.headers['content-security-policy']).toContain(
        "script-src 'self' 'wasm-unsafe-eval';",
      );
      expect(page.headers['content-security-policy']).not.toContain(
        "'unsafe-eval'",
      );
      expect(page.headers['content-security-policy']).toContain(
        `frame-ancestors ${path === '/' || path.startsWith('/?') || path.startsWith('/player') ? "'self'" : "'none'"}`,
      );
      if (path.startsWith('/host')) {
        expect(page.headers['content-security-policy']).toContain(
          "frame-src 'none'",
        );
      } else {
        expect(page.headers['content-security-policy']).not.toContain(
          'frame-src',
        );
      }
    }
    for (const path of [
      '/public',
      '/public/',
      '/public/game',
      '/public/game/',
    ]) {
      for (const suffix of [
        '',
        '?token=old-public-token&host=old-host-token',
      ]) {
        const page = await service.app.inject(path + suffix);
        expect(page.statusCode).toBe(410);
        expect(page.headers['content-type']).toContain('text/html');
        expect(page.headers['cache-control']).toBe('no-store');
        expect(page.headers.location).toBeUndefined();
        expect(page.headers['content-security-policy']).toContain(
          "frame-ancestors 'none'",
        );
        expect(page.body).toContain('独立公共屏已停用');
        expect(page.body).toContain('<a href="/">进入玩家页面</a>');
        expect(page.body).not.toMatch(/<script\b|\/host\b|local fixture/);
        expect(page.body).not.toContain('old-public-token');
        expect(page.body).not.toContain('old-host-token');
        expect(page.body).not.toContain(service.hostToken);
      }
    }
    for (const path of [
      '/api/health',
      '/player/admin',
      '/player-other',
      '/game',
      '/public/extra',
      '/public/game/extra',
      '/publicity',
      '/public/game-other',
      '/player//',
      '/host//',
      '/public//',
      '/public/game//',
    ]) {
      const page = await service.app.inject(path);
      expect(page.statusCode).toBe(404);
      expect(page.headers['content-security-policy']).toContain(
        "frame-ancestors 'none'",
      );
    }
    expect((await service.app.inject('/api/missing')).statusCode).toBe(404);
    const hostJoin = await service.app.inject({
      method: 'POST',
      url: '/api/session/join',
      payload: { name: '管理员', hostToken: service.hostToken },
    });
    expect(hostJoin.statusCode).toBe(400);
    expect(service.room.view(service.hostToken).self).toEqual({
      role: 'host',
      seatId: null,
    });
    expect(service.room.view().seats).toEqual([]);
    const anonymous = await service.app.inject({
      method: 'POST',
      url: '/api/session/view',
      payload: {},
    });
    expect(anonymous.statusCode).toBe(200);
    expect(anonymous.json().view).toMatchObject({
      self: { role: 'public', seatId: null },
      capabilities: { manage: false, manageSeats: false, control: false },
      actions: [],
      lifecycleActions: [],
    });
    const forgedRole = await service.app.inject({
      method: 'POST',
      url: '/api/session/view',
      payload: { role: 'host' },
    });
    expect(forgedRole.statusCode).toBe(400);
    const invalidIdentity = await service.app.inject({
      method: 'POST',
      url: '/api/session/view',
      payload: { token: 'x'.repeat(32) },
    });
    expect(invalidIdentity.statusCode).toBe(401);
    expect(invalidIdentity.json()).toEqual({
      ok: false,
      reason: 'invalid-identity',
    });
    expect(
      (await service.app.inject('/api/foundation/qr?address=example.com'))
        .statusCode,
    ).toBe(400);
  } finally {
    await service.close();
  }
});

it('closes the service with an unfinished offline phone request and records clean shutdown', async () => {
  const webDir = temporary('web');
  const dataDir = temporary('service');
  writeFileSync(join(webDir, 'index.html'), '<html>local fixture</html>');
  const service = await createService(
    {
      host: '127.0.0.1',
      port: 0,
      webDir,
      dataDir,
    },
    new GameRegistry([]),
  );
  const port = await service.listen();
  const socket = createConnection({ host: '127.0.0.1', port });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('error', reject);
    });
    socket.write(
      'POST /api/session/join HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: 200\r\n\r\n{',
    );
    await new Promise((resolve) => setTimeout(resolve, 30));
    await Promise.race([
      service.close(),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Shutdown held by incomplete HTTP request')),
          1500,
        );
      }),
    ]);
    expect(readFileSync(join(dataDir, 'logs/service.log'), 'utf8')).toContain(
      'service-stopped',
    );
  } finally {
    if (timer) clearTimeout(timer);
    socket.destroy();
    await service.close();
  }
});
