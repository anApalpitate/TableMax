import Fastify from 'fastify';
import staticFiles from '@fastify/static';
import { Server, type Socket } from 'socket.io';
import QRCode from 'qrcode';
import { appendFileSync, mkdirSync, createReadStream } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import {
  EchoSchema,
  HealthSchema,
  ServiceConfigSchema,
  type ServiceConfig,
  JoinSchema,
  JoinRecoverySchema,
  SessionSchema,
  AvatarUploadSchema,
  type RoomFeedback,
  TransferRequestSchema,
  TransferProofSchema,
  NetworkUpdateSchema,
  type RoomProjection,
} from '@tablemax/protocol';
import {
  RoomCoordinator,
  BotScheduler,
  AutomaticScheduler,
  Rejection,
  GameRegistry,
  type LoadedGame,
} from '@tablemax/platform-core';
import { createGameRegistry } from './game-registry';
import { SqliteSaveRepository } from './save-repository';
import { WorkerBotExecutor } from './bot-executor';
import { LocalBotModels } from './local-bot-models';
import { LocalBotLearning } from './local-bot-learning';
import { IdleTrainingLease } from './idle-training-lease';
import { openFoundationDatabase } from './database';
import {
  DataCompatibilityError,
  prepareDataDirectory,
} from './data-compatibility';
import { preflightService } from './service-preflight';
import { NetworkDirectory } from './network-directory';
import { normalizeAvatar, AVATAR_HTTP_LIMIT } from './avatar-images';
import { NetworkSettings, normalizeUrl } from './network-settings';
import { InteractionDispatcher } from './interactions';
import { RoomProjectionState } from './room-projections';
import { RoomViewDelivery } from './room-view-delivery';
import { SyncDiagnostics } from './sync-diagnostics';
import { registerPackedWeb, sendGameCode } from './packed-web';
import { PackageStore } from './game-packages/store';
import { PROJECT_GAME_PUBLIC_KEY } from './game-packages/project-public-key';
import {
  publicReleaseClient,
  publicReleaseDetails,
} from './game-packages/public';

const retiredPublicScreen = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>独立公共屏已停用 · TableMax</title>
</head>
<body>
  <main>
    <h1>独立公共屏已停用</h1>
    <p>电脑管理员界面统一管理和展示牌桌。玩家请从入口加入。</p>
    <p><a href="/">进入玩家页面</a></p>
  </main>
</body>
</html>`;

export async function createService(
  input: ServiceConfig,
  game?: LoadedGame | GameRegistry,
  progress?: () => void,
  dataReady?: () => void,
) {
  const config = ServiceConfigSchema.parse(input);
  const {
    identity,
    inspected,
    development: developmentBuild,
  } = await preflightService(config, game, progress);
  prepareDataDirectory(config.dataDir, identity, inspected);
  // Only after the read-only checks and the final directory signature check
  // may the desktop create its WebView profile. This grants no page access.
  dataReady?.();
  const log = (event: string) => {
    mkdirSync(join(config.dataDir, 'logs'), { recursive: true });
    appendFileSync(
      join(config.dataDir, 'logs', 'service.log'),
      `${JSON.stringify({ at: new Date().toISOString(), event })}\n`,
    );
  };
  const storage = openFoundationDatabase(config.dataDir, identity, true);
  const botModels = new LocalBotModels(config.dataDir);
  let repository: SqliteSaveRepository;
  let room: RoomCoordinator;
  let packages: PackageStore | undefined;
  try {
    if (config.gamesDir)
      packages = new PackageStore({
        root: config.gamesDir,
        publicKey: PROJECT_GAME_PUBLIC_KEY,
        development: developmentBuild,
        protectedReleaseIds: () =>
          repository?.referencedReleases() ??
          inspected.bindings.flatMap((binding) =>
            binding.releaseRef ? [binding.releaseRef] : [],
          ),
      });
  } catch (error) {
    storage.close();
    throw error;
  }
  let freshFullInitialGame: string | undefined;
  if (packages) {
    try {
      let preinstalled: string[] | undefined;
      if (developmentBuild) packages.loadDevelopment(join(config.webDir, '..'));
      else {
        preinstalled = await packages.importPreinstalled(
          join(config.webDir, '..', 'preinstalled-games'),
          progress,
        );
      }
      const original = packages.current('pokemon-encounters', 'original');
      if (
        original &&
        (developmentBuild || preinstalled?.includes(original.releaseId)) &&
        packages.resolveModule(original.releaseId)
      )
        freshFullInitialGame = original.gameId;
    } catch (error) {
      // Never substitute cached games for a damaged current executable payload.
      storage.close();
      throw new DataCompatibilityError('data-payload-invalid', error);
    }
  }
  let registry: GameRegistry | undefined;
  try {
    registry =
      game instanceof GameRegistry
        ? game
        : game
          ? undefined
          : createGameRegistry(false, packages);
    repository = new SqliteSaveRepository(config.dataDir, identity, true);
    try {
      room =
        game && !(game instanceof GameRegistry)
          ? new RoomCoordinator(
              game.rules,
              game.bot,
              repository,
              undefined,
              config.playMode,
              undefined,
              undefined,
              game.variantId,
              game.releaseRef,
              undefined,
              botModels,
            )
          : await RoomCoordinator.open(
              registry!,
              repository,
              undefined,
              config.playMode,
              game === undefined
                ? !packages
                  ? process.env.TABLEMAX_AUTHOR_MODE === '1'
                    ? registry!.catalog()[0]?.id
                    : 'pokemon-encounters'
                  : process.env.TABLEMAX_AUTHOR_MODE === '1'
                    ? undefined
                    : freshFullInitialGame
                : undefined,
              botModels,
            );
      if (room.missingRelease)
        throw new DataCompatibilityError('data-release-mismatch');
    } catch (error) {
      repository.close();
      throw error;
    }
  } catch (error) {
    storage.close();
    throw error;
  }
  const learning: LocalBotLearning = new LocalBotLearning(
    config.dataDir,
    developmentBuild,
    undefined,
    () => trainingLease.status(),
  );
  const trainingLease: IdleTrainingLease = new IdleTrainingLease(
    config.dataDir,
    room,
    () => learning.trainingEnabled,
  );
  room.configureBotLearning(learning);
  const scheduler = new BotScheduler(
    room,
    undefined,
    2_000,
    config.botWorkerPath
      ? new WorkerBotExecutor(
          config.botWorkerPath,
          (task) => {
            if (!task.releaseRef) return undefined;
            const installed = packages?.resolveModule(task.releaseRef);
            if (!installed) throw new Error('missing-game-release');
            return join(installed.root, installed.release.module.entries.bot);
          },
          undefined,
          (data) => room.botModelData(data),
        )
      : undefined,
  );
  const automaticScheduler = new AutomaticScheduler(room);
  const app = Fastify({
    logger: false,
    bodyLimit: 16 * 1024,
    // A phone going offline mid-request must not hold desktop shutdown open.
    forceCloseConnections: true,
  });
  const sockets = new Server(app.server, { maxHttpBufferSize: 16 * 1024 });
  const health = HealthSchema.parse({
    status: 'ready',
    phase: 'platform-foundation',
    protocolVersion: 8,
    database: 'ok',
    starts: storage.starts,
    runtime: {
      node: process.versions.node,
      electron: process.versions.electron ?? null,
      sqlite: storage.version,
    },
  });

  app.addHook('onSend', async (request, reply) => {
    if (
      request.url.startsWith('/api/') &&
      (request.routeOptions.url !==
        '/api/game-packages/releases/:ref/details' ||
        !reply.hasHeader('Cache-Control'))
    )
      reply.header('Cache-Control', 'no-store');
    // A management document owns the desktop bridge. Cross-frame use must not
    // inherit its native calls through an embedded same-origin player page.
    const management = /^\/host(?:\/game)?\/?(?:\?|$)/.test(request.url);
    const player = /^\/(?:player(?:\/game)?\/?)?(?:\?|$)/.test(request.url);
    // Entering a table uses pushState, so its original box document needs
    // Wasm permission too. Neither arbitrary JS evaluation nor iframe access
    // to the management page is required.
    const renderer =
      /^\/runtime\/v1\/godot-4\.8-db4f4b1b\/scene-worker\.js$/.test(
        request.url,
      );
    const wasm = management || player || renderer ? " 'wasm-unsafe-eval'" : '';
    reply.header(
      'Content-Security-Policy',
      `default-src 'self'; script-src 'self'${wasm}; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; frame-ancestors ${player ? "'self'" : "'none'"}${management ? "; frame-src 'none'" : ''}`,
    );
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'no-referrer');
  });
  app.get('/api/foundation/health', () => health);
  if (packages) {
    app.get<{ Params: { ref: string } }>(
      '/api/game-packages/releases/:ref/details',
      (request, reply) => {
        const details = publicReleaseDetails(packages, request.params.ref);
        if (!details)
          return reply.code(404).send({ reason: 'missing-game-details' });
        reply.header('Cache-Control', 'public, max-age=31536000, immutable');
        return details;
      },
    );
    app.get<{ Params: { ref: string } }>(
      '/api/game-packages/releases/:ref',
      (request, reply) => {
        const found = publicReleaseClient(packages, request.params.ref);
        return found
          ? found
          : reply.code(404).send({ reason: 'missing-game-release' });
      },
    );
    app.get<{ Params: { ref: string; '*': string } }>(
      '/game-packages/:ref/*',
      (request, reply) => {
        // A retry prefix changes the browser's module identity, never the
        // release or its public inventory. Allow only generated JS and CSS.
        const requested = request.params['*'];
        let suffix = requested;
        if (requested.startsWith('web/~retry-')) {
          const retry =
            /^web\/~retry-[1-9]\d{0,8}\/((?:[\w-]+\/)*[\w-][\w.-]*\.(?:js|css))$/.exec(
              requested,
            );
          if (!retry) return reply.code(404).send();
          suffix = 'web/' + retry[1];
        }
        const resource = packages.resolvePublicResource(
          request.params.ref,
          suffix.startsWith('resources/') ? suffix.slice(10) : suffix,
        );
        if (!resource) return reply.code(404).send();
        // Vite resolves stylesheet images relative to the response URL.
        // Keep the retry link for preload deduplication, but anchor CSS at
        // its verified location. Never alias the resources namespace.
        if (requested !== suffix && suffix.endsWith('.css'))
          return reply.redirect(
            `/game-packages/${request.params.ref}/${suffix}`,
            307,
          );
        const { path, data } = resource;
        const ext = path.split('.').pop();
        const mime: Record<string, string> = {
          js: 'text/javascript',
          css: 'text/css',
          webp: 'image/webp',
          png: 'image/png',
          jpg: 'image/jpeg',
          svg: 'image/svg+xml',
          flac: 'audio/flac',
          wav: 'audio/wav',
          mp3: 'audio/mpeg',
          ogg: 'audio/ogg',
          json: 'application/json',
          woff2: 'font/woff2',
          woff: 'font/woff',
          pck: 'application/octet-stream',
        };
        reply.type(mime[ext ?? ''] ?? 'application/octet-stream');
        reply.header('Cache-Control', 'public, max-age=31536000, immutable');
        if (!data && (ext === 'js' || ext === 'css') && !request.headers.range)
          return sendGameCode(reply, path);
        if (data) {
          reply.header('Accept-Ranges', 'bytes');
          const range = request.headers.range;
          if (range) {
            const match = /^bytes=(\d*)-(\d*)$/.exec(range);
            const start = match?.[1]
              ? Number(match[1])
              : Math.max(0, data.length - Number(match?.[2]));
            const end =
              match?.[1] && match[2]
                ? Math.min(data.length - 1, Number(match[2]))
                : data.length - 1;
            if (
              !match ||
              (!match[1] && !match[2]) ||
              !Number.isSafeInteger(start) ||
              !Number.isSafeInteger(end) ||
              start < 0 ||
              start > end ||
              start >= data.length
            ) {
              return reply
                .code(416)
                .header('Content-Range', `bytes */${data.length}`)
                .send();
            }
            return reply
              .code(206)
              .header('Content-Range', `bytes ${start}-${end}/${data.length}`)
              .send(data.subarray(start, end + 1));
          }
        }
        return reply.send(data ?? createReadStream(path));
      },
    );
  }

  const network = new NetworkDirectory(undefined, config.host);
  const networkSettings = new NetworkSettings(config.dataDir);
  const sessionFailure = (error: unknown) =>
    error instanceof Rejection ? error.message : 'save-or-action-failed';
  const online = () => {
    const seats = new Set<string>();
    for (const socket of sockets.sockets.sockets.values()) {
      try {
        const identity = room.identity(
          socket.data.credential as string | undefined,
        );
        if (identity.role === 'player') seats.add(identity.seatId);
      } catch {
        /* Revoked identities do not retain connection status. */
      }
    }
    return seats;
  };
  const serverSessionId = randomUUID();
  const syncDiagnostics = new SyncDiagnostics();
  const viewDeliveries = new WeakMap<Socket, RoomViewDelivery>();
  const sendView = (
    socket: Socket,
    projection: RoomProjection,
    priority = false,
  ) => {
    const delivery = viewDeliveries.get(socket);
    if (delivery) delivery.publish(projection, priority);
    else socket.emit('room:view', projection);
  };
  const interactions = new InteractionDispatcher(
    room,
    (event) => {
      for (const socket of sockets.sockets.sockets.values()) {
        try {
          room.identity(socket.data.credential as string | undefined);
          viewDeliveries.get(socket)?.flush();
          socket.emit('room:interaction', event);
        } catch {
          /* Revoked connections receive no further interactions. */
        }
      }
    },
    serverSessionId,
  );
  const projections = new RoomProjectionState(
    room,
    () => interactions.watermark,
    () => broadcast(),
    serverSessionId,
    syncDiagnostics,
  );
  let connectedSeats = online();
  let closing = false;
  let shutdown: ReturnType<RoomCoordinator['beginShutdown']> | undefined;
  let closed: ReturnType<RoomCoordinator['beginShutdown']> | undefined;
  const broadcast = (feedback?: RoomFeedback, savedAt?: number) => {
    if (closing) return;
    const startedAt = performance.now();
    interactions.synchronize();
    const connected = online();
    connectedSeats = connected;
    projections.advance();
    // Duplicate tabs for one identity share this broadcast's projection only.
    // No long-lived cache can retain revoked authority or stale clock samples.
    const views = new Map<string, RoomProjection>();
    for (const socket of sockets.sockets.sockets.values()) {
      try {
        const credential = socket.data.credential as string | undefined;
        const identity = room.identity(credential);
        const key =
          identity.role === 'player'
            ? `player:${identity.seatId}`
            : identity.role;
        let projection = views.get(key);
        if (!projection) {
          projection = projections.project(credential, connected);
          views.set(key, projection);
        }
        sendView(socket, projection, feedback !== undefined);
        if (feedback) socket.emit('room:feedback', feedback);
      } catch {
        socket.emit('room:revoked');
        socket.disconnect(true);
      }
    }
    const completedAt = performance.now();
    syncDiagnostics.record('broadcast', completedAt - startedAt);
    if (savedAt !== undefined)
      syncDiagnostics.record('saveToBroadcast', completedAt - savedAt);
  };
  const onlineChanged = () => {
    if (closing) return false;
    const current = online();
    if (
      current.size === connectedSeats.size &&
      [...current].every((seat) => connectedSeats.has(seat))
    )
      return false;
    broadcast();
    return true;
  };
  const unsubscribe = room.subscribe(broadcast);
  const unsubscribePackages = packages?.subscribe(() => {
    registry?.refresh(createGameRegistry(false, packages).registrations());
    broadcast();
  });
  const beginShutdown = () => {
    if (!shutdown) {
      closing = true;
      shutdown = room.beginShutdown();
      scheduler.stop();
      trainingLease.stop();
      automaticScheduler.stop();
      projections.dispose();
      interactions.dispose();
      unsubscribe();
      unsubscribePackages?.();
    }
    return shutdown;
  };
  app.addHook('preHandler', async (request, reply) => {
    if (closing && !['GET', 'HEAD', 'OPTIONS'].includes(request.method))
      return reply.code(503).send({ ok: false, reason: 'service-closing' });
    // Screen namespaces never fall through to filesystem aliases or the SPA.
    if (
      request.routeOptions.url === '/*' &&
      /^\/(?:host|public|player)(?:\/|\?|$)/.test(request.url)
    )
      return reply.callNotFound();
  });
  app.post('/api/session/transfer/request', async (request, reply) => {
    const parsed = TransferRequestSchema.safeParse(request.body);
    if (!parsed.success)
      return reply.code(400).send({ ok: false, reason: 'invalid-message' });
    try {
      return {
        ok: true,
        transfer: await room.requestTransfer(
          parsed.data.seatId,
          parsed.data.requestKey,
        ),
      };
    } catch (error) {
      return reply.code(409).send({ ok: false, reason: sessionFailure(error) });
    }
  });
  for (const operation of ['status', 'cancel'] as const) {
    app.post(`/api/session/transfer/${operation}`, async (request, reply) => {
      const parsed = TransferProofSchema.safeParse(request.body);
      if (!parsed.success)
        return reply.code(400).send({ ok: false, reason: 'invalid-message' });
      try {
        const transfer =
          operation === 'cancel'
            ? await room.cancelTransfer(parsed.data.requestKey)
            : room.transferStatus(parsed.data.requestKey);
        return { ok: true, transfer };
      } catch (error) {
        return reply
          .code(409)
          .send({ ok: false, reason: sessionFailure(error) });
      }
    });
  }
  app.post(
    '/api/session/join',
    { bodyLimit: AVATAR_HTTP_LIMIT },
    async (request, reply) => {
      const fresh = JoinSchema.safeParse(request.body);
      const parsed = fresh.success
        ? fresh
        : JoinRecoverySchema.safeParse(request.body);
      if (!parsed.success)
        return reply.code(400).send({
          ok: false,
          reason: parsed.error.issues.some(
            (issue) => issue.path[0] === 'avatarId',
          )
            ? 'invalid-avatar'
            : 'invalid-name',
        });
      try {
        if (parsed.data.avatarId && parsed.data.avatarImage)
          throw new Rejection('invalid-avatar');
        const image = parsed.data.avatarImage
          ? normalizeAvatar(parsed.data.avatarImage)
          : undefined;
        return {
          ok: true,
          ...(await room.join(
            parsed.data.name,
            parsed.data.requestKey,
            image?.id ?? parsed.data.avatarId,
            image,
          )),
        };
      } catch (error) {
        return reply
          .code(409)
          .send({ ok: false, reason: sessionFailure(error) });
      }
    },
  );
  app.post(
    '/api/session/avatar',
    { bodyLimit: AVATAR_HTTP_LIMIT },
    async (request, reply) => {
      const parsed = AvatarUploadSchema.safeParse(request.body);
      if (!parsed.success)
        return reply
          .code(400)
          .send({ ok: false, reason: 'invalid-avatar-image' });
      try {
        const identity = room.identity(parsed.data.token);
        if (identity.role !== 'player') throw new Rejection('unauthorized');
        const image = normalizeAvatar(parsed.data.avatarImage);
        return await room.uploadAvatar(
          parsed.data.token,
          parsed.data.envelope,
          image,
        );
      } catch (error) {
        return reply
          .code(409)
          .send({ ok: false, reason: sessionFailure(error) });
      }
    },
  );
  app.get<{ Params: { id: string } }>('/api/avatars/:id', (request, reply) => {
    if (!/^custom-[0-9a-f]{64}$/.test(request.params.id))
      return reply.code(404).send();
    const png = repository.getAvatar(request.params.id);
    if (!png) return reply.code(404).send();
    return reply
      .type('image/png')
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .send(Buffer.from(png));
  });
  app.post('/api/session/view', (request, reply) => {
    const body = SessionSchema.safeParse(request.body);
    if (!body.success)
      return reply.code(400).send({ ok: false, reason: 'invalid-message' });
    try {
      return { ok: true, view: room.view(body.data.token, online()) };
    } catch {
      return reply.code(401).send({ ok: false, reason: 'invalid-identity' });
    }
  });
  const networkView = () => ({
    ...network.read(),
    ...networkSettings.read(),
    port: (app.server.address() as { port: number }).port,
  });
  app.get('/api/room/network', networkView);
  app.post('/api/room/network', (request, reply) => {
    const parsed = NetworkUpdateSchema.safeParse(request.body);
    if (!parsed.success)
      return reply.code(400).send({ ok: false, reason: 'invalid-message' });
    try {
      if (room.identity(parsed.data.token).role !== 'host')
        throw new Rejection('unauthorized');
    } catch {
      return reply.code(403).send({ ok: false, reason: 'unauthorized' });
    }
    let externalJoinUrl: string | null;
    try {
      externalJoinUrl =
        parsed.data.externalJoinUrl === null
          ? null
          : normalizeUrl(parsed.data.externalJoinUrl);
    } catch (error) {
      return reply.code(400).send({
        ok: false,
        reason: 'invalid-external-url',
        message: (error as Error).message,
      });
    }
    try {
      networkSettings.save(externalJoinUrl);
      const next = networkView();
      sockets.emit('room:network', next);
      return next;
    } catch {
      return reply.code(409).send({
        ok: false,
        reason: 'network-settings-failed',
        message: '连接设置未能保存，请检查数据目录后重试。',
      });
    }
  });
  app.get('/api/foundation/addresses', () => network.read());
  app.get<{ Querystring: { address?: string; external?: string } }>(
    '/api/foundation/qr',
    async (request, reply) => {
      const port = (app.server.address() as { port: number } | null)?.port;
      const address = request.query.address;
      const external = request.query.external === '1';
      const target = external
        ? networkSettings.read().externalJoinUrl
        : port && address && network.read().addresses.includes(address)
          ? `http://${address}:${port}`
          : null;
      if (!target)
        return reply.code(400).send({
          error: external ? 'external-entry-not-configured' : 'invalid-address',
        });
      const svg = await QRCode.toString(target, {
        type: 'svg',
        margin: 2,
      });
      return reply.type('image/svg+xml').send(svg);
    },
  );

  sockets.use((socket, next) => {
    const parsed = SessionSchema.safeParse(socket.handshake.auth);
    if (!parsed.success) return next(new Error('invalid-identity'));
    try {
      room.identity(parsed.data.token);
      socket.data.credential = parsed.data.token;
      next();
    } catch {
      next(new Error('invalid-identity'));
    }
  });
  sockets.on('connection', (socket) => {
    try {
      room.identity(socket.data.credential as string | undefined);
      if (socket.conn.transport.name === 'polling')
        viewDeliveries.set(
          socket,
          new RoomViewDelivery(socket, ({ view }) => {
            try {
              const identity = room.identity(
                socket.data.credential as string | undefined,
              );
              return (
                identity.role === view.self.role &&
                (identity.role !== 'player' ||
                  identity.seatId === view.self.seatId)
              );
            } catch {
              return false;
            }
          }),
        );
      if (!onlineChanged())
        sendView(
          socket,
          projections.project(
            socket.data.credential as string | undefined,
            online(),
          ),
          true,
        );
    } catch {
      socket.emit('room:revoked');
      socket.disconnect(true);
      return;
    }
    socket.on('disconnect', onlineChanged);
    socket.on(
      'room:interaction:send',
      (input: unknown, acknowledge: unknown) => {
        if (typeof acknowledge === 'function')
          acknowledge(
            interactions.send(
              socket.data.credential as string | undefined,
              input,
            ),
          );
      },
    );
    socket.on('room:sync', (acknowledge?: unknown) => {
      try {
        const projection = projections.project(
          socket.data.credential as string | undefined,
          online(),
        );
        if (typeof acknowledge === 'function') {
          viewDeliveries.get(socket)?.flush();
          acknowledge({ ok: true, ...projection });
        } else sendView(socket, projection, true);
      } catch {
        if (typeof acknowledge === 'function')
          acknowledge({ ok: false, reason: 'invalid-identity' });
        socket.emit('room:revoked');
        socket.disconnect(true);
      }
    });
    socket.on('room:probe', (input: unknown, acknowledge: unknown) => {
      if (typeof acknowledge !== 'function') return;
      try {
        viewDeliveries.get(socket)?.flush();
        acknowledge(
          projections.probe(
            socket.data.credential as string | undefined,
            input,
            online,
          ),
        );
      } catch {
        acknowledge({ ok: false, reason: 'invalid-identity' });
        socket.emit('room:revoked');
        socket.disconnect(true);
      }
    });
    socket.on('room:command:status', (input: unknown, acknowledge: unknown) => {
      if (typeof acknowledge !== 'function') return;
      try {
        const credential = socket.data.credential as string | undefined;
        room.identity(credential);
        const outcome = room.commandStatus(credential, input);
        viewDeliveries.get(socket)?.flush();
        acknowledge({
          ok: true,
          ...projections.project(credential, online()),
          outcome,
        });
      } catch {
        acknowledge({ ok: false, reason: 'invalid-identity' });
        socket.emit('room:revoked');
        socket.disconnect(true);
      }
    });
    socket.on('room:command', (input: unknown, acknowledge: unknown) => {
      if (typeof acknowledge !== 'function') return;
      const startedAt = performance.now();
      void room
        .command(socket.data.credential as string | undefined, input)
        .then((result) => {
          syncDiagnostics.record('commandReply', performance.now() - startedAt);
          viewDeliveries.get(socket)?.flush();
          acknowledge(result);
        });
    });
    socket.emit('foundation:ready', health);
    socket.on('foundation:echo', (input: unknown, acknowledge: unknown) => {
      if (typeof acknowledge !== 'function') return;
      const message = EchoSchema.safeParse(input);
      acknowledge(
        message.success
          ? { ok: true, text: message.data.text }
          : { ok: false, reason: 'invalid-message' },
      );
    });
  });

  app.addHook('preClose', async () => {
    await beginShutdown();
    // Disconnect clients without calling io.close(), which also closes HTTP.
    sockets.disconnectSockets(true);
    sockets.engine.close();
  });
  app.addHook('onClose', async () => {
    await beginShutdown();
    try {
      repository.close();
    } finally {
      storage.close();
    }
    log('service-stopped');
  });

  try {
    registerPackedWeb(app, config.webDir);
    await app.register(staticFiles, {
      root: config.webDir,
      index: ['index.html'],
      allowedPath: (path) => !/\.(?:(?:js|css|wasm)\.br|wasm\.gz)$/i.test(path),
    });
    for (const route of [
      '/public',
      '/public/',
      '/public/game',
      '/public/game/',
    ]) {
      app.get(route, (_request, reply) =>
        reply
          .code(410)
          .type('text/html; charset=utf-8')
          .header('Cache-Control', 'no-store')
          .send(retiredPublicScreen),
      );
    }
    for (const route of [
      '/host',
      '/host/',
      '/player',
      '/player/',
      '/host/game',
      '/host/game/',
      '/player/game',
      '/player/game/',
    ]) {
      app.get(route, (_request, reply) => reply.sendFile('index.html'));
    }
    await app.ready();
  } catch (error) {
    await app.close();
    throw error;
  }

  return {
    app,
    health,
    room,
    hostToken: room.hostToken,
    installation: {
      currentMappingSha256: packages?.currentMappingSha256 ?? null,
    },
    inspectUpdate() {
      const projection = room.view(room.hostToken);
      return {
        updateAllowed: !closing && projection.status !== 'playing',
        roomInstanceId: projection.instanceId,
        currentMappingSha256: packages?.currentMappingSha256 ?? null,
      };
    },
    async prepareUpdateShutdown() {
      if (closing || !(await room.reserveUpdateShutdown()))
        return { allowed: false, status: null };
      const draining = beginShutdown();
      closed ??= app.close().then(() => draining);
      return { allowed: true, status: await closed };
    },
    syncDiagnostics: () => syncDiagnostics.snapshot(),
    async listen() {
      await app.listen({ host: config.host, port: config.port });
      trainingLease.start();
      log('service-ready');
      return (app.server.address() as { port: number }).port;
    },
    close() {
      if (!closed) {
        const draining = beginShutdown();
        closed = app.close().then(() => draining);
      }
      return closed;
    },
  };
}
