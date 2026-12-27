import { allowed, titles } from './library.mjs';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { networkInterfaces } from 'node:os';
import { resolve } from 'node:path';
import { registerPackedWeb } from '../../apps/server/src/packed-web.ts';
import { openRoom } from './room.mjs';

const fromServer = createRequire(
  new URL('../../apps/server/package.json', import.meta.url),
);
const Fastify = fromServer('fastify');
const staticFiles = fromServer('@fastify/static');
const { Server } = fromServer('socket.io');
const QR = fromServer('qrcode');
const local = '127.0.0.1';

function addresses() {
  const result = new Set([local]);
  for (const list of Object.values(networkInterfaces())) {
    for (const info of list ?? []) {
      if (
        info.family === 'IPv4' &&
        !info.internal &&
        /^(?:10\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.)/.test(info.address)
      )
        result.add(info.address);
    }
  }
  return [...result];
}

async function endpoint({ webDir, host, port, admin, getRoom, setup }) {
  const app = Fastify({
    logger: false,
    bodyLimit: 16 * 1024,
    forceCloseConnections: true,
  });
  const stamp = randomBytes(24).toString('hex');
  let authority = '',
    origin = '';
  const cookie = () => 'PilotWindow' + app.server.address().port + '=' + stamp;
  function trusted(request) {
    return (
      !admin ||
      (request.socket.remoteAddress === local &&
        request.headers.cookie?.split(/;\s*/).includes(cookie()))
    );
  }
  function localPage(req) {
    return (
      req.socket.remoteAddress === local &&
      ['none', 'same-origin'].includes(req.headers['sec-fetch-site']) &&
      req.headers['sec-fetch-dest'] === 'document'
    );
  }
  const prefix = admin ? '/control' : '/api';
  const io = new Server(app.server, {
    path: prefix + '/io',
    serveClient: false,
    transports: ['websocket'],
    maxHttpBufferSize: 16 * 1024,
    allowRequest(req, done) {
      done(
        null,
        Boolean(
          origin &&
          req.headers.host === authority &&
          req.headers.origin === origin &&
          trusted(req),
        ),
      );
    },
  });
  io.on('connection', (socket) => {
    try {
      const room = getRoom();
      if (!room) throw Error('table-changed');
      room.attach(socket, admin);
    } catch (err) {
      socket.emit(
        err?.message === 'table-changed' ? 'room:closed' : 'room:revoked',
      );
      socket.disconnect(true);
    }
  });
  app.addHook('onRequest', async (req, reply) => {
    if (
      !authority ||
      req.headers.host !== authority ||
      (req.headers.origin && req.headers.origin !== origin) ||
      (req.method === 'POST' &&
        (req.headers.origin !== origin ||
          !req.headers['content-type']?.startsWith('application/json'))) ||
      (req.url.startsWith(prefix + '/') && !trusted(req))
    ) {
      return reply.code(403).send({ ok: false, reason: 'unauthorized' });
    }
  });
  app.addHook('onSend', async (req, reply) => {
    reply
      .header('X-Content-Type-Options', 'nosniff')
      .header('Referrer-Policy', 'no-referrer')
      .header('Cross-Origin-Resource-Policy', 'same-origin')
      .header(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' ws://" +
          authority +
          "; style-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      );
    if (!reply.hasHeader('Cache-Control'))
      reply.header(
        'Cache-Control',
        req.url.startsWith('/assets/')
          ? 'public, max-age=31536000, immutable'
          : 'no-store',
      );
  });
  app.addHook('preClose', async () => {
    io.disconnectSockets(true);
    io.engine.close();
  });
  if (admin) {
    app.get('/host', async (req, reply) => {
      if (!localPage(req))
        return reply.code(403).send('请在电脑浏览器的新标签页中打开试验桌。');
      reply.header(
        'Set-Cookie',
        cookie() + '; HttpOnly; SameSite=Strict; Path=/control',
      );
      return reply.sendFile('index.html');
    });
    app.get('/', async (_req, reply) => reply.redirect('/host'));
  }
  registerPackedWeb(app, webDir);
  await app.register(staticFiles, {
    root: webDir,
    index: admin ? false : ['index.html'],
    allowedPath: (path) => !/\.(?:(?:js|css)\.br|wasm\.gz)$/i.test(path),
  });
  setup(app);
  try {
    await app.listen({ host, port });
    authority = host + ':' + app.server.address().port;
    origin = 'http://' + authority;
    return { origin, close: () => app.close() };
  } catch (error) {
    await app.close();
    throw error;
  }
}

const failed = (reply, reason) => reply.code(409).send({ ok: false, reason });
export async function launchPilot({
  webDir,
  dataRoot,
  port = 47636,
  playerPort = 47637,
  loadGame,
  onQuit,
  localOnly = true,
  games = titles,
}) {
  const available = () => (localOnly ? [local] : addresses());
  let current = null,
    players = null,
    busy = false,
    shuttingDown = false;
  const desktop = await endpoint({
    host: local,
    port,
    webDir,
    admin: true,
    getRoom: () => current,
    setup(app) {
      function info() {
        return {
          ok: true,
          admin: true,
          addresses: available(),
          games,
          table: current
            ? {
                key: current.key,
                game: current.game,
                mode: current.mode,
                joinUrl: players.origin + '/',
              }
            : null,
        };
      }
      app.get('/control/info', async () => info());
      app.get('/control/qr', async (_req, reply) => {
        if (!players) return failed(reply, 'no-room');
        return reply.type('image/svg+xml').send(
          await QR.toString(players.origin + '/', {
            type: 'svg',
            margin: 4,
            errorCorrectionLevel: 'M',
          }),
        );
      });
      app.post('/control/open', async (req, reply) => {
        const { game, mode, address } = req.body ?? {};
        if (
          !games.includes(game) ||
          !Object.hasOwn(allowed, game) ||
          !allowed[game].includes(mode) ||
          !available().includes(address)
        )
          return failed(reply, 'invalid-selection');
        if (busy || current || shuttingDown) return failed(reply, 'busy');
        busy = true;
        let opened;
        try {
          opened = await openRoom({
            webDir,
            dataRoot: resolve(dataRoot),
            game,
            mode,
            loadGame,
          });
          players = await endpoint({
            webDir,
            host: address,
            port: playerPort,
            admin: false,
            getRoom: () => opened,
            setup(player) {
              const table = { key: opened.key, game, mode };
              player.get('/api/info', async () => ({
                ok: true,
                admin: false,
                table,
              }));
              player.post('/api/join', async (r, res) => {
                if (r.body?.key !== opened.key)
                  return failed(res, 'table-changed');
                return opened.join(r.body?.join);
              });
            },
          });
          current = opened;
          return info();
        } catch (error) {
          await opened?.close();
          console.error('开桌未完成', error?.code ?? error?.name);
          return failed(
            reply,
            error?.code === 'EADDRINUSE' ? 'port-busy' : 'open-failed',
          );
        } finally {
          busy = false;
        }
      });
      app.post('/control/leave', async (req, reply) => {
        if (busy || !current || req.body?.key !== current.key)
          return failed(reply, 'table-changed');
        if (current.current().status === 'playing')
          return failed(reply, 'end-first');
        busy = true;
        try {
          await closeTable();
          return info();
        } finally {
          busy = false;
        }
      });
      app.post('/control/quit', async (_req, reply) => {
        if (busy || shuttingDown || !onQuit) return failed(reply, 'busy');
        shuttingDown = true;
        reply.raw.once('finish', onQuit);
        return { ok: true };
      });
    },
  });
  async function closeTable() {
    const old = current,
      audience = players;
    current = null;
    players = null;
    try {
      await old?.close();
    } finally {
      await audience?.close();
    }
  }
  return {
    url: desktop.origin + '/host',
    async close() {
      shuttingDown = true;
      await desktop.close();
      await closeTable();
    },
  };
}
